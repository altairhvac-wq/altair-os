"use client";

/**
 * The Lab's clamp meter, a Fieldpiece SC680-style meter that works like the real one (its manual: the 12-position
 * dial, SELECT, H/M/m, the backlight, the dual-line LCD, the high-voltage and continuity lights). The meter is a
 * Cycles render (scripts/hvac-lab-3d/tools/sc680.py); its knob, LCD, lights and keys are live on top of it.
 *
 * The dial chooses what the bench measures: V~ volts (SELECT: amps through the jaw, then hertz), V= DC volts, µA= flame
 * microamps, °F thermocouple temperature, MFD capacitance, Ω ohms (SELECT: continuity, diode). A position the unit's
 * simulation has nothing for (phase rotation, NCV, watts) shows what the meter would with nothing to read.
 */
import { type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent, useRef, useState } from "react";
import styles from "./lab.module.css";
import { SC680 } from "./sc680Layout";

type Tool = { readonly mode: string; readonly twoLead: boolean };
type Props = {
  readonly mode: string;
  readonly value: number | string | null;
  readonly danger: boolean;
  readonly tools: readonly Tool[];
  readonly setMode: (mode: string) => void;
  /** Told when the dial lands on a position this unit has nothing to read at (microamps on an air handler). */
  readonly onIdle?: (idle: boolean) => void;
};

const POSITIONS = ["Off", "AC volts, 100 A", "AC volts, 600 A", "DC volts", "Hertz", "DC microamps", "Phase rotation", "Temperature", "Capacitance", "Non-contact voltage", "Ohms", "Watts"] as const;
/** The position each of the bench's measurements lives at. */
const HOME: Readonly<Record<string, number>> = { volts: 1, amps: 2, vdc: 3, microamps: 5, temperature: 7, microfarads: 8, ohms: 10 };
/** What SELECT steps through at each position. */
const SELECTS: Readonly<Record<number, number>> = { 1: 3, 2: 3, 3: 2, 7: 3, 10: 3 };

function modeAt(pos: number, sel: number): string | null {
  if (pos === 1 || pos === 2) return sel === 1 ? "amps" : "volts";
  return ({ 3: "vdc", 4: "volts", 5: "microamps", 7: "temperature", 8: "microfarads", 10: "ohms" } as Record<number, string>)[pos] ?? null;
}

export const isMeterMode = (mode: string) => mode in HOME;

/** A reading as the LCD shows it: up to four digits and their points, and the unit's annunciators. */
type Line = { readonly text: string; readonly unit?: string; readonly left?: string };

function fourDigits(v: number, decimals: readonly number[]): string {
  for (const d of decimals) {
    const s = Math.abs(v).toFixed(d).replace("-", "");
    if (s.replace(".", "").length <= 4) return (v < 0 ? "-" : "") + s;
  }
  return "OL";
}

