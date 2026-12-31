/**
 * Static safety checks over the integration/publishing migrations (179+).
 *
 * ============ WHY A SECOND MIGRATION VERIFIER ============
 * `scripts/verify-marketing-migrations.mjs` carries a HARDCODED map of
 * migrations 141-145 and cannot see anything newer — its own header records
 * that stale checks in it once masked every later verifier for weeks. Rather
 * than widen a map that has already failed that way, this file DISCOVERS
 * every migration at or above FIRST_CHECKED, the pattern
 * `verify-migration-columns.mjs` and `verify-function-grants.mjs` use. A new
 * migration is covered the moment it lands, with nobody remembering to
 * register it.
 *
 * Purely textual: it reads SQL from disk and asserts invariants. No database
 * connection, no credentials, no network.
 *
 * Run: node scripts/verify-integration-migrations.mjs
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const MIGRATIONS_DIR = "supabase/migrations";
const FIRST_CHECKED = 179;

let failures = 0;
let checks = 0;
function check(name, condition, detail) {
  checks += 1;
  if (condition) console.log(`  PASS  ${name}`);
  else {
    failures += 1;
    console.error(`  FAIL  ${name}`, detail ?? "");
  }
}

/** Comments stripped and lowercased, so prose can never satisfy a check. */
function readSql(file) {
  return readFileSync(join(MIGRATIONS_DIR, file), "utf8")
    .replace(/--[^\n]*/g, "")
    .toLowerCase();
}

const files = readdirSync(MIGRATIONS_DIR)
  .filter((f) => f.endsWith(".sql"))
  .filter((f) => {
    const n = Number.parseInt(f.slice(0, 3), 10);
    return Number.isInteger(n) && n >= FIRST_CHECKED;
  })
  .sort();

console.log(
  `\nDiscovered ${files.length} migration(s) at or above ${FIRST_CHECKED}`,
);
check("at least one integration migration exists to check", files.length > 0);

/* ------------------------------------------------------------ destructive */

// The whole set, every time. A destructive statement in a migration that
// runs against production is unrecoverable, so this is checked first and
// checked for all files rather than only the ones a map remembered.
const DESTRUCTIVE = [
  /\bdrop\s+table\b/,
  /\bdrop\s+schema\b/,
  /\btruncate\b/,
  /\bdelete\s+from\b/,
  /\bdrop\s+database\b/,
  /\bdrop\s+column\b/,
  /\bdrop\s+type\b/,
];

/**
 * Retention sweeps whose DELETE lives inside a function body. Applying the
 * migration only defines the function; nothing is deleted until the cron
 * calls it. The body is lifted out before the destructive check (so a
 * top-level DELETE in the same file still fails), and the lifted DELETE must
 * be scoped by a WHERE and bounded by a LIMIT.
 */
const REVIEWED_SWEEP_FUNCTIONS = new Map([
  ["203_web_analytics_retention_sweep.sql", "sweep_web_analytics_events"],
]);

console.log("\nNo destructive statements");
for (const file of files) {
  let sql = readSql(file);
  const sweepFn = REVIEWED_SWEEP_FUNCTIONS.get(file);
  if (sweepFn) {
    const body = sql.match(
      new RegExp(
        `create\\s+or\\s+replace\\s+function\\s+public\\.${sweepFn}\\([\\s\\S]*?as\\s+\\$function\\$([\\s\\S]*?)\\$function\\$;`,
      ),
    );
    const deletes = body ? [...body[1].matchAll(/\bdelete\s+from\b[\s\S]*?;/g)] : [];
    check(
      `${file}: the reviewed sweep's deletes are scoped and batched`,
      deletes.length > 0 &&
        /\blimit\s+p_batch_size\b/.test(body[1]) &&
        deletes.every(([statement]) => /\bwhere\b/.test(statement)),
    );
    if (body) sql = sql.replace(body[0], "");
  }
  const hit = DESTRUCTIVE.find((re) => re.test(sql));
  check(`${file} contains no destructive statement`, !hit, hit?.source);
}

/* ------------------------------------------------------------ idempotency */

