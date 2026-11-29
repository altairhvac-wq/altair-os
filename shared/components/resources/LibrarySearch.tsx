"use client";

import { useDeferredValue, useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileText } from "lucide-react";

/**
 * Client-side search over the published Insights guides the server already
 * loaded. No request is made while typing; filtering is a substring match on
 * title and summary. Every string is rendered as a React text node.
 *
 * History: until 2026-11-29 this also held both YouTube channels' newest
 * uploads on two shelves. The equipment lessons moved to the HVAC School
 * (/school) and the business videos to a fixed row on the library page, so
 * this is the guides only. Twelve show at a time.
 */

export type LibraryItem = {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly href: string;
  readonly date: string;
};

const PAGE_SIZE = 12;

function normalise(text: string): string {
  return text.toLocaleLowerCase("en-US").normalize("NFKD").replace(/[̀-ͯ]/g, "");
}

function formatDate(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  // One time zone for the server and every visitor, or the server's text and the browser's text differ for items
  // published near midnight UTC (a hydration error, found 2026-11-27).
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/50 focus-visible:ring-offset-2";

export function LibrarySearch({ items }: { readonly items: readonly LibraryItem[] }) {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE_SIZE);
  const deferredQuery = useDeferredValue(query);
  const inputId = useId();

  const indexed = useMemo(
    () => items.map((item) => ({ item, haystack: normalise(`${item.title} ${item.summary}`) })),
    [items],
  );

  const terms = normalise(deferredQuery).split(/\s+/).filter(Boolean);
  const results = indexed.filter(({ haystack }) => terms.every((term) => haystack.includes(term))).map(({ item }) => item);
  const visible = results.slice(0, shown);

  return (
    <div className="mt-4">
      <label htmlFor={inputId} className="block text-sm font-medium text-stone-800">
        Search the guides
      </label>
      <input
        id={inputId}
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setShown(PAGE_SIZE);
        }}
        placeholder="Try pricing, invoice, labor rate, hiring…"
        autoComplete="off"
        className="mt-1.5 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 outline-none focus:border-[#A4823A] focus:ring-2 focus:ring-[#C2A05A]/30"
      />

      <p className="mt-4 text-sm text-stone-600" aria-live="polite">
        {results.length === 1 ? "1 guide" : `${results.length} guides`}
      </p>

      {results.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-stone-200/80 bg-white px-6 py-10 text-center text-sm text-stone-600">
          {items.length === 0 ? "No guides are published yet. Check back soon." : "Nothing matches that search. Try a shorter or different word."}
        </p>
      ) : (
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {visible.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className={`group flex h-full flex-col rounded-2xl border border-stone-200/80 bg-white px-5 py-4 shadow-sm transition-colors hover:border-[#C2A05A] ${focusRing}`}
              >
                <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#77591B]">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-900 text-[#e8d9ac]">
                    <FileText aria-hidden="true" className="h-3.5 w-3.5" />
                  </span>
                  Guide · Insights
                </span>
                <h3 className="mt-2.5 text-base font-semibold leading-snug tracking-tight text-[#0A0A0A] group-hover:text-[#77591B]">{item.title}</h3>
                {item.summary ? <span className="mt-1.5 block text-sm leading-relaxed text-stone-600">{item.summary}</span> : null}
                <span className="mt-auto flex items-center justify-between gap-3 pt-3 text-[13px] text-stone-500">
                  {formatDate(item.date) ? <time dateTime={item.date}>{formatDate(item.date)}</time> : <span />}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#77591B]">
                    Read it
                    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {results.length > shown ? (
        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => setShown(results.length)}
            className={`inline-flex min-h-11 items-center rounded-lg border border-stone-300 bg-white px-5 text-sm font-semibold text-stone-800 hover:border-[#C2A05A] ${focusRing}`}
          >
            Show all {results.length}
          </button>
        </div>
      ) : null}
    </div>
  );
}
