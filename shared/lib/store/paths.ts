/** The tool store's addresses, for the route allowlist, robots, the sitemap and links. No imports, so the middleware and the Lab can read it. */
export const TOOLS_PATH = "/tools";
export const TOOL_GUIDES_PATH = "/tools/guides";
/** "My bag": what this visitor owns and what to buy next. Never a tool's name: scripts/verify-tool-store.mjs checks. */
export const TOOL_BAG_PATH = "/tools/bag";
/** The guided builder: five questions, then a list in buying order. */
export const TOOL_BUILDER_PATH = "/tools/builder";
export const STORE_ADMIN_PATH = "/platform/store";

/** The short list of the tools the HVAC Lab's calls use, linked from the Lab's front screen. */
export const TOOL_LAB_PATH = `${TOOLS_PATH}/lab`;
export const toolPath = (slug: string): string => `${TOOLS_PATH}/${slug}`;
export const toolGuidePath = (slug: string): string => `${TOOL_GUIDES_PATH}/${slug}`;
