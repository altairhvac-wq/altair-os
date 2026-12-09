/**
 * The job page's short progress strip (shared/lib/workflow/simple-steps.ts).
 *
 * The strip is a presentation of the ten canonical workflow stages, so the
 * check is that it reads them correctly in the cases a shop really meets,
 * and that the office job page (and only it) treats an estimate as optional.
 */
import { readFileSync } from "node:fs";
import { loadPureModule } from "./lib/load-pure-module.mjs";

let failures = 0;
let checks = 0;
function check(name, condition, detail) {
  checks += 1;
  if (condition) console.log(`  PASS  ${name}`);
  else {
    failures += 1;
    console.error(`  FAIL  ${name}`, detail === undefined ? "" : JSON.stringify(detail));
  }
}

const IDS = ["job_created", "technician_assigned", "inspection", "estimate_created", "customer_approval", "work_in_progress", "work_completed", "invoice_created", "payment_received", "completed"];
/** Canonical stages with the named ones complete and the rest upcoming. */
const stages = (complete, skipped = []) => IDS.map((id) => ({ id, label: id, state: complete.includes(id) ? "complete" : skipped.includes(id) ? "skipped" : "upcoming" }));
const view = (result) => result.steps.map((step) => `${step.label}:${step.state}`).join(" ");

const { buildSimpleJobSteps } = await loadPureModule("shared/lib/workflow/simple-steps.ts", "job-simple-steps");

console.log("Job page: the short progress strip");
{
  const fresh = buildSimpleJobSteps(stages(["job_created"]));
  check("a new job with no technician: Scheduled is the current step of four", view(fresh) === "Scheduled:current Working:upcoming Invoiced:upcoming Paid:upcoming" && fresh.progress.totalCount === 4 && fresh.progress.percent === 0, view(fresh));

  const assigned = buildSimpleJobSteps(stages(["job_created", "technician_assigned"]));
  check("assigned: Scheduled is done and Working is current", view(assigned) === "Scheduled:complete Working:current Invoiced:upcoming Paid:upcoming" && assigned.progress.percent === 25, view(assigned));

  const done = buildSimpleJobSteps(stages(["job_created", "technician_assigned", "inspection", "work_in_progress", "work_completed"], ["estimate_created", "customer_approval"]));
  check("work finished, not billed: Invoiced is current; skipped estimate stages add no step", view(done) === "Scheduled:complete Working:complete Invoiced:current Paid:upcoming", view(done));

  const paidEarly = buildSimpleJobSteps(stages(["job_created", "technician_assigned", "invoice_created", "payment_received"]));
  check("invoiced and paid without pressing Complete work: every step reads done", view(paidEarly) === "Scheduled:complete Working:complete Invoiced:complete Paid:complete" && paidEarly.progress.percent === 100, view(paidEarly));

  const invoicedUnassigned = buildSimpleJobSteps(stages(["job_created", "invoice_created"]));
  check("invoiced with nobody assigned: earlier steps read done, Paid is current", view(invoicedUnassigned) === "Scheduled:complete Working:complete Invoiced:complete Paid:current", view(invoicedUnassigned));

  const quoted = buildSimpleJobSteps(stages(["job_created", "technician_assigned", "estimate_created"]));
  check("a job with an estimate gets a fifth step, current until the customer approves", view(quoted) === "Scheduled:complete Estimate:current Working:upcoming Invoiced:upcoming Paid:upcoming" && quoted.progress.totalCount === 5, view(quoted));

  const approved = buildSimpleJobSteps(stages(["job_created", "technician_assigned", "estimate_created", "customer_approval"]));
  check("approved estimate: Estimate is done and Working is current", view(approved) === "Scheduled:complete Estimate:complete Working:current Invoiced:upcoming Paid:upcoming", view(approved));

  const ids = fresh.steps.map((step) => step.id).join();
  check("each step carries a canonical stage id, so the strip's section links keep working", ids === "technician_assigned,work_in_progress,invoice_created,payment_received" && quoted.steps[1].id === "estimate_created", ids);
  check("exactly one current step until everything is done, none after", [fresh, assigned, done, quoted, approved, invoicedUnassigned].every((r) => r.steps.filter((s) => s.state === "current").length === 1) && paidEarly.steps.every((s) => s.state === "complete"));
}

console.log("\nJob page: an estimate is optional in the office, unchanged for the technician");
{
  const rule = readFileSync("shared/lib/job-next-business-action.ts", "utf8");
  check("the rule emphasizes Create Estimate unless told the estimate is optional", /emphasize: !estimateIsOptional/.test(rule) && /const estimateIsOptional = options\.estimateIsOptional \?\? false/.test(rule));
  check("on the office page a job with no invoice and no estimate leads with Create Invoice, and an existing invoice is followed up whatever the job status", /if \(estimateIsOptional && canViewBilling\) \{[\s\S]*?describeInvoiceStep\(existingInvoice, canViewBilling\)[\s\S]*?id: "create_invoice"/.test(rule));
  const office = readFileSync("shared/components/jobs/JobWorkflowOverview.tsx", "utf8");
  check("the office job page sets it and shows the short strip", /estimateIsOptional: true/.test(office) && /buildSimpleJobSteps\(workflow\.progress\.stages\)/.test(office) && /stages=\{simple\.steps\}/.test(office));
  const tech = readFileSync("shared/components/technician/TechnicianJobCommandCenter.tsx", "utf8");
  check("the technician job sheet does not set it", !/estimateIsOptional/.test(tech));
  const paid = readFileSync("shared/components/jobs/north-star-m4b/JobDetailMoneyPath.tsx", "utf8");
  check("the job's billing card can start an invoice, only for someone allowed to see billing", /canViewBilling && jobId \? buildCreateInvoiceHref\(jobId, customerId\) : null/.test(paid) && /Create invoice/.test(paid) && /Getting paid/.test(paid));
}

console.log(`\n${checks - failures}/${checks} checks passed`);
process.exit(failures === 0 ? 0 : 1);
