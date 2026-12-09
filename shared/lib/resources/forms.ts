/**
 * Printable forms: one-page sheets a shop prints, fills in by hand and
 * leaves with a customer or keeps on the truck. Each has its own page at
 * /resources/forms/<slug>, a Word file to edit, and a filled-in example.
 *
 * ============ ONE LIST DRIVES EVERYTHING ============
 * The page, the printed sheet (shared/components/resources/forms), the Word
 * file (template-files.ts), the sitemap (catalog.ts) and the verifier all
 * read RESOURCE_FORMS, so a form cannot print one thing and download another.
 *
 * ============ WHAT GOES IN A FORM ============
 * - Only things a working technician or owner would recognise as standard
 *   practice. Nothing here quotes a price, a code section or an "industry
 *   average".
 * - The example is a made-up visit or truck and says so on the sheet.
 * - Readings in an example are plausible values for the made-up day, there
 *   to show how a finished sheet reads. They are not targets.
 *
 * Pure (no imports) so the verifier can load it as it is.
 */

/** A line with a box to tick. `example` is the note written beside it on the filled-in sheet. */
export type FormCheckItem = { readonly text: string; readonly example?: string };

export type FormSection =
  | {
      readonly kind: "checks";
      readonly title: string;
      readonly note?: string;
      /** False when the example's made-up day did not include this section: its boxes stay empty there. */
      readonly exampleDone?: boolean;
      readonly items: readonly FormCheckItem[];
    }
  | {
      /** A grid to write in. `rows` are the printed first cells; `example` fills the rest on the example sheet. */
      readonly kind: "table";
      readonly title: string;
      readonly note?: string;
      readonly columns: readonly string[];
      /** Relative column widths; same length as `columns`. */
      readonly widths: readonly number[];
      readonly rows: readonly { readonly cells: readonly string[]; readonly example?: readonly string[] }[];
    }
  | {
      /** A heading over blank lines to write on. */
      readonly kind: "lines";
      readonly title: string;
      readonly note?: string;
      readonly count: number;
      readonly example?: readonly string[];
    };

export type FormFaq = { readonly question: string; readonly answer: string };

/** A public page a form's rules come from. `detail` says only what that page says. */
export type FormSource = { readonly label: string; readonly detail: string; readonly href: string };

export type ResourceForm = {
  readonly slug: string;
  /** The page's H1 and the sheet's title. */
  readonly title: string;
  /** Browser title, 60 characters or fewer. */
  readonly metaTitle: string;
  /** 155 characters or fewer. */
  readonly metaDescription: string;
  /** The small line over the sheet's title. */
  readonly kicker: string;
  readonly exampleKicker: string;
  /** Base name of the Word files, no extension. */
  readonly fileBase: string;
  /** One sentence for cards. */
  readonly summary: string;
  /** The page's opening paragraph. */
  readonly lead: string;
  /** The question it answers, in the owner's words (shown on a phone). */
  readonly question: string;
  /** Header boxes on the sheet, with the example's entry. */
  readonly fields: readonly { readonly label: string; readonly example: string }[];
  readonly sections: readonly FormSection[];
  /** Printed small at the foot of the sheet. */
  readonly sheetNote: string;
  /** Sign-off boxes at the foot, e.g. "Technician", "Customer". */
  readonly signatures: readonly string[];
  readonly howToUse: readonly string[];
  /** Short guide sections under the form. */
  readonly guide: readonly { readonly id: string; readonly title: string; readonly paragraphs: readonly string[]; readonly bullets?: readonly string[] }[];
  readonly faq: readonly FormFaq[];
  /** Other pages this one hands off to. */
  readonly related: readonly { readonly href: string; readonly title: string; readonly text: string }[];
  /** Tables run the full width of the sheet instead of sharing two columns. */
  readonly fullWidthTables?: boolean;
  /** For a form built on a rule: what it is and is not, shown above the guide. */
  readonly notice?: string;
  /** The rule text the form was built from, opened and read on `sourcesChecked`. */
  readonly sources?: readonly FormSource[];
  readonly sourcesChecked?: string;
};

export const RESOURCES_FORMS_PATH = "/resources/forms";

export function formPath(slug: string): string {
  return `${RESOURCES_FORMS_PATH}/${slug}`;
}

export function formFileName(form: ResourceForm, variant: "blank" | "example"): string {
  return `${form.fileBase}${variant === "example" ? "-example" : ""}.docx`;
}

/* ================================================= tune-up checklist */

