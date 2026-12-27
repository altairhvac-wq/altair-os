/**
 * Runs every static verifier, cross-platform.
 *
 * Chaining these with `&&` inside a package script works on both shells, but
 * the read-only variant needed an environment prefix to reach the typecheck
 * wrapper, and `VAR=value cmd` is POSIX-only. Sequencing in Node removes the
 * shell from the picture entirely — no `&&`, no prefixes, no quoting.
 *
 * Each verifier is spawned with the CURRENT Node binary, so there is no
 * dependency on PATH, on `.cmd` shims, or on npm's own script resolution.
 *
 * Every verifier here is offline and side-effect free: none opens a socket,
 * reads a credential, or writes to the repository. That is what makes it safe
 * to run anywhere, including a read-only checkout.
 *
 * Usage:
 *   node scripts/verify-all.mjs              # verifiers only
 *   node scripts/verify-all.mjs --readonly   # typecheck first, build info in temp
 */
import { spawnSync } from "node:child_process";

const readonly = process.argv.includes("--readonly");

const steps = [];

if (readonly) {
  steps.push({ name: "typecheck", script: "scripts/typecheck.mjs", args: ["--readonly"] });
}

steps.push(
  { name: "migrations", script: "scripts/verify-marketing-migrations.mjs" },
  { name: "delivery", script: "scripts/verify-marketing-delivery.mjs" },
  { name: "delivery-store", script: "scripts/verify-marketing-delivery-store.mjs" },
  { name: "media", script: "scripts/verify-marketing-media.mjs" },
  { name: "reel", script: "scripts/verify-marketing-reel.mjs" },
  { name: "reel-transport", script: "scripts/verify-marketing-reel-transport.mjs" },
  { name: "reel-identity", script: "scripts/verify-marketing-reel-identity.mjs" },
  { name: "publish-guard", script: "scripts/verify-marketing-publish-guard.mjs" },
  { name: "channels", script: "scripts/verify-marketing-channels.mjs" },
  { name: "agent-contract", script: "scripts/verify-agent-snapshot-contract.mjs" },
  { name: "workspace", script: "scripts/verify-marketing-workspace.mjs" },
  { name: "hq-queue", script: "scripts/verify-marketing-hq-queue.mjs" },
  { name: "capture-manifest", script: "scripts/verify-capture-manifest.mjs" },
);

/**
 * ==================== THE MONEY PATH ====================
 * These four were passing individually but sat outside the aggregate gate, so
 * nothing routinely ran them and a regression in payment recording, dispute
 * handling, card-failure persistence, or subscription entitlement could reach
 * production unchallenged. The launch audit called that out; they belong here.
 *
 * Two of them (disputes, payment-intent-failed) contain an OPTIONAL DB probe
 * that authenticates with the service-role key from .env.local and writes a
 * row. That must never happen from `verify:all`, which is documented above as
 * offline and side-effect free and may be run in a checkout pointed at
 * production. `ALTAIR_VERIFY_OFFLINE=1` (set below) keeps every pure-logic
 * assertion and skips only the DB probe. Run either script directly, without
 * that variable, to exercise the DB half against a scratch project.
 *
 * The document-numbering verifier is pure and needs no such flag.
 */
