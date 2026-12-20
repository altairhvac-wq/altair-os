import "server-only";

import { randomBytes } from "node:crypto";
import { isNotInstalled } from "@/lib/directory/schema";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { isWebsiteFormKey } from "@/shared/types/website-form";

/**
 * Website Form rows (migration 232): the ONLY module that reads or writes
 * public.website_forms. Service role, so every caller must already have
 * decided the company is theirs to touch:
 *   - the Server Actions (app/actions/website-form.ts) for the signed-in
 *     owner or admin's own company;
 *   - the public route, which only ever looks a row up BY ITS KEY and then
 *     acts on that row's company.
 *
 * The code ships before the migration is applied; every entry point asks
 * isWebsiteForms232Installed() first and behaves as "not available yet".
 */

export type WebsiteFormRow = {
  companyId: string;
  publicKey: string;
  enabled: boolean;
  allowedOrigins: string[];
  createdAt: string;
  lastReceivedAt: string | null;
  receivedCount: number;
};

type DbRow = {
  company_id: string;
  public_key: string;
  enabled: boolean;
  allowed_origins: string[] | null;
  created_at: string;
  last_received_at: string | null;
  received_count: number | null;
};

const COLUMNS = "company_id, public_key, enabled, allowed_origins, created_at, last_received_at, received_count";

function toRow(row: DbRow): WebsiteFormRow {
  return {
    companyId: row.company_id,
    publicKey: row.public_key,
    enabled: row.enabled,
    allowedOrigins: row.allowed_origins ?? [],
    createdAt: row.created_at,
    lastReceivedAt: row.last_received_at,
    receivedCount: row.received_count ?? 0,
  };
}

function logFailure(step: string, error: unknown) {
  const message = error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String((error as { message: unknown }).message) : String(error);
  console.error(`[website-forms] ${step} failed:`, message);
}

const TTL_MS = 60_000;
let remembered: { value: boolean; at: number } | null = null;

/** Is migration 232 applied? Remembered for a minute; an outage reads as "no" without being remembered. */
export async function isWebsiteForms232Installed(): Promise<boolean> {
  if (remembered && Date.now() - remembered.at < TTL_MS) return remembered.value;
  try {
    const supabase = createServiceRoleClient();
    const { error } = await supabase.from("website_forms").select("company_id").limit(1);
    if (!error) {
      remembered = { value: true, at: Date.now() };
      return true;
    }
    if (isNotInstalled(error)) remembered = { value: false, at: Date.now() };
    return false;
  } catch {
    return false;
  }
}

const KEY_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** "wf_" + 24 characters from 62, unbiased (rejection sampling). */
export function newWebsiteFormKey(): string {
  let out = "";
  while (out.length < 24) {
    for (const byte of randomBytes(32)) {
      if (byte < 248) out += KEY_ALPHABET[byte % 62];
      if (out.length === 24) break;
    }
  }
  return `wf_${out}`;
}

export async function getWebsiteFormForCompany(companyId: string): Promise<WebsiteFormRow | null> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.from("website_forms").select(COLUMNS).eq("company_id", companyId).maybeSingle();
    if (error) throw error;
    return data ? toRow(data as DbRow) : null;
  } catch (error) {
    logFailure("read", error);
    return null;
  }
}

export async function getWebsiteFormByKey(key: string): Promise<WebsiteFormRow | null> {
  if (!isWebsiteFormKey(key)) return null;
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.from("website_forms").select(COLUMNS).eq("public_key", key).maybeSingle();
    if (error) throw error;
    return data ? toRow(data as DbRow) : null;
  } catch (error) {
    logFailure("read-by-key", error);
    return null;
  }
}

/** Turns the form on, creating the row (and its key) the first time. */
export async function enableWebsiteForm(companyId: string, userId: string): Promise<WebsiteFormRow | null> {
  const existing = await getWebsiteFormForCompany(companyId);
  try {
    const supabase = createServiceRoleClient();
    if (existing) {
      const { data, error } = await supabase.from("website_forms").update({ enabled: true }).eq("company_id", companyId).select(COLUMNS).single();
      if (error) throw error;
      return toRow(data as DbRow);
    }
    const { data, error } = await supabase
      .from("website_forms")
      .insert({ company_id: companyId, public_key: newWebsiteFormKey(), enabled: true, created_by: userId })
      .select(COLUMNS)
      .single();
    if (error) throw error;
    return toRow(data as DbRow);
  } catch (error) {
    logFailure("enable", error);
    return null;
  }
}

export async function disableWebsiteForm(companyId: string): Promise<boolean> {
  try {
    const supabase = createServiceRoleClient();
    const { error } = await supabase.from("website_forms").update({ enabled: false }).eq("company_id", companyId);
    if (error) throw error;
    return true;
  } catch (error) {
    logFailure("disable", error);
    return false;
  }
}

/** A new key; the old one stops working at once. */
export async function rotateWebsiteFormKey(companyId: string): Promise<WebsiteFormRow | null> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from("website_forms")
      .update({ public_key: newWebsiteFormKey() })
      .eq("company_id", companyId)
      .select(COLUMNS)
      .single();
    if (error) throw error;
    return toRow(data as DbRow);
  } catch (error) {
    logFailure("rotate", error);
    return null;
  }
}

export async function saveWebsiteFormOrigins(companyId: string, origins: string[]): Promise<WebsiteFormRow | null> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from("website_forms")
      .update({ allowed_origins: origins })
      .eq("company_id", companyId)
      .select(COLUMNS)
      .single();
    if (error) throw error;
    return toRow(data as DbRow);
  } catch (error) {
    logFailure("origins", error);
    return null;
  }
}

/** Best-effort bookkeeping after a lead is created. */
export async function markWebsiteFormReceived(row: WebsiteFormRow): Promise<void> {
  try {
    const supabase = createServiceRoleClient();
    const { error } = await supabase
      .from("website_forms")
      .update({ last_received_at: new Date().toISOString(), received_count: row.receivedCount + 1 })
      .eq("company_id", row.companyId);
    if (error) throw error;
  } catch (error) {
    logFailure("mark-received", error);
  }
}

/** The shop's name and phone for the hosted page. Only these two fields leave this module. */
export async function getWebsiteFormCompanyFace(companyId: string): Promise<{ name: string; phone: string | null } | null> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.from("companies").select("name, phone").eq("id", companyId).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const row = data as { name: string | null; phone: string | null };
    return { name: row.name?.trim() || "This business", phone: row.phone?.trim() || null };
  } catch (error) {
    logFailure("company-face", error);
    return null;
  }
}
