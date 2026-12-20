"use client";

import { useState } from "react";
import {
  formatWebsiteFormPhone,
  WEBSITE_FORM_CONTACT_TIMES,
  WEBSITE_FORM_SERVICES,
  WEBSITE_FORM_TRAP_FIELD,
  websiteFormApiPath,
} from "@/shared/types/website-form";

/**
 * The form on a shop's hosted request page (Website Form, migration 232).
 * Sends JSON to the shop's own /api/forms/<key>; the route does every check.
 */

type Errors = Partial<Record<string, string>>;

const input =
  "mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-[16px] text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-300";
const labelText = "text-sm font-medium text-stone-800";
const errorText = "mt-1 text-sm text-red-700";

export function HostedRequestForm({
  formKey,
  companyName,
  companyPhone,
}: {
  readonly formKey: string;
  readonly companyName: string;
  readonly companyPhone: string | null;
}) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const phoneDigits = companyPhone?.replace(/\D/g, "") ?? "";
  const phoneLabel = phoneDigits.length === 10 ? formatWebsiteFormPhone(phoneDigits) : companyPhone;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    setMessage(null);
    setErrors({});
    const data = new FormData(event.currentTarget);
    const body: Record<string, string> = {};
    for (const [name, value] of data.entries()) if (typeof value === "string") body[name] = value;
    try {
      const referrer = document.referrer;
      if (referrer) body.page_url = referrer;
    } catch {
      // no referrer
    }
    try {
      const response = await fetch(websiteFormApiPath(formKey), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json().catch(() => null)) as { ok?: boolean; message?: string; errors?: Errors } | null;
      if (response.ok && result?.ok) {
        setState("done");
        return;
      }
      setErrors(result?.errors ?? {});
      setMessage(result?.message ?? "Your request could not be sent. Please try again, or call.");
    } catch {
      setMessage("Your request could not be sent. Check your connection and try again, or call.");
    }
    setState("idle");
  }

  if (state === "done") {
    return (
      <div role="status" className="py-6 text-center">
        <p className="text-xl font-semibold text-stone-900">Thanks, we have your request.</p>
        <p className="mt-2 text-stone-600">
          {companyName} will reach out soon.
          {phoneLabel ? (
            <>
              {" "}
              Need help right away? Call{" "}
              <a href={`tel:${phoneDigits || companyPhone}`} className="font-medium text-stone-900 underline underline-offset-4">
                {phoneLabel}
              </a>
              .
            </>
          ) : null}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-stone-900">Request service from {companyName}</h1>
        <p className="mt-1 text-sm text-stone-600">
          Tell us what&apos;s going on and how to reach you.
          {phoneLabel ? (
            <>
              {" "}
              Or call{" "}
              <a href={`tel:${phoneDigits || companyPhone}`} className="font-medium text-stone-900 underline underline-offset-4">
                {phoneLabel}
              </a>
              .
            </>
          ) : null}
        </p>
      </div>

      <label className="block">
        <span className={labelText}>Your name</span>
        <input name="name" autoComplete="name" required className={input} aria-invalid={Boolean(errors.name)} />
        {errors.name ? <p className={errorText}>{errors.name}</p> : null}
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelText}>Phone</span>
          <input name="phone" type="tel" autoComplete="tel" inputMode="tel" className={input} aria-invalid={Boolean(errors.phone)} />
          {errors.phone ? <p className={errorText}>{errors.phone}</p> : null}
        </label>
        <label className="block">
          <span className={labelText}>Email</span>
          <input name="email" type="email" autoComplete="email" className={input} aria-invalid={Boolean(errors.email)} />
          {errors.email ? <p className={errorText}>{errors.email}</p> : null}
        </label>
      </div>
      {errors.contact ? <p className={errorText}>{errors.contact}</p> : null}

      <label className="block">
        <span className={labelText}>What do you need?</span>
        <select name="service" defaultValue="" className={input}>
          <option value="">Choose one</option>
          {WEBSITE_FORM_SERVICES.map((service) => (
            <option key={service.id} value={service.id}>
              {service.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className={labelText}>What&apos;s happening?</span>
        <textarea name="message" rows={4} maxLength={2000} className={input} placeholder="For example: the furnace runs but the air is cold." />
      </label>

      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <label className="block">
          <span className={labelText}>Street address (optional)</span>
          <input name="address" autoComplete="street-address" className={input} />
        </label>
        <label className="block">
          <span className={labelText}>City</span>
          <input name="city" autoComplete="address-level2" className={input} />
        </label>
      </div>

      <label className="block">
        <span className={labelText}>Best time to reach you</span>
        <select name="contact_time" defaultValue="anytime" className={input}>
          {WEBSITE_FORM_CONTACT_TIMES.map((time) => (
            <option key={time.id} value={time.id}>
              {time.label}
            </option>
          ))}
        </select>
      </label>

      {/* People never see or fill this; simple scripts do. */}
      <div aria-hidden="true" className="absolute left-[-10000px] top-auto h-px w-px overflow-hidden">
        <label>
          Leave this empty
          <input name={WEBSITE_FORM_TRAP_FIELD} tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {message ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={state === "sending"}
        className="w-full rounded-lg bg-stone-900 px-4 py-3 text-base font-semibold text-white hover:bg-stone-700 disabled:opacity-60"
      >
        {state === "sending" ? "Sending…" : "Send my request"}
      </button>

      <p className="text-center text-xs text-stone-500">
        Your details go only to {companyName}.{" "}
        <a href="https://www.altair-op.com/?utm_source=website_form&utm_medium=referral" target="_blank" rel="noopener" className="underline underline-offset-2">
          Powered by Altair Operating System
        </a>
      </p>
    </form>
  );
}
