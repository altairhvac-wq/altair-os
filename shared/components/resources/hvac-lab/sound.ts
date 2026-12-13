import type { FurnaceState } from "@/shared/lib/hvac-lab/furnace";

/**
 * What the furnace sounds like. A tech hears a relay click, an inducer wind
 * up and the burners light before any meter comes out. Everything here is
 * made from filtered noise, so there is nothing to download.
 */
export type Sound = { readonly update: (f: FurnaceState | null) => void; readonly touch: () => void; readonly wake: () => void; readonly close: () => void };

export function makeSound(): Sound {
  const ctx = new AudioContext();
  const out = ctx.createGain();
  out.gain.value = 0.55;
  out.connect(ctx.destination);

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const hiss = (type: BiquadFilterType, hz: number, q: number) => {
    const from = ctx.createBufferSource();
    from.buffer = noise;
    from.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    from.connect(filter).connect(gain).connect(out);
    from.start();
    return { filter, gain };
  };
  const inducer = hiss("bandpass", 420, 1.4);
  const blower = hiss("lowpass", 300, 0.4);
  const flame = hiss("lowpass", 170, 0.7);
  const whine = ctx.createOscillator();
  const whineGain = ctx.createGain();
  whine.type = "triangle";
  whineGain.gain.value = 0;
  whine.connect(whineGain).connect(out);
  whine.start();

  const knock = (hz: number, loud: number) => {
    const from = ctx.createBufferSource();
    from.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = 2.5;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(loud, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    from.connect(filter).connect(gain).connect(out);
    from.start(now, Math.random(), 0.06);
  };

  let relays = "";
  const ease = (p: AudioParam, v: number) => p.setTargetAtTime(v, ctx.currentTime, 0.09);
  return {
    update: (f) => {
      const turn = f?.inducerSpeed ?? 0;
      ease(inducer.gain.gain, turn ** 2 * 0.075);
      ease(inducer.filter.frequency, 180 + turn * 300);
      ease(whineGain.gain, turn ** 2 * 0.006);
      ease(whine.frequency, 60 + turn * 170);
      ease(blower.gain.gain, (f?.blowerSpeed ?? 0) ** 2 * 0.16);
      ease(flame.gain.gain, (f?.flame ?? 0) * 0.26);
      const now = f ? `${f.circuit.relayInducer}${f.circuit.relayIgniter}${f.circuit.relayValve}${f.circuit.relayBlowerTap}` : relays;
      if (relays && now !== relays) knock(1900, 0.7);
      relays = now;
    },
    touch: () => knock(3600, 0.35),
    wake: () => void (ctx.state === "suspended" ? ctx.resume() : null),
    close: () => void ctx.close(),
  };
}
