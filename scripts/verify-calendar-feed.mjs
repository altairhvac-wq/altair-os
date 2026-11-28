/**
 * Calendar links ("Add to my calendar", migration 223): the iCalendar file and
 * the rules around it, run against the code that ships.
 *
 *   1. THE FILE IS VALID RFC 5545: CRLF line endings, lines folded at 75
 *      octets without splitting a character, TEXT escaped, UTC "Z" times, a
 *      stable UID per job.
 *   2. AN EVENT CARRIES ONLY WHAT THE OWNER APPROVED: job type and number,
 *      customer name, address, time, links. Never a price, note, phone
 *      number, email or photo, even when the row handed in has one.
 *   3. THE RIGHT JOBS: cancelled, archived, trashed and out-of-window jobs
 *      are left out; a start with no end lasts one hour.
 *   4. WHO MAY CHOOSE WHAT: a technician gets "My jobs" only.
 *   5. THE PUBLIC ROUTE KEEPS ITS ORDER: token shape, rate limit, then the
 *      lookup; a bare 404 for anything unknown; nothing logged.
 *
 * Offline and side-effect free.
 *
 * Run: npm run verify:calendar-feed
 */
import { readFileSync } from "node:fs";

const ics = await import("@/shared/lib/calendar/ics");
const jobEvents = await import("@/shared/lib/calendar/job-events");
const feedTypes = await import("@/shared/types/calendar-feed");
const access = await import("@/lib/database/access-control");
const roles = await import("@/lib/database/types/roles");

let passed = 0;
let failed = 0;
function check(name, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail === undefined ? "" : `\n        ${typeof detail === "string" ? detail : JSON.stringify(detail)}`}`);
  }
}

const read = (path) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const octets = (value) => Buffer.byteLength(value, "utf8");
const unfold = (text) => text.replace(/\r\n /g, "");

/* ------------------------------------------------------------------ */
console.log("\nText escaping (RFC 5545 3.3.11)");
check("comma, semicolon, backslash and newline are escaped", ics.escapeIcsText("A, B; C\\D\nE") === "A\\, B\\; C\\\\D\\nE", ics.escapeIcsText("A, B; C\\D\nE"));
check("a Windows line break becomes one \\n", ics.escapeIcsText("one\r\ntwo") === "one\\ntwo");
check("other control characters are dropped", ics.escapeIcsText("bell\u0007 here") === "bell here");

console.log("\nLine folding (RFC 5545 3.1)");
{
  const long = `DESCRIPTION:${"Furnace tune-up at the Jørgensen place, ünits 3–4 ✓ ".repeat(6)}`;
  const folded = ics.foldIcsLine(long);
  const physical = folded.split("\r\n");
  check("a long line is split into several", physical.length > 2, physical.length);
  check("no physical line is over 75 octets", physical.every((line) => octets(line) <= 75), physical.map(octets));
  check("every continuation starts with a space", physical.slice(1).every((line) => line.startsWith(" ")));
  check("the first line does not", !physical[0].startsWith(" "));
  check("unfolding gives back the exact line", unfold(folded) === long);
  check("no multi-byte character is cut", physical.every((line) => !line.includes("�")) && Buffer.from(folded, "utf8").toString("utf8") === folded);
  check("a 75-octet line is left alone", ics.foldIcsLine("X".repeat(75)) === "X".repeat(75));
  check("a 76-octet line is folded", ics.foldIcsLine("X".repeat(76)) === `${"X".repeat(75)}\r\n X`);
}

console.log("\nUTC times");
check("an offset time is written in UTC Z form", ics.formatIcsUtc(new Date("2026-12-01T08:00:00-07:00")) === "20261201T150000Z");
check("midnight UTC rolls the date correctly", ics.formatIcsUtc(new Date("2026-12-31T17:30:05-07:00")) === "20270101T003005Z");

/* ------------------------------------------------------------------ */
const now = new Date("2026-11-28T18:00:00.000Z");
const window = jobEvents.calendarFeedWindow(now);
const baseRow = {
  id: "11111111-1111-4111-8111-111111111111",
  job_number: "JOB-1042",
  job_type: "AC Not Cooling",
  scheduled_at: "2026-12-01T15:00:00.000Z",
  status: "scheduled",
  service_address: "3388 S 1300 E",
  city: "Millcreek",
  state: "UT",
  postal_code: "84106",
  archived_at: null,
  deleted_at: null,
  updated_at: "2026-11-27T10:00:00.000Z",
  customers: { name: "Smith, Jane; Rental #2" },
  assigned_technician: { full_name: "Luis Ortega" },
  dispatch_assignments: [],
};
// Fields the real query never selects, handed in anyway: none may leak.
const leaky = {
  ...baseRow,
  id: "22222222-2222-4222-8222-222222222222",
  job_number: "JOB-1043",
  notes: "Gate code 4471, dog in yard",
  description: "Customer says compressor hums",
  total_cents: 48900,
  price: "$489.00",
  customers: { name: "Bob Lee", phone: "801-555-0199", email: "bob@example.com" },
  photos: ["https://example.com/photo.jpg"],
  dispatch_assignments: [{ scheduled_end: "2026-12-02T18:30:00.000Z", status: "active" }],
  scheduled_at: "2026-12-02T16:00:00.000Z",
};
const rows = [
  baseRow,
  leaky,
  { ...baseRow, id: "33333333-3333-4333-8333-333333333333", job_number: "JOB-CANCEL", status: "cancelled" },
  { ...baseRow, id: "44444444-4444-4444-8444-444444444444", job_number: "JOB-ARCHIVE", archived_at: "2026-11-20T00:00:00Z" },
  { ...baseRow, id: "55555555-5555-4555-8555-555555555555", job_number: "JOB-TRASH", deleted_at: "2026-11-20T00:00:00Z" },
  { ...baseRow, id: "66666666-6666-4666-8666-666666666666", job_number: "JOB-OLD", scheduled_at: "2026-09-01T15:00:00.000Z" },
  { ...baseRow, id: "77777777-7777-4777-8777-777777777777", job_number: "JOB-FAR", scheduled_at: "2027-08-01T15:00:00.000Z" },
  { ...baseRow, id: "88888888-8888-4888-8888-888888888888", job_number: "JOB-DONE", status: "completed", scheduled_at: "2026-11-20T15:00:00.000Z" },
  { ...baseRow, id: "99999999-9999-4999-8999-999999999999", job_number: "JOB-BADEND", scheduled_at: "2026-12-03T15:00:00.000Z", dispatch_assignments: [{ scheduled_end: "2026-12-03T14:00:00.000Z", status: "active" }] },
];

const events = jobEvents.buildJobCalendarEvents(rows, {
  window,
  jobUrl: (id) => `https://app.altair-op.com/work/${id}`,
  includeTechnician: false,
});
const file = ics.buildIcsCalendar({
  name: "My jobs · Wasatch Valley Mechanical",
  description: "Scheduled jobs from Altair.",
  timeZone: "America/Denver",
  generatedAt: now,
  events,
});
const lines = unfold(file).split("\r\n");

