import {
  BarChart3,
  Bot,
  CalendarDays,
  CircleDollarSign,
  ClipboardCheck,
  CreditCard,
  FileText,
  LockKeyhole,
  MonitorSmartphone,
  Radio,
  ReceiptText,
  ShieldCheck,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { AltairLogo } from "@/shared/components/brand/AltairLogo";
import { GearMotif } from "./GearMotif";
import { HeroCommercialVideo } from "./HeroCommercialVideo";
import { LoginProductPreviews } from "./LoginProductPreviews";
import { FreeLength } from "@/shared/components/marketing/FoundingOfferContext";

export const LOGIN_HERO_TITLE =
  "Run your HVAC or field service business from one system.";

export const LOGIN_HERO_SUBCOPY =
  "Calls, customers, jobs, dispatch, estimates, invoices and payments live on one record. The office and the field see the same day, and nothing gets typed twice.";

type WorkflowStage = {
  label: string;
  icon: LucideIcon;
};

const WORKFLOW_STAGES: WorkflowStage[] = [
  { label: "Lead", icon: Users },
  { label: "Estimate", icon: FileText },
  { label: "Schedule", icon: CalendarDays },
  { label: "Dispatch", icon: Radio },
  { label: "Field Work", icon: Wrench },
  { label: "Invoice", icon: ReceiptText },
  { label: "Payment", icon: CreditCard },
  { label: "Close Out", icon: ClipboardCheck },
];

const BENEFITS = [
  {
    title: "Never lose another customer",
    description: "Every lead has a next step and a log of calls and notes. AI can draft the follow-up for you to send.",
    outcome: "Smarter CRM",
    icon: Bot,
  },
  {
    title: "Dispatch with confidence",
    description: "One board for the day, which technicians are on a job, and a map of the work.",
    outcome: "Efficient operations",
    icon: Radio,
  },
  {
    title: "Get paid faster",
    description: "Invoices from the finished job, card payments by link once Stripe is connected, and a reminder when one goes unpaid.",
    outcome: "Faster cash flow",
    icon: CircleDollarSign,
  },
  {
    title: "Know your business",
    description: "Revenue, what is owed, technician performance and job profit, from the records your team already keeps.",
    outcome: "Clear decisions",
    icon: BarChart3,
  },
] as const;

const TRIAL_TRUST_TITLE = "14 days free";

const TRUST_ITEMS = [
  {
    title: "Built for HVAC & field service",
    detail: "Designed around real service workflows",
    icon: Wrench,
  },
  {
    title: "Secure workspace access",
    detail: "Authenticated tenant data",
    icon: ShieldCheck,
  },
  {
    title: "Works anywhere",
    detail: "Desktop, tablet, and mobile",
    icon: MonitorSmartphone,
  },
  {
    title: TRIAL_TRUST_TITLE,
    detail: "No credit card required",
    icon: LockKeyhole,
  },
] as const;

function FieldServiceHero() {
  return (
    <figure className="auth-panel-enter relative overflow-hidden rounded-[1.4rem] border border-white/10 bg-[#131712] shadow-[0_28px_80px_-34px_rgba(0,0,0,0.9),0_0_0_1px_rgba(194,160,90,0.08)_inset]">
      <HeroCommercialVideo />
    </figure>
  );
}

function ControlLoop() {
  return (
    <section aria-labelledby="altair-control-loop-title" className="login-command-card relative overflow-hidden rounded-[1.35rem] border border-white/10 bg-[#121611]/92 px-4 py-4 shadow-[0_24px_60px_-34px_rgba(0,0,0,0.9),0_0_0_1px_rgba(194,160,90,0.06)_inset] sm:px-5">
      <div className="login-scan-line pointer-events-none absolute inset-x-0 top-0 h-px" />
      <h2 id="altair-control-loop-title" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c2a05a]">
        Altair Control Loop
      </h2>
      <p className="mt-1 text-[10px] text-slate-400 sm:hidden">Swipe to follow the full workflow →</p>
      <div
        className="mt-3 overflow-x-auto pb-1 outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-[#c2a05a]/40 [&::-webkit-scrollbar]:hidden"
        tabIndex={0}
        role="region"
        aria-label="Horizontal workflow. Swipe or use arrow keys to view all stages."
      >
        <div className="relative min-w-[560px]">
          <span className="login-control-loop-signal" aria-hidden="true" />
          <ol className="login-control-loop-track relative grid grid-cols-8 gap-1 pt-1">
            {WORKFLOW_STAGES.map((stage) => (
              <li key={stage.label} className="relative z-10 text-center">
                <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-[#c2a05a]/28 bg-[#10120e] text-[#d9c188] shadow-[0_6px_18px_rgba(0,0,0,0.35),0_0_0_3px_rgba(194,160,90,0.035)]">
                  <stage.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="mt-2 block whitespace-nowrap text-[10px] font-semibold text-slate-200">{stage.label}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function Benefits() {
  return (
    <section aria-label="Altair benefits" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {BENEFITS.map((benefit) => (
        <article key={benefit.title} className="group flex min-h-44 flex-col rounded-2xl border border-white/[0.09] bg-gradient-to-br from-white/[0.055] to-white/[0.025] p-4 transition-all duration-300 hover:-translate-y-1 hover:border-[#c2a05a]/25 hover:bg-white/[0.06]">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#c2a05a]/20 bg-[#10120e] text-[#dabb55]">
              <benefit.icon className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <h2 className="pt-1 text-sm font-semibold leading-5 text-white">{benefit.title}</h2>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-400">{benefit.description}</p>
          <p className="mt-auto pt-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#c2a05a]">{benefit.outcome}</p>
        </article>
      ))}
    </section>
  );
}

function TrustBar() {
  return (
    <section aria-label="Why teams choose Altair" className="grid gap-px overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.09] sm:grid-cols-2 xl:grid-cols-4">
      {TRUST_ITEMS.map((item) => (
        <div key={item.title} className="flex items-center gap-3 bg-[#10120e] px-4 py-3.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#c2a05a]/22 text-[#dabb55]">
            <item.icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-slate-100">
              {/* The trial's length is the founding offer's months while one is open. */}
              {item.title === TRIAL_TRUST_TITLE ? (
                <>
                  <FreeLength>14 days</FreeLength> free
                </>
              ) : (
                item.title
              )}
            </span>
            <span className="mt-0.5 block text-[10px] leading-4 text-slate-400">{item.detail}</span>
          </span>
        </div>
      ))}
    </section>
  );
}

type LoginMarketingPanelProps = {
  hideHeader?: boolean;
  /**
   * The hero line is the page's main heading on the logged-out homepage,
   * where the form's own "Welcome." is secondary. On /login the form stays
   * the h1 and this stays an h2.
   */
  heroHeading?: "h1" | "h2";
};

export function LoginMarketingPanel({ hideHeader = false, heroHeading = "h2" }: LoginMarketingPanelProps = {}) {
  const HeroHeading = heroHeading;
  return (
    <section className="relative min-h-full overflow-hidden bg-[#0a0b09] text-white">
      <div className="auth-grid pointer-events-none absolute inset-0 opacity-30" />
      <div className="auth-noise pointer-events-none absolute inset-0 opacity-20" />
      <GearMotif className="absolute -right-52 -top-52 h-[44rem] w-[44rem] opacity-[0.05]" />
      <div className="pointer-events-none absolute -left-56 top-24 h-[38rem] w-[38rem] rounded-full bg-[radial-gradient(circle,rgba(116,106,81,0.1)_0%,transparent_68%)]" />

      <div className="relative mx-auto max-w-[1160px] px-5 py-7 sm:px-8 sm:py-9 lg:px-8 xl:px-10">
        {hideHeader ? null : (
          <header className="flex items-center justify-between gap-4">
            <AltairLogo variant="white" size="lg" showWordmark className="drop-shadow-[0_3px_18px_rgba(194,160,90,0.2)]" />
            <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-white/10 bg-white/[0.045] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-300 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#c2a05a] shadow-[0_0_10px_rgba(194,160,90,0.7)]" />
              Operations connected
            </span>
          </header>
        )}

        <div className={`grid items-center gap-7 xl:grid-cols-[0.88fr_1.12fr] ${hideHeader ? "mt-2" : "mt-8"}`}>
          <div className="auth-hero-enter">
            <p className="text-[10px] font-semibold uppercase tracking-[0.19em] text-[#c2a05a]">HVAC and field service software</p>
            <HeroHeading className="mt-4 text-[clamp(2.4rem,4.5vw,4.5rem)] font-semibold leading-[1.02] tracking-[-0.05em] text-[#fafaf8]">{LOGIN_HERO_TITLE}</HeroHeading>
            <p className="mt-5 max-w-xl text-sm leading-6 text-slate-300 sm:text-[15px] sm:leading-7">{LOGIN_HERO_SUBCOPY}</p>
          </div>
          <FieldServiceHero />
        </div>

        <div className="mt-5 space-y-3">
          <ControlLoop />
          <Benefits />
        </div>

        <div className="mt-7 space-y-3">
          <LoginProductPreviews />
          <TrustBar />
        </div>
      </div>
    </section>
  );
}
