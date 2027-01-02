/**
 * Walks "Play together" on a running Lab with separate visitors (each its own browser storage and its own connection
 * to the room), the way two people on two devices would, and checks what each of them sees.
 *
 *   node scripts/walk-hvac-lab-room.mjs [BASE] [scenario ...]
 *   BASE: https://www.altair-op.com (default), a preview deployment, or http://localhost:3000
 *
 * What it covers (each is one scenario; name any to run only those):
 *   link          a guest opens the invite link; the host starts the call; both land in it
 *   sync          a switch one flips, the other sees, both ways
 *   midCall       a guest joins a call already under way and gets the unit as it stands
 *   clockBehind   the same, with the guest's clock three minutes behind (it used to take the host's seat)
 *   typedKey      a guest on a phone types the key by hand
 *   emptyKey      a key nobody is using says so; "Open this room myself" lets the next one in
 *   fullRoom      a fifth player is told the room is full, and is let in when a seat opens
 *   hostReload    the host reloads in the middle of the call and comes back to it, still the host
 *   guestReload   a guest reloads in the middle of the call and comes back to it
 *   dropped       the host's internet drops mid-call; it says so, comes back on its own, and the unit lines up again
 *   invite        Invite, on the bench, brings a guest into a call already being worked, without starting it over
 *
 * It counts nothing: analytics are switched off for these visitors and the count's own address is blocked. It cannot
 * stand in for two real devices on two networks (a phone on mobile data and a PC on home internet); that one is a
 * person's to do: docs/development/hvac-lab-multiplayer-roadmap.md, "The two-device test".
 */
import { createRequire } from "node:module";
import path from "node:path";
const { chromium } = createRequire(path.join(process.cwd(), "package.json"))("playwright");

