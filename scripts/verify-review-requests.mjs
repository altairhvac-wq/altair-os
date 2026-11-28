/**
 * Google review requests after a paid invoice (migration 224).
 *
 * ===================== WHAT THIS HOLDS TOGETHER =====================
 *   1. THE LINK. Only an https link on Google's own hosts is saved; a
 *      look-alike host never reaches an email sent in the shop's name.
 *   2. THE RULE. Who is asked: switched on, invoice fully paid, an email on
 *      file, not opted out, not asked in the last 180 days, never twice for
 *      one invoice. Every skip reason is exercised.
 *   3. THE STOP LINK. Signed with a server secret, refused when changed, and
 *      never made without a secret.
 *   4. THE EMAIL. Has the review link and the stop link, and stays inside
 *      Google's review policy: no "were you happy?" gating and no reward.
 *   5. THE WIRING. Both payment paths ask only on the move to paid, after
 *      the response; the actions check the role or the signature first.
 *
 * Runs the shipped modules (not copies). Offline and side-effect free: no
 * database, no network, no email.
 *
 * Run: npm run verify:review-requests
 */
import { readFileSync } from "node:fs";

// The stop-link signer reads these at call time; set before anything runs.
process.env.PUBLIC_RATE_LIMIT_HASH_SECRET = "verify-review-requests-secret";
delete process.env.INTEGRATIONS_ENCRYPTION_KEY;
process.env.NEXT_PUBLIC_APP_URL = "https://app.example.test";

const rules = await import("@/shared/lib/review-requests");
const links = await import("@/lib/review-requests/links");
const content = await import("@/lib/email/review-request-content");

let passed = 0;
let failed = 0;
function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail === undefined ? "" : `\n        ${typeof detail === "string" ? detail : JSON.stringify(detail)}`}`);
  }
}
const read = (path) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const code = (path) => read(path).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/* ------------------------------------------------------------------ */
console.log("\nThe Google review link");
{
  const accept = [
    "https://g.page/r/CabcDEF123xyz/review",
    "https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4",
    "https://www.google.com/maps/place/Wasatch+Valley+Mechanical",
    "https://maps.google.com/?cid=1234567890",
    "https://maps.app.goo.gl/AbCdEf123",
    "https://goo.gl/maps/AbCdEf123",
    "https://business.google.com/reviews/l/0123456789",
    "https://google.com/search?q=shop",
    "  https://g.page/r/CabcDEF123xyz/review  ",
    "HTTPS://G.PAGE/r/CabcDEF123xyz/review",
  ];
  for (const url of accept) {
    const result = rules.validateGoogleReviewUrl(url);
    check(`accepts ${url.trim()}`, result.ok === true, result);
  }
  const tidy = rules.validateGoogleReviewUrl("  https://G.page/r/Abc/review ");
  check("trims and lower-cases the host", tidy.ok && tidy.url === "https://g.page/r/Abc/review", tidy);

  const reject = [
    ["", "empty"],
    ["   ", "empty"],
    [null, "empty"],
    [42, "empty"],
    ["http://g.page/r/Abc/review", "notHttps"],
    ["ftp://google.com/file", "notHttps"],
    ["javascript:alert(1)", "notHttps"],
    ["g.page/r/Abc/review", "notALink"],
    ["https://g.page/r/Abc review", "notALink"],
    ["https://g.page.evil.com/r/Abc/review", "notGoogle"],
    ["https://evilgoogle.com/review", "notGoogle"],
    ["https://google.com.evil.com/review", "notGoogle"],
    ["https://google.com./review", "notGoogle"],
    ["https://xn--ggle-0nda.com/review", "notGoogle"],
    ["https://gооgle.com/review", "notGoogle"],
    ["https://google.co.uk/maps", "notGoogle"],
    ["https://www.yelp.com/biz/shop", "notGoogle"],
    ["https://bit.ly/abc", "notGoogle"],
    ["https://user:pass@g.page/r/Abc/review", "notGoogle"],
    ["https://g.page:8443/r/Abc/review", "notGoogle"],
    [`https://g.page/r/${"a".repeat(600)}`, "tooLong"],
  ];
  for (const [url, kind] of reject) {
    const result = rules.validateGoogleReviewUrl(url);
    check(
      `rejects ${typeof url === "string" ? JSON.stringify(url.length > 60 ? `${url.slice(0, 40)}...` : url) : String(url)} (${kind})`,
      result.ok === false && result.error === rules.GOOGLE_REVIEW_URL_ERRORS[kind],
      result,
    );
  }
  check(
    "every refusal is a plain sentence, with no code or host list in it",
    Object.values(rules.GOOGLE_REVIEW_URL_ERRORS).every((text) => /^[A-Z]/.test(text) && text.endsWith(".") && !/[{}<>]|error|invalid/i.test(text)),
  );
}

