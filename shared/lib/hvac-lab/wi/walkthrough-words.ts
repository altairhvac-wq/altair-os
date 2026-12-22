import type { WalkWords } from "@/shared/lib/hvac-lab/walkthrough-words";

/**
 * "Watch it solved" for the walk-in: one entry per service call, one line per step the planner takes (walkthrough.ts
 * with the walk-in kit's routine). Text only until the owner approves the unit. `sig` is the plan these words were
 * written against; the walk-in checker fails when the plan changes.
 *
 * The controller's codes are the manual's (Heatcraft PRO3 top-mount, H-IM-81E): E0 box probe, E1 defrost probe, HI
 * high temperature, Ed defrost ended by time, dF defrosting. R-404A saturation from Arkema's Forane 404A table.
 */

const BOX_AIR = (f: number, set: number) => `The air going into the coil: ${f}. The box is at the display's number: ${set > 0 ? "a cooler" : "a freezer"} that should be at ${set}.`;

export const WI_WALK_WORDS: Readonly<Record<string, WalkWords>> = {
  "wi-breaker": {
    sig: "zu8ji5",
    intro: "Nothing runs and the controller's display by the door is dark.",
    steps: [
      "At the kitchen panel, across the walk-in breaker's two load terminals: zero. Nothing is leaving the breaker.",
      "The breaker's handle sits in the middle: tripped. Before resetting it, find out why it tripped: check the compressor and the heaters for a short.",
    ],
  },
  "wi-relay": {
    sig: "dosp22",
    intro: "The box is warm. The fan inside blows, but nothing runs up on the roof.",
    steps: [
      "The display reads 46 and flashes HI. The compressor icon is lit: the controller is calling for cooling.",
      BOX_AIR(46, 34),
      "The controller's compressor output to L2: zero. It says it's calling, but nothing leaves its compressor terminal. Its relay has failed.",
      "The unit draws 2 amps: the fan inside and the always-on heaters, nothing else. The compressor contactor never gets a coil voltage. Replace the controller.",
    ],
  },
  "wi-contactor": {
    sig: "1d1k3l7",
    intro: "The freezer is warm. The fan inside blows, but nothing runs on the roof.",
    steps: [
      "The display reads 13 and flashes HI. The compressor icon is lit: it's calling.",
      BOX_AIR(13, -10),
      "The controller's compressor output to L2: 208. The call is leaving the controller and going to the contactor's coil.",
      "With power off: the contactor's coil is scorched and cracked. It gets 208 and never pulls in. Replace the contactor.",
    ],
  },
  "wi-startcap": {
    sig: "95ztsb",
    intro: "The unit on the roof hums for a few seconds, clicks off, and tries again a few minutes later.",
    steps: [
      "The display reads 44 and flashes HI, compressor icon lit: it keeps calling, and the compressor keeps failing to start.",
      "Power off: the start capacitor's vent has blown open. Without its kick the compressor hums on locked-rotor amps until its overload opens. Replace it and check the start relay.",
    ],
  },
  "wi-locked": {
    sig: "1fbsj9c",
    intro: "The unit on the roof hums, clicks off, and tries again a few minutes later.",
    steps: [
      "The display reads 14 and flashes HI, compressor icon lit: it keeps calling.",
      "The start capacitor is whole, so it isn't the usual suspect.",
      "Across the compressor's overload: 208. The contactor is in, but the overload has opened after the compressor sat humming on locked-rotor amps. The windings read right and the capacitors check good: the compressor is stuck.",
    ],
  },
  "wi-e0": {
    sig: "1xscq0i",
    intro: "The freezer is warm. The fan inside blows, but nothing runs on the roof.",
    steps: [
      "The display shows E0 instead of a temperature: the controller can't read its box probe, so it won't cool.",
      BOX_AIR(10, -10),
      "Power off, the box probe's lead end to the probe common: open. A 10 k probe at this temperature should read about 40 k. The probe has failed.",
    ],
  },
  "wi-probe-lead": {
    sig: "hhf2si",
    intro: "The cooler is warm. The fan inside blows, but nothing runs on the roof.",
    steps: [
      "The display shows E0: the controller can't read its box probe.",
      BOX_AIR(45, 34),
      "Power off, the probe itself, from its own lead end to the probe common: 20,700 ohms, right for a 10 k probe at 45. The probe is good; the lead between it and the controller's S1 is broken.",
    ],
  },
  "wi-heaters": {
    sig: "1ire7ky",
    intro: "The coil inside is iced solid and the freezer keeps getting warmer.",
    steps: [
      "The display reads 8 and flashes HI and Ed: the last defrost ran its whole 40 minutes without the coil reaching 65.",
      BOX_AIR(8, -10),
      "Power off: two of the three heater elements are burned through. One heater can't clear the coil in 40 minutes.",
      "The coil is a block of ice. Replace the two heaters, melt the ice off, and watch a full defrost end on temperature.",
    ],
  },
  "wi-limit": {
    sig: "1525asi",
    intro: "The coil inside is iced solid and the freezer keeps getting warmer.",
    steps: [
      "The display reads 10 and flashes HI and Ed: the last defrost timed out without the coil reaching 65.",
      BOX_AIR(10, -10),
      "The heater elements are whole, so the heaters aren't burned out, yet defrost does nothing.",
      "The coil is a block of ice: no heat reaches it at all. With whole heaters, that's the limit in series with them. Across it in defrost you'd read 208: it's open. Replace it and clear the coil.",
    ],
  },
  "wi-e1": {
    sig: "lubip3",
    intro: "The display keeps flashing a code and the freezer runs warmer than usual.",
    steps: [
      "The display reads -4 and flashes E1 and Ed: the controller can't read its defrost probe, so every defrost runs its full 40 minutes and heats the box.",
      "The defrost probe's wire is crushed where the cover closes on it. Replace the probe and route the wire clear.",
    ],
  },
  "wi-probe": {
    sig: "1umohs6",
    intro: "The coil inside is iced solid and the freezer won't come down.",
    steps: [
      "The display reads 4 and flashes HI. No Ed: the defrosts end on temperature, so the controller thinks they work.",
      BOX_AIR(4, -10),
      "Suction: 22 psig, about -10 F on R-404A. Low for a box at 4: the iced coil is starving for air.",
      "The coil fins: 6. Iced over.",
      "The suction line at the compressor: -6. Only 4 degrees of superheat: the coil isn't boiling off its refrigerant through the ice.",
      "The defrost probe hangs loose by the heaters. It feels their heat, so every defrost stops after a few minutes with ice left behind.",
      "The coil is a block of ice. Clip the probe back where the manual shows, melt the ice off, and watch a full defrost.",
    ],
  },
  "wi-drain": {
    sig: "55hwu2",
    intro: "Water drips from the unit inside the freezer and ice builds on the floor below it.",
    steps: [
      "The display reads -8: the freezer is holding temperature. This is a drain problem, not a cooling one.",
      "The drain line is frozen solid. Defrost water has nowhere to go and spills over the pan. The drain line heater has failed: replace it and thaw the line.",
    ],
  },
  "wi-evap-fan": {
    sig: "v5o8pq",
    intro: "You can hear the unit running on the roof, but no air moves inside the freezer.",
    steps: [
      "The display reads 10 and flashes HI, compressor and fan icons lit: the controller is running everything.",
      BOX_AIR(10, -10),
      "The unit draws 8.9 amps: the compressor and condenser fan are running.",
      "The evaporator fan sits still while the controller runs it. Spun by hand it turns, and the motor is cold. Replace the fan motor.",
    ],
  },
  "wi-door": {
    sig: "1bqmr90",
    intro: "The coil inside is iced over and the freezer won't come down.",
    steps: [
      "The display reads 14 and flashes HI. No codes about defrost.",
      BOX_AIR(15, -10),
      "Suction: 31 psig, about 0 F. High for a freezer: the coil is loaded with warm air.",
      "The coil fins: 15.",
      "The suction line at the compressor: 4. About 4 degrees of superheat: the system itself is working.",
      "The defrost probe is clipped tight to the coil, so defrost isn't stopping early.",
      "A case of product stops the door an inch short of latching. Warm, wet kitchen air has been pouring in all along.",
      "That air froze on the coil. Move the case, melt the ice off, and show the staff.",
    ],
  },
  "wi-gasket": {
    sig: "1cnr9dv",
    intro: "Frost keeps forming around the door, and the cooler runs nonstop without getting cold.",
    steps: [
      "The display reads 41, compressor and fan icons lit: it's running and can't get down to 34.",
      "The door swings shut and latches.",
      "The gasket is torn along the bottom, with frost built up around the tear: warm air leaks in all the time. Replace the gasket.",
    ],
  },
  "wi-door-heater": {
    sig: "29d7dk",
    intro: "The freezer door sticks, there's ice on the frame, and the box runs a little warm.",
    steps: [
      "The display reads -2, compressor and fan icons lit: running, and 8 degrees warm.",
      "Ice runs along the frame and the frame is cold to the touch. Its heater wire should keep it slightly warm. Without it, the door freezes and doesn't seal. Replace the frame heater.",
    ],
  },
  "wi-charge": {
    sig: "11vcle1",
    intro: "It runs all the time, but the freezer won't come down.",
    steps: [
      "The display reads 8 and flashes HI. It's running.",
      BOX_AIR(8, -10),
      "Suction: 14 psig, about -20 F. Low.",
      "The suction line at the compressor: 19. Superheat about 39: the coil is starving.",
      "Discharge: 219 psig, about 96 F.",
      "The liquid line: 96. Almost no subcooling: there's barely any liquid backed up in the condenser.",
      "Bubbles stream through the sight glass. Low suction, high superheat and no subcooling: it's short of refrigerant. Find the leak, fix it, evacuate and weigh in the charge.",
    ],
  },
  "wi-txv": {
    sig: "1wz8ozl",
    intro: "It runs all the time, but the cooler won't come down.",
    steps: [
      "The display reads 43. It's running.",
      BOX_AIR(43, 34),
      "Suction: 48 psig, about 16 F. Low for a cooler at 43.",
      "The suction line at the compressor: 51. Superheat about 35: the coil is starving, like a leak.",
      "Discharge: 221 psig, about 97 F.",
      "The liquid line: 78. About 19 of subcooling: high. The refrigerant isn't missing, it's backed up waiting.",
      "The sight glass is clear and full. Starved, with plenty of liquid waiting: the expansion valve won't open. Its bulb lost its charge. Replace the valve.",
    ],
  },
  "wi-drier": {
    sig: "c01yel",
    intro: "It runs all the time, but the freezer won't come down.",
    steps: [
      "The display reads 6 and flashes HI. It's running.",
      BOX_AIR(6, -10),
      "Suction: 18 psig, about -16 F. Low.",
      "The suction line at the compressor: 13. Superheat about 29: starving.",
      "Discharge: 224 psig, about 98 F.",
      "The liquid line: 81. About 17 of subcooling: liquid is backed up before a restriction.",
      "Bubbles in the sight glass, after the drier: the liquid is flashing as it squeezes through.",
      "The drier's outlet end is cold and sweating while its inlet is warm. The drier is the restriction: replace it.",
    ],
  },
  "wi-condenser": {
    sig: "w9y7gy",
    intro: "The unit on the roof keeps shutting off and starting again, and it's hot up there.",
    steps: [
      "The display reads 42. The cooler isn't keeping up.",
      "Suction: 91 psig, about 45 F. High: the box is warm and the compressor keeps stopping.",
      "The suction line at the compressor: 51. About 6 of superheat: the coil is fed fine.",
      "Discharge: 333 psig, about 127 F. Very high on a 96 degree kitchen: the condenser can't get rid of the heat, so the high pressure switch keeps opening.",
      "The liquid line: 127. As hot as the high side: the condenser is barely cooling anything.",
      "The condenser fan runs, but the coil is felted over with grease and lint. Clean it.",
    ],
  },
  "wi-cond-fan": {
    sig: "11ify4h",
    intro: "The unit on the roof keeps shutting off and starting again, and it's hot up there.",
    steps: [
      "The display reads 44. The cooler isn't keeping up.",
      "Suction: 86 psig, about 42 F. High: the box is warm and the compressor keeps stopping.",
      "The suction line at the compressor: 49. About 7 of superheat: the coil is fed fine.",
      "Discharge: 345 psig, about 130 F. The high pressure switch opens at 425 and the head climbs back toward it every time the compressor runs.",
      "The liquid line: 134. As hot as the high side: nothing is cooling the condenser.",
      "The condenser fan sits still with the compressor running. Spun by hand it turns, and the motor is cold. Replace the fan motor.",
    ],
  },
  "wi-overcharge": {
    sig: "fbw2t8",
    intro: "It runs all the time, and the freezer stays a few degrees warm.",
    steps: [
      "The display reads -4: running, and 6 degrees warm.",
      BOX_AIR(-4, -10),
      "Suction: 21 psig, about -11 F. About right.",
      "The suction line at the compressor: -7. Only about 5 of superheat: low.",
      "Discharge: 263 psig, about 109 F. High for an 82 degree kitchen.",
      "The liquid line: 87. About 23 of subcooling: the condenser is stacked with liquid. High head, high subcooling, low superheat: it's overcharged. Recover to the nameplate charge.",
    ],
  },
};
