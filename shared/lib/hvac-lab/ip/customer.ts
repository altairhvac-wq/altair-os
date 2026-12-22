/**
 * Who calls about the IntelliPak, what they say, and what a good technician tells them afterward. The complaint never
 * names the part: it is what someone running the building sees (an alarm on the unit's touchscreen or their building
 * automation, a clammy building, an energy report). Call 1 is the owner's own call: the service manager sends the tech
 * back after a new sensor didn't clear the alarm. Text only until the owner approves the unit.
 *
 * Pure module.
 */
import { type IpDiagnosis, type IpFault, ipCallNumber } from "@/shared/lib/hvac-lab/ip/faults";
import type { Caller, Told } from "@/shared/lib/hvac-lab/kit";

export type IpSymptom = "alarm" | "alarms" | "clammy" | "energy";

/** What the building notices, from the unit as it is when the tech arrives (the checker holds each against that). */
export function ipSymptom(f: IpFault): IpSymptom {
  if (f.answer === "rhpxStuck") return "energy";
  if (f.answer === "board24") return "alarms";
  return f.day.outdoorRh > 85 ? "clammy" : "alarm";
}

export const IP_SAYS: Readonly<Record<IpSymptom, readonly string[]>> = {
  alarm: [
    "There's an alarm on the rooftop unit's touchscreen. It's still running and the building feels fine.",
    "Our building automation is showing an alarm on the big rooftop unit. Nobody's complaining, but it won't go away.",
  ],
  alarms: [
    "The rooftop unit's screen has two alarms on it now. It's running, but I don't like the look of it.",
    "Two alarms just came up on the rooftop unit. The building's comfortable, for now.",
  ],
  clammy: [
    "It feels clammy in the building this morning, and there's an alarm on the rooftop unit's screen.",
    "The offices feel damp and sticky, even though it's cool out. The rooftop unit has an alarm up.",
  ],
  energy: [
    "Our energy dashboard says the rooftop unit is running its compressors on a cool morning. No alarms that I can see.",
    "The building automation shows mechanical cooling running when it's only in the 60s outside, and the damper hardly open.",
  ],
};

export function ipComplaint(fault: IpFault): string {
  if (fault.id === "ip-your-call") return "The alarm on the rooftop unit's touchscreen is back. Same one as before the part went in.";
  const all = IP_SAYS[ipSymptom(fault)];
  return all[[...fault.id].reduce((h, ch) => h + ch.charCodeAt(0), 0) % all.length];
}

const NAMES = ["Dana", "Marcus", "Priya", "Glen", "Rosa", "Kent", "Alicia", "Ben", "Teresa", "Omar", "Holly", "Vince"] as const;
const PLACES = [
  "Medical office building, IntelliPak rooftop with a comparative enthalpy economizer",
  "Two-story office building, IntelliPak rooftop, VAV",
  "High school's main office wing, IntelliPak rooftop, VAV",
] as const;

export function ipCallerFor(fault: IpFault): Caller {
  const n = ipCallNumber(fault.id);
  const { day } = fault;
  if (fault.id === "ip-your-call") {
    return {
      name: "Your service manager",
      dispatch: "Dispatch, 9:10 AM: back to the IntelliPak from yesterday. The old Dwyer RHP outdoor humidity sensor was replaced with an RHPX set to 4-20 mA on OUT 1. FU3 and FU4 were found blown and replaced. The TD7 still shows the alarm.",
      lines: [
        `It's ${day.outdoorF} out. The customer called first thing.`,
        ipComplaint(fault),
        "The controller's light was solid green yesterday. Can you go back and find what we missed?",
      ],
    };
  }
  return {
    name: NAMES[n % NAMES.length],
    dispatch: `Dispatch, ${["7:20 AM", "8:45 AM", "10:15 AM", "1:30 PM"][n % 4]}: rooftop unit ${ipSymptom(fault) === "energy" ? "using too much energy" : "alarm"}. ${PLACES[(n * 7) % PLACES.length]}.`,
    lines: [`It's ${day.outdoorF} outside and ${day.insideF} in here.`, ipComplaint(fault), ...(n % 3 === 0 ? [] : ["Can someone look at it today?"])],
  };
}

