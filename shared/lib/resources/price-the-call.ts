/**
 * Price the Call: the pure math behind /price-the-call, the owners' pricing
 * game.
 *
 * No React, no imports: the verifier (`scripts/verify-price-the-call.mjs`)
 * drives this module with a worked example, so the numbers the page shows are
 * the numbers the test proves.
 *
 * ============ THE MODEL ============
 * It is the labor rate model (shared/lib/resources/labor-rate.ts) with the
 * owner's own pay counted as a cost, and with "billable" meaning time spent on
 * calls: driving to them, working them and fetching their parts. Shop time,
 * meetings and waiting for the next call are paid but belong to no call.
 *
 *   tech cost a week       = wage x 40 x (1 + burden)
 *   shop + owner a week    = (shop costs + owner pay a month) x 12 / 52 / techs
 *   call hours a week      = call hours a day x 5
 *   cost per call hour     = (tech cost + shop + owner a week) / call hours a week
 *
 *   cost of a call         = call hours x cost per call hour + parts + extras
 *   profit                 = price - card fee (3% of price) - cost of the call
 *   price that hits target = cost of the call / (1 - card fee - target)
 *
 * ============ WHAT IT NEVER DOES ============
 * It never shows or implies another shop's price. Every
 * number comes from the visitor's own costs and the visitor's own target
 * (the owner's rule: methods, not prices).
 */

export type ShopNumbers = {
  /** Technicians who run calls (the owner too, if they still do). */
  techs: number;
  /** Average technician wage, dollars per hour, before taxes. */
  wage: number;
  /** Hours of an 8-hour paid day spent on calls: driving to them and working them. */
  callHoursPerDay: number;
  /** Everything except tech wages and the owner's pay, dollars a month. */
  shopCostsPerMonth: number;
  /** What the owner pays themselves (or should), dollars a month. */
  ownerPayPerMonth: number;
};

export type ShopField = keyof ShopNumbers;

export const SHOP_DEFAULTS: ShopNumbers = {
  techs: 2,
  wage: 28,
  callHoursPerDay: 6,
  shopCostsPerMonth: 9000,
  ownerPayPerMonth: 6000,
};

/** Bounds and step for each answer; anything outside is clamped. */
export const SHOP_LIMITS: Record<ShopField, { min: number; max: number; step: number }> = {
  techs: { min: 1, max: 100, step: 1 },
  wage: { min: 10, max: 150, step: 1 },
  callHoursPerDay: { min: 1, max: 8, step: 0.5 },
  shopCostsPerMonth: { min: 0, max: 2_000_000, step: 500 },
  ownerPayPerMonth: { min: 0, max: 200_000, step: 500 },
};

/** Payroll taxes, workers' comp and insurance on top of the wage. */
export const BURDEN = 0.25;
/** Share of the price the card processor keeps. */
export const CARD_FEE = 0.03;
export const PAID_HOURS_PER_DAY = 8;
export const DAYS_PER_WEEK = 5;
const PAID_HOURS_PER_WEEK = PAID_HOURS_PER_DAY * DAYS_PER_WEEK;
const WEEKS_PER_YEAR = 52;
const MONTHS_PER_YEAR = 12;
/** "Once a week per tech" for a year, allowing two weeks off. */
export const CALL_WEEKS_PER_YEAR = 50;
/** Flat on-call pay for an after-hours call. */
export const ON_CALL_PAY = 50;
/** Overtime is time and a half: the extra half on top of the loaded wage. */
export const OVERTIME_PREMIUM = 0.5;
/** About 1 in 12 jobs like it come back for a free return trip of an hour. */
export const CALLBACK_SHARE = 1 / 12;
export const CALLBACK_HOURS = 1;

export const TARGET_OPTIONS = [0.1, 0.15, 0.2, 0.25, 0.3] as const;
export const DEFAULT_TARGET = 0.2;
export const MAX_PRICE = 100_000;

/** Every cost a call can carry. `forgot` on a call names one of them. */
export type CostKey = "drive" | "site" | "run" | "wait" | "helper" | "part" | "callback" | "overtime" | "oncall";

export type ServiceCall = {
  readonly id: string;
  readonly name: string;
  readonly when: string;
  readonly who: string;
  readonly quote: string;
  readonly found: string;
  readonly time: readonly { readonly key: CostKey; readonly label: string; readonly hours: number }[];
  readonly part: { readonly cost: number; readonly name: string } | null;
  readonly callback?: boolean;
  readonly overtime?: boolean;
  /** The cost most owners leave out of this call's price. */
  readonly forgot: CostKey;
  readonly tip: string;
  /** The item's name when the price goes into a price book. */
  readonly priceBookName: string;
};

