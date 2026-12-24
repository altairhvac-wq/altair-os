import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check, FlaskConical, Minus, PlayCircle } from "lucide-react";
import { loadStore } from "@/lib/store/overrides";
import { ResourceChrome, ResourceMain } from "@/shared/components/resources/ResourcePageShell";
import { BuyButton } from "@/shared/components/resources/store/BuyButton";
import { ProductCard, StageBadge, StoreDisclosure, storeRing, toCard, ToolPicture } from "@/shared/components/resources/store/StoreParts";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { openLessons, schoolLessonPath } from "@/shared/lib/resources/school";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { SPECS_CHECKED, TOOL_CATALOG, toolBySlug, toolName } from "@/shared/lib/store/catalog";
import { guidesWith } from "@/shared/lib/store/guides";
import { storeMoney } from "@/shared/lib/store/links";
import { makerBuying } from "@/shared/lib/store/makers";
import { TOOL_PHOTOS } from "@/shared/lib/store/photos";
import { TOOLS_PATH, toolGuidePath, toolPath } from "@/shared/lib/store/paths";

/** One tool: what it's for, how it's used, what it won't do, and where to buy it. A hidden or unknown tool is a 404. */
export const revalidate = 3600;
export const generateStaticParams = () => TOOL_CATALOG.map((t) => ({ slug: t.slug }));

type Props = { readonly params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tool = toolBySlug((await params).slug);
  if (!tool) return {};
  const title = `${toolName(tool)}: Uses and Limits`;
  const description = `${tool.kind}. ${tool.bestFor} How it's used, and what it won't do.`;
  return { title, description, ...buildPublicSocialMetadata({ path: toolPath(tool.slug), title, description }) };
}

const H2 = "text-[1.25rem] font-semibold tracking-tight text-[#0A0A0A] sm:text-[1.4rem]";

