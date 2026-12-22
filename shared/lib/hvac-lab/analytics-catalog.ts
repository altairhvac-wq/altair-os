/**
 * Names for the Lab's analytics: each unit's name, its calls' names by number, and its answers' labels by the slug the
 * events carry (lowercase, letters and digits only). Used on the platform analytics page, server side.
 *
 * Pure module.
 */
import { DIAGNOSES, FAULTS } from "@/shared/lib/hvac-lab/faults";
import { AC_DIAGNOSES, AC_FAULTS } from "@/shared/lib/hvac-lab/ac/faults";
import { BO_DIAGNOSES, BO_FAULTS } from "@/shared/lib/hvac-lab/bo/faults";
import { GP_DIAGNOSES, GP_FAULTS } from "@/shared/lib/hvac-lab/gp/faults";
import { HP_DIAGNOSES, HP_FAULTS } from "@/shared/lib/hvac-lab/hp/faults";
import { MS_DIAGNOSES, MS_FAULTS } from "@/shared/lib/hvac-lab/ms/faults";
import { RT_DIAGNOSES, RT_FAULTS } from "@/shared/lib/hvac-lab/rt/faults";
import { WI_DIAGNOSES, WI_FAULTS } from "@/shared/lib/hvac-lab/wi/faults";
import { CH_DIAGNOSES, CH_FAULTS } from "@/shared/lib/hvac-lab/ch/faults";
import { AH_DIAGNOSES, AH_FAULTS } from "@/shared/lib/hvac-lab/ah/faults";

type Catalog = { readonly name: string; readonly calls: readonly { readonly name: string }[]; readonly answers: Readonly<Record<string, { readonly label: string }>> };

const UNITS: Readonly<Record<string, Catalog>> = {
  furnace: { name: "Gas furnace", calls: FAULTS, answers: DIAGNOSES },
  ac: { name: "Air conditioner", calls: AC_FAULTS, answers: AC_DIAGNOSES },
  hp: { name: "Heat pump", calls: HP_FAULTS, answers: HP_DIAGNOSES },
  ms: { name: "Mini split", calls: MS_FAULTS, answers: MS_DIAGNOSES },
  gp: { name: "Gas pack", calls: GP_FAULTS, answers: GP_DIAGNOSES },
  bo: { name: "Boiler", calls: BO_FAULTS, answers: BO_DIAGNOSES },
  rt: { name: "Rooftop unit", calls: RT_FAULTS, answers: RT_DIAGNOSES },
  wi: { name: "Walk-in", calls: WI_FAULTS, answers: WI_DIAGNOSES },
  ch: { name: "Chiller plant", calls: CH_FAULTS, answers: CH_DIAGNOSES },
  ah: { name: "Air handler", calls: AH_FAULTS, answers: AH_DIAGNOSES },
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24);

export const labUnitName = (unit: string) => UNITS[unit]?.name ?? unit;
export const labCallName = (unit: string, call: number) => UNITS[unit]?.calls[call - 1]?.name ?? `Call ${call}`;
export function labAnswerLabel(unit: string, answerSlug: string): string {
  const answers = UNITS[unit]?.answers;
  if (!answers) return answerSlug;
  const hit = Object.entries(answers).find(([id]) => slug(id) === answerSlug);
  return hit ? hit[1].label : answerSlug;
}
