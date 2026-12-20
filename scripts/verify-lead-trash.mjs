/**
 * "Delete lead" and Recently deleted leads (no migration: leads already had
 * deleted_at / delete_after, and every list and count already leaves those
 * rows out). Checks that the delete is restorable, permission-gated and
 * company-scoped, and that no lead reader starts showing trashed leads.
 *
 * Run: node scripts/verify-lead-trash.mjs
 */
import { readFileSync } from "node:fs";

let failures = 0;
let checks = 0;
function check(name, condition, detail) {
  checks += 1;
  if (condition) console.log(`  PASS  ${name}`);
  else {
    failures += 1;
    console.error(`  FAIL  ${name}`, detail === undefined ? "" : detail);
  }
}
const read = (p) => readFileSync(p, "utf8");
const between = (text, start, end) => {
  const i = text.indexOf(start);
  if (i < 0) return "";
  const j = text.indexOf(end, i + start.length);
  return text.slice(i, j < 0 ? undefined : j);
};

const queries = read("lib/database/queries/leads.ts");
const actions = read("app/actions/leads.ts");
const panel = read("shared/components/leads/LeadDetailPanel.tsx");
const pipeline = read("shared/components/leads/LeadsPageView.tsx");
const page = read("app/(admin)/customers/deleted-leads/page.tsx");
const list = read("shared/components/leads/DeletedLeadsList.tsx");

console.log("\n1. The delete is a move to Recently deleted, never an erase");
{
  const trash = between(queries, "export async function moveLeadToTrash", "export async function restoreLeadFromTrash");
  check("moveLeadToTrash sets the same trash timestamps as jobs and invoices", /buildTrashTimestampFields\(\)/.test(trash));
  check("moveLeadToTrash never deletes a row", !/\.delete\(/.test(trash));
  check("moveLeadToTrash is scoped to the company and the lead", /\.eq\("company_id", companyId\)/.test(trash) && /\.eq\("id", leadId\)/.test(trash));
  check("moveLeadToTrash runs under the user's session (RLS), not the service role", /await createClient\(\)/.test(trash) && !/createServiceRoleClient/.test(trash));
  const restore = between(queries, "export async function restoreLeadFromTrash", "export async function listDeletedLeads");
  check("restore clears both trash timestamps, company-scoped", /deleted_at: null, delete_after: null/.test(restore) && /\.eq\("company_id", companyId\)/.test(restore));
  const listing = between(queries, "export async function listDeletedLeads", "\n}\n");
  check("the Recently deleted list is company-scoped, user session", /\.eq\("company_id", companyId\)/.test(listing) && /await createClient\(\)/.test(listing));
}

console.log("\n2. The actions are the security boundary");
{
  for (const name of ["moveLeadToTrashAction", "restoreLeadFromTrashAction"]) {
    const body = between(actions, `export async function ${name}`, "\nexport async function ");
    const dbCall = body.search(/await (moveLeadToTrash|restoreLeadFromTrash)\(/);
    check(`${name} checks the lead-manager permission before touching the lead`, dbCall > 0 && body.indexOf("await assertLeadManager()") >= 0 && body.indexOf("await assertLeadManager()") < dbCall);
    check(`${name} uses the active company id, not one from the client`, /permission\.context\.company\.id/.test(body) && !/companyId: string/.test(body));
    check(`${name} refreshes the pipeline and the deleted list`, /revalidateLeadPaths\(\)/.test(body) && /revalidatePath\("\/customers\/deleted-leads"\)/.test(body));
  }
  check("the Recently deleted page refuses roles that can't manage customers", /canManageCustomers/.test(page) && /UnauthorizedAccessView/.test(page));
}

console.log("\n3. The screens");
check("Delete lead asks first, as a destructive confirm", /Delete this lead\?/.test(panel) && /destructive: true/.test(panel));
check("the confirm says it can be restored", /Recently deleted leads/.test(panel));
check("the pipeline drops the lead and closes the panel after a delete", /onLeadDeleted=\{handleLeadDeleted\}/.test(pipeline) && /filter\(\(lead\) => lead\.id !== leadId\)/.test(pipeline));
check("the pipeline links to Recently deleted leads", /href="\/customers\/deleted-leads"/.test(pipeline));
check("each deleted lead has a Restore button", /restoreLeadFromTrashAction/.test(list) && />\s*\{pendingId === lead\.id \? "Restoring…" : "Restore"\}/.test(list));

console.log("\n4. Trashed leads stay out of every list and count");
{
  const pagedList = read("lib/database/queries/leads-page.ts");
  check("the paged pipeline leaves trashed leads out", /scoped = query\.is\("deleted_at", null\)/.test(pagedList));
  check("pipeline search leaves trashed leads out", /query = query\.is\("deleted_at", null\)\.is\("archived_at", null\)/.test(pagedList));
  check("lead counts leave trashed leads out", /function activeLeadCountQuery[\s\S]*?\.is\("deleted_at", null\)/.test(queries));
  check("listLeads leaves trashed leads out unless asked", /includeDeleted = options\?\.includeDeleted \?\? false/.test(queries));
  check("follow-up reminders leave trashed leads out", /\.from\("leads"\)[\s\S]{0,120}\.is\("deleted_at", null\)/.test(read("lib/database/services/evaluate-workflow-reminders.ts")));
  check("the setup checklist count leaves trashed leads out", /\.from\("leads"\)[\s\S]{0,160}\.is\("deleted_at", null\)/.test(read("lib/database/queries/onboarding-snapshot.ts")));
}

console.log("\n5. Help");
check("there is a how-to note for deleting and restoring a lead", /slug: "delete-or-restore-a-lead"/.test(read("shared/lib/help/notes/customers-and-jobs.ts")));

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) process.exit(1);
