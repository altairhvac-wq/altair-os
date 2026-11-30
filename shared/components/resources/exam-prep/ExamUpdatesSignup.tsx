"use client";

import { useId, useState, useTransition } from "react";
import { Mail } from "lucide-react";
import { requestExamUpdatesAction } from "@/app/actions/exam-updates";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { EXAM_UPDATES_CONSENT_TEXT } from "@/shared/lib/resources/email-list";

/**
 * "Email me when new questions are added": one address, double opt-in. The
 * consent sentence shown is the one stored with the row. A hidden field
 * catches form-filling scripts (see app/actions/exam-updates.ts).
 */
export function ExamUpdatesSignup() {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<{ kind: "idle" } | { kind: "sent" } | { kind: "error"; message: string }>({ kind: "idle" });
  const [pending, startTransition] = useTransition();
  const inputId = useId();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await requestExamUpdatesAction({ email, website });
      if (result.ok) {
        setState({ kind: "sent" });
        trackEngagement("cta_click", "exam-updates-signup");
      } else {
        setState({ kind: "error", message: result.error });
      }
    });
  };

  return (
    <div className="rounded-2xl bg-[#0d0f0c] p-5 text-[#fff9ea] sm:p-6">
      <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C2A05A]">
        <Mail aria-hidden="true" className="h-4 w-4" />
        New questions are added as they are checked
      </p>
      {state.kind === "sent" ? (
        <p className="mt-2 text-[15px] leading-relaxed" role="status">
          Check your inbox and press the button in our email to confirm. Nothing is sent until you do.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-3">
          <label htmlFor={inputId} className="block text-[15px] font-semibold">
            Email me when new questions are added
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id={inputId}
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@yourshop.com"
              className="min-h-11 flex-1 rounded-lg border border-white/20 bg-white px-3 text-base text-stone-900 outline-none focus:ring-2 focus:ring-[#C2A05A]/60"
            />
            {/* Left empty by people; scripts fill it. */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
              className="hidden"
            />
            <button
              type="submit"
              disabled={pending}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#C2A05A] px-5 text-sm font-semibold text-[#0d0f0c] transition-colors hover:bg-[#d4b46c] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              {pending ? "Sending…" : "Email me"}
            </button>
          </div>
          <p className="mt-2 text-[12.5px] leading-snug text-[#c9bfae]">{EXAM_UPDATES_CONSENT_TEXT}</p>
          {state.kind === "error" ? (
            <p className="mt-2 text-sm text-red-300" role="alert">
              {state.message}
            </p>
          ) : null}
        </form>
      )}
    </div>
  );
}
