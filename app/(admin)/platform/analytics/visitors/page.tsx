import type { Metadata } from "next";
import { requirePlatformAdmin } from "@/lib/database/platform-admin";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { getVisitorLog, todayIn } from "@/lib/database/services/visitor-log";
import { VisitorLogView } from "@/shared/components/platform-admin/analytics/VisitorLogView";

export const metadata: Metadata = {
  title: "Visitors",
};

type VisitorsPageProps = {
  searchParams: Promise<{ from?: string; to?: string; only?: string }>;
};

/**
 * The owner's visit log (2026-12-17): one card per visit, today by default.
 * Platform admins only; the data crosses tenants with the service role.
 */
export default async function VisitorsPage({ searchParams }: VisitorsPageProps) {
  await requirePlatformAdmin();
  const [params, context] = await Promise.all([searchParams, getActiveCompanyContext()]);
  const log = await getVisitorLog({ from: params.from, to: params.to, timeZone: context?.company.timezone ?? null });
  return <VisitorLogView log={log} today={todayIn(log.timeZone)} onlyStayed={params.only === "stayed"} />;
}
