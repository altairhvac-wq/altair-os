"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Star } from "lucide-react";
import {
  saveGoogleReviewSettingsAction,
  sendGoogleReviewTestAction,
  type ReviewSettingsActionResult,
} from "@/app/actions/review-requests";
import { SettingsAlertBanner } from "@/shared/components/settings/SettingsAlertBanner";
import { buttonClassName } from "@/shared/design-system/components/button-styles";
import { fieldControlClass, fieldLabelClass } from "@/shared/design-system/components/field-styles";
import { StatusPill } from "@/shared/design-system/components/StatusPill";
import { GOOGLE_REVIEW_URL_MAX_LENGTH, REVIEW_EMAIL_COPY } from "@/shared/lib/review-requests";

/**
 * The Google reviews card on Settings > Integrations, under "Working today".
 *
 * Owners and admins only: the page decides that and loads the data; this
 * component lays it out and calls the actions. The actions check the role
 * themselves, so hiding this card is presentation, not authorisation.
 *
 * The preview is drawn from REVIEW_EMAIL_COPY, the same words the email is
 * built from (lib/email/review-request-content.ts), so the two cannot drift.
 */

export type GoogleReviewsCardView =
  | { readonly kind: "error" }
  | {
      readonly kind: "ready";
      readonly googleReviewUrl: string | null;
      readonly enabled: boolean;
      /** "3 requests sent in the last 30 days · 1 skipped" */
      readonly summaryLine: string;
      /** "Skipped: 1 no email on file." or null */
      readonly reasonsLine: string | null;
      readonly hasActivity: boolean;
    };

type Where = "save" | "switch" | "test";
type Flash = { tone: "success" | "error"; message: string; where: Where } | null;

