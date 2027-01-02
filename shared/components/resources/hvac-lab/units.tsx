"use client";

/**
 * What each unit's stage shows beyond its points: the clickable sections and inset cards on the whole-unit picture,
 * which picture a view shows right now (an iced coil, a loose thermostat wire), layers over the picture (the
 * furnace's burners), things drawn inside the picture (the board's display, the wall switch), where the crowded
 * pictures open close up, and the unit's schematic. The rest of the bench is the same for every unit.
 */
import { AhServiceTool } from "./AhServiceTool";
import { AhScreens } from "./AhScreens";
import { ChServiceTool } from "./ChServiceTool";
import Image from "next/image";
import type { ComponentType, ReactNode } from "react";
import { displayText, type FurnaceState, type Parts } from "@/shared/lib/hvac-lab/furnace";
import type { AcParts, AcState } from "@/shared/lib/hvac-lab/ac/unit";
import { msSight } from "@/shared/lib/hvac-lab/ms/lab";
import { MS_POINTS } from "@/shared/lib/hvac-lab/ms/points";
import { GP_POINTS } from "@/shared/lib/hvac-lab/gp/points";
import type { GpState } from "@/shared/lib/hvac-lab/gp/unit";
import { BO_POINTS } from "@/shared/lib/hvac-lab/bo/points";
import type { BoState } from "@/shared/lib/hvac-lab/bo/unit";
import { RT_POINTS } from "@/shared/lib/hvac-lab/rt/points";
import type { RtState } from "@/shared/lib/hvac-lab/rt/unit";
import { WI_POINTS } from "@/shared/lib/hvac-lab/wi/points";
import { IP_DOORS, IP_TD7_SCREEN } from "@/shared/lib/hvac-lab/ip/points";
import { DIAG_NAMES as IP_DIAG_NAMES } from "@/shared/lib/hvac-lab/ip/lab";
import type { IpParts, IpState } from "@/shared/lib/hvac-lab/ip/unit";
import { CH_POINTS } from "@/shared/lib/hvac-lab/ch/points";
import { AH_POINTS } from "@/shared/lib/hvac-lab/ah/points";
import { ahSetpoints, type AhState } from "@/shared/lib/hvac-lab/ah/unit";
import { chSetpoint, type ChState } from "@/shared/lib/hvac-lab/ch/unit";
import { SETPOINT, type WiParts, type WiState } from "@/shared/lib/hvac-lab/wi/unit";
import type { LampCode, LedCode, MsState } from "@/shared/lib/hvac-lab/ms/unit";
import styles from "./lab.module.css";
import type { Model3D } from "./Stage3D";
import AH_WORLD from "@/shared/lib/hvac-lab/ah/data/world-ah.json";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each unit's own state and parts
type Any = any;

export type Region = { readonly view: string; readonly label: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; /** The name goes under the box, where one beside it would cover its neighbour's. */ readonly under?: boolean; /** On a phone, a box near the right edge: its name goes under (or over) it, not off the picture. */ readonly phone?: "under" | "over" };
export type Inset = { readonly view: string; readonly label: string; readonly note: string };
export type Focus = { readonly x: number; readonly y: number; readonly k: number };

export type StageSpec = {
  /** The whole-unit picture, where the sections and insets are. */
  readonly home: string;
  /** Where a call opens, when not on the whole unit: a section a tech can start working at straight away (owner
   *  2027-01-01: landing on the whole unit, nothing took a lead, and people may leave before they find a section). */
  readonly start?: string;
  readonly doors: readonly Region[];
  readonly insets: readonly Inset[];
  /** The picture a view shows now, from the view's own picture path, without ".webp" (each also has a "-3520" copy). */
  readonly file: (view: string, base: string, s: Any, parts: Any, fixed: boolean) => string;
  /** Pictures that open close up, and how close a glowing point or a hint brings them. */
  readonly crowded: Readonly<Record<string, Focus & { readonly glowK: number; readonly aimK: number }>>;
  readonly glowK: number;
  /** A layer over the picture (the furnace's burners). */
  readonly overlay?: (view: string, s: Any) => ReactNode;
  /** Drawn inside the picture (the furnace board's display, the wall switch). */
  readonly inPicture?: (view: string, s: Any, o: { readonly showCodes: boolean; readonly powerOn: boolean; readonly onSwitch: () => void; readonly onTool?: () => void }) => ReactNode;
  /** The unit as a real-time 3D model, for the bench's 3D view (units that have one). */
  readonly model3d?: Model3D;
  /** A laptop on the unit's controller (its service tool): opened from the bench, on a private link for now. */
  /** The bench's meter is the Fieldpiece clamp meter (FieldpieceMeter.tsx), its dial choosing what is measured. */
  readonly fieldpiece?: boolean;
  /** What the button that opens the tool is called (the air handler's is a laptop). */
  readonly toolName?: { readonly long: string; readonly short: string };
  readonly serviceTool?: ComponentType<{ readonly s: Any; readonly controls: Any; readonly setControls: (c: Any) => void; readonly onClose: () => void }>;
  /** The unit's screens up close (the drive's keypad, the operator display), opened by reading them. */
  readonly screens?: ComponentType<{ readonly s: Any; readonly item: "display" | "keypad"; readonly onClose: () => void }>;
  /** The schematic: a component and the size it draws at. */
  readonly Schematic: ComponentType<Any>;
  readonly schematicSize: { readonly width: number; readonly height: number };
};

