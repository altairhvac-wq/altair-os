"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, LayoutGrid, List, Plus, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { type ReactNode, useDeferredValue, useMemo, useState, useSyncExternalStore } from "react";
import { setToolPlanned, useOwnedTools, usePlannedTools } from "@/shared/hooks/useOwnedTools";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { storeAddLabel } from "@/shared/lib/store/analytics";
import { ART_NOTE, toolArtSrc } from "@/shared/lib/store/art";
import { NOT_YET, START_HERE, shelfBadge } from "@/shared/lib/store/badges";
import { BAG_NEEDS } from "@/shared/lib/store/bag";
import { buildKit, DEFAULT_ANSWERS, KIT_CAREERS } from "@/shared/lib/store/builder";
import { jobById } from "@/shared/lib/store/jobs";
import { toolPath } from "@/shared/lib/store/paths";
import { type PriceTier, TIERS, TIERS_CHECKED } from "@/shared/lib/store/tiers";
import { TOOL_CATEGORIES, type ToolCategory } from "@/shared/lib/store/types";
import { BuyButton } from "./BuyButton";
import { EYEBROW, RING, SERIF, WIDE } from "./front/look";
import { BadgePill, CallMark, pictureOf, RowPhoto, type StoreCard, TierMark } from "./StoreParts";