console.log("\nIdempotent DDL");
for (const file of files) {
  const sql = readSql(file);

  const creates = [
    ...sql.matchAll(/create\s+(table|index|unique index)\s+([^\s(]+)/g),
  ];
  const unguarded = creates.filter(
    (m) => !/if\s+not\s+exists/.test(m[0]) && m[2] !== "if",
  );
  check(
    `${file} guards every create with 'if not exists'`,
    unguarded.length === 0,
    unguarded.map((m) => m[0]),
  );

  // A bare `create policy` re-run fails. The repo's idiom is an explicit
  // drop immediately before, or a pg_policies existence guard.
  const policies = [...sql.matchAll(/create\s+policy\s+"([^"]+)"/g)].map(
    (m) => m[1],
  );
  const unguardedPolicies = policies.filter(
    (name) =>
      !sql.includes(`drop policy if exists "${name}"`) &&
      !/pg_policies/.test(sql),
  );
  check(
    `${file} makes every policy re-runnable`,
    unguardedPolicies.length === 0,
    unguardedPolicies,
  );

  const constraints = [...sql.matchAll(/add\s+constraint\s+([a-z0-9_]+)/g)].map(
    (m) => m[1],
  );
  const unguardedConstraints = constraints.filter(
    (name) =>
      !sql.includes(`drop constraint if exists ${name}`) &&
      !/pg_constraint/.test(sql),
  );
  check(
    `${file} makes every constraint re-runnable`,
    unguardedConstraints.length === 0,
    unguardedConstraints,
  );
}

/* ------------------------------------------------ enum-only files stay alone */

// `alter type ... add value` cannot share a transaction with a statement that
// USES the label. This fails at APPLY time, not review time — which is why
// 146 split itself and why 179/180 are separate files.
console.log("\nEnum migrations stay alone");
for (const file of files) {
  const sql = readSql(file);
  if (!/alter\s+type\s+public\.\w+\s+add\s+value/.test(sql)) continue;

  const statements = sql
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
  const nonEnum = statements.filter(
    (s) => !/^alter\s+type\s+public\.\w+\s+add\s+value/.test(s),
  );
  check(
    `${file} contains ONLY 'alter type ... add value' statements`,
    nonEnum.length === 0,
    nonEnum.map((s) => s.slice(0, 60)),
  );
}

/* --------------------------------------------------- tenancy, RLS, grants */

/**
 * Tables that are deliberately readable by anonymous visitors.
 *
 * Exactly one, and it is the public website. Adding to this set is a decision
 * to put a table on the internet, and belongs in the migration that does it
 * rather than here.
 */
const ANON_READABLE_TABLES = new Set(["marketing_site_pages"]);

/**
 * ============ PLATFORM-ONLY TABLES ============
 * Rows that belong to no company: anonymous website traffic has no tenant.
 * The tenant shape (company_id + an authenticated SELECT narrowed by
 * company) cannot apply, so these are held to a STRICTER shape instead:
 * nothing at all for anon or authenticated, service_role only, RLS on with
 * no policy. They are read only by Platform pages through the service role
 * after the app has authorised a platform admin. Named, not inferred.
 */
const PLATFORM_ONLY_TABLES = new Set([
  "web_analytics_events",
  // Migration 206: hashed browser ids the owner marked as internal. Same
  // shape as the events they filter: no tenant, service role only.
  "web_analytics_internal_visitors",
  // Migration 209: people who opted in to hear about new free tools. A
  // platform mailing list, not tenant data: no company, service role only.
  "resource_email_subscribers",
  // Migration 210: the public contractor directory. Listings belong to no
  // workspace (a lister has no account), one column is private, and public
  // pages read only through the directory_* functions: service role only.
  "directory_listings",
  "directory_listing_reports",
  // Migration 228: sign-up offers (the founding offer). One row per offer,
  // belonging to no company. Read only by the two SECURITY DEFINER functions
  // in the same migration (the bootstrap, and the status the public pages
  // show), never directly by a visitor or a signed-in user: service role only.
  "signup_offers",
  // Migration 213: applications to the affiliate program. An applicant has
  // no account and no workspace, and every column is private: service role
  // only, read by the Platform review page after a platform admin check.
  "affiliate_applications",
  // Migration 214: directory listing owners' numbers (counts per listing per
  // day, no visitor data) and which months were emailed. They hang off
  // directory_listings, which has no workspace: service role only.
  "directory_listing_daily_stats",
  "directory_stats_emails",
  // Migration 216: quote and sub-work requests sent to a listing. The sender
  // has no account and every column is private contact data; a copy may
  // become a lead in the listing's workspace, written by the service role.
  "directory_quote_requests",
  // Migration 225: Company costs. What it costs to run the platform itself
  // (hosting, AI, software...). No workspace owns a row and no customer may
  // read one: service role only, after the platform admin check.
  "platform_cost_bills",
  "platform_costs",
  // Migration 234: the tool store. The Amazon tracking ID, which tools are
  // hidden, and the shop links. No workspace owns a row; the public page is
  // built from them on the server, so no session reads one.
  "platform_store_settings",
  "platform_store_listings",
  "platform_store_links",
]);

