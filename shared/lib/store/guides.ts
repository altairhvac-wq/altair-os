/**
 * The buying guides: one page per question people really search, each answering it with an order, a reason and a limit.
 *
 * Rules: original advice first and tools second; no prices, no "best" without saying best for whom; no claim that we
 * bench-tested anything; code and safety points kept to what is true across the United States, with "check your local
 * rules" where they differ. One guide per question, so two pages never compete for the same search.
 *
 * Pure data. The `picks` are slugs from the catalog; scripts/verify-tool-store.mjs checks them.
 */
export type GuideSection = {
  readonly title: string;
  readonly text: readonly string[];
  readonly list?: readonly string[];
  /** A small table: a heading row, then rows. */
  readonly table?: { readonly head: readonly string[]; readonly rows: readonly (readonly string[])[] };
};

export type ToolGuide = {
  readonly slug: string;
  /** The short name on the store's front page. */
  readonly short: string;
  readonly title: string;
  readonly metaTitle: string;
  readonly description: string;
  readonly intro: string;
  /** The answer, before anything else. */
  readonly answer: readonly string[];
  readonly picksTitle: string;
  readonly picks: readonly { readonly slug: string; readonly why: string }[];
  readonly sections: readonly GuideSection[];
  readonly questions: readonly { readonly q: string; readonly a: string }[];
  readonly next: readonly { readonly href: string; readonly label: string; readonly text: string }[];
};

