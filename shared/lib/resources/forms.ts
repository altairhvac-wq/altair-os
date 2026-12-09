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

export const RESOURCE_FORMS: readonly ResourceForm[] = [TUNE_UP, VAN_STOCK];

export function findResourceForm(slug: string): ResourceForm | null {
  return RESOURCE_FORMS.find((form) => form.slug === slug) ?? null;
}
