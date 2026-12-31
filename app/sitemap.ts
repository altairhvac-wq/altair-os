import type { MetadataRoute } from "next";
import { listPublishedSitePages } from "@/lib/database/queries/marketing-site-pages";
import { listPublishedListingPaths } from "@/lib/directory/listings";
import { listIndexableHubPaths } from "@/lib/directory/places";
import { DIRECTORY_LIST_PATH, DIRECTORY_PATH, directoryListingPath } from "@/shared/types/directory";
import { SITE_PAGE_PATH_PREFIX } from "@/shared/types/site-page";
import { LANDING_PAGE_PATHS } from "@/shared/lib/site/landing-pages";
import { VIDEO_PAGE_PATH } from "@/shared/lib/site/commercial-video";
import { COMPETITOR_PAGE_PATHS } from "@/shared/lib/site/comparison-paths";
import { PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { RESOURCE_STATIC_PATHS, RESOURCES_PATH } from "@/shared/lib/resources/catalog";
import { COMPANY_PAGE_PATHS } from "@/shared/lib/site/about";
import { UTAH_PAGE_PATHS } from "@/shared/lib/site/utah-pages";
import { SCHOOL_PATH, schoolLessonPath } from "@/shared/lib/resources/school";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { PRICE_THE_CALL_PATH } from "@/shared/lib/site/price-the-call-path";
import { TOOL_CATALOG } from "@/shared/lib/store/catalog";
import { TOOL_GUIDES } from "@/shared/lib/store/guides";
import { TOOL_BAG_PATH, TOOL_BUILDER_PATH, TOOL_LAB_PATH, TOOLS_PATH, toolGuidePath, toolPath } from "@/shared/lib/store/paths";
import { searchableLessons } from "@/shared/lib/resources/school-search";
import { EXAM_BLUEPRINTS, practiceTopicPath, type UtahExamId } from "@/shared/lib/resources/exam-prep/blueprints";
import { questionsFor } from "@/shared/lib/resources/exam-prep/questions";
import { HELP_NOTES } from "@/shared/lib/help/all-notes";
import { HOW_TO_PATH, howToNotePath } from "@/shared/lib/help/paths";
import { ARTICLE_SOURCES, SOURCES_CHECKED } from "@/shared/lib/site/reference-sources";
import PAGE_DATES from "@/shared/lib/site/page-dates.json";

/**
 * The sitemap — the only place a published page announces itself.
 *
 * ============ ONE ORIGIN ============
 * The static entries use the same public origin robots.txt and the Open Graph
 * tags use (`PUBLIC_SITE_ORIGIN`). They used to be rebuilt from
 * `NEXT_PUBLIC_APP_URL`, so a deployment whose app URL differed from the
 * public name advertised one origin in the sitemap and another in robots and
 * the link previews. `ALTAIR_SITE_ORIGIN` still overrides, explicitly, for
 * the case the marketing site is served from a different host than the app —
 * the same override the page publisher honours.
 *
 * ============ WHY THE CANONICAL AND NOT A DERIVED URL ============
 * Each PAGE entry uses the canonical the publish RECORDED, not one rebuilt
 * from the slug here. The canonical was verified at publish time to address
 * that page on the configured origin, and rebuilding it means a second place
 * the site's address is decided — which is how a sitemap ends up advertising
 * URLs that redirect.
 *
 * Static routes are listed explicitly rather than crawled. A sitemap that
 * enumerates whatever files exist eventually lists an internal page nobody
 * meant to publish.
 */
export const dynamic = "force-dynamic";

function resolveSitemapOrigin(): string {
  const explicit = process.env.ALTAIR_SITE_ORIGIN?.trim().replace(/\/+$/g, "");
  // https only, host only — the same shape the page publisher accepts.
  if (explicit && /^https:\/\/[a-z0-9.-]+$/i.test(explicit)) return explicit;
  return PUBLIC_SITE_ORIGIN;
}

/**
 * The day a code-built page last changed, from shared/lib/site/page-dates.json
 * (written by scripts/generate-page-dates.mjs from the commit history). A page
 * the file does not know gets no date rather than a guessed one.
 */
const KNOWN_DATES: Readonly<Record<string, string>> = PAGE_DATES;

function lastModifiedFor(path: string): Date | undefined {
  const exact = KNOWN_DATES[path === "" ? "/" : path];
  const date =
    exact ??
    (path.startsWith("/utah/practice-exam/") ? KNOWN_DATES["/utah/practice-exam/*"] : path.startsWith("/school/") ? KNOWN_DATES["/school/*"] : undefined);
  return date ? new Date(`${date}T00:00:00.000Z`) : undefined;
}

/**
 * A database-stored guide changes when its row does, or when the source list
 * the template adds under it was last checked, whichever is later. The two
 * guides built as code routes take their date from the page-dates file.
 */
function articleLastModified(canonicalUrl: string, updatedAt: string): Date {
  const row = new Date(updatedAt);
  const path = new URL(canonicalUrl).pathname;
  const code = lastModifiedFor(path);
  if (code && code > row) return code;
  const slug = path.split("/").pop() ?? "";
  const checked = new Date(`${SOURCES_CHECKED.iso}T00:00:00.000Z`);
  return ARTICLE_SOURCES[slug] && checked > row ? checked : row;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = resolveSitemapOrigin();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${origin}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${origin}/pricing`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${origin}${VIDEO_PAGE_PATH}`, changeFrequency: "monthly", priority: 0.8 },
    ...COMPETITOR_PAGE_PATHS.map((path) => ({
      url: `${origin}${path}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...LANDING_PAGE_PATHS.map((path) => ({
      url: `${origin}${path}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    {
      url: `${origin}${SITE_PAGE_PATH_PREFIX}`,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    // The Resource Center: hub first, then its tools and indexes. Template
    // downloads are files, not pages, and are not listed.
    ...RESOURCE_STATIC_PATHS.map((path) => ({
      url: `${origin}${path}`,
      changeFrequency: "monthly" as const,
      priority: path === RESOURCES_PATH ? 0.7 : 0.6,
    })),
    // The HVAC School: one page, its curriculum changes as lessons are published.
    { url: `${origin}${SCHOOL_PATH}`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${origin}${HVAC_LAB_PATH}`, changeFrequency: "monthly", priority: 0.8 },
    // The Lab app's install page is not listed: it lives on the Lab app's own address (shared/lib/site/lab-app-host.ts).
    { url: `${origin}${PRICE_THE_CALL_PATH}`, changeFrequency: "monthly", priority: 0.8 },
    // The tool store: the shelf, the buying guides, and a page per tool.
    { url: `${origin}${TOOLS_PATH}`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${origin}${TOOL_BAG_PATH}`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${origin}${TOOL_BUILDER_PATH}`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${origin}${TOOL_LAB_PATH}`, changeFrequency: "monthly", priority: 0.5 },
    ...TOOL_GUIDES.map((g) => ({ url: `${origin}${toolGuidePath(g.slug)}`, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...TOOL_CATALOG.map((t) => ({ url: `${origin}${toolPath(t.slug)}`, changeFrequency: "monthly" as const, priority: 0.5 })),
    // The lessons that are written out as pages of their own.
    ...searchableLessons().map((lesson) => ({
      url: `${origin}${schoolLessonPath(lesson.slug)}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...UTAH_PAGE_PATHS.map((path) => ({
      url: `${origin}${path}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    // The practice exam's topic pages: only topics that have questions.
    ...(Object.keys(EXAM_BLUEPRINTS) as UtahExamId[]).flatMap((exam) =>
      EXAM_BLUEPRINTS[exam].topics
        .filter((topic) => questionsFor(exam).some((item) => item.topic === topic.id))
        .map((topic) => ({ url: `${origin}${practiceTopicPath(exam, topic.id)}`, changeFrequency: "monthly" as const, priority: 0.5 })),
    ),
    ...COMPANY_PAGE_PATHS.map((path) => ({
      url: `${origin}${path}`,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    // The how-to library: its index and one page per note in the catalog.
    { url: `${origin}${HOW_TO_PATH}`, changeFrequency: "monthly", priority: 0.6 },
    ...HELP_NOTES.map((note) => ({
      url: `${origin}${howToNotePath(note.slug)}`,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    { url: `${origin}${DIRECTORY_PATH}`, changeFrequency: "daily", priority: 0.7 },
    { url: `${origin}${DIRECTORY_LIST_PATH}`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${origin}/contact`, changeFrequency: "monthly", priority: 0.4 },
    // The trial sign-up page ranks for the brand; robots.ts allows it.
    { url: `${origin}/signup`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${origin}/install`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${origin}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${origin}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];

  // Each static entry gets its real last-changed date when one is known.
  const datedStaticEntries: MetadataRoute.Sitemap = staticEntries.map((entry) => {
    const lastModified = lastModifiedFor(entry.url.slice(origin.length));
    return lastModified ? { ...entry, lastModified } : entry;
  });

  const pages = await listPublishedSitePages();

  const pageEntries: MetadataRoute.Sitemap = pages
    // A published page without a canonical cannot be advertised: there is no
    // address to give. It should be impossible (migration 187 requires one
    // to publish), so it is skipped rather than papered over with a guess.
    .filter((page) => Boolean(page.canonicalUrl))
    .map((page) => ({
      url: page.canonicalUrl as string,
      lastModified: articleLastModified(page.canonicalUrl as string, page.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }));

  // Published directory listings, each at its own address. An empty list
  // (no listings yet, or the directory not set up) adds nothing.
  const listingEntries: MetadataRoute.Sitemap = (await listPublishedListingPaths()).map((listing) => ({
    url: `${origin}${directoryListingPath(listing.slug)}`,
    ...(listing.updatedAt ? { lastModified: new Date(listing.updatedAt) } : {}),
    changeFrequency: "monthly" as const,
    priority: 0.5,
  }));

  // State, city and city-and-trade pages, only once enough businesses are
  // based there to make a real page (DIRECTORY_HUB_INDEX_MIN). The same
  // rule marks thinner ones noindex, so the two never disagree.
  const hubEntries: MetadataRoute.Sitemap = (await listIndexableHubPaths()).map((path) => ({
    url: `${origin}${path}`,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  return [...datedStaticEntries, ...pageEntries, ...listingEntries, ...hubEntries];
}
