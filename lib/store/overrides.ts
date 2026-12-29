import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { readOwnPhotos } from "@/lib/store/own-photos";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { TOOL_CATALOG } from "@/shared/lib/store/catalog";
import { LAB_TOOLS, type LabShop } from "@/shared/lib/store/lab-tools";
import { buildStore, isAmazonTag } from "@/shared/lib/store/links";
import {
  isRetailerId,
  NO_OVERRIDES,
  type RetailerId,
  type StoreItem,
  type StoreLinkRow,
  type StoreListingRow,
  type StoreOverrides,
  TOOL_CATEGORIES,
  type ToolCategory,
} from "@/shared/lib/store/types";

/**
 * The owner's changes to the tool store (migration 234). Service role only: the tables are closed to every session.
 *
 * Reading is for the public pages too, which show nothing private: hidden tools are left out before anything is
 * rendered. It never throws. A missing table, missing keys (CI builds) or a database hiccup gives the catalog as the
 * code has it, with plain links, because a shop page that errors is worse than one that earns nothing for an hour.
 *
 * Writing does not authorize anyone: app/actions/platform-store.ts has confirmed a platform admin first.
 */

/** The generated database types don't list these tables yet; the rows are shaped by the checks below and the table's own. */
const db = () => createServiceRoleClient() as unknown as SupabaseClient;

type QueryError = { message: string; code?: string } | null;
/** Migration 234 has not been run on this database. */
const isMissing = (error: QueryError): boolean => Boolean(error && (error.code === "PGRST205" || error.code === "42P01"));

const isCategory = (v: unknown): v is ToolCategory => TOOL_CATEGORIES.some((c) => c.id === v);

export type StoreRead = { readonly installed: boolean; readonly ok: boolean; readonly overrides: StoreOverrides };

export async function readStoreOverrides(): Promise<StoreRead> {
  try {
    const supabase = db();
    const [settings, listings, links] = await Promise.all([
      supabase.from("platform_store_settings").select("amazon_tag").maybeSingle(),
      supabase.from("platform_store_listings").select("slug, enabled, best_for, category"),
      supabase.from("platform_store_links").select("slug, retailer, url, enabled, fulfillment, program, relationship"),
    ]);
    const error = settings.error ?? listings.error ?? links.error;
    if (error) {
      if (isMissing(error)) return { installed: false, ok: true, overrides: NO_OVERRIDES };
      console.error("[tool-store] read failed:", { code: error.code ?? "unknown" });
      return { installed: true, ok: false, overrides: NO_OVERRIDES };
    }
    const tag = (settings.data as { amazon_tag?: string | null } | null)?.amazon_tag ?? null;
    return {
      installed: true,
      ok: true,
      overrides: {
        amazonTag: isAmazonTag(tag) ? tag : null,
        listings: ((listings.data ?? []) as unknown as StoreListingRow[]).map((r) => ({ ...r, category: isCategory(r.category) ? r.category : null })),
        links: ((links.data ?? []) as unknown as StoreLinkRow[]).filter((r) => isRetailerId(r.retailer) && r.url.startsWith("https://")),
      },
    };
  } catch {
    return { installed: false, ok: false, overrides: NO_OVERRIDES };
  }
}

/** The shelf the public pages show, each tool with our own photo of it when there is one. */
export async function loadStore(): Promise<readonly StoreItem[]> {
  const [read, photos] = await Promise.all([readStoreOverrides(), readOwnPhotos()]);
  return buildStore(TOOL_CATALOG, read.overrides).map((item) => (photos[item.slug] ? { ...item, photo: photos[item.slug] } : item));
}

/** For the Lab's report: the Amazon link of each tool it can name, and only where that link earns. */
export async function loadLabShop(): Promise<LabShop> {
  const { overrides } = await readStoreOverrides();
  const named = new Set(LAB_TOOLS.map((t) => t.slug));
  return Object.fromEntries(
    buildStore(TOOL_CATALOG.filter((t) => named.has(t.slug)), overrides).flatMap((item) => {
      const link = item.buy.find((l) => l.retailer === "amazon" && l.program === "active");
      return link ? [[item.slug, link]] : [];
    }),
  );
}

export type StoreWrite = "done" | "not_installed" | "failed";
const outcome = (what: string, error: QueryError): StoreWrite => {
  if (!error) return "done";
  if (isMissing(error)) return "not_installed";
  console.error(`[tool-store] ${what} failed:`, { code: error.code ?? "unknown" });
  return "failed";
};

export async function saveAmazonTag(tag: string | null, userId: string): Promise<StoreWrite> {
  const { error } = await db()
    .from("platform_store_settings")
    .upsert({ id: true, amazon_tag: tag, updated_by: userId }, { onConflict: "id" });
  return outcome("saving the tracking ID", error);
}

export async function saveListing(row: StoreListingRow, userId: string): Promise<StoreWrite> {
  const { error } = await db()
    .from("platform_store_listings")
    .upsert({ ...row, updated_by: userId }, { onConflict: "slug" });
  return outcome("saving a tool", error);
}

export async function saveLink(row: StoreLinkRow, userId: string): Promise<StoreWrite> {
  const { error } = await db()
    .from("platform_store_links")
    .upsert({ ...row, updated_by: userId }, { onConflict: "slug,retailer" });
  return outcome("saving a link", error);
}

export async function removeLink(slug: string, retailer: RetailerId): Promise<StoreWrite> {
  const { error } = await db()
    .from("platform_store_links")
    .delete()
    .eq("slug", slug)
    .eq("retailer", retailer);
  return outcome("removing a link", error);
}
