/**
 * The tool bag builder (owner's storefront brief, 2026-12-28, Phase 6): five questions, then a shopping list in the
 * order to buy it. Fixed rules on the whole bag's list of needs (bag.ts): the same answers always give the same kit,
 * and nothing is sent to an AI or anywhere else.
 *
 * The money is for PLANNING ONLY. We keep no prices (they move, and Amazon forbids showing one we didn't get from it),
 * so a budget is counted with one allowance per price band (PLANNING), and every screen that shows a total says so.
 *
 * Pure module. scripts/verify-tool-store.mjs checks every id and that no kit repeats a tool.
 */
import { BAG_NEEDS, type BagNeed } from "./bag";
import { type PriceTier, tierOf } from "./tiers";

export const KIT_CAREERS = [
  { id: "student", label: "Student", line: "In HVAC school" },
  { id: "apprentice", label: "Apprentice", line: "New on the truck" },
  { id: "service", label: "Service technician", line: "Running calls" },
  { id: "experienced", label: "Experienced technician", line: "Hard calls and big equipment" },
  { id: "owner", label: "Business owner", line: "Equipping a tech or a truck" },
] as const;
export type KitCareer = (typeof KIT_CAREERS)[number]["id"];

export const KIT_WORK = [
  { id: "residential", label: "Residential service", line: "Furnaces, AC and heat pumps" },
  { id: "commercial", label: "Commercial service", line: "Rooftops and plant rooms" },
  { id: "refrigeration", label: "Refrigeration", line: "Coolers, freezers, ice" },
  { id: "installation", label: "Installation", line: "Changeouts and new work" },
  { id: "controls", label: "Building automation and controls", line: "Thermostats to building systems" },
  { id: "general", label: "General HVAC", line: "A bit of everything" },
] as const;
export type KitWork = (typeof KIT_WORK)[number]["id"];

/** What a budget button offers, in dollars. 0 is "no limit". */
export const KIT_BUDGETS = [300, 750, 1500, 3000, 0] as const;
export const KIT_BUDGET_MAX = 50000;

/** The planning allowance for one tool in each price band. Not a price. */
export const PLANNING: Readonly<Record<PriceTier, number>> = { 1: 30, 2: 125, 3: 400 };

export const KIT_BUCKETS = [
  { id: "first", title: "Buy first", note: "What you reach for on the first day." },
  { id: "next", title: "Buy next", note: "As the work reaches you." },
  { id: "later", title: "Upgrade later", note: "Step-ups and tools that can wait until a job asks for them." },
  { id: "optional", title: "Optional specialty tools", note: "Only if your work turns this way." },
  { id: "ask", title: "Ask your employer before purchasing", note: "Most shops supply these. You need an EPA 608 certification to put gauges on a system; registered apprentices working right beside a certified tech are the narrow exception." },
] as const;
export type KitBucket = (typeof KIT_BUCKETS)[number]["id"];

/** A business owner buys the big gear and decides what techs bring themselves. */
export const bucketWords = (id: KitBucket, career: KitCareer): { readonly title: string; readonly note: string } => {
  if (career === "owner" && id === "first") return { title: "Buy first for the truck", note: "The gear a shop is usually expected to supply, and the safety basics." };
  if (career === "owner" && id === "ask") return { title: "Usually the tech's own tools", note: "Most techs bring these. Decide which you supply before you hire." };
  const b = KIT_BUCKETS.find((x) => x.id === id)!;
  return { title: b.title, note: b.note };
};

