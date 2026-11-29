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

export type ExamId = "hvac" | "business-law";

export type ExamTopic = {
  readonly id: string;
  readonly label: string;
  /** Questions this area has on the real exam (from Prov's bulletin). */
  readonly examQuestions: number;
  /** Where its questions come from, in plain words. */
  readonly references: string;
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
  /** The section the question is written from, e.g. "R156-55a-302g(2)(a)(i)". */
  readonly cite: string;
  /** Verbatim text of that section that proves the answer (public law). */
  readonly quote: string;
};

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
    { id: "rules-law", label: "Rules and law", examQuestions: 27, references: "R156-1, R156-55a and Utah Code 58-1 (the sections Prov lists)" },
    { id: "general-knowledge", label: "General knowledge", examQuestions: 19, references: "Modern Refrigeration and Air Conditioning; the 2024 IMC and IRC" },
    { id: "systems-sizing", label: "Systems and sizing", examQuestions: 17, references: "ACCA Manual J, Manual S and Manual D" },
    { id: "plan-reading", label: "Plan reading", examQuestions: 9, references: "Plans and the 2024 IMC" },
    { id: "piping", label: "Piping", examQuestions: 8, references: "2024 IMC and IFGC with Utah amendments" },
    { id: "refrigeration", label: "Refrigeration systems", examQuestions: 8, references: "Modern Refrigeration and Air Conditioning; 2024 IMC" },
    { id: "maintenance", label: "Maintenance", examQuestions: 8, references: "Modern Refrigeration and Air Conditioning" },
    { id: "math", label: "Math and calculations", examQuestions: 8, references: "ACCA manuals and the duct slide rule" },
    { id: "electrical", label: "Electrical", examQuestions: 6, references: "Modern Refrigeration and Air Conditioning" },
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
    { id: "licensing", label: "Licensing", examQuestions: 10, references: "Utah Code 58-55 and R156-55a" },
    { id: "labor-laws", label: "Labor laws", examQuestions: 6, references: "Workers' Compensation Act (34A-2) and New Hire Registry Act (35A-7)" },
    { id: "lien-laws", label: "Lien laws", examQuestions: 3, references: "Preconstruction and Construction Liens (38-1a)" },
    { id: "business-organization", label: "Business organization", examQuestions: 4, references: "NASCLA guide; Utah Code 58-55" },
    { id: "estimating-bidding", label: "Estimating and bidding", examQuestions: 6, references: "NASCLA Contractors Guide" },
    { id: "contract-management", label: "Contract management", examQuestions: 6, references: "NASCLA Contractors Guide" },
    { id: "financial-management", label: "Financial management", examQuestions: 6, references: "NASCLA Contractors Guide" },
    { id: "project-management", label: "Project management", examQuestions: 5, references: "NASCLA Contractors Guide" },
    { id: "risk-management", label: "Risk management", examQuestions: 5, references: "NASCLA Contractors Guide" },
    { id: "tax-laws", label: "Tax laws", examQuestions: 5, references: "NASCLA Contractors Guide" },
    { id: "safety", label: "Safety", examQuestions: 4, references: "NASCLA Contractors Guide" },
  ],
};

export const EXAM_BLUEPRINTS: Record<ExamId, ExamBlueprint> = {
  hvac: HVAC_BLUEPRINT,
  "business-law": BUSINESS_LAW_BLUEPRINT,
};
