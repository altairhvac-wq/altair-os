/**
 * Utah contractor exam practice: the two exams, their published blueprints,
 * and the question type.
 *
 * ============ WHERE THE BLUEPRINTS COME FROM ============
 * Prov, "Utah HVAC Candidate Information Bulletin" v1.6 (effective
 * 2026-10-31, revised 2026-11-19), section 5.2: the content areas of the
 * Utah HVAC written exam (as % of questions) and of the UT Contractors
 * Business and Law exam (as a question count), and each exam's length, time
 * and passing score. Recheck when Prov revises the bulletin.
 *
 * ============ WHERE THE QUESTIONS COME FROM ============
 * Our own questions, written from the open-book references Prov lists for
 * each area: never from any real exam (those are secure; candidates agree not
 * to share them). Each question cites the section it is written from and
 * carries a verbatim quote of the public-law text that proves the answer, so
 * a reader (and our checker) can confirm it. Code-book and manual areas are
 * empty until we can write them from the books themselves.
 *
 * Pure (no imports).
 */

/** The two Utah contractor exams (/utah/practice-exam). */
export type UtahExamId = "hvac" | "business-law";
/** The four sections of the EPA Section 608 exam (/resources/epa-608-practice-test; see epa608.ts). */
export type Epa608ExamId = "epa-608-core" | "epa-608-type-1" | "epa-608-type-2" | "epa-608-type-3";
export type ExamId = UtahExamId | Epa608ExamId;

export type ExamTopic = {
  readonly id: string;
  readonly label: string;
  /** Questions this area has on the real exam (from Prov's bulletin). */
  readonly examQuestions: number;
  /** The open-book references Prov lists for this area, in plain words. */
  readonly references: string;
  /** What OUR questions for this area are written from (shown on the site). */
  readonly writtenFrom: string;
};

export type ExamBlueprint = {
  readonly id: ExamId;
  readonly name: string;
  readonly short: string;
  readonly questions: number;
  readonly minutes: number;
  readonly passPct: number;
  readonly fee: string;
  readonly who: string;
  readonly topics: readonly ExamTopic[];
  /**
   * How the practice exam picks its questions. "blueprint" (the default)
   * takes each topic's published share. "random" draws across the whole
   * bank, for an exam whose publisher gives no share per topic.
   */
  readonly draw?: "blueprint" | "random";
  /** True when `minutes` is our own practice pace because the exam's publisher sets no time limit. */
  readonly paceIsOurs?: boolean;
  /** Replaces the line above the topic list when the default (Prov's shares) does not apply. */
  readonly topicsNote?: string;
};

export type PracticeQuestionItem = {
  readonly id: string;
  readonly exam: ExamId;
  readonly topic: string;
  readonly question: string;
  readonly choices: readonly string[];
  /** 0-based index into `choices`. */
  readonly answer: number;
  readonly explain: string;
  /**
   * What the answer rests on:
   *   - "law": public law or regulation; `quote` is its verbatim text, shown under the answer;
   *   - "calc": a calculation; `cite` names the formula and `explain` shows the working;
   *   - "general": a settled textbook fact of the trade; `cite` names the topic;
   *   - "code": a code-book section (copyrighted, so never quoted here); `cite` names the section to look up.
   */
  readonly basis: QuestionBasis;
  /** The section, formula or topic the question is written from, e.g. "R156-55a-302g(2)(a)(i)". */
  readonly cite: string;
  /** Verbatim text of the law that proves the answer; empty unless basis is "law". */
  readonly quote: string;
};

export type QuestionBasis = "law" | "calc" | "general" | "code";

/** Where each exam's topic pages live: /utah/practice-exam/<exam>/<topic>. */
export function practiceTopicPath(exam: ExamId, topic: string): string {
  return `/utah/practice-exam/${exam}/${topic}`;
}

/**
 * HVAC: Prov publishes percentages of 110 questions. The counts below are
 * those percentages of 110, rounded so they total 110 (25% = 27, 17% = 19,
 * 16% = 17, 8% = 9, each of the four 7% areas = 8, 6% = 6). Our split, not
 * Prov's: Prov publishes only the percentages.
 */
