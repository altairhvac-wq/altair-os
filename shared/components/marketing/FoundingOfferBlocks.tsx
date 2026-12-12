"use client";

import Link from "next/link";
import { useFoundingOffer, useOfferClock } from "@/shared/components/marketing/FoundingOfferContext";
import { GOLD_SURFACE } from "@/shared/lib/site/bands";
import {
  FOUNDING_OFFER_ANCHOR,
  FOUNDING_OFFER_HREF,
  offerButtonLabel,
  offerCountdown,
  offerLastDay,
  offerLength,
  offerSeatsLeft,
  offerShowsSeatCount,
  offerTerms,
  type FoundingOffer,
} from "@/shared/lib/site/founding-offer";

/**
 * What a visitor sees of the founding offer (shared/lib/site/founding-offer.ts
 * has the why). Every block renders nothing when no offer is open, so a page
 * can place them without asking first.
 *
 * Nothing here moves on its own except the countdown, and the countdown counts
 * to the one real deadline in the database. It never restarts.
 */

type Tone = "dark" | "light";

/**
 * Days, hours and minutes to the deadline. The numbers appear once the page
 * is running in the browser (the server's clock is up to five minutes old);
 * until then the boxes hold their place so nothing shifts.
 */
function Countdown({ offer, tone, size = "small" }: { offer: FoundingOffer; tone: Tone; size?: "small" | "large" }) {
  const now = useOfferClock();
  const left = now === null ? null : offerCountdown(offer, now);
  const parts: [string, number | null][] = [
    ["days", left?.days ?? null],
    ["hrs", left?.hours ?? null],
    ["min", left?.minutes ?? null],
  ];
  const box =
    tone === "dark"
      ? "bg-[#14120e] text-[#f5efe3]"
      : "bg-[#f5efe3] text-[#14120e]";
  const spoken = left ? `${left.days} days, ${left.hours} hours and ${left.minutes} minutes left` : `Ends ${offerLastDay(offer)}`;

  return (
    <span role="timer" aria-label={spoken} className="inline-flex items-center gap-1.5 tabular-nums">
      {parts.map(([label, value]) =>
        size === "large" ? (
          <span key={label} aria-hidden="true" className={`min-w-[3.9rem] rounded-xl px-3 py-2.5 text-center ${box}`}>
            <span className="block text-2xl font-extrabold leading-none">{value === null ? "–" : String(value).padStart(2, "0")}</span>
            <span className="mt-1 block text-[11px] font-semibold opacity-70">{label}</span>
          </span>
        ) : (
          <span key={label} aria-hidden="true" className={`rounded-lg px-2 py-1 text-[13px] font-bold ${box}`}>
            {value === null ? "–" : String(value).padStart(2, "0")}
            <span className="ml-1 text-[11px] font-medium opacity-70">{label}</span>
          </span>
        ),
      )}
    </span>
  );
}

