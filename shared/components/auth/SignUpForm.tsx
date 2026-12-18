"use client";

import { Suspense, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import {
  signupAnalyticsFields,
  trackEngagement,
  trackSignupStarted,
} from "@/shared/lib/analytics/client";
import { SIGNUP_FORM_PREFIX } from "@/shared/lib/analytics/engagement";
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
  AuthHeroPanel,
  AuthInput,
  AuthMessage,
  AuthShell,
  AuthSubmitButton,
  AuthLink,
} from "./AuthShell";
import { TradeSelectField } from "./TradeSelectField";
import { TurnstileField, type TurnstileStatus } from "./TurnstileField";
import { isCaptchaConfigured } from "@/shared/lib/auth/captcha";
import type { PublicNetworkInvitePreview } from "@/shared/types/network-invite";
import { FoundingOfferNote } from "@/shared/components/marketing/FoundingOfferBlocks";
import { FoundingOfferProvider } from "@/shared/components/marketing/FoundingOfferContext";
import { SAAS_TRIAL_CONFIG } from "@/lib/saas-billing/catalog";
import { PRICING_FACTS } from "@/shared/lib/pricing/plan-calculator";
import { FOUNDER, TALK_PATH } from "@/shared/lib/site/about";
import { offerLastDay, offerLength, type FoundingOffer } from "@/shared/lib/site/founding-offer";

const initialState: AuthActionState = {};

/** A short, label-safe name for why the server said no, so the analytics can show where sign-ups stop. */
function errorKind(message: string): string {
  const m = message.toLowerCase();
  if (/security check|captcha/.test(m)) return "check";
  if (/too many|try again in|rate/.test(m)) return "rate";
  if (/password/.test(m)) return "password";
  if (/already|registered|exists/.test(m)) return "exists";
  if (/company name/.test(m)) return "company";
  if (/trade/.test(m)) return "trade";
  if (/email/.test(m)) return "email";
  if (/unavailable/.test(m)) return "down";
  return "other";
}

const track = (step: string) => trackEngagement("cta_click", `${SIGNUP_FORM_PREFIX}${step}`, { repeat: true });

/** The same three steps the computer's left panel shows; a phone has no left panel. */
const AFTER_THE_FORM = [
  "Confirm your email: one link in your inbox opens your workspace.",
  "Load sample jobs to look around, or add your first customer.",
] as const;

const panelCard =
  "rounded-2xl border border-[#C2A05A]/22 bg-gradient-to-b from-[#FDF9F0] via-[#FAF7F0] to-[#F4EFE4] p-4 shadow-[0_14px_44px_rgba(0,0,0,0.42),0_5px_14px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.96)]";

/**
 * The left panel for someone starting a company account (2026-12-05). It used
 * to open with "Run field operations with precision" and three boxes of
 * features, and said nothing about what the trial is. Now: what you get and
 * for how long, what happens next, and one card with who built it and the
 * call for a visitor who would rather talk first. No sentence here is written in the owner's
 * voice; the "who built this" line is the home page's own byline.
 */
