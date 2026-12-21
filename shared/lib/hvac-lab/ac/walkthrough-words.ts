import type { WalkWords } from "@/shared/lib/hvac-lab/walkthrough-words";

/**
 * "Watch it solved" for the air conditioner: one entry per service call, one line per step the planner takes
 * (walkthrough.ts with the AC kit's routine), in order, saying what we test, why there, what the meter shows and what
 * it means. Text only until the owner approves the unit (no voice credits for units still in testing). `sig` is the
 * plan these words were written against; the AC checker fails if the plan changes, so the words get looked at again.
 */

const DISC_LINE = "Power first. We read across the line side of the disconnect, L1 to L2. That's what the house is sending out to the unit.";
const Y_AT_UNIT = "The unit outside never starts. First question: is the thermostat's call making it out here? We read the thermostat wire Y to the C side of the contactor coil.";
const COIL_ACROSS = "Now straight across the contactor coil, Y side to C side. That's what actually pulls the contactor in.";
const HUM_CAP = "A unit that hums and won't start is a capacitor or a compressor. Disconnect pulled, thermostat off, wires lifted. First the capacitor's HERM side: it's rated 45 microfarads.";
const OVERLOAD_OPEN = "C to R, the run winding. OL, open. Don't condemn it yet: C goes through the compressor's internal overload, and a compressor that keeps trying to start gets hot and opens it.";
const C_TO_S_OPEN = "C to S. Also open. Same reason: the overload sits in C, so with it open, nothing reads through C.";
const R_TO_S_GOOD = "R to S goes through both windings and skips the overload. About 3 ohms. Both windings are whole, so the open readings were just the hot overload.";
const FAN_CAP = "The fan won't turn. Disconnect pulled, thermostat off, fan wires lifted. First the capacitor's FAN side, rated 5 microfarads.";
const FAN_SPINS = "Spin the blade by hand. It spins freely and coasts. The bearings are fine.";
const FAN_WINDING_GOOD = "The fan motor's winding, Common to Run. About 17 ohms. The winding is whole.";
const GAUGE_SUCTION = (psig: number, sat: number) =>
  `It runs, it just doesn't cool well. That's a refrigerant workup: gauges on and both line temperatures. Suction first: about ${psig} psig, which is ${sat} degrees inside the evaporator.`;
const RUN_WORKUP_END = "Last, the liquid line after the filter drier. Within a degree or two of the liquid line before it: no restriction at the drier.";

