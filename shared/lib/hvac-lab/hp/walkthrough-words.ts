import type { WalkWords } from "@/shared/lib/hvac-lab/walkthrough-words";

/**
 * "Watch it solved" for the heat pump: one entry per service call, one line per step the planner takes (walkthrough.ts
 * with the heat pump kit's routine). Text only until the owner approves the unit. `sig` is the plan these words were
 * written against; the heat pump checker fails when the plan changes.
 */

const HUM_CAP = "Hums and won't start: a capacitor or a compressor. Disconnect pulled, both breakers off, wires lifted. First the capacitor's HERM side, rated 45 microfarads.";
const OVERLOAD_OPEN = "C to R. OL, open. Not condemned yet: C runs through the compressor's internal overload, and a compressor that keeps trying to start gets hot and opens it.";
const C_TO_S_OPEN = "C to S. Open too, for the same reason: everything through C waits on that overload.";
const R_TO_S_GOOD = "R to S goes through both windings and skips the overload. About 3 ohms. Both windings are whole.";
const FAN_CAP = "The outdoor fan won't turn. Power off, fan wires lifted. First the capacitor's FAN side, rated 5 microfarads.";
const FAN_SPINS = "Spin the blade by hand: it spins freely and coasts. The bearings are fine.";
const FAN_WINDING = "The fan motor's winding, Common to Run: about 17 ohms. Whole.";
const WORKUP = "It runs, but the heat is weak. In heat the outdoor coil is the evaporator, so the gauges go on the true suction port by the compressor, not the vapor valve: in heat the vapor line carries hot gas.";
const SENSOR_DEAD = "The coil is a block of ice and it never defrosts. Power off, the sensor's leads lifted at the board. On a coil this cold, the sensor should be closed.";
const STRIP_CLAMP_1 = "Aux heat isn't keeping up. Two strip stages, 5 kilowatts each, about 20 amps when they're working. Clamp stage 1's wire:";
const STRIP_CLAMP_2 = "Now stage 2's wire:";

