import Image from "next/image";
import Link from "next/link";
import { Camera, Check, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { toolPath } from "@/shared/lib/store/paths";
import { makerBuying } from "@/shared/lib/store/makers";
import type { ToolBadge } from "@/shared/lib/store/badges";
import { TOOL_PHOTOS, toolPhotoSrc } from "@/shared/lib/store/photos";
import { type PriceTier, TIERS, tierOf } from "@/shared/lib/store/tiers";
import type { StoreMoney } from "@/shared/lib/store/links";
import { type StoreItem, TOOL_STAGES, toolName } from "@/shared/lib/store/types";
import type { StorePlace } from "@/shared/lib/store/analytics";
import { type Verdict, VERDICTS } from "@/shared/lib/store/verdicts";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { BAND } from "@/shared/lib/site/bands";
import { BuyButton } from "./BuyButton";

/**
 * The store's look: the rules and the class strings live in shared/components/site/altair-look.ts. They are
 * re-exported here so the store's files have one place to import from.
 */
import { storeButton, storeCard, storeChosen, storeDisplay, storeEyebrow, storeGold, storeHeadline, storeInk, storeInkFill, storeLink, storeOutline, storeRing, storeTitle, type StoreTone } from "@/shared/components/site/altair-look";

export { storeButton, storeCard, storeChosen, storeDisplay, storeEyebrow, storeGold, storeHeadline, storeInk, storeInkFill, storeLink, storeOutline, storeRing, storeTitle, type StoreTone };

/** The frame of every store page: the site's dark ground, its menu and its footer. The bands go inside. */
export function StoreChrome({ children }: { readonly children: ReactNode }) {
  return (
    <div className="mc-homepage relative min-h-dvh overflow-x-clip bg-[#080907] text-[#f3ebdd]">
      <HomepageNav />
      <main className="relative">{children}</main>
      <MarketingFooter />
    </div>
  );
}

const BAND_WIDTH = { app: "max-w-6xl", wide: "max-w-5xl" } as const;
/** How much room each kind of band takes. The first screen starts under the menu. */
const BAND_ROOM = { hero: "pb-9 pt-24 sm:pb-12 sm:pt-28", light: "py-11 sm:py-14", olive: "py-11 sm:py-14", gold: "py-12 sm:py-16" } as const;

/** One band of a store page. Text inside takes its colors from the band's tone: dark for hero and olive, light for the others. */
export function StoreBand({ kind, width = "wide", className = "", children }: { readonly kind: keyof typeof BAND_ROOM; readonly width?: keyof typeof BAND_WIDTH; readonly className?: string; readonly children: ReactNode }) {
  return (
    <div className={`${BAND[kind]} ${BAND_ROOM[kind]} px-4 sm:px-8 ${className}`}>
      <div className={`mx-auto ${BAND_WIDTH[width]}`}>{children}</div>
    </div>
  );
}

/**
 * What we earn, said plainly beside the links and never tucked away. The words follow the links on the page: with no
 * earning link there is nothing to claim, and claiming an Amazon membership we don't have would be false.
 */
export function StoreDisclosure({ money, tone = "light", brief = false, className = "" }: { readonly money: StoreMoney; readonly tone?: StoreTone; /** Only the sentence that has to be seen before the first shop button; the whole of it follows the list. */ readonly brief?: boolean; readonly className?: string }) {
  const earns = money.amazon || money.otherShops;
  const ink = storeInk[tone];
  if (brief) {
    return (
      <p className={`text-[13px] leading-relaxed ${tone === "dark" ? ink.body : ink.soft} ${className}`}>
        <b className={`font-semibold ${ink.strong}`}>{!earns ? "We earn nothing from these links today." : money.amazon ? "As an Amazon Associate I earn from qualifying purchases." : "Some links here earn us a commission."}</b>{earns ? " It costs you nothing extra." : ""}
      </p>
    );
  }
  return (
    <p className={`text-[13px] leading-relaxed ${tone === "dark" ? ink.body : ink.soft} ${className}`}>
      {earns ? (
        <>
          <b className={`font-semibold ${ink.strong}`}>{money.amazon ? "As an Amazon Associate I earn from qualifying purchases." : "Some links here earn us a commission."}</b>{money.amazon && money.otherShops ? " Some links to other shops pay us too." : ""} It costs you
          nothing extra, and it never decides which tools are here.
        </>
      ) : (
        <>
          <b className={`font-semibold ${ink.strong}`}>We earn nothing from these links today.</b> If that changes, this line will say so.
        </>
      )}
      {money.anySponsored ? <> Anything a company paid to place is marked &ldquo;Paid placement&rdquo;.</> : null} You buy from the shop, not from us, and the price is the shop&rsquo;s.
    </p>
  );
}

/**
 * The real photo, on white the way the makers shoot them. Nothing at all when we have no photo we may use. On the dark
 * first screen the plate gets a thin gold edge and sits in the band's warm light.
 */
export function ToolPicture({ item, sizes, tone = "light", className = "", lead = false }: { readonly item: Pick<StoreItem, "slug" | "maker" | "model" | "name">; readonly sizes: string; readonly tone?: StoreTone; readonly className?: string; readonly lead?: boolean }) {
  if (!TOOL_PHOTOS[item.slug]) return null;
  return (
    <div className={`rounded-xl border bg-white ${tone === "dark" ? "border-[#c2a05a]/45 shadow-[0_30px_70px_-34px_rgba(194,160,90,0.55)]" : "border-[#e4d9c4]"} ${className}`}>
      <div className="relative h-full w-full">
        <Image src={toolPhotoSrc(item.slug)} alt={toolName(item)} fill sizes={sizes} preload={lead} className="object-contain" />
      </div>
    </div>
  );
}

export function StageBadge({ stage, tone = "light" }: { readonly stage: StoreItem["stage"]; readonly tone?: StoreTone }) {
  return <span className={`${storeEyebrow} ${storeInk[tone].accent}`}>{TOOL_STAGES[stage]}</span>;
}

/** The two lines this store is built around. */
export function BuySkip({ verdict, size = "card", tone = "light" }: { readonly verdict: Verdict; readonly size?: "card" | "page"; readonly tone?: StoreTone }) {
  const text = size === "page" ? "text-[16px]" : "text-[15px]";
  const ink = storeInk[tone];
  return (
    <ul className={`space-y-2 leading-snug ${ink.strong} ${text}`}>
      <li className="flex gap-2.5">
        <Check aria-hidden="true" className={`mt-[3px] h-4 w-4 shrink-0 ${ink.good}`} />
        <span><b className={`font-semibold ${ink.head}`}>Buy it if</b> {lower(verdict.buy)}</span>
      </li>
      <li className="flex gap-2.5">
        <Minus aria-hidden="true" className={`mt-[3px] h-4 w-4 shrink-0 ${ink.skip}`} />
        <span><b className={`font-semibold ${ink.head}`}>Skip it if</b> {lower(verdict.skip)}</span>
      </li>
    </ul>
  );
}
/** "You work on rooftops." reads on after "Buy it if" as "you work on rooftops." "I" and initials keep their capital. */
export const lower = (s: string) => (/^(I|[A-Z]{2,})\b/.test(s) ? s : s[0].toLowerCase() + s.slice(1));

/** What a card needs. The shelf is a client component, so it gets this and not the whole entry. */
export type StoreCard = { readonly name: string; readonly verdict: Verdict; readonly tier: PriceTier | null } & Pick<StoreItem, "slug" | "maker" | "model" | "kind" | "category" | "stage" | "training" | "commercial" | "bestFor" | "buy">;
/** (No "New" tag: the owner's brief, 2026-12-26, called it meaningless. A tool is here because it earns its place, not because it is recent.) */
export const toCard = ({ slug, name, maker, model, kind, category, stage, training, commercial, bestFor, buy }: StoreItem): StoreCard => ({
  name: toolName({ name, maker, model }),
  verdict: VERDICTS[slug],
  tier: tierOf(slug),
  slug, maker, model, kind, category, stage, training, commercial, bestFor, buy,
});

export const toCards = (items: readonly StoreItem[]): readonly StoreCard[] => items.map(toCard);

/**
 * The top of a card. What the tool IS comes first and large, because a new tech knows "clamp meter" long before
 * "CL320KIT"; the maker and model sit above it, small. A book leads with its title.
 */
export function ToolPlate({ item, heading: H = "h3" }: { readonly item: StoreCard; readonly heading?: "h2" | "h3" }) {
  const book = item.category === "books";
  return (
    <div className="min-w-0">
      <p className={`${storeEyebrow} text-stone-600`}>{book ? item.maker : item.name}</p>
      <H className="mt-1.5 text-[19px] font-semibold leading-[1.2] tracking-tight text-[#14120e]">
        <Link href={toolPath(item.slug)} aria-label={`${item.name}, ${item.kind}`} className={`rounded-sm hover:text-[#77591B] ${storeRing.light}`}>{book ? item.model : item.kind}</Link>
      </H>
      {book ? <p className="mt-1 text-[14.5px] leading-snug text-stone-700">{item.kind}</p> : null}
    </div>
  );
}

// ------------------------------------------------------------------ the store's card (owner's brief, 2026-12-26)
/**
 * The picture slot: always a square, so nothing on the page moves when a photo arrives. A light, neutral tile; the
 * tool fills most of it. With no photo we may use, the same tile says so in words: the tool's name and "Photo coming".
 * Never a drawing and never somebody else's picture.
 */
export function PhotoSlot({ item, sizes, lead = false }: { readonly item: Pick<StoreCard, "slug" | "name" | "kind" | "category">; readonly sizes: string; readonly lead?: boolean }) {
  const photo = TOOL_PHOTOS[item.slug];
  const what = item.category === "books" ? item.name : `${item.name}, ${item.kind}`;
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#efe8da]">
      {photo ? (
        <Image src={toolPhotoSrc(item.slug)} alt={what} fill sizes={sizes} preload={lead} loading={lead ? undefined : "lazy"} className="object-contain p-[10%]" />
      ) : (
        <div role="img" aria-label={`${what}. Photo coming.`} className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-2 text-center sm:gap-2 sm:px-5">
          <Camera aria-hidden="true" className="h-5 w-5 text-[#a4823a] sm:h-6 sm:w-6" strokeWidth={1.6} />
          {/* (On a phone the slot sits beside the name, so the name is not said twice.) */}
          <p aria-hidden="true" className="hidden text-[13.5px] font-semibold leading-snug text-[#3a3324] sm:block">{item.name}</p>
          <p aria-hidden="true" className="text-[10px] font-semibold uppercase leading-tight tracking-[0.12em] text-[#77591B] sm:text-[11px] sm:tracking-[0.18em]">Photo coming</p>
        </div>
      )}
    </div>
  );
}