const TUNE_UP: ResourceForm = {
  slug: "hvac-tune-up-checklist",
  title: "HVAC tune-up checklist",
  metaTitle: "HVAC Tune-Up Checklist: Free Printable PDF and Word",
  metaDescription:
    "A printable HVAC maintenance checklist for cooling and heating visits, with a readings table and a findings box to leave with the customer. PDF or Word.",
  kicker: "Maintenance visit report",
  exampleKicker: "Filled-in example · one made-up spring visit",
  fileBase: "altair-hvac-tune-up-checklist",
  summary: "A one-page maintenance visit report: what was checked, the readings, what was found. Print it or edit it in Word.",
  lead: "A tune-up the customer cannot see is a tune-up they do not value. This one-page checklist shows every step your technician took, the readings they measured and what they found, on a sheet you leave on the kitchen counter. Put your company name on it, print a stack, or edit the Word file to match how your shop does the visit.",
  question: "What should my technician check on a tune-up, and what do we leave with the customer?",
  fields: [
    { label: "Customer", example: "J. Rivera (sample)" },
    { label: "Address", example: "123 Example St (sample)" },
    { label: "Date", example: "April 14, 2026 (sample)" },
    { label: "Technician", example: "M. Ortiz (sample)" },
    { label: "Equipment", example: "3-ton split system, gas furnace" },
    { label: "Model / serial", example: "On the rating plate (sample)" },
  ],
  sections: [
    {
      kind: "checks",
      title: "Every visit",
      items: [
        { text: "Thermostat: settings checked, calls for heating and cooling", example: "Schedule reset after a power cut." },
        { text: "Air filter inspected; replaced or cleaned", example: "16x25x1 replaced." },
        { text: "Electrical connections inspected and tightened" },
        { text: "Motor voltage and amp draw measured" },
        { text: "Moving parts lubricated where the manufacturer calls for it" },
        { text: "Condensate drain cleared; drain pan and safety switch checked", example: "Drain flushed, float switch tested." },
        { text: "Blower wheel and motor inspected" },
        { text: "System started, run and shut off through a full cycle" },
      ],
    },
    {
      kind: "checks",
      title: "Cooling visit",
      items: [
        { text: "Outdoor coil cleaned; debris cleared from around the unit", example: "Coil rinsed, shrubs trimmed back." },
        { text: "Indoor coil inspected" },
        { text: "Refrigerant charge checked by superheat and subcooling" },
        { text: "Capacitors tested against their rating", example: "Within rating." },
        { text: "Contactor inspected for pitting and wear", example: "Pitted. See recommendation." },
        { text: "Temperature split measured, return to supply" },
        { text: "Refrigerant line insulation inspected" },
      ],
    },
    {
      kind: "checks",
      title: "Heating visit",
      // The example is a spring cooling visit.
      exampleDone: false,
      items: [
        { text: "Heat exchanger inspected for cracks and corrosion" },
        { text: "Gas connections checked for leaks; gas pressure measured" },
        { text: "Burners inspected and cleaned; flame checked" },
        { text: "Igniter checked; flame sensor cleaned" },
        { text: "Safety controls tested: limit, rollout and pressure switches" },
        { text: "Flue and vent pipe inspected; inducer checked" },
        { text: "Carbon monoxide tested" },
        { text: "Temperature rise measured against the rating plate" },
        { text: "Heat pump: defrost cycle, reversing valve and backup heat checked" },
      ],
    },
    {
      kind: "table",
      title: "Readings",
      note: "Write what you measured. Leave a line blank if it does not apply to this visit.",
      columns: ["Reading", "Measured", "Reading", "Measured"],
      widths: [3, 2, 3, 2],
      rows: [
        { cells: ["Filter size", "", "Return air temperature", ""], example: ["16x25x1", "75 °F"] },
        { cells: ["Supply air temperature", "", "Temperature split or rise", ""], example: ["56 °F", "19 °F"] },
        { cells: ["Suction pressure", "", "Liquid pressure", ""], example: ["125 psig", "340 psig"] },
        { cells: ["Superheat", "", "Subcooling", ""], example: ["11 °F", "10 °F"] },
        { cells: ["Capacitor, rated / measured", "", "Compressor amps", ""], example: ["45/5 · 44.1/4.9 µF", "11.8 A"] },
        { cells: ["Blower amps", "", "Outdoor temperature", ""], example: ["4.2 A", "85 °F"] },
        { cells: ["Gas pressure", "", "Carbon monoxide", ""], example: ["", ""] },
      ],
    },
    {
      kind: "lines",
      title: "What we found",
      count: 3,
      example: ["System is cooling normally and the charge is correct.", "The contactor's contacts are pitted and will stick or fail to close."],
    },
    {
      kind: "lines",
      title: "What we recommend",
      count: 3,
      example: ["Replace the contactor before summer. Quoted today.", "Next filter change: July. Next visit: fall heating check."],
    },
  ],
  sheetNote: "This report lists what was checked on the day of the visit. It is not a warranty that the equipment will not fail.",
  signatures: ["Technician", "Customer"],
  howToUse: [
    "Type your company name and phone in the boxes above the sheet. They print at the top of every copy.",
    "Print a stack for the trucks, or download the Word file and change the steps to match how your shop does the visit.",
    "On the visit, the technician ticks each step as it is done and writes the readings in the table.",
    "Fill in what was found and what you recommend in plain words, and walk the customer through it before leaving.",
    "Leave the sheet with the customer and keep a photo or a copy with the job.",
  ],
  guide: [
    {
      id: "why",
      title: "Why leave a written report",
      paragraphs: [
        "Most of a maintenance visit happens where the customer cannot see it: in the attic, at the outdoor unit, inside a cabinet. A written report turns an hour of unseen work into something they can read, and it is the difference between a visit that feels like a real service and one that feels like a quick look.",
        "It also protects the shop. A dated sheet with readings on it shows what the system was doing on the day you were there, and what you told the customer about it.",
      ],
    },
    {
      id: "readings",
      title: "Write the readings down every time",
      paragraphs: [
        "A checkmark says a step was done. A number says what the technician found. Readings from this visit, next to readings from the last one, are how you catch a system that is slowly losing charge or a capacitor that is drifting before it becomes a no-cool call in July.",
      ],
      bullets: [
        "Temperature split on cooling and temperature rise on heating tell you whether the system is moving heat the way it should.",
        "Superheat and subcooling tell you about the charge without guessing from pressures alone.",
        "Capacitor and amp readings catch parts that are near the end before they fail.",
      ],
    },
    {
      id: "recommend",
      title: "Turning findings into work without a hard sell",
      paragraphs: [
        "Write what you found first and what you recommend second, each in one plain sentence. The customer decides. A recommendation that is written down, with the reading that led to it, gets approved far more often than one mentioned on the way out the door, and it reads as advice instead of a pitch.",
      ],
    },
  ],
  faq: [
    {
      question: "What is included in an HVAC tune-up?",
      answer:
        "A tune-up is an inspection, a cleaning and a set of measurements. The technician checks the thermostat, filter, electrical connections, motors and drain on every visit; cleans the outdoor coil and checks the refrigerant charge on a cooling visit; and inspects the heat exchanger, burners, ignition, safety controls and venting on a heating visit.",
    },
    {
      question: "How often should a system be tuned up?",
      answer:
        "Most shops visit twice a year: once before the cooling season and once before the heating season. That is also how most maintenance agreements are built.",
    },
    {
      question: "How long does a tune-up take?",
      answer:
        "It depends on the equipment and how well it has been kept. Time a few of your own visits done properly with this checklist and use that number to price the visit and schedule the day.",
    },
    {
      question: "Can I change the checklist?",
      answer:
        "Yes. Download the Word file and add, remove or reword any step. Your company name and phone can also be typed above the sheet on this page before printing.",
    },
    {
      question: "Should the customer sign it?",
      answer:
        "A signature shows the customer saw the report and the recommendations on the day. It is a good habit, especially when you recommended a repair they chose not to do.",
    },
  ],
  related: [
    { href: "/resources/calculators/maintenance-agreement", title: "Maintenance agreement pricing calculator", text: "Price the plan these visits belong to, from what they cost you to run." },
    { href: "/resources/templates#templates", title: "Maintenance agreement outline", text: "The ten sections a service agreement needs, for your attorney to turn into a contract." },
    { href: "/resources/flat-rate-price-list", title: "Flat-rate price list builder", text: "One price per repair, ready when a tune-up finds something." },
  ],
};

/* =============================================== van stocking list */

/** A stock line: the item, the example truck's par level, and the cell to count into. */
function stock(item: string, examplePar: string): { cells: readonly string[]; example: readonly string[] } {
  return { cells: [item, "", ""], example: [examplePar, ""] };
}

const STOCK_COLUMNS = ["Item", "Carry", "Have"] as const;
const STOCK_WIDTHS = [5.6, 1.7, 1.2] as const;

