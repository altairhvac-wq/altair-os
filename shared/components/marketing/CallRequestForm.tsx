"use client";

import Link from "next/link";
import { useActionState, useId, useSyncExternalStore } from "react";
import { PhoneCall } from "lucide-react";
import { requestCallAction, type CallRequestState } from "@/app/actions/call-request";
import { CALL_TIMES, type CallSource } from "@/shared/lib/site/call-request";
import { FOUNDER } from "@/shared/lib/site/about";
import { hubTool } from "@/shared/lib/resources/tool-hub";

/**
 * The 10-minute call (owner, 2026-12-04): on the left of the home page's
 * first screen, and near the end of the pricing and how-it-works pages.
 * Three things to fill in and one button. `source` names the page.
 *
 * What it promises is what happens: the request is emailed to the owner, who
 * calls the number. It does not book a slot, so it does not name a day or an
 * hour; it asks which part of the day suits and tells the visitor that.
 *
 * The visitor's time zone rides along (from the browser, never typed) so
 * "morning" means their morning when the owner reads it.
 */
const INITIAL: CallRequestState = { status: "idle" };

const field =
  "block min-h-12 w-full rounded-xl border-[1.5px] border-[#d6d3d1] bg-white px-3.5 text-[16px] text-[#14120e] placeholder:text-[#a8a29e] focus:border-[#a4823a] focus:outline-none focus:ring-2 focus:ring-[#a4823a]/30";
const fieldError = "border-[#b42318] focus:border-[#b42318] focus:ring-[#b42318]/25";
const label = "mb-1.5 block text-[13px] font-semibold text-[#44403c]";

const noSubscription = () => () => {};

/** The first thing to do while waiting for the call: the tool most visitors finish. */
const WHILE_YOU_WAIT = hubTool("labor-workspace");

export function CallRequestForm({ source }: { source: CallSource }) {
  const ids = useId();
  const [state, action, pending] = useActionState(requestCallAction, INITIAL);
  // Known only in the browser; empty in the server's HTML.
  const timeZone = useSyncExternalStore(
    noSubscription,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? "",
    () => "",
  );
  const v = state.values;
  const founderFirstName = FOUNDER.name.split(" ")[0];

  if (state.status === "sent" && state.sent) {
    return (
      <div role="status" className="rounded-[1.1rem] border border-[rgba(194,160,90,0.6)] bg-[#fffdf7] p-5 text-left text-[#14120e] shadow-[0_30px_70px_-35px_rgba(0,0,0,0.9)] sm:p-6 lg:p-5">
        <PhoneCall aria-hidden="true" className="h-6 w-6 text-[#77591B]" />
        <p className="mt-3 text-[1.3rem] font-bold leading-tight">
          {state.sent.firstName ? `Got it, ${state.sent.firstName}.` : "Got it."}
        </p>
        <p className="mt-2 text-[15px] leading-relaxed text-[#44403c]">
          {founderFirstName} will call you at <strong className="font-semibold text-[#14120e]">{state.sent.phone}</strong> {state.sent.when}, your time. It is 10 minutes, and it is about your shop, not the software.
        </p>
        <p className="mt-4 border-t border-[#eadfc8] pt-4 text-sm text-[#57534e]">
          While you wait:{" "}
          <Link href={WHILE_YOU_WAIT.href} data-track={`call-form-${source}-next-tool`} className="font-semibold text-[#77591B] underline underline-offset-4 hover:text-[#14120e]">
            find the hourly rate your shop needs to charge
          </Link>
          . Five questions, and the answer is yours to keep.
        </p>
      </div>
    );
  }

  return (
    <form
      // Keyed on what came back, so the time-of-day choice survives an error.
      key={v ? `${v.time}|${v.phone}` : "new"}
      action={action}
      noValidate
      data-track-submit={`call-form-${source}`}
      aria-labelledby={`${ids}-heading`}
      className="rounded-[1.1rem] border border-[rgba(194,160,90,0.6)] bg-[#fffdf7] p-5 text-left text-[#14120e] shadow-[0_30px_70px_-35px_rgba(0,0,0,0.9)] sm:p-6 lg:p-5"
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#77591B]">Free · 10 minutes · no pitch</p>
      <h2 id={`${ids}-heading`} className="mt-1.5 text-[1.3rem] font-bold leading-tight">
        Talk to {founderFirstName} about your shop
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[#57534e]">
        {FOUNDER.yearsInTrade} years in HVAC. Tell me what is slowing you down and I will tell you what I would fix first, whether or not you ever use the software.
      </p>

      {state.status === "error" && state.message ? (
        <p role="alert" className="mt-3 rounded-lg bg-[#fef3f2] px-3 py-2 text-[13px] font-medium text-[#b42318]">
          {state.message}
        </p>
      ) : null}

      <div aria-hidden="true" className="absolute left-[-10000px] top-auto h-px w-px overflow-hidden">
        <label htmlFor={`${ids}-website`}>Leave this empty</label>
        <input id={`${ids}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <input type="hidden" name="tz" value={timeZone} />
      <input type="hidden" name="from" value={source} />

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${ids}-name`} className={label}>
            Your name
          </label>
          <input
            id={`${ids}-name`}
            name="name"
            defaultValue={v?.name}
            autoComplete="name"
            maxLength={80}
            aria-invalid={state.errors?.name ? true : undefined}
            aria-describedby={state.errors?.name ? `${ids}-name-error` : undefined}
            className={`${field} ${state.errors?.name ? fieldError : ""}`}
          />
          {state.errors?.name ? (
            <p id={`${ids}-name-error`} className="mt-1.5 text-[13px] text-[#b42318]">
              {state.errors.name}
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor={`${ids}-phone`} className={label}>
            Phone number
          </label>
          <input
            id={`${ids}-phone`}
            name="phone"
            type="tel"
            inputMode="tel"
            defaultValue={v?.phone}
            autoComplete="tel"
            maxLength={40}
            aria-invalid={state.errors?.phone ? true : undefined}
            aria-describedby={state.errors?.phone ? `${ids}-phone-error` : undefined}
            className={`${field} ${state.errors?.phone ? fieldError : ""}`}
          />
          {state.errors?.phone ? (
            <p id={`${ids}-phone-error`} className="mt-1.5 text-[13px] text-[#b42318]">
              {state.errors.phone}
            </p>
          ) : null}
        </div>
      </div>

      <fieldset className="mt-3.5">
        <legend className={label}>Best time to call, your time</legend>
        <div className="flex flex-wrap gap-2">
          {CALL_TIMES.map((time, index) => (
            <label
              key={time.value}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-[0.65rem] border-[1.5px] border-[#d6d3d1] bg-white px-4 text-sm font-semibold text-[#44403c] transition-colors has-[:checked]:border-[#a4823a] has-[:checked]:bg-[#fbf3df] has-[:checked]:text-[#77591B] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#a4823a]/50"
            >
              <input type="radio" name="time" value={time.value} defaultChecked={v ? v.time === time.value : index === 0} className="sr-only" />
              {time.label}
            </label>
          ))}
        </div>
      </fieldset>

      <button
        type="submit"
        disabled={pending}
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#a4823a] px-6 text-[15px] font-bold text-[#080907] transition-colors hover:bg-[#c2a05a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#77591B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fffdf7] disabled:opacity-70"
      >
        {pending ? "Sending…" : "Request my 10-minute call"}
      </button>
      <p className="mt-2.5 text-center text-xs text-[#78716c]">Your number is used for this one call. It is not added to any list.</p>
    </form>
  );
}
