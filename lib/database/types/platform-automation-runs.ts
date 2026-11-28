import type { Json, Timestamp, UUID } from "./enums";

/**
 * "partial" (migration 152): a bounded sweep did real work and will resume.
 * Distinct from "succeeded" so an unfinished cycle is visible, and from
 * "failed" so normal batching does not page anyone.
 */
export type PlatformAutomationRunStatus =
  | "started"
  | "succeeded"
  | "failed"
  | "partial";

export type PlatformAutomationRunTotals = {
  created?: number;
  updated?: number;
  completed?: number;
  skipped?: number;
  errorCount?: number;
  /** Bounded-sweep progress (migration 152). */
  cycleComplete?: boolean;
  stoppedForTime?: boolean;
  /** Retention sweeps riding billing-maintenance (launch audit M10). */
  rateLimitRowsSwept?: number;
  auditEventsSwept?: number;
  /** web_analytics_events rows past 25 months, batched (migration 203). */
  webAnalyticsEventsSwept?: number;
  webAnalyticsSweepComplete?: boolean;
  webAnalyticsSweepInstalled?: boolean;
  /** Card-free trial reminders folded into billing-maintenance (migration 200). */
  trialReminderCandidates?: number;
  trialRemindersSent?: number;
  /** Public directory listings linked to a workspace that the daily run re-checked (migration 211). */
  directoryLinkedListingsChecked?: number;
  /** Linked listings whose "Altair member" mark was turned on or off by that re-check. */
  directoryMemberBadgesChanged?: number;
  /** The directory's monthly numbers email (migration 214). */
  directoryStatsInstalled?: boolean;
  directoryStatsMonth?: string;
  directoryStatsSent?: number;
  directoryStatsFailed?: number;
  directoryStatsAlreadyDone?: number;
  /** Company costs: repeating bills the daily run looked at, and months it added (migration 225). */
  companyCostBillsChecked?: number;
  companyCostMonthsAdded?: number;
  companyCostsInstalled?: boolean;
};

export type PlatformAutomationRunRow = {
  id: UUID;
  automation_key: string;
  status: PlatformAutomationRunStatus;
  started_at: Timestamp;
  finished_at: Timestamp | null;
  duration_ms: number | null;
  company_count: number | null;
  totals: Json;
  error_summary: string | null;
  created_at: Timestamp;
};

export type PlatformAutomationRunInsert = {
  id?: UUID;
  automation_key: string;
  status: PlatformAutomationRunStatus;
  started_at?: Timestamp;
  finished_at?: Timestamp | null;
  duration_ms?: number | null;
  company_count?: number | null;
  totals?: Json;
  error_summary?: string | null;
  created_at?: Timestamp;
};