export default async function ToolPage({ params }: Props) {
  const { slug } = await params;
  const store = await loadStore();
  const item = store.find((t) => t.slug === slug);
  if (!item) notFound();
  const name = toolName(item);
  const maker = makerBuying(item.maker);
  const photo = TOOL_PHOTOS[item.slug];
  const lessons = openLessons().filter((l) => item.lessons.includes(l.slug));
  const guides = guidesWith(item.slug);
  const mates = item.goesWith.flatMap((s) => store.find((t) => t.slug === s) ?? []);
  return (
    <ResourceChrome>
      <ResourceMain width="wide">
        <StoreVisit tool={item.slug} />
        <JsonLdScript
          data={{
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "HVAC tools", item: `${PUBLIC_SITE_ORIGIN}${TOOLS_PATH}` },
              { "@type": "ListItem", position: 2, name, item: `${PUBLIC_SITE_ORIGIN}${toolPath(item.slug)}` },
            ],
          }}
        />
        <nav aria-label="Breadcrumb" className="mb-4 text-[13px] text-stone-600">
          <Link href={TOOLS_PATH} className={`rounded-sm font-medium hover:text-[#77591B] ${storeRing}`}>HVAC tools</Link> <span aria-hidden="true">/</span> <span aria-current="page">{name}</span>
        </nav>

        <div className={photo ? "grid gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-9" : "max-w-3xl"}>
          {photo ? (
            <div>
              <ToolPicture item={item} lead sizes="(min-width: 768px) 440px, 92vw" className="h-56 p-3 sm:h-80 md:h-[24rem] md:p-6" />
              <p className="mt-1.5 text-[12px] text-stone-500">{photo.credit}</p>
            </div>
          ) : null}
          <div className="min-w-0">
            <StageBadge stage={item.stage} />
            <h1 className="mt-1.5 text-[1.75rem] font-semibold leading-tight tracking-tight text-[#0A0A0A] sm:text-[2.2rem]">{name}</h1>
            <p className="text-[16px] text-stone-600">{item.kind}</p>
            <p className="mt-2.5 text-[16.5px] font-medium leading-snug text-stone-900">{item.bestFor}</p>
            <p className="mt-2.5 text-[15px] leading-relaxed text-stone-700">{item.teaches}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {item.buy.map((link, i) => (
                <BuyButton key={link.retailer} link={link} slug={item.slug} name={name} place="tool" look={i ? "plain" : "solid"} />
              ))}
            </div>
            {item.buy.some((l) => l.relationship === "sponsored") ? <p className="mt-2 text-[12.5px] font-semibold text-stone-700">Paid placement</p> : null}
            {maker.note ? (
              <p className="mt-2.5 text-[13.5px] leading-snug text-stone-700">
                {maker.note}{" "}
                {maker.source ? <a href={maker.source} target="_blank" rel="nofollow noopener" className={`rounded-sm font-medium text-[#77591B] underline underline-offset-2 ${storeRing}`}>Read it<span className="sr-only"> on {item.maker}&rsquo;s site</span></a> : null}
              </p>
            ) : null}
            <StoreDisclosure money={storeMoney([item, ...mates])} className="mt-2.5" />
          </div>
        </div>

        <div className="mt-10 grid gap-9 md:grid-cols-2 md:gap-x-10">
          <section aria-labelledby="why">
            <h2 id="why" className={H2}>Why this one</h2>
            <p className="mt-2 text-[15.5px] leading-relaxed text-stone-700">{item.why}</p>
          </section>
          <section aria-labelledby="use">
            <h2 id="use" className={H2}>How to use it</h2>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15.5px] leading-relaxed text-stone-700 marker:font-semibold marker:text-[#77591B]">
              {item.use.map((u) => <li key={u}>{u}</li>)}
            </ol>
          </section>
          <section aria-labelledby="good">
            <h2 id="good" className={H2}>What&rsquo;s good about it</h2>
            <ul className="mt-2 space-y-1.5 text-[15.5px] leading-relaxed text-stone-700">
              {item.good.map((g) => <li key={g} className="flex gap-2"><Check aria-hidden="true" className="mt-1.5 h-4 w-4 shrink-0 text-emerald-700" />{g}</li>)}
            </ul>
          </section>
          <section aria-labelledby="limits">
            <h2 id="limits" className={H2}>What it won&rsquo;t do</h2>
            <ul className="mt-2 space-y-1.5 text-[15.5px] leading-relaxed text-stone-700">
              {item.limits.map((l) => <li key={l} className="flex gap-2"><Minus aria-hidden="true" className="mt-1.5 h-4 w-4 shrink-0 text-amber-700" />{l}</li>)}
            </ul>
          </section>
        </div>

        <section aria-labelledby="specs" className="mt-10">
          <h2 id="specs" className={H2}>Key specifications</h2>
          <dl className="mt-3 divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white">
            {item.specs.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 px-4 py-2.5 text-[14.5px] sm:grid-cols-[12rem_minmax(0,1fr)]">
                <dt className="font-medium text-stone-600">{label}</dt>
                <dd className="text-stone-900">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[13px] text-stone-600">
            From the <a href={item.source.url} target="_blank" rel="nofollow noopener" className={`rounded-sm font-medium text-[#77591B] underline underline-offset-2 ${storeRing}`}>{item.source.label}</a>, read {new Date(`${SPECS_CHECKED}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}. Makers change things, so check the shop&rsquo;s page before you buy.
          </p>
        </section>

        {item.lab.length || lessons.length ? (
          <section aria-labelledby="practice" className="mt-10 rounded-2xl border border-[#C2A05A]/45 bg-[#FBF6EA] px-4 py-5 sm:px-6">
            <h2 id="practice" className={H2}>Practice it first, free</h2>
            <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {item.lab.map((l) => (
                <li key={l.unit}>
                  <Link href={`${HVAC_LAB_PATH}?unit=${l.unit}`} className={`flex h-full items-center gap-3 rounded-xl border border-stone-200 bg-white px-3.5 py-3 hover:border-[#c2a05a] ${storeRing}`}>
                    <FlaskConical aria-hidden="true" className="h-5 w-5 shrink-0 text-[#77591B]" />
                    <span className="min-w-0 text-[14.5px] leading-snug text-stone-900"><b className="block text-[12.5px] font-semibold text-stone-600">HVAC Lab</b>{l.text}</span>
                  </Link>
                </li>
              ))}
              {lessons.map((l) => (
                <li key={l.slug}>
                  <Link href={schoolLessonPath(l.slug)} className={`flex h-full items-center gap-3 rounded-xl border border-stone-200 bg-white px-3.5 py-3 hover:border-[#c2a05a] ${storeRing}`}>
                    <PlayCircle aria-hidden="true" className="h-5 w-5 shrink-0 text-[#77591B]" />
                    <span className="min-w-0 text-[14.5px] leading-snug text-stone-900"><b className="block text-[12.5px] font-semibold text-stone-600">{l.video ? "Video lesson" : "Written lesson"}</b>{l.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {guides.length ? (
          <section aria-labelledby="in-guides" className="mt-10">
            <h2 id="in-guides" className={H2}>Where it fits</h2>
            <ul className="mt-2 space-y-1">
              {guides.map((g) => (
                <li key={g.slug}>
                  <Link href={toolGuidePath(g.slug)} className={`inline-flex min-h-10 items-center gap-1.5 rounded-sm text-[15px] font-semibold text-[#77591B] underline-offset-4 hover:underline ${storeRing}`}>
                    {g.title} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {mates.length ? (
          <section aria-labelledby="mates" className="mt-10">
            <h2 id="mates" className={H2}>Goes with</h2>
            <ul className="mt-3.5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {mates.map((m) => <li key={m.slug}><ProductCard item={toCard(m)} place="tool" /></li>)}
            </ul>
          </section>
        ) : null}
      </ResourceMain>
    </ResourceChrome>
  );
}
