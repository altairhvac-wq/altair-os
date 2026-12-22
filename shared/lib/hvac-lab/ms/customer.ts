/**
 * The person whose mini split is acting up: what they say when they call, and what a good technician tells them
 * afterward. The complaint never names the part: it is what somebody in the room would notice on that failure, on
 * that day (checked against the model: which calls blink, which blow air, which go dead). Text only until the owner
 * approves the unit.
 *
 * Pure module.
 */
import { type MsDiagnosis, type MsFault, msCallNumber } from "@/shared/lib/hvac-lab/ms/faults";
import type { Caller, Told } from "@/shared/lib/hvac-lab/kit";

export type MsSymptom =
  | "dark" | "blinksThenQuits" | "blinksNothing" | "blinksFan" | "airNotCold" | "newInstall" | "weak" | "onOff" | "cantKeepUp"
  | "littleAir" | "airDown" | "drips" | "coldInHeat" | "iced";

export const MS_SYMPTOM: Readonly<Record<MsDiagnosis, MsSymptom>> = {
  breaker: "dark", disconnectOff: "dark", s1Wire: "dark", indoorFuse: "dark",
  s3Wire: "blinksThenQuits", s23Swapped: "blinksThenQuits", inverterNoComm: "blinksThenQuits", inverterFuse: "blinksThenQuits",
  indoorBoard: "blinksNothing", coilThermistor: "blinksNothing", roomThermistor: "blinksNothing", indoorFan: "blinksNothing",
  ambientThermistor: "blinksFan", dischargeThermistor: "blinksFan", compressorWinding: "blinksFan", compressorLocked: "blinksFan",
  inverterBus: "airNotCold", remoteMode: "airNotCold", valvesClosed: "newInstall",
  flareLeak: "weak", levCoil: "weak", levStuck: "weak",
  outdoorFan: "onOff", dirtyOutdoorCoil: "onOff", overcharge: "cantKeepUp",
  dirtyFilters: "littleAir", louverMotor: "airDown", drainClogged: "drips",
  rvCoil: "coldInHeat", rvStuck: "coldInHeat", defrostThermistor: "iced",
};

/** Different people say the same thing differently. Every way here is true of every fault with that symptom. */
export const MS_SAYS: Readonly<Record<MsSymptom, readonly string[]>> = {
  dark: ["The wall unit is completely dead. We push the buttons and nothing happens, and there's no light on it.", "Our mini split won't turn on at all. No light, no beep, nothing."],
  blinksThenQuits: ["It blows room-temperature air for a few minutes, then a light on the front starts blinking and it stops.", "It turns on, the fan blows but it's never cold, and then the little light starts flashing and it shuts off."],
  blinksNothing: ["Nothing comes out of it, and a little light on the front keeps blinking.", "The wall unit won't blow at all. A light on it just blinks."],
  blinksFan: ["Air comes out, but it isn't cold, and a light on the front keeps blinking.", "The fan runs but it's not cooling, and there's a light blinking on the wall unit."],
  airNotCold: ["The wall unit blows air, but it's not cold at all. The unit outside is quiet.", "It's blowing, just not cold. The outside unit doesn't seem to come on."],
  newInstall: ["It was just installed this week and it has never cooled. Outside it starts for a minute and stops.", "Brand new mini split, put in two days ago. It blows air but it's never once gotten cold."],
  weak: ["It runs, but the air is only a little cool.", "It's cooling, barely. The air from it is just a bit cooler than the room."],
  onOff: ["It cools for a while, then the air goes warm, then it cools again. It's worse in the afternoon.", "It keeps going cold, then warm, then cold. The outside unit sounds like it's struggling."],
  cantKeepUp: ["It cools, but it can't keep up in the afternoon, and the outside unit sounds like it's working really hard.", "The air is cold, but the room never gets down to what I set, and the outside unit sounds strained."],
  littleAir: ["Barely any air comes out of it. What does come out is cold.", "The air is cold but there's hardly any of it, even on high."],
  airDown: ["The air blows straight down at the floor instead of out into the room.", "The flap on the front doesn't open anymore. The air just goes straight down the wall."],
  drips: ["Water is dripping out of the bottom of the wall unit onto the floor.", "Our mini split is leaking water down the wall."],
  coldInHeat: ["It's set to heat, but it's blowing cold air.", "It's on heat mode and the air coming out is cold."],
  iced: ["The unit outside is caked in ice, and the heat keeps getting weaker.", "The outdoor unit is frozen solid. It's still heating a little, but not like it should."],
};

export function msComplaint(fault: MsFault): string {
  const all = MS_SAYS[MS_SYMPTOM[fault.answer]];
  return all[[...fault.id].reduce((h, ch) => h + ch.charCodeAt(0), 0) % all.length];
}

