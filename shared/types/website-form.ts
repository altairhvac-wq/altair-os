/**
 * Website Form (migration 232): a shop's own website sends requests into
 * Altair as leads.
 *
 * Pure: no imports from the app, so the verifier
 * (scripts/verify-website-forms.mjs) can load and test it directly.
 *
 * The key is public by design (it sits in the shop's website code). It can
 * only create a lead in its own company; everything it receives is treated
 * as untrusted text from a stranger: trimmed, length-capped, and only ever
 * shown back as plain text.
 */

export const WEBSITE_FORM_KEY_PATTERN = /^wf_[A-Za-z0-9]{24}$/;
export const WEBSITE_FORM_API_PREFIX = "/api/forms/";
export const WEBSITE_FORM_PAGE_PREFIX = "/request/";
/** The hidden field no person fills in. Filled = a script; answered as if it worked. */
export const WEBSITE_FORM_TRAP_FIELD = "company_website";
export const WEBSITE_FORM_MAX_ORIGINS = 10;

export function isWebsiteFormKey(value: unknown): value is string {
  return typeof value === "string" && WEBSITE_FORM_KEY_PATTERN.test(value);
}

export function websiteFormApiPath(key: string): string {
  return `${WEBSITE_FORM_API_PREFIX}${key}`;
}

export function websiteFormPagePath(key: string): string {
  return `${WEBSITE_FORM_PAGE_PREFIX}${key}`;
}

/** True for exactly /request/<valid key>: the only form page another site may frame. */
export function isWebsiteFormPagePath(pathname: string | null | undefined): boolean {
  if (typeof pathname !== "string" || !pathname.startsWith(WEBSITE_FORM_PAGE_PREFIX)) return false;
  return isWebsiteFormKey(pathname.slice(WEBSITE_FORM_PAGE_PREFIX.length));
}

/** What the visitor needs. Stored on the lead as plain words. */
export const WEBSITE_FORM_SERVICES = [
  { id: "repair", label: "Something isn't working (repair)" },
  { id: "maintenance", label: "Tune-up or maintenance" },
  { id: "replace", label: "New or replacement equipment" },
  { id: "estimate", label: "An estimate for a project" },
  { id: "not_sure", label: "Not sure yet" },
  { id: "other", label: "Something else" },
] as const;
export type WebsiteFormServiceId = (typeof WEBSITE_FORM_SERVICES)[number]["id"];

export const WEBSITE_FORM_CONTACT_TIMES = [
  { id: "anytime", label: "Any time" },
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon" },
  { id: "evening", label: "Evening" },
] as const;
export type WebsiteFormContactTimeId = (typeof WEBSITE_FORM_CONTACT_TIMES)[number]["id"];

export type WebsiteFormSubmission = {
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  postalCode: string | null;
  service: WebsiteFormServiceId | null;
  contactTime: WebsiteFormContactTimeId | null;
  message: string | null;
  /** The page the form was on, when the sender said so (http/https only). */
  pageUrl: string | null;
  /** Campaign tags from the page address, when present. */
  utm: { source?: string; medium?: string; campaign?: string };
  /** Free-form extra lines a developer's form may send (for example a calculator's result). Max 10. */
  extra: { label: string; value: string }[];
};

export type WebsiteFormFieldErrors = Partial<Record<"name" | "phone" | "email" | "message" | "contact", string>>;

const EMAIL_PATTERN = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;

/** Trims, collapses whitespace runs inside a line, strips control characters, caps length. */
function clean(value: unknown, max: number, options: { multiline?: boolean } = {}): string {
  if (typeof value !== "string") return "";
  // Control characters out (keep newlines for multiline fields).
  let text = value.replace(options.multiline ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, " ");
  text = options.multiline
    ? text
        .split("\n")
        .map((line) => line.replace(/\s+/g, " ").trim())
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    : text.replace(/\s+/g, " ").trim();
  return text.slice(0, max);
}

/** A US number as 10 digits (a leading 1 is dropped); anything else is null. */
export function normalizeWebsiteFormPhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let digits = value.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(digits)) return null;
  return digits;
}

