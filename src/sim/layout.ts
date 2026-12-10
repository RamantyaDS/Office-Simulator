// The building and its furniture as data: every piece of furniture is a list of primitives (boxes, cylinders, …)
// in its own frame, placed on a floor by kind, position and quarter turns. The scene draws all primitives of one
// shape and material on a floor as one instanced mesh; the walk grid is rasterised from the same footprints.

/** Building footprint (m): x −W/2..W/2 (east +), z −D/2..D/2 (south +, towards the street). */
export const W = 24;
export const D = 16;
/** Storey height and slab thickness (m). */
export const FH = 3.6;
export const SLAB = 0.3;
export const WALL_H = FH - SLAB;
/** Lift and stair core in the north-east corner; doors open south onto the floor. */
export const CORE = { x0: 7, x1: 12, z0: -8, z1: -3 };
export const LIFT_DOOR = { x: 8.25, z: -2.4 };
export const STAIR_DOOR = { x: 10.75, z: -2.4 };

export type Shape = 'box' | 'cyl' | 'ico' | 'sph' | 'cone';
export type Mat =
  | 'wood'
  | 'woodDark'
  | 'white'
  | 'wall'
  | 'dark'
  | 'metal'
  | 'screen'
  | 'fabric'
  | 'leaf'
  | 'leaf2'
  | 'pot'
  | 'sofa'
  | 'red'
  | 'purple'
  | 'orange'
  | 'yellow'
  | 'blue'
  | 'pink'
  | 'teal'
  | 'led'
  | 'glass'
  | 'carpet'
  | 'paper';

/** A primitive in the furniture's frame: centre p, size d (box: w × h × depth; cyl/cone: diameter × height ×
 *  diameter; ico/sph: diameters), turned ry about y. */
export interface Prim {
  s: Shape;
  m: Mat;
  p: [number, number, number];
  d: [number, number, number];
  ry?: number;
}

const b = (m: Mat, x: number, y: number, z: number, w: number, h: number, d: number, ry?: number): Prim => ({ s: 'box', m, p: [x, y, z], d: [w, h, d], ry });
const c = (m: Mat, x: number, y: number, z: number, dia: number, h: number): Prim => ({ s: 'cyl', m, p: [x, y, z], d: [dia, h, dia] });

/** An office chair at local (x, z) facing −z (towards its desk), or +z when back is −1. */
function chair(x: number, z: number, m: Mat = 'dark', back = 1): Prim[] {
  return [c('metal', x, 0.22, z, 0.06, 0.4), c('dark', x, 0.04, z, 0.5, 0.05), b(m, x, 0.46, z, 0.46, 0.08, 0.44), b(m, x, 0.78, z + 0.2 * back, 0.44, 0.52, 0.06)];
}

/** One workstation, the person sits on +z facing −z: white top, legs, divider, monitor, keyboard, chair. */
function desk(): Prim[] {
  return [
    b('white', 0, 0.74, 0, 1.4, 0.04, 0.7),
    b('dark', -0.66, 0.37, 0, 0.05, 0.72, 0.62),
    b('dark', 0.66, 0.37, 0, 0.05, 0.72, 0.62),
    b('fabric', 0, 1.0, -0.34, 1.4, 0.5, 0.04),
    b('screen', 0, 1.05, -0.16, 0.62, 0.38, 0.04),
    b('dark', 0, 0.82, -0.16, 0.08, 0.14, 0.08),
    b('dark', 0, 0.765, 0.08, 0.44, 0.02, 0.15),
    b('paper', 0.42, 0.765, 0.05, 0.22, 0.01, 0.3, 0.2),
    ...chair(0, 0.55),
  ];
}

function plant(big = false): Prim[] {
  const k = big ? 1.5 : 1;
  return [b('pot', 0, 0.22 * k, 0, 0.42 * k, 0.44 * k, 0.42 * k), { s: 'ico', m: 'leaf', p: [0, 0.75 * k, 0], d: [0.75 * k, 0.9 * k, 0.75 * k] }, { s: 'ico', m: 'leaf2', p: [0.12 * k, 1.05 * k, -0.05], d: [0.45 * k, 0.55 * k, 0.45 * k] }];
}

