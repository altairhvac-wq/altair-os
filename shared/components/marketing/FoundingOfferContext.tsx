"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { offerButtonLabel, offerIsOpen, offerLength, parseFoundingOffer, type FoundingOffer } from "@/shared/lib/site/founding-offer";

/**
 * The open founding offer, handed down from the page that read it on the
 * server (the home page, the pricing page, the sign-up page).
 *
 * ============ THE OTHER PAGES ============
 * They do not read the offer, and they stay built once. But the header is the
 * same on every page, and a visitor who saw "Claim 6 Months Free" on the home
 * page should not see "14-Day Free Trial" in the same header one click later.
 * So a page that read the offer leaves it in this tab's session storage, and
 * a page with no provider takes it from there. Someone who lands straight on
 * an inner page has seen no offer and gets that page's own words; the sign-up
 * page then tells them what they really get. Nothing is fetched for this.
 *
 * The clock: an offer with a deadline has to stop on the page at the deadline,
 * not at the next refresh. `useOfferClock` ticks a few times a minute; when
 * the deadline passes with the page open, `useFoundingOffer` starts returning
 * null and the countdown, the panel and the button labels all go back.
 */
const OfferContext = createContext<FoundingOffer | null | undefined>(undefined);

/** This tab only, gone when it closes. Holds one row in the shape signup_offer_status() returns. */
const SEEN_OFFER_KEY = "altair:founding-offer";

export function FoundingOfferProvider({ offer, children }: { offer: FoundingOffer | null; children: ReactNode }) {
  useEffect(() => {
    try {
      if (offer) {
        window.sessionStorage.setItem(
          SEEN_OFFER_KEY,
          JSON.stringify({ offer_key: offer.key, free_months: offer.freeMonths, seats_total: offer.seatsTotal, seats_taken: offer.seatsTaken, ends_at: offer.endsAt }),
        );
      } else {
        // A page that read "no offer" is newer news than whatever this tab saw before.
        window.sessionStorage.removeItem(SEEN_OFFER_KEY);
      }
    } catch {
      // Storage can be blocked; the other pages then keep their own words.
    }
  }, [offer]);
  return <OfferContext.Provider value={offer}>{children}</OfferContext.Provider>;
}

const noSubscription = () => () => {};

function readSeenOffer(): string | null {
  try {
    return window.sessionStorage.getItem(SEEN_OFFER_KEY);
  } catch {
    return null;
  }
}

/** The offer this tab was shown on an earlier page, or null. Null on the server and for the first paint. */
function useSeenOffer(): FoundingOffer | null {
  const raw = useSyncExternalStore(noSubscription, readSeenOffer, () => null);
  return useMemo(() => {
    if (!raw) return null;
    try {
      return parseFoundingOffer(JSON.parse(raw));
    } catch {
      return null;
    }
  }, [raw]);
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
