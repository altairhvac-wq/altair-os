import "server-only";

import { after } from "next/server";
import { getMissingResendEnvVars } from "@/lib/email/env";
import { sendReviewRequestEmail } from "@/lib/email/review-request";
import { buildReviewStopTestUrl, buildReviewStopUrl } from "@/lib/review-requests/links";
import { createServiceRoleClient } from "@/lib/supabase/service";
import {
  decideReviewRequest,
  reviewWindowStart,
  validateGoogleReviewUrl,
  type ReviewRequestReason,
} from "@/shared/lib/review-requests";

/**
 * Sending a Google review request when an invoice becomes fully paid.
 *
 * ============ WHERE IT IS CALLED ============
 * An invoice reaches "paid" in exactly one place, the database function
 * record_invoice_payment_atomic, and that function has exactly two callers:
 * a payment recorded in the app (app/actions/invoice-payments.ts) and a card
 * payment through Stripe (lib/payments/process-stripe-webhook-event.ts).
 * Both call scheduleReviewRequest when the payment moved the invoice to
 * paid. Imported invoices that arrive already paid are history, not a
 * payment, and are never asked about.
 *
 * ============ NEVER IN THE WAY OF THE PAYMENT ============
 * The request runs after the response (Next's after()), and every failure is
 * caught here and logged in fixed words. A payment is never slowed down or
 * failed by a review request.
 *
 * ============ THE RULE ============
 * shared/lib/review-requests.ts decides, from facts gathered here. Read the
 * note at the top of that file before changing who is asked: every paid
 * customer is asked the same way, and nobody is filtered by how the job went.
 *
 * ============ ONCE PER INVOICE, ONCE PER 180 DAYS ============
 * review_requests.invoice_id is unique, and a request is CLAIMED by
 * inserting its row (status 'sending') before the email goes. A second
 * caller for the same invoice finds the row and stops. Two different
 * invoices for one customer paid at the same moment both claim, then look
 * at each other: the earlier row sends and the later one is marked
 * asked_recently. A claimed row whose sender died stays 'sending' and still
 * counts as asked, because asking twice is worse than not asking.
 *
 * All reads and writes use the service role, scoped by the company id the
 * payment path already authorised, never by input from a browser.
 */

const ASKED_STATUSES = ["sending", "sent"] as const;

type ServiceClient = ReturnType<typeof createServiceRoleClient>;

export type ReviewRequestRunOutcome =
  | { readonly kind: "ignored" }
  | { readonly kind: "skipped"; readonly reason: ReviewRequestReason }
  | { readonly kind: "failed"; readonly reason: ReviewRequestReason }
  | { readonly kind: "sent" }
  | { readonly kind: "unavailable" };

/** 42P01: no such table. PGRST205: the API does not know the table. Both mean "migration 224 pending". */
function isMissingTable(error: { code?: string } | null | undefined): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

async function writeOutcomeRow(
  client: ServiceClient,
  row: { companyId: string; customerId: string; invoiceId: string; status: "skipped" | "failed"; reason: ReviewRequestReason },
): Promise<void> {
  await client.from("review_requests").upsert(
    {
      company_id: row.companyId,
      customer_id: row.customerId,
      invoice_id: row.invoiceId,
      status: row.status,
      reason: row.reason,
    },
    { onConflict: "invoice_id", ignoreDuplicates: true },
  );
}

async function finish(
  client: ServiceClient,
  requestId: string,
  update: { status: "sent" } | { status: "skipped" | "failed"; reason: ReviewRequestReason },
): Promise<void> {
  await client
    .from("review_requests")
    .update(
      update.status === "sent"
        ? { status: "sent", reason: null, sent_at: new Date().toISOString() }
        : { status: update.status, reason: update.reason },
    )
    .eq("id", requestId)
    .eq("status", "sending");
}

/**
 * Looks at one invoice that has just become paid and sends, skips or does
 * nothing. Safe to call more than once for the same invoice.
 */
