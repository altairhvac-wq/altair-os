"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/database/auth";
import { canAccessPlatformAdmin } from "@/lib/database/platform-admin";
import { OWN_PHOTO_MAX_BYTES, removeOwnPhoto, saveOwnPhoto } from "@/lib/store/own-photos";
import { removeLink, saveAmazonTag, saveLink, saveListing, type StoreWrite } from "@/lib/store/overrides";
import { toolBySlug } from "@/shared/lib/store/catalog";
import { cleanRetailerUrl, isAmazonTag } from "@/shared/lib/store/links";
import { makerBuying } from "@/shared/lib/store/makers";
import { STORE_ADMIN_PATH, TOOLS_PATH } from "@/shared/lib/store/paths";
import { isRetailerId, RETAILERS, MOVABLE_CATEGORIES, type ToolCategory } from "@/shared/lib/store/types";

/**
 * The owner's side of the tool store: the Amazon tracking ID, the shop links, which tools show, and our own photos.
 *
 * Platform admins only. Each action checks the session itself; the page being behind the platform layout is not the
 * authorization. Nothing here talks to Amazon or any other shop.
 */
export type StoreActionResult = { error?: string; success?: string };

const NOT_ALLOWED = "You do not have permission to change the tool store.";

async function admin(): Promise<string | null> {
  const user = await getCurrentUser();
  return user && canAccessPlatformAdmin(user) ? user.id : null;
}

function answer(result: StoreWrite, success: string): StoreActionResult {
  if (result === "not_installed") return { error: "Run migration 234 first. Until then the store shows every tool with plain links." };
  if (result === "failed") return { error: "That could not be saved just now. Please try again." };
  // Every page under /tools shows links, so all of them are rebuilt. Next tags a page with its folder's name, route group
  // and all, so "layout" has to be asked for on that; plain "/tools" would only match the first page.
  revalidatePath(`/(marketing)${TOOLS_PATH}`, "layout");
  revalidatePath(STORE_ADMIN_PATH);
  return { success };
}

/** Every page under /tools shows the tools' pictures, so a new photo rebuilds all of them. */
function photoChanged(): void {
  revalidatePath(`/(marketing)${TOOLS_PATH}`, "layout");
  revalidatePath(STORE_ADMIN_PATH);
}

/**
 * The owner's own photo of a tool, taken on a phone. The form carries the tool's slug and one JPEG the browser has
 * already cropped square and resized. Nothing in the form chooses where the file goes: the slug must be a tool in the
 * catalog, and lib/store/own-photos.ts builds the path and checks the bytes.
 */
export async function saveStorePhotoAction(form: FormData): Promise<StoreActionResult> {
  if (!(await admin())) return { error: NOT_ALLOWED };
  const slug = form.get("slug");
  const tool = typeof slug === "string" ? toolBySlug(slug) : undefined;
  if (!tool) return { error: "That tool is not in the store." };
  const photo = form.get("photo");
  if (!(photo instanceof Blob) || photo.size === 0) return { error: "No photo arrived. Please try again." };
  if (photo.size > OWN_PHOTO_MAX_BYTES) return { error: "That photo is too large to save. Please take it again." };
  const result = await saveOwnPhoto(tool.slug, new Uint8Array(await photo.arrayBuffer()));
  if (result === "type") return { error: "That file is not a photo this page can use. Please take it again." };
  if (result === "size") return { error: "That photo is too large to save. Please take it again." };
  if (result !== "done") return { error: "The photo could not be saved just now. Please try again." };
  photoChanged();
  return { success: `Saved. The ${tool.model} shows your photo on the store.` };
}

export async function removeStorePhotoAction(input: { slug: string }): Promise<StoreActionResult> {
  if (!(await admin())) return { error: NOT_ALLOWED };
  const tool = typeof input?.slug === "string" ? toolBySlug(input.slug) : undefined;
  if (!tool) return { error: "That tool is not in the store." };
  if ((await removeOwnPhoto(tool.slug)) !== "done") return { error: "The photo could not be removed just now. Please try again." };
  photoChanged();
  return { success: `Removed the photo of the ${tool.model}.` };
}

export async function saveAmazonTagAction(input: { tag: string }): Promise<StoreActionResult> {
  const userId = await admin();
  if (!userId) return { error: NOT_ALLOWED };
  const tag = typeof input?.tag === "string" ? input.tag.trim() : "";
  if (tag && !isAmazonTag(tag)) return { error: "An Amazon.com tracking ID ends in -20, like yourname-20. Copy it from the top of your Associates page." };
  return answer(await saveAmazonTag(tag || null, userId), tag ? "Saved. Every Amazon link on the site now carries your ID." : "Removed. Amazon links are plain links again.");
}

export async function saveStoreLinkAction(input: { slug: string; retailer: string; url: string; earns: boolean; sponsored: boolean }): Promise<StoreActionResult> {
  const userId = await admin();
  if (!userId) return { error: NOT_ALLOWED };
  const tool = typeof input?.slug === "string" ? toolBySlug(input.slug) : undefined;
  if (!tool) return { error: "That tool is not in the store." };
  if (!isRetailerId(input.retailer)) return { error: "Choose a shop." };
  if (input.retailer === "amazon" && makerBuying(tool.maker).amazon === "no") {
    return { error: `${tool.maker} says Amazon is not an authorized seller, so this tool never gets an Amazon link.` };
  }
  const clean = cleanRetailerUrl(input.retailer, typeof input.url === "string" ? input.url : "");
  if ("error" in clean) return { error: clean.error };
  // Amazon links earn through the tracking ID, which is saved once for all of them.
  const earns = input.retailer !== "amazon" && input.earns === true;
  const sponsored = input.sponsored === true;
  return answer(
    await saveLink(
      { slug: tool.slug, retailer: input.retailer, url: clean.url, enabled: true, fulfillment: "retailer", program: earns ? "active" : "none", relationship: sponsored ? "sponsored" : earns ? "affiliate" : "independent" },
      userId,
    ),
    `Saved the ${RETAILERS[input.retailer].label} link for the ${tool.model}.`,
  );
}

export async function removeStoreLinkAction(input: { slug: string; retailer: string }): Promise<StoreActionResult> {
  if (!(await admin())) return { error: NOT_ALLOWED };
  const tool = typeof input?.slug === "string" ? toolBySlug(input.slug) : undefined;
  if (!tool || !isRetailerId(input.retailer)) return { error: "That link is not in the store." };
  return answer(await removeLink(tool.slug, input.retailer), `Removed the ${RETAILERS[input.retailer].label} link for the ${tool.model}.`);
}

export async function saveStoreListingAction(input: { slug: string; enabled: boolean; bestFor: string; category: string }): Promise<StoreActionResult> {
  const userId = await admin();
  if (!userId) return { error: NOT_ALLOWED };
  const tool = typeof input?.slug === "string" ? toolBySlug(input.slug) : undefined;
  if (!tool) return { error: "That tool is not in the store." };
  const words = typeof input.bestFor === "string" ? input.bestFor.replace(/\s+/g, " ").trim() : "";
  if (words.length > 160) return { error: "Keep the line to 160 characters." };
  const category = MOVABLE_CATEGORIES.some((c) => c.id === input.category) ? (input.category as ToolCategory) : null;
  return answer(
    await saveListing({ slug: tool.slug, enabled: input.enabled === true, best_for: words && words !== tool.bestFor ? words : null, category: category === tool.category ? null : category }, userId),
    input.enabled ? `Saved the ${tool.model}.` : `The ${tool.model} is hidden from the store.`,
  );
}
