import {
  type BuyLink,
  RETAILERS,
  type RetailerId,
  type StoreItem,
  type StoreOverrides,
  type ToolProduct,
} from "./types";
import { AMAZON_PAGES } from "./amazon-pages";
import { makerBuying } from "./makers";

/**
 * Where a shop button goes.
 *
 * Amazon's rules decide most of this (Associates Program Policies, read 2026-12-24):
 *  - the reader has to be able to see they are going to Amazon, so links go straight there: no redirect page of ours,
 *    no shortener of ours, and the button says Amazon;
 *  - the tracking ID goes on the link as `tag`, exactly as Amazon issued it. We never make one up: with none saved,
 *    the link is a plain link and the page says we earn nothing;
 *  - no prices, stock or star ratings, because those may only be shown live from Amazon's own service.
 *
 * Pure module.
 */

/** The link addresses the big affiliate networks (Impact, CJ) hand out. Taken for any shop except Amazon, which has its own. */
const NETWORK_HOSTS = [/\.sjv\.io$/, /\.pxf\.io$/, /\.evyy\.net$/, /(?:^|\.)(?:anrdoezrs|jdoqocy|tkqlhce|dpbolvw|kqzyfj)\.(?:net|com)$/];
export const isNetworkHost = (host: string): boolean => NETWORK_HOSTS.some((p) => p.test(host));

/** Amazon.com tracking IDs: letters, numbers and hyphens, ending -20 for the US store. */
const AMAZON_TAG = /^[a-z0-9][a-z0-9-]{1,60}-20$/i;
export const isAmazonTag = (v: unknown): v is string => typeof v === "string" && AMAZON_TAG.test(v);

const ASIN = /\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?#]|$)/i;

export const amazonSearchUrl = (query: string, tag: string | null): string => {
  const url = new URL("https://www.amazon.com/s");
  url.searchParams.set("k", query);
  if (tag) url.searchParams.set("tag", tag);
  return url.toString();
};

export type CleanLink = { readonly url: string } | { readonly error: string };

/**
 * A link the owner pasted, checked and tidied. Only https links to that retailer's own site are taken. An Amazon product
 * link is cut down to the product and the tag; Amazon's own short links (amzn.to) are kept exactly as Amazon made them.
 */
export function cleanRetailerUrl(retailer: RetailerId, raw: string): CleanLink {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { error: "Paste the whole link, starting with https://." };
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return { error: "The link has to start with https://." };
  const host = url.hostname.toLowerCase();
  if (!(RETAILERS[retailer].hosts as readonly string[]).includes(host) && !(retailer !== "amazon" && isNetworkHost(host))) {
    return { error: `That link isn\u2019t to ${RETAILERS[retailer].label}.` };
  }
  if (retailer !== "amazon") return url.toString().length > 600 ? { error: "That link is too long." } : { url: url.toString() };
  if (host === "amzn.to") return url.pathname.length > 1 ? { url: `https://amzn.to${url.pathname}` } : { error: "That short link has nothing after amzn.to/." };
  const asin = ASIN.exec(url.pathname)?.[1];
  if (!asin) return { error: "Open the product on Amazon first, then copy that page\u2019s link. This one isn\u2019t a product page." };
  return { url: `https://www.amazon.com/dp/${asin.toUpperCase()}` };
}

/** The saved Amazon link with the tracking ID on it. A short link from Amazon already carries its own. */
function withTag(url: string, tag: string | null): string {
  const parsed = new URL(url);
  if (parsed.hostname === "amzn.to" || !tag) return url;
  // Amazon's own documented form for a product link: /dp/<product>/ref=nosim?tag=<id>.
  return `https://www.amazon.com${parsed.pathname.replace(/\/$/, "")}/ref=nosim?tag=${encodeURIComponent(tag)}`;
}

/** Our own tagged link to one Amazon product, exactly as `withTag` writes it. */
const TAGGED_PAGE = /^https:\/\/www\.amazon\.com\/dp\/([A-Z0-9]{10})\/ref=nosim\?tag=([a-z0-9-]+)$/i;

export type AmazonCart = { readonly url: string; /** How many different products the link carries. */ readonly count: number; /** Amazon's own number for each product in it, in order. */ readonly asins: readonly string[] };

/** Amazon's number for the product a button opens, when that button can ride in the cart link. */
export function amazonCartAsin(link: BuyLink | undefined): string | null {
  if (!link || link.retailer !== "amazon" || !link.exact || link.program !== "active") return null;
  return TAGGED_PAGE.exec(link.url)?.[1].toUpperCase() ?? null;
}

/**
 * One link that offers several tools to the shopper's Amazon cart at once (owner, 2026-12-27: "does our cart actually
 * build your cart in amazon, can you bring it over?").
 *
 * It is Amazon's own documented form for Associates, the "Add to Cart form": /gp/aws/cart/add.html with AssociateTag
 * and one ASIN.n / Quantity.n pair for each product. Amazon shows the shopper the list and they confirm it there, so
 * nothing is added without their say.
 *
 * A tool can ride only when its button is our tagged link to its exact Amazon page. A search link, a short amzn.to
 * link, a link with no tracking ID, and any maker that keeps off Amazon are left out: those keep their own button.
 * Fewer than two tools is not a cart, so the answer is null and the page shows nothing.
 */
