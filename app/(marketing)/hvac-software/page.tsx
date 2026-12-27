import type { Metadata } from "next";
import { getFoundingOffer } from "@/lib/offers/founding-offer";
import Link from "next/link";
import { CommercialVideoPlayer } from "@/shared/components/marketing/CommercialVideoPlayer";
import { JobJourney } from "@/shared/components/marketing/demos/JobJourney";
import { SoftwareLandingPage } from "@/shared/components/marketing/software/SoftwareLandingPage";
import { softwarePageMetadata } from "@/shared/components/marketing/software/software-page-metadata";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { VIDEO_PAGE_PATH } from "@/shared/lib/site/commercial-video";
import { NEXT_STEPS } from "@/shared/lib/site/next-steps";
import { SOFTWARE_PAGE_CONTENT } from "@/shared/lib/site/software-pages";
import {
  buildFaqPageStructuredData,
  buildSoftwareApplicationStructuredData,
} from "@/shared/lib/site/structured-data";

const CONTENT = SOFTWARE_PAGE_CONTENT["/hvac-software"];

// Not a fixed object: while the founding offer is open the description says the offer, not the 14-day trial.
export async function generateMetadata(): Promise<Metadata> {
  return softwarePageMetadata(CONTENT.path, await getFoundingOffer());
}

// The founding offer on this page comes from the database, so the page is rebuilt at most every
// five minutes (the same as the home and pricing pages). Stated here because a build with no
// database settings makes no request, and the page would then never refresh.
export const revalidate = 300;

/**
 * HVAC business software: the overview. One job through the five stops of
 * the product with the sample-company screens, the 2:27 film of the same
 * job, then the shared software-page sections. The FAQPage JSON-LD is built
 * from the questions the page renders.
 */
export default async function HvacSoftwarePage() {
  const offer = await getFoundingOffer();
  return (
    <>
      <JsonLdScript data={buildSoftwareApplicationStructuredData(offer)} />
      <JsonLdScript data={buildFaqPageStructuredData(CONTENT.faq, offer)} />
      <SoftwareLandingPage
        offer={offer}
        content={CONTENT}
        demo={<JobJourney />}
        nextSteps={NEXT_STEPS.businessSoftware}
        afterDemo={
          <section aria-labelledby="landing-video-heading" className="px-5 pb-4 pt-6 sm:px-8">
            <div className="mx-auto max-w-4xl">
              <p className="text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c2a05a]">See it run</p>
              <h2
                id="landing-video-heading"
                className="mt-3 text-center text-[1.4rem] font-semibold tracking-tight text-[#fff9ea] sm:text-[1.8rem]"
              >
                The same job on film, from first call to paid
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-center text-sm text-[#c9bfae]">
                2 minutes 27 seconds, with sound.
              </p>
              <div className="mt-6">
                <CommercialVideoPlayer />
              </div>
              <p className="mt-3 text-center text-xs text-[#8e826f]">
                <Link
                  href={VIDEO_PAGE_PATH}
                  className="font-semibold text-[#c2a05a] underline-offset-4 hover:text-[#e8d9ac] hover:underline"
                >
                  Read the full transcript
                </Link>
              </p>
            </div>
          </section>
        }
      />
    </>
  );
}