function shelf(): Prim[] {
  const p: Prim[] = [b('wood', 0, 1.1, 0, 2.4, 2.2, 0.4)];
  const cols: Mat[] = ['blue', 'yellow', 'purple', 'pink', 'teal', 'orange', 'blue', 'purple'];
  for (let row = 0; row < 4; row++) for (let i = 0; i < 8; i++) if ((row * 3 + i) % 7 !== 3) p.push(b(cols[(i + row) % 8], -1.02 + i * 0.29, 0.32 + row * 0.52, 0.12, 0.24, 0.38, 0.2));
  return p;
}

/** Furniture kinds: their primitives and the solid footprint(s) on the floor (local rectangles x0, z0, x1, z1). */
export const KIT = {
  desk: { prims: desk(), foot: [[-0.7, -0.38, 0.7, 0.35]] },
  bossDesk: {
    prims: [
      b('woodDark', 0, 0.75, 0, 2.2, 0.06, 0.95),
      b('woodDark', 0, 0.37, -0.4, 2.1, 0.72, 0.08),
      b('woodDark', -1.05, 0.37, 0, 0.08, 0.72, 0.9),
      b('woodDark', 1.05, 0.37, 0, 0.08, 0.72, 0.9),
      b('screen', -0.4, 1.05, -0.25, 0.6, 0.36, 0.04, 0.15),
      b('screen', 0.4, 1.05, -0.25, 0.6, 0.36, 0.04, -0.15),
      b('dark', 0.85, 0.8, 0.05, 0.18, 0.06, 0.22),
      b('paper', -0.75, 0.79, 0.1, 0.3, 0.02, 0.22),
      ...chair(0, 0.78, 'sofa'),
    ],
    foot: [[-1.1, -0.48, 1.1, 0.48]],
  },
  plant: { prims: plant(), foot: [[-0.25, -0.25, 0.25, 0.25]] },
  plantBig: { prims: plant(true), foot: [[-0.35, -0.35, 0.35, 0.35]] },
  shelf: { prims: shelf(), foot: [[-1.2, -0.2, 1.2, 0.2]] },
  sofa: {
    prims: [b('sofa', 0, 0.22, 0, 2, 0.44, 0.85), b('sofa', 0, 0.6, -0.33, 2, 0.5, 0.2), b('sofa', -0.92, 0.45, 0, 0.18, 0.3, 0.85), b('sofa', 0.92, 0.45, 0, 0.18, 0.3, 0.85)],
    foot: [[-1, -0.43, 1, 0.43]],
  },
  coffeeTable: { prims: [b('wood', 0, 0.38, 0, 1, 0.05, 0.55), b('dark', 0, 0.18, 0, 0.9, 0.36, 0.45), b('paper', 0.2, 0.42, 0, 0.25, 0.02, 0.2)], foot: [[-0.5, -0.28, 0.5, 0.28]] },
  reception: {
    prims: [b('white', 0, 0.55, 0, 3, 1.1, 0.7), b('wood', 0, 1.12, 0.05, 3.1, 0.05, 0.8), b('orange', 0, 0.6, 0.36, 2.2, 0.25, 0.02), b('screen', -0.6, 1.0, -0.15, 0.5, 0.32, 0.04), ...chair(0.3, -0.75, 'dark', -1)],
    foot: [[-1.5, -0.35, 1.5, 0.35]],
  },
  meeting: {
    prims: [
      b('wood', 0, 0.74, 0, 3.2, 0.06, 1.3),
      b('dark', -1.2, 0.37, 0, 0.1, 0.72, 0.8),
      b('dark', 1.2, 0.37, 0, 0.1, 0.72, 0.8),
      ...[-1, 0, 1].flatMap((i) => [...chair(i, 1.0), ...chair(i, -1.0, 'dark', -1)]),
      b('paper', -0.6, 0.78, 0.2, 0.3, 0.01, 0.22),
      b('paper', 0.7, 0.78, -0.25, 0.3, 0.01, 0.22),
    ],
    foot: [[-1.6, -0.65, 1.6, 0.65]],
  },
  whiteboard: { prims: [b('white', 0, 1.5, 0, 2.2, 1.1, 0.04), b('metal', 0, 0.94, 0.05, 2.2, 0.04, 0.08), b('blue', -0.5, 1.6, 0.025, 0.6, 0.02, 0.005), b('red', 0.4, 1.35, 0.025, 0.8, 0.02, 0.005)], foot: [] },
  server: {
    prims: [b('dark', 0, 1, 0, 0.65, 2, 1), b('led', -0.2, 1.6, 0.505, 0.15, 0.02, 0.01), b('led', -0.2, 1.3, 0.505, 0.15, 0.02, 0.01), b('led', -0.2, 1.0, 0.505, 0.15, 0.02, 0.01), b('metal', 0, 0.6, 0.505, 0.5, 0.3, 0.01)],
    foot: [[-0.33, -0.5, 0.33, 0.5]],
  },
  printer: { prims: [b('white', 0, 0.45, 0, 0.7, 0.9, 0.55), b('dark', 0, 0.92, 0, 0.6, 0.06, 0.45), b('paper', 0, 0.75, 0.29, 0.3, 0.02, 0.1)], foot: [[-0.35, -0.28, 0.35, 0.28]] },
  dispenser: { prims: [b('white', 0, 0.5, 0, 0.35, 1, 0.35), c('blue', 0, 1.2, 0, 0.3, 0.42)], foot: [[-0.18, -0.18, 0.18, 0.18]] },
  counter: {
    prims: [b('white', 0, 0.45, 0, 3, 0.9, 0.65), b('wood', 0, 0.92, 0, 3.05, 0.05, 0.7), b('dark', -0.9, 1.15, -0.1, 0.4, 0.45, 0.35), b('red', 0.3, 1.05, -0.1, 0.5, 0.22, 0.3), b('white', 1.0, 0.99, 0.05, 0.08, 0.1, 0.08)],
    foot: [[-1.5, -0.33, 1.5, 0.33]],
  },
  beanbag: { prims: [{ s: 'sph', m: 'purple', p: [0, 0.28, 0], d: [0.9, 0.55, 0.9] }], foot: [[-0.4, -0.4, 0.4, 0.4]] },
  beanbag2: { prims: [{ s: 'sph', m: 'orange', p: [0, 0.28, 0], d: [0.9, 0.55, 0.9] }], foot: [[-0.4, -0.4, 0.4, 0.4]] },
  arcade: {
    prims: [b('red', 0, 0.85, 0, 0.7, 1.7, 0.75), b('screen', 0, 1.3, 0.3, 0.5, 0.4, 0.2, 0), b('dark', 0, 0.95, 0.42, 0.6, 0.06, 0.2), b('led', 0, 1.62, 0.38, 0.55, 0.12, 0.02)],
    foot: [[-0.35, -0.38, 0.35, 0.38]],
  },
  cafeTable: { prims: [c('white', 0, 0.74, 0, 0.8, 0.04), c('metal', 0, 0.37, 0, 0.06, 0.72), c('metal', 0, 0.02, 0, 0.45, 0.03), c('wood', 0.6, 0.45, 0, 0.36, 0.05), c('metal', 0.6, 0.22, 0, 0.04, 0.44), c('wood', -0.6, 0.45, 0, 0.36, 0.05), c('metal', -0.6, 0.22, 0, 0.04, 0.44)], foot: [[-0.4, -0.4, 0.4, 0.4]] },
  parasol: { prims: [c('metal', 0, 1.1, 0, 0.05, 2.2), { s: 'cone', m: 'orange', p: [0, 2.25, 0], d: [2.4, 0.5, 2.4] }, c('dark', 0, 0.04, 0, 0.5, 0.08)], foot: [[-0.2, -0.2, 0.2, 0.2]] },
  pingpong: { prims: [b('teal', 0, 0.74, 0, 2.7, 0.04, 1.5), b('white', 0, 0.85, 0, 0.02, 0.15, 1.6), b('dark', -1, 0.37, 0, 0.08, 0.72, 1.2), b('dark', 1, 0.37, 0, 0.08, 0.72, 1.2)], foot: [[-1.35, -0.75, 1.35, 0.75]] },
  satpam: { prims: [b('white', 0, 0.55, 0, 1.6, 1.1, 0.7), b('blue', 0, 1.12, 0, 1.65, 0.05, 0.75), b('screen', 0.3, 1.0, -0.1, 0.45, 0.3, 0.04), ...chair(0, -0.7, 'dark', -1)], foot: [[-0.8, -0.35, 0.8, 0.35]] },
  finger: { prims: [b('dark', 0, 0.6, 0, 0.25, 1.2, 0.2), b('led', 0, 1.1, 0.105, 0.12, 0.08, 0.01)], foot: [[-0.13, -0.1, 0.13, 0.1]] },
  podcast: { prims: [c('woodDark', 0, 0.74, 0, 1.3, 0.05), c('dark', 0, 0.37, 0, 0.12, 0.72), c('dark', -0.35, 0.95, 0, 0.06, 0.35), c('dark', 0.35, 0.95, 0, 0.06, 0.35), ...chair(-0.95, 0), ...chair(0.95, 0)], foot: [[-0.65, -0.65, 0.65, 0.65]] },
  moodboard: { prims: [b('wood', 0, 1.6, 0, 2.4, 1.2, 0.04), b('pink', -0.7, 1.8, 0.03, 0.5, 0.35, 0.01), b('yellow', 0, 1.5, 0.03, 0.45, 0.45, 0.01), b('teal', 0.7, 1.75, 0.03, 0.5, 0.3, 0.01), b('blue', -0.3, 1.25, 0.03, 0.4, 0.25, 0.01)], foot: [] },
  logo: { prims: [b('orange', 0, 1.9, 0, 4, 1.1, 0.06)], foot: [] },
  tv: { prims: [b('screen', 0, 1.5, 0, 1.6, 0.92, 0.06), b('dark', 0, 0.5, 0, 0.1, 1, 0.1), b('dark', 0, 0.03, 0, 0.6, 0.06, 0.4)], foot: [[-0.3, -0.2, 0.3, 0.2]] },
  rug: { prims: [b('carpet', 0, 0.006, 0, 1, 0.012, 1)], foot: [] },
  lamp: { prims: [c('metal', 0, 0.8, 0, 0.04, 1.6), { s: 'cone', m: 'white', p: [0, 1.65, 0], d: [0.4, 0.3, 0.4] }, c('dark', 0, 0.02, 0, 0.3, 0.04)], foot: [[-0.15, -0.15, 0.15, 0.15]] },
} satisfies Record<string, { prims: Prim[]; foot: number[][] }>;
export type Kind = keyof typeof KIT;

