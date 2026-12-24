/**
 * Real photos of the tools (owner, 2026-12-24: "we need real life pictures"; the drawings are gone).
 *
 * A photo goes in here only when we may use it: the maker's own page says so, its license says so, or we took it. `rights`
 * says which, and `source` is where that can be checked. A tool with no entry simply has no picture: never a drawing,
 * never an AI image, and never a photo of a different model passed off as this one.
 *
 * Files live in public/store/tools/<slug>.webp, 1000 px or less on the long side. scripts/verify-tool-store.mjs checks them.
 */
export type ToolPhoto = {
  readonly width: number;
  readonly height: number;
  /** Shown under the photo on the tool's page. */
  readonly credit: string;
  readonly rights: "maker" | "license" | "ours";
  readonly source: string;
};

export const TOOL_PHOTOS: Readonly<Record<string, ToolPhoto>> = {};

export const toolPhotoSrc = (slug: string): string => `/store/tools/${slug}.webp`;
