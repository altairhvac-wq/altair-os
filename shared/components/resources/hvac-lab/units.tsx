"use client";

/**
 * What each unit's stage shows beyond its points: the clickable sections and inset cards on the whole-unit picture,
 * which picture a view shows right now (an iced coil, a loose thermostat wire), layers over the picture (the
 * furnace's burners), things drawn inside the picture (the board's display, the wall switch), where the crowded
 * pictures open close up, and the unit's schematic. The rest of the bench is the same for every unit.
 */
import Image from "next/image";
import type { ComponentType, ReactNode } from "react";
import { displayText, type FurnaceState, type Parts } from "@/shared/lib/hvac-lab/furnace";
import type { AcParts, AcState } from "@/shared/lib/hvac-lab/ac/unit";
import styles from "./lab.module.css";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each unit's own state and parts
type Any = any;

export type Region = { readonly view: string; readonly label: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number };
export type Inset = { readonly view: string; readonly label: string; readonly note: string };
export type Focus = { readonly x: number; readonly y: number; readonly k: number };

export type StageSpec = {
  /** The whole-unit picture, where the sections and insets are. */
  readonly home: string;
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
  readonly inPicture?: (view: string, s: Any, o: { readonly showCodes: boolean; readonly powerOn: boolean; readonly onSwitch: () => void }) => ReactNode;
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

export function acStage(Schematic: ComponentType<Any>, schematicSize: StageSpec["schematicSize"]): StageSpec {
  return {
    home: "outside",
    // Measured on the outside picture (fractions of 1760 x 1600).
    doors: [
      { view: "fan", label: "Condenser fan", x: 0.26, y: 0.3, w: 0.22, h: 0.12 },
      { view: "control", label: "Control box", x: 0.43, y: 0.5, w: 0.08, h: 0.2 },
      { view: "compressor", label: "Compressor", x: 0.2, y: 0.5, w: 0.2, h: 0.24 },
      { view: "valves", label: "Service valves", x: 0.41, y: 0.72, w: 0.1, h: 0.1 },
      { view: "disconnect", label: "Disconnect", x: 0.645, y: 0.215, w: 0.115, h: 0.17 },
    ],
    insets: [
      { view: "indoor", label: "Indoor coil", note: "On top of the furnace" },
      { view: "board", label: "Furnace board", note: "Where Y, G and C land" },
      { view: "thermostat", label: "Thermostat", note: "In the hallway" },
    ],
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