/** After day one, in the first months. */
const SECOND: readonly string[] = ["clip-leads", "impact-driver", "hex-drivers", "bit-holder", "bits", "combination-wrenches", "valve-core-tool", "linemans", "crimper", "wire-nuts", "cable-ties", "mirror", "magnet", "knee-pads", "pvc-cutter", "level", "manometer"];
/** When a tech runs calls alone. */
const THIRD: readonly string[] = ["drill", "step-bit", "insulated-drivers", "extension-cord", "hand-line", "bucket", "meter-pouch", "drain-gun", "psychrometer", "pipe-clamp", "vacuum-gauge", "core-remover"];
/** Only for some kinds of work. */
const SPECIALTY: readonly string[] = ["proving-unit", "backpack", "nitrogen", "flaring", "torque-wrench", "expander", "offset-snips", "seamer"];
/** What each kind of work pulls forward. */
const PULLS: Readonly<Record<KitWork, readonly string[]>> = {
  residential: ["manometer", "drain-gun", "psychrometer"],
  commercial: ["proving-unit", "backpack", "hand-line", "bucket", "extension-cord", "insulated-drivers"],
  refrigeration: ["core-remover", "vacuum-gauge", "pipe-clamp", "nitrogen"],
  installation: ["drill", "step-bit", "offset-snips", "seamer", "nitrogen", "flaring", "torque-wrench", "expander", "pvc-cutter", "level"],
  controls: ["insulated-drivers", "clip-leads", "meter-pouch"],
  general: [],
};
/** A class kit is small and needs no job to use. */
const CLASS_KIT: readonly string[] = ["safety-glasses", "multimeter", "voltage-tester", "multi-bit", "wire-stripper", "pocket-thermometer"];
export const CLASS_BOOK = "refrigeration-ac-technology-book";
/** Needs whose other rung is a step up, offered again under "Upgrade later". */
export const STEP_UPS: readonly string[] = ["clamp-meter", "screwdrivers", "groove-pliers", "flashlight", "water", "tote", "lockout", "gauges"];
/** An experienced tech starts on the step-up for these. */
const EXPERIENCED_PICKS: readonly string[] = ["clamp-meter", "tote"];
/** What the "my shop supplies it" question lists. */
export const EMPLOYER_NEEDS: readonly string[] = [...BAG_NEEDS.filter((n) => n.askShop).map((n) => n.id), "impact-driver", "drill", "manometer", "vacuum-gauge", "proving-unit", "extension-cord", "hand-line", "bucket", "lockout", "safety-glasses", "gloves"];

export type KitAnswers = {
  readonly career: KitCareer;
  readonly work: KitWork;
  /** Dollars, 0 for no limit. */
  readonly budget: number;
  /** Need ids. */
  readonly owned: readonly string[];
  readonly employer: readonly string[];
  readonly removed: readonly string[];
  /** Need ids where the other rung was chosen instead of the pick. */
  readonly swapped: readonly string[];
};

export const DEFAULT_ANSWERS: KitAnswers = { career: "apprentice", work: "residential", budget: 0, owned: [], employer: [], removed: [], swapped: [] };

export type KitItem = {
  readonly key: string;
  readonly bucket: KitBucket;
  readonly slug: string;
  /** Null for the class textbook. */
  readonly need: BagNeed | null;
  /** The step-up offered under "Upgrade later". */
  readonly upgrade?: boolean;
};

/** The bucket a need belongs in for these answers, or null when it is not part of this kit. */
function bucketOf(need: BagNeed, career: KitCareer, work: KitWork): KitBucket | null {
  const pulled = PULLS[work].includes(need.id);
  const special = SPECIALTY.includes(need.id);
  if (career === "owner") {
    if (need.id === "multimeter") return null;
    if (need.askShop || ["lockout", "lockout-tags", "safety-glasses", "gloves"].includes(need.id)) return "first";
    if (pulled) return "next";
    if (["vacuum-gauge", "core-remover", "manometer", "psychrometer", "pipe-clamp", "extension-cord", "hand-line", "bucket", "drain-gun", "drill", "impact-driver"].includes(need.id)) return "next";
    if (special) return "optional";
    return need.dayOne ? "ask" : null;
  }
  if (need.askShop) return "ask";
  if (career === "student") {
    if (CLASS_KIT.includes(need.id)) return "first";
    return need.dayOne ? "next" : null;
  }
  // The class multimeter is for class: on a truck the clamp meter does it.
  if (need.id === "multimeter") return null;
  const veteran = career === "service" || career === "experienced";
  if (need.dayOne) return "first";
  if (SECOND.includes(need.id)) return veteran ? "first" : "next";
  if (THIRD.includes(need.id)) return veteran || pulled ? "next" : "later";
  if (special) {
    if (pulled) return veteran ? "next" : "optional";
    return career === "experienced" ? "optional" : null;
  }
  return "later";
}

