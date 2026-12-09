import { RESOURCES_EPA608_PATH } from "../catalog";
import type { Epa608ExamId, ExamBlueprint } from "./blueprints";

/**
 * EPA Section 608 practice: the four sections of the technician
 * certification test, as blueprints for the practice-exam component.
 *
 * ============ WHERE THE FACTS COME FROM ============
 * 40 CFR part 82, subpart F, Appendix D (read on govinfo.gov, 2024 edition,
 * on December 8, 2026): each test has 25 questions from Group 1 (Core) and
 * 25 from each relevant technical group; Universal is 100; the passing
 * score for the closed-book tests is 70 percent, and 84 percent for a
 * mail-in Type I test. 40 CFR 82.161(a): what each type covers.
 *
 * EPA sets no time limit in the rule, so the minutes below are OUR practice
 * pace (`paceIsOurs`), not a fact about the real test. EPA publishes a topic
 * outline for each section but no number of questions per topic, so the
 * practice exam draws at random across a section's bank (`draw: "random"`),
 * and a topic's `examQuestions` is 0 and never shown.
 *
 * ============ WHERE THE QUESTIONS COME FROM ============
 * Our own questions, never real exam questions: EPA releases its test bank
 * only to approved certifying programs, and they must keep it confidential
 * (82.161 and Appendix D). Each question is written from the text of 40 CFR
 * part 82 subpart F, with the passage that proves the answer quoted under
 * it, or is a settled refrigeration fact, and each was answered blind by a
 * second checker before it was published (epa608-questions.ts).
 */

export const EPA608_PATH = RESOURCES_EPA608_PATH;
/** The address of each section's page of every question: /resources/epa-608-practice-test/<slug>. */
export const EPA608_SECTION_SLUG: Record<Epa608ExamId, string> = { "epa-608-core": "core", "epa-608-type-1": "type-1", "epa-608-type-2": "type-2", "epa-608-type-3": "type-3" };
export const EPA608_BANK_BASE = `${EPA608_PATH}/bank`;

const WRITTEN_LAW = "40 CFR part 82 subpart F, each answer quoted";
const TOPICS_NOTE =
  "The areas of EPA's published topic outline for this section. EPA does not publish how many questions each area gets, so the practice exam draws at random across all of them.";

const section = (id: Epa608ExamId, name: string, short: string, who: string, topics: ExamBlueprint["topics"]): ExamBlueprint => ({
  id,
  name,
  short,
  questions: 25,
  minutes: 30,
  paceIsOurs: true,
  passPct: 70,
  fee: "Set by the certifying organization",
  who,
  topics,
  draw: "random",
  topicsNote: TOPICS_NOTE,
});

const topic = (id: string, label: string, references: string, writtenFrom = WRITTEN_LAW) => ({ id, label, examQuestions: 0, references, writtenFrom });

export const EPA608_BLUEPRINTS: readonly ExamBlueprint[] = [
  section("epa-608-core", "Core", "Core", "Everyone: Core is part of every certification type", [
    topic("section-608-regulations", "Section 608 regulations", "Definitions, covered equipment, certified recovery equipment, the sales restriction, technician certification"),
    topic("clean-air-act", "The venting prohibition", "What may not be released, during service and at disposal, and what is exempt"),
    topic("three-rs", "Recover, recycle, reclaim", "What each word means in the rule"),
    topic("recovery-techniques", "Recovery techniques", "Keeping refrigerants separate and recovering faster", "the rule text and settled refrigeration practice"),
    topic("substitute-refrigerants-oils", "Substitute refrigerants and oils", "Blends, fractionation and lubricants", "the rule text and settled refrigeration facts"),
    topic("environmental-impacts", "Ozone and the environment", "Chlorine, CFCs, HCFCs and HFCs", "settled facts about ozone depletion"),
    topic("refrigeration", "Refrigeration basics", "Refrigerant states, pressures and gauges", "settled refrigeration-cycle facts"),
    topic("dehydration-evacuation", "Dehydration and evacuation", "Why air and moisture are removed", "settled service practice"),
    topic("safety", "Safety", "Oxygen deprivation, frostbite, cylinders, nitrogen", "settled safety practice"),
    topic("shipping", "Cylinders and labels", "Labelling what a cylinder holds", "settled practice"),
  ]),
  section("epa-608-type-1", "Type I: small appliances", "Type I", "Technicians who service small appliances", [
    topic("type-1", "All Type I questions", "Small appliance recovery requirements and techniques, and safety", "40 CFR part 82 subpart F (quoted) and settled refrigeration facts"),
  ]),
  section("epa-608-type-2", "Type II: high-pressure appliances", "Type II", "Technicians who service medium-, high- and very-high-pressure appliances", [
    topic("type-2", "All Type II questions", "Leak detection, leak repair requirements, recovery techniques and requirements, refrigeration and safety", "40 CFR part 82 subpart F (quoted) and settled refrigeration facts"),
  ]),
  section("epa-608-type-3", "Type III: low-pressure appliances", "Type III", "Technicians who service low-pressure appliances", [
    topic("type-3", "All Type III questions", "Leak detection and repair, recovery and recharging, refrigeration and safety for low-pressure appliances", "40 CFR part 82 subpart F (quoted) and settled refrigeration facts"),
  ]),
];

export const EPA608_EXAM_IDS: readonly Epa608ExamId[] = EPA608_BLUEPRINTS.map((entry) => entry.id as Epa608ExamId);
