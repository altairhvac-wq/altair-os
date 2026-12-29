/**
 * "What are you working on today?" (owner's storefront brief, 2026-12-28, Phase 7): ten kinds of work, each with its
 * short list of tools (jobs.ts) and where to practice it for free: a Lab unit, School lessons and calculators.
 *
 * Pure data. scripts/verify-tool-store.mjs checks every id, picture, unit and lesson.
 */
export type ServiceCall = {
  readonly id: string;
  readonly title: string;
  /** The tool list in jobs.ts. */
  readonly job: string;
  /** public/store/art/<art>.webp */
  readonly art: string;
  readonly alt: string;
  readonly lab: { readonly unit: string; readonly label: string };
  readonly lessons: readonly string[];
  readonly calculators: readonly { readonly href: string; readonly label: string }[];
};

const SUPERHEAT = { href: "/resources/superheat-subcooling-calculator", label: "Superheat and subcooling calculator" } as const;
const PT_CHART = { href: "/resources/pt-chart/r-410a", label: "R-410A PT chart" } as const;
const LEAK_RATE = { href: "/resources/refrigerant-leak-rate-calculator", label: "Leak rate calculator" } as const;

export const SERVICE_CALLS: readonly ServiceCall[] = [
  { id: "nocool", title: "No cooling", job: "nocool", art: "call-nocool", alt: "Illustration: a technician testing an outdoor AC unit at sunset", lab: { unit: "ac", label: "Work a no-cool call" }, lessons: ["condenser-fan-not-spinning", "compressor-wont-start"], calculators: [SUPERHEAT] },
  { id: "noheat", title: "No heating", job: "noheat", art: "call-noheat", alt: "Illustration: a technician looking into a furnace with a flashlight", lab: { unit: "furnace", label: "Work a no-heat call" }, lessons: ["furnace-sequence", "inducer-runs-no-heat"], calculators: [] },
  { id: "electrical", title: "Electrical troubleshooting", job: "electrical", art: "call-electrical", alt: "Illustration: meter leads on the terminals of a control panel", lab: { unit: "gp", label: "Trace a fault on a package unit" }, lessons: ["read-any-schematic", "capacitors-fail"], calculators: [] },
  { id: "maintenance", title: "Preventive maintenance", job: "maintenance", art: "call-maintenance", alt: "Illustration: a clean filter sliding into an air handler", lab: { unit: "ah", label: "Walk an air handler" }, lessons: ["central-air-conditioner", "lights-then-shuts-off"], calculators: [] },
  { id: "charging", title: "Refrigerant charging", job: "refrigerant", art: "call-refrigerant", alt: "Illustration: gauges connected to service valves", lab: { unit: "hp", label: "Read a heat pump's pressures" }, lessons: ["superheat-subcooling"], calculators: [SUPERHEAT, PT_CHART, LEAK_RATE] },
  { id: "airflow", title: "Airflow diagnostics", job: "airflow", art: "call-airflow", alt: "Illustration: a manometer reading pressure in ductwork", lab: { unit: "ah", label: "Chase an airflow fault" }, lessons: ["furnace-overheating", "duct-sizing-install"], calculators: [] },
  { id: "rtu", title: "Commercial rooftop units", job: "rtu", art: "call-rtu", alt: "Illustration: rooftop units with a city skyline behind", lab: { unit: "rt", label: "Work a 40-ton rooftop unit" }, lessons: ["five-compressor-types"], calculators: [SUPERHEAT] },
  { id: "chiller", title: "Chiller service", job: "chiller", art: "call-chiller", alt: "Illustration: a centrifugal chiller in a plant room", lab: { unit: "ch", label: "Work a chiller call" }, lessons: ["five-compressor-types"], calculators: [PT_CHART, LEAK_RATE] },
  { id: "boiler", title: "Boiler service", job: "boiler", art: "call-boiler", alt: "Illustration: a boiler room with pumps and piping", lab: { unit: "bo", label: "Work a boiler call" }, lessons: ["boiler-unit", "boiler-relief-valve"], calculators: [] },
  { id: "install", title: "Installation", job: "install", art: "call-install", alt: "Illustration: an installer brazing a copper line", lab: { unit: "ms", label: "Explore a mini split" }, lessons: ["mini-split", "duct-sizing-install"], calculators: [] },
];
