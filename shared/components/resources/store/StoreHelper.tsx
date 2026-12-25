"use client";

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { type ReactNode, useState } from "react";
import { rememberStoreJob, setToolOwned, useOwnedTools, useStoreJob } from "@/shared/hooks/useOwnedTools";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { storeHaveLabel, storeJobLabel } from "@/shared/lib/store/analytics";
import { DEFAULT_JOB, jobById, TOOL_JOBS } from "@/shared/lib/store/jobs";
import { makerBuying } from "@/shared/lib/store/makers";
import { toolPath } from "@/shared/lib/store/paths";
import { BuyButton } from "./BuyButton";
import { BuySkip, StoreBand, type StoreCard, storeButton, storeCard, storeGold, storeInk, storeLink, storeOutline, storeRing, ToolPlate } from "./StoreParts";

/** Marking a tool as owned, from anywhere. Counted once per tap; taking it back is not counted. */
export function ownTool(slug: string, yes: boolean): void {
  setToolOwned(slug, yes);
  if (yes) trackEngagement("calculator_used", storeHaveLabel(slug));
}

/**
 * "What do you need tools for?": pick your work, get a short list in the order to buy it, each with when to buy it and
 * when not to. One question, one answer. "I have it" turns the list into theirs (and it is still theirs next visit), and
 * tells us what people already own.
 *
 * It fills two bands, the way the home page's question does: the dark first screen (the page's headline, the question,
 * the work you picked in gold, and the answer in words) and the warm-cream band under it (the tools, as white cards).
 * The tool to buy first is the one card with a gold edge and a gold button.
 *
 * A link can open it on one kind of work (/tools?for=electrical), so a video about contactors lands on the right list.
 */
export function StoreHelper({ items, intro, disclosure, after }: { readonly items: readonly StoreCard[]; readonly intro: ReactNode; readonly disclosure: ReactNode; readonly after?: ReactNode }) {
  const remembered = useStoreJob();
  const [tapped, setTapped] = useState<string | null>(null);
  const have = useOwnedTools();
  const job = jobById(tapped ?? remembered) ?? jobById(DEFAULT_JOB)!;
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
  };

  return (
    <section aria-labelledby="helper-title" id="helper" className="scroll-mt-24">
      <StoreBand kind="hero" width="app">
        {intro}
        <h2 id="helper-title" className={`mt-6 text-[15px] font-semibold ${dark.head}`}>What do you need tools for?</h2>
        <div role="group" aria-labelledby="helper-title" className="mt-3 flex flex-wrap gap-2">
          {TOOL_JOBS.map((j) => (
            <button key={j.id} type="button" aria-pressed={j.id === job.id} onClick={() => pick(j.id)} className={`${storeRing.dark} ${j.id === job.id ? storeGold : `${storeButton} ${storeOutline.dark}`}`}>
              {j.label}
            </button>
          ))}
        </div>
        <div aria-live="polite" className="mt-5 max-w-[44rem]">
          <p className={`text-[16px] leading-relaxed sm:text-[17px] ${dark.strong}`}>{job.answer}</p>
          {owned ? (
            <p className={`mt-2 text-[15px] ${dark.body}`}>
              <b className={`font-semibold ${dark.head}`}>You have {owned} of {picks.length}.</b> {next ? `Next: the ${next.name}.` : "That is the whole list. Nothing here to buy."}
            </p>
          ) : null}
        </div>
      </StoreBand>

      <StoreBand kind="light" width="app">
        {owned ? (
          <ul aria-label="In your bag" className="mb-5 flex flex-wrap gap-2">
            {picks.filter((p) => have.includes(p.slug)).map((item) => (
              <li key={item.slug} className="flex items-center rounded-lg border border-[#e4d9c4] bg-white pl-3.5">
                <Check aria-hidden="true" className="mr-2 h-4 w-4 shrink-0 text-emerald-700" />
                <Link href={toolPath(item.slug)} className={`rounded-sm text-[14px] font-semibold text-[#14120e] underline-offset-4 hover:underline ${storeRing.light}`}>{item.name}</Link>
                <button type="button" onClick={() => ownTool(item.slug, false)} className={`min-h-11 rounded-lg px-3.5 text-[13.5px] font-semibold text-stone-600 hover:text-[#14120e] ${storeRing.light}`}>
                  Undo<span className="sr-only">: {item.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {picks.map((item, i) => {
            if (have.includes(item.slug)) return null;
            const first = item.slug === next?.slug;
            const short = makerBuying(item.maker).short;
            return (
              <li key={item.slug}>
                <article className={`flex h-full flex-col p-5 ${storeCard.light} ${first ? "ring-2 ring-[#c2a05a]" : ""}`}>
                  <p className="mb-3 flex items-center justify-between text-[13px] font-semibold tabular-nums text-[#a4823a]">
                    <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                    {first ? <span className="rounded-full bg-[#c2a05a] px-2.5 py-0.5 text-[11px] font-semibold text-[#14120e]">{owned ? "Buy this next" : "Start here"}</span> : null}
                  </p>
                  <ToolPlate item={item} />
                  <div className="mt-3.5 border-t border-[#e4d9c4] pt-3.5">
                    <BuySkip verdict={item.verdict} />
                  </div>
                  {short ? <p className="mt-2.5 text-[13px] leading-snug text-stone-600">{short}</p> : null}
                  <div className="mt-auto flex items-center gap-2 pt-4">
                    <BuyButton link={item.buy[0]} slug={item.slug} name={item.name} place="pick" look={first ? "gold" : "ink"} />
                    <button type="button" onClick={() => ownTool(item.slug, true)} className={`${storeButton} ${storeOutline.light} shrink-0 ${storeRing.light}`}>
                      I have it<span className="sr-only">: {item.name}</span>
                    </button>
                  </div>
                  {item.buy[0].relationship === "sponsored" ? <p className="mt-2 text-[12.5px] font-semibold text-stone-600">Paid placement</p> : null}
                </article>
              </li>
            );
          })}
        </ol>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
          {disclosure}
          {job.more ? (
            <Link href={job.more.href} className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 text-[15px] ${storeLink.light} ${storeRing.light}`}>
              {job.more.label} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </Link>
          ) : null}
        </div>
        {after}
      </StoreBand>
    </section>
  );
}
