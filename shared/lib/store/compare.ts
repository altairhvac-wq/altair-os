/**
 * Side by side (owner's storefront brief, 2026-12-28, Phase 8): for each kind of tool where the choice matters, who
 * should buy each one, what it adds, when to step up and when the cheaper one is enough.
 *
 * The table adds NO facts of its own: each row names a spec label on each product in the catalog, and the value shown is
 * that product's (read on the maker's own documents). scripts/verify-tool-store.mjs checks that every label exists.
 *
 * Pure data.
 */
export type CompareRow = { readonly label: string; readonly of: Readonly<Record<string, string>> };
export type CompareGroup = {
  readonly id: string;
  readonly label: string;
  readonly question: string;
  readonly items: readonly { readonly slug: string; readonly step: string; readonly adds: string }[];
  readonly rows: readonly CompareRow[];
  readonly stepUp: string;
  readonly enough: string;
};

export const COMPARISONS: readonly CompareGroup[] = [
  {
    id: "meters",
    label: "Meters",
    question: "Starter, daily or advanced meter?",
    items: [
      { slug: "klein-cl320kit", step: "Starter", adds: "A clamp meter, voltage tester and thermometer in one kit." },
      { slug: "fluke-902-fc", step: "Daily", adds: "600 A clamp, a CAT IV rating and readings on your phone." },
      { slug: "fieldpiece-sc680", step: "Advanced", adds: "DC amps, phase rotation, inrush and power factor." },
    ],
    rows: [
      { label: "Clamp", of: { "klein-cl320kit": "Clamp", "fluke-902-fc": "Clamp", "fieldpiece-sc680": "Clamp" } },
      { label: "Flame sensor", of: { "klein-cl320kit": "Flame sensor", "fluke-902-fc": "Flame sensor", "fieldpiece-sc680": "Flame sensor" } },
      { label: "Capacitors", of: { "klein-cl320kit": "Capacitors", "fluke-902-fc": "Capacitors", "fieldpiece-sc680": "Capacitors" } },
      { label: "Safety rating", of: { "klein-cl320kit": "Safety rating", "fluke-902-fc": "Safety rating", "fieldpiece-sc680": "Safety rating" } },
    ],
    stepUp: "When you run calls alone and meet three-phase power.",
    enough: "Helping on residential calls, the kit meter does the job.",
  },
  {
    id: "gauges",
    label: "Gauges",
    question: "Analog, digital or probes?",
    items: [
      { slug: "yellow-jacket-42036", step: "Analog", adds: "No batteries. Line temperatures need a thermometer." },
      { slug: "testo-550s", step: "Digital", adds: "Pressures and line temperatures on one screen." },
      { slug: "fieldpiece-sm482v", step: "Four port", adds: "A built-in vacuum gauge and a 3/8 in. pump port." },
      { slug: "fieldpiece-jl3kh6", step: "Probes", adds: "Wireless pressure, pipe and air probes, no manifold." },
    ],
    rows: [
      { label: "Pressure", of: { "testo-550s": "Pressure", "fieldpiece-sm482v": "Pressure", "fieldpiece-jl3kh6": "Pressure probes", "yellow-jacket-42036": "Gauges" } },
      { label: "Refrigerants", of: { "yellow-jacket-42036": "Dials", "testo-550s": "Refrigerants", "fieldpiece-sm482v": "Refrigerants" } },
      { label: "Temperature", of: { "testo-550s": "Temperature", "fieldpiece-jl3kh6": "Pipe clamps" } },
      { label: "Wireless", of: { "testo-550s": "Wireless", "fieldpiece-sm482v": "Wireless", "fieldpiece-jl3kh6": "Wireless" } },
    ],
    stepUp: "When you charge systems every week, live numbers save trips.",
    enough: "An analog set and a pocket thermometer still charge correctly, only slower.",
  },
  {
    id: "micron",
    label: "Micron gauges",
    question: "On your phone, or on the tool?",
    items: [
      { slug: "fieldpiece-mg44", step: "Wireless", adds: "Watch the vacuum from your phone or a manifold." },
      { slug: "yellow-jacket-69086", step: "Own screen", adds: "No phone needed, with a sensor you can clean." },
    ],
    rows: [
      { label: "Range", of: { "fieldpiece-mg44": "Range", "yellow-jacket-69086": "Reads" } },
      { label: "Accuracy", of: { "fieldpiece-mg44": "Accuracy", "yellow-jacket-69086": "Accuracy" } },
      { label: "Battery", of: { "fieldpiece-mg44": "Power", "yellow-jacket-69086": "Battery" } },
    ],
    stepUp: "When you watch a vacuum from across the roof.",
    enough: "Any micron gauge beats the needle on a manifold. Buy the one you will carry.",
  },
  {
    id: "pumps",
    label: "Vacuum pumps",
    question: "Cord or battery?",
    items: [
      { slug: "fieldpiece-vp67", step: "Corded", adds: "More flow and a deeper rated vacuum." },
      { slug: "milwaukee-2941-21", step: "Cordless", adds: "Runs on an M18 battery where there is no power." },
    ],
    rows: [
      { label: "Flow", of: { "fieldpiece-vp67": "Flow", "milwaukee-2941-21": "Flow" } },
      { label: "Vacuum", of: { "fieldpiece-vp67": "Rated vacuum", "milwaukee-2941-21": "Ultimate vacuum" } },
      { label: "Ports", of: { "fieldpiece-vp67": "Ports", "milwaukee-2941-21": "Ports" } },
      { label: "Weight", of: { "fieldpiece-vp67": "Weight", "milwaukee-2941-21": "Weight" } },
    ],
    stepUp: "When power is often off, as on new construction.",
    enough: "With power on site, a corded pump is the better buy. Ask your shop first.",
  },
  {
    id: "recovery",
    label: "Recovery",
    question: "Which recovery machine?",
    items: [
      { slug: "fieldpiece-mr45", step: "Digital", adds: "A screen, and it stops by itself at your vacuum." },
      { slug: "appion-g5twin", step: "Twin cylinder", adds: "Liquid and vapor without throttling." },
    ],
    rows: [
      { label: "Refrigerants", of: { "fieldpiece-mr45": "Refrigerants", "appion-g5twin": "Refrigerants" } },
      { label: "High pressure", of: { "fieldpiece-mr45": "High-pressure cutout", "appion-g5twin": "High-pressure shutoff" } },
      { label: "Weight", of: { "fieldpiece-mr45": "Weight", "appion-g5twin": "Weight" } },
    ],
    stepUp: "When you move large charges often and work for yourself.",
    enough: "Most techs use the shop's machine. Ask before you buy.",
  },
  {
    id: "manometers",
    label: "Manometers",
    question: "Switch testing, or fine airflow readings?",
    items: [
      { slug: "fieldpiece-sdmn6", step: "Switch test", adds: "A built-in pump to test furnace pressure switches." },
      { slug: "uei-em720", step: "Fine readings", adds: "Reads to a thousandth of an inch for static pressure." },
    ],
    rows: [
      { label: "Range", of: { "fieldpiece-sdmn6": "Range", "uei-em720": "Range" } },
      { label: "Accuracy", of: { "fieldpiece-sdmn6": "Accuracy", "uei-em720": "Accuracy" } },
      { label: "Power", of: { "fieldpiece-sdmn6": "Power", "uei-em720": "Power" } },
    ],
    stepUp: "When airflow work needs very small numbers.",
    enough: "For gas pressure and switches, two ports and a switch test are enough.",
  },
  {
    id: "combustion",
    label: "Combustion",
    question: "Which combustion analyzer?",
    items: [
      { slug: "fieldpiece-cat85", step: "Sensor oxygen", adds: "Measures oxygen, with sensors you swap in the field." },
      { slug: "uei-c163", step: "Long battery", adds: "Over 8 hours running, with a heat exchanger test." },
    ],
    rows: [
      { label: "Carbon monoxide", of: { "fieldpiece-cat85": "Carbon monoxide", "uei-c163": "Carbon monoxide" } },
      { label: "Oxygen", of: { "fieldpiece-cat85": "Oxygen", "uei-c163": "Oxygen" } },
      { label: "Flue temperature", of: { "fieldpiece-cat85": "Stack temperature", "uei-c163": "Flue temperature" } },
    ],
    stepUp: "Pick by who can service it near you, and keep it calibrated.",
    enough: "Without the training, no analyzer is worth buying yet.",
  },
  {
    id: "bags",
    label: "Tool bags",
    question: "Tote, pouch, closed bag or backpack?",
    items: [
      { slug: "klein-tradesman-tote", step: "Open tote", adds: "Open pockets you can see into." },
      { slug: "veto-mb", step: "Pouch", adds: "A small carry-in for a meter and a few drivers." },
      { slug: "veto-tech-mct", step: "Closed bag", adds: "A lid and a waterproof base." },
      { slug: "veto-tech-pac", step: "Backpack", adds: "Both hands free on a ladder." },
    ],
    rows: [
      { label: "Pockets", of: { "klein-tradesman-tote": "Pockets", "veto-mb": "Pockets", "veto-tech-mct": "Pockets", "veto-tech-pac": "Pockets" } },
      { label: "Size", of: { "klein-tradesman-tote": "Size", "veto-mb": "Size", "veto-tech-mct": "Size", "veto-tech-pac": "Size" } },
      { label: "Weight", of: { "klein-tradesman-tote": "Weight", "veto-mb": "Weight", "veto-tech-mct": "Weight", "veto-tech-pac": "Weight" } },
    ],
    stepUp: "When tools go missing or get soaked in an open tote.",
    enough: "Starting out, a simple tote holds what you own.",
  },
  {
    id: "wrenches",
    label: "Wrench sets",
    question: "Which wrench set?",
    items: [
      { slug: "gearwrench-81901", step: "Longer set", adds: "Fifteen sizes, up to 1 in." },
      { slug: "milwaukee-48-22-9411", step: "Lighter set", adds: "Eleven sizes, lighter, with a lifetime guarantee." },
    ],
    rows: [
      { label: "Sizes", of: { "gearwrench-81901": "Sizes", "milwaukee-48-22-9411": "Sizes" } },
      { label: "Material", of: { "gearwrench-81901": "Material", "milwaukee-48-22-9411": "Material" } },
      { label: "Weight", of: { "gearwrench-81901": "Weight", "milwaukee-48-22-9411": "Weight" } },
    ],
    stepUp: "When you work on bigger equipment and want the larger sizes.",
    enough: "For residential cabinets and brackets, the lighter set is plenty.",
  },
  {
    id: "screwdrivers",
    label: "Screwdrivers",
    question: "Which screwdriver set?",
    items: [
      { slug: "husky-246340100", step: "Full set", adds: "Ten pieces, replaced free at Home Depot." },
      { slug: "klein-85076", step: "Trade set", adds: "Cabinet tips for terminal screws." },
    ],
    rows: [
      { label: "Handles", of: { "husky-246340100": "Handles", "klein-85076": "Handles" } },
      { label: "Blades", of: { "husky-246340100": "Blades", "klein-85076": "Shafts" } },
    ],
    stepUp: "When you want the narrow cabinet tips for terminals.",
    enough: "A ten piece set with a free replacement is plenty to start.",
  },
];
