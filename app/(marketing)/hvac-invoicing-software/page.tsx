import type { Metadata } from "next";
import { getFoundingOffer } from "@/lib/offers/founding-offer";
import { InvoiceDemo } from "@/shared/components/marketing/demos/InvoiceDemo";
import { SoftwareLandingPage } from "@/shared/components/marketing/software/SoftwareLandingPage";
import { softwarePageMetadata } from "@/shared/components/marketing/software/software-page-metadata";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { NEXT_STEPS } from "@/shared/lib/site/next-steps";
import { SOFTWARE_PAGE_CONTENT } from "@/shared/lib/site/software-pages";
import { PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import {
  buildFaqPageStructuredData,
  buildSoftwareApplicationStructuredData,
} from "@/shared/lib/site/structured-data";

const CONTENT = SOFTWARE_PAGE_CONTENT["/hvac-invoicing-software"];

// Not a fixed object: while the founding offer is open the description says the offer, not the 14-day trial.
export async function generateMetadata(): Promise<Metadata> {
  return softwarePageMetadata(CONTENT.path, await getFoundingOffer());
}

// The founding offer on this page comes from the database, so the page is rebuilt at most every
// five minutes (the same as the home and pricing pages). Stated here because a build with no
// database settings makes no request, and the page would then never refresh.
export const revalidate = 300;

/**
 * HVAC invoicing software: the site's most-searched non-brand page. A
 * hands-on invoicing demo built from the Invoice Builder's parts, the
 * workflow with real sample-company screens, the feature breakdown and an
 * FAQ whose FAQPage JSON-LD is built from the same list the page renders.
 */
export default async function HvacInvoicingSoftwarePage() {
  const offer = await getFoundingOffer();
  return (
    <>
      <JsonLdScript data={buildSoftwareApplicationStructuredData(offer)} />
      <JsonLdScript data={buildFaqPageStructuredData(CONTENT.faq, offer)} />
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "HVAC software", item: `${PUBLIC_SITE_ORIGIN}/hvac-software` },
            { "@type": "ListItem", position: 2, name: "HVAC invoicing app", item: `${PUBLIC_SITE_ORIGIN}${CONTENT.path}` },
          ],
        }}
      />
      <SoftwareLandingPage offer={offer} content={CONTENT} demo={<InvoiceDemo />} nextSteps={NEXT_STEPS.invoicingSoftware} />
    </>
  );
}
