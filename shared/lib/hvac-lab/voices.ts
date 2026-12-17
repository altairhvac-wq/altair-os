/**
 * The callers' voices (owner, 2026-12-17: "a voice reading like the customer
 * telling you about the problem"). Each name always has the same stock
 * ElevenLabs voice; the owner's own clone is kept for lesson narration.
 * The clips are made ahead of time by scripts/make-hvac-lab-voices.mjs and
 * served as small files, so nothing is generated while someone plays.
 * Pure module.
 */

/** Name -> ElevenLabs stock voice id (all American, matched to the name). */
export const CALLER_VOICES: Readonly<Record<string, string>> = {
  Linda: "XrExE9yKIg1WjnnlVkGX", // Matilda
  Marcus: "iP95p4xoKVk53GoZ742B", // Chris
  Priya: "cgSgspJ2msm6clMCkdW9", // Jessica
  Dale: "pqHfZKP75CvOlQylNhV4", // Bill
  Rosa: "EXAVITQu4vr4xnSDxMaL", // Sarah
  Kevin: "bIHbv24MWmeRgasZH58o", // Will
  Grace: "hpp4J3VqNfWAUOO0d1Us", // Bella
  Tom: "CwhRBWXzGAHq8TQ4Fs17", // Roger
  Aisha: "FGY2WhTYpPnrIDTdsKH5", // Laura
  Walt: "nPczCjzI2devNBz1zQrb", // Brian
  Jenny: "SAz9YHcvj6GT2YYXdXww", // River
  Hector: "cjVigY5qzO86Huf0OWal", // Eric
  Beth: "XrExE9yKIg1WjnnlVkGX", // Matilda
};

/** What every caller says once the heat is back. */
export const THANKS_ASK = "Oh, I can feel warm air! Thank you. What was wrong with it?";
export const THANKS_DONE = "Thanks for explaining it. It's good to have heat again.";

/** FNV-1a, 32 bits: the same short name for the same words in the same voice, in Node and the browser. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** Where the clip of this caller saying these words lives. */
export function clipFor(name: string, words: string): string {
  return `/marketing/hvac-lab/voice/${name.toLowerCase()}-${hash(`${CALLER_VOICES[name] ?? ""}|${words}`)}.mp3`;
}
