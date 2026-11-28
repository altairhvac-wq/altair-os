import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service";
import { isInternalAnalyticsEmail } from "@/lib/analytics/internal";
import { isPayingSubscription, sumMonthlyRecurringRevenue, type MrrSubscription } from "@/lib/analytics/mrr";
import { selectInChunks } from "@/lib/database/queries/chunked-in";
import { parseCompanyDemoDataSettings } from "@/shared/lib/demo-data-settings";

/**
 * Subscription revenue for Company costs (platform admins only; callers must
 * have checked). The same figures Platform analytics shows, read the same
 * way, without the rest of that page's reads:
 *
 *   MRR        today's monthly recurring revenue: lib/analytics/mrr.ts, the
 *              rule Analytics uses, over the same rows (paying subscriptions,
 *              the newest Stripe subscription object per subscription in the
 *              verified webhook ledger, the catalog price as a flagged
 *              estimate).
 *   collected  what Stripe actually took in each month (invoice.paid in the
 *              ledger), the "Collected" figure Analytics charts by month.
 *
 * Past MRR is not stored anywhere, so a past month's subscription revenue is
 * what was collected in it, and is labelled that way on the page.
 *
 * Internal companies are left out exactly as Analytics leaves them out: a
 * demo-flagged company, or one whose owner is a platform admin (or a
 * plus-alias of one: the owner's test signups).
 *
 * Every multi-row read pages with .range() (PostgREST returns at most 1,000
 * rows) and stops at MAX_PAGES, reporting it if it does.
 */

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;
/** Owner look-ups run this many at a time. */
const OWNER_LOOKUP_CONCURRENCY = 8;

const SUBSCRIPTION_EVENTS = [
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
] as const;

type QueryError = { message: string; code?: string } | null;

export type SubscriptionRevenueSnapshot = {
  /** Null when the subscription rows could not be read. */
  mrrCents: number | null;
  mrrEstimated: boolean;
  payingCompanies: number;
  /** Cents collected by Stripe per month ("YYYY-MM"); null when the ledger could not be read. */
  collectedByMonth: Record<string, number> | null;
  diagnostics: string[];
};

async function readAllPages<T>(
  label: string,
  page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: QueryError }>,
  diagnostics: string[],
): Promise<{ rows: T[]; ok: boolean }> {
  const rows: T[] = [];
  for (let index = 0; index < MAX_PAGES; index += 1) {
    const from = index * PAGE_SIZE;
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) {
      diagnostics.push(`${label}: ${error.code ?? "error"}`);
      return { rows, ok: false };
    }
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return { rows, ok: true };
  }
  diagnostics.push(`${label}: stopped after ${MAX_PAGES * PAGE_SIZE} rows`);
  return { rows, ok: true };
}

type SubscriptionRow = MrrSubscription & { company_id: string };
type SubscriptionEventRow = { object_id: string | null; items: unknown };
type InvoicePaidRow = { company_id: string | null; created_at: string; amount_paid: number | string | null };

const num = (value: unknown): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * @param collectedSince first day ("YYYY-MM-DD") of the oldest month whose
 *   collected revenue is wanted.
 */
