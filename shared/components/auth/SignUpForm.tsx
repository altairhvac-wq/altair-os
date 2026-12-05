"use client";

import { Suspense, useActionState, useEffect, useState } from "react";
import {
  signupAnalyticsFields,
  trackSignupStarted,
} from "@/shared/lib/analytics/client";
import { useSearchParams } from "next/navigation";
import { BrowserTimeZoneField } from "./BrowserTimeZoneField";
import { NextRedirectField } from "./NextRedirectField";
import {
  signupAction,
  type AuthActionState,
} from "@/app/actions/auth";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/constants";
import { sanitizeNextPath } from "@/lib/auth/redirects";
import {
  AuthField,
  AuthInput,
  AuthMessage,
  AuthShell,
  AuthSubmitButton,
  AuthLink,
} from "./AuthShell";
import { TradeSelectField } from "./TradeSelectField";
import { TurnstileField } from "./TurnstileField";
import { isCaptchaConfigured } from "@/shared/lib/auth/captcha";
import type { PublicNetworkInvitePreview } from "@/shared/types/network-invite";
import { FoundingOfferNote } from "@/shared/components/marketing/FoundingOfferBlocks";
import { FoundingOfferProvider } from "@/shared/components/marketing/FoundingOfferContext";
import { CALL_FORM_HREF } from "@/shared/lib/site/call-request";
import { offerLength, type FoundingOffer } from "@/shared/lib/site/founding-offer";

const initialState: AuthActionState = {};

type SignUpFormProps = {
  inviteToken?: string | null;
  invitePreview?: PublicNetworkInvitePreview | null;
  /** The open sign-up offer, read fresh by the page; null when there is none or for an invited teammate. */
  offer?: FoundingOffer | null;
};