export const AC_WALK_WORDS: Readonly<Record<string, WalkWords>> = {
  "ac-breaker": {
    sig: "1eubsgn",
    intro: "Warm air inside, and the unit outside is silent. The contactor is pulled in, so the thermostat's call made it out here, but nothing runs.",
    steps: [
      `${DISC_LINE} Zero. The house isn't sending any power.`,
      "Before anyone resets a breaker on an AC, make sure the compressor isn't shorted to ground. Power off, wires lifted, C to ground: OL. Not grounded.",
      "Now the panel. The handle sits in the middle: tripped. It's safe to reset, and the unit should start.",
    ],
  },
  "ac-fuse": {
    sig: "1sfv5o9",
    intro: "Warm air inside, and the unit outside is silent. The contactor is pulled in, so the thermostat's call made it out here, but nothing runs.",
    steps: [
      `${DISC_LINE} 241 volts. The house is sending power.`,
      "Now the far end, the contactor's load side, T1 to T2, with the contactor pulled in. Zero. Power goes in the disconnect and never comes out. Between them are the disconnect's two fuses. Read across each fuse: the good one reads zero, the blown one reads voltage.",
    ],
  },
  "ac-comp-wire": {
    sig: "tyz29l",
    intro: "Warm air inside. Outside, the fan on top is spinning, but the compressor is silent.",
    steps: [
      "The fan runs, so the contactor is passing power. So is the power getting to the compressor? Compressor C to R. Zero. The contactor has it, the compressor doesn't. Something between them is open.",
      "Look at the terminals: the wire on C is burned and hanging off the pin. A loose terminal heats up until it lets go.",
    ],
  },
  "ac-stat": {
    sig: "ob8g0w",
    intro: "The fan inside blows, but outside is dead quiet. The contactor isn't pulled in.",
    steps: [
      `${Y_AT_UNIT} Zero. No call is arriving outside.`,
      "So back to the source. At the thermostat itself, Y to C. Zero. The thermostat isn't sending Y at all, even though it's set to cool and asking for it.",
    ],
  },
  "ac-y-wire": {
    sig: "1o16e6d",
    intro: "The fan inside blows, but outside is dead quiet. The contactor isn't pulled in.",
    steps: [
      `${Y_AT_UNIT} Zero. No call is arriving outside.`,
      "So back to the source. At the thermostat, Y to C: about 26 volts. The thermostat is calling.",
      "On the furnace's strip, where Y heads out to the condenser, Y to C: still 26 volts. So the call leaves the furnace and never reaches the unit outside. The wire between them is broken.",
    ],
  },
  "ac-y-short": {
    sig: "9lw0e4",
    intro: "Nothing works, inside or out, and the thermostat screen is blank. That means the 24 volts is gone everywhere, not just outside.",
    steps: [
      "Across the contactor coil, Y side to C side: zero. Nothing at the unit either. With the thermostat dark too, the whole 24 volt side is dead at once. That points at the furnace's 3 amp fuse. A fuse blows for a reason, so before a new one goes in, find the short.",
      "Here it is. The thermostat wire runs over the condenser's cabinet edge, and the insulation is rubbed through to copper. Every time Y comes on, it shorts to the cabinet and pops the fuse.",
    ],
  },
  "ac-float": {
    sig: "1d7lp7y",
    intro: "The fan inside blows, but outside is dead quiet. The contactor isn't pulled in.",
    steps: [
      `${Y_AT_UNIT} Zero. No call is arriving outside.`,
      "So back to the source. At the thermostat, Y to C: about 26 volts. The thermostat is calling.",
      "Y goes through the float switch on its way out of the furnace. Float switch out to C: zero. It goes in and doesn't come out. The float switch is open.",
      "And why: the drain pan is full of water. The float did its job. Clear the drain line and it resets itself.",
    ],
  },
  "ac-lps": {
    sig: "jg8zgy",
    intro: "The fan inside blows, but outside is dead quiet. The contactor isn't pulled in.",
    steps: [
      `${Y_AT_UNIT} About 26 volts. The call is here.`,
      `${COIL_ACROSS} Zero. So the call arrives, but something between the Y wire and the coil is open. On this unit, that's the two pressure switches.`,
      "Across the low pressure switch, terminal 1 to 2. 26 volts. A closed switch reads zero across it; this one has the whole 24 volts across it. It's open.",
    ],
  },
  "ac-hps": {
    sig: "uq1zqe",
    intro: "The fan inside blows, but outside is dead quiet. The contactor isn't pulled in.",
    steps: [
      `${Y_AT_UNIT} About 26 volts. The call is here.`,
      `${COIL_ACROSS} Zero. So the call arrives, but something between the Y wire and the coil is open. On this unit, that's the two pressure switches.`,
      "Across the low pressure switch, 1 to 2. Zero: it's closed and passing the call. That leaves the high pressure switch. And with the unit off, the pressure can't be high: the switch itself has failed open.",
    ],
  },
  "ac-coil": {
    sig: "1m6n461",
    intro: "The fan inside blows, but outside is dead quiet. The contactor isn't pulled in.",
    steps: [
      `${Y_AT_UNIT} About 26 volts. The call is here.`,
      `${COIL_ACROSS} About 26 volts, right on the coil, and the contactor still isn't pulled in. A coil with its full voltage that won't pull in is an open coil.`,
    ],
  },
  "ac-contacts": {
    sig: "1qswsgy",
    intro: "The unit outside hums for a bit, then clicks off. Right now the contactor is pulled in and the compressor isn't running.",
    steps: [
      `${HUM_CAP} It reads 45. The capacitor is good.`,
      OVERLOAD_OPEN,
      C_TO_S_OPEN,
      `${R_TO_S_GOOD} So the compressor is fine. Why does it keep stalling? Power back on.`,
      "With the contactor pulled in, read across one set of contacts, line L1 to load T1. A good closed contact reads almost zero. This one reads about 7 volts, lost right in the contact. The compressor starts on short voltage, stalls, and trips.",
      "Look at the contacts: pitted and burned black. Replace the contactor.",
    ],
  },
  "ac-welded": {
    sig: "1wpc77c",
    intro: "The customer says the unit won't shut off, even with the thermostat off. Right now it's running, and the thermostat is calling. So turn the thermostat off and watch.",
    steps: [
      "Thermostat off. Across the contactor coil, Y side to C side: it drops from about 26 volts to zero. The call is gone, the coil has no power, and the unit outside keeps running.",
      "Still with the thermostat off, read the contactor's load side, T1 to T2. About 237 volts. The coil is dead and the contactor is still passing full power. Its contacts are welded shut. The only way to stop this unit is the disconnect.",
    ],
  },
  "ac-cap-herm": {
    sig: "1tksmy4",
    intro: "The unit outside hums for a bit, then clicks off. Right now the contactor is pulled in and the compressor isn't running.",
    steps: [
      `${HUM_CAP} It reads 28. Anything more than about 6 percent under the rating is a weak capacitor, and this one is down by a third.`,
      OVERLOAD_OPEN,
      C_TO_S_OPEN,
      `${R_TO_S_GOOD} The compressor is fine. It just can't start on a capacitor that weak.`,
    ],
  },
  "ac-cap-fan": {
    sig: "2i0w6k",
    intro: "The compressor is running, but the big fan on top isn't turning. Without the fan the pressure climbs fast, so this unit will shut itself off on high pressure.",
    steps: [
      `${FAN_CAP} It reads almost nothing. The FAN side of the capacitor is dead.`,
      FAN_SPINS,
      `${FAN_WINDING_GOOD} The motor is good. Only the capacitor failed, so the motor can't start turning on its own.`,
    ],
  },
  "ac-cap-both": {
    sig: "cxlf0m",
    intro: "Outside it buzzes and stops. The contactor is pulled in, but neither the compressor nor the fan turns. Two motors failing together point at the one part they share.",
    steps: [
      `${HUM_CAP} It reads 3. That side of the capacitor is gone.`,
      OVERLOAD_OPEN,
      C_TO_S_OPEN,
      `${R_TO_S_GOOD} The compressor is fine.`,
      "And the can itself: the top is domed and there's oil on it. Both sides failed. One new dual capacitor fixes both motors.",
    ],
  },
  "ac-comp-hot": {
    sig: "12m44x0",
    intro: "The fan on top is spinning, but the compressor is silent. The contactor is pulled in.",
    steps: [
      "Is the power at the compressor? Compressor C to R: about 241 volts. Full voltage right on the terminals, and it isn't running.",
      "The contactor's load side, T1 to T2, matches: about 241. The power is getting through.",
      "Across one set of contacts, line L1 to load T1: zero. The contacts are good, no voltage lost there.",
      "Now put a hand near the compressor. Too hot to keep your hand on. With full voltage at its terminals, a hot compressor that won't run is off on its internal overload. Let it cool, then find why it overheated.",
    ],
  },
  "ac-start-winding": {
    sig: "1yc1l06",
    intro: "The unit outside hums for a bit, then clicks off. Right now the contactor is pulled in and the compressor isn't running.",
    steps: [
      `${HUM_CAP} It reads 45. The capacitor is good.`,
      OVERLOAD_OPEN,
      C_TO_S_OPEN,
      "R to S goes through both windings and skips the overload. OL, open. This one can't be the overload. A winding inside the compressor is broken: the start winding. The compressor is done.",
    ],
  },
  "ac-comp-ground": {
    sig: "1o075ic",
    intro: "The breaker for the air conditioner keeps tripping. A breaker that trips again and again is protecting the wiring from something.",
    steps: [
      `${DISC_LINE} Zero. The breaker is off again.`,
      "Before it gets reset one more time: power off, compressor wires lifted, C to ground. About 1 ohm. A good compressor reads OL to ground. This one has a winding shorted to its shell.",
      "And there's the breaker, handle in the middle. Don't reset it again. The compressor is grounded and has to be replaced.",
    ],
  },
  "ac-comp-locked": {
    sig: "10sf0yv",
    intro: "Outside it buzzes and stops. The contactor is pulled in and the compressor won't turn.",
    steps: [
      `${HUM_CAP} It reads 45. The capacitor is good.`,
      OVERLOAD_OPEN,
      C_TO_S_OPEN,
      `${R_TO_S_GOOD} Good capacitor, good windings, and it still can't turn over. The compressor is mechanically locked up.`,
    ],
  },
  "ac-fan-seized": {
    sig: "royzdf",
    intro: "The compressor is running, but the big fan on top isn't turning. Without the fan the pressure climbs fast, so this unit will shut itself off on high pressure.",
    steps: [
      `${FAN_CAP} It reads 5. The capacitor is good.`,
      "Spin the blade by hand. It's stiff and stops dead. A fan blade should spin freely and coast. The motor's bearings are seized.",
      `${FAN_WINDING_GOOD} The winding is fine, but the shaft won't turn. Replace the motor.`,
    ],
  },
  "ac-fan-winding": {
    sig: "1r5gi25",
    intro: "The compressor is running, but the big fan on top isn't turning. Without the fan the pressure climbs fast, so this unit will shut itself off on high pressure.",
    steps: [
      `${FAN_CAP} It reads 5. The capacitor is good.`,
      FAN_SPINS,
      "The fan motor's winding, Common to Run. OL, open. The winding inside the motor is broken. Replace the motor.",
    ],
  },
  "ac-fan-wire": {
    sig: "19htouy",
    intro: "The compressor is running, but the fan on top isn't spinning.",
    steps: [
      `${FAN_CAP} It reads 5. The capacitor is good.`,
      FAN_SPINS,
      `${FAN_WINDING_GOOD} Capacitor, bearings and winding are all good. So the motor isn't getting its power.`,
      "Follow the fan's wires back to the contactor: the black wire is burned off T1. Cut back to clean copper and put on a new terminal.",
    ],
  },
  "ac-dirty-coil": {
    sig: "1hmpxfw",
    intro: "It runs, but the house never gets below 80. The compressor and both fans are running.",
    steps: [
      GAUGE_SUCTION(118, 40),
      "The suction line temperature: 51. 51 minus 40 is 11 degrees of superheat. Right where it should be.",
      "Now the high side: about 529 psig. That's about 138 degrees in the condenser. On a 90 degree day it should be around 114. The condenser isn't getting rid of the heat.",
      "The liquid line: 128. 138 minus 128 is 10 degrees of subcooling, normal. Normal subcooling with high pressure rules out too much refrigerant. Something is keeping the coil from shedding heat.",
      RUN_WORKUP_END,
      "Look at the condenser coil: the fins are matted with dirt and cottonwood. The air can't get through it. Wash the coil.",
    ],
  },
  "ac-low-charge": {
    sig: "1mvf9j1",
    intro: "It runs all day and the house won't cool down. The compressor and both fans are running.",
    steps: [
      GAUGE_SUCTION(92, 27),
      "The suction line temperature: 53. 53 minus 27 is 26 degrees of superheat. Normal is about 10. The coil is running out of refrigerant long before the end.",
      "Now the high side: about 364 psig, about 109 degrees in the condenser. A little low.",
      "The liquid line: 109. That's 0 degrees of subcooling. There's no extra liquid backed up in the condenser at all. High superheat with no subcooling: the system is low on refrigerant. Find the leak, fix it, then charge it.",
      RUN_WORKUP_END,
    ],
  },
  "ac-overcharge": {
    sig: "8ev07u",
    intro: "It runs, but the house never gets below 80. The compressor and both fans are running.",
    steps: [
      GAUGE_SUCTION(118, 40),
      "The suction line temperature: 51. 11 degrees of superheat. Right where it should be.",
      "Now the high side: about 431 psig, 122 degrees in the condenser. High for a 90 degree day.",
      "The liquid line: 100. 122 minus 100 is 22 degrees of subcooling. Normal is about 10. The condenser is full of extra liquid: the system is overcharged.",
      `${RUN_WORKUP_END} So it isn't a restriction. Recover refrigerant until the subcooling comes down to the target.`,
    ],
  },
  "ac-txv": {
    sig: "60f16e",
    intro: "It runs, but the house never gets below 80. The compressor and both fans are running.",
    steps: [
      GAUGE_SUCTION(65, 12),
      "The suction line temperature: 43. That's 31 degrees of superheat. The coil is starving for refrigerant.",
      "Now the high side: about 344 psig, 105 degrees in the condenser.",
      "The liquid line: 87. That's 18 degrees of subcooling, high. A starved coil with high subcooling isn't a low charge: the refrigerant is all there, backed up, stuck at something in the liquid line.",
      `${RUN_WORKUP_END} So it isn't the drier. The refrigerant is stopping at the expansion valve. The TXV is stuck closed.`,
    ],
  },
  "ac-drier": {
    sig: "11943gz",
    intro: "It runs, but the house never gets below 80. The compressor and both fans are running.",
    steps: [
      GAUGE_SUCTION(84, 23),
      "The suction line temperature: 51. That's 27 degrees of superheat. The coil is starving for refrigerant.",
      "Now the high side: about 358 psig, 108 degrees in the condenser.",
      "The liquid line: 92. That's 16 degrees of subcooling, high. A starved coil with high subcooling: the refrigerant is all there, backed up behind something in the liquid line.",
      "So where? The liquid line right after the filter drier: 78. 14 degrees colder than before it. The refrigerant is flashing as it squeezes through. The drier is restricted.",
    ],
  },
  "ac-txv-bulb": {
    sig: "w9f8ta",
    intro: "It runs, but the house never gets below 80. The compressor and both fans are running.",
    steps: [
      GAUGE_SUCTION(125, 43),
      "The suction line temperature: 44.5. Only about 1 and a half degrees of superheat. Liquid could be heading back to the compressor. The valve is feeding too much.",
      "Now the high side: about 387 psig, 114 degrees in the condenser. Normal.",
      "The liquid line: 104. 10 degrees of subcooling, normal. The charge is right. So it's the valve's control, not the amount of refrigerant.",
      RUN_WORKUP_END,
      "The TXV reads the suction line through its bulb. Look at it: the strap is loose and the bulb is hanging off the line, feeling warm air. It thinks the coil is starving, so it opens wide. Strap it back on, and insulate it.",
    ],
  },
  "ac-filter": {
    sig: "u9yqby",
    intro: "Weak air at the vents, and the house is warm. The compressor and both fans are running.",
    steps: [
      "Weak air and poor cooling: gauges on and both line temperatures. Suction first: about 97 psig, which is 30 degrees in the evaporator. Low. It should be near 40.",
      "The suction line temperature: 40. 10 degrees of superheat. Normal. A cold coil with normal superheat isn't a charge problem: the coil isn't getting enough warm air across it.",
      "Now the high side: about 363 psig, 109 degrees in the condenser.",
      "The liquid line: 99. 10 degrees of subcooling, normal. The refrigerant side is fine. It's the air.",
      "Look at the air filter: it's packed with dust. Replace it, and the airflow comes back.",
    ],
  },
  "ac-blower": {
    sig: "1dgxodj",
    intro: "There's ice on the pipes outside and hardly any air at the vents.",
    steps: [
      "Gauges on and both line temperatures. Suction first: about 73 psig. That's 17 degrees in the evaporator. Way below freezing, so the coil is a block of ice.",
      "The suction line temperature: 20. Only 3 degrees of superheat. Almost nothing is boiling off in that coil: no warm air is crossing it.",
      "Now the high side: about 344 psig, 105 degrees in the condenser.",
      "The liquid line: 95. 10 degrees of subcooling, normal. The charge is right. The coil froze from no airflow, and the indoor blower isn't running. Replace the blower motor, then thaw the coil before starting it up.",
    ],
  },
};
