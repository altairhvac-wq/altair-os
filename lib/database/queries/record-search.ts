import "server-only";

import { createClient } from "@/lib/supabase/server";
import { buildSearchFilter, normalizeSearchTerm } from "@/lib/database/queries/pagination";

/**
 * The top bar's search box, looking through a company's own records.
 *
 * A few best matches per kind, never a list page: each query is capped at
 * RECORD_SEARCH_LIMIT rows and selects only what one result line shows. The
 * caller (app/actions/record-search.ts) decides which kinds the signed-in
 * person may see; this module only runs the kinds it is asked for.
 *
 * Every query is scoped by company id and runs on the signed-in person's own
 * session, so row-level security is still the last word.
 */

export const RECORD_SEARCH_LIMIT = 5;

export type RecordSearchKinds = {
  readonly customers: boolean;
  readonly jobs: boolean;
  readonly billing: boolean;
};

export type RecordSearchRow = {
  readonly kind: "customer" | "job" | "invoice" | "estimate";
  readonly id: string;
  readonly label: string;
  readonly detail: string;
};

type CustomerHit = { id: string; name: string | null; phone: string | null; email: string | null; city: string | null; state: string | null };
type JobHit = { id: string; job_number: string; job_type: string | null; service_address: string | null; city: string | null; status: string | null; customers: { name: string | null } | null };
type DocumentHit = { id: string; number: string; status: string | null; total: number | null; customers: { name: string | null } | null };

const CUSTOMER_COLUMNS = ["name", "company_name", "phone", "email"] as const;
const JOB_COLUMNS = ["job_number", "service_address", "job_type"] as const;

const words = (value: string | null | undefined) => (value ?? "").replace(/_/g, " ").trim();
const joined = (parts: (string | null | undefined)[]) => parts.map((part) => (part ?? "").trim()).filter(Boolean).join(" · ");
const money = (value: number | null) =>
  value === null || Number.isNaN(Number(value)) ? "" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value));

export async function searchCompanyRecords(companyId: string, search: string, kinds: RecordSearchKinds): Promise<RecordSearchRow[]> {
  const term = normalizeSearchTerm(search);
  if (!term) return [];

  const supabase = await createClient();
  const failed = (what: string, error: { code?: string; message: string }) => console.error(`[searchCompanyRecords] ${what} query failed:`, { companyId, code: error.code, message: error.message });

  const customers = async (): Promise<RecordSearchRow[]> => {
    if (!kinds.customers) return [];
    const { data, error } = await supabase
      .from("customers")
      .select("id, name, phone, email, city, state")
      .eq("company_id", companyId)
      .is("deleted_at", null)
      .is("archived_at", null)
      .or(buildSearchFilter(CUSTOMER_COLUMNS, term))
      .order("created_at", { ascending: false })
      .limit(RECORD_SEARCH_LIMIT);
    if (error) {
      failed("customers", error);
      return [];
    }
    return ((data ?? []) as unknown as CustomerHit[]).map((row) => ({
      kind: "customer",
      id: row.id,
      label: row.name?.trim() || "Customer",
      detail: joined([row.phone, joined([row.city, row.state]).replace(" · ", ", ")]) || (row.email ?? ""),
    }));
  };

  const jobs = async (): Promise<RecordSearchRow[]> => {
    if (!kinds.jobs) return [];
    const { data, error } = await supabase
      .from("jobs")
      .select("id, job_number, job_type, service_address, city, status, customers(name)")
      .eq("company_id", companyId)
      .is("deleted_at", null)
      .is("archived_at", null)
      .or(buildSearchFilter(JOB_COLUMNS, term))
      .order("scheduled_at", { ascending: false })
      .limit(RECORD_SEARCH_LIMIT);
    if (error) {
      failed("jobs", error);
      return [];
    }
    return ((data ?? []) as unknown as JobHit[]).map((row) => ({
      kind: "job",
      id: row.id,
      label: joined([row.job_number, row.customers?.name]),
      detail: joined([row.job_type, row.service_address, words(row.status)]),
    }));
  };

  const documents = async (table: "invoices" | "estimates", column: "invoice_number" | "estimate_number", kind: "invoice" | "estimate"): Promise<RecordSearchRow[]> => {
    if (!kinds.billing) return [];
    const { data, error } = await supabase
      .from(table)
      .select(`id, number:${column}, status, total, customers(name)`)
      .eq("company_id", companyId)
      .is("deleted_at", null)
      .is("archived_at", null)
      .or(buildSearchFilter([column], term))
      .order("created_at", { ascending: false })
      .limit(RECORD_SEARCH_LIMIT);
    if (error) {
      failed(table, error);
      return [];
    }
    return ((data ?? []) as unknown as DocumentHit[]).map((row) => ({
      kind,
      id: row.id,
      label: joined([row.number, row.customers?.name]),
      detail: joined([money(row.total), words(row.status)]),
    }));
  };

  const [customerRows, jobRows, invoiceRows, estimateRows] = await Promise.all([
    customers(),
    jobs(),
    documents("invoices", "invoice_number", "invoice"),
    documents("estimates", "estimate_number", "estimate"),
  ]);

  return [...customerRows, ...jobRows, ...invoiceRows, ...estimateRows];
}
