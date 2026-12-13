"use client";

import Image from "next/image";
import { type CSSProperties, useCallback, useMemo, useState } from "react";
import { displayText, type FurnaceState } from "@/shared/lib/hvac-lab/furnace";
import { type Point, POINTS, type ViewId, VIEWS } from "@/shared/lib/hvac-lab/points";
import styles from "./lab.module.css";
import { ZoomBox } from "./ZoomBox";

const PICTURES = "/marketing/hvac-lab";
export const PICTURE = { width: 1760, height: 1600 } as const;

type Props = {
  readonly view: ViewId;
  readonly f: FurnaceState;
  readonly looseWire: boolean;
  readonly red: Point | null;
  readonly black: Point | null;
  readonly showCodes: boolean;
  readonly glow: string | null;
  /** Points a hint is talking about. */
  readonly marked: ReadonlySet<string>;
  readonly onPick: (id: string) => void;
};

/** The points of one view, grouped the way the buttons under the picture are. */
export function groupsOf(view: ViewId): readonly { readonly name: string; readonly points: readonly Point[] }[] {
  const groups = new Map<string, Point[]>();
  for (const p of POINTS) if (p.view === view) groups.set(p.group, [...(groups.get(p.group) ?? []), p]);
  return [...groups].map(([name, points]) => ({ name, points }));
}

export function Stage({ view, f, looseWire, red, black, showCodes, glow, marked, onPick }: Props) {
  const [zoom, setZoom] = useState({ k: 1, pixels: 600 });
  const onZoom = useCallback((k: number, pixels: number) => setZoom((z) => (z.k === k && z.pixels === pixels ? z : { k, pixels })), []);
  const info = VIEWS.find((v) => v.id === view);
  const file = view === "wall" && looseWire ? "wall-loose" : view;
  const groups = useMemo(() => groupsOf(view), [view]);
  const focus = useMemo(() => {
    const p = glow ? POINTS.find((x) => x.id === glow && x.view === view) : null;
    if (p) return { x: p.x, y: p.y, k: view === "board" ? 3.2 : 1.9, key: `${view}/${p.id}` };
    // The control board is where the crowd is, so that view opens close up.
    return view === "board" ? { x: 0.455, y: 0.478, k: 2.15, key: view } : { x: 0.5, y: 0.5, k: 1, key: view };
  }, [glow, view]);
  /** Marks that would touch at this zoom shrink until there is room for them. */
  const crowded = useMemo(() => {
    const here = POINTS.filter((p) => p.view === view && p.spot.kind !== "look" && p.spot.kind !== "clamp");
    const gap = (a: Point, b: Point) => Math.hypot((a.x - b.x) * zoom.pixels, (a.y - b.y) * zoom.pixels * (PICTURE.height / PICTURE.width));
    return new Set(here.filter((p) => here.some((q) => q.id !== p.id && gap(p, q) < 13)).map((p) => p.id));
  }, [view, zoom.pixels]);
  const code = displayText(f);
  return (
    <ZoomBox
      width={PICTURE.width}
      height={PICTURE.height}
      label={info?.alt ?? ""}
      onZoom={onZoom}
      focus={focus}
      overlay={view === "burner" ? <Burners f={f} /> : null}
    >
      <Image key={file} src={`${PICTURES}/${file}.webp`} alt={info?.alt ?? ""} fill unoptimized priority draggable={false} sizes="60vw" className={styles.picture} />
      {zoom.k > 1.4 ? <Image key={`${file}-sharp`} src={`${PICTURES}/${file}-3520.webp`} alt="" fill unoptimized draggable={false} sizes="100vw" className={styles.picture} /> : null}
      {view === "board" ? (
        <span className={styles.display} aria-hidden="true">
          {showCodes || !code ? code : "•"}
        </span>
      ) : null}
      {groups.map((g, i) => {
        const x = g.points.reduce((a, p) => a + p.x, 0) / g.points.length;
        const top = Math.min(...g.points.map((p) => p.y));
        return g.name === "Look" || g.name === "Amps" ? null : (
          <b key={g.name} className={styles.badge} style={{ left: `${x * 100}%`, top: `${top * 100}%` }} aria-hidden="true">
            {i + 1}
          </b>
        );
      })}
      {POINTS.filter((p) => p.view === view).map((p) => {
        const lead = p.id === red?.id || sameNode(p, red) ? styles.red : p.id === black?.id || sameNode(p, black) ? styles.black : "";
        const quiet = (p.spot.kind === "look" || p.spot.kind === "clamp") && !lead;
        return (
          <button
            key={p.id}
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            title={`${p.group}: ${p.label}`}
            className={`${styles.spot} ${lead} ${quiet ? styles.quiet : ""} ${crowded.has(p.id) && !lead && !marked.has(p.id) ? styles.tiny : ""} ${glow === p.id || marked.has(p.id) ? styles.glow : ""}`}
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` } as CSSProperties}
            onClick={() => onPick(p.id)}
          >
            <span>{p.label}</span>
          </button>
        );
      })}
    </ZoomBox>
  );
}

/** Two marks on one terminal (the fuse and pin 3, say) light up together. */
function sameNode(a: Point, b: Point | null): boolean {
  return a.spot.kind === "terminal" && b?.spot.kind === "terminal" && a.spot.node === b.spot.node;
}

/** A look through the burner opening. It follows the igniter and the flame as they come and go. */
function Burners({ f }: { readonly f: FurnaceState }) {
  const words = f.flame > 0.3 ? "Burners lit" : f.igniterHeat > 0.5 ? "Igniter glowing" : "No glow, no flame";
  return (
    <figure className={styles.burners}>
      <Image src={`${PICTURES}/burners-cold.webp`} alt="" width={880} height={640} unoptimized />
      <Image src={`${PICTURES}/burners-glow.webp`} alt="" width={880} height={640} unoptimized style={{ opacity: f.igniterHeat }} />
      <Image src={`${PICTURES}/burners-flame.webp`} alt="" width={880} height={640} unoptimized className={f.flame > 0.3 ? styles.flicker : undefined} style={{ opacity: Math.min(1, f.flame * 1.1) }} />
      <figcaption>{words}</figcaption>
    </figure>
  );
}
