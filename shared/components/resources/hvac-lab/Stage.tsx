"use client";

import Image from "next/image";
import { type CSSProperties, type ReactNode, useCallback, useMemo, useRef, useState } from "react";
import { type Hand, type Point, sameSpot } from "@/shared/lib/hvac-lab/kit";
import { useKit } from "./kitContext";
import styles from "./lab.module.css";
import type { StageSpec } from "./units";
import { fits, nearest, nodeOf, nodesNear, type Over } from "./link";
import type { MeterMode } from "./useBench";
import { ZoomBox } from "./ZoomBox";

type ViewId = string;
export const PICTURE = { width: 1760, height: 1600 } as const;

type Props = {
  readonly view: ViewId;
  /** The unit's state, and its parts (for pictures that show a condition, like a full drain pan). */
  readonly s: unknown;
  readonly parts: unknown;
  readonly fixed: boolean;
  readonly spec: StageSpec;
  readonly mode: MeterMode;
  readonly red: Point | null;
  readonly black: Point | null;
  readonly showCodes: boolean;
  readonly glow: string | null;
  /** Points a hint is talking about. */
  readonly marked: ReadonlySet<string>;
  /** Views to light up on the whole-unit picture: where the step being pointed at is. */
  readonly places?: ReadonlySet<string>;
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
  /** Opens the unit's screen or laptop, for a picture that has one on it. */
  readonly onTool?: () => void;
  /** Laid over the picture, under its marks (a switch in its off position), and over them (a lock and tag). */
  readonly under?: ReactNode;
  readonly extra?: ReactNode;
  /** Where the bench wants the picture, ahead of its own idea. */
  readonly close?: { readonly x: number; readonly y: number; readonly k: number; readonly key: string } | null;
};

const full = (p: Point) => (p.group === "Look" || p.group === "Amps" ? p.label : p.group === p.label ? p.label : `${p.group}, ${p.label}`);