const VAN_STOCK: ResourceForm = {
  slug: "hvac-service-van-stocking-list",
  title: "HVAC service van stocking list",
  metaTitle: "HVAC Service Van Stocking List: Free Printable",
  metaDescription:
    "A printable HVAC truck stock list by category, with a column for how many to carry and a count column for restocking. Free PDF or Word, no sign-up.",
  kicker: "Truck stock and restock count",
  exampleKicker: "Filled-in example · one made-up residential service truck",
  fileBase: "altair-hvac-service-van-stocking-list",
  summary: "A truck stock list by category, with how many to carry and a count column for the weekly restock.",
  lead: "Every trip to the supply house in the middle of a call is an hour you cannot bill. This list covers what a residential service truck usually carries, by category, with one column for how many you want on the truck (Carry) and one to count what is there (Have). Set the numbers once, print a copy for each truck, and restock from it every week.",
  question: "What should every service truck carry, and how do I keep it stocked?",
  fields: [
    { label: "Truck", example: "Truck 2 (sample)" },
    { label: "Technician", example: "M. Ortiz (sample)" },
    { label: "Counted on", example: "Friday, April 17, 2026 (sample)" },
    { label: "Counted by", example: "M. Ortiz (sample)" },
  ],
  sections: [
    {
      kind: "table",
      title: "Electrical",
      columns: STOCK_COLUMNS,
      widths: STOCK_WIDTHS,
      rows: [
        stock("Single run capacitors: 5, 7.5, 10 µF", "2 each"),
        stock("Dual run capacitors: 35/5, 40/5, 45/5, 50/5", "2 each"),
        stock("Dual run capacitors: 60/5, 70/7.5, 80/7.5", "1 each"),
        stock("Contactors, 30 A: 1-pole and 2-pole", "2 each"),
        stock("Contactor, 40 A, 2-pole", "1"),
        stock("Hard start kit", "2"),
        stock("Transformer, 40 VA, 24 V", "2"),
        stock("Fan and general purpose relays", "2"),
        stock("Blade fuses, 3 A and 5 A", "10 each"),
        stock("Time-delay fuses, 30, 40 and 60 A", "4 each"),
        stock("Thermostat wire, 18/5 and 18/8", "1 each"),
        stock("Wire nuts and terminals, assorted", "1 kit"),
        stock("Disconnect and whip", "1"),
      ],
    },
    {
      kind: "table",
      title: "Heating and ignition",
      columns: STOCK_COLUMNS,
      widths: STOCK_WIDTHS,
      rows: [
        stock("Hot surface igniters, universal", "3"),
        stock("Flame sensors, universal", "3"),
        stock("Thermocouples, universal", "2"),
        stock("Limit switches, pressure switch tubing", "assorted"),
        stock("Gas flex connector and fittings", "1"),
      ],
    },
    {
      kind: "table",
      title: "Motors",
      columns: STOCK_COLUMNS,
      widths: STOCK_WIDTHS,
      rows: [
        stock("Condenser fan motor, multi-horsepower", "1"),
        stock("Blower motor, multi-horsepower", "1"),
        stock("Motor run capacitors to match", "1 each"),
        stock("Pullers and shaft hardware", "1 set"),
      ],
    },
    {
      kind: "table",
      title: "Refrigeration",
      columns: STOCK_COLUMNS,
      widths: STOCK_WIDTHS,
      rows: [
        stock("Refrigerant for what you service", "1 each"),
        stock("Recovery cylinder, empty and in date", "1"),
        stock("Nitrogen cylinder and regulator", "1"),
        stock("Valve cores and caps", "20"),
        stock("Liquid line filter driers, 3/8 in", "2"),
        stock("Brazing rod and flux", "1 lb"),
        stock("Leak detection solution", "1 bottle"),
        stock("Vacuum pump oil", "1 quart"),
        stock("Line set insulation and tape", "2"),
      ],
    },
    {
      kind: "table",
      title: "Airflow and drains",
      columns: STOCK_COLUMNS,
      widths: STOCK_WIDTHS,
      rows: [
        stock("Filters: 16x20, 16x25, 20x20, 20x25", "4 each"),
        stock("Condensate pump", "1"),
        stock("Float switches", "2"),
        stock("PVC 3/4 in pipe, fittings, cement", "assorted"),
        stock("Drain pan tablets", "1 bottle"),
        stock("Coil cleaner", "2"),
        stock("Foil tape and duct sealant", "2 each"),
      ],
    },
    {
      kind: "table",
      title: "Controls and consumables",
      columns: STOCK_COLUMNS,
      widths: STOCK_WIDTHS,
      rows: [
        stock("Thermostats: basic and programmable", "2 each"),
        stock("Batteries: AA, AAA and 9 V", "1 each"),
        stock("Sheet metal screws, assorted", "1 box"),
        stock("Electrical tape and zip ties", "4 each"),
        stock("Silicone and sealant", "2 tubes"),
        stock("Rags, gloves and shoe covers", "weekly"),
      ],
    },
    {
      kind: "checks",
      title: "Safety check, every count",
      items: [
        { text: "Fire extinguisher charged and in date", example: "In date." },
        { text: "First aid kit stocked", example: "Restocked bandages." },
        { text: "Safety glasses, gloves and hearing protection on the truck" },
        { text: "Ladders inspected" },
        { text: "Cylinders secured upright" },
      ],
    },
    { kind: "lines", title: "To order", count: 3, example: ["2 x 45/5 capacitor, 1 x hard start kit, 16x25x1 filters."] },
  ],
  sheetNote: "A starting list for a residential service truck. Change it to match the equipment and brands you service.",
  signatures: ["Counted by", "Restocked by"],
  howToUse: [
    "Start from the example to see how a finished list reads, then download the Word file and change the items to match the equipment you service.",
    "Write how many of each item you want on the truck in the Carry column. Set it once; it only changes when your work changes.",
    "Print one copy per truck. On the same day every week, the technician counts what is on the truck into the Have column.",
    "Order or pull from the shop whatever is below the Carry number, and write anything else needed under To order.",
    "Look at the list again each season: heating parts up in the fall, cooling parts up in the spring.",
  ],
  guide: [
    {
      id: "how-many",
      title: "How to decide how many of each part to carry",
      paragraphs: [
        "The right number is what your own trucks used, not what a list says. Go through the last 90 days of invoices and count how often each part went on a job. A part used every week should be on the truck in twos or threes. A part used twice a year belongs at the shop or the supply house.",
        "The example sheet shows one made-up residential truck so you can see the idea. Your numbers will be different if you service more heat pumps, more older equipment, or mostly one brand.",
      ],
    },
    {
      id: "cost",
      title: "What a missing part really costs",
      paragraphs: [
        "A technician who has to leave a job for a part loses the drive there, the wait at the counter and the drive back, and the customer watches the truck leave. Stock on the truck is money sitting still, but far less than the billable time a supply run burns.",
      ],
      bullets: [
        "Carry what finishes the common repairs in one visit: capacitors, contactors, igniters, flame sensors.",
        "Do not carry what you rarely use and can get the same day.",
        "Count on a fixed day. A list that is only checked when something runs out is not doing its job.",
      ],
    },
  ],
  faq: [
    {
      question: "What should an HVAC service truck carry?",
      answer:
        "The parts that finish the most common repairs in one visit: run capacitors in the common sizes, contactors, a hard start kit, a transformer, fuses, igniters, flame sensors, a universal condenser fan motor and blower motor, refrigerant with a recovery cylinder, valve cores, filter driers, filters, drain parts and thermostats, plus consumables.",
    },
    {
      question: "How much inventory should be on each truck?",
      answer:
        "Enough to finish the repairs you see every week without a supply run, and no more. Count what the last 90 days of invoices used and set each part's number from that.",
    },
    {
      question: "How often should a truck be counted?",
      answer:
        "Weekly, on the same day, by the technician who drives it. It takes a few minutes with a printed list and it keeps a truck from running out in the middle of a call.",
    },
    {
      question: "Which capacitor sizes should I stock?",
      answer:
        "The ones your invoices show you replace most. For many residential trucks that is 35/5, 40/5 and 45/5 µF duals, with 5, 7.5 and 10 µF singles for fan motors. Check the equipment in your area before buying a full range.",
    },
    {
      question: "Can I edit the list?",
      answer:
        "Yes. Download the Word file and add, remove or rename any line. The page also prints a blank version with your company name on it.",
    },
  ],
  related: [
    { href: "/resources/calculators/truck-cost", title: "Service truck cost calculator", text: "What one truck costs per working day, per billed hour and per job." },
    { href: "/resources/calculators/callback-cost", title: "Callback cost calculator", text: "What return trips cost you a month, including the ones for a missing part." },
    { href: "/resources/flat-rate-price-list", title: "Flat-rate price list builder", text: "Price the repairs these parts go into, from your own labor rate." },
  ],
};

