"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Briefcase, Building2, Check, GraduationCap, HardHat, House, Plus, Wrench } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { BuyButton } from "@/shared/components/resources/store/BuyButton";
import { BagLink } from "@/shared/components/resources/store/StoreBag";
import { pictureOf, type StoreCard, TierMark } from "@/shared/components/resources/store/StoreParts";
import { rememberStoreJob, setToolPlanned, useOwnedTools, usePlannedTools, useStoreJob } from "@/shared/hooks/useOwnedTools";
import { ART_NOTE, artSrc, toolArtSrc } from "@/shared/lib/store/art";
import { listBadge } from "@/shared/lib/store/badges";
import { FEATURED, jobById, TOOL_JOBS } from "@/shared/lib/store/jobs";
import { TOOL_BUILDER_PATH, toolPath } from "@/shared/lib/store/paths";
import { type PriceTier, TIERS } from "@/shared/lib/store/tiers";
import { openList, PICKS_ID, showPicks } from "./openList";
import { EYEBROW, GOLD, OUTLINE, RING, SERIF, WIDE } from "./look";

/** The builder's first three questions, asked here too. The last step opens the full builder on the finished list. */
const CAREERS = [
  { id: "student", label: "Student", icon: GraduationCap },
  { id: "apprentice", label: "First Job", icon: Briefcase },
  { id: "experienced", label: "Experienced", icon: HardHat },
] as const;
const WORK = [
  { id: "residential", label: "Service Calls", icon: House },
  { id: "commercial", label: "Commercial", icon: Building2 },
  { id: "installation", label: "Installation", icon: Wrench },
] as const;
/** `money` is the builder's planning budget in dollars, 0 for no limit. */
const BUDGETS: readonly { readonly id: PriceTier; readonly label: string; readonly money: number }[] = [
  { id: 1, label: "Keep it low", money: 750 },
  { id: 2, label: "Middle", money: 1500 },
  { id: 3, label: "Buy it once", money: 0 },
];
const STEPS = ["Career", "Trade", "Budget", "Your Kit"] as const;
const QUESTIONS = ["Where are you in your career?", "What work will you do?", "How much can you spend?", "Your kit is ready."] as const;
const OPTION = `flex min-h-[4.75rem] flex-col items-center justify-center gap-1.5 rounded-lg border border-[#c9a34e]/30 bg-[#14130f] px-2 text-center text-[13px] font-semibold leading-tight text-[#f3ecdb] hover:border-[#f1d58b] ${RING}`;

