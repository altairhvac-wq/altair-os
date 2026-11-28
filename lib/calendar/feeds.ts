import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { getCalendarFeedScopeAccess } from "@/lib/database/access-control";
import { buildCompanyPermissionMap, normalizeCompanyRole } from "@/lib/database/types/roles";
import type { CompanyRole } from "@/lib/database/types/enums";
import {
  decryptIntegrationSecret,
  encryptIntegrationSecret,
} from "@/lib/integrations/crypto";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { loadResolvedCompanyTimeZone } from "@/lib/database/queries/company-timezone";
import type { CalendarFeedJobRow, CalendarFeedWindow } from "@/shared/lib/calendar/job-events";
import {
  CALENDAR_FEED_TOKEN_PATTERN,
  isCalendarFeedScopeAllowed,
  type CalendarFeedChoice,
  type CalendarFeedScope,
} from "@/shared/types/calendar-feed";

/**
 * Private calendar links: the one module that reads or writes
 * calendar_feed_tokens (migration 223).
 *
 * Every function uses the service role, because the table has no grant to
 * a session at all. That makes the callers the authorisation:
 *   - the Server Actions (app/actions/calendar-feed.ts) pass the company and
 *     user from the signed-in context, after checking the choice is allowed;
 *   - the public route (app/api/calendar/[token]/route.ts) passes a token,
 *     and resolveCalendarFeedForToken checks the token, the owner's
 *     membership and the owner's role before returning anything.
 * Every query is scoped by company id.
 *
 * Nothing here logs a token, its hash or its ciphertext.
 */

const TABLE = "calendar_feed_tokens";

/** last_fetched_at is written at most this often; calendar apps poll. */
const TOUCH_INTERVAL_MS = 10 * 60 * 1000;

/** The most events one link returns. A month of a big shop is far below it. */
export const CALENDAR_FEED_MAX_JOBS = 3000;
const PAGE_SIZE = 1000;

export type StoredCalendarFeed = {
  readonly id: string;
  readonly companyId: string;
  readonly userId: string;
  readonly choice: CalendarFeedChoice;
  readonly token: string;
  readonly createdAt: string;
  readonly lastFetchedAt: string | null;
};

type FeedRow = {
  id: string;
  company_id: string;
  user_id: string;
  scope: CalendarFeedScope;
  technician_id: string | null;
  token_hash: string;
  token_ciphertext: string;
  created_at: string;
  revoked_at: string | null;
  last_fetched_at: string | null;
};

export function hashCalendarFeedToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function newToken(): string {
  return randomBytes(32).toString("base64url");
}

function toStored(row: FeedRow): StoredCalendarFeed {
  return {
    id: row.id,
    companyId: row.company_id,
    userId: row.user_id,
    choice: { scope: row.scope, technicianId: row.technician_id },
    token: decryptIntegrationSecret(row.token_ciphertext),
    createdAt: row.created_at,
    lastFetchedAt: row.last_fetched_at,
  };
}

const FEED_COLUMNS =
  "id, company_id, user_id, scope, technician_id, token_hash, token_ciphertext, created_at, revoked_at, last_fetched_at";

/** The person's live link in this company, or null. */
export async function getCalendarFeed(
  companyId: string,
  userId: string,
): Promise<StoredCalendarFeed | null> {
  const db = createServiceRoleClient();
  const { data, error } = await db
    .from(TABLE)
    .select(FEED_COLUMNS)
    .eq("company_id", companyId)
    .eq("user_id", userId)
    .is("revoked_at", null)
    .maybeSingle();

  if (error) {
    console.error("[calendar-feed] read failed:", { companyId, code: error.code });
    throw new Error("calendar_feed_read_failed");
  }
  return data ? toStored(data as FeedRow) : null;
}

async function insertFeed(
  companyId: string,
  userId: string,
  choice: CalendarFeedChoice,
): Promise<StoredCalendarFeed> {
  const db = createServiceRoleClient();
  const token = newToken();
  const { data, error } = await db
    .from(TABLE)
    .insert({
      company_id: companyId,
      user_id: userId,
      scope: choice.scope,
      technician_id: choice.scope === "technician" ? choice.technicianId : null,
      token_hash: hashCalendarFeedToken(token),
      token_ciphertext: encryptIntegrationSecret(token),
    })
    .select(FEED_COLUMNS)
    .single();

  if (error || !data) {
    // 23505: a second tab made the link at the same moment. Use theirs.
    if (error?.code === "23505") {
      const existing = await getCalendarFeed(companyId, userId);
      if (existing) return existing;
    }
    console.error("[calendar-feed] insert failed:", { companyId, code: error?.code });
    throw new Error("calendar_feed_write_failed");
  }
  return toStored(data as FeedRow);
}