/* ------------------------------------------------------------------ */
console.log("\nThe rule: who is asked");
{
  const now = new Date("2026-11-28T18:00:00.000Z");
  const daysAgo = (days) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
  const base = {
    settings: { enabled: true, googleReviewUrl: "https://g.page/r/Abc/review" },
    invoice: { status: "paid", balanceDue: 0, isDemo: false },
    customer: { email: "pat@example.com", isDemo: false, deleted: false },
    alreadyLoggedForInvoice: false,
    optedOut: false,
    lastAskedAt: null,
    now,
  };
  const decide = (patch) => rules.decideReviewRequest({ ...base, ...patch });

  const send = decide({});
  check("a paid invoice, switched on, with an email: send", send.kind === "send" && send.email === "pat@example.com" && send.googleReviewUrl === "https://g.page/r/Abc/review", send);

  check("no settings row: nothing is written", decide({ settings: null }).kind === "ignore");
  check("switched off: nothing is written", decide({ settings: { enabled: false, googleReviewUrl: "https://g.page/r/Abc/review" } }).kind === "ignore");
  check("not paid: nothing is written", decide({ invoice: { ...base.invoice, status: "partially_paid", balanceDue: 50 } }).kind === "ignore");
  check("status paid but a balance left: nothing is written", decide({ invoice: { ...base.invoice, balanceDue: 0.01 } }).kind === "ignore");
  check("sent or overdue: nothing is written", ["sent", "overdue", "draft", "void"].every((status) => decide({ invoice: { ...base.invoice, status } }).kind === "ignore"));
  check("demo invoice: nothing is written", decide({ invoice: { ...base.invoice, isDemo: true } }).kind === "ignore");
  check("demo customer: nothing is written", decide({ customer: { ...base.customer, isDemo: true } }).kind === "ignore");
  check("deleted or missing customer: nothing is written", decide({ customer: { ...base.customer, deleted: true } }).kind === "ignore" && decide({ customer: null }).kind === "ignore");

  const once = decide({ alreadyLoggedForInvoice: true });
  check("never twice for the same invoice (a row already exists): nothing is written", once.kind === "ignore" && once.why === "already_logged");

  const reason = (patch) => {
    const result = decide(patch);
    return result.kind === "skip" ? result.reason : result.kind;
  };
  check("switched on with no usable link: skipped not_configured", reason({ settings: { enabled: true, googleReviewUrl: null } }) === "not_configured" && reason({ settings: { enabled: true, googleReviewUrl: "https://evil.example/review" } }) === "not_configured");
  check("no email: skipped no_email", reason({ customer: { ...base.customer, email: "" } }) === "no_email" && reason({ customer: { ...base.customer, email: null } }) === "no_email" && reason({ customer: { ...base.customer, email: "   " } }) === "no_email");
  check("an email that is not an address: skipped no_email", reason({ customer: { ...base.customer, email: "call before 5pm" } }) === "no_email");
  check("opted out: skipped opted_out", reason({ optedOut: true }) === "opted_out");
  check("no email wins over opted out (there is nothing to stop)", reason({ optedOut: true, customer: { ...base.customer, email: "" } }) === "no_email");
  check("asked 1 day ago: skipped asked_recently", reason({ lastAskedAt: daysAgo(1) }) === "asked_recently");
  check("asked 179 days ago: skipped asked_recently", reason({ lastAskedAt: daysAgo(179) }) === "asked_recently");
  check("asked exactly 180 days ago: asked again", reason({ lastAskedAt: daysAgo(180) }) === "send");
  check("asked 181 days ago: asked again", reason({ lastAskedAt: daysAgo(181) }) === "send");
  check("an unreadable last-asked date does not block forever", reason({ lastAskedAt: "not a date" }) === "send");
  check("the window is 180 days", rules.REVIEW_REQUEST_WINDOW_DAYS === 180 && rules.reviewWindowStart(now) === daysAgo(180));

  // No gating: nothing about the job or the customer's mood is an input.
  const factKeys = Object.keys(base).sort().join(",");
  check(
    "the decision's facts carry nothing about satisfaction, ratings, complaints or job outcome",
    factKeys === "alreadyLoggedForInvoice,customer,invoice,lastAskedAt,now,optedOut,settings" &&
      !/rating|satisf|happy|complain|refund|feedback|score|nps/i.test(code("shared/lib/review-requests.ts").split("export function decideReviewRequest")[1].split("export function isWithinWindow")[0]),
    factKeys,
  );
  check("every stored reason has plain words for the card", rules.REVIEW_REQUEST_REASONS.every((key) => typeof rules.REVIEW_REQUEST_REASON_WORDS[key] === "string"));
  const migration = read("supabase/migrations/224_google_review_requests.sql");
  check(
    "the reasons the database accepts are exactly the reasons the code writes",
    rules.REVIEW_REQUEST_REASONS.every((key) => migration.includes(`'${key}'`)) &&
      (migration.match(/reason in \(([\s\S]*?)\)/)?.[1].match(/'[a-z_]+'/g) ?? []).length === rules.REVIEW_REQUEST_REASONS.length,
  );
}

