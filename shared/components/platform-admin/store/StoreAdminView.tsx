"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { removeStoreLinkAction, saveAmazonTagAction, saveStoreLinkAction, saveStoreListingAction, type StoreActionResult } from "@/app/actions/platform-store";
import { StorePhotos } from "@/shared/components/platform-admin/store/StorePhotos";
import type { StoreRead } from "@/lib/store/overrides";
import { pt } from "@/shared/components/platform-admin/north-star-m13/platform-north-star-styles";
import { TOOL_CATALOG, toolName } from "@/shared/lib/store/catalog";
import { amazonSearchUrl, buyLinks } from "@/shared/lib/store/links";
import { makerBuying } from "@/shared/lib/store/makers";
import { TOOLS_PATH, toolPath } from "@/shared/lib/store/paths";
import { type RetailerId, RETAILERS, MOVABLE_CATEGORIES, TOOL_CATEGORIES, type ToolProduct } from "@/shared/lib/store/types";

/**
 * The owner's screen for the tool store. One box for the Amazon tracking ID (it goes on every Amazon link at once), then
 * every tool with its links, its line of text, its shelf and an on/off switch.
 */
const card = "rounded-2xl border border-stone-200 bg-white px-4 py-4 shadow-sm sm:px-5";
const primary = "inline-flex min-h-10 items-center justify-center rounded-lg bg-[#0A0A0A] px-4 text-sm font-semibold text-white hover:bg-stone-800 disabled:opacity-60";
const secondary = "inline-flex min-h-10 items-center justify-center rounded-lg border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-60";
const input = "min-h-10 w-full min-w-0 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-[#A4823A] focus:ring-2 focus:ring-[#C2A05A]/30";
const label = "block text-xs font-semibold text-stone-700";

type Run = (work: () => Promise<StoreActionResult>, done?: () => void) => void;

function useRun(): { readonly run: Run; readonly pending: boolean; readonly said: StoreActionResult | null } {
  const [pending, start] = useTransition();
  const [said, setSaid] = useState<StoreActionResult | null>(null);
  const run: Run = (work, done) =>
    start(async () => {
      try {
        const result = await work();
        setSaid(result);
        if (result.success) done?.();
      } catch {
        setSaid({ error: "That did not go through. Check your connection and try again." });
      }
    });
  return { run, pending, said };
}

function Said({ said }: { readonly said: StoreActionResult | null }) {
  return (
    <p role="status" className={`text-sm font-medium ${said?.error ? "text-red-700" : "text-emerald-800"} ${said ? "mt-2" : ""}`}>
      {said?.error ?? said?.success ?? ""}
    </p>
  );
}

export function StoreAdminView({ data, photos }: { readonly data: StoreRead; /** Tool slug to the address of our own photo of it. */ readonly photos: Readonly<Record<string, string>> }) {
  const { overrides } = data;
  const [find, setFind] = useState("");
  const words = find.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = TOOL_CATALOG.filter((t) => words.every((w) => `${toolName(t)} ${t.kind}`.toLowerCase().includes(w)));
  const canAmazon = TOOL_CATALOG.filter((t) => makerBuying(t.maker).amazon !== "no");
  const exact = canAmazon.filter((t) => buyLinks(t, overrides).some((l) => l.retailer === "amazon" && l.exact)).length;
  return (
    <div className={`${pt.workspaceStack} pt-4`}>
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-950">Tool store</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-stone-700">
          What people see at <Link href={TOOLS_PATH} target="_blank" className="font-semibold underline underline-offset-2">{TOOLS_PATH}</Link>. Visits and shop clicks are under{" "}
          <Link href="/platform/analytics?tab=store" className="font-semibold underline underline-offset-2">Analytics, Tool store</Link>. Sales only show in each shop&rsquo;s own report.
        </p>
      </header>
      {!data.installed ? (
        <p role="status" className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <b>Migration 234 hasn&rsquo;t been run yet.</b> The store works and shows every tool with plain links. You can&rsquo;t save anything here until it has.
        </p>
      ) : !data.ok ? (
        <p role="alert" className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-950">Your saved settings could not be read just now. Reload before you change anything.</p>
      ) : null}
      <StorePhotos photos={photos} />
      <AmazonTag tag={overrides.amazonTag} exact={exact} of={canAmazon.length} />
      <section aria-label="Tools" className="grid grid-cols-1 gap-2.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold text-stone-950">{TOOL_CATALOG.length} tools</h2>
          <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a tool" aria-label="Find a tool" className={`${input} sm:max-w-xs`} />
        </div>
        {list.map((tool) => <ToolRow key={tool.slug} tool={tool} data={data} />)}
        {list.length ? null : <p className="text-sm text-stone-600">No tool matches that.</p>}
      </section>
    </div>
  );
}

