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
import { BuySkip, type StoreCard, storeLink, storeOutline, storePill, storeRing, ToolPlate } from "./StoreParts";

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
 * A link can open it on one kind of work (/tools?for=electrical), so a video about contactors lands on the right list.
 */
export function StoreHelper({ items, disclosure }: { readonly items: readonly StoreCard[]; readonly disclosure: ReactNode }) {
  const remembered = useStoreJob();
  const [tapped, setTapped] = useState<string | null>(null);
  const have = useOwnedTools();
  const job = jobById(tapped ?? remembered) ?? jobById(DEFAULT_JOB)!;
  const picks = job.picks.flatMap((slug) => items.find((i) => i.slug === slug) ?? []);
  const next = picks.find((p) => !have.includes(p.slug));
  const owned = picks.filter((p) => have.includes(p.slug)).length;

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
      <h2 id="helper-title" className="text-[17px] font-semibold text-[#0A0A0A]">What do you need tools for?</h2>
      <div role="group" aria-labelledby="helper-title" className="mt-2.5 flex flex-wrap gap-2">
        {TOOL_JOBS.map((j) => (
          <button
            key={j.id}
            type="button"
            aria-pressed={j.id === job.id}
            onClick={() => pick(j.id)}
            className={`${storePill} ${storeRing} ${j.id === job.id ? "bg-[#0A0A0A] text-white" : storeOutline}`}
          >
            {j.label}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-6 max-w-[44rem]">
        <p className="text-[18px] leading-[1.45] text-[#0A0A0A] sm:text-[20px]">{job.answer}</p>
        {owned ? (
          <p className="mt-2 text-[15px] text-stone-700">
            <b className="font-semibold text-[#0A0A0A]">You have {owned} of {picks.length}.</b> {next ? `Next: the ${next.name}.` : "That is the whole list. Nothing here to buy."}
          </p>
        ) : null}
      </div>

      {owned ? (
        <ul aria-label="In your bag" className="mt-4 flex flex-wrap gap-2">
          {picks.filter((p) => have.includes(p.slug)).map((item) => (
            <li key={item.slug} className="flex items-center rounded-full border border-stone-200 bg-white pl-3.5">
              <Check aria-hidden="true" className="mr-2 h-4 w-4 shrink-0 text-emerald-700" />
              <Link href={toolPath(item.slug)} className={`rounded-sm text-[14px] font-semibold text-[#0A0A0A] underline-offset-4 hover:underline ${storeRing}`}>{item.name}</Link>
              <button type="button" onClick={() => ownTool(item.slug, false)} className={`min-h-11 rounded-full px-3.5 text-[13.5px] font-semibold text-stone-600 hover:text-[#0A0A0A] ${storeRing}`}>
                Undo<span className="sr-only">: {item.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <ol className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {picks.map((item, i) => {
          if (have.includes(item.slug)) return null;
          const first = item.slug === next?.slug;
          const short = makerBuying(item.maker).short;
          return (
            <li key={item.slug}>
              <article className={`flex h-full flex-col rounded-2xl border bg-white p-5 ${first ? "border-[#A4823A]" : "border-stone-200"}`}>
                <p className="mb-3 flex items-center justify-between text-[13px] font-semibold tabular-nums text-stone-500">
                  <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                  {first ? <span className="rounded-full bg-[#0A0A0A] px-2.5 py-1 text-[12px] text-white">{owned ? "Buy this next" : "Start here"}</span> : null}
                </p>
                <ToolPlate item={item} />
                <div className="mt-3.5 border-t border-stone-200 pt-3.5">
                  <BuySkip verdict={item.verdict} />
                </div>
                {short ? <p className="mt-2.5 text-[13px] leading-snug text-stone-600">{short}</p> : null}
                <div className="mt-auto flex items-center gap-2 pt-4">
                  <BuyButton link={item.buy[0]} slug={item.slug} name={item.name} place="pick" />
                  <button type="button" onClick={() => ownTool(item.slug, true)} className={`${storePill} ${storeOutline} shrink-0 ${storeRing}`}>
                    I have it<span className="sr-only">: {item.name}</span>
                  </button>
                </div>
                {item.buy[0].relationship === "sponsored" ? <p className="mt-2 text-[12.5px] font-semibold text-stone-600">Paid placement</p> : null}
              </article>
            </li>
          );
        })}
      </ol>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
        {disclosure}
        {job.more ? (
          <Link href={job.more.href} className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 text-[15px] ${storeLink} ${storeRing}`}>
            {job.more.label} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
          </Link>
        ) : null}
      </div>
    </section>
  );
}
