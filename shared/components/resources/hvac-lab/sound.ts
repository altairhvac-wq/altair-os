import type { FurnaceState } from "@/shared/lib/hvac-lab/furnace";

/**
 * What the furnace sounds like, and the bench's feedback sounds (2026-12-20, owner: "We also need to add sound").
 *
 * Real recordings now, not filtered noise: short ElevenLabs sound effects in public/marketing/hvac-lab/sfx (about
 * 250 KB in all, fetched when a call opens). The inducer, burners and blower are seamless loops whose level and
 * pitch follow the furnace; a relay clacks when one changes, the gas lights with a whoosh, a lead clips on with a
 * click, and the call has a ring, a meter beep, a right/wrong sound and a short celebration when it is fixed.
 *
 * iPhones: Web Audio stays silent while the ringer switch is on silent unless the page says it plays media
 * (navigator.audioSession, Safari 16.4+). Sound starts on the first tap, as every phone browser requires.
 */
export type Cue = "ring" | "beep" | "correct" | "wrong" | "solved";
export type Sound = {
  readonly update: (f: FurnaceState | null) => void;
  readonly touch: () => void;
  readonly play: (cue: Cue) => void;
  readonly wake: () => void;
  readonly close: () => void;
};

const SFX = "/marketing/hvac-lab/sfx/";
const LOOPS = ["inducer", "flame", "blower"] as const;
const ONE_SHOTS = ["ring", "clip", "beep", "relay", "ignite", "correct", "wrong", "solved"] as const;
// Owner 2026-12-20: "It beeps pretty loud every time you put the leads on something": the lead click and the
// reading beep are kept soft; they happen dozens of times a call.
const LOUD: Record<string, number> = { ring: 0.55, clip: 0.25, beep: 0.08, relay: 0.6, ignite: 0.75, correct: 0.6, wrong: 0.5, solved: 0.7 };

export function makeSound(): Sound {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback";
  } catch {
    // Older browsers have no audio session; they follow the device volume anyway.
  }
  const ctx = new AudioContext();
  const out = ctx.createGain();
  out.gain.value = 0.9;
  out.connect(ctx.destination);

  const buffers = new Map<string, AudioBuffer>();
  const loops = new Map<string, { readonly src: AudioBufferSourceNode; readonly gain: GainNode }>();
  let closed = false;
  // A cue asked for while its file is still loading plays when it arrives, if that is soon (the call's ring).
  const waiting = new Map<string, number>();

  const shot = (name: string, loud = LOUD[name] ?? 0.6) => {
    const buffer = buffers.get(name);
    if (!buffer) {
      waiting.set(name, Date.now());
      return;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = loud;
    src.connect(gain).connect(out);
    src.start();
  };

  for (const name of [...LOOPS, ...ONE_SHOTS]) {
    fetch(SFX + name + ".mp3")
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => {
        if (closed) return;
        buffers.set(name, buffer);
        if ((LOOPS as readonly string[]).includes(name)) {
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          src.loop = true;
          const gain = ctx.createGain();
          gain.gain.value = 0;
          src.connect(gain).connect(out);
          src.start();
          loops.set(name, { src, gain });
        }
        const asked = waiting.get(name);
        if (asked !== undefined) {
          waiting.delete(name);
          if (Date.now() - asked < 2500) shot(name);
        }
      })
      .catch(() => {
        // A missing file means a quiet bench, never a broken one.
      });
  }

  const ease = (p: AudioParam, v: number) => p.setTargetAtTime(v, ctx.currentTime, 0.12);
  let relays = "";
  let lit = false;
  return {
    update: (f) => {
      const turn = f?.inducerSpeed ?? 0;
      const inducer = loops.get("inducer");
      if (inducer) {
        ease(inducer.gain.gain, turn ** 2 * 0.42);
        ease(inducer.src.playbackRate, 0.55 + turn * 0.45);
      }
      const blower = loops.get("blower");
      if (blower) {
        ease(blower.gain.gain, (f?.blowerSpeed ?? 0) ** 2 * 0.38);
        ease(blower.src.playbackRate, 0.7 + (f?.blowerSpeed ?? 0) * 0.3);
      }
      const flameLevel = f?.flame ?? 0;
      const flame = loops.get("flame");
      if (flame) ease(flame.gain.gain, flameLevel * 0.42);
      if (flameLevel > 0.3 && !lit) shot("ignite");
      lit = flameLevel > 0.3;
      const now = f ? `${f.circuit.relayInducer}${f.circuit.relayIgniter}${f.circuit.relayValve}${f.circuit.relayBlowerTap}` : relays;
      if (relays && now !== relays) shot("relay");
      relays = now;
    },
    touch: () => shot("clip"),
    play: (cue) => shot(cue),
    wake: () => void (ctx.state === "suspended" ? ctx.resume() : null),
    close: () => {
      closed = true;
      void ctx.close();
    },
  };
}
