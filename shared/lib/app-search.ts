/**
 * The search box in the app's top bar: what it searches and how it ranks.
 *
 * ============ WHAT IT SEARCHES ============
 * Three fixed lists the app already knows, ranked here in the browser:
 *   - screens: the menu items this person may open, plus a few "new ..."
 *     shortcuts;
 *   - how-to notes: the Help library, already filtered to this person's
 *     permissions;
 *   - free tools: the calculators, charts and forms on the public site.
 * And the company's own records (customers, jobs, invoices, estimates),
 * which the server finds and orders (app/actions/record-search.ts); this
 * file only gives them their place in the list. Record results are not
 * scored here: the database already matched them.
 *
 * ============ HOW IT RANKS ============
 * Plain words, no fuzzy matching. Every word typed has to appear somewhere
 * in the item (label, extra words or summary). A match in the label counts
 * most, a label that starts with what was typed counts more still. Screens
 * come before notes and notes before tools at equal score, because someone
 * typing "invoices" most often wants the Invoices screen.
 *
 * Pure (no imports) so the verifier can load it as it is.
 */

export type AppSearchKind = "screen" | "customer" | "job" | "invoice" | "estimate" | "note" | "tool";

/** The order groups are drawn in: where to go, then the company's records, then reading. */
export const APP_SEARCH_KIND_ORDER: readonly AppSearchKind[] = ["screen", "customer", "job", "invoice", "estimate", "note", "tool"];

export type AppSearchItem = {
  readonly kind: AppSearchKind;
  readonly label: string;
  readonly href: string;
  /** One line under the label. */
  readonly detail?: string;
  /** Other words people use for it; searched, never shown. */
  readonly words?: string;
};

export type AppSearchIndex = { readonly items: readonly AppSearchItem[] };

export const APP_SEARCH_KIND_LABEL: Record<AppSearchKind, string> = {
  screen: "Screens",
  customer: "Customers",
  job: "Jobs",
  invoice: "Invoices",
  estimate: "Estimates",
  note: "How-to",
  tool: "Free tools",
};

const KIND_ORDER: Record<AppSearchKind, number> = { screen: 0, customer: 1, job: 2, invoice: 3, estimate: 4, note: 5, tool: 6 };

/** Other words for each screen, by its address. Searched, never shown. */
export const APP_SCREEN_WORDS: Record<string, string> = {
  "/": "home dashboard today overview",
  "/reports": "numbers revenue sales totals performance report",
  "/work": "jobs job work orders calls service tickets schedule",
  "/dispatch": "dispatch board assign technician today schedule",
  "/schedule": "calendar schedule week day appointments",
  "/team": "technicians techs crew employees time clock roster",
  "/price-book": "prices price list services parts items flat rate labor rate",
  "/sales": "estimates quotes invoices payments billing bills money owed",
  "/expenses": "receipts expenses purchases costs",
  "/payroll": "payroll pay hours timesheets wages",
  "/customers": "customers clients people contacts leads",
  "/community": "community referrals other shops network",
  "/marketing": "marketing reviews",
  "/settings": "settings company users tax plan billing subscription logo",
  "/help": "help how to support guide questions",
};

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Words of two letters or more; "a", "to", "the" and the like are dropped unless they are all there is. */
const FILLER = new Set(["a", "an", "and", "the", "to", "of", "for", "my", "i", "do", "how", "in", "on", "is", "it"]);

export function appSearchWords(query: string): string[] {
  const all = normalize(query).split(" ").filter(Boolean);
  const kept = all.filter((word) => word.length > 1 && !FILLER.has(word));
  return kept.length > 0 ? kept : all.filter((word) => word.length > 1);
}

/** A word matches when a word of the text starts with it ("inv" finds "invoice"; "voice" does not). */
function hasWord(haystack: string, word: string): boolean {
  return haystack === word || haystack.startsWith(word) || haystack.includes(` ${word}`);
}

export function scoreAppSearchItem(item: AppSearchItem, query: string): number {
  const words = appSearchWords(query);
  if (words.length === 0) return 0;
  const label = normalize(item.label);
  const extra = normalize(item.words ?? "");
  const detail = normalize(item.detail ?? "");
  let score = 0;
  for (const word of words) {
    if (hasWord(label, word)) score += 10;
    else if (hasWord(extra, word)) score += 5;
    else if (hasWord(detail, word)) score += 2;
    else return 0; // every word typed has to be somewhere
  }
  const asked = normalize(query);
  if (label === asked) score += 30;
  else if (label.startsWith(asked)) score += 15;
  return score;
}

/** Best matches first; at most `limit`. An empty or filler-only query returns nothing. */
export function searchApp(index: AppSearchIndex, query: string, limit = 12): AppSearchItem[] {
  if (appSearchWords(query).length === 0) return [];
  return index.items
    .map((item, position) => ({ item, position, score: scoreAppSearchItem(item, query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || KIND_ORDER[a.item.kind] - KIND_ORDER[b.item.kind] || a.position - b.position)
    .slice(0, limit)
    .map((entry) => entry.item);
}

/** Results in display groups, each group in rank order, groups in APP_SEARCH_KIND_ORDER. */
export function groupAppSearchResults(results: readonly AppSearchItem[]): { readonly kind: AppSearchKind; readonly items: AppSearchItem[] }[] {
  return APP_SEARCH_KIND_ORDER
    .map((kind) => ({ kind, items: results.filter((item) => item.kind === kind) }))
    .filter((group) => group.items.length > 0);
}
