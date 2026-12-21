"use client";

import Image from "next/image";
import { type CSSProperties, useCallback, useMemo, useRef, useState } from "react";
import { displayText, type FurnaceState } from "@/shared/lib/hvac-lab/furnace";
import { type Hand, type Point, pointById, POINTS, type ViewId, VIEWS } from "@/shared/lib/hvac-lab/points";
import styles from "./lab.module.css";
import { fits, nearest, nodeOf, nodesNear, type Over } from "./link";
import type { MeterMode } from "./useBench";
import { ZoomBox } from "./ZoomBox";

const PICTURES = "/marketing/hvac-lab";
export const PICTURE = { width: 1760, height: 1600 } as const;

type Props = {
  readonly view: ViewId;
  readonly f: FurnaceState;
  readonly mode: MeterMode;
  readonly looseWire: boolean;
  readonly red: Point | null;
  readonly black: Point | null;
  readonly showCodes: boolean;
  readonly glow: string | null;
  /** Points a hint is talking about. */
  readonly marked: ReadonlySet<string>;
  /** Everything the hint talks about, placed or not: the picture moves to show it. */
  readonly aim: readonly Point[];
  readonly over: Over | null;
  readonly powerOn: boolean;
  /** What a close look just showed, and where. */
  readonly finding: { readonly point: Point; readonly words: string } | null;
  readonly onOver: (over: Over | null) => void;
  readonly onPick: (id: string, hand: Hand) => void;
  readonly onView: (view: ViewId) => void;
  readonly onSwitch: () => void;
};

/** The sections of the whole furnace, as places to click. Fractions of the picture. */
const DOORS: readonly { readonly view: ViewId; readonly label: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number }[] = [
  { view: "burner", label: "Burner section", x: 0.4345, y: 0.307, w: 0.2245, h: 0.24 },
  { view: "board", label: "Control board", x: 0.4475, y: 0.577, w: 0.1445, h: 0.124 },
  { view: "blower", label: "Blower", x: 0.592, y: 0.577, w: 0.067, h: 0.165 },
];
const INSETS: readonly { readonly view: ViewId; readonly label: string; readonly note: string }[] = [
  { view: "power", label: "Power switch", note: "On the wall by the furnace" },
  { view: "wall", label: "Thermostat", note: "Upstairs in the hallway" },
];

const full = (p: Point) => (p.group === "Look" || p.group === "Amps" ? p.label : p.group === p.label ? p.label : `${p.group}, ${p.label}`);

