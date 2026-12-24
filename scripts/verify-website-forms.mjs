/**
 * Website Form (migration 232): a shop's own website sends requests into
 * Altair as leads. Checked three ways:
 *
 *  1. WHAT A STRANGER CAN SEND. The validator needs a name and a way to
 *     reach the person, cleans and caps every field, and keeps nothing it
 *     does not know.
 *  2. THE KEY, THE ADDRESSES AND THE WEBSITE LIST. Keys have one shape; only
 *     /request/<key> may be framed; the owner's website list parses, adds the
 *     www twin and answers "may this browser send?" correctly.
 *  3. THE WIRING AND THE FENCES. The migration is service-role only, the
 *     route checks the trap field, rate limits, the on/off switch and the
 *     website list before it writes, and the public paths are in middleware,
 *     next.config and FrameGuard and nowhere wider.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-website-forms.mjs
 */
import { readFileSync } from "node:fs";
import * as W from "@/shared/types/website-form";
import * as S from "@/shared/lib/website-form-snippets";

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
const KEY = "wf_AbCdEfGhIjKlMnOpQrStUvWx";

console.log("\n1. What a stranger can send");
{
  const ok = W.validateWebsiteFormSubmission({ name: "  Jane   Smith ", phone: "(801) 555-0123", message: "Furnace\n\n\n\nblows cold", service: "REPAIR", contact_time: "morning" });
  check("a name and a phone is enough", ok.ok === true, ok);
  if (ok.ok) {
    check("name whitespace collapsed", ok.fields.name === "Jane Smith", ok.fields.name);
    check("phone kept as 10 digits", ok.fields.phone === "8015550123", ok.fields.phone);
    check("service matched case-insensitively", ok.fields.service === "repair", ok.fields.service);
    check("blank lines in the message capped at one", ok.fields.message === "Furnace\n\nblows cold", JSON.stringify(ok.fields.message));
    check("contact time kept", ok.fields.contactTime === "morning");
  }
  const noContact = W.validateWebsiteFormSubmission({ name: "Jane Smith" });
  check("no phone and no email is refused", !noContact.ok && Boolean(noContact.errors.contact), noContact);
  const noName = W.validateWebsiteFormSubmission({ name: "J", email: "j@example.com" });
  check("a one-letter name is refused", !noName.ok && Boolean(noName.errors.name), noName);
  const badPhone = W.validateWebsiteFormSubmission({ name: "Jane", phone: "12345" });
  check("a short phone is refused with its own message", !badPhone.ok && Boolean(badPhone.errors.phone), badPhone);
  const badEmail = W.validateWebsiteFormSubmission({ name: "Jane", email: "jane@nowhere" });
  check("an email with no dot-domain is refused", !badEmail.ok && Boolean(badEmail.errors.email), badEmail);
  const plusOne = W.validateWebsiteFormSubmission({ name: "Jane", phone: "+1 801 555 0123" });
  check("a +1 number is accepted as 10 digits", plusOne.ok && plusOne.fields.phone === "8015550123", plusOne);
  const nonsensePhone = W.validateWebsiteFormSubmission({ name: "Jane", phone: "1111111111" });
  check("a number starting with 1 is refused (not a US number)", !nonsensePhone.ok, nonsensePhone);

  const long = W.validateWebsiteFormSubmission({ name: "x".repeat(500), email: "a@b.co", message: "m".repeat(9000) });
  check("long fields are capped", long.ok && long.fields.name.length === 120 && long.fields.message.length === 2000, long.ok && [long.fields.name.length, long.fields.message.length]);
  const ctrl = W.validateWebsiteFormSubmission({ name: "Jane\u0000\u0007 Doe", email: "a@b.co" });
  check("control characters are stripped", ctrl.ok && ctrl.fields.name === "Jane Doe", ctrl.ok && JSON.stringify(ctrl.fields.name));
  const unknown = W.validateWebsiteFormSubmission({ name: "Jane", email: "a@b.co", service: "free-money", contact_time: "midnight", admin: true });
  check("unknown service and time become null; unknown fields ignored", unknown.ok && unknown.fields.service === null && unknown.fields.contactTime === null && !("admin" in unknown.fields), unknown);
  const notSure = W.validateWebsiteFormSubmission({ name: "Jane", email: "a@b.co", service: "not_sure" });
  check("\"not sure yet\" is its own choice, not \"something else\"", notSure.ok && notSure.fields.service === "not_sure" && W.buildWebsiteFormLeadNotes(notSure.fields).includes("Needs: Not sure yet"), notSure);
  const page = W.validateWebsiteFormSubmission({ name: "Jane", email: "a@b.co", page_url: "javascript:alert(1)" });
  check("a javascript: page address is dropped", page.ok && page.fields.pageUrl === null, page);
  const page2 = W.validateWebsiteFormSubmission({ name: "Jane", email: "a@b.co", page_url: "https://shop.com/ac#top" });
  check("an https page address is kept without its #fragment", page2.ok && page2.fields.pageUrl === "https://shop.com/ac", page2.ok && page2.fields.pageUrl);
  const utm = W.validateWebsiteFormSubmission({ name: "Jane", email: "a@b.co", utm_source: "google", utm_campaign: "<script>" });
  check("campaign tags keep plain words and drop markup", utm.ok && utm.fields.utm.source === "google" && utm.fields.utm.campaign === undefined, utm.ok && utm.fields.utm);
  const extra = W.validateWebsiteFormSubmission({ name: "Jane", email: "a@b.co", extra: Array.from({ length: 15 }, (_, i) => ({ label: `L${i}`, value: "v" })) });
  check("at most 10 extra lines", extra.ok && extra.fields.extra.length === 10, extra.ok && extra.fields.extra.length);

  if (ok.ok) {
    const notes = W.buildWebsiteFormLeadNotes(ok.fields);
    check("the lead notes say where it came from", notes.startsWith("Request from your website form."), notes);
    check("the lead notes show the formatted phone", notes.includes("Phone: (801) 555-0123"), notes);
    check("the lead notes name the service in words", notes.includes("Needs: Something isn't working (repair)"), notes);
  }
  check("one-word names get a placeholder last name", JSON.stringify(W.splitWebsiteFormName("Cher")) === JSON.stringify({ first: "Cher", last: "(website)" }));
  check("names split on the first space", JSON.stringify(W.splitWebsiteFormName("Mary Ann Lee")) === JSON.stringify({ first: "Mary", last: "Ann Lee" }));
}