/** "9 of 25 founding seats taken", with a bar, once enough are really taken; before that, only how many there are. */
function Seats({ offer, tone }: { offer: FoundingOffer; tone: Tone }) {
  const muted = tone === "dark" ? "text-[#d6ccba]" : "text-[#57534e]";
  if (!offerShowsSeatCount(offer)) {
    return <p className={`text-[13px] ${muted}`}>Limited to the first {offer.seatsTotal} companies.</p>;
  }
  const percent = Math.round((offer.seatsTaken / offer.seatsTotal) * 100);
  const left = offerSeatsLeft(offer);
  return (
    <div>
      <div className={`flex items-baseline justify-between gap-3 text-[13px] ${muted}`}>
        <span>
          <strong className={tone === "dark" ? "font-semibold text-[#fff9ea]" : "font-semibold text-[#14120e]"}>
            {offer.seatsTaken} of {offer.seatsTotal}
          </strong>{" "}
          founding seats taken
        </span>
        <span>
          {left} {left === 1 ? "seat" : "seats"} left
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={offer.seatsTotal}
        aria-valuenow={offer.seatsTaken}
        aria-label={`${offer.seatsTaken} of ${offer.seatsTotal} founding seats taken`}
        className={`mt-2 h-2 overflow-hidden rounded-full ${tone === "dark" ? "bg-[rgba(245,239,227,0.14)]" : "bg-[#e7ddc8]"}`}
      >
        <div className="h-full rounded-full bg-[#c2a05a]" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/**
 * One line across the top of a page's first screen: the offer, the time left,
 * and where the terms are. `className` is the width and the space around it,
 * which differ by page (the home page's is the default).
 */
export function FoundingOfferRibbon({ className = "mb-7 max-w-7xl" }: { className?: string }) {
  const offer = useFoundingOffer();
  if (!offer) return null;
  return (
    <aside
      aria-label="Founding offer"
      className={`mx-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-2xl px-4 py-2.5 text-center text-sm font-medium ${GOLD_SURFACE} ${className}`}
    >
      <p>
        <strong className="font-extrabold">Founding shops:</strong> the first {offer.seatsTotal} get {offerLength(offer)} free, no card. Ends{" "}
        {offerLastDay(offer)}.
      </p>
      <Countdown offer={offer} tone="dark" />
      <Link
        href={FOUNDING_OFFER_HREF}
        data-track="offer-ribbon-terms"
        className="font-bold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14120e]"
      >
        See the offer
      </Link>
    </aside>
  );
}

/**
 * The offer as one strip above the pricing page's headline (owner, 2026-12-12:
 * the full panel sat between the headline and the plans, 261px tall, and
 * pushed the prices, the thing everyone came for, off a laptop's first
 * screen). One line of what you get, the countdown, the button; the terms
 * fold under it. Keeps the #founding-offer anchor other pages link to.
 */
export function FoundingOfferStrip({ standardTrialDays, trialUsers, className = "" }: { standardTrialDays: number; trialUsers: number; className?: string }) {
  const offer = useFoundingOffer();
  if (!offer) return null;
  const terms = offerTerms(offer, { standardTrialDays, trialUsers });
  return (
    <section id={FOUNDING_OFFER_ANCHOR} aria-labelledby="founding-offer-heading" className={`mx-auto max-w-5xl scroll-mt-28 rounded-2xl px-4 py-3 sm:px-5 ${GOLD_SURFACE} ${className}`}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-6">
        <div className="min-w-0 flex-1">
          <h2 id="founding-offer-heading" className="text-[15px] font-extrabold leading-snug sm:text-base">
            Founding shops: your first {offerLength(offer)} are free.
          </h2>
          <p className="mt-0.5 hidden text-[13px] leading-snug text-[#3d2f12] sm:block sm:text-sm">
            Every feature, up to {trialUsers} users, no credit card. Limited to the first {offer.seatsTotal} companies, until {offerLastDay(offer)}.
            {offerShowsSeatCount(offer) ? ` ${offerSeatsLeft(offer)} of ${offer.seatsTotal} seats left.` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Countdown offer={offer} tone="dark" />
          <Link
            href="/signup"
            data-cta="offer-panel"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#14120e] px-5 py-2.5 text-sm font-bold text-[#fff9ea] shadow-[0_12px_26px_-14px_rgba(20,18,14,0.9)] ring-1 ring-inset ring-[#e3c57f]/40 transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-[#2a2620] active:translate-y-0 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14120e]/60"
          >
            {offerButtonLabel(offer)}
          </Link>
        </div>
      </div>
      <details className="mt-2 border-t border-[#7a5b1e]/25 pt-2">
        <summary className="cursor-pointer text-[13px] font-semibold text-[#3d2f12] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14120e]/50">
          The terms, in plain words
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-[#3d2f12]">
          {terms.map((term) => (
            <li key={term}>{term}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}

/**
 * The offer in full: what you get, the time and seats left, the button, and
 * the terms a careful owner asks about, in plain words. The pricing page used
 * it until 2026-12-12 (FoundingOfferStrip replaced it there).
 */
export function FoundingOfferPanel({ standardTrialDays, trialUsers }: { standardTrialDays: number; trialUsers: number }) {
  const offer = useFoundingOffer();
  if (!offer) return null;
  const terms = offerTerms(offer, { standardTrialDays, trialUsers });
  return (
    <section
      id={FOUNDING_OFFER_ANCHOR}
      aria-labelledby="founding-offer-heading"
      className="mx-auto mt-8 max-w-5xl scroll-mt-28 rounded-2xl bg-[#14120e] p-5 text-[#f5efe3] shadow-[0_30px_70px_-40px_rgba(0,0,0,0.8)] sm:p-7"
    >
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#c2a05a]">Founding shops · until {offerLastDay(offer)}</p>
          <h2 id="founding-offer-heading" className="mt-2 text-[1.5rem] font-bold leading-tight text-[#fff9ea] sm:text-[1.75rem]">
            Your first {offerLength(offer)} are free.
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#d6ccba]">
            Every feature, up to {trialUsers} users, no credit card. After that you pick a plan below or you stop. Nothing is charged on its own.
          </p>
          <div className="mt-4 max-w-md">
            <Seats offer={offer} tone="dark" />
          </div>
        </div>
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-stretch">
          <Countdown offer={offer} tone="light" size="large" />
          <Link
            href="/signup"
            data-cta="offer-panel"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#a4823a] px-6 py-3.5 text-[15px] font-bold text-[#080907] transition-colors hover:bg-[#c2a05a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d9ac] focus-visible:ring-offset-2 focus-visible:ring-offset-[#14120e]"
          >
            {offerButtonLabel(offer)}
          </Link>
        </div>
      </div>
      <details className="mt-5 border-t border-[rgba(245,239,227,0.14)] pt-4">
        <summary className="cursor-pointer text-sm font-semibold text-[#e8d9ac] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]">
          The terms, in plain words
        </summary>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#d6ccba]">
          {terms.map((term) => (
            <li key={term}>{term}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}

/** A short version for a page that already has its own button: the sign-up form, the home page's closing band. */
export function FoundingOfferNote({ tone = "light", className = "", compact = false }: { tone?: Tone; className?: string; compact?: boolean }) {
  const offer = useFoundingOffer();
  if (!offer) return null;
  // On the sign-up form the note must not push the first box down the screen: two lines, no paragraph.
  if (compact) {
    return (
      <aside aria-label="Founding offer" className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border border-[#e0cfa3] bg-[#fbf3df] px-3.5 py-2.5 text-left text-[#14120e] ${className}`}>
        <p className="text-[13px] font-semibold leading-snug">
          Founding shops: {offerLength(offer)} free.{" "}
          <Link href={FOUNDING_OFFER_HREF} className="font-medium text-[#77591B] underline underline-offset-4">
            The terms
          </Link>
        </p>
        <Countdown offer={offer} tone="dark" />
      </aside>
    );
  }
  const card =
    tone === "dark"
      ? "border-[rgba(194,160,90,0.4)] bg-[rgba(164,130,58,0.14)] text-[#f5efe3]"
      : "border-[#e0cfa3] bg-[#fbf3df] text-[#14120e]";
  return (
    <aside aria-label="Founding offer" className={`rounded-xl border p-4 text-left ${card} ${className}`}>
      <p className="text-sm font-semibold">
        Founding shops: your first {offerLength(offer)} are free.
      </p>
      <p className={`mt-1 text-[13px] leading-relaxed ${tone === "dark" ? "text-[#d6ccba]" : "text-[#57534e]"}`}>
        For the first {offer.seatsTotal} companies that sign up by {offerLastDay(offer)}. No credit card, and nothing is charged on its own.{" "}
        <Link href={FOUNDING_OFFER_HREF} className="font-semibold underline underline-offset-4">
          The terms
        </Link>
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Countdown offer={offer} tone={tone === "dark" ? "light" : "dark"} />
        {offerShowsSeatCount(offer) ? (
          <span className={`text-[13px] ${tone === "dark" ? "text-[#d6ccba]" : "text-[#57534e]"}`}>
            {offerSeatsLeft(offer)} of {offer.seatsTotal} seats left
          </span>
        ) : null}
      </div>
    </aside>
  );
}