export function amazonCartLink(links: readonly (BuyLink | undefined)[]): AmazonCart | null {
  let tag: string | null = null;
  const asins: string[] = [];
  for (const link of links) {
    const asin = amazonCartAsin(link);
    const found = asin && link ? TAGGED_PAGE.exec(link.url) : null;
    if (!asin || !found) continue;
    tag ??= found[2];
    if (found[2] !== tag || asins.includes(asin)) continue;
    asins.push(asin);
  }
  if (!tag || asins.length < 2) return null;
  const pairs = asins.map((asin, i) => `ASIN.${i + 1}=${asin}&Quantity.${i + 1}=1`).join("&");
  return { url: `https://www.amazon.com/gp/aws/cart/add.html?AssociateTag=${encodeURIComponent(tag)}&${pairs}`, count: asins.length, asins };
}

/** The button for a maker that keeps its tools off Amazon. */
export const DEALER_BUTTON = "Find a dealer";

const siteOf = (url: string): string => new URL(url).hostname.replace(/^www\./, "");
const sameSite = (a: string, b: string): boolean => siteOf(a) === siteOf(b);

export function buyLinks(product: ToolProduct, overrides: StoreOverrides): readonly BuyLink[] {
  const tag = isAmazonTag(overrides.amazonTag) ? overrides.amazonTag : null;
  const saved = overrides.links.filter((l) => l.slug === product.slug);
  const out: BuyLink[] = [];
  const maker = makerBuying(product.maker);
  const amazon = saved.find((l) => l.retailer === "amazon");
  if (maker.amazon !== "no" && amazon?.enabled !== false) {
    const page = amazon?.url ?? (AMAZON_PAGES[product.slug] ? `https://www.amazon.com/dp/${AMAZON_PAGES[product.slug]}` : null);
    // A short link from Amazon carries a tracking ID of its own, so it earns whether or not one is saved here.
    const earns = tag !== null || (amazon ? new URL(amazon.url).hostname === "amzn.to" : false);
    out.push({
      retailer: "amazon",
      label: RETAILERS.amazon.button,
      url: page ? withTag(page, tag) : amazonSearchUrl(product.search, tag),
      exact: page !== null,
      fulfillment: "retailer",
      program: earns ? "active" : "none",
      relationship: amazon?.relationship === "sponsored" ? "sponsored" : earns ? "affiliate" : "independent",
    });
  }
  for (const l of saved) {
    if (l.retailer === "amazon" || !l.enabled) continue;
    out.push({ retailer: l.retailer, label: RETAILERS[l.retailer].button, url: l.url, exact: true, fulfillment: l.fulfillment, program: l.program, relationship: l.relationship });
  }
  // A maker that keeps its tools off the marketplaces: its own page, which pays us nothing.
  if (maker.amazon === "no" && maker.dealer) {
    // (One wording for all of them, the owner's brief, 2026-12-26: "Find a dealer" instead of "View on Amazon".)
    // The tool's own page on the maker's site where we have it, so the button lands on the tool and not on a list.
    const own = sameSite(product.source.url, maker.dealer.url) ? product.source.url : maker.dealer.url;
    out.push({ retailer: "maker", label: maker.dealer.button ?? DEALER_BUTTON, url: own, exact: true, fulfillment: "retailer", program: "none", relationship: "independent" });
  }
  return out;
}

/** The shelf: the catalog with the owner's changes on top. A tool switched off, or with nowhere to buy it, is left out. */
export function buildStore(products: readonly ToolProduct[], overrides: StoreOverrides): readonly StoreItem[] {
  return products.flatMap((product) => {
    const row = overrides.listings.find((l) => l.slug === product.slug);
    if (row && !row.enabled) return [];
    const buy = buyLinks(product, overrides);
    if (buy.length === 0) return [];
    return [{ ...product, bestFor: row?.best_for?.trim() || product.bestFor, category: row?.category ?? product.category, buy }];
  });
}

/** What the page has to say about money, from the links actually on it. */
export type StoreMoney = { readonly amazon: boolean; readonly otherShops: boolean; readonly anySponsored: boolean };
export const storeMoney = (items: readonly StoreItem[]): StoreMoney => {
  const links = items.flatMap((i) => i.buy);
  return {
    amazon: links.some((l) => l.retailer === "amazon" && l.program === "active"),
    otherShops: links.some((l) => l.retailer !== "amazon" && l.program === "active"),
    anySponsored: links.some((l) => l.relationship === "sponsored"),
  };
};

/** The `rel` a paid or earning link has to carry; every shop link is nofollow either way. The referrer is kept: Amazon needs to see where a visitor came from. */
export const buyRel = (link: BuyLink): string => (link.relationship === "independent" ? "nofollow noopener" : "sponsored nofollow noopener");
