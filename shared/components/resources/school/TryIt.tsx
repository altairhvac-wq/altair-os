"use client";

import { useState } from "react";
import Link from "next/link";
import { trackEngagement } from "@/shared/lib/analytics/client";

/**
 * The thing to try in a written lesson. Each one shows the single idea the
 * lesson teaches and nothing else. They are small on purpose: no canvas, no
 * library, plain inputs that work with a thumb, a mouse or a keyboard.
 */

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2";
const slider = "mt-2 h-8 w-full cursor-pointer accent-[#8a6a24]";
const used = (name: string) => trackEngagement("calculator_used", `school-try-${name}`);

/** [temperature °F, liquid psig, vapor psig] */
export type PtRows = readonly (readonly [number, number, number])[];
export type PtChoice = { readonly id: string; readonly name: string; readonly rows: PtRows };

function tempAt(rows: PtRows, psig: number, column: 1 | 2): number | null {
  for (let i = 1; i < rows.length; i += 1) {
    const [t0, t1] = [rows[i - 1][0], rows[i][0]];
    const [p0, p1] = [rows[i - 1][column], rows[i][column]];
    if (psig >= p0 && psig <= p1) return t0 + ((psig - p0) / (p1 - p0)) * (t1 - t0);
  }
  return null;
}

function Pick<T extends string | number>({ label, options, value, onChange }: { readonly label: string; readonly options: readonly { readonly value: T; readonly label: string }[]; readonly value: T; readonly onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`min-h-11 rounded-xl border px-3.5 py-2 text-[14px] font-semibold transition-colors ${focusRing} ${
            option.value === value ? "border-[#0d0f0c] bg-[#0d0f0c] text-[#fff9ea]" : "border-stone-300 bg-white text-stone-800 hover:border-[#C2A05A]"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Big({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div className="rounded-xl bg-stone-100 px-4 py-3">
      <p className="text-[13px] text-stone-600">{label}</p>
      <p className="mt-0.5 text-2xl font-semibold tabular-nums text-[#0A0A0A]">{value}</p>
    </div>
  );
}

// ------------------------------------------------------------------ heat
export function HeatTry() {
  const [left, setLeft] = useState(95);
  const [right, setRight] = useState(72);
  const gap = left - right;
  const speed = Math.abs(gap) > 40 ? "fast" : Math.abs(gap) > 12 ? "steadily" : "slowly";
  const tone = (t: number) => (t >= 85 ? "bg-orange-100 text-orange-950" : t <= 50 ? "bg-sky-100 text-sky-950" : "bg-stone-100 text-stone-900");
  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-center">
        <div className={`rounded-xl px-3 py-5 ${tone(left)}`}>
          <p className="text-[13px]">Outside</p>
          <p className="text-2xl font-semibold tabular-nums">{left}°F</p>
        </div>
        <svg viewBox="0 0 64 24" className="w-14 text-[#8a6a24] sm:w-20" aria-hidden="true">
          {gap === 0 ? (
            <path d="M14 8h36M14 16h36" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          ) : (
            <path d="M6 12h46M42 4l12 8-12 8" fill="none" stroke="currentColor" strokeWidth={2 + Math.min(4, Math.abs(gap) / 16)} strokeLinecap="round" strokeLinejoin="round" transform={gap < 0 ? "rotate(180 32 12)" : undefined} />
          )}
        </svg>
        <div className={`rounded-xl px-3 py-5 ${tone(right)}`}>
          <p className="text-[13px]">Inside the house</p>
          <p className="text-2xl font-semibold tabular-nums">{right}°F</p>
        </div>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-[14px] font-medium text-stone-800">
          Outside temperature
          <input type="range" min={0} max={110} value={left} onChange={(e) => { used("heat"); setLeft(Number(e.target.value)); }} className={slider} />
        </label>
        <label className="text-[14px] font-medium text-stone-800">
          Inside temperature
          <input type="range" min={60} max={85} value={right} onChange={(e) => { used("heat"); setRight(Number(e.target.value)); }} className={slider} />
        </label>
      </div>
      <p aria-live="polite" className="mt-4 text-[15.5px] leading-relaxed">
        {gap === 0
          ? "Same temperature on both sides. No heat moves."
          : gap > 0
            ? `Heat moves ${speed} into the house. Cooling means carrying that heat back out.`
            : `Heat leaks ${speed} out of the house. Heating means putting that heat back.`}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ ohms
export function OhmsTry() {
  const [volts, setVolts] = useState(240);
  const [ohms, setOhms] = useState(12);
  const amps = volts / ohms;
  const show = (n: number) => (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2));
  return (
    <div>
      <p className="text-[14px] font-medium text-stone-800">Volts: the push</p>
      <div className="mt-2">
        <Pick label="Volts" value={volts} onChange={(v) => { used("ohms"); setVolts(v); }} options={[{ value: 24, label: "24 V controls" }, { value: 120, label: "120 V outlet" }, { value: 240, label: "240 V outdoor unit" }]} />
      </div>
      <label className="mt-5 block text-[14px] font-medium text-stone-800">
        Ohms: the resistance of a heat strip, {ohms} ohms
        <input type="range" min={6} max={60} value={ohms} onChange={(e) => { used("ohms"); setOhms(Number(e.target.value)); }} className={slider} />
      </label>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Big label={`Amps: ${volts} ÷ ${ohms}`} value={`${show(amps)} A`} />
        <Big label={`Watts: ${volts} × ${show(amps)}`} value={`${Math.round(volts * amps).toLocaleString("en-US")} W`} />
      </div>
      <p aria-live="polite" className="mt-4 text-[15.5px] leading-relaxed">
        {volts === 24 ? "Low voltage, so very little current gets through the same heater." : "Slide the ohms up and watch the amps fall. Drop the voltage and they fall too."}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ circuit
const SWITCHES = ["Thermostat", "Pressure switch", "High limit"] as const;

export function CircuitTry() {
  const [closed, setClosed] = useState<readonly boolean[]>([true, false, true]);
  const [across, setAcross] = useState<0 | 1 | 2 | 3>(1);
  const open = closed.filter((c) => !c).length;
  const runs = open === 0;
  // One open switch holds all 24 V. With two open, a meter across just one of them still has a break in the loop.
  const volts = across === 3 ? (runs ? 24 : 0) : !closed[across] && open === 1 ? 24 : 0;
  const x = [92, 180, 268];
  return (
    <div>
      <svg viewBox="0 0 360 150" className="w-full max-w-2xl" role="img" aria-label={`A 24-volt loop with three switches and a relay coil. ${runs ? "The coil is on." : "The coil is off."}`}>
        <g fill="none" stroke={runs ? "#b45309" : "#78716c"} strokeWidth="3" strokeLinecap="round">
          <path d="M36 60V30H74M110 30H162M198 30H250M286 30H324V60M324 96V128H36V96" />
          {closed.map((c, i) => (
            <path key={SWITCHES[i]} d={c ? `M${x[i] - 18} 30H${x[i] + 18}` : `M${x[i] - 18} 30L${x[i] + 12} 10`} stroke={c ? undefined : "#b91c1c"} />
          ))}
        </g>
        {x.map((cx) => [cx - 18, cx + 18].map((d) => <circle key={d} cx={d} cy="30" r="4" fill="#1c1917" />))}
        <rect x="10" y="60" width="52" height="36" rx="6" fill="#0d0f0c" />
        <text x="36" y="84" textAnchor="middle" fontSize="17" fontWeight="600" fill="#e8d9ac">24 V</text>
        <rect x="296" y="60" width="56" height="36" rx="6" fill={runs ? "#fde68a" : "#e7e5e4"} stroke="#1c1917" />
        <text x="324" y="84" textAnchor="middle" fontSize="17" fontWeight="600" fill="#1c1917">{runs ? "ON" : "OFF"}</text>
        {SWITCHES.map((name, i) => (
          <text key={name} x={x[i]} y="54" textAnchor="middle" fontSize="15" fill="#292524">{["Thermostat", "Pressure", "Limit"][i]}</text>
        ))}
        <text x="288" y="112" textAnchor="end" fontSize="15" fill="#292524">Relay coil (the load)</text>
      </svg>
      <p className="mt-3 text-[14px] font-medium text-stone-800">Open or close each switch</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {SWITCHES.map((name, i) => (
          <button key={name} type="button" aria-pressed={closed[i]} onClick={() => { used("circuit"); setClosed(closed.map((c, j) => (j === i ? !c : c))); }} className={`min-h-11 rounded-xl border px-3.5 py-2 text-[14px] font-semibold ${focusRing} ${closed[i] ? "border-emerald-600 bg-emerald-50 text-emerald-950" : "border-red-300 bg-red-50 text-red-900"}`}>
            {name}: {closed[i] ? "closed" : "open"}
          </button>
        ))}
      </div>
      <p className="mt-5 text-[14px] font-medium text-stone-800">Put the meter across</p>
      <div className="mt-2">
        <Pick label="Put the meter across" value={across} onChange={(v) => { used("circuit"); setAcross(v); }} options={[...SWITCHES.map((name, i) => ({ value: i as 0 | 1 | 2 | 3, label: name as string })), { value: 3 as const, label: "The coil" }]} />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center">
        <Big label="The meter reads" value={`${volts} V`} />
        <p aria-live="polite" className="text-[15.5px] leading-relaxed">
          {across === 3
            ? runs ? "The coil has its full 24 volts, so it pulls in." : "No voltage at the coil. Something before it is open, so go find it."
            : volts === 24 ? "All 24 volts are stacked up across this one. You found the open switch."
              : closed[across] ? "Closed, so both sides are the same point and the meter reads 0."
                : "This one is open too, but another switch is also open. With two breaks in the loop, the meter across just one of them reads 0."}
        </p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ boiling
export function BoilingTry({ rows }: { readonly rows: PtRows }) {
  const [psig, setPsig] = useState(118);
  const temp = Math.round(tempAt(rows, psig, 1) ?? 0);
  return (
    <div>
      <label className="block text-[14px] font-medium text-stone-800">
        Pressure on R-410A: {psig} psig
        <input type="range" min={60} max={440} value={psig} onChange={(e) => { used("boiling"); setPsig(Number(e.target.value)); }} className={slider} />
      </label>
      <div className="mt-4 grid gap-3 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center">
        <Big label="It boils at" value={`${temp}°F`} />
        <p aria-live="polite" className="text-[15.5px] leading-relaxed">
          {temp < 32
            ? "Colder than freezing. On a real indoor coil, the water from the air would turn to ice."
            : temp < 70
              ? "Colder than a 75°F room, so heat runs from the room into the refrigerant and boils it. This is the indoor coil."
              : temp <= 95
                ? "Too warm to cool a room well, and not hot enough to get rid of heat on a 95°F day."
                : "Hotter than a 95°F day, so heat runs out of the refrigerant into the outdoor air. This is the outdoor coil."}
        </p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ PT chart
export function PtChartTry({ choices }: { readonly choices: readonly PtChoice[] }) {
  const [id, setId] = useState(choices[0].id);
  const [side, setSide] = useState<"low" | "high">("low");
  const [text, setText] = useState("118");
  const chosen = choices.find((choice) => choice.id === id) ?? choices[0];
  const column = side === "low" ? 2 : 1;
  const psig = Number(text);
  const temp = text.trim() && Number.isFinite(psig) ? tempAt(chosen.rows, psig, column) : null;
  const at = temp === null ? -1 : chosen.rows.findIndex((row) => row[0] >= temp);
  const near = at < 0 ? [] : chosen.rows.slice(Math.max(0, at - 2), at + 3);
  return (
    <div>
      <p className="text-[14px] font-medium text-stone-800">1. Refrigerant on the nameplate</p>
      <div className="mt-2">
        <Pick label="Refrigerant" value={id} onChange={(v) => { used("pt-chart"); setId(v); }} options={choices.map((choice) => ({ value: choice.id, label: choice.name }))} />
      </div>
      <p className="mt-5 text-[14px] font-medium text-stone-800">2. Which gauge</p>
      <div className="mt-2">
        <Pick label="Which gauge" value={side} onChange={(v) => { used("pt-chart"); setSide(v); setText(v === "low" ? "118" : "318"); }} options={[{ value: "low", label: "Low side" }, { value: "high", label: "High side" }]} />
      </div>
      <label className="mt-5 block text-[14px] font-medium text-stone-800">
        3. Gauge reading, psig
        <input type="text" inputMode="decimal" value={text} onChange={(e) => { used("pt-chart"); setText(e.target.value.replace(/[^0-9.]/g, "").slice(0, 6)); }} className={`mt-2 block h-12 w-36 rounded-xl border border-stone-300 bg-white px-4 text-lg font-semibold tabular-nums ${focusRing}`} />
      </label>
      <div className="mt-4 grid gap-4 sm:grid-cols-[13rem_minmax(0,1fr)]">
        <Big label={side === "low" ? "Boiling in the evaporator at" : "Condensing at"} value={temp === null ? "Off the chart" : `${Math.round(temp)}°F`} />
        {near.length ? (
          <table className="w-full max-w-sm text-[14.5px] tabular-nums">
            <caption className="sr-only">The rows of the {chosen.name} chart around your reading</caption>
            <thead>
              <tr className="text-left text-[13px] text-stone-600">
                <th scope="col" className="pb-1 font-medium">{chosen.name} psig</th>
                <th scope="col" className="pb-1 font-medium">Temperature</th>
              </tr>
            </thead>
            <tbody>
              {near.map((row) => (
                <tr key={row[0]} className="border-t border-stone-200">
                  <td className="py-1.5">{row[column]}</td>
                  <td className="py-1.5">{row[0]}°F</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>
      <p className="mt-4 text-[15px]">
        Full charts to print:{" "}
        {choices.map((choice, i) => (
          <span key={choice.id}>
            {i ? ", " : ""}
            <Link href={`/resources/pt-chart/${choice.id}`} data-track={`school-pt-${choice.id}`} className={`font-medium text-[#77591B] underline-offset-4 hover:underline ${focusRing}`}>
              {choice.name}
            </Link>
          </span>
        ))}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ cycle
