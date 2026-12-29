"use client";

import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { artSrc, CATEGORY_ART } from "@/shared/lib/store/art";
import type { ToolCategory } from "@/shared/lib/store/types";
import { listHref, openList } from "./openList";
import { GOLD, RING, SERIF, TOP } from "./look";

/** In the mockup's order. Safety is its own short list (no shelf of its own); the rest open their shelf below. */
export const CATEGORY_TILES: readonly { readonly id: ToolCategory | "safety"; readonly label: string }[] = [
  { id: "meters", label: "Meters & Testers" },
  { id: "refrigerant", label: "Refrigerant & Gauges" },
  { id: "vacuum", label: "Vacuum & Recovery" },
  { id: "hand", label: "Pliers, Cutters & Wrenches" },
  { id: "drivers", label: "Screwdrivers, Bits & Drills" },
  { id: "airflow", label: "Air, Gas & Combustion" },
  { id: "bags", label: "Bags & Storage" },
  { id: "install", label: "Installation" },
  { id: "sheetmetal", label: "Sheet Metal" },
  { id: "safety", label: "Safety Equipment" },
  { id: "truck", label: "Roof & Truck" },
  { id: "books", label: "Books & Training" },
];

/** "Shop by Category" (mockup 2): the heading in its own column, the tiles beside it. Two across on a phone. */
export function CategoryGrid() {
  return (
    <section aria-labelledby="categories-title" className="border-t border-[#c9a34e]/35 bg-[#0b0a08] py-5 sm:py-6">
      <div className={`${TOP} lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-center lg:gap-5`}>
        <div className="flex items-end justify-between gap-4 lg:block">
          <div>
            <h2 id="categories-title" className={`${SERIF} text-[1.75rem] leading-[1.02] text-[#fbf7ec] sm:text-[2.4rem] lg:text-[3.1rem]`}>
              <span className="whitespace-nowrap">Shop by</span> Category
            </h2>
            <p className="mt-2 text-[15px] leading-snug text-[#d9d2c2]">Find exactly what you need.</p>
          </div>
          <a href="#shelf" className={`${GOLD} shrink-0 max-lg:min-h-11 max-lg:px-4 max-lg:text-[14px] lg:mt-6`}>
            <span>View All<span className="max-sm:sr-only"> Tools</span></span> <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </a>
        </div>
        <ul className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:mt-0 lg:grid-cols-6">
          {CATEGORY_TILES.map(({ id, label }) => (
            <li key={id}>
              <a
                href={id === "safety" ? listHref("safety") : `#shelf-${id}`}
                onClick={id === "safety" ? (e) => openList("safety", e) : undefined}
                data-track={`store-category-${id}`}
                className={`group relative block aspect-[4/3] overflow-hidden rounded-lg border border-[#c9a34e]/40 bg-[#15130f] hover:border-[#f1d58b] sm:aspect-square lg:aspect-[180/150] ${RING}`}
              >
                <Image src={artSrc(CATEGORY_ART[id])} alt="" fill sizes="(min-width: 1024px) 190px, (min-width: 640px) 25vw, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" />
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[58%] bg-[linear-gradient(0deg,rgba(9,8,6,0.97)_30%,rgba(9,8,6,0)_100%)]" />
                <span className={`${SERIF} absolute inset-x-0 bottom-0 flex min-h-12 items-end justify-center px-2 pb-2 text-center text-[14.5px] leading-[1.15] text-[#fbf7ec]`}>
                  <span>
                    {label.slice(0, label.lastIndexOf(" ") + 1)}
                    {/* The arrow never drops to a line of its own. */}
                    <span className="whitespace-nowrap">
                      {label.slice(label.lastIndexOf(" ") + 1)} <ArrowRight aria-hidden="true" className="inline h-3.5 w-3.5 align-[-1px] text-[#f1d58b]" />
                    </span>
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
