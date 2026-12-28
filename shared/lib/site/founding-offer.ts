/**
 * The founding offer (owner, 2026-12-04): "first 25 shops get 6 months free",
 * with a countdown to January and a seat count that fills as companies sign up.
 *
 * ============ EVERY NUMBER HERE COMES FROM THE DATABASE ============
 * The months, the seats, the seats taken and the deadline are read from
 * `signup_offer_status()` (migration 228). Nothing in this file or in the
 * pages types a count: `seatsTaken` is a count of real company rows. The
 * owner asked for the bar to start at 17, then 7; it was built to show the
 * real number instead, because a made-up "seats taken" on a public page is a
 * false claim about customers, and in a small trade it gets checked.
 *
 * ============ WHAT DECIDES WHO GETS IT ============
 * Not the page. `bootstrap_company_for_new_user` counts the seats under a
 * lock and gives the longer trial or the standard one. The page can be a few
 * minutes behind; the sign-up page reads the count fresh on every view.
 *
 * Until migration 228 is run in production there is no offer to read, the
 * reader returns null, and every piece below renders nothing: the site says
 * what it said before.
 */

export type FoundingOffer = {
  readonly key: string;
  readonly freeMonths: number;
  readonly seatsTotal: number;
  readonly seatsTaken: number;
  /** ISO timestamp of the moment the offer stops. */
  readonly endsAt: string;
};

/** Where "See the offer" lands: the panel on the pricing page, with the terms beside it. */
export const FOUNDING_OFFER_ANCHOR = "founding-offer";
export const FOUNDING_OFFER_HREF = `/pricing#${FOUNDING_OFFER_ANCHOR}`;

/** The owner's shop is in Utah; the deadline is a Mountain-time midnight and is written that way. */
const OFFER_TIME_ZONE = "America/Denver";

/**
 * The count of seats taken is shown once this many are really taken. Before
 * that the page says how many seats there are and nothing about how many are
 * gone: "0 of 25" tells a visitor nobody wanted it, and that is the only
 * thing an empty bar can say.
 */
export const OFFER_SEAT_COUNT_FLOOR = 3;

function wholeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

/** One row of `signup_offer_status()`, checked field by field. Anything unexpected is "no offer". */
export function parseFoundingOffer(row: unknown): FoundingOffer | null {
  if (typeof row !== "object" || row === null) return null;
  const r = row as Record<string, unknown>;
  const freeMonths = wholeNumber(r.free_months);
  const seatsTotal = wholeNumber(r.seats_total);
  const seatsTaken = wholeNumber(r.seats_taken);
  const endsAtMs = typeof r.ends_at === "string" ? Date.parse(r.ends_at) : NaN;
  if (typeof r.offer_key !== "string" || !freeMonths || !seatsTotal || seatsTaken === null || !Number.isFinite(endsAtMs)) return null;
  return { key: r.offer_key, freeMonths, seatsTotal, seatsTaken, endsAt: new Date(endsAtMs).toISOString() };
}

export function offerSeatsLeft(offer: FoundingOffer): number {
  return Math.max(0, offer.seatsTotal - offer.seatsTaken);
}

/** Open means: before the deadline and at least one seat left. */
export function offerIsOpen(offer: FoundingOffer | null, nowMs: number): offer is FoundingOffer {
  return offer !== null && nowMs < Date.parse(offer.endsAt) && offerSeatsLeft(offer) > 0;
}

/** Whether the page may say how many seats are taken. See OFFER_SEAT_COUNT_FLOOR. */
export function offerShowsSeatCount(offer: FoundingOffer): boolean {
  return offer.seatsTaken >= OFFER_SEAT_COUNT_FLOOR;
}

/** "December 31": the last full day to sign up, in Mountain time. */
export function offerLastDay(offer: FoundingOffer): string {
  // One minute before the end is still the last day, whatever the hour of the cut-off.
  const lastMoment = new Date(Date.parse(offer.endsAt) - 60_000);
  return new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: OFFER_TIME_ZONE }).format(lastMoment);
}

export type OfferCountdown = { readonly days: number; readonly hours: number; readonly minutes: number };

export function offerCountdown(offer: FoundingOffer, nowMs: number): OfferCountdown {
  const left = Math.max(0, Date.parse(offer.endsAt) - nowMs);
  const minutes = Math.floor(left / 60_000);
  return { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), minutes: minutes % 60 };
}