/** The five calls everyone plays, in order. */
export const CALLS: readonly ServiceCall[] = [
  {
    id: "capacitor",
    name: "Capacitor in July",
    when: "Tuesday, July 15 · 2:15 PM",
    who: "Linda, homeowner",
    quote: "The outside unit is humming but the fan isn't spinning, and it's 84 in the house. Can you come today?",
    found: "Weak 45/5 µF dual run capacitor. Replaced, amps checked.",
    time: [
      { key: "drive", label: "Drive there", hours: 0.5 },
      { key: "site", label: "On site", hours: 25 / 60 },
    ],
    part: { cost: 14, name: "45/5 µF dual run capacitor" },
    forgot: "drive",
    tip: "The fix took 25 minutes. Getting there took 30 more. Price only the time in the yard and the drive is free.",
    priceBookName: "Replace dual run capacitor",
  },
  {
    id: "contactor",
    name: "Pitted contactor",
    when: "Friday, July 25 · 4:40 PM",
    who: "Marcus, homeowner",
    quote: "The AC quit this afternoon. Breaker's fine, the thermostat says cooling, and nothing's running outside.",
    found: "Pitted 40 A contactor. Replaced, system run and checked.",
    time: [
      { key: "drive", label: "Drive there", hours: 0.5 },
      { key: "site", label: "On site", hours: 0.5 },
    ],
    part: { cost: 24, name: "40 A two-pole contactor" },
    callback: true,
    forgot: "callback",
    tip: "About 1 in 12 jobs like this come back, and nobody pays for the second trip. Spread over every contactor job, it's part of the cost of this one.",
    priceBookName: "Replace condenser contactor",
  },
  {
    id: "blower-motor",
    name: "Blower motor",
    when: "Thursday, January 8 · 9:40 AM",
    who: "Dana, homeowner",
    quote: "The furnace runs, I can hear it light, but hardly any air comes out of the vents.",
    found: "Seized 1/2 hp blower motor. Not on the truck.",
    time: [
      { key: "drive", label: "Drive there", hours: 0.5 },
      { key: "site", label: "On site", hours: 1.75 },
      { key: "run", label: "Supply-house run", hours: 0.75 },
    ],
    part: { cost: 285, name: "1/2 hp blower motor and capacitor" },
    forgot: "run",
    tip: "The motor wasn't on the truck. 45 minutes to the counter and back is time on this call, even though nobody was working on the furnace.",
    priceBookName: "Replace blower motor (1/2 hp)",
  },
  {
    id: "night-no-heat",
    name: "2 AM no heat",
    when: "Saturday, January 17 · 2:05 AM",
    who: "Priya, homeowner",
    quote: "I'm so sorry to call this late. There's no heat and the baby's room is at 58.",
    found: "Dirty flame sensor. Cleaned and tested over three cycles.",
    time: [
      { key: "drive", label: "Drive there", hours: 0.75 },
      { key: "site", label: "On site", hours: 0.6 },
    ],
    part: null,
    overtime: true,
    forgot: "overtime",
    tip: "After hours the tech earns time and a half, plus the on-call pay you promised. The fix is small, but the call costs more.",
    priceBookName: "After-hours no-heat call, flame sensor cleaned",
  },
  {
    id: "tune-up",
    name: "Spring tune-up",
    when: "Wednesday, April 9 · 10:00 AM",
    who: "Ken, homeowner",
    quote: "I got your postcard. Can someone come check the AC before summer?",
    found: "Full tune-up: coil rinsed, electrical checked, charge checked, filter replaced.",
    time: [
      { key: "drive", label: "Drive there", hours: 0.5 },
      { key: "site", label: "On site", hours: 1.25 },
    ],
    part: { cost: 9, name: "Filter and coil cleaner" },
    forgot: "site",
    tip: "A tune-up takes as long as a repair, so it fills a slot in the day. Many shops price tune-ups low on purpose to win repairs and agreements. That can be a smart choice, as long as you know what it costs.",
    priceBookName: "AC tune-up",
  },
];

