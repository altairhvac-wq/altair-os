import {
  formatDateInTimeZone,
  formatTimeInTimeZone,
  isSameCalendarDayInTimeZone,
} from "@/shared/lib/datetime";
import { getOperationalDayJobCounts } from "@/shared/lib/scheduled-today";
import type { TechnicianTimeState } from "@/shared/types/time-entry";

export type DispatchJobStatus =
  | "scheduled"
  | "dispatched"
  | "arrived"
  | "in_progress"
  | "completed"
  | "cancelled";

export type DispatchJobPriority = "low" | "normal" | "high" | "urgent";

export type TechnicianStatus = "available" | "on_job" | "off_duty";

export type Technician = {
  id: string;
  name: string;
  role: string;
  initials: string;
  status: TechnicianStatus;
  /** Live time-clock state when loaded for the dispatch board. */
  timeState?: TechnicianTimeState;
  specialty: string;
  specialties: string[];
  phone: string;
};

export type DispatchJob = {
  id: string;
  customerId: string;
  jobNumber: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  serviceAddress: string;
  city: string;
  state: string;
  zip: string;
  jobType: string;
  technicianId?: string;
  /**
   * The assigned person's name as read with the job. Lets a screen name the
   * technician for a role that is not given the technician roster.
   */
  technicianName?: string;
  scheduledDate: string;
  status: DispatchJobStatus;
  priority: DispatchJobPriority;
  description?: string;
  notes?: string;
  arrivedAt?: string;
  workStartedAt?: string;
};

export type DispatchSummary = {
  scheduledToday: number;
  inProgress: number;
  unassigned: number;
  completed: number;
};

/** KPI row metrics for the dispatch command board. */
export type DispatchBoardMetrics = {
  jobsToday: number;
  inProgress: number;
  completed: number;
  /** null when no completed jobs have arrived_at (nothing to score). */
  onTimePercent: number | null;
  onTimeCount: number;
  onTimeEligibleCount: number;
};

const DISPATCH_PRIORITY_RANK: Record<DispatchJobPriority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3,
};

export function compareDispatchJobsByPriorityThenStart(
  a: DispatchJob,
  b: DispatchJob,
): number {
  const priorityDiff =
    DISPATCH_PRIORITY_RANK[a.priority] - DISPATCH_PRIORITY_RANK[b.priority];
  if (priorityDiff !== 0) {
    return priorityDiff;
  }

  const aMs = Date.parse(a.scheduledDate);
  const bMs = Date.parse(b.scheduledDate);
  const aValid = !Number.isNaN(aMs);
  const bValid = !Number.isNaN(bMs);

  if (aValid && bValid && aMs !== bMs) {
    return aMs - bMs;
  }
  if (aValid !== bValid) {
    return aValid ? -1 : 1;
  }
  return a.jobNumber.localeCompare(b.jobNumber);
}

export function sortDispatchJobsByPriorityThenStart(
  jobs: DispatchJob[],
): DispatchJob[] {
  return [...jobs].sort(compareDispatchJobsByPriorityThenStart);
}

/**
 * On-time rate for completed jobs with a recorded arrival.
 * Jobs missing arrived_at are excluded from the denominator (not counted late).
 * On time = arrived_at <= scheduled_at.
 */
export function getDispatchOnTimeMetrics(jobs: DispatchJob[]): {
  onTimePercent: number | null;
  onTimeCount: number;
  onTimeEligibleCount: number;
} {
  let onTimeCount = 0;
  let onTimeEligibleCount = 0;

  for (const job of jobs) {
    if (job.status !== "completed" || !job.arrivedAt) {
      continue;
    }

    const arrivedMs = Date.parse(job.arrivedAt);
    const scheduledMs = Date.parse(job.scheduledDate);
    if (Number.isNaN(arrivedMs) || Number.isNaN(scheduledMs)) {
      continue;
    }

    onTimeEligibleCount += 1;
    if (arrivedMs <= scheduledMs) {
      onTimeCount += 1;
    }
  }

  return {
    onTimeCount,
    onTimeEligibleCount,
    onTimePercent:
      onTimeEligibleCount === 0
        ? null
        : Math.round((onTimeCount / onTimeEligibleCount) * 100),
  };
}