/* ============================================ interview scorecard */

const INTERVIEW_COLUMNS = ["Ask", "Listen for", "1-5"] as const;
const INTERVIEW_WIDTHS = [4.2, 4.6, 0.8] as const;

function ask(question: string, listenFor: string, exampleScore: string): { cells: readonly string[]; example: readonly string[] } {
  return { cells: [question, listenFor, ""], example: [exampleScore] };
}

const INTERVIEW: ResourceForm = {
  slug: "hvac-technician-interview-questions",
  title: "HVAC technician interview questions and scorecard",
  metaTitle: "HVAC Technician Interview Questions and Scorecard",
  metaDescription:
    "Eight interview questions for HVAC technicians with what to listen for, a hands-on skills check and a scorecard. Free printable PDF or Word, no sign-up.",
  kicker: "Interview and skills scorecard",
  exampleKicker: "Filled-in example · one made-up candidate",
  fileBase: "altair-hvac-technician-interview-scorecard",
  summary: "Eight questions with what a good answer sounds like, a hands-on skills check, and a score to compare candidates.",
  lead: "A bad hire costs more than an empty truck. This one-page scorecard gives you the same eight questions for every candidate, what a good answer sounds like, and a hands-on check to run on a ride-along or at the bench, so you compare people on what they can do instead of how well the conversation went.",
  question: "What do I ask an HVAC technician in an interview, and how do I compare candidates fairly?",
  fields: [
    { label: "Candidate", example: "A. Candidate (sample)" },
    { label: "Position", example: "Service technician" },
    { label: "Date", example: "March 3, 2026 (sample)" },
    { label: "Interviewed by", example: "Owner (sample)" },
    { label: "EPA 608 certification", example: "Universal" },
    { label: "Years in the trade", example: "6" },
  ],
  sections: [
    {
      kind: "table",
      title: "Interview",
      note: "Ask every candidate the same questions. Score each answer from 1 (weak) to 5 (strong).",
      columns: INTERVIEW_COLUMNS,
      widths: INTERVIEW_WIDTHS,
      rows: [
        ask("Walk me through your last no-cool call, start to finish.", "A sequence: thermostat, power, airflow, then refrigerant. No guessing at parts.", "4"),
        ask("A furnace lights, then shuts off after a few seconds. What do you check?", "Flame sensor first, then ground, gas pressure and the board.", "5"),
        ask("How do you check a refrigerant charge?", "Superheat and subcooling against the manufacturer's target, not pressure alone.", "4"),
        ask("Tell me about a callback that was your fault.", "Owns it, and says what they do differently now.", "4"),
        ask("A customer says the price is too high. What do you say?", "Explains the work calmly. Does not argue, and does not discount on the spot.", "3"),
        ask("What do you do before you leave a job?", "Runs a full cycle, cleans up, explains the work, finishes the paperwork.", "4"),
        ask("Which licenses and certifications do you hold?", "EPA 608, any state or local license your area requires, a clean driving record.", "5"),
        ask("Why are you leaving your current shop?", "A real reason, given without running down the last employer.", "4"),
      ],
    },
    {
      kind: "checks",
      title: "Hands-on check, on a ride-along or at the bench",
      note: "Tick what the candidate did correctly without help.",
      items: [
        { text: "Reads a wiring diagram and traces the low-voltage circuit" },
        { text: "Measures voltage, amps and a capacitor safely with a meter" },
        { text: "Connects gauges or probes and reads superheat and subcooling" },
        { text: "Measures temperature split and explains what the reading means", example: "Needed a prompt on what a low split points to." },
        { text: "Explains a repair to a customer in plain words (role-play)" },
        { text: "Uses safety glasses and gloves without being told" },
        { text: "Leaves the work area clean" },
        { text: "Fills in the paperwork completely" },
      ],
    },
    { kind: "lines", title: "Strengths", count: 2, example: ["Strong on diagnosis and gas heat. Organized, clear with customers."] },
    { kind: "lines", title: "Concerns and decision", count: 2, example: ["Soft on price conversations: pair with a senior tech at first.", "Total 33 of 40. Offer made."] },
  ],
  sheetNote: "Keep interview questions about the job, and ask every candidate the same ones. Employment law differs by state.",
  signatures: [],
  howToUse: [
    "Print one scorecard per candidate before the interview.",
    "Ask the eight questions in order and score each answer from 1 to 5 while it is fresh. The Listen for column says what a strong answer includes.",
    "Run the hands-on check on a paid ride-along or at the bench, and tick only what the candidate did without help.",
    "Add up the scores and write the strengths and concerns the same day.",
    "Compare candidates by their scorecards, then check references and licenses before you make an offer.",
  ],
  guide: [
    {
      id: "job-post",
      title: "What to put in the job post",
      paragraphs: [
        "Good technicians already have jobs. They read a post to find out three things: what the pay is, what the schedule is, and whether the shop is organized. Answer those first, in plain words, and say them the way you would say them across a counter.",
      ],
      bullets: [
        "The job in one line: service, install or maintenance; residential or commercial; your service area.",
        "The pay, as a real range, and how it is figured: hourly, flat rate or commission, and whether there is overtime.",
        "The schedule: hours, on-call rotation, weekends.",
        "What comes with the job: truck, fuel card, tools provided, phone, uniforms, benefits, paid training.",
        "What you need from them: years of experience, EPA 608, a driver's license, any license your state or city requires.",
        "How to apply, and how fast you answer. A post that says you reply within a day gets more applicants than one that does not.",
      ],
    },
    {
      id: "same-questions",
      title: "Why every candidate gets the same questions",
      paragraphs: [
        "Without a scorecard, the candidate who is easiest to talk to usually wins. Asking the same questions and writing a score after each one lets you compare a quiet, skilled technician with a confident talker on equal terms.",
        "Keep the questions about the work. Questions about age, health, family or religion do not belong in an interview. Your state labor office or an employment attorney can tell you what applies where you are.",
      ],
    },
    {
      id: "pay",
      title: "Decide the pay plan before the offer",
      paragraphs: [
        "Know what the hire has to bill to pay for themselves, and how you will pay them, before you sit down with a candidate. The hiring calculator shows the billed hours a week that cover a new technician and their truck, and the technician pay calculator compares one real week on hourly, flat rate and commission.",
      ],
    },
  ],
  faq: [
    {
      question: "What questions should I ask an HVAC technician in an interview?",
      answer:
        "Ask them to walk through a real diagnosis, such as their last no-cool call or a furnace that lights and shuts off. Ask how they check a refrigerant charge, about a callback that was their fault, how they handle a price objection, what they do before leaving a job, which licenses they hold, and why they are leaving their current shop.",
    },
    {
      question: "How do I test a technician's skills before hiring?",
      answer:
        "Run a short hands-on check on a paid ride-along or at the bench: reading a wiring diagram, using a meter safely, reading superheat and subcooling, measuring temperature split, and explaining a repair in plain words. Tick only what they do without help.",
    },
    {
      question: "What certifications should an HVAC technician have?",
      answer:
        "EPA Section 608 certification is required to work with refrigerants. Beyond that, licensing depends on your state and city, so check what your own licensing board requires for the work the technician will do.",
    },
    {
      question: "What score should a candidate get?",
      answer:
        "There is no pass mark. The score is for comparing candidates with each other and for spotting the one weak area you would need to train. A low score on diagnosis matters more than a low score on a question you can coach.",
    },
    {
      question: "Should I pay for a working interview?",
      answer:
        "If the candidate does real work on a ride-along, pay them for the time. Wage rules for trial shifts differ by state, so check with your state labor office.",
    },
  ],
  related: [
    { href: "/resources/calculators/hiring-a-technician", title: "Hiring calculator", text: "What another technician costs a month, and the billed hours a week that pay for them." },
    { href: "/resources/calculators/technician-pay", title: "Technician pay calculator", text: "One real week on hourly, flat rate and commission, side by side." },
    { href: "/resources/calculators/callback-cost", title: "Callback cost calculator", text: "What return trips cost, which is what a weak hire shows up as." },
  ],
};