export const TOOL_GUIDES: readonly ToolGuide[] = [
  {
    slug: "hvac-apprentice-tool-list",
    short: "Apprentice starter kit",
    title: "HVAC apprentice tool list: what to buy first, and what can wait",
    metaTitle: "HVAC Apprentice Tool List: Buy First, Buy Later",
    description: "The tools a new HVAC tech needs in the first month, what the shop usually supplies, and what can wait a year. With the reason for each one.",
    intro: "You don't need a full truck on day one. You need about eight things that leave your pocket every hour, and a clear idea of what to leave on the shelf.",
    answer: [
      "Buy a meter that reads capacitors and flame microamps, a voltage tester that finds 24 volts, a multi-bit driver with a Schrader bit, 1/4 and 5/16 in. nut drivers, a tubing cutter, a service wrench, your own lock, and a small bag.",
      "Wait on gauges, a vacuum pump and a recovery machine until you hold your EPA 608 card and know what your shop supplies.",
    ],
    picksTitle: "The first kit",
    picks: [
      { slug: "klein-cl320kit", why: "Covers volts, amps, capacitors, flame signal and temperature, with a voltage tester and a thermometer in the box." },
      { slug: "klein-32527", why: "Opens the panel and changes a valve core." },
      { slug: "klein-646m", why: "Holds the panel screw while you find the hole." },
      { slug: "klein-69140", why: "Turns your meter into a line temperature gauge." },
      { slug: "ridgid-150", why: "Square cuts, with a reamer and a spare wheel on board." },
      { slug: "yellow-jacket-60613", why: "Turns valve stems without ruining them." },
      { slug: "master-lock-410red", why: "Your lock, your key, your hands." },
      { slug: "klein-tradesman-tote", why: "Small, open and hard-bottomed." },
      { slug: "klein-11055", why: "Strips thermostat wire without nicking it." },
      { slug: "klein-60159", why: "On before the panel comes off." },
      { slug: "klein-56064", why: "Both hands in the cabinet, and you can still see." },
    ],
    sections: [
      {
        title: "Ask your shop before you buy anything big",
        text: ["Most shops supply the expensive shared tools and expect you to bring your own hand tools. Some give a tool allowance or take payments out of a check. Ask for the list in writing before your first day. It can save you from buying a second vacuum pump."],
        table: {
          head: ["Usually yours", "Usually the shop's", "Ask"],
          rows: [
            ["Meter and voltage tester", "Vacuum pump", "Gauges or probes"],
            ["Drivers, pliers, wrenches", "Recovery machine and cylinders", "Impact driver"],
            ["Tubing cutter and reamer", "Nitrogen rig and torch", "Combustion analyzer"],
            ["Bag, light, lock", "Refrigerant scale, leak detector", "Ladders"],
          ],
        },
      },
      {
        title: "The order that wastes the least money",
        text: ["Buy in the order the work reaches you."],
        list: [
          "Week one: meter, voltage tester, drivers, lock and bag. You will carry these on every ride-along.",
          "First three months: pliers that hold a fitting, a tubing cutter, a service wrench, a pipe clamp for your meter.",
          "After your EPA 608: gauges you can read superheat from, a micron gauge and core tools.",
          "When you run calls alone: a manometer. Airflow is behind more bad cooling calls than most new techs expect.",
          "When you sign off on gas heat: a combustion analyzer, and the training that goes with it.",
        ],
      },
      {
        title: "Three ways new techs waste money",
        text: [],
        list: [
          "Buying a cheap meter with no microfarads and no microamps, then buying the right one two months later.",
          "Buying a big bag. You fill it, then you carry it up a ladder.",
          "Buying a second battery system. Pick the one your crew already charges in the truck.",
        ],
      },
    ],
    questions: [
      { q: "Do I need gauges as an apprentice?", a: "Not in the first weeks. In the United States, anyone who opens a refrigerant circuit, or attaches gauges to one, needs an EPA 608 certification. There's a narrow exception for registered apprentices working right beside a certified tech. Study for it now and buy gauges when you have it." },
      { q: "Can I use a normal hardware-store multimeter?", a: "For volts and ohms, yes, if its safety rating suits the equipment. It usually can't read a flame sensor in DC microamps, and many can't read a capacitor, and those are two of the most common tests in the trade." },
      { q: "Do I need my own lockout kit?", a: "You need your own lock with your own key. Employers have to provide lockout devices and training where OSHA's rules apply, so ask for yours. The habit matters just as much in a house, where nobody will hand you one." },
    ],
    next: [
      { href: "/school", label: "HVAC School", text: "Free lessons in order, from heat and volts up." },
      { href: "/resources/epa-608-practice-test", label: "EPA 608 practice test", text: "Core and all three types, with the rule under each answer." },
    ],
  },
  {
    slug: "hvac-school-tool-list",
    short: "Tools for HVAC school",
    title: "HVAC school tool list: what to bring to class, and what to leave in the store",
    metaTitle: "HVAC School Tool List: What Students Need",
    description: "The tools an HVAC student needs for class, what the school usually keeps in the lab, and what to wait on until you have a job. With a reason for each.",
    intro: "Your school's own list comes first. If it doesn't have one, or the list is long and you're paying for it yourself, this is what earns its place in the first term.",
    answer: [
      "Buy safety glasses, a multimeter that reads capacitors, a voltage tester, a multi-bit driver, a wire stripper, and the textbook your class uses.",
      "Leave gauges, a vacuum pump and anything with a battery pack in the store until a job tells you what it supplies.",
    ],
    picksTitle: "The class kit",
    picks: [
      { slug: "klein-60159", why: "On in every lab, before any panel comes off." },
      { slug: "klein-mm420", why: "Volts, ohms, capacitors and temperature: the readings a first class practices." },
      { slug: "klein-ncvt3p", why: "A warning before you touch. It finds 24 volts as well as line voltage." },
      { slug: "klein-32527", why: "Opens the panel and changes a valve core." },
      { slug: "klein-11055", why: "Strips the control wire in every wiring lab." },
      { slug: "klein-et05", why: "Supply and return air, for very little." },
      { slug: "refrigeration-ac-technology-book", why: "If your program assigns it. Ask which edition first." },
    ],
    sections: [
      {
        title: "Ask the school three things first",
        text: ["Schools differ more than employers do. Before you spend anything, ask:"],
        list: [
          "Is there a required tool list, and is any of it included in tuition or sold as a kit?",
          "Which textbook does the class use, which edition, and can it be rented?",
          "Which tools stay in the lab? Gauges, pumps, recovery machines and torches usually do.",
        ],
      },
      {
        title: "A meter for class, or a meter for work?",
        text: [
          "A plain multimeter teaches volts, ohms and capacitors as well as anything. What it can't do is read amps without opening the circuit, and running amps is one of the first things you check on a real call.",
          "If money is tight and you have a year of school ahead, the plain meter is enough. If you start work in a few months, buy the clamp meter once.",
        ],
        table: {
          head: ["", "Klein MM420", "Klein CL320 kit"],
          rows: [
            ["Reads amps", "Through the leads, 10 A at most", "With the clamp, to 400 A"],
            ["Capacitors", "To 400 \u00b5F", "To 4,000 \u00b5F"],
            ["Flame signal", "Not listed on Klein's page", "To 200 microamps"],
            ["In the box", "Leads and a temperature probe", "A voltage tester and a thermometer too"],
          ],
        },
      },
      {
        title: "What to wait on",
        text: [],
        list: [
          "Gauges and anything that touches refrigerant. You need your EPA 608 card first, and the lab has sets.",
          "A vacuum pump, a recovery machine and a scale. Shops usually supply them.",
          "Cordless tools. Wait, and buy the battery brand your crew already charges.",
          "A big bag. You will fill it, and then you carry it.",
        ],
      },
    ],
    questions: [
      { q: "Do I need my own tools for HVAC school?", a: "It depends on the school. Some include a starter kit in tuition, some hand you a list, and some keep everything in the lab. Ask before the first day. Whatever the answer, own safety glasses and a meter: you learn a meter by using the same one every time." },
      { q: "Can I use the school's meter instead of buying one?", a: "In class, yes. But readings only become automatic with practice, and a meter at home lets you test batteries, cords and old capacitors on your own time. You can also practice what to measure next, free, in the HVAC Lab." },
      { q: "Should I buy the textbook new?", a: "Only if you have to. Ask which edition the class uses, then look at renting it or buying a used copy of that edition. If your class uses the publisher's online homework, that access is sold separately." },
    ],
    next: [
      { href: "/school", label: "HVAC School", text: "Free lessons, in the order a class teaches them." },
      { href: "/resources/epa-608-practice-test", label: "EPA 608 practice test", text: "Core and all three types, with the rule under each answer." },
    ],
  },
  {
    slug: "best-multimeter-for-hvac",
    short: "Choosing a meter",
    title: "How to choose a multimeter for HVAC work",
    metaTitle: "Best Multimeter for HVAC Techs: What It Must Read",
    description: "An HVAC meter needs capacitance, DC microamps and temperature on top of volts, ohms and amps. What each one is for, and three clamp meters compared.",
    intro: "Every meter reads volts. What makes one an HVAC meter is what else it reads, because our two favorite suspects, the capacitor and the flame sensor, need functions most household meters leave out.",
    answer: [
      "Get a true RMS clamp meter that reads microfarads, DC microamps and a type K thermocouple, rated CAT III 600 V or better. That covers almost every residential call.",
      "Pay for more only when your work asks for it: inrush for hard-starting compressors, phase rotation for three-phase rooftop units, and CAT IV where you work near the service entrance.",
    ],
    picksTitle: "Three that fit three different jobs",
    picks: [
      { slug: "klein-cl320kit", why: "For a first meter. Everything residential work needs, and nothing you'll have to grow into." },
      { slug: "fieldpiece-sc680", why: "For homes and rooftops both: inrush, DC amps in the clamp, and phase rotation." },
      { slug: "fluke-902-fc", why: "For commercial sites that ask for CAT IV and saved readings." },
    ],
    sections: [
      {
        title: "What each function is for",
        text: ["If you can say which call each of these solves, you know what to pay for."],
        table: {
          head: ["Reads", "Settles this question"],
          rows: [
            ["AC volts", "Is there power, and where does it stop?"],
            ["Ohms", "Is this coil, fuse or winding open? Power off only."],
            ["Clamp amps", "Is the load running, and is it working too hard?"],
            ["Microfarads", "Is the capacitor still near the number on its label?"],
            ["DC microamps", "Does the board see the flame?"],
            ["Temperature", "Is this air or pipe as cold or hot as it should be?"],
            ["Inrush amps", "Did the compressor try to start, and how hard?"],
            ["Phase rotation", "Will this three-phase motor turn the right way?"],
          ],
        },
      },
      {
        title: "The three side by side",
        text: ["From each maker's own specifications."],
        table: {
          head: ["", "Klein CL320", "Fieldpiece SC680", "Fluke 902 FC"],
          rows: [
            ["Clamp", "400 A AC", "600 A, AC and DC", "600 A AC"],
            ["Microamps", "To 200", "To 1,000", "To 200"],
            ["Capacitance", "To 4,000 \u00b5F", "To 10,000 \u00b5F", "To 1,000 \u00b5F"],
            ["Inrush", "No", "Yes", "No"],
            ["Phase rotation", "No", "Yes", "No"],
            ["Wireless", "No", "Yes", "Yes"],
            ["Safety", "CAT III 600 V", "CAT IV 600 V", "CAT IV 300 V"],
          ],
        },
      },
      {
        title: "Use it like your hands depend on it",
        text: ["They do. A meter with a dead battery and a circuit with no power give the same reading."],
        list: [
          "Test on a live source you trust, test the circuit, then test on the live source again.",
          "Look at the leads. Cracked insulation or a missing tip cover means new leads.",
          "The safety rating is the lowest one in your hand: a CAT IV meter with CAT II leads is a CAT II meter.",
          "Never measure ohms or capacitance on a live circuit, and discharge the capacitor first.",
        ],
      },
    ],
    questions: [
      { q: "Do I need true RMS?", a: "Yes, for modern equipment. Variable-speed drives and inverters make a lumpy waveform, and a meter without true RMS reads it wrong. All three meters here have it." },
      { q: "What is LoZ, and do I need it?", a: "LoZ is a low-impedance mode that ignores ghost voltage, the stray reading you get on a wire that runs beside a live one. It's handy on long control wiring. If your meter doesn't have it, put the circuit under load and measure again." },
      { q: "Clamp meter or regular multimeter?", a: "Clamp meter. You need amps on almost every call, and a clamp gets them without opening the circuit." },
    ],
    next: [
      { href: "/school/volts-amps-ohms", label: "Volts, amps and ohms", text: "The written lesson, with questions." },
      { href: "/hvac-lab", label: "HVAC Lab", text: "Practice with a meter on a live circuit that can't hurt you." },
    ],
  },
  {
    slug: "hvac-electrical-troubleshooting-tools",
    short: "Electrical troubleshooting",
    title: "Tools for HVAC electrical troubleshooting, in the order you use them",
    metaTitle: "HVAC Electrical Troubleshooting Tools, in Order",
    description: "The tools for finding an electrical fault on a furnace, AC or rooftop unit, in the order you use them: voltage tester, meter, lock, proving unit, drivers.",
    intro: "Electrical troubleshooting is one question asked over and over: is the power here? The tools below are in the order that question needs them.",
    answer: ["A voltage tester to warn you, a meter to measure, a lock so it stays off, a proving unit so you can believe the zero, and insulated drivers for the terminals. Five things, and the order matters more than the brand."],
    picksTitle: "In the order they come out",
    picks: [
      { slug: "klein-ncvt3p", why: "First, a warning: is anything in this cabinet live?" },
      { slug: "klein-cl320kit", why: "Then the measurement: follow the voltage until it stops." },
      { slug: "master-lock-1457e410ka", why: "Found it. Now make sure nobody turns it back on." },
      { slug: "fluke-prv240", why: "Prove the meter, prove the circuit, prove the meter." },
      { slug: "klein-33736ins", why: "Then your hands go in, with a backup." },
    ],
    sections: [
      {
        title: "The method, on one page",
        text: ["This works on a furnace, a heat pump and a 40-ton rooftop unit."],
        list: [
          "Read the diagram first and pick the load that isn't working.",
          "Measure at the load. Full voltage there and nothing happening means the load is bad.",
          "No voltage there? Move back toward the supply, one switch at a time. The switch with voltage on one side and not the other is open.",
          "Ask why it's open before you replace it. A limit switch that opened did its job.",
          "Lock it out, prove it dead, make the repair, then run it and measure again.",
        ],
      },
      {
        title: "Reading voltage across a switch",
        text: ["This one trips up almost everybody. Put your leads on both sides of a switch in a live circuit. A closed switch reads zero, because both sides are the same point. An open switch reads the full voltage. Zero across a switch is good news."],
      },
      {
        title: "What a zero does and doesn't mean",
        text: ["Zero volts can mean the circuit is dead. It can also mean a broken lead, a dead battery, the wrong setting, or two points that are both live and both the same. That's why you test hot to hot and then each hot to ground, and why the meter gets proved before and after."],
      },
    ],
    questions: [
      { q: "Is a non-contact tester enough to prove a circuit is dead?", a: "No. It can miss a shielded cable, a DC circuit or a dead battery of its own. Use it as a warning, and use a meter to prove it dead." },
      { q: "Can I troubleshoot with the power on?", a: "Measuring voltage means the power is on, so some live work can't be avoided. Do it with rated leads, the right protective gear, one hand where you can, and nothing on your wrists. Everything else, including every ohms reading and every repair, waits until it's locked out. Follow your employer's electrical safety rules." },
    ],
    next: [
      { href: "/hvac-lab?unit=furnace", label: "Try it on a furnace", text: "Hunt a fault with the same method in the HVAC Lab." },
      { href: "/school/read-any-schematic", label: "How to read any HVAC schematic", text: "The video lesson." },
    ],
  },
  {
    slug: "refrigerant-diagnostic-tools",
    short: "Refrigerant and vacuum",
    title: "Refrigeration tools: what you need to charge, evacuate and recover",
    metaTitle: "Essential Refrigeration Tools for HVAC Diagnostics",
    description: "The refrigeration tools for charging, evacuating and recovering, what each one measures, and what changed with R-454B and R-32.",
    intro: "Refrigerant work is three jobs that share a bag: find out what the system is doing, take the refrigerant out, and get the air and water out before it goes back in.",
    answer: [
      "To diagnose: digital gauges and a clamp on the pipe, so you can read superheat and subcooling.",
      "To open the system: a recovery machine, a scale and an EPA 608 card.",
      "To close it: a vacuum pump, a micron gauge and core tools. The micron gauge is the one people skip, and the one that proves the job.",
    ],
    picksTitle: "By job",
    picks: [
      { slug: "testo-550s", why: "Diagnose. Superheat and subcooling on the screen, clamps included." },
      { slug: "fieldpiece-mr45", why: "Recover. Handles the new A2L refrigerants and shuts itself off." },
      { slug: "fieldpiece-sr47", why: "Weigh it in and out, and never overfill a cylinder." },
      { slug: "fieldpiece-vp67", why: "Evacuate. Large ports, and oil you can change while it runs." },
      { slug: "fieldpiece-mg44", why: "Prove the vacuum, and see whether it holds." },
      { slug: "appion-mgavct", why: "Pull the cores so the pump can breathe." },
      { slug: "inficon-d-tek-3", why: "Find out why it was low." },
    ],
    sections: [
      {
        title: "Check your tools against the new refrigerants",
        text: [
          "New systems now use R-454B and R-32 in place of R-410A. Both are classed A2L, which means mildly flammable. The pressures are close to R-410A, so gauges with the right refrigerant list still work, but a pump, a recovery machine or a leak detector has to be rated for A2L by its maker.",
          "Look for the letters A2L in the manual, not just on a store page. Every pump, recovery machine and leak detector listed here is rated for it.",
        ],
      },
      {
        title: "Why a manifold can't tell you the vacuum",
        text: ["Air pressure at sea level is about 760,000 microns. A common target for a finished vacuum is 500. On a compound gauge, the last 1 in. of mercury on the dial covers everything from about 25,000 microns down. Only a micron gauge can see the part that matters."],
      },
      {
        title: "The standing test",
        text: ["The pump reaching a number isn't the finish line. Valve the pump off and watch the gauge."],
        table: {
          head: ["What it does", "What it usually means"],
          rows: [
            ["Holds nearly still", "Dry and tight"],
            ["Climbs, then levels off", "Moisture still boiling out. Keep pulling."],
            ["Keeps climbing", "A leak in the system or in your hoses. Find it."],
          ],
        },
      },
    ],
    questions: [
      { q: "Do I need a license to buy or use these?", a: "The tools, no. To handle refrigerant in the United States you need an EPA Section 608 certification, and most refrigerant is only sold to certified techs. States and cities may ask for a contractor or trade license on top." },
      { q: "Can I charge by pressure alone?", a: "No. The same pressure can be a low charge, a dirty coil or a cold day. Use superheat or subcooling against the target on the unit, or weigh the charge in." },
      { q: "Which number should I pull down to?", a: "The equipment maker's. 500 microns is a common target, and many ask for it, but the installation manual for that unit is the one that counts." },
    ],
    next: [
      { href: "/resources/superheat-subcooling-calculator", label: "Superheat and subcooling calculator", text: "From your gauge and clamp readings." },
      { href: "/school/superheat-subcooling", label: "Superheat and subcooling explained", text: "The video lesson." },
    ],
  },
  {
    slug: "commercial-hvac-tool-list",
    short: "Commercial tech's list",
    title: "Commercial HVAC tool list: what changes when you move to rooftops",
    metaTitle: "Commercial HVAC Technician Tool List",
    description: "Moving from residential to commercial HVAC? The tools that change: three-phase, higher safety ratings, static pressure, bigger pipe and controls.",
    intro: "Most of your residential bag still works on a roof. What changes is three-phase power, bigger pipe, more air, and a controller that has an opinion about everything.",
    answer: ["Add a meter that checks phase rotation, insulated drivers for control panels, a manometer for duct static, a wireless pipe clamp, and a real lockout kit. Change to a closed bag, because you'll be carrying it up a ladder in the rain."],
    picksTitle: "What to add",
    picks: [
      { slug: "fieldpiece-sc680", why: "Phase rotation, inrush and DC amps for drives and controls." },
      { slug: "master-lock-1457e410ka", why: "Other trades are in the building. Your lock is what stops them." },
      { slug: "fluke-prv240", why: "Prove your meter on the roof without going back to the panel." },
      { slug: "klein-33736ins", why: "Slim, rated drivers for crowded terminal strips." },
      { slug: "fieldpiece-sdmn6", why: "Duct static, filter and coil pressure drop." },
      { slug: "fieldpiece-jl3rh", why: "Wet bulb and enthalpy, for coils and economizers." },
      { slug: "fieldpiece-jl3pc", why: "Line temperatures on circuits you can't stand next to." },
      { slug: "veto-tech-mct", why: "Zips shut, and stands in water." },
    ],
    sections: [
      {
        title: "Three-phase in one paragraph",
        text: ["Three hot legs, and the order they arrive in decides which way a motor turns. Swap any two and a fan runs backward or a scroll compressor runs loud and pumps nothing. Lose one and a motor overheats fast. So on a three-phase unit you check all three legs to each other, all three to ground, and the rotation, before you blame anything else."],
      },
      {
        title: "What to leave in the truck",
        text: [],
        list: [
          "The combustion analyzer, until the call is gas heat.",
          "The recovery machine, until you know you're opening the system. It's 22 lb.",
          "The laptop, until the unit's own screen has told you what it knows. Read the alarm history first.",
        ],
      },
      {
        title: "Things a commercial site may ask you for",
        text: ["Sites differ, so ask when the call is booked: a lockout procedure to sign, arc-flash gear and a permit for live work, fall protection near the roof edge, a hot work permit for brazing, and somebody to turn off the smoke detectors before you do."],
      },
    ],
    questions: [
      { q: "Do I need a CAT IV meter for rooftop units?", a: "CAT III 600 V covers most distribution panels and hard-wired equipment on 480 volts and below. CAT IV is for work at the service entrance and outdoor service conductors. Many commercial employers ask for CAT IV anyway, so check." },
      { q: "Do I need a laptop?", a: "For building automation work, yes. For service on packaged units, often not: many controllers have their own screen or a phone app. Ask which brands your company maintains." },
    ],
    next: [
      { href: "/hvac-lab?unit=rt", label: "Work a 40-ton rooftop unit", text: "Three-phase, a fan drive and an alarm history, in the HVAC Lab." },
      { href: "/school/inside-40-ton-rtu", label: "Inside a 40-ton rooftop unit", text: "The video lesson." },
    ],
  },
  {
    slug: "hvac-training-lab-equipment",
    short: "For schools and training labs",
    title: "HVAC training lab equipment: a tool list for a class",
    metaTitle: "HVAC Training Lab Equipment: Tool List for Schools",
    description: "A tool list for HVAC classes and training labs: what each student needs, what a pair can share, and what one per room will do, matched to free lab exercises.",
    intro: "Class budgets run out on duplicates. This list splits tools by how many you need, and matches each group to exercises your students can do first in the free HVAC Lab, before anyone touches a live unit.",
    answer: ["Every student: drivers, a voltage tester and a lock. Every pair: a meter and a pipe clamp. Every four: gauges and a manometer. One per room: the vacuum pump, recovery machine and scale. Buy depth in meters before you buy a second of anything big."],
    picksTitle: "What to buy, by how many",
    picks: [
      { slug: "klein-32527", why: "One per student." },
      { slug: "klein-ncvt3p", why: "One per student. They'll test it on a known live source before every exercise." },
      { slug: "master-lock-1457e410ka", why: "A lock for every student, so split kits or add single padlocks." },
      { slug: "klein-cl320kit", why: "One per pair: one student measures while the other reads the diagram out loud." },
      { slug: "klein-69140", why: "One per pair." },
      { slug: "testo-550s", why: "One per four students." },
      { slug: "fieldpiece-sdmn6", why: "One per four students." },
      { slug: "fluke-prv240", why: "One per room, on the bench." },
      { slug: "fieldpiece-vp67", why: "One per room." },
      { slug: "fieldpiece-mr45", why: "One per room, for certified instructors and students under them." },
    ],
    sections: [
      {
        title: "Screen first, bench second",
        text: ["Students break fewer things, and get fewer shocks, when the first twenty mistakes happen on a screen. A pattern that works in one class period:"],
        list: [
          "Ten minutes: everyone works the same call in the HVAC Lab on a phone or a laptop.",
          "Five minutes: compare paths. Who used the fewest readings, and why?",
          "The rest: the same fault on the bench unit, with a real meter and a real lock.",
        ],
      },
      {
        title: "Matching exercises",
        text: ["All free, with no student accounts."],
        table: {
          head: ["Skill", "In the HVAC Lab", "Tool on the bench"],
          rows: [
            ["Follow 24 volts", "Gas furnace", "Clamp meter"],
            ["Capacitor and contactor", "Air conditioner", "Clamp meter, lock"],
            ["Superheat and subcooling", "Air conditioner, walk-in", "Gauges, pipe clamp"],
            ["Pressure switch and draft", "Gas furnace, gas pack", "Manometer"],
            ["Three-phase and drives", "Rooftop unit, air handler", "Clamp meter with phase rotation"],
            ["Lockout and proof", "Any unit, before the repair", "Lock, tag, proving unit"],
          ],
        },
      },
      {
        title: "Class sheets",
        text: ["The Lab can hand a class the same set of calls and give each student a result page to turn in. Class sheets never show links to this store, so nothing is being sold to your students."],
      },
    ],
    questions: [
      { q: "Does the HVAC Lab replace hands-on training?", a: "No. It teaches the thinking: what to measure next and what the number means. Brazing, flaring, wiring and working safely around real voltage have to be learned on real equipment with an instructor." },
      { q: "Is this list tied to an accreditation standard?", a: "No. It's our suggestion for a general HVAC class. If your program follows an accreditor or a state standard, use its equipment list first." },
      { q: "Do you offer school pricing?", a: "We don't sell the tools, so no. Several makers and distributors have education programs, so ask them before you buy a classroom set at the retail price." },
    ],
    next: [
      { href: "/hvac-lab", label: "HVAC Lab", text: "Open it on the classroom screen. Free, no accounts." },
      { href: "/school", label: "HVAC School", text: "The lessons that go with each exercise." },
    ],
  },
  {
    slug: "furnace-troubleshooting-tools",
    short: "Furnace troubleshooting",
    title: "Furnace troubleshooting tools, in the order the furnace runs",
    metaTitle: "Furnace Troubleshooting Tools, Step by Step",
    description: "The tools for a no-heat call, lined up with the furnace's own sequence: call for heat, inducer, pressure switch, igniter, gas, flame and blower.",
    intro: "A gas furnace does the same things in the same order every time. Find the last step it finished, and you know which tool comes out next.",
    answer: ["A meter that reads voltage and flame signal in microamps, a manometer for the pressure switch and the gas, and your own lock. A combustion analyzer proves the burners are right once it runs."],
    picksTitle: "What a no-heat call takes",
    picks: [
      { slug: "klein-cl320kit", why: "Volts through the safety string, ohms on the igniter, capacitance, and the flame signal in microamps." },
      { slug: "uei-em720", why: "Draft at the pressure switch and gas pressure at the valve, read finely enough to set it." },
      { slug: "klein-646m", why: "Burner doors and control panels, without dropping the screw into the blower." },
      { slug: "klein-56064", why: "Furnaces live in closets and attics. Keep both hands free." },
      { slug: "fieldpiece-cat85", why: "Oxygen, carbon monoxide and stack temperature after the repair." },
      { slug: "master-lock-410red", why: "Your own lock before your hands go near the blower." },
    ],
    sections: [
      {
        title: "Follow the sequence",
        text: ["Exact order and timing vary by control board, so read the diagram on the door. A common induced draft furnace with a hot surface igniter runs like this."],
        table: {
          head: ["The furnace should", "Check with", "What you are looking for"],
          rows: [
            ["Get a call for heat", "Meter", "24 volts from W to C at the board"],
            ["Start the inducer", "Meter", "Voltage at the inducer motor"],
            ["Close the pressure switch", "Manometer and meter", "Draft past the switch's rating, and the switch passing voltage"],
            ["Glow or spark", "Meter", "Voltage to the igniter, and an igniter that is not open"],
            ["Open the gas valve", "Meter and manometer", "Voltage at the valve and pressure inside the plate's limits"],
            ["Prove flame", "Meter in microamps", "A steady flame signal at or above the maker's minimum"],
            ["Start the blower", "Meter", "Voltage to the blower and a capacitor in tolerance, where there is one"],
          ],
        },
      },
      {
        title: "Read the code, then check it",
        text: ["The blinking light on the board names what the board saw, not what broke. A pressure switch code can be a blocked vent, a cracked hose, a full condensate trap or a weak inducer. Measure before you order the switch."],
      },
      {
        title: "Lines you do not cross",
        text: ["If you smell gas, leave, keep switches alone, and call the gas company from outside. Never jumper a safety and leave it that way. Set gas pressure only from the furnace's rating plate and manual, and follow your state's rules on who may work on gas."],
      },
    ],
    questions: [
      { q: "What is the first thing to check when a furnace will not heat?", a: "That it has power and a call for heat: the switch, the breaker, the door switch, then 24 volts from W to C. Many calls end at a dirty filter, a tripped switch or a thermostat setting." },
      { q: "Do I need a combustion analyzer to fix a no-heat?", a: "Not to find most electrical faults. You do need one to know the furnace is burning cleanly after work on the burners, gas pressure or venting." },
    ],
    next: [
      { href: "/hvac-lab?unit=furnace", label: "Work a no-heat call", text: "Run the sequence on a furnace in the HVAC Lab." },
      { href: "/school/furnace-sequence", label: "The furnace sequence", text: "The lesson on what happens, step by step." },
    ],
  },
  {
    slug: "hvac-vacuum-pump-buying-guide",
    short: "Buying a vacuum pump",
    title: "How to choose an HVAC vacuum pump, and what matters more than CFM",
    metaTitle: "HVAC Vacuum Pump Buying Guide",
    description: "Pump size, ultimate vacuum, cordless or corded, oil and A2L ratings, and why core tools and a micron gauge matter more than a bigger number.",
    intro: "A vacuum pump is bought on its CFM number. The job is decided by the hoses, the valve cores, the oil and the gauge.",
    answer: ["For homes and light commercial, a two-stage pump around 5 or 6 CFM does the work. Spend next on a core removal tool, large vacuum hoses and a micron gauge. Ask your shop first, because many supply the pump."],
    picksTitle: "The pump and what makes it work",
    picks: [
      { slug: "milwaukee-2941-21", why: "Cordless, 5 CFM, 19 lb bare. No cord to run up a roof, and a spare battery for big systems." },
      { slug: "fieldpiece-vp67", why: "Corded, 6 CFM, with large ports and oil you can change while it runs." },
      { slug: "appion-mgavct", why: "Takes the valve cores out, which opens the narrowest point in the system." },
      { slug: "fieldpiece-mg44", why: "Reads microns over wireless, so you can watch from the pump." },
      { slug: "yellow-jacket-69086", why: "A handheld micron gauge with no app, if you want it simple." },
    ],
    sections: [
      {
        title: "What to compare",
        text: ["Four things separate one pump from another once the size fits the work."],
        list: [
          "Two stage: it pulls deeper than a single stage and copes better with moisture.",
          "Ultimate vacuum: the maker's best case at the pump, never what you will see at the far end of a system.",
          "Power: cordless saves setting up a cord, and costs a battery you must keep charged.",
          "A2L: use a pump its maker rates for the refrigerants you handle.",
        ],
      },
      {
        title: "Why a bigger pump can be no faster",
        text: ["A small hose, a valve core and a manifold in the path all choke the flow. Pull both cores, use short hoses with a large inside diameter, and connect to the pump without going through the manifold. Those steps usually save more time than a larger pump."],
      },
      {
        title: "Prove it, do not time it",
        text: ["Pull to the level the equipment maker asks for, often 500 microns or lower, then close the valve to the pump and watch. A reading that climbs and levels off points to moisture. One that keeps climbing points to a leak. Change the oil when it is cloudy, and after a wet system."],
      },
    ],
    questions: [
      { q: "How many CFM do I need for residential HVAC?", a: "Around 5 or 6 covers residential and light commercial systems in most shops. Large commercial equipment is where a bigger pump with large hoses earns its weight." },
      { q: "Can a vacuum pump remove refrigerant?", a: "No. Recover the refrigerant first with a recovery machine. A vacuum pump is for air and moisture, and venting refrigerant is against the law." },
    ],
    next: [
      { href: "/resources/epa-608-practice-test", label: "EPA 608 practice test", text: "You need the card before you open a system." },
      { href: "/hvac-lab", label: "Practice on a system", text: "Work calls on real layouts in the HVAC Lab." },
    ],
  },
  {
    slug: "what-tools-should-an-employer-provide",
    short: "What your shop supplies",
    title: "What tools should an HVAC employer provide?",
    metaTitle: "What Tools Should an HVAC Employer Provide?",
    description: "What HVAC shops usually supply, what techs usually buy, and the rules that do apply to safety gear and pay. What to ask before you spend.",
    intro: "There is no single rule for hand tools. There are rules for safety gear and for your pay, and there is what most shops do. Ask before you buy.",
    answer: ["Most shops supply the big shared tools: recovery machine, vacuum pump, scale, torch, nitrogen and ladders. Techs usually buy their own hand tools and often their meter. Federal safety rules make the employer pay for most required protective equipment."],
    picksTitle: "Big tools to ask about before buying",
    picks: [
      { slug: "fieldpiece-mr45", why: "Recovery machines are usually the shop's, and often stay on the truck." },
      { slug: "fieldpiece-vp67", why: "A pump is a shared tool in many shops." },
      { slug: "fieldpiece-sr47", why: "The scale travels with the recovery gear." },
      { slug: "western-vn-500", why: "Nitrogen, its regulator and the cylinder are normally supplied." },
      { slug: "inficon-d-tek-3", why: "A good leak detector is often one per truck." },
    ],
    sections: [
      {
        title: "The usual split",
        text: ["Shops differ, so treat this as a place to start the conversation."],
        table: {
          head: ["Usually the shop's", "Usually yours", "Ask"],
          rows: [
            ["Recovery machine and tanks", "Screwdrivers, nut drivers, pliers", "Meter"],
            ["Vacuum pump and scale", "Wrenches and wire tools", "Gauges or probes"],
            ["Nitrogen, torch and ladders", "Flashlight and tool bag", "Drill and impact driver"],
          ],
        },
      },
      {
        title: "Safety gear",
        text: ["Under federal OSHA rules, employers must pay for most protective equipment they require, such as eye protection, gloves for a hazard and fall protection. There are exceptions, including ordinary safety-toe boots and ordinary prescription safety glasses that you may wear off the job, and everyday or weather clothing."],
      },
      {
        title: "Tools and your pay",
        text: ["Under federal wage law, what you are made to spend on tools for the job cannot push your pay below minimum wage or cut into required overtime. Some states go further. California's wage orders say the employer provides the tools a job requires. Someone earning at least twice the minimum wage can be left to supply the hand tools customary to the trade, and some orders treat registered apprentices differently. Check the rule where you work."],
      },
    ],
    questions: [
      { q: "What should I ask before taking an HVAC job?", a: "Ask for the written tool list, which tools the truck carries, whether there is a tool allowance or account, who replaces broken or stolen tools, and what comes out of your pay." },
      { q: "Does an apprentice need their own gauges?", a: "Usually not at the start. Gauges go on a system only with EPA 608 certification, apart from a narrow rule for registered apprentices working closely with a certified tech." },
    ],
    next: [
      { href: "/school", label: "Free HVAC School", text: "Learn the work while you build the bag." },
      { href: "/resources/epa-608-practice-test", label: "EPA 608 practice test", text: "Core and all three types." },
    ],
  },
];

export const guideBySlug = (slug: string): ToolGuide | undefined => TOOL_GUIDES.find((g) => g.slug === slug);
export const guidesWith = (toolSlug: string): readonly ToolGuide[] => TOOL_GUIDES.filter((g) => g.picks.some((p) => p.slug === toolSlug));
