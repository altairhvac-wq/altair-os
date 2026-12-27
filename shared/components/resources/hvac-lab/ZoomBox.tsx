"use client";

import { Maximize2, Minus, Plus } from "lucide-react";
import { type CSSProperties, type ReactNode, type SyntheticEvent, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Hand } from "@/shared/lib/hvac-lab/points";
import styles from "./lab.module.css";

type View = { readonly k: number; readonly x: number; readonly y: number };

/**
 * A picture or diagram the learner can zoom and drag: wheel, pinch, buttons
 * or keyboard. `--k` is the zoom, so marks on top can stay one size.
 */
export function ZoomBox({
  width,
  height,
  label,
  children,
  overlay,
  onZoom,
  focus,
  max = 6,
  name,
  onPoint,
  onTap,
  onLeave,
  keysIn,
}: {
  readonly width: number;
  readonly height: number;
  readonly label: string;
  readonly children: ReactNode;
  readonly overlay?: ReactNode;
  /** The zoom, and how many screen pixels wide the whole picture is at it. */
  readonly onZoom?: (k: number, pixels: number) => void;
  /** Fractions of the picture to bring into view, with a zoom. */
  readonly focus?: { readonly x: number; readonly y: number; readonly k: number; readonly key: string } | null;
  readonly max?: number;
  /** Marks the moving picture, so a lead can find it. */
  readonly name?: string;
  /** The mouse moved with nothing held down. */
  readonly onPoint?: (x: number, y: number) => void;
  /** A click or tap that wasn't a drag, and which lead it is for. */
  readonly onTap?: (x: number, y: number, hand: Hand) => void;
  readonly onLeave?: () => void;
  /** Somewhere outside the picture for the zoom buttons (the schematic's heading), so they never cover the drawing. */
  readonly keysIn?: HTMLElement | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const fit = Math.min(size.w / width, size.h / height);

  const clamp = useCallback(
    (v: View): View => {
      const k = Math.min(max, Math.max(1, v.k));
      const w = width * fit * k;
      const h = height * fit * k;
      const limit = (extent: number, room: number) => Math.max(0, (extent - room) / 2);
      return { k, x: Math.max(-limit(w, size.w), Math.min(limit(w, size.w), v.x)), y: Math.max(-limit(h, size.h), Math.min(limit(h, size.h), v.y)) };
    },
    [fit, height, max, size.h, size.w, width],
  );

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let was = { w: 1, h: 1 };
    const watch = new ResizeObserver(() => {
      const now = { w: el.clientWidth, h: el.clientHeight };
      // The same spot stays in the middle when the box changes size (the tray opening or closing under it).
      const before = Math.min(was.w / width, was.h / height);
      const after = Math.min(now.w / width, now.h / height);
      if (was.w > 1 && after !== before) {
        const edge = (extent: number, room: number) => Math.max(0, (extent - room) / 2);
        setView((v) => {
          const mx = edge(width * after * v.k, now.w);
          const my = edge(height * after * v.k, now.h);
          return { k: v.k, x: Math.max(-mx, Math.min(mx, (v.x * after) / before)), y: Math.max(-my, Math.min(my, (v.y * after) / before)) };
        });
      }
      was = now;
      setSize(now);
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [height, width]);

  const zoomAt = useCallback(
    (factor: number, px = 0, py = 0) =>
      setView((v) => {
        const k = Math.min(max, Math.max(1, v.k * factor));
        const f = k / v.k;
        return clamp({ k, x: px - (px - v.x) * f, y: py - (py - v.y) * f });
      }),
    [clamp, max],
  );

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0016), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [zoomAt]);

  const pixels = Math.round(width * fit * view.k);
  useEffect(() => onZoom?.(view.k, pixels), [onZoom, pixels, view.k]);

  const focusKey = focus?.key;
  useEffect(() => {
    if (!focus || size.w < 2) return;
    const id = requestAnimationFrame(() =>
      setView(clamp({ k: focus.k, x: (0.5 - focus.x) * width * fit * focus.k, y: (0.5 - focus.y) * height * fit * focus.k })),
    );
    return () => cancelAnimationFrame(id);
    // Only a new focus moves the picture; resizing must not fight the learner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, size.w < 2]);

  const touches = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);
  // (Moved outside the picture, the buttons are still this box's children to React: a press on one must not start a drag or place a lead.)
  const own = (e: SyntheticEvent) => e.stopPropagation();
  const keys = (
    <div className={styles.zoomKeys} onClick={own} onPointerDown={keysIn ? own : undefined} onPointerMove={keysIn ? own : undefined} onPointerUp={keysIn ? own : undefined} onContextMenu={keysIn ? own : undefined} onWheel={keysIn ? own : undefined}>
      <button type="button" aria-label="Zoom in" onClick={() => zoomAt(1.6)}>
        <Plus aria-hidden="true" size={17} />
      </button>
      <button type="button" aria-label="Zoom out" onClick={() => zoomAt(1 / 1.6)} disabled={view.k <= 1.01}>
        <Minus aria-hidden="true" size={17} />
      </button>
      <button type="button" aria-label="Show the whole picture" onClick={() => setView({ k: 1, x: 0, y: 0 })} disabled={view.k <= 1.01}>
        <Maximize2 aria-hidden="true" size={15} />
      </button>
    </div>
  );
  return (
    <div
      ref={box}
      className={`${styles.zoom} ${view.k > 1.01 ? styles.zoomed : ""}`}
      role="group"
      aria-label={label}
      onPointerDown={(e) => {
        touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        moved.current = false;
      }}
      onPointerMove={(e) => {
        const was = touches.current.get(e.pointerId);
        if (!was) {
          if (e.pointerType === "mouse") onPoint?.(e.clientX, e.clientY);
          return;
        }
        const now = { x: e.clientX, y: e.clientY };
        const others = [...touches.current.entries()].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
        if (others.length === 1) {
          const o = others[0];
          const r = e.currentTarget.getBoundingClientRect();
          const before = Math.hypot(was.x - o.x, was.y - o.y);
          const after = Math.hypot(now.x - o.x, now.y - o.y);
          if (before > 0) zoomAt(after / before, (now.x + o.x) / 2 - r.left - r.width / 2, (now.y + o.y) / 2 - r.top - r.height / 2);
          moved.current = true;
        } else if (view.k > 1.01) {
          const dx = now.x - was.x;
          const dy = now.y - was.y;
          if (!moved.current && Math.hypot(dx, dy) < 4) return;
          if (!moved.current) e.currentTarget.setPointerCapture(e.pointerId);
          moved.current = true;
          setView((v) => clamp({ ...v, x: v.x + dx, y: v.y + dy }));
        }
        touches.current.set(e.pointerId, now);
      }}
      onPointerUp={(e) => touches.current.delete(e.pointerId)}
      onPointerCancel={(e) => touches.current.delete(e.pointerId)}
      onPointerLeave={(e) => {
        touches.current.delete(e.pointerId);
        onLeave?.();
      }}
      onClick={(e) => {
        // A key press on a mark also arrives as a click, with nothing to aim at.
        if (e.detail > 0) onTap?.(e.clientX, e.clientY, (e.nativeEvent as PointerEvent).pointerType === "touch" ? "finger" : "red");
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        if (!moved.current) onTap?.(e.clientX, e.clientY, "black");
        moved.current = false;
      }}
      onClickCapture={(e) => {
        if (moved.current) {
          e.stopPropagation();
          moved.current = false;
        }
      }}
    >
      <div
        className={styles.canvas}
        data-canvas={name}
        style={{ width: width * fit, height: height * fit, "--k": view.k, transform: `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) scale(${view.k})` } as CSSProperties}
      >
        {children}
      </div>
      {overlay}
      {keysIn ? createPortal(keys, keysIn) : keys}
    </div>
  );
}