/** A piece of furniture on a floor: kind, centre, quarter turns (0: as built, the person of a desk sits south),
 *  and for rugs a size. */
export interface Item {
  k: Kind;
  x: number;
  z: number;
  q?: number;
  size?: [number, number];
}
export interface Wall {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  glass?: boolean;
}
export interface FloorDef {
  id: string;
  name: string;
  short: string;
  roof?: boolean;
  items: Item[];
  walls: Wall[];
  /** The floor's own colour cue (rugs, accent). */
  accent: Mat;
}

/** Local → floor coordinates of a furniture point. */
export function place(it: Item, x: number, z: number): [number, number] {
  const q = ((it.q ?? 0) % 4 + 4) % 4;
  const [rx, rz] = q === 0 ? [x, z] : q === 1 ? [z, -x] : q === 2 ? [-x, -z] : [-z, x];
  return [it.x + rx, it.z + rz];
}
export const itemYaw = (it: Item) => ((it.q ?? 0) * Math.PI) / 2;

/** Seats: where the person of each desk sits (floor coords) and the way they face; the reception and the security
 *  post have a seat behind them. */
export interface Seat {
  x: number;
  z: number;
  yaw: number;
  boss?: boolean;
  post?: 'reception' | 'satpam';
}
export function seats(f: FloorDef): Seat[] {
  const out: Seat[] = [];
  for (const it of f.items) {
    if (it.k === 'desk' || it.k === 'bossDesk') {
      const [x, z] = place(it, 0, it.k === 'bossDesk' ? 0.85 : 0.6);
      out.push({ x, z, yaw: itemYaw(it) + Math.PI, boss: it.k === 'bossDesk' });
    } else if (it.k === 'reception' || it.k === 'satpam') {
      const [x, z] = place(it, it.k === 'reception' ? 0.3 : 0, it.k === 'reception' ? -0.8 : -0.75);
      out.push({ x, z, yaw: itemYaw(it), post: it.k });
    }
  }
  return out;
}