/* ============================================= marketing calendar */

const CALENDAR_COLUMNS = ["Month", "Promote", "Do this month", "Done"] as const;
const CALENDAR_WIDTHS = [1.1, 3.4, 4.4, 0.7] as const;

function month(name: string, promote: string, action: string, done: boolean): { cells: readonly string[]; example: readonly string[] } {
  return { cells: [name, promote, action, ""], example: [done ? "✓" : ""] };
}

const CALENDAR: ResourceForm = {
  slug: "hvac-marketing-calendar",
  title: "HVAC marketing calendar",
  metaTitle: "HVAC Marketing Calendar: Free Printable 12-Month Plan",
  metaDescription:
    "A printable 12-month HVAC marketing calendar: what to promote each month, one job to do, and a monthly checklist. Free PDF or Word, no sign-up.",
  kicker: "12-month plan",
  exampleKicker: "Filled-in example · one made-up shop, part way through the year",
  fileBase: "altair-hvac-marketing-calendar",
  summary: "What to promote each month, one job to do, and a short checklist to repeat every month.",
  lead: "HVAC work follows the weather, so the marketing has to run a season ahead of it. This one-page calendar says what to promote each month and gives you one job to do, so tune-up reminders go out before the rush and the slow months are planned for instead of waited out. It is written for a climate with a heating season and a cooling season; shift the months to match yours.",
  question: "What should an HVAC company be promoting each month?",
  fields: [
    { label: "Year", example: "2026 (sample)" },
    { label: "Who owns this", example: "Office manager (sample)" },
  ],
  sections: [
    {
      kind: "table",
      title: "The year",
      columns: CALENDAR_COLUMNS,
      widths: CALENDAR_WIDTHS,
      rows: [
        month("January", "Heating repairs; filters and humidifiers", "Thank last year's install customers and ask each one for a review.", true),
        month("February", "Maintenance agreements, before spring", "Contact every customer whose agreement renews this spring.", true),
        month("March", "Cooling tune-ups, early booking", "Send the spring tune-up reminder to every past customer.", true),
        month("April", "Cooling tune-ups; quotes on older systems", "Book the agreement visits. Offer a replacement quote on older systems.", true),
        month("May", "Last tune-up openings before the heat", "Stock the trucks for cooling season.", false),
        month("June", "Fast AC repair", "Ask for a review on every finished job while the customer is happy.", false),
        month("July", "AC repair and replacement", "Follow up on every open replacement quote.", false),
        month("August", "Indoor air quality and airflow", "Clean up the customer list and plan the fall reminder.", false),
        month("September", "Heating tune-ups, early booking", "Send the fall tune-up reminder to every past customer.", false),
        month("October", "Furnace safety checks", "Book the agreement visits. Stock the trucks for heating season.", false),
        month("November", "Fast heating repair; thermostats", "Follow up on every open furnace quote.", false),
        month("December", "Agreement renewals; filter changes", "Review the year: the slow months, and what each lead source brought in.", false),
      ],
    },
    {
      kind: "checks",
      title: "Every month",
      items: [
        { text: "Asked for a review on finished jobs" },
        { text: "Added a recent job photo to the Google Business Profile" },
        { text: "Followed up on every open estimate" },
        { text: "Sent reminders to customers due for maintenance" },
        { text: "Wrote down where each new customer heard about us" },
      ],
    },
    { kind: "lines", title: "Notes for next year", count: 4, example: ["Spring reminder went out late. Send it the first week of March next year."] },
  ],
  sheetNote: "Written for a climate with a heating season and a cooling season. Shift the months to match your weather.",
  signatures: [],
  howToUse: [
    "Print the calendar and put it where the office will see it, or download the Word file and change the months to match your weather.",
    "At the start of each month, read that month's row: what to promote on your website, your Google listing and your trucks, and the one job to get done.",
    "Tick Done when the job is finished.",
    "Run the Every month checklist in the last week of the month.",
    "In December, write what you would change under Notes for next year, and start a new sheet.",
  ],
  guide: [
    {
      id: "season-ahead",
      title: "Market one season ahead",
      paragraphs: [
        "By the first hot week, people with a broken air conditioner call whoever they find first. The customers you can plan for are the ones you reached before the heat: a tune-up reminder in March fills April and May, and those visits are where next summer's repairs and replacements get found early.",
        "The same holds in the fall. A reminder in September fills October, before the first cold morning fills the phone with no-heat calls.",
      ],
    },
    {
      id: "past-customers",
      title: "Start with the customers you already have",
      paragraphs: [
        "The cheapest job to win is from someone who has already paid you once. Every row of the calendar has a job that reaches past customers before it reaches strangers: a reminder, a follow-up on a quote, a request for a review.",
      ],
      bullets: [
        "A tune-up reminder to past customers costs almost nothing to send.",
        "An open estimate is a customer who already wanted the work.",
        "A review asked for at the job is the one that gets written.",
      ],
    },
    {
      id: "measure",
      title: "Write down where each customer came from",
      paragraphs: [
        "Ask every new customer how they found you and write it down. After a year you will know which things brought in work and which only cost money, and next year's calendar gets shorter and better.",
      ],
    },
  ],
  faq: [
    {
      question: "When should an HVAC company send tune-up reminders?",
      answer:
        "A season ahead: cooling tune-up reminders in early spring and heating tune-up reminders in early fall, before the first hot or cold week fills the schedule with repair calls.",
    },
    {
      question: "What should an HVAC company promote in the slow months?",
      answer:
        "Work that does not depend on a breakdown: maintenance agreements, tune-ups, indoor air quality, and replacement quotes for older systems. The slow months are also when to follow up on open estimates and ask for reviews.",
    },
    {
      question: "How much should an HVAC company spend on marketing?",
      answer:
        "That depends on your margins and how full your schedule is, and this page does not quote an industry figure. Start with the jobs on this calendar that cost almost nothing, track where each new customer came from, and spend on what the numbers show is working.",
    },
    {
      question: "Does this calendar work in a hot or mild climate?",
      answer:
        "Yes, with the months shifted. Download the Word file and move the tune-up and reminder rows to sit a few weeks ahead of your own busy season.",
    },
    {
      question: "What is the most useful thing to do every month?",
      answer:
        "Follow up on every open estimate and ask every happy customer for a review. Both reach people who already know you, and both are easy to forget in a busy month.",
    },
  ],
  related: [
    { href: "/resources/forms/hvac-tune-up-checklist", title: "HVAC tune-up checklist", text: "The visit report to leave with the customers those reminders bring in." },
    { href: "/resources/calculators/maintenance-agreement", title: "Maintenance agreement pricing calculator", text: "Price the agreement the calendar promotes, from what it costs you to serve." },
    { href: "/resources/calculators/break-even", title: "Break-even calculator", text: "How many jobs a month the slow season has to bring in to cover its costs." },
  ],
};

