import type { ReactNode } from "react";
import type { PlatformAnalytics, TrafficSession } from "@/shared/types/platform-analytics";
import {
  AnalyticsPanel,
  BarList,
  DataTable,
  EmptyState,
  HowCounted,
  Kpi,
  KpiGrid,
  Notice,
  TrendChart,
} from "./AnalyticsPrimitives";
import {
  DASH,
  channelLabel,
  deltaText,
  deviceLabel,
  formatCount,
  formatDate,
  formatPercent,
  metricText,
} from "./analytics-format";

/**
 * The Website tab: the owner's five questions, in order (2026-11-29).
 *   1. How many real people came (today, yesterday, 7 and 30 days, trend)?
 *   2. Where did they come from (each tracked post, grouped by campaign)?
 *   3. What did they look at, which free tools did they use?
 *   4. Did they stay (on-screen time, only where it was measured)?
 *   5. Did they sign up or start a trial?
 * Every card says how it is counted. A number that cannot be measured
 * honestly reads "Not enough data yet", never 0.
 */

const PRIMARY = "#A4823A";
const SECONDARY = "#3F6B5C";
/** Fewer timed visits than this and a median says more about luck than about visitors. */
const MIN_TIMED_VISITS = 5;
const DAY_MS = 86_400_000;

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return DASH;
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