export function Stage({ view, f, mode, looseWire, red, black, showCodes, glow, marked, aim, over, powerOn, finding, onOver, onPick, onView, onSwitch }: Props) {
  const [zoom, setZoom] = useState({ k: 1, pixels: 600 });
  const box = useRef<HTMLDivElement>(null);
  // The bench only ever renders in the browser. A finger's marks are bigger, so they need more room.
  const [room] = useState(() => (window.matchMedia("(pointer: coarse)").matches ? 20 : 16));
  const onZoom = useCallback((k: number, pixels: number) => setZoom((z) => (z.k === k && z.pixels === pixels ? z : { k, pixels })), []);
  const info = VIEWS.find((v) => v.id === view);
  const file = view === "wall" && looseWire ? "wall-loose" : view;
  const focus = useMemo(() => {
    const p = glow ? POINTS.find((x) => x.id === glow && x.view === view) : null;
    if (p) return { x: p.x, y: p.y, k: view === "board" ? 3.2 : view === "burner" ? 2 : 1.6, key: `${view}/${p.id}` };
    const look = aim.filter((x) => x.view === view);
    if (look.length && (view === "board" || view === "burner")) {
      const x = look.reduce((a, q) => a + q.x, 0) / look.length;
      const y = look.reduce((a, q) => a + q.y, 0) / look.length;
      return { x, y, k: view === "board" ? 2.4 : 1.9, key: `${view}/${look.map((q) => q.id).join("+")}` };
    }
    // The crowded pictures open close up.
    return view === "board" ? { x: 0.455, y: 0.478, k: 2.15, key: view } : view === "burner" ? { x: 0.515, y: 0.5, k: 1.75, key: view } : { x: 0.5, y: 0.5, k: 1, key: view };
  }, [aim, glow, view]);

  const here = useMemo(() => POINTS.filter((p) => p.view === view), [view]);
  /** Marks that would touch at this zoom shrink until there is room for them. */
  const crowded = useMemo(() => {
    const open = here.filter((p) => fits(p, mode));
    const gap = (a: Point, b: Point) => Math.hypot((a.x - b.x) * zoom.pixels, (a.y - b.y) * zoom.pixels * (PICTURE.height / PICTURE.width));
    return new Set(open.filter((p) => open.some((q) => q.id !== p.id && gap(p, q) < room)).map((p) => p.id));
  }, [here, mode, room, zoom.pixels]);

  /** Which terminal the mouse is on, or which part it is near. */
  const point = useCallback(
    (x: number, y: number) => {
      const root = box.current;
      if (!root || view === "system") return;
      const area = root.getBoundingClientRect();
      const hit = nearest(root, "[data-spot][data-fits]", x, y, 22, area);
      if (hit) {
        const p = pointById.get(hit.el.dataset.spot ?? "");
        if (p) onOver({ from: "unit", nodes: nodesNear(p), exact: true, name: full(p), point: p });
        return;
      }
      const close = nearest(root, "[data-spot][data-fits]", x, y, 95, area) ?? nearest(root, "[data-spot]", x, y, 95, area);
      const p = close ? pointById.get(close.el.dataset.spot ?? "") : null;
      if (!p) return onOver(null);
      const group = here.filter((q) => q.group === p.group && q.spot.kind === "terminal").map((q) => nodeOf(q)).filter((n) => n !== null);
      onOver({ from: "unit", nodes: group.length ? group : nodesNear(p), exact: false, name: p.group === "Look" || p.group === "Amps" ? p.label : p.group, point: p });
    },
    [here, onOver, view],
  );
  /** A finger that lands between terminals sitting close together is asked which one it meant (2026-12-20). */
  const [choose, setChoose] = useState<{ readonly view: ViewId; readonly x: number; readonly y: number; readonly above: boolean; readonly ids: readonly string[] } | null>(null);
  const tap = useCallback(
    (x: number, y: number, hand: Hand) => {
      const root = box.current;
      const hit = root ? nearest(root, "[data-spot][data-fits]", x, y, hand === "finger" ? 34 : 24, root.getBoundingClientRect()) : null;
      // The wall switch sits right beside its Line terminal. Left to itself a
      // phone gives both to the switch, so a finger goes to whichever is closer.
      const flip = hand === "finger" ? root?.querySelector("[data-flip]")?.getBoundingClientRect() : null;
      if (flip) {
        const away = Math.hypot(x - (flip.left + flip.width / 2), Math.max(0, flip.top - y, y - flip.bottom));
        if (away < 26 && (!hit || away < hit.d)) return onSwitch();
      }
      if (hand === "finger" && root) {
        const near = Array.from(root.querySelectorAll<HTMLElement>("[data-spot][data-fits]"))
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { id: el.dataset.spot ?? "", d: Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) };
          })
          .filter((c) => c.id && c.d <= 30)
          .sort((a, b) => a.d - b.d);
        // Two or more marks about equally close: a guess would be a coin toss, so ask.
        if (near.length >= 2 && near[1].d - near[0].d < 10) {
          // Placed on the screen, not inside the picture, so the list is never cut off by the picture's edge.
          const cx = Math.min(Math.max(x, 90), window.innerWidth - 90);
          setChoose({ view, x: cx, y, above: y > window.innerHeight * 0.5, ids: near.slice(0, 4).map((c) => c.id) });
          return;
        }
      }
      if (hit?.el.dataset.spot) onPick(hit.el.dataset.spot, hand);
    },
    [onPick, onSwitch, view],
  );

  const lit = useMemo(() => new Set(over?.nodes ?? []), [over]);
  const code = displayText(f);
  return (
    <div ref={box} className={styles.stage} data-stage>
      {choose && choose.view === view ? (
        <>
          <button type="button" className={styles.chooserShade} aria-label="Cancel" onClick={() => setChoose(null)} />
          <div
            className={styles.chooser}
            role="dialog"
            aria-label="Which terminal did you mean?"
            style={{ left: choose.x, top: choose.y, transform: choose.above ? "translate(-50%, calc(-100% - 14px))" : undefined }}
          >
            <p>Which one?</p>
            {choose.ids.map((id) => {
              const p = pointById.get(id);
              return p ? (
                <button key={id} type="button" data-choose={id} onClick={() => { setChoose(null); onPick(id, "finger"); }}>
                  {full(p)}
                </button>
              ) : null;
            })}
          </div>
        </>
      ) : null}
      <ZoomBox
        width={PICTURE.width}
        height={PICTURE.height}
        label={info?.alt ?? ""}
        name={file}
        onZoom={onZoom}
        onPoint={point}
        onTap={tap}
        onLeave={() => onOver(null)}
        focus={focus}
        overlay={
          view === "burner" ? (
            <Burners f={f} />
          ) : view === "system" ? (
            <div className={styles.insets}>
              {INSETS.map((i) => (
                <button key={i.view} type="button" data-region={i.view} onClick={(e) => { e.stopPropagation(); onView(i.view); }}>
                  <Image src={`${PICTURES}/${i.view}.webp`} alt="" width={176} height={160} unoptimized />
                  <span>
                    <b>{i.label}</b>
                    {i.note}
                  </span>
                </button>
              ))}
            </div>
          ) : null
        }
      >
        <Image key={file} src={`${PICTURES}/${file}.webp`} alt={info?.alt ?? ""} fill unoptimized priority draggable={false} sizes="60vw" className={styles.picture} />
        {zoom.k > 1.4 ? <Image key={`${file}-sharp`} src={`${PICTURES}/${file}-3520.webp`} alt="" fill unoptimized draggable={false} sizes="100vw" className={styles.picture} /> : null}
        {view === "board" ? (
          <span className={styles.display} aria-hidden="true">
            {showCodes || !code ? code : "•"}
          </span>
        ) : null}
        {view === "system"
          ? DOORS.map((d) => (
              <button
                key={d.view}
                type="button"
                data-region={d.view}
                className={styles.door}
                style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%`, width: `${d.w * 100}%`, height: `${d.h * 100}%` }}
                onClick={(e) => { e.stopPropagation(); onView(d.view); }}
              >
                <span>{d.label}</span>
              </button>
            ))
          : null}
        {view === "power" ? (
          <button type="button" data-flip className={styles.flip} style={{ left: "28.1%", top: "45.6%", width: "4.7%", height: "9.2%" }} onClick={(e) => { e.stopPropagation(); onSwitch(); }} aria-label={powerOn ? "Turn the furnace switch off" : "Turn the furnace switch on"}>
            <span>{powerOn ? "ON" : "OFF"}</span>
          </button>
        ) : null}
        {here.map((p) => {
          const open = fits(p, mode);
          const node = nodeOf(p);
          const lead = p.id === red?.id || sameNode(p, red) ? styles.red : p.id === black?.id || sameNode(p, black) ? styles.black : "";
          const on = over?.exact && over.from === "unit" ? over.point?.id === p.id : Boolean(node && lit.has(node));
          return (
            <button
              key={p.id}
              type="button"
              data-spot={p.id}
              data-fits={open || undefined}
              tabIndex={open ? 0 : -1}
              aria-hidden={!open}
              aria-label={full(p)}
              aria-pressed={Boolean(lead)}
              className={`${styles.spot} ${open ? "" : styles.shut} ${lead} ${p.spot.kind === "look" ? styles.quiet : ""} ${crowded.has(p.id) && !lead && !marked.has(p.id) ? styles.tiny : ""} ${glow === p.id || marked.has(p.id) ? styles.glow : ""} ${on ? (over?.exact ? styles.here : styles.near) : ""}`}
              style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` } as CSSProperties}
              onFocus={() => onOver({ from: "unit", nodes: nodesNear(p), exact: true, name: full(p), point: p })}
              onBlur={() => onOver(null)}
              onClick={(e) => { if (e.detail === 0) onPick(p.id, e.shiftKey ? "black" : "red"); }}
            >
              <span>{full(p)}</span>
            </button>
          );
        })}
        {finding && finding.point.view === view ? (
          <p key={finding.point.id} className={styles.finding} role="status" style={{ left: `${finding.point.x * 100}%`, top: `${finding.point.y * 100}%` }}>
            {finding.words}
          </p>
        ) : null}
      </ZoomBox>
    </div>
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