function AmazonTag({ tag, exact, of }: { readonly tag: string | null; readonly exact: number; readonly of: number }) {
  const [value, setValue] = useState(tag ?? "");
  const { run, pending, said } = useRun();
  return (
    <section aria-labelledby="amazon" className={card}>
      <h2 id="amazon" className="text-lg font-semibold text-stone-950">Amazon</h2>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-stone-700">
        {tag ? <><b>On.</b> Every Amazon link carries your ID, and the store shows the sentence Amazon requires.</> : <><b>Not earning yet.</b> Amazon gives you a tracking ID when you join Amazon Associates. Paste it here once and every Amazon link starts carrying it.</>}
      </p>
      <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); run(() => saveAmazonTagAction({ tag: value })); }}>
        <label className={`${label} min-w-[14rem] flex-1 sm:max-w-sm`}>
          Tracking ID
          <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="ends in -20" autoComplete="off" spellCheck={false} className={`${input} mt-1 font-mono`} />
        </label>
        <button type="submit" disabled={pending || value.trim() === (tag ?? "")} className={primary}>{pending ? "Saving" : "Save"}</button>
      </form>
      <Said said={said} />
      <p className="mt-2 text-xs leading-relaxed text-stone-600">
        {exact} of {of} tools link to the exact product. The rest open an Amazon search for the model number, which works too, but the exact page is better for the buyer. Never buy through your own links: Amazon doesn&rsquo;t pay for those and can close the account.
      </p>
    </section>
  );
}