/**
 * ============ SECRET TABLES ============
 * Company-scoped rows that hold encrypted keys. They carry company_id with a
 * cascading foreign key like any tenant table, but NOBODY reads them with a
 * session: they get the platform-only shape (RLS on, no policy, nothing
 * granted to anon or authenticated, service_role only) instead of the tenant
 * one. Named, not inferred.
 */
const SECRET_TENANT_TABLES = new Set([
  "accounting_connection_secrets",
  // Migration 223: private calendar links. Each row holds a link's token (as
  // a hash and as ciphertext), so nobody reads it with a session either.
  "calendar_feed_tokens",
  // Migration 226: Google Calendar instant sync. The secrets hold Google
  // keys; the other three (a person's connection, which job is which event,
  // the queue) hold no key but are only ever read and written by
  // lib/google-calendar/ through the service role after an application
  // check, so they get the same strict shape rather than a session policy
  // nothing uses.
  "google_calendar_connection_secrets",
  "google_calendar_connections",
  "google_calendar_events",
  "google_calendar_sync_queue",
  // Migration 232: Website Form. One row per company holding its public form
  // key; read and written only by lib/website-forms/forms.ts through the
  // service role after an application check (the owner's Server Actions, or
  // the public route that found the row by its key).
  "website_forms",
]);