/* ------------------------------------------------------------------ */
console.log("\nThe card's summary");
{
  const summary = rules.summarizeReviewRequests([
    { status: "sent", reason: null },
    { status: "sent", reason: null },
    { status: "sent", reason: null },
    { status: "skipped", reason: "asked_recently" },
    { status: "skipped", reason: "asked_recently" },
    { status: "skipped", reason: "no_email" },
    { status: "failed", reason: "send_failed" },
    { status: "sending", reason: null },
  ]);
  check("counts sent, skipped and failed; an in-flight row is not counted", summary.sent === 3 && summary.skipped === 3 && summary.failed === 1, summary);
  check(
    'the line reads "3 requests sent in the last 30 days · 3 skipped · 1 not sent"',
    rules.formatReviewRequestSummaryLine(summary) === "3 requests sent in the last 30 days · 3 skipped · 1 not sent",
    rules.formatReviewRequestSummaryLine(summary),
  );
  check(
    "the reasons are plain words, most common first",
    rules.formatReviewRequestReasonsLine(summary) === "Skipped or not sent: 2 already asked in the last 6 months, 1 no email on file, 1 the email did not go through.",
    rules.formatReviewRequestReasonsLine(summary),
  );
  const empty = rules.summarizeReviewRequests([]);
  check("nothing yet reads as zero, with no reasons line", rules.formatReviewRequestSummaryLine(empty) === "0 requests sent in the last 30 days · 0 skipped" && rules.formatReviewRequestReasonsLine(empty) === null);
  check("one request is singular", rules.formatReviewRequestSummaryLine(rules.summarizeReviewRequests([{ status: "sent", reason: null }])).startsWith("1 request sent"));
}

