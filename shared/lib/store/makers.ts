/**
 * What each maker says about where its tools may be bought, read from the maker's own pages on 2026-12-24. A warranty is
 * worth more than a commission, so this decides what a button may do: a maker that says Amazon is not an authorized
 * seller never gets an Amazon link here, even if somebody saves one.
 *
 * `amazon`: "yes" nothing against it was found; "named" only through the sellers the maker names; "no" the maker says no.
 *
 * Pure data.
 */
export type MakerBuying = {
  readonly amazon: "yes" | "named" | "no";
  /** Shown beside the button. */
  readonly note?: string;
  /** The same in a few words, for a card. Only where it changes what the buyer should do. */
  readonly short?: string;
  /** For "no": the maker's own page for finding a seller. */
  readonly dealer?: { readonly label: string; readonly url: string; /** The button's words, where "Find a dealer" would be wrong: a store's own brand has one store. */ readonly button?: string };
  readonly source?: string;
};

export const MAKER_BUYING: Readonly<Record<string, MakerBuying>> = {
  Fieldpiece: {
    amazon: "named",
    short: "On Amazon, look for “Sold by Zquared.”",
    note: "On Amazon, Fieldpiece names one authorized seller: Zquared. Check the \u201cSold by\u201d line before you buy.",
    source: "https://www.fieldpiece.com/where-to-buy/",
  },
  "Veto Pro Pac": {
    amazon: "named",
    short: "On Amazon, check who the seller is. See the tool\u2019s page.",
    note: "On Amazon, Veto only honors its warranty from Coastal Tool, Ralph\u2019s Industrial Electronic Supplies or a1-Components. Check the \u201cSold by\u201d line, and keep the receipt.",
    source: "https://vetopropac.com/authorized-dealers/",
  },
  "Klein Tools": {
    amazon: "yes",
    note: "Keep your receipt. Klein asks for proof of purchase from an authorized distributor on some warranty claims.",
    source: "https://www.kleintools.com/content/warranty-product-group",
  },
  Fluke: {
    amazon: "yes",
    note: "Fluke\u2019s warranty covers tools bought through an authorized source. Check who the seller is before you buy.",
    source: "https://www.fluke.com/en-us/where-to-buy/grey-market",
  },
  NAVAC: {
    amazon: "yes",
    note: "NAVAC\u2019s warranty covers tools bought from an authorized dealer. Ask the seller before you buy.",
    source: "https://navacglobal.com/warranty/",
  },
  "Yellow Jacket": {
    amazon: "no",
    short: "Yellow Jacket doesn\u2019t authorize Amazon sellers.",
    note: "Yellow Jacket says Amazon and eBay are not authorized sellers, so we link to its own page instead.",
    dealer: { label: "Find it at Yellow Jacket", url: "https://yellowjacket.com/product/service-wrenches/" },
    source: "https://yellowjacket.com/product-warranty/",
  },
  Appion: {
    amazon: "no",
    short: "Appion doesn\u2019t authorize Amazon sellers.",
    note: "Appion says Amazon and eBay are not approved sellers, so we link to its list of dealers instead.",
    dealer: { label: "Find an Appion dealer", url: "https://appiontools.com/distributor-locator/" },
    source: "https://appiontools.com/distributor-locator/",
  },
  INFICON: {
    amazon: "no",
    short: "INFICON doesn\u2019t allow its service tools on Amazon.",
    note: "INFICON\u2019s reseller policy doesn\u2019t allow its service tools on Amazon or eBay, so we link to its own page instead.",
    dealer: { label: "Find it at INFICON", url: "https://inficon.com/en/products/leak-detectors/d-tek-3" },
    source: "https://www.inficon.com/media/7694/download/Service-Tools---US-MAP-Policy.pdf",
  },
  // Added with the comparisons, 2026-12-28. UEi's marketplace policy and warranty page, read that day.
  UEi: {
    amazon: "no",
    short: "UEi doesn\u2019t authorize Amazon sellers.",
    note: "UEi prohibits marketplace selling without its written permission, and its warranty applies only to tools from authorized distributors, so we link to its own page.",
    dealer: { label: "Find it at UEi", url: "https://www.ueitest.com/ECommerce/product/c163/combustion-analyzer", button: "See it at UEi" },
    source: "https://www.ueitest.com/ECommerce/MarketplacePolicy.aspx",
  },
  // Added with the whole bag, 2026-12-27. Warranty words read on each maker's own page that day.
  Husky: {
    amazon: "no",
    short: "Husky is The Home Depot\u2019s own brand. We earn nothing on it.",
    note: "Husky is The Home Depot\u2019s own brand, so the button opens The Home Depot. We earn nothing on it. Home Depot says it replaces a Husky hand tool that fails, free, at any of its stores.",
    dealer: { label: "See it at The Home Depot", url: "https://www.homedepot.com/b/Husky/N-5yc1vZrd", button: "See it at Home Depot" },
    source: "https://www.homedepot.com/hdus/en_US/DTCCOMNEW/fetch/Global_Assets/PDFs/Husky-Warranties-FINAL-v2.pdf",
  },
  Milwaukee: {
    amazon: "yes",
    note: "Milwaukee\u2019s warranty is for tools bought from an authorized Milwaukee distributor. Check who the seller is before you buy, and keep the receipt.",
    source: "https://www.milwaukeetool.com/support/registration-and-warranty",
  },
  Crescent: {
    amazon: "yes",
    note: "Crescent\u2019s warranty covers tools bought from an authorized seller. Check who the seller is before you buy.",
    source: "https://www.crescenttool.com/support/warranty",
  },
  DiversiTech: {
    amazon: "yes",
    note: "DiversiTech\u2019s warranty applies to purchases from DiversiTech or an authorized retailer. Check who the seller is before you buy.",
    source: "https://info.diversitech.com/diversitech-product-warranty-info",
  },
  Southwire: {
    amazon: "yes",
    note: "Southwire\u2019s warranty covers products bought from Southwire or an authorized seller. Check who the seller is before you buy.",
    source: "https://www.southwire.com/",
  },
};

export const makerBuying = (maker: string): MakerBuying => MAKER_BUYING[maker] ?? { amazon: "yes" };
