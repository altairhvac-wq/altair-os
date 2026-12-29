"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Plus, Printer, RotateCcw, Share2, X } from "lucide-react";
import { type ReactNode, useState, useSyncExternalStore } from "react";
import { BuyButton } from "@/shared/components/resources/store/BuyButton";
import { ownTool } from "@/shared/components/resources/store/StoreBag";
import { CallMark, pictureOf, type StoreCard, TierMark } from "@/shared/components/resources/store/StoreParts";
import { setToolPlanned, useOwnedTools, usePlannedTools } from "@/shared/hooks/useOwnedTools";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { storeAddLabel, storeBuilderDoneLabel, storeBuilderStartLabel } from "@/shared/lib/store/analytics";
import { toolArtSrc } from "@/shared/lib/store/art";
import { BAG_NEEDS, BAG_POCKETS } from "@/shared/lib/store/bag";
import {
  answersQuery,
  buildKit,
  bucketWords,
  DEFAULT_ANSWERS,
  EMPLOYER_NEEDS,
  KIT_BUCKETS,
  KIT_BUDGET_MAX,
  KIT_BUDGETS,
  KIT_CAREERS,
  KIT_WORK,
  type KitAnswers,
  type KitItem,
  PLANNING,
  planningTotal,
  readAnswers,
  withinBudget,
} from "@/shared/lib/store/builder";
import { toolPath } from "@/shared/lib/store/paths";
import { GOLD, OUTLINE, RING, SERIF } from "../front/look";

const KIT_KEY = "altair_store_kit_v1";
const STEPS = ["Career", "Work", "Budget", "You own", "Shop supplies", "Your kit"] as const;
const QUESTIONS = ["Where are you in your career?", "What work will you do?", "What is your budget?", "What do you already have?", "What does your shop supply?", "Your kit, in buying order"] as const;
const LAST = STEPS.length - 1;
/** How many of "Buy first" show before "Show all". The later groups start closed. Printing shows everything. */
const FIRST_ROWS = 8;
const money = (n: number) => "$" + n.toLocaleString("en-US");
const CHOICE = `flex min-h-[5rem] flex-col items-start justify-center gap-1 rounded-xl border px-4 py-3 text-left ${RING}`;
const CHOICE_OFF = "border-[#c9a34e]/30 bg-[#14130f] hover:border-[#f1d58b]";
const CHOICE_ON = "border-[#e2bd66] bg-[#c9a34e]/15";
const CHIP = `inline-flex min-h-11 items-center justify-center rounded-full border px-4 text-[14px] font-semibold ${RING}`;
const CHIP_OFF = "border-[rgba(230,227,220,0.22)] text-[#f3ecdb] hover:border-[#c9a34e]";
const CHIP_ON = "border-[#e2bd66] bg-[#c9a34e]/20 text-[#fff9ea]";
const SMALL = `inline-flex min-h-11 items-center gap-1.5 rounded-sm text-[13px] font-semibold ${RING}`;

/** The address's own words and the saved kit, read without an effect so the first paint matches the server's. */
const noChange = () => () => {};
const readSearch = () => window.location.search;
const readSaved = () => {
  try {
    return window.localStorage.getItem(KIT_KEY) ?? "";
  } catch {
    return "";
  }
};
function keep(a: KitAnswers): void {
  try {
    window.localStorage.setItem(KIT_KEY, answersQuery(a));
  } catch {
    // Not remembered. The kit is still on the screen and in its link.
  }
}
const fromQuery = (query: string): KitAnswers | null => {
  const q = new URLSearchParams(query);
  return q.has("career") ? readAnswers(Object.fromEntries(q)) : null;
};