/** A look through the burner opening. It follows the igniter and the flame as they come and go. */
function Burners({ f }: { readonly f: FurnaceState }) {
  const words = f.flame > 0.3 ? "Burners lit" : f.igniterHeat > 0.5 ? "Igniter glowing" : "No glow, no flame";
  return (
    <figure className={styles.burners}>
      <Image src="/marketing/hvac-lab/burners-cold.webp" alt="" width={880} height={640} unoptimized />
      <Image src="/marketing/hvac-lab/burners-glow.webp" alt="" width={880} height={640} unoptimized style={{ opacity: f.igniterHeat }} />
      <Image src="/marketing/hvac-lab/burners-flame.webp" alt="" width={880} height={640} unoptimized className={f.flame > 0.3 ? styles.flicker : undefined} style={{ opacity: Math.min(1, f.flame * 1.1) }} />
      <figcaption>{words}</figcaption>
    </figure>
  );
}

export function furnaceStage(Schematic: ComponentType<Any>, schematicSize: StageSpec["schematicSize"]): StageSpec {
  return {
    home: "system",
    doors: [
      { view: "burner", label: "Burner section", x: 0.4345, y: 0.307, w: 0.2245, h: 0.24 },
      { view: "board", label: "Control board", x: 0.4475, y: 0.577, w: 0.1445, h: 0.124 },
      { view: "blower", label: "Blower", x: 0.592, y: 0.577, w: 0.067, h: 0.165 },
    ],
    insets: [
      { view: "power", label: "Power switch", note: "On the wall by the furnace" },
      { view: "wall", label: "Thermostat", note: "Upstairs in the hallway" },
    ],
    file: (view, base, _s, parts: Parts, fixed) => (view === "wall" && !fixed && parts.openWires.includes("statW") ? `${base}-loose` : base),
    crowded: {
      board: { x: 0.455, y: 0.478, k: 2.15, glowK: 3.2, aimK: 2.4 },
      burner: { x: 0.515, y: 0.5, k: 1.75, glowK: 2, aimK: 1.9 },
    },
    glowK: 1.6,
    overlay: (view, f: FurnaceState) => (view === "burner" ? <Burners f={f} /> : null),
    inPicture: (view, f: FurnaceState, o) => {
      if (view === "board") {
        const code = displayText(f);
        return (
          <span className={styles.display} aria-hidden="true">
            {o.showCodes || !code ? code : "•"}
          </span>
        );
      }
      if (view === "power") {
        return (
          <button type="button" data-flip className={styles.flip} style={{ left: "28.1%", top: "45.6%", width: "4.7%", height: "9.2%" }} onClick={(e) => { e.stopPropagation(); o.onSwitch(); }} aria-label={o.powerOn ? "Turn the furnace switch off" : "Turn the furnace switch on"}>
            <span>{o.powerOn ? "ON" : "OFF"}</span>
          </button>
        );
      }
      return null;
    },
    Schematic,
    schematicSize,
  };
}

/** The heat pump: doors on the outside picture lead to the fan, the control box, the service valves and the disconnect. */
export function hpStage(Schematic: ComponentType<Any>, schematicSize: StageSpec["schematicSize"]): StageSpec {
  return {
    home: "unit",
    // Measured on the unit picture (fractions of 1760 x 1600).
    doors: [
      { view: "fan", label: "Outdoor fan", x: 0.27, y: 0.25, w: 0.24, h: 0.09 },
      { view: "box", label: "Control box", x: 0.42, y: 0.38, w: 0.11, h: 0.24 },
      { view: "valves", label: "Service valves", x: 0.49, y: 0.65, w: 0.08, h: 0.1 },
      { view: "disconnect", label: "Disconnect", x: 0.76, y: 0.13, w: 0.14, h: 0.2, phone: "under" },
    ],
    insets: [],
    // An iced outdoor coil shows from outside.
    file: (view, base, s: { readonly frost: number }) => (view === "unit" && s.frost > 0.6 ? `${base}-ice` : base),
    crowded: {
      compressor: { x: 0.415, y: 0.53, k: 2.2, glowK: 3, aimK: 2.6 },
      box: { x: 0.47, y: 0.36, k: 1.5, glowK: 2.4, aimK: 2 },
      board: { x: 0.6, y: 0.5, k: 1.3, glowK: 2.2, aimK: 1.8 },
      sensor: { x: 0.45, y: 0.6, k: 1.4, glowK: 2.2, aimK: 1.8 },
    },
    glowK: 1.8,
    Schematic,
    schematicSize,
  };
}

/**
 * Is a code light on at this moment of the unit's clock? N blinks (half a second on, half off) then 2.5 s dark; the
 * serial error's steady half-second blinking; the S2-S3 test's 3.6 s off, 0.8 s on. Read off the simulation's time,
 * so the lights keep step with the unit (and speed up when the bench runs fast).
 */
export function codeLightOn(code: LampCode | LedCode, steady: boolean, t: number): boolean {
  if (code === 0 || code === "lit") return steady;
  if (code === "off") return false;
  if (code === "fast") return t % 1 < 0.5;
  if (code === "bridge") return t % 4.4 >= 3.6;
  const ph = t % (code + 2.5);
  return ph < code && ph % 1 < 0.5;
}
const readoutAt = (item: string) => MS_POINTS.find((p) => p.spot.kind === "readout" && p.spot.item === item);

