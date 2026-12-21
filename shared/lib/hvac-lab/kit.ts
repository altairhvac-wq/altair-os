/**
 * A lab unit's kit: everything the bench needs to put a technician in front of one piece of equipment. The furnace
 * and the air conditioner each have one; the heat pump, mini split, boiler and rooftop unit will too, and the 3D world
 * will load the same kits. The bench, the stage, the leads, the walkthrough and the call report read only from here.
 *
 * Pure TypeScript (no DOM, no React), so the same kits can run inside a native app or a 3D engine later.
 */
import type { Case, LabUnit, Value } from "@/shared/lib/hvac-lab/engine/evidence";

export type NodeId = string;

/** Where a tool can go on a picture. */
export type Spot =
  | { readonly kind: "terminal"; readonly node: NodeId }
  | { readonly kind: "clamp"; readonly wire: string }
  | { readonly kind: "port"; readonly port: string }
  | { readonly kind: "probe"; readonly probe: string }
  | { readonly kind: "flame" }
  | { readonly kind: "look"; readonly item: string };

export type Point = {
  readonly id: string;
  readonly view: string;
  readonly group: string;
  /** The button's words. */
  readonly label: string;
  /** Fractions of the picture, y down. */
  readonly x: number;
  readonly y: number;
  readonly spot: Spot;
  /** Its place in the unit's 3D scene (metres, z up), for the 3D world. */
  readonly world?: readonly [number, number, number];
};

export type View = {
  readonly id: string;
  readonly label: string;
  readonly short: string;
  readonly alt: string;
};

/** A tool on the meter. `spot` is the kind of place it goes; two-lead tools take a red and a black. */
export type Tool = {
  readonly mode: string;
  readonly mark: string;
  readonly name: string;
  readonly title: string;
  readonly unit: string;
  readonly spot: Spot["kind"];
  readonly twoLead: boolean;
  /** Ohms and microfarads: only on a dead circuit. */
  readonly deadOnly: boolean;
};

export type Wire = { readonly ends: readonly [NodeId, NodeId]; readonly colour: string; readonly name: string };

/** A switch on the tray: the furnace's power and heat call, the AC's breaker, disconnect and cooling call. */
export type ControlToggle<Controls> = {
  readonly id: string;
  readonly short: string;
  readonly label: (c: Controls) => string;
  readonly on: (c: Controls) => boolean;
  readonly set: (c: Controls, on: boolean) => Controls;
};

/** One item on the status row ("Inducer: Running"). */
export type Sign = { readonly name: string; readonly value: string; readonly on: boolean; readonly spin?: number; readonly mono?: boolean };

export type Section<Id extends string = string> = { readonly id: Id; readonly title: string; readonly text: string };

export type BaseTest = { readonly tool: string };
export type BaseFault<Diagnosis extends string = string> = {
  readonly id: string;
  readonly name: string;
  readonly section: string;
  readonly answer: Diagnosis;
  readonly level: number;
  readonly fix: string;
  readonly why: string;
};

export type LabKit<State, Parts, Controls extends { readonly lifted: readonly string[] }, Test extends BaseTest, Sight, Fault extends BaseFault<Diagnosis>, Diagnosis extends string> = {
  readonly id: string;
  /** "Gas furnace", "Air conditioner". */
  readonly name: string;
  /** What the unit is called in a sentence: "furnace", "air conditioner". */
  readonly noun: string;
  /** "heat", "cooling": what the customer is missing. */
  readonly missing: string;
  readonly pictures: string;

  readonly views: readonly View[];
  readonly points: readonly Point[];
  readonly wires: Readonly<Record<string, Wire>>;
  readonly tools: readonly Tool[];
  readonly hintTests: readonly Test[];

  /** The test the leads describe right now, or null if they describe none. */
  readonly testFor: (mode: string, red: Point | null, black: Point | null) => Test | null;
  readonly read: (state: State, parts: Parts, test: Test) => Value;
  /** True when a dead-circuit tool (ohms, microfarads) would go across voltage. */
  readonly liveAcross: (state: State, test: Test) => boolean;
  /** Node voltages for the schematic's "show live wires". */
  readonly volts: (state: State) => Readonly<Record<NodeId, number>>;
  readonly describeTest: (test: Test) => string;
  /** What the unit is doing, in a few words, for the readings log ("Igniter warm-up"). */
  readonly phaseWords: (state: State, controls: Controls) => string;
  /** A meter reading's meaning without giving the answer away ("240 volts between them"). */
  readonly meaning: (mode: string, value: Value | null) => string;

  readonly controls: Controls;
  readonly toggles: readonly ControlToggle<Controls>[];
  /** The control a walkthrough cycles for a restart. */
  readonly call: ControlToggle<Controls>;
  readonly withLifted: (c: Controls, wires: readonly string[]) => Controls;
  readonly signs: (state: State, showCodes: boolean) => readonly Sign[];

  readonly unit: LabUnit<State, Parts, Controls, Test, Sight, Fault, Diagnosis>;
  readonly goodParts: Parts;
  readonly faults: readonly Fault[];
  readonly cases: readonly Case<Fault>[];
  readonly sections: readonly Section[];
  readonly diagnoses: Readonly<Record<Diagnosis, { readonly label: string; readonly group: string }>>;
  readonly callNumber: (id: string) => number;
  readonly faultForCall: (n: number) => Fault | undefined;
  readonly faultById: (id: string) => Fault | undefined;
  /** What the customer says when they call. */
  readonly complaint: (fault: Fault) => string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the bench handles any unit; each kit is fully typed where it is built
export type AnyKit = LabKit<any, any, any, any, any, any, any>;

export const pointName = (p: Point) => (p.group === p.label ? p.label : `${p.group}, ${p.label}`);
