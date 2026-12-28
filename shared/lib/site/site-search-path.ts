/**
 * Where the header search's list is served (public/site-search-index.json, written by scripts/generate-site-search.mjs).
 * It holds page names and addresses only: the site menu, the School's lesson titles, the Lab's units and the tool
 * store's tool names. No imports, so the request boundary can read it at the edge.
 */
export const SITE_SEARCH_INDEX_PATH = "/site-search-index.json";