/* ------------------------------------------------------------------ */
console.log("\nThe stop link");
{
  const id = "3f1c2b9a-8d7e-4c6b-9a5f-1e2d3c4b5a69";
  const other = "3f1c2b9a-8d7e-4c6b-9a5f-1e2d3c4b5a6a";
  const token = links.reviewStopToken(id);
  check("a token is 64 hex characters", typeof token === "string" && /^[0-9a-f]{64}$/.test(token), token);
  check("the token for an id verifies", links.verifyReviewStopLink(id, token) === true);
  check("an upper-case id is the same customer", links.verifyReviewStopLink(id.toUpperCase(), token) === true);
  const flipped = token.slice(0, -1) + (token.endsWith("0") ? "1" : "0");
  check("one changed character is refused", links.verifyReviewStopLink(id, flipped) === false);
  check("another customer's token is refused", links.verifyReviewStopLink(other, token) === false);
  check("a short, long or non-hex token is refused", [token.slice(0, 63), `${token}0`, token.replace(/[0-9a-f]$/, "g"), ""].every((t) => links.verifyReviewStopLink(id, t) === false));
  check("a non-uuid id is refused", ["not-a-uuid", `${id}x`, "", "../etc"].every((c) => links.verifyReviewStopLink(c, token) === false));
  check("missing values are refused", links.verifyReviewStopLink(null, token) === false && links.verifyReviewStopLink(id, undefined) === false && links.verifyReviewStopLink(123, 456) === false);
  check("a token from the directory's or the resource list's signer is not this one", token !== links.reviewStopToken(other));

  const url = links.buildReviewStopUrl(id);
  check("the stop URL is the app's own address with the id and the signature", url === `https://app.example.test/review-requests/stop?c=${id}&t=${token}`, url);
  check("the test email's stop URL says it is a test and carries no customer", links.buildReviewStopTestUrl() === "https://app.example.test/review-requests/stop?test=1");

  process.env.PUBLIC_RATE_LIMIT_HASH_SECRET = "a-different-secret";
  check("a link signed with another secret is refused", links.verifyReviewStopLink(id, token) === false);

  delete process.env.PUBLIC_RATE_LIMIT_HASH_SECRET;
  process.env.INTEGRATIONS_ENCRYPTION_KEY = "integrations-key-for-verify";
  const fallback = links.reviewStopToken(id);
  check("without the rate-limit secret it signs with the integrations key", typeof fallback === "string" && links.verifyReviewStopLink(id, fallback) === true && fallback !== token);

  delete process.env.INTEGRATIONS_ENCRYPTION_KEY;
  check("with no secret at all, no link is made and none verifies (never an unkeyed hash)", links.reviewStopToken(id) === null && links.buildReviewStopUrl(id) === null && links.verifyReviewStopLink(id, fallback) === false && links.canSignReviewStopLinks() === false);
  process.env.PUBLIC_RATE_LIMIT_HASH_SECRET = "verify-review-requests-secret";
}

