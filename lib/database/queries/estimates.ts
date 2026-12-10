import { selectInChunks } from "@/lib/database/queries/chunked-in";
import { reportIfRowCapped } from "@/lib/database/queries/row-cap";
import { cache } from "react";
import { resolveDbClient, type DbClient } from "@/lib/database/db-client";
import { allocateDocumentNumber } from "@/lib/database/queries/document-numbers";
import { createClient } from "@/lib/supabase/server";
import { mapDatabaseError } from "@/lib/database/errors";
import {
  buildTrashTimestampFields,
  countRelatedRecordsByColumn,
} from "@/lib/database/queries/entity-lifecycle-shared";
import { batchResolveEstimateLifecycleTimestamps } from "@/lib/database/queries/estimate-activities";
import { validateServiceItemIdsBelongToCompany } from "@/lib/database/queries/service-items";
import { mergeEstimateLifecycleTimestampsBatch } from "@/shared/lib/estimate-lifecycle-timestamps";
import type {
  EstimateInsert,
  EstimateLineItemInsert,
  EstimateLineItemRow,
  EstimateRow,
} from "@/lib/database/types/core-tables";
import type { JobStatus } from "@/shared/types/job";
import { getCreateEstimateJobBlockReason } from "@/shared/types/estimate";
import {
  calculateEstimateTotals,
  getDefaultValidUntilDate,
  roundCurrency,
  type Estimate,
  type EstimateDetail,
  type EstimateFormData,
  type EstimateLineItemFormData,
  type EstimateLineItem,
  type EstimateStatus,
} from "@/shared/types/estimate";
import {
  buildJobLinkedEstimateNumber,
  extractJobReferenceCore,
  parseChildDocumentSequence,
} from "@/shared/lib/documents/document-numbers";

type CustomerSummary = {
  name: string;
  email?: string;
  phone?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
};

type JobSummary = {
  job_number: string;
};

type EstimateLineItemRowMinimal = Pick<EstimateLineItemRow, "id">;

type EstimateRowWithRelations = EstimateRow & {
  customers: CustomerSummary | null;
  jobs: JobSummary | null;
  estimate_line_items?: EstimateLineItemRow[] | EstimateLineItemRowMinimal[];
};

export const ESTIMATE_LIST_SELECT = `
  *,
  customers(name, email),
  jobs(job_number),
  estimate_line_items(id)
`;

const ESTIMATE_DETAIL_SELECT = `
  *,
  customers(name, email, phone, address_line1, address_line2, city, state, postal_code),
  jobs(job_number),
  estimate_line_items(*)
`;

function toDateOnly(value: string): string {
  return value.split("T")[0] ?? value;
}

function mapLineItemRow(row: EstimateLineItemRow): EstimateLineItem {
  const name = row.name.trim() || row.description;
  const description =
    row.description.trim() && row.description.trim() !== name
      ? row.description
      : undefined;

  return {
    id: row.id,
    serviceItemId: row.service_item_id ?? undefined,
    name,
    description,
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
    taxable: row.taxable,
  };
}

function sortLineItems(rows: EstimateLineItemRow[]): EstimateLineItemRow[] {
  return [...rows].sort((a, b) => a.sort_order - b.sort_order);
}

export function mapEstimateRowToEstimate(
  row: EstimateRowWithRelations,
): Estimate {
  const lineItemRows = (row.estimate_line_items ?? []).filter(
    (item): item is EstimateLineItemRow => "description" in item,
  );
  const lineItems = sortLineItems(lineItemRows).map(mapLineItemRow);
  const lineItemCount =
    lineItems.length > 0
      ? lineItems.length
      : (row.estimate_line_items?.length ?? 0);

  return {
    id: row.id,
    estimateNumber: row.estimate_number,
    customerId: row.customer_id,
    customerName: row.customers?.name ?? "Unknown customer",
    customerEmail: row.customers?.email || undefined,
    jobId: row.job_id ?? undefined,
    jobNumber: row.jobs?.job_number ?? undefined,
    status: row.status,
    lineItems,
    lineItemCount,
    subtotal: Number(row.subtotal),
    taxRate: Number(row.tax_rate ?? 0),
    tax: Number(row.tax) || undefined,
    total: Number(row.total),
    validUntil: row.valid_until ? toDateOnly(row.valid_until) : undefined,
    notes: row.notes ?? undefined,
    createdAt: toDateOnly(row.created_at),
    createdAtTimestamp: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at ?? undefined,
    deletedAt: row.deleted_at ?? undefined,
    deleteAfter: row.delete_after ?? undefined,
  };
}

