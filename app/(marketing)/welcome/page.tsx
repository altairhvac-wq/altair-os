import type { Metadata } from "next";
import { getFoundingOffer } from "@/lib/offers/founding-offer";
import { HomeLandingPage } from "@/shared/components/homepage/HomeLandingPage";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import {
  buildPublicSocialMetadata,
  PUBLIC_SITE_DESCRIPTION,
  PUBLIC_SITE_NAME,
  PUBLIC_SITE_ORIGIN,
  PUBLIC_SITE_TITLE,
} from "@/shared/lib/site/public-site";
import { VIDEO_PAGE_PATH, buildCommercialVideoStructuredData } from "@/shared/lib/site/commercial-video";
import { buildProductTourStructuredData } from "@/shared/lib/site/product-tour-video";
import {
  buildOrganizationStructuredData,
  buildSoftwareApplicationStructuredData,
} from "@/shared/lib/site/structured-data";

export const metadata: Metadata = {
  // `absolute` opts the logged-out homepage out of the root "%s · Altair Operating System"
  // template — this title already leads with the product name.
  title: {
    absolute: PUBLIC_SITE_TITLE,
  },
  description: PUBLIC_SITE_DESCRIPTION,
  // This page is served at `/` (middleware rewrite), so its canonical and
  // og:url are the root, not /welcome.
  ...buildPublicSocialMetadata({ path: "/" }),
};

/**
 * Rebuilt in the background at most every five minutes, so the sign-up offer
 * this page reads (migration 228) appears, counts its seats and goes away
 * without a deploy. Stated here, not left to the fetch inside
 * getFoundingOffer: a build with no Supabase settings makes no fetch, and the
 * page would then be built once and never refreshed.
 */
export const revalidate = 300;

/**
 * Internal route rendered for logged-out visitors at `/` via middleware rewrite.
 * Signed-in users who reach /welcome directly are sent to the dashboard by the
 * middleware, so this page reads no cookies and prerenders as static HTML:
 * one request to Supabase fewer per visit, and a cacheable response.
 *
 * The one thing it reads is the open sign-up offer (migration 228), with the
 * public key and no cookies, kept for five minutes: the page is still served
 * from the cache and is rebuilt in the background at most that often.
 */
export default async function WelcomePage() {
  const offer = await getFoundingOffer();

  return (
    <>
      {/* Organization + SoftwareApplication/Offer, read from the same plan
          catalog and site constants the visible page renders. */}
      <JsonLdScript data={buildOrganizationStructuredData()} />
      <JsonLdScript data={buildSoftwareApplicationStructuredData()} />
      {/* The product tour in the hero; this page is its watch page. */}
      <JsonLdScript
        data={buildProductTourStructuredData({
          origin: PUBLIC_SITE_ORIGIN,
          pageUrl: `${PUBLIC_SITE_ORIGIN}/`,
          publisherName: PUBLIC_SITE_NAME,
        })}
      />
      {/* The one-job commercial; its watch page is /how-it-works. */}
      <JsonLdScript
        data={buildCommercialVideoStructuredData({
          origin: PUBLIC_SITE_ORIGIN,
          pageUrl: `${PUBLIC_SITE_ORIGIN}${VIDEO_PAGE_PATH}`,
          publisherName: PUBLIC_SITE_NAME,
        })}
      />
      <HomeLandingPage offer={offer} />
    </>
  );
}