/** One extra call a day, picked by date from this list. */
export const DAILY_CALLS: readonly ServiceCall[] = [
  {
    id: "frozen-coil",
    name: "Frozen coil",
    when: "Saturday, June 21 · 11:00 AM",
    who: "Tom, homeowner",
    quote: "There's ice all over the pipes by the furnace and the air's barely cool.",
    found: "Filter packed solid. Coil iced over. Thawed, new filter, airflow checked.",
    time: [
      { key: "drive", label: "Drive there", hours: 0.5 },
      { key: "site", label: "On site", hours: 0.75 },
      { key: "wait", label: "Waiting for the coil to thaw", hours: 1 },
    ],
    part: { cost: 12, name: "Pleated filter" },
    forgot: "wait",
    tip: "Nobody can check the charge on a frozen coil. The hour of waiting for it to thaw is paid time on this call.",
    priceBookName: "Frozen coil: thaw, filter, airflow check",
  },
  {
    id: "heat-exchanger",
    name: "Cracked heat exchanger",
    when: "Monday, December 1 · 8:30 AM",
    who: "Rosa, homeowner",
    quote: "The furnace smells funny when it starts, and the carbon monoxide alarm chirped last night.",
    found: "Cracked heat exchanger. Furnace shut off and tagged. Replacement quoted.",
    time: [
      { key: "drive", label: "Drive there", hours: 0.5 },
      { key: "site", label: "On site", hours: 1 },
    ],
    part: null,
    forgot: "site",
    tip: "This call ends in a quote, not a repair. The diagnostic fee is the only thing that pays for the hour and a half, whether or not they buy the furnace.",
    priceBookName: "Furnace safety diagnostic",
  },
  {
    id: "rooftop-fan",
    name: "Restaurant no-cool",
    when: "Friday, July 11 · 12:15 PM",
    who: "Dev, restaurant owner",
    quote: "Kitchen's at 95 in the middle of lunch. The unit on the roof is running but it's blowing warm.",
    found: "Condenser fan motor failed on the rooftop unit. Replaced on the roof.",
    time: [
      { key: "drive", label: "Drive there", hours: 0.75 },
      { key: "site", label: "On site", hours: 1.5 },
      { key: "helper", label: "Second tech on the roof", hours: 1.5 },
    ],
    part: { cost: 165, name: "Condenser fan motor" },
    forgot: "helper",
    tip: "Two people on a roof is the safe way to do it. The second tech's time is part of this call.",
    priceBookName: "Replace condenser fan motor, rooftop unit",
  },
  {
    id: "condensate",
    name: "Water in the ceiling",
    when: "Wednesday, August 6 · 3:30 PM",
    who: "Janet, homeowner",
    quote: "There's a water stain spreading on the ceiling under the attic unit.",
    found: "Clogged condensate drain. Cleared, flushed, float switch tested.",
    time: [
      { key: "drive", label: "Drive there", hours: 0.5 },
      { key: "site", label: "On site", hours: 0.75 },
    ],
    part: { cost: 6, name: "Drain tablets and flush" },
    callback: true,
    forgot: "callback",
    tip: "Drains that clog once tend to clog again. The free trip back is part of the cost of the first visit.",
    priceBookName: "Clear condensate drain",
  },
  {
    id: "thermostat",
    name: "Customer's thermostat",
    when: "Tuesday, October 14 · 1:00 PM",
    who: "Alex, homeowner",
    quote: "I bought a smart thermostat online. Can you put it in? There's no C wire.",
    found: "Thermostat installed with a common-wire adapter. Set up and tested.",
    time: [
      { key: "drive", label: "Drive there", hours: 0.5 },
      { key: "site", label: "On site", hours: 1 },
    ],
    part: null,
    forgot: "part",
    tip: "With no part to mark up, the labor has to carry the whole call. The adapter and the setup take as long as most repairs.",
    priceBookName: "Install customer-supplied thermostat",
  },
  {
    id: "sunday-igniter",
    name: "Sunday igniter",
    when: "Sunday, November 30 · 3:00 PM",
    who: "Bill, homeowner",
    quote: "The furnace clicks and tries but never lights. We've got family here for the weekend.",
    found: "Cracked hot surface igniter. Replaced, three cycles checked.",
    time: [
      { key: "drive", label: "Drive there", hours: 0.5 },
      { key: "site", label: "On site", hours: 0.6 },
    ],
    part: { cost: 38, name: "Hot surface igniter" },
    overtime: true,
    forgot: "overtime",
    tip: "A Sunday call is paid at time and a half, plus on-call pay. Weekend prices that match weekday prices give that difference away.",
    priceBookName: "Replace furnace igniter, weekend",
  },
  {
    id: "leak-search",
    name: "Low on refrigerant",
    when: "Monday, July 28 · 10:00 AM",
    who: "Carmen, homeowner",
    quote: "Another company added refrigerant last summer and it's blowing warm again.",
    found: "Leak found at a flare fitting. Repaired, evacuated, 3 lb R-410A charged.",
    time: [
      { key: "drive", label: "Drive there", hours: 0.5 },
      { key: "site", label: "On site, finding the leak", hours: 2 },
    ],
    part: { cost: 105, name: "3 lb R-410A and a flare fitting" },
    forgot: "site",
    tip: "Finding the leak is most of the job. Price the refrigerant alone and the two hours of searching are free.",
    priceBookName: "Leak search, repair and recharge",
  },
];

