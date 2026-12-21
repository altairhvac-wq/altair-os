/**
 * A small alternating-current circuit solver (nodal analysis with complex numbers, 60 Hz).
 *
 * The furnace's circuit is resistive and solves in plain numbers. The air conditioner needs phase: a run capacitor
 * is a reactance, not a resistance, and a running motor's start winding pushes the capacitor's voltage well above
 * line voltage. A technician measures that, so the model has to produce it. Every branch is an impedance
 * (resistance + reactance); sources are fixed phasors. The meter reads the magnitude, like a true-RMS meter.
 *
 * Pure module: no imports, no DOM.
 */

export type NodeId = string;
export type Complex = { readonly re: number; readonly im: number };

export const c = (re: number, im = 0): Complex => ({ re, im });
export const add = (a: Complex, b: Complex): Complex => c(a.re + b.re, a.im + b.im);
export const sub = (a: Complex, b: Complex): Complex => c(a.re - b.re, a.im - b.im);
export const mul = (a: Complex, b: Complex): Complex => c(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const div = (a: Complex, b: Complex): Complex => {
  const d = b.re * b.re + b.im * b.im;
  return c((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
export const abs = (a: Complex): number => Math.hypot(a.re, a.im);
export const polar = (mag: number, degrees: number): Complex => c(mag * Math.cos((degrees * Math.PI) / 180), mag * Math.sin((degrees * Math.PI) / 180));

export const OMEGA = 2 * Math.PI * 60;
/** The impedance of a capacitor of `uf` microfarads at 60 Hz. */
export const capacitor = (uf: number): Complex => c(0, -1 / (OMEGA * uf * 1e-6));

/** A branch between two nodes: an impedance, optionally with a source in series (its + end toward `a`). */
export type Branch = { readonly a: NodeId; readonly b: NodeId; readonly z: Complex; readonly emf?: Complex; readonly tag?: string };
/** A node held at a fixed phasor relative to the reference, through a small source impedance. */
export type Supply = { readonly node: NodeId; readonly volts: Complex; readonly ohms: number };
export type Net = { readonly branches: readonly Branch[]; readonly supplies: readonly Supply[] };

/** Gaussian elimination with partial pivoting, on complex numbers. */
function solveLinear(a: Complex[][], b: Complex[]): Complex[] {
  const n = b.length;
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n; r += 1) if (abs(a[r][col]) > abs(a[pivot][col])) pivot = r;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    [b[col], b[pivot]] = [b[pivot], b[col]];
    const p = a[col][col];
    if (abs(p) < 1e-18) continue;
    for (let r = col + 1; r < n; r += 1) {
      const f = div(a[r][col], p);
      if (abs(f) === 0) continue;
      for (let k = col; k < n; k += 1) a[r][k] = sub(a[r][k], mul(f, a[col][k]));
      b[r] = sub(b[r], mul(f, b[col]));
    }
  }
  const x = new Array<Complex>(n).fill(c(0));
  for (let r = n - 1; r >= 0; r -= 1) {
    let s = b[r];
    for (let k = r + 1; k < n; k += 1) s = sub(s, mul(a[r][k], x[k]));
    x[r] = abs(a[r][r]) < 1e-18 ? c(0) : div(s, a[r][r]);
  }
  return x;
}

/**
 * Node voltages for a network, relative to `reference` (held at zero). `extra` adds branches, like a meter's
 * own resistance. A trace of leakage from every node to the reference keeps a terminal nothing feeds at zero.
 */
export function solveNet(net: Net, reference: NodeId, extra: readonly Branch[] = []): Map<NodeId, Complex> {
  const all = new Set<NodeId>([reference]);
  for (const br of [...net.branches, ...extra]) {
    all.add(br.a);
    all.add(br.b);
  }
  for (const s of net.supplies) all.add(s.node);
  const ids = [...all].filter((n) => n !== reference);
  const at = new Map(ids.map((n, i) => [n, i] as const));
  const n = ids.length;
  const a = Array.from({ length: n }, () => new Array<Complex>(n).fill(c(0)));
  const b = new Array<Complex>(n).fill(c(0));
  for (let i = 0; i < n; i += 1) a[i][i] = add(a[i][i], c(1e-9));
  const stamp = (p: NodeId, q: NodeId, y: Complex) => {
    const i = at.get(p);
    const j = at.get(q);
    if (i !== undefined) a[i][i] = add(a[i][i], y);
    if (j !== undefined) a[j][j] = add(a[j][j], y);
    if (i !== undefined && j !== undefined) {
      a[i][j] = sub(a[i][j], y);
      a[j][i] = sub(a[j][i], y);
    }
  };
  const inject = (p: NodeId, current: Complex) => {
    const i = at.get(p);
    if (i !== undefined) b[i] = add(b[i], current);
  };
  for (const br of [...net.branches, ...extra]) {
    const y = div(c(1), br.z);
    stamp(br.a, br.b, y);
    // A source in series is the same as a current source y*emf pushed from b into a (Norton).
    if (br.emf) {
      const i = mul(y, br.emf);
      inject(br.a, i);
      inject(br.b, c(-i.re, -i.im));
    }
  }
  for (const s of net.supplies) {
    const y = c(1 / s.ohms);
    stamp(s.node, reference, y);
    inject(s.node, mul(y, s.volts));
  }
  const x = solveLinear(a, b);
  const out = new Map<NodeId, Complex>([[reference, c(0)]]);
  ids.forEach((id, i) => out.set(id, x[i]));
  return out;
}

/**
 * The current through a branch, flowing from a to b. With the source's + end at a: v_a - v_b = emf + z*i,
 * so i = (v_a - v_b - emf) / z. (The nodal stamp above injects y*emf into a, which is the same equation.)
 */
export function branchCurrent(volts: ReadonlyMap<NodeId, Complex>, br: Branch): Complex {
  const va = volts.get(br.a) ?? c(0);
  const vb = volts.get(br.b) ?? c(0);
  return div(sub(sub(va, vb), br.emf ?? c(0)), br.z);
}
