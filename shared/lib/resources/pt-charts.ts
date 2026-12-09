/**
 * Pressure-temperature charts and the lookups over them: /resources/pt-chart/<id>
 * and /resources/superheat-subcooling-calculator.
 *
 * ============ WHERE THE NUMBERS COME FROM ============
 * Every pressure below is a published figure, copied from the publisher's
 * chart by a script reading the PDF's text (none typed by hand, none
 * calculated), on December 8, 2026:
 *   - R-454B liquid and vapor, R-32, and R-410A liquid: Arkema, "Forane
 *     Refrigerants Pressure Temperature Chart" (PPC/SDC 05-2025), psig, in
 *     5 °F steps. Arkema states its data come from NIST REFPROP.
 *   - R-410A vapor: Honeywell, "Genetron Refrigerants Pressure Temperature
 *     Chart" (G525-002, 2010), column "AZ-20 410A", psig.
 *
 * ============ HOW THEY WERE CROSS-CHECKED ============
 * Against a second publisher, row by row (scratch script pt/check.py):
 *   - R-454B vs Chemours, "Thermodynamic Properties of Opteon XL41 (R-454B)"
 *     (psia minus 14.696): all 39 rows within 0.06 psi, both columns.
 *   - R-32 vs Daikin's "A1 vs. A2L Pressure Temperature Chart" (04-24): all
 *     24 shared rows within 0.1 psi.
 *   - R-410A liquid and vapor vs the same Daikin chart's liquid and vapor
 *     columns: all 24 shared rows identical.
 * Daikin's R-454B columns read higher than Arkema and Chemours (up to
 * 4.6 psi at 150 °F); the two that agree are used, and the page says charts
 * differ between publishers.
 *
 * Do not edit a number by hand. To add a refrigerant, add its rows from a
 * published chart, cross-check against a second publisher, and name both.
 */

/** One table row: temperature in °F, liquid (bubble) pressure in psig, vapor (dew) pressure in psig. */
export type PtRow = readonly [tempF: number, liquidPsig: number, vaporPsig: number];
export type PtColumn = "liquid" | "vapor";

const col = (column: PtColumn) => (column === "liquid" ? 1 : 2);

/** The saturation pressure at a temperature, read between rows; null outside the table. */
export function pressureAt(rows: readonly PtRow[], tempF: number, column: PtColumn): number | null {
  if (!Number.isFinite(tempF) || rows.length < 2) return null;
  const c = col(column);
  if (tempF < rows[0][0] || tempF > rows[rows.length - 1][0]) return null;
  for (let index = 1; index < rows.length; index += 1) {
    const low = rows[index - 1];
    const high = rows[index];
    if (tempF <= high[0]) {
      const span = high[0] - low[0];
      if (span <= 0) return high[c];
      return low[c] + ((tempF - low[0]) / span) * (high[c] - low[c]);
    }
  }
  return null;
}

/** The saturation temperature at a pressure, read between rows; null outside the table. */
export function tempAt(rows: readonly PtRow[], psig: number, column: PtColumn): number | null {
  if (!Number.isFinite(psig) || rows.length < 2) return null;
  const c = col(column);
  if (psig < rows[0][c] || psig > rows[rows.length - 1][c]) return null;
  for (let index = 1; index < rows.length; index += 1) {
    const low = rows[index - 1];
    const high = rows[index];
    if (psig <= high[c]) {
      const span = high[c] - low[c];
      if (span <= 0) return high[0];
      return low[0] + ((psig - low[c]) / span) * (high[0] - low[0]);
    }
  }
  return null;
}

export type SuperheatResult = { readonly saturationF: number; readonly superheatF: number };
export type SubcoolingResult = { readonly saturationF: number; readonly subcoolingF: number };

/**
 * Superheat = suction line temperature - saturation (dew) temperature at the
 * suction pressure. null when either reading is missing or the pressure is
 * outside the table.
 */
export function superheat(rows: readonly PtRow[], suctionPsig: number, suctionLineF: number): SuperheatResult | null {
  if (!Number.isFinite(suctionLineF)) return null;
  const saturationF = tempAt(rows, suctionPsig, "vapor");
  return saturationF === null ? null : { saturationF, superheatF: suctionLineF - saturationF };
}

/**
 * Subcooling = saturation (bubble) temperature at the liquid pressure -
 * liquid line temperature.
 */
export function subcooling(rows: readonly PtRow[], liquidPsig: number, liquidLineF: number): SubcoolingResult | null {
  if (!Number.isFinite(liquidLineF)) return null;
  const saturationF = tempAt(rows, liquidPsig, "liquid");
  return saturationF === null ? null : { saturationF, subcoolingF: saturationF - liquidLineF };
}