/**
 * Makes the person's link, or changes what an existing one shows. The
 * address stays the same when only the choice changes, so a calendar that
 * already has it just shows different jobs on its next look.
 */
export async function saveCalendarFeedChoice(
  companyId: string,
  userId: string,
  choice: CalendarFeedChoice,
): Promise<{ feed: StoredCalendarFeed; created: boolean }> {
  const existing = await getCalendarFeed(companyId, userId);
  if (!existing) return { feed: await insertFeed(companyId, userId, choice), created: true };

  if (
    existing.choice.scope === choice.scope &&
    existing.choice.technicianId === choice.technicianId
  ) {
    return { feed: existing, created: false };
  }

  const db = createServiceRoleClient();
  const { data, error } = await db
    .from(TABLE)
    .update({
      scope: choice.scope,
      technician_id: choice.scope === "technician" ? choice.technicianId : null,
    })
    .eq("company_id", companyId)
    .eq("id", existing.id)
    .is("revoked_at", null)
    .select(FEED_COLUMNS)
    .maybeSingle();

  if (error || !data) {
    console.error("[calendar-feed] update failed:", { companyId, code: error?.code });
    throw new Error("calendar_feed_write_failed");
  }
  return { feed: toStored(data as FeedRow), created: false };
}

/**
 * "Reset link": the old address stops answering now, and a new one is made
 * with the same choice (or the one given).
 */
export async function resetCalendarFeed(
  companyId: string,
  userId: string,
  choice: CalendarFeedChoice,
): Promise<StoredCalendarFeed> {
  const db = createServiceRoleClient();
  const { error } = await db
    .from(TABLE)
    .update({ revoked_at: new Date().toISOString() })
    .eq("company_id", companyId)
    .eq("user_id", userId)
    .is("revoked_at", null);

  if (error) {
    console.error("[calendar-feed] revoke failed:", { companyId, code: error.code });
    throw new Error("calendar_feed_write_failed");
  }
  return insertFeed(companyId, userId, choice);
}

/* ------------------------------------------------------------------ */
/* The public route                                                   */
/* ------------------------------------------------------------------ */

export type ResolvedCalendarFeed = {
  readonly id: string;
  readonly companyId: string;
  readonly companyName: string;
  readonly companyTimeZone: string;
  readonly ownerId: string;
  readonly ownerRole: CompanyRole;
  readonly scope: CalendarFeedScope;
  readonly technicianId: string | null;
  readonly technicianName: string | null;
  readonly lastFetchedAt: string | null;
};

/**
 * The link behind a token, if it may still be served. Null for an unknown
 * or reset token, an owner who is no longer an active member, and an owner
 * whose role no longer allows what the link shows. The caller answers all of
 * these with the same 404.
 *
 * The token is checked first (format, then hash lookup); nothing about the
 * company is read before a live link has been found.
 */
