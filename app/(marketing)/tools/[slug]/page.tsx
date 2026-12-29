import type { Metadata } from "next";
import Link from "next/link";
import { VideoPicture } from "@/shared/components/resources/store/VideoPicture";
import { TOOL_VIDEOS } from "@/shared/lib/store/videos";
import { notFound } from "next/navigation";
import { ArrowRight, Check, FlaskConical, Minus, PlayCircle } from "lucide-react";
import { loadStore } from "@/lib/store/overrides";
import { BuyButton } from "@/shared/components/resources/store/BuyButton";
import { BagLink, HaveButton, StickyBuy } from "@/shared/components/resources/store/StoreBag";
import { BuySkip, CallMark, ProductCard, StageBadge, StoreBand, StoreChrome, StoreDisclosure, storeCard, storeDisplay, storeInk, storeLink, storeRing, toCards, ToolPicture } from "@/shared/components/resources/store/StoreParts";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { openLessons, schoolLessonPath } from "@/shared/lib/resources/school";
import { TONE } from "@/shared/lib/site/bands";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { SPECS_CHECKED, TOOL_CATALOG, toolBySlug, toolName } from "@/shared/lib/store/catalog";
import { guidesWith } from "@/shared/lib/store/guides";
import { storeMoney } from "@/shared/lib/store/links";
import { makerBuying } from "@/shared/lib/store/makers";
import { OWN_PHOTO_CREDIT, TOOL_PHOTOS } from "@/shared/lib/store/photos";
import { TOOL_BAG_PATH, TOOLS_PATH, toolGuidePath, toolPath } from "@/shared/lib/store/paths";
import { VERDICTS } from "@/shared/lib/store/verdicts";
import { bagNeedOf } from "@/shared/lib/store/bag";

/**
 * One tool: what it's for, how it's used, what it won't do, and where to buy it. A hidden or unknown tool is a 404.
 *
 * Three bands (shared/components/site/altair-look.ts): the dark first screen holds the answer (the name, buy it if,
 * skip it if, the shop buttons) with the photo in the band's warm light; warm cream holds the reading; dark olive
 * sends them to practice it free.
 */
export const revalidate = 3600;
export const generateStaticParams = () => TOOL_CATALOG.map((t) => ({ slug: t.slug }));

type Props = { readonly params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tool = toolBySlug((await params).slug);
  if (!tool) return {};
  const name = toolName(tool);
  const title = name.length > 38 ? name : `${name}: Is It Worth Buying?`;
  const v = VERDICTS[tool.slug];
  const description = `${tool.kind}. Buy it if: ${v.buy} Skip it if: ${v.skip}`;
  return { title, description, ...buildPublicSocialMetadata({ path: toolPath(tool.slug), title, description }) };
}

const H2 = "text-[1.25rem] font-semibold tracking-tight sm:text-[1.4rem]";
const dark = storeInk.dark;
const light = storeInk.light;
const text = `text-[15.5px] leading-relaxed ${light.body}`;

