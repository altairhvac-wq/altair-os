"use client";

/**
 * The bench's 3D view (owner 2026-12-22: "Build the 3D air handler first"): the unit's scene as one real-time model
 * (exported from its Blender scene by export_glb.py), turned with a mouse or a finger, with every test point drawn as a
 * button at its 3D position. The buttons are the same kind the pictures use ([data-spot], [data-fits]), so the leads,
 * the meter, the hints and the schematic's two-way link work here unchanged: one bench, one engine.
 *
 * Only the points near where you're looking show, so the overview isn't a cloud of dots: the section tabs fly the
 * camera to each part of the unit (the same cameras the pictures were rendered from). Tapping a part flies you to its
 * section; tapping again inside the section you're in moves in close to that spot (owner 2026-12-22: "It doesn't let
 * you go into the control panels").
 */
import { type CSSProperties, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Hand, type Point, sameSpot } from "@/shared/lib/hvac-lab/kit";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";
import { fits, nodeOf, nodesNear, type Over } from "./link";
import type { MeterMode } from "./useBench";

export type Model3D = {
  readonly url: string;
  /** Each view's camera and what it looks at, in the scene's own coordinates (Blender: metres, z up). */
  readonly views: Readonly<Record<string, { readonly camera: readonly number[]; readonly target: readonly number[]; readonly lens_mm: number }>>;
  /** The view to open on. */
  readonly home: string;
  /** The room's own light: a 360-degree HDR panorama rendered in Cycles from the room (room_probe.py). The model is lit
   * by it, so it carries the room's real light and colour instead of a plain studio's. */
  readonly probe?: string;
  /** Where the daylight comes from (the window wall), Blender coordinates: the shadow-casting light. */
  readonly sun?: readonly number[];
  /** The doors and covers a section opens when you go to it (a tech opens the panel to work on it). */
  readonly opens?: Readonly<Record<string, readonly string[]>>;
  /** How far back from the picture's camera each section stands you (1.25 unless set: the drive is small, so closer). */
  readonly pull?: Readonly<Record<string, number>>;
  /** A section's lens in 3D, in mm, where the picture's wide lens makes its parts too small to work on. */
  readonly lens?: Readonly<Record<string, number>>;
  /** The service laptop on its magnetic holder: its tray's middle on the casing (Blender coordinates). */
  readonly laptop?: readonly number[];
};

type Props = {
  readonly model: Model3D;
  readonly view: string;
  readonly mode: MeterMode;
  readonly red: Point | null;
  readonly black: Point | null;
  readonly glow: string | null;
  readonly marked: ReadonlySet<string>;
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  readonly onPick: (id: string, hand: Hand) => void;
  /** A tapped part's section: the bench's tabs follow, and the camera flies there. */
  readonly onView: (view: string) => void;
  /** How loaded the filters are, 0 clean to 1 plugged: their media darkens with it. */
  readonly dirt?: number;
  /** The service laptop was clicked: open the controller's tool. */
  readonly onTool?: () => void;
};

/** How bright a baked part shows (set by eye against the film pictures). */
const LM_GAIN = 1.0;
/** Blender's z-up metres to three's y-up. */
const toThree = (p: readonly number[]) => [p[0], p[2], -p[1]] as const;
const full = (p: Point) => (p.group === "Look" || p.group === "Amps" ? p.label : p.group === p.label ? p.label : `${p.group}, ${p.label}`);

