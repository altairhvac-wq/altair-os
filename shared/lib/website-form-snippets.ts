/**
 * The copy-and-paste code a shop puts on its own website (Website Form,
 * migration 232). Pure: the settings card shows it, and the verifier checks
 * it (scripts/verify-website-forms.mjs).
 */

import { websiteFormApiPath, websiteFormPagePath, WEBSITE_FORM_TRAP_FIELD } from "@/shared/types/website-form";

export function websiteFormLink(origin: string, key: string): string {
  return `${origin}${websiteFormPagePath(key)}`;
}

/** The hosted page inside the shop's site. */
export function websiteFormEmbedCode(origin: string, key: string): string {
  return `<iframe src="${websiteFormLink(origin, key)}?embed=1" title="Request service" loading="lazy" style="width:100%;min-height:780px;border:0;"></iframe>`;
}

/** A plain HTML form that works with no JavaScript; `redirect` brings the visitor back with ?sent=1. */
export function websiteFormHtmlCode(origin: string, key: string): string {
  return [
    `<form action="${origin}${websiteFormApiPath(key)}" method="POST">`,
    `  <input name="name" placeholder="Your name" required>`,
    `  <input name="phone" type="tel" placeholder="Phone">`,
    `  <input name="email" type="email" placeholder="Email">`,
    `  <textarea name="message" placeholder="What's going on?"></textarea>`,
    `  <!-- After sending, come back to this page with ?sent=1 (must be on your own website). -->`,
    `  <input type="hidden" name="redirect" value="https://YOUR-WEBSITE.com/thank-you">`,
    `  <!-- Leave this hidden field empty: it stops spam bots. -->`,
    `  <input name="${WEBSITE_FORM_TRAP_FIELD}" style="display:none" tabindex="-1" autocomplete="off">`,
    `  <button type="submit">Send</button>`,
    `</form>`,
  ].join("\n");
}

/** For a developer: the address and the fields it accepts. */
export function websiteFormApiCode(origin: string, key: string): string {
  return [
    `POST ${origin}${websiteFormApiPath(key)}`,
    `Content-Type: application/json (or an ordinary form post)`,
    ``,
    `{`,
    `  "name": "Jane Smith",            // required`,
    `  "phone": "801-555-0123",         // phone or email required`,
    `  "email": "jane@example.com",`,
    `  "service": "repair",             // repair | maintenance | replace | estimate | not_sure | other`,
    `  "message": "Furnace blows cold air",`,
    `  "address": "123 Main St", "city": "Layton", "postal_code": "84041",`,
    `  "contact_time": "morning",       // anytime | morning | afternoon | evening`,
    `  "page_url": "https://your-site.com/furnace-repair",`,
    `  "utm_source": "google", "utm_medium": "cpc", "utm_campaign": "fall",`,
    `  "extra": [{ "label": "Estimate range", "value": "$4,800 - $6,500" }]`,
    `}`,
    ``,
    `200 {"ok":true} · 422 {"ok":false,"errors":{...}} · 429 too many requests`,
  ].join("\n");
}