const BADGE_LOOK: Readonly<Record<ToolBadge, string>> = {
  "Start here": "bg-[#c2a05a] text-[#14120e]",
  "In Start Here": "border border-[#c2a05a]/60 text-[#e8d9ac]",
  "Pro upgrade": "border border-[rgba(230,227,220,0.3)] text-[#f3ebdd]",
  "Shop supplies": "border border-[rgba(230,227,220,0.3)] text-[#c9bfae]",
  "Do not buy yet": "border border-amber-400/60 text-amber-200",
};
/** The one badge a card wears, for a dark ground. */
export function BadgePill({ badge, className = "" }: { readonly badge: ToolBadge; readonly className?: string }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold leading-5 ${BADGE_LOOK[badge]} ${className}`}>{badge}</span>;
}

/** "$" with the rest of the scale dimmed beside it, and the words for someone who can't see it. */
export function TierMark({ tier, tone = "dark" }: { readonly tier: PriceTier; readonly tone?: StoreTone }) {
  return (
    <span className="font-semibold tabular-nums tracking-wide">
      <span aria-hidden="true" className={storeInk[tone].accent}>{TIERS[tier].mark}</span>
      <span aria-hidden="true" className={tone === "dark" ? "text-[#5c5547]" : "text-stone-300"}>{"$".repeat(3 - tier)}</span>
      <span className="sr-only">Price tier {tier} of 3: {TIERS[tier].words}.</span>
    </span>
  );
}

/**
 * One tool, on the dark ground, to be read in three seconds on a phone: the picture, one badge, what it is, the job it
 * does, when to buy it, when to skip it, its price tier, and one button. A maker that keeps its tools off Amazon gets
 * "Find a dealer" and one line saying why.
 */
export function ToolCard({ item, place, badge, lead = false, owned = false, heading: H = "h3" }: { readonly item: StoreCard; readonly place: StorePlace; readonly badge: ToolBadge; /** The first to buy: the gold edge and the gold button. */ readonly lead?: boolean; readonly owned?: boolean; readonly heading?: "h2" | "h3" }) {
  const link = item.buy[0];
  const book = item.category === "books";
  const short = makerBuying(item.maker).short;
  return (
    <article className={`flex h-full flex-col p-3 ${lead ? TONE_LIT : storeCard.dark}`}>
      {/* On a phone the picture sits beside the name, so six cards are six short ones. From a tablet up it is the full square on top. */}
      <div className="flex items-start gap-3.5 sm:block">
        <Link href={toolPath(item.slug)} tabIndex={-1} aria-hidden="true" className="block w-[7.25rem] shrink-0 sm:w-auto">
          <PhotoSlot item={item} lead={lead} sizes="(min-width: 1024px) 340px, (min-width: 640px) 45vw, 116px" />
        </Link>
        <div className="min-w-0 flex-1 pt-0.5 sm:px-2 sm:pt-3.5">
          <p className="flex flex-wrap items-center gap-2">
            <BadgePill badge={badge} />
            {owned ? <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-emerald-300"><Check aria-hidden="true" className="h-3.5 w-3.5" /> In your bag</span> : null}
          </p>
          <p className={`mt-2 ${storeEyebrow} ${storeInk.dark.body}`}>{book ? item.maker : item.name}</p>
          {/* (The name opens the tool's own page: a link tall enough for a thumb.) */}
          <H className={`text-[18px] font-semibold leading-[1.2] tracking-tight sm:text-[19px] ${storeInk.dark.head}`}>
            <Link href={toolPath(item.slug)} aria-label={`${item.name}, ${item.kind}`} className={`flex min-h-11 items-center rounded-sm py-1 hover:text-[#e8d9ac] ${storeRing.dark}`}>{book ? item.model : item.kind}</Link>
          </H>
        </div>
      </div>
      <div className="flex flex-1 flex-col px-1.5 pb-1.5 pt-2 sm:px-2 sm:pt-0">
        <p className={`line-clamp-2 text-[14.5px] leading-snug ${storeInk.dark.body}`}>{book ? item.kind : item.bestFor}</p>
        <div className={`mt-3 border-t pt-3 ${storeInk.dark.line}`}>
          <BuySkip verdict={item.verdict} tone="dark" />
        </div>
        <p className={`mt-3 flex flex-wrap items-center gap-x-2 text-[13px] leading-snug ${storeInk.dark.body}`}>
          {item.tier ? <><TierMark tier={item.tier} /><span aria-hidden="true">&middot;</span></> : null}
          <span>The price is the shop&rsquo;s.</span>
        </p>
        {short ? <p className={`mt-1.5 text-[13px] leading-snug ${storeInk.dark.body}`}>{short}</p> : null}
        <div className="mt-auto pt-4">
          <BuyButton link={link} slug={item.slug} name={item.name} place={place} look={lead ? "gold" : "cream"} tone="dark" className="w-full" />
        </div>
        {link.relationship === "sponsored" ? <p className={`mt-2 text-[12.5px] font-semibold ${storeInk.dark.body}`}>Paid placement</p> : null}
      </div>
    </article>
  );
}
/** The one lit card in a row: the site's own gold-edged dark card. */
const TONE_LIT = "rounded-2xl border border-[#c2a05a]/60 bg-[linear-gradient(165deg,rgba(50,42,25,0.6),rgba(14,17,13,0.92))]";

