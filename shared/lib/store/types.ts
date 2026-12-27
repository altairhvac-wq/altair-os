/**
 * The tool store's data model (owner, 2026-12-24): a shelf of tools we picked and can explain, each linked to the Lab
 * calls and School lessons that use it. Altair holds no stock and takes no orders: every purchase happens at a retailer.
 *
 * What a product IS (its facts, our reasons) lives in code, in catalog.ts, where it is reviewed and checked. Where it can
 * be BOUGHT (retailer links, on or off, the tracking ID) is the owner's to change at any time, so it lives in the
 * database (migration 234) and is edited at Platform > Tool store. The store works without that table: every tool then
 * gets a plain retailer search link that earns nothing.
 *
 * The four fields the business will need as it grows are separate on purpose:
 *   retailer      who sells it
 *   fulfillment   who ships it and handles returns
 *   program       whether a commission link is live
 *   relationship  what a reader has to be told (a paid placement is never the same thing as an affiliate link)
 *
 * Pure module.
 */

export const TOOL_CATEGORIES = [
  { id: "meters", label: "Meters and testers", text: "Find out what the electricity is doing, and prove it is off." },
  { id: "drivers", label: "Screwdrivers, bits and drills", text: "What turns every screw on the unit." },
  { id: "hand", label: "Pliers, cutters and wrenches", text: "What is in your hand on every call." },
  { id: "refrigerant", label: "Refrigerant and gauges", text: "Pressure, line temperature, charge and leaks." },
  { id: "vacuum", label: "Vacuum and recovery", text: "Get the refrigerant out legally and the air and water out completely." },
  { id: "airflow", label: "Air, gas and combustion", text: "Static pressure, gas pressure, humidity and flue gas." },
  { id: "install", label: "Install tools", text: "Cut, flare, torque and fasten." },
  { id: "sheetmetal", label: "Sheet metal", text: "Cut, bend and close up duct and panels." },
  { id: "truck", label: "Roof and truck basics", text: "The plain things a long day runs on: light, power, rope, water." },
  { id: "bags", label: "Bags", text: "Keep it dry, together and findable." },
  { id: "books", label: "Books", text: "For class, and for the nights between calls." },
] as const;

export type ToolCategory = (typeof TOOL_CATEGORIES)[number]["id"];
/**
 * The shelves a tool can be moved to at Platform > Tool store: the ones the database knows (migration 234). A book is
 * always a book. The three shelves added for the whole bag (owner, 2026-12-27) are in code only: a tool can sit on one,
 * but the owner cannot move another tool onto it until a migration adds them to the list.
 */
const DATABASE_SHELVES: readonly string[] = ["meters", "refrigerant", "vacuum", "airflow", "hand", "install", "bags"];
export const MOVABLE_CATEGORIES = TOOL_CATEGORIES.filter((c) => DATABASE_SHELVES.includes(c.id));

/** When a working tech usually needs it. */
export const TOOL_STAGES = {
  first: "Buy first",
  next: "Buy next",
  later: "When the work calls for it",
} as const;
export type ToolStage = keyof typeof TOOL_STAGES;

export type ToolFact = readonly [label: string, value: string];

export type ToolProduct = {
  readonly slug: string;
  /** The whole name, where "maker model" reads wrong (a book's title). */
  readonly name?: string;
  readonly maker: string;
  /** The model as it is printed on the box. */
  readonly model: string;
  /** What kind of tool it is, in plain words. */
  readonly kind: string;
  readonly category: ToolCategory;
  readonly stage: ToolStage;
  /** Works in a school or training lab as class equipment. */
  readonly training?: boolean;
  /** Mostly commercial work. */
  readonly commercial?: boolean;
  /** One line: who it suits. */
  readonly bestFor: string;
  /** What the tool is for, taught plainly. */
  readonly teaches: string;
  /** Why this one. */
  readonly why: string;
  readonly specs: readonly ToolFact[];
  readonly good: readonly string[];
  /** What it does not do. Every tool has at least one. */
  readonly limits: readonly string[];
  /** How it is used, in order. */
  readonly use: readonly string[];
  /** Lab units and calls that use this kind of tool. */
  readonly lab: readonly { readonly unit: string; readonly text: string }[];
  /** School lessons, by slug. */
  readonly lessons: readonly string[];
  /** Tools it goes with, by slug. */
  readonly goesWith: readonly string[];
  /** Where the specs come from. */
  readonly source: { readonly label: string; readonly url: string };
  /** What to type into a retailer's search to land on this model. */
  readonly search: string;
  /** The day it went on the shelf (YYYY-MM-DD). It shows as "New" for six weeks. */
  readonly added?: string;
};