export function FieldpieceMeter({ mode, value, danger, tools, setMode, onIdle }: Props) {
  const has = (m: string | null) => m !== null && tools.some((t) => t.mode === m);
  const [pos, setPos] = useState(() => HOME[mode] ?? 1);
  const [sel, setSel] = useState(() => (mode === "amps" ? 1 : 0));
  const [light, setLight] = useState(true);
  const [wireless, setWireless] = useState(false);
  const [manual, setManual] = useState(false);
  const [hmm, setHmm] = useState<"" | "HOLD" | "MAX" | "MIN">("");
  const [kept, setKept] = useState<number | string | null>(null);
  const [zoom, setZoom] = useState(false);

  // The bench can change what is measured on its own (a hint puts the clamp on a wire): the knob follows.
  const [seen, setSeen] = useState(mode);
  if (mode !== seen) {
    setSeen(mode);
    if (isMeterMode(mode) && modeAt(pos, sel) !== mode) {
      setPos(HOME[mode]);
      setSel(mode === "amps" ? 1 : 0);
      setHmm("");
    }
  }
  // H/M/m: HOLD keeps the reading; MAX and MIN keep the highest or lowest since.
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    if ((hmm === "MAX" || hmm === "MIN") && typeof value === "number" && Number.isFinite(value) && typeof kept === "number") {
      if ((hmm === "MAX" && value > kept) || (hmm === "MIN" && value < kept)) setKept(value);
    }
  }

  const turn = (to: number) => {
    const p = ((to % 12) + 12) % 12;
    if (p === pos) return;
    setPos(p);
    setSel(0);
    setHmm("");
    const m = modeAt(p, 0);
    if (m && has(m) && m !== mode) setMode(m);
    onIdle?.(!(m && has(m)));
  };
  const select = () => {
    const n = SELECTS[pos];
    if (!n) return;
    const s = (sel + 1) % n;
    setSel(s);
    setHmm("");
    const m = modeAt(pos, s);
    if (m && has(m) && m !== mode) setMode(m);
  };
  const holdKey = () => {
    const next = hmm === "" ? "HOLD" : hmm === "HOLD" ? "MAX" : hmm === "MAX" ? "MIN" : "";
    setHmm(next);
    setKept(next === "" ? null : value);
  };

  // ------------------------------------------------------------------ what the LCD shows
  const off = pos === 0;
  const want = modeAt(pos, sel);
  const live = want !== null && has(want) && want === mode;
  const v = hmm && kept !== null ? kept : value;
  const n = typeof v === "number" ? v : null;
  let top: Line = { text: "" };
  let bottom: Line = { text: "" };
  const icons: string[] = [];
  let hv = false;
  let beep = false;
  if (!off) {
    if (danger && live) {
      bottom = { text: "Err" };
    } else if (pos === 1 || pos === 2) {
      const volts = live && mode === "volts" ? (n ?? 0) : 0;
      if (sel === 1) {
        const a = live ? (n === null ? 0 : n) : 0;
        top = { text: a === Infinity ? "OL" : fourDigits(a, pos === 1 ? [2, 1] : [1, 0]), unit: "A", left: "AC" };
        bottom = { text: "0.0", unit: "V", left: "AC" };
      } else {
        if (sel === 2) top = { text: volts > 1 ? "60.00" : "0.00", unit: "Hz" };
        bottom = { text: fourDigits(volts < 0.05 ? 0 : volts, [1, 0]), unit: "V", left: "AC" };
        hv = volts > 30;
      }
    } else if (pos === 3) {
      const dc = live ? (n ?? 0) : 0;
      if (sel === 1) top = { text: "0.00", unit: "A", left: "DC" };
      bottom = { text: fourDigits(Math.abs(dc) < 0.05 ? 0 : dc, [1, 0]), unit: "V", left: "DC" };
      hv = Math.abs(dc) > 30;
    } else if (pos === 4) {
      const volts = mode === "volts" ? (n ?? 0) : 0;
      bottom = { text: volts > 1 ? "60.00" : "0.00", unit: "Hz" };
    } else if (pos === 5) {
      bottom = { text: live ? fourDigits(n ?? 0, [2, 1]) : "0.00", unit: "\u00b5A", left: "DC" };
    } else if (pos === 7) {
      const t = live && n !== null ? fourDigits(n, [1, 0]) : "OL";
      top = { text: sel === 2 ? "OL" : t, unit: "\u00b0F", left: sel === 2 ? "T2" : "T1" };
      bottom = sel === 0 ? { text: "OL", unit: "\u00b0F", left: "T2" } : { text: "OL", unit: "\u00b0F", left: "T1-T2" };
    } else if (pos === 8) {
      bottom = live && n !== null ? { text: n === Infinity ? "OL" : fourDigits(n, [2, 1, 0]), unit: "\u00b5F" } : { text: "0.00", unit: "\u00b5F" };
    } else if (pos === 10) {
      const r = live ? n : null;
      if (sel === 2) bottom = { text: r !== null && r < 50 ? "0.000" : "OL", unit: "V" };
      else if (r === null || r === Infinity) bottom = { text: "OL", unit: "\u03a9" };
      else if (r >= 1e6) bottom = { text: fourDigits(r / 1e6, [3, 2, 1]), unit: "M\u03a9" };
      else if (r >= 1e4) bottom = { text: fourDigits(r / 1e3, [2, 1]), unit: "k\u03a9" };
      else bottom = { text: fourDigits(r, [1, 0]), unit: "\u03a9" };
      if (sel === 1) icons.push("cont");
      beep = sel === 1 && r !== null && r < 30;
    } else if (pos === 6) {
      bottom = { text: "----" };
    } else if (pos === 9) {
      bottom = { text: "EF" };
    } else if (pos === 11) {
      top = { text: "----", unit: "PF" };
      bottom = { text: "0.00", unit: "kW" };
    }
    if (typeof v === "string" && live) bottom = { text: v.slice(0, 4) };
  }

  // ------------------------------------------------------------------ the knob, by hand
  const dialRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const aim = (e: ReactPointerEvent) => {
    const b = dialRef.current?.getBoundingClientRect();
    if (!b) return;
    const a = Math.atan2(e.clientX - (b.left + b.width / 2), -(e.clientY - (b.top + b.height / 2)));
    turn(Math.round(((a * 180) / Math.PI + 360) / 30) % 12);
  };
  const onWheel = (e: ReactWheelEvent) => turn(pos + (e.deltaY > 0 ? 1 : -1));

  const at = (p: readonly number[]) => ({ left: `${p[0]}%`, top: `${p[1]}%` });
  const key = (k: keyof typeof SC680.keys) => {
    const r = SC680.keys[k];
    return { left: `${r.at[0]}%`, top: `${r.at[1]}%`, width: `${r.w}%`, height: `${r.h}%` };
  };
  const lcd = SC680.lcd;
  const lit = light && !off;

  return (
    <div
      className={`${styles.fp} ${zoom ? styles.fpZoom : ""}`}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setZoom(true); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setZoom(false); }}
    >
      <div className={styles.fpBody}>
        {/* The rendered meter; its knob, LCD and lights are drawn live. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marketing/hvac-lab/tools/sc680/face.webp" alt="" className={styles.fpFace} draggable={false} />
        <div
          className={`${styles.fpLcd} ${lit ? styles.fpLit : ""}`}
          style={{ left: `${lcd.at[0]}%`, top: `${lcd.at[1]}%`, width: `${lcd.w}%`, height: `${lcd.h}%` }}
          onClick={() => setZoom((z) => !z)}
          aria-live="off"
        >
          {off ? null : (
            <>
              <div className={styles.fpIcons}>
                <span>{icons.includes("cont") ? "\u2022)))" : ""}</span>
                <span>{sel === 2 && pos === 10 ? "\u2192|" : ""}</span>
                <span>{wireless ? "((\u2022)) ON" : ""}</span>
                <span className={styles.fpBatt} />
              </div>
              <LcdLine line={top} small />
              <LcdLine line={bottom} hv={hv} />
              <div className={styles.fpIcons}>
                <span>APO</span>
                <span>{hmm}</span>
                <span>{manual ? "\u25c9" : ""}</span>
              </div>
            </>
          )}
        </div>
        <i className={`${styles.fpLed} ${hv && !off ? styles.fpLedRed : ""}`} style={at(SC680.leds.red)} />
        <i className={`${styles.fpLed} ${beep && !off ? styles.fpLedGreen : ""}`} style={at(SC680.leds.green)} />
        <div
          ref={dialRef}
          className={styles.fpDial}
          style={{ left: `${SC680.dial.at[0]}%`, top: `${SC680.dial.at[1]}%`, width: `${SC680.dial.r * 2}%` }}
          role="slider"
          tabIndex={0}
          aria-label="Meter dial"
          aria-valuemin={0}
          aria-valuemax={11}
          aria-valuenow={pos}
          aria-valuetext={POSITIONS[pos]}
          title={POSITIONS[pos]}
          onPointerDown={(e) => { dragging.current = true; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); aim(e); }}
          onPointerMove={(e) => { if (dragging.current) aim(e); }}
          onPointerUp={() => { dragging.current = false; }}
          onWheel={onWheel}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); turn(pos + 1); }
            if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); turn(pos - 1); }
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marketing/hvac-lab/tools/sc680/knob.webp" alt="" draggable={false} style={{ width: `${(SC680.dial.knob / (SC680.dial.r * 2)) * 100}%`, transform: `translate(-50%, -50%) rotate(${pos * 30}deg)` }} />
        </div>
        <button type="button" className={styles.fpKey} style={key("select")} aria-label="Select" onClick={select} />
        <button type="button" className={styles.fpKey} style={key("hold")} aria-label={`Hold, max, min${hmm ? `: ${hmm}` : ""}`} onClick={holdKey} />
        <button type="button" className={styles.fpKey} style={key("light")} aria-label="Backlight" aria-pressed={light} onClick={() => setLight((l) => !l)} />
        <button type="button" className={styles.fpKey} style={key("range")} aria-label="Range" aria-pressed={manual} onClick={() => setManual((m) => !m)} />
        <button type="button" className={styles.fpKey} style={key("wireless")} aria-label="Wireless" aria-pressed={wireless} onClick={() => setWireless((w) => !w)} />
        {/* Where the leads plug in: COM (black) and + (red). */}
        <i data-jack="black" className={styles.fpJack} style={at(SC680.jacks.com)} />
        <i data-jack="red" className={styles.fpJack} style={at(SC680.jacks.plus)} />
      </div>
      <p className={styles.fpSay} aria-live="polite">{off ? "Meter off" : POSITIONS[pos]}{want && !has(want) ? ": nothing to read here on this unit" : ""}</p>
    </div>
  );
}

