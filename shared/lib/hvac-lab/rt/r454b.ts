/**
 * R-454B saturation pressures, for the rooftop's gauges. R-454B is a blend with a little glide: at one pressure the
 * liquid boils (bubble) about 2 °F below where the vapor condenses (dew). Suction is read against dew, the liquid
 * line against bubble.
 *
 * [M] Chemours, "Thermodynamic Properties of Opteon XL41 (R-454B)", engineering units (03/2022), saturation table:
 * liquid and vapor pressures, psia, every 10 °F; converted to psig (minus 14.696). Linear between rows.
 *
 * Pure module.
 */
const ATM = 14.696;
// [M] t °F, bubble (liquid) psia, dew (vapor) psia.
const TABLE: readonly (readonly [number, number, number])[] = [
  [0, 59.97, 57.38],
  [10, 73.24, 70.14],
  [20, 88.64, 84.97],
  [30, 106.37, 102.08],
  [40, 126.66, 121.68],
  [50, 149.74, 144.01],
  [60, 175.84, 169.31],
  [70, 205.2, 197.84],
  [80, 238.08, 229.86],
  [90, 274.74, 265.66],
  [100, 315.47, 305.56],
  [110, 360.57, 349.89],
  [120, 410.36, 399.03],
  [130, 465.17, 453.41],
  [140, 525.41, 513.54],
  [150, 591.52, 580.09],
];

function lerp(x: number, from: 0 | 1 | 2, to: 0 | 1 | 2): number {
  const rows = TABLE;
  const key = (r: readonly [number, number, number]) => (from === 0 ? r[0] : r[from]);
  const val = (r: readonly [number, number, number]) => (to === 0 ? r[0] : r[to]);
  if (x <= key(rows[0])) return val(rows[0]);
  for (let i = 1; i < rows.length; i += 1) {
    if (x <= key(rows[i])) {
      const t = (x - key(rows[i - 1])) / (key(rows[i]) - key(rows[i - 1]));
      return val(rows[i - 1]) + t * (val(rows[i]) - val(rows[i - 1]));
    }
  }
  const a = rows[rows.length - 2];
  const b = rows[rows.length - 1];
  return val(b) + ((x - key(b)) / (key(b) - key(a))) * (val(b) - val(a));
}

/** Suction gauge, psig, for a saturated suction (dew) temperature. */
export const dewPsig = (f: number) => lerp(f, 0, 2) - ATM;
/** Liquid / discharge gauge, psig, for a saturated condensing (bubble) temperature. */
export const bubblePsig = (f: number) => lerp(f, 0, 1) - ATM;
/** The dew temperature for a suction reading (superheat = suction line temperature minus this). */
export const dewF = (psig: number) => lerp(psig + ATM, 2, 0);
/** The bubble temperature for a liquid reading (subcooling = this minus the liquid line temperature). */
export const bubbleF = (psig: number) => lerp(psig + ATM, 1, 0);
