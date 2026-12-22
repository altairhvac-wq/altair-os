/**
 * R-404A saturation pressures, for the walk-in's gauges. A near-azeotrope: liquid (bubble) and vapor (dew) differ by
 * under 1 psi, but the gauges still read suction against dew and the liquid line against bubble.
 *
 * [M] Arkema, "Forane 404A Thermodynamic Properties (Saturation), ENG", generated from NIST REFPROP 9.0: liquid and
 * vapor pressures in psia every 10 F (the 10 F row fell on a page break in the extracted text: taken back one step from the 11 and 12 F rows);
 * converted to psig (minus 14.696). Linear between rows.
 *
 * Pure module.
 */
const ATM = 14.696;
// [M] t F, bubble (liquid) psia, dew (vapor) psia.
const TABLE: readonly (readonly [number, number, number])[] = [
  [-50, 14.39, 13.87],
  [-40, 18.66, 18.05],
  [-30, 23.87, 23.16],
  [-20, 30.14, 29.33],
  [-10, 37.61, 36.69],
  [0, 46.42, 45.39],
  [10, 56.7, 55.57], // the page break lost 9-10 F: 11 F minus the 11-to-12 F step
  [20, 68.68, 67.42],
  [30, 82.45, 81.07],
  [40, 98.2, 96.7],
  [50, 116.1, 114.5],
  [60, 136.4, 134.6],
  [70, 159.1, 157.3],
  [80, 184.6, 182.7],
  [90, 213.1, 211.1],
  [100, 244.7, 242.6],
  [110, 279.8, 277.6],
  [120, 318.5, 316.4],
  [130, 361.3, 359.1],
  [140, 408.4, 406.4],
  [150, 460.4, 458.6],
  [160, 518.1, 516.9],
];

function lerp(x: number, from: 0 | 1 | 2, to: 0 | 1 | 2): number {
  const key = (r: readonly [number, number, number]) => r[from];
  const val = (r: readonly [number, number, number]) => r[to];
  if (x <= key(TABLE[0])) return val(TABLE[0]);
  for (let i = 1; i < TABLE.length; i += 1) {
    if (x <= key(TABLE[i])) {
      const t = (x - key(TABLE[i - 1])) / (key(TABLE[i]) - key(TABLE[i - 1]));
      return val(TABLE[i - 1]) + t * (val(TABLE[i]) - val(TABLE[i - 1]));
    }
  }
  return val(TABLE[TABLE.length - 1]);
}

/** Suction gauge, psig, for a saturated suction (dew) temperature. */
export const dewPsig = (f: number) => lerp(f, 0, 2) - ATM;
/** Liquid / discharge gauge, psig, for a saturated condensing (bubble) temperature. */
export const bubblePsig = (f: number) => lerp(f, 0, 1) - ATM;
export const dewF = (psig: number) => lerp(psig + ATM, 2, 0);
export const bubbleF = (psig: number) => lerp(psig + ATM, 1, 0);