async function enrichEstimatesWithLifecycleTimestamps(
  companyId: string,
  estimates: Estimate[],
): Promise<Estimate[]> {
  if (estimates.length === 0) {
    return estimates;
  }

  const timestampsByEstimateId = await batchResolveEstimateLifecycleTimestamps(
    companyId,
    estimates.map((estimate) => estimate.id),
  );

  return mergeEstimateLifecycleTimestampsBatch(
    estimates,
    timestampsByEstimateId,
  );
}

async function enrichEstimateWithLifecycleTimestamps(
  companyId: string,
  estimate: Estimate,
): Promise<Estimate> {
  const [enriched] = await enrichEstimatesWithLifecycleTimestamps(companyId, [
    estimate,
  ]);
  return enriched;
}

async function enrichEstimateDetailWithLifecycleTimestamps(
  companyId: string,
  estimate: EstimateDetail,
): Promise<EstimateDetail> {
  return enrichEstimateWithLifecycleTimestamps(
    companyId,
    estimate,
  ) as Promise<EstimateDetail>;
}

function mapEstimateRowToEstimateDetail(
  row: EstimateRowWithRelations,
): EstimateDetail {
  const estimate = mapEstimateRowToEstimate(row);

  return {
    ...estimate,
    customerEmail: row.customers?.email || undefined,
    customerPhone: row.customers?.phone || undefined,
    customerAddress: row.customers?.address_line1?.trim() || undefined,
    customerAddressLine2: row.customers?.address_line2?.trim() || undefined,
    customerCity: row.customers?.city?.trim() || undefined,
    customerState: row.customers?.state?.trim() || undefined,
    customerZip: row.customers?.postal_code?.trim() || undefined,
  };
}

const DOCUMENT_NUMBER_INSERT_RETRIES = 5;

/**
 * Standalone estimate numbers come from the per-company counter (migration 148).
 *
 * This used to be `EST-${1050 + count(*)}`. With a
 * UNIQUE (company_id, estimate_number) constraint that collided permanently
 * the moment any estimate was hard deleted: the count dropped, the next number
 * pointed at a row that still existed, and because the formula is
 * deterministic the retry loop below recomputed the same value every time.
 *
 * It also degraded to `EST-${Date.now()}` when the count query failed, which
 * wrote a meaningless permanent number into the customer's records.
 *
 * The allocator throws instead; createEstimate turns that into an action error.
 */
async function generateStandaloneEstimateNumber(
  companyId: string,
  db?: DbClient,
): Promise<string> {
  return allocateDocumentNumber(companyId, "estimate", db);
}

// unbounded-ok: the like filter is EST-<one job's reference core>-%, so
// this reads the estimates belonging to a single job. Bounded by that job,
// not by the company. See migration 148 for the allocator this feeds.
async function generateJobLinkedEstimateNumberValue(
  companyId: string,
  jobNumber: string,
  db?: DbClient,
): Promise<string | null> {
  const core = extractJobReferenceCore(jobNumber);
  if (!core) return null;

  const supabase = await resolveDbClient(db);
  const prefix = `EST-${core}-`;

  const { data, error } = await supabase
    .from("estimates")
    .select("estimate_number")
    .eq("company_id", companyId)
    .like("estimate_number", `${prefix}%`);

  if (error) {
    console.error("[generateEstimateNumber] job-linked lookup failed:", {
      companyId,
      jobNumber,
      code: error.code,
      message: error.message,
    });
    return null;
  }

  let maxSequence = 0;
  for (const row of data ?? []) {
    const sequence = parseChildDocumentSequence(
      row.estimate_number,
      "estimate",
      core,
    );
    if (sequence && sequence > maxSequence) {
      maxSequence = sequence;
    }
  }

  return buildJobLinkedEstimateNumber(jobNumber, maxSequence + 1);
}

async function generateEstimateNumber(
  companyId: string,
  options?: {
    jobNumber?: string | null;
    db?: DbClient;
  },
): Promise<string> {
  const jobNumber = options?.jobNumber?.trim();
  if (jobNumber) {
    const linked = await generateJobLinkedEstimateNumberValue(
      companyId,
      jobNumber,
      options?.db,
    );
    if (linked) return linked;
  }

  return generateStandaloneEstimateNumber(companyId, options?.db);
}

