/**
 * The IntelliPak's service calls: a change to the parts and the day, nothing else (the unit works out every reading,
 * diagnostic and symptom). Every call is about the humidity sensors that feed the comparative enthalpy economizer.
 * Call 1 is the owner's own call (2026-12-22): a new Dwyer RHPX put in for the outdoor sensor, and the TD7 still showing
 * "Outdoor Air Humidity Source Failure" with dashes for Outdoor Air Relative Humidity Local.
 */
import { GOOD_IP, type IpParts } from "@/shared/lib/hvac-lab/ip/unit";

export type IpSection = "wiring" | "sensor" | "supply";

export const IP_SECTIONS: readonly { readonly id: IpSection; readonly title: string; readonly text: string }[] = [
  { id: "wiring", title: "Wiring a 4-20 mA loop", text: "Two wires, one loop: the 24 volts out, the sensor, and the current back to the input." },
  { id: "sensor", title: "The outdoor sensor", text: "The RHPX's switches, a dead sensor, and one that reads wrong." },
  { id: "supply", title: "Return sensor and the 24 volts", text: "The return air sensor and the humidity board's own 24 volt outputs." },
];

export type IpDiagnosis =
  | "blackOnVinMinus" | "blackLoose" | "swapped" | "blueOpen" | "plugPin" | "loopShort"
  | "voltageMode" | "rhpxDead" | "rhpxStuck"
  | "raSensor" | "raWire" | "board24";

export const IP_DIAGNOSES: Readonly<Record<IpDiagnosis, { readonly label: string; readonly group: string }>> = {
  blackOnVinMinus: { label: "Black landed on VIN- instead of OUT 1", group: "Wiring a 4-20 mA loop" },
  blackLoose: { label: "Black wire not landed", group: "Wiring a 4-20 mA loop" },
  swapped: { label: "Blue and black swapped", group: "Wiring a 4-20 mA loop" },
  blueOpen: { label: "Blue wire open to the sensor", group: "Wiring a 4-20 mA loop" },
  plugPin: { label: "Pin backed out of the plug", group: "Wiring a 4-20 mA loop" },
  loopShort: { label: "Loop wires shorted together", group: "Wiring a 4-20 mA loop" },
  voltageMode: { label: "Sensor set to voltage output", group: "The outdoor sensor" },
  rhpxDead: { label: "Outdoor sensor failed", group: "The outdoor sensor" },
  rhpxStuck: { label: "Outdoor sensor reading high", group: "The outdoor sensor" },
  raSensor: { label: "Return sensor failed", group: "Return sensor and the 24 volts" },
  raWire: { label: "Return sensor wire open", group: "Return sensor and the 24 volts" },
  board24: { label: "Humidity board's 24 V out failed", group: "Return sensor and the 24 volts" },
};

/** The day: outside, and the building (the return air). */
export type IpDay = { readonly outdoorF: number; readonly outdoorRh: number; readonly insideF: number; readonly insideRh: number };
/** The owner's call: 58 to 60 F outside, the return reading 35.8% RH. */
const SPRING: IpDay = { outdoorF: 58, outdoorRh: 40, insideF: 74, insideRh: 36 };
const COOL: IpDay = { outdoorF: 54, outdoorRh: 48, insideF: 74, insideRh: 38 };
const MILD: IpDay = { outdoorF: 61, outdoorRh: 35, insideF: 75, insideRh: 40 };
/** A foggy morning: cool enough for dry bulb to say "economize", too damp for enthalpy to agree. */
const FOG: IpDay = { outdoorF: 63, outdoorRh: 95, insideF: 74, insideRh: 45 };
/** Cool and dry enough to economize, if the controller could tell. */
const MORNING: IpDay = { outdoorF: 64, outdoorRh: 50, insideF: 75, insideRh: 45 };

export type IpFault = {
  readonly id: string;
  readonly name: string;
  readonly section: IpSection;
  readonly answer: IpDiagnosis;
  readonly level: 1 | 2 | 3;
  readonly day: IpDay;
  readonly parts: Partial<IpParts>;
  readonly fix: string;
  readonly why: string;
};

