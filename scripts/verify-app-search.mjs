/**
 * The top bar's search box (shared/lib/app-search.ts, app/actions/app-search.ts,
 * shared/components/admin/GlobalSearch.tsx).
 *
 * Two things matter: that typing a few letters finds the obvious thing
 * first, and that the box can only ever show fixed lists the person is
 * allowed to see, never a company's records.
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
  check("what is typed is matched in the browser: the box calls only the list action, with no arguments", (box.match(/loadAppSearchIndexAction\(/g) ?? []).length === 1 && /loadAppSearchIndexAction\(\)/.test(box) && !/fetch\(|sendBeacon/.test(box));
  check("the box says what it does not search", /Customers, jobs and invoices have their own search/.test(box));
  check("it opens from the keyboard and closes on Escape", /event\.key\.toLowerCase\(\) === "k"/.test(box) && /event\.key === "Escape"/.test(box));
  const header = readFileSync("shared/components/admin/Header.tsx", "utf8");
  check("the top bar mounts it once", (header.match(/<GlobalSearch /g) ?? []).length === 1);
}

console.log(`\n${checks - failures}/${checks} checks passed`);
process.exit(failures === 0 ? 0 : 1);
