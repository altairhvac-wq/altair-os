import type { Metadata } from "next";
import { getFoundingOffer } from "@/lib/offers/founding-offer";
import { PricingPageView } from "@/shared/components/pricing/PricingPageView";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { PRICING_FACTS } from "@/shared/lib/pricing/plan-calculator";
import { PRICING_FAQ, PRICING_META, PRICING_PATH } from "@/shared/lib/pricing/pricing-page";
import { offerSearchWords } from "@/shared/lib/site/founding-offer";
import { buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import {
  buildFaqPageStructuredData,
  buildSoftwareApplicationStructuredData,
} from "@/shared/lib/site/structured-data";

// Not a fixed object: while the founding offer is open the description says the offer and its last
// day, not the standard trial (2026-12-27: the search result said "14-day free trial" over a page
// whose button said "Claim 6 Months Free").
export async function generateMetadata(): Promise<Metadata> {
  const description = offerSearchWords(PRICING_META.description, await getFoundingOffer(), PRICING_FACTS.trialDays);
  return {
    title: PRICING_META.title,
    description,
    ...buildPublicSocialMetadata({
      path: PRICING_PATH,
      title: `${PRICING_META.title} · Altair Operating System`,
      description,
    }),
  };
}

/**
 * Rebuilt in the background at most every five minutes, so the sign-up offer
 * this page reads (migration 228) appears, counts its seats and goes away
 * without a deploy. Stated here, not left to the fetch inside
 * getFoundingOffer: a build with no Supabase settings makes no fetch, and the
 * page would then be built once and never refreshed.
 */
export const revalidate = 300;

export default async function PricingPage() {
  // The open sign-up offer, if any: read with the public key, kept five minutes (migration 228).
  const offer = await getFoundingOffer();

  return (
    <>
      {/* The same SoftwareApplication/Offer block as the homepage, from the
          catalog this page renders, and the pricing FAQ the page shows (the
          same list feeds both): structured data only describes what is on
          the page. */}
      <JsonLdScript data={buildSoftwareApplicationStructuredData(offer)} />
      <JsonLdScript data={buildFaqPageStructuredData(PRICING_FAQ, offer)} />
      <PricingPageView offer={offer} />
    </>
  );
}
