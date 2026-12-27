"use client";

import { useEffect, useState } from "react";
import type { PathStep } from "@/shared/lib/hvac-lab/classSheet";
import type { BaseFault } from "@/shared/lib/hvac-lab/kit";
import { type WalkStep, planWalkthrough } from "@/shared/lib/hvac-lab/walkthrough";
import { useKit } from "./kitContext";
import { formatValue } from "./formatValue";
import styles from "./lab.module.css";

/**
 * The replay after a call (2026-12-24): every reading you took and what it ruled out, beside the readings a lead tech
 * would have taken. The lead tech's path is the hint engine's own plan for this call (the one "Watch troubleshooting"
 * plays), so it is worked out from the unit, not written by hand.
 */
export function CallReplay({ fault, path, proven, hints }: { readonly fault: BaseFault; readonly path: readonly PathStep[]; readonly proven: boolean; readonly hints: number }) {
  const kit = useKit();
  const [lead, setLead] = useState<readonly WalkStep[] | null>(null);
  const [side, setSide] = useState<"you" | "lead">("you");
  useEffect(() => {
    // After the score is on screen: planning a big unit's call takes a moment.
    const id = window.setTimeout(() => {
      const plan = planWalkthrough(fault, kit);
      setLead(plan.solved ? plan.steps : []);
    }, 900);
    return () => window.clearTimeout(id);
  }, [fault, kit]);

  const useful = path.filter((s) => s.out.length > 0 || s.showed);
  const last = proven ? [...path].reverse().find((s) => s.out.length > 0 || s.showed) : undefined;
  // A problem's name starts a sentence of its own; in a list it doesn't.
  const lower = (name: string) => name.replace(/^(The|A|An|There|No|One|Both)(?= )/, (w) => w.toLowerCase());
  const ruled = (out: readonly string[]) => `Ruled out: ${out.slice(0, 2).map(lower).join("; ")}${out.length > 2 ? `; and ${out.length - 2} more` : ""}.`;
  const readings = (n: number) => `${n} reading${n === 1 ? "" : "s"}`;
  const words = !lead?.length
    ? `You took ${readings(path.length)}, and ${useful.length} of them told you something.`
    : !proven
      ? `You took ${readings(path.length)}. The lead tech proves this one in ${lead.length}.`
      : hints
        ? `You proved it in ${readings(path.length)} with ${hints} hint${hints === 1 ? "" : "s"}. The lead tech takes ${lead.length}. Try the next one without help.`
        : path.length <= lead.length
          ? `You proved it in ${readings(path.length)}. The lead tech takes ${lead.length}. That\u2019s lead tech work.`
        : `You proved it in ${readings(path.length)}. The lead tech does it in ${lead.length}.`;
  return (
    <section className={styles.replay} aria-label="How you got there">
      <h2>How you got there</h2>
      <p className={styles.replayWords}>{words}</p>
      {lead?.length ? (
        <div className={styles.replayTabs} role="group" aria-label="Whose path">
          <button type="button" aria-pressed={side === "you"} onClick={() => setSide("you")}>Your path</button>
          <button type="button" aria-pressed={side === "lead"} onClick={() => setSide("lead")}>Lead tech</button>
        </div>
      ) : null}
      <div className={`${styles.replayBoth} ${side === "lead" ? styles.replayLead : ""}`}>
        <div>
          <h3>Your path</h3>
          {path.length ? (
            <ol>
              {path.map((s, i) => (
                <li key={i} className={s === last ? styles.replayProof : s.out.length || s.showed ? styles.replayGood : undefined}>
                  <span>
                    <b>{s.label}</b> {s.value}
                  </span>
                  <small>
                    {s === last ? "This settled it. " : ""}
                    {s.out.length ? ruled(s.out) : s.showed ? "That\u2019s the problem showing itself." : "It ruled nothing new out."}
                  </small>
                </li>
              ))}
            </ol>
          ) : (
            <p>No readings. Next time, let the meter tell you before you name the part.</p>
          )}
        </div>
        {lead?.length ? (
          <div>
            <h3>The lead tech{"\u2019"}s path</h3>
            <ol>
              {lead.map((s, i) => {
                const v = s.seen.at(-1)?.value ?? "";
                // Leads left on through a start-up see more than the number they end on: an igniter that got 120 volts
                // and lost them reads "0.0 to 119.7 V AC", not "0.0 V AC".
                const all = s.seen.map((x) => x.value).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
                const low = all.length ? formatValue(s.test.tool, Math.min(...all)) : "";
                const high = all.length ? formatValue(s.test.tool, Math.max(...all)) : "";
                const shown = typeof v !== "number" ? v : low !== high && all.length === s.seen.length ? `${low} to ${high} ${s.unit}` : `${formatValue(s.test.tool, v)}${v === Infinity ? "" : ` ${s.unit}`}`;
                return (
                  <li key={i} className={i === lead.length - 1 ? styles.replayProof : styles.replayGood}>
                    <span>
                      <b>{kit.describeTest(s.test as never)}</b> {shown}
                    </span>
                    <small>{s.kind === "dead" ? "Power off first. " : s.kind === "restart" ? "On a fresh start. " : ""}{i === lead.length - 1 ? "That proves it." : s.left === 1 ? "One answer left." : `${s.left} answers still possible.`}</small>
                  </li>
                );
              })}
            </ol>
          </div>
        ) : null}
      </div>
    </section>
  );
}