/* ------------------------------------------------------------------ */
console.log("\nThe email");
{
  const reviewUrl = "https://g.page/r/CabcDEF123xyz/review";
  const stopUrl = "https://app.example.test/review-requests/stop?c=3f1c2b9a-8d7e-4c6b-9a5f-1e2d3c4b5a69&t=abc";
  const email = content.buildReviewRequestEmail({
    companyName: "Wasatch Valley Mechanical",
    customerName: "Pat Rivera",
    googleReviewUrl: reviewUrl,
    stopUrl,
  });
  check('subject: "Thank you from Wasatch Valley Mechanical"', email.subject === "Thank you from Wasatch Valley Mechanical", email.subject);
  check("text and html both carry the review link", email.text.includes(reviewUrl) && email.html.includes(`href="${reviewUrl}"`));
  check('one button, "Leave a Google review", pointing at the link', (email.html.match(/<a /g) ?? []).length === 2 && email.html.includes(">Leave a Google review</a>"));
  check('text and html both carry the opt-out link, worded "Don\'t send me review requests"', email.text.includes(stopUrl) && email.html.includes(`href="${stopUrl.replaceAll("&", "&amp;")}"`) && email.text.includes("Don't send me review requests") && email.html.includes("Don't send me review requests"));
  check("thanks the customer by the company name and asks the one question", email.text.includes("Thanks for choosing Wasatch Valley Mechanical.") && email.text.includes("If we did a good job, would you take a minute to leave a review on Google?"));
  check("greets the customer by name", email.text.startsWith("Hi Pat Rivera,"));

  // What a reader sees: the subject, the text part, and the html with its tags taken out.
  const visibleHtml = email.html.replace(/<head>[\s\S]*?<\/head>/, "").replace(/<[^>]+>/g, " ");
  const words = `${email.subject}\n${email.text}\n${visibleHtml}`.toLowerCase();
  const gating = ["happy", "satisf", "unhappy", "how did we do", "how was", "rate us", "rate your", "star", "feedback", "were you pleased", "1 to 5", "out of 5"];
  const incentives = ["discount", "coupon", "% off", "free", "reward", "gift", "prize", "raffle", "giveaway", "incentive", "in exchange", "in return", "credit", "rebate", "win ", "entry"];
  check("no gating words (happy, satisfied, rate us, stars, feedback...)", gating.every((w) => !words.includes(w)), gating.filter((w) => words.includes(w)));
  check("no incentive words (discount, coupon, free, reward, gift...)", incentives.every((w) => !words.includes(w)), incentives.filter((w) => words.includes(w)));
  check('never "Altair OS"', !/altair os\b/i.test(`${email.text}\n${email.html}`));

  const hostile = content.buildReviewRequestEmail({
    companyName: "<script>alert(1)</script> & Sons",
    customerName: "\"Bob\" <b>",
    googleReviewUrl: 'https://g.page/r/a"onmouseover="x/review',
    stopUrl,
  });
  check("names and links are escaped in the html", !hostile.html.includes("<script>") && hostile.html.includes("&lt;script&gt;") && !hostile.html.includes('a"onmouseover') && !hostile.html.includes("<b>"));
  check("no name: a plain greeting", content.buildReviewRequestEmail({ companyName: "Shop", customerName: null, googleReviewUrl: reviewUrl, stopUrl }).text.startsWith("Hi,\n"));

  const copy = rules.REVIEW_EMAIL_COPY;
  const preview = read("shared/components/settings/integrations/GoogleReviewsCard.tsx");
  check(
    "the settings preview is drawn from the same words as the email",
    ["subject", "greeting", "thanks", "ask", "button", "helps", "signoff", "stopLink"].every((key) => preview.includes(`REVIEW_EMAIL_COPY.${key}`)) && typeof copy.ask === "string",
  );
  check(
    "the policy note against gating and rewards is written where the rule lives",
    /ASK EVERYONE THE SAME WAY\. NO GATING, NO REWARDS\./.test(read("shared/lib/review-requests.ts")) && /review gating/.test(read("shared/lib/review-requests.ts")),
  );
}

