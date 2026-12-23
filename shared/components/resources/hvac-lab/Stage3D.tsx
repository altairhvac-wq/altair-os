"use client";

/**
 * The bench's 3D view (owner 2026-12-22: "Build the 3D air handler first"): the unit's scene as one real-time model
 * (exported from its Blender scene by export_glb.py), turned with a mouse or a finger, with every test point drawn as a
 * button at its 3D position. The buttons are the same kind the pictures use ([data-spot], [data-fits]), so the leads,
 * the meter, the hints and the schematic's two-way link work here unchanged: one bench, one engine.
 *
 * Only the points near where you're looking show, so the overview isn't a cloud of dots: the section tabs fly the
 * camera to each part of the unit (the same cameras the pictures were rendered from).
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
};

/** Blender's z-up metres to three's y-up. */
const toThree = (p: readonly number[]) => [p[0], p[2], -p[1]] as const;
const full = (p: Point) => (p.group === "Look" || p.group === "Amps" ? p.label : p.group === p.label ? p.label : `${p.group}, ${p.label}`);

export function Stage3D({ model, view, mode, red, black, glow, marked, over, onOver, onPick }: Props) {
  const kit = useKit();
  const points = useMemo(() => (kit.points as readonly Point[]).filter((p) => p.world), [kit.points]);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const flyTo = useRef<((view: string) => void) | null>(null);
  const [loaded, setLoaded] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stop = false;
    let cleanup = () => {};
    (async () => {
      const THREE = await import("three");
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const { DRACOLoader } = await import("three/examples/jsm/loaders/DRACOLoader.js");
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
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
      controls.minDistance = 0.25;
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
      flyTo.current = (v: string) => {
        const to = place(v);
        if (to) flight = { from: { p: camera.position.clone(), t: controls.target.clone(), fov: camera.fov }, to, start: performance.now() };
      };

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
        renderer.render(scene, camera);
        // Each point's button follows its 3D spot; only points near where you're looking show.
        const w = el.clientWidth;
        const h = el.clientHeight;
        const reach = 0.45 + 0.42 * camera.position.distanceTo(controls.target);
        for (const [id, b] of buttons.current) {
          const p = world.get(id);
          if (!p) continue;
          v.copy(p).project(camera);
          const near = p.distanceTo(controls.target) < reach;
          const onScreen = v.z < 1 && Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02;
          const show = near && onScreen;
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