console.log("\nTenancy, RLS and grants on every new table");
for (const file of files) {
  const sql = readSql(file);
  const tables = [
    ...sql.matchAll(
      /create\s+table\s+if\s+not\s+exists\s+public\.([a-z0-9_]+)/g,
    ),
  ].map((m) => m[1]);

  for (const table of tables) {
    const body =
      sql.split(`create table if not exists public.${table}`)[1] ?? "";
    const definition = body.slice(0, body.indexOf(");") + 2);
    if (SECRET_TENANT_TABLES.has(table)) {
      check(
        `${table}: is company-scoped with a cascading FK`,
        /company_id\s+uuid\s+not\s+null\s+references\s+public\.companies\s*\(\s*id\s*\)\s+on\s+delete\s+cascade/.test(
          definition,
        ),
      );
    }
    if (PLATFORM_ONLY_TABLES.has(table) || SECRET_TENANT_TABLES.has(table)) {
      check(
        `${table}: enables row level security`,
        new RegExp(
          `alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security`,
        ).test(sql),
      );
      for (const role of ["public", "anon", "authenticated"]) {
        check(
          `${table}: revokes everything from ${role}`,
          new RegExp(
            `revoke\\s+all\\s+on\\s+table\\s+public\\.${table}\\s+from\\s+${role}`,
          ).test(sql),
        );
      }
      check(
        `${table}: grants nothing to anon or authenticated`,
        !new RegExp(
          `grant\\s+[^;]*on\\s+table\\s+public\\.${table}\\s+to\\s+[^;]*(anon|authenticated)`,
        ).test(sql),
      );
      check(
        `${table}: grants all to service_role`,
        new RegExp(
          `grant\\s+all\\s+on\\s+table\\s+public\\.${table}\\s+to\\s+service_role`,
        ).test(sql),
      );
      check(
        `${table}: has no policy (service role only)`,
        // A policy names a command ("for select"); a trigger says "for each
        // row" on the same table and is not a policy.
        !new RegExp(
          `create\\s+policy[^;]*on\\s+public\\.${table}\\b|on\\s+public\\.${table}\\s+for\\s+(select|insert|update|delete|all)\\b`,
        ).test(sql),
      );
      continue;
    }

    check(
      `${table}: is company-scoped with a cascading FK`,
      /company_id\s+uuid\s+not\s+null\s+references\s+public\.companies\s*\(\s*id\s*\)\s+on\s+delete\s+cascade/.test(
        definition,
      ),
    );
    check(
      `${table}: enables row level security`,
      new RegExp(
        `alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security`,
      ).test(sql),
    );
    // RLS narrows an existing privilege; it does not create one. A SELECT
    // policy without a table-level GRANT is silently inert — the trap
    // migration 143 documents at length.
    check(
      `${table}: grants select to authenticated (RLS narrows, it does not grant)`,
      new RegExp(
        `grant\\s+select\\s+on\\s+table\\s+public\\.${table}\\s+to\\s+authenticated`,
      ).test(sql),
    );
    check(
      `${table}: revokes writes from authenticated`,
      new RegExp(
        `revoke\\s+insert,\\s*update,\\s*delete\\s+on\\s+table\\s+public\\.${table}\\s+from\\s+authenticated`,
      ).test(sql),
    );
    // ============ THE ONE TABLE ANON MAY READ ============
    // Every other table here holds credentials, ledgers or unreleased copy,
    // and `revoke all from anon` is right for all of them. A PUBLIC WEBSITE
    // is the exception by definition: a page no anonymous visitor can read
    // is not published.
    //
    // The exception is named rather than inferred, so adding a second
    // anon-readable table is a deliberate edit here and not a side effect of
    // how someone wrote their grants. And it is not a hole: the assertions
    // below are STRICTER than the blanket revoke they replace — anon must be
    // granted SELECT only, must be denied every write, and the row-level
    // policy must narrow that read to published rows.
    if (ANON_READABLE_TABLES.has(table)) {
      check(
        `${table}: anon may select (a public page must be readable)`,
        new RegExp(
          `grant\\s+select\\s+on\\s+table\\s+public\\.${table}\\s+to\\s+anon`,
        ).test(sql),
      );
      check(
        `${table}: anon is granted NOTHING but select`,
        !new RegExp(
          `grant\\s+(all|insert|update|delete)[^;]*\\s+to\\s+[^;]*anon`,
        ).test(sql),
      );
      check(
        `${table}: anon writes are revoked explicitly`,
        new RegExp(
          `revoke\\s+insert,\\s*update,\\s*delete\\s+on\\s+table\\s+public\\.${table}\\s+from\\s+anon`,
        ).test(sql),
      );
      check(
        `${table}: the anon policy narrows to published rows only`,
        /to\s+anon[^;]*using\s*\(\s*page_state\s*=\s*'published'\s*\)/s.test(
          sql,
        ),
      );
    } else {
      check(
        `${table}: revokes everything from anon`,
        new RegExp(
          `revoke\\s+all\\s+on\\s+table\\s+public\\.${table}\\s+from\\s+anon`,
        ).test(sql),
      );
    }
    check(
      `${table}: grants all to service_role`,
      new RegExp(
        `grant\\s+all\\s+on\\s+table\\s+public\\.${table}\\s+to\\s+service_role`,
      ).test(sql),
    );
    check(
      `${table}: has at least one row level security policy`,
      new RegExp(`on\\s+public\\.${table}\\s+for\\s+select`).test(sql),
    );
  }
}

/* ---------------------------------------------------------- new functions */

// verify-function-grants.mjs auto-discovers from migration 1 and requires a
// pinned search_path with pg_temp LAST plus explicit grants. Rather than
// duplicate that logic, assert the simpler invariant these migrations were
// designed around: they introduce no new function at all.
console.log(
  "\nNo new database functions (keeps verify-function-grants' contract simple)",
);
/**
 * Migrations in this range that define functions ON PURPOSE.
 *
 * 199 is the launch-safety hardening from the 2026-10-18 audit: it has to
 * redefine accept_network_help_offer (H1, the missing caller check) and
 * can_access_platform_admin (M7), and adds the one helper both need. Those
 * three are held to verify-function-grants' rules (pinned search_path with
 * pg_temp last, explicit revoke/grant). Naming the file here keeps the
 * invariant strict for everything else in the range.
 */