export const RETAILERS = {
  amazon: { label: "Amazon", button: "View on Amazon", hosts: ["amazon.com", "www.amazon.com", "amzn.to"] },
  trutech: { label: "TruTech Tools", button: "See it at TruTech Tools", hosts: ["trutechtools.com", "www.trutechtools.com"] },
  homedepot: { label: "The Home Depot", button: "See it at The Home Depot", hosts: ["homedepot.com", "www.homedepot.com"] },
  supplyhouse: { label: "SupplyHouse", button: "See it at SupplyHouse", hosts: ["supplyhouse.com", "www.supplyhouse.com"] },
  acme: { label: "Acme Tools", button: "See it at Acme Tools", hosts: ["acmetools.com", "www.acmetools.com"] },
  toolnut: { label: "The Tool Nut", button: "See it at The Tool Nut", hosts: ["toolnut.com", "www.toolnut.com"] },
  zoro: { label: "Zoro", button: "See it at Zoro", hosts: ["zoro.com", "www.zoro.com"] },
} as const;
export type RetailerId = keyof typeof RETAILERS;
export const isRetailerId = (v: unknown): v is RetailerId => typeof v === "string" && Object.hasOwn(RETAILERS, v);

/** Who ships it. "altair" is for the day Altair sells something itself; nothing uses it yet. */
export type Fulfillment = "retailer" | "dropship" | "altair";
/** Is a commission link live? */
export type ProgramStatus = "none" | "active";
/** What a reader has to be told. */
export type Relationship = "independent" | "affiliate" | "sponsored";

/** One place to buy one tool, as the page shows it. */
export type BuyLink = {
  /** "maker": the maker's own page or dealer list, for makers that don't allow the marketplaces. */
  readonly retailer: RetailerId | "maker";
  readonly label: string;
  readonly url: string;
  /** False: the link opens the retailer's search for this model. */
  readonly exact: boolean;
  readonly fulfillment: Fulfillment;
  readonly program: ProgramStatus;
  readonly relationship: Relationship;
};

export type StoreLinkRow = {
  readonly slug: string;
  readonly retailer: RetailerId;
  readonly url: string;
  readonly relationship: Relationship;
  readonly fulfillment: Fulfillment;
  readonly program: ProgramStatus;
  readonly enabled: boolean;
};

export type StoreListingRow = {
  readonly slug: string;
  readonly enabled: boolean;
  /** The owner's own words for the card, instead of the catalog's. */
  readonly best_for: string | null;
  readonly category: ToolCategory | null;
};

/** Everything the owner can change without a deploy. */
export type StoreOverrides = {
  /** The Amazon Associates tracking ID, once there is one. */
  readonly amazonTag: string | null;
  readonly listings: readonly StoreListingRow[];
  readonly links: readonly StoreLinkRow[];
};

export const NO_OVERRIDES: StoreOverrides = { amazonTag: null, listings: [], links: [] };

/** A product with the owner's changes applied and its links worked out: what every page renders. */
export type StoreItem = ToolProduct & {
  readonly buy: readonly BuyLink[];
  /** The address of our own photo of this tool, when the owner has taken one at Platform > Tool store. */
  readonly photo?: string;
};

/** What a tool is called on the page. */
export const toolName = (t: Pick<ToolProduct, "maker" | "model" | "name">): string => t.name ?? `${t.maker} ${t.model}`;