export function formatWebsiteFormPhone(digits: string): string {
  return /^\d{10}$/.test(digits) ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` : digits;
}

function pick<T extends readonly { id: string }[]>(list: T, value: unknown): T[number]["id"] | null {
  if (typeof value !== "string") return null;
  const id = value.trim().toLowerCase();
  return list.some((item) => item.id === id) ? (id as T[number]["id"]) : null;
}

function cleanUrl(value: unknown): string | null {
  const text = clean(value, 500);
  if (!text) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    url.hash = "";
    return url.toString().slice(0, 500);
  } catch {
    return null;
  }
}

function cleanTag(value: unknown): string | undefined {
  const text = clean(value, 80);
  return text && /^[A-Za-z0-9 ._\-+/]+$/.test(text) ? text : undefined;
}

/**
 * Checks what a stranger sent. Needs a name, and a phone or an email the
 * shop can answer. Unknown fields are ignored; nothing here is trusted later.
 */
export function validateWebsiteFormSubmission(
  raw: Record<string, unknown>,
): { ok: true; fields: WebsiteFormSubmission } | { ok: false; errors: WebsiteFormFieldErrors } {
  const errors: WebsiteFormFieldErrors = {};
  const name = clean(raw.name, 120);
  if (name.length < 2) errors.name = "Please enter your name.";

  const phoneText = clean(raw.phone, 40);
  const phone = phoneText ? normalizeWebsiteFormPhone(phoneText) : null;
  if (phoneText && !phone) errors.phone = "Please enter a 10-digit phone number.";

  const emailText = clean(raw.email, 254).toLowerCase();
  const email = emailText && EMAIL_PATTERN.test(emailText) ? emailText : null;
  if (emailText && !email) errors.email = "Please check the email address.";

  if (!phoneText && !emailText) errors.contact = "Please leave a phone number or an email so we can reach you.";

  const message = clean(raw.message, 2000, { multiline: true });

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const extra: { label: string; value: string }[] = [];
  if (Array.isArray(raw.extra)) {
    for (const item of raw.extra.slice(0, 10)) {
      if (!item || typeof item !== "object") continue;
      const label = clean((item as Record<string, unknown>).label, 60);
      const value = clean((item as Record<string, unknown>).value, 300);
      if (label && value) extra.push({ label, value });
    }
  }

  return {
    ok: true,
    fields: {
      name,
      phone,
      email,
      address: clean(raw.address, 200) || null,
      city: clean(raw.city, 80) || null,
      postalCode: clean(raw.postal_code ?? raw.zip, 10).replace(/[^0-9-]/g, "") || null,
      service: pick(WEBSITE_FORM_SERVICES, raw.service),
      contactTime: pick(WEBSITE_FORM_CONTACT_TIMES, raw.contact_time),
      message: message || null,
      pageUrl: cleanUrl(raw.page_url),
      utm: {
        source: cleanTag(raw.utm_source),
        medium: cleanTag(raw.utm_medium),
        campaign: cleanTag(raw.utm_campaign),
      },
      extra,
    },
  };
}

/** "Jane Q Public" -> { first: "Jane", last: "Q Public" }; one word -> last "(website)". */
export function splitWebsiteFormName(name: string): { first: string; last: string } {
  const parts = name.trim().split(/\s+/);
  const first = parts[0] ?? name;
  const last = parts.slice(1).join(" ");
  return { first: first.slice(0, 80), last: (last || "(website)").slice(0, 80) };
}

function label<T extends readonly { id: string; label: string }[]>(list: T, id: string | null): string | null {
  return id ? (list.find((item) => item.id === id)?.label ?? null) : null;
}

/** The lead's notes: everything the visitor told the shop, in plain lines. */
export function buildWebsiteFormLeadNotes(fields: WebsiteFormSubmission): string {
  const where = [fields.address, fields.city, fields.postalCode].filter(Boolean).join(", ");
  const lines = [
    "Request from your website form.",
    "",
    ...(label(WEBSITE_FORM_SERVICES, fields.service) ? [`Needs: ${label(WEBSITE_FORM_SERVICES, fields.service)}`] : []),
    ...(fields.message ? [fields.message, ""] : []),
    ...(where ? [`Where: ${where}`] : []),
    ...(label(WEBSITE_FORM_CONTACT_TIMES, fields.contactTime) ? [`Best time to reach: ${label(WEBSITE_FORM_CONTACT_TIMES, fields.contactTime)}`] : []),
    ...(fields.phone ? [`Phone: ${formatWebsiteFormPhone(fields.phone)}`] : []),
    ...(fields.email ? [`Email: ${fields.email}`] : []),
    ...fields.extra.map((item) => `${item.label}: ${item.value}`),
    ...(fields.pageUrl ? [`Sent from: ${fields.pageUrl}`] : []),
    ...(fields.utm.source ? [`Campaign: ${[fields.utm.source, fields.utm.medium, fields.utm.campaign].filter(Boolean).join(" / ")}`] : []),
  ];
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 4000);
}

/**
 * "https://www.Example.com/contact" -> "https://www.example.com". Only
 * http(s) origins with a real host; anything else is null.
 */
export function normalizeWebsiteOrigin(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let text = value.trim();
  if (!text) return null;
  if (!/^https?:\/\//i.test(text)) text = `https://${text}`;
  try {
    const url = new URL(text);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!/^[a-z0-9.-]+$/i.test(url.hostname) || (!url.hostname.includes(".") && url.hostname !== "localhost")) return null;
    return url.origin.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Parses the owner's list (one per line or comma separated). Adds the
 * www./bare twin of each host, because shops are often reachable at both.
 */
export function parseAllowedOrigins(value: unknown): { ok: true; origins: string[] } | { ok: false; error: string } {
  const items = typeof value === "string" ? value.split(/[\s,]+/) : Array.isArray(value) ? value : [];
  const origins = new Set<string>();
  for (const item of items) {
    if (typeof item !== "string" || !item.trim()) continue;
    const origin = normalizeWebsiteOrigin(item);
    if (!origin) return { ok: false, error: `"${String(item).slice(0, 60)}" is not a website address.` };
    origins.add(origin);
    const url = new URL(origin);
    if (url.hostname !== "localhost") {
      const twin = url.hostname.startsWith("www.") ? url.hostname.slice(4) : `www.${url.hostname}`;
      origins.add(`${url.protocol}//${twin}${url.port ? `:${url.port}` : ""}`);
    }
  }
  const list = [...origins];
  if (list.length > WEBSITE_FORM_MAX_ORIGINS) return { ok: false, error: `Up to ${WEBSITE_FORM_MAX_ORIGINS / 2} websites.` };
  return { ok: true, origins: list };
}

/** May a browser on `origin` send? An empty list = any website. A missing origin (a server) is allowed. */
export function isOriginAllowed(origin: string | null, allowed: readonly string[]): boolean {
  if (allowed.length === 0) return true;
  if (!origin) return true;
  const normalized = normalizeWebsiteOrigin(origin);
  return normalized !== null && allowed.includes(normalized);
}

/** The owner's list as they would type it: hosts, one per www./bare pair. */
export function allowedOriginsForDisplay(origins: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const origin of origins) {
    let host: string;
    try {
      host = new URL(origin).host;
    } catch {
      continue;
    }
    const bare = host.replace(/^www\./, "");
    if (seen.has(bare)) continue;
    seen.add(bare);
    out.push(host);
  }
  return out;
}