const NAMES = ["Marisol", "Ben", "Priya", "Glen", "Yuki", "Andre", "Carol", "Luis", "Nadia", "Pete", "Joy", "Omar", "Trish"] as const;
const SUMMER_OPEN: readonly { readonly time: string; readonly open: (room: number, outside: number) => string }[] = [
  { time: "9:40 AM", open: (t) => `Hi, our mini split isn't right. It's ${t} in that room and it's only morning.` },
  { time: "11:55 AM", open: (t, o) => `It's ${o} outside and ${t} in the room with the mini split.` },
  { time: "2:30 PM", open: (t) => `Our ductless unit is acting up. It's ${t} in here and I've got it set to 72.` },
  { time: "4:45 PM", open: (t, o) => `It's ${o} out today, and the room with our mini split is ${t}.` },
  { time: "7:10 PM", open: (t) => `Sorry to call this late. The office with the mini split is ${t} and we need it tonight.` },
];
const WINTER_OPEN: readonly { readonly time: string; readonly open: (room: number, outside: number) => string }[] = [
  { time: "7:05 AM", open: (t, o) => `It's ${o} out this morning and only ${t} in the room with our mini split. It's set to 70.` },
  { time: "1:20 PM", open: (t) => `Our mini split isn't heating right. The room is ${t} and it's set to 70.` },
];
const PLACES = [
  "Single-zone mini split in a bedroom addition, outdoor unit on a wall bracket",
  "Mini split in a garage office, outdoor unit on a pad out back",
  "Ductless unit in a sunroom, outdoor unit by the patio",
  "Mini split in an upstairs bonus room, outdoor unit on the side of the house",
] as const;
const EXTRA = ["It worked fine last week.", "Can you come out today?", "I tried turning it off and on with the remote.", "Nobody has touched it that I know of.", "We're home all afternoon."] as const;

export function msCallerFor(fault: MsFault): Caller {
  const n = msCallNumber(fault.id);
  const { day } = fault;
  const place = PLACES[(n * 3) % PLACES.length];
  const opens = day.mode === "heat" ? WINTER_OPEN : SUMMER_OPEN;
  const o = opens[(n * 7) % opens.length];
  // A brand-new install doesn't "work fine last week".
  const extra = n % 3 === 0 || fault.answer === "valvesClosed" ? null : EXTRA[(n * 5) % EXTRA.length];
  const what = day.mode === "heat" ? "mini split not heating right" : "mini split not cooling right";
  return { name: NAMES[n % NAMES.length], dispatch: `Dispatch, ${o.time}: ${what}. ${place}.`, lines: [o.open(day.roomF, day.outdoorF), msComplaint(fault), ...(extra ? [extra] : [])] };
}

/** One way to explain each repair: what was wrong, what was done, what comes next. No shop talk. */
export const MS_SAY: Readonly<Record<string, string>> = {
  "ms-breaker": "The breaker for your mini split had tripped. Your wall unit gets its power from the outside unit, so the whole thing was dead. I checked the system for a short, reset the breaker, and it's cooling again. If it trips again, call us.",
  "ms-disconnect": "The power switch box by the outside unit had been pulled out, so nothing had power. I put it back in and tested it. If someone pulled it for a reason, let us know.",
  "ms-s1": "One of the wires that runs between the outside unit and the wall unit was broken, so the wall unit had no power. I repaired the cable and tested it.",
  "ms-s3": "The wire your two units use to talk to each other was broken, so the outside unit never got the message to cool. I repaired the cable and tested it.",
  "ms-swapped": "Two of the wires between the units were hooked up backward at the wall unit, so they couldn't talk to each other. I connected them the right way and tested it.",
  "ms-no-comm": "The control board in the outside unit stopped talking to the wall unit. I tested everything around it, and the board itself has failed. I'll put together the price to replace it.",
  "ms-indoor-fuse": "A small fuse on the wall unit's control board had blown, so it had no power. I looked for what caused it, replaced the fuse, and tested it.",
  "ms-indoor-board": "The control board inside the wall unit failed. That light was it telling us so. I replaced the board and tested it.",
  "ms-no-bus": "The control board in the outside unit stopped powering the compressor, the part that does the cooling. The fan inside still ran, which is why you had air but no cold. I replaced the board and tested it.",
  "ms-inverter-fuse": "A fuse on the outside unit's control board had blown. I checked the compressor and the board for what caused it, replaced the fuse, and tested it.",
  "ms-coil-therm": "A small temperature sensor in the wall unit failed, and the unit shut down to protect itself. That's what the blinking light meant. I replaced the sensor and tested it.",
  "ms-room-therm": "The sensor that reads your room's temperature failed, so the unit shut down. I replaced it and tested it.",
  "ms-ambient-therm": "The sensor that reads the outside temperature failed, so the outside unit wouldn't run. I replaced it and tested it.",
  "ms-discharge-therm": "A temperature sensor on the outside unit failed, so it wouldn't let the system run. I replaced it and tested it.",
  "ms-defrost-therm": "In winter the outside coil builds ice, and the unit melts it off every so often. The sensor that tells it when was reading wrong, so the ice just kept building. I replaced the sensor, melted the ice, and tested it.",
  "ms-indoor-fan": "The fan motor inside the wall unit failed, so it couldn't move any air. I replaced the motor and tested it.",
  "ms-outdoor-fan": "The fan on the outside unit had seized, so the unit kept overheating and backing off. I replaced the fan motor and watched it run.",
  "ms-comp-winding": "The compressor, the main part outside that does the cooling, has failed inside. I tested the board and wiring around it and they're good. I shut the unit off so it won't keep straining, and I'll put together your options.",
  "ms-comp-locked": "The compressor, the main part outside that does the cooling, is seized. The board and wiring test good, so it's the compressor itself. I shut the unit off so it won't keep straining, and I'll put together your options.",
  "ms-louver": "The little motor that swings the flap on the front had failed, so the air went straight down. I replaced it and tested it, and the flap swings again.",
  "ms-valves": "Your new system was never fully turned on: two valves on the outside unit were still closed from the factory. I opened them, checked the system, and it's cooling now.",
  "ms-leak": "One of the connections on the refrigerant lines was leaking, so the system was low. I fixed the connection, pulled the lines into a vacuum, and put in the right amount of refrigerant. I checked it, and it's cooling.",
  "ms-lev-coil": "The part that controls how much refrigerant flows had a failed coil, so the system was starving. I replaced the coil and tested it.",
  "ms-lev-stuck": "The valve that controls how much refrigerant flows was stuck shut, so the system was starving. I replaced the valve, pulled a vacuum, and put the refrigerant back in. I checked it, and it's cooling.",
  "ms-overcharge": "Your system had too much refrigerant, which makes it work harder and cool worse on hot days. I took out the extra and set it to the right amount.",
  "ms-rv-coil": "The part that switches your system from cooling to heating had a burned-out coil, so it stayed in cooling. I replaced the coil and tested heat.",
  "ms-rv-stuck": "The valve that switches your system between cooling and heating is stuck. I tried freeing it, and it needs to be replaced. I'll put together the price.",
  "ms-filters": "The filters behind the front panel were packed with dust, so hardly any air could get through. I washed them. Rinse them every month or so: they slide right out.",
  "ms-outdoor-coil": "The outside unit's coil was packed with dirt, so it couldn't get rid of the heat and kept backing off. I cleaned it, and it's cooling steadily.",
  "ms-drain": "The drain that carries water away from the wall unit was clogged, so the water came out the front. I cleared the drain and the pan and tested it.",
  "ms-remote": "Nothing was broken. The remote was on Dry mode, which mostly just runs the fan. I set it to Cool and showed you the buttons.",
};

