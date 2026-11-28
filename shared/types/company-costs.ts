/**
 * Company costs (Platform > Company costs, migration 225): what it costs to
 * run Altair Operating System itself. Platform admins only.
 *
 * This module is pure: the fixed lists, the limits and the input checks the
 * Server Actions and the panel share. Nothing here reads a database.
 */

export const COMPANY_COSTS_PATH = "/platform/costs";
export const COMPANY_COSTS_EXPORT_PATH = "/api/platform/company-costs/export";
export const COMPANY_COSTS_RECEIPT_PATH = "/api/platform/company-costs/receipt";

/** The fixed category list (owner-approved 2026-11-28), in display order. */
export const COMPANY_COST_CATEGORIES = [
  { key: "hosting", label: "Hosting" },
  { key: "database", label: "Database" },
  { key: "ai_services", label: "AI services" },
  { key: "email_texting", label: "Email and texting" },
  { key: "video_creative", label: "Video and creative" },
  { key: "software", label: "Software" },
  { key: "marketing_ads", label: "Marketing and ads" },
  { key: "domains", label: "Domains" },
  { key: "contractors", label: "Contractors" },
  { key: "legal_accounting", label: "Legal and accounting" },
  { key: "equipment", label: "Equipment" },
  { key: "other", label: "Other" },
] as const;

export type CompanyCostCategory = (typeof COMPANY_COST_CATEGORIES)[number]["key"];

const CATEGORY_LABELS = new Map<string, string>(
  COMPANY_COST_CATEGORIES.map((entry) => [entry.key, entry.label]),
);

export function isCompanyCostCategory(value: unknown): value is CompanyCostCategory {
  return typeof value === "string" && CATEGORY_LABELS.has(value);
}

export function companyCostCategoryLabel(value: string): string {
  return CATEGORY_LABELS.get(value) ?? "Other";
}

/** "Does it repeat?" */
export const COMPANY_COST_REPEATS = [
  { key: "once", label: "One time" },
  { key: "monthly", label: "Every month" },
  { key: "yearly", label: "Every year" },
] as const;

export type CompanyCostRepeat = (typeof COMPANY_COST_REPEATS)[number]["key"];
export type CompanyCostCadence = Exclude<CompanyCostRepeat, "once">;

export function isCompanyCostRepeat(value: unknown): value is CompanyCostRepeat {
  return value === "once" || value === "monthly" || value === "yearly";
}

/** The page's period switch, and the CSV's. */
export const COMPANY_COST_PERIODS = [
  { key: "month", label: "This month" },
  { key: "quarter", label: "Last 3 months" },
  { key: "year", label: "This year" },
] as const;

export type CompanyCostPeriod = (typeof COMPANY_COST_PERIODS)[number]["key"];

export function resolveCompanyCostPeriod(value: unknown): CompanyCostPeriod {
  return value === "quarter" || value === "year" ? value : "month";
}

export const COMPANY_COST_LIMITS = {
  /** $1,000,000.00, the database's ceiling too. */
  maxAmountCents: 100_000_000,
  paidTo: { min: 1, max: 80 },
  note: { max: 500 },
  /** The earliest date a cost may carry (the database's floor too). */
  earliestDate: "2020-01-01",
  /** Rows on one page of the list. */
  pageSize: 20,
  /** Rows one CSV may hold. A year of costs is a few hundred. */
  maxExportRows: 5_000,
  /** Repeating bills the page and the daily fill read. */
  maxBills: 500,
  /** Names offered under "Paid to". */
  suggestions: 8,
} as const;

/** Receipt files: the same types and size as expense receipts. */
export const COMPANY_COST_RECEIPT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export const COMPANY_COST_RECEIPT_MAX_BYTES = 10 * 1024 * 1024;

export function isCompanyCostReceiptMimeType(value: unknown): boolean {
  return (
    typeof value === "string" &&
    (COMPANY_COST_RECEIPT_MIME_TYPES as readonly string[]).includes(value.toLowerCase())
  );
}

/**
 * Dollars typed into the Amount box, as whole cents.
 *
 * Accepts "99", "99.5", "99.50", "$1,299.00" and " 12 ". Refuses anything
 * else: more than two decimals, a minus sign, letters, zero, and anything
 * over $1,000,000. Returns null when refused; the caller says why.
 */
export function parseAmountToCents(raw: unknown): number | null {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return null;
    raw = String(raw);
  }
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().replace(/^\$/, "").replace(/,/g, "").trim();
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const whole = Number.parseInt(match[1], 10);
  const fraction = match[2] ? Number.parseInt(match[2].padEnd(2, "0"), 10) : 0;
  const cents = whole * 100 + fraction;
  if (!Number.isSafeInteger(cents) || cents < 1 || cents > COMPANY_COST_LIMITS.maxAmountCents) return null;
  return cents;
}

/** "$1,299.00"; negative values get a leading minus ("-$12.40"). */
export function formatUsdCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const value = Math.abs(cents) / 100;
  return `${sign}$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Collapses whitespace and trims; empty becomes null. */
export function cleanCostText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim().slice(0, max);
  return text === "" ? null : text;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real calendar date written YYYY-MM-DD, or null. */
export function parseIsoDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = ISO_DATE.exec(value.trim());
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (month < 1 || month > 12 || day < 1) return null;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > last) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/** The shape the panel sends to create or change a cost. */
export type CompanyCostInput = {
  amount: string;
  paidTo: string;
  category: string;
  paidOn: string;
  repeats: string;
  note?: string;
};

export type ValidCompanyCostInput = {
  amountCents: number;
  paidTo: string;
  category: CompanyCostCategory;
  paidOn: string;
  repeats: CompanyCostRepeat;
  note: string | null;
};

/**
 * Checks everything the panel sends. `today` is the founder's today
 * (YYYY-MM-DD): a cost cannot be dated after it, because it records money
 * already paid; a repeating bill's later months are added on their own.
 */
export function validateCompanyCostInput(
  input: Partial<CompanyCostInput> | null | undefined,
  today: string,
): { value: ValidCompanyCostInput } | { error: string } {
  const amountCents = parseAmountToCents(input?.amount);
  if (amountCents == null) {
    return { error: "Enter an amount in dollars, like 20 or 49.99 (up to $1,000,000)." };
  }
  const paidTo = cleanCostText(input?.paidTo, COMPANY_COST_LIMITS.paidTo.max);
  if (!paidTo) return { error: "Who did you pay? Enter a name, like Vercel." };
  if (!isCompanyCostCategory(input?.category)) return { error: "Choose a category." };
  const paidOn = parseIsoDate(input?.paidOn);
  if (!paidOn) return { error: "Choose the date you paid." };
  if (paidOn < COMPANY_COST_LIMITS.earliestDate) return { error: "Choose a date in 2020 or later." };
  if (paidOn > today) return { error: "The date paid can't be in the future." };
  if (!isCompanyCostRepeat(input?.repeats)) return { error: "Choose whether it repeats." };
  const note = cleanCostText(input?.note ?? "", COMPANY_COST_LIMITS.note.max);
  return {
    value: { amountCents, paidTo, category: input.category as CompanyCostCategory, paidOn, repeats: input.repeats as CompanyCostRepeat, note },
  };
}

/** A receipt the browser has already uploaded through a signed upload URL. */
export type CompanyCostReceiptInput = {
  path: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
};