/** "6 months" / "1 month". */
export function offerLength(offer: FoundingOffer): string {
  return `${offer.freeMonths} ${offer.freeMonths === 1 ? "month" : "months"}`;
}

/**
 * A sentence written for the standard trial, with its length swapped for the
 * offer's while the offer is open: "the 14 days" becomes "the 6 months",
 * "14-day free trial" becomes "6 months free" and "the 14-day trial" becomes
 * "the 6-month free period". With no open offer the sentence comes back as it
 * was written.
 *
 * The questions, the pricing terms and the comparison pages are written once,
 * for the standard trial. This is the only place they are re-worded, and it is
 * used three ways: by the words on the page (`OfferWords`), by the question
 * data search engines read (`buildFaqPageStructuredData`), and by the
 * search-result text below. Before 2026-12-27 only the page used it, so a
 * button said "Claim 6 Months Free" while the search result and the data
 * behind the same page said "14-day free trial".
 *
 * Only pass sentences about OUR trial. A competitor's "14 days" on a
 * comparison page is a fact about them and must never go through this.
 * `days` is the standard trial's length, from the plan catalog.
 */
export function offerWords(text: string, offer: FoundingOffer | null, days: number): string {
  if (!offer) return text;
  const length = offerLength(offer);
  return text
    .replaceAll(`${days}-day free trial`, `${length} free`)
    .replaceAll(`free trial runs ${days} days`, `free period runs ${length}`)
    .replaceAll(`${days}-day trial`, `${offer.freeMonths}-month free period`)
    .replaceAll(`${days} days`, length);
}

/**
 * The same swap for search-result text (a page's description), with the last
 * day added: "14-day free trial" becomes "6 months free by March 31".
 *
 * The date is there because a search engine keeps a result for days after the
 * page changes. When the offer ends the page goes back to its own words within
 * five minutes, but an old result can outlive it, and one that names its last
 * day is still true when it is stale.
 */
export function offerSearchWords(text: string, offer: FoundingOffer | null, days: number): string {
  if (!offer) return text;
  return offerWords(text.replaceAll(`${days}-day free trial`, `${offerLength(offer)} free by ${offerLastDay(offer)}`), offer, days);
}

/**
 * The trial line in the product's structured data: the standard trial, and
 * while the offer is open the offer in full (who, how long, by when).
 */
export function offerTrialNote(offer: FoundingOffer | null, days: number): string {
  const standard = `${days}-day free trial. No credit card required to start.`;
  if (!offer) return standard;
  return `${offerLength(offer)} free for the first ${offer.seatsTotal} companies that sign up by ${offerLastDay(offer)}; after that, a ${days}-day free trial. No credit card required to start.`;
}

/** The trial buttons while the offer is open. */
export function offerButtonLabel(offer: FoundingOffer, size: "full" | "short" | "get" = "full"): string {
  const length = `${offer.freeMonths} ${offer.freeMonths === 1 ? "Month" : "Months"}`;
  // "get" is the top bar's wording in the owner's design.
  return size === "short" ? `${length} Free` : `${size === "get" ? "Get" : "Claim"} ${length} Free`;
}

/**
 * The terms, in the order a careful owner asks them. Shown on the pricing
 * page beside the offer; the same sentences go in the welcome email's spirit.
 * `standardTrialDays` and `trialUsers` come from the plan catalog.
 */
export function offerTerms(offer: FoundingOffer, facts: { standardTrialDays: number; trialUsers: number }): readonly string[] {
  const length = offerLength(offer);
  return [
    `For the first ${offer.seatsTotal} companies that create an account by midnight Mountain time on ${offerLastDay(offer)}.`,
    `Free for ${length} from the day you sign up: every feature and up to ${facts.trialUsers} users.`,
    "No credit card to start, and no contract.",
    `When the ${length} end you pick a plan or you stop. Nothing is charged unless you have added a card and picked a plan yourself.`,
    "Your data is yours: export it from Settings at any time, during the free months and after.",
    `One per company. When the ${offer.seatsTotal} seats are taken or the date passes, the offer is over and new accounts get the ${facts.standardTrialDays}-day free trial.`,
  ];
}
