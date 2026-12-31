import { STORE_PLACES, STORE_SOURCES, type StoreSummary } from "@/shared/lib/store/analytics";
import { TOOL_CATALOG, toolBySlug, toolName } from "@/shared/lib/store/catalog";
import { isRetailerId, RETAILERS, TOOL_CATEGORIES } from "@/shared/lib/store/types";
import { AnalyticsPanel, BarList, DataTable, EmptyState, Kpi, KpiGrid } from "./AnalyticsPrimitives";

/**
 * The tool store tab (owner, 2026-12-24): who comes, from where, which tools they open, and how often they press through
 * to a shop. A press is a press: whether anybody bought is only in the shop's own report, and the page says so.
 */
export function StoreTab({ store }: { store: StoreSummary | null }) {
  if (!store) return <EmptyState title="Not measured yet" description="The store's counts come from the engagement counts (migration 209)." />;
  if (!store.visitors && !store.opened && !store.clicks && !store.fromLab && !store.jobs.length && !store.wants.length && !store.builderStarts && !store.added && !store.compared) {
    return <EmptyState title="No store visits in this period" description="Visits, tools opened and shop clicks show here once people find /tools." />;
  }
  const pct = (n: number, of: number) => (of > 0 ? `${Math.round((100 * n) / of)}%` : "\u2014");
  const name = (slug: string) => {
    const t = toolBySlug(slug);
    return t ? toolName(t) : slug;
  };
  const byCategory = TOOL_CATEGORIES.map((c) => {
    const slugs = new Set(TOOL_CATALOG.filter((t) => t.category === c.id).map((t) => t.slug));
    return { label: c.label, value: store.tools.filter((t) => slugs.has(t.slug)).reduce((n, t) => n + t.clicks, 0) };
  }).filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
  return (
    <div className="grid gap-3">
      <KpiGrid columns={4}>
        <Kpi label="Store visits" value={String(store.visitors)} counted="Different people who reached any store page, added up by where they came from (someone who came from two places counts twice)." />
        <Kpi label="Tools opened" value={String(store.opened)} counted="Different people per tool page, added up across tools." />
        <Kpi label="Clicks to a shop" value={String(store.clicks)} hint={`${store.clickers} ${store.clickers === 1 ? "person" : "people"}`} counted="Presses on a shop button or on the bag's Add to Amazon cart button. Not sales: only the shop's own report knows those." />
        <Kpi label="Came back another day" value={String(store.returning)} counted="People who had been to the store on an earlier day, in the same browser." />
      </KpiGrid>
      <KpiGrid columns={4}>
        <Kpi label="Tool bag builder started" value={String(store.builderStarts)} counted="People who answered the first question of the builder." />
        <Kpi label="Lists built" value={String(store.builderDone)} counted="People who reached their finished tool list." />
        <Kpi label="Added a tool to a list" value={String(store.added)} counted="Different people per tool, added up. Saving a tool is not buying it." />
        <Kpi label="Opened a comparison" value={String(store.compared)} counted="Different people per comparison, added up across kinds of tool." />
      </KpiGrid>
      <div className="grid gap-3 lg:grid-cols-2">
        <AnalyticsPanel title="What work they picked" counted="People who tapped a kind of work or a service call on the store's front page.">
          <BarList rows={store.jobs.map((j) => ({ label: j.label, value: j.people }))} valueLabel="People" emptyTitle="Nobody has picked yet." />
        </AnalyticsPanel>
        <AnalyticsPanel title="What they wish we had" counted="People who tapped a tool we don't carry. This is the list to look at before buying stock.">
          <BarList rows={store.wants.map((w) => ({ label: w.label, value: w.people }))} valueLabel="People" emptyTitle="No requests yet." />
        </AnalyticsPanel>
        <AnalyticsPanel title="Where visits came from" counted="The page or site just before the store.">
          <BarList rows={store.sources.map((s) => ({ label: STORE_SOURCES[s.source], value: s.visitors }))} valueLabel="People" emptyTitle="No visits yet." />
        </AnalyticsPanel>
        <AnalyticsPanel title="Clicks by kind of tool" counted="Presses on a shop button, by shelf. The cart button carries several tools, so it is not split here.">
          <BarList rows={byCategory} valueLabel="Clicks" emptyTitle="No shop clicks yet." />
        </AnalyticsPanel>
        <AnalyticsPanel title="Where the click happened" counted="Presses on a shop button, by the page it was on.">
          <BarList rows={store.places.map((p) => ({ label: STORE_PLACES[p.place], value: p.clicks }))} valueLabel="Clicks" emptyTitle="No shop clicks yet." />
        </AnalyticsPanel>
        <AnalyticsPanel title="Which shop" counted="Presses, by the shop they went to, the cart button included.">
          <BarList rows={store.retailers.map((r) => ({ label: isRetailerId(r.retailer) ? RETAILERS[r.retailer].label : "The maker's own site", value: r.clicks }))} valueLabel="Clicks" emptyTitle="No shop clicks yet." />
        </AnalyticsPanel>
      </div>
      <AnalyticsPanel title="By tool" counted="Opened: different people who opened the tool's page. Clicks: presses on its shop button from any page. From the Lab: presses on it in a finished call's report. Own it: people who tapped &quot;I have it&quot;.">
        <DataTable
          headers={[{ label: "Tool" }, { label: "Opened", align: "right" }, { label: "Clicks to a shop", align: "right" }, { label: "People who clicked", align: "right" }, { label: "Share of store visits", align: "right" }, { label: "From the Lab", align: "right" }, { label: "Own it", align: "right" }]}
          rows={store.tools.map((t) => ({ key: t.slug, cells: [name(t.slug), t.opened, t.clicks, t.clickers, pct(t.clickers, store.visitors), t.fromLab, t.have] }))}
          emptyTitle="No tools opened yet."
        />
      </AnalyticsPanel>
    </div>
  );
}
