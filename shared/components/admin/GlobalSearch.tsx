"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Briefcase, Calculator, ClipboardList, CornerDownLeft, FileText, LayoutGrid, Search, User, X } from "lucide-react";
import { loadAppSearchIndexAction } from "@/app/actions/app-search";
import { searchAppRecordsAction } from "@/app/actions/record-search";
import { APP_SEARCH_KIND_LABEL, groupAppSearchResults, searchApp, type AppSearchIndex, type AppSearchItem, type AppSearchKind } from "@/shared/lib/app-search";

/**
 * The search box in the top bar (shared/lib/app-search.ts says what it
 * searches). Press the button, or Ctrl+K / Cmd+K, type a few letters, and go
 * straight to a screen, a customer, a job, an invoice, an estimate, a how-to
 * note or a free tool.
 *
 * Screens, notes and tools are a fixed list, fetched the first time the box
 * opens and matched here in the browser. Records are looked up on the app's
 * own server a moment after typing stops (app/actions/record-search.ts),
 * which decides what this person may see. What is typed goes nowhere else.
 */

const ICON: Record<AppSearchKind, typeof Search> = { screen: LayoutGrid, customer: User, job: Briefcase, invoice: FileText, estimate: ClipboardList, note: BookOpen, tool: Calculator };

/** How long typing has to pause before the records are looked up. */
const RECORD_SEARCH_DELAY_MS = 250;

/** What to show before anything is typed: the places people go most. */
const STARTERS = ["New job", "New customer", "New invoice", "Work", "Customers", "Help"];