function finite(value: unknown, fallback: number): number {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : fallback;
}

export function clampField(field: ShopField, value: unknown): number {
  const { min, max, step } = SHOP_LIMITS[field];
  const n = Math.min(max, Math.max(min, finite(value, SHOP_DEFAULTS[field])));
  // Keep to the step (whole techs, half hours) without float noise.
  return step >= 1 ? Math.round(n) : Math.round(n / step) * step;
}

/** A shop from anything (saved state, a typed field): every field clamped, defaults for the rest. */
export function sanitizeShop(input: unknown): ShopNumbers {
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  return {
    techs: clampField("techs", src.techs),
    wage: clampField("wage", src.wage),
    callHoursPerDay: clampField("callHoursPerDay", src.callHoursPerDay),
    shopCostsPerMonth: clampField("shopCostsPerMonth", src.shopCostsPerMonth),
    ownerPayPerMonth: clampField("ownerPayPerMonth", src.ownerPayPerMonth),
  };
}

export function sanitizeTarget(value: unknown): number {
  const n = finite(value, DEFAULT_TARGET);
  return TARGET_OPTIONS.find((t) => Math.abs(t - n) < 0.0001) ?? DEFAULT_TARGET;
}

export function sanitizePrice(value: unknown): number | null {
  const n = Math.round(finite(value, 0));
  return n > 0 ? Math.min(n, MAX_PRICE) : null;
}

export type CallHourCost = {
  /** What one hour on a call carries, part by part. */
  readonly parts: readonly { readonly key: "techPay" | "burden" | "shop" | "owner"; readonly label: string; readonly perHour: number }[];
  readonly total: number;
  /** Paid hours behind each call hour (8 paid / 6 on calls = 1.33). */
  readonly paidHoursPerCallHour: number;
};

export function callHourCost(shop: ShopNumbers): CallHourCost {
  const s = sanitizeShop(shop);
  const callHoursPerWeek = s.callHoursPerDay * DAYS_PER_WEEK;
  const perTechPerHour = (monthly: number) => (monthly * MONTHS_PER_YEAR) / WEEKS_PER_YEAR / s.techs / callHoursPerWeek;
  const parts = [
    { key: "techPay" as const, label: "Tech pay", perHour: (s.wage * PAID_HOURS_PER_WEEK) / callHoursPerWeek },
    { key: "burden" as const, label: "Payroll taxes and insurance", perHour: (s.wage * BURDEN * PAID_HOURS_PER_WEEK) / callHoursPerWeek },
    { key: "shop" as const, label: "Shop costs", perHour: perTechPerHour(s.shopCostsPerMonth) },
    { key: "owner" as const, label: "Your pay", perHour: perTechPerHour(s.ownerPayPerMonth) },
  ];
  return {
    parts,
    total: parts.reduce((sum, p) => sum + p.perHour, 0),
    paidHoursPerCallHour: PAID_HOURS_PER_DAY / s.callHoursPerDay,
  };
}

export type CostLine = { readonly key: CostKey; readonly label: string; readonly hours?: number; readonly amount: number };

export type CallCost = {
  readonly lines: readonly CostLine[];
  /** Hours the call takes, all of them. */
  readonly hours: number;
  readonly perHour: number;
  /** Cost of the call before the card fee. */
  readonly total: number;
};

export function costOfCall(call: ServiceCall, shop: ShopNumbers): CallCost {
  const s = sanitizeShop(shop);
  const perHour = callHourCost(s).total;
  const lines: CostLine[] = [];
  let hours = 0;
  for (const t of call.time) {
    hours += t.hours;
    lines.push({ key: t.key, label: t.label, hours: t.hours, amount: t.hours * perHour });
  }
  if (call.part && call.part.cost > 0) lines.push({ key: "part", label: call.part.name, amount: call.part.cost });
  if (call.callback) {
    lines.push({ key: "callback", label: "Callbacks: 1 in 12 come back for a free hour", hours: CALLBACK_HOURS * CALLBACK_SHARE, amount: CALLBACK_HOURS * CALLBACK_SHARE * perHour });
  }
  if (call.overtime) {
    lines.push({ key: "overtime", label: "Overtime: the extra half on every hour", hours, amount: OVERTIME_PREMIUM * s.wage * (1 + BURDEN) * hours });
    lines.push({ key: "oncall", label: "On-call pay", amount: ON_CALL_PAY });
  }
  return { lines, hours, perHour, total: lines.reduce((sum, l) => sum + l.amount, 0) };
}

