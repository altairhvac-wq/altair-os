import type { Metadata } from "next";
import { getFoundingOffer } from "@/lib/offers/founding-offer";
import { getLiveOnboardingInfo } from "@/lib/onboarding/live-onboarding";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { SwitchPage } from "@/shared/components/marketing/switch/SwitchPage";
import { buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { buildFaqPageStructuredData } from "@/shared/lib/site/structured-data";
import { SWITCH_FAQ, SWITCH_PAGE } from "@/shared/lib/site/switch-page";

export const metadata: Metadata = {
  title: { absolute: SWITCH_PAGE.metaTitle },
  description: SWITCH_PAGE.metaDescription,
  ...buildPublicSocialMetadata({
    path: SWITCH_PAGE.path,
    title: SWITCH_PAGE.metaTitle,
    description: SWITCH_PAGE.metaDescription,
  }),
};

// The founding offer comes from the database: rebuilt at most every five minutes, as the home page is.
export const revalidate = 300;

/** Moving from another app; content and sources live in shared/lib/site/switch-page.ts. */
export default async function Page() {
  const offer = await getFoundingOffer();
  return (
    <>
      <JsonLdScript data={buildFaqPageStructuredData(SWITCH_FAQ, offer)} />
      <SwitchPage bookingUrl={getLiveOnboardingInfo().joinUrl} offer={offer} />
    </>
  );
}
