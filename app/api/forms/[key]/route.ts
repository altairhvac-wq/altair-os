import { NextResponse } from "next/server";
import { enforcePublicRateLimit, rateLimitMessage, resolveRequestAddress } from "@/lib/security/public-rate-limit";
import { getWebsiteFormByKey, isWebsiteForms232Installed } from "@/lib/website-forms/forms";
import { createWebsiteFormLead } from "@/lib/website-forms/receive";
import {
  isOriginAllowed,
  isWebsiteFormKey,
  normalizeWebsiteOrigin,
  validateWebsiteFormSubmission,
  WEBSITE_FORM_TRAP_FIELD,
} from "@/shared/types/website-form";

/**
 * POST /api/forms/<key>: a shop's own website sends a request in as a lead
 * (Website Form, migration 232).
 *
 * ============ NOBODY HERE HAS AN ACCOUNT ============
 * This route is its own boundary. The key is public by design; it only ever
 * creates a lead in the company whose row it finds. Before anything is
 * stored:
 *   - the key must have the right shape and an ENABLED row;
 *   - a browser's Origin must be on the shop's list, when the shop set one
 *     (a request with no Origin, from a server, is allowed: the list is a
 *     browser-side fence, the rate limits are the real one);
 *   - the hidden trap field must be empty (filled = a script, answered as if
 *     it worked, nothing stored);
 *   - three rate limits (address, inbox, the form itself); an unavailable
 *     limiter refuses, because this sends mail.
 *
 * Accepts JSON (fetch from the shop's site) or an ordinary form post. A form
 * post that names `redirect` (on the same website as the request) is sent
 * back there with ?sent=1; otherwise it gets the small JSON answer.
 *
 * CORS: an allowed browser origin is echoed back; nothing here reads
 * cookies or credentials, so no credentials header is sent.
 */

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16_000;

type Answer = { ok: boolean; message?: string; errors?: Record<string, string> };

function corsHeaders(origin: string | null, allowed: readonly string[] | null): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
    "Cache-Control": "no-store",
  };
  if (origin && (allowed === null || isOriginAllowed(origin, allowed))) {
    headers["Access-Control-Allow-Origin"] = normalizeWebsiteOrigin(origin) ?? origin;
  }
  return headers;
}

function answer(body: Answer, status: number, cors: Record<string, string>) {
  return NextResponse.json(body, { status, headers: cors });
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY_BYTES) return null;
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      const text = await request.text();
      if (text.length > MAX_BODY_BYTES) return null;
      const parsed: unknown = JSON.parse(text);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
    }
    if (type.includes("application/x-www-form-urlencoded") || type.includes("multipart/form-data")) {
      const form = await request.formData();
      const out: Record<string, unknown> = {};
      for (const [name, value] of form.entries()) {
        if (typeof value === "string") out[name] = value.slice(0, 4000);
      }
      return out;
    }
  } catch {
    return null;
  }
  return null;
}

/** Only back to the same website the request came from, and only http(s). */
function safeRedirect(value: unknown, origin: string | null): string | null {
  if (typeof value !== "string" || !origin) return null;
  try {
    const url = new URL(value);
    if (url.origin.toLowerCase() !== normalizeWebsiteOrigin(origin)) return null;
    url.searchParams.set("sent", "1");
    return url.toString();
  } catch {
    return null;
  }
}

export async function OPTIONS(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const origin = request.headers.get("origin");
  const key = (await params).key;
  if (!isWebsiteFormKey(key) || !(await isWebsiteForms232Installed())) {
    return new NextResponse(null, { status: 204, headers: corsHeaders(null, []) });
  }
  const form = await getWebsiteFormByKey(key);
  const allowed = form && form.enabled ? form.allowedOrigins : [];
  return new NextResponse(null, { status: 204, headers: corsHeaders(form && form.enabled ? origin : null, allowed) });
}

export async function POST(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const origin = request.headers.get("origin");
  const key = (await params).key;
  const unavailable = "This form is not taking requests right now. Please call the business instead.";

  if (!isWebsiteFormKey(key)) return answer({ ok: false, message: unavailable }, 404, corsHeaders(origin, null));
  if (!(await isWebsiteForms232Installed())) return answer({ ok: false, message: unavailable }, 503, corsHeaders(origin, null));

  const form = await getWebsiteFormByKey(key);
  if (!form || !form.enabled) return answer({ ok: false, message: unavailable }, 404, corsHeaders(origin, null));

  const cors = corsHeaders(origin, form.allowedOrigins);
  if (!isOriginAllowed(origin, form.allowedOrigins)) {
    return answer({ ok: false, message: "This website is not set up to send requests to this business." }, 403, cors);
  }

  const raw = await readBody(request);
  if (!raw) return answer({ ok: false, message: "The request could not be read. Please try again." }, 400, cors);

  const redirectTo = safeRedirect(raw.redirect, origin);
  const done = () => (redirectTo ? NextResponse.redirect(redirectTo, { status: 303, headers: cors }) : answer({ ok: true }, 200, cors));

  const trap = raw[WEBSITE_FORM_TRAP_FIELD];
  if (typeof trap === "string" && trap.trim() !== "") return done();

  const checked = validateWebsiteFormSubmission(raw);
  if (!checked.ok) {
    return answer({ ok: false, message: "A few details need another look.", errors: checked.errors as Record<string, string> }, 422, cors);
  }

  const limit = await enforcePublicRateLimit("public.website_form", {
    ip: await resolveRequestAddress(),
    email: checked.fields.email,
    token: form.companyId,
  });
  if (!limit.allowed) return answer({ ok: false, message: rateLimitMessage(limit) }, 429, cors);
  if (limit.degraded) return answer({ ok: false, message: "Requests are paused for a moment. Please try again shortly, or call." }, 503, cors);

  const result = await createWebsiteFormLead(form, checked.fields);
  if (!result.ok) return answer({ ok: false, message: "Your request could not be saved just now. Please try again in a few minutes, or call." }, 500, cors);
  return done();
}