function computeTotals(
  lineItems: EstimateFormData["lineItems"],
  taxRate: number,
) {
  const normalizedTaxRate = roundCurrency(Math.max(taxRate, 0));
  const { subtotal, tax, total } = calculateEstimateTotals(
    lineItems,
    normalizedTaxRate,
  );

  return { subtotal, taxRate: normalizedTaxRate, tax, total };
}

function resolveValidUntil(validUntil: string, timeZone?: string): string {
  const trimmed = validUntil.trim();
  return trimmed || getDefaultValidUntilDate(new Date(), timeZone);
}

function isValidLineItem(item: EstimateFormData["lineItems"][number]): boolean {
  return (
    (item.name.trim().length > 0 || item.description.trim().length > 0) &&
    item.quantity > 0
  );
}

function mapEstimateFormDataToInsert(
  companyId: string,
  estimateNumber: string,
  data: EstimateFormData,
  timeZone?: string,
): EstimateInsert {
  const { subtotal, taxRate, tax, total } = computeTotals(
    data.lineItems,
    data.taxRate,
  );

  return {
    company_id: companyId,
    customer_id: data.customerId,
    job_id: data.jobId?.trim() || null,
    estimate_number: estimateNumber,
    status: data.status,
    subtotal,
    tax_rate: taxRate,
    tax,
    total,
    valid_until: resolveValidUntil(data.validUntil, timeZone),
    notes: data.notes.trim() || null,
  };
}

function mapLineItemsToInsert(
  companyId: string,
  estimateId: string,
  lineItems: EstimateFormData["lineItems"],
): EstimateLineItemInsert[] {
  return lineItems.map((item, index) => {
    const name = item.name.trim() || item.description.trim();
    const description = item.description.trim();

    return {
      company_id: companyId,
      estimate_id: estimateId,
      service_item_id: item.serviceItemId?.trim() || null,
      sort_order: index,
      name,
      description,
      quantity: item.quantity,
      unit_price: roundCurrency(Math.max(item.unitPrice, 0)),
      taxable: item.taxable,
    };
  });
}

async function validateCustomer(
  companyId: string,
  customerId: string,
): Promise<{ error: string | null }> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("customers")
    .select("id")
    .eq("company_id", companyId)
    .eq("id", customerId)
    .maybeSingle();

  if (error) {
    console.error("[validateCustomer] lookup failed:", {
      companyId,
      customerId,
      code: error.code,
      message: error.message,
    });
    return { error: mapDatabaseError(error) };
  }

  if (!data) {
    return { error: "Selected customer was not found." };
  }

  return { error: null };
}

async function validateJob(
  companyId: string,
  customerId: string,
  jobId: string,
): Promise<{ error: string | null; jobNumber?: string }> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("jobs")
    .select("id, customer_id, status, job_number")
    .eq("company_id", companyId)
    .eq("id", jobId)
    .maybeSingle();

  if (error) {
    console.error("[validateJob] lookup failed:", {
      companyId,
      jobId,
      code: error.code,
      message: error.message,
    });
    return { error: mapDatabaseError(error) };
  }

  if (!data) {
    return { error: "Selected job was not found." };
  }

  if (data.customer_id !== customerId) {
    return { error: "Selected job does not belong to this customer." };
  }

  const jobBlockReason = getCreateEstimateJobBlockReason(
    data.status as JobStatus,
  );
  if (jobBlockReason) {
    return { error: jobBlockReason };
  }

  return { error: null, jobNumber: data.job_number };
}

export type ListEstimatesOptions = {
  includeArchived?: boolean;
  includeDeleted?: boolean;
};

/** Estimates for a bounded set of jobs. See listJobsByIds for the contract. */
export async function listEstimatesByJobIds(
  companyId: string,
  jobIds: readonly string[],
): Promise<Estimate[]> {
  if (jobIds.length === 0) return [];
  const supabase = await createClient();

  const { data, error } = await selectInChunks<EstimateRowWithRelations>(
    jobIds,
    (chunk) =>
      supabase
        .from("estimates")
        .select(ESTIMATE_LIST_SELECT)
        .eq("company_id", companyId)
        .in("job_id", chunk),
  );

  if (error) {
    console.error("[listEstimatesByJobIds] query failed:", {
      companyId,
      code: error.code,
      message: error.message,
    });
    return [];
  }

  return (data ?? []).map(mapEstimateRowToEstimate);
}

