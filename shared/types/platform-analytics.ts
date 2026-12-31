import type { LabSummary } from "@/shared/lib/hvac-lab/analytics";
import type { StoreSummary } from "@/shared/lib/store/analytics";
import type { AnalyticsRangeKey, FunnelStep, MetricValue } from "@/shared/lib/analytics/platform-metrics";

/**
 * Platform analytics page model (platform admins only).
 *
 * Every figure says where it comes from (`basis`) and an unmeasurable figure
 * is `unavailable` with a reason rather than 0 — see platform-metrics.ts.
 */

export type DailyPoint = { day: string; value: number };

export type NamedCount = { label: string; value: number; secondary?: number };

export type PlatformAnalyticsTracking = {
  /** Migration 202 applied and readable. */
  available: boolean;
  /** True only when the tracking setup is not there. False when it is there but the figures failed to load. */
  missing: boolean;
  reason: string | null;
  trackingSince: string | null;
  lastEventAt: string | null;
  /**
   * True when tracking existed for the whole selected range. False when it
   * began part-way through (earlier visits were never recorded) or has no
   * events yet — tracked figures are then partial, and the page says so.
   */
  coversRange: boolean;
};

export type PlatformAnalyticsTraffic = {
  windows: { today: MetricValue; last7Days: MetricValue; last30Days: MetricValue };
  visitors: MetricValue;
  pageviews: MetricValue;
  sessions: MetricValue;
  daily: { day: string; visitors: number; pageviews: number; sessions: number | null }[];
  topPages: NamedCount[];
  referrers: NamedCount[];
  channels: NamedCount[];
  devices: NamedCount[];
  returning: { newVisitors: number; returningVisitors: number; unknownVisitors: number } | null;
  /**
   * People (browsers) and visits that opened a website page, per window, with
   * the period before for the trend (migration 227). Days are in `timeZone`.
   * Null until 227 is applied.
   */
  periods: {
    today: PeoplePeriod;
    yesterday: PeoplePeriod;
    last7Days: PeoplePeriod;
    previous7Days: PeoplePeriod;
    last30Days: PeoplePeriod;
    previous30Days: PeoplePeriod;
  } | null;
  /**
   * Browsers left out of every figure above: the owner's own (206) and, since
   * 227, automated ones (link checkers, preview scanners). The split is null
   * before 227.
   */
  excluded: {
    visitors: number;
    pageviews: number;
    markedBrowsers: number;
    owner: { visitors: number; pageviews: number } | null;
    automated: { visitors: number; pageviews: number; today: number } | null;
  } | null;
  /** One row per tracked link (utm tags of the visit itself, 227). Null before 227. */
  campaignLinks: CampaignLinkRow[] | null;
  /** First time-on-page report ever recorded (217); time before it was never measured. */
  timeOnSiteSince: string | null;
  /** Per-visit engagement (migration 206); null before 206 or with no visits. */
  engagement: {
    sessions: number;
    bouncedSessions: number;
    avgPages: number | null;
    /** Median on-screen time over timed visits only (227); null before 227 or with none timed. */
    medianSeconds: number | null;
    /** Visits that reported their on-screen time (227); null before 227. */
    timedSessions: number | null;
    /** Visits that stayed 10+ seconds, saw 2+ pages or did something. */
    engagedSessions: number;
    /** Total on-screen seconds over timed visits (227); null before 227. */
    totalSeconds: number | null;
  } | null;
  landingPages: { path: string; sessions: number; bounces: number; signupStarts: number; signups: number }[];
  exitPages: NamedCount[];
  /** Visitors by hour of day in `timeZone`. Empty before 206. */
  hourly: { hour: number; visitors: number }[];
  timeZone: string;
  /** The latest visits, one row each, newest first (at most 100). */
  recentSessions: TrafficSession[];
  /**
   * What visitors did (migration 209): video plays, trial-button presses,
   * calculator use, downloads. `value` is how many times, `secondary` how
   * many different visitors. Null before 209 is applied.
   */
  actions: NamedCount[] | null;
  /**
   * The Resource Center email list as it stands now (not for the period):
   * people who confirmed, and people who ticked the box but have not pressed
   * the link yet. Null before 209 is applied.
   */
  emailList: { confirmed: number; pending: number } | null;
};

export type TrafficSession = {
  startedAt: string;
  channel: string;
  referrerHost: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  device: string;
  isReturning: boolean | null;
  pages: number;
  /** On-screen seconds; null when the browser never reported it (not measured, not zero). */
  seconds: number | null;
  utmContent: string | null;
  paths: string[];
  signupStarted: boolean;
  signupCompleted: boolean;
  /** Stayed 10+ seconds, saw 2+ pages or did something (217); otherwise a bounce. */
  engaged: boolean;
};