/* ================================================ refrigerant records */

/**
 * The two refrigerant forms list the record items the federal rules name.
 * Each item was checked against the rule text in the Code of Federal
 * Regulations (annual edition revised as of July 1, 2025, on govinfo.gov) on
 * December 8, 2026. The forms do not restate thresholds or deadlines beyond
 * what those sections say, and the page tells the reader to check the
 * current rule.
 */
const CFR_82_156: FormSource = {
  label: "40 CFR 82.156(a)(3), Proper evacuation of refrigerant from appliances: recordkeeping",
  detail:
    "Technicians evacuating refrigerant from appliances with a full charge of more than 5 and less than 50 pounds for disposal must keep, for three years: the company name, location of the appliance, date of recovery and type of refrigerant recovered for each appliance; the total quantity recovered by type in each calendar month; and the quantity by type transferred for reclamation or destruction, to whom, and the date.",
  href: "https://www.govinfo.gov/content/pkg/CFR-2025-title40-vol21/pdf/CFR-2025-title40-vol21-sec82-156.pdf",
};
const CFR_82_157: FormSource = {
  label: "40 CFR 82.157, Appliance maintenance and leak repair",
  detail:
    "Applies to appliances with a full charge of 50 or more pounds of a class I or class II (ozone-depleting) refrigerant. Paragraph (l)(2) lists the record for each service; someone other than the owner who does the work must give the owner items (i) through (vi). Paragraph (l)(3) and (l)(5) list the leak inspection and verification test records. Records are kept at least three years.",
  href: "https://www.govinfo.gov/content/pkg/CFR-2025-title40-vol21/pdf/CFR-2025-title40-vol21-sec82-157.pdf",
};
const CFR_84_106: FormSource = {
  label: "40 CFR 84.106, Leak repair (HFC refrigerants)",
  detail:
    "Applies as of January 1, 2026 to appliances with a full charge of 15 or more pounds of a refrigerant containing a regulated substance or a substitute with a global warming potential above 53. It does not apply to appliances used for residential and light commercial air conditioning and heat pumps. Paragraph (l)(2) lists the record for each service, and (l)(4) says someone other than the owner who does the work must give the owner items (i) through (vi).",
  href: "https://www.govinfo.gov/content/pkg/CFR-2025-title40-vol21/pdf/CFR-2025-title40-vol21-sec84-106.pdf",
};
const EPA_608_RECORDS: FormSource = {
  label: "U.S. EPA, Recordkeeping and reporting requirements for stationary refrigeration",
  detail: "EPA's plain-language summary of what technicians and owners must keep under Section 608.",
  href: "https://www.epa.gov/section608/recordkeeping-and-reporting-requirements-stationary-refrigeration",
};

const RULE_NOTICE =
  "This form lists the record items the federal rule names, so nothing gets left off. It is not legal advice, and filling it in does not by itself mean you comply. Rules change and some states add their own, so read the current rule (linked under Sources) or ask your EPA region before you rely on it.";

const blank = (count: number): { cells: readonly string[] } => ({ cells: Array.from({ length: count }, () => "") });
const entry = (...example: string[]): { cells: readonly string[]; example: readonly string[] } => ({ cells: example.map(() => ""), example });