export async function getPlatformSubscriptionRevenue(collectedSince: string): Promise<SubscriptionRevenueSnapshot> {
  const diagnostics: string[] = [];
  const supabase = createServiceRoleClient();

  const [subscriptions, subscriptionEvents, invoicesPaid] = await Promise.all([
    readAllPages<SubscriptionRow>(
      "company_subscriptions",
      (from, to) =>
        supabase
          .from("company_subscriptions")
          .select("company_id, status, access_grant, plan_key, stripe_subscription_id")
          .in("status", ["active", "past_due"])
          .not("stripe_subscription_id", "is", null)
          .order("company_id", { ascending: true })
          .range(from, to),
      diagnostics,
    ),
    readAllPages<SubscriptionEventRow>(
      "subscription_event_ledger",
      (from, to) =>
        supabase
          .from("subscription_event_ledger")
          .select("object_id:payload->data->object->>id, items:payload->data->object->items")
          .eq("processing_status", "processed")
          .in("event_type", [...SUBSCRIPTION_EVENTS])
          .order("created_at", { ascending: false })
          .range(from, to),
      diagnostics,
    ),
    readAllPages<InvoicePaidRow>(
      "subscription_event_ledger (invoice.paid)",
      (from, to) =>
        supabase
          .from("subscription_event_ledger")
          .select("company_id, created_at, amount_paid:payload->data->object->>amount_paid")
          .eq("processing_status", "processed")
          .eq("event_type", "invoice.paid")
          .gte("created_at", `${collectedSince}T00:00:00Z`)
          .order("created_at", { ascending: false })
          .range(from, to),
      diagnostics,
    ),
  ]);

  const paying = subscriptions.rows.filter((row) => isPayingSubscription(row));

  // ------------------------------------------------ internal companies
  const companyIds = [
    ...new Set([
      ...paying.map((row) => row.company_id),
      ...invoicesPaid.rows.map((row) => row.company_id).filter((id): id is string => Boolean(id)),
    ]),
  ];
  const internal = await findInternalCompanies(supabase, companyIds, diagnostics);

  // ------------------------------------------------ MRR
  const latestItems = new Map<string, unknown>();
  for (const row of subscriptionEvents.rows) {
    if (row.object_id && !latestItems.has(row.object_id)) latestItems.set(row.object_id, row.items);
  }
  const realPaying = paying.filter((row) => !internal.has(row.company_id));
  const mrr = sumMonthlyRecurringRevenue(realPaying, latestItems);

  // ------------------------------------------------ collected by month
  let collectedByMonth: Record<string, number> | null = null;
  if (invoicesPaid.ok) {
    collectedByMonth = {};
    for (const row of invoicesPaid.rows) {
      if (row.company_id && internal.has(row.company_id)) continue;
      const month = row.created_at.slice(0, 7);
      collectedByMonth[month] = (collectedByMonth[month] ?? 0) + num(row.amount_paid);
    }
  }

  return {
    mrrCents: subscriptions.ok ? mrr.mrrCents : null,
    mrrEstimated: mrr.estimated,
    payingCompanies: realPaying.length,
    collectedByMonth,
    diagnostics,
  };
}

/**
 * Of these companies, the ones Analytics treats as internal: demo-flagged,
 * or owned by a platform admin (or a plus-alias of one).
 */
async function findInternalCompanies(
  supabase: ReturnType<typeof createServiceRoleClient>,
  companyIds: readonly string[],
  diagnostics: string[],
): Promise<Set<string>> {
  const internal = new Set<string>();
  if (companyIds.length === 0) return internal;

  const [companies, owners] = await Promise.all([
    selectInChunks<{ id: string; settings: unknown }>(companyIds, (chunk) =>
      supabase.from("companies").select("id, settings").in("id", chunk),
    ),
    selectInChunks<{ company_id: string; user_id: string | null }>(companyIds, (chunk) =>
      supabase
        .from("company_memberships")
        .select("company_id, user_id")
        .eq("status", "active")
        .eq("role", "owner")
        .in("company_id", chunk),
    ),
  ]);
  if (companies.error) diagnostics.push(`companies: ${companies.error.code ?? "error"}`);
  if (owners.error) diagnostics.push(`company_memberships: ${owners.error.code ?? "error"}`);

  for (const company of companies.data) {
    if (parseCompanyDemoDataSettings(company.settings as never) !== null) internal.add(company.id);
  }

  // Owner email addresses come from Supabase Auth (the confirmed address),
  // never from a column the user can edit.
  const ownerIds = [...new Set(owners.data.map((row) => row.user_id).filter((id): id is string => Boolean(id)))];
  const emailById = new Map<string, string | null>();
  for (let index = 0; index < ownerIds.length; index += OWNER_LOOKUP_CONCURRENCY) {
    const batch = ownerIds.slice(index, index + OWNER_LOOKUP_CONCURRENCY);
    const results = await Promise.all(batch.map((id) => supabase.auth.admin.getUserById(id)));
    results.forEach((result, offset) => {
      if (result.error) diagnostics.push("auth.admin.getUserById: error");
      emailById.set(batch[offset], result.data?.user?.email ?? null);
    });
  }
  for (const row of owners.data) {
    if (row.user_id && isInternalAnalyticsEmail(emailById.get(row.user_id))) internal.add(row.company_id);
  }
  return internal;
}
