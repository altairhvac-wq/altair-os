"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { SITE_SEARCH_INDEX_PATH } from "@/shared/lib/site/site-search-path";

/**
 * The search in the site's header (owner's redesign brief, 2026-12-27: the navigation gives "clear access to...
 * Search").
 *
 * ============ A REAL SEARCH, AND A LIGHT ONE ============
 * It looks through public/site-search-index.json, a list written from the site's own menu, the School's open
 * lessons, the Lab's units and the tool store (scripts/generate-site-search.mjs). So it can only find pages that
 * exist, and it finds them by the words the pages themselves use.
 *
 * The list (about 19 KB) is fetched the first time someone opens the search, never before, so the header costs a page
 * nothing extra. Nothing a visitor types leaves their browser: the matching is done here, and no request is made per
 * keystroke.
 *
 * If the list cannot be fetched, the box says so and offers the two pages that list everything.
 */

/** [what it is called, where it is, which part of the site, one line about it] */
type Row = readonly [label: string, href: string, group: string, text: string];

const INDEX_URL = SITE_SEARCH_INDEX_PATH;
const MOST = 9;

let cached: readonly Row[] | null = null;

function isRow(value: unknown): value is Row {
  return Array.isArray(value) && value.length === 4 && value.every((part) => typeof part === "string") && (value[1] as string).startsWith("/");
}

/** Every word typed has to be in the page's name, its part of the site or its one line. Names that start with the first word come first. */
function find(rows: readonly Row[], query: string): readonly Row[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored: { row: Row; score: number }[] = [];
  for (const row of rows) {
    const label = row[0].toLowerCase();
    const all = `${label} ${row[2].toLowerCase()} ${row[3].toLowerCase()}`;
    if (!words.every((word) => all.includes(word))) continue;
    const inLabel = words.filter((word) => label.includes(word)).length;
    scored.push({ row, score: (label.startsWith(words[0]) ? 100 : 0) + inLabel * 10 - label.length / 100 });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, MOST).map((s) => s.row);
}

export function SiteSearch({ buttonClassName }: { readonly buttonClassName: string }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<readonly Row[] | null>(cached);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    if (!cached) {
      let gone = false;
      fetch(INDEX_URL)
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error("not found"))))
        .then((body: unknown) => {
          const list = Array.isArray(body) ? body.filter(isRow) : [];
          if (!list.length) throw new Error("empty");
          cached = list;
          if (!gone) setRows(list);
        })
        .catch(() => {
          if (!gone) setFailed(true);
        });
      return () => {
        gone = true;
      };
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, close]);

  const found = useMemo(() => (rows ? find(rows, query) : []), [rows, query]);
  const typed = query.trim().length > 0;

  return (
    <>
      <button ref={buttonRef} type="button" aria-label="Search the site" aria-haspopup="dialog" aria-expanded={open} data-site-search-open onClick={() => setOpen(true)} className={buttonClassName}>
        <Search aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>
      {open ? (
        <div role="dialog" aria-modal="true" aria-labelledby={titleId} data-site-search className="fixed inset-0 z-[70] flex items-start justify-center bg-black/70 px-4 pt-[4.75rem] backdrop-blur-[2px] sm:pt-24" onPointerDown={(event) => { if (event.target === event.currentTarget) close(); }}>
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-ap-gold/45 bg-[#0d0f0c] text-ap-text shadow-[0_34px_80px_-30px_rgba(0,0,0,0.95)]">
            <h2 id={titleId} className="sr-only">
              Search Altair
            </h2>
            <form
              role="search"
              className="flex items-center gap-2 border-b border-ap-text/12 px-3.5"
              onSubmit={(event) => {
                event.preventDefault();
                // Enter opens the first result, the way a search box is expected to.
                if (found[0]) window.location.assign(found[0][1]);
              }}
            >
              <Search aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-ap-gold" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search lessons, tools, calculators, software"
                aria-label="Search lessons, tools, calculators and software"
                autoComplete="off"
                enterKeyHint="search"
                className="min-h-[3.25rem] w-full bg-transparent text-[16px] text-ap-text placeholder:text-ap-muted/70 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              <button type="button" aria-label="Close search" onClick={close} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ap-muted hover:text-ap-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ap-gold-light/80">
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </form>
            <div aria-live="polite" className="max-h-[min(60vh,26rem)] overflow-y-auto p-2">
              {failed ? (
                <p className="px-2.5 py-3 text-[14px] leading-relaxed text-ap-text/85">
                  The search list did not load. Everything is listed on{" "}
                  <Link href="/resources" onClick={close} className="font-semibold text-ap-gold-light underline-offset-4 hover:underline">
                    the free tools page
                  </Link>{" "}
                  and{" "}
                  <Link href="/school" onClick={close} className="font-semibold text-ap-gold-light underline-offset-4 hover:underline">
                    the School
                  </Link>
                  .
                </p>
              ) : !typed ? (
                <p className="px-2.5 py-3 text-[13.5px] text-ap-muted">Try &ldquo;superheat&rdquo;, &ldquo;furnace&rdquo;, &ldquo;invoice&rdquo; or &ldquo;EPA&rdquo;.</p>
              ) : !rows ? (
                <p className="px-2.5 py-3 text-[13.5px] text-ap-muted">Loading the list.</p>
              ) : found.length === 0 ? (
                <p data-site-search-none className="px-2.5 py-3 text-[14px] text-ap-text/85">
                  Nothing on the site matches &ldquo;{query.trim()}&rdquo;.
                </p>
              ) : (
                <ul data-site-search-results>
                  {found.map(([label, href, group, text]) => (
                    <li key={href}>
                      <Link href={href} onClick={close} className="group flex min-h-12 items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-ap-text/8 focus-visible:bg-ap-text/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ap-gold-light/80">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14.5px] font-semibold text-ap-text">{label}</span>
                          <span className="block truncate text-[12.5px] text-ap-muted">
                            <span className="text-ap-gold">{group}</span>
                            {text ? ` · ${text}` : ""}
                          </span>
                        </span>
                        <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-ap-muted group-hover:text-ap-gold-light" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
