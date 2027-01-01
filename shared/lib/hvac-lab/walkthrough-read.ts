/**
 * How Ray reads a walkthrough step out (2027-01-01): what a good unit reads, what this one read, whether they match,
 * and one tip per tool. Both readings come from the plan (walkthrough.ts).
 */
import type { WalkStep } from "./walkthrough";

type Value = number | string | null;
type Format = (mode: string, value: Value) => string;

/** How far apart two readings can be and still be the same reading. */
function close(tool: string, a: Value, b: Value): boolean {
  if (typeof a !== "number" || typeof b !== "number") return a === b;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return a === b;
  const floor: Readonly<Record<string, number>> = { volts: 3, dcVolts: 0.3, vdc: 0.3, ohms: 1, amps: 0.3, temperature: 4, microfarads: 0.5, rh: 5, pressure: Math.abs(b) >= 20 ? 5 : 0.08 };
  return Math.abs(a - b) <= Math.max(floor[tool] ?? 0.1, Math.abs(b) * (tool === "ohms" ? 0.15 : 0.08));
}

export type Compared = { readonly got: string; readonly good: string; readonly same: boolean };

export function compare(step: Pick<WalkStep, "test" | "seen" | "unit" | "good" | "peak" | "goodPeak">, format: Format): Compared {
  const tool = step.test.tool;
  const end = (step.seen.at(-1)?.value ?? null) as Value;
  const say = (v: Value) => {
    if (typeof v === "string") return v.replace(/\.\s*$/, "");
    const words = format(tool, v);
    return v === null || v === Infinity ? words : `${words} ${step.unit}`.trim();
  };
  // A meter watched over time can end where a good one does and still have done something different on the way.
  const moved = (peak: number | null, last: Value) => peak !== null && typeof last === "number" && !close(tool, peak, last);
  const whole = (peak: number | null, last: Value) => (moved(peak, last) ? `up to ${say(peak)}, then ${say(last)}` : say(last));
  const peaks = step.peak === null || step.goodPeak === null ? step.peak === step.goodPeak : close(tool, step.peak, step.goodPeak);
  return { got: whole(step.peak, end), good: whole(step.goodPeak, step.good), same: close(tool, end, step.good) && peaks };
}

const TIPS: Readonly<Record<string, string>> = {
  volts: "Follow the voltage. Where it goes into a part and doesn\u2019t come out, you\u2019ve found the break.",
  ohms: "Power off and lift a wire first, or you read a back path through something else. OL is open.",
  amps: "Compare it with the nameplate, and watch it through the whole start.",
  microfarads: "Discharge the capacitor first, then hold the reading against the rating on its side.",
  pressure: "Read pressures with the unit running, and judge them against what the weather calls for.",
  temperature: "Let the probe settle, and keep it off the air around the pipe.",
  look: "Your eyes are a meter too. Look before you unhook anything.",
};

/** A tip the first time a tool comes out, and not again. */
export const tipFor = (tool: string, used: readonly string[]): string => (used.includes(tool) ? "" : (TIPS[tool] ?? ""));
