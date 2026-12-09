import type { CanonicalWorkflowStage, CanonicalWorkflowStageId, CanonicalWorkflowStageState } from "./stages";

/**
 * The job's progress as a contractor says it: Scheduled, Working, Invoiced,
 * Paid, with Estimate between the first two only when the job has one.
 *
 * ============ WHY ============
 * The ten canonical stages (Created, Assigned, Inspection, Estimate,
 * Approval, In Progress, Work completed, Invoice, Payment, Completed) are
 * right for the engine and wrong for the top of the job page: a new owner
 * looking at a plain AC repair saw ten boxes, five of which did not apply
 * (walk-through, 2026-12-09). This is a presentation of the same facts, not
 * a second workflow: it reads the canonical stages and never decides
 * anything itself.
 *
 * Each step keeps the id of one canonical stage, so the strip's "open the
 * matching section" links (job-workflow-stage-destinations.ts) keep working.
 *
 * A step is done when its own stages are done, or when a later step is done:
 * a job that was invoiced and paid reads as finished even if nobody pressed
 * "Complete work" on the way.
 *
 * Pure (type imports only).
 */

type Group = {
  /** The canonical stage whose id (and section link) the step carries. */
  readonly id: CanonicalWorkflowStageId;
  readonly label: string;
  /** All of these complete (skipped ones aside) means the step is done. */
  readonly doneWhen: readonly CanonicalWorkflowStageId[];
};

const SCHEDULED: Group = { id: "technician_assigned", label: "Scheduled", doneWhen: ["technician_assigned"] };
const ESTIMATE: Group = { id: "estimate_created", label: "Estimate", doneWhen: ["customer_approval"] };
const WORKING: Group = { id: "work_in_progress", label: "Working", doneWhen: ["work_completed"] };
const INVOICED: Group = { id: "invoice_created", label: "Invoiced", doneWhen: ["invoice_created"] };
const PAID: Group = { id: "payment_received", label: "Paid", doneWhen: ["payment_received"] };

export type SimpleJobSteps = {
  readonly steps: CanonicalWorkflowStage[];
  readonly progress: { readonly percent: number; readonly completedCount: number; readonly totalCount: number };
};

export function buildSimpleJobSteps(stages: readonly CanonicalWorkflowStage[]): SimpleJobSteps {
  const state = new Map<CanonicalWorkflowStageId, CanonicalWorkflowStageState>(stages.map((stage) => [stage.id, stage.state]));
  const isComplete = (id: CanonicalWorkflowStageId) => state.get(id) === "complete";

  // The estimate step shows only when the job really has an estimate on it.
  const hasEstimate = isComplete("estimate_created") || isComplete("customer_approval");
  const groups = hasEstimate ? [SCHEDULED, ESTIMATE, WORKING, INVOICED, PAID] : [SCHEDULED, WORKING, INVOICED, PAID];

  const own = groups.map((group) => group.doneWhen.every(isComplete));
  // Done if a later step is done.
  const done = own.map((_, index) => own.slice(index).some(Boolean));
  const firstOpen = done.indexOf(false);

  const steps: CanonicalWorkflowStage[] = groups.map((group, index) => ({
    id: group.id,
    label: group.label,
    state: done[index] ? "complete" : index === firstOpen ? "current" : "upcoming",
  }));

  const completedCount = done.filter(Boolean).length;
  return { steps, progress: { percent: Math.round((completedCount / groups.length) * 100), completedCount, totalCount: groups.length } };
}
