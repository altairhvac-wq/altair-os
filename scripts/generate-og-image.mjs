/**
 * Renders the public brand images that travel with a link (2026-12-12):
 *
 *   public/og.png               1200x630, the picture a shared link shows
 *   public/favicon.svg          the browser tab icon
 *   public/icons/icon.svg       source for scripts/generate-pwa-icons.mjs
 *   app/favicon.ico             16, 32, 48 and 256 px (it was still the
 *                               framework's default black triangle)
 *
 * Owner, 2026-12-12: a shared link "shows the old outdated picture of my
 * icon"; he picked the white gear of the site header over the gold Orbit A.
 * The gear is read from ALTAIR_MARK_PATHS, so these files and the header
 * cannot drift apart. The screens are the real product with a sample company.
 *
 * Usage:  node scripts/generate-og-image.mjs && node scripts/generate-pwa-icons.mjs
 * Needs the internet once, for the two fonts. Outputs are committed. After a
 * change, raise BRAND_IMAGE_VERSION in shared/lib/site/public-site.ts: apps
 * keep the picture they saved for an address until the address changes.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const at = (...parts) => path.join(root, ...parts);
const dataUri = async (file, type) => `data:${type};base64,${(await readFile(file)).toString("base64")}`;

const brand = await readFile(at("shared/components/brand/brand-assets.ts"), "utf8");
const marks = brand.slice(brand.indexOf("ALTAIR_MARK_PATHS"));
const [left, right] = ["platinum", "gold"].map((key) => marks.match(new RegExp(`${key}:\\s*["'\`]([^"'\`]+)["'\`]`))?.[1]);
if (!left || !right) throw new Error("ALTAIR_MARK_PATHS not found in brand-assets.ts");
const gear = `<path fill="#fff" d="${left}"/><path fill="#fff" d="${right}"/>`;

// ---------- icons ----------
const icon = (radius, scale) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="${radius}" fill="#0A0A0A"/><g transform="translate(100 100) scale(${scale}) translate(-100 -100)">${gear}</g></svg>\n`;
await writeFile(at("public/favicon.svg"), icon(34, 0.92));
// generate-pwa-icons.mjs scales this one about the centre of a 512 canvas, so it is drawn in 512 units.
await writeFile(
  at("public/icons/icon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#0A0A0A"/><g transform="translate(256 256) scale(2.048) translate(-100 -100)">${gear}</g></svg>\n`,
);

const sizes = [16, 32, 48, 256];
const pngs = await Promise.all(sizes.map((size) => sharp(Buffer.from(icon(34, 0.92)), { density: 300 }).resize(size, size).png().toBuffer()));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const entry = 6 + 16 * i;
  header.writeUInt8(size === 256 ? 0 : size, entry);
  header.writeUInt8(size === 256 ? 0 : size, entry + 1);
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(pngs[i].length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += pngs[i].length;
});
await writeFile(at("app/favicon.ico"), Buffer.concat([header, ...pngs]));

// ---------- the link picture ----------
const dashboard = await dataUri(at("branding/link-preview/dashboard.webp"), "image/webp");
const phone = await dataUri(at("public/marketing/screenshots/technician/tech-schedule.webp"), "image/webp");
const html = `<!doctype html><html><head>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;600&family=Instrument+Serif&display=block" rel="stylesheet"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;position:relative;color:#fff9ea;font-family:Geist,Arial,sans-serif;background:radial-gradient(60% 80% at 70% 40%,rgba(194,160,90,.26) 0%,rgba(194,160,90,.05) 50%,transparent 75%),linear-gradient(180deg,#0d110c,#080907)}
.left{position:absolute;left:64px;top:0;width:540px;height:630px;display:flex;flex-direction:column;justify-content:center}
.brand{display:flex;align-items:center;gap:24px;color:#fff}
.name{font-family:'Instrument Serif',serif;font-size:66px;letter-spacing:.14em;line-height:1}
.sub{font-size:16.5px;font-weight:600;letter-spacing:.355em;margin-top:9px}
h1{font-size:49px;line-height:1.12;font-weight:600;letter-spacing:-.022em;margin-top:48px;white-space:nowrap}
p{font-size:25px;line-height:1.4;color:#d6ccba;margin-top:20px}
.url{align-self:flex-start;margin-top:36px;font-size:24px;font-weight:600;color:#14120e;background:linear-gradient(180deg,#e6ca82,#c0a052 55%,#a4823a);border-radius:10px;padding:11px 22px}
.dash{position:absolute;left:660px;top:92px;width:800px;border-radius:14px;box-shadow:0 40px 90px rgba(0,0,0,.65),0 0 0 1px rgba(255,255,255,.14)}
.phone{position:absolute;left:884px;top:176px;width:226px;border-radius:36px;border:8px solid #0b0d0c;box-shadow:0 34px 80px rgba(0,0,0,.75),0 0 0 1.5px rgba(255,255,255,.28)}
</style></head><body>
<img class="dash" src="${dashboard}"><img class="phone" src="${phone}">
<div class="left"><div class="brand"><svg viewBox="0 0 200 200" width="126" height="126">${gear}</svg><div><div class="name">ALTAIR</div><div class="sub">OPERATING SYSTEM</div></div></div>
<h1>Run your HVAC business<br>from one system.</h1><p>Estimates, dispatch, invoices and payments.</p><span class="url">altair-op.com</span></div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: "networkidle" });
const fontsReady = await page.evaluate(async () => {
  await document.fonts.ready;
  return document.fonts.check("49px Geist") && document.fonts.check("66px 'Instrument Serif'");
});
if (!fontsReady) throw new Error("The fonts did not load; check the connection and run again.");
const shot = await page.screenshot();
await browser.close();
const png = await sharp(shot).png({ compressionLevel: 9, palette: true, quality: 95 }).toBuffer();
await writeFile(at("public/og.png"), png);
console.log(`wrote og.png (${Math.round(png.length / 1024)} KB), favicon.svg, icons/icon.svg and favicon.ico`);
