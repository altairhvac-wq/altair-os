"use client";

import { ArrowRight, Check, Copy, GraduationCap, Printer, RotateCcw, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { MAX_CALLS, MAX_TITLE, PASS_MARKS, type Sheet, type SheetCall, type Work, bestTry, callId, passed, sheetQuery, sheetResult, topicsFor } from "@/shared/lib/hvac-lab/classSheet";
import type { AnyKit } from "@/shared/lib/hvac-lab/kit";
import { clock } from "@/shared/lib/hvac-lab/score";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";

/**
 * Class sheets (2026-12-24): the instructor's builder, the student's sheet, and the page they print. See
 * shared/lib/hvac-lab/classSheet.ts for what is kept and where (nothing leaves the browser).
 */
type Kits = Readonly<Record<string, AnyKit>>;
type UnitRow = { readonly id: string; readonly name: string };

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d9ac] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0e0a]";
const gold = `inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#e2c27e] to-[#b8954a] px-4 text-[15px] font-semibold text-[#14120e] hover:brightness-110 disabled:opacity-50 ${ring}`;
const plain = `inline-flex min-h-[3rem] items-center justify-center gap-2 rounded-xl border border-[rgba(230,227,220,0.24)] px-4 text-[15px] font-semibold text-[#fff9ea] hover:border-[#c2a05a] disabled:opacity-50 ${ring}`;
const field = "min-h-[3rem] w-full rounded-xl border border-[rgba(230,227,220,0.24)] bg-[#12110d] px-3 text-[16px] text-[#fff9ea] placeholder:text-[#8d8373] focus:border-[#c2a05a] focus:outline-none";
const card = "rounded-2xl border border-[rgba(230,227,220,0.14)] bg-[#16140f] p-4 sm:p-5";

const sectionTitle = (kit: AnyKit, id: string) => (kit.sections as readonly { id: string; title: string }[]).find((s) => s.id === id)?.title ?? "";
const LEVEL = ["", "Easier", "Medium", "Harder"];

