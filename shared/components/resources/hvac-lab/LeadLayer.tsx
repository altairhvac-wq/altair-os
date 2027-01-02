"use client";

import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { Hand, Point } from "@/shared/lib/hvac-lab/kit";
import { useKit } from "./kitContext";
type ViewId = string;
import styles from "./lab.module.css";
import { nameOf, nearest, type Over, pointOf } from "./link";
import { LEAD_COLOUR as COLOUR, PLAIN_LEAD as PLAIN } from "./leadColours";
import type { MeterMode } from "./useBench";
import type { NodeId } from "@/shared/lib/hvac-lab/kit";

/**
 * The leads, drawn over everything: they run from the jacks on the meter to
 * wherever the tips are, follow the picture when it is dragged or zoomed, and
 * can be picked up and carried to a terminal on the furnace or the schematic.
 *
 * It is drawn by hand each frame rather than through React, so a lead never
 * lags behind the picture it is touching.
 */

type Lead = "red" | "black";
type Props = {
  readonly bench: RefObject<HTMLDivElement | null>;
  readonly mode: MeterMode;
  readonly red: Point | null;
  readonly black: Point | null;
  readonly view: ViewId;
  readonly onOver: (over: Over | null) => void;
  readonly onDrop: (lead: Lead, pointId: string | null) => void;
  readonly onView: (view: ViewId) => void;
  /** A tap that landed on a handle goes to whatever is under it. */
  readonly onTap: (x: number, y: number, hand: Hand) => void;
};

type Carry = { readonly lead: Lead; readonly touch: boolean; readonly x0: number; readonly y0: number; moved: boolean; x: number; y: number; snap: string | null; tab: string; tabSince: number };
type Tip = { x: number; y: number; fromX: number; fromY: number; since: number; key: string };
type Loupe = { readonly x: number; readonly y: number; readonly picture: string; readonly size: number; readonly tall: number; readonly left: number; readonly top: number; readonly name: string | null; readonly below: boolean };

const TRAVEL = 260;
const SNAP = 30;