console.log("\nThe file");
check("starts with BEGIN:VCALENDAR and VERSION:2.0", file.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
check("ends with END:VCALENDAR and a CRLF", file.endsWith("END:VCALENDAR\r\n"));
check("every line ends in CRLF (no bare LF, no bare CR)", !/[^\r]\n/.test(file) && !/\r(?!\n)/.test(file));
check("no physical line is over 75 octets", file.split("\r\n").every((line) => octets(line) <= 75));
check("has PRODID and a calendar name", lines.some((l) => l.startsWith("PRODID:")) && lines.includes("X-WR-CALNAME:My jobs · Wasatch Valley Mechanical"));
check("BEGIN and END VEVENT pair up", lines.filter((l) => l === "BEGIN:VEVENT").length === lines.filter((l) => l === "END:VEVENT").length);

console.log("\nWhich jobs");
const uids = lines.filter((l) => l.startsWith("UID:")).map((l) => l.slice(4));
check("four events: two upcoming, one done this month, one with a bad end", events.length === 4, events.map((e) => e.uid));
check("a cancelled job is left out", !file.includes("JOB-CANCEL"));
check("an archived job is left out", !file.includes("JOB-ARCHIVE"));
check("a job in the trash is left out", !file.includes("JOB-TRASH"));
check("a job more than 30 days back is left out", !file.includes("JOB-OLD"));
check("a job more than 180 days ahead is left out", !file.includes("JOB-FAR"));
check("a completed job from last week stays (it happened)", file.includes("JOB-DONE"));
check("UID is job-<id>@altair-op.com", uids.includes("job-11111111-1111-4111-8111-111111111111@altair-op.com"));
check("UIDs are unique", new Set(uids).size === uids.length);
check("the same rows give the same UIDs and times on the next fetch", JSON.stringify(jobEvents.buildJobCalendarEvents(rows, { window, jobUrl: (id) => id, includeTechnician: false }).map((e) => [e.uid, e.start.toISOString(), e.end.toISOString()])) === JSON.stringify(events.map((e) => [e.uid, e.start.toISOString(), e.end.toISOString()])));

console.log("\nTimes");
check("start is the job's scheduled time, in UTC", lines.includes("DTSTART:20261201T150000Z"));
check("no end stored: one hour", lines.includes("DTEND:20261201T160000Z"));
check("a dispatch end after the start is used", lines.includes("DTSTART:20261202T160000Z") && lines.includes("DTEND:20261202T183000Z"));
check("a dispatch end before the start is ignored (one hour)", lines.includes("DTSTART:20261203T150000Z") && lines.includes("DTEND:20261203T160000Z"));
check("DTSTAMP on every event, in UTC", lines.filter((l) => l.startsWith("DTSTAMP:")).every((l) => l === "DTSTAMP:20261128T180000Z") && lines.filter((l) => l.startsWith("DTSTAMP:")).length === 4);
check("every DTSTART and DTEND is a UTC time", lines.filter((l) => /^DT(START|END)/.test(l)).every((l) => /^DT(START|END):\d{8}T\d{6}Z$/.test(l)));

console.log("\nWhat an event carries");
check("summary: job type, customer, job number (escaped)", lines.includes("SUMMARY:AC Not Cooling · Smith\\, Jane\\; Rental #2 · JOB-1042"), lines.filter((l) => l.startsWith("SUMMARY")));
check("location is the service address", lines.includes("LOCATION:3388 S 1300 E\\, Millcreek\\, UT 84106"));
check("description has a Google Maps link", file.replace(/\r\n /g, "").includes("Directions: https://www.google.com/maps/search/?api=1&query=3388%20S%201300%20E%2C%20Millcreek%2C%20UT%2084106"));
check("URL opens the job in Altair", lines.includes("URL:https://app.altair-op.com/work/11111111-1111-4111-8111-111111111111"));
for (const [label, needle] of [
  ["a note", "Gate code"],
  ["a job description", "compressor hums"],
  ["a price", "489"],
  ["a phone number", "555-0199"],
  ["an email", "bob@example.com"],
  ["a photo", "photo.jpg"],
]) {
  check(`never ${label}`, !file.includes(needle));
}
check("no technician line on a My jobs link", !file.includes("Technician:"));
{
  const all = jobEvents.buildJobCalendarEvents([baseRow, { ...baseRow, id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", assigned_technician: null }], { window, jobUrl: (id) => id, includeTechnician: true });
  check("an All jobs link names the technician, or says not assigned", all[0].description.includes("Technician: Luis Ortega") && all[1].description.includes("Technician: not assigned yet"));
}

/* ------------------------------------------------------------------ */
console.log("\nChoices and addresses");
const { normalizeCalendarFeedChoice, parseCalendarFeedTokenParam, buildCalendarFeedLinkView } = feedTypes;
check("a known scope is kept", JSON.stringify(normalizeCalendarFeedChoice({ scope: "all", technicianId: "x" })) === JSON.stringify({ scope: "all", technicianId: null }));
check("an unknown scope is refused", normalizeCalendarFeedChoice({ scope: "everything" }) === null && normalizeCalendarFeedChoice(null) === null && normalizeCalendarFeedChoice("mine") === null);
check("one technician needs a real id", normalizeCalendarFeedChoice({ scope: "technician" }) === null && normalizeCalendarFeedChoice({ scope: "technician", technicianId: "1; drop" }) === null);
check("one technician with an id is kept (lower case)", normalizeCalendarFeedChoice({ scope: "technician", technicianId: "20C6A9F0-AB55-46E1-BB6D-28C75778BB4F" })?.technicianId === "20c6a9f0-ab55-46e1-bb6d-28c75778bb4f");
const token = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_abcde";
check("a token is 43 base64url characters", token.length === 43 && parseCalendarFeedTokenParam(token) === token && parseCalendarFeedTokenParam(`${token}.ics`) === token);
check("anything else is not a token", [null, "", "short.ics", `${token}x`, `${token.slice(0, 42)}/`, "../../etc/passwd"].every((value) => parseCalendarFeedTokenParam(value) === null));
{
  const view = buildCalendarFeedLinkView("https://app.altair-op.com/", token, { scope: "mine", technicianId: null });
  check("the link ends in .ics", view.feedUrl === `https://app.altair-op.com/api/calendar/${token}.ics`);
  check("the Apple link is webcal://", view.webcalUrl === `webcal://app.altair-op.com/api/calendar/${token}.ics`);
  check("the Google link is calendar.google.com/calendar/render?cid=<webcal, encoded>", view.googleUrl === `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(view.webcalUrl)}`);
}
check("the refresh note is the owner-approved sentence", feedTypes.CALENDAR_FEED_REFRESH_NOTE === "Google Calendar checks this link every 12 to 24 hours, so a change can take that long to show there. Apple and Outlook check more often. To add it to Google Calendar, do it once on a computer; it then shows on your phone.");

console.log("\nWho may choose what (the same rule the route applies on every fetch)");
const scopeFor = (role) => access.getCalendarFeedScopeAccess({ permissions: roles.buildCompanyPermissionMap(role) });
const expected = {
  owner: { mine: true, all: true, technician: true },
  admin: { mine: true, all: true, technician: true },
  dispatcher: { mine: true, all: true, technician: true },
  office_staff: { mine: false, all: true, technician: false },
  technician: { mine: true, all: false, technician: false },
  subcontractor: { mine: true, all: false, technician: false },
  customer: { mine: false, all: false, technician: false },
};
for (const [role, want] of Object.entries(expected)) {
  check(`${role}: ${Object.entries(want).filter(([, v]) => v).map(([k]) => k).join(", ") || "nothing"}`, JSON.stringify(scopeFor(role)) === JSON.stringify(want), scopeFor(role));
}

/* ------------------------------------------------------------------ */
console.log("\nThe public route and the wall");
const route = read("app/api/calendar/[token]/route.ts");
const feeds = read("lib/calendar/feeds.ts");
const actions = read("app/actions/calendar-feed.ts");
const middleware = read("lib/supabase/middleware.ts");
const get = route.slice(route.indexOf("export async function GET"));
check("the token shape is checked first, then the rate limit, then the lookup", get.indexOf("parseCalendarFeedTokenParam(") < get.indexOf("enforcePublicRateLimit(") && get.indexOf("enforcePublicRateLimit(") < get.indexOf("resolveCalendarFeedForToken("));
check("jobs are read only after a live link was found", get.indexOf("if (!feed) return NOT_FOUND();") > -1 && get.indexOf("if (!feed) return NOT_FOUND();") < get.indexOf("listCalendarFeedJobs("));
check("the response is text/calendar, cached privately for 5 minutes", /"Content-Type": "text\/calendar; charset=utf-8"/.test(route) && /"Cache-Control": "private, max-age=300"/.test(route));
check("the 404 says nothing about why", /new Response\("Not found", \{\s*status: 404/.test(route));
check("the route and the feed module never log a token", !/console\.[a-z]+\([^)]*token/i.test(route) && !/console\.[a-z]+\([^)]*\btoken\b(?!_)/i.test(feeds.replace(/token lookup failed/g, "")));
check("only GET is exported (read only)", !/export async function (POST|PUT|PATCH|DELETE)/.test(route));
check("the lookup is by hash and skips reset links", /\.eq\("token_hash", hashCalendarFeedToken\(token\)\)\s*\.is\("revoked_at", null\)/.test(feeds));
check("the owner must still be an active member, and their role must still allow the scope", /\.from\("company_memberships"\)[\s\S]{0,200}?\.eq\("status", "active"\)/.test(feeds) && /isCalendarFeedScopeAllowed\(access, feed\.scope\)/.test(feeds));
check("the jobs query is pinned to the link's company and leaves out cancelled, archived and trashed jobs", /\.eq\("company_id", feed\.companyId\)\s*\.neq\("status", "cancelled"\)\s*\.is\("archived_at", null\)\s*\.is\("deleted_at", null\)/.test(feeds));
{
  const select = feeds.slice(feeds.indexOf("const JOB_COLUMNS"), feeds.indexOf("`;", feeds.indexOf("const JOB_COLUMNS")));
  check("the jobs query selects no price, note, phone, email or photo column", !/notes|description|phone|email|total|price|amount|photo|attachment/i.test(select), select);
}
check('the actions file is "use server" and checks the scope before writing', /^"use server";/.test(actions) && actions.indexOf("isCalendarFeedScopeAllowed(") < actions.indexOf("saveCalendarFeedChoice(auth"));
check("the actions use the signed-in company and user, never ids from the browser", /companyId: context\.company\.id, userId: context\.user\.id/.test(actions) && !/input\.(companyId|userId)/.test(actions));
check("one technician's jobs must be someone on the roster", /listTechnicians\(context\.company\.id, context\)/.test(actions));
check("the middleware opens /api/calendar/<one segment> and nothing deeper", /function isCalendarFeedRoute[\s\S]*?!rest\.includes\("\/"\)/.test(middleware) && /function isPublicRoute[\s\S]*?isCalendarFeedRoute\(pathname\)/.test(middleware));

console.log("\nThe card says what it does");
const card = read("shared/components/calendar/CalendarFeedCard.tsx");
check("the card shows the refresh note", /CALENDAR_FEED_REFRESH_NOTE/.test(card));
check("the card never promises instant or two-way sync", !/\b(instant|instantly|real[- ]time|two-way|live sync|syncs)\b/i.test(card.replace(/\/\*[\s\S]*?\*\//g, "")));
check('never "Altair OS" in the card', !/Altair OS\b/.test(card));
check("Reset asks first", /confirmReset \?/.test(card) && /Yes, reset it/.test(card));

console.log(`\n${passed}/${passed + failed} checks passed`);
process.exit(failed === 0 ? 0 : 1);
