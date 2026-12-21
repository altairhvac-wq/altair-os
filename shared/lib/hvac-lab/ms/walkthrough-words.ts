import type { WalkWords } from "@/shared/lib/hvac-lab/walkthrough-words";

/**
 * "Watch it solved" for the mini split: one entry per service call, one line per step the planner takes
 * (walkthrough.ts with the mini split kit's routine). Text only until the owner approves the unit. `sig` is the plan
 * these words were written against; the mini split checker fails when the plan changes.
 *
 * The codes are this training unit's, modelled on a common inverter mini split's service manual: the head's lamp
 * blinks a count, the inverter board's LED flashes a count, and a steady half-second blink is the serial error.
 */

const LAMP_FAST = "The head's lamp is blinking steadily, half a second on, half off. That's the serial error: the head has stopped hearing from the outdoor unit.";
const LED_SERIAL = "The outdoor board's LED flashes 6 times: it agrees. The two boards have lost each other.";
const SIGNAL_OUT = "DC volts at the outdoor terminal block, red on S3, black on S2. It jumps around between 10 and 20 volts: that's the signal, and it's leaving the outdoor unit.";
const BLINK_2 = "The lamp blinks 2 times, over and over: an indoor thermistor. There are two in the head, the room one and the coil one.";
const BLINK_6 = "The lamp blinks 6 times: the outdoor unit has a problem it reports to the head.";
const LED_2 = "The LED flashes 2 times: an outdoor thermistor. The ambient, the discharge or the defrost one.";
const BLINK_5 = "The lamp blinks 5 times: the compressor failed to start, three times in a row, and the unit has locked itself off.";
const LED_1 = "The outdoor LED flashes once: it's on the compressor. Now the windings, power off with the bus bled down, the compressor plug off the board.";
const LAMP_LIT = "The lamp is lit steady. No code at the head.";
const LED_LIT = "The outdoor board's LED is lit steady too. No code outside either.";
const STARVED_GAUGE = (psi: string, day: number) => `Gauge on the service port. In cooling, that's the low side: ${psi} psig, about 18\u00b0F saturation. Far too low for an ${day}\u00b0 day.`;

