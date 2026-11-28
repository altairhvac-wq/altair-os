import type { Metadata } from "next";
import { requirePlatformAdmin } from "@/lib/database/platform-admin";
import { loadCompanyCostsPage } from "@/lib/company-costs/store";
import { CompanyCostsView } from "@/shared/components/platform-admin/costs/CompanyCostsView";
import { isCompanyCostCategory, resolveCompanyCostPeriod } from "@/shared/types/company-costs";

export const metadata: Metadata = {
  title: "Company costs",
};

type CompanyCostsPageProps = {
  searchParams: Promise<{ period?: string; category?: string; page?: string }>;
};

/**
 * Platform > Company costs: what it costs to run the platform itself.
 * Platform admins only. The layout already gates this, and the page checks
 * again because everything below is read with the service role. Anyone else
 * gets a 404 (requirePlatformAdmin), the same as a page that does not exist.
 *
 * The page only reads. Repeating bills are filled in by the daily
 * billing-maintenance cron and by every change made here.
 */
export default async function CompanyCostsPage({ searchParams }: CompanyCostsPageProps) {
  await requirePlatformAdmin();
  const params = await searchParams;
  const data = await loadCompanyCostsPage({
    period: resolveCompanyCostPeriod(params.period),
    category: isCompanyCostCategory(params.category) ? params.category : null,
    page: Number.parseInt(params.page ?? "1", 10) || 1,
  });
  return <CompanyCostsView data={data} />;
}