const args = process.argv.slice(2);
const BASE = (args[0] && /^https?:/.test(args[0]) ? args.shift() : "https://www.altair-op.com").replace(/\/$/, "");
const lab = (query = "") => `${BASE}/hvac-lab?${query}${query ? "&" : ""}altair_analytics=off`;
const browser = await chromium.launch();
let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail === "" ? "" : ` (${typeof detail === "string" ? detail : JSON.stringify(detail)})`}`);
};

async function visitor({ phone = false, skewMs = 0 } = {}) {
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 820 },
    isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1,
    userAgent: "Mozilla/5.0 HeadlessChrome AltairSiteAudit",
  });
  await ctx.route(/\/api\/analytics\/collect|facebook\.(net|com)|youtube\.com|ytimg\.com/, (r) => r.abort());
  if (skewMs) await ctx.addInitScript((ms) => { const real = Date.now.bind(Date); Date.now = () => real() + ms; }, skewMs);
  const page = await ctx.newPage();
  const notes = [];
  // The room's own notes ("[lab-room] open", "dropped", "back"): never the key.
  page.on("console", (m) => { if (/\[lab-room\]/.test(m.text())) notes.push(m.text().replace("[lab-room] ", "").slice(0, 80)); });
  return { ctx, page, phone, notes };
}
const tap = (v, loc) => (v.phone ? loc.tap() : loc.click());
async function go(v, url) {
  await v.page.goto(url, { waitUntil: "load", timeout: 90000 });
  await v.page.waitForTimeout(2000);
}
async function until(v, fn, ms = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await fn()) return Math.round((Date.now() - t0) / 100) / 10;
    await v.page.waitForTimeout(250);
  }
  return null;
}
async function makeRoom(v) {
  await go(v, lab());
  await tap(v, v.page.locator('[data-cta="hvac-lab-together"]').filter({ visible: true }).first());
  await tap(v, v.page.locator('[data-cta="lab-room-make"]'));
  const key = v.page.locator('[aria-label^="Room key"]');
  await key.waitFor({ timeout: 15000 });
  return (await key.innerText()).trim();
}
const join = (v, key) => go(v, lab(`join=${key}`));
const status = (v) => v.page.locator("[data-room-status]").first().getAttribute("data-room-status").catch(() => null);
const words = (v) => v.page.locator("[data-room-status]").first().innerText().catch(() => "");
const crew = (v) => v.page.locator('section[aria-labelledby="lab-room-crew"] li').count();
const hostPanel = async (v) => (await v.page.locator("#lab-room-start").count()) > 0;
const inCall = async (v) => (await v.page.getByRole("button", { name: "I found it" }).count()) > 0;
const met = (a, b, n = 2) => until(a, async () => (await crew(a)) === n && (await crew(b)) === n);
async function startCall(v) {
  const b = v.page.locator('[data-cta="lab-room-start"]');
  await b.waitFor({ timeout: 10000 });
  await tap(v, b);
}
async function skip(v) {
  const s = v.page.getByRole("button", { name: "Skip", exact: true });
  await s.first().waitFor({ timeout: 6000 }).catch(() => undefined);
  if (await s.count()) await tap(v, s.first());
  await v.page.waitForTimeout(400);
}
/** The furnace's power switch: true on, false off. */
const power = (v) => v.page.getByRole("button", { name: /^Power (on|off)/ }).filter({ visible: true }).first();
const powerOn = async (v) => (await power(v).getAttribute("aria-pressed").catch(() => null)) === "true";
async function bothInCall(h, g) {
  const key = await makeRoom(h);
  await join(g, key);
  await met(h, g);
  await h.page.waitForTimeout(1400);
  await startCall(h);
  await until(h, () => inCall(h));
  await until(g, () => inCall(g));
  await skip(h);
  await skip(g);
  return key;
}
const close = async (...vs) => { for (const v of vs) await v.ctx.close(); };

const scenarios = {
  async link() {
    const h = await visitor(), g = await visitor();
    const key = await makeRoom(h);
    await join(g, key);
    const seen = await met(h, g);
    check("link: host and guest see each other in the room", seen !== null, { host: await words(h), guest: await words(g) });
    check("link: the one who made the room picks the call, the guest waits", (await hostPanel(h)) || (await until(h, () => hostPanel(h), 4000)) !== null);
    check("link: the guest is not offered the host's panel", !(await hostPanel(g)));
    await h.page.waitForTimeout(1400);
    await startCall(h);
    check("link: the call opens for the host", (await until(h, () => inCall(h))) !== null);
    check("link: the call opens for the guest", (await until(g, () => inCall(g))) !== null, g.notes.join(" > "));
    await close(h, g);
  },
  async sync() {
    const h = await visitor(), g = await visitor();
    await bothInCall(h, g);
    const was = await powerOn(h);
    await tap(h, power(h));
    check("sync: a switch the host flips, the guest's unit follows", (await until(g, async () => (await powerOn(g)) === !was, 12000)) !== null);
    await g.page.waitForTimeout(600);
    await tap(g, power(g));
    check("sync: a switch the guest flips, the host's unit follows", (await until(h, async () => (await powerOn(h)) === was, 12000)) !== null);
    await close(h, g);
  },
  async midCall(skewMs = 0, name = "midCall") {
    const h = await visitor(), g = await visitor({ skewMs });
    const key = await makeRoom(h);
    await until(h, () => hostPanel(h));
    await startCall(h);
    await until(h, () => inCall(h));
    await skip(h);
    const was = await powerOn(h);
    await tap(h, power(h)); // the host has already changed the unit before the guest arrives
    await h.page.waitForTimeout(3000);
    await join(g, key);
    check(`${name}: a guest who arrives mid-call is dropped into it`, (await until(g, () => inCall(g), 20000)) !== null, { guest: await words(g), notes: g.notes.join(" > ") });
    await skip(g);
    check(`${name}: and gets the unit as the host left it`, (await until(g, async () => (await powerOn(g)) === !was, 12000)) !== null);
    await close(h, g);
  },
  async clockBehind() {
    await scenarios.midCall(-180000, "clockBehind");
  },
  async typedKey() {
    const h = await visitor(), g = await visitor({ phone: true });
    const key = await makeRoom(h);
    await go(g, lab());
    await tap(g, g.page.locator('[data-cta="hvac-lab-together"]').filter({ visible: true }).first());
    await g.page.locator("#lab-room-key").fill(key.toLowerCase());
    await tap(g, g.page.locator('[data-cta="lab-room-join"]'));
    check("typedKey: a key typed on a phone (in lower case) gets into the room", (await met(h, g)) !== null, { guest: await words(g) });
    await close(h, g);
  },
  async emptyKey() {
    const a = await visitor(), b = await visitor();
    await join(a, "ZZZZ7");
    check("emptyKey: a key nobody is using says so", (await until(a, async () => (await status(a)) === "empty", 12000)) !== null && /Nobody is in this room/.test(await words(a)), await words(a));
    check("emptyKey: and offers no invite to send", (await a.page.locator('a[href^="mailto:"]').count()) === 0);
    await tap(a, a.page.locator('[data-cta="lab-room-claim"]'));
    check("emptyKey: opening it yourself puts you in it", (await until(a, async () => (await status(a)) === "open")) !== null);
    await join(b, "ZZZZ7");
    check("emptyKey: and the next one with the key is let in", (await met(a, b)) !== null, { b: await words(b) });
    await close(a, b);
    // The other way round: the guest is waiting on an empty key when the host comes (back).
    const g = await visitor(), h = await visitor();
    await join(g, "ZZZZ6");
    await until(g, async () => (await status(g)) === "empty", 12000);
    await join(h, "ZZZZ6");
    await until(h, async () => (await status(h)) === "empty", 12000);
    await tap(h, h.page.locator('[data-cta="lab-room-claim"]'));
    check("emptyKey: someone waiting on an empty key is let in the moment another is in it", (await met(h, g)) !== null, { g: await words(g) });
    await close(g, h);
  },
  async fullRoom() {
    const vs = [];
    for (let i = 0; i < 5; i += 1) vs.push(await visitor());
    const key = await makeRoom(vs[0]);
    for (const v of vs.slice(1, 4)) await join(v, key);
    await until(vs[0], async () => (await crew(vs[0])) === 4);
    await join(vs[4], key);
    check("fullRoom: a fifth player is told the room is full", (await until(vs[4], async () => (await status(vs[4])) === "full", 12000)) !== null && /full/.test(await words(vs[4])), await words(vs[4]));
    check("fullRoom: the four in it are not disturbed", (await crew(vs[0])) === 4 && (await status(vs[0])) === "open");
    await vs[3].ctx.close();
    check("fullRoom: when one leaves, the fifth is let in", (await until(vs[4], async () => (await status(vs[4])) === "open", 40000)) !== null, await words(vs[4]));
    await close(vs[0], vs[1], vs[2], vs[4]);
  },
  async hostReload() {
    const h = await visitor(), g = await visitor();
    await bothInCall(h, g);
    const was = await powerOn(h);
    await tap(h, power(h));
    await until(g, async () => (await powerOn(g)) === !was, 12000);
    await h.page.reload({ waitUntil: "load" });
    check("hostReload: the host comes back to the call after a reload", (await until(h, () => inCall(h), 25000)) !== null, h.notes.join(" > "));
    await skip(h);
    check("hostReload: on the unit as the crew has it", (await until(h, async () => (await powerOn(h)) === !was, 15000)) !== null);
    check("hostReload: the guest never left the call", await inCall(g));
    await g.page.waitForTimeout(800);
    await tap(g, power(g));
    check("hostReload: and the two are still on one unit", (await until(h, async () => (await powerOn(h)) === was, 12000)) !== null);
    await close(h, g);
  },
  async guestReload() {
    const h = await visitor(), g = await visitor();
    await bothInCall(h, g);
    await g.page.reload({ waitUntil: "load" });
    check("guestReload: the guest comes back to the call after a reload", (await until(g, () => inCall(g), 25000)) !== null, g.notes.join(" > "));
    await skip(g);
    const was = await powerOn(h);
    await tap(h, power(h));
    check("guestReload: and is on the crew's unit again", (await until(g, async () => (await powerOn(g)) === !was, 15000)) !== null);
    await close(h, g);
  },
  async dropped() {
    const h = await visitor(), g = await visitor();
    await bothInCall(h, g);
    const was = await powerOn(h);
    await h.ctx.setOffline(true);
    check("dropped: a lost connection is said on the bench", (await until(h, async () => (await h.page.locator('[data-room-line="down"]').count()) > 0, 75000)) !== null, h.notes.join(" > "));
    check("dropped: the host is still on their call", await inCall(h));
    await tap(g, power(g)); // the guest works on while the host is away
    await h.ctx.setOffline(false);
    check("dropped: it comes back on its own", (await until(h, async () => (await h.page.locator('[data-room-line="down"]').count()) === 0, 75000)) !== null, h.notes.join(" > "));
    check("dropped: and the host's unit catches up with what the guest did meanwhile", (await until(h, async () => (await powerOn(h)) === !was, 20000)) !== null);
    await h.page.waitForTimeout(800);
    await tap(h, power(h));
    check("dropped: and the two are on one unit again", (await until(g, async () => (await powerOn(g)) === was, 15000)) !== null);
    await close(h, g);
  },
  async invite() {
    const h = await visitor(), g = await visitor();
    await go(h, lab("unit=furnace&call=3&start=solo"));
    await skip(h);
    const was = await powerOn(h);
    await tap(h, power(h)); // work already done on the call before anyone is invited
    await tap(h, h.page.locator('[data-cta="hvac-lab-invite"]'));
    const keyEl = h.page.locator('[role="dialog"][aria-label="Invite someone into this call"] [aria-label^="Room key"]');
    check("invite: Invite, on the bench, opens a room on this call", (await keyEl.waitFor({ timeout: 15000 }).then(() => true).catch(() => false)));
    const key = (await keyEl.innerText().catch(() => "")).trim();
    await until(h, async () => (await status(h)) === "open");
    check("invite: the call being worked did not start over", (await powerOn(h)) === !was && (await inCall(h)));
    await join(g, key);
    check("invite: the guest lands in the same call", (await until(g, () => inCall(g), 20000)) !== null, { guest: await words(g), notes: g.notes.join(" > ") });
    await skip(g);
    check("invite: on the unit as the host had it", (await until(g, async () => (await powerOn(g)) === !was, 15000)) !== null);
    check("invite: and the host is told who came", (await until(h, async () => /on the call with you/.test(await words(h)), 8000)) !== null, await words(h));
    await close(h, g);
  },
};

const wanted = args.length ? args : Object.keys(scenarios);
for (const name of wanted) {
  const run = scenarios[name];
  if (!run) { failures.push(`no scenario called ${name}`); continue; }
  const before = failures.length;
  const t0 = Date.now();
  try {
    await run();
  } catch (e) {
    failures.push(`${name}: stopped: ${String(e).split("\n")[0].slice(0, 200)}`);
  }
  console.log(`${failures.length === before ? "ok  " : "FAIL"} ${name} (${Math.round((Date.now() - t0) / 1000)} s)`);
}
await browser.close();
for (const f of failures) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed on ${BASE}`);
process.exit(failures.length ? 1 : 0);