// unbounded-ok: [debt] reads the company's whole book. It feeds the reports
// and dashboard aggregates, which have not been moved into SQL yet -- the
// dashboard has an aggregate RPC (migration 158) behind
// ALTAIR_DASHBOARD_AGGREGATES and reports have no equivalent at all. Past
// PostgREST's 1,000-row ceiling every figure derived from this is short, and
// nothing surfaces that. Tracked as Phase 5 work; listed by
// scripts/verify-bounded-reads.mjs so it stays counted rather than assumed.
export const listEstimates = cache(async function listEstimates(
  companyId: string,
  options?: ListEstimatesOptions,
): Promise<Estimate[]> {
  const supabase = await createClient();
  const includeArchived = options?.includeArchived ?? false;
  const includeDeleted = options?.includeDeleted ?? false;

  let query = supabase
    .from("estimates")
    .select(ESTIMATE_LIST_SELECT)
    .eq("company_id", companyId);

  if (!includeDeleted) {
    query = query.is("deleted_at", null);
  }

  if (!includeArchived) {
    query = query.is("archived_at", null);
  }

  const { data, error } = await query.order("created_at", { ascending: false });

  if (error) {
    console.error("[listEstimates] query failed:", {
      companyId,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return [];
  }

  return enrichEstimatesWithLifecycleTimestamps(
    companyId,
    reportIfRowCapped((data ?? []) as EstimateRowWithRelations[], {
      query: "listEstimates",
      companyId,
    }).map(mapEstimateRowToEstimate),
  );
});

export type ListEstimatesByCustomerOptions = {
  includeArchived?: boolean;
  includeDeleted?: boolean;
  limit?: number;
};

export async function listEstimatesByCustomer(
  companyId: string,
  customerId: string,
  limitOrOptions: number | ListEstimatesByCustomerOptions = 5,
): Promise<Estimate[]> {
  const supabase = await createClient();
  const options =
    typeof limitOrOptions === "number"
      ? { limit: limitOrOptions }
      : limitOrOptions;
  const includeArchived = options.includeArchived ?? false;
  const includeDeleted = options.includeDeleted ?? false;
  const limit = options.limit ?? 5;

  let query = supabase
    .from("estimates")
    .select(ESTIMATE_LIST_SELECT)
    .eq("company_id", companyId)
    .eq("customer_id", customerId);

  if (!includeDeleted) {
    query = query.is("deleted_at", null);
  }

  if (!includeArchived) {
    query = query.is("archived_at", null);
  }

  const { data, error } = await query
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[listEstimatesByCustomer] query failed:", {
      companyId,
      customerId,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return [];
  }

  return enrichEstimatesWithLifecycleTimestamps(
    companyId,
    ((data ?? []) as EstimateRowWithRelations[]).map(mapEstimateRowToEstimate),
  );
}

export async function listEstimatesForJob(
  companyId: string,
  jobId: string,
  db?: DbClient,
): Promise<Estimate[]> {
  const supabase = await resolveDbClient(db);

  const { data, error } = await supabase
    .from("estimates")
    .select(ESTIMATE_LIST_SELECT)
    .eq("company_id", companyId)
    .eq("job_id", jobId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[listEstimatesForJob] query failed:", {
      companyId,
      jobId,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return [];
  }

  return enrichEstimatesWithLifecycleTimestamps(
    companyId,
    ((data ?? []) as EstimateRowWithRelations[]).map(mapEstimateRowToEstimate),
  );
}

/** Links an approved estimate to a job when no link exists yet (idempotent). */
export async function linkEstimateToJob(
  companyId: string,
  estimateId: string,
  jobId: string,
  db?: DbClient,
): Promise<{ linked: boolean; error: string | null }> {
  const supabase = await resolveDbClient(db);

  const { data, error } = await supabase
    .from("estimates")
    .update({ job_id: jobId })
    .eq("company_id", companyId)
    .eq("id", estimateId)
    .is("job_id", null)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[linkEstimateToJob] update failed:", {
      companyId,
      estimateId,
      jobId,
      code: error.code,
      message: error.message,
    });
    return { linked: false, error: mapDatabaseError(error) };
  }

  return { linked: Boolean(data), error: null };
}

/**
 * Points an approved estimate at follow-up work, replacing a terminal job link only.
 */