console.log("\n2. The key, the addresses and the website list");
{
  check("a well-formed key passes", W.isWebsiteFormKey(KEY));
  for (const bad of ["wf_short", `wf_${"a".repeat(25)}`, `WF_${"a".repeat(24)}`, `wf_${"a".repeat(23)}-`, "", null, 42]) {
    check(`a malformed key fails: ${JSON.stringify(bad)}`, !W.isWebsiteFormKey(bad));
  }
  check("the page path for a key", W.websiteFormPagePath(KEY) === `/request/${KEY}`);
  check("the API path for a key", W.websiteFormApiPath(KEY) === `/api/forms/${KEY}`);
  check("only /request/<key> counts as the frameable page", W.isWebsiteFormPagePath(`/request/${KEY}`) && !W.isWebsiteFormPagePath("/request") && !W.isWebsiteFormPagePath(`/request/${KEY}/x`) && !W.isWebsiteFormPagePath("/request/anything"));

  check("origins normalize to scheme + host, lower case", W.normalizeWebsiteOrigin("https://WWW.Shop.com/contact?x=1") === "https://www.shop.com");
  check("a bare host becomes https", W.normalizeWebsiteOrigin("shop.com") === "https://shop.com");
  check("a non-web scheme is refused", W.normalizeWebsiteOrigin("ftp://shop.com") === null && W.normalizeWebsiteOrigin("javascript:alert(1)") === null);
  const parsed = W.parseAllowedOrigins("www.shop.com, otherdomain.net");
  check("the list adds each www twin", parsed.ok && ["https://www.shop.com", "https://shop.com", "https://otherdomain.net", "https://www.otherdomain.net"].every((o) => parsed.origins.includes(o)), parsed);
  check("an empty list is fine", (() => { const p = W.parseAllowedOrigins(""); return p.ok && p.origins.length === 0; })());
  check("a junk entry is refused by name", (() => { const p = W.parseAllowedOrigins("shop.com, not a site!"); return !p.ok && p.error.includes("not"); })());
  check("more than 5 websites is refused", !W.parseAllowedOrigins("a.com b.com c.com d.com e.com f.com").ok);
  check("an empty list lets any browser send", W.isOriginAllowed("https://anything.com", []));
  check("a listed origin may send", W.isOriginAllowed("https://shop.com", ["https://shop.com"]));
  check("an unlisted origin may not", !W.isOriginAllowed("https://evil.com", ["https://shop.com"]));
  check("a server with no Origin may send (rate limits are the fence)", W.isOriginAllowed(null, ["https://shop.com"]));
  check("the display list shows each site once", JSON.stringify(W.allowedOriginsForDisplay(["https://www.shop.com", "https://shop.com", "https://b.net"])) === JSON.stringify(["www.shop.com", "b.net"]));

  const origin = "https://www.altair-op.com";
  check("the link snippet", S.websiteFormLink(origin, KEY) === `${origin}/request/${KEY}`);
  check("the embed snippet frames ?embed=1", S.websiteFormEmbedCode(origin, KEY).includes(`/request/${KEY}?embed=1`) && S.websiteFormEmbedCode(origin, KEY).startsWith("<iframe"));
  const html = S.websiteFormHtmlCode(origin, KEY);
  check("the HTML snippet posts to the API and carries the trap field", html.includes(`action="${origin}/api/forms/${KEY}"`) && html.includes(`name="${W.WEBSITE_FORM_TRAP_FIELD}"`) && html.includes('method="POST"'));
  check("the developer snippet lists the required fields", S.websiteFormApiCode(origin, KEY).includes('"name"') && S.websiteFormApiCode(origin, KEY).includes("phone or email required"));
}

