import type { WalkWords } from "@/shared/lib/hvac-lab/walkthrough-words";

/**
 * "Watch it solved" for the gas pack: one entry per service call, one line per step the planner takes
 * (walkthrough.ts with the gas pack kit's routine). Text only until the owner approves the unit. `sig` is the plan
 * these words were written against; the gas pack checker fails when the plan changes.
 *
 * The board's codes are the training unit's, after a published gas pack manual (Goodman GPG): red 1 lockout,
 * 2 pressure switch open, 3 pressure switch closed, 4 limit open, 7 limit lockout, 9 refrigerant pressure switch.
 */

const RED_STEADY = "The board's red light is on steady. No code.";
const AMBER_OFF = "The amber flame light is off.";
const RED_2 = "The red light flashes 2: the pressure switch never closed. The board runs the inducer and waits for draft that never comes.";
const RED_1 = "The red light flashes once: it locked out after three tries at lighting.";
const RED_4 = "The red light flashes 4: the limit string is open. Gas off, inducer and blower on.";
const RED_9 = "The red light flashes 9: a refrigerant pressure switch opened.";
const DISC_LOAD = (v: string) => `240 at the disconnect's load side, L1 to L2? ${v}.`;

export const GP_WALK_WORDS: Readonly<Record<string, WalkWords>> = {
  "gp-breaker": {
    sig: "1b1qhbm",
    intro: "Nothing runs and nothing lights up. Start where the power comes in.",
    steps: [
      DISC_LOAD("Zero"),
      "And the line side: zero too. Nothing is reaching the disconnect at all.",
      "At the panel, the breaker sits in the middle: tripped. Check the unit for a short before you reset it.",
    ],
  },
  "gp-disconnect": {
    sig: "evo76w",
    intro: "The whole unit is dead on a hot day. Start where the power comes in.",
    steps: [
      DISC_LOAD("Zero"),
      "The line side: 241. Power reaches the disconnect, and doesn't come out of it.",
      "The pull-out is out, sitting on top of the box. Find out why before you put it back.",
    ],
  },
  "gp-transformer": {
    sig: "1n9r6az",
    intro: "Nothing runs and the board's lights are dark.",
    steps: [
      DISC_LOAD("241. Power reaches the unit"),
      "The transformer's 24 volt side, R to C: zero. 240 goes in and nothing comes out. The transformer is open.",
    ],
  },
  "gp-r-short": {
    sig: "1ehlu1h",
    intro: "Nothing runs and the board's lights are dark.",
    steps: [
      DISC_LOAD("241. Power reaches the unit"),
      "The transformer's 24 volt side: 24.6. The transformer is fine, so the board's 3 amp fuse is next, and it's open.",
      "A fuse blows for a reason. Where the thermostat cable enters the unit, the jacket is rubbed through on the cabinet edge: R shorted to ground.",
    ],
  },
  "gp-r-wire": {
    sig: "qeyojr",
    intro: "The thermostat says it's calling, but nothing happens. The board's light is steady.",
    steps: ["At the thermostat, R to C: zero. The board has its 24 volts, but it never reaches the thermostat. The R wire is broken."],
  },
  "gp-y-wire": {
    sig: "9w7kr5",
    intro: "Air comes out of the vents, but it isn't cold. Outside, the compressor and fan are silent.",
    steps: [
      RED_STEADY,
      AMBER_OFF,
      "The board's Y, to C: zero. The thermostat calls for cooling, and the call never arrives. The blower runs on G, which made it, so it's the Y wire.",
    ],
  },
  "gp-w-wire": {
    sig: "jcfuc0",
    intro: "It's calling for heat and nothing happens at all. The board's light is steady.",
    steps: ["At the thermostat, R to C: 24.6. The thermostat has power and calls for heat, and the board never starts the inducer: the W wire between them is broken."],
  },
  "gp-inducer": {
    sig: "1tkn9m3",
    intro: "No heat, and the unit outside doesn't start.",
    steps: [
      RED_2,
      AMBER_OFF,
      "Volts at the inducer, from the board's output to its other lead: 241. The board is powering it, and it isn't turning. The inducer motor has failed.",
    ],
  },
  "gp-inducer-relay": {
    sig: "1y8r624",
    intro: "No heat, and the unit outside doesn't start.",
    steps: [
      RED_2,
      AMBER_OFF,
      "Volts at the inducer, from the board's output to its other lead: zero. The board is calling for the inducer and never powers it. The board's relay has failed.",
    ],
  },
  "gp-hose": {
    sig: "1y9thzk",
    intro: "Something in the unit runs and runs, but no heat comes.",
    steps: [
      RED_2,
      AMBER_OFF,
      "A manometer teed into the pressure switch's tube: zero. The inducer is running, and the switch sees no draft at all.",
      "There's why: the hose has slipped off the inducer's port.",
    ],
  },
  "gp-flue": {
    sig: "13uyzqr",
    intro: "Something in the unit runs and runs, but no heat comes.",
    steps: [
      RED_2,
      AMBER_OFF,
      "The manometer on the switch's tube: minus 0.3. Some draft, but not enough to close the switch. Something is choking the vent.",
      "The flue hood on the side of the unit is packed with a paper wasp nest.",
    ],
  },
  "gp-ps-closed": {
    sig: "1kxjyp2",
    intro: "No heat, and the unit outside doesn't even start.",
    steps: [
      "The red light flashes 3: the pressure switch is already closed before the inducer starts. The board won't start the inducer with a switch that can't prove draft.",
      "Amber is off. With the inducer off, the switch should be open, and it reads closed: the switch is stuck.",
    ],
  },
  "gp-igniter": {
    sig: "id14fg",
    intro: "The unit starts, tries a few times, and quits. No heat.",
    steps: [
      RED_1,
      AMBER_OFF,
      "The manometer on the gas valve's inlet: 7 in. w.c. There's gas to light.",
      "The spark electrode: the porcelain is cracked and the tip is bent away from the burner. No spark, so nothing lights.",
    ],
  },
  "gp-valve": {
    sig: "eukvax",
    intro: "The unit starts, tries a few times, and quits. No heat.",
    steps: [
      RED_1,
      AMBER_OFF,
      "The inlet: 7 in. w.c. The gas is there.",
      "The spark electrode looks good, and it sparks. Gas at the inlet, a spark, and nothing lights: no gas gets through the valve. Its coil reads open.",
    ],
  },
  "gp-gas-off": {
    sig: "1js2h4",
    intro: "The unit starts, tries a few times, and quits. No heat.",
    steps: [
      RED_1,
      AMBER_OFF,
      "The manometer on the gas valve's inlet: zero. No gas is reaching the unit.",
      "The gas cock outside: the handle is across the pipe. Closed. Find out why before you open it.",
    ],
  },
  "gp-low-gas": {
    sig: "z74har",
    intro: "The unit starts, tries a few times, and quits. No heat.",
    steps: [
      RED_1,
      AMBER_OFF,
      "The inlet: 2 in. w.c. It should be 5 to 10. With so little behind it, the burners can't carry flame. Call the gas utility.",
    ],
  },
  "gp-sensor": {
    sig: "1yyfyks",
    intro: "The unit starts, tries a few times, and quits. No heat.",
    steps: [
      RED_1,
      "Amber is off now, but it flashed once on each try: low flame signal. The burners lit and the board couldn't see them.",
      "The flame sensor rod has a dull white coating. Clean it with steel wool: a clean rod reads 4 to 6 microamps.",
    ],
  },
  "gp-limit": {
    sig: "ys7vo6",
    intro: "Air blows out of the vents nonstop, but it's cold.",
    steps: [
      RED_4,
      AMBER_OFF,
      "Volts across the rollout switch: zero. It's closed.",
      "Across the limit: 24.6. The limit is open, and with no flame there's nothing to trip it. It's failed.",
    ],
  },
  "gp-rollout": {
    sig: "29a38d",
    intro: "Air blows out of the vents nonstop, but it's cold.",
    steps: [
      RED_4,
      AMBER_OFF,
      "Across the rollout switch: 24.6. It's open. It's a manual reset, and it tripped for a reason: find why the flames rolled out before you push the button.",
    ],
  },
  "gp-coil": {
    sig: "njf1fn",
    intro: "Air comes out, but it isn't cold. Outside, the compressor and fan never start.",
    steps: [
      RED_STEADY,
      AMBER_OFF,
      "Power off, the contactor's coil: OL. The board sends it 24 volts and it never pulls in. Replace the contactor.",
    ],
  },
  "gp-contacts": {
    sig: "1r7t9j",
    intro: "It's cooling, but the unit outside buzzes loud whenever it runs.",
    steps: [
      "The contactor's line side, L1 to L2: 241. Good power in.",
      "Across the closed contacts, L1 to T1: 34 volts. Closed contacts should read nearly zero. They're burned.",
      "Power off, look: the contacts are pitted and black. Replace the contactor.",
    ],
  },
  "gp-cap": {
    sig: "11ngm09",
    intro: "Air comes out, but it isn't cold. Outside, the fan runs and the compressor hums, then clicks off.",
    steps: [
      RED_STEADY,
      AMBER_OFF,
      "Power off, the capacitor's HERM side: 22 µF on a 45 µF capacitor. Too weak to start the compressor.",
    ],
  },
  "gp-fan": {
    sig: "geqdta",
    intro: "It cools for a while, then the air goes warm. Outside, the compressor runs and the fan on top doesn't.",
    steps: [
      RED_9,
      AMBER_OFF,
      "The liquid line: 123 on a 101 degree day. The coil can't shed heat with no fan. The fan gets its 240 and its winding reads open.",
    ],
  },
  "gp-locked": {
    sig: "11ngm20",
    intro: "Air comes out, but it isn't cold. Outside, the compressor hums and clicks off.",
    steps: [
      RED_STEADY,
      AMBER_OFF,
      "Power off, the capacitor's HERM side: 45 µF. The capacitor is good. The windings read 0.8, 2.1 and 2.9 ohms: good too. The compressor itself won't turn.",
    ],
  },
  "gp-leak": {
    sig: "cm768p",
    intro: "It runs all the time and the air is barely cool.",
    steps: [
      "Suction: 85 psig, about 24 degrees saturation.",
      "The suction line: 57. 57 minus 24: 33 degrees of superheat. Starving.",
      "The liquid port: 359.",
      "The liquid line: 109, right at saturation. No subcooling: it's short of refrigerant. Find the leak.",
    ],
  },
  "gp-txv": {
    sig: "1d3iu74",
    intro: "It runs all the time and the air is barely cool.",
    steps: [
      "Suction: 93 psig, about 28 degrees saturation.",
      "The suction line: 55. 27 degrees of superheat. Starving, like a leak.",
      "The liquid port: 359.",
      "But the liquid line is 91: 17 degrees of subcooling. The refrigerant is all there, backed up behind the TXV.",
    ],
  },
  "gp-overcharge": {
    sig: "11ce8h1",
    intro: "It cools, but it can't keep up, and outside it sounds strained.",
    steps: [
      "Suction: 132 psig, about 46 degrees saturation. High.",
      "The suction line: 48. Only 2 degrees of superheat.",
      "The liquid port: 431. High head pressure.",
      "The liquid line: 100. 22 degrees of subcooling. Too much refrigerant: recover to the nameplate charge.",
    ],
  },
  "gp-outdoor-coil": {
    sig: "pp9r1u",
    intro: "It cools for a while, then the air goes warm. Worse in the afternoon.",
    steps: [
      RED_9,
      AMBER_OFF,
      "The fan is running, so look at the coil: the fins are matted with cottonwood and dirt. The heat can't get out. Clean it.",
    ],
  },
  "gp-blower": {
    sig: "aufjpz",
    intro: "No air at the vents. Outside, the burners are lit and the blower never starts.",
    steps: [
      RED_STEADY,
      AMBER_OFF,
      "Now the red light flashes 4: the heat had nowhere to go and the limit opened. The burners lit and the blower never ran: it's the blower motor. It gets its 240 and its winding reads open.",
    ],
  },
  "gp-filter": {
    sig: "qhpx14",
    intro: "It heats a while on weak air, then quits and comes back.",
    steps: [
      RED_STEADY,
      AMBER_OFF,
      "Across the limit: zero. It's closed right now.",
      "The limit's far side to C: 24.6. The limit string is made.",
      "The blower's wire: 3.5 amps, less than it should draw. It isn't moving much air.",
      "The filter is packed solid with dust. Replace it.",
    ],
  },
  "gp-duct": {
    sig: "ryr0t5",
    intro: "It runs and runs, but barely any air comes out of the vents.",
    steps: [
      "Suction: 132 psig, about 46 degrees saturation.",
      "The suction line: 54. 8 degrees of superheat: normal.",
      "The liquid port: 390.",
      "The liquid line: 105. 9 degrees of subcooling: normal. The unit itself is fine, so the air is going somewhere else.",
      "In the crawlspace: the supply duct has dropped off the unit's collar.",
    ],
  },
};
