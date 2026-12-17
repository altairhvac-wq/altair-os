/**
 * Makes the HVAC Lab callers' voice clips (2026-12-17).
 *
 *   ELEVENLABS_API_KEY=... node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/make-hvac-lab-voices.mjs [--dry]
 *
 * Every line every caller can say (their opening, the symptom, the extra
 * remark, the two thank-you lines) in that caller's stock voice, written to
 * public/marketing/hvac-lab/voice/<name>-<hash>.mp3. Clips that already exist
 * are kept; clips no caller says any more are deleted. The key is read from
 * the environment and never printed. Paid: about 50 characters a clip.
 */
import { existsSync, mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { callerFor } from "@/shared/lib/hvac-lab/customer";
import { FAULTS } from "@/shared/lib/hvac-lab/faults";
import { CALLER_VOICES, THANKS_ASK, THANKS_DONE, clipFor } from "@/shared/lib/hvac-lab/voices";

const OUT = "public/marketing/hvac-lab/voice";
const dry = process.argv.includes("--dry");
const key = process.env.ELEVENLABS_API_KEY;
if (!dry && !key) throw new Error("ELEVENLABS_API_KEY is not set");
mkdirSync(OUT, { recursive: true });

const wanted = new Map();
for (const fault of FAULTS) {
  const c = callerFor(fault);
  for (const words of [...c.lines, THANKS_ASK, THANKS_DONE]) wanted.set(clipFor(c.name, words), { name: c.name, words });
}
let made = 0, kept = 0, chars = 0;
for (const [url, { name, words }] of wanted) {
  const file = join(OUT, url.split("/").pop());
  if (existsSync(file)) { kept++; continue; }
  chars += words.length;
  if (dry) { made++; continue; }
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${CALLER_VOICES[name]}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text: words, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true } }),
  });
  if (!res.ok) throw new Error(`${name}: ElevenLabs answered ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  made++;
}
const keep = new Set([...wanted.keys()].map((u) => u.split("/").pop()));
let removed = 0;
for (const f of readdirSync(OUT)) if (f.endsWith(".mp3") && !keep.has(f)) { if (!dry) unlinkSync(join(OUT, f)); removed++; }
console.log(`${wanted.size} clips: ${made} ${dry ? "to make" : "made"} (${chars} characters), ${kept} kept, ${removed} ${dry ? "to delete" : "deleted"}`);
