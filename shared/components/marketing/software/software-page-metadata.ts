import type { Metadata } from "next";
import { SAAS_TRIAL_CONFIG } from "@/lib/saas-billing/catalog";
import { offerSearchWords, type FoundingOffer } from "@/shared/lib/site/founding-offer";
import { findLandingPage } from "@/shared/lib/site/landing-pages";
import { buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import type { SoftwarePagePath } from "@/shared/lib/site/internal-links";

/**
 * Title, description, canonical and link preview for one software page.
 * `offer` is the open founding offer the page read: while it is open the
 * description says the offer and its last day in place of the standard trial.
 */
export function softwarePageMetadata(path: SoftwarePagePath, offer: FoundingOffer | null = null): Metadata {
  const page = findLandingPage(path);
  if (!page) return {};
  const description = offerSearchWords(page.description, offer, SAAS_TRIAL_CONFIG.durationDays);
  return {
    title: page.title,
    description,
    ...buildPublicSocialMetadata({
      path: page.path,
      title: `${page.title} · Altair Operating System`,
      description,
    }),
  };
}