export function SignUpForm({
  inviteToken,
  invitePreview,
  offer = null,
}: SignUpFormProps) {
  const searchParams = useSearchParams();
  const setupInviteFlow = sanitizeNextPath(searchParams.get("next")) === "/setup";
  const [state, formAction, pending] = useActionState(signupAction, initialState);
  // Controlled on purpose: React resets an uncontrolled form after every
  // action, including one that returned an error, which emptied all five
  // fields the moment anything went wrong. State keeps what was typed.
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [trade, setTrade] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  // First-party analytics: the visitor id and first-touch attribution travel
  // with the signup so the server can credit the right campaign. Read after
  // mount (they live in localStorage); empty when tracking is not allowed.
  const [analytics, setAnalytics] = useState({ visitorId: "", sessionId: "", attribution: "" });
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser storage once after mount
    setAnalytics(signupAnalyticsFields());
  }, []);
  const captchaPending = isCaptchaConfigured && !captchaToken;
  const isValidInvite = invitePreview?.state === "valid";
  const defaultCompanyName =
    isValidInvite && invitePreview?.invitedCompanyName
      ? invitePreview.invitedCompanyName
      : undefined;
  const defaultEmail =
    isValidInvite && invitePreview?.invitedEmail
      ? invitePreview.invitedEmail
      : undefined;
  const defaultFullName =
    isValidInvite && invitePreview?.invitedContactName
      ? invitePreview.invitedContactName
      : undefined;

  return (
    <AuthShell
      title={
        isValidInvite && invitePreview?.sourceCompanyName
          ? `Join Altair with ${invitePreview.sourceCompanyName}`
          : setupInviteFlow
            ? "Join your team on Altair"
            : "Create your account"
      }
      description={
        isValidInvite
          ? "You were invited to join Altair and connect as a trusted network partner."
          : setupInviteFlow
            ? "Create your login with the email address your invitation was sent to. You'll accept the invite right after."
            : offer && !isValidInvite
              ? `Free for ${offerLength(offer)} as a founding shop, no credit card needed, cancel anytime. Set up your service business in minutes.`
              : "Free for 14 days, no credit card needed, cancel anytime. Set up your service business in minutes."
      }
      footer={
        <p>
          Already have an account?{" "}
          <AuthLink href={setupInviteFlow ? "/login?next=/setup" : "/login"}>
            Sign in
          </AuthLink>
        </p>
      }
    >
      <form
        action={formAction}
        className="space-y-5"
        onFocusCapture={trackSignupStarted}
      >
        <input type="hidden" name="analyticsVisitorId" value={analytics.visitorId} />
        <input type="hidden" name="analyticsSessionId" value={analytics.sessionId} />
        <input type="hidden" name="analyticsAttribution" value={analytics.attribution} />
        <BrowserTimeZoneField />
        <Suspense fallback={null}>
          <NextRedirectField />
        </Suspense>
        {inviteToken ? (
          <input type="hidden" name="inviteToken" value={inviteToken} />
        ) : null}
        {offer && !isValidInvite && !setupInviteFlow ? (
          <FoundingOfferProvider offer={offer}>
            <FoundingOfferNote compact />
          </FoundingOfferProvider>
        ) : null}
        {state.error ? <AuthMessage tone="error">{state.error}</AuthMessage> : null}
        {state.success ? (
          <AuthMessage tone="success">{state.success}</AuthMessage>
        ) : null}

        {invitePreview && invitePreview.state !== "valid" ? (
          <AuthMessage tone="error">
            {invitePreview.state === "expired"
              ? "This invitation has expired. Ask your partner to send a new invite."
              : invitePreview.state === "accepted"
                ? "This invitation has already been used."
                : "This invitation link is invalid."}
          </AuthMessage>
        ) : null}

        {isValidInvite && invitePreview?.personalMessage ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Message from {invitePreview.sourceCompanyName}
            </p>
            <p className="mt-2 whitespace-pre-wrap">{invitePreview.personalMessage}</p>
          </div>
        ) : null}

        <AuthField label="Full name" id="fullName">
          <AuthInput
            id="fullName"
            name="fullName"
            type="text"
            autoComplete="name"
            placeholder="Jordan Smith"
            value={fullName || defaultFullName || ""}
            onChange={(event) => setFullName(event.target.value)}
            required
          />
        </AuthField>

        {/*
          Never `required` in the browser. A founder names their workspace; a
          person joining one has nothing to name, and the server knows which
          is which (an open invite for the email makes it optional). A
          browser-level requirement would force every invitee who typed
          /signup on their own to invent a company before being told they
          already have one.
        */}
        <AuthField
          label={setupInviteFlow ? "Company name (optional)" : "Company name"}
          id="companyName"
          hint={
            setupInviteFlow
              ? "Leave this blank. Sign up with the email your invitation was sent to and you'll accept it after confirming your account."
              : "Joining a company that invited you? Leave this blank."
          }
        >
          <AuthInput
            id="companyName"
            name="companyName"
            type="text"
            autoComplete="organization"
            placeholder="Smith HVAC & Plumbing"
            value={companyName || defaultCompanyName || ""}
            onChange={(event) => setCompanyName(event.target.value)}
          />
        </AuthField>

        {!setupInviteFlow ? (
          <TradeSelectField
            disabled={pending}
            required={false}
            value={trade}
            onChange={setTrade}
          />
        ) : null}

        <AuthField
          label="Work email"
          id="email"
          hint={
            defaultEmail
              ? "This email is locked to your invitation and cannot be changed."
              : undefined
          }
        >
          <AuthInput
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={defaultEmail || email}
            onChange={(event) => setEmail(event.target.value)}
            readOnly={Boolean(defaultEmail)}
            required
          />
        </AuthField>

        <AuthField
          label="Password"
          id="password"
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        >
          <AuthInput
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a secure password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={MIN_PASSWORD_LENGTH}
            required
          />
        </AuthField>

        <TurnstileField
          action="signup"
          resetSignal={state}
          onTokenChange={setCaptchaToken}
        />

        <div className="pt-1">
          <AuthSubmitButton pending={pending} disabled={captchaPending}>
            {state.needsEmailConfirmation ? "Account created" : "Create account"}
          </AuthSubmitButton>
          <p className="mt-3 text-center text-xs leading-relaxed text-stone-500">
            By creating an account you agree to the{" "}
            <AuthLink href="/terms">Terms of Service</AuthLink> and{" "}
            <AuthLink href="/privacy">Privacy Policy</AuthLink>.
          </p>
          {!isValidInvite && !setupInviteFlow ? (
            <p className="mt-3 text-center text-xs leading-relaxed text-stone-500">
              Rather talk to a person first?{" "}
              <AuthLink href={CALL_FORM_HREF}>Request a 10-minute call</AuthLink>
            </p>
          ) : null}
        </div>
      </form>
    </AuthShell>
  );
}
