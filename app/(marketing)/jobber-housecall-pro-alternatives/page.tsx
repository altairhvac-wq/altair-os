import type { Metadata } from "next";
import { getFoundingOffer } from "@/lib/offers/founding-offer";
import { ComparisonPage } from "@/shared/components/marketing/ComparisonPage";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { buildComparisonFaqStructuredData, getComparisonPage } from "@/shared/lib/site/comparison-pages";
import { buildPublicSocialMetadata } from "@/shared/lib/site/public-site";

const PAGE = getComparisonPage("/jobber-housecall-pro-alternatives");

export const metadata: Metadata = {
  title: { absolute: PAGE.metaTitle },
  description: PAGE.metaDescription,
  ...buildPublicSocialMetadata({ path: PAGE.path, title: PAGE.metaTitle, description: PAGE.metaDescription }),
};

// The founding offer comes from the database: rebuilt at most every five minutes, as the pricing page is.
export const revalidate = 300;

/** Competitor comparison; content and sources live in shared/lib/site/comparison-pages.ts. */
export default async function Page() {
  // The open founding offer, if any: our own trial sentences and the question data say it (2026-12-27).
  const offer = await getFoundingOffer();
  return (
    <>
      <JsonLdScript data={buildComparisonFaqStructuredData(PAGE, offer)} />
      <ComparisonPage page={PAGE} offer={offer} />
    </>
  );
}
