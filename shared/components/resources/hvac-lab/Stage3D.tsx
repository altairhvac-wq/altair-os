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
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import type { Hand, Point } from "@/shared/lib/hvac-lab/kit";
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
};

/** Blender's z-up metres to three's y-up. */
const toThree = (p: readonly number[]) => [p[0], p[2], -p[1]] as const;
const full = (p: Point) => (p.group === "Look" || p.group === "Amps" ? p.label : p.group === p.label ? p.label : `${p.group}, ${p.label}`);

export function Stage3D({ model, view, mode, red, black, glow, marked, over, onOver, onPick, onView }: Props) {
  const kit = useKit();
  const points = useMemo(() => (kit.points as readonly Point[]).filter((p) => p.world), [kit.points]);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const flyTo = useRef<((view: string) => void) | null>(null);
  const [loaded, setLoaded] = useState(0);
  const [failed, setFailed] = useState(false);
  const [tip, setTip] = useState(true);
  const viewNow = useRef(view);
  const onViewNow = useRef(onView);
  useEffect(() => {
    viewNow.current = view;
    onViewNow.current = onView;
  }, [view, onView]);

  useEffect(() => {
    let stop = false;
    let cleanup = () => {};
    (async () => {
      const THREE = await import("three");
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const { DRACOLoader } = await import("three/examples/jsm/loaders/DRACOLoader.js");
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
      // Line-of-sight checks many times a second (is a point behind a door or the casing?) need a fast ray test.
      const BVH = await import("three-mesh-bvh");
      THREE.Mesh.prototype.raycast = BVH.acceleratedRaycast;
      if (stop || !canvas.current || !box.current) return;
      const el = box.current;
      const renderer = new THREE.WebGLRenderer({ canvas: canvas.current, antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.82;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x1b1d1a);
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.55;
      scene.add(new THREE.HemisphereLight(0xfff4e0, 0x3a342a, 0.75));
      // Daylight through the window wall (+x in the room) and the high-bays overhead.
      const sun = new THREE.DirectionalLight(0xfff1dd, 1.5);
      sun.position.set(8, 6, 2);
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

      const place = (v: string) => {
        const at = model.views[v] ?? model.views[model.home];
        if (!at) return null;
        // The same camera the picture was rendered from: its place, its target and its lens (a 36 mm wide sensor).
        const pos = new THREE.Vector3(...toThree(at.camera));
        const tar = new THREE.Vector3(...toThree(at.target));
        const fov = (2 * Math.atan(16.4 / at.lens_mm) * 180) / Math.PI;
        return { pos, tar, fov };
      };
      const first = place(view) ?? place(model.home);
      if (first) {
        camera.position.copy(first.pos);
        controls.target.copy(first.tar);
        camera.fov = first.fov;
      }
      type Spot = { readonly pos: InstanceType<typeof THREE.Vector3>; readonly tar: InstanceType<typeof THREE.Vector3>; readonly fov: number };
      let flight: { from: { p: InstanceType<typeof THREE.Vector3>; t: InstanceType<typeof THREE.Vector3>; fov: number }; to: Spot; start: number } | null = null;
      const fly = (to: Spot) => {
        flight = { from: { p: camera.position.clone(), t: controls.target.clone(), fov: camera.fov }, to, start: performance.now() };
      };
      flyTo.current = (v: string) => {
        const to = place(v);
        if (to) fly(to);
      };

      // A tap (not a drag) on a part: to its section, or, in the section you're in, in close to the spot.
      const ray = new THREE.Raycaster();
      ray.firstHitOnly = true;
      // The doors: closed until you open them (owner 2026-12-22: you open the panel to find what's behind it).
      // A door swings on its hinge; a cover (the drive's) lifts off and is set down on the floor beside the unit.
      type Door = { readonly pivot: InstanceType<typeof THREE.Group>; readonly open: number; readonly cover: boolean; target: number; at: number };
      const doors: Door[] = [];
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
      const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
      const onUp = (e: PointerEvent) => {
        const d = down;
        down = null;
        if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 450) return;
        const r = dom.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
        ray.far = Infinity;
        const hit = ray.intersectObjects(scene.children, true)[0];
        if (!hit) return;
        const door = doorOf(hit.object);
        if (door) {
          door.target = door.target ? 0 : door.open;
          setTip(false);
          return;
        }
        setTip(false);
        const nearest = sections.filter((x) => x.id !== model.home).sort((a, b) => a.target.distanceTo(hit.point) - b.target.distanceTo(hit.point))[0];
        if (nearest && nearest.id !== viewNow.current && nearest.target.distanceTo(hit.point) < 1.6) {
          onViewNow.current(nearest.id);
          return;
        }
        // Already here: step in toward the tapped spot, a hand's length or two away, looking at it.
        const away = Math.max(0.18, Math.min(0.55, camera.position.distanceTo(hit.point) * 0.45));
        const pos = hit.point.clone().add(camera.position.clone().sub(hit.point).normalize().multiplyScalar(away));
        fly({ pos, tar: hit.point.clone(), fov: Math.min(camera.fov, 50) });
      };
      dom.addEventListener("pointerdown", onDown);
      dom.addEventListener("pointerup", onUp);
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
          });
          gltf.scene.updateMatrixWorld(true);
          const hinged: InstanceType<typeof THREE.Object3D>[] = [];
          gltf.scene.traverse((o) => {
            if (o.userData?.door) hinged.push(o);
            const g = (o as { geometry?: { computeBoundsTree?: () => void } }).geometry;
            if (g) (g as unknown as { boundsTree?: unknown }).boundsTree = BVH.MeshBVH ? new BVH.MeshBVH(g as never) : undefined;
          });
          for (const o of hinged) {
            const cover = o.userData.kind === "cover";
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
            pivot.userData.home = pivot.position.clone();
            const drop = o.userData.drop as [number, number, number] | undefined;
            pivot.userData.drop = drop ? new THREE.Vector3(...drop) : pivot.position.clone().add(new THREE.Vector3(-0.3, -0.5, 0));
            doors.push({ pivot, open: cover ? 1 : ((o.userData.open_deg as number) * Math.PI) / 180, cover, target: 0, at: 0 });
          }
          scene.add(gltf.scene);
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
          if (k >= 1) flight = null;
        }
        controls.update();
        for (const d of doors) {
          if (Math.abs(d.at - d.target) > 0.001) {
            d.at += (d.target - d.at) * 0.16;
            if (Math.abs(d.at - d.target) <= 0.001) d.at = d.target;
            if (d.cover) {
              // Out toward you first, then down to the floor, leaning back against the unit's base.
              const home = d.pivot.userData.home as InstanceType<typeof THREE.Vector3>;
              const drop = d.pivot.userData.drop as InstanceType<typeof THREE.Vector3>;
              const out = Math.min(1, d.at / 0.3);
              const down = Math.max(0, (d.at - 0.3) / 0.7);
              d.pivot.position.set(home.x - 0.16 * out + (drop.x - home.x + 0.16) * down, home.y + (drop.y - home.y) * down, home.z + (drop.z - home.z) * down);
              d.pivot.rotation.z = -0.2 * down;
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
        // A few times a second: is anything (a closed door, the casing) between the eye and each point?
        // Every frame while a door or a cover is moving, so what it uncovers shows as it opens.
        const look = (tick += 1) % 6 === 0 || doors.some((d) => d.at !== d.target);
        for (const [id, b] of buttons.current) {
          const p = world.get(id);
          if (!p) continue;
          v.copy(p).project(camera);
          const near = p.distanceTo(controls.target) < reach;
          const onScreen = v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02;
          if (look && near && onScreen) {
            const dist = camera.position.distanceTo(p);
            ray.set(camera.position, p.clone().sub(camera.position).normalize());
            ray.far = Math.max(0, dist - 0.02);
            hidden.set(id, ray.intersectObjects(scene.children, true).length > 0);
          }
          const show = near && onScreen && !hidden.get(id);
          b.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -50%)`;
          if (b.dataset.shown !== String(show)) {
            b.dataset.shown = String(show);
            b.style.visibility = show ? "visible" : "hidden";
            if (show) b.setAttribute("data-near", ""); else b.removeAttribute("data-near");
          }
        }
      };
      raf = requestAnimationFrame(frame);
      cleanup = () => {
        cancelAnimationFrame(raf);
        dom.removeEventListener("pointerdown", onDown);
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
    <div ref={box} className={`${styles.stage} ${styles.stage3d}`} data-stage onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={canvas} className={styles.canvas3d} aria-label="The air handler in 3D: drag to turn it, pinch or scroll to come closer." />
      {loaded >= 1 && tip ? (
        <p className={styles.tip3d}>Drag to turn it &middot; pinch or scroll to come closer &middot; tap a part to go to it &middot; tap a door or a cover to open it</p>
      ) : null}
      {loaded < 1 ? (
        <p className={styles.loading3d} role="status">{failed ? "The 3D model didn\u2019t load. The pictures still work." : `Loading the 3D unit\u2026 ${Math.round(loaded * 100)}%`}</p>
      ) : null}
      <div className={styles.spots3d}>
        {points.map((p) => {
          const open = fits(kit, p, mode);
          if (!open) return null;
          const node = nodeOf(p);
          const lead = p.id === red?.id || (p.spot.kind === "terminal" && red?.spot.kind === "terminal" && red.spot.node === p.spot.node) ? styles.red
            : p.id === black?.id || (p.spot.kind === "terminal" && black?.spot.kind === "terminal" && black.spot.node === p.spot.node) ? styles.black : "";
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
              className={`${styles.spot} ${styles.spot3d} ${lead} ${p.spot.kind === "look" ? styles.quiet : ""} ${glow === p.id || marked.has(p.id) ? styles.glow : ""} ${on ? styles.here : ""}`}
              style={{ visibility: "hidden" } as CSSProperties}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") onOver({ from: "unit", nodes: nodesNear(kit, p), exact: true, name: full(p), point: p }); }}
              onPointerLeave={() => onOver(null)}
              onPointerUp={(e) => { e.stopPropagation(); onPick(p.id, e.pointerType === "touch" ? "finger" : e.button === 2 ? "black" : "red"); }}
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
