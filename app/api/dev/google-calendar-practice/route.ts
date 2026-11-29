import { NextResponse, type NextRequest } from "next/server";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { GOOGLE_CALENDAR_CALLBACK_PATH, GOOGLE_CALENDAR_SCOPE } from "@/lib/google-calendar/env-constants";
import { isGoogleCalendarFakeEnabled } from "@/lib/google-calendar/env";
import { getPracticeGoogle } from "@/lib/google-calendar/fake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Developer machine only: the practice Google's stand-in for Google's
 * consent screen, and a look at what is in the practice calendars.
 *
 * Answers 404 unless isGoogleCalendarFakeEnabled(), which is false in
 * production, on any Vercel deployment and against any database but scratch
 * (lib/google-calendar/env.ts). It holds no real data and calls nothing.
 *
 *   GET ?client_id&redirect_uri&state&code_challenge...   the consent page
 *   GET ...&decision=allow | allow_without_calendar | cancel
 *                                                         back to the callback
 *   GET ?view=calendars                                   the signed-in
 *                                                         person's practice
 *                                                         calendars, as JSON
 */

const NOT_FOUND = () => NextResponse.json({ error: "Not found" }, { status: 404 });

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

function practiceEmail(email: string | undefined, userId: string): string {
  const local = (email ?? "").split("@")[0]?.replace(/[^a-z0-9._+-]/gi, "") || `person-${userId.slice(0, 6)}`;
  return `${local}@practice-google.test`;
}

export async function GET(request: NextRequest) {
  if (!isGoogleCalendarFakeEnabled()) return NOT_FOUND();
  const context = await getActiveCompanyContext();
  if (!context) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const email = practiceEmail(context.user.email, context.user.id);
  const google = getPracticeGoogle();
  const params = request.nextUrl.searchParams;

  if (params.get("view") === "calendars") {
    return NextResponse.json({ account: email, calendars: google.snapshot().filter((calendar) => calendar.owner === email) });
  }

  // What a person can do on Google's side, to walk the card's other states:
  // delete the Altair jobs calendar, remove Altair's access, drag an event.
  const control = params.get("control");
  if (control) {
    const mine = google.calendarsOf(email);
    if (control === "delete_calendar") for (const calendar of mine) google.deleteCalendarAsUser(calendar.id);
    else if (control === "remove_access") {
      google.removeAccessAsUser(email);
      google.expireAccessTokens();
    } else if (control === "move_next_event") {
      // The newest calendar, its next upcoming event (the daily check and
      // Sync now rewrite the next two weeks).
      const calendar = mine[mine.length - 1];
      const now = Date.now();
      const next = calendar
        ? google
            .liveEvents(calendar.id)
            .filter((event) => Date.parse(String((event.start as { dateTime?: string } | undefined)?.dateTime)) >= now)
            .sort((a, b) => String((a.start as { dateTime?: string }).dateTime).localeCompare(String((b.start as { dateTime?: string }).dateTime)))[0]
        : undefined;
      if (!calendar || !next) return NextResponse.json({ ok: false, control });
      google.editEventAsUser(calendar.id, next.id, { summary: "Moved by hand in Google" });
      return NextResponse.json({ ok: true, control, eventId: next.id });
    } else return NOT_FOUND();
    return NextResponse.json({ ok: true, control });
  }

  const redirectUri = params.get("redirect_uri") ?? "";
  const state = params.get("state") ?? "";
  const challenge = params.get("code_challenge") ?? "";
  const clientId = params.get("client_id") ?? "";
  let redirect: URL;
  try {
    redirect = new URL(redirectUri);
  } catch {
    return NOT_FOUND();
  }
  // Only back to this app's own callback: never an open redirect.
  if (redirect.origin !== request.nextUrl.origin || redirect.pathname !== GOOGLE_CALENDAR_CALLBACK_PATH) return NOT_FOUND();
  if (params.get("scope") !== GOOGLE_CALENDAR_SCOPE || params.get("code_challenge_method") !== "S256" || !challenge || !state) {
    return NOT_FOUND();
  }

  const decision = params.get("decision");
  if (decision === "cancel") {
    redirect.searchParams.set("error", "access_denied");
    redirect.searchParams.set("state", state);
    return NextResponse.redirect(redirect, 302);
  }
  if (decision === "allow" || decision === "allow_without_calendar") {
    const grantCalendar = decision === "allow";
    const code = google.issueCode({ email, clientId, redirectUri, codeChallenge: challenge, grantCalendar });
    redirect.searchParams.set("code", code);
    redirect.searchParams.set("state", state);
    redirect.searchParams.set("scope", grantCalendar ? GOOGLE_CALENDAR_SCOPE : "");
    return NextResponse.redirect(redirect, 302);
  }

  const link = (value: string) => {
    const next = new URL(request.nextUrl.toString());
    next.searchParams.set("decision", value);
    return escapeHtml(next.pathname + next.search);
  };
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Practice Google</title>
<style>body{font:15px/1.5 system-ui,sans-serif;background:#f1f3f4;color:#202124;margin:0;padding:24px}main{max-width:440px;margin:40px auto;background:#fff;border-radius:12px;padding:28px;box-shadow:0 1px 3px rgba(0,0,0,.2)}h1{font-size:20px;margin:0 0 4px}p{margin:8px 0}.who{color:#5f6368}.box{border:1px solid #dadce0;border-radius:8px;padding:12px;margin:16px 0}a{display:inline-block;margin:6px 8px 0 0;padding:9px 16px;border-radius:6px;text-decoration:none;font-weight:600}.allow{background:#1a73e8;color:#fff}.other{border:1px solid #dadce0;color:#1a73e8}</style></head>
<body><main><p class="who">Practice Google · ${escapeHtml(email)}</p><h1>Altair Operating System wants access to your Google Account</h1>
<div class="box"><b>Make secondary Google calendars, and see, create, change, and delete events on them</b><p class="who">This is the developer stand-in for Google's consent screen. No real Google account is used.</p></div>
<a class="allow" href="${link("allow")}">Allow</a><a class="other" href="${link("allow_without_calendar")}">Allow without the calendar box</a><a class="other" href="${link("cancel")}">Cancel</a></main></body></html>`;
  return new NextResponse(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
