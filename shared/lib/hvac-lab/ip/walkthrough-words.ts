import type { WalkWords } from "@/shared/lib/hvac-lab/walkthrough-words";

/**
 * "Watch troubleshooting" for the IntelliPak controls bench: one entry per call, one line per step the planner takes
 * (walkthrough.ts with the kit's routine). Text only until the owner approves the unit. `sig` is the plan these words
 * were written against; the IntelliPak checker fails when the plan changes.
 *
 * The facts: Trane wiring diagram 12134373 (the loops, J4 and J5, plug 6XP100), Dwyer's RHPX guide (VIN+ and OUT 1 for
 * 4-20 mA, switch 3), and the TD7's alarm text the owner saw on his own call.
 */

export const IP_WALK_WORDS: Readonly<Record<string, WalkWords>> = {
  "ip-your-call": {
    sig: "1ps6i5e",
    intro: "Back to yesterday's IntelliPak. New outdoor sensor, new fuses, and the same alarm. Start from what the controller sees.",
    steps: [
      "Outdoor Air Humidity Source Failure. The controller says it gets no usable signal from the outdoor sensor.",
      "Dashes for Outdoor Air Relative Humidity Local, and the return reads fine. The economizer fell back to dry bulb, so the building is comfortable. Only the outdoor loop is out.",
      "At the RHPX, OUT 1 to common reads about 22 volts. A working loop drops nearly all its volts across the sensor, so OUT 1 should sit at a few volts. Nothing is pulling current out of OUT 1.",
      "Half a volt at J4-1. Across the board's 250 ohm input that's 2 milliamps. Anything under 4 is a dead sensor to the controller.",
      "There it is: the black is on VIN-, and OUT 1 is empty. In 4-20 mA mode the RHPX is two wires, VIN+ and OUT 1. VIN- is only for the voltage-output wiring.",
    ],
  },
  "ip-black-loose": {
    sig: "1hsdpz",
    intro: "An alarm on the rooftop unit's screen. Start at the TD7.",
    steps: [
      "Outdoor Air Humidity Source Failure: no usable signal from the outdoor sensor.",
      "Dashes for the outdoor humidity, the return reading fine. Just the outdoor loop.",
      "OUT 1 sits at about 22 volts to common. It should be a few volts in a working loop. No current is leaving the sensor.",
      "Zero at J4-1: nothing is coming back to the input at all.",
      "Zero on the sensor's side of plug pin 1 too. So the black is dead all the way from the plug, and OUT 1 is high. They should be the same wire.",
      "The black never made it to OUT 1. It's folded back in the box with its end stripped. Land it and the loop closes.",
    ],
  },
  "ip-swapped": {
    sig: "vvp1hm",
    intro: "An alarm on the rooftop unit's screen. Start at the TD7.",
    steps: [
      "Outdoor Air Humidity Source Failure.",
      "Dashes outside, the return fine. The outdoor loop.",
      "OUT 1 reads the full 24 volts to common. That's the supply voltage, on the terminal that should be the low side of the sensor.",
      "Black on VIN+, blue on OUT 1. The wires are reversed. A loop-powered sensor only passes current one way, so swap them back.",
    ],
  },
  "ip-blue-open": {
    sig: "zfhg3z",
    intro: "Foggy morning. The building feels clammy and there's an alarm on the unit.",
    steps: [
      "Outdoor Air Humidity Source Failure.",
      "No outdoor humidity, so the controller fell back to dry bulb. It's 63 out, cool enough to say economize, so the damper is wide open and pulling in fog. That's the clammy building.",
      "OUT 1 reads zero to common. No current and no voltage on the sensor's low side.",
      "Zero across VIN+ and OUT 1, too. The sensor isn't getting its 24 volts at all. Follow the blue back toward the plug: 508B is open between them.",
    ],
  },
  "ip-plug-pin": {
    sig: "157acnb",
    intro: "An alarm on the rooftop unit's screen. Start at the TD7.",
    steps: [
      "Outdoor Air Humidity Source Failure.",
      "Dashes outside, the return fine. The outdoor loop.",
      "OUT 1 at about 22 volts to common: the sensor has its supply, but nothing is drawing current out of it.",
      "Zero at J4-1. So somewhere between OUT 1 and the board, the black is open. Split it in half at the plug.",
      "The sensor's side of pin 1 reads 22 volts. The board's side read zero. The break is right there, in the plug.",
      "Pin 1 has pushed back out of its cavity. Seat it until it locks.",
    ],
  },
  "ip-short": {
    sig: "zlcz9e",
    intro: "An alarm on the rooftop unit's screen. Start at the TD7.",
    steps: [
      "Outdoor Air Humidity Source Failure.",
      "Dashes outside, the return fine. The outdoor loop.",
      "OUT 1 at about 22 volts, nearly the same as the supply.",
      "And 22 volts at J4-1. Across a 250 ohm input that's almost 90 milliamps. The input sees the whole supply: the two wires are touching before the sensor. High is just as out of range as low.",
      "Where the cable leaves the conduit, the jacket is rubbed through and both wires show copper.",
    ],
  },
  "ip-sw3": {
    sig: "hhnl37",
    intro: "A new outdoor sensor went in, and the alarm came right back.",
    steps: [
      "Outdoor Air Humidity Source Failure.",
      "Dashes outside, the return fine. The outdoor loop.",
      "OUT 1 reads zero to common: no current in the loop.",
      "But VIN+ to OUT 1 reads 24 volts. The supply reaches the sensor, the wires are whole, and it still won't pass current.",
      "Switch 3 is ON. That makes the RHPX a voltage-output sensor that needs VIN- for its common. Off is 4-20 mA. Check the switches before you condemn a new sensor.",
    ],
  },
  "ip-rhpx-dead": {
    sig: "db9z15",
    intro: "An alarm on the rooftop unit's screen. Start at the TD7.",
    steps: [
      "Outdoor Air Humidity Source Failure.",
      "Dashes outside, the return fine. The outdoor loop.",
      "OUT 1 at zero: no current.",
      "24 volts across VIN+ and OUT 1. The sensor has its supply and its return path.",
      "And the switches are set right for 4-20 mA. Supply, wiring and setup are all proven. The sensor itself isn't passing current.",
    ],
  },
  "ip-stuck": {
    sig: "rgo7il",
    intro: "No alarm, but the compressors are running on a cool morning. Compare what the controller thinks to the air.",
    steps: [
      "The TD7 says 100% outside, and the damper sits at its minimum. With the outdoor air that wet, comparative enthalpy says outside air holds more heat than the return, so it cools with compressors.",
      "Your hygrometer says 50%. The sensor is reading wrong, not failing. 20 mA is in range, so no alarm.",
      "5 volts at J4-1 is 20 milliamps: full scale. The sensor is sending 100%. Replace it, and compare a sensor to a meter, not just to its range.",
    ],
  },
  "ip-ra": {
    sig: "1o47o78",
    intro: "An alarm on the rooftop unit's screen. Start at the TD7.",
    steps: [
      "Return Air Humidity Source Failure. This time it's the return sensor.",
      "The outdoor reads fine and the return shows dashes. Without the return humidity it can't compare, so it uses the outdoor enthalpy alone.",
      "24 volts across the return sensor's terminals. Supply there, both wires whole, no current. The sensor.",
    ],
  },
  "ip-ra-wire": {
    sig: "10yr03e",
    intro: "An alarm on the rooftop unit's screen. Start at the TD7.",
    steps: [
      "Return Air Humidity Source Failure.",
      "Outdoor fine, return dashes. The return loop.",
      "Zero across the return sensor's terminals: one of its two wires is open. Here it's the black, 511, between the sensor and J4-3.",
    ],
  },
  "ip-board-24": {
    sig: "1l34zys",
    intro: "Two alarms on the rooftop unit's screen.",
    steps: [
      "Outdoor and return humidity both failed at once. Two sensors don't usually die together. Look at what they share.",
      "Dashes for both. Dry bulb is running the economizer.",
      "Zero at J5-2: the 24 volts both sensors run on isn't leaving the board. Their shared supply is the fault, not the sensors.",
    ],
  },
};
