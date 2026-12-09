import { reportIfRowCapped } from "@/lib/database/queries/row-cap";
import { selectInChunks } from "@/lib/database/queries/chunked-in";
import { cache } from "react";
import { resolveDbClient, type DbClient } from "@/lib/database/db-client";
import { allocateDocumentNumber } from "@/lib/database/queries/document-numbers";
import { createClient } from "@/lib/supabase/server";
import {
  buildSearchFilter,
  normalizeSearchTerm,
} from "@/lib/database/queries/pagination";
import { mapDatabaseError } from "@/lib/database/errors";
import {
  reactivateDispatchAssignmentForReopenedJob,
} from "@/lib/database/queries/dispatch";
import { fetchOperationalDayJobRows } from "@/lib/database/queries/scheduled-today-jobs";
import type { JobInsert, JobRow, JobUpdate } from "@/lib/database/types/core-tables";
import {
  DEFAULT_COMPANY_TIMEZONE,
  getDayBoundsInTimeZone,
} from "@/shared/lib/datetime";
import type { EstimateLineItem } from "@/shared/types/estimate";
import type { JobDeleteDependencies } from "@/shared/lib/job-lifecycle";
import type { Job, JobDetail, JobFormData, JobStatus } from "@/shared/types/job";
import {
  buildTrashTimestampFields,
  countInvoicePaymentsForJob,
  countRelatedRecordsByColumn,
} from "@/lib/database/queries/entity-lifecycle-shared";
import type {
  JobWorkflowActionId,
  JobWorkflowCompletionPayload,
} from "@/shared/types/job-workflow";

import {
  mapJobRowToJob,
  type JobRowWithCustomer,
  type JobRowWithTechnician,
} from "@/lib/database/mappers/job";

/**
 * Re-exported from lib/database/mappers/job.ts, which has no server imports so
 * the job filter differential can run the real mapper.
 */
export { mapJobRowToJob };

export const JOB_TECHNICIAN_SELECT = `
  *,
  customers(name),
  assigned_technician:profiles!jobs_assigned_technician_id_fkey(full_name, email)
`;

const JOB_DETAIL_SELECT = `
  *,
  customers(name, email, phone, company_name),
  assigned_technician:profiles!jobs_assigned_technician_id_fkey(full_name, email)
`;

export type ListJobsOptions = {
  includeArchived?: boolean;
  includeDeleted?: boolean;
  assignedTechnicianId?: string;
};

/**
 * Job numbers come from the per-company counter (migration 148).
 *
 * This used to be `JOB-${1049 + count(*)}`, which collided permanently with
 * the UNIQUE (company_id, job_number) constraint the moment any job was hard
 * deleted, and had no retry to fall back on. It also degraded to
 * `JOB-${Date.now()}` when the count query failed, writing a meaningless
 * number into the customer's records rather than failing.
 *
 * The allocator throws on failure. createJob surfaces that as an ordinary
 * action error instead of inventing a number.
 */
async function generateJobNumber(
  companyId: string,
  db?: DbClient,
): Promise<string> {
  return allocateDocumentNumber(companyId, "job", db);
}

function mapJobFormDataFields(data: JobFormData) {
  return {
    customer_id: data.customerId,
    service_address: data.serviceAddress.trim(),
    city: data.city.trim(),
    state: data.state.trim(),
    postal_code: data.zip.trim(),
    job_type: data.jobType.trim(),
    scheduled_at: new Date(data.scheduledDate).toISOString(),
    status: data.status,
    priority: data.priority,
    description: data.description.trim() || null,
    notes: data.notes.trim() || null,
  };
}

export function mapJobFormDataToInsert(
  companyId: string,
  jobNumber: string,
  data: JobFormData,
): JobInsert {
  return {
    company_id: companyId,
    job_number: jobNumber,
    ...mapJobFormDataFields(data),
  };
}

export function mapJobFormDataToUpdate(data: JobFormData): JobUpdate {
  return mapJobFormDataFields(data);
}

