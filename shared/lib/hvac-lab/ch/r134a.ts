/**
 * R-134a saturation pressure (psig) from Carrier's own table for the 19XR: Form 19XR-CLT-24SS (Start-Up, Operation, and
 * Maintenance, 9-23), Table 5, 0 to 140 F every 2 F. One correction: the source prints 86.17 psig at 80 F, a transposed
 * 86.71 (Arkema's NIST REFPROP table gives 101.4 psia = 86.7 psig, and the neighbouring rows agree).
 * A pure substance: dew and bubble are the same. Linear between rows; clamped to the table's ends.
 *
 * Pure module.
 */
const TABLE: readonly (readonly [number, number])[] = [
  [0, 6.50],
  [2, 7.52],
  [4, 8.60],
  [6, 9.66],
  [8, 10.79],
  [10, 11.96],
  [12, 13.17],
  [14, 14.42],
  [16, 15.72],
  [18, 17.06],
  [20, 18.45],
  [22, 19.88],
  [24, 21.37],
  [26, 22.90],
  [28, 24.48],
  [30, 26.11],
  [32, 27.80],
  [34, 29.53],
  [36, 31.32],
  [38, 33.17],
  [40, 35.08],
  [42, 37.04],
  [44, 39.06],
  [46, 41.14],
  [48, 43.28],
  [50, 45.48],
  [52, 47.74],
  [54, 50.07],
  [56, 52.47],
  [58, 54.93],
  [60, 57.46],
  [62, 60.06],
  [64, 62.73],
  [66, 65.47],
  [68, 68.29],
  [70, 71.18],
  [72, 74.14],
  [74, 77.18],
  [76, 80.30],
  [78, 83.49],
  [80, 86.71],
  [82, 90.13],
  [84, 93.57],
  [86, 97.09],
  [88, 100.70],
  [90, 104.40],
  [92, 108.18],
  [94, 112.06],
  [96, 116.02],
  [98, 120.08],
  [100, 124.23],
  [102, 128.47],
  [104, 132.81],
  [106, 137.25],
  [108, 141.79],
  [110, 146.43],
  [112, 151.17],
  [114, 156.01],
  [116, 160.96],
  [118, 166.01],
  [120, 171.17],
  [122, 176.45],
  [124, 181.83],
  [126, 187.32],
  [128, 192.93],
  [130, 198.66],
  [132, 204.50],
  [134, 210.47],
  [136, 216.55],
  [138, 222.76],
  [140, 229.09],
];

/** Saturation pressure, psig, at a temperature in F. */
export function satPsig(f: number): number {
  if (f <= TABLE[0][0]) return TABLE[0][1];
  for (let i = 1; i < TABLE.length; i += 1) {
    const [t1, p1] = TABLE[i];
    if (f <= t1) {
      const [t0, p0] = TABLE[i - 1];
      return p0 + ((p1 - p0) * (f - t0)) / (t1 - t0);
    }
  }
  return TABLE[TABLE.length - 1][1];
}

/** Saturation temperature, F, at a pressure in psig (what a tech reads off a P-T chart). */
export function satF(psig: number): number {
  if (psig <= TABLE[0][1]) return TABLE[0][0];
  for (let i = 1; i < TABLE.length; i += 1) {
    const [t1, p1] = TABLE[i];
    if (psig <= p1) {
      const [t0, p0] = TABLE[i - 1];
      return t0 + ((t1 - t0) * (psig - p0)) / (p1 - p0);
    }
  }
  return TABLE[TABLE.length - 1][0];
}