/** The mini split: doors on the outside picture lead to the terminal block, the valves, the inverter board, the compressor and the disconnect. */
export function msStage(Schematic: ComponentType<Any>, schematicSize: StageSpec["schematicSize"]): StageSpec {
  const lamp = readoutAt("lamp");
  const led = readoutAt("led");
  return {
    home: "unit",
    // Measured on the unit picture (fractions of 1760 x 1600).
    doors: [
      { view: "board", label: "Inverter board", x: 0.47, y: 0.36, w: 0.16, h: 0.07 },
      { view: "compressor", label: "Compressor", x: 0.46, y: 0.46, w: 0.11, h: 0.2 },
      { view: "terminals", label: "Terminals", x: 0.6, y: 0.52, w: 0.07, h: 0.09 },
      { view: "valves", label: "Service valves", x: 0.6, y: 0.61, w: 0.07, h: 0.08 },
      { view: "disconnect", label: "Disconnect", x: 0.77, y: 0.06, w: 0.13, h: 0.19, phone: "under" },
    ],
    insets: [],
    // An iced outdoor coil shows from outside.
    file: (view, base, s: MsState) => (view === "unit" && s.frost > 0.6 ? `${base}-ice` : base),
    crowded: {
      board: { x: 0.505, y: 0.53, k: 1.45, glowK: 2.6, aimK: 2 },
      compressor: { x: 0.47, y: 0.4, k: 1.8, glowK: 2.6, aimK: 2.2 },
      box: { x: 0.38, y: 0.47, k: 1.15, glowK: 2.4, aimK: 1.9 },
    },
    glowK: 1.8,
    // The head's operation lamp and the inverter board's LED, blinking their codes.
    inPicture: (view, s: MsState) => {
      const at = view === "head" ? lamp : view === "board" ? led : null;
      if (!at || at.view !== view) return null;
      const sight = msSight(s, s.parts);
      const on = view === "head" ? codeLightOn(s.lamp, sight.lamp === "lit", s.time) : codeLightOn(s.led, true, s.time);
      return <span aria-hidden="true" className={`${styles.codeLight} ${view === "head" ? styles.codeLamp : styles.codeLed} ${on ? styles.codeOn : ""}`} style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%` }} />;
    },
    Schematic,
    schematicSize,
  };
}

/** The gas pack: doors on the outside picture lead to the control box, the heating section, the compressor, the fan and the disconnect. */
export function gpStage(Schematic: ComponentType<Any>, schematicSize: StageSpec["schematicSize"]): StageSpec {
  const red = GP_POINTS.find((p) => p.spot.kind === "readout" && p.spot.item === "red");
  const amber = GP_POINTS.find((p) => p.spot.kind === "readout" && p.spot.item === "amber");
  return {
    home: "unit",
    // Measured on the unit picture (fractions of 1760 x 1600).
    doors: [
      { view: "controls", label: "Control box", x: 0.24, y: 0.37, w: 0.15, h: 0.1 },
      { view: "burners", label: "Heat section", x: 0.25, y: 0.5, w: 0.14, h: 0.18 },
      { view: "compressor", label: "Compressor", x: 0.41, y: 0.42, w: 0.1, h: 0.28 },
      { view: "fan", label: "Condenser fan", x: 0.5, y: 0.3, w: 0.2, h: 0.07, phone: "over" },
      { view: "disconnect", label: "Disconnect", x: 0.85, y: 0.21, w: 0.1, h: 0.13, phone: "over" },
    ],
    insets: [],
    file: (_view, base) => base,
    crowded: {
      controls: { x: 0.5, y: 0.45, k: 1.4, glowK: 2.2, aimK: 1.8 },
      board: { x: 0.5, y: 0.5, k: 1.2, glowK: 2, aimK: 1.6 },
      burners: { x: 0.6, y: 0.55, k: 1.5, glowK: 2.4, aimK: 2 },
      inducer: { x: 0.55, y: 0.4, k: 1.4, glowK: 2.2, aimK: 1.8 },
      compressor: { x: 0.45, y: 0.6, k: 1.5, glowK: 2.4, aimK: 2 },
    },
    glowK: 1.8,
    // The board's red and amber lights, flashing their codes.
    inPicture: (view, s: GpState) => {
      if (view !== "board" || !red || !amber) return null;
      const redOn = codeLightOn(s.red === "off" ? "off" : s.red === 0 ? "lit" : (s.red as never), true, s.time);
      const amberOn = codeLightOn(s.amber === 0 ? "off" : (s.amber as never), true, s.time);
      return (
        <>
          <span aria-hidden="true" className={`${styles.codeLight} ${styles.codeLed} ${redOn ? styles.codeOn : ""}`} style={{ left: `${red.x * 100}%`, top: `${red.y * 100}%` }} />
          <span aria-hidden="true" className={`${styles.codeLight} ${styles.codeAmber} ${amberOn ? styles.codeOn : ""}`} style={{ left: `${amber.x * 100}%`, top: `${amber.y * 100}%` }} />
        </>
      );
    },
    Schematic,
    schematicSize,
  };
}

/** The boiler: doors on the basement picture lead to the control, the burners, the damper, the gauge side, the piping and the service switch. */
export function boStage(Schematic: ComponentType<Any>, schematicSize: StageSpec["schematicSize"]): StageSpec {
  const display = BO_POINTS.find((p) => p.spot.kind === "readout" && p.spot.item === "display");
  const lwco = BO_POINTS.find((p) => p.spot.kind === "readout" && p.spot.item === "lwco");
  return {
    home: "room",
    // Measured on the basement picture (fractions of 1760 x 1600).
    doors: [
      { view: "control", label: "Control", x: 0.335, y: 0.42, w: 0.19, h: 0.1 },
      { view: "burners", label: "Burners", x: 0.335, y: 0.53, w: 0.19, h: 0.13 },
      { view: "top", label: "Damper", x: 0.36, y: 0.29, w: 0.08, h: 0.08 },
      { view: "piping", label: "Piping", x: 0.58, y: 0.24, w: 0.18, h: 0.14 },
    ],
    insets: [],
    file: (_view, base) => base,
    crowded: {
      control: { x: 0.5, y: 0.52, k: 1.05, glowK: 2.2, aimK: 1.8 },
      burners: { x: 0.45, y: 0.55, k: 1.4, glowK: 2.2, aimK: 1.8 },
      side: { x: 0.5, y: 0.5, k: 1.3, glowK: 2.2, aimK: 1.8 },
    },
    glowK: 1.8,
    // The control's display and the low-water cutoff's lights.
    inPicture: (view, s: BoState) => {
      // The control's screen is blank in the render; drawn here, measured on the control picture.
      if (view === "control" && display) {
        const words = !s.powered ? "" : s.status === "Err" ? "Err" : `STA ${s.status}`;
        const temp = s.powered ? `${Math.round(s.waterF)}\u00b0F` : "";
        return (
          <svg aria-hidden="true" viewBox="0 0 240 158" className={styles.boDisplay} style={{ left: "24.8%", top: "15.4%", width: "27.2%", height: "18.1%" }}>
            <rect width="240" height="158" rx="6" className={s.powered ? styles.boScreenOn : styles.boScreenOff} />
            <text x="120" y="78" textAnchor="middle">{words}</text>
            <text x="120" y="128" textAnchor="middle" className={styles.boScreenSmall}>{temp}</text>
          </svg>
        );
      }
      // The low-water cutoff's light: red LOW WATER, green when the water is fine and it has power.
      if (view === "side" && lwco && lwco.view === "side") {
        const atCutoff = s.ctl.serviceSwitch && !s.parts.switchOff && !s.parts.openWires.includes("line") && !s.ctl.lifted.includes("line");
        if (!atCutoff) return null;
        return <span aria-hidden="true" className={`${styles.codeLight} ${s.lowWater ? styles.codeLed : styles.codeGreen} ${styles.codeOn}`} style={{ left: `${lwco.x * 100}%`, top: `${lwco.y * 100}%` }} />;
      }
      return null;
    },
    Schematic,
    schematicSize,
  };
}

/** The rooftop unit: doors on the roof picture lead to the economizer, the supply fan, the control panel and the compressors. */
export function rtStage(Schematic: ComponentType<Any>, schematicSize: StageSpec["schematicSize"]): StageSpec {
  const phm = RT_POINTS.find((p) => p.spot.kind === "readout" && p.spot.item === "phaseMonitor");
  return {
    home: "roof",
    // Measured on the roof picture (fractions of 1760 x 1600).
    doors: [
      { view: "economizer", label: "Economizer", x: 0.235, y: 0.42, w: 0.07, h: 0.06 },
      { view: "fan", label: "Supply fan", x: 0.38, y: 0.5, w: 0.1, h: 0.12 },
      { view: "power", label: "Control panel", x: 0.61, y: 0.43, w: 0.13, h: 0.06 },
      { view: "compressors", label: "Compressors", x: 0.61, y: 0.53, w: 0.13, h: 0.08 },
    ],
    insets: [],
    file: (_view, base) => base,
    crowded: {
      power: { x: 0.5, y: 0.45, k: 1.5, glowK: 2.4, aimK: 2 },
      controls: { x: 0.62, y: 0.55, k: 1.6, glowK: 2.4, aimK: 2 },
      compressors: { x: 0.5, y: 0.6, k: 1.6, glowK: 2.4, aimK: 2 },
      condenser: { x: 0.45, y: 0.5, k: 1.4, glowK: 2.2, aimK: 1.8 },
    },
    glowK: 1.8,
    // The controller's screen (its render shows sample text, so it is always covered) and the phase monitor's lights.
    inPicture: (view, s: RtState) => {
      if (view === "controls") {
        const comps = Object.values(s.running).filter(Boolean).length;
        const top = !s.control ? "" : s.phase === "booting" ? "STARTING" : s.phase === "stopped" ? (s.ctl.occupied ? "STOPPED" : "UNOCC") : !s.fanRunning ? "FAN START" : s.econ ? (comps ? "ECON+DX" : "ECONOMIZE") : comps ? `COOL STG ${s.stage}` : "FAN ONLY";
        const bottom = !s.control ? "" : s.diags.length ? `ALARM x${s.diags.length}` : `DAT ${Math.round(s.dischargeAir)}F OAT ${Math.round(s.outdoorF)}`;
        return (
          <svg aria-hidden="true" viewBox="0 0 210 100" className={styles.boDisplay} style={{ left: "62.6%", top: "60.5%", width: "8.1%", height: "4.4%" }}>
            <rect width="210" height="100" rx="5" className={s.control ? styles.rtScreenOn : styles.boScreenOff} />
            <text x="105" y="44" textAnchor="middle" className={styles.rtScreenText}>{top}</text>
            <text x="105" y="84" textAnchor="middle" className={styles.rtScreenText}>{bottom}</text>
          </svg>
        );
      }
      if (view === "power" && phm && s.line) {
        return <span aria-hidden="true" className={`${styles.codeLight} ${s.phaseOk ? styles.codeGreen : styles.codeLed} ${styles.codeOn}`} style={{ left: `${phm.x * 100}%`, top: `${phm.y * 100}%` }} />;
      }
      return null;
    },
    Schematic,
    schematicSize,
  };
}

/** The walk-in: the box in the kitchen, the unit on its roof, the evaporator inside, and the kitchen's breaker panel. */
export function wiStage(Schematic: ComponentType<Any>, schematicSize: StageSpec["schematicSize"]): StageSpec {
  const display = WI_POINTS.find((p) => p.spot.kind === "readout" && p.spot.item === "display");
  return {
    home: "box",
    // Measured on the box picture (fractions of 1760 x 1600).
    doors: [
      { view: "condensing", label: "Unit on the roof", x: 0.55, y: 0.06, w: 0.2, h: 0.12, phone: "under" },
      { view: "evaporator", label: "Inside the box", x: 0.31, y: 0.3, w: 0.2, h: 0.12 },
    ],
    insets: [],
    // The evaporator iced solid, or its drain frozen with ice on the floor, until it is repaired.
    file: (view, base, s: WiState, parts: WiParts, fixed) => {
      if (view !== "evaporator" || fixed) return base;
      if (s.ice > 0.5) return `${base}-ice`;
      if (parts.drainHeaterOpen && s.drainIce > 0.6) return `${base}-drain`;
      return base;
    },
    crowded: {
      electrical: { x: 0.47, y: 0.47, k: 1.25, glowK: 2.4, aimK: 2 },
      condensing: { x: 0.5, y: 0.45, k: 1.6, glowK: 2.4, aimK: 2 },
      evaporator: { x: 0.6, y: 0.4, k: 1.4, glowK: 2.2, aimK: 1.8 },
      panel: { x: 0.55, y: 0.4, k: 1.3, glowK: 2.2, aimK: 1.8 },
    },
    glowK: 1.8,
    // The controller's display beside the door: the box temperature (or E0), its alarm codes, and its icons.
    inPicture: (view, s: WiState, o) => {
      if (view !== "box" || !display || !s.line) return null;
      const big = s.alarms.includes("E0") ? "E0" : `${Math.round(s.boxF)}`;
      const codes = o.showCodes ? s.alarms.filter((a) => a !== "E0").join(" ") : "";
      const warn = s.boxF > SETPOINT[s.box] + 10;
      return (
        <svg aria-hidden="true" viewBox="0 0 120 50" className={styles.boDisplay} style={{ left: `${display.x * 100 - 1.5}%`, top: `${display.y * 100 - 0.75}%`, width: "3%", height: "1.5%" }}>
          <rect width="120" height="50" rx="4" className={styles.rtScreenOn} />
          <text x="60" y="30" textAnchor="middle" className={styles.rtScreenText} fill={warn ? "#ff6a4d" : undefined}>{big}</text>
          <text x="60" y="45" textAnchor="middle" className={styles.rtScreenText}>{codes}</text>
        </svg>
      );
    },
    Schematic,
    schematicSize,
  };
}

export function acStage(Schematic: ComponentType<Any>, schematicSize: StageSpec["schematicSize"]): StageSpec {
  return {
    home: "outside",
    // Measured on the outside picture (fractions of 1760 x 1600).
    doors: [
      { view: "fan", label: "Condenser fan", x: 0.26, y: 0.3, w: 0.22, h: 0.12 },
      { view: "control", label: "Control box", x: 0.43, y: 0.5, w: 0.08, h: 0.2 },
      { view: "valves", label: "Service valves", x: 0.41, y: 0.72, w: 0.1, h: 0.1 },
      { view: "disconnect", label: "Disconnect", x: 0.645, y: 0.215, w: 0.115, h: 0.17 },
    ],
    // No inset cards: on a phone three of them covered half the condenser, and the tabs already reach the coil,
    // the furnace board and the thermostat.
    insets: [],
    file: (view, base, s: AcState, parts: AcParts, fixed) => {
      if (view !== "indoor") return base;
      if (s.ice > 0.5) return `${base}-ice`;
      if (parts.floatTripped && !fixed) return `${base}-pan`;
      return base;
    },
    crowded: {
      compressor: { x: 0.415, y: 0.53, k: 2.2, glowK: 3, aimK: 2.6 },
      control: { x: 0.5, y: 0.5, k: 1.15, glowK: 2.2, aimK: 1.8 },
    },
    glowK: 1.8,
    Schematic,
    schematicSize,
  };
}

/** The TD7's alarm page, laid out like Trane's own (BAS-SVX080E): the top bar, the alarm table, the tabs along the bottom. */
function Td7({ s }: { readonly s: IpState }) {
  const box = IP_TD7_SCREEN;
  const style = { left: `${box.left * 100}%`, top: `${box.top * 100}%`, width: `${(box.right - box.left) * 100}%`, height: `${(box.bottom - box.top) * 100}%` };
  if (!s.powered) return <svg aria-hidden="true" viewBox="0 0 800 480" className={styles.boDisplay} style={style} preserveAspectRatio="none"><rect width="800" height="480" fill="#050607" /></svg>;
  if (s.phase === "booting") {
    return (
      <svg aria-hidden="true" viewBox="0 0 800 480" className={styles.boDisplay} style={style} preserveAspectRatio="none">
        <rect width="800" height="480" fill="#f4f4f2" />
        <text x="400" y="230" textAnchor="middle" className={styles.td7Big}>TRANE</text>
        <text x="400" y="290" textAnchor="middle" className={styles.td7Text}>Starting up...</text>
      </svg>
    );
  }
  const rows = s.diags;
  return (
    <svg aria-hidden="true" viewBox="0 0 800 480" className={styles.boDisplay} style={style} preserveAspectRatio="none">
      <rect width="800" height="480" fill="#d9d9d6" />
      <rect width="800" height="62" fill="#3b3c3d" />
      <rect x="12" y="8" width="50" height="46" rx="5" fill="#6d6f70" />
      <rect x="70" y="8" width="50" height="46" rx="5" fill="#6d6f70" />
      <rect x="126" y="8" width="196" height="46" rx="5" fill="#5b5d5e" />
      <text x="140" y="38" className={styles.td7Light}>{!s.ctl.occupied ? "Unoccupied" : s.econ && s.compressors ? "Econ + Cooling" : s.econ ? "Economizing" : s.compressors ? "Cooling" : "Fan Only"}</text>
      <text x="332" y="26" className={styles.td7SmallLight}>Discharge Air Temperature</text>
      <text x="332" y="50" className={styles.td7Light}>Active {s.dischargeAir.toFixed(1)} {"\u00b0"}F</text>
      <rect x="548" y="8" width="114" height="46" rx="5" fill="#101112" />
      <text x="605" y="38" textAnchor="middle" className={styles.td7Light}>Auto</text>
      <rect x="672" y="8" width="116" height="46" rx="5" fill="#a32121" />
      <text x="730" y="38" textAnchor="middle" className={styles.td7Light}>Stop</text>
      <rect x="14" y="68" width="772" height="350" fill="#ffffff" />
      <text x="736" y="92" textAnchor="end" className={styles.td7Head}>Active Alarms</text>
      <text x="736" y="114" textAnchor="end" className={styles.td7Text}>{rows.length} Active Alarm{rows.length === 1 ? "" : "s"}</text>
      <rect x="24" y="74" width="136" height="44" rx="4" fill="#7a7c7d" />
      <text x="92" y="102" textAnchor="middle" className={styles.td7Light}>Reset Alarms</text>
      <rect x="22" y="124" width="760" height="34" fill="#8c8e8f" />
      {["!", "Target", "Severity", "Date and Time", "Description"].map((h, i) => (
        <text key={h} x={[36, 86, 196, 332, 442][i]} y="146" className={styles.td7Light}>{h}</text>
      ))}
      {rows.length === 0 ? <text x="400" y="230" textAnchor="middle" className={styles.td7Text}>No active alarms</text> : null}
      {rows.map((d, i) => (
        <g key={d}>
          <rect x="22" y={162 + i * 52} width="760" height="48" fill="#f4f0e4" />
          <rect x="22" y={162 + i * 52} width="8" height="48" fill="#e8a33a" />
          <path d={`M58 ${172 + i * 52}l14 26h-28z`} fill="#e8a33a" />
          <text x="86" y={192 + i * 52} className={styles.td7Text}>Unit</text>
          <text x="196" y={192 + i * 52} className={styles.td7Text}>Warning</text>
          <text x="332" y={192 + i * 52} className={styles.td7Text}>Today</text>
          <text x="442" y={192 + i * 52} className={styles.td7Small}>{IP_DIAG_NAMES[d]}</text>
        </g>
      ))}
      <rect x="18" y="364" width="150" height="46" rx="4" fill="#c9cbcc" />
      <text x="93" y="393" textAnchor="middle" className={styles.td7Text}>Active Alarms</text>
      <rect x="174" y="364" width="150" height="46" rx="4" fill="#f4f4f4" stroke="#bbb" />
      <text x="249" y="393" textAnchor="middle" className={styles.td7Text}>Historic Alarms</text>
      <rect y="420" width="800" height="60" fill="#2f3031" />
      {["Alarms", "Reports", "Data Graphs", "Settings"].map((t, i) => (
        <g key={t}>
          <rect x={34 + i * 184} y="428" width="178" height="46" rx="4" fill={i === 0 ? (rows.length ? "#8a1414" : "#4a4c4d") : "#4a4c4d"} />
          <text x={123 + i * 184} y="458" textAnchor="middle" className={styles.td7Light}>{t}</text>
        </g>
      ))}
    </svg>
  );
}

/** The IntelliPak: the unit outside, its air handler control panel, the outdoor air intake, the RHPX opened, the return sensor, the TD7. */
export function ipStage(Schematic: ComponentType<Any>, schematicSize: StageSpec["schematicSize"]): StageSpec {
  const door = (view: string, label: string, cp: string, w: number, h: number): Region => {
    const [x, y] = IP_DOORS[cp] ?? [0.5, 0.5];
    return { view, label, x: x - w / 2, y: y - h / 2, w, h };
  };
  return {
    home: "unit",
    doors: [
      door("intake", "Outdoor air intake", "doorIntake", 0.1, 0.12),
      { ...door("return", "Return sensor", "doorReturn", 0.1, 0.08), under: true },
      door("controls", "Control panel", "doorPanel", 0.1, 0.12),
      { ...door("td7", "TD7", "doorMain", 0.08, 0.1), under: true },
    ],
    insets: [],
    // The opened RHPX shows its wires the way they're landed, and its switch 3, until it's repaired.
    file: (view, base, _s, parts: IpParts, fixed) => {
      if (view !== "rhpx" || fixed) return base;
      if (parts.landing === "blackOnVinMinus") return `${base}-vinm`;
      if (parts.landing === "blackLoose") return `${base}-loose`;
      if (parts.landing === "swapped") return `${base}-swapped`;
      if (parts.voltageMode) return `${base}-sw3`;
      return base;
    },
    crowded: {
      controls: { x: 0.5, y: 0.5, k: 1, glowK: 2.6, aimK: 2 },
      intake: { x: 0.6, y: 0.55, k: 1.2, glowK: 2.4, aimK: 1.8 },
    },
    glowK: 2,
    inPicture: (view, s: IpState) => (view === "td7" ? <Td7 s={s} /> : null),
    Schematic,
    schematicSize,
  };
}

/** The chiller plant: the plant room, the drive cabinet and its controller, the pumps, the compressor, the water side. */
const CH_STATUS: Readonly<Record<ChState["phase"], string>> = {
  dark: "", off: "READY", timeout: "RECYCLE DELAY", prestart: "PRESTART", pumps: "PUMPS ON", vanes: "VANES CLOSING", oil: "OIL PUMP ON",
  prelube: "PRELUBE", starting: "STARTING", running: "RUNNING", softStop: "STOPPING", postlube: "POST-LUBE", tripped: "TRIPPED",
};
export function chStage(Schematic: ComponentType<Any>, schematicSize: StageSpec["schematicSize"]): StageSpec {
  const display = CH_POINTS.find((p) => p.spot.kind === "readout" && p.spot.item === "display");
  return {
    home: "plant",
    doors: [],
    insets: [],
    file: (_view, base) => base,
    crowded: {
      terminals: { x: 0.38, y: 0.47, k: 1.6, glowK: 2.6, aimK: 2.2 },
      chwPump: { x: 0.48, y: 0.52, k: 1.1, glowK: 2.2, aimK: 1.8 },
      cwPump: { x: 0.44, y: 0.55, k: 1.1, glowK: 2.2, aimK: 1.8 },
      oil: { x: 0.52, y: 0.46, k: 1.1, glowK: 2.2, aimK: 1.8 },
      evap: { x: 0.47, y: 0.54, k: 1.5, glowK: 2.4, aimK: 2 },
      mcc: { x: 0.545, y: 0.48, k: 1.35, glowK: 2.4, aimK: 2 },
    },
    glowK: 1.8,
    serviceTool: ChServiceTool,
    toolName: { long: "Screen", short: "Screen" },
    // The controller's screen on the cabinet door, drawn live over the render on both pictures that show it: dark with no
    // power, otherwise its home page. Tapping it opens the touchscreen.
    inPicture: (view, s: ChState, o) => {
      const at = view === "panel" ? { left: "19.5%", top: "11%", width: "61%", height: "46%" } : view === "drive" ? { left: "0%", top: "28.4%", width: "24.3%", height: "18.1%" } : null;
      if (!at || !display) return null;
      const alarm = s.alarms[0];
      const warn = Boolean(alarm) || s.lcw > chSetpoint(s.ctl) + 5;
      return (
        <button type="button" className={styles.chScreen} style={at} onClick={o.onTool} aria-label="Open the chiller's touchscreen">
          <svg aria-hidden="true" viewBox="0 0 600 420" preserveAspectRatio="none">
            <rect width="600" height="420" fill={s.control ? "#0b2236" : "#05080b"} />
            {s.control ? (
              <>
                <rect width="600" height="64" fill="#12395a" />
                <text x="24" y="43" fontSize="30" fontWeight="700" fill="#dcecf8">CH-1</text>
                <text x="576" y="43" textAnchor="end" fontSize="28" fontWeight="700" fill={s.phase === "tripped" ? "#ff8a70" : "#9fe3b0"}>{CH_STATUS[s.phase] || "OFF"}</text>
                {[["LEAVING CHW", `${Math.round(s.lcw)}\u00b0`, warn], ["MOTOR AMPS", `${Math.round(s.amps)}%`, false], ["VANES", `${Math.round(s.vanes)}%`, false]].map(([name, value, bad], i) => (
                  <g key={String(name)} transform={`translate(${18 + i * 192} 86)`}>
                    <rect width="180" height="150" rx="10" fill="#133049" />
                    <text x="90" y="34" textAnchor="middle" fontSize="19" fill="#93b3cc">{name}</text>
                    <text x="90" y="108" textAnchor="middle" fontSize="62" fontWeight="700" fill={bad ? "#ff8a70" : "#eef7ff"}>{value}</text>
                  </g>
                ))}
                <rect x="18" y="254" width="564" height="74" rx="10" fill={alarm ? "#5a1d16" : "#102a40"} />
                <text x="300" y="300" textAnchor="middle" fontSize="30" fontWeight="700" fill={alarm ? "#ffd2c8" : "#93b3cc"}>{alarm ? (o.showCodes ? `ALARM ${alarm.slice(1)}` : "ALARM") : `SETPOINT ${chSetpoint(s.ctl)}\u00b0F`}</text>
                <rect x="150" y="346" width="300" height="56" rx="28" fill="#1f6feb" />
                <text x="300" y="383" textAnchor="middle" fontSize="27" fontWeight="700" fill="#fff">TAP TO OPEN</text>
              </>
            ) : null}
          </svg>
        </button>
      );
    },
    Schematic,
    schematicSize,
  };
}

/** The air handler: the unit in its mechanical room, its control panel, the mixing box, the coils, the fan, the drive, the duct. */
const AH_STATUS: Readonly<Record<AhState["phase"], string>> = { dark: "", off: "UNOCCUPIED", starting: "FAN STARTING", running: "OCCUPIED", tripped: "ALARM" };
export function ahStage(Schematic: ComponentType<Any>, schematicSize: StageSpec["schematicSize"]): StageSpec {
  const display = AH_POINTS.find((p) => p.spot.kind === "readout" && p.spot.item === "display");
  return {
    home: "unit",
    // The control panel: the controller's screen and the 24 V circuit, where a tech starts on this unit.
    start: "panel",
    doors: [],
    insets: [],
    file: (_view, base) => base,
    model3d: {
      // ?v= names this export: the site caches the model and its lightmaps for a day (and a week stale), so bump it on
      // every re-export or re-bake, the way the pictures' PICTURE_REV is bumped.
      url: "/marketing/hvac-lab/ah/3d/ah.glb?v=0102a", probe: "/marketing/hvac-lab/ah/3d/room.hdr", sun: [-4, -2.5, 11], views: AH_WORLD.views, home: "unit",
      // Each section opens as you walk up to it: the control panel's door, the disconnect's door, the drive's cover, the
      // filter and mixing box doors, the coil and fan section doors.
      opens: { panel: ["cp"], disc: ["disc"], drive: ["vfd_cover"], mixing: ["filter_section", "mixing_box"], coils: ["cooling_coil_section"], fan: ["fan_section", "motor_box"] },
      // The service laptop on its magnetic tray, on the casing just above the control panel.
      laptop: [1.384, -4.04, 1.1],
      // The drive is small (an ACH580 R3, 203 mm wide): its section stands you nearer than the others.
      // The fan section: its picture is taken from across the aisle (a wide lens) to show the whole section; in 3D you
      // stand at its door, where the motor's terminal box and the belt guard are big enough to work on.
      pull: { drive: 0.9, disc: 1.0, duct: 1.0, fan: 0.62 },
      lens: { fan: 32 },
    },
    serviceTool: AhServiceTool,
    screens: AhScreens,
    fieldpiece: true,
    crowded: {
      panel: { x: 0.45, y: 0.42, k: 1.45, glowK: 2.4, aimK: 2 },
      drive: { x: 0.5, y: 0.4, k: 1.25, glowK: 2.2, aimK: 1.8 },
      coils: { x: 0.5, y: 0.45, k: 1.3, glowK: 2.4, aimK: 2 },
      mixing: { x: 0.6, y: 0.55, k: 1.15, glowK: 2.2, aimK: 1.8 },
    },
    glowK: 1.8,
    // The controller's screen in the open panel: its mode, the supply air against its setpoint, the fan, an alarm.
    inPicture: (view, s: AhState, o) => {
      if (view !== "panel" || !display || !s.control) return null;
      const alarm = s.alarms[0];
      const warn = Boolean(alarm) || Math.abs(s.sat - ahSetpoints(s.ctl).sat) > 5;
      return (
        <>
        <AhControllerLights s={s} />
        <svg aria-hidden="true" viewBox="0 0 600 340" className={styles.boDisplay} style={{ left: `${AH_LCD.left}%`, top: `${AH_LCD.top}%`, width: `${AH_LCD.width}%`, height: `${AH_LCD.height}%` }}>
          <rect width="600" height="340" rx="8" className={styles.rtScreenOn} />
          <text x="300" y="66" textAnchor="middle" className={styles.rtScreenText} fontSize="44" fill={s.phase === "tripped" ? "#ff6a4d" : undefined}>{AH_STATUS[s.phase] || "OFF"}</text>
          <text x="300" y="168" textAnchor="middle" className={styles.rtScreenText} fontSize="84" fill={warn ? "#ff6a4d" : undefined}>{`${Math.round(s.parts.satOpen ? -40 : s.sat)}\u00b0F`}</text>
          <text x="300" y="214" textAnchor="middle" className={styles.rtScreenText} fontSize="30">{`SAT  \u00b7  SETPOINT ${ahSetpoints(s.ctl).sat}\u00b0F`}</text>
          <text x="300" y="290" textAnchor="middle" className={styles.rtScreenText} fontSize="36" fill={alarm ? "#ff6a4d" : undefined}>{alarm ? (o.showCodes ? alarm : "ALARM") : s.fanCmd ? `FAN ${Math.round(s.speedCmd)}%` : ""}</text>
        </svg>
        </>
      );
    },
    Schematic,
    schematicSize,
  };
}
/** Where the controller's screen sits on the panel picture, in percent (measured on the render). */
/** The UC600's own lights on the panel picture (projected from the scene, % of the picture), as its manual reads them:
 * BO1-BO4 yellow with their relay energized; power solid green, blinking red with an alarm; TX blinking green and RX
 * blinking yellow while it talks on its link. */
const UC_LEDS = { bo: [[55.29, 30.36], [56.42, 30.36], [57.56, 30.36], [58.69, 30.36]], pwr: [79.98, 29.13], tx: [78.72, 29.52], rx: [78.71, 30.11] } as const;
function AhControllerLights({ s }: { readonly s: AhState }) {
  const at = (p: readonly number[]) => ({ left: `${p[0]}%`, top: `${p[1]}%` });
  const alarm = s.phase === "tripped" || s.alarms.length > 0;
  return (
    <div className={styles.ucLeds} aria-hidden="true">
      {s.fanCmd ? <span className={`${styles.ucLed} ${styles.ucLedAmber}`} style={at(UC_LEDS.bo[0])} /> : null}
      <span className={`${styles.ucLed} ${alarm ? styles.ucLedRedBlink : styles.ucLedGreen}`} style={at(UC_LEDS.pwr)} />
      <span className={`${styles.ucLed} ${styles.ucLedGreen} ${styles.ucLedBlink}`} style={at(UC_LEDS.tx)} />
      <span className={`${styles.ucLed} ${styles.ucLedAmber} ${styles.ucLedBlink2}`} style={at(UC_LEDS.rx)} />
    </div>
  );
}

const AH_LCD = { left: 20.8, top: 23.0, width: 21.1, height: 14.6 } as const;   // the TD7 display on the panel