export async function runReviewRequestForInvoice(
  companyId: string,
  invoiceId: string,
  now: Date = new Date(),
): Promise<ReviewRequestRunOutcome> {
  const client = createServiceRoleClient();

  const settingsRead = await client
    .from("company_review_settings")
    .select("enabled, google_review_url")
    .eq("company_id", companyId)
    .maybeSingle();
  if (settingsRead.error) {
    if (isMissingTable(settingsRead.error)) return { kind: "unavailable" };
    throw new Error("settings read failed");
  }
  // Most companies: never set up, or switched off. Nothing more is read.
  if (!settingsRead.data?.enabled) return { kind: "ignored" };

  const invoiceRead = await client
    .from("invoices")
    .select("id, customer_id, status, balance_due, is_demo")
    .eq("company_id", companyId)
    .eq("id", invoiceId)
    .maybeSingle();
  if (invoiceRead.error) throw new Error("invoice read failed");
  const invoice = invoiceRead.data;
  if (!invoice) return { kind: "ignored" };

  const [existing, customerRead, optOut, lastAsked] = await Promise.all([
    client.from("review_requests").select("id").eq("invoice_id", invoiceId).maybeSingle(),
    client
      .from("customers")
      .select("id, name, email, is_demo, deleted_at")
      .eq("company_id", companyId)
      .eq("id", invoice.customer_id)
      .maybeSingle(),
    client
      .from("review_request_opt_outs")
      .select("id")
      .eq("company_id", companyId)
      .eq("customer_id", invoice.customer_id)
      .maybeSingle(),
    client
      .from("review_requests")
      .select("created_at")
      .eq("company_id", companyId)
      .eq("customer_id", invoice.customer_id)
      .in("status", [...ASKED_STATUSES])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (existing.error || customerRead.error || optOut.error || lastAsked.error) {
    throw new Error("review request facts read failed");
  }

  const customer = customerRead.data;
  const decision = decideReviewRequest({
    settings: { enabled: settingsRead.data.enabled, googleReviewUrl: settingsRead.data.google_review_url },
    invoice: { status: String(invoice.status), balanceDue: Number(invoice.balance_due), isDemo: invoice.is_demo === true },
    customer: customer
      ? { email: customer.email ?? null, isDemo: customer.is_demo === true, deleted: customer.deleted_at !== null }
      : null,
    alreadyLoggedForInvoice: Boolean(existing.data),
    optedOut: Boolean(optOut.data),
    lastAskedAt: lastAsked.data?.created_at ?? null,
    now,
  });

  if (decision.kind === "ignore") return { kind: "ignored" };

  const ids = { companyId, customerId: invoice.customer_id, invoiceId };

  if (decision.kind === "skip") {
    await writeOutcomeRow(client, { ...ids, status: "skipped", reason: decision.reason });
    return { kind: "skipped", reason: decision.reason };
  }

  // Everything an email needs, checked before claiming: the provider is set
  // up and an unforgeable stop link can be made.
  const stopUrl = buildReviewStopUrl(invoice.customer_id);
  if (getMissingResendEnvVars().length > 0 || !stopUrl) {
    await writeOutcomeRow(client, { ...ids, status: "failed", reason: "email_unavailable" });
    return { kind: "failed", reason: "email_unavailable" };
  }

  // Claim. A second caller for this invoice gets no row back and stops.
  const claim = await client
    .from("review_requests")
    .upsert(
      { company_id: companyId, customer_id: invoice.customer_id, invoice_id: invoiceId, status: "sending", reason: null },
      { onConflict: "invoice_id", ignoreDuplicates: true },
    )
    .select("id, created_at");
  if (claim.error) throw new Error("review request claim failed");
  const mine = claim.data?.[0];
  if (!mine) return { kind: "ignored" };

  // Another invoice for the same customer claimed at nearly the same moment:
  // the earlier row is the one that sends.
  const rivals = await client
    .from("review_requests")
    .select("id, created_at")
    .eq("company_id", companyId)
    .eq("customer_id", invoice.customer_id)
    .in("status", [...ASKED_STATUSES])
    .gte("created_at", reviewWindowStart(now))
    .neq("id", mine.id)
    .limit(5);
  const mineAt = Date.parse(mine.created_at);
  const earlier = (rivals.data ?? []).some((row) => {
    const at = Date.parse(row.created_at);
    return at < mineAt || (at === mineAt && row.id < mine.id);
  });
  if (earlier) {
    await finish(client, mine.id, { status: "skipped", reason: "asked_recently" });
    return { kind: "skipped", reason: "asked_recently" };
  }

  try {
    const companyRead = await client.from("companies").select("name, email").eq("id", companyId).maybeSingle();
    if (companyRead.error || !companyRead.data) throw new Error("company read failed");

    const result = await sendReviewRequestEmail({
      to: decision.email,
      companyName: companyRead.data.name,
      companyEmail: companyRead.data.email ?? null,
      customerName: customer?.name ?? null,
      googleReviewUrl: decision.googleReviewUrl,
      stopUrl,
      logContext: "sendReviewRequestEmail",
    });

    if (result.ok) {
      await finish(client, mine.id, { status: "sent" });
      return { kind: "sent" };
    }
    const reason: ReviewRequestReason = result.reason === "not_configured" ? "email_unavailable" : "send_failed";
    await finish(client, mine.id, { status: "failed", reason });
    return { kind: "failed", reason };
  } catch (error) {
    await finish(client, mine.id, { status: "failed", reason: "send_failed" }).catch(() => undefined);
    throw error;
  }
}

/**
 * Called by a payment path once the payment moved the invoice to paid.
 * Returns at once; the work happens after the response. Never throws.
 */
export function scheduleReviewRequest(companyId: string, invoiceId: string): void {
  try {
    after(async () => {
      try {
        await runReviewRequestForInvoice(companyId, invoiceId);
      } catch (error) {
        // Fixed words only: never an address, a link or provider text.
        console.error("[review-request] run failed", {
          companyId,
          kind: error instanceof Error ? error.message : "unknown",
        });
      }
    });
  } catch {
    // Called outside a request (a script or a test). The payment stands;
    // this invoice simply is not asked about.
  }
}

export type ReviewRequestTestResult = { error?: string; sentTo?: string };

/**
 * "Send a test to me": the real email, with the saved link, to the signed-in
 * person's own address. Not a customer request, so nothing is logged and the
 * 180-day rule is not touched. The caller has already checked permission.
 */
export async function sendReviewRequestTest(input: {
  companyId: string;
  toEmail: string | null | undefined;
}): Promise<ReviewRequestTestResult> {
  const to = input.toEmail?.trim();
  if (!to) return { error: "Your sign-in has no email address to send the test to." };

  const client = createServiceRoleClient();
  const [settingsRead, companyRead] = await Promise.all([
    client.from("company_review_settings").select("google_review_url").eq("company_id", input.companyId).maybeSingle(),
    client.from("companies").select("name, email").eq("id", input.companyId).maybeSingle(),
  ]);
  if (settingsRead.error && isMissingTable(settingsRead.error)) {
    return { error: "Google review requests are not switched on for this workspace yet." };
  }
  if (settingsRead.error || companyRead.error || !companyRead.data) {
    return { error: "We couldn't send the test just now. Try again in a minute." };
  }
  const link = validateGoogleReviewUrl(settingsRead.data?.google_review_url ?? "");
  if (!link.ok) return { error: "Save your Google review link first, then send the test." };
  if (getMissingResendEnvVars().length > 0) return { error: "Email is not set up on this workspace yet, so the test cannot be sent." };
  const stopUrl = buildReviewStopTestUrl();
  if (!stopUrl) return { error: "Email is not set up on this workspace yet, so the test cannot be sent." };

  const result = await sendReviewRequestEmail({
    to,
    companyName: companyRead.data.name,
    companyEmail: companyRead.data.email ?? null,
    customerName: null,
    googleReviewUrl: link.url,
    stopUrl,
    logContext: "sendReviewRequestTestEmail",
  });
  if (!result.ok) return { error: "The test email did not go through. Try again in a minute." };
  return { sentTo: to };
}