function SignUpPanel({ offer }: { offer: FoundingOffer | null }) {
  const users = PRICING_FACTS.trialUsers;
  const days = SAAS_TRIAL_CONFIG.durationDays;
  return (
    <AuthHeroPanel
      eyebrow={offer ? `Founding shops · until ${offerLastDay(offer)}` : `${days}-day free trial`}
      heading={offer ? `Your first ${offerLength(offer)} are free.` : `Run it on your own jobs for ${days} days.`}
      text={`Every feature, up to ${users} users, no credit card. After ${offer ? offerLength(offer) : `${days} days`} you pick a plan or you stop. Nothing is charged on its own.`}
      below={
        // One card, so it is whole on a 768-pixel-tall laptop: two cards ran off the bottom of the panel.
        <div className={`${panelCard} flex items-center justify-between gap-4`}>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">Who built this</p>
            <p className="mt-1.5 text-sm font-semibold text-[#0A0A0A]">
              {FOUNDER.name}: {FOUNDER.yearsInTrade} years in HVAC, passed on to small shops.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-stone-600">
              Rather talk first? Ten minutes on the phone with {FOUNDER.name.split(" ")[0]}. Free, no pitch.
            </p>
          </div>
          <a
            href={TALK_PATH}
            data-track="signup-panel-call"
            className="shrink-0 rounded-lg border border-[#c9b88f] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#14120e] transition-colors hover:border-[#a4823a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/50"
          >
            Request a call
          </a>
        </div>
      }
    />
  );
}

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
  // HVAC is chosen for a new company (2026-12-17): the field looked optional, but the server
  // refused a new company without a trade, after the visitor had waited out the security check.
  const [trade, setTrade] = useState(setupInviteFlow ? "" : "hvac");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // A long password typed blind, on a phone especially, is where sign-up forms lose people.
  const [showPassword, setShowPassword] = useState(false);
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
  // Pressed before the security check finished: say so and send the form the moment it does,
  // instead of a grey button that looks broken (2026-12-17).
  const formRef = useRef<HTMLFormElement | null>(null);
  const [sendWhenReady, setSendWhenReady] = useState(false);
  const [checkStatus, setCheckStatus] = useState<TurnstileStatus | null>(null);
  useEffect(() => {
    if (!sendWhenReady || !captchaToken || pending) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one send, the moment the check finishes
    setSendWhenReady(false);
    formRef.current?.requestSubmit();
  }, [sendWhenReady, captchaToken, pending]);
  const onCheckStatus = (status: TurnstileStatus) => {
    setCheckStatus(status);
    if (status === "interactive") track("check-box");
    if (status === "error") track("check-error");
  };
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (captchaPending) {
      event.preventDefault();
      if (!sendWhenReady) track("press-early");
      setSendWhenReady(true);
      return;
    }
    track("press");
  };
  // What the server said, counted once per answer.
  useEffect(() => {
    if (state.error) track(`error-${errorKind(state.error)}`);
    else if (state.needsEmailConfirmation) track("sent");
  }, [state]);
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

  // An invited teammate joins a company that exists: the trial panel is not theirs.
  const startingCompany = !isValidInvite && !setupInviteFlow;

  return (
    <AuthShell
      size="wide"
      heroPanel={startingCompany ? <SignUpPanel offer={offer} /> : undefined}
      belowFooter={
        startingCompany ? (
          <div className="mt-6 rounded-xl border border-stone-200/80 bg-white/60 px-4 py-3.5 lg:hidden">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#77591B]">What happens next</p>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[13px] leading-relaxed text-stone-600">
              {AFTER_THE_FORM.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
          </div>
        ) : undefined
      }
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
              ? `Free for ${offerLength(offer)} as a founding shop. No credit card, cancel anytime.`
              : `Free for ${SAAS_TRIAL_CONFIG.durationDays} days. No credit card, cancel anytime.`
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
        ref={formRef}
        action={formAction}
        className="space-y-4"
        onFocusCapture={trackSignupStarted}
        onSubmit={onSubmit}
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
          <AuthMessage tone="success">
            {state.success}
            {state.needsEmailConfirmation && email ? (
              <span className="mt-1.5 block">
                It went to <strong className="font-semibold">{email}</strong>. Not there in two minutes? Look in spam or junk, or{" "}
                <a href={TALK_PATH} className="font-semibold underline underline-offset-2">
                  ask for a call
                </a>{" "}
                and we will set it up with you.
              </span>
            ) : null}
          </AuthMessage>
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

        {/*
          Two short boxes side by side on anything wider than a phone, so the
          button is on the first screen of a laptop. The company box's hint
          sits under the row: inside one column it would push that box down
          and the two would not line up.

          The company name is never `required` in the browser. A founder names
          their workspace; a person joining one has nothing to name, and the
          server knows which is which (an open invite for the email makes it
          optional). A browser-level requirement would force every invitee who
          typed /signup on their own to invent a company before being told
          they already have one.
        */}
        <div>
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-3.5">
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
            <AuthField label={setupInviteFlow ? "Company name (optional)" : "Company name"} id="companyName">
              <AuthInput
                id="companyName"
                name="companyName"
                type="text"
                autoComplete="organization"
                placeholder="Smith HVAC & Plumbing"
                aria-describedby="companyName-hint"
                value={companyName || defaultCompanyName || ""}
                onChange={(event) => setCompanyName(event.target.value)}
              />
            </AuthField>
          </div>
          <p id="companyName-hint" className="mt-1.5 text-xs text-stone-400">
            {setupInviteFlow
              ? "Leave the company name blank. Sign up with the email your invitation was sent to and you'll accept it after confirming your account."
              : "Joining a company that invited you? Leave the company name blank."}
          </p>
        </div>

        {!setupInviteFlow ? (
          <TradeSelectField
            disabled={pending}
            required={false}
            value={trade}
            onChange={setTrade}
          />
        ) : null}

        <div>
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-3.5">
            {/* "Work email" put off owners whose business runs on a Gmail address (2026-12-17). */}
            <AuthField label="Email" id="email">
              <AuthInput
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                aria-describedby={defaultEmail ? "email-hint" : undefined}
                value={defaultEmail || email}
                onChange={(event) => setEmail(event.target.value)}
                readOnly={Boolean(defaultEmail)}
                required
              />
            </AuthField>
            <AuthField label="Password" id="password">
              <div className="relative">
                <AuthInput
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                  aria-describedby="password-hint"
                  className="pr-16"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  minLength={MIN_PASSWORD_LENGTH}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide the password" : "Show the password"}
                  className="absolute inset-y-0 right-0 flex min-w-14 items-center justify-center rounded-r-lg px-3 text-[13px] font-semibold text-[#77591B] hover:text-[#5b4413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/50"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </AuthField>
          </div>
          {/* The placeholder disappears on the first key; this line stays for screen readers. */}
          <p id="password-hint" className="sr-only">
            At least {MIN_PASSWORD_LENGTH} characters.
          </p>
          {defaultEmail ? (
            <p id="email-hint" className="mt-1.5 text-xs text-stone-400">
              This email is locked to your invitation and cannot be changed.
            </p>
          ) : null}
        </div>

        <TurnstileField
          action="signup"
          resetSignal={state}
          onTokenChange={setCaptchaToken}
          onStatusChange={onCheckStatus}
        />

        <div className="pt-1">
          <AuthSubmitButton pending={pending || (sendWhenReady && checkStatus !== "interactive")} disabled={Boolean(state.needsEmailConfirmation)}>
            {state.needsEmailConfirmation ? "Account created" : "Create my account"}
          </AuthSubmitButton>
          {sendWhenReady ? (
            <p className="mt-2 text-center text-[13px] text-stone-600" role="status" aria-live="polite">
              {checkStatus === "interactive"
                ? "Tick the security box above and your account is created right after."
                : "Finishing a quick security check. Your account is created the moment it’s done."}
            </p>
          ) : null}
          <p className="mt-3 text-center text-xs leading-relaxed text-stone-500">
            By creating an account you agree to the{" "}
            <AuthLink href="/terms">Terms of Service</AuthLink> and{" "}
            <AuthLink href="/privacy">Privacy Policy</AuthLink>.
          </p>
          {!isValidInvite && !setupInviteFlow ? (
            <p className="mt-3 text-center text-xs leading-relaxed text-stone-500">
              Rather talk to a person first?{" "}
              <AuthLink href={TALK_PATH}>Request a 10-minute call</AuthLink>
            </p>
          ) : null}
        </div>
      </form>
    </AuthShell>
  );
}