/** The toilets, behind a door in the core's west face. */
export const TOILET_DOOR = { x: 6.6, z: -5.5 };
/** The way into the building (ground floor, south). */
export const ENTRANCE = { x: 0, z: 7.6 };

/** Places to go on a floor: where to stand or sit and which way to face. */
export interface Spot {
  x: number;
  z: number;
  yaw: number;
  sit: boolean;
}
export function spots(f: FloorDef) {
  const coffee: Spot[] = [];
  const rest: Spot[] = [];
  const printer: Spot[] = [];
  const at = (it: Item, x: number, z: number, face: number, sit: boolean): Spot => {
    const [px, pz] = place(it, x, z);
    return { x: px, z: pz, yaw: itemYaw(it) + face, sit };
  };
  for (const it of f.items) {
    if (it.k === 'dispenser') coffee.push(at(it, 0, 0.55, Math.PI, false));
    else if (it.k === 'counter') coffee.push(at(it, -0.9, 0.75, Math.PI, false), at(it, 0.3, 0.75, Math.PI, false));
    else if (it.k === 'printer') printer.push(at(it, 0, 0.6, Math.PI, false));
    else if (it.k === 'cafeTable') rest.push(at(it, 0.62, 0, -Math.PI / 2, true), at(it, -0.62, 0, Math.PI / 2, true));
    else if (it.k === 'sofa') rest.push(at(it, -0.5, 0.12, 0, true), at(it, 0.5, 0.12, 0, true));
    else if (it.k === 'beanbag' || it.k === 'beanbag2') rest.push(at(it, 0, 0.05, 0, true));
  }
  return { coffee, rest, printer };
}