export async function linkEstimateToFollowUpJob(
  companyId: string,
  estimateId: string,
  followUpJobId: string,
  fromTerminalJobId: string,
  db?: DbClient,
): Promise<{ linked: boolean; error: string | null }> {
  const supabase = await resolveDbClient(db);

  const { data, error } = await supabase
    .from("estimates")
    .update({ job_id: followUpJobId })
    .eq("company_id", companyId)
    .eq("id", estimateId)
    .or(`job_id.is.null,job_id.eq.${fromTerminalJobId}`)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[linkEstimateToFollowUpJob] update failed:", {
      companyId,
      estimateId,
      followUpJobId,
      fromTerminalJobId,
      code: error.code,
      message: error.message,
    });
    return { linked: false, error: mapDatabaseError(error) };
  }

  return { linked: Boolean(data), error: null };
}

export async function getEstimateById(
  companyId: string,
  estimateId: string,
  db?: DbClient,
): Promise<EstimateDetail | null> {
  const supabase = await resolveDbClient(db);

  const { data, error } = await supabase
    .from("estimates")
    .select(ESTIMATE_DETAIL_SELECT)
    .eq("company_id", companyId)
    .eq("id", estimateId)
    .maybeSingle();

  if (error) {
    console.error("[getEstimateById] query failed:", {
      companyId,
      estimateId,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    throw new Error(mapDatabaseError(error));
  }

  if (!data) {
    return null;
  }

  const row = data as EstimateRowWithRelations;
  const lineItemRows = (row.estimate_line_items ?? []) as EstimateLineItemRow[];

  return enrichEstimateDetailWithLifecycleTimestamps(
    companyId,
    mapEstimateRowToEstimateDetail({
      ...row,
      estimate_line_items: sortLineItems(lineItemRows),
    }),
  );
}

function mapInsertRowToEstimateDetail(input: {
  row: EstimateRow;
  lineItems: EstimateLineItemFormData[];
  customerName: string;
  jobNumber?: string;
  customerEmail?: string;
  customerPhone?: string;
}): EstimateDetail {
  const mappedLineItems: EstimateLineItem[] = input.lineItems.map((item, index) => ({
    id: `temp-${index}`,
    serviceItemId: item.serviceItemId,
    name: item.name.trim() || item.description.trim(),
    description: item.description.trim() || undefined,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    taxable: item.taxable,
  }));

  const estimate = mapEstimateRowToEstimate({
    ...input.row,
    customers: { name: input.customerName },
    jobs: input.jobNumber ? { job_number: input.jobNumber } : null,
    estimate_line_items: [],
  });

  return {
    ...estimate,
    lineItems: mappedLineItems,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
  };
}

/**
 * Creates an estimate (and line items). Caller may pass a service-role
 * client after application-level authorization (assigned-tech field flows).
 * Technicians can INSERT drafts via RLS but cannot SELECT them, so field
 * creation must use the authorized privileged client for insert/select,
 * line-item writes, and rollback delete to avoid orphan drafts.
 */
export async function createEstimate(
  companyId: string,
  data: EstimateFormData,
  timeZone?: string,
  detailContext?: {
    customerName?: string;
    jobNumber?: string;
    customerEmail?: string;
    customerPhone?: string;
  },
  db?: DbClient,
): Promise<{ estimate: EstimateDetail | null; error: string | null }> {
  const validLineItems = data.lineItems.filter(isValidLineItem);

  if (validLineItems.length === 0) {
    return { estimate: null, error: "At least one line item is required." };
  }

  const customerValidation = await validateCustomer(companyId, data.customerId);
  if (customerValidation.error) {
    return { estimate: null, error: customerValidation.error };
  }

  let linkedJobNumber: string | undefined;
  if (data.jobId?.trim()) {
    const jobValidation = await validateJob(
      companyId,
      data.customerId,
      data.jobId.trim(),
    );
    if (jobValidation.error) {
      return { estimate: null, error: jobValidation.error };
    }
    linkedJobNumber = jobValidation.jobNumber;
  }

  const serviceItemValidation = await validateServiceItemIdsBelongToCompany(
    companyId,
    validLineItems.map((item) => item.serviceItemId),
  );
  if (serviceItemValidation.error) {
    return { estimate: null, error: serviceItemValidation.error };
  }

  const supabase = await resolveDbClient(db);
  let row: EstimateRow | null = null;
  let insertError: { code?: string; message?: string; details?: string; hint?: string } | null =
    null;
  let numberAllocationFailed = false;

  /**
   * ==================== WHAT THIS RETRY IS FOR NOW ====================
   * It used to paper over the COUNT(*) numbering defect, and could not: the
   * generator was deterministic, so every attempt produced the same colliding
   * number and all 5 tries failed identically.
   *
   * Standalone numbers now come from the migration-148 counter and cannot
   * collide at all. The loop remains because the OTHER numbering scheme still
   * needs it: a job-linked child number (EST-1049-01) is derived from the
   * highest existing sibling, so two estimates created against the same job at
   * the same moment can genuinely pick the same sequence. There the retry does
   * real work — the second attempt re-reads a max that has since moved.
   *
   * A standalone create therefore executes exactly one iteration in practice.
   */
  for (let attempt = 0; attempt < DOCUMENT_NUMBER_INSERT_RETRIES; attempt += 1) {
    let estimateNumber: string;
    try {
      estimateNumber = await generateEstimateNumber(companyId, {
        jobNumber: linkedJobNumber,
        db,
      });
    } catch (allocationError) {
      // A number could not be allocated at all (permission, connectivity).
      // Retrying cannot help and inventing one is not acceptable, so stop.
      console.error("[createEstimate] number allocation failed:", {
        companyId,
        message:
          allocationError instanceof Error ? allocationError.message : "unknown",
      });
      numberAllocationFailed = true;
      break;
    }

    const insert = mapEstimateFormDataToInsert(
      companyId,
      estimateNumber,
      {
        ...data,
        lineItems: validLineItems,
      },
      timeZone,
    );

    const { data: inserted, error } = await supabase
      .from("estimates")
      .insert(insert)
      .select("*")
      .single();

    if (!error && inserted) {
      row = inserted as EstimateRow;
      insertError = null;
      break;
    }

    insertError = error;
    if (error?.code === "23505" && attempt < DOCUMENT_NUMBER_INSERT_RETRIES - 1) {
      continue;
    }

    break;
  }

  if (numberAllocationFailed) {
    return {
      estimate: null,
      error: "Could not assign an estimate number. Please try again.",
    };
  }

  if (insertError || !row) {
    console.error("[createEstimate] insert failed:", {
      companyId,
      code: insertError?.code,
      message: insertError?.message,
      details: insertError?.details,
      hint: insertError?.hint,
    });
    return {
      estimate: null,
      error: insertError
        ? mapDatabaseError(insertError)
        : "Failed to create estimate.",
    };
  }

  const lineItemInserts = mapLineItemsToInsert(
    companyId,
    row.id,
    validLineItems,
  );

  const { error: lineItemsError } = await supabase
    .from("estimate_line_items")
    .insert(lineItemInserts);

  if (lineItemsError) {
    console.error("[createEstimate] line items insert failed:", {
      companyId,
      estimateId: row.id,
      code: lineItemsError.code,
      message: lineItemsError.message,
    });
    // Privileged client required so techs without DELETE RLS cannot leave orphans.
    await supabase.from("estimates").delete().eq("id", row.id);
    return { estimate: null, error: mapDatabaseError(lineItemsError) };
  }

  const estimate = await getEstimateById(companyId, row.id, db);

  if (estimate) {
    return { estimate, error: null };
  }

  if (detailContext?.customerName) {
    return {
      estimate: mapInsertRowToEstimateDetail({
        row: row as EstimateRow,
        lineItems: validLineItems,
        customerName: detailContext.customerName,
        jobNumber: detailContext.jobNumber,
        customerEmail: detailContext.customerEmail,
        customerPhone: detailContext.customerPhone,
      }),
      error: null,
    };
  }

  return {
    estimate: null,
    error: "Failed to load created estimate.",
  };
}

const ACTIVE_FIELD_ESTIMATE_STATUSES: EstimateStatus[] = [
  "draft",
  "sent",
  "approved",
];

/**
 * Newest non-terminal estimate for a job. Caller may pass a service-role
 * client after application-level authorization (assigned-tech field flows).
 */
export async function findActiveEstimateForJob(
  companyId: string,
  jobId: string,
  db?: DbClient,
): Promise<Estimate | null> {
  const supabase = await resolveDbClient(db);

  const { data, error } = await supabase
    .from("estimates")
    .select(ESTIMATE_LIST_SELECT)
    .eq("company_id", companyId)
    .eq("job_id", jobId)
    .in("status", ACTIVE_FIELD_ESTIMATE_STATUSES)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("[findActiveEstimateForJob] query failed:", {
      companyId,
      jobId,
      code: error.code,
      message: error.message,
    });
    return null;
  }

  if (!data) {
    return null;
  }

  // No lifecycle enrichment — callers only need identity/status for guards.
  return mapEstimateRowToEstimate(data as EstimateRowWithRelations);
}

/**
 * Replace draft estimate content while preserving identity, status, and history.
 * Caller must authorize write access and may pass a service-role client when
 * assigned technicians cannot update via RLS.
 */
export async function updateFieldEstimateDraftContent(
  companyId: string,
  estimateId: string,
  data: Pick<EstimateFormData, "notes" | "taxRate" | "lineItems">,
  db?: DbClient,
): Promise<{ estimate: EstimateDetail | null; error: string | null }> {
  const validLineItems = data.lineItems.filter(isValidLineItem);

  if (validLineItems.length === 0) {
    return { estimate: null, error: "At least one line item is required." };
  }

  const serviceItemValidation = await validateServiceItemIdsBelongToCompany(
    companyId,
    validLineItems.map((item) => item.serviceItemId),
  );
  if (serviceItemValidation.error) {
    return { estimate: null, error: serviceItemValidation.error };
  }

  const supabase = await resolveDbClient(db);
  const { subtotal, taxRate, tax, total } = computeTotals(
    validLineItems,
    data.taxRate,
  );

  const { data: updatedRow, error: updateError } = await supabase
    .from("estimates")
    .update({
      notes: data.notes.trim() || null,
      subtotal,
      tax_rate: taxRate,
      tax,
      total,
    })
    .eq("company_id", companyId)
    .eq("id", estimateId)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("[updateFieldEstimateDraftContent] update failed:", {
      companyId,
      estimateId,
      code: updateError.code,
      message: updateError.message,
    });
    return { estimate: null, error: mapDatabaseError(updateError) };
  }

  if (!updatedRow) {
    return {
      estimate: null,
      error: "Draft estimate was not found or is no longer editable.",
    };
  }

  const { error: deleteLineItemsError } = await supabase
    .from("estimate_line_items")
    .delete()
    .eq("company_id", companyId)
    .eq("estimate_id", estimateId);

  if (deleteLineItemsError) {
    console.error("[updateFieldEstimateDraftContent] line items delete failed:", {
      companyId,
      estimateId,
      code: deleteLineItemsError.code,
      message: deleteLineItemsError.message,
    });
    return { estimate: null, error: mapDatabaseError(deleteLineItemsError) };
  }

  const lineItemInserts = mapLineItemsToInsert(
    companyId,
    estimateId,
    validLineItems,
  );

  const { error: lineItemsError } = await supabase
    .from("estimate_line_items")
    .insert(lineItemInserts);

  if (lineItemsError) {
    console.error("[updateFieldEstimateDraftContent] line items insert failed:", {
      companyId,
      estimateId,
      code: lineItemsError.code,
      message: lineItemsError.message,
    });
    return { estimate: null, error: mapDatabaseError(lineItemsError) };
  }

  const estimate = await getEstimateById(companyId, estimateId, db);

  return {
    estimate,
    error: estimate ? null : "Failed to load updated estimate.",
  };
}