const NAMED: Readonly<Record<MsDiagnosis, RegExp>> = {
  breaker: /breaker/, disconnectOff: /switch|disconnect|pulled/, s1Wire: /wire|cable/,
  s3Wire: /wire|cable|talk/, s23Swapped: /wire|backward|swap/, inverterNoComm: /board|talk/,
  indoorFuse: /fuse/, indoorBoard: /board/, inverterBus: /board/, inverterFuse: /fuse/,
  coilThermistor: /sensor/, roomThermistor: /sensor/, ambientThermistor: /sensor/, dischargeThermistor: /sensor/, defrostThermistor: /sensor|ice/,
  indoorFan: /fan|motor/, outdoorFan: /fan|motor/, compressorWinding: /compressor/, compressorLocked: /compressor|seized/, louverMotor: /flap|motor|louver/,
  valvesClosed: /valve/, flareLeak: /leak|connection|refrigerant/, levCoil: /coil|valve|refrigerant/, levStuck: /valve|stuck/, overcharge: /too much|refrigerant|charge/,
  rvCoil: /coil|valve|switch/, rvStuck: /valve|stuck/,
  dirtyFilters: /filter/, dirtyOutdoorCoil: /coil|dirt|clean/, drainClogged: /drain|clog/, remoteMode: /remote|mode|dry/,
};
const DID = /replac|clean|wash|fix|repair|reconnect|connected|reset|install|clear|open|correct|set it|took out|put (it|in|back)|melted|freeing|shut the unit off|new |pulled|removed|recover|added|changed|swapp|tighten/;
const NEXT = /test|ran |run |check|watch|call (me|us)|every|month|keep|cool|heat|working|should|option|price|let us know|showed/;
const SHOP = /\b(superheat|sub-?cool\w*|psig|psi|ohms?|volts?|thermistor|inverter|lev|eev|txv|dc bus|bus|igbt|s1|s2|s3|serial|flare|reversing valve|solenoid|error code|e\d+)\b/gi;

export function msReadBack(words: string, answer: MsDiagnosis): Told {
  const t = words.toLowerCase();
  return { named: NAMED[answer].test(t), did: DID.test(t), next: NEXT.test(t), shop: [...new Set((words.match(SHOP) ?? []).map((w) => w.toLowerCase()))] };
}

export const MS_THANKS_ASK = "Oh, that's so much better. Thank you! What was wrong with it?";
export const MS_THANKS_DONE = "Thanks for explaining it. That makes sense.";