const ORDER: readonly StoreCard["stage"][] = ["first", "next", "later"];
/** A shelf's name on a chip a thumb can hit. */
const CHIP: Readonly<Record<ToolCategory, string>> = { meters: "Meters", drivers: "Drivers", hand: "Pliers and wrenches", refrigerant: "Refrigerant", vacuum: "Vacuum", airflow: "Air and gas", install: "Install", sheetmetal: "Sheet metal", truck: "Roof and truck", bags: "Bags", books: "Books" };
/** "2026-12-26" as "December 2026": the month the tiers were checked. */
const CHECKED = new Date(`${TIERS_CHECKED}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
/** How many show before "Show all". Every tool is still in the page. */
const FIRST_GRID = 12;
const FIRST_LIST = 20;

const picksOf = (ids: readonly string[]) => new Set(ids.flatMap((id) => jobById(id)?.picks ?? []));
const COMMERCIAL_PICKS = picksOf(["commercial", "rtu", "chiller"]);
const HOUSE_PICKS = picksOf(["school", "start", "solo", "maintenance", "nocool", "noheat", "airflow", "refrigerant", "evac", "install"]);
const INSTALL_PICKS = picksOf(["install"]);
const ELECTRICAL_PICKS = picksOf(["electrical"]);
const HEATING_PICKS = picksOf(["noheat", "boiler"]);
const SHOP = new Set(BAG_NEEDS.filter((n) => n.askShop).flatMap((n) => [n.pick, ...(n.other ? [n.other.slug] : [])]));
const WAIT = new Set(NOT_YET.map((n) => n.slug));
/** A career's tools are the builder's "buy first" and "buy next" for general HVAC work. */
const CAREER_TOOLS = Object.fromEntries(KIT_CAREERS.filter((c) => c.id !== "owner").map((c) => [c.id, new Set(buildKit({ ...DEFAULT_ANSWERS, career: c.id, work: "general" }).filter((i) => i.bucket === "first" || i.bucket === "next").map((i) => i.slug))]));

type Test = (item: StoreCard) => boolean;
const WORK: Readonly<Record<string, readonly [string, Test]>> = {
  residential: ["Residential service", (i) => HOUSE_PICKS.has(i.slug) || !i.commercial],
  commercial: ["Commercial service", (i) => Boolean(i.commercial) || COMMERCIAL_PICKS.has(i.slug)],
  refrigeration: ["Refrigeration", (i) => i.category === "refrigerant" || i.category === "vacuum"],
  installation: ["Installation", (i) => i.category === "install" || i.category === "sheetmetal" || INSTALL_PICKS.has(i.slug)],
  electrical: ["Electrical", (i) => i.category === "meters" || ELECTRICAL_PICKS.has(i.slug)],
  heating: ["Heating", (i) => HEATING_PICKS.has(i.slug)],
};
const ADVICE: Readonly<Record<string, readonly [string, Test]>> = {
  start: ["In Start Here", (i) => START_HERE.includes(i.slug)],
  save: ["Cheap is fine", (i) => i.call === "save"],
  spend: ["Spend here", (i) => i.call === "spend"],
  shop: ["Ask your shop first", (i) => SHOP.has(i.slug)],
  wait: ["Do not buy yet", (i) => WAIT.has(i.slug)],
};

type Filters = { readonly brand: string; readonly career: string; readonly work: string; readonly tier: string; readonly advice: string };
const NONE: Filters = { brand: "", career: "", work: "", tier: "", advice: "" };

/** The shelf named in the address (#shelf-meters), which the category tiles, the home page and the chips all use. */
const onHash = (change: () => void) => {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
};
const readHash = () => window.location.hash;

const SELECT = `min-h-11 w-full rounded-lg border border-[rgba(230,227,220,0.22)] bg-[#14130f] px-3 text-[14px] font-semibold text-[#f3ecdb] focus:border-[#e2bd66] ${RING}`;
const CHIP_LOOK = `inline-flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 text-[13.5px] font-semibold ${RING}`;

/**
 * Every tool, searchable (the brief's Phase 10): search by name, model, kind or HVAC word; filter by shelf, brand,
 * career, kind of work, price band and our advice; a picture grid or a short list. No account, nothing sent anywhere,
 * and every tool's link is in the page from the start so it reads without JavaScript and search engines can follow it.
 */
export function StoreShelf({ items, notice }: { readonly items: readonly StoreCard[]; readonly notice?: ReactNode }) {
  const [typed, setTyped] = useState("");
  const [filters, setFilters] = useState<Filters>(NONE);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [all, setAll] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const have = useOwnedTools();
  const plan = usePlannedTools();
  const hash = useSyncExternalStore(onHash, readHash, () => "");
  const shelf = TOOL_CATEGORIES.find((c) => hash === `#shelf-${c.id}`)?.id ?? "";
  const query = useDeferredValue(typed.trim().toLowerCase());

  const sorted = useMemo(() => {
    const at = (c: ToolCategory) => TOOL_CATEGORIES.findIndex((x) => x.id === c);
    return [...items].sort((x, y) => at(x.category) - at(y.category) || ORDER.indexOf(x.stage) - ORDER.indexOf(y.stage));
  }, [items]);
  const brands = useMemo(() => [...new Set(items.map((i) => i.maker))].sort((a, b) => a.localeCompare(b)), [items]);

  const found = useMemo(() => {
    const words = query.split(/\s+/).filter(Boolean);
    return sorted.filter((item) => {
      if (shelf && item.category !== shelf) return false;
      if (filters.brand && item.maker !== filters.brand) return false;
      if (filters.career && !CAREER_TOOLS[filters.career]?.has(item.slug)) return false;
      if (filters.work && !WORK[filters.work]?.[1](item)) return false;
      if (filters.tier && item.tier !== Number(filters.tier)) return false;
      if (filters.advice && !ADVICE[filters.advice]?.[1](item)) return false;
      if (!words.length) return true;
      const text = `${item.name} ${item.model.replace(/-/g, "")} ${item.words}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [sorted, shelf, filters, query]);

  const active = Object.values(filters).filter(Boolean).length + (shelf ? 1 : 0) + (query ? 1 : 0);
  const limit = view === "grid" ? FIRST_GRID : FIRST_LIST;
  const open = all || Boolean(query) || Boolean(shelf);
  const shown = new Set((open ? found : found.slice(0, limit)).map((i) => i.slug));
  const reset = () => {
    setTyped("");
    setFilters(NONE);
    setAll(false);
    if (shelf) {
      window.location.hash = "shelf";
    }
  };
  const set = (key: keyof Filters, value: string) => setFilters((f) => ({ ...f, [key]: value }));
  const tiered = items.some((i) => i.tier !== null);

  const add = (item: StoreCard) => {
    const planned = plan.includes(item.slug);
    if (have.includes(item.slug)) {
      return <span className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-emerald-300"><Check aria-hidden="true" className="h-4 w-4" /> In your bag</span>;
    }
    return (
      <button type="button" aria-pressed={planned} onClick={() => { setToolPlanned(item.slug, !planned); if (!planned) trackEngagement("calculator_used", storeAddLabel(item.slug)); }} className={`inline-flex min-h-11 items-center gap-1.5 rounded-sm text-[13px] font-semibold ${planned ? "text-emerald-300" : "text-[#f3ecdb] hover:text-[#f1d58b]"} ${RING}`}>
        {planned ? <Check aria-hidden="true" className="h-4 w-4" /> : <Plus aria-hidden="true" className="h-4 w-4 text-[#e2bd66]" />}
        {planned ? "On my list" : "Add to my list"}<span className="sr-only">: {item.name}</span>
      </button>
    );
  };

  return (
    <section aria-labelledby="shelf-title" id="shelf" className="scroll-mt-20 border-t border-[#c9a34e]/35 bg-[#0b0a08] py-10 sm:py-12">
      {/* Where #shelf-meters and the others land: at the top of the catalog, which then shows that shelf. */}
      {TOOL_CATEGORIES.map((c) => (
        <span key={c.id} id={`shelf-${c.id}`} aria-hidden="true" className="block h-0 scroll-mt-20" />
      ))}
      <div className={WIDE}>
        <p className={EYEBROW}>The whole shelf</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <h2 id="shelf-title" className={`${SERIF} text-[1.9rem] leading-[1.08] text-[#fbf7ec] sm:text-[2.4rem]`}>Every tool</h2>
          <div className="relative w-full sm:w-96">
            <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#e2bd66]" />
            <input
              type="search"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Search: clamp meter, static pressure, MG44"
              aria-label="Search the tools"
              className="min-h-12 w-full rounded-lg border border-[#c9a34e]/45 bg-[#14130f] pl-11 pr-12 text-[16px] text-[#fff9ea] outline-none placeholder:text-[#a89f8a] focus:border-[#f1d58b] [&::-webkit-search-cancel-button]:hidden"
            />
            {typed ? (
              <button type="button" onClick={() => setTyped("")} aria-label="Clear the search" className={`absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[#cfc5ae] hover:text-[#fff9ea] ${RING}`}>
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <nav aria-label="Kind of tool" className="sticky top-16 z-20 mt-4 border-y border-[#c9a34e]/20 bg-[#0b0a08]/95 backdrop-blur lg:static lg:border-0 lg:backdrop-blur-none">
        <ul className={`${WIDE} flex gap-2 overflow-x-auto py-2.5 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible lg:py-0 [&::-webkit-scrollbar]:hidden`}>
          <li className="shrink-0">
            <a href="#shelf" aria-current={shelf ? undefined : "true"} className={`${CHIP_LOOK} ${shelf ? "border-[rgba(230,227,220,0.22)] text-[#f3ecdb] hover:border-[#c9a34e]" : "border-[#e2bd66] bg-[#c9a34e]/20 text-[#fff9ea]"}`}>All</a>
          </li>
          {TOOL_CATEGORIES.map((c) => (
            <li key={c.id} className="shrink-0">
              <a href={`#shelf-${c.id}`} aria-current={shelf === c.id ? "true" : undefined} className={`${CHIP_LOOK} ${shelf === c.id ? "border-[#e2bd66] bg-[#c9a34e]/20 text-[#fff9ea]" : "border-[rgba(230,227,220,0.22)] text-[#f3ecdb] hover:border-[#c9a34e]"}`}>
                {CHIP[c.id]}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className={WIDE}>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <button type="button" aria-expanded={drawer} aria-controls="shelf-filters" onClick={() => setDrawer((d) => !d)} className={`${CHIP_LOOK} gap-2 border-[#c9a34e]/50 text-[#f3ecdb] md:hidden`}>
            <SlidersHorizontal aria-hidden="true" className="h-4 w-4 text-[#e2bd66]" /> Filters{active ? ` (${active})` : ""}
          </button>
          <p aria-live="polite" className="text-[13.5px] text-[#cfc5ae]">{found.length} of {items.length} tools</p>
          {active ? (
            <button type="button" onClick={reset} className={`inline-flex min-h-11 items-center gap-1.5 rounded-sm text-[13.5px] font-semibold text-[#f1d58b] ${RING}`}>
              <RotateCcw aria-hidden="true" className="h-4 w-4" /> Reset
            </button>
          ) : null}
          <div role="group" aria-label="How to show the tools" className="ml-auto flex gap-1">
            {([["grid", LayoutGrid, "Pictures"], ["list", List, "List"]] as const).map(([id, Icon, label]) => (
              <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold ${view === id ? "border-[#e2bd66] bg-[#c9a34e]/20 text-[#fff9ea]" : "border-[rgba(230,227,220,0.22)] text-[#f3ecdb]"} ${RING}`}>
                <Icon aria-hidden="true" className="h-4 w-4" /> <span className="max-sm:sr-only">{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div id="shelf-filters" className={`mt-2 grid-cols-2 gap-2 md:grid md:grid-cols-5 ${drawer ? "grid" : "hidden"}`}>
          <select aria-label="Brand" value={filters.brand} onChange={(e) => set("brand", e.target.value)} className={SELECT}>
            <option value="">All brands</option>
            {brands.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <select aria-label="Career stage" value={filters.career} onChange={(e) => set("career", e.target.value)} className={SELECT}>
            <option value="">Any career stage</option>
            {KIT_CAREERS.filter((c) => c.id !== "owner").map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <select aria-label="Kind of work" value={filters.work} onChange={(e) => set("work", e.target.value)} className={SELECT}>
            <option value="">All kinds of work</option>
            {Object.entries(WORK).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <select aria-label="Price band" value={filters.tier} onChange={(e) => set("tier", e.target.value)} className={SELECT}>
            <option value="">Any price band</option>
            {([1, 2, 3] as PriceTier[]).map((t) => <option key={t} value={t}>{TIERS[t].mark} {TIERS[t].words}</option>)}
          </select>
          <select aria-label="Our advice" value={filters.advice} onChange={(e) => set("advice", e.target.value)} className={SELECT}>
            <option value="">Any advice</option>
            {Object.entries(ADVICE).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>

        {notice ? <div className="mt-3">{notice}</div> : null}

        {found.length === 0 ? (
          <div className="mt-5 rounded-xl border border-[#c9a34e]/35 bg-[#14130f] p-5">
            <p className="text-[15.5px] text-[#f3ecdb]">Nothing matches that. Try a kind of tool, like &ldquo;meter&rdquo;, take a filter off, or tell us below what to add.</p>
            <button type="button" onClick={reset} className={`mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#c9a34e]/55 px-4 text-[14px] font-bold text-[#f6ecd2] ${RING}`}>
              <RotateCcw aria-hidden="true" className="h-4 w-4" /> Reset all filters
            </button>
          </div>
        ) : null}

        <ul data-view={view} className={view === "grid" ? "mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-6" : "mt-4 grid gap-x-8 md:grid-cols-2"}>
          {sorted.map((item) => {
            const badge = shelfBadge(item.slug);
            const picture = pictureOf(item);
            return view === "grid" ? (
              <li key={item.slug} hidden={!shown.has(item.slug)} data-tool={item.slug} className="flex flex-col overflow-hidden rounded-xl border border-[#c9a34e]/35 bg-[linear-gradient(180deg,#191711_0%,#0e0d0a_100%)]">
                <Link href={toolPath(item.slug)} tabIndex={-1} aria-hidden="true" className={`relative block aspect-square ${picture ? "bg-white" : "bg-[#121110]"}`}>
                  {picture?.own ? (
                    // eslint-disable-next-line @next/next/no-img-element -- our own photo, already a small square
                    <img src={picture.src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-contain p-1" />
                  ) : (
                    <Image src={picture ? picture.src : toolArtSrc(item.slug, item.category)} alt="" fill sizes="(min-width: 1280px) 220px, (min-width: 640px) 33vw, 50vw" className={picture ? "object-contain p-1" : "object-cover"} />
                  )}
                  {picture ? null : <span className="absolute bottom-0 left-0 rounded-tr-md bg-[rgba(9,8,6,0.82)] px-1.5 py-0.5 text-[10px] text-[#cfc5ae]">Illustration</span>}
                </Link>
                <div className="flex flex-1 flex-col p-2.5">
                  {badge ? <span className="mb-1"><BadgePill badge={badge} /></span> : null}
                  <h3 className="text-[14px] font-bold leading-snug text-[#fbf7ec]">
                    <Link href={toolPath(item.slug)} className={`rounded-sm hover:text-[#f1d58b] ${RING}`}>{item.name}</Link>
                  </h3>
                  <p className="text-[12.5px] leading-snug text-[#cfc5ae]">{item.kind}{item.tier ? <> · <TierMark tier={item.tier} /></> : null}</p>
                  {item.call ? <p className="text-[12px]"><CallMark call={item.call} /></p> : null}
                  <div className="mt-auto pt-2">
                    <BuyButton link={item.buy[0]} slug={item.slug} name={item.name} place="catalog" look="plain" tone="dark" short className="w-full" />
                    {add(item)}
                  </div>
                </div>
              </li>
            ) : (
              <li key={item.slug} hidden={!shown.has(item.slug)} data-tool={item.slug} className="flex items-center gap-3 border-b border-[rgba(230,227,220,0.12)] py-2">
                <RowPhoto item={item} art={item.category} />
                <Link href={toolPath(item.slug)} className={`group min-w-0 flex-1 rounded-sm py-1 ${RING}`}>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14.5px] font-semibold leading-snug text-[#fbf7ec] group-hover:text-[#f1d58b]">
                    {item.name}
                    {badge ? <BadgePill badge={badge} /> : null}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-1.5 text-[12.5px] leading-snug text-[#cfc5ae]">
                    {have.includes(item.slug) ? <span className="font-medium text-emerald-300">In your bag ·</span> : null}
                    {item.kind}
                    {item.tier ? <><span aria-hidden="true">·</span><TierMark tier={item.tier} /></> : null}
                    {item.call ? <><span aria-hidden="true">·</span><CallMark call={item.call} /></> : null}
                  </span>
                </Link>
                <BuyButton link={item.buy[0]} slug={item.slug} name={item.name} place="shelf" look="plain" tone="dark" short />
              </li>
            );
          })}
        </ul>

        {!open && found.length > limit ? (
          <div className="mt-4 flex justify-center">
            <button type="button" onClick={() => setAll(true)} data-show-all className={`inline-flex min-h-12 items-center rounded-lg border border-[#c9a34e]/55 px-6 text-[14.5px] font-bold text-[#f6ecd2] hover:border-[#f1d58b] ${RING}`}>
              Show all {found.length} tools
            </button>
          </div>
        ) : null}

        <p className="mt-3 text-[12px] text-[#a89f8a]">{ART_NOTE}</p>
        {tiered ? (
          <p className="mt-1 max-w-[52rem] text-[13px] leading-relaxed text-[#cfc5ae]">
            <b className="font-semibold text-[#fbf7ec]">{TIERS[1].mark}</b> is {TIERS[1].words}, <b className="font-semibold text-[#fbf7ec]">{TIERS[2].mark}</b> is {TIERS[2].words}, <b className="font-semibold text-[#fbf7ec]">{TIERS[3].mark}</b> is {TIERS[3].words}: the listed price at the maker or an authorized shop, checked in {CHECKED}. The price you pay is the shop&rsquo;s.
          </p>
        ) : null}
      </div>
    </section>
  );
}