export function LeadLayer({ bench, mode, red, black, view, onOver, onDrop, onView, onTap }: Props) {
  const kit = useKit();
  // Two leads for every two-lead tool the kit has (DC volts and microfarads too), not just volts and ohms.
  const two = kit.tools.find((t) => t.mode === mode)?.twoLead ?? (mode === "volts" || mode === "ohms");
  const tips = useRef<Record<Lead, Tip | null>>({ red: null, black: null });
  const carry = useRef<Carry | null>(null);
  const [carrying, setCarrying] = useState<Lead | null>(null);
  const [loupe, setLoupe] = useState<Loupe | null>(null);
  const probes = useRef<Record<Lead, SVGGElement | null>>({ red: null, black: null });
  const cables = useRef<Record<Lead, SVGPathElement | null>>({ red: null, black: null });
  const shadows = useRef<Record<Lead, SVGPathElement | null>>({ red: null, black: null });
  const shines = useRef<Record<Lead, SVGPathElement | null>>({ red: null, black: null });
  const sheet = useRef<SVGSVGElement | null>(null);

  // Without this a phone takes the first move for a scroll and drops the lead.
  useEffect(() => {
    const el = sheet.current;
    const hold = (e: TouchEvent) => e.preventDefault();
    el?.addEventListener("touchstart", hold, { passive: false });
    return () => el?.removeEventListener("touchstart", hold);
  }, []);

  useEffect(() => {
    let frame = 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // A computer or a wide tablet: the meter lies under the picture.
    const wide = window.matchMedia("(min-width: 1021px)");
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const root = bench.current;
      if (!root) return;
      const home = root.getBoundingClientRect();
      const stage = root.querySelector("[data-stage]")?.getBoundingClientRect();
      const meterBox = wide.matches ? root.querySelector("[data-meter-case]")?.getBoundingClientRect() : null;
      const meterTop = meterBox && meterBox.height ? meterBox.top - home.top : null;
      const at = (el: Element | null) => {
        const r = el?.getBoundingClientRect();
        return r && r.width ? { x: r.left + r.width / 2 - home.left, y: r.top + r.height / 2 - home.top, top: r.top - home.top, bottom: r.bottom - home.top } : null;
      };

      // The handles lean away from each other, whichever way round the leads are.
      const swap = tips.current.red && tips.current.black && tips.current.red.x > tips.current.black.x + 1;
      for (const lead of ["red", "black"] as const) {
        const out = (lead === "red") !== Boolean(swap) ? 26 : -26;
        const probe = probes.current[lead];
        const cable = cables.current[lead];
        const shadow = shadows.current[lead];
        if (!probe || !cable || !shadow) continue;
        const holster = at(root.querySelector(`[data-holster="${lead}"]`));
        const jack = at(root.querySelector(`[data-jack="${lead}"]`));
        const point = lead === "red" ? red : black;
        const held = carry.current?.lead === lead && carry.current.moved ? carry.current : null;
        let goal: { x: number; y: number } | null = null;
        let key = "home";
        let lean = 0;
        let away = false;
        if (held) {
          const snap = held.snap ? at(root.querySelector(held.snap)) : null;
          goal = snap ?? { x: held.x - home.left, y: held.y - home.top - (held.touch ? 58 : 0) };
          key = `carry${held.snap ?? ""}`;
          lean = out;
        } else if (point) {
          const spotEl = root.querySelector<HTMLElement>(`[data-spot="${point.id}"]`);
          // A point the 3D view has hidden (behind a door, behind the camera) holds its lead off the picture.
          const spot = spotEl && spotEl.style.visibility !== "hidden" ? at(spotEl) : null;
          const inside = spot && stage && spot.x > stage.left - home.left - 4 && spot.x < stage.right - home.left + 4 && spot.y > stage.top - home.top - 4 && spot.y < stage.bottom - home.top + 4;
          lean = out;
          if (spot && inside) {
            goal = spot;
            key = point.id;
          } else if (spotEl && stage && spotEl.closest("[data-stage]") && root.querySelector(`[data-view="${point.view}"][aria-pressed="true"]`)) {
            // Its section is open, but the 3D camera has turned or come closer so its terminal is out of sight: the lead
            // rests at the picture's edge toward it. (It flew up to the section's tab, over the tabs, and looked as if it
            // had come off: owner 2027-01-01, "the leads keep falling off".)
            const raw = at(spotEl);
            const l = stage.left - home.left + 12;
            const r = stage.right - home.left - 12;
            const t = stage.top - home.top + 12;
            const b = stage.bottom - home.top - 12;
            goal = raw ? { x: Math.min(r, Math.max(l, raw.x)), y: Math.min(b, Math.max(t, raw.y)) } : { x: (l + r) / 2, y: t };
            key = `edge${point.id}`;
          } else {
            // It is still on its terminal, on a picture that isn't open.
            const tab = at(root.querySelector(`[data-view="${point.view}"]`));
            const node = tab || point.spot.kind !== "terminal" ? null : at(root.querySelector(`[data-paper] [data-node="${point.spot.node}"]`));
            if (tab) goal = { x: tab.x + (lead === "red" ? 9 : -9), y: tab.bottom + 2 };
            // A phone shows one picture at a time, so on the schematic the lead is on the schematic.
            else if (node) goal = node;
            key = `${tab ? "away" : "paper"}${point.id}`;
            away = Boolean(tab);
          }
        }
        if (!goal && holster) goal = { x: holster.x, y: holster.top + 8 };
        const gone = !goal || !jack || (lead === "black" && !two) || (mode === "look" && !held);
        probe.style.display = cable.style.display = shadow.style.display = gone ? "none" : "";
        if (shines.current[lead]) (shines.current[lead] as SVGPathElement).style.display = gone ? "none" : "";
        if (gone || !goal || !jack) {
          tips.current[lead] = null;
          continue;
        }
        let tip = tips.current[lead];
        if (!tip) tip = tips.current[lead] = { ...goal, fromX: goal.x, fromY: goal.y, since: 0, key };
        if (tip.key !== key) {
          const free = key === "carry" && tip.key.startsWith("carry");
          tip = tips.current[lead] = { ...tip, fromX: tip.x, fromY: tip.y, since: free ? now - TRAVEL * 0.6 : now, key };
        }
        const t = still ? 1 : Math.min(1, (now - tip.since) / (key.startsWith("carry") ? 90 : TRAVEL));
        const e = 1 - (1 - t) ** 3;
        tip.x = tip.fromX + (goal.x - tip.fromX) * e;
        tip.y = tip.fromY + (goal.y - tip.fromY) * e;
        const size = away ? 0.62 : 1;
        const angle = (lean * Math.PI) / 180;
        // The handle hangs below the tip, the way a hand comes up from the meter.
        const tail = { x: tip.x - Math.sin(angle) * 96 * size, y: tip.y + Math.cos(angle) * 96 * size };
        probe.setAttribute("transform", `translate(${tip.x.toFixed(1)} ${tip.y.toFixed(1)}) rotate(${lean}) scale(${size})`);
        probe.style.opacity = away ? "0.85" : "1";
        // A test lead hangs: out of the handle's end and down, sagging below both ends with its weight, and up into
        // the meter's jack from below (owner 2026-12-23: "the wires need to look good").
        const span = Math.hypot(tail.x - jack.x, tail.y - jack.y);
        const floor = root.clientHeight - 4;
        const n = (v: number) => v.toFixed(1);
        let d: string;
        if (meterTop !== null && (held || point)) {
          // A lead that is out on the unit hangs down to the bench, lies along its edge, and loops into its jack from the
          // side. It never sags across the meter's screen or the lockout steps (seen in the Lab's film, 2026-12-27).
          const edge = meterTop - (lead === "red" ? 9 : 4);
          const side = tail.x >= jack.x ? 1 : -1;
          const turn = jack.x + 14 * side;
          const above = tail.y < edge - 8;
          const c1x = above ? tail.x - Math.sin(angle) * 18 + (turn - tail.x) * 0.12 : tail.x - Math.sin(angle) * 14;
          const c1y = above ? edge : tail.y + 18;
          const c2x = turn + (tail.x - turn) * 0.35;
          const loop = side > 0 ? `${n(turn - 30)} ${n(edge)} ${n(jack.x - 24)} ${n(jack.y - 16)}` : `${n(turn)} ${n(edge + 24)} ${n(jack.x - 22)} ${n(jack.y - 10)}`;
          d = `M${n(tail.x)} ${n(tail.y)}C${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(edge)} ${n(turn)} ${n(edge)}C${loop} ${n(jack.x)} ${n(jack.y)}`;
        } else {
          const low = Math.min(floor, Math.max(tail.y, jack.y) + Math.max(26, Math.min(110, span * 0.2)));
          const c1x = tail.x - Math.sin(angle) * 18 + (jack.x - tail.x) * 0.12;
          const c1y = tail.y + (low - tail.y) * 1.28;
          const c2x = jack.x + (tail.x - jack.x) * 0.1;
          const c2y = jack.y + (low - jack.y) * 1.28;
          d = `M${n(tail.x)} ${n(tail.y)}C${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(c2y)} ${n(jack.x)} ${n(jack.y)}`;
        }
        cable.setAttribute("d", d);
        shadow.setAttribute("d", d);
        shines.current[lead]?.setAttribute("d", d);
      }

    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [bench, black, mode, red, two, view]);

  /** Follows the hand: snaps to the nearest terminal, and opens a section when the lead waits over its name. */
  const follow = useCallback(
    (e: PointerEvent) => {
      const c = carry.current;
      const root = bench.current;
      if (!c || !root) return;
      if (!c.moved && Math.hypot(e.clientX - c.x0, e.clientY - c.y0) < 6) return;
      c.moved = true;
      c.x = e.clientX;
      c.y = e.clientY;
      const y = e.clientY - (c.touch ? 58 : 0);
      const stage = root.querySelector<HTMLElement>("[data-stage]");
      const box = stage?.getBoundingClientRect();
      const onStage = Boolean(box && e.clientX > box.left && e.clientX < box.right && y > box.top && y < box.bottom);
      const spot = onStage && stage ? nearest(stage, "[data-spot][data-fits]", e.clientX, y, c.touch ? SNAP + 10 : SNAP, box) : null;
      const paper = onStage ? null : root.querySelector<HTMLElement>("[data-paper]");
      const node = paper && two ? nearest(paper, "[data-node]", e.clientX, y, 20) : null;
      c.snap = spot ? `[data-spot="${spot.el.dataset.spot}"]` : node ? `[data-paper] [data-node="${node.el.dataset.node}"]` : null;
      const point = spot ? (kit.points.find((q: Point) => q.id === (spot.el.dataset.spot ?? "")) ?? null) : node ? pointOf(kit, node.el.dataset.node as NodeId, view) : null;
      const at = point?.spot.kind === "terminal" ? point.spot.node : null;
      onOver(point ? { from: spot ? "unit" : "paper", nodes: at ? [at] : [], exact: true, name: at ? nameOf(kit, at, view) : `${point.group}, ${point.label}`, point } : null);

      // Held over a section's name, or over that part of the whole furnace, it opens.
      const door = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el instanceof HTMLElement && (el.dataset.view || el.dataset.region)) as HTMLElement | undefined;
      const tab = door?.dataset.view ?? door?.dataset.region ?? "";
      if (tab !== c.tab) {
        c.tab = tab;
        c.tabSince = e.timeStamp;
      }

      const canvas = onStage && view !== "system" ? stage?.querySelector<HTMLElement>("[data-canvas]") : null;
      const pic = canvas?.getBoundingClientRect();
      if (canvas && pic && box) {
        const x = spot?.x ?? e.clientX;
        const yy = spot?.y ?? y;
        const size = Math.max(pic.width * 1.7, 2500);
        const home = root.getBoundingClientRect();
        const below = y - box.top < 190;
        setLoupe({ x: e.clientX - home.left, y: y - home.top, picture: canvas.dataset.canvas ?? view, size, tall: (size * pic.height) / pic.width, left: (x - pic.left) / pic.width, top: (yy - pic.top) / pic.height, name: point ? (at ? nameOf(kit, at, view) : `${point.group}, ${point.label}`) : null, below });
      } else setLoupe(null);
    },
    [bench, kit, onOver, two, view],
  );

  useEffect(() => {
    if (!carrying) return;
    const wait = window.setInterval(() => {
      const c = carry.current;
      if (c?.tab && c.tab !== view && performance.now() - c.tabSince > 320) {
        onView(c.tab as ViewId);
        c.tab = "";
      }
    }, 80);
    const drop = (e: PointerEvent) => {
      if (e.type === "pointerup") follow(e);
      const held = carry.current;
      const snap = held?.snap ?? null;
      const spot = snap?.match(/data-spot="([^"]+)"/)?.[1] ?? null;
      const node = snap?.match(/data-node="([^"]+)"/)?.[1] ?? null;
      carry.current = null;
      bench.current?.removeAttribute("data-carry");
      setCarrying(null);
      setLoupe(null);
      if (held && !held.moved) return onTap(e.clientX, e.clientY, held.touch ? "finger" : "red");
      onOver(null);
      onDrop(carrying, spot ?? (node ? (pointOf(kit, node as NodeId, view)?.id ?? null) : null));
    };
    window.addEventListener("pointermove", follow);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);
    return () => {
      window.clearInterval(wait);
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", drop);
    };
  }, [bench, carrying, follow, kit, onDrop, onOver, onTap, onView, view]);

  const grab = (lead: Lead) => (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    carry.current = { lead, touch: e.pointerType === "touch", x0: e.clientX, y0: e.clientY, moved: false, x: e.clientX, y: e.clientY, snap: null, tab: "", tabSince: 0 };
    setCarrying(lead);
    bench.current?.setAttribute("data-carry", lead);
  };

  const paint = COLOUR[mode] ?? PLAIN;
  return (
    <>
      <svg ref={sheet} className={`${styles.leadLayer} ${carrying ? styles.carrying : ""}`} aria-hidden="true" onContextMenu={(e) => { e.preventDefault(); onTap(e.clientX, e.clientY, "black"); }}>
        {(["black", "red"] as const).map((lead) => {
          const body = lead === "black" ? "#1b1b1b" : paint.body;
          return (
            <g key={lead}>
              <path ref={(el) => { shadows.current[lead] = el; }} className={styles.cableShadow} />
              <path ref={(el) => { cables.current[lead] = el; }} className={styles.cable} stroke={lead === "black" ? "#0c0c0c" : paint.cable} strokeWidth={mode === "pressure" ? 7 : 5} />
              {/* the silicone jacket's sheen along the top of the cable */}
              <path ref={(el) => { shines.current[lead] = el; }} className={styles.cable} stroke="#fff" strokeOpacity={lead === "black" ? 0.16 : 0.3} strokeWidth={1.3} transform="translate(-0.9 -1.2)" style={{ pointerEvents: "none" }} />
              <g ref={(el) => { probes.current[lead] = el; }} className={styles.probe} onPointerDown={grab(lead)} data-probe={lead}>
                <Tip mode={mode} />
                <path d="M-5.5 30h11l2 10v48q0 8 -7.5 8t-7.5 -8v-48z" fill={body} stroke={lead === "black" ? "#6d6d68" : "#5e140b"} strokeOpacity={lead === "black" ? 1 : 0.55} strokeWidth={1.2} />
                <path d="M-8 33h16" stroke={lead === "black" ? "#6d6d68" : "#fff"} strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" />
                <path d="M-4.2 44v38" stroke="#fff" strokeOpacity={lead === "black" ? 0.3 : 0.45} strokeWidth={2.2} strokeLinecap="round" />
                <path d="M0 22v78" className={styles.grip} />
              </g>
            </g>
          );
        })}
      </svg>
      {loupe ? (
        <div className={styles.loupe} style={{ transform: `translate(${loupe.x - 84}px, ${loupe.below ? loupe.y + 44 : loupe.y - 200}px)` }} aria-hidden="true">
          <i
            style={{
              backgroundImage: `url(${loupe.picture.startsWith("/") ? loupe.picture : `/marketing/hvac-lab/${loupe.picture}`}-3520.webp)`,
              backgroundSize: `${loupe.size}px ${loupe.tall}px`,
              backgroundPosition: `${84 - loupe.left * loupe.size}px ${70 - loupe.top * loupe.tall}px`,
            }}
          />
          <b className={loupe.name ? styles.on : undefined} />
          <span>{loupe.name ?? "Move to a terminal"}</span>
        </div>
      ) : null}
    </>
  );
}

function Tip({ mode }: { readonly mode: MeterMode }) {
  if (mode === "amps")
    return (
      <>
        <path d="M-3 30v-8a17 17 0 1 1 6 0v8" fill="none" stroke="#2a2a28" strokeWidth={9} strokeLinecap="round" />
        <path d="M-3 30v-8a17 17 0 1 1 6 0v8" fill="none" stroke="#e0762f" strokeWidth={5} strokeLinecap="round" />
      </>
    );
  if (mode === "pressure") return <path d="M0 2v28" stroke="#d9b45b" strokeWidth={6} strokeLinecap="round" />;
  return (
    <>
      <path d="M0 0v30" stroke="#55585a" strokeWidth={4.6} strokeLinecap="round" />
      <path d="M0 0v30" stroke="#e9edf0" strokeWidth={2.4} strokeLinecap="round" />
    </>
  );
}