export const HP_WALK_WORDS: Readonly<Record<string, WalkWords>> = {
  "hp-breaker": {
    sig: "1td0egp",
    intro: "The house is warm, but the bill doubled, and the heat pump outside is silent. The contactor is pulled in, so the call made it out here. Inside, the heat strips are carrying the whole house.",
    steps: [
      "Power at the disconnect's line side, L1 to L2. Zero. The heat pump has no power at all, and aux heat has been hiding it.",
      "And at the panel: the heat pump's breaker sits in the middle. Tripped. Check the compressor to ground before you reset it.",
    ],
  },
  "hp-ah-breaker": {
    sig: "1s3fv3k",
    intro: "Nothing works and the thermostat is blank. On a heat pump the 24 volts comes from the air handler's transformer, so the air handler is the place to start.",
    steps: [
      "240 at the air handler's line lugs, L1 to L2. Zero. The air handler has no power, and without it there's no 24 volts for anything.",
      "And there's why: the air handler's breaker is tripped. Find what tripped it before you reset it.",
    ],
  },
  "hp-r-short": {
    sig: "rgn3qo",
    intro: "Nothing works and the thermostat is blank.",
    steps: [
      "240 at the air handler's line lugs: about 241. The air handler has power, so the 24 volts is dying after the transformer: the 3 amp fuse. And a fuse blows for a reason.",
      "Follow the thermostat cable out to the heat pump: the insulation is rubbed through on the cabinet edge. R touches the cabinet and blows the fuse. Fix the wire first, then the fuse.",
    ],
  },
  "hp-y-wire": {
    sig: "1rrvpu1",
    intro: "The house is warm, the bill doubled, and the heat pump never runs. Inside, only the strips are heating.",
    steps: [
      "At the thermostat, Y to C: about 25 volts. It is calling for the heat pump.",
      "Out at the heat pump's board, Y to C: zero. Y leaves the house and never arrives. The cable between them is broken.",
    ],
  },
  "hp-w-wire": {
    sig: "1a102dm",
    intro: "On a cold day the heat pump runs and runs, and the house keeps falling behind. It needs its strips, and they never come on.",
    steps: [
      "At the thermostat, W2 to C: about 26 volts. The thermostat is asking for aux heat.",
      "At the air handler's strip, W2 to C: zero. The call never arrives. The W2 wire between them is broken.",
    ],
  },
  "hp-stat-b": {
    sig: "1i1lai0",
    intro: "The thermostat says Heat and cold air is coming out of the vents.",
    steps: [
      "The true suction port: about 109 psig. That's 36 degrees in the coil that should be boiling outside at 35. This unit is running the cooling way.",
      "The reversing valve's coil: about 25 volts. On this brand of heat pump, O energizes the valve for cooling. It is being told to cool.",
      "So who is telling it? The thermostat's installer setting: changeover B, energized in heating. This is an O system. Set it to O.",
    ],
  },
  "hp-em-heat": {
    sig: "rwvzo6",
    intro: "The house is warm, but the bill is huge and the heat pump outside never runs.",
    steps: [
      "Heat relay 1's load terminal to L2: about 234 volts. The strips are on and doing all the heating.",
      "The thermostat screen: EM HEAT. Nothing is broken. Emergency heat never sends Y, so the heat pump sits idle and the strips burn through the bill.",
    ],
  },
  "hp-o-wire": {
    sig: "1375ry9",
    intro: "Summer. The thermostat is on Cool and warm air is coming out. The heat pump is heating.",
    steps: [
      "The reversing valve's coil: zero volts. In cooling it should have 24.",
      "Is the coil itself good? Power off, leads lifted: about 22 ohms. The coil is fine. It's just not getting power.",
      "At the thermostat, O to C: about 26 volts. O leaves the thermostat and never reaches the valve. The O wire out to the heat pump is broken.",
    ],
  },
  "hp-rv-coil": {
    sig: "ehcinb",
    intro: "Summer. The thermostat is on Cool and warm air is coming out. The heat pump is heating.",
    steps: [
      "The reversing valve's coil: about 26 volts. The call to cool is getting there.",
      "Power off, leads lifted, the coil itself: OL. Open. The coil is burned out, so the valve never shifts. A new coil slides on without opening the system.",
    ],
  },
  "hp-rv-stuck": {
    sig: "1xzlj1h",
    intro: "The thermostat says Heat and cold air is coming out of the vents.",
    steps: [
      "The true suction port: about 109 psig, 36 degrees. Far too high for a coil boiling outside at 35. It's running the cooling way.",
      "The reversing valve's coil: zero volts. That's correct for heat on an O system. Nothing is telling it to cool.",
      "And the thermostat is set right: changeover O. Correct signal, wrong position: the valve's slide is stuck in cooling.",
    ],
  },
  "hp-rv-leak": {
    sig: "116mz84",
    intro: "It runs, but the air from the vents is only lukewarm.",
    steps: [
      `${WORKUP} About 103 psig. That's 33 degrees in the outdoor coil on a 35 degree day. Normally about 80.`,
      "The suction line: 43. About 10 degrees of superheat. Normal.",
      "The liquid port: about 272 psig, roughly 89 degrees condensing. It should be over 100.",
      "The liquid line: 80, about 9 degrees of subcooling. Normal. Suction too high, head too low, normal superheat and subcooling, and low amps: hot gas is slipping straight back to suction inside the reversing valve.",
    ],
  },
  "hp-sensor-open": {
    sig: "4digdx",
    intro: "The outdoor unit is frozen solid and the heat is weak. The defrost board should have melted that ice off by now.",
    steps: [
      `${SENSOR_DEAD} It reads OL: open.`,
      "Power back on, TEST pins jumpered to force a defrost. The board's W2 output comes up to about 25 volts: it starts the defrost, and then ends it within seconds.",
      "And the reversing valve's coil is back to zero. The board thinks the coil is warm, because its sensor reads open. Replace the sensor.",
    ],
  },
  "hp-board-rv": {
    sig: "1vs1b5z",
    intro: "The outdoor unit is frozen solid and the heat is weak. The defrost board should have melted that ice off by now.",
    steps: [
      `${SENSOR_DEAD} It reads zero: closed. The sensor is doing its job.`,
      "Power back on, TEST pins jumpered to force a defrost. The board's W2 output: about 25 volts. The fan stops. The board is in defrost.",
      "But the reversing valve's coil: zero volts. In defrost the board's own relay should send it 24. It doesn't. The board's valve relay has failed.",
    ],
  },
  "hp-fan-relay": {
    sig: "6f4h61",
    intro: "The outdoor fan isn't turning, and the heat is weak.",
    steps: [`${FAN_CAP} It reads 5. Good.`, FAN_SPINS, FAN_WINDING, "Power back on, the fan motor's Common to Run: zero. On a heat pump the fan's power runs through the defrost board's fan relay. 240 goes into the board and nothing comes out to the fan. The board's fan relay is stuck open."],
  },
  "hp-sensor-short": {
    sig: "1mgqd9l",
    intro: "On a mild day, it keeps going into defrost: cool air inside, steam outside.",
    steps: [
      "It's 50 outside: the coil never gets near freezing, so the defrost sensor should be open. Power off, leads lifted: zero ohms. Closed.",
      "Power back on, across the sensor: zero volts. It looks closed to the board too, so the board counts toward a defrost all the time.",
      "The true suction port: about 112 psig, a coil around 37 degrees. No frost can form on that. The defrosts are for nothing. The sensor is shorted.",
    ],
  },
  "hp-element": {
    sig: "9gwnz5",
    intro: "On a cold day the house can't keep up, even with aux heat on.",
    steps: [
      `${STRIP_CLAMP_1} zero.`,
      `${STRIP_CLAMP_2} about 20 amps. Stage 2 works. Stage 1 doesn't.`,
      "Stage 1's limit, out to L2: about 236 volts. The power makes it through the relay and the limit.",
      "Straight across element 1: about 236 volts, and zero amps through it. Full voltage and no current: the element is open.",
    ],
  },
  "hp-limit": {
    sig: "1iwtjoq",
    intro: "On a cold day the house can't keep up, even with aux heat on.",
    steps: [
      `${STRIP_CLAMP_1} zero.`,
      `${STRIP_CLAMP_2} about 20 amps. Stage 2 works. Stage 1 doesn't.`,
      "Stage 1's limit, out to L2: zero. The relay is sending 240 in, and nothing comes out of the limit. With the blower running and the strips cold, it isn't tripped: it has failed open.",
    ],
  },
  "hp-link": {
    sig: "fjuvex",
    intro: "On a cold day the house can't keep up, even with aux heat on.",
    steps: [
      `${STRIP_CLAMP_1} about 20 amps. Stage 1 works.`,
      `${STRIP_CLAMP_2} zero.`,
      "Heat relay 2's load to L2: about 236 volts. The relay is closing. So the break is between the relay and the element: the limit, or the fusible link. Ohm them with the power off: the link reads open. It blew once and stays open.",
    ],
  },
  "hp-stage2": {
    sig: "f2xjse",
    intro: "On a cold day the house can't keep up, even with aux heat on.",
    steps: [
      `${STRIP_CLAMP_1} about 20 amps. Stage 1 works.`,
      `${STRIP_CLAMP_2} zero.`,
      "Heat relay 2's load to L2: zero. W2 is at the board and stage 1 came on, but stage 2's relay never closes. The relay has failed.",
    ],
  },
  "hp-strip-wire": {
    sig: "1vyy02x",
    intro: "On a cold day the house can't keep up, even with aux heat on.",
    steps: [
      `${STRIP_CLAMP_1} zero.`,
      `${STRIP_CLAMP_2} about 20 amps. Stage 2 works. Stage 1 doesn't.`,
      "Stage 1's limit, out to L2: about 236. Power is through the relay and the limit.",
      "Across element 1: zero. The voltage never reaches across it: its return side is cut off from L2.",
      "And there it is: stage 1's return wire is burned off its terminal.",
    ],
  },
  "hp-cap-herm": {
    sig: "1tksmy4",
    intro: "The heat pump hums and clicks off. The contactor is in and the compressor isn't running.",
    steps: [`${HUM_CAP} It reads 28. Way under: a weak capacitor.`, OVERLOAD_OPEN, C_TO_S_OPEN, `${R_TO_S_GOOD} The compressor is fine. It just can't start on that capacitor.`],
  },
  "hp-contacts": {
    sig: "1qswsgy",
    intro: "The heat pump hums and clicks off. The contactor is in and the compressor isn't running.",
    steps: [
      `${HUM_CAP} It reads 45. Good.`,
      OVERLOAD_OPEN,
      C_TO_S_OPEN,
      `${R_TO_S_GOOD} The compressor is fine. So why does it stall? Power back on.`,
      "Across one set of closed contacts, line L1 to load T1: about 7 volts. A good contact reads almost zero. The compressor starts on short voltage and stalls.",
      "Look at them: pitted and burned black. Replace the contactor.",
    ],
  },
  "hp-cap-fan": {
    sig: "2i0w6k",
    intro: "The outdoor fan isn't turning, and the heat is weak.",
    steps: [`${FAN_CAP} It reads almost nothing. The FAN side is dead.`, FAN_SPINS, `${FAN_WINDING} The motor is good: only the capacitor failed.`],
  },
  "hp-comp-locked": {
    sig: "10sf0yv",
    intro: "The heat pump buzzes and stops. The contactor is in and the compressor won't turn.",
    steps: [`${HUM_CAP} It reads 45. Good.`, OVERLOAD_OPEN, C_TO_S_OPEN, `${R_TO_S_GOOD} Good capacitor, good windings, and it still won't turn over: the compressor is locked up.`],
  },
  "hp-low-charge": {
    sig: "1lmto5f",
    intro: "It runs, but the air from the vents is only lukewarm.",
    steps: [
      `${WORKUP} About 45 psig. That's about -3 degrees in the outdoor coil. Normally around 22 at 35 outside.`,
      "The suction line: 32. About 35 degrees of superheat. Normal is about 10. The outdoor coil is starving.",
      "The liquid port: about 257 psig, around 86 degrees condensing in the indoor coil. Low.",
      "The liquid line: 85. Almost no subcooling. High superheat and no subcooling: it's low on refrigerant. Find the leak.",
    ],
  },
  "hp-piston": {
    sig: "1hp5ib0",
    intro: "It runs, but the air from the vents is only lukewarm.",
    steps: [
      `${WORKUP} About 54 psig, about 4 degrees in the outdoor coil. Low.`,
      "The suction line: 32. About 27 degrees of superheat. The outdoor coil is starving.",
      "The liquid port: about 297 psig, about 95 degrees condensing.",
      "The liquid line: 86. About 9 degrees of subcooling: normal. The refrigerant is all there. It just can't get into the outdoor coil: the heating piston is restricted.",
    ],
  },
  "hp-overcharge": {
    sig: "11a44ab",
    intro: "It runs, but the air from the vents is only lukewarm.",
    steps: [
      `${WORKUP} About 103 psig, about 33 degrees. High for 35 outside.`,
      "The suction line: 35. Only 2 degrees of superheat. The outdoor coil is flooded.",
      "The liquid port: about 383 psig, about 113 degrees condensing. High.",
      "The liquid line: 89. About 24 degrees of subcooling. Normal is about 8. The indoor coil is backed up with extra liquid: it's overcharged.",
    ],
  },
  "hp-filter": {
    sig: "173qe3d",
    intro: "It heats for a while, then the heat pump shuts itself off, and later starts again.",
    steps: [
      "Leave the leads on the contactor's coil while it runs. About 26 volts... and then zero. Something in the Y circuit opened: the high pressure switch. In heat the indoor coil is the condenser, and it isn't getting rid of its heat.",
      "Look at the air filter: packed with dust. Not enough air across the indoor coil, so the head pressure climbs until the switch trips. Replace the filter.",
    ],
  },
  "hp-blower": {
    sig: "1nagiv1",
    intro: "Hardly any air comes out of the vents, and the heat pump keeps shutting off.",
    steps: [
      "At the blower's plug, line to return: about 240 volts. The blower has its power, and it isn't turning. With no air across the indoor coil, the head pressure trips the high pressure switch, and the strips' limits open too. The blower motor has failed.",
    ],
  },
  "hp-coil-blocked": {
    sig: "t6wjbh",
    intro: "It runs, but the air from the vents is only lukewarm.",
    steps: [
      `${WORKUP} About 54 psig, about 4 degrees in the outdoor coil. Low.`,
      "The suction line: 7. Only 3 degrees of superheat. A cold coil with low superheat: it's not starving for refrigerant, it's starving for air.",
      "The liquid port: about 297 psig, about 95 degrees condensing.",
      "The liquid line: 86. About 9 degrees of subcooling, normal. The charge is right. The fan runs, so look at what it's pulling air through.",
      "Leaves packed in the fins, and a downspout dripping on the coil, freezing as it lands. Clear the coil and redirect the water.",
    ],
  },
};
