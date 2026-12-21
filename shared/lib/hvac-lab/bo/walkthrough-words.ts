import type { WalkWords } from "@/shared/lib/hvac-lab/walkthrough-words";

/**
 * "Watch it solved" for the boiler: one entry per service call, one line per step the planner takes
 * (walkthrough.ts with the boiler kit's routine). Text only until the owner approves the unit. `sig` is the plan
 * these words were written against; the boiler checker fails when the plan changes.
 *
 * The status numbers are the training boiler's, after a published boiler manual (Burnham ES2 STA codes): 1 standby,
 * 8 running, 10 retry or recycle delay, 13 soft lockout, 15 waiting for a limit, 20 damper failed to open.
 */

const STA_8 = "The display reads STA 8: running. The control thinks it's firing.";
const STA_10 = "STA 10: retry delay. It tried to light and couldn't, and it'll wait 5 minutes before it tries again.";
const STA_15 = "STA 15: waiting for a limit to close. Something in the limit string is open.";
const STA_20 = "STA 20: damper failed to open. The control drove the damper and never heard back from its end switch.";

export const BO_WALK_WORDS: Readonly<Record<string, WalkWords>> = {
  "bo-switch": {
    sig: "xingxv",
    intro: "No heat, and the boiler is completely dead: dark display, no sound.",
    steps: [
      "The low-water cutoff's green light is on, so it has power and the water's fine. The power stops after it, or before it.",
      "At the top of the stairs, the red-plate service switch is down: off. Easy to hit by mistake. Turn it on and find out who turned it off.",
    ],
  },
  "bo-transformer": {
    sig: "2vso5q",
    intro: "The display is lit, but the boiler never starts.",
    steps: [
      "STA 1: standby. The control has power, and it doesn't see a call for heat.",
      "The transformer's 24 volt side: zero. No 24 volts, so the thermostat can't call. The transformer is open.",
    ],
  },
  "bo-circ-relay": {
    sig: "12bjnl",
    intro: "The boiler gets hot, the pipes by it are hot, and the radiators stay cold.",
    steps: [
      STA_8,
      "The supply pipe: 153. Plenty hot.",
      "The return pipe: 79. Cold. Nothing is moving through the system.",
      "The control's circulator terminals, C1 to C2: zero. The control is calling for heat and never powers the circulator. Its relay has failed: replace the control.",
    ],
  },
  "bo-sensor": {
    sig: "1d7xqpo",
    intro: "The display is lit, but the boiler won't fire.",
    steps: [
      "The display reads Err: temperature sensor failure. The control shut the boiler down because it can't read its own water temperature.",
      "The boiler's line wire: 0.3 amps, just the control. Nothing else is running. Power off, the sensor reads open where it should be about 9 k at this temperature: replace it.",
    ],
  },
  "bo-stat-wire": {
    sig: "d9i9rh",
    intro: "The thermostat is calling, and the boiler sits in standby.",
    steps: [
      "STA 1: standby. The control never sees the call.",
      "The transformer's 24 volts: there. The control can send its 24 volts out to the thermostat.",
      "The control's return T terminal to common: zero. The thermostat closes, and nothing comes back. A wire between them is broken.",
    ],
  },
  "bo-low-water": {
    sig: "k5grs3",
    intro: "No heat, and the boiler is dead: dark display.",
    steps: [
      "The low-water cutoff's red LOW WATER light is on.",
      "Its line out: zero. It's doing its job, keeping power off a boiler that isn't full. The gauge reads 3 psi. Find the leak, refill to 12, purge the air, and test the cutoff.",
    ],
  },
  "bo-tank": {
    sig: "1m5i28j",
    intro: "Water dripping onto the floor from a pipe on the side of the boiler.",
    steps: [
      "The gauge: 30 psi, right at the relief valve's setting.",
      "Tap the expansion tank: solid all the way up. It's full of water and has nothing left to absorb the expansion.",
      "And the relief valve is dripping: it's doing its job. Replace the tank (or recharge it), and the pressure will stay down.",
    ],
  },
  "bo-fill": {
    sig: "1awhcbn",
    intro: "Water dripping onto the floor from a pipe on the side of the boiler, and the boiler isn't even hot.",
    steps: [
      "The gauge: 30 psi on a lukewarm boiler. Cold, it should be about 12.",
      "The relief valve is dripping. The pressure was high before the water heated: the fill valve is letting city pressure in. Replace it.",
    ],
  },
  "bo-air": {
    sig: "hvqqhz",
    intro: "Gurgling in the pipes, and the upstairs radiators stay cold.",
    steps: [
      "The gauge: 15 psi. The pressure's fine, so it isn't low water.",
      "The supply pipe: 112.",
      "The return pipe: 96. Some water is moving, not much.",
      "The circulator's wire: 0.5 amps where it should draw 0.8. It's spinning in air. Purge each loop and check the air vents.",
    ],
  },
  "bo-circ-dead": {
    sig: "mpgp6q",
    intro: "The boiler gets hot, the pipes by it are hot, and the radiators stay cold.",
    steps: [
      STA_8,
      "The supply pipe: 153.",
      "The return pipe: 79. Nothing is moving.",
      "The circulator's terminals: 120 volts. The control powers it, and it isn't turning. Power off, its winding reads open: replace it.",
    ],
  },
  "bo-circ-seized": {
    sig: "1tjpug1",
    intro: "The boiler gets hot and the radiators stay cold. A hum by the pump.",
    steps: [
      STA_8,
      "The supply pipe: 147.",
      "The return pipe: 74. No flow.",
      "The circulator's wire: 1.6 amps, twice what it runs at. It has power and a good winding, and the rotor won't turn. Replace it.",
    ],
  },
  "bo-valve": {
    sig: "1nbyoe2",
    intro: "The boiler gets hot and the radiators stay cold.",
    steps: [
      STA_8,
      "The supply pipe: 159.",
      "The return pipe: 83. No flow, but the circulator is running.",
      "The supply valve's handle is across the pipe: closed. Open it, and ask who closed it.",
    ],
  },
  "bo-damper": {
    sig: "llpa4c",
    intro: "Something runs down by the boiler, but it never lights.",
    steps: [
      STA_20,
      "At the damper's plug, the end switch's return: zero.",
      "The damper blade is shut, and its indicator hasn't moved. It's stuck: replace the damper.",
    ],
  },
  "bo-end-switch": {
    sig: "wjzwzh",
    intro: "Something runs down by the boiler, but it never lights.",
    steps: [
      STA_20,
      "At the damper's plug, the end switch's return: zero.",
      "But the blade is wide open. The damper moved, and its end switch never closed. Replace the damper (the switch is part of it).",
    ],
  },
  "bo-harness": {
    sig: "1jbkvm",
    intro: "Something runs down by the boiler, but it never lights.",
    steps: [
      STA_20,
      "At the damper's plug, the end switch's return: 24 volts. The damper opened and its switch closed. The signal is lost between the plug and the control: the harness is broken.",
    ],
  },
  "bo-chimney": {
    sig: "vmarbq",
    intro: "Something runs down by the boiler, but it never lights.",
    steps: [
      STA_15,
      "Soot at the draft hood, and the chimney liner has dropped and blocked the flue. The flue gas spilled out and tripped the spill switch. Clear the chimney, check draft, then reset the switch.",
    ],
  },
  "bo-rollout": {
    sig: "y20gn",
    intro: "Something runs down by the boiler, but it never lights.",
    steps: [
      STA_15,
      "Across the spill switch: zero. Closed.",
      "Across the rollout switch: 24 volts. It's open.",
      "Its reset button has popped up. It tripped for a reason: find why the flames rolled out before you push it.",
    ],
  },
  "bo-aux-limit": {
    sig: "17vzym4",
    intro: "Something runs down by the boiler, but it never lights.",
    steps: [
      STA_15,
      "Across the spill switch: zero. Closed.",
      "Across the rollout: zero. Closed. That leaves the aux limit, and on a cold boiler there's nothing to trip it. It's failed: replace it.",
    ],
  },
  "bo-spark": {
    sig: "mznyxk",
    intro: "Something runs down by the boiler, but it never lights.",
    steps: [
      STA_10,
      "The gas valve's inlet: 7 in. w.c. The gas is there.",
      "The pilot assembly's porcelain insulator is cracked through: the spark goes to ground instead of across the gap. Replace the pilot assembly or the electrode.",
    ],
  },
  "bo-pilot": {
    sig: "5zkm4u",
    intro: "Something runs down by the boiler, but it never lights.",
    steps: [
      STA_10,
      "The inlet: 7 in. w.c. Gas is there.",
      "The pilot's insulator is whole and the spark gap looks right: it sparks.",
      "The flame rod is clean. Gas, spark, and still no pilot flame: the pilot orifice is plugged. Clean or replace it.",
    ],
  },
  "bo-rod": {
    sig: "1a3z0uy",
    intro: "Something runs down by the boiler, but it never lights.",
    steps: [
      STA_10,
      "The flame rod has a dull white coating. The pilot lights, but through that coating the control can't prove it, so it never opens the main valve. Clean the rod (follow the boiler maker's instructions).",
    ],
  },
  "bo-main-coil": {
    sig: "tm74hl",
    intro: "The boiler isn't heating. Through the window you can see a small flame, and that's all.",
    steps: [
      STA_8,
      "The gas valve's main coil, MV to C: 24 volts. The control is opening the main valve. Only the pilot is lit, so the main coil has failed: replace the gas valve.",
    ],
  },
  "bo-gas-off": {
    sig: "1gr7sq3",
    intro: "Something runs down by the boiler, but it never lights.",
    steps: [
      STA_10,
      "The gas valve's inlet: zero. No gas reaching the boiler.",
      "The gas cock beside the boiler: the handle is across the pipe. Closed. Open it, then purge the pilot line.",
    ],
  },
  "bo-low-gas": {
    sig: "1qp1jvj",
    intro: "It lit, went out, over and over, and now it's stopped.",
    steps: [
      "STA 13: soft lockout. It lost its flame while running, six times in a row, and gave up for an hour. A flame that lights and won't stay lit.",
      "The line wire: 0.3 amps, just the control. Cycle the power and measure the gas as it fires: the inlet drops to 3 in. w.c. where it needs about 7, and the main flame lifts off. Call the gas utility.",
    ],
  },
};
