import type { Metadata } from "next";
import { getFoundingOffer } from "@/lib/offers/founding-offer";
import { EstimateDemo } from "@/shared/components/marketing/demos/EstimateDemo";
import { SoftwareLandingPage } from "@/shared/components/marketing/software/SoftwareLandingPage";
import { softwarePageMetadata } from "@/shared/components/marketing/software/software-page-metadata";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { NEXT_STEPS } from "@/shared/lib/site/next-steps";
import { SOFTWARE_PAGE_CONTENT } from "@/shared/lib/site/software-pages";
import {
  buildFaqPageStructuredData,
  buildSoftwareApplicationStructuredData,
} from "@/shared/lib/site/structured-data";

const CONTENT = SOFTWARE_PAGE_CONTENT["/hvac-estimating-software"];

// Not a fixed object: while the founding offer is open the description says the offer, not the 14-day trial.
export async function generateMetadata(): Promise<Metadata> {
  return softwarePageMetadata(CONTENT.path, await getFoundingOffer());
}

// The founding offer on this page comes from the database, so the page is rebuilt at most every
// five minutes (the same as the home and pricing pages). Stated here because a build with no
// database settings makes no request, and the page would then never refresh.
export const revalidate = 300;

/**
 * HVAC estimating software. The demo prices a repair with the Labor Cost
 * Workspace's flat-rate builder and runs the product's own approval
 * (printed name, drawn signature, authorization); the FAQPage JSON-LD is
 * built from the questions the page renders.
 */
export default async function HvacEstimatingSoftwarePage() {
  const offer = await getFoundingOffer();
  return (
    <>
      <JsonLdScript data={buildSoftwareApplicationStructuredData(offer)} />
      <JsonLdScript data={buildFaqPageStructuredData(CONTENT.faq, offer)} />
      <SoftwareLandingPage offer={offer} content={CONTENT} demo={<EstimateDemo />} nextSteps={NEXT_STEPS.estimatingSoftware} />
    </>
  );
}