console.log("\n3. The wiring and the fences");
{
  const sql = read("supabase/migrations/232_website_forms.sql");
  check("migration: RLS on", /alter table public\.website_forms enable row level security/.test(sql));
  check("migration: nothing for anon or authenticated", /revoke all on table public\.website_forms from anon/.test(sql) && /revoke all on table public\.website_forms from authenticated/.test(sql) && !/create policy/i.test(sql));
  check("migration: key shape enforced in the database", sql.includes("'^wf_[A-Za-z0-9]{24}$'"));
  check("migration: can run twice", /create table if not exists public\.website_forms/.test(sql) && /drop trigger if exists website_forms_set_updated_at/.test(sql));

  const route = read("app/api/forms/[key]/route.ts");
  const order = ["isWebsiteFormKey(key)", "isWebsiteForms232Installed()", "!form || !form.enabled", "if (!isOriginAllowed(origin, form.allowedOrigins))", "raw[WEBSITE_FORM_TRAP_FIELD]", "validateWebsiteFormSubmission(raw)", 'enforcePublicRateLimit("public.website_form"', "createWebsiteFormLead("];
  const positions = order.map((needle) => route.indexOf(needle));
  check("route: every check is present", positions.every((p) => p >= 0), Object.fromEntries(order.map((n, i) => [n, positions[i]])));
  check("route: the checks run in order, before the lead is written", positions.every((p, i) => i === 0 || p > positions[i - 1]), positions);
  check("route: a degraded limiter refuses (this sends mail)", /if \(limit\.degraded\) return answer/.test(route));
  check("route: the body size is capped", /MAX_BODY_BYTES = 16_000/.test(route));
  check("route: redirects only back to the sending website", /url\.origin\.toLowerCase\(\) !== normalizeWebsiteOrigin\(origin\)/.test(route));
  check("route: no credentials are allowed cross-site", !/Access-Control-Allow-Credentials/.test(route));

  const receive = read("lib/website-forms/receive.ts");
  check("lead: source website, status new, company from the form row", /source: "website"/.test(receive) && /status: "new"/.test(receive) && /company_id: form\.companyId/.test(receive));
  const forms = read("lib/website-forms/forms.ts");
  check("forms module is server-only and the only writer", forms.startsWith('import "server-only";'));
  check("the hosted page shows only name and phone of the company", /select\("name, phone"\)/.test(forms));

  const limits = read("lib/security/public-rate-limit.ts");
  check("rate limits: the scope exists with address, inbox and form limits", /"public\.website_form": \[\s*\{ dimension: "ip"[^\]]*dimension: "email"[^\]]*dimension: "token"/.test(limits));

  const mw = read("lib/supabase/middleware.ts");
  check("middleware: the two public paths are public", /isWebsiteFormRoute\(pathname\) \|\|/.test(mw) && /isWebsiteFormKey\(/.test(mw));
  const config = read("next.config.ts");
  check("next.config: only /request/<key shape> may be framed", config.includes('source: "/request/:key(wf_[A-Za-z0-9]{24})"') && !/source: "\/request\/:path\*"/.test(config));
  const guard = read("shared/components/security/FrameGuard.tsx");
  check("FrameGuard: lets the request page stay in a frame", /isWebsiteFormPagePath\(pathname\)/.test(guard));
  const page = read("app/request/[key]/page.tsx");
  check("hosted page: never indexed", /robots: \{ index: false, follow: false \}/.test(page));
  check("hosted page: 404 when off, missing or not installed", /if \(!form \|\| !form\.enabled\) notFound\(\)/.test(page) && /isWebsiteForms232Installed\(\)/.test(page));

  const actions = read("app/actions/website-form.ts");
  const exported = [...actions.matchAll(/export async function (\w+)\(/g)].map((m) => m[1]);
  check("actions: four, each authorizes first", exported.length === 4 && exported.every((name) => new RegExp(`function ${name}\\([^)]*\\)[^{]*\\{\\s*const auth = await authorize\\(`).test(actions)), exported);
  check("actions: owners and admins only", /assertIntegrationsManagementAccess\(context, context\.company\.id\)/.test(actions));
  check("email: everything from the visitor is escaped", /escapeHtml\(details\)/.test(read("lib/email/website-form-lead.ts")) && /escapeHtml\(input\.visitorName\)/.test(read("lib/email/website-form-lead.ts")));
  check("email: a plain note (no inline styles, boxes or button) so Gmail keeps it in Primary", !/style=|<div|<table|<button/i.test(read("lib/email/website-form-lead.ts")), null);
  {
    const mail = read("lib/email/website-form-lead.ts");
    check("email: sent from its own leads@ mailbox, not the billing sender", /fromLocalPart: "leads"/.test(mail), null);
    check("email: replies go to the visitor when they left an email", /replyTo: input\.visitorEmail/.test(mail) && /visitorEmail,\r?\n/.test(read("lib/website-forms/receive.ts")), null);
    check("email: the sender name has line breaks removed", /companyName\.replace\(\/\[\\r\\n\\t\]\+\/g/.test(mail), null);
  }
}

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) process.exit(1);