/** The whole-dollar price that leaves `target` profit after the card fee; null if no price can. */
export function priceForTarget(cost: number, target: number): number | null {
  const keep = 1 - CARD_FEE - target;
  if (!(keep > 0) || !Number.isFinite(cost)) return null;
  return Math.ceil(cost / keep - 1e-9);
}

export type Verdict = "loss" | "even" | "short" | "target";

export type PriceResult = {
  readonly price: number;
  readonly cardFee: number;
  readonly cost: number;
  readonly profit: number;
  /** Profit as a share of the price. */
  readonly margin: number;
  readonly verdict: Verdict;
  /** 3 = hit the target, 2 = 10% or more, 1 = broke even, 0 = lost money. */
  readonly stars: 0 | 1 | 2 | 3;
  readonly targetPrice: number | null;
  /** Profit a year if each tech ran this call once a week. */
  readonly perYear: number;
  /** Profit a year short of the target price's, never below zero. */
  readonly shortPerYear: number;
};

export function callsPerYear(shop: ShopNumbers): number {
  return sanitizeShop(shop).techs * CALL_WEEKS_PER_YEAR;
}

export function judgePrice(call: ServiceCall, shop: ShopNumbers, price: number, target: number): PriceResult | null {
  const p = sanitizePrice(price);
  if (p === null) return null;
  const t = sanitizeTarget(target);
  const { total: cost } = costOfCall(call, shop);
  const cardFee = p * CARD_FEE;
  const profit = p - cardFee - cost;
  const margin = profit / p;
  const stars = margin >= t - 1e-9 ? 3 : margin >= 0.1 ? 2 : margin >= 0 ? 1 : 0;
  const verdict: Verdict = stars === 3 ? "target" : stars === 2 ? "short" : stars === 1 ? "even" : "loss";
  const targetPrice = priceForTarget(cost, t);
  const n = callsPerYear(shop);
  const targetProfit = targetPrice === null ? profit : targetPrice * (1 - CARD_FEE) - cost;
  return { price: p, cardFee, cost, profit, margin, verdict, stars, targetPrice, perYear: profit * n, shortPerYear: Math.max(0, targetProfit - profit) * n };
}

export type Scorecard = {
  readonly results: readonly { readonly call: ServiceCall; readonly result: PriceResult | null }[];
  readonly hitTarget: number;
  readonly stars: number;
  /** Money a year left short of the target, if each tech ran each call once a week. */
  readonly shortPerYear: number;
};

export function scorecard(calls: readonly ServiceCall[], shop: ShopNumbers, prices: Readonly<Record<string, number | undefined>>, target: number): Scorecard {
  const results = calls.map((call) => ({ call, result: judgePrice(call, shop, prices[call.id] ?? 0, target) }));
  return {
    results,
    hitTarget: results.filter((r) => r.result?.stars === 3).length,
    stars: results.reduce((sum, r) => sum + (r.result?.stars ?? 0), 0),
    shortPerYear: results.reduce((sum, r) => sum + (r.result?.shortPerYear ?? 0), 0),
  };
}

/** The day's extra call: the same one all day, in the visitor's own time zone. */
export function dailyCall(date: Date): ServiceCall {
  const dayNumber = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return DAILY_CALLS[((dayNumber % DAILY_CALLS.length) + DAILY_CALLS.length) % DAILY_CALLS.length]!;
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * The priced calls as a CSV the Altair price book import reads ("Other file
 * or spreadsheet": Name, Description, Price, Cost, Category). Cost is the
 * call's full cost at the visitor's own numbers, card fee not included.
 */
export function priceBookCsv(calls: readonly ServiceCall[], shop: ShopNumbers, prices: Readonly<Record<string, number | undefined>>): string {
  const rows = [["Name", "Description", "Price", "Cost", "Category"]];
  for (const call of calls) {
    const price = sanitizePrice(prices[call.id] ?? 0);
    if (price === null) continue;
    const { total, hours } = costOfCall(call, shop);
    const description = `${call.found} About ${Math.round(hours * 60)} minutes on the call${call.part ? `, ${call.part.name}` : ""}.`;
    rows.push([call.priceBookName, description, price.toFixed(2), total.toFixed(2), "Service calls"]);
  }
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