function ToolRow({ tool, data }: { readonly tool: ToolProduct; readonly data: StoreRead }) {
  const { overrides } = data;
  const row = overrides.listings.find((l) => l.slug === tool.slug);
  const shown = row?.enabled !== false;
  const saved = overrides.links.filter((l) => l.slug === tool.slug);
  const maker = makerBuying(tool.maker);
  const shops = (Object.keys(RETAILERS) as RetailerId[]).filter((r) => r !== "amazon" || maker.amazon !== "no");
  const [bestFor, setBestFor] = useState(row?.best_for ?? tool.bestFor);
  const [category, setCategory] = useState<string>(row?.category ?? tool.category);
  const [retailer, setRetailer] = useState<RetailerId>(shops[0]);
  const [url, setUrl] = useState("");
  const [earns, setEarns] = useState(false);
  const [sponsored, setSponsored] = useState(false);
  const { run, pending, said } = useRun();
  const listing = (enabled: boolean) => run(() => saveStoreListingAction({ slug: tool.slug, enabled, bestFor, category }));
  const live = buyLinks(tool, overrides);
  return (
    <details className={`${card} group min-w-0`}>
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-stone-950">{toolName(tool)}</span>
          <span className="block text-sm text-stone-600">{live.map((l) => (l.retailer === "maker" ? "Maker\u2019s dealer page" : `${RETAILERS[l.retailer].label}${l.exact ? "" : " search"}${l.program === "active" ? ", earning" : ""}`)).join(" \u00b7 ")}</span>
        </span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${shown ? "bg-emerald-100 text-emerald-900" : "bg-stone-200 text-stone-700"}`}>{shown ? "Showing" : "Hidden"}</span>
        <span className="text-sm font-semibold text-[#77591B] group-open:hidden">Edit</span>
        <span className="hidden text-sm font-semibold text-[#77591B] group-open:inline">Close</span>
      </summary>
      <div className="mt-4 grid grid-cols-1 gap-5 border-t border-stone-200 pt-4 lg:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold text-stone-950">Where to buy it</h3>
          {maker.note ? <p className="mt-1 text-xs leading-relaxed text-stone-600">{maker.note}</p> : null}
          {saved.length ? (
            <ul className="mt-2 divide-y divide-stone-200 rounded-lg border border-stone-200">
              {saved.map((l) => (
                <li key={l.retailer} className="flex items-center gap-2 px-3 py-2">
                  <span className="min-w-0 flex-1 text-sm">
                    <b>{RETAILERS[l.retailer].label}</b>{l.relationship === "sponsored" ? " (paid placement)" : l.program === "active" ? " (earns a commission)" : ""}
                    <a href={l.url} target="_blank" rel="noopener nofollow" className="block truncate text-xs text-stone-600 underline underline-offset-2">{l.url}</a>
                  </span>
                  <button type="button" disabled={pending} className={secondary} onClick={() => run(() => removeStoreLinkAction({ slug: tool.slug, retailer: l.retailer }))}>Remove</button>
                </li>
              ))}
            </ul>
          ) : null}
          <form className="mt-3 grid grid-cols-1 gap-2" onSubmit={(e) => { e.preventDefault(); run(() => saveStoreLinkAction({ slug: tool.slug, retailer, url, earns, sponsored }), () => setUrl("")); }}>
            <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-2">
              <label className={label}>Shop
                <select value={retailer} onChange={(e) => setRetailer(e.target.value as RetailerId)} className={`${input} mt-1`}>{shops.map((r) => <option key={r} value={r}>{RETAILERS[r].label}</option>)}</select>
              </label>
              <label className={label}>Link to the product
                <input value={url} onChange={(e) => setUrl(e.target.value)} type="url" placeholder="https://" className={`${input} mt-1`} />
              </label>
            </div>
            {retailer === "amazon" ? (
              <p className="text-xs leading-relaxed text-stone-600">
                <a href={amazonSearchUrl(tool.search, null)} target="_blank" rel="noopener nofollow" className="font-semibold underline underline-offset-2">Find it on Amazon</a>, open the right product, and paste that page&rsquo;s link. Your ID is added for you.
              </p>
            ) : (
              <label className="flex items-start gap-2 text-sm text-stone-800"><input type="checkbox" checked={earns} onChange={(e) => setEarns(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#77591B]" /> This is an affiliate link that pays us</label>
            )}
            <label className="flex items-start gap-2 text-sm text-stone-800"><input type="checkbox" checked={sponsored} onChange={(e) => setSponsored(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#77591B]" /> A company paid for this spot (the card will say so)</label>
            <div><button type="submit" disabled={pending || !url.trim()} className={primary}>{pending ? "Saving" : "Save link"}</button></div>
          </form>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-stone-950">On the page</h3>
          <div className="mt-2 grid gap-2">
            <label className={label}>Best for
              <textarea value={bestFor} onChange={(e) => setBestFor(e.target.value)} maxLength={160} rows={2} className={`${input} mt-1`} />
            </label>
            <label className={label}>Shelf
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${input} mt-1`}>{(tool.category === "books" ? TOOL_CATEGORIES.filter((c) => c.id === "books") : MOVABLE_CATEGORIES).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={pending} className={primary} onClick={() => listing(shown)}>Save</button>
              <button type="button" disabled={pending} className={secondary} onClick={() => listing(!shown)}>{shown ? "Hide from the store" : "Show in the store"}</button>
              <Link href={toolPath(tool.slug)} target="_blank" className={secondary}>See its page</Link>
            </div>
          </div>
        </div>
      </div>
      <Said said={said} />
    </details>
  );
}