const PARTS = [
  { id: "evaporator", name: "Evaporator", place: "indoor coil", goesIn: "Cold mix of liquid and vapor, about 118 psig and 40°F", does: "Warm house air blows over the coil and boils the refrigerant.", comesOut: "Cool vapor, about 118 psig and 50°F, carrying the heat from the house" },
  { id: "compressor", name: "Compressor", place: "outdoor unit", goesIn: "Cool vapor, about 118 psig", does: "Squeezes the vapor, so its pressure and temperature both jump.", comesOut: "Hot vapor, about 366 psig and often 150°F or more" },
  { id: "condenser", name: "Condenser", place: "outdoor coil", goesIn: "Hot vapor, about 366 psig", does: "The fan pulls outdoor air through the coil. The refrigerant turns back to liquid at about 110°F.", comesOut: "Warm liquid, about 366 psig and 100°F" },
  { id: "metering", name: "Metering device", place: "at the indoor coil", goesIn: "Warm liquid, about 366 psig", does: "Forces the liquid through a small opening, so the pressure drops.", comesOut: "Cold mix of liquid and vapor, about 118 psig and 40°F" },
] as const;
const SPOT = [[78, 110], [220, 34], [362, 110], [220, 186]] as const;

export function CycleTry() {
  const [at, setAt] = useState(0);
  const part = PARTS[at];
  const go = (index: number) => { used("cycle"); setAt(index); };
  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center">
      <svg viewBox="0 0 440 220" className="w-full" role="img" aria-label="The four parts of the refrigeration cycle in a loop: evaporator, compressor, condenser, metering device">
        <g fill="none" strokeWidth="7" strokeLinecap="round">
          <path d="M78 110V34H220" stroke="#0369a1" />
          <path d="M220 34H362V110" stroke="#c2410c" />
          <path d="M362 110V186H220" stroke="#ea9a5b" />
          <path d="M220 186H78V110" stroke="#38a3d1" />
        </g>
        <g fill="#fff" aria-hidden="true">
          <path d="M112 29l9 5-9 5z" /><path d="M318 29l9 5-9 5z" /><path d="M328 181l-9 5 9 5z" /><path d="M121 181l-9 5 9 5z" />
        </g>
        {PARTS.map((p, i) => (
          <g key={p.id} onClick={() => go(i)} className="cursor-pointer">
            <rect x={SPOT[i][0] - 70} y={SPOT[i][1] - 24} width="140" height="48" rx="10" fill={i === at ? "#0d0f0c" : "#fff"} stroke="#1c1917" strokeWidth="1.5" />
            <text x={SPOT[i][0]} y={SPOT[i][1] + 6} textAnchor="middle" fontSize="17" fontWeight="600" fill={i === at ? "#e8d9ac" : "#1c1917"}>{p.name}</text>
          </g>
        ))}
        <text x="220" y="105" textAnchor="middle" fontSize="16" fontWeight="600" fill="#0369a1">Low pressure</text>
        <text x="220" y="127" textAnchor="middle" fontSize="16" fontWeight="600" fill="#c2410c">High pressure</text>
      </svg>
      <div>
        <div aria-live="polite">
          <p className="text-lg font-semibold text-[#0A0A0A]">
            {part.name} <span className="font-normal text-stone-600">({part.place})</span>
          </p>
          <dl className="mt-2 space-y-2 text-[15px] leading-relaxed">
            <div><dt className="inline font-semibold">In: </dt><dd className="inline">{part.goesIn}.</dd></div>
            <div><dt className="inline font-semibold">What it does: </dt><dd className="inline">{part.does}</dd></div>
            <div><dt className="inline font-semibold">Out: </dt><dd className="inline">{part.comesOut}.</dd></div>
          </dl>
        </div>
        <button type="button" onClick={() => go((at + 1) % 4)} className={`mt-4 min-h-11 rounded-xl bg-[#0d0f0c] px-4 py-2 text-sm font-semibold text-[#fff9ea] hover:bg-[#25281f] ${focusRing}`}>
          Follow it to the {PARTS[(at + 1) % 4].name.toLowerCase()}
        </button>
        <p className="mt-3 text-[13px] text-stone-600">Typical numbers for R-410A on a hot day. A real system&apos;s will differ.</p>
      </div>
    </div>
  );
}
