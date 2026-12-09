"use client";

import Link from "next/link";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  FileCheck,
  Loader2,
  MapPin,
  Radio,
  Smartphone,
  Sparkles,
  Upload,
} from "lucide-react";
import type { ReactNode } from "react";
import { AltairLogo } from "@/shared/components/brand/AltairLogo";

/**
 * What actually happens after the form, in order. This replaced a card of
 * made-up "live operations" numbers (24 jobs, 8 crews, 94% on time): the
 * site shows nothing it did not measure.
 */
const NEXT_STEPS = [
  { step: "1", title: "Create your account", detail: "Name, company, email, password. No card." },
  { step: "2", title: "Confirm your email", detail: "One link in your inbox opens your workspace." },
  {
    step: "3",
    title: "Start with sample data or your own",
    detail: "Load sample jobs to look around, or add your first customer.",
  },
] as const;

/**
 * The same panel on the company setup screen, where the account and the
 * email are already done: listing them as "what happens next" told a new
 * owner he was earlier in the process than he was (walk-through, 2026-12-09).
 */
export const SETUP_NEXT_STEPS = [
  { step: "1", title: "Name your company", detail: "The form on this screen. It takes a minute." },
  { step: "2", title: "Set your prices", detail: "About ten minutes: your labor rate, your service call fee and a price list." },
  { step: "3", title: "Do your first job", detail: "Add a customer, book the job, send the invoice." },
] as const;

/**
 * What a new account can use on day one, in plain words.
 *
 * These three cards used to be named like plan tiers ("Core Operations",
 * "Pro Analytics", "Network Platform") and promised routing, crew tracking,
 * utilization and multi-office sync. None of that exists, the three plans
 * all carry the same features, and this is the last thing a visitor reads
 * before typing an email address. Every line below is checked against the
 * product: no routing, no GPS, no locations, no utilization metric.
 */
const PLATFORM_TIERS = [
  {
    tier: "The day's work",
    tagline: "Office and field on the same job",
    accent: "border-[#C2A05A]/20",
    /* Sits on the LIGHT tier card, not the dark hero: brass-500 measures
     * 2.4:1 there. Uses the AA-safe brass-700, same as the other two tiers. */
    labelColor: "text-[#77591B]",
    features: [
      {
        icon: MapPin,
        title: "Dispatch",
        // No routing and no live GPS exist; the board shows every crew's day.
        description: "Assign jobs and see every crew's day on one board.",
      },
      {
        icon: Smartphone,
        title: "Technician phone view",
        description: "Each tech opens the day's jobs in the phone's browser.",
      },
    ],
  },
  {
    tier: "Getting paid",
    tagline: "Estimate to invoice to payment",
    accent: "border-[#C2A05A]/14",
    labelColor: "text-[#77591B]",
    features: [
      {
        icon: FileCheck,
        title: "Estimates & invoices",
        description: "Customers approve from a link. Approved work becomes the invoice.",
      },
      {
        icon: BarChart3,
        title: "Reports",
        description: "Collected, outstanding and overdue, from the same records.",
      },
    ],
  },
  {
    tier: "Your first day",
    tagline: "Start without retyping",
    accent: "border-[#C2A05A]/14",
    labelColor: "text-[#77591B]",
    features: [
      {
        icon: Upload,
        title: "Bring your customers",
        description: "Import a customer list from a spreadsheet or another system.",
      },
      {
        icon: Sparkles,
        title: "Sample data",
        description: "Load sample jobs to look around, then clear them in one step.",
      },
    ],
  },
] as const;

type AuthShellProps = {
  title: string;
  description: string;
  children: ReactNode;
  aboveCard?: ReactNode;
  footer?: ReactNode;
  belowFooter?: ReactNode;
  heroPanel?: ReactNode;
  formAnchorId?: string;
  variant?: "default" | "onboarding";
  /**
   * "wide" is the sign-up page: a wider card so two short boxes fit side by
   * side, and less empty space above the title. Measured 2026-12-05: with the
   * default column the Create account button sat about 190 px below the first
   * screen of a 1366 x 768 laptop.
   */
  size?: "default" | "wide";
  onboardingStep?: {
    current: number;
    total: number;
    label: string;
  };
};