function Stepper() {
  const [step, setStep] = useState(0);
  const [career, setCareer] = useState<string>("apprentice");
  const [work, setWork] = useState<string>("residential");
  const [budget, setBudget] = useState(0);
  return (
    <div className="rounded-xl border border-[#c9a34e]/40 bg-[rgba(11,10,8,0.94)] p-3.5 shadow-[0_28px_60px_-30px_rgba(0,0,0,0.9)] sm:p-4">
      <ol className="grid grid-cols-4 gap-1">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button type="button" disabled={i > step} aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)} className={`flex min-h-11 w-full items-center justify-center gap-1.5 rounded-md text-[11.5px] font-semibold sm:text-[12px] ${i <= step ? "text-[#f6ecd2]" : "text-[#8d8471]"} ${RING}`}>
              <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${i <= step ? "bg-[#e2bd66] text-[#17140a]" : "bg-[#2a2720] text-[#8d8471]"}`}>{i + 1}</span>
              {label}
            </button>
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="mt-3 text-[14px] font-semibold text-[#fbf7ec]">{QUESTIONS[step]}</p>
      <div className="mt-2.5 grid grid-cols-3 gap-2.5">
        {step === 0
          ? CAREERS.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" onClick={() => { setCareer(id); setStep(1); }} className={OPTION}>
                <Icon aria-hidden="true" className="h-6 w-6 text-[#e2bd66]" strokeWidth={1.6} /> {label}
              </button>
            ))
          : null}
        {step === 1
          ? WORK.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" onClick={() => { setWork(id); setStep(2); }} className={OPTION}>
                <Icon aria-hidden="true" className="h-6 w-6 text-[#e2bd66]" strokeWidth={1.6} /> {label}
              </button>
            ))
          : null}
        {step === 2
          ? BUDGETS.map(({ id, label, money }) => (
              <button key={id} type="button" onClick={() => { setBudget(money); setStep(3); }} className={OPTION}>
                <span aria-hidden="true" className="text-[18px] font-bold text-[#e2bd66]">{TIERS[id].mark}</span> {label}
              </button>
            ))
          : null}
        {step === 3 ? (
          <div className="col-span-3 flex min-h-[4.75rem] flex-wrap items-center gap-2.5">
            <p className="min-w-[9rem] flex-1 text-[13.5px] leading-snug text-[#eee8da]">
              Your list, in the order to buy it.
            </p>
            {/* A full load on purpose: the builder reads the answers from the address. */}
            <a href={`${TOOL_BUILDER_PATH}?career=${career}&work=${work}&budget=${budget}`} data-track="store-builder-kit" className={`${GOLD} min-h-11 text-[14px]`}>
              See My Kit <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </a>
            <button type="button" onClick={() => setStep(0)} className={`${OUTLINE} min-h-11 px-3.5 text-[14px]`}>
              Start over
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** One tool: the picture is about half the card, then the name, the price band, one reason and the three ways on. */
function FeaturedCard({ item, badge, planned, owned }: { readonly item: StoreCard; readonly badge: string; readonly planned: boolean; readonly owned: boolean }) {
  const link = item.buy[0];
  const picture = pictureOf(item);
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border border-[#c9a34e]/45 bg-[linear-gradient(180deg,#191711_0%,#0e0d0a_100%)]">
      <Link href={toolPath(item.slug)} tabIndex={-1} aria-hidden="true" className={`relative block aspect-square ${picture ? "bg-white" : "bg-[#121110]"}`}>
        {picture?.own ? (
          // Our own photo, already a small square, served from our storage.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={picture.src} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain p-2" />
        ) : (
          <Image src={picture ? picture.src : toolArtSrc(item.slug, item.category)} alt="" fill sizes="(min-width: 1280px) 270px, (min-width: 768px) 33vw, 76vw" className={picture ? "object-contain p-2" : "object-cover"} />
        )}
        <span className="absolute right-2 top-2 rounded-full bg-[#e2bd66] px-2.5 py-1 text-[11px] font-bold leading-none text-[#17140a]">{badge}</span>
        {picture ? null : <span className="absolute bottom-0 left-0 rounded-tr-md bg-[rgba(9,8,6,0.82)] px-2 py-1 text-[10.5px] leading-tight text-[#cfc5ae]">Illustration, not the actual product</span>}
      </Link>
      <div className="flex flex-1 flex-col p-3">
        <h3 className="text-[15.5px] font-bold leading-snug text-[#fbf7ec]">
          <Link href={toolPath(item.slug)} className={`rounded-sm hover:text-[#f1d58b] ${RING}`}>{item.name}</Link>
        </h3>
        <p className="mt-0.5 flex items-baseline justify-between gap-2 text-[13px] leading-snug text-[#cfc5ae]">
          <span className="min-w-0">{item.kind}</span>
          {item.tier ? <span className="shrink-0 text-[14px]"><TierMark tier={item.tier} /></span> : null}
        </p>
        <p className="mt-2 line-clamp-3 text-[13px] leading-snug text-[#eee8da]">
          <b className="font-semibold text-[#f1d58b]">Buy it if</b> {item.verdict.buy.charAt(0).toLowerCase() + item.verdict.buy.slice(1)}
        </p>
        <div className="mt-auto pt-3">
          <BuyButton link={link} slug={item.slug} name={item.name} place="pick" look="gold" tone="dark" className="w-full" />
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold">
            {owned ? (
              <span className="inline-flex min-h-11 items-center gap-1.5 text-emerald-300">
                <Check aria-hidden="true" className="h-4 w-4" /> You have it
              </span>
            ) : (
              <button type="button" aria-pressed={planned} onClick={() => setToolPlanned(item.slug, !planned)} className={`inline-flex min-h-11 items-center gap-1.5 rounded-sm ${planned ? "text-emerald-300" : "text-[#f3ecdb] hover:text-[#f1d58b]"} ${RING}`}>
                {planned ? <Check aria-hidden="true" className="h-4 w-4" /> : <Plus aria-hidden="true" className="h-4 w-4 text-[#e2bd66]" />}
                {planned ? "In My Tool Bag" : "Add to My Tool Bag"}
                <span className="sr-only">: {item.name}</span>
              </button>
            )}
            <Link href={toolPath(item.slug)} className={`inline-flex min-h-11 items-center rounded-sm text-[#cfc5ae] underline decoration-[#c9a34e]/50 underline-offset-4 hover:text-[#f1d58b] ${RING}`}>
              Guide<span className="sr-only">: buying guide for the {item.name}</span>
            </Link>
          </div>
          {link.relationship === "sponsored" ? <p className="text-[12px] font-semibold text-[#cfc5ae]">Paid placement</p> : null}
        </div>
      </div>
    </article>
  );
}

/**
 * The tool kit builder (mockup 1's band) and the tools under it. Nothing is sent anywhere and no AI is asked. Before
 * anyone picks a short list, the tools shown are the mockup's featured five.
 */
