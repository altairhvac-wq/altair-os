import Link from "next/link";
import { ArrowLeft, Clock, Monitor, Smartphone, Tablet } from "lucide-react";
import { MasterContentStack, MasterPageHeader, MasterShellPage } from "@/shared/design-system/shell";
import { pt } from "@/shared/components/platform-admin/north-star-m13/platform-north-star-styles";
import type { VisitorLog } from "@/lib/database/services/visitor-log";
import { findOpenLesson } from "@/shared/lib/resources/school";
import type { TrafficSession } from "@/shared/types/platform-analytics";
import { formatDuration } from "./WebsiteTab";

/**
 * /platform/analytics/visitors: what each person did, one card per visit,
 * built for the owner's phone (2026-12-17). Opens on today; quick buttons and
 * two dates for anything else. The three things he reads first on every card:
 * how they found the site, the pages in order, and how long they stayed.
 */

const PAGE_NAMES: Readonly<Record<string, string>> = {
  "/": "Home page",
  "/school": "HVAC School",
  "/hvac-lab": "HVAC Lab",
  "/pricing": "Pricing",
  "/signup": "Sign-up",
  "/login": "Sign in",
  "/how-it-works": "How it works",
  "/hvac-software": "HVAC software",
  "/resources": "Free tools",
  "/resources/library": "Business videos",
  "/insights": "Articles",
  "/directory": "Contractor directory",
  "/about": "About",
  "/contact": "Contact",
  "/utah/practice-exam": "Utah license practice exam",
  "/resources/epa-608-practice-test": "EPA 608 practice test",
};

/** Words that keep their capitals when a page name is made from its address. */
const CAPS: Readonly<Record<string, string>> = { hvac: "HVAC", epa: "EPA", pt: "PT", seer: "SEER", seer2: "SEER2", utah: "Utah", qbo: "QBO", vfd: "VFD", rtu: "RTU", ac: "AC" };

/** A page address in plain words: "HVAC School", "School lesson: Volts, Amps and Ohms". */
export function pageName(path: string): string {
  const clean = path.split("?")[0].replace(/\/$/, "") || "/";
  if (PAGE_NAMES[clean]) return PAGE_NAMES[clean];
  const lesson = clean.match(/^\/school\/([a-z0-9-]+)$/);
  if (lesson) {
    const found = findOpenLesson(lesson[1]);
    return `School lesson: ${found ? found.lesson.title : lesson[1].replace(/-/g, " ")}`;
  }
  const refrigerant = clean.match(/\/pt-chart\/(r-\d+[a-z]?)$/);
  if (refrigerant) return `${refrigerant[1].toUpperCase()} PT chart`;
  const words = (clean.split("/").filter(Boolean).pop() ?? clean).split("-").map((w) => CAPS[w] ?? w);
  const nice = words.join(" ");
  return `${clean.startsWith("/resources/") ? "Tool: " : clean.startsWith("/insights/") ? "Article: " : clean.startsWith("/directory/") ? "Directory: " : ""}${nice.charAt(0).toUpperCase()}${nice.slice(1)}`;
}

const HOSTS: readonly (readonly [RegExp, string])[] = [
  [/chatgpt|openai/, "ChatGPT"],
  [/perplexity/, "Perplexity"],
  [/googlequicksearchbox/, "Google app"],
  [/google\./, "Google search"],
  [/bing\./, "Bing search"],
  [/duckduckgo/, "DuckDuckGo"],
  [/yahoo/, "Yahoo search"],
  [/youtube|youtu\.be/, "YouTube"],
  [/facebook|fb\.|messenger/, "Facebook"],
  [/instagram/, "Instagram"],
  [/tiktok/, "TikTok"],
  [/linkedin|lnkd/, "LinkedIn"],
  [/reddit/, "Reddit"],
  [/officeapps|office\.com|sharepoint/, "A link in an Office file (Excel or Word)"],
];

/** How a visit found the site, the way a person would say it. */
export function foundBy(v: TrafficSession): string {
  const tagged = (v.utmSource ?? "").toLowerCase();
  const host = (v.referrerHost ?? "").toLowerCase();
  for (const [re, name] of HOSTS) {
    if (re.test(tagged) || re.test(host)) {
      const post = v.utmContent ? ` (${v.utmContent.replace(/[_-]+/g, " ")})` : "";
      return `${name}${v.utmSource ? post : ""}`;
    }
  }
  if (v.utmSource) return [v.utmSource, v.utmCampaign].filter(Boolean).join(" · ");
  if (host) return host.replace(/^www\./, "");
  if (v.channel === "direct") return "Direct or an app link";
  if (v.channel === "internal") return "From our own site";
  return "Unknown";
}