function formatHour(hour: string): string {
  const h = Number(hour);
  if (h === 0) return "12 AM";
  if (h === 12) return "Noon";
  return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

function visitSource(visit: TrafficSession): string {
  const tagged = [visit.utmSource, visit.utmCampaign, visit.utmContent].filter(Boolean).join(" / ");
  const where = tagged || visit.referrerHost;
  return where ? `${channelLabel(visit.channel)} · ${where}` : channelLabel(visit.channel);
}

function zoneName(zone: string): string {
  return zone.replace(/_/g, " ");
}

export function WebsiteTab({ data }: { data: PlatformAnalytics }) {
  const t = data.traffic;
  if (!t) {
    return (
      <AnalyticsPanel title="Website">
        <EmptyState
          title="Website figures appear here once tracking can be read"
          description="See docs/reference/platform-analytics.md."
        />
      </AnalyticsPanel>
    );
  }
  const zone = zoneName(t.timeZone);
  const trackingSinceMs = data.tracking.trackingSince ? Date.parse(data.tracking.trackingSince) : null;
  const generatedMs = Date.parse(data.generatedAt);
  /** A trend arrow only when tracking covered the whole period it compares against. */
  const covered = (daysBack: number) => trackingSinceMs != null && trackingSinceMs <= generatedMs - daysBack * DAY_MS;

  return (
    <>
      {/* ------------------------------------------------ 1. people */}
      {t.periods ? (
        <>
          <KpiGrid columns={4}>
            <Kpi
              label="People today"
              value={formatCount(t.periods.today.people)}
              hint={`${formatCount(t.periods.today.visits)} visits`}
              counted={`Different browsers that opened a page since midnight, ${zone} time.`}
            />
            <Kpi
              label="Yesterday"
              value={formatCount(t.periods.yesterday.people)}
              hint={`${formatCount(t.periods.yesterday.visits)} visits`}
              counted="The whole of yesterday, midnight to midnight."
            />
            <Kpi
              label="Last 7 days"
              value={formatCount(t.periods.last7Days.people)}
              delta={covered(14) ? deltaText(t.periods.last7Days.people, t.periods.previous7Days.people) : null}
              hint={covered(14) ? `vs ${formatCount(t.periods.previous7Days.people)} the week before` : `${formatCount(t.periods.last7Days.visits)} visits`}
              counted="The last 7 x 24 hours. Arrow compares with the 7 days before."
            />
            <Kpi
              label="Last 30 days"
              value={formatCount(t.periods.last30Days.people)}
              delta={covered(60) ? deltaText(t.periods.last30Days.people, t.periods.previous30Days.people) : null}
              hint={
                covered(60)
                  ? `vs ${formatCount(t.periods.previous30Days.people)} the 30 days before`
                  : `${formatCount(t.periods.last30Days.visits)} visits · tracking began ${formatDate(data.tracking.trackingSince)}`
              }
              counted="The last 30 days. No arrow until there are 60 days of tracking to compare."
            />
          </KpiGrid>
          <LeftOut data={data} />
        </>
      ) : (
        <>
          <Notice tone="warning" title="Automated visits are still counted here">
            Migration 227 is not applied yet, so link checkers and preview scanners count as visitors and time on site
            is not shown. Run 227 in Supabase to see the real number of people.
          </Notice>
          <KpiGrid columns={3}>
            <Kpi label="Visitors today" value={metricText(t.windows.today)} hint={`since midnight, ${zone}`} />
            <Kpi label="Visitors · 7 days" value={metricText(t.windows.last7Days)} />
            <Kpi label="Visitors · 30 days" value={metricText(t.windows.last30Days)} />
          </KpiGrid>
        </>
      )}

      <AnalyticsPanel
        eyebrow="Trend"
        title="People per day"
        description={`${data.range.label}, days in ${zone} time.`}
        counted="Different browsers that opened a page that day. Your own browsers and automated visits are left out."
      >
        <TrendChart
          labels={t.daily.map((p) => p.day)}
          series={[
            { key: "visitors", label: "People", color: PRIMARY, values: t.daily.map((p) => p.visitors) },
            { key: "pageviews", label: "Pages viewed", color: SECONDARY, values: t.daily.map((p) => p.pageviews) },
          ]}
          emptyTitle="No visits recorded in this period."
        />
      </AnalyticsPanel>

      {/* ------------------------------------------------ 2. where they came from */}
      <CampaignPanel data={data} />

      <div className="grid gap-3 lg:grid-cols-2">
        <AnalyticsPanel
          title="Channels"
          counted="Each person once, by how their first visit in the period arrived. Tagged links decide first, then the site that sent them."
        >
          <BarList rows={t.channels} valueLabel="People" labelFormatter={channelLabel} />
        </AnalyticsPanel>
        <AnalyticsPanel title="Sites that sent people" counted="Search engines, social apps and other sites, by the first visit in the period.">
          <BarList rows={t.referrers} valueLabel="People" emptyTitle="No referring sites in this period." />
        </AnalyticsPanel>
      </div>

      {/* ------------------------------------------------ 3. what they used */}
      <div className="grid gap-3 lg:grid-cols-2">
        <AnalyticsPanel title="Pages they looked at" counted="Page views and different people per page. A calculator changing its own address is the same page.">
          <BarList rows={t.topPages} valueLabel="Views" secondaryLabel="People" />
        </AnalyticsPanel>
        <AnalyticsPanel
          title="Free tools and buttons they used"
          counted="Deliberate actions: a calculator used, a template downloaded, the video played, a button pressed. How many times, and by how many people. Nothing anyone typed is recorded."
        >
          {t.actions === null ? (
            <p className="text-sm text-[#6B6255]">Not measured yet. Apply migration 209 in Supabase to start counting these.</p>
          ) : (
            <BarList rows={t.actions} valueLabel="Times" secondaryLabel="People" emptyTitle="No tools used in this period." />
          )}
          {t.emailList ? (
            <p className="mt-3 text-sm text-[#6B6255]">
              Email list today: <strong className="text-[#1F1B14]">{t.emailList.confirmed}</strong> confirmed,{" "}
              {t.emailList.pending} waiting to confirm.
            </p>
          ) : null}
        </AnalyticsPanel>
      </div>

      {/* ------------------------------------------------ 4. did they stay */}
      <StayPanel data={data} />

      {/* ------------------------------------------------ 5. did they sign up */}
      <SignupPanel data={data} />

      <VisitDetail data={data} />
    </>
  );
}

function LeftOut({ data }: { data: PlatformAnalytics }) {
  const x = data.traffic?.excluded;
  if (!x) return null;
  const automatedToday = x.automated?.today ?? 0;
  return (
    <p className="px-1 text-xs leading-relaxed text-[#4F4638]">
      <span className="font-semibold">Left out of every number on this page:</span>{" "}
      {x.automated ? (
        <>
          {formatCount(automatedToday)} automated browser{automatedToday === 1 ? "" : "s"} today and{" "}
          {formatCount(x.automated.visitors)} in {data.range.label.toLowerCase()} (link checkers and preview scanners: two
          new browsers opening the same page within 2 seconds, or a burst of new browsers from one address);{" "}
        </>
      ) : null}
      {formatCount(x.owner?.visitors ?? 0)} of your own browsers in {data.range.label.toLowerCase()} ({formatCount(x.markedBrowsers)}{" "}
      marked as yours). To mark a phone or laptop you never sign in on, open any page once with{" "}
      <code>?altair_analytics=off</code>.
    </p>
  );
}

type CampaignGroup = {
  campaign: string;
  visits: number;
  engaged: number;
  starts: number;
  signups: number;
  rows: NonNullable<NonNullable<PlatformAnalytics["traffic"]>["campaignLinks"]>;
};

function CampaignPanel({ data }: { data: PlatformAnalytics }) {
  const links = data.traffic?.campaignLinks;
  if (links == null) {
    return (
      <AnalyticsPanel
        eyebrow="Where they came from"
        title="Your tracked links"
        counted="Each person by the tagged link of their first visit (before migration 227: no per-post column)."
      >
        <DataTable
          headers={[{ label: "Source" }, { label: "Medium" }, { label: "Campaign" }, { label: "Visitors", align: "right" }, { label: "Signups", align: "right" }]}
          rows={data.acquisition.campaigns.map((row) => ({
            key: `${row.source}|${row.medium}|${row.campaign}`,
            cells: [row.source ?? DASH, row.medium ?? DASH, row.campaign ?? DASH, row.visitors == null ? DASH : formatCount(row.visitors), formatCount(row.signups)],
          }))}
          emptyTitle="No tagged campaign traffic yet"
        />
      </AnalyticsPanel>
    );
  }
  const groups = new Map<string, CampaignGroup>();
  for (const row of links) {
    const key = row.campaign ?? "(no campaign tag)";
    const group = groups.get(key) ?? { campaign: key, visits: 0, engaged: 0, starts: 0, signups: 0, rows: [] };
    group.visits += row.visits;
    group.engaged += row.engagedVisits;
    group.starts += row.signupStarts;
    group.signups += row.signups;
    group.rows.push(row);
    groups.set(key, group);
  }
  // Weekly campaigns (w1-, w2-, ...) first in week order, then the rest by visits.
  const weekly = (name: string) => /^w\d+-/i.test(name);
  const ordered = [...groups.values()].sort((a, b) => {
    if (weekly(a.campaign) !== weekly(b.campaign)) return weekly(a.campaign) ? -1 : 1;
    if (weekly(a.campaign)) return a.campaign.localeCompare(b.campaign, "en", { numeric: true });
    return b.visits - a.visits;
  });
  const tableRows: { key: string; cells: ReactNode[] }[] = [];
  for (const group of ordered) {
    tableRows.push({
      key: `g:${group.campaign}`,
      cells: [
        <span key="n" className="font-semibold text-[#17130E]">{group.campaign}</span>,
        <span key="v" className="font-semibold">{formatCount(group.visits)}</span>,
        formatCount(group.engaged),
        formatCount(group.starts),
        formatCount(group.signups),
      ],
    });
    for (const row of [...group.rows].sort((a, b) => b.visits - a.visits)) {
      const post = [row.source, row.medium, row.content].filter(Boolean).join(" · ") || DASH;
      tableRows.push({
        key: `r:${group.campaign}|${row.source}|${row.medium}|${row.content}`,
        cells: [<span key="n" className="pl-3 text-[#4F4638]">{post}</span>, formatCount(row.visits), formatCount(row.engagedVisits), formatCount(row.signupStarts), formatCount(row.signups)],
      });
    }
  }
  return (
    <AnalyticsPanel
      eyebrow="Where they came from"
      title="Your tracked links, by campaign and post"
      description="Each post's link on its own line (utm_content), under its campaign (utm_campaign)."
      counted="Visits that arrived on a tagged link, by that visit's own tags, so someone who came from two posts counts for both. Stayed = 10+ seconds on screen, 2+ pages or used something. A campaign that is not listed had no real visits in this period."
    >
      <DataTable
        headers={[
          { label: "Campaign / post" },
          { label: "Visits", align: "right" },
          { label: "Stayed", align: "right" },
          { label: "Started sign-up", align: "right" },
          { label: "Signed up", align: "right" },
        ]}
        rows={tableRows}
        emptyTitle="No visits from tagged links in this period"
        emptyDescription="Example link: https://www.altair-op.com/?utm_source=youtube&utm_medium=shorts&utm_campaign=w1-labor-rate&utm_content=short-mon"
      />
    </AnalyticsPanel>
  );
}

function StayPanel({ data }: { data: PlatformAnalytics }) {
  const t = data.traffic!;
  const e = t.engagement;
  const timed = e?.timedSessions ?? null;
  const enough = e != null && timed != null && timed >= MIN_TIMED_VISITS && e.medianSeconds != null;
  const timeValue = enough ? formatDuration(e!.medianSeconds) : "Not enough data yet";
  const timeHint =
    e == null
      ? "No visits in this period."
      : timed == null
        ? "Shown once migration 227 is applied."
        : `${formatCount(timed)} of ${formatCount(e.sessions)} visits reported a time${enough ? "" : ` (needs ${MIN_TIMED_VISITS})`}`;
  return (
    <AnalyticsPanel eyebrow="Did they stay" title="Time and attention">
      <KpiGrid columns={4}>
        <Kpi
          label="Time on the page"
          value={timeValue}
          hint={timeHint}
          counted={`Median seconds the pages were on screen, only for visits whose browser reported it${t.timeOnSiteSince ? ` (reports began ${formatDate(t.timeOnSiteSince)})` : ""}. Visits that never reported are left out, not counted as 0.`}
        />
        <Kpi
          label="Total time on screen"
          value={e?.totalSeconds != null && timed ? formatDuration(e.totalSeconds) : "Not enough data yet"}
          hint={e?.totalSeconds != null && timed ? "all timed visits together" : undefined}
          counted="Every timed visit's on-screen seconds added up."
        />
        <Kpi
          label="Visits that stayed"
          value={e ? formatPercent(e.sessions ? e.engagedSessions / e.sessions : null) : DASH}
          hint={e ? `${formatCount(e.engagedSessions)} of ${formatCount(e.sessions)} visits` : undefined}
          counted="10+ seconds, 2+ pages, or used something (a calculator, the video, a button)."
        />
        <Kpi
          label="Pages per visit"
          value={e?.avgPages == null ? DASH : e.avgPages.toFixed(1)}
          counted="A visit ends after 30 minutes with nothing happening, in every tab."
        />
      </KpiGrid>
    </AnalyticsPanel>
  );
}

function SignupPanel({ data }: { data: PlatformAnalytics }) {
  const wanted = ["visit", "pricing", "signup_started", "signup_completed", "trial"];
  const labels: Record<string, string> = {
    visit: "People on the website",
    pricing: "Looked at pricing",
    signup_started: "Started the sign-up form",
    signup_completed: "Signed up",
    trial: "Trial started",
  };
  const steps = data.acquisition.funnel.filter((step) => wanted.includes(step.key));
  const sources = data.marketing.channels.filter((row) => row.signups > 0);
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <AnalyticsPanel
        eyebrow="Did they sign up"
        title="From visit to trial"
        description={data.range.label}
        counted="The first three from website tracking (people). Sign-ups and trials from the accounts and companies created in the period, your own test sign-ups left out."
      >
        <ul className="space-y-1.5">
          {steps.map((step) => (
            <li key={step.key} className="flex items-baseline justify-between gap-3 border-t border-[rgba(119,89,27,0.12)] pt-1.5 text-sm first:border-t-0 first:pt-0">
              <span className="text-[#17130E]">{labels[step.key] ?? step.label}</span>
              <span className="tabular-nums font-semibold text-[#17130E]">{step.count == null ? DASH : formatCount(step.count)}</span>
            </li>
          ))}
        </ul>
      </AnalyticsPanel>
      <AnalyticsPanel
        title="Where sign-ups came from"
        counted="The first visit ever on the browser that signed up, saved with the account. Unknown = signed up before tracking or with tracking blocked."
      >
        {sources.length === 0 ? (
          <EmptyState title="No sign-ups in this period." />
        ) : (
          <DataTable
            headers={[{ label: "Channel" }, { label: "Signed up", align: "right" }, { label: "Used the app", align: "right" }, { label: "Paying", align: "right" }]}
            rows={sources.map((row) => ({
              key: row.channel,
              cells: [channelLabel(row.channel), formatCount(row.signups), formatCount(row.activated), formatCount(row.paid)],
            }))}
            emptyTitle="No sign-ups in this period."
          />
        )}
        {data.acquisition.campaigns.some((row) => row.signups > 0) ? (
          <p className="mt-2 text-xs text-[#4F4638]">
            Tagged links behind sign-ups:{" "}
            {data.acquisition.campaigns
              .filter((row) => row.signups > 0)
              .map((row) => `${[row.source, row.campaign].filter(Boolean).join(" / ")} (${row.signups})`)
              .join(", ")}
            .
          </p>
        ) : null}
      </AnalyticsPanel>
    </div>
  );
}

