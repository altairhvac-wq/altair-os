/**
 * Real photos of the tools (owner, 2026-12-24: "we need real life pictures"; the drawings are gone).
 *
 * A photo goes in here only when we may use it, and `source` says how we may (owner's redesign brief, 2026-12-26):
 *   own-photo                we took it (a file here, or one the owner took on a phone at Platform > Tool store,
 *                            which lives in storage and arrives on the tool as `photo`: lib/store/own-photos.ts)
 *   manufacturer-permission  the maker's media kit or written permission; `proof` is where that can be checked
 *   creators-api             served by Amazon through its Creators API, as Amazon serves it (never saved here)
 * A tool with no entry is "missing": the card shows the maker's video (videos.ts) or no picture box, never a drawing, never an AI
 * image, never a photo of a different model passed off as this one, and never a picture copied from a shop's page.
 *
 * Files live in public/store/tools/<slug>.webp, 1000 px or less on the long side, the tool filling most of a square
 * frame on a plain light ground. A second picture (in the hand or in the bag, for scale) is <slug>-2.webp.
 * scripts/verify-tool-store.mjs checks them, and scripts/store-missing-photos.mjs lists every tool still to shoot.
 */
export type PhotoSource = "own-photo" | "manufacturer-permission" | "creators-api";

export type ToolPhoto = {
  readonly width: number;
  readonly height: number;
  readonly source: PhotoSource;
  /** Shown under the photo on the tool's page. */
  readonly credit: string;
  /** Where the right to use it can be checked. Our own photos need none. */
  readonly proof?: string;
  /** The second picture: in the hand or in the bag. */
  readonly second?: { readonly width: number; readonly height: number };
};

export const TOOL_PHOTOS: Readonly<Record<string, ToolPhoto>> = {};

export const toolPhotoSrc = (slug: string): string => `/store/tools/${slug}.webp`;
export const toolPhoto2Src = (slug: string): string => `/store/tools/${slug}-2.webp`;
/** The credit under a photo the owner took at Platform > Tool store. */
export const OWN_PHOTO_CREDIT = "Our own photo of this tool.";
/** How we may use a tool's photo, or "missing" when there is none yet. */
export const photoSource = (slug: string): PhotoSource | "missing" => TOOL_PHOTOS[slug]?.source ?? "missing";
/** The tools still to photograph, in the order given. */
export const missingPhotos = (slugs: readonly string[]): readonly string[] => slugs.filter((s) => photoSource(s) === "missing");
