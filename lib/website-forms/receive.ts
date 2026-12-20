import "server-only";

import { getAppBaseUrl } from "@/lib/email/env";
import { sendWebsiteFormLeadEmail } from "@/lib/email/website-form-lead";
import { createServiceRoleClient } from "@/lib/supabase/service";
import {
  buildWebsiteFormLeadNotes,
  splitWebsiteFormName,
  type WebsiteFormSubmission,
} from "@/shared/types/website-form";
import { getWebsiteFormCompanyFace, markWebsiteFormReceived, type WebsiteFormRow } from "@/lib/website-forms/forms";

/**
 * A checked submission becomes a lead in the form's company (source
 * 'website', status 'new'), with a "lead_created" activity, then the owners
 * and admins get an email. The form row was found by its key by the caller;
 * nothing here takes a company id from the visitor.
 */

const MAX_RECIPIENTS = 5;

function logFailure(step: string, error: unknown) {
  const message = error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String((error as { message: unknown }).message) : String(error);
  console.error(`[website-forms] ${step} failed:`, message);
}

async function listOwnerAdminRecipients(companyId: string): Promise<{ email: string; name: string | null }[]> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from("company_memberships")
      .select("role, profile:profiles!company_memberships_user_id_fkey(email, full_name)")
      .eq("company_id", companyId)
      .eq("status", "active")
      .in("role", ["owner", "admin"]);
    if (error) throw error;
    const seen = new Set<string>();
    const out: { email: string; name: string | null }[] = [];
    for (const row of (data ?? []) as { profile: { email: string | null; full_name: string | null } | null }[]) {
      const email = row.profile?.email?.trim().toLowerCase();
      if (!email || seen.has(email)) continue;
      seen.add(email);
      out.push({ email, name: row.profile?.full_name ?? null });
      if (out.length >= MAX_RECIPIENTS) break;
    }
    return out;
  } catch (error) {
    logFailure("recipients", error);
    return [];
  }
}

export type ReceiveResult = { ok: true; leadId: string } | { ok: false };

export async function createWebsiteFormLead(form: WebsiteFormRow, fields: WebsiteFormSubmission): Promise<ReceiveResult> {
  const notes = buildWebsiteFormLeadNotes(fields);
  let leadId: string;
  try {
    const supabase = createServiceRoleClient();
    const { first, last } = splitWebsiteFormName(fields.name);
    const { data, error } = await supabase
      .from("leads")
      .insert({
        company_id: form.companyId,
        created_by: null,
        first_name: first,
        last_name: last,
        email: fields.email ?? "",
        phone: fields.phone ?? "",
        source: "website",
        status: "new",
        notes,
      })
      .select("id")
      .single();
    if (error) throw error;
    leadId = (data as { id: string }).id;
  } catch (error) {
    logFailure("lead", error);
    return { ok: false };
  }

  try {
    const supabase = createServiceRoleClient();
    const { error } = await supabase.from("lead_activities").insert({
      company_id: form.companyId,
      lead_id: leadId,
      activity_type: "lead_created",
      created_by: null,
      note: null,
      metadata: {
        source: "website_form",
        service: fields.service,
        pageUrl: fields.pageUrl,
        utmSource: fields.utm.source ?? null,
        utmMedium: fields.utm.medium ?? null,
        utmCampaign: fields.utm.campaign ?? null,
      },
    });
    if (error) throw error;
  } catch (error) {
    logFailure("lead-activity", error);
  }

  await markWebsiteFormReceived(form);
  await notifyOwners(form.companyId, leadId, fields.name, notes, fields.email);
  return { ok: true, leadId };
}

async function notifyOwners(
  companyId: string,
  leadId: string,
  visitorName: string,
  notes: string,
  visitorEmail: string | null,
): Promise<void> {
  try {
    const [recipients, face] = await Promise.all([listOwnerAdminRecipients(companyId), getWebsiteFormCompanyFace(companyId)]);
    if (recipients.length === 0) return;
    const base = getAppBaseUrl();
    const leadUrl = base ? `${base.replace(/\/$/, "")}/leads?selected=${encodeURIComponent(leadId)}` : null;
    const results = await Promise.allSettled(
      recipients.map((recipient) =>
        sendWebsiteFormLeadEmail({
          to: recipient.email,
          recipientName: recipient.name,
          companyName: face?.name ?? "your company",
          visitorName,
          details: notes,
          leadUrl,
          visitorEmail,
        }),
      ),
    );
    const failed = results.filter((r) => r.status === "rejected" || (r.status === "fulfilled" && !r.value.ok)).length;
    if (failed > 0) console.error("[website-forms] some notification emails failed:", { attempted: recipients.length, failed });
  } catch (error) {
    logFailure("notify", error);
  }
}