export default async function ToolPage({ params }: Props) {
  const { slug } = await params;
  const store = await loadStore();
  const item = store.find((t) => t.slug === slug);
  if (!item) notFound();
  const name = toolName(item);
  const maker = makerBuying(item.maker);
  const photo = item.photo ? { credit: OWN_PHOTO_CREDIT } : TOOL_PHOTOS[item.slug];
  const video = photo ? undefined : TOOL_VIDEOS[item.slug];
  const lessons = openLessons().filter((l) => item.lessons.includes(l.slug));
  const guides = guidesWith(item.slug);
  const verdict = VERDICTS[item.slug];
  const bagNeed = bagNeedOf(item.slug);
  const others = (verdict.instead ?? []).flatMap((o) => {
    const other = store.find((t) => t.slug === o.slug);
    return other ? [{ item: other, text: o.text }] : [];
  });
  const mates = item.goesWith.flatMap((s) => store.find((t) => t.slug === s) ?? []);
  return (
    <StoreChrome>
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
      <StoreBand kind="hero">
        <div className="mb-3 flex items-center justify-between gap-4">
          <nav aria-label="Breadcrumb" className={`min-w-0 truncate text-[14px] ${dark.body}`}>
            <Link href={TOOLS_PATH} className={`rounded-sm font-medium hover:text-[#e8d9ac] ${storeRing.dark}`}>HVAC tools</Link> <span aria-hidden="true">/</span> <span aria-current="page">{name}</span>
          </nav>
          <BagLink />
        </div>

        <div className={photo || video ? "grid gap-5 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:items-start md:gap-10" : "max-w-3xl"}>
          {photo ? (
            <div className="md:order-2">
              <ToolPicture item={item} lead tone="dark" sizes="(min-width: 768px) 440px, 92vw" className="h-52 p-3 sm:h-72 md:h-[22rem] md:p-6" />
              <p className={`mt-1.5 text-[12px] ${dark.soft}`}>{photo.credit}</p>
            </div>
          ) : video ? (
            <div className="md:order-2">
              <VideoPicture video={video} what={name} wide />
              <p className={`mt-1.5 text-[12px] ${dark.soft}`}>{video.channel}&rsquo;s own video. Tap to watch.</p>
            </div>
          ) : null}
          <div className="min-w-0">
            <StageBadge stage={item.stage} tone="dark" />
            <h1 className={`${storeDisplay} mt-1.5 ${name.length > 30 ? "text-[1.9rem] sm:text-[2.4rem]" : "text-[2.2rem] sm:text-[3rem]"} leading-[1.08] ${dark.head}`}>{name}</h1>
            <p className={`mt-2 text-[16px] ${dark.body}`}>{item.kind}</p>
            <div className={`mt-5 px-5 py-4 ${TONE.dark.cardLit}`}>
              <BuySkip verdict={verdict} size="page" tone="dark" />
              {/* The whole bag's call for this kind of tool: cheap is fine, or spend here, and why. */}
              {bagNeed ? (
                <p className={`mt-3 border-t pt-3 text-[15px] leading-snug ${dark.line} ${dark.body}`}>
                  <CallMark call={bagNeed.call} />. {bagNeed.why}{" "}
                  <Link href={TOOL_BAG_PATH} className={`${storeLink.dark} underline ${storeRing.dark}`}>See the whole bag</Link>
                </p>
              ) : null}
            </div>
            <div id="buy" className="mt-4 flex flex-wrap gap-2">
              {item.buy.map((link, i) => (
                <BuyButton key={link.retailer} link={link} slug={item.slug} name={name} place="tool" tone="dark" look={i ? "plain" : "gold"} className="sm:max-w-sm" />
              ))}
              <HaveButton slug={item.slug} name={name} tone="dark" />
            </div>
            {item.buy.some((l) => l.relationship === "sponsored") ? <p className={`mt-2 text-[12.5px] font-semibold ${dark.body}`}>Paid placement</p> : null}
            {maker.note ? (
              <p className={`mt-2.5 text-[13.5px] leading-snug ${dark.body}`}>
                {maker.note}{" "}
                {maker.source ? <a href={maker.source} target="_blank" rel="nofollow noopener" className={`${storeLink.dark} underline ${storeRing.dark}`}>Read it<span className="sr-only"> on {item.maker}&rsquo;s site</span></a> : null}
              </p>
            ) : null}
            <StoreDisclosure money={storeMoney([item, ...mates])} tone="dark" className="mt-2.5" />
          </div>
        </div>
      </StoreBand>

      <StoreBand kind="light">
        {others.length ? (
          <section aria-labelledby="instead" className="mb-11 max-w-3xl">
            <h2 id="instead" className={`${H2} ${light.head}`}>Or this instead</h2>
            <ul className={`mt-3 divide-y divide-[#e4d9c4] overflow-hidden ${storeCard.light}`}>
              {others.map(({ item: o, text: why }) => (
                <li key={o.slug}>
                  <Link href={toolPath(o.slug)} className={`group flex items-center justify-between gap-3 px-4 py-3 ${storeRing.light}`}>
                    <span className="min-w-0"><b className="block text-[16px] font-semibold text-[#14120e] group-hover:text-[#77591B]">{toolName(o)}</b><span className={`block text-[14.5px] leading-snug ${light.body}`}>{why}</span></span>
                    <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#a4823a]" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="grid gap-10 md:grid-cols-2 md:gap-x-12">
          <section aria-labelledby="why">
            <h2 id="why" className={`${H2} ${light.head}`}>What it&rsquo;s for</h2>
            <p className={`mt-2 ${text}`}>{item.teaches}</p>
            <p className={`mt-2 ${text}`}>{item.why}</p>
          </section>
          <section aria-labelledby="use">
            <h2 id="use" className={`${H2} ${light.head}`}>How to use it</h2>
            <ol className={`mt-2 list-decimal space-y-1.5 pl-5 marker:font-semibold marker:text-[#77591B] ${text}`}>
              {item.use.map((u) => <li key={u}>{u}</li>)}
            </ol>
          </section>
          <section aria-labelledby="good">
            <h2 id="good" className={`${H2} ${light.head}`}>What&rsquo;s good about it</h2>
            <ul className={`mt-2 space-y-1.5 ${text}`}>
              {item.good.map((g) => <li key={g} className="flex gap-2"><Check aria-hidden="true" className="mt-1.5 h-4 w-4 shrink-0 text-emerald-700" />{g}</li>)}
            </ul>
          </section>
          <section aria-labelledby="limits">
            <h2 id="limits" className={`${H2} ${light.head}`}>What it won&rsquo;t do</h2>
            <ul className={`mt-2 space-y-1.5 ${text}`}>
              {item.limits.map((l) => <li key={l} className="flex gap-2"><Minus aria-hidden="true" className="mt-1.5 h-4 w-4 shrink-0 text-amber-700" />{l}</li>)}
            </ul>
          </section>
        </div>

        <section aria-labelledby="specs" className="mt-12">
          <h2 id="specs" className={`${H2} ${light.head}`}>Key specifications</h2>
          <dl className={`mt-3 divide-y divide-[#e4d9c4] overflow-hidden ${storeCard.light}`}>
            {item.specs.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 px-4 py-2.5 text-[14.5px] sm:grid-cols-[12rem_minmax(0,1fr)]">
                <dt className="font-medium text-stone-600">{label}</dt>
                <dd className="text-stone-900">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[13px] text-stone-600">
            From the <a href={item.source.url} target="_blank" rel="nofollow noopener" className={`${storeLink.light} underline ${storeRing.light}`}>{item.source.label}</a>, read {new Date(`${SPECS_CHECKED}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}. Makers change things, so check the shop&rsquo;s page before you buy.
          </p>
        </section>

        {mates.length ? (
          <section aria-labelledby="mates" className="mt-12">
            <h2 id="mates" className={`${H2} ${light.head}`}>Goes with</h2>
            <ul className="mt-3.5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {toCards(mates).map((m) => <li key={m.slug}><ProductCard item={m} place="tool" /></li>)}
            </ul>
          </section>
        ) : null}
      </StoreBand>

      {item.lab.length || lessons.length || guides.length ? (
        <StoreBand kind="olive">
          {item.lab.length || lessons.length ? (
            <section aria-labelledby="practice">
              <h2 id="practice" className={`${H2} ${dark.head}`}>Practice it first, free</h2>
              <ul className="mt-3.5 grid gap-3 sm:grid-cols-2">
                {item.lab.map((l) => (
                  <li key={l.unit}>
                    <Link href={`${HVAC_LAB_PATH}?unit=${l.unit}`} className={`flex h-full items-center gap-3 px-4 py-3.5 ${storeCard.dark} ${TONE.dark.cardHover} ${storeRing.dark}`}>
                      <FlaskConical aria-hidden="true" className="h-5 w-5 shrink-0 text-[#c2a05a]" />
                      <span className={`min-w-0 text-[14.5px] leading-snug ${dark.strong}`}><b className="block text-[12.5px] font-semibold text-[#c2a05a]">HVAC Lab</b>{l.text}</span>
                    </Link>
                  </li>
                ))}
                {lessons.map((l) => (
                  <li key={l.slug}>
                    <Link href={schoolLessonPath(l.slug)} className={`flex h-full items-center gap-3 px-4 py-3.5 ${storeCard.dark} ${TONE.dark.cardHover} ${storeRing.dark}`}>
                      <PlayCircle aria-hidden="true" className="h-5 w-5 shrink-0 text-[#c2a05a]" />
                      <span className={`min-w-0 text-[14.5px] leading-snug ${dark.strong}`}><b className="block text-[12.5px] font-semibold text-[#c2a05a]">{l.video ? "Video lesson" : "Written lesson"}</b>{l.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {guides.length ? (
            <section aria-labelledby="in-guides" className={item.lab.length || lessons.length ? "mt-10" : ""}>
              <h2 id="in-guides" className={`${H2} ${dark.head}`}>Where it fits</h2>
              <ul className="mt-2 space-y-1">
                {guides.map((g) => (
                  <li key={g.slug}>
                    <Link href={toolGuidePath(g.slug)} className={`inline-flex min-h-10 items-center gap-1.5 text-[15px] ${storeLink.dark} ${storeRing.dark}`}>
                      {g.title} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </StoreBand>
      ) : null}
      <StickyBuy watch="buy">
        <BuyButton link={item.buy[0]} slug={item.slug} name={name} place="tool" tone="dark" look="gold" />
      </StickyBuy>
    </StoreChrome>
  );
}