export function Stage({ view, s, parts, fixed, spec, mode, red, black, showCodes, glow, marked, places, aim, over, powerOn, finding, onOver, onPick, onView, onSwitch, onTool, under, extra, close: want }: Props) {
  const kit = useKit();
  const POINTS = kit.points as readonly Point[];
  const pointById = useMemo(() => new Map(POINTS.map((p) => [p.id, p] as const)), [POINTS]);
  const pictureOf = useCallback((v: string) => (kit.views.find((x: { id: string; picture?: string }) => x.id === v)?.picture as string | undefined) ?? `${kit.pictures}/${v}`, [kit]);
  const [zoom, setZoom] = useState({ k: 1, pixels: 600 });
  const box = useRef<HTMLDivElement>(null);
  // The bench only ever renders in the browser. A finger's marks are bigger, so they need more room.
  const [room] = useState(() => (window.matchMedia("(pointer: coarse)").matches ? 20 : 16));
  const onZoom = useCallback((k: number, pixels: number) => setZoom((z) => (z.k === k && z.pixels === pixels ? z : { k, pixels })), []);
  const info = kit.views.find((v: { id: string }) => v.id === view) as { readonly alt: string } | undefined;
  const file = spec.file(view, pictureOf(view), s, parts, fixed);
  const focus = useMemo(() => {
    const close = spec.crowded[view];
    const p = glow ? POINTS.find((x) => x.id === glow && x.view === view) : null;
    if (p) return { x: p.x, y: p.y, k: close?.glowK ?? spec.glowK, key: `${view}/${p.id}` };
    const look = aim.filter((x) => x.view === view);
    if (look.length && close) {
      const x = look.reduce((a, q) => a + q.x, 0) / look.length;
      const y = look.reduce((a, q) => a + q.y, 0) / look.length;
      return { x, y, k: close.aimK, key: `${view}/${look.map((q) => q.id).join("+")}` };
    }
    // The crowded pictures open close up.
    return close ? { x: close.x, y: close.y, k: close.k, key: view } : { x: 0.5, y: 0.5, k: 1, key: view };
  }, [POINTS, aim, glow, spec, view]);

  const here = useMemo(() => POINTS.filter((p) => p.view === view), [POINTS, view]);
  /** Marks that would touch at this zoom shrink until there is room for them. */
  const crowded = useMemo(() => {
    const open = here.filter((p) => fits(kit, p, mode));
    const gap = (a: Point, b: Point) => Math.hypot((a.x - b.x) * zoom.pixels, (a.y - b.y) * zoom.pixels * (PICTURE.height / PICTURE.width));
    return new Set(open.filter((p) => open.some((q) => q.id !== p.id && gap(p, q) < room)).map((p) => p.id));
  }, [here, kit, mode, room, zoom.pixels]);

  /** Which terminal the mouse is on, or which part it is near. */
  const point = useCallback(
    (x: number, y: number) => {
      const root = box.current;
      if (!root || view === spec.home) return;
      const area = root.getBoundingClientRect();
      const hit = nearest(root, "[data-spot][data-fits]", x, y, 22, area);
      if (hit) {
        const p = pointById.get(hit.el.dataset.spot ?? "");
        if (p) onOver({ from: "unit", nodes: nodesNear(kit, p), exact: true, name: full(p), point: p });
        return;
      }
      const close = nearest(root, "[data-spot][data-fits]", x, y, 95, area) ?? nearest(root, "[data-spot]", x, y, 95, area);
      const p = close ? pointById.get(close.el.dataset.spot ?? "") : null;
      if (!p) return onOver(null);
      const group = here.filter((q) => q.group === p.group && q.spot.kind === "terminal").map((q) => nodeOf(q)).filter((n) => n !== null);
      onOver({ from: "unit", nodes: group.length ? group : nodesNear(kit, p), exact: false, name: p.group === "Look" || p.group === "Amps" ? p.label : p.group, point: p });
    },
    [here, kit, onOver, pointById, spec.home, view],
  );
  /** A finger that lands between terminals sitting close together is asked which one it meant (2026-12-20). */
  const [choose, setChoose] = useState<{ readonly view: ViewId; readonly x: number; readonly y: number; readonly above: boolean; readonly ids: readonly string[]; readonly hand: Hand } | null>(null);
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
      // A mouse is asked too when two terminals sit within a few pixels of the click (the drive's and the panel's
      // terminal rows, owner 2026-12-23): a lead on the wrong screw reads the wrong thing.
      if (root) {
        const near = Array.from(root.querySelectorAll<HTMLElement>("[data-spot][data-fits]"))
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { id: el.dataset.spot ?? "", d: Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) };
          })
          .filter((c) => c.id && c.d <= (hand === "finger" ? 30 : 14))
          .sort((a, b) => a.d - b.d);
        // Two or more marks about equally close: a guess would be a coin toss, so ask.
        if (near.length >= 2 && near[1].d - near[0].d < (hand === "finger" ? 10 : 5)) {
          // Placed on the screen, not inside the picture, so the list is never cut off by the picture's edge.
          const cx = Math.min(Math.max(x, 90), window.innerWidth - 90);
          setChoose({ view, x: cx, y, above: y > window.innerHeight * 0.5, ids: near.slice(0, 4).map((c) => c.id), hand });
          return;
        }
      }
      if (hit?.el.dataset.spot) onPick(hit.el.dataset.spot, hand);
    },
    [onPick, onSwitch, view],
  );

  const lit = useMemo(() => new Set(over?.nodes ?? []), [over]);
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
            <p>Which terminal{choose.hand === "black" ? " for the black lead" : choose.hand === "red" ? " for the red lead" : ""}?</p>
            {choose.ids.map((id) => {
              const p = pointById.get(id);
              return p ? (
                <button key={id} type="button" data-choose={id} onClick={() => { setChoose(null); onPick(id, choose.hand); }}>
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
        focus={want ?? focus}
        {...(want && want.k > 6 ? { max: 9 } : {})}
        overlay={
          spec.overlay?.(view, s) ?? (view === spec.home ? (
            <div className={styles.insets}>
              {spec.insets.map((i) => (
                <button key={i.view} type="button" data-region={i.view} className={places?.has(i.view) ? styles.litPlace : undefined} onClick={(e) => { e.stopPropagation(); onView(i.view); }}>
                  <Image src={`${pictureOf(i.view)}.webp`} alt="" width={176} height={160} unoptimized />
                  <span>
                    <b>{i.label}</b>
                    {i.note}
                  </span>
                </button>
              ))}
            </div>
          ) : null)
        }
      >
        <Image key={file} src={`${file}.webp`} alt={info?.alt ?? ""} fill unoptimized priority draggable={false} sizes="60vw" className={styles.picture} />
        {zoom.k > 1.4 ? <Image key={`${file}-sharp`} src={`${file}-3520.webp`} alt="" fill unoptimized draggable={false} sizes="100vw" className={styles.picture} /> : null}
        {under}
        {spec.inPicture?.(view, s, { showCodes, powerOn, onSwitch, onTool })}
        {view === spec.home
          ? spec.doors.map((d) => (
              <button
                key={d.view}
                type="button"
                data-region={d.view}
                className={`${styles.door} ${places?.has(d.view) ? styles.litDoor : ""} ${d.under ? styles.doorUnder : d.phone ? `${styles.doorEdge} ${d.phone === "over" ? styles.doorOver : ""}` : ""}`}
                style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%`, width: `${d.w * 100}%`, height: `${d.h * 100}%` }}
                onClick={(e) => { e.stopPropagation(); onView(d.view); }}
              >
                <span>{d.label}</span>
              </button>
            ))
          : null}
        {here.map((p) => {
          const open = fits(kit, p, mode);
          const node = nodeOf(p);
          // The lead's own spot solid; the same wire landed elsewhere a faint ring in the lead's colour.
          const lead = sameSpot(red, p) ? styles.red : sameSpot(black, p) ? styles.black : "";
          const along = lead ? "" : wired(p, red) ? styles.alongRed : wired(p, black) ? styles.alongBlack : "";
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
              className={`${styles.spot} ${open ? "" : styles.shut} ${lead} ${along} ${p.spot.kind === "look" ? styles.quiet : ""} ${crowded.has(p.id) && !lead && !marked.has(p.id) ? styles.tiny : ""} ${glow === p.id || marked.has(p.id) ? styles.glow : ""} ${on ? (over?.exact ? styles.here : styles.near) : ""} ${p.id === red?.id || p.id === black?.id ? styles.leadAt : ""}`}
              style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` } as CSSProperties}
              onFocus={() => onOver({ from: "unit", nodes: nodesNear(kit, p), exact: true, name: full(p), point: p })}
              onBlur={() => onOver(null)}
              onClick={(e) => { if (e.detail === 0) onPick(p.id, e.shiftKey ? "black" : "red"); }}
            >
              <span className={p.x > 0.72 ? styles.tagLeft : p.x < 0.22 ? styles.tagRight : undefined}>{p.id === red?.id || p.id === black?.id ? p.label : full(p)}</span>
            </button>
          );
        })}
        {extra}
        {finding && finding.point.view === view ? (
          <p key={finding.point.id} className={styles.finding} role="status" style={{ left: `${finding.point.x * 100}%`, top: `${finding.point.y * 100}%` }}>
            {finding.words}
          </p>
        ) : null}
      </ZoomBox>
    </div>
  );
}


/** Whether a mark is on the same wire as a lead (the same node). */
function wired(a: Point, b: Point | null): boolean {
  return a.spot.kind === "terminal" && b?.spot.kind === "terminal" && a.spot.node === b.spot.node;
}