export const MS_WALK_WORDS: Readonly<Record<string, WalkWords>> = {
  "ms-breaker": {
    sig: "o0fat7",
    intro: "The head is dark and the remote does nothing. On a mini split the head is powered from the outdoor unit, so start outside.",
    steps: [
      "The inverter board's LED is off. The outdoor unit has no control power at all.",
      "230 at the disconnect's line side, L1 to L2. Zero. Nothing is reaching the disconnect.",
      "And at the panel: the breaker sits in the middle. Tripped. Check the compressor and the cable to ground before you reset it.",
    ],
  },
  "ms-disconnect": {
    sig: "13wxxb5",
    intro: "The head is dark and the remote does nothing. The head gets its power from the outdoor unit, so start outside.",
    steps: [
      "The inverter board's LED is off. No control power outside.",
      "The disconnect's line side, L1 to L2: 241 volts. Power is there, right up to the disconnect.",
      "And the disconnect's pull-out is out, sitting on top of the box. Find out why it was pulled before you put it back.",
    ],
  },
  "ms-s1": {
    sig: "hwvai",
    intro: "The head is dark. Outside, though, the unit has power.",
    steps: [
      "The outdoor LED flashes 6 times: the serial error. The outdoor board is alive and can't hear the head.",
      "At the head, S1 to S2: zero. S1 and S2 are the head's power, and 230 left the outdoor unit on them. One of them never made it across: the S1 wire is broken.",
    ],
  },
  "ms-s3": {
    sig: "127y9cv",
    intro: "It blew room air for a few minutes, then quit. Now the head's lamp is blinking.",
    steps: [
      LAMP_FAST,
      LED_SERIAL,
      SIGNAL_OUT,
      "The same two terminals at the head, S3 to S2: zero. The signal leaves the outdoor unit and never arrives. The S3 wire is broken.",
    ],
  },
  "ms-swapped": {
    sig: "13z30uy",
    intro: "A new install that blows air, then quits with the lamp blinking.",
    steps: [
      LAMP_FAST,
      LED_SERIAL,
      SIGNAL_OUT,
      "At the head, red on S3, black on S2: minus 10 to minus 20. The signal is there, but upside down. Red to S3 should read plus.",
      "Compare the wire colors at both ends: S2 and S3 are swapped at the head. Power off before you move them: miswiring can damage the boards.",
    ],
  },
  "ms-no-comm": {
    sig: "1d2whok",
    intro: "It blew air for a few minutes, then quit. The head's lamp is blinking.",
    steps: [
      LAMP_FAST,
      LED_SERIAL,
      "DC volts at the outdoor terminal block, red on S3, black on S2: zero. The board has power and is flashing a code, but no signal leaves it. The manual's test, jumpering S2 to S3 outside, confirms it: the inverter board isn't talking.",
    ],
  },
  "ms-indoor-fuse": {
    sig: "10dq40t",
    intro: "The head is completely dead.",
    steps: [
      "The outdoor LED flashes 6 times: the serial error. The outdoor unit is fine and can't hear the head.",
      "At the head, S1 to S2: 241 volts. The head's power arrives.",
      "And the head's lamp is off: power at its terminals, but the board never comes alive. The first thing in its path is its fuse, and it's open.",
    ],
  },
  "ms-indoor-board": {
    sig: "4i4hfo",
    intro: "Nothing comes out of the head, and its lamp is blinking.",
    steps: [
      "The lamp blinks 4 times: the indoor board can't read its own memory.",
      "Outside, 6 flashes: the serial error. The head's board isn't talking either.",
      "DC volts at the head's fan plug, 300 V pin to ground: zero. The board has its power, and puts out nothing. Replace the indoor board.",
    ],
  },
  "ms-no-bus": {
    sig: "wduvfz",
    intro: "The head blows air but it's not cold, and the outdoor unit is quiet.",
    steps: [
      LAMP_LIT,
      LED_LIT,
      "At the head, S3 to S2: 10 to 20 volts, jumping. The boards are talking.",
      "The discharge line: 100\u00b0F, barely warmer than the 92\u00b0 day. The compressor hasn't run.",
      "DC volts across the bus capacitors: zero. It should be 260 to 370 volts. The inverter board has its power and makes no bus, so it can't drive the compressor. Replace the board.",
    ],
  },
  "ms-inverter-fuse": {
    sig: "ownltr",
    intro: "It blew air for a few minutes, then quit, and the head's lamp is blinking.",
    steps: [
      LAMP_FAST,
      "The outdoor board's LED is off. The board isn't powered.",
      "AC volts across the inverter board's fuse, one end to the other: 241. A whole fuse reads zero across it. This one is open. Find what shorted before you replace it.",
    ],
  },
  "ms-coil-therm": {
    sig: "1gm9n67",
    intro: "Nothing comes out of the head, and its lamp is blinking.",
    steps: [
      BLINK_2,
      LED_LIT,
      "DC volts across the room thermistor: 2.4. Right for a 79\u00b0 room. So it's the other one: unplug the coil thermistor and it reads OL.",
    ],
  },
  "ms-room-therm": {
    sig: "1gm9n65",
    intro: "Nothing comes out of the head, and its lamp is blinking.",
    steps: [
      BLINK_2,
      LED_LIT,
      "DC volts across the room thermistor: zero. At room temperature it should be about 2.5. Zero is a short: the room thermistor.",
    ],
  },
  "ms-ambient-therm": {
    sig: "69xndh",
    intro: "Air comes out of the head, but it isn't cold, and the lamp is blinking.",
    steps: [
      BLINK_6,
      LED_2,
      "DC volts across the ambient thermistor: 5. That's the board's full 5 volts: nothing at the far end. The ambient thermistor is open.",
    ],
  },
  "ms-discharge-therm": {
    sig: "1ovqpgf",
    intro: "Air comes out of the head, but it isn't cold, and the lamp is blinking.",
    steps: [
      BLINK_6,
      LED_2,
      "The ambient thermistor: 2.2 volts. That's about 86\u00b0F, today's temperature. Good.",
      "The discharge thermistor: 5 volts, the board's full supply. It's open.",
    ],
  },
  "ms-defrost-therm": {
    sig: "5r8et4",
    intro: "It's heating, barely, and the outdoor unit is caked in ice. It should have melted that off long ago.",
    steps: [
      "Outdoor air: 34\u00b0F. A day it has to defrost on.",
      "The defrost thermistor, power off and unplugged: about 30,000 ohms. That's what it reads at about 36\u00b0F. The coil it's clipped to is far below freezing, where it should read about 75,000. It reads warm, so the board never sees the cold and never defrosts.",
    ],
  },
  "ms-indoor-fan": {
    sig: "g2iz6j",
    intro: "Nothing comes out of the head, and its lamp is blinking.",
    steps: [
      "The lamp blinks 3 times: the indoor fan. The board ran it and never saw it turn.",
      LED_LIT,
      "The fan plug's speed signal: zero. The board has given up on the fan. The board itself is alive (it blinks its code and talks to the outdoor unit), so the motor is what failed.",
    ],
  },
  "ms-outdoor-fan": {
    sig: "1eut2wc",
    intro: "It cools for a while, then the air goes warm. When the compressor runs, the outdoor fan never turns.",
    steps: [
      "The outdoor LED flashes 3 times: it's cutting back, and stopping, on high pressure.",
      "The service port: 273 psig. That's not a suction pressure. It's stopped, and the pressures have evened out.",
      "The vapor line, 94\u00b0F.",
      "The liquid line, 101\u00b0F. With the fan not turning, the coil can't shed its heat, so the pressure climbs until the board stops it. The fan motor is seized.",
    ],
  },
  "ms-comp-winding": {
    sig: "1f00uh4",
    intro: "Air comes out, not cold, and the head's lamp is blinking.",
    steps: [
      BLINK_5,
      LED_1,
      "U to V: OL. A good compressor reads 1.6 to 2.2 ohms between each pair. A winding is open: the compressor is done.",
    ],
  },
  "ms-comp-locked": {
    sig: "1pljmt4",
    intro: "Air comes out, not cold, and the head's lamp is blinking.",
    steps: [
      BLINK_5,
      LED_1,
      "U to V: 1.9 ohms. The windings are good, and the board drives them (the bus is up, no other code). The compressor won't turn: it's locked.",
    ],
  },
  "ms-louver": {
    sig: "1v91civ",
    intro: "The air blows straight down the wall instead of out into the room.",
    steps: [
      "The liquid line: 102\u00b0F on an 86\u00b0 day. Normal.",
      "The discharge line: 154\u00b0F. Normal. The refrigerant side is fine.",
      "And the vane: it stays shut when it runs, so the air goes straight down. No code: the board can't tell. Replace the louver motor.",
    ],
  },
  "ms-valves": {
    sig: "pe2jb1",
    intro: "A brand-new install that has never cooled. Outside it starts for a minute, then stops.",
    steps: [
      "The outdoor LED flashes 11 times: closed valve. The board saw it in the compressor's current.",
      "The service port: 265 psig. A standing pressure, not a suction. Nothing is moving.",
      "Caps on, but both valve stems are still seated. They were never opened. Open both all the way, then cap them.",
    ],
  },
  "ms-leak": {
    sig: "aqyc6b",
    intro: "It runs, but the air is only a little cool.",
    steps: [
      STARVED_GAUGE("75", 92).replace("an 92", "a 92"),
      "The vapor line: 53\u00b0F. 53 minus 18: 35 degrees of superheat. The coil is starving.",
      "The liquid line: 113\u00b0F. Starved, and not stacking up liquid outside: it's short of refrigerant.",
      "Look at the flares: an oily, dusty film around the suction flare. That's the leak.",
    ],
  },
  "ms-lev-coil": {
    sig: "2wuwr5",
    intro: "It runs, but the air is only a little cool.",
    steps: [
      STARVED_GAUGE("75", 86),
      "The vapor line: 53\u00b0F. 35 degrees of superheat. Starving.",
      "The liquid line: 102\u00b0F. Cooler than the leak's: the charge is all there, and something is holding it back.",
      "The outdoor LED is lit steady. No code.",
      "The discharge line: 197\u00b0F. Hot, from running starved.",
      "The LEV coil, power off, plug off the board: red common to A reads OL. Each phase should be 37 to 54 ohms. The coil is open, so the valve never opens.",
    ],
  },
  "ms-lev-stuck": {
    sig: "1c5k6ii",
    intro: "It runs, but the air is only a little cool.",
    steps: [
      STARVED_GAUGE("74", 92).replace("an 92", "a 92"),
      "The vapor line: 52\u00b0F. 35 degrees of superheat. Starving.",
      "The liquid line: 110\u00b0F.",
      "The outdoor LED flashes once now and then: it's cutting back on current.",
      "The LEV coil, red common to A: 46 ohms. The coil is good. The charge is there, the coil is good, and it's starving: the valve itself is stuck shut.",
    ],
  },
  "ms-overcharge": {
    sig: "exw8pf",
    intro: "It cools, but it can't keep up, and the outdoor unit sounds strained.",
    steps: [
      "The service port: 124 psig, about 42\u00b0F saturation. High for suction.",
      "The vapor line: 44\u00b0F. 44 minus 42: almost no superheat. Liquid is getting close to the compressor.",
      "The liquid line: 103\u00b0F. High suction, no superheat, a full liquid line: too much refrigerant. Recover to the nameplate weight.",
    ],
  },
  "ms-rv-coil": {
    sig: "6opgda",
    intro: "It's set to heat and blowing cold air.",
    steps: [
      "The service port: 110 psig. In heat that port is the high side and should read 300 or more. 110 is a suction pressure: it's still cooling.",
      "The outdoor LED flashes 16 times: the reversing valve didn't shift.",
      "The reversing valve coil, power off, plug off the board: OL. The coil is open.",
    ],
  },
  "ms-rv-stuck": {
    sig: "zvz3q3",
    intro: "It's set to heat and blowing cold air.",
    steps: [
      "The service port: 110 psig. In heat that port should read 300 or more. It's still cooling.",
      "The outdoor LED flashes 16 times: the reversing valve didn't shift.",
      "The reversing valve coil: about 1,170 ohms. The coil is good and the board powers it. The valve itself won't move.",
    ],
  },
  "ms-filters": {
    sig: "5jfs1f",
    intro: "The air is cold, but there's hardly any of it.",
    steps: [
      "The service port: 95 psig, about 29\u00b0F saturation. Low.",
      "The vapor line: 37\u00b0F. About 8 degrees of superheat: normal. Low suction with normal superheat: not enough air over the coil.",
      "The liquid line: 109\u00b0F.",
      "Pull the front panel: the filters are matted with dust. Wash them.",
    ],
  },
  "ms-outdoor-coil": {
    sig: "17z8t0g",
    intro: "It cools, then goes warm, then cools again. Worse in the afternoon.",
    steps: [
      "The outdoor LED flashes 3 times: cutting back on high pressure.",
      "The service port: 207 psig. Not a suction pressure: it's stopped again, and the pressures are evening out.",
      "The vapor line: 81\u00b0F.",
      "The liquid line: 112\u00b0F. The fan runs, but the heat isn't getting out.",
      "Look at the outdoor coil: the fins are packed with dirt and lint. Clean it.",
    ],
  },
  "ms-drain": {
    sig: "10x8w16",
    intro: "Water is dripping out of the head. It's cooling fine.",
    steps: ["Pull the front panel: the pan is brimming and the drain line is plugged with slime. Clear the drain and the pan."],
  },
  "ms-remote": {
    sig: "13r085k",
    intro: "The head blows air, but it's not cold, and the outdoor unit is quiet.",
    steps: [
      LAMP_LIT,
      LED_LIT,
      "At the head, S3 to S2: 10 to 20 volts, jumping. The boards are talking.",
      "The discharge line: 100\u00b0F, barely warmer than the 92\u00b0 day. The compressor hasn't been asked to run.",
      "The bus: 332 volts DC. The inverter board is ready to go.",
      "So look at what's asking: the remote's screen says DRY. Nothing is broken. Set it to Cool and show them the modes.",
    ],
  },
};
