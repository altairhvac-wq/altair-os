import type { Metadata } from "next";
import { requirePlatformAdmin } from "@/lib/database/platform-admin";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { getPlatformAnalytics } from "@/lib/database/services/platform-analytics";
import {
  PlatformAnalyticsView,
  resolveAnalyticsTab,
} from "@/shared/components/platform-admin/analytics/PlatformAnalyticsView";

export const metadata: Metadata = {
  title: "Platform analytics",
};

type PlatformAnalyticsPageProps = {
  searchParams: Promise<{ tab?: string; range?: string }>;
};

/**
 * Owner analytics: traffic, acquisition funnel, product usage, revenue and
 * marketing attribution across every tenant. Platform admins only — the
 * layout already gates this, and the page checks again because the data
 * below crosses tenants with the service role.
 *
 * Days and "today" run in the owner's own company time zone (resolved the
 * same way as everywhere else in the app); without one, the service falls
 * back to ANALYTICS_TIME_ZONE or Mountain time.
 */
export default async function PlatformAnalyticsPage({ searchParams }: PlatformAnalyticsPageProps) {
  await requirePlatformAdmin();
  const [params, context] = await Promise.all([searchParams, getActiveCompanyContext()]);
  const data = await getPlatformAnalytics(params.range ?? null, { timeZone: context?.company.timezone ?? null });
  return <PlatformAnalyticsView data={data} tab={resolveAnalyticsTab(params.tab)} />;
}
