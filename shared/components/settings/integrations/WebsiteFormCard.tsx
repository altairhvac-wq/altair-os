"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Globe } from "lucide-react";
import {
  resetWebsiteFormKeyAction,
  saveWebsiteFormSitesAction,
  turnOffWebsiteFormAction,
  turnOnWebsiteFormAction,
  type WebsiteFormActionResult,
  type WebsiteFormSettingsView,
} from "@/app/actions/website-form";
import { SettingsAlertBanner } from "@/shared/components/settings/SettingsAlertBanner";
import { buttonClassName } from "@/shared/design-system/components/button-styles";
import { fieldControlClass, fieldLabelClass } from "@/shared/design-system/components/field-styles";
import { StatusPill } from "@/shared/design-system/components/StatusPill";
import {
  websiteFormApiCode,
  websiteFormEmbedCode,
  websiteFormHtmlCode,
  websiteFormLink,
} from "@/shared/lib/website-form-snippets";
import { allowedOriginsForDisplay } from "@/shared/types/website-form";

/**
 * Website Form on Settings > Integrations (migration 232): a shop's own
 * website sends requests straight into its leads.
 *
 * Owners and admins only: the page decides that and loads the data; the
 * actions check the role themselves, so hiding this card is presentation,
 * not authorisation.
 */

export type WebsiteFormCardView =
  | { readonly kind: "not_ready" }
  | { readonly kind: "error" }
  | { readonly kind: "ready"; readonly form: WebsiteFormSettingsView | null; readonly lastReceivedLabel: string | null };

type Where = "switch" | "sites" | "reset" | "copy";
type Flash = { tone: "success" | "error"; message: string; where: Where } | null;

