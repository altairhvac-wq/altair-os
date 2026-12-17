import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service";
import type { TrafficSession } from "@/shared/types/platform-analytics";

/**
 * The founder's "what did people do on the site" view (owner, 2026-12-17):
 * every visit in the chosen days, newest first, with how it arrived, the pages
 * in order and the time on screen. Read through the same summary function as
 * the Website tab (platform_web_analytics_summary, 227), so the owner's own
 * browsers and automated ones are already left out and the numbers agree.
 *
 * Service role: the caller must have checked requirePlatformAdmin() first.
 */

const FALLBACK_TIME_ZONE = process.env.ANALYTICS_TIME_ZONE?.trim() || "America/Denver";
/** The summary returns at most this many visits; more than that and the page says so. */
export const VISIT_CAP = 100;

export type VisitorLog = {
  readonly timeZone: string;
  /** YYYY-MM-DD in the time zone, inclusive. */
  readonly from: string;
  readonly to: string;
  readonly people: number;
  readonly visits: number;
  readonly list: readonly TrafficSession[];
  readonly error: string | null;
};

function validZone(zone: string | null | undefined): string {
  if (!zone) return FALLBACK_TIME_ZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone;
  } catch {
    return FALLBACK_TIME_ZONE;
  }
}

/** Today's date in the zone, YYYY-MM-DD. */
export function todayIn(zone: string, nowMs = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(nowMs));
}

/** Minutes the zone is ahead of UTC at that instant (negative for the Americas). */
function offsetMinutes(zone: string, ms: number): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(ms))
      .map((x) => [x.type, x.value]),
  );
  const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
  return Math.round((asUtc - ms) / 60_000);
}

/** The UTC instant of midnight starting that day in the zone. Checked twice so a DST change can't shift it. */
export function zonedMidnight(day: string, zone: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d);
  let ms = guess - offsetMinutes(zone, guess) * 60_000;
  ms = guess - offsetMinutes(zone, ms) * 60_000;
  return new Date(ms);
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Cleans what came in the address: real dates, from <= to, never past today, at most 90 days. */
export function resolveDays(fromRaw: string | undefined, toRaw: string | undefined, zone: string, nowMs = Date.now()): { from: string; to: string } {
  const today = todayIn(zone, nowMs);
  let to = toRaw && DAY.test(toRaw) && !Number.isNaN(Date.parse(toRaw)) ? toRaw : null;
  let from = fromRaw && DAY.test(fromRaw) && !Number.isNaN(Date.parse(fromRaw)) ? fromRaw : null;
  if (!from && !to) return { from: today, to: today };
  from ??= to;
  to ??= from;
  if (from! > to!) [from, to] = [to, from];
  if (to! > today) to = today;
  if (from! > to!) from = to;
  if (from! < addDays(to!, -89)) from = addDays(to!, -89);
  return { from: from!, to: to! };
}

type Row = {
  started_at: string; channel: string; referrer_host: string | null; utm_source: string | null; utm_medium: string | null; utm_campaign: string | null;
  utm_content: string | null; device: string; is_returning: boolean | null; pages: number | string; seconds: number | string | null; paths: string[] | null;
  signup_started: boolean; signup_completed: boolean; engaged: boolean | null;
};

const num = (v: unknown): number => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export async function getVisitorLog(input: { readonly from?: string; readonly to?: string; readonly timeZone?: string | null }): Promise<VisitorLog> {
  const timeZone = validZone(input.timeZone);
  const { from, to } = resolveDays(input.from, input.to, timeZone);
  const fromIso = zonedMidnight(from, timeZone).toISOString();
  const toIso = new Date(Math.min(Date.now(), zonedMidnight(addDays(to, 1), timeZone).getTime())).toISOString();
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc("platform_web_analytics_summary", { p_from: fromIso, p_to: toIso, p_tz: timeZone });
  if (error || !data) return { timeZone, from, to, people: 0, visits: 0, list: [], error: "The visit log could not be read just now. Try again in a minute." };
  const summary = data as { totals?: { visitors?: unknown; sessions?: unknown }; recent_sessions?: Row[] };
  const list = (summary.recent_sessions ?? []).map(
    (row): TrafficSession => ({
      startedAt: row.started_at,
      channel: row.channel,
      referrerHost: row.referrer_host,
      utmSource: row.utm_source,
      utmMedium: row.utm_medium,
      utmCampaign: row.utm_campaign,
      utmContent: row.utm_content ?? null,
      device: row.device,
      isReturning: row.is_returning,
      pages: num(row.pages),
      seconds: row.seconds == null || num(row.seconds) <= 0 ? null : num(row.seconds),
      paths: row.paths ?? [],
      signupStarted: Boolean(row.signup_started),
      signupCompleted: Boolean(row.signup_completed),
      engaged: typeof row.engaged === "boolean" ? row.engaged : num(row.pages) > 1,
    }),
  );
  return { timeZone, from, to, people: num(summary.totals?.visitors), visits: num(summary.totals?.sessions), list, error: null };
}