steps.push(
  { name: "document-numbering", script: "scripts/verify-document-numbering.mjs" },
  { name: "observability", script: "scripts/verify-observability.mjs" },
  { name: "perimeter", script: "scripts/verify-perimeter.mjs" },
  { name: "loadtest-harness", script: "scripts/verify-loadtest-harness.mjs" },
  { name: "dashboard-aggregates", script: "scripts/verify-dashboard-aggregates.mjs" },
  { name: "cron-sweep", script: "scripts/verify-cron-sweep.mjs" },
  { name: "phase4-controls", script: "scripts/verify-phase4-controls.mjs" },
  { name: "storage-matrix", script: "scripts/verify-storage-matrix.mjs" },
  { name: "postgrest-in-limits", script: "scripts/verify-postgrest-in-limits.mjs" },
  { name: "migration-columns", script: "scripts/verify-migration-columns.mjs" },
  { name: "function-grants", script: "scripts/verify-function-grants.mjs" },
  { name: "read-path-writes", script: "scripts/verify-read-path-writes.mjs" },
  { name: "error-boundaries", script: "scripts/verify-error-boundaries.mjs" },
  {
    name: "responsive-loading",
    script: "scripts/verify-responsive-loading-states.mjs",
  },
  { name: "pwa-offline", script: "scripts/verify-pwa-offline.mjs" },
  { name: "public-stylesheet", script: "scripts/verify-public-stylesheet.mjs" },
  {
    name: "key-rotation",
    script: "scripts/verify-key-rotation.mjs",
    // Imports the shipped crypto and env modules, so it needs the alias loader.
    typescript: true,
  },
  {
    name: "public-surface-limits",
    script: "scripts/verify-public-surface-limits.mjs",
  },
  { name: "bounded-reads", script: "scripts/verify-bounded-reads.mjs" },
  { name: "rls-count-cost", script: "scripts/verify-rls-count-cost.mjs" },
  {
    name: "shadow-report",
    script: "scripts/verify-shadow-report.mjs",
    typescript: true,
  },
  {
    name: "payment-reconciliation",
    script: "scripts/test-payment-reconciliation-classification.mjs",
  },
  { name: "charge-disputes", script: "scripts/verify-charge-dispute-handler.mjs" },
  {
    name: "payment-intent-failed",
    script: "scripts/verify-payment-intent-failed-handler.mjs",
  },
  { name: "saas-app-access", script: "scripts/test-saas-billing-app-access.mjs" },
  {
    name: "platform-analytics",
    script: "scripts/verify-platform-analytics.mjs",
    // Executes the shipped attribution and metric rules.
    typescript: true,
  },
  {
    name: "auth-captcha",
    script: "scripts/verify-auth-captcha.mjs",
    // Imports the shipped CSP builder and token helper.
    typescript: true,
  },
  {
    name: "saas-app-shell-gate",
    script: "scripts/verify-saas-app-access.mjs",
    // Runs the SHIPPED policy + gate (grace window, H7), not a copy.
    typescript: true,
  },
  // The free calculators, templates and library (pure modules + wiring).
  { name: "resource-center", script: "scripts/verify-resource-center.mjs" },
  // A company's business numbers (migration 218): the math is the public
  // calculators', code limits match the database's, owner/admin only.
  { name: "business-numbers", script: "scripts/verify-business-numbers.mjs" },
  // A company's time zone (migration 220): chosen is a column, not a zone
  // name; resolved once from the row; nothing moves before the migration.
  { name: "company-timezone", script: "scripts/verify-company-timezone.mjs" },
  // Settings > Integrations for every company: it never claims a connection,
  // a request is remembered, and the marketing channels stay platform-admin only.
  {
    name: "customer-integrations",
    script: "scripts/verify-customer-integrations.mjs",
  },
  // The public contractor directory: listing rules, migration 210, wiring.
  { name: "public-directory", script: "scripts/verify-directory.mjs" },
  // The pricing plan finder and the software pages' metadata (batch 3).
  {
    name: "pricing-calculator",
    script: "scripts/verify-pricing-calculator.mjs",
    // Runs the shipped calculator against the plan catalog.
    typescript: true,
  },
  { name: "measured-render-qa", script: "scripts/verify-measured-render-qa.mjs" },
  { name: "platform-specific-copy", script: "scripts/verify-platform-specific-copy.mjs" },
  {
    name: "publish-payload-limits",
    script: "scripts/verify-publish-payload-limits.mjs",
    // Imports the shipped body builder and summary bounder, so it needs
    // the alias loader — it tests the REAL functions, not a copy.
    typescript: true,
  },
);

/**
 * ============ THE PUBLISHING / INTEGRATION FOUNDATION ============
 * Appended at the END deliberately. This runner stops at the first failure,
 * so a new verifier inserted earlier would mask every step after it — and
 * these are the newest and least settled checks in the repo.
 *
 * All of them are static: they read source and SQL, stub every client, and
 * cannot open a socket or reach a provider.
 */