/* ------------------------------------------------------------------ */
console.log("\nThe wiring");
{
  const manual = code("app/actions/invoice-payments.ts");
  check(
    "a payment recorded in the app asks only when it moved the invoice to paid",
    /if \(invoice\.status === "paid" && previousStatus !== "paid"\) \{\s*scheduleReviewRequest\(context\.company\.id, invoiceId\);/.test(manual) &&
      manual.indexOf("context.permissions.manageBilling") < manual.indexOf("scheduleReviewRequest("),
  );
  const webhook = code("lib/payments/process-stripe-webhook-event.ts");
  check(
    "a Stripe card payment asks only when it moved the invoice to paid, after the payment is recorded",
    /if \(recordResult\.result\.new_status === "paid" && recordResult\.result\.previous_status !== "paid"\) \{\s*scheduleReviewRequest\(companyId, invoiceId\);/.test(webhook) &&
      webhook.indexOf("if (!recordResult.ok) {") > -1 &&
      webhook.indexOf("if (!recordResult.ok) {") < webhook.indexOf("scheduleReviewRequest(companyId, invoiceId)"),
  );
  const send = code("lib/review-requests/send.ts");
  check("the request runs in after(), inside a try, and its failures are caught", /export function scheduleReviewRequest[\s\S]*?try \{\s*after\(async \(\) => \{\s*try \{\s*await runReviewRequestForInvoice/.test(send) && /\} catch \{\s*\}\s*\}/.test(send.replace(/\/\/.*$/gm, "")));
  check("an invoice is claimed with its row before the email goes", send.indexOf('status: "sending"') > -1 && send.indexOf('status: "sending"') < send.indexOf("sendReviewRequestEmail({\n      to: decision.email"));
  check("the claim and the skip never overwrite an existing row", (send.match(/onConflict: "invoice_id", ignoreDuplicates: true/g) ?? []).length === 2);
  check("no stop link, no email: a request without a working opt-out is not sent", /if \(getMissingResendEnvVars\(\)\.length > 0 \|\| !stopUrl\)/.test(send));
  check("the test email does not write a request row", !/from\("review_requests"\)/.test(send.split("export async function sendReviewRequestTest")[1]));
  check("one row per invoice is a unique index in the database", /create unique index if not exists review_requests_invoice_idx\s+on public\.review_requests \(invoice_id\);/.test(read("supabase/migrations/224_google_review_requests.sql")));

  const actions = code("app/actions/review-requests.ts");
  check('the actions file is "use server"', /^"use server";/.test(read("app/actions/review-requests.ts")));
  check(
    "saving and testing resolve the company and check owner/admin before anything else",
    /const context = await getActiveCompanyContext\(\);[\s\S]*?assertIntegrationsManagementAccess\(context, context\.company\.id\)/.test(actions) &&
      actions.indexOf("assertIntegrationsManagementAccess") < actions.indexOf("saveReviewSettings({") &&
      /export async function saveGoogleReviewSettingsAction[\s\S]*?const auth = await authorize\(expectedCompanyId\);\s*if \("error" in auth\)/.test(actions) &&
      /export async function sendGoogleReviewTestAction[\s\S]*?const auth = await authorize\(expectedCompanyId\);\s*if \("error" in auth\)/.test(actions),
  );
  check("the company written is the signed-in one, never the browser's", /companyId: auth\.companyId/.test(actions) && !/companyId: expectedCompanyId|companyId: input/.test(actions));
  check("the test goes to the signed-in person's own address", /toEmail: auth\.email/.test(actions));
  check(
    "the stop button checks the signature (behind the rate limit) before it writes",
    actions.indexOf('enforcePublicRateLimit("public.token_view"') > -1 &&
      actions.indexOf("verifyReviewStopLink(customerId, token)") > actions.indexOf('enforcePublicRateLimit("public.token_view"') &&
      actions.indexOf("verifyReviewStopLink(customerId, token)") < actions.indexOf("optOutCustomer("),
  );
  check("the stop page is public in the middleware, exact path only", /const REVIEW_REQUEST_STOP_ROUTE = "\/review-requests\/stop";/.test(read("lib/supabase/middleware.ts")) && /pathname === REVIEW_REQUEST_STOP_ROUTE \|\|/.test(read("lib/supabase/middleware.ts")));
  const page = read("app/review-requests/stop/page.tsx");
  check("opening the stop page changes nothing (only its button posts)", !/optOutCustomer\(/.test(page) && /<form action=\{stopReviewRequestsAction\}>/.test(page));
  check('a bad link reads "This link is not valid", and the page is never indexed', page.includes('title="This link is not valid"') && /robots: \{ index: false, follow: false, nocache: true \}/.test(page));
  check("the card is loaded only for people who manage integrations", /canManageQuickBooks\s*\?\s*loadReviewRequestCard\(company\.id\)/.test(read("app/(admin)/settings/integrations/page.tsx")) && /canManageQuickBooks = canManageIntegrations\(companyContext\)/.test(read("app/(admin)/settings/integrations/page.tsx")));
  check(
    'never "Altair OS" in the card, the page or the email',
    ["shared/components/settings/integrations/GoogleReviewsCard.tsx", "app/review-requests/stop/page.tsx", "lib/email/review-request-content.ts", "shared/lib/review-requests.ts"].every((file) => !/Altair OS\b/.test(read(file))),
  );
}

console.log(`\n${passed}/${passed + failed} checks passed`);
process.exit(failed === 0 ? 0 : 1);
