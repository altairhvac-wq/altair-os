import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Clock, ShieldCheck } from "lucide-react";
import { type StoreCard } from "@/shared/components/resources/store/StoreParts";
import { artSrc } from "@/shared/lib/store/art";
import { NOT_YET } from "@/shared/lib/store/badges";
import { BAG_NEEDS } from "@/shared/lib/store/bag";
import { toolGuidePath, toolPath } from "@/shared/lib/store/paths";
import { EYEBROW, RING, SERIF, WIDE } from "./look";

/** A few of the bag's own calls, so this section can never disagree with the checklist. */
const CHEAP = ["voltage-tester", "multi-bit", "nut-drivers", "pocket-thermometer", "tape-measure", "marker"];
const SPEND = ["clamp-meter", "lockout", "adjustable-wrenches", "needle-nose", "diagonal-cutters", "vacuum-gauge"];

const CARD = "rounded-xl border bg-[linear-gradient(180deg,#171510,#0f0e0b)] p-4 sm:p-5";
/** (Two lines of the reason on a phone: the tool's own page has all of it.) */
const ITEM = `block rounded-sm py-1.5 text-[14px] leading-snug text-[#e4ddcc] max-sm:line-clamp-2 ${RING}`;

/** A label as a sentence: "Nut drivers, 1/4 and 5/16 in." has its full stop already. */
const full = (label: string) => (label.endsWith(".") ? label : `${label}.`);

/**
 * "Not every tool needs to be expensive." (the brief's Phase 9): Altair's buying rule as three columns. Where to save
 * and where to spend come from the bag (bag.ts); what not to buy yet from badges.ts. No shop buttons here on purpose:
 * each tool links to its own page, for the day it is time.
 */
export function SaveMoney({ items }: { readonly items: readonly StoreCard[] }) {
  const find = (slug: string) => items.find((i) => i.slug === slug);
  const needs = (ids: readonly string[]) => ids.flatMap((id) => { const need = BAG_NEEDS.find((n) => n.id === id); return need && find(need.pick) ? [need] : []; });
  const wait = NOT_YET.flatMap((n) => { const item = find(n.slug); return item ? [{ ...n, item }] : []; });
  const supplied = BAG_NEEDS.filter((n) => n.askShop).map((n) => n.label.toLowerCase());
  return (
    <section aria-labelledby="save-title" id="not-yet" className="scroll-mt-20 border-t border-[#c9a34e]/35 bg-[#0d0c09]">
      <div className="relative isolate overflow-hidden">
        <Image src={artSrc("save")} alt="Illustration: well used hand tools and a meter on a workbench" fill sizes="100vw" className="-z-10 object-cover object-[70%_50%]" />
        <span aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(13,12,9,0.97)_0%,rgba(13,12,9,0.85)_45%,rgba(13,12,9,0.25)_100%)]" />
        <div className={`${WIDE} py-9 sm:py-12`}>
          <p className={EYEBROW}>How we decide</p>
          <h2 id="save-title" className={`${SERIF} mt-2 max-w-[32rem] text-[2rem] leading-[1.06] text-[#fbf7ec] sm:text-[2.6rem]`}>Not every tool needs to be expensive.</h2>
          <p className="mt-2.5 max-w-[34rem] text-[15px] leading-relaxed text-[#eee8da]">Save on what gets lost or used up. Spend where a wrong reading, a slipping jaw or a live wire costs you.</p>
        </div>
      </div>

      <div className={`${WIDE} pb-10 pt-4 sm:pb-12`}>
        <div className="grid gap-3 lg:grid-cols-3">
          <div className={`${CARD} border-emerald-400/35`}>
            <h3 className="flex items-center gap-2 text-[1.15rem] font-bold text-[#fbf7ec]"><Check aria-hidden="true" className="h-5 w-5 text-emerald-300" /> Cheap is fine</h3>
            <ul className="mt-2 divide-y divide-[#c9a34e]/15">
              {needs(CHEAP).map((n) => (
                <li key={n.id}><Link href={toolPath(n.pick)} className={ITEM}><b className="font-semibold text-[#fbf7ec]">{full(n.label)}</b> {n.why}</Link></li>
              ))}
            </ul>
          </div>
          <div className={`${CARD} border-[#e2bd66]/50`}>
            <h3 className="flex items-center gap-2 text-[1.15rem] font-bold text-[#fbf7ec]"><ShieldCheck aria-hidden="true" className="h-5 w-5 text-[#e2bd66]" /> Spend here</h3>
            <ul className="mt-2 divide-y divide-[#c9a34e]/15">
              {needs(SPEND).map((n) => (
                <li key={n.id}><Link href={toolPath(n.pick)} className={ITEM}><b className="font-semibold text-[#fbf7ec]">{full(n.label)}</b> {n.why}</Link></li>
              ))}
            </ul>
          </div>
          <div className={`${CARD} border-dashed border-amber-400/55`}>
            <h3 className="flex items-center gap-2 text-[1.15rem] font-bold text-[#fbf7ec]"><Clock aria-hidden="true" className="h-5 w-5 text-amber-300" /> Do not buy these yet</h3>
            <ul className="mt-2 divide-y divide-[#c9a34e]/15">
              {wait.map(({ what, item }) => (
                <li key={item.slug}>
                  <Link href={toolPath(item.slug)} className={ITEM}><b className="font-semibold text-[#fbf7ec]">{what}.</b> Skip it if {item.verdict.skip.charAt(0).toLowerCase() + item.verdict.skip.slice(1)}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <p className="rounded-xl border border-[#c9a34e]/30 bg-[#14130f] p-4 text-[14px] leading-relaxed text-[#e4ddcc]">
            <b className="block text-[#fbf7ec]">Ask your shop before you buy</b>
            Most shops supply the big shared tools: {supplied.join(", ")}.
          </p>
          <p className="rounded-xl border border-[#c9a34e]/30 bg-[#14130f] p-4 text-[14px] leading-relaxed text-[#e4ddcc]">
            <b className="block text-[#fbf7ec]">About EPA 608</b>
            In the United States, anyone who opens a refrigerant circuit or attaches gauges to one needs an EPA Section 608 certification. The narrow exception is a registered apprentice working closely and continually supervised by a certified technician.{" "}
            <Link href="/resources/epa-608-practice-test" className={`rounded-sm font-semibold text-[#f1d58b] underline underline-offset-4 ${RING}`}>Free practice test</Link>
          </p>
        </div>
        <Link href={toolGuidePath("hvac-apprentice-tool-list")} className={`mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-sm text-[15px] font-semibold text-[#f1d58b] ${RING}`}>
          What to buy first, and what can wait <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
        </Link>
      </div>
    </section>
  );
}