export async function resolveCalendarFeedForToken(
  token: string,
): Promise<ResolvedCalendarFeed | null> {
  if (!CALENDAR_FEED_TOKEN_PATTERN.test(token)) return null;

  const db = createServiceRoleClient();
  const { data: feedData, error: feedError } = await db
    .from(TABLE)
    .select("id, company_id, user_id, scope, technician_id, revoked_at, last_fetched_at")
    .eq("token_hash", hashCalendarFeedToken(token))
    .is("revoked_at", null)
    .maybeSingle();

  if (feedError) {
    console.error("[calendar-feed] token lookup failed:", { code: feedError.code });
    throw new Error("calendar_feed_read_failed");
  }
  if (!feedData) return null;
  const feed = feedData as Omit<FeedRow, "token_hash" | "token_ciphertext" | "created_at">;

  const [membershipResult, companyResult, companyTimeZone] = await Promise.all([
    db
      .from("company_memberships")
      .select("role")
      .eq("company_id", feed.company_id)
      .eq("user_id", feed.user_id)
      .eq("status", "active")
      .maybeSingle(),
    db.from("companies").select("id, name").eq("id", feed.company_id).maybeSingle(),
    loadResolvedCompanyTimeZone(db, feed.company_id, "calendar-feed"),
  ]);

  if (membershipResult.error || companyResult.error) {
    console.error("[calendar-feed] owner lookup failed:", {
      companyId: feed.company_id,
      code: membershipResult.error?.code ?? companyResult.error?.code,
    });
    throw new Error("calendar_feed_read_failed");
  }

  const role = normalizeCompanyRole((membershipResult.data as { role?: string } | null)?.role);
  const company = companyResult.data as { id: string; name: string } | null;
  if (!role || !company) return null;

  const access = getCalendarFeedScopeAccess({ permissions: buildCompanyPermissionMap(role) });
  if (!isCalendarFeedScopeAllowed(access, feed.scope)) return null;

  let technicianName: string | null = null;
  if (feed.scope === "technician") {
    if (!feed.technician_id) return null;
    const { data: technician } = await db
      .from("company_memberships")
      .select("user_id, profile:profiles!company_memberships_user_id_fkey(full_name, email)")
      .eq("company_id", feed.company_id)
      .eq("user_id", feed.technician_id)
      .maybeSingle();
    const profile = (technician as { profile?: { full_name: string | null; email: string | null } | null } | null)?.profile;
    technicianName = profile?.full_name?.trim() || null;
  }

  return {
    id: feed.id,
    companyId: company.id,
    companyName: company.name,
    companyTimeZone,
    ownerId: feed.user_id,
    ownerRole: role,
    scope: feed.scope,
    technicianId: feed.technician_id,
    technicianName,
    lastFetchedAt: feed.last_fetched_at,
  };
}

const JOB_COLUMNS = `
  id, job_number, job_type, scheduled_at, status,
  service_address, city, state, postal_code,
  archived_at, deleted_at, updated_at,
  customers(name),
  assigned_technician:profiles!jobs_assigned_technician_id_fkey(full_name),
  dispatch_assignments(scheduled_end, status)
`;

/**
 * The jobs a link shows, in its window. Same membership rules as the
 * dispatch board: not cancelled, not archived, not in the trash, and for one
 * person's jobs, jobs.assigned_technician_id.
 */
export async function listCalendarFeedJobs(
  feed: Pick<ResolvedCalendarFeed, "companyId" | "scope" | "ownerId" | "technicianId">,
  window: CalendarFeedWindow,
): Promise<CalendarFeedJobRow[]> {
  const db = createServiceRoleClient();
  const assignee =
    feed.scope === "mine" ? feed.ownerId : feed.scope === "technician" ? feed.technicianId : null;
  if (feed.scope !== "all" && !assignee) return [];

  const rows: CalendarFeedJobRow[] = [];
  for (let from = 0; from < CALENDAR_FEED_MAX_JOBS; from += PAGE_SIZE) {
    let query = db
      .from("jobs")
      .select(JOB_COLUMNS)
      .eq("company_id", feed.companyId)
      .neq("status", "cancelled")
      .is("archived_at", null)
      .is("deleted_at", null)
      .gte("scheduled_at", window.start.toISOString())
      .lt("scheduled_at", window.end.toISOString());
    if (assignee) query = query.eq("assigned_technician_id", assignee);

    const { data, error } = await query
      .order("scheduled_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, Math.min(from + PAGE_SIZE, CALENDAR_FEED_MAX_JOBS) - 1);

    if (error) {
      console.error("[calendar-feed] jobs query failed:", {
        companyId: feed.companyId,
        code: error.code,
      });
      throw new Error("calendar_feed_read_failed");
    }
    const page = (data ?? []) as unknown as CalendarFeedJobRow[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

/** Best-effort, and at most every ten minutes per link. Never throws. */
export async function touchCalendarFeedFetched(
  feed: Pick<ResolvedCalendarFeed, "id" | "companyId" | "lastFetchedAt">,
  now: Date,
): Promise<void> {
  const last = feed.lastFetchedAt ? Date.parse(feed.lastFetchedAt) : Number.NaN;
  if (Number.isFinite(last) && now.getTime() - last < TOUCH_INTERVAL_MS) return;
  try {
    const db = createServiceRoleClient();
    await db
      .from(TABLE)
      .update({ last_fetched_at: now.toISOString() })
      .eq("company_id", feed.companyId)
      .eq("id", feed.id);
  } catch {
    // A missed timestamp is not worth failing the calendar for.
  }
}