function outcome(v: TrafficSession): { readonly text: string; readonly tone: string } {
  if (v.signupCompleted) return { text: "Signed up", tone: "bg-emerald-700 text-white" };
  if (v.signupStarted) return { text: "Started sign-up", tone: "bg-sky-100 text-sky-900" };
  if (v.engaged) return { text: "Stayed", tone: "bg-emerald-100 text-emerald-900" };
  return { text: "Left quickly", tone: "bg-stone-200 text-stone-700" };
}

function DeviceIcon({ device }: { readonly device: string }) {
  const Icon = device === "mobile" ? Smartphone : device === "tablet" ? Tablet : Monitor;
  return <Icon aria-hidden="true" className="h-3.5 w-3.5" />;
}

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function tally(values: readonly string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

const chip = "inline-flex min-h-10 items-center rounded-lg px-3 text-[13px] font-semibold transition-colors";
const chipOff = "border border-[rgba(119,89,27,0.18)] bg-[#FFF9EA] text-[#4F4638] hover:text-[#17130E]";
const chipOn = "bg-[#17130E] text-[#FFF9EA]";

export function VisitorLogView({ log, today, onlyStayed }: { readonly log: VisitorLog; readonly today: string; readonly onlyStayed: boolean }) {
  const href = (from: string, to: string, stayed = onlyStayed) => `/platform/analytics/visitors?from=${from}&to=${to}${stayed ? "&only=stayed" : ""}`;
  const quick = [
    { label: "Today", from: today, to: today },
    { label: "Yesterday", from: addDays(today, -1), to: addDays(today, -1) },
    { label: "Last 7 days", from: addDays(today, -6), to: today },
    { label: "Last 30 days", from: addDays(today, -29), to: today },
  ];
  const time = new Intl.DateTimeFormat("en-US", { timeZone: log.timeZone, hour: "numeric", minute: "2-digit", ...(log.from !== log.to ? { month: "short", day: "numeric" } : {}) });
  const dayLabel = (d: string) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(new Date(`${d}T12:00:00Z`));
  const shown = onlyStayed ? log.list.filter((v) => v.engaged) : log.list;
  const stayed = log.list.filter((v) => v.engaged).length;
  const mid = median(log.list.flatMap((v) => (v.seconds == null ? [] : [v.seconds])));
  const sources = tally(log.list.map(foundBy));
  const landings = tally(log.list.map((v) => pageName(v.paths[0] ?? "/")));
  const capped = log.visits > log.list.length;

  return (
    <MasterShellPage density="compact" className={pt.pageCanvas}>
      <MasterPageHeader
        eyebrow="Analytics"
        title="Visitors"
        subtitle="How each person found the site, what they opened, and how long they stayed."
        density="compact"
        surfaceVariant="northStar"
        className={`north-star-platform-page-header ${pt.pageHeader}`}
        eyebrowClassName={pt.pageHeaderEyebrow}
        titleClassName={pt.pageHeaderTitle}
        subtitleClassName={pt.pageHeaderSubtitle}
      />
      <MasterContentStack density="compact" className={pt.workspaceStack}>
        <div className="flex flex-col gap-2.5">
          <Link href="/platform/analytics?tab=traffic" className="inline-flex min-h-9 items-center gap-1.5 self-start text-[13px] font-semibold text-[#77591B] hover:underline">
            <ArrowLeft aria-hidden="true" className="h-4 w-4" /> All analytics
          </Link>
          <nav aria-label="Days" className="flex flex-wrap gap-1.5">
            {quick.map((q) => (
              <Link key={q.label} href={href(q.from, q.to)} aria-current={q.from === log.from && q.to === log.to ? "true" : undefined} className={`${chip} ${q.from === log.from && q.to === log.to ? chipOn : chipOff}`}>
                {q.label}
              </Link>
            ))}
          </nav>
          <form action="/platform/analytics/visitors" className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col text-[12px] font-semibold text-[#4F4638]">
              From
              <input type="date" name="from" defaultValue={log.from} max={today} className="mt-1 min-h-10 rounded-lg border border-[rgba(119,89,27,0.25)] bg-white px-2 text-[14px] text-[#17130E]" />
            </label>
            <label className="flex flex-col text-[12px] font-semibold text-[#4F4638]">
              To
              <input type="date" name="to" defaultValue={log.to} max={today} className="mt-1 min-h-10 rounded-lg border border-[rgba(119,89,27,0.25)] bg-white px-2 text-[14px] text-[#17130E]" />
            </label>
            {onlyStayed ? <input type="hidden" name="only" value="stayed" /> : null}
            <button type="submit" className={`${chip} ${chipOn}`}>
              Show
            </button>
          </form>
        </div>

        {log.error ? <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[14px] text-amber-950">{log.error}</p> : null}

        <section aria-label="Summary" className={`${pt.sectionSurface} p-3.5 sm:p-4`}>
          <p className="text-[13px] font-semibold text-[#4F4638]">{log.from === log.to ? dayLabel(log.from) : `${dayLabel(log.from)} to ${dayLabel(log.to)}`}</p>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
            {[
              ["People", String(log.people)],
              ["Visits", String(log.visits)],
              ["Stayed", `${stayed} of ${log.list.length}`],
              ["Typical time", mid == null ? "—" : formatDuration(mid)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-[12px] text-[#6B6255]">{k}</dt>
                <dd className="text-[22px] font-semibold tabular-nums text-[#17130E]">{v}</dd>
              </div>
            ))}
          </dl>
          {sources.length ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Breakdown title="How they found us" rows={sources} />
              <Breakdown title="First page they saw" rows={landings} />
            </div>
          ) : null}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[16px] font-semibold text-[#17130E]">
            {shown.length} {shown.length === 1 ? "visit" : "visits"}, newest first
          </h2>
          <Link href={href(log.from, log.to, !onlyStayed)} className={`${chip} ${onlyStayed ? chipOn : chipOff}`}>
            {onlyStayed ? "Showing only visits that stayed" : "Only visits that stayed"}
          </Link>
        </div>
        {capped ? <p className="text-[12.5px] text-[#6B6255]">There were {log.visits} visits; the newest {log.list.length} are listed. Pick fewer days to see the rest.</p> : null}

        {shown.length === 0 ? (
          <p className={`${pt.sectionSurface} px-4 py-6 text-center text-[14px] text-[#4F4638]`}>No visits {onlyStayed ? "that stayed " : ""}in these days yet.</p>
        ) : (
          <ol className="grid gap-2.5 lg:grid-cols-2">
            {shown.map((v, i) => {
              const o = outcome(v);
              return (
                <li key={`${v.startedAt}-${i}`} className={`${pt.sectionSurface} p-3.5`}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-[#4F4638]">
                      <span className="font-semibold text-[#17130E]">{time.format(new Date(v.startedAt))}</span>
                      <span className="inline-flex items-center gap-1">
                        <DeviceIcon device={v.device} />
                        {v.device === "mobile" ? "Phone" : v.device === "tablet" ? "Tablet" : v.device === "desktop" ? "Computer" : "Device unknown"}
                      </span>
                      {v.isReturning ? <span>· came back</span> : v.isReturning === false ? <span>· first visit</span> : null}
                    </p>
                    <p className="inline-flex shrink-0 items-center gap-1 text-[17px] font-semibold tabular-nums text-[#17130E]">
                      <Clock aria-hidden="true" className="h-4 w-4 text-[#77591B]" />
                      {v.seconds == null ? "—" : formatDuration(v.seconds)}
                    </p>
                  </div>
                  <p className="mt-1.5 text-[14.5px] text-[#17130E]">
                    <span className="text-[#6B6255]">Found us: </span>
                    <b>{foundBy(v)}</b>
                  </p>
                  <ol className="mt-2 space-y-1 border-l-2 border-[#E4D3A8] pl-3 text-[14px] leading-snug text-[#2B251C]">
                    {v.paths.map((p, k) => (
                      <li key={`${p}-${k}`}>{pageName(p)}</li>
                    ))}
                    {v.pages > v.paths.length ? <li className="text-[#6B6255]">and {v.pages - v.paths.length} more</li> : null}
                  </ol>
                  <p className="mt-2.5">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${o.tone}`}>{o.text}</span>
                  </p>
                </li>
              );
            })}
          </ol>
        )}
        <p className="px-1 text-[11.5px] leading-snug text-[#6B6255]">
          Times in {log.timeZone.replace("_", " ")}. Time is what the page was on screen, “—” when the browser never reported it. Your own browsers and automated ones are
          left out, the same as the Website tab. Phone apps like TikTok and YouTube often hide where a visit came from, so those show as “Direct or an app link”.
        </p>
      </MasterContentStack>
    </MasterShellPage>
  );
}

function Breakdown({ title, rows }: { readonly title: string; readonly rows: readonly [string, number][] }) {
  const top = rows[0]?.[1] ?? 1;
  return (
    <div>
      <h3 className="text-[12.5px] font-semibold text-[#4F4638]">{title}</h3>
      <ul className="mt-1.5 space-y-1">
        {rows.slice(0, 6).map(([name, n]) => (
          <li key={name} className="relative overflow-hidden rounded-md bg-[#FBF7EF] px-2.5 py-1.5 text-[13.5px]">
            <span className="absolute inset-y-0 left-0 bg-[#F0E2BE]" style={{ width: `${Math.max(6, (n / top) * 100)}%` }} aria-hidden="true" />
            <span className="relative flex justify-between gap-3">
              <span className="truncate text-[#17130E]">{name}</span>
              <b className="tabular-nums text-[#17130E]">{n}</b>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