// ------------------------------------------------------------------ the LCD's seven-segment digits
const SEGS: Readonly<Record<string, string>> = {
  "0": "abcdef", "1": "bc", "2": "abdeg", "3": "abcdg", "4": "bcfg", "5": "acdfg", "6": "acdefg", "7": "abc", "8": "abcdefg", "9": "abcdfg",
  "-": "g", " ": "", O: "abcdef", L: "def", E: "adefg", r: "eg", F: "aefg", P: "abefg", A: "abcefg", b: "cdefg", C: "adef", d: "bcdeg",
  H: "bcefg", n: "ceg", o: "cdeg", t: "defg", S: "acdfg", U: "bcdef", h: "cefg",
};
// Segment shapes in a 10 x 18 cell, slanted like the meter's.
const SHAPE: Readonly<Record<string, string>> = {
  a: "M2.2 0.6 L8.4 0.6 L7.3 1.9 L3.3 1.9 Z",
  b: "M8.8 1.0 L8.2 8.2 L7.2 7.6 L7.6 2.2 Z",
  c: "M8.1 9.6 L7.5 16.8 L6.4 15.6 L6.9 10.2 Z",
  d: "M1.4 17.2 L7.2 17.2 L6.1 15.9 L2.5 15.9 Z",
  e: "M1.0 9.6 L2.2 10.2 L1.8 15.6 L0.6 16.8 Z",
  f: "M1.8 1.0 L3.0 2.2 L2.6 7.6 L1.5 8.2 Z",
  g: "M2.0 8.9 L3.0 8.3 L7.1 8.3 L7.8 8.9 L6.9 9.5 L2.8 9.5 Z",
};