/** The needs a question lists, under their pockets. */
function Ticks({ ids, ticked, onTick }: { readonly ids: readonly string[]; readonly ticked: readonly string[]; readonly onTick: (id: string) => void }) {
  return (
    <div className="gap-x-6 sm:columns-2 lg:columns-3">
    {BAG_POCKETS.map((p) => {
      const rows = BAG_NEEDS.filter((n) => n.pocket === p.id && ids.includes(n.id));
      return rows.length ? (
        <fieldset key={p.id} className="mb-4 break-inside-avoid">
          <legend className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#e2bd66]">{p.label}</legend>
          {rows.map((n) => (
            <label key={n.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-[14.5px] text-[#f3ecdb]">
              <input type="checkbox" checked={ticked.includes(n.id)} onChange={() => onTick(n.id)} className="h-5 w-5 shrink-0 accent-[#e2bd66]" />
              {n.label}
            </label>
          ))}
        </fieldset>
      ) : null;
    })}
  </div>
  );
}

type View = { readonly answers: KitAnswers; readonly step: number };

export function KitBuilder({ items, notice }: { readonly items: readonly StoreCard[]; readonly notice: ReactNode }) {
  const search = useSyncExternalStore(noChange, readSearch, () => "");
  const saved = useSyncExternalStore(noChange, readSaved, () => "");
  const [mine, setMine] = useState<View | null>(null);
  const linked = fromQuery(search);
  // A shared or saved link opens on its list. ?start=apprentice (from the store's front) skips the first question.
  const start = KIT_CAREERS.find((c) => c.id === new URLSearchParams(search).get("start"));
  const view: View = mine ?? (linked ? { answers: linked, step: LAST } : start ? { answers: { ...DEFAULT_ANSWERS, career: start.id }, step: 1 } : { answers: DEFAULT_ANSWERS, step: 0 });
  const { answers, step } = view;

  const have = useOwnedTools();
  const plan = usePlannedTools();
  const find = (slug: string) => items.find((i) => i.slug === slug);
  const ownedNeeds = BAG_NEEDS.filter((n) => have.includes(n.pick) || (n.other && have.includes(n.other.slug))).map((n) => n.id);
  const full: KitAnswers = { ...answers, owned: [...new Set([...answers.owned, ...ownedNeeds])] };
  const [shared, setShared] = useState("");
  const [open, setOpen] = useState<readonly string[]>([]);

  const go = (next: Partial<KitAnswers>, to: number) => {
    const a = { ...full, ...next };
    setMine({ answers: a, step: to });
    setShared("");
    if (to === LAST) {
      keep(a);
      window.history.replaceState(window.history.state, "", `${window.location.pathname}?${answersQuery(a)}`);
      if (step !== LAST) trackEngagement("calculator_used", storeBuilderDoneLabel(a.career));
    }
    if (to !== step) document.getElementById("kit")?.scrollIntoView({ block: "start" });
  };
  const change = (next: Partial<KitAnswers>) => go(next, step);
  const flip = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const kit = buildKit(full).filter((i) => find(i.slug));
  const fits = withinBudget(kit, full.budget);
  const toBuy = kit.filter((i) => i.bucket !== "ask");
  const inside = toBuy.filter((i) => fits.has(i.key));
  const career = KIT_CAREERS.find((c) => c.id === full.career)!;
  const work = KIT_WORK.find((w) => w.id === full.work)!;

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}?${answersQuery(full)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "My HVAC tool list", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared("Link copied.");
    } catch {
      setShared(url);
    }
  };
  const addAll = () => {
    for (const i of inside) {
      setToolPlanned(i.slug, true);
    }
    trackEngagement("calculator_used", storeAddLabel("kit"), { repeat: true });
    setShared(`${inside.length} tools are on your list in My bag.`);
  };

  const row = (i: KitItem, folded: boolean) => {
    const item = find(i.slug)!;
    const picture = pictureOf(item);
    const need = i.need;
    const otherSlug = need?.other ? (item.slug === need.pick ? need.other.slug : need.pick) : null;
    const other = !i.upgrade && otherSlug ? find(otherSlug) : undefined;
    const planned = plan.includes(item.slug);
    const over = i.bucket !== "ask" && !fits.has(i.key);
    return (
      <li key={i.key} data-kit={i.key} className={`kit-item gap-3 rounded-xl border border-[#c9a34e]/30 bg-[linear-gradient(180deg,#171510,#0f0e0b)] p-3 sm:gap-3.5 ${folded ? "hidden print:flex" : "flex"}`}>
        <Link href={toolPath(item.slug)} tabIndex={-1} aria-hidden="true" className={`relative h-14 w-14 shrink-0 self-start overflow-hidden rounded-lg sm:h-28 sm:w-28 print:hidden ${picture ? "bg-white" : "bg-[#121110]"}`}>
          {picture?.own ? (
            // eslint-disable-next-line @next/next/no-img-element -- our own photo, already a small square
            <img src={picture.src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-contain" />
          ) : (
            <Image src={picture ? picture.src : toolArtSrc(item.slug, item.category)} alt="" fill sizes="112px" className={picture ? "object-contain p-1" : "object-cover"} />
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-[#e2bd66]">{need ? need.label : "Textbook"}{i.upgrade ? " step up" : ""}</p>
          <h4 className="text-[15.5px] font-bold leading-snug text-[#fbf7ec]">
            <Link href={toolPath(item.slug)} className={`rounded-sm hover:text-[#f1d58b] ${RING}`}>{item.name}</Link>
          </h4>
          <p className="flex flex-wrap items-center gap-x-2 text-[12.5px] leading-snug text-[#cfc5ae]">
            {item.tier ? <TierMark tier={item.tier} /> : null}
            {need ? <CallMark call={need.call} /> : null}
            {over ? <span className="rounded-full border border-amber-400/60 px-2 text-[11px] font-bold text-amber-200">Save up</span> : null}
          </p>
          <p className="mt-1 text-[13px] leading-snug text-[#e4ddcc] max-sm:line-clamp-2 print:block">{i.upgrade ? `When: ${need!.other!.when}.` : need ? need.why : "Ask which edition your class uses before you buy it."}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-4 print:hidden">
            <BuyButton link={item.buy[0]} slug={item.slug} name={item.name} place="builder" look="plain" tone="dark" short />
            <button type="button" aria-pressed={planned} onClick={() => { setToolPlanned(item.slug, !planned); if (!planned) trackEngagement("calculator_used", storeAddLabel(item.slug)); }} className={`${SMALL} ${planned ? "text-emerald-300" : "text-[#f3ecdb]"}`}>
              {planned ? <Check aria-hidden="true" className="h-4 w-4" /> : <Plus aria-hidden="true" className="h-4 w-4 text-[#e2bd66]" />}
              {planned ? "Added" : <>Add<span className="max-sm:sr-only"> to my list</span></>}<span className="sr-only">: {item.name}</span>
            </button>
            <button type="button" onClick={() => ownTool(item.slug, true)} className={`${SMALL} text-[#cfc5ae] underline underline-offset-4`}>Have it<span className="sr-only">: {item.name}</span></button>
            <button type="button" onClick={() => change({ removed: [...full.removed, i.key] })} className={`${SMALL} min-w-8 justify-center text-[#cfc5ae]`}>
              <X aria-hidden="true" className="h-4 w-4" /> <span className="max-sm:sr-only">Remove</span><span className="sr-only">: {item.name}</span>
            </button>
          </div>
          {other && need ? (
            <details className="mt-1 print:hidden">
              <summary className={`flex min-h-11 cursor-pointer items-center text-[13px] font-semibold text-[#f1d58b] ${RING}`}>Compare the other choice</summary>
              <p className="text-[13px] leading-snug text-[#e4ddcc]">
                <Link href={toolPath(other.slug)} className={`rounded-sm font-semibold underline underline-offset-4 ${RING}`}>{other.name}</Link>{other.tier ? <> <TierMark tier={other.tier} /></> : null}: {item.slug === need.pick ? `${need.other!.when}.` : `${other.verdict.buy.charAt(0).toLowerCase()}${other.verdict.buy.slice(1)}`}
              </p>
              <button type="button" onClick={() => change({ swapped: flip(full.swapped, need.id) })} className={`${SMALL} text-[#f1d58b] underline underline-offset-4`}>Use this one instead</button>
            </details>
          ) : null}
        </div>
      </li>
    );
  };

  return (
    <div id="kit" className="scroll-mt-20">
      {/* What prints is the list, on white. */}
      <style>{`@media print { header, footer, nav, .no-print { display: none !important } .mc-homepage, .mc-homepage main, .kit-item, .kit-panel { background: #fff !important; box-shadow: none !important } #kit * { color: #111 !important; border-color: #ccc !important } .kit-item { break-inside: avoid; padding: 6px !important } }`}</style>

      <ol className="no-print grid grid-cols-6 gap-1 border-b border-[#c9a34e]/30 pb-3">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button type="button" disabled={i > step} aria-current={i === step ? "step" : undefined} onClick={() => go({}, i)} className={`flex min-h-11 w-full flex-col items-center justify-center gap-1 rounded-md text-[11px] font-semibold leading-tight sm:flex-row sm:gap-2 sm:text-[13px] ${i <= step ? "text-[#f6ecd2]" : "text-[#8d8471]"} ${RING}`}>
              <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${i <= step ? "bg-[#e2bd66] text-[#17140a]" : "bg-[#2a2720] text-[#8d8471]"}`}>{i + 1}</span>
              {label}
            </button>
          </li>
        ))}
      </ol>

      <h2 aria-live="polite" className={`${SERIF} mt-5 text-[1.6rem] leading-[1.1] text-[#fbf7ec] sm:text-[2rem]`}>{QUESTIONS[step]}</h2>

      {step === 0 ? (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
            {KIT_CAREERS.map((c) => (
              <button key={c.id} type="button" data-career={c.id} onClick={() => { trackEngagement("calculator_used", storeBuilderStartLabel); go({ career: c.id, removed: [], swapped: [] }, 1); }} className={`${CHOICE} ${CHOICE_OFF}`}>
                <span className="text-[16px] font-bold text-[#fbf7ec]">{c.label}</span>
                <span className="text-[13px] leading-snug text-[#cfc5ae]">{c.line}</span>
              </button>
            ))}
          </div>
          {saved && fromQuery(saved) ? (
            <button type="button" onClick={() => go(fromQuery(saved)!, LAST)} className={`${OUTLINE} mt-4`}>Open my saved kit</button>
          ) : null}
        </>
      ) : null}

      {step === 1 ? (
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
          {KIT_WORK.map((w) => (
            <button key={w.id} type="button" data-work={w.id} onClick={() => go({ work: w.id, removed: [], swapped: [] }, 2)} className={`${CHOICE} ${CHOICE_OFF}`}>
              <span className="text-[16px] font-bold leading-snug text-[#fbf7ec]">{w.label}</span>
              <span className="text-[13px] leading-snug text-[#cfc5ae]">{w.line}</span>
            </button>
          ))}
        </div>
      ) : null}

      {step === 2 ? (
        <form className="mt-4" onSubmit={(e) => { e.preventDefault(); const typed = Number(new FormData(e.currentTarget).get("budget")); go({ budget: typed > 0 ? Math.min(Math.round(typed), KIT_BUDGET_MAX) : 0 }, 3); }}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {KIT_BUDGETS.map((b) => (
              <button key={b} type="button" data-budget={b} onClick={() => go({ budget: b }, 3)} className={`${CHOICE} items-center text-center text-[18px] font-bold text-[#fbf7ec] ${full.budget === b ? CHOICE_ON : CHOICE_OFF}`}>
                {b ? money(b) : "No limit"}
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="text-[13.5px] font-semibold text-[#e4ddcc]">
              Or your own amount, in dollars
              <input name="budget" type="number" inputMode="numeric" min={1} max={KIT_BUDGET_MAX} className="mt-1 block min-h-12 w-44 rounded-lg border border-[rgba(230,227,220,0.25)] bg-[#0e0d0a] px-3 text-[16px] text-[#fff9ea] outline-none focus:border-[#e2bd66]" />
            </label>
            <button type="submit" className={GOLD}>Use this amount <ArrowRight aria-hidden="true" className="h-4 w-4" /></button>
          </div>
        </form>
      ) : null}

      {step === 3 ? (
        <>
          <p className="mt-1.5 text-[14.5px] text-[#d9d2c2]">Tick what you own. It is kept in My bag, on this device only.</p>
          <div className="mt-4">
            <Ticks
              ids={buildKit({ ...full, owned: [], removed: [] }).flatMap((i) => (i.need && !i.upgrade ? [i.need.id] : []))}
              ticked={full.owned}
              onTick={(id) => {
                const n = BAG_NEEDS.find((x) => x.id === id)!;
                if (full.owned.includes(id)) {
                  ownTool(n.pick, false);
                  if (n.other) ownTool(n.other.slug, false);
                  setMine({ answers: { ...answers, owned: answers.owned.filter((x) => x !== id) }, step });
                } else ownTool(n.pick, true);
              }}
            />
          </div>
        </>
      ) : null}

      {step === 4 ? (
        <>
          <p className="mt-1.5 text-[14.5px] text-[#d9d2c2]">Tick what your shop gives you, so it stays off your list. Not sure? Ask before you buy.</p>
          <div className="mt-4">
            <Ticks ids={buildKit({ ...full, employer: [], removed: [] }).flatMap((i) => (i.need && !i.upgrade && EMPLOYER_NEEDS.includes(i.need.id) ? [i.need.id] : []))} ticked={full.employer} onTick={(id) => change({ employer: flip(full.employer, id) })} />
          </div>
        </>
      ) : null}

      {step > 0 && step < LAST ? (
        <div className="sticky bottom-0 z-10 mt-4 flex gap-3 border-t border-[#c9a34e]/30 bg-[#0b0a08]/95 py-3 backdrop-blur">
          <button type="button" onClick={() => go({}, step - 1)} className={OUTLINE}><ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back</button>
          {step >= 3 ? <button type="button" data-next onClick={() => go({}, step + 1)} className={GOLD}>{step === 4 ? "Build my kit" : "Next"} <ArrowRight aria-hidden="true" className="h-4 w-4" /></button> : null}
        </div>
      ) : null}

      {step === LAST ? (
        <div data-kit-result>
          <p className="mt-1.5 text-[15px] text-[#e4ddcc]">{career.label} · {work.label}</p>
          <div className="kit-panel mt-4 rounded-xl border border-[#c9a34e]/40 bg-[#14130f] p-4">
            <div className="no-print flex flex-wrap items-center gap-2" role="group" aria-label="Budget">
              <span className="mr-1 text-[13px] font-bold uppercase tracking-[0.14em] text-[#e2bd66]">Budget</span>
              {[...new Set([...KIT_BUDGETS, full.budget])].sort((x, y) => (x || Infinity) - (y || Infinity)).map((b) => (
                <button key={b} type="button" aria-pressed={full.budget === b} onClick={() => change({ budget: b })} className={`${CHIP} ${full.budget === b ? CHIP_ON : CHIP_OFF}`}>{b ? money(b) : "No limit"}</button>
              ))}
            </div>
            <p aria-live="polite" className="mt-2 text-[15.5px] text-[#fbf7ec]">
              <b className="font-bold">{toBuy.length} tools to buy, planned at about {money(planningTotal(toBuy))}.</b>{" "}
              {full.budget ? `${money(full.budget)} covers ${inside.length} of them, in buying order. The rest are marked "Save up".` : null}
            </p>
            <p className="mt-1 text-[12.5px] leading-snug text-[#a89f8a]">
              Planning figures, not prices: a $ tool counts as {money(PLANNING[1])}, $$ as {money(PLANNING[2])}, $$$ as {money(PLANNING[3])}. Some $$$ tools cost far more. The shop&rsquo;s price is the one that counts.
            </p>
            <div className="no-print mt-3 flex flex-wrap gap-2.5">
              <button type="button" onClick={addAll} disabled={!inside.length} className={`${GOLD} min-h-11 text-[14px]`}><Plus aria-hidden="true" className="h-4 w-4" /> Add {full.budget ? "what fits" : "all"} to My Tool Bag</button>
              <button type="button" onClick={share} className={`${OUTLINE} min-h-11 text-[14px]`}><Share2 aria-hidden="true" className="h-4 w-4" /> Share</button>
              <button type="button" onClick={() => window.print()} className={`${OUTLINE} min-h-11 text-[14px]`}><Printer aria-hidden="true" className="h-4 w-4" /> Print</button>
              <button type="button" onClick={() => { window.history.replaceState(window.history.state, "", window.location.pathname); setMine({ answers: DEFAULT_ANSWERS, step: 0 }); }} className={`${SMALL} px-2 text-[#cfc5ae]`}><RotateCcw aria-hidden="true" className="h-4 w-4" /> Start over</button>
            </div>
            <p role="status" className="mt-1 break-all text-[13.5px] text-emerald-300">{shared}</p>
          </div>
          <div className="mt-3">{notice}</div>

          {KIT_BUCKETS.map((b) => {
            const list = kit.filter((i) => i.bucket === b.id);
            if (!list.length) return null;
            const words = bucketWords(b.id, full.career);
            return (
              <section key={b.id} aria-labelledby={`bucket-${b.id}`} data-bucket={b.id} className="mt-7">
                <h3 id={`bucket-${b.id}`} className={`${SERIF} text-[1.35rem] leading-tight text-[#fbf7ec]`}>{words.title} <span className="text-[#e2bd66]">{list.length}</span></h3>
                <p className="mt-0.5 max-w-[46rem] text-[13.5px] leading-snug text-[#cfc5ae]">{words.note}</p>
                <ul className="mt-3 grid gap-3 lg:grid-cols-2">{list.map((i, at) => row(i, !open.includes(b.id) && at >= (b.id === "first" ? FIRST_ROWS : 0)))}</ul>
                {list.length > (b.id === "first" ? FIRST_ROWS : 0) ? (
                  <button type="button" data-bucket-toggle={b.id} aria-expanded={open.includes(b.id)} onClick={() => setOpen((o) => flip(o, b.id))} className={`no-print mt-3 ${OUTLINE} min-h-11 text-[14px]`}>
                    {open.includes(b.id) ? "Show fewer" : b.id === "first" ? `Show all ${list.length}` : `Show these ${list.length}`}
                  </button>
                ) : null}
              </section>
            );
          })}

          {full.work === "controls" ? (
            <p className="mt-6 max-w-[46rem] text-[13.5px] leading-snug text-[#cfc5ae]">Controls work also needs a laptop, adapters and the maker&rsquo;s own software. Shops and controls vendors usually supply those, and we don&rsquo;t carry them yet.</p>
          ) : null}

          {full.removed.length || full.owned.length || full.employer.length ? (
            <div className="no-print mt-6 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13.5px] text-[#cfc5ae]">
              <span>Left off: {full.owned.length} you have, {full.employer.length} your shop supplies, {full.removed.length} you removed.</span>
              {full.removed.length ? <button type="button" onClick={() => change({ removed: [] })} className={`${SMALL} text-[#f1d58b] underline underline-offset-4`}>Put removed tools back</button> : null}
              <button type="button" onClick={() => go({}, 3)} className={`${SMALL} text-[#f1d58b] underline underline-offset-4`}>Change what I have</button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