export function getDispatchBoardMetrics(jobs: DispatchJob[]): DispatchBoardMetrics {
  const counts = getOperationalDayJobCounts(jobs);
  const onTime = getDispatchOnTimeMetrics(jobs);

  return {
    jobsToday: counts.activeTotal,
    inProgress: counts.onSiteOrWorking,
    completed: counts.completed,
    onTimePercent: onTime.onTimePercent,
    onTimeCount: onTime.onTimeCount,
    onTimeEligibleCount: onTime.onTimeEligibleCount,
  };
}

export const DISPATCH_STATUS_OPTIONS: {
  value: DispatchJobStatus | "all";
  label: string;
}[] = [
  { value: "all", label: "All statuses" },
  { value: "scheduled", label: "Scheduled" },
  { value: "dispatched", label: "En Route" },
  { value: "arrived", label: "On Site" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const DISPATCH_STATUS_LABELS: Record<DispatchJobStatus, string> = {
  scheduled: "Scheduled",
  dispatched: "En Route",
  arrived: "On Site",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function formatDispatchStatus(status: DispatchJobStatus): string {
  return DISPATCH_STATUS_LABELS[status];
}

export function formatDispatchTime(date: string, timeZone?: string): string {
  return formatTimeInTimeZone(date, timeZone);
}

export function formatDispatchDate(date: string, timeZone?: string): string {
  return formatDateInTimeZone(date, timeZone, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatFullAddress(job: DispatchJob): string {
  return `${job.serviceAddress}, ${job.city}, ${job.state} ${job.zip}`;
}

export function hasAssignedJobTechnician(job: {
  technicianId?: string;
  assignedTechnicianId?: string;
}): boolean {
  return Boolean(job.technicianId ?? job.assignedTechnicianId);
}

export function canUnassignJobTechnician(
  job: {
    technicianId?: string;
    assignedTechnicianId?: string;
    status: DispatchJobStatus;
  },
  canDispatchJobs: boolean,
): boolean {
  return (
    canDispatchJobs &&
    hasAssignedJobTechnician(job) &&
    job.status !== "completed" &&
    job.status !== "cancelled"
  );
}

/** Calendar-day match in company timezone. See `shared/lib/scheduled-today.ts` for board queries. */
export function isScheduledToday(
  date: string,
  reference = new Date(),
  timeZone?: string,
): boolean {
  return isSameCalendarDayInTimeZone(date, reference, timeZone);
}

export function getDispatchSummary(jobs: DispatchJob[]): DispatchSummary {
  const counts = getOperationalDayJobCounts(jobs);

  return {
    scheduledToday: counts.scheduled,
    inProgress: counts.onSiteOrWorking,
    unassigned: counts.unassigned,
    completed: counts.completed,
  };
}

export function filterDispatchJobs(
  jobs: DispatchJob[],
  technicians: Technician[],
  search: string,
  statusFilter: DispatchJobStatus | "all",
  technicianFilter: string,
): DispatchJob[] {
  const query = search.trim().toLowerCase();
  const techById = new Map(technicians.map((t) => [t.id, t.name]));

  return jobs.filter((job) => {
    if (statusFilter !== "all" && job.status !== statusFilter) return false;

    if (technicianFilter === "unassigned") {
      if (job.technicianId) return false;
    } else if (technicianFilter !== "all") {
      if (job.technicianId !== technicianFilter) return false;
    }

    if (!query) return true;

    const technicianName = job.technicianId
      ? (techById.get(job.technicianId) ?? "")
      : "unassigned";

    const haystack = [
      job.customerName,
      job.jobType,
      technicianName,
      job.serviceAddress,
      job.city,
      job.state,
      formatDispatchStatus(job.status),
      job.jobNumber,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(query);
  });
}