export function GoogleReviewsCard({
  view,
  companyId,
  companyName,
  userEmail,
  emailEnabled,
}: {
  view: GoogleReviewsCardView;
  companyId: string;
  companyName: string;
  /** Where "Send a test to me" goes. */
  userEmail: string | null;
  /** Outgoing email is switched on for this deployment. */
  emailEnabled: boolean;
}) {
  const router = useRouter();
  const inputId = useId();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<"save" | "switch" | "test" | null>(null);
  const [flash, setFlash] = useState<Flash>(null);
  const savedUrl = view.kind === "ready" ? view.googleReviewUrl : null;
  const enabled = view.kind === "ready" ? view.enabled : false;
  const [draftUrl, setDraftUrl] = useState(savedUrl ?? "");

  function run(kind: "save" | "switch" | "test", action: () => Promise<ReviewSettingsActionResult>) {
    setBusy(kind);
    setFlash(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (result.error) {
          setFlash({ tone: "error", message: result.error, where: kind });
        } else {
          if (result.googleReviewUrl !== undefined) setDraftUrl(result.googleReviewUrl ?? "");
          setFlash(result.notice ? { tone: "success", message: result.notice, where: kind } : null);
          router.refresh();
        }
      } catch {
        setFlash({ tone: "error", message: "That did not go through. Check your connection and try again.", where: kind });
      } finally {
        setBusy(null);
      }
    });
  }

  function flashFor(where: Where) {
    if (!flash || flash.where !== where) return null;
    return (
      <SettingsAlertBanner tone={flash.tone} className="mt-2">
        <span role={flash.tone === "error" ? "alert" : "status"}>{flash.message}</span>
      </SettingsAlertBanner>
    );
  }

  const status =
    view.kind !== "ready"
      ? { label: "Unavailable", tone: "neutral" as const }
      : !savedUrl
        ? { label: "Not set up", tone: "neutral" as const }
        : enabled
          ? { label: "On", tone: "success" as const }
          : { label: "Off", tone: "neutral" as const };

  return (
    <div data-testid="integration-google-reviews" className="rounded-2xl border border-altair-border bg-altair-paper-elevated px-4 py-3.5">
      <div className="flex min-w-0 items-start gap-2.5">
        <Star className="mt-0.5 h-4 w-4 shrink-0 text-altair-brass" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-semibold text-altair-ink">Google reviews</span>
            <StatusPill tone={status.tone} size="sm">
              {status.label}
            </StatusPill>
          </div>
          <p className="mt-0.5 text-xs leading-5 text-altair-ink-secondary">
            When an invoice is fully paid, Altair emails the customer once and asks for a Google review, using your own review link.
          </p>

          {view.kind === "error" ? (
            <SettingsAlertBanner tone="error" className="mt-2">
              We couldn&apos;t load your review settings just now. Reload the page to try again.
            </SettingsAlertBanner>
          ) : (
            <>
              {!emailEnabled ? (
                <SettingsAlertBanner tone="warning" className="mt-2">
                  Email is not set up on this workspace yet, so no review requests can be sent.
                </SettingsAlertBanner>
              ) : null}


              <div className="mt-3 rounded-xl border border-altair-border bg-altair-paper px-3 py-2.5">
                <p className="text-xs font-semibold text-altair-ink">Where to find your link</p>
                <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-xs leading-5 text-altair-ink-secondary">
                  <li>
                    Open your Google Business Profile (search your shop&apos;s name on Google while signed in) and press <b>Ask for reviews</b> or <b>Get more reviews</b>.
                  </li>
                  <li>
                    Press <b>Copy link</b> and paste it here.
                  </li>
                </ol>
              </div>

              <form
                className="mt-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  run("save", () =>
                    saveGoogleReviewSettingsAction({ googleReviewUrl: draftUrl, enabled: enabled && draftUrl.trim() !== "" }, companyId),
                  );
                }}
              >
                <label htmlFor={inputId} className={fieldLabelClass}>
                  Your Google review link
                </label>
                <div className="mt-1 flex min-w-0 flex-col gap-2 sm:flex-row">
                  <input
                    id={inputId}
                    name="googleReviewUrl"
                    type="url"
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={GOOGLE_REVIEW_URL_MAX_LENGTH}
                    placeholder="https://g.page/r/.../review"
                    value={draftUrl}
                    onChange={(event) => setDraftUrl(event.target.value)}
                    disabled={pending}
                    aria-invalid={flash?.where === "save" && flash.tone === "error" ? true : undefined}
                    className={`${fieldControlClass} min-w-0 sm:flex-1`}
                  />
                  <button
                    type="submit"
                    disabled={pending || draftUrl.trim() === (savedUrl ?? "")}
                    className={buttonClassName("primary", "sm", "shrink-0 self-start sm:self-auto")}
                  >
                    {busy === "save" ? "Saving…" : "Save link"}
                  </button>
                </div>
                {flashFor("save")}
              </form>

              <div className="mt-3 flex min-h-11 items-center justify-between gap-3 border-t border-altair-border pt-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-altair-ink" id={`${inputId}-switch`}>
                    Send review requests
                  </p>
                  <p className="text-xs leading-5 text-altair-ink-muted">
                    {savedUrl
                      ? "Each customer is asked at most once every 6 months, and never twice for the same invoice."
                      : "Save your link first, then turn this on."}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-labelledby={`${inputId}-switch`}
                  disabled={pending || !savedUrl}
                  onClick={() =>
                    run("switch", () => saveGoogleReviewSettingsAction({ googleReviewUrl: savedUrl ?? "", enabled: !enabled }, companyId))
                  }
                  className={`relative h-7 w-12 shrink-0 rounded-full border border-altair-border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-altair-ink-on-paper focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 ${
                    enabled ? "bg-altair-graphite" : "bg-altair-stone"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-6 w-6 rounded-full bg-altair-paper-elevated shadow transition-transform ${
                      enabled ? "left-[22px]" : "left-0.5"
                    }`}
                  />
                </button>
              </div>

              {flashFor("switch")}

              {view.kind === "ready" && (view.hasActivity || enabled) ? (
                <div className="mt-3 border-t border-altair-border pt-3" data-testid="google-reviews-summary">
                  <p className="text-xs font-semibold text-altair-ink">{view.summaryLine}</p>
                  {view.reasonsLine ? (
                    <p className="mt-0.5 text-xs leading-5 text-altair-ink-secondary">{view.reasonsLine}</p>
                  ) : !view.hasActivity ? (
                    <p className="mt-0.5 text-xs leading-5 text-altair-ink-muted">The first one goes out when an invoice is fully paid.</p>
                  ) : null}
                </div>
              ) : null}

              <details className="group mt-3 border-t border-altair-border pt-3">
                <summary className="flex min-h-11 cursor-pointer list-none items-center text-xs font-semibold text-altair-ink sm:min-h-0">
                  <span className="underline decoration-altair-border-strong underline-offset-2">Preview the email</span>
                  <span aria-hidden="true" className="ml-1 text-altair-ink-muted group-open:rotate-90">›</span>
                </summary>
                <div className="mt-2 rounded-xl border border-altair-border bg-white px-4 py-3 text-[13px] leading-6 text-zinc-700" data-testid="google-reviews-preview">
                  <p className="text-[11px] text-zinc-500">
                    From: {companyName} via Altair · Subject: {REVIEW_EMAIL_COPY.subject(companyName)}
                  </p>
                  <p className="mt-2 font-bold text-zinc-900">{companyName}</p>
                  <p className="mt-1">{REVIEW_EMAIL_COPY.greeting("[customer's name]")}</p>
                  <p className="mt-1">{REVIEW_EMAIL_COPY.thanks(companyName)}</p>
                  <p className="mt-1">{REVIEW_EMAIL_COPY.ask}</p>
                  <p className="mt-2">
                    <span className="inline-block rounded-md bg-zinc-900 px-4 py-2 text-sm font-bold text-white">{REVIEW_EMAIL_COPY.button}</span>
                  </p>
                  <p className="mt-2">{REVIEW_EMAIL_COPY.helps}</p>
                  <p className="mt-1">{REVIEW_EMAIL_COPY.signoff(companyName)}</p>
                  <p className="mt-3 border-t border-zinc-200 pt-2 text-[11px] text-zinc-400">
                    {REVIEW_EMAIL_COPY.stopLead} <span className="underline">{REVIEW_EMAIL_COPY.stopLink}</span>
                  </p>
                </div>
              </details>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <button
                  type="button"
                  disabled={pending || !savedUrl || !emailEnabled}
                  onClick={() => run("test", () => sendGoogleReviewTestAction(companyId))}
                  className={buttonClassName("secondary", "sm")}
                >
                  {busy === "test" ? "Sending…" : "Send a test to me"}
                </button>
                <span className="text-xs text-altair-ink-muted">
                  {savedUrl ? (userEmail ? `Goes to ${userEmail}.` : "Goes to your own email.") : "Save your link to send a test."}
                </span>
              </div>
              {flashFor("test")}

              <p className="mt-3 text-[11px] leading-5 text-altair-ink-muted">
                Every paid customer is asked the same way. Google does not allow asking only happy customers, or offering anything in return for a review.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
