import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { UTAH_OWNERS_GROUP_URL } from "@/shared/lib/site/utah-pages";

/**
 * "Join the Utah HVAC owners group" (2026-12-17): the founder's Facebook group for people who run, or are about to
 * run, an HVAC shop in Utah. Shown on the Utah pages, where the readers are Utah owners and people getting licensed.
 * The words match the group's own rules (no selling, owners helping owners).
 */
export function UtahOwnersGroupCard({ placement, className = "" }: { readonly placement: string; readonly className?: string }) {
  return (
    <section
      aria-labelledby={`utah-group-${placement}`}
      className={`overflow-hidden rounded-2xl border border-stone-200 bg-[#0d110c] text-[#d6ccba] shadow-sm sm:grid sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] ${className}`}
    >
      <Image
        src="/marketing/utah/utah-owners-group-v2.webp"
        alt="The Utah HVAC Contractors group banner: an outdoor unit beside a Utah house at sunset"
        width={960}
        height={449}
        sizes="(min-width: 640px) 50vw, 100vw"
        className="h-full w-full object-cover"
      />
      <div className="p-5 sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c2a05a]">Run a shop in Utah?</p>
        <h2 id={`utah-group-${placement}`} className="mt-1.5 text-lg font-semibold leading-snug text-[#fff9ea] sm:text-xl">
          Join the Utah HVAC owners group
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed">
          A private Facebook group for Utah HVAC owners, managers and techs about to open their own shop. Licensing, the S350 to
          H100 switch, how you figure prices, hiring and the slow season. Owners helping owners, no selling.
        </p>
        <a
          href={UTAH_OWNERS_GROUP_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-track={`utah-group-${placement}`}
          className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#c2a05a] px-5 text-sm font-semibold text-[#14120e] transition-colors hover:bg-[#d4b46e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d110c]"
        >
          Join the group on Facebook
          <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
        </a>
      </div>
    </section>
  );
}
