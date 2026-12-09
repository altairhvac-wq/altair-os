/**
 * The top bar's search box (shared/lib/app-search.ts, app/actions/app-search.ts,
 * shared/components/admin/GlobalSearch.tsx).
 *
 * Two things matter: that typing a few letters finds the obvious thing
 * first, and that the box can only ever show what the person is allowed to
 * see: fixed lists filtered to their role, and the company's own records
 * only through an action that checks who is asking (app/actions/record-search.ts).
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

const search = await loadPureModule("shared/lib/app-search.ts", "app-search");
const W = search.APP_SCREEN_WORDS;
const screen = (label, href, words) => ({ kind: "screen", label, href, words: words ?? W[href] });
const index = {
  items: [
    screen("Dashboard", "/"),
    screen("Work", "/work"),
    screen("Sales", "/sales"),
    screen("Customers", "/customers"),
    screen("Price Book", "/price-book"),
    screen("Settings", "/settings"),
    screen("Invoices", "/sales?tab=invoices", "invoices bills unpaid owed"),
    screen("New invoice", "/sales?tab=invoices&create=1", "add create invoice bill"),
    screen("New job", "/work?create=1", "add create book schedule job"),
    { kind: "note", label: "Send an invoice", href: "/help/send-an-invoice", detail: "Email an invoice to the customer.", words: "bill a customer email invoice" },
    { kind: "note", label: "Invite a team member", href: "/help/invite-a-team-member", detail: "Invite an office person or a technician by email.", words: "add user add technician" },
    { kind: "tool", label: "Refrigerant leak rate calculator", href: "https://example.test/leak", detail: "Is this appliance over its leak rate?", words: "Leak rate calculator" },
    { kind: "tool", label: "HVAC invoice builder", href: "https://example.test/invoice", detail: "A complete invoice you can print.", words: "Invoice builder" },
  ],
};
const labels = (query, limit) => search.searchApp(index, query, limit).map((item) => item.label);

console.log("Search box: ranking");
check("'inv' finds the Invoices screen first, then the other invoice things", labels("inv")[0] === "Invoices" && labels("inv").includes("New invoice") && labels("inv").includes("Send an invoice") && labels("inv").includes("HVAC invoice builder"), labels("inv"));
check("a screen comes before a how-to and a tool at the same score", labels("invoice").indexOf("New invoice") < labels("invoice").indexOf("Send an invoice") && labels("invoice").indexOf("Send an invoice") < labels("invoice").indexOf("HVAC invoice builder"), labels("invoice"));
check("another word for a screen finds it: 'jobs' -> Work, 'quotes' -> Sales, 'prices' -> Price Book", labels("jobs").includes("Work") && labels("quotes")[0] === "Sales" && labels("prices")[0] === "Price Book", [labels("jobs"), labels("quotes"), labels("prices")]);
check("'leak rate' finds the calculator and nothing unrelated", JSON.stringify(labels("leak rate")) === JSON.stringify(["Refrigerant leak rate calculator"]), labels("leak rate"));
check("every word typed has to match: 'send invoice' is the how-to, not every invoice thing", JSON.stringify(labels("send invoice")) === JSON.stringify(["Send an invoice"]), labels("send invoice"));
check("an exact name wins outright", labels("work")[0] === "Work" && labels("settings")[0] === "Settings");
check("a word matches from its start, not its middle: 'voice' does not find Invoices", labels("voice").length === 0, labels("voice"));
check("filler words are ignored: 'how do i send an invoice' still finds the how-to", labels("how do i send an invoice")[0] === "Send an invoice", labels("how do i send an invoice"));
check("nothing typed, or only filler or punctuation, finds nothing", labels("").length === 0 && labels("   ").length === 0 && labels("?!").length === 0 && labels("a").length === 0);
check("no match is an empty list, and the limit is honoured", labels("zzzz").length === 0 && labels("inv", 2).length === 2);
const groups = search.groupAppSearchResults(search.searchApp(index, "inv"));
check("results are shown as Screens, then How-to, then Free tools", JSON.stringify(groups.map((group) => group.kind)) === JSON.stringify(["screen", "note", "tool"]) && search.APP_SEARCH_KIND_LABEL.note === "How-to");

console.log("\nSearch box: what it is allowed to show");
{
  const action = readFileSync("app/actions/app-search.ts", "utf8");
  check("the list is built on the server for the signed-in person, and refuses without one", /"use server"/.test(action) && /getActiveCompanyContext\(\)/.test(action) && /if \(!context\) \{\s*return \{ error:/.test(action));
  check("screens come from the permission-filtered menu, and every shortcut needs its screen", /getAdminNavItems\(context\)/.test(action) && /SHORTCUTS\.filter\(\(shortcut\) => allowed\.has\(shortcut\.needs\)\)/.test(action));
  check("how-to notes are the ones this person's permissions can follow", /listHelpNotesFor\(context\.permissions\)/.test(action));
  check("it reads no customer, job, invoice or other company table", !/lib\/database\/(queries|services)/.test(action) && !/supabase/i.test(action) && !/\.from\(/.test(action));
  const box = readFileSync("shared/components/admin/GlobalSearch.tsx", "utf8");
  check("the fixed list is fetched once with no arguments, and what is typed goes only to the app's own record search", (box.match(/loadAppSearchIndexAction\(/g) ?? []).length === 1 && /loadAppSearchIndexAction\(\)/.test(box) && (box.match(/searchAppRecordsAction\(/g) ?? []).length === 1 && !/fetch\(|sendBeacon/.test(box));
  check("records are asked for only after a pause and at two letters or more, and an answer to older text is dropped", /asked\.length >= 2/.test(box) && /window\.setTimeout\(/.test(box) && /records\?\.query === asked/.test(box));
  check("the box says you see only what your role can open", /You see only what your role can open/.test(box));
  check("it opens from the keyboard and closes on Escape", /event\.key\.toLowerCase\(\) === "k"/.test(box) && /event\.key === "Escape"/.test(box));
  const header = readFileSync("shared/components/admin/Header.tsx", "utf8");
  check("the top bar mounts it once", (header.match(/<GlobalSearch /g) ?? []).length === 1);
}

console.log("\nSearch box: the company's own records");
{
  const withRecords = search.groupAppSearchResults([
    { kind: "note", label: "Send an invoice", href: "/help/send-an-invoice" },
    { kind: "invoice", label: "INV-1049-01", href: "/invoices/x" },
    { kind: "customer", label: "Maria Lopez", href: "/customers/x" },
    { kind: "screen", label: "Invoices", href: "/sales?tab=invoices" },
    { kind: "estimate", label: "EST-1001", href: "/estimates/x" },
    { kind: "job", label: "JOB-1051", href: "/work/x" },
  ]);
  check("records are drawn after screens and before how-to notes: Customers, Jobs, Invoices, Estimates", JSON.stringify(withRecords.map((group) => group.kind)) === JSON.stringify(["screen", "customer", "job", "invoice", "estimate", "note"]) && search.APP_SEARCH_KIND_LABEL.customer === "Customers", withRecords.map((group) => group.kind));
  const action = readFileSync("app/actions/record-search.ts", "utf8");
  check("the record search is a server action that refuses without a signed-in company", /"use server"/.test(action) && /getActiveCompanyContext\(\)/.test(action) && /if \(!context\) \{\s*return \{ error:/.test(action));
  check("each kind follows its screen's own rule: customers, every job, billing", /customers: access\.canManageCustomers/.test(action) && /jobs: access\.canViewAllJobs/.test(action) && /billing: access\.canViewBilling/.test(action) && /getCompanyAccessScope\(context\)/.test(action));
  check("someone with none of those gets nothing, without a query being run", /if \(!kinds\.customers && !kinds\.jobs && !kinds\.billing\) \{\s*return \{ items: \[\] \};/.test(action));
  check("the company comes from the session, never from the caller", /searchCompanyRecords\(context\.company\.id, query, kinds\)/.test(action) && !/companyId: string/.test(action));
  const queries = readFileSync("lib/database/queries/record-search.ts", "utf8");
  const count = (pattern) => (queries.match(pattern) ?? []).length;
  check("every query is scoped to the company and capped: five shown per kind, twenty customers at most to widen by", count(/\.from\(/g) === 3 && count(/\.eq\("company_id", companyId\)/g) === 3 && count(/\.limit\(RECORD_SEARCH_LIMIT\)/g) === 2 && count(/\.limit\(CUSTOMER_WIDEN_LIMIT\)/g) === 1 && /customerHits\.slice\(0, RECORD_SEARCH_LIMIT\)/.test(queries) && /RECORD_SEARCH_LIMIT = 5/.test(queries) && /CUSTOMER_WIDEN_LIMIT = 20/.test(queries));
  check("customer rows are shown only to people who may see customers, though their ids widen the other kinds", /const customers = \(\): RecordSearchRow\[\] => \{\s*if \(!kinds\.customers\) return \[\];/.test(queries));
  check("only well-formed ids are put into the request line", /filter\(\(id\) => \/\^\[0-9a-f-\]\{36\}\$\/i\.test\(id\)\)/.test(queries));
  check("it runs on the person's own session, so row-level security applies, never the service role", /import "server-only"/.test(queries) && /from "@\/lib\/supabase\/server"/.test(queries) && !/supabase\/service|createServiceRoleClient/.test(queries));
  check("deleted and archived records are left out, and the typed text goes through the shared escaping", count(/\.is\("deleted_at", null\)/g) === 3 && count(/\.is\("archived_at", null\)/g) === 3 && /normalizeSearchTerm\(search\)/.test(queries) && count(/\.or\(orCustomer\(buildSearchFilter\(/g) === 2 && /\.or\(customerFilter\)/.test(queries) && /phone\.ilike\.\$\{escapeFilterValue\(phone\)\}/.test(queries));
}

{
  // The query module imports the server client, so it cannot be loaded here; the pattern is checked from its source instead.
  const source = readFileSync("lib/database/queries/record-search.ts", "utf8");
  const body = source.slice(source.indexOf("export function phoneDigitsPattern"), source.indexOf("const words"));
  const phoneDigitsPattern = new Function(`${body.replace("export function", "function").replace("(term: string): string | null", "(term)")}; return phoneDigitsPattern;`)();
  check("a ten digit phone number matches one saved with punctuation", phoneDigitsPattern("8015550177") === "%801%555%0177%" && phoneDigitsPattern("(801) 555-0177") === "%801%555%0177%" && phoneDigitsPattern("1 801 555 0177") === "%801%555%0177%" && phoneDigitsPattern("5550177") === "%555%0177%", phoneDigitsPattern("8015550177"));
  check("anything that is not a phone number is left alone", phoneDigitsPattern("lopez") === null && phoneDigitsPattern("801") === null && phoneDigitsPattern("JOB-1051") === null && phoneDigitsPattern("84401") === null);
}

console.log(`\n${checks - failures}/${checks} checks passed`);
process.exit(failures === 0 ? 0 : 1);