function VisitDetail({ data }: { data: PlatformAnalytics }) {
  const t = data.traffic!;
  const zone = zoneName(t.timeZone);
  const totalReturning = t.returning ? t.returning.newVisitors + t.returning.returningVisitors : 0;
  const visitTime = new Intl.DateTimeFormat("en-US", {
    timeZone: t.timeZone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return (
    <>
      {t.landingPages.length > 0 || t.exitPages.length > 0 ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <AnalyticsPanel title="First page of each visit" counted="Left = under 10 seconds, one page, used nothing.">
            <DataTable
              headers={[
                { label: "Page" },
                { label: "Visits", align: "right" },
                { label: "Left", align: "right" },
                { label: "Started sign-up", align: "right" },
                { label: "Signed up", align: "right" },
              ]}
              rows={t.landingPages.map((row) => ({
                key: row.path,
                cells: [
                  row.path,
                  formatCount(row.sessions),
                  formatPercent(row.sessions ? row.bounces / row.sessions : null),
                  formatCount(row.signupStarts),
                  formatCount(row.signups),
                ],
              }))}
              emptyTitle="No visits in this period."
            />
          </AnalyticsPanel>
          <AnalyticsPanel title="Last page before leaving" counted="Only visits that saw more than one page.">
            <BarList rows={t.exitPages} valueLabel="Visits" emptyTitle="No multi-page visits yet." />
          </AnalyticsPanel>
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-2">
        <AnalyticsPanel title="Devices" counted="Each person once, by the device of their first visit in the period.">
          <BarList rows={t.devices} valueLabel="People" labelFormatter={deviceLabel} />
        </AnalyticsPanel>
        <AnalyticsPanel
          title="New and returning"
          counted="Returning = a new visit 30+ minutes after their first one. Phones and the browsers inside YouTube, Facebook and TikTok often forget a visitor, so the real number is at least this."
        >
          {t.returning ? (
            <div className="grid grid-cols-2 gap-2.5">
              <Kpi label="New" value={formatCount(t.returning.newVisitors)} hint={formatPercent(totalReturning ? t.returning.newVisitors / totalReturning : null)} />
              <Kpi label="Returning" value={formatCount(t.returning.returningVisitors)} hint={formatPercent(totalReturning ? t.returning.returningVisitors / totalReturning : null)} />
            </div>
          ) : (
            <EmptyState title="Not measured yet." />
          )}
        </AnalyticsPanel>
      </div>

      {t.hourly.some((h) => h.visitors > 0) ? (
        <AnalyticsPanel title="When people arrive" counted={`People by hour of day, ${zone} time.`}>
          <TrendChart
            labels={t.hourly.map((h) => String(h.hour))}
            series={[{ key: "visitors", label: "People", color: PRIMARY, values: t.hourly.map((h) => h.visitors) }]}
            formatLabel={formatHour}
          />
        </AnalyticsPanel>
      ) : null}

      {t.recentSessions.length > 0 ? (
        <AnalyticsPanel
          eyebrow="Visits"
          title="Recent visits, one by one"
          description={`Newest first (up to 100), times in ${zone}.`}
          counted="Anonymous: no names, addresses or IPs are stored. Time is “—” when the browser never reported it."
        >
          <DataTable
            headers={[
              { label: "When" },
              { label: "Came from" },
              { label: "Device" },
              { label: "Pages in order" },
              { label: "Time", align: "right" },
              { label: "Outcome" },
            ]}
            rows={t.recentSessions.map((visit, index) => ({
              key: `${visit.startedAt}-${index}`,
              cells: [
                visitTime.format(new Date(visit.startedAt)),
                visitSource(visit),
                `${deviceLabel(visit.device)}${visit.isReturning ? " · returning" : visit.isReturning === false ? " · new" : ""}`,
                visit.paths.join(" → ") + (visit.pages > visit.paths.length ? " → …" : ""),
                visit.seconds != null ? formatDuration(visit.seconds) : DASH,
                visit.signupCompleted ? "Signed up" : visit.signupStarted ? "Started sign-up" : visit.engaged ? "Stayed" : "Left",
              ],
            }))}
            emptyTitle="No visits in this period."
          />
        </AnalyticsPanel>
      ) : null}
      <HowCounted text="Bots, crawlers, Google's inspection tools and automated browsers are never recorded. Customers opening estimate or invoice links, sign-in pages and signed-in app use are not website visits." />
    </>
  );
}
