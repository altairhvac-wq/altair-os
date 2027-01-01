/**
 * The first call a brand new player gets on each unit (2027-01-01 usage review: a third of the people who opened a call
 * never took a reading, and a first call drawn at random could be one of the sneakier ones). Each is a plain, level 1
 * problem with an obvious place to start. After one answered call, right or wrong, calls come in at random as before.
 *
 * Pure module.
 */
import type { Progress } from "./progress";

export const FIRST_CALLS: Readonly<Record<string, string>> = {
  furnace: "switch",
  ac: "ac-coil",
  hp: "hp-ah-breaker",
  ms: "ms-disconnect",
  gp: "gp-disconnect",
  bo: "bo-switch",
  rt: "rt-belt",
  wi: "wi-e0",
  ch: "ch-main",
  ah: "ah-filters",
};

/** The unit's fixed first call for someone who has never answered one, otherwise null. */
export function firstCallFor(p: Progress, unit: string): string | null {
  const answered = Object.keys(p.solved).length + Object.keys(p.review).length + Object.keys(p.best).length;
  return answered ? null : (FIRST_CALLS[unit] ?? null);
}