const RECOVERY_LOG: ResourceForm = {
  slug: "refrigerant-recovery-log",
  title: "Refrigerant recovery log",
  metaTitle: "Refrigerant Recovery Log: Free Printable EPA 608 Record",
  metaDescription:
    "A printable refrigerant recovery log with the items 40 CFR 82.156 names for disposed appliances: date, location, type, monthly totals and transfers.",
  kicker: "Disposal recovery record · keep three years",
  exampleKicker: "Filled-in example · one made-up month",
  fileBase: "altair-refrigerant-recovery-log",
  summary: "The monthly record of refrigerant recovered from equipment you remove: date, location, type, totals and where it went.",
  lead: "When you pull out an old system, the refrigerant you recover has to be written down. This one-page monthly log has a line for each appliance you disposed of, the month's totals by refrigerant type, and where the recovered refrigerant went, which are the items the federal rule names for appliances holding more than 5 and less than 50 pounds. Keep each month's sheet for three years.",
  question: "What do I have to write down when I recover refrigerant from a system I am removing?",
  fields: [
    { label: "Month and year", example: "April 2026 (sample)" },
    { label: "Technician", example: "M. Ortiz (sample)" },
  ],
  sections: [
    {
      kind: "table",
      title: "Refrigerant recovered from disposed appliances",
      note: "One line for each appliance removed.",
      columns: ["Date of recovery", "Location of the appliance", "Refrigerant type", "Pounds"],
      widths: [1.6, 4.6, 1.6, 1],
      rows: [
        entry("April 6", "123 Example St (sample)", "R-410A", "6.5"),
        entry("April 14", "45 Sample Ave (sample)", "R-22", "5.0"),
        entry("April 22", "9 Demo Ct (sample)", "R-410A", "7.5"),
        ...Array.from({ length: 13 }, () => blank(4)),
      ],
    },
    {
      kind: "table",
      title: "Total recovered this month, by type",
      columns: ["Refrigerant type", "Pounds", "Refrigerant type", "Pounds"],
      widths: [3, 1.4, 3, 1.4],
      rows: [entry("R-410A", "14.0", "R-22", "5.0"), blank(4)],
    },
    {
      kind: "table",
      title: "Sent for reclamation or destruction",
      columns: ["Date of transfer", "Refrigerant type", "Pounds", "Transferred to"],
      widths: [1.6, 1.6, 1, 4.6],
      rows: [entry("April 30", "R-22", "5.0", "Example Supply reclaim program (sample)"), blank(4), blank(4)],
    },
  ],
  fullWidthTables: true,
  sheetNote: "Lists the items in 40 CFR 82.156(a)(3) for disposed appliances with a full charge of more than 5 and less than 50 pounds. Keep for three years.",
  signatures: ["Completed by", "Date"],
  notice: RULE_NOTICE,
  sources: [CFR_82_156, EPA_608_RECORDS],
  sourcesChecked: "December 8, 2026",
  howToUse: [
    "Type your company name above the sheet. The rule asks for the company name on the record, and it prints at the top.",
    "Print one sheet for each month, or one per truck per month if that is how your shop works.",
    "Each time a system is removed, write the date, the address, the refrigerant type and the pounds recovered. Weigh the recovery cylinder before and after to get the pounds.",
    "At the end of the month, add up the pounds for each refrigerant type.",
    "When recovered refrigerant goes to a reclaimer or your supply house's program, write the date, the type, the pounds and who took it. Keep the sheet for three years.",
  ],
  guide: [
    {
      id: "who",
      title: "Who has to keep this record",
      paragraphs: [
        "The rule covers technicians who evacuate refrigerant from an appliance with a full charge of more than 5 and less than 50 pounds when that appliance is being disposed of. Most residential split systems and many light commercial units fall in that range, so a shop that replaces equipment is doing this every week.",
        "Since January 1, 2018 the section has applied to substitute refrigerants such as HFCs as well as the older ozone-depleting ones, so it covers R-410A as well as R-22.",
      ],
    },
    {
      id: "items",
      title: "What the rule says to write down",
      paragraphs: ["The section names three things, and the sheet has a block for each:"],
      bullets: [
        "For each appliance: the company name, the location of the appliance, the date of recovery and the type of refrigerant recovered.",
        "For each calendar month: the total quantity of refrigerant recovered from all disposed appliances, by type.",
        "For refrigerant sent away: the quantity by type transferred for reclamation or destruction, the person it was transferred to, and the date.",
      ],
    },
    {
      id: "habit",
      title: "Making it a habit",
      paragraphs: [
        "The record is easy to keep on the day and hard to rebuild later. Keep the sheet on a clipboard with the recovery machine, weigh the cylinder before and after every recovery, and write the line before the old unit goes on the truck.",
      ],
    },
  ],
  faq: [
    {
      question: "Do I have to keep records when I recover refrigerant from a residential system?",
      answer:
        "When the system is being disposed of and its full charge is more than 5 and less than 50 pounds, 40 CFR 82.156(a)(3) says the technician must keep records for three years. Most residential split systems are in that range.",
    },
    {
      question: "What has to be on a refrigerant recovery record?",
      answer:
        "The company name, the location of the appliance, the date of recovery and the type of refrigerant for each appliance; the total recovered each calendar month by type; and the quantity by type sent for reclamation or destruction, who it went to, and the date.",
    },
    {
      question: "How long do I keep refrigerant recovery records?",
      answer: "Three years, under 40 CFR 82.156(a)(3).",
    },
    {
      question: "Does this apply to R-410A and other HFCs?",
      answer:
        "Yes. Since January 1, 2018 the section applies to appliances containing ozone-depleting refrigerants or non-exempt substitute refrigerants, which includes HFCs such as R-410A.",
    },
    {
      question: "Is this the same as the leak repair records for large systems?",
      answer:
        "No. Leak rate and repair records are a separate rule for larger appliances and are mainly the owner's to keep. The refrigerant service record on this site covers what a servicing company hands the owner in that case.",
    },
  ],
  related: [
    { href: "/resources/forms/refrigerant-service-record", title: "Refrigerant service record", text: "What you hand the owner after servicing a larger system that falls under the leak repair rules." },
    { href: "/resources/forms/hvac-service-van-stocking-list", title: "HVAC service van stocking list", text: "Includes the recovery cylinder, so one is always on the truck and in date." },
    { href: "/resources/forms/hvac-tune-up-checklist", title: "HVAC tune-up checklist", text: "The visit report with the readings, for the systems you keep running." },
  ],
};

