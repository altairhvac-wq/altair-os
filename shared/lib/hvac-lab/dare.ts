/**
 * A dare (2026-12-26): a link to a call that carries the score to beat and who set it. The call card has always said
 * "Can you beat it?"; now the friend who opens the link is told the number, and the report says whether they beat it.
 * The link never says what the call's problem is.
 *
 * Both values come from a link, so they are treated as untrusted: the score must be a whole number from 0 to 100, and
 * the name is cleaned like any call sign (letters, digits, spaces and . _ - only, 16 characters, no blocked words).
 *
 * Pure module.
 */
import { cleanName, nameAllowed } from "@/shared/lib/hvac-lab/player";

export type Dare = { readonly points: number; readonly by: string };

export function readDare(query: URLSearchParams): Dare | null {
  const raw = query.get("beat");
  if (raw === null || !/^\d{1,3}$/.test(raw)) return null;
  const points = Number(raw);
  if (points > 100) return null;
  const name = cleanName(query.get("by") ?? "").trim();
  return { points, by: nameAllowed(name) ? name : "" };
}

/** What a shared call's link carries so it becomes a dare. No score (the answer was looked up): no dare. */
export function dareQuery(points: number | null, name: string): Readonly<Record<string, string>> {
  if (points === null) return {};
  const by = cleanName(name).trim();
  return { beat: String(points), ...(by && nameAllowed(by) ? { by } : {}) };
}

const who = (d: Dare) => d.by || "Someone";
/** Said as the call opens. */
export const dareLine = (d: Dare): string => `${who(d)} scored ${d.points} on this call. Can you beat it?`;
/** Said on the score report. */
export function dareResult(d: Dare, points: number | null): { readonly beaten: boolean; readonly text: string } {
  const theirs = `${d.by ? `${d.by}\u2019s` : "the"} ${d.points}`;
  if (points === null) return { beaten: false, text: `No score this time, so ${theirs} stands.` };
  if (points > d.points) return { beaten: true, text: `You beat ${theirs} by ${points - d.points}.` };
  if (points === d.points) return { beaten: false, text: `You tied ${theirs}.` };
  return { beaten: false, text: `${theirs.replace(/^t/, "T")} stands. You were ${d.points - points} short.` };
}