function CopyBlock({ label, help, code, onCopied }: { label: string; help: string; code: string; onCopied: (ok: boolean) => void }) {
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-altair-ink">{label}</p>
        <button
          type="button"
          className={buttonClassName("secondary", "sm")}
          onClick={() => {
            navigator.clipboard.writeText(code).then(
              () => onCopied(true),
              () => onCopied(false),
            );
          }}
        >
          Copy
        </button>
      </div>
      <p className="mt-0.5 text-xs leading-5 text-altair-ink-secondary">{help}</p>
      <pre className="mt-1.5 max-h-56 overflow-auto rounded-lg border border-altair-border bg-white px-3 py-2 text-[11.5px] leading-5 text-zinc-800">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function WebsiteFormCard({ view, companyId, origin }: { view: WebsiteFormCardView; companyId: string; origin: string }) {
  const router = useRouter();
  const sitesId = useId();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<Where | null>(null);
  const [flash, setFlash] = useState<Flash>(null);
  const form = view.kind === "ready" ? view.form : null;
  const enabled = form?.enabled ?? false;
  const [sites, setSites] = useState(form ? allowedOriginsForDisplay(form.allowedOrigins).join("\n") : "");

  function run(where: Where, action: () => Promise<WebsiteFormActionResult>) {
    setBusy(where);
    setFlash(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (result.error) setFlash({ tone: "error", message: result.error, where });
        else {
          setFlash(result.notice ? { tone: "success", message: result.notice, where } : null);
          router.refresh();
        }
      } catch {
        setFlash({ tone: "error", message: "That did not go through. Check your connection and try again.", where });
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

  const copied = (ok: boolean) =>
    setFlash(ok ? { tone: "success", message: "Copied.", where: "copy" } : { tone: "error", message: "Copy did not work here. Select the code and copy it.", where: "copy" });

  const status =
    view.kind !== "ready" ? { label: "Unavailable", tone: "neutral" as const } : enabled ? { label: "On", tone: "success" as const } : { label: "Off", tone: "neutral" as const };

  return (
    <div data-testid="integration-website-form" className="rounded-2xl border border-altair-border bg-altair-paper-elevated px-4 py-3.5">
      <div className="flex min-w-0 items-start gap-2.5">
        <Globe className="mt-0.5 h-4 w-4 shrink-0 text-altair-brass" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-semibold text-altair-ink">Website form</span>
            <StatusPill tone={status.tone} size="sm">
              {status.label}
            </StatusPill>
          </div>
          <p className="mt-0.5 text-xs leading-5 text-altair-ink-secondary">
            Requests from your own website land in your leads, marked Website, and you get an email right away. Use the ready-made
            request page, put it inside your site, or point your site&apos;s own form at it.
          </p>

          {view.kind === "not_ready" ? (
            <SettingsAlertBanner tone="warning" className="mt-2">
              Website form is being switched on for Altair. Check back in a little while.
            </SettingsAlertBanner>
          ) : view.kind === "error" ? (
            <SettingsAlertBanner tone="error" className="mt-2">
              We couldn&apos;t load your website form just now. Reload the page to try again.
            </SettingsAlertBanner>
          ) : (
            <>
              <div className="mt-3 flex min-h-11 items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-altair-ink">Take requests from my website</p>
                  <p className="text-xs leading-5 text-altair-ink-muted">
                    {form && form.receivedCount > 0
                      ? `${form.receivedCount} request${form.receivedCount === 1 ? "" : "s"} so far${view.lastReceivedLabel ? `, the last ${view.lastReceivedLabel}` : ""}.`
                      : enabled
                        ? "No requests yet. Send yourself a test from the request page."
                        : "Off. Turn it on to get your link and code."}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label="Take requests from my website"
                  disabled={pending}
                  onClick={() => run("switch", () => (enabled ? turnOffWebsiteFormAction(companyId) : turnOnWebsiteFormAction(companyId)))}
                  className={`relative h-7 w-12 shrink-0 rounded-full border border-altair-border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-altair-ink-on-paper focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 ${
                    enabled ? "bg-altair-graphite" : "bg-altair-stone"
                  }`}
                >
                  <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-altair-paper-elevated shadow transition-transform ${enabled ? "left-[22px]" : "left-0.5"}`} />
                </button>
              </div>
              {flashFor("switch")}

              {form && enabled ? (
                <>
                  <div className="mt-3 border-t border-altair-border pt-3">
                    <p className="text-xs font-semibold text-altair-ink">Your request page</p>
                    <p className="mt-0.5 text-xs leading-5 text-altair-ink-secondary">
                      Link to it from your website, Google profile, Facebook page or texts.
                    </p>
                    <div className="mt-1.5 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
                      <a
                        href={websiteFormLink(origin, form.publicKey)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-0 truncate text-sm font-medium text-altair-ink underline decoration-altair-border-strong underline-offset-2"
                      >
                        {websiteFormLink(origin, form.publicKey)}
                      </a>
                      <button
                        type="button"
                        className={buttonClassName("secondary", "sm", "shrink-0 self-start")}
                        onClick={() =>
                          navigator.clipboard.writeText(websiteFormLink(origin, form.publicKey)).then(
                            () => copied(true),
                            () => copied(false),
                          )
                        }
                      >
                        Copy link
                      </button>
                    </div>
                  </div>

                  <details className="group mt-3 border-t border-altair-border pt-3">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center text-xs font-semibold text-altair-ink sm:min-h-0">
                      <span className="underline decoration-altair-border-strong underline-offset-2">Put the form on your website</span>
                      <span aria-hidden="true" className="ml-1 text-altair-ink-muted group-open:rotate-90">›</span>
                    </summary>
                    <CopyBlock
                      label="Easiest: show the request page inside your site"
                      help="Paste this where you want the form, for example on your Contact page. Works on Wix, Squarespace, WordPress and GoDaddy (use their “embed code” or “HTML” block)."
                      code={websiteFormEmbedCode(origin, form.publicKey)}
                      onCopied={copied}
                    />
                    <CopyBlock
                      label="Your own form, no code needed beyond HTML"
                      help="Replace the redirect address with a thank-you page on your own website."
                      code={websiteFormHtmlCode(origin, form.publicKey)}
                      onCopied={copied}
                    />
                    <CopyBlock
                      label="For a web developer"
                      help="Your developer can send requests from any form or tool on your site."
                      code={websiteFormApiCode(origin, form.publicKey)}
                      onCopied={copied}
                    />
                    {flashFor("copy")}
                  </details>

                  <form
                    className="mt-3 border-t border-altair-border pt-3"
                    onSubmit={(event) => {
                      event.preventDefault();
                      run("sites", () => saveWebsiteFormSitesAction(companyId, sites));
                    }}
                  >
                    <label htmlFor={sitesId} className={fieldLabelClass}>
                      Only accept requests from these websites (optional)
                    </label>
                    <p className="text-xs leading-5 text-altair-ink-muted">One per line, like www.yourshop.com. Leave empty to accept from anywhere.</p>
                    <textarea
                      id={sitesId}
                      rows={2}
                      value={sites}
                      onChange={(event) => setSites(event.target.value)}
                      disabled={pending}
                      spellCheck={false}
                      className={`${fieldControlClass} mt-1 min-w-0 font-mono text-xs`}
                    />
                    <button type="submit" disabled={pending} className={buttonClassName("secondary", "sm", "mt-2")}>
                      {busy === "sites" ? "Saving…" : "Save websites"}
                    </button>
                    {flashFor("sites")}
                  </form>

                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-altair-border pt-3">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        if (window.confirm("Make a new key? The code on your website stops working until you paste the new code.")) {
                          run("reset", () => resetWebsiteFormKeyAction(companyId));
                        }
                      }}
                      className={buttonClassName("secondary", "sm")}
                    >
                      {busy === "reset" ? "Resetting…" : "Reset key"}
                    </button>
                    <span className="text-xs text-altair-ink-muted">Only if your form is getting spam you can&apos;t stop.</span>
                  </div>
                  {flashFor("reset")}
                </>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