const SERVICE_RECORD: ResourceForm = {
  slug: "refrigerant-service-record",
  title: "Refrigerant service record",
  metaTitle: "Refrigerant Service Record and Leak Inspection Form",
  metaDescription:
    "A printable refrigerant service record for systems under EPA leak repair rules: the items a servicing company gives the owner, with leak inspection lines.",
  kicker: "Service record for the owner or operator",
  exampleKicker: "Filled-in example · one made-up service call",
  fileBase: "altair-refrigerant-service-record",
  summary: "The record a servicing company hands the owner of a larger system: what was serviced, refrigerant added or removed, and leak inspection results.",
  lead: "When you add or remove refrigerant on a larger commercial system, the leak repair rules say you must hand the owner a record of the work, because the owner has to calculate a leak rate from it. This one-page form has a box for each item the rules list for the servicing company, plus the leak inspection and verification test details, so the customer gets everything they need in one sheet.",
  question: "What record do I have to give the owner after adding refrigerant to a large system?",
  fields: [
    { label: "Appliance (name or ID)", example: "Rooftop unit 3 (sample)" },
    { label: "Location", example: "500 Example Blvd (sample)" },
    { label: "Owner or operator", example: "Example Market (sample)" },
    { label: "Date of service", example: "May 12, 2026 (sample)" },
    { label: "Performed by", example: "M. Ortiz (sample)" },
    { label: "Service company", example: "Example Heating & Air (sample)" },
  ],
  sections: [
    {
      kind: "table",
      title: "Work performed",
      note: "Each part of the appliance worked on, and what was done to it.",
      columns: ["Part of the appliance", "Type of service or repair"],
      widths: [3, 5],
      rows: [entry("Condenser coil, circuit 2", "Leak found at a return bend. Brazed repair."), entry("Filter drier, circuit 2", "Replaced after the repair."), blank(2), blank(2)],
    },
    {
      kind: "table",
      title: "Refrigerant",
      columns: ["Refrigerant type", "Pounds added", "Pounds removed"],
      widths: [4, 2, 2],
      rows: [entry("R-410A", "6.0", "0"), blank(3)],
    },
    {
      kind: "table",
      title: "Leak inspection",
      columns: ["Date of inspection", "Method used", "Location of each leak found"],
      widths: [1.8, 2.6, 3.6],
      rows: [entry("May 12", "Electronic detector, soap solution", "Return bend, condenser circuit 2"), blank(3)],
    },
    {
      kind: "checks",
      title: "Certification",
      items: [{ text: "All visible and accessible parts of the appliance were inspected" }],
    },
    {
      kind: "table",
      title: "Verification tests after repair",
      columns: ["Date", "Location of the repaired leak", "Type of test", "Result"],
      widths: [1.4, 3, 2.2, 1.4],
      rows: [entry("May 12", "Return bend, condenser circuit 2", "Initial: nitrogen pressure test", "Held"), entry("May 19", "Return bend, condenser circuit 2", "Follow-up: electronic detector", "No leak"), blank(4)],
    },
  ],
  fullWidthTables: true,
  sheetNote: "Lists items (i) through (vi) of 40 CFR 82.157(l)(2) and 84.106(l)(2), and the leak inspection and verification test details. The full charge and the leak rate are the owner's to record.",
  signatures: ["Technician", "Received by owner or operator"],
  notice: RULE_NOTICE,
  sources: [CFR_82_157, CFR_84_106, EPA_608_RECORDS],
  sourcesChecked: "December 8, 2026",
  howToUse: [
    "Type your company name above the sheet so it prints at the top.",
    "Fill in the appliance, its location, the owner, the date and the technician's name.",
    "List each part worked on and what was done, then the type and pounds of refrigerant added or removed.",
    "If you did a leak inspection or a verification test, fill in those blocks and tick the certification.",
    "Give the sheet to the owner or operator at the end of the visit and keep a copy with the job.",
  ],
  guide: [
    {
      id: "which-systems",
      title: "Which systems this is for",
      paragraphs: [
        "Two federal rules ask the servicing company to hand the owner a record. One covers appliances with a full charge of 50 or more pounds of an ozone-depleting refrigerant such as R-22. The other, which applies as of January 1, 2026, covers appliances with 15 or more pounds of a refrigerant containing an HFC or a substitute with a global warming potential above 53.",
        "The HFC rule does not apply to appliances used for residential and light commercial air conditioning and heat pumps. So this form is for supermarket racks, walk-ins, chillers, larger rooftop and process equipment, not for a house.",
      ],
    },
    {
      id: "whose-job",
      title: "What is yours to record and what is the owner's",
      paragraphs: [
        "Under both rules the owner or operator is responsible for the leak rate. Your part, when you do the work, is to give them the record they calculate it from. The rules list eight items for the owner's record; the servicing company provides the first six:",
      ],
      bullets: [
        "The identity and location of the appliance.",
        "The date of the service.",
        "The part or parts of the appliance worked on.",
        "The type of service or repair done to each part.",
        "The name of the person doing the work.",
        "The amount and type of refrigerant added, or removed on disposal.",
      ],
    },
    {
      id: "inspections",
      title: "Leak inspections and verification tests",
      paragraphs: [
        "If you conduct a leak inspection, the rule for ozone-depleting refrigerants says the record includes the date, the method used, the location of each leak found, and a certification that all visible and accessible parts were inspected, and that the technician gives it to the owner. Verification test records include the dates, the location of each repaired leak tested, the type of test and the result.",
      ],
    },
  ],
  faq: [
    {
      question: "What do I have to give the owner after adding refrigerant to a large system?",
      answer:
        "A record with the identity and location of the appliance, the date, the parts worked on, the type of service on each part, the name of the person who did the work, and the amount and type of refrigerant added or removed. These are items (i) through (vi) of 40 CFR 82.157(l)(2) and 84.106(l)(2).",
    },
    {
      question: "Who calculates the leak rate, the technician or the owner?",
      answer:
        "The owner or operator. Both rules say the owner or operator must calculate the leak rate each time refrigerant is added, using the documentation the person who did the work gives them.",
    },
    {
      question: "Does this apply to residential air conditioners?",
      answer:
        "The HFC leak repair rule, 40 CFR 84.106, says it does not apply to appliances used for the residential and light commercial air conditioning and heat pump subsector. The older rule, 82.157, applies only at 50 pounds or more of an ozone-depleting refrigerant.",
    },
    {
      question: "How long are these records kept?",
      answer: "Both sections say the records must be kept for at least three years, in electronic or paper form.",
    },
    {
      question: "What goes on a leak inspection record?",
      answer:
        "The date of the inspection, the method or methods used, a list of the location of each leak found, and a certification that all visible and accessible parts of the appliance were inspected.",
    },
  ],
  related: [
    { href: "/resources/forms/refrigerant-recovery-log", title: "Refrigerant recovery log", text: "The monthly record of refrigerant recovered from equipment you remove." },
    { href: "/resources/forms/hvac-tune-up-checklist", title: "HVAC tune-up checklist", text: "The maintenance visit report, with a readings table." },
    { href: "/resources/calculators/callback-cost", title: "Callback cost calculator", text: "What a return trip to a leaking system costs you." },
  ],
};

export const RESOURCE_FORMS: readonly ResourceForm[] = [TUNE_UP, VAN_STOCK, INTERVIEW, CALENDAR, RECOVERY_LOG, SERVICE_RECORD];

export function findResourceForm(slug: string): ResourceForm | null {
  return RESOURCE_FORMS.find((form) => form.slug === slug) ?? null;
}
