import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { listPublishedSitePages } from "@/lib/database/queries/marketing-site-pages";
import {
  LibrarySearch,
  type LibraryItem,
} from "@/shared/components/resources/LibrarySearch";
import {
  ResourcePageShell,
  resourceLinkClass,
} from "@/shared/components/resources/ResourcePageShell";
import { CourseRail } from "@/shared/components/resources/school/CourseRail";
import { LessonCard, cardWidth } from "@/shared/components/resources/school/LessonCards";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_LIBRARY_PATH } from "@/shared/lib/resources/catalog";
import { BUSINESS_LESSONS, SCHOOL_PATH } from "@/shared/lib/resources/school";
import { buildResourceCollectionStructuredData } from "@/shared/lib/resources/structured-data";
import { YOUTUBE_CHANNELS } from "@/shared/lib/resources/youtube-feed";
import { buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { SITE_PAGE_PATH_PREFIX } from "@/shared/types/site-page";

/**
 * /resources/library: running the business. The Insights guides (searchable)
 * and a hand-picked row of the business channel's lessons.
 *
 * ============ WHY NOT THE CHANNEL FEEDS ANY MORE (2026-11-29) ============
 * The page used to read both channels' RSS feeds, which carry only the
 * newest 15 uploads each, Shorts and all. The equipment lessons now have
 * their own page, the HVAC School (/school), and the business videos here
 * are a fixed list (shared/lib/resources/school.ts): the newer long-form
 * lessons only, no Shorts, no two on the same subject.
 */

const TITLE = "Videos and articles";
const DESCRIPTION =
  "Guides and videos on running an HVAC business: pricing, labor rates, paying techs, break-even and choosing software. For how the equipment works, see the free Altair HVAC School.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({
    path: RESOURCES_LIBRARY_PATH,
    title: TITLE,
    description: DESCRIPTION,
  }),
};

export default async function ResourceLibraryPage() {
  const pages = await listPublishedSitePages();

  const articles: LibraryItem[] = pages
    .map((page) => ({
      id: `article:${page.id}`,
      title: page.title,
      summary: page.metaDescription ?? "",
      href: `${SITE_PAGE_PATH_PREFIX}/${page.slug}`,
      date: page.publishedAt ?? "",
    }))
    // Newest first; undated last.
    .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));

  const businessChannel = YOUTUBE_CHANNELS.find((channel) => channel.key === "operating-system");

  return (
    <ResourcePageShell
      eyebrow="Library"
      title={TITLE}
      crumbs={[{ label: "Videos and articles" }]}
      intro={<p>Guides and short video lessons on running an HVAC business. Videos open on YouTube.</p>}
    >
      <JsonLdScript
        data={buildResourceCollectionStructuredData({
          name: TITLE,
          description: DESCRIPTION,
          path: RESOURCES_LIBRARY_PATH,
          parts: [
            ...articles.map((article) => ({ name: article.title, path: article.href })),
            { name: "Altair HVAC School", path: SCHOOL_PATH },
          ],
        })}
      />

      <Link
        href={SCHOOL_PATH}
        className="mt-8 flex items-center gap-4 rounded-2xl bg-[#0d0f0c] px-5 py-4 text-[#fff9ea] transition-colors hover:bg-[#1a1d1a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 sm:px-6"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#e8d9ac]">
          <GraduationCap aria-hidden="true" className="h-5 w-5" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold">Looking for how the equipment works?</span>
          <span className="block text-[13px] text-[#c9bfae]">The free Altair HVAC School: 3D lessons in 12 courses, from basics to chillers.</span>
        </span>
      </Link>

      <section aria-labelledby="business-videos" className="mt-10">
        <div className="md:pr-28">
          <h2 id="business-videos" className="text-lg font-semibold tracking-tight text-[#0A0A0A]">
            Video lessons on running the shop
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            {BUSINESS_LESSONS.length} short lessons from the{" "}
            {businessChannel ? (
              <a href={businessChannel.url} target="_blank" rel="noopener noreferrer" className={resourceLinkClass}>
                Altair Operating System channel
              </a>
            ) : (
              "Altair Operating System channel"
            )}
            , with the numbers worked out.
          </p>
        </div>
        <div className="mt-5">
          <CourseRail label="Business lessons">
            {BUSINESS_LESSONS.map((lesson, index) => (
              <li key={lesson.slug} className={cardWidth}>
                <LessonCard lesson={lesson} number={index + 1} trackPrefix="library" />
              </li>
            ))}
          </CourseRail>
        </div>
      </section>

      <section aria-labelledby="guides" className="mt-10">
        <h2 id="guides" className="text-lg font-semibold tracking-tight text-[#0A0A0A]">
          Guides
        </h2>
        <LibrarySearch items={articles} />
      </section>
    </ResourcePageShell>
  );
}