/** A table is usable when temperatures and both pressure columns strictly rise and vapor never exceeds liquid. */
export function tableProblems(rows: readonly PtRow[]): string[] {
  const problems: string[] = [];
  rows.forEach((row, index) => {
    if (row[2] > row[1] + 1e-9) problems.push(`row ${row[0]}°F: vapor pressure is above liquid pressure`);
    if (index === 0) return;
    const before = rows[index - 1];
    if (!(row[0] > before[0])) problems.push(`row ${row[0]}°F: temperature does not rise`);
    if (!(row[1] > before[1])) problems.push(`row ${row[0]}°F: liquid pressure does not rise`);
    if (!(row[2] > before[2])) problems.push(`row ${row[0]}°F: vapor pressure does not rise`);
  });
  return problems;
}

/** One decimal, for a temperature or a pressure read between rows. */
export function oneDecimal(value: number): string {
  return (Math.round((value + (value >= 0 ? 1e-9 : -1e-9)) * 10) / 10).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/* ================================================================ the charts */

const R454B_ROWS: readonly PtRow[] = [
  [-40, 9.5, 8.4], [-35, 12.7, 11.4], [-30, 16.2, 14.8], [-25, 20.1, 18.5], [-20, 24.3, 22.6], [-15, 28.9, 27.0],
  [-10, 33.9, 31.8], [-5, 39.4, 37.0], [0, 45.3, 42.7], [5, 51.7, 48.8], [10, 58.5, 55.4], [15, 66.0, 62.6],
  [20, 73.9, 70.3], [25, 82.5, 78.5], [30, 91.7, 87.4], [35, 101.5, 96.9], [40, 112.0, 107.0], [45, 123.1, 117.8],
  [50, 135.0, 129.3], [55, 147.7, 141.6], [60, 161.1, 154.6], [65, 175.4, 168.5], [70, 190.5, 183.1], [75, 206.5, 198.7],
  [80, 223.4, 215.2], [85, 241.2, 232.6], [90, 260.1, 251.0], [95, 279.9, 270.4], [100, 300.8, 290.9], [105, 322.8, 312.5],
  [110, 345.9, 335.2], [115, 370.2, 359.1], [120, 395.7, 384.3], [125, 422.4, 410.8], [130, 450.5, 438.7], [135, 479.9, 468.0],
  [140, 510.7, 498.8], [145, 543.0, 531.3], [150, 576.8, 565.4],
];

const R32_ROWS: readonly PtRow[] = [
  [-40, 11.0, 11.0], [-35, 14.4, 14.4], [-30, 18.2, 18.2], [-25, 22.3, 22.3], [-20, 26.8, 26.8], [-15, 31.7, 31.7],
  [-10, 37.1, 37.1], [-5, 42.9, 42.9], [0, 49.3, 49.3], [5, 56.1, 56.1], [10, 63.5, 63.5], [15, 71.4, 71.4],
  [20, 80.0, 80.0], [25, 89.2, 89.2], [30, 99.1, 99.1], [35, 109.7, 109.7], [40, 121.0, 121.0], [45, 133.0, 133.0],
  [50, 145.9, 145.9], [55, 159.5, 159.5], [60, 174.1, 174.1], [65, 189.5, 189.5], [70, 205.8, 205.8], [75, 223.2, 223.2],
  [80, 241.5, 241.5], [85, 260.9, 260.9], [90, 281.3, 281.3], [95, 302.9, 302.9], [100, 325.7, 325.7], [105, 349.7, 349.7],
  [110, 374.9, 374.9], [115, 401.4, 401.4], [120, 429.3, 429.3], [125, 458.7, 458.7], [130, 489.5, 489.5], [135, 521.8, 521.8],
  [140, 555.8, 555.8], [145, 591.4, 591.4], [150, 628.8, 628.8],
];

const R410A_ROWS: readonly PtRow[] = [
  [-40, 10.8, 10.7], [-35, 14.1, 14.0], [-30, 17.8, 17.7], [-25, 21.9, 21.8], [-20, 26.3, 26.2], [-15, 31.2, 31.0],
  [-10, 36.5, 36.3], [-5, 42.2, 42.0], [0, 48.4, 48.2], [5, 55.2, 54.9], [10, 62.4, 62.2], [15, 70.3, 70.0],
  [20, 78.7, 78.4], [25, 87.7, 87.4], [30, 97.4, 97.0], [35, 107.7, 107.3], [40, 118.8, 118.4], [45, 130.6, 130.1],
  [50, 143.2, 142.6], [55, 156.5, 156.0], [60, 170.7, 170.1], [65, 185.8, 185.1], [70, 201.8, 201.1], [75, 218.7, 217.9],
  [80, 236.5, 235.8], [85, 255.4, 254.6], [90, 275.4, 274.5], [95, 296.4, 295.5], [100, 318.6, 317.6], [105, 341.9, 340.9],
  [110, 366.4, 365.4], [115, 392.3, 391.2], [120, 419.4, 418.3], [125, 447.9, 446.8], [130, 477.9, 476.8], [135, 509.4, 508.3],
  [140, 542.5, 541.4], [145, 577.3, 576.3], [150, 613.9, 613.0],
];

export type PtRefrigerantId = "r-454b" | "r-32" | "r-410a";

export type PtSource = { readonly label: string; readonly detail: string; readonly href: string };

export type PtRefrigerant = {
  readonly id: PtRefrigerantId;
  /** "R-454B" */
  readonly name: string;
  /** True when liquid and vapor pressures differ (a blend with glide). */
  readonly blend: boolean;
  /** ASHRAE 34 safety class. */
  readonly safety: "A1" | "A2L";
  readonly what: string;
  readonly rows: readonly PtRow[];
  readonly sources: readonly PtSource[];
  readonly crossCheck: string;
};

const ARKEMA: PtSource = {
  label: "Arkema, Forane Refrigerants Pressure Temperature Chart (05-2025)",
  detail: "Saturation pressures in psig in 5 °F steps. Arkema states the data were generated with NIST REFPROP.",
  href: "https://forane.arkema.com/files/live/sites/shared_arkema/files/downloads/fluorochemicals/Forane%20Ref%20PT%20Regular%20Chart%20EN",
};
const CHEMOURS: PtSource = {
  label: "Chemours, Thermodynamic Properties of Opteon XL41 (R-454B), Engineering Units (8/23)",
  detail: "Saturation pressures in psia in 1 °F steps, used as the cross-check.",
  href: "https://opteon.com/es/-/media/files/opteon/opteon-xl41-thermo-properties-eng-031522.pdf?rev=-1",
};
const DAIKIN: PtSource = {
  label: "Daikin, A1 vs. A2L Pressure Temperature Chart USA (04-24)",
  detail: "Saturation pressures in psig for R-410A, R-32 and R-454B, used as the cross-check. Read from a copy hosted by a distributor.",
  href: "https://www.chadwellsupply.com/globalassets/articles-pk/a2l/a2lptc-usa_04-24.pdf",
};
const HONEYWELL: PtSource = {
  label: "Honeywell, Genetron Refrigerants Pressure Temperature Chart (G525-002, 2010)",
  detail: "The AZ-20 (R-410A) column in psig in 5 °F steps. Read from a copy hosted by a distributor.",
  href: "https://www.rsd.net/fx/pdf/suite/honeywell_genetron/Genetron_All_Products_PT_Chart.pdf",
};

export const PT_REFRIGERANTS: readonly PtRefrigerant[] = [
  {
    id: "r-454b",
    name: "R-454B",
    blend: true,
    safety: "A2L",
    what: "A blend of R-32 and R-1234yf used in new residential and light commercial air conditioners and heat pumps in place of R-410A. It is mildly flammable (class A2L).",
    rows: R454B_ROWS,
    sources: [ARKEMA, CHEMOURS],
    crossCheck: "Checked row by row against Chemours' Opteon XL41 property table: all 39 rows agree within 0.1 psi in both columns.",
  },
  {
    id: "r-32",
    name: "R-32",
    blend: false,
    safety: "A2L",
    what: "A single-component refrigerant used in new air conditioners, heat pumps and mini-splits. It has no glide, so one pressure goes with each temperature. It is mildly flammable (class A2L).",
    rows: R32_ROWS,
    sources: [ARKEMA, DAIKIN],
    crossCheck: "Checked against Daikin's chart: all 24 shared rows agree within 0.1 psi.",
  },
  {
    id: "r-410a",
    name: "R-410A",
    blend: true,
    safety: "A1",
    what: "A blend of R-32 and R-125 used in most residential and light commercial systems installed before the move to R-454B and R-32. Its glide is very small, so many charts print one column.",
    rows: R410A_ROWS,
    sources: [ARKEMA, HONEYWELL, DAIKIN],
    crossCheck: "Liquid pressures are Arkema's and vapor pressures are Honeywell's; both match the liquid and vapor columns of Daikin's chart exactly on all 24 shared rows.",
  },
];

export function ptRefrigerant(id: string): PtRefrigerant | null {
  return PT_REFRIGERANTS.find((entry) => entry.id === id) ?? null;
}
