#!/usr/bin/env node
/**
 * Writes public/resources/hvac-flat-rate-pricing-example.pdf: page 1 is the
 * example price list (the builder's own sample tasks, priced by the builder's
 * own function), page 2 is a blank sheet to fill in by hand.
 *
 * WHY (2026-12-12): Search Console shows "hvac flat rate pricing pdf" as the
 * price list page's best-placed search, and the page had no PDF to give.
 *
 * Run after changing the sample tasks, rate or formula in
 * shared/lib/resources/flat-rate-list.ts:
 *   node --import ./scripts/lib/ts-alias-loader-register.mjs scripts/generate-flat-rate-pdf.mjs
 */
import { chromium } from "playwright";
const { FLAT_RATE_SAMPLE_TASKS: TASKS, FLAT_RATE_SAMPLE_RATE: RATE, FLAT_RATE_SAMPLE_AFTER_HOURS: AFTER, priceListLine } = await import(
  "@/shared/lib/resources/flat-rate-list"
);

const OUT = "public/resources/hvac-flat-rate-pricing-example.pdf";
const URL_TEXT = "altair-op.com/resources/flat-rate-price-list";
const usd = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const usd0 = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const example = TASKS.map((task) => {
  const line = priceListLine(task, RATE, AFTER, "dollar");
  return `<tr><th>${task.name}</th><td>${task.bookHours}</td><td>${usd(line.labor)}</td><td>${usd(task.partCost)}</td><td>${task.markupPercent}%</td><td class="b">${usd0(line.standard)}</td><td>${usd0(line.afterHours)}</td></tr>`;
}).join("");
const blank = Array.from({ length: 18 }, () => `<tr><th></th>${"<td></td>".repeat(6)}</tr>`).join("");
const head = `<thead><tr><th>Repair</th><td>Book hours</td><td>Labor</td><td>Part cost</td><td>Markup</td><td>Price</td><td>After hours</td></tr></thead>`;

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>HVAC Flat-Rate Pricing: Example Price List and Blank Sheet</title><style>
@page{size:Letter;margin:0.6in}*{box-sizing:border-box}body{font:11pt/1.45 Arial,Helvetica,sans-serif;color:#14120e;margin:0}
h1{font-size:20pt;margin:0 0 4pt}p{margin:0 0 8pt}.k{color:#77591b;font-weight:700;font-size:9pt;letter-spacing:.08em;text-transform:uppercase;margin:0 0 4pt}
table{width:100%;border-collapse:collapse;margin:10pt 0}th,td{border:1px solid #cfc6b4;padding:6pt 7pt;font-size:10pt}th{text-align:left;font-weight:600}td{text-align:right}
thead th,thead td{background:#14120e;color:#fff9ea;font-weight:700;font-size:9pt}.b{font-weight:700;background:#fbf3df}.blank tbody th{width:32%;height:25pt}
.f{background:#fbf3df;border:1px solid #e0cfa3;padding:8pt 10pt;font-weight:700}.s{font-size:9pt;color:#57534e}.l{margin:10pt 0 4pt}section+section{break-before:page}</style></head><body>
<section><p class="k">Example, with sample numbers</p><h1>HVAC flat-rate pricing example</h1>
<p>${TASKS.length} common repairs priced at a ${usd0(RATE)} labor rate. After-hours prices use ${AFTER} times the labor; the part is not multiplied. Prices are rounded up to the next dollar.</p>
<p class="f">Price = book hours &times; labor rate + part cost &times; (1 + markup)</p>
<table>${head}<tbody>${example}</tbody></table>
<p class="s">The hours, part costs, markups and labor rate here are made-up samples, not industry averages and not prices to copy. Use your own labor rate, your own job times and what your supplier charges you.</p>
<p>Build this list from your own numbers, free and with no sign-up: <a href="https://www.${URL_TEXT}">${URL_TEXT}</a></p></section>
<section><h1>HVAC flat-rate price sheet</h1><p class="l">Company: ______________________________ &nbsp; Labor rate: $__________ &nbsp; Date: ______________</p>
<table class="blank">${head}<tbody>${blank}</tbody></table>
<p class="s">Price = book hours &times; labor rate + part cost &times; (1 + markup). Free builder: ${URL_TEXT}</p></section></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(html, { waitUntil: "load" });
await page.pdf({ path: OUT, format: "Letter", printBackground: true, tagged: true, preferCSSPageSize: true });
await browser.close();
console.log("wrote", OUT);
