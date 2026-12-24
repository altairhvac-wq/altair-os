import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { toolPath } from "@/shared/lib/store/paths";
import { makerBuying } from "@/shared/lib/store/makers";
import { TOOL_PHOTOS, toolPhotoSrc } from "@/shared/lib/store/photos";
import type { StoreMoney } from "@/shared/lib/store/links";
import { type StoreItem, TOOL_STAGES } from "@/shared/lib/store/types";
import type { StorePlace } from "@/shared/lib/store/analytics";
import { BuyButton } from "./BuyButton";

export const storeRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";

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
export function ToolPicture({ item, sizes, className = "", lead = false }: { readonly item: Pick<StoreItem, "slug" | "maker" | "model">; readonly sizes: string; readonly className?: string; readonly lead?: boolean }) {
  if (!TOOL_PHOTOS[item.slug]) return null;
  return (
    <div className={`rounded-xl border border-stone-200 bg-white ${className}`}>
      <div className="relative h-full w-full">
        <Image src={toolPhotoSrc(item.slug)} alt={`${item.maker} ${item.model}`} fill sizes={sizes} preload={lead} className="object-contain" />
      </div>
    </div>
  );
}

const STAGE_TONE = { first: "bg-emerald-100 text-emerald-950", next: "bg-amber-100 text-amber-950", later: "bg-stone-200 text-stone-800" } as const;

export function StageBadge({ stage }: { readonly stage: StoreItem["stage"] }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${STAGE_TONE[stage]}`}>{TOOL_STAGES[stage]}</span>;
}

/** What a card needs. The shelf is a client component, so it gets this and not the whole entry. */
export type StoreCard = Pick<StoreItem, "slug" | "maker" | "model" | "kind" | "category" | "stage" | "training" | "commercial" | "bestFor" | "buy">;
export const toCard = ({ slug, maker, model, kind, category, stage, training, commercial, bestFor, buy }: StoreItem): StoreCard => ({ slug, maker, model, kind, category, stage, training, commercial, bestFor, buy });

export function ProductCard({ item, place, note, heading: H = "h3" }: { readonly item: StoreCard; readonly place: StorePlace; readonly note?: ReactNode; readonly heading?: "h2" | "h3" }) {
  const name = `${item.maker} ${item.model}`;
  const link = item.buy[0];
  const short = makerBuying(item.maker).short;
  return (
    <article className="flex h-full flex-col rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-sm transition-shadow hover:shadow-md sm:p-4">
      <div className="flex gap-3.5 sm:block">
        {TOOL_PHOTOS[item.slug] ? (
          <Link href={toolPath(item.slug)} tabIndex={-1} aria-hidden="true" className="block w-[6.75rem] shrink-0 sm:mb-3.5 sm:w-auto">
            <ToolPicture item={item} sizes="(min-width: 1024px) 350px, (min-width: 640px) 45vw, 108px" className="aspect-square p-1.5 sm:aspect-[6/4] sm:p-3" />
          </Link>
        ) : null}
        <div className="min-w-0">
          <StageBadge stage={item.stage} />
          <H className="mt-1 text-[16.5px] font-semibold leading-snug tracking-tight text-[#0A0A0A]">
            <Link href={toolPath(item.slug)} className={`rounded-sm hover:text-[#77591B] ${storeRing}`}>
              {name}
            </Link>
          </H>
          <p className="text-[13.5px] leading-snug text-stone-600">{item.kind}</p>
          <p className="mt-1.5 text-[14px] leading-snug text-stone-800">{note ?? item.bestFor}</p>
        </div>
      </div>
      {short ? <p className="mt-2.5 text-[12.5px] leading-snug text-stone-600">{short}</p> : null}
      <div className="mt-auto flex gap-2 pt-3.5">
        <Link href={toolPath(item.slug)} className={`inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-lg border border-stone-300 bg-white px-3 text-[13.5px] font-semibold text-stone-900 hover:border-stone-400 hover:bg-stone-50 ${storeRing}`}>
          How it&rsquo;s used<span className="sr-only">: {name}</span>
        </Link>
        <BuyButton link={link} slug={item.slug} name={name} place={place} />
      </div>
      {link.relationship === "sponsored" ? <p className="mt-2 text-[12px] font-semibold text-stone-600">Paid placement</p> : null}
    </article>
  );
}
