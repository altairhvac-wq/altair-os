/** The tool store's addresses, for the route allowlist, robots, the sitemap and links. No imports, so the middleware and the Lab can read it. */
export const TOOLS_PATH = "/tools";
export const TOOL_GUIDES_PATH = "/tools/guides";
export const STORE_ADMIN_PATH = "/platform/store";

export const toolPath = (slug: string): string => `${TOOLS_PATH}/${slug}`;
export const toolGuidePath = (slug: string): string => `${TOOL_GUIDES_PATH}/${slug}`;