function LcdLine({ line, small, hv }: { readonly line: Line; readonly small?: boolean; readonly hv?: boolean }) {
  // Characters and the points after them, right-aligned into four cells.
  const cells: { ch: string; dot: boolean }[] = [];
  for (const ch of line.text) {
    if (ch === "." && cells.length) cells[cells.length - 1].dot = true;
    else cells.push({ ch, dot: false });
  }
  while (cells.length < 4) cells.unshift({ ch: " ", dot: false });
  const shown = cells.slice(-4);
  return (
    <div className={`${styles.fpLine} ${small ? styles.fpLineSmall : ""}`}>
      <span className={styles.fpLeft}>
        {line.left ?? ""}
        {hv ? <b>{"\u26a1"}</b> : null}
      </span>
      <svg viewBox="0 0 44 18" className={styles.fpDigits} aria-label={line.text}>
        {shown.map((c, i) => (
          <g key={i} transform={`translate(${i * 11},0)`}>
            {Object.keys(SHAPE).map((s) => (
              <path key={s} d={SHAPE[s]} className={(SEGS[c.ch] ?? "").includes(s) ? styles.segOn : styles.segOff} />
            ))}
            <circle cx="9.4" cy="16.8" r="0.8" className={c.dot ? styles.segOn : styles.segOff} />
          </g>
        ))}
      </svg>
      <span className={styles.fpUnit}>{line.unit ?? ""}</span>
    </div>
  );
}