/**
 * The dark panel beside the form on a computer. With no props it is the
 * general one (sign in, password pages, company setup). The sign-up page
 * passes its own words and its own lower half; "What happens next" stays for
 * both, because it is the part a new visitor needs.
 */
export function AuthHeroPanel({
  eyebrow = "Software for field service businesses",
  heading = "Run field operations with precision.",
  text = "Dispatch crews, manage jobs, and keep every technician connected — from the office to the job site.",
  below,
  steps = NEXT_STEPS,
}: {
  eyebrow?: string;
  heading?: string;
  text?: string;
  /** Replaces the three "what you can use on day one" cards. */
  below?: ReactNode;
  /** The "What happens next" list; the sign-up steps unless a screen further along passes its own. */
  steps?: readonly { readonly step: string; readonly title: string; readonly detail: string }[];
} = {}) {
  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-[#0A0A0A]">
      <div className="auth-grid pointer-events-none absolute inset-0 opacity-70" />
      <div className="auth-grid-fine pointer-events-none absolute inset-0 opacity-50" />
      <div className="auth-noise pointer-events-none absolute inset-0 opacity-40" />
      <div className="pointer-events-none absolute -left-24 -top-20 h-[480px] w-[480px] bg-[radial-gradient(circle_at_center,rgba(194,160,90,0.18)_0%,rgba(194,160,90,0.06)_38%,transparent_72%)]" />
      <div className="pointer-events-none absolute left-[28%] top-[38%] h-72 w-72 -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(circle_at_center,rgba(194,160,90,0.1)_0%,rgba(119,89,27,0.04)_45%,transparent_70%)]" />
      <div className="pointer-events-none absolute -bottom-28 right-8 h-96 w-96 bg-[radial-gradient(circle_at_center,rgba(119,89,27,0.12)_0%,rgba(194,160,90,0.04)_40%,transparent_68%)]" />
      <div className="pointer-events-none absolute bottom-[22%] left-[12%] h-56 w-56 bg-[radial-gradient(circle_at_center,rgba(194,160,90,0.08)_0%,transparent_65%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_85%_75%_at_50%_42%,transparent_0%,rgba(10,10,10,0.35)_58%,rgba(10,10,10,0.82)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C2A05A]/30 to-transparent" />

      <div className="relative z-10 flex h-full min-h-0 flex-col px-8 py-8 lg:px-10 lg:py-10 xl:px-12">
        <div className="auth-hero-enter shrink-0">
          <AltairLogo
            variant="white"
            size="lg"
            showWordmark
            className="drop-shadow-[0_2px_16px_rgba(194,160,90,0.18)]"
          />

          <div className="mt-8 max-w-lg xl:mt-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C2A05A]/90">{eyebrow}</p>
            <h2 className="mt-3 text-[1.75rem] font-semibold leading-[1.15] tracking-tight text-white xl:text-[2rem]">
              {heading}
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-neutral-400">{text}</p>
          </div>
        </div>

        <div className="auth-hero-enter mt-6 shrink-0 rounded-2xl border border-[#C2A05A]/34 bg-gradient-to-b from-[#242019] via-[#1C1A17] to-[#12100D] p-4 shadow-[0_16px_52px_rgba(0,0,0,0.58),0_6px_18px_rgba(0,0,0,0.38),0_0_0_1px_rgba(194,160,90,0.06),inset_0_1px_0_rgba(245,230,163,0.2)] xl:mt-8">
          <div className="flex items-center gap-2">
            <Radio className="h-3.5 w-3.5 text-[#C2A05A]" aria-hidden="true" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
              What happens next
            </span>
          </div>
          <ol className="mt-3 space-y-2.5">
            {steps.map((item) => (
              <li
                key={item.step}
                className="flex items-start gap-3 rounded-lg border border-[#C2A05A]/20 bg-gradient-to-b from-[#FFFCF6] via-[#FAF7F0] to-[#F3EDE2] px-3 py-2.5 shadow-[inset_0_2px_5px_rgba(0,0,0,0.08),0_6px_16px_rgba(0,0,0,0.32),0_2px_6px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.94)]"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] font-mono text-[11px] font-semibold text-[#F5E6A3]">
                  {item.step}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-[#0A0A0A]">{item.title}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-stone-600">
                    {item.detail}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-6 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pb-1 xl:mt-7">
          {below ?? PLATFORM_TIERS.map((platform) => (
            <div
              key={platform.tier}
              className={`auth-tier auth-feature group rounded-2xl border border-[#C2A05A]/22 bg-gradient-to-b from-[#FDF9F0] via-[#FAF7F0] to-[#F4EFE4] p-3.5 shadow-[0_14px_44px_rgba(0,0,0,0.42),0_5px_14px_rgba(0,0,0,0.24),0_0_0_1px_rgba(194,160,90,0.07),inset_0_1px_0_rgba(255,255,255,0.96)] transition-[border-color,box-shadow] duration-200 hover:border-[#C2A05A]/32 hover:shadow-[0_18px_50px_rgba(0,0,0,0.46),0_6px_16px_rgba(0,0,0,0.26),0_0_0_1px_rgba(194,160,90,0.1),inset_0_1px_0_rgba(255,255,255,0.98)] ${platform.accent}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p
                    className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${platform.labelColor}`}
                  >
                    {platform.tier}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500">{platform.tagline}</p>
                </div>
                <ClipboardList
                  className="h-3.5 w-3.5 shrink-0 text-stone-400 transition-colors group-hover:text-[#77591B]"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {platform.features.map((feature) => (
                  <div key={feature.title} className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <feature.icon
                        className="h-3.5 w-3.5 shrink-0 text-[#C2A05A]/90"
                        aria-hidden="true"
                      />
                      <p className="truncate text-xs font-semibold text-[#0A0A0A]">
                        {feature.title}
                      </p>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-stone-600">
                      {feature.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AuthMobileBrand() {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-stone-200/80 pb-5 lg:hidden">
      <AltairLogo variant="primary" size="sm" showWordmark />
      <p className="text-right text-[10px] font-medium uppercase tracking-[0.12em] text-stone-400">
        Field service software
      </p>
    </div>
  );
}

function OnboardingProgress({
  current,
  total,
  label,
}: {
  current: number;
  total: number;
  label: string;
}) {
  const progress = Math.round((current / total) * 100);

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between text-xs font-medium">
        <span className="text-slate-500">
          Step {current} of {total}
        </span>
        <span className="rounded-full bg-[#C2A05A]/10 px-2 py-0.5 text-[#77591B]">
          {label}
        </span>
      </div>
      <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-stone-100">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#77591B] to-[#C2A05A] transition-all duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

export function AuthPageSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 lg:h-dvh lg:flex-row lg:overflow-hidden">
      <div className="relative hidden min-h-0 flex-1 bg-[#0A0A0A] lg:block lg:max-w-[58%]">
        <div className="auth-grid pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative flex h-full flex-col justify-between px-10 py-10">
          <div className="animate-pulse space-y-6">
            <div className="h-10 w-24 rounded-md bg-neutral-800/80" />
            <div className="space-y-3 pt-2">
              <div className="h-2 w-32 rounded bg-neutral-800/60" />
              <div className="h-7 w-64 rounded bg-neutral-800" />
              <div className="h-4 w-full max-w-sm rounded bg-neutral-800/50" />
            </div>
          </div>
          <div className="animate-pulse space-y-3">
            <div className="h-24 rounded-xl bg-neutral-900/80" />
            <div className="h-28 rounded-xl bg-neutral-900/60" />
            <div className="h-28 rounded-xl bg-neutral-900/60" />
          </div>
        </div>
      </div>

      <div className="auth-panel-bg flex min-h-0 flex-1 flex-col bg-gradient-to-b from-stone-50/90 via-white to-stone-100/50">
        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
          <div className="w-full max-w-[400px] animate-pulse space-y-5">
            <div className="space-y-2">
              <div className="h-7 w-44 rounded-lg bg-stone-100" />
              <div className="h-4 w-full rounded bg-stone-50" />
            </div>
            <div className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm">
              <div className="space-y-4">
                <div className="h-10 rounded-lg bg-stone-50" />
                <div className="h-10 rounded-lg bg-stone-50" />
                <div className="h-11 rounded-lg bg-stone-100" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AuthShell({
  title,
  description,
  children,
  aboveCard,
  footer,
  belowFooter,
  heroPanel,
  formAnchorId,
  variant = "default",
  onboardingStep,
  size = "default",
}: AuthShellProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 lg:h-dvh lg:flex-row lg:overflow-hidden">
      <div className="hidden min-h-0 flex-1 lg:flex lg:max-w-[58%]">
        {heroPanel ?? <AuthHeroPanel />}
      </div>

      <div className="auth-panel-enter auth-panel-bg relative flex min-h-0 min-w-0 max-w-full flex-1 flex-col overflow-y-auto bg-gradient-to-br from-[#FAF7F2] via-[#FFFBF7] to-[#EDE8DF]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_85%_15%,rgba(194,160,90,0.07)_0%,transparent_55%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_10%_90%,rgba(119,89,27,0.05)_0%,transparent_50%)]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C2A05A]/25 to-transparent lg:hidden" />

        <div
          className={`relative flex min-h-full flex-1 flex-col justify-center px-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top,0px))] sm:px-8 sm:pb-8 sm:pt-8 lg:justify-start lg:px-10 lg:pb-10 xl:px-14 ${
            size === "wide" ? "lg:pt-[clamp(1.5rem,5vh,3.5rem)]" : "lg:pt-[clamp(2.5rem,11vh,5.5rem)]"
          }`}
        >
          <div className={`mx-auto w-full min-w-0 ${size === "wide" ? "max-w-[500px]" : "max-w-[420px]"}`}>
            <AuthMobileBrand />

            {variant === "onboarding" && onboardingStep ? (
              <div className="mt-5 lg:mt-0">
                <OnboardingProgress {...onboardingStep} />
              </div>
            ) : null}

            <div
              className={
                variant === "onboarding" && onboardingStep ? "" : "mt-5 lg:mt-0"
              }
            >
              <h1 className="text-[1.75rem] font-semibold tracking-tight text-[#0A0A0A] sm:text-[1.875rem]">
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-500">
                {description}
              </p>
            </div>

            {aboveCard ? (
              <div className="mt-4 min-w-0 space-y-4">{aboveCard}</div>
            ) : null}

            <div
              id={formAnchorId}
              className="mt-4 scroll-mt-6 rounded-2xl border border-stone-200/80 border-t-[3px] border-t-[#C2A05A]/65 bg-gradient-to-b from-white via-[#FFFCF8] to-[#FAF7F2] p-5 shadow-[0_4px_8px_rgba(10,10,10,0.06),0_12px_32px_rgba(10,10,10,0.1),0_32px_64px_rgba(119,89,27,0.1),0_0_28px_rgba(194,160,90,0.06)] ring-1 ring-[#C2A05A]/20 sm:p-6"
            >
              {children}
            </div>

            {footer ? (
              <div className="mt-5 text-center text-sm text-stone-500">{footer}</div>
            ) : null}

            {belowFooter ? <div className="min-w-0">{belowFooter}</div> : null}

            <p className="mt-6 hidden text-center text-[11px] tracking-wide text-stone-400 lg:block">
              © {new Date().getFullYear()} Altair · Built for trades and field service
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AuthField({
  label,
  id,
  hint,
  children,
}: {
  label: string;
  id: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-stone-700">
        {label}
      </label>
      {hint ? (
        <p className="mt-0.5 text-xs text-stone-400">{hint}</p>
      ) : null}
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

export function AuthInput(props: React.ComponentProps<"input">) {
  return (
    <input
      {...props}
      className={`min-h-12 w-full rounded-lg border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-[#0A0A0A] shadow-sm shadow-black/[0.02] outline-none transition-all duration-200 placeholder:text-stone-400 hover:border-stone-300 focus:border-[#A4823A] focus:ring-4 focus:ring-[#C2A05A]/10 focus-visible:border-[#A4823A] focus-visible:ring-4 focus-visible:ring-[#C2A05A]/10 disabled:cursor-not-allowed disabled:bg-stone-50 disabled:opacity-60 ${props.className ?? ""}`}
    />
  );
}

export function AuthSelect(props: React.ComponentProps<"select">) {
  return (
    <select
      {...props}
      className={`w-full rounded-lg border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-[#0A0A0A] shadow-sm shadow-black/[0.02] outline-none transition-all duration-200 hover:border-stone-300 focus:border-[#A4823A] focus:ring-4 focus:ring-[#C2A05A]/10 focus-visible:border-[#A4823A] focus-visible:ring-4 focus-visible:ring-[#C2A05A]/10 disabled:cursor-not-allowed disabled:bg-stone-50 disabled:opacity-60 ${props.className ?? ""}`}
    />
  );
}

export function AuthSubmitButton({
  pending,
  disabled = false,
  children,
  variant = "default",
}: {
  pending?: boolean;
  /** e.g. while the Turnstile security check has not produced a token yet. */
  disabled?: boolean;
  children: ReactNode;
  variant?: "default" | "gold";
}) {
  const className =
    variant === "gold"
      /* PRESTIGE: the primary CTA kept its own gold pair (#e5bd59 → #bc852c)
       * after #D4AF37 was retired from every accent around it, which left the
       * loudest control on the page as the only bright metallic gold left.
       * It now runs champagne-400 → brass-600 — still a lit top-to-bottom
       * metal so it reads as a raised control, just on the canonical ramp.
       * Dark label holds 5.3:1 on the darkest stop. */
      ? "group flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-[#d9c188] to-[#a4823a] px-4 py-2.5 text-sm font-semibold text-[#0e100d] shadow-[0_10px_26px_-12px_rgba(164,130,58,0.7),inset_0_1px_0_rgba(255,249,218,0.65)] ring-1 ring-[#e8d9ac]/40 transition-all duration-200 hover:-translate-y-0.5 hover:from-[#e8d9ac] hover:to-[#b8994c] hover:shadow-[0_14px_30px_-12px_rgba(164,130,58,0.8)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#c2a05a]/25 active:translate-y-0 active:scale-[0.99] disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-70 disabled:shadow-none disabled:active:scale-100"
      : "group flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-[#181c16] to-[#0d100c] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(10,10,10,0.22),0_5px_20px_rgba(119,89,27,0.2),inset_0_1px_0_rgba(232,217,172,0.16)] ring-1 ring-[#c2a05a]/30 transition-all duration-200 hover:-translate-y-0.5 hover:from-[#20261e] hover:to-[#121510] hover:shadow-[0_8px_24px_-10px_rgba(21,25,19,0.7),0_5px_22px_rgba(119,89,27,0.24)] hover:ring-[#c2a05a]/45 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#c2a05a]/20 active:translate-y-0 active:scale-[0.99] disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-70 disabled:shadow-none disabled:active:scale-100";

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className={className}
    >
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Please wait…</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function AuthMessage({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: ReactNode;
}) {
  const isError = tone === "error";
  const styles = isError
    ? "border-red-200/80 bg-red-50 text-red-700"
    : "border-emerald-200/80 bg-emerald-50 text-emerald-800";
  const Icon = isError ? AlertCircle : CheckCircle2;

  return (
    <div
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${styles}`}
      role="alert"
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}

export function AuthLink({
  href,
  children,
  variant = "default",
}: {
  href: string;
  children: ReactNode;
  variant?: "default" | "dark";
}) {
  const className =
    variant === "dark"
      ? "font-semibold text-[#e8d9ac] underline-offset-4 transition-colors hover:text-[#fff3c4] hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d9ac]/45"
      : "font-semibold text-[#77591B] underline-offset-4 transition-colors hover:text-[#7A5A07] hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/30";

  return (
    <Link
      href={href}
      className={className}
    >
      {children}
    </Link>
  );
}
