"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { storeWantLabel } from "@/shared/lib/store/analytics";
import { STORE_WANTS } from "@/shared/lib/store/jobs";
import { storeButton, storeChosen, storeInk, storeOutline, storeRing } from "./StoreParts";

/** "What did you come for that isn't here?" One tap, no name, nothing typed. Read it at Platform > Analytics > Tool store. Sits at the foot of the long list, on the dark olive band. */
export function StoreWants() {
  const [asked, setAsked] = useState<readonly string[]>([]);
  const ink = storeInk.dark;
  return (
    <section aria-labelledby="wants-title" className={`mt-4 border-t pt-7 ${ink.line}`}>
      <h2 id="wants-title" className={`text-[17px] font-semibold tracking-tight ${ink.head}`}>Didn&rsquo;t find it? Tap what we should add.</h2>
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
              className={`${storeButton} ${storeRing.dark} ${on ? storeChosen.dark : storeOutline.dark}`}
            >
              {on ? <Check aria-hidden="true" className="h-4 w-4" /> : null}{w.label}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className={`mt-3 text-[14px] ${ink.body}`}>{asked.length ? "Counted. Thank you." : "It is only a count. We don't ask who you are."}</p>
    </section>
  );
}
