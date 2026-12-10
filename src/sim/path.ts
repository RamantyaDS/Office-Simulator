// Paths on a floor's walk grid: A* over 0.25 m cells (8 neighbours, no corner cutting), then pulled tight where
// the straight line between two points stays clear.
import { CELL, D, GX, GZ, W, cellOf } from './layout';

export type Pt = { x: number; z: number };
const centre = (i: number, j: number): Pt => ({ x: -W / 2 + (i + 0.5) * CELL, z: -D / 2 + (j + 0.5) * CELL });

/** Nearest free cell to a point (seats and doors sit right next to furniture). */
function nearestFree(g: Uint8Array, i: number, j: number) {
  if (i >= 0 && j >= 0 && i < GX && j < GZ && !g[j * GX + i]) return [i, j];
  for (let r = 1; r < 8; r++)
    for (let dj = -r; dj <= r; dj++)
      for (let di = -r; di <= r; di++) {
        const a = i + di;
        const b = j + dj;
        if (a >= 0 && b >= 0 && a < GX && b < GZ && !g[b * GX + a]) return [a, b];
      }
  return null;
}

/** Is the segment clear of blocked cells, with a margin? */
export function clear(g: Uint8Array, a: Pt, b: Pt, margin = 0.1) {
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(1, Math.ceil(L / 0.1));
  const nx = -(b.z - a.z) / (L || 1);
  const nz = (b.x - a.x) / (L || 1);
  for (let k = 0; k <= n; k++) {
    const x = a.x + ((b.x - a.x) * k) / n;
    const z = a.z + ((b.z - a.z) * k) / n;
    for (const s of [0, margin, -margin]) {
      const [i, j] = cellOf(x + nx * s, z + nz * s);
      if (i < 0 || j < 0 || i >= GX || j >= GZ || g[j * GX + i]) return false;
    }
  }
  return true;
}

/** Path from a to b (both included), or null when b cannot be reached. */
export function findPath(g: Uint8Array, a: Pt, b: Pt): Pt[] | null {
  const s = nearestFree(g, ...cellOf(a.x, a.z));
  const t = nearestFree(g, ...cellOf(b.x, b.z));
  if (!s || !t) return null;
  const N = GX * GZ;
  const start = s[1] * GX + s[0];
  const goal = t[1] * GX + t[0];
  const gs = new Float32Array(N).fill(Infinity);
  const from = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  // binary heap of [f, node]
  const heap: number[] = [];
  const hf: number[] = [];
  const push = (f: number, n: number) => {
    heap.push(n);
    hf.push(f);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hf[p] <= hf[i]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      [hf[p], hf[i]] = [hf[i], hf[p]];
      i = p;
    }
  };
  const pop = () => {
    const n = heap[0];
    const lastN = heap.pop()!;
    const lastF = hf.pop()!;
    if (heap.length) {
      heap[0] = lastN;
      hf[0] = lastF;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && hf[l] < hf[m]) m = l;
        if (r < heap.length && hf[r] < hf[m]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        [hf[m], hf[i]] = [hf[i], hf[m]];
        i = m;
      }
    }
    return n;
  };
  const h = (n: number) => {
    const dx = Math.abs((n % GX) - t[0]);
    const dz = Math.abs(Math.floor(n / GX) - t[1]);
    return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
  };
  gs[start] = 0;
  push(h(start), start);
  while (heap.length) {
    const n = pop();
    if (n === goal) break;
    if (closed[n]) continue;
    closed[n] = 1;
    const i = n % GX;
    const j = (n - i) / GX;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a2 = i + di;
        const b2 = j + dj;
        if (a2 < 0 || b2 < 0 || a2 >= GX || b2 >= GZ) continue;
        const m = b2 * GX + a2;
        if (g[m] || closed[m]) continue;
        if (di && dj && (g[j * GX + a2] || g[b2 * GX + i])) continue;
        const c = gs[n] + (di && dj ? 1.414 : 1);
        if (c < gs[m]) {
          gs[m] = c;
          from[m] = n;
          push(c + h(m), m);
        }
      }
  }
  if (from[goal] < 0 && goal !== start) return null;
  const cells: Pt[] = [];
  for (let n = goal; n >= 0; n = from[n]) {
    cells.push(centre(n % GX, Math.floor(n / GX)));
    if (n === start) break;
  }
  cells.reverse();
  const raw = [a, ...cells, b];
  // pull tight
  const out: Pt[] = [raw[0]];
  let k = 0;
  while (k < raw.length - 1) {
    let far = k + 1;
    for (let m = raw.length - 1; m > k + 1; m--)
      if (clear(g, raw[k], raw[m])) {
        far = m;
        break;
      }
    out.push(raw[far]);
    k = far;
  }
  return out;
}

export const pathLength = (p: Pt[]) => p.reduce((s, q, i) => (i ? s + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), 0);
