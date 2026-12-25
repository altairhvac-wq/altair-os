import Image from "next/image";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { toolPath } from "@/shared/lib/store/paths";
import { makerBuying } from "@/shared/lib/store/makers";
import { TOOL_PHOTOS, toolPhotoSrc } from "@/shared/lib/store/photos";
import type { StoreMoney } from "@/shared/lib/store/links";
import { type StoreItem, TOOL_STAGES, toolName } from "@/shared/lib/store/types";
import type { StorePlace } from "@/shared/lib/store/analytics";
import { type Verdict, VERDICTS } from "@/shared/lib/store/verdicts";
import { BuyButton } from "./BuyButton";

/**
 * ============ THE STORE'S LOOK (owner, 2026-12-25: "luxury with simplicity") ============
 * Drawn from what the calm, expensive stores do and the crowded tool stores don't:
 *  - one ground, one ink, one accent (brass). Green and amber only mean "buy" and "skip";
 *  - hairlines, never shadows; one card radius; every button is a pill;
 *  - the serif display face for the one big line of a page or a section, the sans for everything else;
 *  - with few photos, the model name is the picture: maker small above it, model large;
 *  - one filled button on a card. Everything else is an outline or a link;
 *  - nothing pops up, slides in or counts down.
 */
export const storeRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";
export const storeDisplay = "font-[family-name:var(--font-altair-display)] font-normal tracking-[-0.01em] text-[#0A0A0A]";
export const storeTitle = `${storeDisplay} text-[2rem] leading-[1.08] sm:text-[2.6rem]`;
export const storeEyebrow = "text-[11.5px] font-semibold uppercase tracking-[0.14em]";
export const storeCard = "rounded-2xl border border-stone-200 bg-white";
export const storePill = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition-colors sm:px-4";
export const storeOutline = "border border-stone-300 bg-white text-stone-900 hover:border-stone-900";
export const storeLink = "rounded-sm font-semibold text-[#77591B] underline-offset-4 hover:underline";

/**
 * What we earn, said plainly beside the links and never tucked away. The words follow the links on the page: with no
 * earning link there is nothing to claim, and claiming an Amazon membership we don't have would be false.
 */
export function StoreDisclosure({ money, className = "" }: { readonly money: StoreMoney; readonly className?: string }) {
  const earns = money.amazon || money.otherShops;
  return (
    <p className={`text-[13px] leading-relaxed text-stone-600 ${className}`}>
      {earns ? (
        <>
          <b className="font-semibold text-stone-800">{money.amazon ? "As an Amazon Associate I earn from qualifying purchases." : "Some links here earn us a commission."}</b>{money.amazon && money.otherShops ? " Some links to other shops pay us too." : ""} It costs you
          nothing extra, and it never decides which tools are here.
        </>
      ) : (
        <>
          <b className="font-semibold text-stone-800">We earn nothing from these links today.</b> If that changes, this line will say so.
        </>
      )}
      {money.anySponsored ? <> Anything a company paid to place is marked &ldquo;Paid placement&rdquo;.</> : null} You buy from the shop, not from us, and the price is the shop&rsquo;s.
    </p>
  );
}

/** The real photo, on white the way the makers shoot them. Nothing at all when we have no photo we may use. */
export function ToolPicture({ item, sizes, className = "", lead = false }: { readonly item: Pick<StoreItem, "slug" | "maker" | "model" | "name">; readonly sizes: string; readonly className?: string; readonly lead?: boolean }) {
  if (!TOOL_PHOTOS[item.slug]) return null;
  return (
    <div className={`rounded-xl border border-stone-200 bg-white ${className}`}>
      <div className="relative h-full w-full">
        <Image src={toolPhotoSrc(item.slug)} alt={toolName(item)} fill sizes={sizes} preload={lead} className="object-contain" />
      </div>
    </div>
  );
}

export function StageBadge({ stage }: { readonly stage: StoreItem["stage"] }) {
  return <span className={`${storeEyebrow} text-[#77591B]`}>{TOOL_STAGES[stage]}</span>;
}