export function GlobalSearch({ tone = "dark" }: { readonly tone?: "dark" | "light" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<AppSearchIndex | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  // Record matches, kept with the text they answer so a slow answer to older text is never shown.
  const [records, setRecords] = useState<{ readonly query: string; readonly items: AppSearchItem[] } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const loading = open && !index && !loadError;

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
    setRecords(null);
    buttonRef.current?.focus();
  }, []);

  // Ctrl+K / Cmd+K from anywhere in the app.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The list is fetched once, the first time the box opens.
  useEffect(() => {
    if (!open || index) return;
    let cancelled = false;
    loadAppSearchIndexAction()
      .then((result) => {
        if (cancelled) return;
        if (result.index) setIndex(result.index);
        else setLoadError(result.error ?? "Search could not load. Try again.");
      })
      .catch(() => {
        if (!cancelled) setLoadError("Search could not load. Check your connection and try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [open, index]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const asked = query.trim();
  const searchesRecords = open && asked.length >= 2;

  // Customers, jobs, invoices and estimates: asked for once typing pauses.
  useEffect(() => {
    if (!searchesRecords) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchAppRecordsAction(asked)
        .then((result) => {
          if (!cancelled) setRecords({ query: asked, items: result.items ?? [] });
        })
        .catch(() => {
          if (!cancelled) setRecords({ query: asked, items: [] });
        });
    }, RECORD_SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [asked, searchesRecords]);

  const recordItems = searchesRecords && records?.query === asked ? records.items : null;
  const lookingUpRecords = searchesRecords && recordItems === null;

  const results = useMemo<AppSearchItem[]>(() => {
    if (!index) return [];
    if (asked === "") return STARTERS.map((label) => index.items.find((item) => item.kind === "screen" && item.label === label)).filter((item): item is AppSearchItem => Boolean(item));
    return [...searchApp(index, query), ...(recordItems ?? [])];
  }, [index, query, asked, recordItems]);
  const groups = useMemo(() => groupAppSearchResults(results), [results]);
  // Arrow keys walk the results in the order they are drawn: group by group.
  const flat = useMemo(() => groups.flatMap((group) => group.items), [groups]);

  const go = (item: AppSearchItem) => {
    close();
    if (item.kind === "tool") window.open(item.href, "_blank", "noopener");
    else router.push(item.href);
  };

  const onInputKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((value) => Math.min(flat.length - 1, value + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((value) => Math.max(0, value - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = flat[active];
      if (item) go(item);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  };

  const buttonLook =
    tone === "dark"
      ? "border-white/15 bg-white/[0.06] text-[#e9e2d3] hover:bg-white/[0.12]"
      : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50";

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search the app"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="global-search-button"
        className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/60 ${buttonLook}`}
      >
        <Search aria-hidden="true" className="h-4 w-4" />
        <span className="hidden lg:inline">Search</span>
        <kbd className="hidden rounded border border-current/25 px-1 text-[10px] font-semibold opacity-70 xl:inline">Ctrl K</kbd>
      </button>

      {open ? (
        <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/45 px-3 pt-[8vh] sm:pt-[12vh]" onMouseDown={(event) => event.target === event.currentTarget && close()}>
          <div role="dialog" aria-modal="true" aria-label="Search the app" data-testid="global-search-dialog" className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/10">
            <div className="flex items-center gap-2 border-b border-stone-200 px-4">
              <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-stone-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                onKeyDown={onInputKey}
                type="search"
                autoComplete="off"
                spellCheck={false}
                placeholder="Find a customer, a job, an invoice or a screen"
                aria-label="Search for a customer, a job, an invoice, a screen or a how-to"
                aria-controls="global-search-results"
                className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-stone-900 outline-none placeholder:text-stone-400 [&::-webkit-search-cancel-button]:hidden"
              />
              <button type="button" onClick={close} aria-label="Close search" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/60">
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>

            <div id="global-search-results" className="max-h-[60vh] overflow-y-auto px-2 py-2" aria-live="polite">
              {loading ? <p className="px-3 py-6 text-center text-sm text-stone-500">Loading…</p> : null}
              {loadError ? <p role="alert" className="px-3 py-6 text-center text-sm text-red-700">{loadError}</p> : null}
              {index && flat.length === 0 && asked !== "" && !lookingUpRecords ? (
                <p className="px-3 py-6 text-center text-sm text-stone-600">
                  Nothing found for &ldquo;{asked}&rdquo;. Try a customer&rsquo;s name or phone number, a job or invoice number, or the name of a screen.
                </p>
              ) : null}
              {index && query.trim() === "" && flat.length > 0 ? <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-400">Go to</p> : null}
              {groups.map((group) => {
                const Icon = ICON[group.kind];
                return (
                  <div key={group.kind} className="mb-1 last:mb-0">
                    {query.trim() !== "" ? <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-400">{APP_SEARCH_KIND_LABEL[group.kind]}</p> : null}
                    <ul>
                      {group.items.map((item) => {
                        const position = flat.indexOf(item);
                        const selected = position === active;
                        return (
                          <li key={`${item.kind}-${item.href}-${item.label}`}>
                            <button
                              type="button"
                              onClick={() => go(item)}
                              onMouseEnter={() => setActive(position)}
                              data-active={selected || undefined}
                              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${selected ? "bg-[#fbf3df]" : "hover:bg-stone-50"}`}
                            >
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-600">
                                <Icon aria-hidden="true" className="h-4 w-4" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-stone-900">{item.label}</span>
                                {item.detail ? <span className="block truncate text-xs text-stone-500">{item.detail}</span> : null}
                              </span>
                              {item.kind === "tool" ? <span className="shrink-0 text-[11px] text-stone-400">opens in a new tab</span> : selected ? <CornerDownLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-stone-400" /> : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
              {index && lookingUpRecords ? <p className="px-3 py-2 text-xs text-stone-500">Looking through your customers, jobs and invoices…</p> : null}
            </div>

            <p className="border-t border-stone-200 px-4 py-2 text-[11px] text-stone-500">Finds screens, customers, jobs, invoices, estimates, how-to notes and free tools. You see only what your role can open.</p>
          </div>
        </div>
      ) : null}
    </>
  );
}