const MIGRATIONS_WITH_REVIEWED_FUNCTIONS = new Map([
  [
    "199_launch_safety_hardening.sql",
    new Set([
      "current_user_email_is_confirmed",
      "accept_network_help_offer",
      "can_access_platform_admin",
    ]),
  ],
  // 200 is the card-free trial: it redefines the bootstrap so a new company
  // starts trialing, and is held to the same function-grant rules.
  [
    "200_card_free_trial_bootstrap.sql",
    new Set(["bootstrap_company_for_new_user"]),
  ],
  // 201 is one trial per inbox: it redefines the bootstrap again so a second
  // company for an already-used inbox starts without a trial, and adds the
  // email normalizer that decision uses.
  [
    "201_one_trial_per_email.sql",
    new Set(["normalize_trial_email", "bootstrap_company_for_new_user"]),
  ],
  // 202 is first-party web analytics: one read-only aggregation over
  // web_analytics_events, security invoker, executable by service_role only.
  [
    "202_first_party_web_analytics.sql",
    new Set(["platform_web_analytics_summary"]),
  ],
  // 203 is the analytics retention sweep: one batched delete over
  // web_analytics_events, security invoker, executable by service_role only.
  [
    "203_web_analytics_retention_sweep.sql",
    new Set(["sweep_web_analytics_events"]),
  ],
  // 206 is the owner-browser exclusion: it redefines the 202 summary so the
  // marked browsers leave every figure, and is held to the same grant rules.
  [
    "206_web_analytics_internal_visitors.sql",
    new Set(["platform_web_analytics_summary"]),
  ],
  // 207 lets the office record a payment collected on site on a draft
  // invoice: it redefines the 101 recorder so only the manual path accepts a
  // draft; the Stripe path and every grant are unchanged.
  [
    "207_record_payment_on_draft_invoice.sql",
    new Set(["record_invoice_payment_atomic"]),
  ],
  // 208 tolerates caller clock skew when closing a time entry: it redefines
  // the 123 closer to clamp a slightly-future end to now(); grants unchanged.
  [
    "208_time_entry_close_clock_skew.sql",
    new Set(["close_time_entry"]),
  ],
  // 209 adds engagement events to web analytics: one read-only aggregation
  // over web_analytics_events, security invoker, executable by service_role
  // only, with the owner's browsers excluded exactly as the 206 summary does.
  [
    "209_site_engagement_events_and_resource_subscribers.sql",
    new Set(["platform_web_analytics_engagement"]),
  ],
  // 210 adds the public directory's only read path: three read-only
  // functions that return the public columns of PUBLISHED listings, security
  // invoker, executable by service_role only.
  [
    "210_public_contractor_directory.sql",
    new Set(["directory_search_listings", "directory_public_listing", "directory_published_paths"]),
  ],
  // 211 replaces two of those functions with versions that add one key,
  // is_member (a yes/no), and list members first. Still read-only, security
  // invoker, service_role only; the linked workspace id is never returned.
  [
    "211_directory_listing_claims.sql",
    new Set(["directory_search_listings", "directory_public_listing"]),
  ],
  // 214 replaces the same two with versions that add the optional details,
  // approved image paths and an awaiting-owner yes/no; adds directory_facets
  // (counts of published listings by state, city and trade; no names or
  // ids) and directory_record_listing_event (adds one to a published
  // listing's daily count; counts only). All security invoker, service_role
  // only; scripts/verify-directory.mjs holds each to its rules.
  [
    "214_directory_rich_listings_and_stats.sql",
    new Set(["directory_search_listings", "directory_public_listing", "directory_facets", "directory_record_listing_event"]),
  ],
  // 217 replaces the two read-only web analytics aggregations (206 summary,
  // 209 engagement) with versions that count visible time, engaged visits,
  // returning visitors from visit history and days in the owner's time zone,
  // and adds web_analytics_is_site_path (immutable: is a path a page of the
  // public website). All security invoker, service_role only;
  // scripts/verify-platform-analytics.mjs holds them to their rules.
  [
    "217_web_analytics_accuracy.sql",
    new Set(["platform_web_analytics_summary", "platform_web_analytics_engagement", "web_analytics_is_site_path"]),
  ],
  // 227 replaces the same two aggregations with versions that leave out
  // automated browsers, and adds web_analytics_left_out (which browsers are
  // left out: the owner's marked ones, automated marked ones, and pairs of
  // never-seen browsers opening the same page within 2 seconds). All
  // read-only, security invoker, service_role only.
  [
    "227_web_analytics_honest_counts.sql",
    new Set(["platform_web_analytics_summary", "platform_web_analytics_engagement", "web_analytics_left_out"]),
  ],
  // 228 is the founding offer: it redefines the bootstrap a third time so a
  // new company gets the offer's months while a seat is left (the body is
  // 201's with that one branch added, built by copying it), and adds the
  // read-only status function the public pages show. Both are security
  // definer with a pinned search_path; the status function returns one row
  // of counts and dates and is the only one of the two granted to anon.
  [
    "228_founding_offer.sql",
    new Set(["bootstrap_company_for_new_user", "signup_offer_status"]),
  ],
  // 220 gives the 170 per-day series a fourth argument, the time zone a
  // timestamp is turned into a calendar day in (default 'UTC', so a
  // three-argument call is unchanged). Still security definer with the same
  // membership and permission checks and the same grants;
  // scripts/verify-company-timezone.mjs proves the body is 170's with only
  // the zone swapped in.
  [
    "220_company_timezone_choice.sql",
    new Set(["get_company_report_daily_series"]),
  ],
  // 221 does the same for the 169 reports summary: a ninth argument, the
  // time zone (default 'UTC', so an eight-argument call is unchanged), so
  // the Reports page's figures count the same days as its charts. Still
  // security definer with the same membership and permission checks and the
  // same grants; scripts/verify-company-timezone.mjs proves the body is
  // 169's with only the zone swapped in.
  [
    "221_reports_summary_time_zone.sql",
    new Set(["get_company_reports_summary"]),
  ],
  // 222 adds one trigger function, accounting_enqueue_on_change: security
  // definer with a pinned search_path, EXECUTE revoked from public, anon and
  // authenticated (a trigger needs none). It only queues a row in
  // accounting_sync_records for a company with an active connection; it
  // sends nothing and reads no secret. scripts/verify-quickbooks.mjs holds
  // it to those rules.
  [
    "222_quickbooks_online_connection.sql",
    new Set(["accounting_enqueue_on_change"]),
  ],
  // 226 adds one trigger function, google_calendar_enqueue_on_change: the
  // 222 shape (security definer, pinned search_path with pg_temp last,
  // EXECUTE revoked from public, anon and authenticated). It only queues a
  // job in google_calendar_sync_queue for a company's active Google Calendar
  // connections; it calls nothing outside the database and reads no secret.
  // scripts/verify-google-calendar.mjs holds it to those rules.
  [
    "226_google_calendar_sync.sql",
    new Set(["google_calendar_enqueue_on_change"]),
  ],
  // 229 redefines document_number_base (migration 148) so a new company's
  // first job, estimate, invoice and expense are numbered 1001. Same
  // signature, immutable SQL, pinned search_path with pg_temp last, and it
  // restates the migration 149 grants: not executable by public, anon or
  // authenticated. scripts/verify-document-numbering.mjs holds it to that.
  [
    "229_document_numbers_start_at_1001.sql",
    new Set(["document_number_base"]),
  ],
  // 235 redefines web_analytics_left_out (migration 227) so the website figures
  // finish in time. Same signature and rows, stable SQL, pinned search_path with
  // pg_temp last, and it restates 227's grants: service_role only.
  [
    "235_web_analytics_left_out_speed.sql",
    new Set(["web_analytics_left_out"]),
  ],
]);