/** The two lines this store is built around. */
export function BuySkip({ verdict, size = "card" }: { readonly verdict: Verdict; readonly size?: "card" | "page" }) {
  const text = size === "page" ? "text-[16.5px]" : "text-[15px]";
  return (
    <ul className={`space-y-2 leading-snug text-stone-800 ${text}`}>
      <li className="flex gap-2.5">
        <Check aria-hidden="true" className="mt-[3px] h-4 w-4 shrink-0 text-emerald-700" />
        <span><b className="font-semibold text-[#0A0A0A]">Buy it if</b> {lower(verdict.buy)}</span>
      </li>
      <li className="flex gap-2.5">
        <Minus aria-hidden="true" className="mt-[3px] h-4 w-4 shrink-0 text-amber-700" />
        <span><b className="font-semibold text-[#0A0A0A]">Skip it if</b> {lower(verdict.skip)}</span>
      </li>
    </ul>
  );
}
/** "You work on rooftops." reads on after "Buy it if" as "you work on rooftops." "I" and initials keep their capital. */
const lower = (s: string) => (/^(I|[A-Z]{2,})\b/.test(s) ? s : s[0].toLowerCase() + s.slice(1));

/** What a card needs. The shelf is a client component, so it gets this and not the whole entry. */
export type StoreCard = { readonly name: string; readonly isNew: boolean; readonly verdict: Verdict } & Pick<StoreItem, "slug" | "maker" | "model" | "kind" | "category" | "stage" | "training" | "commercial" | "bestFor" | "buy">;
/** A tool is "New" for six weeks after it went on the shelf. */
const NEW_FOR_MS = 42 * 24 * 60 * 60 * 1000;
export const toCard = ({ slug, name, maker, model, kind, category, stage, training, commercial, bestFor, buy, added }: StoreItem, now: number): StoreCard => ({
  name: toolName({ name, maker, model }),
  isNew: Boolean(added) && now - Date.parse(`${added}T12:00:00Z`) < NEW_FOR_MS,
  verdict: VERDICTS[slug],
  slug, maker, model, kind, category, stage, training, commercial, bestFor, buy,
});

/** Every card for a page, stamped with today so "New" is worked out once on the server. */
export function toCards(items: readonly StoreItem[]): readonly StoreCard[] {
  const now = Date.now();
  return items.map((item) => toCard(item, now));
}

/**
 * The top of a card. What the tool IS comes first and large, because a new tech knows "clamp meter" long before
 * "CL320KIT"; the maker and model sit above it, small. A book leads with its title.
 */
export function ToolPlate({ item, heading: H = "h3" }: { readonly item: StoreCard; readonly heading?: "h2" | "h3" }) {
  const book = item.category === "books";
  return (
    <div className="min-w-0">
      <p className={`${storeEyebrow} text-stone-600`}>{book ? item.maker : item.name}{item.isNew ? <span className="ml-2 text-[#77591B]">New</span> : null}</p>
      <H className="mt-1.5 text-[21px] font-semibold leading-[1.18] tracking-tight text-[#0A0A0A]">
        <Link href={toolPath(item.slug)} aria-label={`${item.name}, ${item.kind}`} className={`rounded-sm hover:text-[#77591B] ${storeRing}`}>{book ? item.model : item.kind}</Link>
      </H>
      {book ? <p className="mt-1 text-[14.5px] leading-snug text-stone-700">{item.kind}</p> : null}
    </div>
  );
}

/** A tool on a guide or beside another tool: the plate, the reason (the guide's own, or buy and skip), one filled button. */
export function ProductCard({ item, place, note, heading }: { readonly item: StoreCard; readonly place: StorePlace; readonly note?: ReactNode; readonly heading?: "h2" | "h3" }) {
  const link = item.buy[0];
  const short = makerBuying(item.maker).short;
  return (
    <article className={`flex h-full flex-col p-5 ${storeCard}`}>
      {TOOL_PHOTOS[item.slug] ? (
        <Link href={toolPath(item.slug)} tabIndex={-1} aria-hidden="true" className="mb-4 block">
          <ToolPicture item={item} sizes="(min-width: 1024px) 350px, (min-width: 640px) 45vw, 90vw" className="aspect-[6/4] p-3" />
        </Link>
      ) : null}
      <ToolPlate item={item} heading={heading} />
      <div className="mt-3.5 border-t border-stone-200 pt-3.5">
        {note ? <p className="text-[15px] leading-snug text-stone-800">{note}</p> : <BuySkip verdict={item.verdict} />}
      </div>
      {short ? <p className="mt-2.5 text-[13px] leading-snug text-stone-600">{short}</p> : null}
      <div className="mt-auto flex items-center gap-2 pt-4">
        <BuyButton link={link} slug={item.slug} name={item.name} place={place} />
        <Link href={toolPath(item.slug)} className={`${storePill} ${storeOutline} shrink-0 ${storeRing}`}>
          Details<span className="sr-only">: {item.name}</span>
        </Link>
      </div>
      {link.relationship === "sponsored" ? <p className="mt-2 text-[12.5px] font-semibold text-stone-600">Paid placement</p> : null}
    </article>
  );
}
