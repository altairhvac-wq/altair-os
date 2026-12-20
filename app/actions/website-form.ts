"use server";

import { revalidatePath } from "next/cache";
import { assertIntegrationsManagementAccess } from "@/lib/database/access-control";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { NO_ACTIVE_COMPANY_MESSAGE } from "@/lib/database/errors";
import {
  disableWebsiteForm,
  enableWebsiteForm,
  getWebsiteFormForCompany,
  isWebsiteForms232Installed,
  rotateWebsiteFormKey,
  saveWebsiteFormOrigins,
  type WebsiteFormRow,
} from "@/lib/website-forms/forms";
import { parseAllowedOrigins } from "@/shared/types/website-form";

/**
 * Website Form settings (migration 232), for owners and admins.
 *
 * Each action resolves the signed-in company and checks the role itself
 * (assertIntegrationsManagementAccess) before anything is read or written: a
 * Server Action is a public endpoint whether or not its button is on screen.
 * The company is always the signed-in one; the id the page was loaded for is
 * only compared with it.
 */

export type WebsiteFormSettingsView = {
  enabled: boolean;
  publicKey: string;
  allowedOrigins: string[];
  lastReceivedAt: string | null;
  receivedCount: number;
};

export type WebsiteFormActionResult = { error?: string; notice?: string; form?: WebsiteFormSettingsView | null };

const NOT_READY = "Website Form is being switched on for Altair. Try again in a few minutes.";

function toView(row: WebsiteFormRow | null): WebsiteFormSettingsView | null {
  return row
    ? { enabled: row.enabled, publicKey: row.publicKey, allowedOrigins: row.allowedOrigins, lastReceivedAt: row.lastReceivedAt, receivedCount: row.receivedCount }
    : null;
}

async function authorize(expectedCompanyId: unknown): Promise<{ error: string } | { companyId: string; userId: string }> {
  const context = await getActiveCompanyContext();
  if (!context) return { error: NO_ACTIVE_COMPANY_MESSAGE };
  const accessError = assertIntegrationsManagementAccess(context, context.company.id);
  if (accessError) return { error: accessError };
  if (typeof expectedCompanyId !== "string" || expectedCompanyId.trim().toLowerCase() !== context.company.id.toLowerCase()) {
    return { error: "This page was opened for another company. Reload it and try again." };
  }
  if (!(await isWebsiteForms232Installed())) return { error: NOT_READY };
  return { companyId: context.company.id, userId: context.user.id };
}

export async function turnOnWebsiteFormAction(expectedCompanyId: string): Promise<WebsiteFormActionResult> {
  const auth = await authorize(expectedCompanyId);
  if ("error" in auth) return { error: auth.error };
  const row = await enableWebsiteForm(auth.companyId, auth.userId);
  if (!row) return { error: "Website Form could not be turned on just now. Try again." };
  revalidatePath("/settings/integrations");
  return { form: toView(row), notice: "Website Form is on. Requests from it land in your leads." };
}

export async function turnOffWebsiteFormAction(expectedCompanyId: string): Promise<WebsiteFormActionResult> {
  const auth = await authorize(expectedCompanyId);
  if ("error" in auth) return { error: auth.error };
  if (!(await disableWebsiteForm(auth.companyId))) return { error: "Website Form could not be turned off just now. Try again." };
  revalidatePath("/settings/integrations");
  return { form: toView(await getWebsiteFormForCompany(auth.companyId)), notice: "Website Form is off. Your website's form will show a call-us message until you turn it on." };
}

export async function resetWebsiteFormKeyAction(expectedCompanyId: string): Promise<WebsiteFormActionResult> {
  const auth = await authorize(expectedCompanyId);
  if ("error" in auth) return { error: auth.error };
  const row = await rotateWebsiteFormKey(auth.companyId);
  if (!row) return { error: "The key could not be reset just now. Try again." };
  revalidatePath("/settings/integrations");
  return { form: toView(row), notice: "New key made. The old one stopped working: update your website with the new code." };
}

export async function saveWebsiteFormSitesAction(expectedCompanyId: string, sites: unknown): Promise<WebsiteFormActionResult> {
  const auth = await authorize(expectedCompanyId);
  if ("error" in auth) return { error: auth.error };
  const parsed = parseAllowedOrigins(typeof sites === "string" ? sites : "");
  if (!parsed.ok) return { error: parsed.error };
  const row = await saveWebsiteFormOrigins(auth.companyId, parsed.origins);
  if (!row) return { error: "Your websites could not be saved just now. Try again." };
  revalidatePath("/settings/integrations");
  return {
    form: toView(row),
    notice: parsed.origins.length === 0 ? "Saved. Any website may send to your form." : "Saved. Only these websites may send to your form.",
  };
}
