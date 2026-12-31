import { STORE_WANTS, TOOL_JOBS } from "./jobs";
import { RETAILERS } from "./types";

/**
 * The tool store's counting (owner, 2026-12-24). Like the Lab's, it rides on the existing `calculator_used` engagement
 * event with slugs built here, so it needed no database change, carries nothing a visitor typed, and respects the same
 * opt-outs. A click is a click: nothing here knows whether anybody bought anything. Only the retailer's own report does.
 *
 * Labels: store-visit-<source>, store-back, store-open-<tool>, store-lab-<tool>, store-go-<place>-<tool>-<retailer>,
 * store-cart-<day|whole> (the bag's "Add to Amazon cart" button, by which bag was showing),
 * the storefront's builder and comparisons: store-builder-start, store-builder-done-<career>, store-add-<tool> (put on the
 * list), store-compare-<group>,
 * and what people tell us with a tap: store-job-<job>, store-have-<tool>, store-want-<thing>. Those three are the
 * market research: what work brings people here, what they already own, and what they came for and didn't find.
 *
 * Pure module.
 */
export const STORE_PREFIX = "store-";

export const STORE_SOURCES = {
  lab: "The HVAC Lab",
  school: "The HVAC School",
  site: "Another page on this site",
  youtube: "YouTube",
  search: "Search engines",
  ai: "AI assistants",
  social: "Social media",
  other: "Another website",
  direct: "Typed in, or not known",
} as const;
export type StoreSource = keyof typeof STORE_SOURCES;

export const STORE_PLACES = { pick: "The \"what to buy\" list", bag: "The whole-bag checklist", shelf: "The shelf", ladder: "A ladder (when to step up)", tool: "The tool's own page", guide: "A buying guide", lab: "The Lab's finished-call report", lesson: "A School lesson", builder: "The tool bag builder", compare: "A comparison", call: "A service call list", catalog: "The catalog", cart: "The bag's Add to Amazon cart button", labtools: "The Lab's tools page" } as const;
export type StorePlace = keyof typeof STORE_PLACES;

export const storeVisitLabel = (s: StoreSource) => `${STORE_PREFIX}visit-${s}`;
export const STORE_BACK_LABEL = `${STORE_PREFIX}back`;
export const storeOpenLabel = (slug: string) => `${STORE_PREFIX}open-${slug}`;
export const storeLabLabel = (slug: string) => `${STORE_PREFIX}lab-${slug}`;
export const storeGoLabel = (place: StorePlace, slug: string, retailer: string) => `${STORE_PREFIX}go-${place}-${slug}-${retailer}`;

/** The bag's one button that offers several tools to the shopper's Amazon cart. */
export const storeCartLabel = (whole: boolean) => `${STORE_PREFIX}cart-${whole ? "whole" : "day"}`;

export const storeBuilderStartLabel = `${STORE_PREFIX}builder-start`;
export const storeBuilderDoneLabel = (career: string) => `${STORE_PREFIX}builder-done-${career}`;
export const storeAddLabel = (slug: string) => `${STORE_PREFIX}add-${slug}`;
export const storeCompareLabel = (group: string) => `${STORE_PREFIX}compare-${group}`;

export const storeJobLabel = (job: string) => `${STORE_PREFIX}job-${job}`;
export const storeHaveLabel = (slug: string) => `${STORE_PREFIX}have-${slug}`;
export const storeWantLabel = (want: string) => `${STORE_PREFIX}want-${want}`;

const host = (h: string, ...names: string[]) => names.some((n) => h === n || h.endsWith(`.${n}`));

/** Where a visit to the store came from: the page before it on this site, or the campaign tag, or the site that linked here. */
export function storeSource(input: { readonly from: string | null; readonly utm: string | null; readonly referrer: string; readonly origin: string }): StoreSource {
  const { from, utm, referrer, origin } = input;
  if (from) return from.startsWith("/hvac-lab") ? "lab" : from.startsWith("/school") ? "school" : "site";
  const tag = (utm ?? "").toLowerCase();
  if (/youtube|^yt$/.test(tag)) return "youtube";
  let url: URL | null = null;
  try {
    url = referrer ? new URL(referrer) : null;
  } catch {
    url = null;
  }
  if (!url) return tag ? "other" : "direct";
  if (url.origin === origin) return storeSource({ from: url.pathname, utm: null, referrer: "", origin });
  const h = url.hostname.toLowerCase();
  if (host(h, "youtube.com", "youtu.be")) return "youtube";
  if (host(h, "chatgpt.com", "openai.com", "claude.ai", "perplexity.ai", "gemini.google.com", "copilot.microsoft.com")) return "ai";
  if (/(^|\.)google\./.test(h) || host(h, "bing.com", "duckduckgo.com", "yahoo.com", "ecosia.org", "brave.com")) return "search";
  if (host(h, "facebook.com", "instagram.com", "tiktok.com", "reddit.com", "x.com", "t.co", "linkedin.com", "pinterest.com")) return "social";
  return "other";
}