export const IP_FAULTS: readonly IpFault[] = [
  // Wiring a 4-20 mA loop
  { id: "ip-your-call", name: "The black wire is on VIN-, not OUT 1", section: "wiring", answer: "blackOnVinMinus", level: 2, day: SPRING, parts: { landing: "blackOnVinMinus" },
    fix: "Move the black (509) from VIN- to OUT 1, leave VIN- empty, and watch the reading come up on the TD7.",
    why: "In 4-20 mA mode the RHPX is a two-wire device between VIN+ and OUT 1 (Figure 1 of its guide); VIN- is only for the voltage-output wiring. With the black on VIN-, the sensor gets its 24 volts but nothing comes back on OUT 1: the clamp shows about 2 mA, the input sees half a volt, and anything under 4 mA is a failed sensor to the controller. Fuses and the board were never the problem. One more trap: on the AC volts setting, 24 V DC reads almost nothing." },
  { id: "ip-black-loose", name: "The black wire isn't landed", section: "wiring", answer: "blackLoose", level: 1, day: COOL, parts: { landing: "blackLoose" },
    fix: "Land the black (509) under OUT 1 and tighten it, then check for 4 to 20 mA.",
    why: "Blue on VIN+ reads 24 volts, but OUT 1 is empty: the black wire is folded back in the box. No return path, no current, and the input reads zero. VIN+ to the black wire's end reads 24, which a working loop never shows across an empty terminal." },
  { id: "ip-swapped", name: "Blue and black are swapped at the sensor", section: "wiring", answer: "swapped", level: 2, day: MILD, parts: { landing: "swapped" },
    fix: "Put blue (508, +24) on VIN+ and black (509) on OUT 1.",
    why: "VIN+ to OUT 1 reads minus 24 volts: the meter's red lead is on the terminal that should be positive and it reads negative. A loop-powered transmitter only conducts one way, so reversed it passes nothing and the input reads zero." },
  { id: "ip-blue-open", name: "The blue wire is open to the sensor", section: "wiring", answer: "blueOpen", level: 2, day: FOG, parts: { openWires: ["w508b"] },
    fix: "Find and repair the break in 508B between the plug and the sensor, then check 24 volts at VIN+ and 4 to 20 mA.",
    why: "24 volts leaves J5 and reaches the plug, but VIN+ at the sensor reads nothing: the blue is broken in between. On a foggy morning it matters: without the outdoor humidity the controller falls back to dry bulb, opens the damper because it's only 63 out, and brings wet air into the building." },
  { id: "ip-plug-pin", name: "Pin 1 has backed out of the plug", section: "wiring", answer: "plugPin", level: 3, day: SPRING, parts: { pinOut: true },
    fix: "Push pin 1 (509) back into 6XP100 until it locks, then check 4 to 20 mA.",
    why: "Split the loop at the plug. The sensor's side of pin 1 reads about 22 volts to common: the sensor is passing the supply through with no return. The board's side reads zero. The break is between them, in the plug: a pin that pushed back when the plug was mated." },
  { id: "ip-short", name: "The loop wires are shorted together", section: "wiring", answer: "loopShort", level: 3, day: COOL, parts: { loopShorted: true },
    fix: "Find where 508 and 509 rubbed through in the conduit, replace the run, and check 4 to 20 mA.",
    why: "The clamp at the board reads almost 90 mA, far over 20, while the sensor's own leads read nothing: the current goes from the blue straight to the black before it reaches the sensor. High is just as out of range as low." },
  // The outdoor sensor
  { id: "ip-sw3", name: "The new sensor is set to voltage output", section: "sensor", answer: "voltageMode", level: 2, day: MILD, parts: { voltageMode: true },
    fix: "Power off, set switch 3 OFF (4-20 mA) on the RHPX, power on and check 4 to 20 mA.",
    why: "The wiring is right and VIN+ to OUT 1 reads 24 volts, but no current flows. Switch 3 ON makes the RHPX a voltage-output sensor that needs VIN- as its common; wired as a two-wire loop it never answers. Check the switches against the guide before you condemn a new sensor." },
  { id: "ip-rhpx-dead", name: "The outdoor sensor has failed", section: "sensor", answer: "rhpxDead", level: 1, day: COOL, parts: { oaSensor: "dead" },
    fix: "Replace the outdoor humidity sensor and check 4 to 20 mA.",
    why: "24 volts across VIN+ and OUT 1, the switches set right, the wires landed right, and still no current. Everything up to the sensor is proven; the sensor isn't passing current." },
  { id: "ip-stuck", name: "The outdoor sensor reads 100%", section: "sensor", answer: "rhpxStuck", level: 3, day: MORNING, parts: { oaSensor: "stuckHigh" },
    fix: "Replace the outdoor humidity sensor (or clean it if the element is only fouled), then compare it to your hygrometer.",
    why: "No alarm: 20 mA is in range. But the TD7 shows 100% outside when your hygrometer reads 50, so the controller thinks the outdoor air holds more heat than the return and keeps the damper at minimum, running compressors on a 64 degree morning. Compare a sensor to a meter, not just to its range." },
  // Return sensor and the 24 volts
  { id: "ip-ra", name: "The return air sensor has failed", section: "supply", answer: "raSensor", level: 1, day: SPRING, parts: { raDead: true },
    fix: "Replace the return air humidity sensor and check 4 to 20 mA.",
    why: "This time the return sensor's input is the one at zero. 24 volts across its terminals, both wires whole, no current: the sensor. Without it, comparative enthalpy can't compare and the controller falls back to the outdoor enthalpy alone." },
  { id: "ip-ra-wire", name: "The return sensor's black wire is open", section: "supply", answer: "raWire", level: 2, day: MILD, parts: { openWires: ["w511"] },
    fix: "Repair 511 between the return sensor and J4-3, then check 4 to 20 mA.",
    why: "The return sensor's - terminal reads about 22 volts to common and J4-3 reads zero: the sensor is fine and has nowhere to send its current. The black between them is open." },
  { id: "ip-board-24", name: "The humidity board's 24 volt outputs are dead", section: "supply", answer: "board24", level: 2, day: COOL, parts: { board24Dead: true },
    fix: "Replace the humidity LLID (6KF20), set its address, and check 24 volts at J5 and both loops.",
    why: "Both humidity sensors failed at once, which points at what they share. 6TA4 makes its 24 volts, but J5 puts out nothing to either sensor. The board's inputs and the sensors are fine; its supply outputs aren't." },
];

const byId = new Map(IP_FAULTS.map((f) => [f.id, f]));
export const ipFaultById = (id: string) => byId.get(id);
export const ipCallNumber = (id: string) => IP_FAULTS.findIndex((f) => f.id === id) + 1;
export const ipPartsFor = (fault: IpFault | null): IpParts => ({ ...GOOD_IP, ...(fault?.parts ?? {}) });
