"use client";

import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { type Point, pointById, type ViewId } from "@/shared/lib/hvac-lab/points";
import styles from "./lab.module.css";
import { nameOf, nearest, type Over, pointOf } from "./link";
import type { MeterMode } from "./useBench";
import type { NodeId } from "@/shared/lib/hvac-lab/circuit";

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
  readonly over: Over | null;
  readonly onOver: (over: Over | null) => void;
  readonly onDrop: (lead: Lead, pointId: string | null) => void;
  readonly onView: (view: ViewId) => void;
  /** A tap that landed on a handle goes to whatever is under it. */
  readonly onTap: (x: number, y: number, touch: boolean) => void;
};

type Carry = { readonly lead: Lead; readonly touch: boolean; readonly x0: number; readonly y0: number; moved: boolean; x: number; y: number; snap: string | null; tab: string; tabSince: number };
type Tip = { x: number; y: number; fromX: number; fromY: number; since: number; key: string };
type Loupe = { readonly x: number; readonly y: number; readonly picture: string; readonly size: number; readonly tall: number; readonly left: number; readonly top: number; readonly name: string | null; readonly below: boolean };

const TRAVEL = 260;
const SNAP = 30;
const COLOUR: Record<MeterMode, { readonly body: string; readonly cable: string }> = {
  volts: { body: "#d8402e", cable: "#c93524" },
  ohms: { body: "#d8402e", cable: "#c93524" },
  microamps: { body: "#e0a233", cable: "#c98a1d" },
  amps: { body: "#e0762f", cable: "#b9581a" },
  pressure: { body: "#4d93bf", cable: "#5aa9d6" },
  temperature: { body: "#8f9aa3", cable: "#a9b4bd" },
  look: { body: "#8f9aa3", cable: "#a9b4bd" },
};

export function LeadLayer({ bench, mode, red, black, view, over, onOver, onDrop, onView, onTap }: Props) {
  const two = mode === "volts" || mode === "ohms";
  const tips = useRef<Record<Lead, Tip | null>>({ red: null, black: null });
  const carry = useRef<Carry | null>(null);
  const [carrying, setCarrying] = useState<Lead | null>(null);
  const [loupe, setLoupe] = useState<Loupe | null>(null);
  const probes = useRef<Record<Lead, SVGGElement | null>>({ red: null, black: null });
  const cables = useRef<Record<Lead, SVGPathElement | null>>({ red: null, black: null });
  const shadows = useRef<Record<Lead, SVGPathElement | null>>({ red: null, black: null });
  const thread = useRef<SVGPathElement | null>(null);
  const ends = useRef<SVGGElement | null>(null);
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
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const root = bench.current;
      if (!root) return;
      const home = root.getBoundingClientRect();
      const stage = root.querySelector("[data-stage]")?.getBoundingClientRect();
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
          const spot = at(root.querySelector(`[data-spot="${point.id}"]`));
          const inside = spot && stage && spot.x > stage.left - home.left - 4 && spot.x < stage.right - home.left + 4 && spot.y > stage.top - home.top - 4 && spot.y < stage.bottom - home.top + 4;
          lean = out;
          if (spot && inside) {
            goal = spot;
            key = point.id;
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
        const reach = Math.max(34, Math.min(170, Math.hypot(tail.x - jack.x, tail.y - jack.y) * 0.5));
        const d = `M${tail.x.toFixed(1)} ${tail.y.toFixed(1)}C${(tail.x - Math.sin(angle) * reach).toFixed(1)} ${(tail.y + Math.cos(angle) * reach).toFixed(1)} ${jack.x.toFixed(1)} ${(jack.y - reach * 0.55).toFixed(1)} ${jack.x.toFixed(1)} ${jack.y.toFixed(1)}`;
        cable.setAttribute("d", d);
        shadow.setAttribute("d", d);
      }

      // ------------------------------------------- the thread between the two pictures
      const line = thread.current;
      const dots = ends.current;
      if (line && dots) {
        const node = over?.nodes[0];
        const paper = node ? at(root.querySelector(`[data-paper] [data-node="${node}"]`)) : null;
        const point = over?.point ?? (node ? pointOf(node, view) : null);
        const spot = point ? root.querySelector(`[data-spot="${point.id}"]`) : null;
        const unit = at(spot) ?? (point ? at(root.querySelector(`[data-view="${point.view}"]`)) : null);
        const show = Boolean(paper && unit && over?.exact && home.width > 1020);
        line.style.display = dots.style.display = show ? "" : "none";
        if (show && paper && unit) {
          const bend = Math.max(60, Math.abs(paper.x - unit.x) * 0.4);
          line.setAttribute("d", `M${unit.x} ${unit.y}C${unit.x + bend} ${unit.y} ${paper.x - bend} ${paper.y} ${paper.x} ${paper.y}`);
          dots.children[0].setAttribute("transform", `translate(${unit.x} ${unit.y})`);
          dots.children[1].setAttribute("transform", `translate(${paper.x} ${paper.y})`);
        }
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [bench, black, mode, over, red, two, view]);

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
      const point = spot ? (pointById.get(spot.el.dataset.spot ?? "") ?? null) : node ? pointOf(node.el.dataset.node as NodeId, view) : null;
      const at = point?.spot.kind === "terminal" ? point.spot.node : null;
      onOver(point ? { from: spot ? "unit" : "paper", nodes: at ? [at] : [], exact: true, name: at ? nameOf(at, view) : `${point.group}, ${point.label}`, point } : null);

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
        setLoupe({ x: e.clientX - home.left, y: y - home.top, picture: canvas.dataset.canvas ?? view, size, tall: (size * pic.height) / pic.width, left: (x - pic.left) / pic.width, top: (yy - pic.top) / pic.height, name: point ? (at ? nameOf(at, view) : `${point.group}, ${point.label}`) : null, below });
      } else setLoupe(null);
    },
    [bench, onOver, two, view],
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
      if (held && !held.moved) return onTap(e.clientX, e.clientY, held.touch);
      onOver(null);
      onDrop(carrying, spot ?? (node ? (pointOf(node as NodeId, view)?.id ?? null) : null));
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
  }, [bench, carrying, follow, onDrop, onOver, onTap, onView, view]);

  const grab = (lead: Lead) => (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    carry.current = { lead, touch: e.pointerType === "touch", x0: e.clientX, y0: e.clientY, moved: false, x: e.clientX, y: e.clientY, snap: null, tab: "", tabSince: 0 };
    setCarrying(lead);
    bench.current?.setAttribute("data-carry", lead);
  };

  const paint = COLOUR[mode];
  return (
    <>
      <svg ref={sheet} className={`${styles.leadLayer} ${carrying ? styles.carrying : ""}`} aria-hidden="true">
        <path ref={thread} className={styles.thread} />
        <g ref={ends} className={styles.threadEnds}>
          <circle r={11} />
          <circle r={11} />
        </g>
        {(["black", "red"] as const).map((lead) => {
          const body = lead === "black" ? "#1b1b1b" : paint.body;
          return (
            <g key={lead}>
              <path ref={(el) => { shadows.current[lead] = el; }} className={styles.cableShadow} />
              <path ref={(el) => { cables.current[lead] = el; }} className={styles.cable} stroke={lead === "black" ? "#0c0c0c" : paint.cable} strokeWidth={mode === "pressure" ? 7 : 5} />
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
              backgroundImage: `url(/marketing/hvac-lab/${loupe.picture}-3520.webp)`,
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
