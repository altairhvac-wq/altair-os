"use client";

import { useState, type ReactNode } from "react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { BAND } from "@/shared/lib/site/bands";
import { rememberFrontDoor, useFrontDoor, type FrontDoorId } from "@/shared/hooks/useFrontDoor";

const DOORS: readonly { readonly id: FrontDoorId; readonly label: string }[] = [
  { id: "tech", label: "I work on equipment" },
  { id: "shop", label: "I run a shop" },
];

const doorBase =
  "inline-flex min-h-12 items-center justify-center rounded-lg px-3 text-center text-[14px] font-semibold leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907] sm:px-5";
/** The door you are standing in: the same gold as the site's main buttons. */
const doorOn =
  "bg-[linear-gradient(180deg,#dcbd6f_0%,#c0a052_48%,#a4823a_100%)] text-[#14120e] ring-1 ring-inset ring-[#7a5b1e]/40 shadow-[inset_0_1px_0_rgba(255,248,230,0.55),0_12px_26px_-14px_rgba(164,130,58,0.9)]";
const doorOff = "border border-[rgba(230,227,220,0.22)] bg-[rgba(14,17,13,0.6)] text-[#f3ebdd] hover:border-[#c2a05a]/60";

export type DoorContent = { readonly lead: ReactNode; readonly more: ReactNode };

/**
 * The home page's one question, and the two bands it fills: the dark first screen (headline, the two doors, the one
 * place to start) and the warm-cream band under it (four more places). Both answers are in the page (the server sends
 * both, so every link is there for a search engine and for a browser with scripts off); only one shows at a time.
 *
 * `picked` is this visit's tap. Before any tap the remembered door (or a ?for= link) decides, and with neither the
 * technician's side shows: that is who most visitors are (site audit, 2026-12-25).
 */
export function FrontDoorPicker({ intro, tech, shop }: { readonly intro: ReactNode; readonly tech: DoorContent; readonly shop: DoorContent }) {
  const remembered = useFrontDoor();
  const [picked, setPicked] = useState<FrontDoorId | null>(null);
  const door: FrontDoorId = picked ?? (remembered || "tech");

  const pick = (id: FrontDoorId) => {
    setPicked(id);
    rememberFrontDoor(id);
    trackEngagement("calculator_used", `front-door-${id}`);
  };

  return (
    <>
      <section className={`${BAND.hero} px-5 pb-12 pt-24 sm:px-8 sm:pb-16 sm:pt-28`}>
        <div className="mx-auto max-w-6xl">
          {intro}
          <h2 id="front-door-question" className="mt-8 text-[15px] font-semibold text-[#fff9ea]">
            What brings you here?
          </h2>
          <div role="group" aria-labelledby="front-door-question" className="mt-3 grid max-w-md grid-cols-2 gap-2">
            {DOORS.map((item) => (
              <button key={item.id} type="button" aria-pressed={door === item.id} onClick={() => pick(item.id)} className={`${doorBase} ${door === item.id ? doorOn : doorOff}`}>
                {item.label}
              </button>
            ))}
          </div>
          <div hidden={door !== "tech"} className="mt-6">
            {tech.lead}
          </div>
          <div hidden={door !== "shop"} className="mt-6">
            {shop.lead}
          </div>
        </div>
      </section>
      <section className={`${BAND.light} px-5 py-12 sm:px-8 sm:py-16`}>
        <div className="mx-auto max-w-6xl">
          <div id="front-door-tech" hidden={door !== "tech"}>
            {tech.more}
          </div>
          <div id="front-door-shop" hidden={door !== "shop"}>
            {shop.more}
          </div>
        </div>
      </section>
    </>
  );
}