export function Stage3D({ model, view, mode, red, black, glow, marked, over, onOver, onPick, onView, dirt = 0, onTool }: Props) {
  const onToolNow = useRef(onTool);
  useEffect(() => {
    onToolNow.current = onTool;
  }, [onTool]);
  const dirtNow = useRef(dirt);
  // The points holding a lead: they stay drawn on their terminal while it is in view (see the frame loop).
  const leadIds = useRef<readonly string[]>([]);
  useEffect(() => {
    leadIds.current = [red?.id, black?.id].filter((x): x is string => Boolean(x));
  }, [red, black]);
  // Every mark in view is too crowded to take a lead: say how to come closer.
  const [crowded, setCrowded] = useState(false);
  const crowdedNow = useRef(false);
  useEffect(() => {
    dirtNow.current = dirt;
  }, [dirt]);
  const kit = useKit();
  const points = useMemo(() => (kit.points as readonly Point[]).filter((p) => p.world), [kit.points]);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const flyTo = useRef<((view: string) => void) | null>(null);
  const [loaded, setLoaded] = useState(0);
  const [failed, setFailed] = useState(false);
  const [tip, setTip] = useState(true);
  // Walk mode (owner 2026-12-22: "move around, like a person dropped in ... arrow keys and WASD"): you stand in the
  // room at eye height; W A S D or the arrows walk, a drag looks around, a thumb stick walks on a phone.
  const [walking, setWalking] = useState(false);
  const walkSet = useRef<((on: boolean) => void) | null>(null);
  const joy = useRef({ x: 0, y: 0 });
  const steer = useCallback((x: number, y: number) => { joy.current = { x, y }; }, []);
  const [coarse] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  const viewNow = useRef(view);
  const onViewNow = useRef(onView);
  const onPickNow = useRef(onPick);
  useEffect(() => {
    viewNow.current = view;
    onViewNow.current = onView;
    onPickNow.current = onPick;
  }, [view, onView, onPick]);

  useEffect(() => {
    let stop = false;
    let cleanup = () => {};
    (async () => {
      const THREE = await import("three");
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const { DRACOLoader } = await import("three/examples/jsm/loaders/DRACOLoader.js");
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
      const { HDRLoader } = await import("three/examples/jsm/loaders/HDRLoader.js");
      // Line-of-sight checks many times a second (is a point behind a door or the casing?) need a fast ray test.
      const BVH = await import("three-mesh-bvh");
      THREE.Mesh.prototype.raycast = BVH.acceleratedRaycast;
      if (stop || !canvas.current || !box.current) return;
      const el = box.current;
      const renderer = new THREE.WebGLRenderer({ canvas: canvas.current, antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      // Khronos PBR Neutral: keeps a painted colour its own colour (ACES bleached the light-coloured surfaces to white).
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = model.probe ? 1.0 : 0.78;
      // Shadows: the parts shade each other (pipes on the casing, the unit on the floor), the depth a flat-lit model lacks.
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x1b1d1a);
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.55;
      const fill = new THREE.HemisphereLight(0xfff4e0, 0x3a342a, model.probe ? 0.12 : 0.6);
      scene.add(fill);
      if (model.probe) {
        new HDRLoader().load(model.probe, (hdr) => {
          if (stop) return;
          hdr.mapping = THREE.EquirectangularReflectionMapping;
          scene.environment = pmrem.fromEquirectangular(hdr).texture;
          scene.environmentIntensity = 1.0;
          hdr.dispose();
        });
      }
      // Daylight through the window wall (+x in the room) and the high-bays overhead.
      const sun = new THREE.DirectionalLight(0xfff1dd, model.probe ? 1.6 : 1.5);
      if (model.sun) sun.position.set(...toThree(model.sun)); else sun.position.set(8, 6, 2);
      sun.castShadow = true;
      sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
      Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 30 });
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.02;
      sun.shadow.radius = 4;
      scene.add(sun);
      const bay = new THREE.DirectionalLight(0xffffff, 0.6);
      bay.position.set(-2, 8, -1);
      scene.add(bay);
      const camera = new THREE.PerspectiveCamera(45, 1, 0.02, 60);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.12;
      controls.minDistance = 0.06;
      controls.maxDistance = 9;
      controls.maxPolarAngle = Math.PI * 0.92;
      // The wheel comes closer to what's under the mouse, not the middle of the section (owner 2026-12-24: the fuse
      // block slid off the bottom of the view as he scrolled in on it).
      controls.zoomToCursor = true;

      const place = (v: string) => {
        const at = model.views[v] ?? model.views[model.home];
        if (!at) return null;
        // The same camera the picture was rendered from: its place, its target and its lens (a 36 mm wide sensor).
        const pos = new THREE.Vector3(...toThree(at.camera));
        const tar = new THREE.Vector3(...toThree(at.target));
        const fov = (2 * Math.atan(16.4 / (model.lens?.[v] ?? at.lens_mm)) * 180) / Math.PI;
        // A section is seen from where a tech works on it: stood back from the picture's close-up, so the open panel
        // and what is around it are in view (owner 2026-12-23: "a working angle to see each panel").
        // (Closer than it was, 1.25 not 1.45: owner 2027-01-02, "everything big enough for us to actually be able to
        // work with"; the wheel backs off a little further when the whole panel is wanted.)
        if (v !== model.home) pos.sub(tar).multiplyScalar(model.pull?.[v] ?? 1.25).add(tar);
        return { pos, tar, fov };
      };
      type Spot = { readonly pos: InstanceType<typeof THREE.Vector3>; readonly tar: InstanceType<typeof THREE.Vector3>; readonly fov: number };
      // A section holds the camera on its panel (owner 2027-01-02: "in a control box ... it moves around in weird ways
      // instead of just locking in on the panel you're at with a little zoom in and out"): a drag turns it a little
      // either way, the wheel or a pinch comes closer or backs off to the section's own view, and it never pans away.
      // The whole unit (home) turns freely. `far` is how far back you may go (the section's own distance, a little more).
      type Lock = { readonly spot: Spot; readonly far: number } | null;
      const unlock = () => {
        controls.minAzimuthAngle = -Infinity;
        controls.maxAzimuthAngle = Infinity;
        controls.minPolarAngle = 0;
        controls.maxPolarAngle = Math.PI * 0.92;
        controls.minDistance = 0.06;
        controls.maxDistance = 9;
        controls.enablePan = true;
      };
      const lockOn = (l: Lock) => {
        if (!l) return unlock();
        const off = l.spot.pos.clone().sub(l.spot.tar);
        const r = Math.max(0.05, off.length());
        const az = Math.atan2(off.x, off.z);
        const po = Math.acos(Math.max(-1, Math.min(1, off.y / r)));
        controls.minAzimuthAngle = az - 0.42;
        controls.maxAzimuthAngle = az + 0.42;
        controls.minPolarAngle = Math.max(0.05, po - 0.3);
        controls.maxPolarAngle = Math.min(Math.PI * 0.92, po + 0.3);
        controls.minDistance = Math.min(0.12, r * 0.5);
        controls.maxDistance = Math.max(r, l.far);
        controls.enablePan = false;
      };
      let flight: { from: { p: InstanceType<typeof THREE.Vector3>; t: InstanceType<typeof THREE.Vector3>; fov: number }; to: Spot; start: number; lock: Lock } | null = null;
      /** Flies the camera; the lock it lands in (a section's, or none) holds once it arrives, free while it flies. */
      const fly = (to: Spot, lock: Lock = null) => {
        unlock();
        flight = { from: { p: camera.position.clone(), t: controls.target.clone(), fov: camera.fov }, to, start: performance.now(), lock };
      };
      const sectionLock = (v: string, spot: Spot): Lock => (v === model.home ? null : { spot, far: spot.pos.distanceTo(spot.tar) * 1.15 });
      const first = place(view) ?? place(model.home);
      if (first) {
        camera.position.copy(first.pos);
        controls.target.copy(first.tar);
        camera.fov = first.fov;
        lockOn(sectionLock(view, first));
      }
      // Walking: where you stand, which way you face (yaw, pitch), what keys are down.
      const EYE = 1.65;
      // Jumping and crouching (owner 2026-12-23, "just for fun"): Space jumps, Shift held crouches (eye at 1 m).
      let lift = 0;
      let rise = 0;
      let eye = EYE;
      let walk = false;
      /** Walking, a tapped spot: you walk up to it on your own and face it (a key or a drag takes over again). */
      let auto: { pos: InstanceType<typeof THREE.Vector3>; look: InstanceType<typeof THREE.Vector3> } | null = null;
      /** Walking, the lens: 70 degrees, narrowed to look closer at a tapped spot once you've walked up to it, the way you
       *  lean in; a key or a drag widens it again. */
      const WIDE = 70;
      let lens = WIDE;
      /** The spot a close look is on: crouching or jumping keeps your eyes on it (QA 2027-01-02). */
      let focus: InstanceType<typeof THREE.Vector3> | null = null;
      let yaw = 0;
      let pitch = 0;
      const keys = new Set<string>();
      const face = (from: InstanceType<typeof THREE.Vector3>, to: InstanceType<typeof THREE.Vector3>) => {
        const d = to.clone().sub(from);
        yaw = Math.atan2(-d.x, -d.z);
        pitch = Math.max(-1.2, Math.min(1.2, Math.atan2(d.y, Math.hypot(d.x, d.z))));
      };
      // The room's floor, inside its walls (Blender x -6..6, y -5..3; the 3D view's z is -y).
      const ROOM = { x0: -5.75, x1: 5.75, z0: -2.75, z1: 4.75 };
      const clampRoom = (q: InstanceType<typeof THREE.Vector3>) => {
        q.x = Math.max(ROOM.x0, Math.min(ROOM.x1, q.x));
        q.z = Math.max(ROOM.z0, Math.min(ROOM.z1, q.z));
        return q;
      };
      /** Stand where a section's picture was taken, at eye height, facing what it shows. */
      const stand = (v: string) => {
        const at = model.views[v] ?? model.views[model.home];
        if (!at) return;
        const c = toThree(at.camera);
        const t = new THREE.Vector3(...toThree(at.target));
        const pos = clampRoom(new THREE.Vector3(c[0], EYE, c[2]));
        // Not inside the unit: step back from the target until there is room to stand.
        const back = pos.clone().sub(t).setY(0).normalize();
        for (let i = 0; i < 12 && blocked(pos, back.clone().negate(), 0.05); i += 1) pos.addScaledVector(back, 0.15);
        camera.position.copy(clampRoom(pos));
        face(camera.position, t);
        lens = WIDE;
        focus = null;
        camera.fov = WIDE;
        camera.updateProjectionMatrix();
      };
      /** Hits on real surfaces: a fuse's invisible grab box (below) neither hides a terminal nor stops you walking. */
      const solid = <T extends { object: InstanceType<typeof THREE.Object3D> }>(hits: T[]) => hits.filter((h) => !h.object.userData?.grabBox);
      const blocked = (from: InstanceType<typeof THREE.Vector3>, dir: InstanceType<typeof THREE.Vector3>, far: number) => {
        for (const hgt of [0.35, 1.0, 1.55]) {
          ray.set(new THREE.Vector3(from.x, hgt, from.z), dir);
          ray.far = far;
          if (solid(ray.intersectObjects(scene.children, true)).length) return true;
        }
        return false;
      };
      walkSet.current = (on: boolean) => {
        walk = on;
        auto = null;
        lens = WIDE;
        focus = null;
        flight = null;
        controls.enabled = !on;
        if (on) {
          stand(viewNow.current);
        } else {
          unlock();
          // Back to turning the unit: look at what's in front of you.
          const ahead = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
          controls.target.copy(camera.position).addScaledVector(ahead, 1.6).setY(Math.max(0.6, camera.position.y - 0.4));
          camera.fov = 45;
          camera.updateProjectionMatrix();
        }
      };
      flyTo.current = (v: string) => {
        // Going to a section opens it (its door swung, the drive's cover off), the way a tech walks up and opens up.
        for (const id of model.opens?.[v] ?? []) {
          const d = doors.find((q) => q.id === id);
          if (d && !d.target) d.target = d.open;
        }
        if (walk) return stand(v);
        const to = place(v);
        if (to) fly(to, sectionLock(v, to));
      };
      const typing = () => {
        const t = document.activeElement;
        return t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || (t as HTMLElement | null)?.isContentEditable;
      };
      const WALK_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight", "Space"]);
      const onKey = (e: KeyboardEvent) => {
        if (!walk || typing() || !WALK_KEYS.has(e.code)) return;
        e.preventDefault();
        // Walking on (or stepping, or turning) ends a walk-up and widens the lens again; crouching and jumping keep
        // your close look at the terminals (QA 2027-01-02: crouching to see the duct's sensor lost the close look).
        if (!["ShiftLeft", "ShiftRight", "Space"].includes(e.code)) {
          auto = null;
          lens = WIDE;
          focus = null;
        }
        if (e.type === "keydown") {
          if (e.code === "Space" && !e.repeat && lift <= 0.001) rise = 3.1;
          keys.add(e.code);
        } else keys.delete(e.code);
      };
      const onBlur = () => keys.clear();
      window.addEventListener("keydown", onKey);
      window.addEventListener("keyup", onKey);
      window.addEventListener("blur", onBlur);
      // Looking around: a drag turns your head while walking.
      let drag: { x: number; y: number } | null = null;
      const onLook = (e: PointerEvent) => {
        if (grab) return pull(e);
        if (!down && !walk) hover(e);
        if (!walk || !drag) return;
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 2) { auto = null; lens = WIDE; focus = null; }
        yaw -= (e.clientX - drag.x) * 0.0045;
        pitch = Math.max(-1.2, Math.min(1.2, pitch - (e.clientY - drag.y) * 0.0045));
        drag = { x: e.clientX, y: e.clientY };
      };

      // A tap (not a drag) on a part: to its section, or, in the section you're in, in close to the spot.
      const ray = new THREE.Raycaster();
      ray.firstHitOnly = true;
      // The doors: closed until you open them (owner 2026-12-22: you open the panel to find what's behind it).
      // A door swings on its hinge; a cover (the drive's) lifts off and is set down on the floor beside the unit.
      // A filter slides out of its track through the access door and is stood on the floor (owner 2026-12-23).
      type Door = {
        readonly pivot: InstanceType<typeof THREE.Group>; readonly open: number; readonly cover: boolean; target: number; at: number;
        readonly slide: InstanceType<typeof THREE.Vector3>; readonly lean: number; readonly track?: string; readonly order?: number;
        readonly id: string; readonly rot?: InstanceType<typeof THREE.Euler>;
      };
      const doors: Door[] = [];
      // How loaded each filter bank is (0 clean to 1 plugged): the 2 in. pre-filters catch the most, the finals less.
      const dust = { pre: { value: 0 }, final: { value: 0 } };
      let media = 0;
      const doorOf = (o: InstanceType<typeof THREE.Object3D> | null): Door | null => {
        for (let x = o; x; x = x.parent) {
          const d = doors.find((q) => q.pivot === x);
          if (d) return d;
        }
        return null;
      };
      const sections = Object.entries(model.views).map(([id, at]) => ({ id, target: new THREE.Vector3(...toThree(at.target)) }));
      let down: { x: number; y: number; t: number } | null = null;
      const dom = renderer.domElement;
      const hitAt = (x: number, y: number) => {
        const r = dom.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
        ray.far = Infinity;
        return ray.intersectObjects(scene.children, true)[0];
      };
      /** A filter's track gives up the one at its door first, and takes back the deepest one first. */
      const resolve = (d: Door | null): Door | null => {
        if (!d?.track) return d;
        const mates = doors.filter((q) => q.track === d.track);
        return (d.target
          ? mates.filter((q) => q.target).sort((a, b) => (b.order ?? 0) - (a.order ?? 0))[0]
          : mates.filter((q) => !q.target).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))[0]) ?? null;
      };
      // Pulling by hand (owner 2026-12-23: "click on things like filters and fuses and ... pull them off by moving the
      // mouse"): a filter, a fuse or the drive's cover follows the drag along its own way out (a filter along its
      // track, a fuse straight out of its clips); let go past halfway and it comes out and is set down, short of
      // that and it slides back.
      let grab: { door: Door; x0: number; y0: number; dx: number; dy: number; len2: number; got: number; moved: boolean } | null = null;
      const toScreen = (v: InstanceType<typeof THREE.Vector3>) => {
        const q = v.clone().project(camera);
        const r = dom.getBoundingClientRect();
        return { x: ((q.x + 1) / 2) * r.width, y: ((1 - q.y) / 2) * r.height };
      };
      const pull = (e: PointerEvent) => {
        if (!grab) return;
        const mx = e.clientX - grab.x0;
        const my = e.clientY - grab.y0;
        if (!grab.moved && Math.hypot(mx, my) < 6) return;
        grab.moved = true;
        // Toward the camera (a fuse faced square on) the way out has no length on the screen: any drag pulls.
        const k = grab.len2 > 400 ? (mx * grab.dx + my * grab.dy) / grab.len2 : Math.hypot(mx, my) / 140;
        grab.got = Math.max(0, Math.min(1, k));
        const split = grab.door.track ? 0.55 : 0.3;
        grab.door.target = grab.got * split;
        grab.door.at = grab.door.target - 0.0015;
      };
      let hoverTick = 0;
      const hover = (e: PointerEvent) => {
        if ((hoverTick += 1) % 3) return;
        const h = hitAt(e.clientX, e.clientY);
        const d = h ? doorOf(h.object) : null;
        let lap = false;
        for (let x: InstanceType<typeof THREE.Object3D> | null = h?.object ?? null; x; x = x.parent) if (x.userData?.laptop) lap = true;
        dom.style.cursor = d?.cover ? "grab" : lap && onToolNow.current ? "pointer" : "";
      };
      /** The mark (one that takes a lead) nearest the pointer, within `reach` pixels. */
      const snapAt = (x: number, y: number, reach: number) => {
        let best: string | null = null;
        let bestD = reach;
        for (const [id, b] of buttons.current) {
          if (b.dataset.tight === "1" || b.dataset.shown !== "true") continue;
          const q = b.getBoundingClientRect();
          const dd = Math.hypot(q.left + q.width / 2 - x, q.top + q.height / 2 - y);
          if (dd < bestD) { bestD = dd; best = id; }
        }
        return best;
      };
      /** The 3D spot of a crowded mark (a small dot that takes no lead) under the pointer, if there is one. */
      const crowdAt = (x: number, y: number) => {
        let best: InstanceType<typeof THREE.Vector3> | null = null;
        let bestD = 14;
        for (const [id, b] of buttons.current) {
          if (b.dataset.tight !== "1" || b.dataset.shown !== "true") continue;
          const q = b.getBoundingClientRect();
          const dd = Math.hypot(q.left + q.width / 2 - x, q.top + q.height / 2 - y);
          const p = world.get(id);
          if (p && dd < bestD) { bestD = dd; best = p; }
        }
        return best;
      };
      /** Come closer to a spot: walking, you walk up to it and face it; turning the unit, the camera moves in on it. */
      const closer = (p: InstanceType<typeof THREE.Vector3>) => {
        if (walk) {
          // About 55 cm back from it, facing it, so its terminals spread apart to pick from (owner 2026-12-24: walking up
          // to the disconnect, its fuse ends sat on top of each other).
          const flat = p.clone().sub(camera.position).setY(0);
          const d = flat.length();
          const pos = d > 0.55 ? camera.position.clone().addScaledVector(flat.normalize(), d - 0.55) : camera.position.clone();
          auto = { pos: clampRoom(pos), look: p.clone() };
          return;
        }
        const away = Math.max(0.22, Math.min(0.45, camera.position.distanceTo(p) * 0.5));
        const spot = { pos: p.clone().add(camera.position.clone().sub(p).normalize().multiplyScalar(away)), tar: p.clone(), fov: Math.min(camera.fov, 50) };
        // Still held on the section: from the close look, the wheel backs off as far as the section's own view.
        const sec = viewNow.current !== model.home ? place(viewNow.current) : null;
        fly(spot, sec ? { spot, far: sec.pos.distanceTo(p) * 1.1 } : null);
      };
      const onDown = (e: PointerEvent) => {
        down = { x: e.clientX, y: e.clientY, t: performance.now() };
        if (e.button === 0 && !crowdAt(e.clientX, e.clientY)) {
          const h = hitAt(e.clientX, e.clientY);
          const d = resolve(h ? doorOf(h.object) : null);
          if (d?.cover && !d.target) {
            const home = d.pivot.userData.home as InstanceType<typeof THREE.Vector3>;
            const a = toScreen(home);
            const b = toScreen(home.clone().add(d.slide));
            grab = { door: d, x0: e.clientX, y0: e.clientY, dx: b.x - a.x, dy: b.y - a.y, len2: (b.x - a.x) ** 2 + (b.y - a.y) ** 2, got: 0, moved: false };
            controls.enabled = false;
            dom.style.cursor = "grabbing";
            dom.setPointerCapture(e.pointerId);
            return;
          }
        }
        if (walk) { drag = { x: e.clientX, y: e.clientY }; dom.setPointerCapture(e.pointerId); }
      };
      const onUp = (e: PointerEvent) => {
        if (grab) {
          const g = grab;
          grab = null;
          controls.enabled = !walk;
          dom.style.cursor = "";
          if (g.moved) {
            down = null;
            g.door.target = g.got > 0.5 ? g.door.open : 0;
            setTip(false);
            return;
          }
        }
        const d = down;
        down = null;
        drag = null;
        if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 450) return;
        // A tap on marks too crowded to pick from comes closer to them, never opens or pulls the part behind them (a
        // fuse would come out of its clips).
        const crowd = crowdAt(e.clientX, e.clientY);
        if (crowd) {
          setTip(false);
          closer(crowd);
          return;
        }
        // A click that just misses a mark puts the lead on it anyway: the nearest mark within a fingertip (owner
        // 2027-01-02: "a better snap to place type of thing on leads").
        const snap = snapAt(e.clientX, e.clientY, e.pointerType === "touch" ? 36 : 26);
        if (snap) {
          setTip(false);
          onPickNow.current(snap, e.pointerType === "touch" ? "finger" : e.button === 2 ? "black" : "red");
          return;
        }
        const r = dom.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
        ray.far = Infinity;
        const hit = ray.intersectObjects(scene.children, true)[0];
        if (!hit) return;
        for (let x: InstanceType<typeof THREE.Object3D> | null = hit.object; x; x = x.parent) {
          if (x.userData?.laptop) { setTip(false); onToolNow.current?.(); return; }
        }
        const door = resolve(doorOf(hit.object));
        if (door) {
          door.target = door.target ? 0 : door.open;
          setTip(false);
          return;
        }
        setTip(false);
        if (walk) {
          if (hit.distance < 6) closer(hit.point);
          return;
        }
        const nearest = sections.filter((x) => x.id !== model.home).sort((a, b) => a.target.distanceTo(hit.point) - b.target.distanceTo(hit.point))[0];
        if (nearest && nearest.id !== viewNow.current && nearest.target.distanceTo(hit.point) < 1.6) {
          onViewNow.current(nearest.id);
          return;
        }
        // Already here: a tap that missed every mark leaves the camera where it is (it used to fly in toward the tapped
        // spot, which is the "weird" movement the owner saw in the control box). The wheel and a pinch come closer.
      };
      dom.addEventListener("pointerdown", onDown);
      // Scrolling over a terminal's marker comes closer too (QA 2026-12-24: the markers sit over the canvas, so a wheel
      // on one scrolled the page instead): the wheel goes on to the canvas.
      const stageEl = box.current;
      const onWheelOver = (e: WheelEvent) => {
        if (e.target === dom) return;
        e.preventDefault();
        dom.dispatchEvent(new WheelEvent("wheel", e));
      };
      stageEl?.addEventListener("wheel", onWheelOver, { passive: false });
      dom.addEventListener("pointerup", onUp);
      dom.addEventListener("pointermove", onLook);
      controls.addEventListener("start", () => setTip(false));

      const draco = new DRACOLoader();
      draco.setDecoderPath("/hvac-lab-draco/");
      // The site's security policy doesn't allow WebAssembly, so the decoder runs as plain JavaScript.
      draco.setDecoderConfig({ type: "js" });
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);
      loader.load(
        model.url,
        (gltf) => {
          if (stop) return;
          gltf.scene.traverse((o) => {
            const m = (o as { material?: { transparent?: boolean; opacity?: number; depthWrite?: boolean } }).material;
            if (m && m.opacity !== undefined && m.opacity < 1) { m.transparent = true; m.depthWrite = false; }
            const mesh = o as { castShadow?: boolean; receiveShadow?: boolean; isMesh?: boolean };
            if (mesh.isMesh) {
              mesh.receiveShadow = true;
              // The room's shell (walls, ceiling, floor, beams) would shade the whole room from a light above it.
              mesh.castShadow = !(m && m.transparent) && !/cmu|ceiling|slab|floor|mortar|window|beam|wainscot|wall/i.test(o.name);
            }
          });
          // Baked light (bake_ah.py): a part with a lightmap shows the film render's light, shadows and bounce, its own
          // colour times that light. glTF layouts read an image top row first, so the lightmap is not flipped.
          // The model's version (its URL's ?v=) goes on its lightmaps too: the site keeps these files a day and serves
          // them stale for a week, so a re-bake under the same names would otherwise reach browsers days late.
          const q = model.url.indexOf("?");
          const path = q < 0 ? model.url : model.url.slice(0, q);
          const ver = q < 0 ? "" : model.url.slice(q);
          const base = path.slice(0, path.lastIndexOf("/") + 1);
          const maps = new Map<string, InstanceType<typeof THREE.Texture>>();
          const lit = new Map<string, InstanceType<typeof THREE.MeshStandardMaterial>>();
          let baked = false;
          gltf.scene.traverse((o) => {
            const mesh = o as InstanceType<typeof THREE.Mesh>;
            if (!mesh.isMesh) return;
            const ud = (mesh.userData?.lightmap ? mesh.userData : mesh.parent?.userData) as { lightmap?: string; lm_scale?: number } | undefined;
            if (!ud?.lightmap || !mesh.geometry.getAttribute("uv")) return;
            baked = true;
            let tex = maps.get(ud.lightmap);
            if (!tex) {
              tex = new THREE.TextureLoader().load(base + ud.lightmap + ver);
              tex.flipY = false;
              tex.colorSpace = THREE.SRGBColorSpace;
              tex.channel = 0;
              tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
              maps.set(ud.lightmap, tex);
            }
            const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const next = list.map((m0) => {
              const m = m0 as InstanceType<typeof THREE.MeshStandardMaterial>;
              const key = `${m.uuid}|${ud.lightmap}|${ud.lm_scale}`;
              let own = lit.get(key);
              if (!own) {
                own = m.clone();
                own.lightMap = tex as InstanceType<typeof THREE.Texture>;
                own.lightMapIntensity = Number(ud.lm_scale ?? 1) * Math.PI * LM_GAIN;
                // Paint takes its light from the bake; metal keeps its reflections of the room.
                own.envMapIntensity = own.metalness > 0.5 ? 0.9 : 0.12;
                lit.set(key, own);
              }
              return own;
            });
            mesh.material = Array.isArray(mesh.material) ? next : next[0];
          });
          if (baked) {
            // The bake carries the light: the live lights stand down (the small parts, left unbaked, keep the room probe).
            fill.intensity = 0;
            sun.intensity = 0;
            sun.castShadow = false;
          }
          gltf.scene.updateMatrixWorld(true);
          // The filters' media, its own material per filter so a loaded filter shows grey-brown with dust.
          gltf.scene.traverse((o) => {
            const mesh = o as InstanceType<typeof THREE.Mesh>;
            if (!mesh.isMesh) return;
            const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const next = list.map((m) => {
              if (!/FILTER_MEDIA/i.test(m.name)) return m;
              const own = (m as InstanceType<typeof THREE.MeshStandardMaterial>).clone();
              const amount = /FINAL/i.test(m.name) ? dust.final : dust.pre;
              // Dust laid into the media where the air enters: blotchy grey-brown buildup, darker in patches, that
              // grows with the loading (a clean filter stays its own white).
              own.onBeforeCompile = (shader) => {
                shader.uniforms.uDust = amount;
                shader.vertexShader = shader.vertexShader
                  .replace("#include <common>", "#include <common>\nvarying vec3 vDustPos;")
                  .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvDustPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
                shader.fragmentShader = shader.fragmentShader
                  .replace("#include <common>", `#include <common>
uniform float uDust;
varying vec3 vDustPos;
float dHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float dNoise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dHash(i), dHash(i + vec3(1,0,0)), f.x), mix(dHash(i + vec3(0,1,0)), dHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(dHash(i + vec3(0,0,1)), dHash(i + vec3(1,0,1)), f.x), mix(dHash(i + vec3(0,1,1)), dHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`)
                  .replace("#include <color_fragment>", `#include <color_fragment>
{
  float n = 0.55 * dNoise(vDustPos * 9.0) + 0.3 * dNoise(vDustPos * 31.0) + 0.15 * dNoise(vDustPos * 97.0);
  float d = clamp(uDust * (0.55 + 0.9 * n), 0.0, 0.94);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.155, 0.115) * (0.75 + 0.5 * n), d);
}`);
              };
              media += 1;
              return own;
            });
            mesh.material = Array.isArray(mesh.material) ? next : next[0];
          });
          const hinged: InstanceType<typeof THREE.Object3D>[] = [];
          gltf.scene.traverse((o) => {
            if (o.userData?.door) hinged.push(o);
            const g = (o as { geometry?: { computeBoundsTree?: () => void } }).geometry;
            if (g) (g as unknown as { boundsTree?: unknown }).boundsTree = BVH.MeshBVH ? new BVH.MeshBVH(g as never) : undefined;
          });
          for (const o of hinged) {
            const cover = o.userData.kind === "cover" || o.userData.kind === "filter" || o.userData.kind === "fuse";
            const pivot = new THREE.Group();
            if (cover) {
              // Its pivot at its middle, so it can be carried and set down.
              const mid = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
              pivot.position.copy(mid);
            } else {
              const [hx, hz] = o.userData.hinge as [number, number];
              pivot.position.set(hx, 0, hz);
            }
            (o.parent ?? gltf.scene).add(pivot);
            pivot.updateMatrixWorld(true);
            pivot.attach(o);
            if (o.userData.kind === "fuse") {
              // A Class CC fuse is 10 mm across, a few pixels from where you stand (QA 2026-12-24: a drag on it turned
              // the view instead): an invisible box a little bigger than the fuse takes the grab.
              const bb = new THREE.Box3().setFromObject(o);
              const sz = bb.getSize(new THREE.Vector3());
              const grabBox = new THREE.Mesh(new THREE.BoxGeometry(Math.max(sz.x, 0.03), sz.y + 0.012, Math.max(sz.z, 0.019)), new THREE.MeshBasicMaterial());
              grabBox.visible = false;
              grabBox.userData.grabBox = true;
              pivot.add(grabBox);
              grabBox.position.copy(pivot.worldToLocal(bb.getCenter(new THREE.Vector3())));
            }
            pivot.userData.home = pivot.position.clone();
            const drop = o.userData.drop as [number, number, number] | undefined;
            pivot.userData.drop = drop ? new THREE.Vector3(...drop) : pivot.position.clone().add(new THREE.Vector3(-0.3, -0.5, 0));
            const filter = o.userData.kind === "filter";
            const slide = o.userData.slide as [number, number, number] | undefined;
            doors.push({
              pivot, open: cover ? 1 : ((o.userData.open_deg as number) * Math.PI) / 180, cover, target: 0, at: 0,
              slide: slide ? new THREE.Vector3(...slide) : new THREE.Vector3(-0.16, 0, 0),
              lean: typeof o.userData.lean === "number" ? (o.userData.lean as number) : filter ? 0 : -0.2,
              track: filter ? String(o.userData.track) : undefined, order: filter ? Number(o.userData.order) : undefined,
              id: String(o.userData.door),
              rot: Array.isArray(o.userData.rot) ? new THREE.Euler(...(o.userData.rot as [number, number, number])) : undefined,
            });
          }
          scene.add(gltf.scene);
          if (model.laptop) scene.add(buildLaptop(THREE, model.laptop));
          // A call that opens on a section (the air handler's control panel) finds it open, as going to it does: the
          // doors only opened on a tab change, so the first look was at a shut door with nothing to test.
          for (const id of model.opens?.[viewNow.current] ?? []) {
            const d = doors.find((q) => q.id === id);
            if (d && !d.target) d.target = d.open;
          }
          setLoaded(1);
        },
        (e) => { if (e.total) setLoaded(Math.min(0.99, e.loaded / e.total)); },
        () => setFailed(true),
      );

      const size = () => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(h, 1);
        camera.updateProjectionMatrix();
      };
      size();
      const ro = new ResizeObserver(size);
      ro.observe(el);

      const v = new THREE.Vector3();
      const world = new Map(points.map((p) => [p.id, new THREE.Vector3(...toThree(p.world as readonly number[]))] as const));
      let raf = 0;
      let last = 0;
      let dirtShown = -1;
      let tick = 0;
      const hidden = new Map<string, boolean>();
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        if (flight) {
          const k = Math.min(1, (now - flight.start) / 700);
          const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
          camera.position.lerpVectors(flight.from.p, flight.to.pos, e);
          controls.target.lerpVectors(flight.from.t, flight.to.tar, e);
          camera.fov = flight.from.fov + (flight.to.fov - flight.from.fov) * e;
          camera.updateProjectionMatrix();
          if (k >= 1) {
            lockOn(flight.lock);
            flight = null;
          }
        }
        const dt = Math.min(0.05, (now - (last || now)) / 1000);
        last = now;
        if (walk) {
          const crouch = keys.has("ShiftLeft") || keys.has("ShiftRight");
          const run = crouch ? 0.7 : 1.4;
          eye += ((crouch ? 1.0 : EYE) - eye) * Math.min(1, dt * 10);
          if (rise !== 0 || lift > 0) {
            rise -= 9.8 * dt;
            lift += rise * dt;
            if (lift <= 0) { lift = 0; rise = 0; }
          }
          const fwd = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) - joy.current.y;
          // A and D (and the side arrows) turn you, as in a game, so the mouse isn't needed to look around (owner
          // 2026-12-23); Q and E step sideways.
          const turn = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
          yaw -= turn * 1.8 * dt;
          const side = (keys.has("KeyE") ? 1 : 0) - (keys.has("KeyQ") ? 1 : 0) + joy.current.x;
          const ahead = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
          const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
          const move = ahead.multiplyScalar(fwd).add(right.multiplyScalar(side));
          if (move.lengthSq() > 1) move.normalize();
          move.multiplyScalar(run * dt);
          if (auto) {
            const to = auto.pos.clone().sub(camera.position).setY(0);
            const left = to.length();
            move.copy(left > 1e-3 ? to.multiplyScalar(Math.min(1, (2.6 * dt) / left)) : to);
            // Turn to face the spot as you go.
            const y0 = yaw;
            const p0 = pitch;
            face(new THREE.Vector3(camera.position.x, eye + lift, camera.position.z), auto.look);
            let dy = yaw - y0;
            dy = Math.atan2(Math.sin(dy), Math.cos(dy));
            const k = Math.min(1, dt * 8);
            yaw = y0 + dy * k;
            pitch = p0 + (pitch - p0) * k;
            if (left < 0.02 && Math.abs(dy) < 0.01) {
              // There, or as near as the room lets you: look closer, as if from a hand's length (25 cm), so terminals a
              // couple of centimetres apart (a fuse block's) spread out enough to pick from in the walking lens.
              const far = camera.position.distanceTo(auto.look);
              lens = Math.min(WIDE, Math.max(15, (2 * Math.atan(Math.tan(((WIDE / 2) * Math.PI) / 180) * (0.25 / far)) * 180) / Math.PI));
              focus = lens < WIDE ? auto.look.clone() : null;
              auto = null;
            }
          }
          // Each direction on its own, so you slide along a wall instead of sticking to it.
          for (const axis of [new THREE.Vector3(move.x, 0, 0), new THREE.Vector3(0, 0, move.z)]) {
            const len = axis.length();
            if (len < 1e-5) continue;
            if (!blocked(camera.position, axis.clone().normalize(), len + 0.28)) camera.position.add(axis);
            else if (auto) auto.pos.copy(camera.position);
          }
          clampRoom(camera.position).setY(eye + lift);
          // A close look stays on its spot as your eyes go down (crouching) and up (a jump).
          if (focus && !auto && !drag) {
            const y0 = yaw;
            face(camera.position, focus);
            yaw = y0;
          }
          camera.rotation.set(pitch, yaw, 0, "YXZ");
          if (!flight && Math.abs(camera.fov - lens) > 0.05) {
            camera.fov += (lens - camera.fov) * Math.min(1, dt * 8);
            camera.updateProjectionMatrix();
          }
        } else {
          controls.update();
          // Turning the unit never takes the camera through the room's walls, floor or ceiling.
          const before = camera.position.clone();
          clampRoom(camera.position);
          camera.position.y = Math.max(0.2, Math.min(4.1, camera.position.y));
          if (!before.equals(camera.position)) camera.lookAt(controls.target);
        }
        if (dirtShown !== dirtNow.current && media) {
          dirtShown = dirtNow.current;
          const k = Math.max(0, Math.min(1, dirtShown));
          dust.pre.value = k;
          dust.final.value = k * 0.55;
        }
        for (const d of doors) {
          if (Math.abs(d.at - d.target) > 0.001) {
            d.at += (d.target - d.at) * 0.16;
            if (Math.abs(d.at - d.target) <= 0.001) d.at = d.target;
            if (d.cover) {
              // Out toward you first, then down to the floor, leaning back against the unit's base.
              const home = d.pivot.userData.home as InstanceType<typeof THREE.Vector3>;
              const drop = d.pivot.userData.drop as InstanceType<typeof THREE.Vector3>;
              const split = d.track ? 0.55 : 0.3;
              const out = Math.min(1, d.at / split);
              const down = Math.max(0, (d.at - split) / (1 - split));
              const ox = home.x + d.slide.x * out;
              const oy = home.y + d.slide.y * out;
              const oz = home.z + d.slide.z * out;
              d.pivot.position.set(ox + (drop.x - (home.x + d.slide.x)) * down, oy + (drop.y - (home.y + d.slide.y)) * down, oz + (drop.z - (home.z + d.slide.z)) * down);
              if (d.rot) d.pivot.rotation.set(d.rot.x * down, d.rot.y * down, d.rot.z * down);
              else d.pivot.rotation.z = d.lean * down;
            } else {
              d.pivot.rotation.y = d.at;
            }
          }
        }
        renderer.render(scene, camera);
        // Each point's button follows its 3D spot; only points near where you're looking show.
        const w = el.clientWidth;
        const h = el.clientHeight;
        const reach = 0.45 + 0.42 * camera.position.distanceTo(controls.target);
        // Walking, the points within arm's reach and a few steps show.
        // A few times a second: is anything (a closed door, the casing) between the eye and each point?
        // Every frame while a door or a cover is moving, so what it uncovers shows as it opens.
        const look = (tick += 1) % 6 === 0 || doors.some((d) => d.at !== d.target);
        const placed: { b: HTMLElement; x: number; y: number }[] = [];
        for (const [id, b] of buttons.current) {
          const p = world.get(id);
          if (!p) continue;
          v.copy(p).project(camera);
          const near = walk ? p.distanceTo(camera.position) < 3.2 : p.distanceTo(controls.target) < reach;
          const onScreen = v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02;
          if (look && near && onScreen) {
            const dist = camera.position.distanceTo(p);
            ray.set(camera.position, p.clone().sub(camera.position).normalize());
            // (4 cm short of the point: a terminal's own screw head, just in front of its point, hid it from some angles.)
            ray.far = Math.max(0, dist - 0.04);
            hidden.set(id, solid(ray.intersectObjects(scene.children, true)).length > 0);
          }
          // A point holding a lead stays drawn on its terminal whenever it is in front of you, near or far, behind the
          // casing or not: the lead stays put as you walk, crouch and turn. (Hidden, the lead jumped off to the edge and
          // back as you moved: owner 2027-01-02, "they were just falling off ... moving around like crouching and looking
          // at the supply air sensors".)
          const holds = leadIds.current.includes(id);
          const show = onScreen && (holds || (near && !hidden.get(id)));
          const sx = v.z < 1 ? ((v.x + 1) / 2) * w : w / 2;
          // Behind you, a held point sits below the picture, so its lead rests along the bottom edge.
          const sy = v.z < 1 ? ((1 - v.y) / 2) * h : h + 60;
          if (show) placed.push({ b, x: sx, y: sy });
          b.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%)`;
          if (b.dataset.shown !== String(show)) {
            b.dataset.shown = String(show);
            b.style.visibility = show ? "visible" : "hidden";
            if (show) b.setAttribute("data-near", ""); else b.removeAttribute("data-near");
          }
        }
        // Each mark's clickable circle is never wider than the gap to its nearest neighbour, so a click can only land on
        // the mark under it (owner 2026-12-24: on the disconnect's fuses, 21 px apart, the 30 px circles overlapped and a
        // lead went on the fuse next door). Too close to tell apart (a drive's terminals from across the room), a mark is
        // a small dot that takes no lead: a click there steps you in, where they spread out again.
        if (look) {
          for (const a of placed) {
            let gap = 30;
            for (const c of placed) if (c !== a) gap = Math.min(gap, Math.hypot(c.x - a.x, c.y - a.y) - 1);
            const hit = Math.max(0, Math.round(gap));
            if (a.b.dataset.hit !== String(hit)) {
              a.b.dataset.hit = String(hit);
              a.b.style.setProperty("--hit", `${Math.max(12, hit)}px`);
            }
            const tight = hit < 12;
            if ((a.b.dataset.tight === "1") !== tight) a.b.dataset.tight = tight ? "1" : "0";
          }
          const only = placed.length > 0 && placed.every((a) => a.b.dataset.tight === "1");
          if (only !== crowdedNow.current) {
            crowdedNow.current = only;
            setCrowded(only);
          }
        }
      };
      raf = requestAnimationFrame(frame);
      cleanup = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("keydown", onKey);
        window.removeEventListener("keyup", onKey);
        window.removeEventListener("blur", onBlur);
        dom.removeEventListener("pointermove", onLook);
        dom.removeEventListener("pointerdown", onDown);
        stageEl?.removeEventListener("wheel", onWheelOver);
        dom.removeEventListener("pointerup", onUp);
        ro.disconnect();
        controls.dispose();
        draco.dispose();
        pmrem.dispose();
        scene.traverse((o) => {
          const g = (o as { geometry?: { dispose: () => void } }).geometry;
          g?.dispose();
          const m = (o as { material?: { dispose: () => void } }).material;
          m?.dispose();
        });
        renderer.dispose();
      };
    })().catch(() => setFailed(true));
    return () => {
      stop = true;
      cleanup();
    };
    // The scene is built once per model; the view only flies the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model.url]);

  // A section tab, a hint or a placed lead turns the camera to that part of the unit.
  useEffect(() => {
    flyTo.current?.(view);
  }, [view]);

  const lit = useMemo(() => new Set(over?.nodes ?? []), [over]);
  return (
    <div ref={box} className={`${styles.stage} ${styles.stage3d}`} data-stage data-crowded={crowded ? "1" : undefined} onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={canvas} className={styles.canvas3d} aria-label="The air handler in 3D: drag to turn it, pinch or scroll to come closer." />
      {loaded >= 1 ? (
        <button
          type="button"
          className={styles.walk3d}
          aria-pressed={walking}
          onClick={() => { const next = !walking; setWalking(next); setTip(false); walkSet.current?.(next); }}
        >
          {walking ? "Turn the unit" : "Walk around"}
        </button>
      ) : null}
      {walking ? (
        <p className={styles.tip3d}>{coarse ? "Left stick to walk \u00b7 drag to look around" : "W and S walk \u00b7 A and D turn \u00b7 Q and E step sideways \u00b7 Space jumps \u00b7 Shift crouches \u00b7 drag to look"}</p>
      ) : null}
      {walking && coarse ? <Stick onMove={steer} /> : null}
      {loaded >= 1 && tip && !walking ? (
        <p className={styles.tip3d}>Drag to turn it &middot; pinch or scroll to come closer &middot; tap a part to go to it &middot; tap a door, a cover or a filter to open or pull it</p>
      ) : null}
      {loaded >= 1 && crowded ? (
        <p className={styles.crowd3d}>{coarse ? "Tap the small dots to come closer to them" : "Click the small dots to come closer to them"}</p>
      ) : null}
      {loaded < 1 ? (
        <p className={styles.loading3d} role="status">{failed ? "The 3D model didn\u2019t load. The pictures still work." : `Loading the 3D unit\u2026 ${Math.round(loaded * 100)}%`}</p>
      ) : null}
      <div className={styles.spots3d}>
        {points.map((p) => {
          const open = fits(kit, p, mode);
          if (!open) return null;
          const node = nodeOf(p);
          // The lead's own spot solid; the same wire landed elsewhere a faint ring in the lead's colour.
          const lead = sameSpot(red, p) ? styles.red : sameSpot(black, p) ? styles.black : "";
          const along = lead ? "" : wired(p, red) ? styles.alongRed : wired(p, black) ? styles.alongBlack : "";
          const on = over?.exact && over.from === "unit" ? over.point?.id === p.id : Boolean(node && lit.has(node));
          return (
            <button
              key={p.id}
              ref={(b) => { if (b) buttons.current.set(p.id, b); else buttons.current.delete(p.id); }}
              type="button"
              data-spot={p.id}
              data-fits
              aria-label={full(p)}
              aria-pressed={Boolean(lead)}
              className={`${styles.spot} ${styles.spot3d} ${lead} ${along} ${p.id === red?.id || p.id === black?.id ? styles.leadAt : ""} ${p.spot.kind === "look" ? styles.quiet : ""} ${glow === p.id || marked.has(p.id) ? styles.glow : ""} ${on ? styles.here : ""}`}
              style={{ visibility: "hidden" } as CSSProperties}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") onOver({ from: "unit", nodes: nodesNear(kit, p), exact: true, name: full(p), point: p }); }}
              onPointerLeave={() => onOver(null)}
              // A mark pressed with the mouse or a finger lets go of the keyboard's focus: held, Space (the walk's jump) or
              // Enter pressed the mark again and took its lead off (owner 2027-01-01: "the leads keep falling off").
              onPointerUp={(e) => { e.stopPropagation(); e.currentTarget.blur(); onPick(p.id, e.pointerType === "touch" ? "finger" : e.button === 2 ? "black" : "red"); }}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(p.id, e.shiftKey ? "black" : "red"); } }}
            >
              <span>{full(p)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The phone's thumb stick: push it to walk (up is forward). */
function Stick({ onMove }: { readonly onMove: (x: number, y: number) => void }) {
  const [at, setAt] = useState({ x: 0, y: 0 });
  const base = useRef<HTMLDivElement>(null);
  const move = (e: ReactPointerEvent) => {
    const r = base.current?.getBoundingClientRect();
    if (!r) return;
    const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const k = Math.min(1, 1 / Math.max(1e-6, Math.hypot(dx, dy)));
    const x = dx * Math.min(1, k);
    const y = dy * Math.min(1, k);
    onMove(x, y);
    setAt({ x, y });
  };
  const stop = () => { onMove(0, 0); setAt({ x: 0, y: 0 }); };
  return (
    <div
      ref={base}
      className={styles.stick3d}
      role="presentation"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={(e) => { if (e.buttons || e.pointerType === "touch") move(e); }}
      onPointerUp={stop}
      onPointerCancel={stop}
    >
      <span style={{ transform: `translate(${at.x * 34}px, ${at.y * 34}px)` }} />
    </div>
  );
}

/** Whether a mark is on the same wire as a lead (the same node). */
function wired(a: Point, b: Point | null): boolean {
  return a.spot.kind === "terminal" && b?.spot.kind === "terminal" && a.spot.node === b.spot.node;
}

/**
 * The service laptop (owner 2026-12-23: "a computer on a magnetic holding board ... when you click it it will show all
 * of the controls ... That is how we do it in the field"): a 13 in. laptop open on a magnetic tray stuck to the
 * casing above the control panel, its screen showing the controller's points. Built here rather than in the model so
 * it can be clicked. `at` is the tray's middle against the casing, Blender coordinates (the casing faces -x).
 */
function buildLaptop(THREE: typeof import("three"), at: readonly number[]) {
  const g = new THREE.Group();
  g.userData.laptop = true;
  const mat = (c: number, rough = 0.5, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
  // A box in Blender sizes (x out from the casing, y along it, z up) at a Blender point.
  const box = (sx: number, sy: number, sz: number, cx: number, cy: number, cz: number, m: InstanceType<typeof THREE.Material>) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sz, sy), m);
    b.position.set(cx, cz, -cy);
    b.castShadow = true;
    b.receiveShadow = true;
    return b;
  };
  const [x0, y0, z0] = at;
  const black = mat(0x18191b, 0.55);
  // The holder: a black steel back plate held by magnets, a tray with a lip.
  g.add(box(0.006, 0.34, 0.2, x0 - 0.003, y0, z0 + 0.09, black));
  g.add(box(0.25, 0.34, 0.008, x0 - 0.125, y0, z0 - 0.004, black));
  g.add(box(0.008, 0.34, 0.03, x0 - 0.246, y0, z0 + 0.011, black));
  // The laptop: its base on the tray, the screen up and tilted back a little.
  const shell = mat(0x3a3d42, 0.4, 0.3);
  g.add(box(0.215, 0.305, 0.016, x0 - 0.125, y0, z0 + 0.008, shell));
  g.add(box(0.12, 0.27, 0.002, x0 - 0.155, y0, z0 + 0.0165, mat(0x1d1f22, 0.7)));
  const screen = new THREE.Group();
  const hinge = new THREE.Vector3(x0 - 0.03, z0 + 0.016, -y0);
  screen.position.copy(hinge);
  screen.rotation.z = -0.17; // leaning back toward the casing
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.205, 0.305), shell);
  lid.position.set(0, 0.1025, 0);
  lid.castShadow = true;
  screen.add(lid);
  // The display: the controller's points, the way a service tool shows them.
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 340;
  const k = c.getContext("2d");
  if (k) {
    k.fillStyle = "#0f1720"; k.fillRect(0, 0, 512, 340);
    k.fillStyle = "#24364c"; k.fillRect(0, 0, 512, 40);
    k.fillStyle = "#e8eef5"; k.font = "bold 20px sans-serif"; k.fillText("AHU-1  \u00b7  UC600 service", 14, 27);
    k.fillStyle = "#59d18a"; k.beginPath(); k.arc(490, 20, 7, 0, Math.PI * 2); k.fill();
    const rows = [["Supply fan", "On"], ["Discharge air", "55.2 \u00b0F"], ["Duct static", "1.50 in."], ["CHW valve", "42 %"], ["HW valve", "0 %"], ["OA damper", "30 %"], ["Alarms", "None"]];
    k.font = "18px sans-serif";
    rows.forEach(([a, b], i) => {
      const y = 76 + i * 38;
      k.fillStyle = i % 2 ? "#152030" : "#19263a"; k.fillRect(10, y - 24, 492, 34);
      k.fillStyle = "#b9c6d6"; k.fillText(a, 22, y);
      k.fillStyle = "#ffffff"; k.fillText(b, 360, y);
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.18), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  glass.position.set(-0.0036, 0.105, 0);
  glass.rotation.y = -Math.PI / 2;
  screen.add(glass);
  g.add(screen);
  return g;
}