/** A tool on a guide or beside another tool, on a cream band: the plate, the reason (the guide's own, or buy and skip), one filled button. */
export function ProductCard({ item, place, note, heading }: { readonly item: StoreCard; readonly place: StorePlace; readonly note?: ReactNode; readonly heading?: "h2" | "h3" }) {
  const link = item.buy[0];
  const short = makerBuying(item.maker).short;
  return (
    <article className={`flex h-full flex-col p-5 ${storeCard.light}`}>
      {TOOL_PHOTOS[item.slug] ? (
        <Link href={toolPath(item.slug)} tabIndex={-1} aria-hidden="true" className="mb-4 block">
          <ToolPicture item={item} sizes="(min-width: 1024px) 350px, (min-width: 640px) 45vw, 90vw" className="aspect-[6/4] p-3" />
        </Link>
      ) : null}
      <ToolPlate item={item} heading={heading} />
      <div className="mt-3.5 border-t border-[#e4d9c4] pt-3.5">
        {note ? <p className="text-[15px] leading-snug text-stone-800">{note}</p> : <BuySkip verdict={item.verdict} />}
      </div>
      {short ? <p className="mt-2.5 text-[13px] leading-snug text-stone-600">{short}</p> : null}
      <div className="mt-auto flex items-center gap-2 pt-4">
        <BuyButton link={link} slug={item.slug} name={item.name} place={place} />
        <Link href={toolPath(item.slug)} className={`${storeButton} ${storeOutline.light} shrink-0 ${storeRing.light}`}>
          Details<span className="sr-only">: {item.name}</span>
        </Link>
      </div>
      {link.relationship === "sponsored" ? <p className="mt-2 text-[12.5px] font-semibold text-stone-600">Paid placement</p> : null}
    </article>
  );
}