export type PeoplePeriod = { people: number; visits: number };

export type CampaignLinkRow = {
  campaign: string | null;
  source: string | null;
  medium: string | null;
  content: string | null;
  visits: number;
  visitors: number;
  engagedVisits: number;
  signupStarts: number;
  signups: number;
  timedVisits: number;
  timedSecondsTotal: number | null;
};

export type CampaignRow = {
  source: string | null;
  medium: string | null;
  campaign: string | null;
  /** Tracked visitors (null before tracking). */
  visitors: number | null;
  signups: number;
  activated: number;
  paid: number;
};

export type ChannelRow = {
  channel: string;
  visitors: number | null;
  signups: number;
  activated: number;
  paid: number;
};

export type PlatformAnalyticsAcquisition = {
  funnel: FunnelStep[];
  bottleneck: FunnelStep | null;
  signupsDaily: DailyPoint[];
  campaigns: CampaignRow[];
};

export type InactiveTrialRow = {
  companyId: string;
  companyName: string;
  trialEndsAt: string | null;
  daysLeft: number | null;
  lastActivityAt: string | null;
};

export type PlatformAnalyticsProduct = {
  dau: MetricValue;
  wau: MetricValue;
  mau: MetricValue;
  /** "tracking" = app pageviews; "sign_in" = last sign-in time (undercounts long sessions). */
  activeUserBasis: "tracking" | "sign_in";
  dailyActiveUsers: DailyPoint[] | null;
  activeCompanies: number;
  activeCompaniesPrevious: number;
  returningCompanies: number;
  created: {
    jobs: { current: number; previous: number };
    estimates: { current: number; previous: number };
    invoices: { current: number; previous: number };
    customers: { current: number; previous: number };
  };
  createdDaily: { day: string; jobs: number; estimates: number; invoices: number }[];
  features: NamedCount[] | null;
  modules: NamedCount[];
  onboarding: { label: string; companies: number; share: number | null }[];
  trials: {
    active: number;
    engaged: number;
    inactive: InactiveTrialRow[];
  };
};

export type ExpiringTrialRow = {
  companyId: string;
  companyName: string;
  trialEndsAt: string;
  daysLeft: number;
  hasCard: boolean;
};

export type PlatformAnalyticsRevenue = {
  payingCompanies: number;
  activeTrials: number;
  trialsWithCard: number;
  expiringTrials: ExpiringTrialRow[];
  trialToPaid: { converted: number; eligible: number; rate: number | null };
  mrrCents: MetricValue;
  /** True when some MRR came from the catalog list price, not a Stripe price on record. */
  mrrEstimated: boolean;
  arrCents: MetricValue;
  cancellations: number;
  failedPayments: number;
  churnRate: number | null;
  collectedCents: MetricValue;
  collectedMonthly: DailyPoint[];
  /** Customer invoice payments processed through Altair (not Altair's revenue). */
  customerPaymentsProcessed: number;
};

export type PlatformAnalyticsMarketing = {
  channels: ChannelRow[];
  campaigns: CampaignRow[];
  attributedSignups: number;
  totalSignups: number;
};

export type HealthIndicator = {
  label: string;
  status: "healthy" | "warning" | "critical" | "unknown";
  detail: string;
};

export type PlatformAnalyticsOverview = {
  newCompanies: { current: number; previous: number };
  activeCompanies: number;
  payingCompanies: number;
  activeTrials: number;
  mrrCents: MetricValue;
  trialEngagement: number | null;
  retention: number | null;
  signups: { current: number; previous: number };
  bottleneck: { label: string; fromPrevious: number | null } | null;
  insights: string[];
  health: HealthIndicator[];
  newCompaniesDaily: DailyPoint[];
};

export type PlatformAnalytics = {
  generatedAt: string;
  range: { key: AnalyticsRangeKey; label: string; fromIso: string; toIso: string };
  tracking: PlatformAnalyticsTracking;
  excludedInternalCompanies: number;
  diagnostics: string[];
  overview: PlatformAnalyticsOverview;
  traffic: PlatformAnalyticsTraffic | null;
  acquisition: PlatformAnalyticsAcquisition;
  product: PlatformAnalyticsProduct;
  revenue: PlatformAnalyticsRevenue;
  marketing: PlatformAnalyticsMarketing;
  /** The HVAC Lab's play (2026-12-22): null while the engagement counts (migration 209) aren't readable. */
  hvacLab: LabSummary | null;
  /** The tool store (2026-12-24): visits, tools opened and shop clicks, never sales. Null under the same rule. */
  toolStore: StoreSummary | null;
};
