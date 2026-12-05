import type { Metadata } from "next";
import { PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { Suspense } from "react";
import { getPublicNetworkInvitePreview } from "@/lib/database/queries/network-invites";
import { getFoundingOffer } from "@/lib/offers/founding-offer";
import { SignUpForm } from "@/shared/components/auth/SignUpForm";

type SignUpPageProps = {
  searchParams: Promise<{ invite?: string }>;
};

export const metadata: Metadata = {
  title: "Create your account",
  description:
    "Start your free 14-day trial of Altair Operating System. No credit card needed. Run customers, jobs, dispatch, estimates, invoices and payments in one place.",
  // One address for the trial page: affiliate and campaign links add query
  // strings, and each variant would otherwise compete as a duplicate.
  alternates: { canonical: `${PUBLIC_SITE_ORIGIN}/signup` },
};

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