steps.push(
  { name: "integration-registry", script: "scripts/verify-integration-registry.mjs" },
  { name: "integration-migrations", script: "scripts/verify-integration-migrations.mjs" },
  { name: "integration-rows", script: "scripts/verify-integration-rows.mjs" },
  { name: "integration-credentials", script: "scripts/verify-integration-credentials.mjs" },
  { name: "publishing-package", script: "scripts/verify-publishing-package.mjs" },
  { name: "publish-job", script: "scripts/verify-publish-job-machine.mjs" },
  { name: "publish-gate", script: "scripts/verify-publish-gate.mjs" },
  { name: "media-multiformat", script: "scripts/verify-media-multiformat.mjs" },
  { name: "creative-assets", script: "scripts/verify-creative-assets.mjs" },
  { name: "youtube-connect", script: "scripts/verify-youtube-connect.mjs" },
  { name: "youtube-upload", script: "scripts/verify-youtube-upload.mjs" },
  { name: "site-publishing", script: "scripts/verify-site-publishing.mjs" },
  { name: "article-markdown", script: "scripts/verify-article-markdown.mjs" },
  { name: "site-menu", script: "scripts/verify-site-menu.mjs" },
  { name: "school", script: "scripts/verify-school.mjs" },
  { name: "app-search", script: "scripts/verify-app-search.mjs" },
  { name: "job-simple-steps", script: "scripts/verify-job-simple-steps.mjs" },
  // The switching imports (CSV/Excel price book and unpaid invoices) and /switch content.
  { name: "switch-imports", script: "scripts/verify-switch-imports.mjs" },
  { name: "marketing-command", script: "scripts/verify-marketing-command.mjs" },
  { name: "work-requests", script: "scripts/verify-work-requests.mjs" },
  // Behavioural, not static: the two above read these modules as text and
  // were green through a tenant-starvation outage. This one executes them.
  {
    name: "agent-queue-integrity",
    script: "scripts/verify-agent-queue-integrity.mjs",
  },
  { name: "agent-heartbeat", script: "scripts/verify-agent-heartbeat.mjs" },
  // The how-to library: every quoted button label is still on its screen,
  // every "take me there" link is a real page. Executes the shipped catalog.
  { name: "help-notes", script: "scripts/verify-help-notes.mjs", typescript: true },
  { name: "hvac-lab", script: "scripts/verify-hvac-lab.mjs", typescript: true },
  { name: "hvac-lab-ac", script: "scripts/verify-hvac-lab-ac.mjs", typescript: true },
  { name: "hvac-lab-hp", script: "scripts/verify-hvac-lab-hp.mjs", typescript: true },
  { name: "hvac-lab-ms", script: "scripts/verify-hvac-lab-ms.mjs", typescript: true },
  { name: "hvac-lab-gp", script: "scripts/verify-hvac-lab-gp.mjs", typescript: true },
  { name: "hvac-lab-bo", script: "scripts/verify-hvac-lab-bo.mjs", typescript: true },
  { name: "hvac-lab-rt", script: "scripts/verify-hvac-lab-rt.mjs", typescript: true },
  { name: "hvac-lab-analytics", script: "scripts/verify-hvac-lab-analytics.mjs", typescript: true },
  { name: "lab-app-host", script: "scripts/verify-lab-app-host.mjs", typescript: true },
  { name: "hvac-lab-wi", script: "scripts/verify-hvac-lab-wi.mjs", typescript: true },
  { name: "hvac-lab-ip", script: "scripts/verify-hvac-lab-ip.mjs", typescript: true },
  { name: "hvac-lab-ch", script: "scripts/verify-hvac-lab-ch.mjs", typescript: true },
  { name: "hvac-lab-ah", script: "scripts/verify-hvac-lab-ah.mjs", typescript: true },
  { name: "hvac-lab-kits", script: "scripts/verify-hvac-lab-kits.mjs", typescript: true },
  { name: "hvac-lab-game", script: "scripts/verify-hvac-lab-game.mjs", typescript: true },
  { name: "hvac-lab-player", script: "scripts/verify-hvac-lab-player.mjs", typescript: true },
  { name: "hvac-lab-room", script: "scripts/verify-hvac-lab-room.mjs", typescript: true },
  { name: "hvac-lab-shared-unit", script: "scripts/verify-hvac-lab-shared-unit.mjs", typescript: true },
  { name: "tool-store", script: "scripts/verify-tool-store.mjs", typescript: true },
  { name: "home-page", script: "scripts/verify-home-page.mjs", typescript: true },
  { name: "trial-wording", script: "scripts/verify-trial-wording.mjs", typescript: true },
  { name: "hvac-lab-lockout", script: "scripts/verify-hvac-lab-lockout.mjs", typescript: true },
  { name: "hvac-lab-class", script: "scripts/verify-hvac-lab-class.mjs", typescript: true },
  // Price the Call: the owners' pricing game, worked by hand, its price book file
  // read by the real import, and its wiring and "methods, not prices" rule.
  { name: "price-the-call", script: "scripts/verify-price-the-call.mjs", typescript: true },
  { name: "website-forms", script: "scripts/verify-website-forms.mjs", typescript: true },
  // "Delete lead" moves a lead to Recently deleted (restorable), permission-gated.
  { name: "lead-trash", script: "scripts/verify-lead-trash.mjs" },
  { name: "status-bar", script: "scripts/verify-status-bar.mjs" },
  // QuickBooks Online: the real sync engine against a practice QuickBooks that
  // enforces unique names, SyncTokens, its own sales tax and idempotency keys.
  { name: "quickbooks", script: "scripts/verify-quickbooks.mjs", typescript: true },
  // Google review requests: who is asked (no gating), the Google-only link,
  // the signed stop link, the email's words and both payment hooks.
  { name: "review-requests", script: "scripts/verify-review-requests.mjs", typescript: true },
  // Calendar links: the shipped iCalendar writer (CRLF, folding, escaping,
  // UTC), what an event may carry, and the public route's order of checks.
  { name: "calendar-feed", script: "scripts/verify-calendar-feed.mjs", typescript: true },
  { name: "google-calendar", script: "scripts/verify-google-calendar.mjs", typescript: true },
  // Company costs: repeating bills (month-end anchors, cancellation,
  // idempotent fill), totals, the formula-safe accountant CSV, amounts, and
  // the platform-admin gate on every action, the page and both routes.
  { name: "company-costs", script: "scripts/verify-company-costs.mjs", typescript: true },
);