for (const file of files) {
  const sql = readSql(file);
  const reviewed = MIGRATIONS_WITH_REVIEWED_FUNCTIONS.get(file) ?? new Set();
  const fns = [
    ...sql.matchAll(
      /create\s+(?:or\s+replace\s+)?function\s+public\.([a-z0-9_]+)/g,
    ),
  ]
    .map((m) => m[1])
    .filter((name) => !reviewed.has(name));
  check(
    `${file} introduces no new public function${reviewed.size ? " beyond the reviewed set" : ""}`,
    fns.length === 0,
    fns,
  );
}

/* ------------------------------------------------------- data-write safety */

// A migration that writes rows runs against production data. Any UPDATE must
// be scoped by a WHERE clause; an unscoped one rewrites every tenant's rows.
console.log("\nData writes are scoped");
for (const file of files) {
  const sql = readSql(file);
  const updates = [
    ...sql.matchAll(/update\s+public\.[a-z0-9_]+[\s\S]*?(?=;)/g),
  ];
  for (const [statement] of updates) {
    check(
      `${file}: every update is scoped by a where clause`,
      /\bwhere\b/.test(statement),
      statement.slice(0, 80),
    );
  }
}

/* -------------------------------------------- the 181 capability backfill */

// 181 promotes publish_capability to 'direct' on live production rows. That
// is only defensible if it records EVIDENCE rather than an assumption: a
// connection that merely holds a token has not demonstrated it can publish,
// and marking it 'direct' would be exactly the "connected when it isn't"
// failure the whole capability model exists to prevent.
const BACKFILL = "181_integration_connection_model.sql";
if (files.includes(BACKFILL)) {
  const sql = readSql(BACKFILL);
  const statement =
    sql.match(
      /update\s+public\.marketing_connected_accounts[\s\S]*?(?=;)/,
    )?.[0] ?? "";

  console.log("\nThe 181 capability backfill is evidence-scoped");
  check(
    "promotes only rows that currently hold a credential",
    /exists\s*\([\s\S]*?marketing_connected_account_secrets[\s\S]*?\)/.test(
      statement,
    ),
  );
  check(
    "promotes only rows with a COMPLETED external publish on record",
    /exists\s*\([\s\S]*?marketing_channel_deliveries[\s\S]*?delivery_state\s*=\s*'posted'[\s\S]*?\)/.test(
      statement,
    ),
  );
  check(
    "requires a provider-issued post id, not merely a local state",
    /provider_post_id\s+is\s+not\s+null/.test(statement),
  );
  check(
    "never demotes or overwrites an established capability",
    /publish_capability\s*=\s*'none'/.test(statement),
  );
  check(
    "matches the delivery to the same company, not just the account",
    /d\.company_id\s*=\s*a\.company_id/.test(statement),
  );
}

