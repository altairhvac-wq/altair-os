"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { storeWantLabel } from "@/shared/lib/store/analytics";
import { STORE_WANTS } from "@/shared/lib/store/jobs";
import { storeOutline, storePill, storeRing } from "./StoreParts";

/** "What did you come for that isn't here?" One tap, no name, nothing typed. Read it at Platform > Analytics > Tool store. */
export function StoreWants() {
  const [asked, setAsked] = useState<readonly string[]>([]);
  return (
    <section aria-labelledby="wants-title" className="border-y border-stone-200 py-7">
      <h2 id="wants-title" className="text-[18px] font-semibold tracking-tight text-[#0A0A0A]">Didn&rsquo;t find it? Tap what we should add.</h2>
      <div className="mt-3.5 flex flex-wrap gap-2">
        {STORE_WANTS.map((w) => {
          const on = asked.includes(w.id);
          return (
            <button
              key={w.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (on) return;
                setAsked([...asked, w.id]);
                trackEngagement("calculator_used", storeWantLabel(w.id));
              }}
              className={`${storePill} ${storeRing} ${on ? "border border-emerald-700 bg-emerald-50 text-emerald-950" : storeOutline}`}
            >
              {on ? <Check aria-hidden="true" className="h-4 w-4" /> : null}{w.label}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-3 text-[14px] text-stone-600">{asked.length ? "Counted. Thank you." : "It is only a count. We don't ask who you are."}</p>
    </section>
  );
}
