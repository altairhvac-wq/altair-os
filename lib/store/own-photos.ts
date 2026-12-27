import "server-only";

import { sniffImageType } from "@/lib/directory/media";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { TOOL_CATALOG } from "@/shared/lib/store/catalog";

/**
 * The owner's own photos of the tools (owner, 2026-12-27: "the pictures are what's going to sell the piece of
 * equipment"). No maker lets a site that is not a dealer copy its product photos without asking, and Amazon serves
 * pictures only after ten sales in a month, so the one picture we may always show is one we took ourselves.
 *
 * The owner takes it on a phone at Platform > Tool store; it shows on the store without a deploy.
 *
 * ============ WHERE THEY LIVE ============
 * In the public image bucket migration 214 made (`directory-public`: public read, 3 MB, images only), under the
 * folder `tool-store/`, as `<slug>.jpg` (a preview deployment or a computer running the site uses
 * `tool-store-preview/`, so trying the page out never changes a picture on the live store). The directory keeps its
 * files in folders named by a listing's id and only
 * ever lists or removes inside one of those, so the two never meet. No policy opens the bucket to a session: only the
 * service role writes, and app/actions/platform-store.ts has confirmed a platform admin before it calls anything here.
 *
 * ============ WHAT IS ACCEPTED ============
 * One JPEG per tool, checked by its own first bytes. The browser has already cropped it square and resized it, which
 * also drops the camera's metadata (where it was taken); the server still enforces the size. The path is built from a
 * slug that is in the catalog, never from anything the browser sent.
 *
 * Reading never throws: with no keys (CI builds) or a storage hiccup the store shows its "Photo coming" tiles.
 */
export const OWN_PHOTO_BUCKET = "directory-public";
/** Only the live site reads and writes the live folder. */
const LIVE = process.env.VERCEL_ENV ? process.env.VERCEL_ENV === "production" : process.env.NODE_ENV === "production";
export const OWN_PHOTO_FOLDER = LIVE ? "tool-store" : "tool-store-preview";
/** Under the 1 MB a Server Action may carry. A 1000 px square JPEG is 150 to 350 KB. */
export const OWN_PHOTO_MAX_BYTES = 900_000;

/** Tool slug to the public address of its photo. */
export type OwnPhotos = Readonly<Record<string, string>>;
export type OwnPhotoWrite = "done" | "type" | "size" | "failed";

const SLUGS: ReadonlySet<string> = new Set(TOOL_CATALOG.map((t) => t.slug));
const FILE = /^([a-z0-9-]+)\.jpg$/;
const pathOf = (slug: string): string => `${OWN_PHOTO_FOLDER}/${slug}.jpg`;

function logFailure(what: string, error: unknown): void {
  const code = (error as { code?: string; statusCode?: string } | null)?.code ?? (error as { statusCode?: string } | null)?.statusCode ?? "unknown";
  console.error(`[tool-store-photos] ${what} failed:`, { code });
}

export async function readOwnPhotos(): Promise<OwnPhotos> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  if (!base || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return {};
  try {
    const { data, error } = await createServiceRoleClient().storage.from(OWN_PHOTO_BUCKET).list(OWN_PHOTO_FOLDER, { limit: 1000 });
    if (error) throw error;
    const photos: Record<string, string> = {};
    for (const file of data ?? []) {
      const slug = FILE.exec(file.name)?.[1];
      if (!slug || !SLUGS.has(slug)) continue;
      // A retake keeps its address, so the time it was saved goes on the end: browsers and the CDN fetch the new one.
      const saved = Math.round((Date.parse(file.updated_at ?? file.created_at ?? "") || 0) / 1000);
      photos[slug] = `${base}/storage/v1/object/public/${OWN_PHOTO_BUCKET}/${pathOf(slug)}?v=${saved}`;
    }
    return photos;
  } catch (error) {
    logFailure("list", error);
    return {};
  }
}

/** Saves (or replaces) one tool's photo. The caller has authorized the user and found the slug in the catalog. */
export async function saveOwnPhoto(slug: string, bytes: Uint8Array): Promise<OwnPhotoWrite> {
  if (!SLUGS.has(slug)) return "failed";
  if (bytes.length === 0 || bytes.length > OWN_PHOTO_MAX_BYTES) return "size";
  if (sniffImageType(bytes)?.ext !== "jpg") return "type";
  try {
    const { error } = await createServiceRoleClient().storage.from(OWN_PHOTO_BUCKET).upload(pathOf(slug), bytes, { contentType: "image/jpeg", upsert: true, cacheControl: "31536000" });
    if (error) throw error;
    return "done";
  } catch (error) {
    logFailure("upload", error);
    return "failed";
  }
}

export async function removeOwnPhoto(slug: string): Promise<OwnPhotoWrite> {
  if (!SLUGS.has(slug)) return "failed";
  try {
    const { error } = await createServiceRoleClient().storage.from(OWN_PHOTO_BUCKET).remove([pathOf(slug)]);
    if (error) throw error;
    return "done";
  } catch (error) {
    logFailure("remove", error);
    return "failed";
  }
}