export function ClassBuilder({ kits, units, onClose }: { readonly kits: Kits; readonly units: readonly UnitRow[]; readonly onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [unit, setUnit] = useState(units[0].id);
  const [calls, setCalls] = useState<readonly SheetCall[]>([]);
  const [hints, setHints] = useState(false);
  const [lockout, setLockout] = useState(true);
  const [pass, setPass] = useState<number>(80);
  const [said, setSaid] = useState("");
  const kit = kits[unit];
  const rows = useMemo(
    () => (kit.faults as readonly { id: string; section: string; level: number }[]).map((f) => ({ call: kit.callNumber(f.id) as number, words: kit.complaint(f as never) as string, section: sectionTitle(kit, f.section), level: f.level })).sort((a, b) => a.call - b.call),
    [kit],
  );
  const has = (c: SheetCall) => calls.some((x) => callId(x) === callId(c));
  const toggle = (c: SheetCall) => { setSaid(""); setCalls(has(c) ? calls.filter((x) => callId(x) !== callId(c)) : calls.length < MAX_CALLS ? [...calls, c] : calls); };
  const sheet: Sheet = { title: title.trim() || "Troubleshooting practice", calls, hints, pass, ...(lockout ? { lockout: true } : {}) };
  const link = `${window.location.origin}${HVAC_LAB_PATH}?${sheetQuery(sheet)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setSaid("Link copied. Send it to your class any way you like.");
    } catch {
      setSaid(link);
    }
  };
  return (
    <div className="grid gap-4 text-[#e8e0cf]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-[#fff9ea]">Make a class sheet</h2>
          <p className="mt-1 max-w-2xl text-[15px] leading-snug text-[#c9bfae]">Pick the calls and send the link. Each student works them on a phone or a computer and hands you one page: every reading they took, what it ruled out, wrong parts, hints and score. No accounts.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[rgba(230,227,220,0.24)] ${ring}`}><X aria-hidden="true" size={19} /></button>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className={card} aria-label="Pick the calls">
          <h3 className="text-[17px] font-semibold text-[#fff9ea]">1. Pick the calls</h3>
          <div role="group" aria-label="Unit" className="mt-3 flex flex-wrap gap-2">
            {units.map((u) => {
              const n = calls.filter((c) => c.unit === u.id).length;
              return (
                <button key={u.id} type="button" aria-pressed={unit === u.id} onClick={() => setUnit(u.id)} className={`min-h-[2.6rem] rounded-full border px-3.5 text-[14px] font-semibold ${ring} ${unit === u.id ? "border-[#c2a05a] bg-[#c2a05a]/20 text-[#fff9ea]" : "border-[rgba(230,227,220,0.2)] text-[#c9bfae] hover:border-[#c2a05a]/60"}`}>
                  {u.name}{n ? ` (${n})` : ""}
                </button>
              );
            })}
          </div>
          <ul className="mt-3 grid max-h-[26rem] gap-1.5 overflow-y-auto pr-1">
            {rows.map((r) => {
              const c = { unit, call: r.call };
              const on = has(c);
              return (
                <li key={r.call}>
                  <button type="button" aria-pressed={on} disabled={!on && calls.length >= MAX_CALLS} onClick={() => toggle(c)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left disabled:opacity-45 ${ring} ${on ? "border-[#c2a05a] bg-[#c2a05a]/15" : "border-[rgba(230,227,220,0.12)] hover:border-[#c2a05a]/60"}`}>
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border ${on ? "border-[#c2a05a] bg-[#c2a05a] text-[#14120e]" : "border-[rgba(230,227,220,0.35)]"}`}>{on ? <Check aria-hidden="true" size={15} /> : null}</span>
                    <span className="min-w-0">
                      <span className="block text-[14.5px] leading-snug text-[#fff9ea]"><b>Call {r.call}.</b> {r.words}</span>
                      <span className="block text-[12.5px] text-[#a89c88]">{r.section} {"\u00b7"} {LEVEL[r.level] ?? "Harder"}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        <section className={`${card} grid gap-3.5 lg:sticky lg:top-4`} aria-label="Set it up and send it">
          <h3 className="text-[17px] font-semibold text-[#fff9ea]">2. Set it up and send it</h3>
          <label className="grid gap-1 text-[14px] text-[#c9bfae]">Name this sheet
            <input className={field} value={title} maxLength={MAX_TITLE} placeholder="Week 4: no heat" onChange={(e) => { setTitle(e.target.value); setSaid(""); }} />
          </label>
          <div role="radiogroup" aria-label="Score to pass" className="grid gap-1">
            <span className="text-[14px] text-[#c9bfae]">Score to pass (and the readings must prove it)</span>
            <div className="grid grid-cols-3 gap-2">
              {PASS_MARKS.map((p) => (
                <button key={p} type="button" role="radio" aria-checked={pass === p} onClick={() => { setPass(p); setSaid(""); }} className={`min-h-[2.75rem] rounded-xl border font-semibold ${ring} ${pass === p ? "border-[#c2a05a] bg-[#c2a05a]/20 text-[#fff9ea]" : "border-[rgba(230,227,220,0.2)] text-[#c9bfae]"}`}>{p}</button>
              ))}
            </div>
          </div>
          <button type="button" role="switch" aria-checked={hints} onClick={() => { setHints(!hints); setSaid(""); }} className={`flex min-h-[2.75rem] items-center justify-between rounded-xl border border-[rgba(230,227,220,0.2)] px-3 text-left text-[15px] text-[#fff9ea] ${ring}`}>
            Instructor hints <b className={hints ? "text-[#8fd3b0]" : "text-[#c9bfae]"}>{hints ? "On" : "Off"}</b>
          </button>
          <button type="button" role="switch" aria-checked={lockout} onClick={() => { setLockout(!lockout); setSaid(""); }} className={`flex min-h-[2.75rem] items-center justify-between gap-3 rounded-xl border border-[rgba(230,227,220,0.2)] px-3 py-1.5 text-left text-[15px] leading-tight text-[#fff9ea] ${ring}`}>
            Must lock out before the repair <b className={lockout ? "text-[#8fd3b0]" : "text-[#c9bfae]"}>{lockout ? "Yes" : "No"}</b>
          </button>
          <p className="text-[14px] text-[#c9bfae]">{calls.length ? `${calls.length} of ${MAX_CALLS} calls picked. A call takes about 5 to 10 minutes.` : "Pick at least one call."}</p>
          <button type="button" className={gold} disabled={!calls.length} onClick={() => void copy()} data-cta="hvac-lab-class-copy"><Copy aria-hidden="true" size={17} /> Copy the class link</button>
          <a className={`${plain} ${calls.length ? "" : "pointer-events-none opacity-50"}`} aria-disabled={!calls.length} href={calls.length ? link : undefined}>See it as a student <ArrowRight aria-hidden="true" size={17} /></a>
          <p className="break-words text-[13.5px] leading-snug text-[#c9bfae]" aria-live="polite">{said || "The link shows call numbers, never what\u2019s wrong."}</p>
        </section>
      </div>
    </div>
  );
}

export function ClassView({ sheet, work, kits, units, onName, onStart, onLeave }: { readonly sheet: Sheet; readonly work: Work; readonly kits: Kits; readonly units: readonly UnitRow[]; readonly onName: (name: string) => void; readonly onStart: (c: SheetCall) => void; readonly onLeave: () => void }) {
  const r = sheetResult(sheet, work);
  const nameOf = (id: string) => units.find((u) => u.id === id)?.name ?? id;
  const next = sheet.calls.find((c) => !passed(sheet, work, c)) ?? null;
  return (
    <div className="grid gap-4 text-[#e8e0cf]">
      <div className={card}>
        <p className="flex items-center gap-2 text-[13.5px] font-semibold text-[#e2c27e]"><GraduationCap aria-hidden="true" size={17} /> Class sheet</p>
        <h2 className="mt-1 text-2xl font-semibold text-[#fff9ea]">{sheet.title}</h2>
        <p className="mt-1 text-[15px] leading-snug text-[#c9bfae]">
          {sheet.calls.length} call{sheet.calls.length === 1 ? "" : "s"}. Pass each one with {sheet.pass} or better, and prove it with your meter: a lucky guess doesn{"\u2019"}t pass. {sheet.hints ? "Hints are on and cost points." : "No hints on this one."} {sheet.lockout ? "Lock out, tag and test dead before the repair, when it needs one. " : ""}Try a call as many times as you need.
        </p>
        <label className="mt-3 grid gap-1 text-[14px] text-[#c9bfae] sm:max-w-sm">Your name, for the page you hand in
          <input className={field} defaultValue={work.name} maxLength={80} autoComplete="name" placeholder="First and last name" onChange={(e) => onName(e.target.value)} />
        </label>
        <p className="mt-1.5 text-[12.5px] text-[#a89c88]">Your name and work stay on this device. Nothing is sent to us.</p>
      </div>
      <ol className="grid gap-2">
        {sheet.calls.map((c, i) => {
          const kit = kits[c.unit];
          const f = kit.faultForCall(c.call);
          const best = bestTry(work.tries[callId(c)]);
          const n = work.tries[callId(c)]?.length ?? 0;
          const ok = passed(sheet, work, c);
          const now = next !== null && callId(next) === callId(c);
          return (
            <li key={callId(c)} className={`flex items-center gap-3 rounded-2xl border p-3 sm:px-4 ${ok ? "border-[#8fd3b0]/50 bg-[#8fd3b0]/10" : now ? "border-[#c2a05a] bg-[#c2a05a]/10" : "border-[rgba(230,227,220,0.14)] bg-[#16140f]"}`}>
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[15px] font-bold ${ok ? "bg-[#8fd3b0] text-[#0e1a14]" : "border border-[rgba(230,227,220,0.3)] text-[#fff9ea]"}`}>{ok ? <Check aria-label="Passed" size={18} /> : i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold leading-tight text-[#fff9ea]">{nameOf(c.unit)}, call {c.call}</span>
                <span className="block text-[13.5px] leading-snug text-[#c9bfae]">{f ? kit.complaint(f as never) : ""}</span>
                {n ? <span className="block text-[13px] text-[#a89c88]">{best ? `Best ${best.points}${best.proven ? ", proven" : ", not proven"}${sheet.lockout && best.lockout !== null && !best.lockout?.done ? ", no lockout" : ""}` : "Answer looked up"} {"\u00b7"} {n} {n === 1 ? "try" : "tries"}</span> : null}
              </span>
              <button type="button" onClick={() => onStart(c)} className={now ? gold : plain} aria-label={`${n ? "Try again" : "Start"}: ${nameOf(c.unit)}, call ${c.call}`}>{n ? <><RotateCcw aria-hidden="true" size={16} /> Again</> : <>Start <ArrowRight aria-hidden="true" size={16} /></>}</button>
            </li>
          );
        })}
      </ol>
      <div className={`${card} flex flex-wrap items-center gap-3`}>
        <p className="min-w-[12rem] flex-1 text-[15px] text-[#fff9ea]"><b>{r.passed} of {sheet.calls.length} passed.</b> {r.average === null ? `${sheet.calls.length - r.done} still to score.` : `Average ${r.average}.`}</p>
        <button type="button" className={gold} disabled={!Object.values(work.tries).some((t) => t.length)} onClick={() => window.print()} data-cta="hvac-lab-class-print"><Printer aria-hidden="true" size={17} /> Print or save as PDF</button>
        <button type="button" className={plain} onClick={onLeave}>Leave the sheet</button>
      </div>
      <Proof sheet={sheet} work={work} kits={kits} nameOf={nameOf} />
    </div>
  );
}

/** The page that prints: black on white, one block per call. On screen it isn't shown. */
function Proof({ sheet, work, kits, nameOf }: { readonly sheet: Sheet; readonly work: Work; readonly kits: Kits; readonly nameOf: (id: string) => string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 0);
    return () => window.clearTimeout(id);
  }, []);
  if (!ready) return null;
  const r = sheetResult(sheet, work);
  const day = (t: number) => new Date(t).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  return createPortal(
    <div id="lab-proof">
      <style>{`#lab-proof{display:none}@media print{@page{margin:12mm}body>*:not(#lab-proof){display:none!important}html,body{background:#fff!important;height:auto!important;overflow:visible!important}#lab-proof{display:block;color:#111;font:10.5pt/1.35 system-ui,sans-serif}#lab-proof h1{font-size:17pt;margin:0}#lab-proof h2{font-size:11.5pt;margin:0 0 1mm}#lab-proof section{border-top:1px solid #888;padding:2.5mm 0;break-inside:avoid}#lab-proof ol{margin:1mm 0 0;padding-left:6mm;list-style:decimal}#lab-proof p{margin:0 0 1mm}#lab-proof .who{display:flex;justify-content:space-between;gap:8mm;margin:2mm 0 3mm}#lab-proof .fine{font-size:8.5pt;color:#444}}`}</style>
      <h1>{sheet.title}</h1>
      <div className="who">
        <p><b>Name:</b> {work.name || "____________________________"}</p>
        <p><b>{r.passed} of {sheet.calls.length} passed</b>{r.average === null ? "" : `, average ${r.average}`} (pass is {sheet.pass}, proven by readings; hints {sheet.hints ? "on" : "off"}{sheet.lockout ? "; lockout required" : ""})</p>
      </div>
      {sheet.calls.map((c, i) => {
        const tries = work.tries[callId(c)] ?? [];
        const t = tries.find((x) => passed(sheet, { ...work, tries: { [callId(c)]: [x] } }, c)) ?? bestTry(tries) ?? tries.at(-1);
        const f = kits[c.unit].faultForCall(c.call);
        return (
          <section key={callId(c)}>
            <h2>{i + 1}. {nameOf(c.unit)}, call {c.call}: {!t ? "not done" : t.points === null ? "answer looked up" : `${t.points}/100, ${passed(sheet, work, c) ? "passed" : !t.proven ? "right part, not proven" : t.points < sheet.pass ? "below the pass mark" : "no lockout before the repair"}`}</h2>
            <p>Complaint: {f ? kits[c.unit].complaint(f as never) : ""}</p>
            {t ? (
              <>
                <p><b>Found:</b> {t.found}. {day(t.at)}, {clock(t.seconds)}, try {tries.indexOf(t) + 1} of {tries.length}, {t.hints} hint{t.hints === 1 ? "" : "s"}, {t.wrong.length ? `wrong first: ${t.wrong.join(", ")}` : "no wrong parts"}{t.unsafe ? ", put an ohmmeter on a live circuit" : ""}.</p>
                {t.path.length ? (
                  <ol>{t.path.map((s, k) => <li key={k}><b>{s.label}:</b> {s.value}{s.out.length ? ` (ruled out ${s.out.length} other problem${s.out.length === 1 ? "" : "s"})` : s.showed ? " (abnormal: shows the problem)" : ""}</li>)}</ol>
                ) : <p>No readings taken.</p>}
                {t.lockout === undefined ? null : <p><b>Lockout:</b> {t.lockout === null ? "not needed for this repair" : t.lockout.words}.</p>}
              </>
            ) : null}
          </section>
        );
      })}
      <section>
        {topicsFor(sheet).length ? <p><b>Related topics:</b> {topicsFor(sheet).map((t) => `${t.body} ${t.code}, ${t.name}`).join("; ")}.</p> : null}
        <p className="fine">Altair HVAC Lab, altair-op.com/hvac-lab. Simulator practice: it does not replace supervised work on live equipment. Topics were matched by Altair and are not an endorsement by HVAC Excellence or NCCER. This page is made on the student{"\u2019"}s own device and is not verified by Altair. Instructor: ____________________ Date: ____________</p>
      </section>
    </div>,
    document.body,
  );
}