/* ------------------------------------------- bigserial sequence grants */

// ============ THE 42501 CLASS OF BUG, MADE UNSHIPPABLE ============
// `grant all on TABLE x to service_role` does NOT cover the sequence a
// `bigserial` column creates, and in this database the default privileges do
// not either. Migrations 142, 188 and 189 all shipped that way: every SELECT
// worked, every service-role INSERT failed with 42501 "permission denied for
// sequence", and mapDatabaseError rendered it as a permission error that sent
// the founder auditing authorization gates that were never involved (found
// live 2026-09-01; repaired by migration 190).
//
// This sweep covers EVERY migration, not just >= FIRST_CHECKED, because 142
// predates that horizon and carried the bug: any migration that creates a
// bigserial column on a table it grants to service_role must grant the
// backing sequence in the same file.
console.log("\nEvery service-role bigserial table grants its sequence");
{
  const allFiles = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  let bigserialTables = 0;
  for (const file of allFiles) {
    const sql = readSql(file);
    if (!/\bbigserial\b/.test(sql)) continue;

    for (const table of sql.matchAll(
      /create\s+table(?:\s+if\s+not\s+exists)?\s+public\.([a-z0-9_]+)\s*\(([\s\S]*?)\n\)/g,
    )) {
      const [, tableName, body] = table;
      const grantedToServiceRole = new RegExp(
        `grant\\s+[a-z, ]*on\\s+table\\s+public\\.${tableName}\\s+to\\s+service_role`,
      ).test(sql);
      for (const col of body.matchAll(/^\s*([a-z0-9_]+)\s+bigserial\b/gm)) {
        if (!grantedToServiceRole) continue;
        bigserialTables += 1;
        const sequence = `public.${tableName}_${col[1]}_seq`;
        check(
          `${file}: ${sequence} is granted to service_role`,
          new RegExp(
            `grant\\s+usage,\\s*select\\s+on\\s+sequence\\s+${sequence.replace(/\./g, "\\.")}\\s+to\\s+service_role`,
          ).test(sql),
        );
      }
    }
  }
  check(
    "the sweep found the known bigserial tables (not vacuous)",
    bigserialTables >= 3,
    bigserialTables,
  );
}

// Migration 190 must repair every already-applied environment: one grant per
// known queue sequence, and nothing else in it may be destructive (the
// destructive sweep above only covers >= 179 by number — 190 is included).
{
  const repair = readSql("190_agent_queue_sequence_grants.sql");
  for (const sequence of [
    "agent_marketing_decisions_seq_seq",
    "agent_chief_messages_seq_seq",
    "agent_work_requests_seq_seq",
  ]) {
    check(
      `190 repairs ${sequence}`,
      new RegExp(
        `grant\\s+usage,\\s*select\\s+on\\s+sequence\\s+public\\.${sequence}\\s+to\\s+service_role`,
      ).test(repair),
    );
  }
}

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures > 0) {
  console.error(`\n${failures} check(s) failed.`);
  process.exit(1);
}
