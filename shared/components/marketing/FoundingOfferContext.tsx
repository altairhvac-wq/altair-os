"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { offerButtonLabel, offerIsOpen, offerLength, parseFoundingOffer, type FoundingOffer } from "@/shared/lib/site/founding-offer";

/**
 * The open founding offer, handed down from the page that read it on the
 * server (the home page, the pricing page, the sign-up page).
 *
 * ============ THE OTHER PAGES ============
 * The calculators, the articles, the School and the rest do not read the
 * offer on the server, and they stay built once. But the header is the same
 * on every page, and it should say what a new company really gets.
 *   - A page that read the offer leaves it in this tab's session storage, and
 *     a page with no provider takes it from there.
 *   - A visitor who lands straight on one of those pages has nothing stored.
 *     `FoundingOfferLookup`, mounted once in the shared header, then asks the
 *     same public question the server asks (`signup_offer_status()`, readable
 *     signed out, no visitor data in the request) and stores the answer. It
 *     asks once per tab and again after five minutes. Until the answer is in,
 *     and if the request fails, the page keeps its own 14-day words: a page
 *     must never promise free months because a request failed.
 * Owner, 2026-12-05: "Yes, build it" (the offer on every page while it is
 * open). Before this, a visitor from Google to any page but the home, pricing
 * and sign-up pages never learned the offer existed.
 *
 * The clock: an offer with a deadline has to stop on the page at the deadline,
 * not at the next refresh. `useOfferClock` ticks a few times a minute; when
 * the deadline passes with the page open, `useFoundingOffer` starts returning
 * null and the countdown, the panel and the button labels all go back.
 */
const OfferContext = createContext<FoundingOffer | null | undefined>(undefined);

/** This tab only, gone when it closes. Holds one row in the shape signup_offer_status() returns. */
const SEEN_OFFER_KEY = "altair:founding-offer";
/** When this tab last learned the offer's state (milliseconds), from a page or from the lookup. */
const CHECKED_AT_KEY = "altair:founding-offer-checked";
/** Fired on this window when the stored offer changes, so the header re-reads it. */
const SEEN_OFFER_EVENT = "altair:founding-offer-change";
/** The same five minutes the server-read pages refresh on. */
const RECHECK_MS = 5 * 60_000;
const LOOKUP_TIMEOUT_MS = 4000;

type StoredOfferRow = { offer_key: string; free_months: number; seats_total: number; seats_taken: number; ends_at: string };

function toRow(offer: FoundingOffer): StoredOfferRow {
  return { offer_key: offer.key, free_months: offer.freeMonths, seats_total: offer.seatsTotal, seats_taken: offer.seatsTaken, ends_at: offer.endsAt };
}

/** Stores what this tab now knows (an open offer, or none) and tells the pieces on the page. */
function rememberOffer(offer: FoundingOffer | null): void {
  try {
    if (offer) window.sessionStorage.setItem(SEEN_OFFER_KEY, JSON.stringify(toRow(offer)));
    else window.sessionStorage.removeItem(SEEN_OFFER_KEY);
    window.sessionStorage.setItem(CHECKED_AT_KEY, String(Date.now()));
    window.dispatchEvent(new Event(SEEN_OFFER_EVENT));
  } catch {
    // Storage can be blocked; the other pages then keep their own words.
  }
}

export function FoundingOfferProvider({ offer, children }: { offer: FoundingOffer | null; children: ReactNode }) {
  useEffect(() => {
    // A page that read the offer is the newest news this tab has, "no offer" included.
    rememberOffer(offer);
  }, [offer]);
  return <OfferContext.Provider value={offer}>{children}</OfferContext.Provider>;
}

function subscribeToSeenOffer(onChange: () => void): () => void {
  window.addEventListener(SEEN_OFFER_EVENT, onChange);
  return () => window.removeEventListener(SEEN_OFFER_EVENT, onChange);
}

function readSeenOffer(): string | null {
  try {
    return window.sessionStorage.getItem(SEEN_OFFER_KEY);
  } catch {
    return null;
  }
}

/** The offer this tab was shown on an earlier page, or null. Null on the server and for the first paint. */
function useSeenOffer(): FoundingOffer | null {
  const raw = useSyncExternalStore(subscribeToSeenOffer, readSeenOffer, () => null);
  return useMemo(() => {
    if (!raw) return null;
    try {
      return parseFoundingOffer(JSON.parse(raw));
    } catch {
      return null;
    }
  }, [raw]);
}