/** One way to explain each repair to the building's manager: what was wrong, what was done, what comes next. */
export const IP_SAY: Readonly<Record<string, string>> = {
  "ip-your-call": "The new outdoor humidity sensor had one of its two wires on the wrong terminal, so the unit never got a reading from it and kept the alarm up. I moved the wire to the right terminal and checked that the unit reads the outside humidity now. The alarm has cleared. Call us if it comes back.",
  "ip-black-loose": "One of the two wires to the outdoor humidity sensor was never connected, so the unit couldn't read it. I connected it, checked the reading, and the alarm cleared.",
  "ip-swapped": "The two wires on the outdoor humidity sensor were reversed, so it couldn't send a reading. I put them on the right terminals and checked the reading. The alarm cleared.",
  "ip-blue-open": "A wire to the outdoor humidity sensor was broken, so the unit couldn't tell how damp it was outside and brought in wet air this morning. I repaired the wire and checked the reading. The building should dry out over the day; call us if it doesn't.",
  "ip-plug-pin": "A pin had pushed back out of a connector on the outdoor humidity sensor's wiring. I seated it, checked the reading, and the alarm cleared.",
  "ip-short": "The two wires to the outdoor humidity sensor had rubbed through and touched each other inside the conduit. I replaced the wires, protected them, and checked the reading. The alarm cleared.",
  "ip-sw3": "The new outdoor humidity sensor had one of its setup switches set for a different kind of signal. I set it right and checked the reading. The alarm cleared.",
  "ip-rhpx-dead": "The outdoor humidity sensor had failed. I replaced it and checked the reading, and the alarm cleared.",
  "ip-stuck": "The outdoor humidity sensor was reading 100% when it's actually about half that, so the unit thought it couldn't use outside air and ran its compressors instead. I replaced the sensor and checked it against my meter. That should bring the energy use back down.",
  "ip-ra": "The humidity sensor in the unit's return air had failed. I replaced it and checked the reading, and the alarm cleared.",
  "ip-ra-wire": "A wire to the return air humidity sensor was broken. I repaired it, checked the reading, and the alarm cleared.",
  "ip-board-24": "The control module that powers both humidity sensors had failed, so both alarms came up. I replaced it and checked both sensors. The alarms cleared.",
};

const NAMED: Readonly<Record<IpDiagnosis, RegExp>> = {
  blackOnVinMinus: /wire|terminal/, blackLoose: /wire|connect/, swapped: /wire|reversed|terminal/, blueOpen: /wire/, plugPin: /pin|connector/,
  loopShort: /wire/, voltageMode: /switch|setting|set/, rhpxDead: /sensor/, rhpxStuck: /sensor/, raSensor: /sensor/, raWire: /wire/, board24: /module|board/,
};
const DID = /replac|repair|moved|connected|seated|set it|put them|fix|cleaned/;
const NEXT = /check|call us|should|let us know/;
const SHOP = /\b(ma|milliamps?|vin[+-]?|out ?1|vdc|volts?|ohms?|llid|j[45]|6kf20|6xp100|rhpx|enthalpy|td7|symbio|dip)\b/gi;

export function ipReadBack(words: string, answer: IpDiagnosis): Told {
  const t = words.toLowerCase();
  return { named: NAMED[answer].test(t), did: DID.test(t), next: NEXT.test(t), shop: [...new Set((words.match(SHOP) ?? []).map((w) => w.toLowerCase()))] };
}

export const IP_THANKS_ASK = "The alarm's gone. What was it?";
export const IP_THANKS_DONE = "Thanks. I'll note it in the maintenance log.";
