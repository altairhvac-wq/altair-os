"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { type ReactNode, useState } from "react";
import { rememberStoreJob, setToolOwned, useOwnedTools, useStoreJob } from "@/shared/hooks/useOwnedTools";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { storeHaveLabel, storeJobLabel } from "@/shared/lib/store/analytics";
import { BAG_NEEDS } from "@/shared/lib/store/bag";
import { listBadge } from "@/shared/lib/store/badges";
import { DEFAULT_JOB, doorByJob, jobById, STORE_DOORS, TOOL_JOBS } from "@/shared/lib/store/jobs";
import { TOOL_BAG_PATH } from "@/shared/lib/store/paths";
import { TIERS } from "@/shared/lib/store/tiers";
import { StoreBand, type StoreCard, storeButton, storeInk, storeLink, storeOutline, storeRing, ToolCard } from "./StoreParts";

/** Marking a tool as owned, from anywhere. Counted once per tap; taking it back is not counted. */
export function ownTool(slug: string, yes: boolean): void {
  setToolOwned(slug, yes);
  if (yes) trackEngagement("calculator_used", storeHaveLabel(slug));
}

const LIST_ID = "start";
/** The lists that are not one of the three doors: by the work, for the videos that link to them. */
const MORE_LISTS = TOOL_JOBS.filter((j) => !doorByJob(j.id));
/** A door at the top: one line, as tall as a thumb. */
const DOOR = "inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border px-3 text-[14px] font-semibold leading-tight transition-colors sm:px-4 sm:text-[15px]";
const DOOR_ON = "border-[#c2a05a] bg-[linear-gradient(165deg,rgba(194,160,90,0.3),rgba(14,17,13,0.85))] text-[#fff9ea]";
const DOOR_OFF = "border-[rgba(230,227,220,0.22)] bg-[rgba(14,17,13,0.6)] text-[#f3ebdd] hover:border-[#c2a05a]/60";

/**
 * The top of the store (owner's redesign brief, 2026-12-26): three doors, "I am in school", "First service job" and
 * "I run calls solo", and right under them the six tools that door opens, in the order to buy them.
 *
 * ============ THE TOOLS START UNDER THE MENU (owner, 2026-12-26) ============
 * "There's too many words on the page that drops the start of the actual items so far down. We need to make sure that
 * the headers don't take up our valuable space for our tools... The header needs to be compact and concise. We have had
 * this issue a lot and I keep having to repeat the same thing."
 * So above the first tool there is one small headline, the three doors on one line, and the one sentence Amazon needs
 * said before a shop link. Nothing else. What the list is for, the price tiers, the other lists, the whole disclosure
 * and the promises all come AFTER the tools. Do not put a title, a lead paragraph or a legend back above them.
 *
 * The page opens on "First service job": the Start Here six. The tool to buy first is the one card with a gold edge
 * and a gold button. A link can open it on one list (/tools?for=electrical), so a video about contactors lands on the
 * right six; that list then shows as a fourth door.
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
    // A list picked from under the cards: back up to the cards it changed.
    const list = document.getElementById(LIST_ID);
    if (list && list.getBoundingClientRect().top < 0) {
      list.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  };

  return (
    <section aria-labelledby="helper-title" id="helper" className="scroll-mt-24">
      <StoreBand kind="hero" width="app" tight>
        {intro}
        <h2 id="helper-title" className="sr-only">Which one is you?</h2>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 sm:mt-3">
          {/* One line, always. On a phone a fourth door would wrap and push the tools down, so there the row slides sideways and the open list comes first. */}
          <div role="group" aria-labelledby="helper-title" className="flex min-w-0 gap-2 max-sm:-mx-4 max-sm:-my-1 max-sm:w-[calc(100%+2rem)] max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-4 max-sm:py-1 max-sm:[scrollbar-width:none] sm:flex-wrap [&::-webkit-scrollbar]:hidden">
            {STORE_DOORS.map((d) => (
              <button key={d.job} type="button" aria-pressed={d.job === job.id} aria-label={d.label} onClick={() => pick(d.job)} className={`${DOOR} ${storeRing.dark} ${d.job === job.id ? DOOR_ON : DOOR_OFF}`}>
                <span className="sm:hidden">{d.short}</span>
                <span className="hidden sm:inline">{d.label}</span>
              </button>
            ))}
            {/* A list opened from a link or from under the cards shows as a fourth door, so the page says what it is showing. */}
            {door ? null : (
              <button type="button" aria-pressed="true" onClick={() => pick(job.id)} className={`${DOOR} max-sm:order-first ${storeRing.dark} ${DOOR_ON}`}>
                {job.label}
              </button>
            )}
          </div>
          <div className="min-w-0">{notice}</div>
        </div>

        <div id={LIST_ID} className="mt-3 scroll-mt-24 sm:mt-4">
          <h2 className="sr-only">{door?.title ?? job.label}</h2>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {picks.map((item) => (
              <li key={item.slug}>
                <ToolCard item={item} place="pick" badge={listBadge(item.slug, item.stage)} lead={item.slug === next?.slug} owned={have.includes(item.slug)} />
              </li>
            ))}
          </ol>

          {/* The whole bag (owner, 2026-12-27): the first thing after the six, and one tap. */}
          <Link href={TOOL_BAG_PATH} className={`mt-4 flex min-h-12 items-center justify-between gap-3 rounded-xl border border-[#c2a05a]/60 bg-[linear-gradient(165deg,rgba(50,42,25,0.6),rgba(14,17,13,0.92))] px-4 py-2.5 text-[15px] font-semibold leading-snug text-[#fff9ea] hover:border-[#c2a05a] ${storeRing.dark}`}>
            <span>Build your whole bag <span className={`font-normal ${dark.body}`}>{BAG_NEEDS.length} tools, with where to save and where to spend</span></span>
            <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#c2a05a]" />
          </Link>

          {/* Everything said about the list comes after the list. */}
          <div aria-live="polite" className="mt-5 max-w-[46rem]">
            <p className={`text-[15.5px] leading-relaxed ${dark.strong}`}>{job.answer}</p>
            {owned ? (
              <p className={`mt-2 text-[15px] ${dark.body}`}>
                <b className={`font-semibold ${dark.head}`}>You have {owned} of {picks.length}.</b> {next ? `Next: the ${next.name}.` : "That is the whole list. Nothing here to buy."}
              </p>
            ) : null}
            {picks.some((p) => p.tier !== null) ? (
              <p className={`mt-2 text-[13px] leading-relaxed ${dark.body}`}>
                {TIERS[1].mark} is {TIERS[1].words}, {TIERS[2].mark} is {TIERS[2].words}, {TIERS[3].mark} is {TIERS[3].words}. The price is the shop&rsquo;s.
              </p>
            ) : null}
          </div>

          <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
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