export async function updateEstimateStatus(
  companyId: string,
  estimateId: string,
  fromStatus: EstimateStatus,
  toStatus: EstimateStatus,
  db?: DbClient,
): Promise<{ estimate: EstimateDetail | null; error: string | null }> {
  const supabase = await resolveDbClient(db);

  const { data: row, error } = await supabase
    .from("estimates")
    .update({ status: toStatus })
    .eq("company_id", companyId)
    .eq("id", estimateId)
    .eq("status", fromStatus)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[updateEstimateStatus] update failed:", {
      companyId,
      estimateId,
      fromStatus,
      toStatus,
      code: error.code,
      message: error.message,
    });
    return { estimate: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return {
      estimate: null,
      error: "Estimate status has changed. Refresh the page and try again.",
    };
  }

  const estimate = await getEstimateById(companyId, estimateId, db);

  return {
    estimate,
    error: estimate ? null : "Failed to load updated estimate.",
  };
}

export async function getEstimateDeleteDependencies(
  companyId: string,
  estimateId: string,
): Promise<{ linkedInvoiceCount: number }> {
  const supabase = await createClient();
  const linkedInvoiceCount = await countRelatedRecordsByColumn(
    supabase,
    companyId,
    "invoices",
    "estimate_id",
    estimateId,
  );

  return { linkedInvoiceCount };
}

