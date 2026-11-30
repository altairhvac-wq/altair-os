#!/usr/bin/env node
// indexnow-submit.mjs - tell Bing (and the other IndexNow engines) which public pages are new or changed.
//
//   node scripts/indexnow-submit.mjs [--state <file>] [--all] [--dry-run]
//
// Reads the LIVE sitemap (https://www.altair-op.com/sitemap.xml), compares it with the state file from the last
// run (url -> lastmod), and submits only URLs that are new or whose <lastmod> changed. With no state file, or with
// --all, it submits every sitemap URL. It writes the new state file after a successful submission.
//
// Run by .github/workflows/indexnow.yml after each successful production deploy; the state file lives in the
// Actions cache between runs. The key is public by design (shared/lib/site/indexnow.ts); the script refuses to
// submit unless the live key file returns exactly that key, so a broken key file never burns a submission.
// No dependencies; no secrets; it only reads public pages and posts public URLs.
import fs from "node:fs";

const ORIGIN = "https://www.altair-op.com";
const HOST = new URL(ORIGIN).host;
const KEY = "f574d2320828f9e4d1bd0b3e29e3d190"; // keep in step with shared/lib/site/indexnow.ts
const KEY_LOCATION = `${ORIGIN}/${KEY}.txt`;
const ENDPOINT = "https://api.indexnow.org/indexnow";
const BATCH = 10000; // the protocol's per-request limit

const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf(`--${name}`);
  return i < 0 ? null : argv[i + 1];
};
const ALL = argv.includes("--all");
const DRY = argv.includes("--dry-run");
const STATE = opt("state");

function fail(message) {
  console.error(`indexnow: ${message}`);
  process.exit(1);
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { "user-agent": "altair-indexnow-submit" }, redirect: "manual" });
  if (res.status !== 200) fail(`${url} answered ${res.status}`);
  return res.text();
}

// 1. The key file must be live and exact, or the engines reject the submission (and may distrust the key).
const served = (await fetchText(KEY_LOCATION)).trim();
if (served !== KEY) fail(`key file ${KEY_LOCATION} does not return the key`);

// 2. The sitemap: <url><loc>...</loc>[<lastmod>...</lastmod>]</url>
const xml = await fetchText(`${ORIGIN}/sitemap.xml`);
const current = {};
for (const block of xml.match(/<url>[\s\S]*?<\/url>/g) ?? []) {
  const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1]?.trim();
  if (!loc) continue;
  let url;
  try {
    url = new URL(loc.replace(/&amp;/g, "&"));
  } catch {
    continue;
  }
  if (url.protocol !== "https:" || url.host !== HOST) continue; // only this host may be submitted with this key
  current[url.href] = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]?.trim() ?? "";
}
const all = Object.keys(current);
if (all.length === 0) fail("the sitemap listed no URLs on this host");

// 3. What changed since the last run.
let previous = null;
if (STATE && fs.existsSync(STATE)) {
  try {
    previous = JSON.parse(fs.readFileSync(STATE, "utf8"));
  } catch {
    previous = null;
  }
}
const changed = ALL || !previous ? all : all.filter((url) => !(url in previous) || previous[url] !== current[url]);
console.log(
  `indexnow: ${all.length} sitemap URLs, ${changed.length} to submit` +
    (ALL ? " (--all)" : previous ? "" : " (no previous state: submitting all)"),
);
for (const url of changed.slice(0, 50)) console.log(`  ${url}`);
if (changed.length > 50) console.log(`  ... and ${changed.length - 50} more`);

// 4. Submit. 200 = accepted, 202 = accepted, key validation pending. Anything else is a failure.
if (changed.length > 0 && !DRY) {
  for (let i = 0; i < changed.length; i += BATCH) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList: changed.slice(i, i + BATCH) }),
    });
    const body = (await res.text()).slice(0, 300);
    if (res.status !== 200 && res.status !== 202) fail(`submission answered ${res.status} ${body}`);
    console.log(`indexnow: submitted ${Math.min(BATCH, changed.length - i)} URLs, answer ${res.status}`);
  }
}

// 5. Remember what the sitemap looked like, so the next run only sends what changed.
if (STATE && !DRY) fs.writeFileSync(STATE, JSON.stringify(current, null, 1));
