import type { Verdict } from "./verdicts";

/** "Buy it if, skip it if" for the professional tools. The rules are at the top of verdicts.ts. Pure data. */
export const PRO_VERDICTS: Readonly<Record<string, Verdict>> = {
  "milwaukee-3453-22": {
    buy: "You drive panel and duct screws all day and own no cordless driver yet.",
    skip: "You already own another brand's batteries. Buy that brand's driver.",
    instead: [
      { slug: "milwaukee-3497-22", text: "Adds a hammer drill and a larger battery, for installs." },
      { slug: "dewalt-dcf850b", text: "The tool alone, for techs already on DEWALT 20V batteries." },
    ],
  },
  "milwaukee-3497-22": {
    buy: "You install equipment and need to drill holes as well as drive screws.",
    skip: "You only run service calls. The impact driver alone does the panels.",
    instead: [{ slug: "milwaukee-3453-22", text: "The impact driver alone, with two compact batteries and a bag." }],
  },
  "malco-mshc": {
    buy: "You run hex head screws with a drill or an impact driver.",
    skip: "You turn every panel screw by hand. A nut driver is all you need.",
    instead: [{ slug: "klein-646m", text: "Hand nut drivers in the same two sizes, with a long hollow shaft." }],
  },
  "fieldpiece-sm482v": {
    buy: "You charge, recover and pull vacuums on your own calls, week in and week out.",
    skip: "Your shop keeps gauges on the truck, or you don't own hoses yet. None come with it.",
    instead: [
      { slug: "testo-550s", text: "Two valves and no vacuum gauge, for a tech who mostly checks charge." },
      { slug: "fieldpiece-jl3kh6", text: "Probes with no manifold: quicker for a check, but no way to add refrigerant." },
    ],
  },
  "fieldpiece-jl3kh6": {
    buy: "You check charge and airflow on most calls and read it all on a phone.",
    skip: "You need to add or recover refrigerant. That still takes hoses or a manifold.",
    instead: [{ slug: "fieldpiece-sm482v", text: "A manifold with a screen and a vacuum gauge, for charging and evacuating." }],
  },
  "yellow-jacket-42036": {
    buy: "You want gauges that need no battery, for R-32, R-454B and R-410A systems.",
    skip: "You work on other refrigerants, or you want superheat worked out for you.",
    instead: [{ slug: "testo-550s", text: "Digital, with many more refrigerants and the arithmetic done, but no hoses in the kit." }],
  },
  "western-vn-500": {
    buy: "You braze line sets and pressure test them yourself.",
    skip: "You never braze, or the systems you test call for a pressure other than 500 psi.",
  },
  "navac-nef6l2": {
    buy: "You install mini splits every week.",
    skip: "You make a few flares a year. A hand flaring tool will do.",
  },
  "navac-nte11h2": {
    buy: "You braze copper of the same size together on most installs.",
    skip: "You join tube a few times a year. Couplings will do.",
  },
  "diversitech-gg-1": {
    buy: "You clear clogged condensate drains on service calls.",
    skip: "You already carry nitrogen or a wet vacuum to every drain call.",
  },
  "veto-tech-pac": {
    buy: "You climb ladders with your tools and need both hands on the rails.",
    skip: "You work at ground level. It weighs 10 lb empty.",
    instead: [{ slug: "veto-tech-mct", text: "A smaller hand-carried bag that zips shut and weighs half as much empty." }],
  },
  "veto-mb": {
    buy: "You want just a meter and a few drivers with you for the first look.",
    skip: "It would be your only bag. It is built to hold 12 lb at most.",
    instead: [{ slug: "klein-tradesman-tote", text: "An open first bag with 40 pockets that stands up by itself." }],
  },
  "malco-m2006": {
    buy: "You cut duct and need clean curves to the left.",
    skip: "You only make straight cuts now and then. Straight snips will do.",
    instead: [
      { slug: "malco-m2007", text: "The same snips for curves to the right. Installers carry both." },
      { slug: "klein-1202s", text: "Straight cut, for lines and wide curves." },
    ],
  },
  "malco-m2007": {
    buy: "You cut duct and need clean curves to the right.",
    skip: "You only make straight cuts now and then. Straight snips will do.",
    instead: [
      { slug: "malco-m2006", text: "The same snips for curves to the left. Installers carry both." },
      { slug: "klein-1202s", text: "Straight cut, for lines and wide curves." },
    ],
  },
  "malco-s2r": {
    buy: "You bend, fold or straighten duct edges on the job.",
    skip: "You only do service calls. You may never bend sheet metal.",
  },
  "milwaukee-48-22-4255": {
    buy: "You cut copper tube or PVC. Every cut needs reaming.",
    skip: "Your tubing cutter has a reamer you already use on every cut.",
    instead: [{ slug: "ridgid-150", text: "A tubing cutter with a reamer that folds out of its body." }],
  },
  "milwaukee-48-22-4220": {
    buy: "You cut PVC drain pipe on installs and repairs.",
    skip: "You need to cut copper. It isn't on Milwaukee's list for this cutter.",
    instead: [{ slug: "ridgid-150", text: "The cutter for copper tube, up to 1-1/8 in." }],
  },
};