export const HVAC_BLUEPRINT: ExamBlueprint = {
  id: "hvac",
  name: "Utah HVAC Written Exam",
  short: "HVAC exam",
  questions: 110,
  minutes: 270,
  passPct: 70,
  fee: "$85",
  who: "H100 HVAC Contractor qualifiers",
  topics: [
    { id: "rules-law", label: "Rules and law", examQuestions: 27, references: "R156-1, R156-55a and Utah Code 58-1 (the sections Prov lists)", writtenFrom: "the Utah rule and statute sections Prov lists (R156-55a, R156-1, Utah Code 58-1), each answer quoted" },
    { id: "general-knowledge", label: "General knowledge", examQuestions: 19, references: "Modern Refrigeration and Air Conditioning; the 2024 IMC and IRC", writtenFrom: "the 2024 IMC and IFGC (section cited; code text is copyrighted, so it is not quoted)" },
    { id: "systems-sizing", label: "Systems and sizing", examQuestions: 17, references: "ACCA Manual J, Manual S and Manual D", writtenFrom: "the 2024 IMC and standard sizing formulas" },
    { id: "plan-reading", label: "Plan reading", examQuestions: 9, references: "Plans and the 2024 IMC", writtenFrom: "plans and the 2024 IMC" },
    { id: "piping", label: "Piping", examQuestions: 8, references: "2024 IMC and IFGC with Utah amendments", writtenFrom: "the 2024 IMC and IFGC (section cited)" },
    { id: "refrigeration", label: "Refrigeration systems", examQuestions: 8, references: "Modern Refrigeration and Air Conditioning; 2024 IMC", writtenFrom: "EPA's refrigerant rules (40 CFR 82 Subpart F, quoted) and standard refrigeration-cycle facts" },
    { id: "maintenance", label: "Maintenance", examQuestions: 8, references: "Modern Refrigeration and Air Conditioning", writtenFrom: "standard service practice" },
    { id: "math", label: "Math and calculations", examQuestions: 8, references: "ACCA manuals and the duct slide rule", writtenFrom: "the standard HVAC formulas, with the working shown" },
    { id: "electrical", label: "Electrical", examQuestions: 6, references: "Modern Refrigeration and Air Conditioning", writtenFrom: "Ohm's law and the standard electrical formulas, with the working shown, and settled component facts" },
  ],
};

export const BUSINESS_LAW_BLUEPRINT: ExamBlueprint = {
  id: "business-law",
  name: "UT Contractors Business and Law",
  short: "Business and Law exam",
  questions: 60,
  minutes: 120,
  passPct: 70,
  fee: "$85",
  who: "B100, E100, H100, R100, E200, E201, P200 and P201 qualifiers",
  topics: [
    { id: "licensing", label: "Licensing", examQuestions: 10, references: "Utah Code 58-55 and R156-55a", writtenFrom: "Utah Code 58-55 and R156-55a, each answer quoted" },
    { id: "labor-laws", label: "Labor laws", examQuestions: 6, references: "Workers' Compensation Act (34A-2) and New Hire Registry Act (35A-7)", writtenFrom: "Utah's Workers' Compensation Act (34A-2) and New Hire Registry Act (35A-7), each answer quoted" },
    { id: "lien-laws", label: "Lien laws", examQuestions: 3, references: "Preconstruction and Construction Liens (38-1a)", writtenFrom: "Utah's construction lien law (38-1a), each answer quoted" },
    { id: "business-organization", label: "Business organization", examQuestions: 4, references: "NASCLA guide; Utah Code 58-55", writtenFrom: "Utah Code 58-55 and R156-55a, each answer quoted" },
    { id: "estimating-bidding", label: "Estimating and bidding", examQuestions: 6, references: "NASCLA Contractors Guide", writtenFrom: "standard estimating math (markup, margin, overhead, takeoffs), with the working shown" },
    { id: "contract-management", label: "Contract management", examQuestions: 6, references: "NASCLA Contractors Guide", writtenFrom: "Utah Code 58-55 and 38-1a where the law speaks, and standard contract basics" },
    { id: "financial-management", label: "Financial management", examQuestions: 6, references: "NASCLA Contractors Guide", writtenFrom: "standard construction accounting formulas, with the working shown" },
    { id: "project-management", label: "Project management", examQuestions: 5, references: "NASCLA Contractors Guide", writtenFrom: "standard scheduling and job-site practice" },
    { id: "risk-management", label: "Risk management", examQuestions: 5, references: "NASCLA Contractors Guide", writtenFrom: "Utah's insurance, bond and workers' comp rules (quoted) and standard insurance basics" },
    { id: "tax-laws", label: "Tax laws", examQuestions: 5, references: "NASCLA Contractors Guide", writtenFrom: "IRS Publication 15, Employer's Tax Guide for 2026, each answer quoted" },
    { id: "safety", label: "Safety", examQuestions: 4, references: "NASCLA Contractors Guide", writtenFrom: "OSHA's construction rules (29 CFR 1926) and injury recordkeeping rules (29 CFR 1904), each answer quoted" },
  ],
};

export const EXAM_BLUEPRINTS: Record<UtahExamId, ExamBlueprint> = {
  hvac: HVAC_BLUEPRINT,
  "business-law": BUSINESS_LAW_BLUEPRINT,
};
