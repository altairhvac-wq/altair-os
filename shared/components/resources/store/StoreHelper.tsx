"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { type ReactNode, useState } from "react";
import { rememberStoreJob, setToolOwned, useOwnedTools, useStoreJob } from "@/shared/hooks/useOwnedTools";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { storeHaveLabel, storeJobLabel } from "@/shared/lib/store/analytics";
import { listBadge } from "@/shared/lib/store/badges";
import { DEFAULT_JOB, doorByJob, jobById, STORE_DOORS, TOOL_JOBS } from "@/shared/lib/store/jobs";
import { TIERS } from "@/shared/lib/store/tiers";
import { StoreBand, type StoreCard, storeButton, storeInk, storeLink, storeOutline, storeRing, storeTitle, ToolCard } from "./StoreParts";

/** Marking a tool as owned, from anywhere. Counted once per tap; taking it back is not counted. */
export function ownTool(slug: string, yes: boolean): void {
  setToolOwned(slug, yes);
  if (yes) trackEngagement("calculator_used", storeHaveLabel(slug));
}

const LIST_ID = "start";
/** The lists that are not one of the three doors: by the work, for the videos that link to them. */
const MORE_LISTS = TOOL_JOBS.filter((j) => !doorByJob(j.id));

/**
 * The top of the store (owner's redesign brief, 2026-12-26): three doors, "I am in school", "First service job" and
 * "I run calls solo", and under them the six tools that door opens, as photo cards in the order to buy them. A first
 * visitor on a phone should know in ten seconds where to start and what to skip.
 *
 * The page opens on "First service job": the Start Here six. The tool to buy first is the one card with a gold edge
 * and a gold button. Each card has one button; "I have it" lives on a tool's own page and in My bag, and a tool the
 * visitor already owns is marked here.
 *
 * A link can open it on one list (/tools?for=electrical), so a video about contactors lands on the right six. Those
 * lists by the work sit under the cards as "more short lists".
 */
export function StoreHelper({ items, intro, notice, disclosure, after }: { readonly items: readonly StoreCard[]; readonly intro: ReactNode; /** The one sentence that has to be seen before the first shop button. */ readonly notice: ReactNode; /** All of it, after the list. */ readonly disclosure: ReactNode; readonly after?: ReactNode }) {
  const remembered = useStoreJob();
  const [tapped, setTapped] = useState<string | null>(null);
  const have = useOwnedTools();
  const job = jobById(tapped ?? remembered) ?? jobById(DEFAULT_JOB)!;
  const door = doorByJob(job.id);
  const picks = job.picks.flatMap((slug) => items.find((i) => i.slug === slug) ?? []);
  const next = picks.find((p) => !have.includes(p.slug));
  const owned = picks.filter((p) => have.includes(p.slug)).length;
  const dark = storeInk.dark;

  const pick = (id: string) => {
    setTapped(id);
    rememberStoreJob(id);
    trackEngagement("calculator_used", storeJobLabel(id));
    const url = new URL(window.location.href);
    url.searchParams.set("for", id);
    window.history.replaceState(window.history.state, "", url);
    // On a phone the list is under the doors: bring it up, unless it is already in view.
    const list = document.getElementById(LIST_ID);
    if (list && list.getBoundingClientRect().top > window.innerHeight * 0.7) {
      list.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  };

  return (
    <section aria-labelledby="helper-title" id="helper" className="scroll-mt-24">
      <StoreBand kind="hero" width="app">
        {intro}
        <h2 id="helper-title" className={`mt-5 text-[15px] font-semibold sm:mt-6 ${dark.head}`}>Which one is you?</h2>
        {/* Three across on a phone too, so the first tools are on the first screen. */}
        <div role="group" aria-labelledby="helper-title" className="mt-2.5 grid grid-cols-3 gap-2 sm:mt-3 sm:gap-2.5">
          {STORE_DOORS.map((d) => {
            const on = d.job === job.id;
            return (
              <button
                key={d.job}
                type="button"
                aria-pressed={on}
                onClick={() => pick(d.job)}
                className={`flex min-h-[3.5rem] flex-col justify-center rounded-xl border px-3 py-2 text-left transition-colors sm:min-h-[4.5rem] sm:px-4 sm:py-3 ${storeRing.dark} ${on ? "border-[#c2a05a] bg-[linear-gradient(165deg,rgba(194,160,90,0.26),rgba(14,17,13,0.85))]" : "border-[rgba(230,227,220,0.22)] bg-[rgba(14,17,13,0.6)] hover:border-[#c2a05a]/60"}`}
              >
                <span className={`text-[14.5px] font-semibold leading-tight sm:text-[17px] ${dark.head}`}>{d.label}</span>
                <span className={`mt-1 hidden text-[14px] leading-snug sm:block ${on ? dark.strong : dark.body}`}>{d.hint}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 sm:mt-4">{notice}</div>

        <div id={LIST_ID} className="mt-6 scroll-mt-24 sm:mt-10">
          <h2 className={`${storeTitle} ${dark.head}`}>{door?.title ?? job.label}</h2>
          <div aria-live="polite" className="mt-2.5 max-w-[44rem]">
            <p className={`text-[15.5px] leading-relaxed sm:text-[16px] ${dark.strong}`}>{door?.lead ?? job.answer}</p>
            {picks.some((p) => p.tier !== null) ? (
              <p className={`mt-2 text-[13px] leading-relaxed ${dark.body}`}>
                {TIERS[1].mark} is {TIERS[1].words}, {TIERS[2].mark} is {TIERS[2].words}, {TIERS[3].mark} is {TIERS[3].words}. The price is the shop&rsquo;s.
              </p>
            ) : null}
            {owned ? (
              <p className={`mt-2 text-[15px] ${dark.body}`}>
                <b className={`font-semibold ${dark.head}`}>You have {owned} of {picks.length}.</b> {next ? `Next: the ${next.name}.` : "That is the whole list. Nothing here to buy."}
              </p>
            ) : null}
          </div>

          <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {picks.map((item) => (
              <li key={item.slug}>
                <ToolCard item={item} place="pick" badge={listBadge(item.slug, item.stage)} lead={item.slug === next?.slug} owned={have.includes(item.slug)} />
              </li>
            ))}
          </ol>

          <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
            <div role="group" aria-labelledby="more-lists" className="flex flex-wrap items-center gap-2">
              <p id="more-lists" className={`mr-1 text-[14px] font-semibold ${dark.body}`}>More short lists</p>
              {MORE_LISTS.map((j) => (
                <button key={j.id} type="button" aria-pressed={j.id === job.id} onClick={() => pick(j.id)} className={`${storeButton} ${storeRing.dark} ${j.id === job.id ? "border border-[#c2a05a] bg-[rgba(194,160,90,0.2)] text-[#fff9ea]" : storeOutline.dark}`}>
                  {j.label}
                </button>
              ))}
            </div>
            {job.more ? (
              <Link href={job.more.href} className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 text-[15px] ${storeLink.dark} ${storeRing.dark}`}>
                {job.more.label} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
              </Link>
            ) : null}
          </div>
          <div className="mt-5">{disclosure}</div>
          {after}
        </div>
      </StoreBand>
    </section>
  );
}
