"use client";

import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useOwnedTools, useStoreJob } from "@/shared/hooks/useOwnedTools";
import { TOOL_JOBS } from "@/shared/lib/store/jobs";
import { TOOL_BAG_PATH, TOOLS_PATH, toolPath } from "@/shared/lib/store/paths";
import { BuyButton } from "./BuyButton";
import { ownTool } from "./StoreHelper";
import { type StoreCard, storeButton, storeCard, storeChosen, storeGold, storeInk, storeLink, storeOutline, storeRing, storeTitle, type StoreTone } from "./StoreParts";

/** The way into the bag, with how many tools are in it. Always at the top of the dark first screen, so a returning visitor finds it. */
export function BagLink() {
  const n = useOwnedTools().length;
  return (
    <Link href={TOOL_BAG_PATH} className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg pl-3 text-[14px] font-semibold text-[#f3ebdd] hover:text-[#e8d9ac] ${storeRing.dark}`}>
      <ShoppingBag aria-hidden="true" className="h-4 w-4 text-[#c2a05a]" /> My bag
      <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[12.5px] tabular-nums ${n ? "bg-[#c2a05a] text-[#14120e]" : "bg-[rgba(230,227,220,0.14)] text-[#c9bfae]"}`}>{n}<span className="sr-only"> {n === 1 ? "tool" : "tools"}</span></span>
    </Link>
  );
}

/**
 * On a phone, the shop button comes back at the bottom once the real one has scrolled away, so there is one filled
 * button in view and never two. It appears and goes without moving.
 */
export function StickyBuy({ watch, children }: { readonly watch: string; readonly children: ReactNode }) {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const target = document.getElementById(watch);
    if (!target || typeof IntersectionObserver === "undefined") return;
    const seen = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    seen.observe(target);
    return () => seen.disconnect();
  }, [watch]);
  if (!away) return null;
  return <div className="fixed inset-x-0 bottom-0 z-20 flex border-t border-[rgba(230,227,220,0.14)] bg-[#0b0e0a] px-4 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 sm:hidden">{children}</div>;
}

/** "HVAC clamp meter kit" stays as it is in the middle of a sentence; "Safety glasses, clear" loses its capital. */
const kindInSentence = (kind: string) => { const k = kind.replace(/\.$/, ""); return /^[A-Z]{2,}/.test(k) ? k : k[0].toLowerCase() + k.slice(1); };

/** One tap on a tool's own page. */
export function HaveButton({ slug, name, tone = "light" }: { readonly slug: string; readonly name: string; readonly tone?: StoreTone }) {
  const mine = useOwnedTools().includes(slug);
  return (
    <button type="button" aria-pressed={mine} onClick={() => ownTool(slug, !mine)} className={`${storeButton} ${storeRing[tone]} ${mine ? storeChosen[tone] : storeOutline[tone]}`}>
      {mine ? "In your bag" : "I have it"}<span className="sr-only">: {name}</span>
    </button>
  );
}

/**
 * "My bag": what you own, and for every kind of work how far along you are and what to buy next. It lives in this
 * browser only. This is the page worth coming back to, and the one to keep open in a supply house. It sits on a
 * warm-cream band.
 */
const ink = storeInk.light;
export function StoreBag({ items }: { readonly items: readonly StoreCard[] }) {
  const have = useOwnedTools();
  const lastJob = useStoreJob();
  const mine = items.filter((i) => have.includes(i.slug));
  const kits = TOOL_JOBS.map((job) => {
    const picks = job.picks.flatMap((slug) => items.find((i) => i.slug === slug) ?? []);
    const owned = picks.filter((p) => have.includes(p.slug)).length;
    return { job, picks, owned, next: picks.find((p) => !have.includes(p.slug)) };
  })
    // The work they picked, then any other list they have started. The classroom list is only for someone who picked it.
    .filter((k) => k.job.id === lastJob || (k.owned > 0 && k.job.id !== "class"))
    .sort((a, b) => Number(b.job.id === lastJob) - Number(a.job.id === lastJob) || b.owned / b.picks.length - a.owned / a.picks.length);

  if (!mine.length) {
    return (
      <div className={`max-w-xl p-6 sm:p-8 ${storeCard.light}`}>
        <p className={`text-[18px] font-semibold leading-snug ${ink.head}`}>Your bag is empty.</p>
        <p className={`mt-2 text-[15.5px] leading-relaxed ${ink.body}`}>Tap &ldquo;I have it&rdquo; on any tool you own. The store then shows what you are missing for your work, and what to buy next. It is remembered on this phone or computer. No account.</p>
        <Link href={TOOLS_PATH} className={`${storeGold} mt-5 ${storeRing.light}`}>
          Pick your work <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
    );
  }
  return (
    <>
      <section aria-labelledby="kits-title">
        <h2 id="kits-title" className={`${storeTitle} ${ink.head}`}>What to buy next</h2>
        <ul className="mt-5 grid gap-4 lg:grid-cols-2">
          {kits.map(({ job, picks, owned, next }) => (
            <li key={job.id} className={`flex flex-col p-5 ${storeCard.light}`}>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className={`text-[17px] font-semibold ${ink.head}`}>{job.label}</h3>
                <p className="text-[14px] tabular-nums text-stone-700">{owned} of {picks.length}</p>
              </div>
              <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-[#eadfc9]" role="img" aria-label={`${owned} of ${picks.length} tools`}>
                <div className="h-full rounded-full bg-[#A4823A]" style={{ width: `${Math.round((100 * owned) / picks.length)}%` }} />
              </div>
              {next ? (
                <>
                  <p className="mt-4 text-[15px] leading-snug text-stone-800">
                    <span className="text-stone-600">Next:</span>{" "}
                    <Link href={toolPath(next.slug)} className={`rounded-sm font-semibold text-[#14120e] underline-offset-4 hover:underline ${storeRing.light}`}>{next.name}</Link>, {kindInSentence(next.kind)}.
                  </p>
                  <div className="mt-auto flex items-center gap-2 pt-4">
                    <BuyButton link={next.buy[0]} slug={next.slug} name={next.name} place="bag" />
                    <button type="button" onClick={() => ownTool(next.slug, true)} className={`${storeButton} ${storeOutline.light} shrink-0 ${storeRing.light}`}>I have it<span className="sr-only">: {next.name}</span></button>
                  </div>
                </>
              ) : (
                <p className="mt-4 text-[15px] text-stone-800">You have the whole list. Nothing here to buy.</p>
              )}
            </li>
          ))}
        </ul>
        <Link href={TOOLS_PATH} className={`mt-4 inline-flex min-h-11 items-center gap-1.5 text-[15px] ${storeLink.light} ${storeRing.light}`}>
          See the full lists <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </section>

      <section aria-labelledby="mine-title" className="mt-12">
        <h2 id="mine-title" className={`${storeTitle} ${ink.head}`}>In your bag</h2>
        <ul className="mt-4 max-w-2xl divide-y divide-[#e4d9c4] border-y border-[#e4d9c4]">
          {mine.map((item) => (
            <li key={item.slug} className="flex items-center gap-3 py-2">
              <Link href={toolPath(item.slug)} className={`group min-w-0 flex-1 rounded-sm py-1 ${storeRing.light}`}>
                <span className="block text-[15.5px] font-semibold leading-snug text-[#14120e] group-hover:text-[#77591B]">{item.name}</span>
                <span className="block text-[14px] leading-snug text-stone-600">{item.kind}</span>
              </Link>
              <button type="button" onClick={() => ownTool(item.slug, false)} className={`min-h-11 shrink-0 rounded-lg px-3 text-[14px] font-semibold text-stone-700 hover:text-[#14120e] ${storeRing.light}`}>
                Take out<span className="sr-only">: {item.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[14px] text-stone-600">Kept on this phone or computer only. Clearing your browser empties it.</p>
      </section>
    </>
  );
}
