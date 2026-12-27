/**
 * Ladders (owner's redesign brief, 2026-12-26: "Choices are piled up with no ladder: four meters, multiple bags"):
 * where a tech has several tools of one kind to choose from, the rungs in the order they are usually bought, each with
 * the work it is for. What each one cannot do is its own "skip it if" line, from verdicts.ts, so a rung never says
 * anything the tool's page does not.
 *
 * Three ladders, as the brief lists them. A rung's `step` is a few words: who it is for.
 *
 * Pure data. scripts/verify-tool-store.mjs checks every slug and the wording.
 */
export type Ladder = {
  readonly id: string;
  readonly title: string;
  /** One line: what moves you up it. */
  readonly climb: string;
  readonly rungs: readonly { readonly slug: string; readonly step: string }[];
};

export const LADDERS: readonly Ladder[] = [
  {
    id: "meters",
    title: "Meters",
    climb: "Step up when the work asks for a reading your meter does not take.",
    rungs: [
      { slug: "klein-cl320kit", step: "Starter" },
      { slug: "fluke-902-fc", step: "Daily service" },
      { slug: "fieldpiece-sc680", step: "Rooftops and hard starts" },
    ],
  },
  {
    id: "charging",
    title: "Charging",
    climb: "Ask your shop first. Every one of these needs an EPA 608 card before it touches a system.",
    rungs: [
      { slug: "yellow-jacket-42036", step: "School and backup" },
      { slug: "testo-550s", step: "Compact" },
      { slug: "fieldpiece-sm482v", step: "Four-port service" },
      { slug: "fieldpiece-jl3kh6", step: "Hose-free checks" },
    ],
  },
  {
    id: "bags",
    title: "Bags",
    climb: "Start open and small. Pay for pockets once you know what you carry.",
    rungs: [
      { slug: "klein-tradesman-tote", step: "Starter" },
      { slug: "veto-mb", step: "Maintenance" },
      { slug: "veto-tech-mct", step: "Service" },
      { slug: "veto-tech-pac", step: "Roofs and ladders" },
    ],
  },
];