let lookupRunning = false;

/**
 * Mounted once, in the shared header. On a page that did not read the offer
 * itself, asks whether one is open and stores the answer for this tab. Renders
 * nothing. See "THE OTHER PAGES" at the top of this file.
 */
export function FoundingOfferLookup() {
  const fromPage = useContext(OfferContext);
  useEffect(() => {
    if (fromPage !== undefined || lookupRunning) return;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) return;
    try {
      const checkedAt = Number(window.sessionStorage.getItem(CHECKED_AT_KEY));
      if (Number.isFinite(checkedAt) && checkedAt > 0 && Date.now() - checkedAt < RECHECK_MS) return;
    } catch {
      // No storage, nowhere to keep the answer: leave the page's own words.
      return;
    }

    lookupRunning = true;
    fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/signup_offer_status`, {
      method: "GET",
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
      cache: "no-store",
    })
      .then(async (response) => {
        // A failed read is not "no offer": keep what the tab had and ask again on the next page.
        if (!response.ok) return;
        const body: unknown = await response.json();
        const offer = parseFoundingOffer(Array.isArray(body) ? body[0] : body);
        rememberOffer(offer && offerIsOpen(offer, Date.now()) ? offer : null);
      })
      .catch(() => {})
      .finally(() => {
        lookupRunning = false;
      });
  }, [fromPage]);
  return null;
}

const TICK_MS = 15_000;

function subscribeToClock(onTick: () => void): () => void {
  const id = window.setInterval(onTick, TICK_MS);
  return () => window.clearInterval(id);
}

/** The time now, to the tick. Null on the server and for the first paint, so the HTML matches. */
export function useOfferClock(): number | null {
  return useSyncExternalStore(
    subscribeToClock,
    () => Math.floor(Date.now() / TICK_MS) * TICK_MS,
    () => null,
  );
}

/** The offer while it is open; null once its deadline has passed on this visitor's clock. */
export function useFoundingOffer(): FoundingOffer | null {
  const fromPage = useContext(OfferContext);
  const seen = useSeenOffer();
  const now = useOfferClock();
  // A page that read the offer decides; a page that did not uses what this tab saw.
  const offer = fromPage === undefined ? seen : fromPage;
  if (offer === null) return null;
  // Before the clock has ticked, trust the server, which checked a moment ago.
  if (now === null) return offer;
  return offerIsOpen(offer, now) ? offer : null;
}

/**
 * The words on a trial button: the offer's while it is open, otherwise the
 * button's own ("Start Your 14-Day Free Trial").
 */
export function TrialButtonLabel({ children, size = "full" }: { children: ReactNode; size?: "full" | "short" }) {
  const offer = useFoundingOffer();
  return <>{offer ? offerButtonLabel(offer, size) : children}</>;
}

/** How long it is free: the offer's "6 months" while it is open, otherwise the page's own "14 days". */
export function FreeLength({ children }: { children: ReactNode }) {
  const offer = useFoundingOffer();
  return <>{offer ? offerLength(offer) : children}</>;
}

/** Shows its children only while the offer is open (`when="open"`) or only while it is not. */
export function OfferSwitch({ when, children }: { when: "open" | "closed"; children: ReactNode }) {
  const offer = useFoundingOffer();
  return (offer !== null) === (when === "open") ? <>{children}</> : null;
}

/**
 * A sentence written for the standard trial, with its length swapped for the
 * offer's while the offer is open: "the 14 days" becomes "the 6 months" and
 * "14-day free trial" becomes "6 months free". The questions and the pricing
 * terms are written once, for the standard trial (they also feed the page's
 * structured data); without this a visitor read "Claim 6 Months Free" on the
 * button and "when the 14 days are up" in the answer under it (2026-12-05).
 * `days` is the standard trial's length, from the plan catalog.
 */
export function OfferWords({ text, days }: { text: string; days: number }) {
  const offer = useFoundingOffer();
  if (!offer) return <>{text}</>;
  const length = offerLength(offer);
  return (
    <>
      {text
        .replaceAll(`${days}-day free trial`, `${length} free`)
        .replaceAll(`free trial runs ${days} days`, `free period runs ${length}`)
        .replaceAll(`${days} days`, length)}
    </>
  );
}