const results = [];
let failed = false;

for (const step of steps) {
  const nodeArgs = step.typescript
    ? [
        // The shipped modules this step imports are TypeScript. Loading them
        // through the same alias loader the live verifiers use is what makes it
        // a test of the REAL classifier rather than a copy of it.
        "--experimental-strip-types",
        "--import",
        "./scripts/lib/ts-alias-loader-register.mjs",
      ]
    : [];

  const result = spawnSync(
    process.execPath,
    [...nodeArgs, step.script, ...(step.args ?? [])],
    {
      stdio: "inherit",
      env: { ...process.env, ALTAIR_VERIFY_OFFLINE: "1" },
    },
  );
  const status = result.error ? 1 : (result.status ?? 1);
  if (result.error) {
    console.error(`\n${step.name}: could not start — ${result.error.message}`);
  }
  results.push({ step: step.name, status });
  if (status !== 0) {
    failed = true;
    // Stop at the first failure: later verifiers reading the same files would
    // just repeat the same complaint at more length.
    break;
  }
}

console.log("\n=== verify-all ===");
for (const r of results) {
  console.log(`  ${r.status === 0 ? "PASS" : "FAIL"}  ${r.step}`);
}
const skipped = steps.length - results.length;
if (skipped > 0) console.log(`  (${skipped} not run — stopped at first failure)`);

process.exit(failed ? 1 : 0);
