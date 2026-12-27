import type { Metadata } from "next";
import { searchPublicListings } from "@/lib/directory/listings";
import { getFoundingOffer } from "@/lib/offers/founding-offer";
import { FrontDoor } from "@/shared/components/homepage/FrontDoor";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { buildOrganizationStructuredData } from "@/shared/lib/site/structured-data";

const TITLE = "Altair Operating System · HVAC Training, Tools and Shop Software";
const DESCRIPTION =
  "Free HVAC lessons, a troubleshooting simulator, field tools and a tool buying guide, free calculators for shop owners, and the software that runs an HVAC shop. Built by an HVAC tech.";

export const metadata: Metadata = {
  // `absolute` opts the home page out of the root "%s · Altair Operating System" template: this title already leads
  // with the name.
  title: { absolute: TITLE },
  description: DESCRIPTION,
  // This page is served at `/` (middleware rewrite), so its canonical and og:url are the root, not /welcome.
  ...buildPublicSocialMetadata({ path: "/", title: TITLE, description: DESCRIPTION }),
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
 * Internal route rendered for logged-out visitors at `/` via middleware rewrite. Signed-in users who reach /welcome
 * directly are sent to the dashboard by the middleware, so this page reads no cookies and prerenders as static HTML.
 *
 * Since 2026-12-25 this is the front door for everyone in HVAC (shared/components/homepage/FrontDoor.tsx). The
 * software's sales page, which used to be here, is /software.
 *
 * It reads two things, neither with a cookie: the open sign-up offer (migration 228) and how many businesses the
 * public directory lists. Both are kept for five minutes: the page is still served from the cache and is rebuilt in
 * the background at most that often. If the directory cannot be read, the page says nothing about its size.
 */
export default async function WelcomePage() {
  const [offer, directory] = await Promise.all([getFoundingOffer(), searchPublicListings({ trade: null, state: null, place: null, subOnly: false, page: 1 }, 1)]);

  return (
    <>
      <JsonLdScript data={buildOrganizationStructuredData()} />
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: PUBLIC_SITE_NAME,
          url: PUBLIC_SITE_ORIGIN,
          description: DESCRIPTION,
        }}
      />
      <FrontDoor offer={offer} directoryCount={directory.available ? directory.total : null} />
    </>
  );
}
