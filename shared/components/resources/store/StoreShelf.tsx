"use client";

import { Search, X } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { TOOL_CATEGORIES, type ToolCategory } from "@/shared/lib/store/types";
import { ProductCard, storeRing, type StoreCard } from "./StoreParts";

type Filter = "all" | ToolCategory | "first" | "training" | "commercial";

const ORDER: readonly StoreCard["stage"][] = ["first", "next", "later"];

const GROUPS = [
  { id: "first", label: "Buy first" },
  { id: "training", label: "For a class" },
  { id: "commercial", label: "Commercial" },
] as const;

const matches = (item: StoreCard, filter: Filter) =>
  filter === "all" || (filter === "first" ? item.stage === "first" : filter === "training" ? Boolean(item.training) : filter === "commercial" ? Boolean(item.commercial) : item.category === filter);

/**
 * The shelf: every tool in the page from the start (so it reads and prints without JavaScript), a search box, and one
 * row of filters. With nothing picked, the tools are grouped; picking or typing gives one flat list.
 */
export function StoreShelf({ items }: { readonly items: readonly StoreCard[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [typed, setTyped] = useState("");
  const query = useDeferredValue(typed.trim().toLowerCase());
  const found = useMemo(() => {
    const words = query.split(/\s+/).filter(Boolean);
    return items.filter((item) => {
      if (!matches(item, filter)) return false;
      const category = TOOL_CATEGORIES.find((c) => c.id === item.category)?.label ?? "";
      const text = `${item.maker} ${item.model} ${item.kind} ${item.bestFor} ${category}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [items, filter, query]);
  const grouped = filter === "all" && !query;
  const chip = (id: Filter, label: string) => (
    <button
      key={id}
      type="button"
      aria-pressed={filter === id}
      onClick={() => setFilter(filter === id ? "all" : id)}
      className={`min-h-10 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-[13.5px] font-semibold transition-colors ${storeRing} ${
        filter === id ? "border-[#0A0A0A] bg-[#0A0A0A] text-white" : "border-stone-300 bg-white text-stone-800 hover:border-stone-500"
      }`}
    >
      {label}
    </button>
  );
  return (
    <section aria-label="Tools" id="shelf" className="scroll-mt-24">
      <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
        <input
          type="search"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Search: meter, vacuum, Fieldpiece"
          aria-label="Search the tools"
          className="min-h-12 w-full rounded-xl border border-stone-300 bg-white pl-10 pr-11 text-[16px] text-stone-900 outline-none placeholder:text-stone-500 focus:border-[#A4823A] focus:ring-2 focus:ring-[#C2A05A]/30 [&::-webkit-search-cancel-button]:hidden"
        />
        {typed ? (
          <button type="button" onClick={() => setTyped("")} aria-label="Clear the search" className={`absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 ${storeRing}`}>
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label="Filter the tools">
        {chip("all", "All")}
        {GROUPS.map((g) => chip(g.id, g.label))}
        {TOOL_CATEGORIES.filter((c) => items.some((i) => i.category === c.id)).map((c) => chip(c.id, c.label))}
      </div>
      <p className="mt-2.5 text-[13.5px] text-stone-600" aria-live="polite">
        {grouped ? `${items.length} tools` : `${found.length} of ${items.length} tools`}
      </p>
      {grouped ? (
        <div className="space-y-9">
          {TOOL_CATEGORIES.map((c) => {
            // What to buy first comes first on every shelf.
            const list = found.filter((i) => i.category === c.id).sort((x, y) => ORDER.indexOf(x.stage) - ORDER.indexOf(y.stage));
            return list.length ? (
              <section key={c.id} aria-labelledby={`shelf-${c.id}`} className="scroll-mt-24 first:mt-4">
                <h2 id={`shelf-${c.id}`} className="text-[1.25rem] font-semibold tracking-tight text-[#0A0A0A] sm:text-[1.45rem]">{c.label}</h2>
                <p className="mt-0.5 text-[14.5px] text-stone-600">{c.text}</p>
                <Grid items={list} />
              </section>
            ) : null;
          })}
        </div>
      ) : found.length ? (
        <Grid items={found} heading="h2" />
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-8 text-center">
          <p className="text-[15.5px] font-semibold text-stone-900">Nothing here matches that.</p>
          <p className="mt-1 text-[14px] text-stone-600">Try the kind of tool, like &ldquo;meter&rdquo; or &ldquo;vacuum&rdquo;.</p>
          <button type="button" onClick={() => { setTyped(""); setFilter("all"); }} className={`mt-4 inline-flex min-h-11 items-center rounded-lg border border-stone-300 bg-white px-4 text-[14px] font-semibold text-stone-900 hover:bg-stone-50 ${storeRing}`}>
            Show every tool
          </button>
        </div>
      )}
    </section>
  );
}

function Grid({ items, heading }: { readonly items: readonly StoreCard[]; readonly heading?: "h2" | "h3" }) {
  return (
    <ul className="mt-3.5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.slug}>
          <ProductCard item={item} place="shelf" heading={heading} />
        </li>
      ))}
    </ul>
  );
}
