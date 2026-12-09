"use server";

import { getCompanyAccessScope } from "@/lib/database/access-control";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { searchCompanyRecords } from "@/lib/database/queries/record-search";
import type { AppSearchItem } from "@/shared/lib/app-search";

/**
 * The search box's look through the company's own records: customers, jobs,
 * invoices and estimates that match what was typed.
 *
 * Who sees what follows the screens themselves:
 *   - customers: people who can open the Customers screen;
 *   - jobs: people who can see every job (a technician who sees only the
 *     jobs assigned to them gets no job results here; their Schedule has
 *     them);
 *   - invoices and estimates: people who can see billing.
 * The queries run on the person's own session, so row-level security still
 * applies under these checks.
 */

const ADDRESS: Record<"customer" | "job" | "invoice" | "estimate", (id: string) => string> = {
  customer: (id) => `/customers/${id}`,
  job: (id) => `/work/${id}`,
  invoice: (id) => `/invoices/${id}`,
  estimate: (id) => `/estimates/${id}`,
};

export async function searchAppRecordsAction(query: string): Promise<{ items?: AppSearchItem[]; error?: string }> {
  const context = await getActiveCompanyContext();
  if (!context) {
    return { error: "Sign in again to search." };
  }

  if (typeof query !== "string") {
    return { items: [] };
  }

  const access = getCompanyAccessScope(context);
  const kinds = { customers: access.canManageCustomers, jobs: access.canViewAllJobs, billing: access.canViewBilling };
  if (!kinds.customers && !kinds.jobs && !kinds.billing) {
    return { items: [] };
  }

  const rows = await searchCompanyRecords(context.company.id, query, kinds);

  return {
    items: rows.map((row) => ({ kind: row.kind, label: row.label, href: ADDRESS[row.kind](row.id), detail: row.detail || undefined })),
  };
}
