import type { Verdict } from "./verdicts";

/**
 * "Buy it if, skip it if" for the everyday bag (catalog-bag.ts). Same rules as verdicts.ts: `skip` is a real reason to
 * keep your money, nothing here that the tool's own entry doesn't back up, no prices, and no claim that we tested it.
 *
 * Pure data.
 */
export const BAG_VERDICTS: Readonly<Record<string, Verdict>> = {
  "husky-246340100": {
    buy: "You're starting out and want fixed screwdrivers beside your multi-bit driver.",
    skip: "You need insulated drivers, or you don't shop at The Home Depot. It's sold nowhere else.",
    instead: [{ slug: "klein-85076", text: "Seven drivers with cushioned handles, and Klein's page names every tip type in the set." }],
  },
  "klein-85076": {
    buy: "You want full-size fixed drivers for every day, with cushioned handles.",
    skip: "Your 11-in-1 already turns every screw you meet. Seven more drivers is weight.",
    instead: [{ slug: "husky-246340100", text: "Ten drivers for less, replaced free if one fails, sold at The Home Depot only." }],
  },
  "klein-612-4": {
    buy: "You wire thermostats or land wires on control boards.",
    skip: "You work on live terminals. This one is not insulated.",
    instead: [{ slug: "klein-33736ins", text: "A six-piece set insulated to 1,000 V." }],
  },
  "milwaukee-48-32-4537": {
    buy: "Your bits live loose in the bottom of your bag.",
    skip: "Your bits already ride in a case you like. It comes with no bits of its own.",
  },
  "klein-33800": {
    buy: "You own an impact driver and no impact-rated bits.",
    skip: "You only want the two nut drivers. Buy those alone.",
    instead: [{ slug: "klein-646m", text: "Two hand nut drivers in the same 1/4 and 5/16 in. sizes." }],
  },
  "klein-ktsb14": {
    buy: "You add holes to cabinets or boxes for wire and tubing.",
    skip: "You only own an impact driver. Its 3/8 in. hex shank needs a drill chuck.",
  },
  "crescent-ac2610vs": {
    buy: "You don't own two adjustable wrenches yet.",
    skip: "You tighten flare nuts to a torque value. That takes a torque wrench, not these.",
  },
  "gearwrench-81901": {
    buy: "You change motors, pulleys and bearings and want every inch size up to 1 in.",
    skip: "You do residential service. Two adjustable wrenches cover most of it.",
    instead: [
      { slug: "milwaukee-48-22-9411", text: "Eleven sizes up to 7/8 in., and about 2 lb lighter." },
      { slug: "crescent-ac2610vs", text: "Two adjustable wrenches for the odd nut." },
    ],
  },
  "milwaukee-48-22-9411": {
    buy: "You want inch wrenches on the truck and rarely see a bolt over 7/8 in.",
    skip: "You work on larger commercial equipment. It stops at 7/8 in.",
    instead: [{ slug: "gearwrench-81901", text: "Fifteen sizes up to 1 in., on a rack." }],
  },
  "klein-d203-8": {
    buy: "You work inside control boxes. Everyone does.",
    skip: "You need insulated pliers for live work. These are not.",
  },
  "klein-d228-8": {
    buy: "You cut wire and cable ties every day.",
    skip: "The cutter on your wire stripper already does all the cutting you do.",
    instead: [{ slug: "klein-11055", text: "Strips and cuts copper wire in one tool." }],
  },
  "klein-d213-9ne": {
    buy: "You splice line-voltage wiring or cut heavier wire.",
    skip: "You do low-voltage work only. Needle nose pliers and a stripper cover it.",
    instead: [{ slug: "klein-d203-8", text: "About half the weight, with a slim nose and a cutter." }],
  },
  "klein-1005": {
    buy: "You replace burnt connectors on contactors and capacitors.",
    skip: "You want one tool that strips and crimps. This one doesn't strip.",
  },
  "milwaukee-48-22-1502": {
    buy: "You don't carry a folding utility knife yet.",
    skip: "The knife in your pocket already holds spare blades.",
  },
  "yellow-jacket-19306": {
    buy: "You replace leaking valve cores on ports that are already empty.",
    skip: "You want to change a core without recovering the charge. That takes a core removal tool with a seal.",
    instead: [{ slug: "klein-32527", text: "Has a valve core bit, but carries no spare cores." }],
  },
  "stanley-33-425": {
    buy: "You don't own a 25 ft tape. You'll need one on your first install.",
    skip: "You measure long spans alone. Its 7 ft standout will fold on you.",
  },
  "milwaukee-48-22-3100": {
    buy: "You don't have a marker in your pocket right now.",
    skip: "You already carry a marker that writes on dirty metal.",
  },
  "coast-g20": {
    buy: "You want a simple pocket light that takes AAA batteries.",
    skip: "You don't want to buy batteries. It only recharges if you add Coast's battery.",
    instead: [{ slug: "streamlight-66133", text: "Recharges by USB, with a high and a low setting." }],
  },
  "streamlight-66133": {
    buy: "You use a penlight all day and want to stop buying batteries.",
    skip: "Your light sits in the bag for weeks. A rechargeable is dead when you finally need it.",
    instead: [{ slug: "coast-g20", text: "Takes two AAA batteries and runs 11 hours, with one mode." }],
  },
  "southwire-2588sw0002": {
    buy: "You run a vacuum pump or recovery machine away from an outlet.",
    skip: "Your shop's truck already carries a 12 gauge cord.",
  },
  "3m-super-33-plus": {
    buy: "You cover electrical connections, indoors or on a roof.",
    skip: "You only bundle or label wires. Any vinyl tape does that.",
  },
  "klein-1803-60": {
    buy: "You climb ladders to roofs and carry tools up in one hand today.",
    skip: "Your roofs have stairs, a hatch or a lift. It will stay in the truck.",
  },
  "klein-5109s": {
    buy: "You hoist tools to roofs on a rope.",
    skip: "You reach your roofs by stairs or a hatch. A bag with a zipper does the job.",
    instead: [{ slug: "veto-tech-mct", text: "Zips shut, so nothing falls out on the way up." }],
  },
  "igloo-rival-half-gallon-jug": {
    buy: "You need cold water on the truck and don't own a jug.",
    skip: "You want ice left at the end of a hot day. Igloo gives no hours for this one.",
    instead: [{ slug: "yeti-rambler-half-gallon-jug", text: "Double-wall vacuum insulation, for hot or cold drinks." }],
  },
  "yeti-rambler-half-gallon-jug": {
    buy: "You work hot roofs all summer and want vacuum insulation.",
    skip: "You're in your first year. A foam jug holds the same half gallon.",
    instead: [{ slug: "igloo-rival-half-gallon-jug", text: "Foam insulated, the same half gallon." }],
  },
  "milwaukee-48-73-7132": {
    buy: "You handle sheet metal or reach past coil fins.",
    skip: "You need shock or heat protection. These give neither.",
  },
  "klein-60184": {
    buy: "You kneel on concrete, gravel or attic joists most days.",
    skip: "You stand at rooftop units all day. They'll sit in the truck.",
  },
  "ideal-30-2346j": {
    buy: "You splice wires and don't want to carry four boxes.",
    skip: "You use one color nine times out of ten. Buy a box of that color.",
  },
  "klein-450-200": {
    buy: "You tidy control wiring and tie it away from fans and heat.",
    skip: "You need ties inside a return air plenum. Klein lists no plenum rating for these.",
  },
  "ullman-htc-2": {
    buy: "You inspect heat exchangers, coils and anything against a wall.",
    skip: "Your phone camera already gets you the view you need.",
  },
  "ullman-ht-5": {
    buy: "You drop screws into blower compartments. Everyone does.",
    skip: "Your nut drivers are magnetic and you rarely lose a screw.",
    instead: [{ slug: "klein-646m", text: "Magnetic nut drivers that hold the screw, so it doesn't fall in the first place." }],
  },
  "master-lock-410red": {
    buy: "Nobody has handed you a lock that only you can open.",
    skip: "Your shop issues you a lock and tags. Use theirs.",
    instead: [{ slug: "master-lock-1457e410ka", text: "The whole kit, with breaker and plug lockouts, for panels with no disconnect in sight." }],
  },
  "master-lock-497a": {
    buy: "You hang a lock and nothing on it says whose it is.",
    skip: "Your shop hands out its own tags. Use those.",
  },
};