// unbounded-ok: [debt] the company's whole job book. reportIfRowCapped already
// records when it truncates, which is a warning and not a bound. Its optional
// .eq("assigned_technician_id") used to hide it from this verifier entirely —
// a filter applied only when an option is passed is not boundedness, and a
// conditional parent scope is exactly how an unbounded company read stays
// invisible. Needs keyset pagination or an aggregate; tracked with the other
// whole-book readers.
export const listJobs = cache(async function listJobs(
  companyId: string,
  options?: ListJobsOptions,
): Promise<Job[]> {
  const supabase = await createClient();
  const includeArchived = options?.includeArchived ?? false;
  const includeDeleted = options?.includeDeleted ?? false;

  let query = supabase
    .from("jobs")
    .select(JOB_TECHNICIAN_SELECT)
    .eq("company_id", companyId);

  if (!includeDeleted) {
    query = query.is("deleted_at", null);
  }

  if (!includeArchived) {
    query = query.is("archived_at", null);
  }

  if (options?.assignedTechnicianId) {
    query = query.eq("assigned_technician_id", options.assignedTechnicianId);
  }

  const { data, error } = await query.order("scheduled_at", { ascending: false });

  if (error) {
    console.error("[listJobs] query failed:", {
      companyId,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return [];
  }

  return reportIfRowCapped((data ?? []) as JobRowWithTechnician[], {
    query: "listJobs",
    companyId,
  }).map(mapJobRowToJob);
});

type ListJobsForOperationalDayOptions = {
  reference?: Date;
  timeZone?: string;
  assignedTechnicianId?: string;
};

export async function listJobsForOperationalDay(
  companyId: string,
  options?: ListJobsForOperationalDayOptions,
): Promise<Job[]> {
  const { rows, error } = await fetchOperationalDayJobRows<JobRowWithTechnician>(
    JOB_TECHNICIAN_SELECT,
    {
      companyId,
      assignedTechnicianId: options?.assignedTechnicianId,
      reference: options?.reference,
      timeZone: options?.timeZone,
    },
  );

  if (error) {
    console.error("[listJobsForOperationalDay] query failed:", {
      companyId,
      message: error.message,
    });
    return [];
  }

  return rows.map(mapJobRowToJob);
}

/** One PostgREST page. Explicit, because the default is what truncates. */
const TECHNICIAN_JOB_PAGE = 1000;

/**
 * Every job assigned to one technician, PAGED.
 *
 * A technician is a high-cardinality parent: they accumulate jobs for as long
 * as they are employed, so `.eq("assigned_technician_id", …)` is a filter and
 * not a bound. The reads it replaced stopped at 1,000, ordered scheduled_at
 * descending — so the OLDEST jobs vanished, and any figure derived from them
 * came back short.
 */
export async function listJobsForTechnician(
  companyId: string,
  technicianId: string,
): Promise<Job[]> {
  const supabase = await createClient();
  const rows: JobRowWithTechnician[] = [];

  for (let from = 0; ; from += TECHNICIAN_JOB_PAGE) {
    const { data, error } = await supabase
      .from("jobs")
      .select(JOB_TECHNICIAN_SELECT)
      .eq("company_id", companyId)
      .eq("assigned_technician_id", technicianId)
      .is("deleted_at", null)
      .is("archived_at", null)
      .order("id", { ascending: true })
      .range(from, from + TECHNICIAN_JOB_PAGE - 1);

    if (error) {
      console.error("[listJobsForTechnician] query failed:", {
        companyId,
        page: from / TECHNICIAN_JOB_PAGE,
        code: error.code,
        message: error.message,
      });
      return [];
    }

    const page = (data ?? []) as JobRowWithTechnician[];
    rows.push(...page);
    if (page.length < TECHNICIAN_JOB_PAGE) break;
  }

  return rows.map(mapJobRowToJob);
}

/**
 * Jobs by id, chunked.
 *
 * The `.in()` list is capped by chunked-in.ts, and the CALLER is responsible
 * for the id list being bounded — here it is the set of jobs that have material
 * rows, which is what makes this a bounded read rather than the whole book
 * wearing a filter.
 */
export async function listJobsByIds(
  companyId: string,
  jobIds: readonly string[],
): Promise<Job[]> {
  if (jobIds.length === 0) return [];
  const supabase = await createClient();

  const { data, error } = await selectInChunks<JobRowWithTechnician>(
    jobIds,
    (chunk) =>
      supabase
        .from("jobs")
        .select(JOB_TECHNICIAN_SELECT)
        .eq("company_id", companyId)
        .in("id", chunk)
        .is("deleted_at", null)
        .is("archived_at", null),
  );

  if (error) {
    console.error("[listJobsByIds] query failed:", {
      companyId,
      code: error.code,
      message: error.message,
    });
    return [];
  }

  return (data ?? []).map(mapJobRowToJob);
}

// unbounded-ok: [debt] one technician's ENTIRE job history, no date filter and
// no limit. Same shape as listExpensesForTechnician: a parent that accumulates
// children for the life of the employment, ordered scheduled_at desc, so the
// oldest silently disappear past 1,000.
export async function listAssignedJobs(
  companyId: string,
  technicianId: string,
): Promise<Job[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("jobs")
    .select(JOB_TECHNICIAN_SELECT)
    .eq("company_id", companyId)
    .eq("assigned_technician_id", technicianId)
    .is("deleted_at", null)
    .is("archived_at", null)
    .order("scheduled_at", { ascending: false });

  if (error) {
    console.error("[listAssignedJobs] query failed:", {
      companyId,
      technicianId,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return [];
  }

  return ((data ?? []) as JobRowWithTechnician[]).map(mapJobRowToJob);
}

export async function listJobsByCustomer(
  companyId: string,
  customerId: string,
  limit = 10,
): Promise<Job[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("jobs")
    .select(JOB_TECHNICIAN_SELECT)
    .eq("company_id", companyId)
    .eq("customer_id", customerId)
    .is("deleted_at", null)
    .is("archived_at", null)
    .order("scheduled_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[listJobsByCustomer] query failed:", {
      companyId,
      customerId,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return [];
  }

  return ((data ?? []) as JobRowWithTechnician[]).map(mapJobRowToJob);
}

function mapJobRowToJobDetail(row: JobRowWithTechnician): JobDetail {
  const job = mapJobRowToJob(row);

  return {
    ...job,
    customerEmail: row.customers?.email || undefined,
    customerPhone: row.customers?.phone || undefined,
    customerCompany: row.customers?.company_name || undefined,
  };
}

export type JobSchedulingSnapshot = {
  id: string;
  status: JobStatus;
  assignedTechnicianId?: string | null;
  /**
   * Added for the office review queue, which needs to label a few dozen rows
   * with their customer and was loading every job in the company to do it.
   * One more column on a query that already runs.
   */
  customerId?: string | null;
};

export async function getJobSchedulingSnapshotsByIds(
  companyId: string,
  jobIds: string[],
  db?: DbClient,
): Promise<Map<string, JobSchedulingSnapshot>> {
  const uniqueJobIds = [...new Set(jobIds.filter(Boolean))];

  if (uniqueJobIds.length === 0) {
    return new Map();
  }

  const supabase = await resolveDbClient(db);

  // Chunked — see lib/database/queries/chunked-in.ts. Results are keyed by job id below,
  // so chunk completion order is irrelevant.
  const { data, error } = await selectInChunks<{
    id: string;
    status: JobStatus;
    assigned_technician_id: string | null;
    customer_id: string | null;
  }>(uniqueJobIds, (chunk) =>
    supabase
      .from("jobs")
      .select("id, status, assigned_technician_id, customer_id")
      .eq("company_id", companyId)
      .in("id", chunk),
  );

  if (error) {
    console.error("[getJobSchedulingSnapshotsByIds] query failed:", {
      companyId,
      jobCount: uniqueJobIds.length,
      code: error.code,
      message: error.message,
    });
    return new Map();
  }

  const snapshots = new Map<string, JobSchedulingSnapshot>();

  for (const row of data ?? []) {
    snapshots.set(row.id, {
      id: row.id,
      status: row.status as JobStatus,
      assignedTechnicianId: row.assigned_technician_id,
      customerId: row.customer_id,
    });
  }

  return snapshots;
}

export async function getJobById(
  companyId: string,
  jobId: string,
  db?: DbClient,
): Promise<JobDetail | null> {
  const supabase = await resolveDbClient(db);

  const { data, error } = await supabase
    .from("jobs")
    .select(JOB_DETAIL_SELECT)
    .eq("company_id", companyId)
    .eq("id", jobId)
    .maybeSingle();

  if (error) {
    console.error("[getJobById] query failed:", {
      companyId,
      jobId,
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

  return mapJobRowToJobDetail(data as JobRowWithTechnician);
}

export async function createJob(
  companyId: string,
  data: JobFormData,
): Promise<{ job: Job | null; error: string | null }> {
  const supabase = await createClient();

  const { data: customer, error: customerError } = await supabase
    .from("customers")
    .select("id")
    .eq("company_id", companyId)
    .eq("id", data.customerId)
    .maybeSingle();

  if (customerError) {
    console.error("[createJob] customer lookup failed:", {
      companyId,
      customerId: data.customerId,
      code: customerError.code,
      message: customerError.message,
    });
    return { job: null, error: mapDatabaseError(customerError) };
  }

  if (!customer) {
    return { job: null, error: "Selected customer was not found." };
  }

  if (data.status !== "scheduled") {
    return {
      job: null,
      error: "New jobs must be created with Scheduled status.",
    };
  }

  // Allocation can fail (permission, connectivity). It must surface as an
  // action error rather than a fabricated number: the old generator fell back
  // to `JOB-${Date.now()}` and wrote that into the customer's records.
  let jobNumber: string;
  try {
    jobNumber = await generateJobNumber(companyId);
  } catch (allocationError) {
    console.error("[createJob] job number allocation failed:", {
      companyId,
      message:
        allocationError instanceof Error
          ? allocationError.message
          : "unknown",
    });
    return {
      job: null,
      error: "Could not assign a job number. Please try again.",
    };
  }

  const insert = mapJobFormDataToInsert(companyId, jobNumber, data);

  const { data: row, error } = await supabase
    .from("jobs")
    .insert(insert)
    .select(JOB_TECHNICIAN_SELECT)
    .single();

  if (error) {
    console.error("[createJob] insert failed:", {
      companyId,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return { job: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return { job: null, error: "Failed to create job." };
  }

  return {
    job: mapJobRowToJob(row as JobRowWithTechnician),
    error: null,
  };
}

function resolveJobTypeFromEstimateLineItems(
  lineItems: EstimateLineItem[],
): string {
  const firstNamed = lineItems.find(
    (item) => item.name.trim().length > 0 || (item.description?.trim().length ?? 0) > 0,
  );

  if (!firstNamed) {
    return "Service";
  }

  return (
    firstNamed.name.trim() ||
    firstNamed.description?.trim() ||
    "Service"
  );
}

export type CreateJobFromApprovedEstimateInput = {
  companyId: string;
  estimateId: string;
  customerId: string;
  estimateNumber: string;
  notes?: string;
  lineItems: EstimateLineItem[];
  timeZone?: string;
};

/**
 * Creates an unassigned scheduled job from a remotely approved estimate.
 * Caller must verify the estimate has no job_id before invoking.
 */
export async function createJobFromApprovedEstimate(
  input: CreateJobFromApprovedEstimateInput,
  db?: DbClient,
): Promise<{ jobId: string | null; jobNumber: string | null; error: string | null }> {
  const supabase = await resolveDbClient(db);
  const timeZone = input.timeZone?.trim() || DEFAULT_COMPANY_TIMEZONE;
  const { start: scheduledAt } = getDayBoundsInTimeZone(timeZone);

  const { data: customer, error: customerError } = await supabase
    .from("customers")
    .select(
      "id, address_line1, address_line2, city, state, postal_code",
    )
    .eq("company_id", input.companyId)
    .eq("id", input.customerId)
    .maybeSingle();

  if (customerError) {
    console.error("[createJobFromApprovedEstimate] customer lookup failed:", {
      companyId: input.companyId,
      customerId: input.customerId,
      code: customerError.code,
      message: customerError.message,
    });
    return { jobId: null, jobNumber: null, error: mapDatabaseError(customerError) };
  }

  if (!customer) {
    return { jobId: null, jobNumber: null, error: "Customer not found." };
  }

  const serviceAddress = [customer.address_line1, customer.address_line2]
    .map((value) => value?.trim())
    .filter(Boolean)
    .join(", ");

  let jobNumber: string;
  try {
    jobNumber = await generateJobNumber(input.companyId, db);
  } catch (allocationError) {
    console.error("[createJobFromApprovedEstimate] job number allocation failed:", {
      companyId: input.companyId,
      estimateId: input.estimateId,
      message:
        allocationError instanceof Error
          ? allocationError.message
          : "unknown",
    });
    return {
      jobId: null,
      jobNumber: null,
      error: "Could not assign a job number. Please try again.",
    };
  }

  const estimateLabel = input.estimateNumber.trim() || "estimate";
  const description = `Approved estimate ${estimateLabel}`;
  const notes = [input.notes?.trim(), `Created from approved estimate ${estimateLabel}.`]
    .filter(Boolean)
    .join("\n\n");

  const insert: JobInsert = {
    company_id: input.companyId,
    customer_id: input.customerId,
    job_number: jobNumber,
    service_address: serviceAddress,
    city: customer.city?.trim() || "",
    state: customer.state?.trim() || "",
    postal_code: customer.postal_code?.trim() || "",
    job_type: resolveJobTypeFromEstimateLineItems(input.lineItems),
    scheduled_at: scheduledAt,
    status: "scheduled",
    priority: "normal",
    description,
    notes: notes || null,
    assigned_technician_id: null,
  };

  const { data: row, error } = await supabase
    .from("jobs")
    .insert(insert)
    .select("id, job_number")
    .single();

  if (error) {
    console.error("[createJobFromApprovedEstimate] insert failed:", {
      companyId: input.companyId,
      estimateId: input.estimateId,
      code: error.code,
      message: error.message,
    });
    return { jobId: null, jobNumber: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return { jobId: null, jobNumber: null, error: "Failed to create job." };
  }

  return {
    jobId: row.id,
    jobNumber: row.job_number,
    error: null,
  };
}

export async function updateJob(
  companyId: string,
  jobId: string,
  data: JobFormData,
): Promise<{ job: JobDetail | null; error: string | null }> {
  const supabase = await createClient();

  const { data: customer, error: customerError } = await supabase
    .from("customers")
    .select("id")
    .eq("company_id", companyId)
    .eq("id", data.customerId)
    .maybeSingle();

  if (customerError) {
    console.error("[updateJob] customer lookup failed:", {
      companyId,
      customerId: data.customerId,
      code: customerError.code,
      message: customerError.message,
    });
    return { job: null, error: mapDatabaseError(customerError) };
  }

  if (!customer) {
    return { job: null, error: "Selected customer was not found." };
  }

  const { data: existingRow, error: existingError } = await supabase
    .from("jobs")
    .select("status")
    .eq("company_id", companyId)
    .eq("id", jobId)
    .maybeSingle();

  if (existingError) {
    console.error("[updateJob] existing job lookup failed:", {
      companyId,
      jobId,
      code: existingError.code,
      message: existingError.message,
    });
    return { job: null, error: mapDatabaseError(existingError) };
  }

  if (!existingRow) {
    return { job: null, error: "Job not found." };
  }

  if (data.status !== existingRow.status) {
    return {
      job: null,
      error:
        "Job status can only be changed with workflow actions (En Route, Arrived, Complete, etc.).",
    };
  }

  const update = mapJobFormDataToUpdate(data);

  const { data: row, error } = await supabase
    .from("jobs")
    .update(update)
    .eq("company_id", companyId)
    .eq("id", jobId)
    .select(JOB_DETAIL_SELECT)
    .maybeSingle();

  if (error) {
    console.error("[updateJob] update failed:", {
      companyId,
      jobId,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return { job: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return { job: null, error: "Job not found." };
  }

  return {
    job: mapJobRowToJobDetail(row as JobRowWithTechnician),
    error: null,
  };
}

export async function updateJobWorkflowStatus(
  companyId: string,
  jobId: string,
  fromStatus: JobStatus,
  _toStatus: JobStatus,
  actionId: JobWorkflowActionId,
  payload?: JobWorkflowCompletionPayload,
): Promise<{ job: Job | null; error: string | null }> {
  const supabase = await createClient();

  // All validation (membership, role, assignment, transition matrix,
  // terminal-state protection, optimistic lock), the job UPDATE, dispatch
  // assignment finalization, and the job_activities insert are now handled
  // atomically inside the transition_job_workflow_status SECURITY DEFINER RPC
  // (migration 115).  This replaces the previous pattern of a direct table
  // UPDATE followed by separate finalization and activity calls.
  const { error: rpcError } = await supabase.rpc(
    "transition_job_workflow_status",
    {
      p_company_id:       companyId,
      p_job_id:           jobId,
      p_from_status:      fromStatus,
      p_action_id:        actionId,
      p_completion_notes: payload?.completionNotes ?? null,
      p_follow_up_notes:  payload?.followUpNotes ?? null,
    },
  );

  if (rpcError) {
    console.error("[updateJobWorkflowStatus] rpc failed:", {
      companyId,
      jobId,
      fromStatus,
      actionId,
      code:    rpcError.code,
      message: rpcError.message,
      details: rpcError.details,
      hint:    rpcError.hint,
    });

    // Surface the transition-matrix / optimistic-lock messages verbatim so
    // that the UI can show them directly to the technician.
    const msg = rpcError.message ?? "";
    if (
      msg.includes("Job status has changed") ||
      msg.includes("terminal state") ||
      msg.includes("Cannot ") ||
      msg.includes("Unknown workflow action")
    ) {
      return { job: null, error: msg };
    }

    return { job: null, error: mapDatabaseError(rpcError) };
  }

  // Fetch the updated job row so callers receive the current state.
  const { data: row, error: fetchError } = await supabase
    .from("jobs")
    .select(JOB_TECHNICIAN_SELECT)
    .eq("company_id", companyId)
    .eq("id", jobId)
    .maybeSingle();

  if (fetchError || !row) {
    console.error("[updateJobWorkflowStatus] post-rpc fetch failed:", {
      companyId,
      jobId,
      actionId,
      code:    fetchError?.code,
      message: fetchError?.message,
    });
    return {
      job: null,
      error:
        "Job status was updated but could not be read back. Refresh the page.",
    };
  }

  return {
    job: mapJobRowToJob(row as JobRowWithTechnician),
    error: null,
  };
}

export async function correctJobWorkflowStatus(
  companyId: string,
  jobId: string,
  fromStatus: JobStatus,
  toStatus: JobStatus,
): Promise<{ job: Job | null; error: string | null }> {
  const supabase = await createClient();

  const updatePayload: JobUpdate = { status: toStatus };

  if (toStatus === "scheduled" || toStatus === "dispatched") {
    updatePayload.arrived_at = null;
    updatePayload.work_started_at = null;
  } else if (toStatus === "arrived") {
    updatePayload.work_started_at = null;
  }

  const { data: row, error } = await supabase
    .from("jobs")
    .update(updatePayload)
    .eq("company_id", companyId)
    .eq("id", jobId)
    .eq("status", fromStatus)
    .select(JOB_TECHNICIAN_SELECT)
    .maybeSingle();

  if (error) {
    console.error("[correctJobWorkflowStatus] update failed:", {
      companyId,
      jobId,
      fromStatus,
      toStatus,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return { job: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return {
      job: null,
      error: "Job status has changed. Refresh the page and try again.",
    };
  }

  return {
    job: mapJobRowToJob(row as JobRowWithTechnician),
    error: null,
  };
}

export async function reopenCompletedJob(
  companyId: string,
  jobId: string,
  targetStatus: JobStatus,
  actorId: string,
): Promise<{
  job: Job | null;
  error: string | null;
  dispatchReactivated: boolean;
}> {
  const supabase = await createClient();

  const { data: existingRow, error: existingError } = await supabase
    .from("jobs")
    .select(
      "id, status, assigned_technician_id, scheduled_at, work_started_at, arrived_at, completed_at",
    )
    .eq("company_id", companyId)
    .eq("id", jobId)
    .maybeSingle();

  if (existingError) {
    console.error("[reopenCompletedJob] existing job lookup failed:", {
      companyId,
      jobId,
      code: existingError.code,
      message: existingError.message,
    });
    return { job: null, error: mapDatabaseError(existingError), dispatchReactivated: false };
  }

  if (!existingRow) {
    return { job: null, error: "Job not found.", dispatchReactivated: false };
  }

  if (existingRow.status === "cancelled") {
    return { job: null, error: "Cancelled jobs cannot be reopened.", dispatchReactivated: false };
  }

  if (existingRow.status !== "completed") {
    return {
      job: null,
      error: "Only completed jobs can be reopened.",
      dispatchReactivated: false,
    };
  }

  const updatePayload: JobUpdate = {
    status: targetStatus,
    completed_at: null,
  };

  const { data: row, error } = await supabase
    .from("jobs")
    .update(updatePayload)
    .eq("company_id", companyId)
    .eq("id", jobId)
    .eq("status", "completed")
    .select(JOB_TECHNICIAN_SELECT)
    .maybeSingle();

  if (error) {
    console.error("[reopenCompletedJob] update failed:", {
      companyId,
      jobId,
      targetStatus,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    return { job: null, error: mapDatabaseError(error), dispatchReactivated: false };
  }

  if (!row) {
    return {
      job: null,
      error: "Job status has changed. Refresh the page and try again.",
      dispatchReactivated: false,
    };
  }

  let dispatchReactivated = false;

  if (existingRow.assigned_technician_id) {
    const { reactivated, error: dispatchError } =
      await reactivateDispatchAssignmentForReopenedJob(
        companyId,
        jobId,
        existingRow.assigned_technician_id,
        actorId,
        existingRow.scheduled_at,
      );

    dispatchReactivated = reactivated;

    if (dispatchError) {
      console.error("[reopenCompletedJob] dispatch reactivation failed:", {
        companyId,
        jobId,
        technicianId: existingRow.assigned_technician_id,
        error: dispatchError,
      });

      const { error: rollbackError } = await supabase
        .from("jobs")
        .update({
          status: "completed",
          completed_at: existingRow.completed_at,
        })
        .eq("company_id", companyId)
        .eq("id", jobId)
        .eq("status", targetStatus);

      if (rollbackError) {
        console.error("[reopenCompletedJob] rollback after dispatch failure:", {
          companyId,
          jobId,
          code: rollbackError.code,
          message: rollbackError.message,
        });
      }

      return { job: null, error: dispatchError, dispatchReactivated: false };
    }
  }

  return {
    job: mapJobRowToJob(row as JobRowWithTechnician),
    error: null,
    dispatchReactivated,
  };
}

// unbounded-ok: the recycle bin. Rows here carry delete_after and are
// purged, so the set is bounded by the retention window rather than by the
// company's history.
export async function listDeletedJobs(companyId: string): Promise<Job[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("jobs")
    .select(JOB_TECHNICIAN_SELECT)
    .eq("company_id", companyId)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });

  if (error) {
    console.error("[listDeletedJobs] query failed:", {
      companyId,
      code: error.code,
      message: error.message,
    });
    return [];
  }

  return ((data ?? []) as JobRowWithTechnician[]).map(mapJobRowToJob);
}

export async function getJobDeleteDependencies(
  companyId: string,
  jobId: string,
): Promise<JobDeleteDependencies> {
  const supabase = await createClient();

  const [
    timeEntryCount,
    estimateCount,
    invoiceCount,
    expenseCount,
    paymentCount,
  ] = await Promise.all([
    countRelatedRecordsByColumn(supabase, companyId, "time_entries", "job_id", jobId),
    countRelatedRecordsByColumn(supabase, companyId, "estimates", "job_id", jobId),
    countRelatedRecordsByColumn(supabase, companyId, "invoices", "job_id", jobId),
    countRelatedRecordsByColumn(supabase, companyId, "expenses", "job_id", jobId),
    countInvoicePaymentsForJob(supabase, companyId, jobId),
  ]);

  return {
    timeEntryCount,
    estimateCount,
    invoiceCount,
    expenseCount,
    paymentCount,
  };
}

export async function archiveJob(
  companyId: string,
  jobId: string,
): Promise<{ job: Job | null; error: string | null }> {
  const supabase = await createClient();

  const { data: row, error } = await supabase
    .from("jobs")
    .update({ archived_at: new Date().toISOString() })
    .eq("company_id", companyId)
    .eq("id", jobId)
    .is("archived_at", null)
    .is("deleted_at", null)
    .select(JOB_TECHNICIAN_SELECT)
    .maybeSingle();

  if (error) {
    return { job: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return { job: null, error: "This job could not be archived." };
  }

  return { job: mapJobRowToJob(row as JobRowWithTechnician), error: null };
}

export async function restoreJob(
  companyId: string,
  jobId: string,
): Promise<{ job: Job | null; error: string | null }> {
  const supabase = await createClient();

  const { data: row, error } = await supabase
    .from("jobs")
    .update({ archived_at: null })
    .eq("company_id", companyId)
    .eq("id", jobId)
    .not("archived_at", "is", null)
    .is("deleted_at", null)
    .select(JOB_TECHNICIAN_SELECT)
    .maybeSingle();

  if (error) {
    return { job: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return { job: null, error: "This job is not archived." };
  }

  return { job: mapJobRowToJob(row as JobRowWithTechnician), error: null };
}

export async function cancelJob(
  companyId: string,
  jobId: string,
): Promise<{ job: Job | null; error: string | null }> {
  const supabase = await createClient();

  const { data: row, error } = await supabase
    .from("jobs")
    .update({ status: "cancelled" satisfies JobStatus })
    .eq("company_id", companyId)
    .eq("id", jobId)
    .is("deleted_at", null)
    .neq("status", "cancelled")
    .neq("status", "completed")
    .select(JOB_TECHNICIAN_SELECT)
    .maybeSingle();

  if (error) {
    return { job: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return { job: null, error: "This job could not be cancelled." };
  }

  return { job: mapJobRowToJob(row as JobRowWithTechnician), error: null };
}

export async function moveJobToTrash(
  companyId: string,
  jobId: string,
): Promise<{ job: Job | null; error: string | null }> {
  const supabase = await createClient();
  const trashFields = buildTrashTimestampFields();

  const { data: row, error } = await supabase
    .from("jobs")
    .update(trashFields)
    .eq("company_id", companyId)
    .eq("id", jobId)
    .is("deleted_at", null)
    .select(JOB_TECHNICIAN_SELECT)
    .maybeSingle();

  if (error) {
    return { job: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return { job: null, error: "This job could not be moved to Recently Deleted." };
  }

  return { job: mapJobRowToJob(row as JobRowWithTechnician), error: null };
}

export async function restoreJobFromTrash(
  companyId: string,
  jobId: string,
): Promise<{ job: Job | null; error: string | null }> {
  const supabase = await createClient();

  const { data: row, error } = await supabase
    .from("jobs")
    .update({
      deleted_at: null,
      delete_after: null,
      archived_at: null,
    })
    .eq("company_id", companyId)
    .eq("id", jobId)
    .not("deleted_at", "is", null)
    .select(JOB_TECHNICIAN_SELECT)
    .maybeSingle();

  if (error) {
    return { job: null, error: mapDatabaseError(error) };
  }

  if (!row) {
    return { job: null, error: "This job is not in Recently Deleted." };
  }

  return { job: mapJobRowToJob(row as JobRowWithTechnician), error: null };
}

export async function permanentlyDeleteJob(
  companyId: string,
  jobId: string,
): Promise<{ success: boolean; error: string | null }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("jobs")
    .delete()
    .eq("company_id", companyId)
    .eq("id", jobId)
    .not("deleted_at", "is", null);

  if (error) {
    return { success: false, error: mapDatabaseError(error) };
  }

  return { success: true, error: null };
}

/**
 * A bounded job list for pickers and typeaheads.
 *
 * The Sales hub was handed every job in the company so the create-invoice job
 * picker could filter them in the browser: 1,000 rows of PostgREST's cap out of
 * 12,000, which was most of that page's payload AND meant the picker could not
 * offer eleven thousand of the company's jobs.
 *
 * Same shape as listCustomerOptions: search the WHOLE tenant, return the top
 * matches, report the cap. Putting .limit(25) on listJobs would have been the
 * same defect with a smaller number.
 */
export type JobOptionsResult = {
  jobs: Job[];
  /** True when more jobs matched than were returned. */
  truncated: boolean;
};

export const JOB_OPTION_LIMIT = 25;

// `title` was listed here, but jobs has no such column: any search passed to
// listJobOptions failed the whole query and came back empty.
const JOB_OPTION_SEARCH_COLUMNS = [
  "job_number",
  "job_type",
  "service_address",
  "city",
] as const;

export async function listJobOptions(
  companyId: string,
  options?: { search?: string | null; limit?: number },
): Promise<JobOptionsResult> {
  const supabase = await createClient();
  const limit = Math.min(Math.max(options?.limit ?? JOB_OPTION_LIMIT, 1), 100);
  const term = normalizeSearchTerm(options?.search);

  let query = supabase
    .from("jobs")
    .select(JOB_TECHNICIAN_SELECT)
    .eq("company_id", companyId)
    .is("deleted_at", null)
    .is("archived_at", null);

  if (term) {
    query = query.or(buildSearchFilter(JOB_OPTION_SEARCH_COLUMNS, term));
  }

  const { data, error } = await query
    .order("scheduled_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);

  if (error) {
    console.error("[listJobOptions] query failed:", {
      companyId,
      code: error.code,
      message: error.message,
    });
    return { jobs: [], truncated: false };
  }

  const rows = (data ?? []) as JobRowWithTechnician[];
  const truncated = rows.length > limit;

  return {
    jobs: (truncated ? rows.slice(0, limit) : rows).map(mapJobRowToJob),
    truncated,
  };
}