export function KitAndPicks({ items, notice }: { readonly items: readonly StoreCard[]; readonly notice: ReactNode }) {
  const job = jobById(useStoreJob());
  const have = useOwnedTools();
  const plan = usePlannedTools();

  // A shared link to one list (a video about contactors links /tools?for=electrical) lands on that list.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("for") && !window.location.hash) {
      document.getElementById(PICKS_ID)?.scrollIntoView({ block: "start" });
    }
  }, []);

  const find = (slug: string) => items.find((i) => i.slug === slug);
  const shown = job
    ? job.picks.flatMap((slug) => { const item = find(slug); return item ? [{ item, badge: listBadge(item.slug, item.stage) as string }] : []; })
    : FEATURED.flatMap(({ slug, badge }) => { const item = find(slug); return item ? [{ item, badge }] : []; });
  const owned = shown.filter((s) => have.includes(s.item.slug)).length;

  const featured = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("for");
    url.hash = "";
    window.history.replaceState(window.history.state, "", url);
    rememberStoreJob("");
  };

  return (
    <>
      <section aria-labelledby="builder-title" id="builder" className="relative isolate scroll-mt-20 overflow-hidden border-y border-[#c9a34e]/35 bg-[#0d0c09]">
        <div className="relative h-56 sm:h-72 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[40%]">
          <Image src={artSrc("kit-tech")} alt="Illustration: a technician taking a reading at a condensing unit" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover object-[72%_15%] lg:object-[60%_30%]" />
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(0deg,#0d0c09_0%,transparent_40%)] lg:bg-[linear-gradient(90deg,#0d0c09_0%,rgba(13,12,9,0)_45%)]" />
        </div>
        <div className={`${WIDE} relative grid gap-5 pb-8 lg:grid-cols-[19rem_minmax(0,29rem)_1fr] lg:items-center lg:gap-7 lg:py-9`}>
          <div>
            <p className={EYEBROW}>Build your tool bag</p>
            <h2 id="builder-title" className={`${SERIF} mt-2 text-[1.9rem] leading-[1.08] text-[#fbf7ec] sm:text-[2.3rem]`}>Your Personalized HVAC Tool Kit</h2>
            <p className="mt-2.5 max-w-[26rem] text-[14.5px] leading-relaxed text-[#e4ddcc]">Answer a few quick questions and get a tool list for your work, your budget and your experience.</p>
            <Link href={TOOL_BUILDER_PATH} data-track="store-builder-whole" className={`${GOLD} mt-4`}>
              Start the Tool Bag Builder <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </Link>
          </div>
          <Stepper />
        </div>
      </section>

      <section aria-labelledby="picks-title" id={PICKS_ID} className="scroll-mt-20 bg-[#0b0a08] py-9 sm:py-11">
        <div className={WIDE}>
          <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
            <div>
              <h2 id="picks-title" className={`${SERIF} text-[1.75rem] leading-[1.1] text-[#fbf7ec] sm:text-[2.25rem]`}>{job ? `${job.label}: what to buy, in order` : "Featured Tools"}</h2>
              <p aria-live="polite" className="mt-1.5 max-w-[46rem] text-[14.5px] leading-relaxed text-[#d9d2c2]">{job ? job.answer : "Five tools people ask about, and who should buy each one."}</p>
              {job && owned ? (
                <p className="mt-1 text-[14px] text-[#f3ecdb]">
                  <b className="font-semibold">You have {owned} of {shown.length}.</b>
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-4">
              <BagLink />
              <a href="#shelf" className={`${OUTLINE} min-h-11`}>
                View All Products <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </a>
            </div>
          </div>
          <div className="mt-3">{notice}</div>

          <ul style={{ ["--n" as string]: Math.max(shown.length, 5) }} className="mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto max-md:-mx-4 max-md:scroll-px-4 max-md:px-4 max-md:pb-2 md:grid md:grid-cols-3 md:overflow-visible xl:grid-cols-[repeat(var(--n),minmax(0,1fr))]">
            {shown.map(({ item, badge }) => (
              <li key={item.slug} className="w-[76%] shrink-0 snap-start sm:w-[46%] md:w-auto">
                <FeaturedCard item={item} badge={badge} planned={plan.includes(item.slug)} owned={have.includes(item.slug)} />
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-[12px] leading-snug text-[#a89f8a]">
            {ART_NOTE} {TIERS[1].mark} is {TIERS[1].words}, {TIERS[2].mark} is {TIERS[2].words}, {TIERS[3].mark} is {TIERS[3].words}. The shop&rsquo;s price is the one that counts.
          </p>

          <div role="group" aria-label="Short lists by the work you do" className="mt-4 flex items-center gap-2 max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 max-md:pb-1 max-md:[scrollbar-width:none] md:flex-wrap">
            {[{ id: "", label: "Featured" }, ...TOOL_JOBS].map((j) => {
              const on = (job?.id ?? "") === j.id;
              return (
                <button key={j.id || "featured"} type="button" aria-pressed={on} onClick={() => { if (!j.id) return featured(); openList(j.id); showPicks(); }} className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-[13.5px] font-semibold ${on ? "border-[#e2bd66] bg-[#c9a34e]/20 text-[#fff9ea]" : "border-[rgba(230,227,220,0.22)] text-[#f3ecdb] hover:border-[#c9a34e]"} ${RING}`}>
                  {j.label}
                </button>
              );
            })}
          </div>
          {job?.more ? (
            <Link href={job.more.href} className={`mt-2 inline-flex min-h-11 items-center gap-1.5 text-[14.5px] font-semibold text-[#f1d58b] hover:underline ${RING}`}>
              {job.more.label} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </Link>
          ) : null}
        </div>
      </section>
    </>
  );
}