/** Walk grid of a floor: 0.25 m cells, true = blocked (furniture footprints, walls, the core, the outside). */
export const CELL = 0.25;
export const GX = W / CELL;
export const GZ = D / CELL;
export function walkGrid(f: FloorDef): Uint8Array {
  const g = new Uint8Array(GX * GZ);
  const fill = (x0: number, z0: number, x1: number, z1: number) => {
    const i0 = Math.max(0, Math.floor((Math.min(x0, x1) + W / 2) / CELL));
    const i1 = Math.min(GX - 1, Math.floor((Math.max(x0, x1) + W / 2 - 1e-6) / CELL));
    const j0 = Math.max(0, Math.floor((Math.min(z0, z1) + D / 2) / CELL));
    const j1 = Math.min(GZ - 1, Math.floor((Math.max(z0, z1) + D / 2 - 1e-6) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) g[j * GX + i] = 1;
  };
  for (const it of f.items) {
    for (const [x0, z0, x1, z1] of KIT[it.k].foot) {
      const a = place(it, x0, z0);
      const bb = place(it, x1, z1);
      fill(a[0], a[1], bb[0], bb[1]);
    }
  }
  for (const w of f.walls) {
    const t = 0.12;
    fill(Math.min(w.x1, w.x2) - t, Math.min(w.z1, w.z2) - t, Math.max(w.x1, w.x2) + t, Math.max(w.z1, w.z2) + t);
  }
  // the core: closed but for the lift and stair doorways (the doors themselves are reached from the floor side)
  fill(CORE.x0 - 0.1, CORE.z0, CORE.x1, CORE.z1 + 0.1);
  // the building's own edge
  fill(-W / 2, -D / 2, W / 2, -D / 2 + 0.25);
  fill(-W / 2, D / 2 - 0.25, W / 2, D / 2);
  fill(-W / 2, -D / 2, -W / 2 + 0.25, D / 2);
  fill(W / 2 - 0.25, -D / 2, W / 2, D / 2);
  return g;
}
export const cellOf = (x: number, z: number): [number, number] => [Math.floor((x + W / 2) / CELL), Math.floor((z + D / 2) / CELL)];
export function blocked(g: Uint8Array, x: number, z: number) {
  const [i, j] = cellOf(x, z);
  return i < 0 || j < 0 || i >= GX || j >= GZ || g[j * GX + i] === 1;
}