export async function archiveEstimate(
  companyId: string,
  estimateId: string,
): Promise<{ estimate: Estimate | null; error: string | null }> {
  const supabase = await createClient();

  const { data: row, error } = await supabase
    .from("estimates")
    .update({ archived_at: new Date().toISOString() })
    .eq("company_id", companyId)
    .eq("id", estimateId)
    .is("archived_at", null)
    .is("deleted_at", null)
    .neq("status", "converted")
    .select(ESTIMATE_LIST_SELECT)
    .maybeSingle();

  if (error) {
    return { estimate: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return { estimate: null, error: "This estimate could not be archived." };
  }

  return {
    estimate: await enrichEstimateWithLifecycleTimestamps(
      companyId,
      mapEstimateRowToEstimate(row as EstimateRowWithRelations),
    ),
    error: null,
  };
}

export async function restoreEstimate(
  companyId: string,
  estimateId: string,
): Promise<{ estimate: Estimate | null; error: string | null }> {
  const supabase = await createClient();

  const { data: row, error } = await supabase
    .from("estimates")
    .update({ archived_at: null })
    .eq("company_id", companyId)
    .eq("id", estimateId)
    .not("archived_at", "is", null)
    .is("deleted_at", null)
    .select(ESTIMATE_LIST_SELECT)
    .maybeSingle();

  if (error) {
    return { estimate: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return { estimate: null, error: "This estimate is not archived." };
  }

  return {
    estimate: await enrichEstimateWithLifecycleTimestamps(
      companyId,
      mapEstimateRowToEstimate(row as EstimateRowWithRelations),
    ),
    error: null,
  };
}

export async function voidEstimate(
  companyId: string,
  estimateId: string,
): Promise<{ estimate: Estimate | null; error: string | null }> {
  const result = await updateEstimateStatus(
    companyId,
    estimateId,
    "sent",
    "cancelled",
  );

  if (result.estimate || result.error) {
    return { estimate: result.estimate, error: result.error };
  }

  const approved = await updateEstimateStatus(
    companyId,
    estimateId,
    "approved",
    "cancelled",
  );

  if (approved.estimate || approved.error) {
    return { estimate: approved.estimate, error: approved.error };
  }

  const declined = await updateEstimateStatus(
    companyId,
    estimateId,
    "declined",
    "cancelled",
  );

  return { estimate: declined.estimate, error: declined.error ?? "This estimate could not be voided." };
}

export async function moveEstimateToTrash(
  companyId: string,
  estimateId: string,
): Promise<{ estimate: Estimate | null; error: string | null }> {
  const supabase = await createClient();
  const trashFields = buildTrashTimestampFields();

  const { data: row, error } = await supabase
    .from("estimates")
    .update(trashFields)
    .eq("company_id", companyId)
    .eq("id", estimateId)
    .eq("status", "draft")
    .is("deleted_at", null)
    .select(ESTIMATE_LIST_SELECT)
    .maybeSingle();

  if (error) {
    return { estimate: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return {
      estimate: null,
      error: "Only draft estimates can move to Recently Deleted.",
    };
  }

  return {
    estimate: await enrichEstimateWithLifecycleTimestamps(
      companyId,
      mapEstimateRowToEstimate(row as EstimateRowWithRelations),
    ),
    error: null,
  };
}

export async function restoreEstimateFromTrash(
  companyId: string,
  estimateId: string,
): Promise<{ estimate: Estimate | null; error: string | null }> {
  const supabase = await createClient();

  const { data: row, error } = await supabase
    .from("estimates")
    .update({
      deleted_at: null,
      delete_after: null,
      archived_at: null,
    })
    .eq("company_id", companyId)
    .eq("id", estimateId)
    .not("deleted_at", "is", null)
    .select(ESTIMATE_LIST_SELECT)
    .maybeSingle();

  if (error) {
    return { estimate: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return { estimate: null, error: "This estimate is not in Recently Deleted." };
  }

  return {
    estimate: await enrichEstimateWithLifecycleTimestamps(
      companyId,
      mapEstimateRowToEstimate(row as EstimateRowWithRelations),
    ),
    error: null,
  };
}

export async function permanentlyDeleteEstimate(
  companyId: string,
  estimateId: string,
): Promise<{ success: boolean; error: string | null }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("estimates")
    .delete()
    .eq("company_id", companyId)
    .eq("id", estimateId)
    .not("deleted_at", "is", null);

  if (error) {
    return { success: false, error: mapDatabaseError(error) };
  }

  return { success: true, error: null };
}