/** The kit for these answers, in buying order. Owned, employer-supplied and removed needs are left out. */
export function buildKit(a: KitAnswers): readonly KitItem[] {
  const out: KitItem[] = [];
  const used = new Set<string>();
  const add = (item: KitItem) => {
    if (used.has(item.slug)) return;
    used.add(item.slug);
    out.push(item);
  };
  if (a.career === "student" && !a.removed.includes("book")) add({ key: "book", bucket: "first", slug: CLASS_BOOK, need: null });
  const upgrades: KitItem[] = [];
  for (const need of BAG_NEEDS) {
    const bucket = bucketOf(need, a.career, a.work);
    if (!bucket || a.owned.includes(need.id) || a.employer.includes(need.id) || a.removed.includes(need.id)) continue;
    const stepFirst = a.career === "experienced" && EXPERIENCED_PICKS.includes(need.id);
    const useOther = Boolean(need.other) && (a.swapped.includes(need.id) !== stepFirst);
    add({ key: need.id, bucket, slug: useOther ? need.other!.slug : need.pick, need });
    if (need.other && !useOther && STEP_UPS.includes(need.id) && (bucket === "first" || bucket === "next") && a.career !== "student" && !a.removed.includes(`${need.id}+`)) {
      upgrades.push({ key: `${need.id}+`, bucket: "later", slug: need.other.slug, need, upgrade: true });
    }
  }
  upgrades.forEach(add);
  const order = KIT_BUCKETS.map((b) => b.id);
  return out.sort((x, y) => order.indexOf(x.bucket) - order.indexOf(y.bucket));
}

/** The planning allowance for one tool, or 0 when we hold no price band for it. */
export const allowanceOf = (slug: string): number => {
  const tier = tierOf(slug);
  return tier ? PLANNING[tier] : 0;
};

/**
 * Which tools the budget covers, buying in order. Tools the employer is asked about are not counted. Once a tool does not
 * fit, cheaper ones further down still can.
 */
export function withinBudget(items: readonly KitItem[], budget: number): ReadonlySet<string> {
  const fits = new Set<string>();
  let spent = 0;
  for (const item of items) {
    if (item.bucket === "ask") continue;
    const cost = allowanceOf(item.slug);
    if (budget > 0 && spent + cost > budget) continue;
    spent += cost;
    fits.add(item.key);
  }
  return fits;
}

export const planningTotal = (items: readonly KitItem[]): number => items.reduce((n, i) => n + allowanceOf(i.slug), 0);

// ------------------------------------------------------------------ the answers in an address, to share or save

const NEED_IDS: readonly string[] = [...BAG_NEEDS.map((n) => n.id), ...BAG_NEEDS.map((n) => `${n.id}+`), "book"];
const list = (v: unknown): readonly string[] => (Array.isArray(v) ? v : typeof v === "string" ? v.split(".") : []).filter((s): s is string => typeof s === "string" && NEED_IDS.includes(s));

/** Anything from an address or from storage, made safe: unknown words fall back to the default, unknown ids are dropped. */
export function readAnswers(raw: Readonly<Record<string, unknown>>): KitAnswers {
  const career = KIT_CAREERS.find((c) => c.id === raw.career)?.id ?? DEFAULT_ANSWERS.career;
  const work = KIT_WORK.find((w) => w.id === raw.work)?.id ?? DEFAULT_ANSWERS.work;
  const money = Math.round(Number(raw.budget));
  const budget = Number.isFinite(money) && money > 0 ? Math.min(money, KIT_BUDGET_MAX) : 0;
  return { career, work, budget, owned: list(raw.owned), employer: list(raw.employer), removed: list(raw.removed), swapped: list(raw.swapped) };
}

export function answersQuery(a: KitAnswers): string {
  const q = new URLSearchParams({ career: a.career, work: a.work, budget: String(a.budget) });
  for (const key of ["owned", "employer", "removed", "swapped"] as const) if (a[key].length) q.set(key, a[key].join("."));
  return q.toString();
}