type Row = { readonly label: string; readonly events: number; readonly visitors: number };
export type StoreToolCount = { readonly slug: string; readonly opened: number; readonly clicks: number; readonly clickers: number; readonly fromLab: number; readonly have: number };
export type StoreSummary = {
  /** People, added up across sources: somebody who came twice from two places counts twice. */
  readonly visitors: number;
  readonly returning: number;
  readonly opened: number;
  readonly clicks: number;
  readonly clickers: number;
  /** Presses on the bag's "Add to Amazon cart" button. Already inside clicks; it carries several tools, so no tool row has it. */
  readonly cartClicks: number;
  readonly fromLab: number;
  readonly sources: readonly { readonly source: StoreSource; readonly visitors: number }[];
  readonly tools: readonly StoreToolCount[];
  readonly places: readonly { readonly place: StorePlace; readonly clicks: number }[];
  readonly retailers: readonly { readonly retailer: string; readonly clicks: number }[];
  /** People who picked each kind of work. */
  readonly jobs: readonly { readonly label: string; readonly people: number }[];
  /** People who started the tool bag builder, and who reached their list. */
  readonly builderStarts: number;
  readonly builderDone: number;
  /** People who put a tool on their list, and who opened a comparison. */
  readonly added: number;
  readonly compared: number;
  /** People who asked for something we don't have. */
  readonly wants: readonly { readonly label: string; readonly people: number }[];
};

const isSource = (s: string): s is StoreSource => Object.hasOwn(STORE_SOURCES, s);
const isPlace = (s: string): s is StorePlace => Object.hasOwn(STORE_PLACES, s);
const isRetailer = (s: string) => s === "maker" || Object.hasOwn(RETAILERS, s);

export function summarizeStore(rows: readonly Row[]): StoreSummary {
  const tools = new Map<string, { opened: number; clicks: number; clickers: number; fromLab: number; have: number }>();
  const tool = (slug: string) => {
    let t = tools.get(slug);
    if (!t) tools.set(slug, (t = { opened: 0, clicks: 0, clickers: 0, fromLab: 0, have: 0 }));
    return t;
  };
  const sources = new Map<StoreSource, number>();
  const places = new Map<StorePlace, number>();
  const retailers = new Map<string, number>();
  const jobs = new Map<string, number>();
  const wants = new Map<string, number>();
  const bump = <K,>(m: Map<K, number>, k: K, n: number) => m.set(k, (m.get(k) ?? 0) + n);
  let returning = 0;
  let cartClicks = 0;
  let cartClickers = 0;
  let builderStarts = 0;
  let builderDone = 0;
  let added = 0;
  let compared = 0;
  for (const { label, events, visitors } of rows) {
    if (!label.startsWith(STORE_PREFIX)) continue;
    if (label === STORE_BACK_LABEL) {
      returning += visitors;
      continue;
    }
    const [, step, ...rest] = label.split("-");
    if (step === "visit" && rest.length === 1 && isSource(rest[0])) bump(sources, rest[0], visitors);
    else if (step === "open" && rest.length) tool(rest.join("-")).opened += visitors;
    else if (step === "lab" && rest.length) tool(rest.join("-")).fromLab += events;
    else if (step === "have" && rest.length) tool(rest.join("-")).have += visitors;
    else if (step === "job" && rest.length) bump(jobs, rest.join("-"), visitors);
    else if (step === "want" && rest.length) bump(wants, rest.join("-"), visitors);
    else if (step === "builder" && rest[0] === "start") builderStarts += visitors;
    else if (step === "builder" && rest[0] === "done") builderDone += visitors;
    else if (step === "add" && rest.length) added += visitors;
    else if (step === "compare" && rest.length) compared += visitors;
    else if (step === "cart" && rest.length === 1 && (rest[0] === "day" || rest[0] === "whole")) {
      cartClicks += events;
      cartClickers += visitors;
      bump(places, "cart", events);
      bump(retailers, "amazon", events);
    }
    else if (step === "go" && rest.length >= 3 && isPlace(rest[0]) && isRetailer(rest[rest.length - 1])) {
      const t = tool(rest.slice(1, -1).join("-"));
      t.clicks += events;
      t.clickers += visitors;
      bump(places, rest[0], events);
      bump(retailers, rest[rest.length - 1], events);
    }
  }
  const list = [...tools].map(([slug, t]) => ({ slug, ...t })).sort((a, b) => b.clicks - a.clicks || b.opened - a.opened || a.slug.localeCompare(b.slug));
  const sum = (k: "opened" | "clicks" | "clickers" | "fromLab") => list.reduce((n, t) => n + t[k], 0);
  const named = (m: Map<string, number>, names: readonly { readonly id: string; readonly label: string }[]) =>
    names.flatMap(({ id, label }) => (m.get(id) ? [{ label, people: m.get(id) ?? 0 }] : [])).sort((a, b) => b.people - a.people);
  return {
    jobs: named(jobs, TOOL_JOBS),
    wants: named(wants, STORE_WANTS),
    visitors: [...sources.values()].reduce((a, b) => a + b, 0),
    returning,
    builderStarts,
    builderDone,
    added,
    compared,
    opened: sum("opened"),
    clicks: sum("clicks") + cartClicks,
    clickers: sum("clickers") + cartClickers,
    cartClicks,
    fromLab: sum("fromLab"),
    sources: [...sources].map(([source, visitors]) => ({ source, visitors })).sort((a, b) => b.visitors - a.visitors),
    tools: list,
    places: [...places].map(([place, clicks]) => ({ place, clicks })).sort((a, b) => b.clicks - a.clicks),
    retailers: [...retailers].map(([retailer, clicks]) => ({ retailer, clicks })).sort((a, b) => b.clicks - a.clicks),
  };
}
