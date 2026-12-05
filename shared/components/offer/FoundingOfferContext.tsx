"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { offerButtonLabel, offerIsOpen, offerLength, type FoundingOffer } from "@/shared/lib/site/founding-offer";

/**
 * The open founding offer, handed down from the page that read it on the
 * server. A page without the provider has no offer, so the shared header and
 * buttons say what they always said there.
 *
 * The clock: an offer with a deadline has to stop on the page at the deadline,
 * not at the next refresh. `useOfferClock` ticks a few times a minute; when
 * the deadline passes with the page open, `useFoundingOffer` starts returning
 * null and the countdown, the panel and the button labels all go back.
 */
const OfferContext = createContext<FoundingOffer | null>(null);

export function FoundingOfferProvider({ offer, children }: { offer: FoundingOffer | null; children: ReactNode }) {
  return <OfferContext.Provider value={offer}>{children}</OfferContext.Provider>;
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
  const offer = useContext(OfferContext);
  const now = useOfferClock();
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
