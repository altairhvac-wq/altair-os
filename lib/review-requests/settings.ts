import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service";
import {
  REVIEW_REQUEST_SUMMARY_DAYS,
  summarizeReviewRequests,
  validateGoogleReviewUrl,
  type ReviewRequestSummary,
} from "@/shared/lib/review-requests";

/**
 * The Google reviews card's data, the owner's save, and a customer's opt-out
 * (migration 224).
 *
 * ============ READS ============
 * The card is read through the signed-in person's own session, so row level
 * security decides: an owner or admin of the company gets its rows, anyone
 * else gets nothing. The page also checks the role before calling.
 *
 * ============ WRITES ============
 * Through the service role, and only after the caller has been checked:
 * saveReviewSettings by app/actions/review-requests.ts (owner or admin of
 * exactly this company), optOutCustomer by the stop page's action (a valid
 * signed link). Nobody's own session can write these tables.
 *
 * ============ BEFORE THE MIGRATION HAS RUN ============
 * A missing table reads as "not available here yet" and a save returns a
 * plain sentence. Nothing that includes this card may fail because a
 * migration is pending.
 */

/** 42P01: no such table. PGRST205: the API does not know the table. */
function isMissingTable(error: { code?: string } | null | undefined): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

export const REVIEW_REQUESTS_UNAVAILABLE_MESSAGE =
  "Google review requests are not switched on for this workspace yet. Nothing was saved.";

export type ReviewRequestCardData =
  | { readonly kind: "unavailable" }
  | { readonly kind: "error" }
  | {
      readonly kind: "ready";
      readonly googleReviewUrl: string | null;
      readonly enabled: boolean;
      readonly summary: ReviewRequestSummary;
    };

/**
 * How many log rows the card counts at most: PostgREST's own row ceiling.
 * A shop with more than a thousand paid invoices in 30 days would see the
 * newest thousand counted; the counts are a glance, not a ledger.
 */
const SUMMARY_ROW_LIMIT = 1000;

export async function loadReviewRequestCard(companyId: string, now: Date = new Date()): Promise<ReviewRequestCardData> {
  try {
    const supabase = await createClient();
    const since = new Date(now.getTime() - REVIEW_REQUEST_SUMMARY_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const [settings, rows] = await Promise.all([
      supabase
        .from("company_review_settings")
        .select("google_review_url, enabled")
        .eq("company_id", companyId)
        .maybeSingle(),
      supabase
        .from("review_requests")
        .select("status, reason")
        .eq("company_id", companyId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(SUMMARY_ROW_LIMIT),
    ]);
    if (isMissingTable(settings.error) || isMissingTable(rows.error)) return { kind: "unavailable" };
    if (settings.error || rows.error) return { kind: "error" };
    return {
      kind: "ready",
      googleReviewUrl: settings.data?.google_review_url ?? null,
      enabled: settings.data?.enabled === true,
      summary: summarizeReviewRequests(rows.data ?? []),
    };
  } catch {
    return { kind: "error" };
  }
}

export type SaveReviewSettingsResult =
  | { readonly ok: true; readonly googleReviewUrl: string | null; readonly enabled: boolean }
  | { readonly ok: false; readonly error: string };

/**
 * Saves the link and the switch. The caller has checked that `userId` is an
 * owner or admin of `companyId`.
 */
export async function saveReviewSettings(input: {
  companyId: string;
  userId: string;
  googleReviewUrl: unknown;
  enabled: unknown;
}): Promise<SaveReviewSettingsResult> {
  const enabled = input.enabled === true;
  const rawUrl = typeof input.googleReviewUrl === "string" ? input.googleReviewUrl.trim() : "";

  let googleReviewUrl: string | null = null;
  if (rawUrl) {
    const checked = validateGoogleReviewUrl(rawUrl);
    if (!checked.ok) return { ok: false, error: checked.error };
    googleReviewUrl = checked.url;
  }
  if (enabled && !googleReviewUrl) {
    return { ok: false, error: "Save your Google review link before turning review requests on." };
  }

  try {
    const { error } = await createServiceRoleClient()
      .from("company_review_settings")
      .upsert(
        {
          company_id: input.companyId,
          google_review_url: googleReviewUrl,
          enabled,
          updated_by: input.userId,
        },
        { onConflict: "company_id" },
      );
    if (isMissingTable(error)) return { ok: false, error: REVIEW_REQUESTS_UNAVAILABLE_MESSAGE };
    if (error) return { ok: false, error: "We couldn't save that just now. Try again in a minute." };
    return { ok: true, googleReviewUrl, enabled };
  } catch {
    return { ok: false, error: "We couldn't save that just now. Try again in a minute." };
  }
}

/** The company a valid stop link belongs to, for the page's sentence. */
export async function loadStopLinkCompany(customerId: string): Promise<{ companyName: string; optedOut: boolean } | null> {
  try {
    const client = createServiceRoleClient();
    const { data: customer } = await client
      .from("customers")
      .select("id, company_id")
      .eq("id", customerId)
      .maybeSingle();
    if (!customer) return null;
    const [company, optOut] = await Promise.all([
      client.from("companies").select("name").eq("id", customer.company_id).maybeSingle(),
      client.from("review_request_opt_outs").select("id").eq("customer_id", customerId).maybeSingle(),
    ]);
    if (!company.data) return null;
    return { companyName: company.data.name, optedOut: Boolean(optOut.data) };
  } catch {
    return null;
  }
}

export type OptOutOutcome = "done" | "not_found" | "busy";

/**
 * Marks the customer as not wanting review requests from their company.
 * The caller has checked the signed link. Doing it twice is fine.
 */
export async function optOutCustomer(customerId: string): Promise<OptOutOutcome> {
  try {
    const client = createServiceRoleClient();
    const { data: customer, error: readError } = await client
      .from("customers")
      .select("id, company_id")
      .eq("id", customerId)
      .maybeSingle();
    if (readError) return "busy";
    if (!customer) return "not_found";
    const { error } = await client
      .from("review_request_opt_outs")
      .upsert(
        { company_id: customer.company_id, customer_id: customer.id, source: "email_link" },
        { onConflict: "customer_id", ignoreDuplicates: true },
      );
    return error ? "busy" : "done";
  } catch {
    return "busy";
  }
}

/**
 * When a review request went out for this invoice, if one did. The invoice
 * screen calls this only for people who handle billing; it reads through the
 * service role, scoped to the signed-in company, like the QuickBooks label.
 */
export async function loadInvoiceReviewRequestSentAt(companyId: string, invoiceId: string): Promise<string | null> {
  try {
    const { data, error } = await createServiceRoleClient()
      .from("review_requests")
      .select("status, sent_at")
      .eq("company_id", companyId)
      .eq("invoice_id", invoiceId)
      .maybeSingle();
    if (error || !data || data.status !== "sent") return null;
    return data.sent_at;
  } catch {
    return null;
  }
}
