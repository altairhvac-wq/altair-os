import type { Metadata } from "next";
import { PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { Suspense } from "react";
import { getPublicNetworkInvitePreview } from "@/lib/database/queries/network-invites";
import { getFoundingOffer } from "@/lib/offers/founding-offer";
import { SignUpForm } from "@/shared/components/auth/SignUpForm";
import { offerLastDay, offerLength } from "@/shared/lib/site/founding-offer";

type SignUpPageProps = {
  searchParams: Promise<{ invite?: string }>;
};

const DESCRIPTION =
  "Start your free 14-day trial of Altair Operating System. No credit card needed. Run customers, jobs, dispatch, estimates, invoices and payments in one place.";

// Not a fixed object: while the founding offer is open, the search result and a sent link say the
// offer and its last day, the same as the form under them (2026-12-27).
export async function generateMetadata(): Promise<Metadata> {
  const offer = await getFoundingOffer();
  const description = offer
    ? `Founding shops get ${offerLength(offer)} free on Altair Operating System by ${offerLastDay(offer)}. No credit card needed. Jobs, dispatch, estimates, invoices and payments in one place.`
    : DESCRIPTION;
  return {
    title: "Create your account",
    description,
    // The picture a sent link shows; this page had none (2026-12-12).
    ...buildPublicSocialMetadata({ path: "/signup", title: "Create your Altair Operating System account", description }),
    // One address for the trial page: affiliate and campaign links add query
    // strings, and each variant would otherwise compete as a duplicate.
    alternates: { canonical: `${PUBLIC_SITE_ORIGIN}/signup` },
  };
}

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const params = await searchParams;
  const inviteToken = params.invite?.trim() || null;
  const invitePreview = inviteToken
    ? await getPublicNetworkInvitePreview(inviteToken)
    : null;
  // Read fresh on every view: someone about to create an account sees the
  // seats as they are now. An invited teammate joins a company that already
  // exists, so the offer is not theirs to be shown.
  const offer = inviteToken ? null : await getFoundingOffer({ fresh: true });

  return (
    <Suspense fallback={null}>
      <SignUpForm inviteToken={inviteToken} invitePreview={invitePreview} offer={offer} />
    </Suspense>
  );
}
