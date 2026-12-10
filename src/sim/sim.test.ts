import { describe, expect, it } from 'vitest';
import { DAY_END, DAY_START, hhmm, newClock, nextDay, tick, weekday } from './clock';
import { FLOORS } from './biz/startup';
import { CORE, D, KIT, LIFT_DOOR, STAIR_DOOR, TOILET_DOOR, W, blocked, seats, spots, walkGrid } from './layout';

describe('clock', () => {
  it('runs a working day in about ten minutes at ×1 (from 07.30), faster at ×4, not when paused', () => {
    const c = newClock();
    expect(hhmm(c.min)).toBe('07.30');
    let t = 0;
    while (!tick(c, 0.1)) t += 0.1;
    expect(t).toBeGreaterThan(620);
    expect(t).toBeLessThan(640);
    expect(c.min).toBe(DAY_END);
    nextDay(c);
    c.speed = 4;
    t = 0;
    while (!tick(c, 0.1)) t += 0.1;
    expect(t).toBeLessThan(162);
    c.speed = 0;
    c.min = DAY_START;
    tick(c, 10);
    expect(c.min).toBe(DAY_START);
  });
  it('skips the weekend', () => {
    const c = newClock();
    for (let i = 0; i < 4; i++) nextDay(c);
    expect(weekday(c)).toBe('Jumat');
    nextDay(c);
    expect(weekday(c)).toBe('Senin');
  });
});

describe('building', () => {
  it('has five floors with 30 seats for the staff and one boss desk', () => {
    expect(FLOORS.map((f) => f.short)).toEqual(['L1', 'L2', 'L3', 'L4', 'Atap']);
    const s = FLOORS.flatMap(seats);
    expect(s.filter((x) => !x.boss).length).toBe(30);
    expect(s.filter((x) => x.boss).length).toBe(1);
  });
  it('keeps furniture inside the building and off the core, and every seat and the lift door reachable', () => {
    for (const f of FLOORS) {
      const g = walkGrid(f);
      for (const it of f.items) {
        expect(Math.abs(it.x)).toBeLessThan(W / 2);
        expect(Math.abs(it.z)).toBeLessThan(D / 2);
        expect(it.x > CORE.x0 - 0.3 && it.z < CORE.z1 + 0.3, `${f.id} ${it.k} on the core`).toBe(false);
        expect(KIT[it.k]).toBeTruthy();
      }
      // flood fill from the lift door: every seat must be reached
      const GX = W / 0.25;
      const GZ = D / 0.25;
      const seen = new Uint8Array(GX * GZ);
      const q: number[] = [];
      const start = Math.floor((LIFT_DOOR.z + D / 2) / 0.25) * GX + Math.floor((LIFT_DOOR.x + W / 2) / 0.25);
      expect(g[start], `${f.id} lift door blocked`).toBe(0);
      q.push(start);
      seen[start] = 1;
      while (q.length) {
        const n = q.pop()!;
        const i = n % GX;
        const j = (n - i) / GX;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a = i + di;
          const bb = j + dj;
          if (a < 0 || bb < 0 || a >= GX || bb >= GZ) continue;
          const m = bb * GX + a;
          if (!seen[m] && !g[m]) {
            seen[m] = 1;
            q.push(m);
          }
        }
      }
      const reach = (x: number, z: number) => seen[Math.floor((z + D / 2) / 0.25) * GX + Math.floor((x + W / 2) / 0.25)] === 1;
      expect(reach(STAIR_DOOR.x, STAIR_DOOR.z), `${f.id} stairs`).toBe(true);
      expect(reach(TOILET_DOOR.x, TOILET_DOOR.z), `${f.id} toilet`).toBe(true);
      const sp = spots(f);
      // seats on sofas and stools are on the furniture: the cell next to them must be reached
      const near = (x: number, z: number) => [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75].some((dx) => [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75].some((dz) => reach(x + dx, z + dz)));
      for (const p of [...sp.coffee, ...sp.rest, ...sp.printer]) expect(near(p.x, p.z), `${f.id} spot ${p.x},${p.z}`).toBe(true);
      for (const s of seats(f)) {
        expect(blocked(g, s.x, s.z), `${f.id} seat ${s.x},${s.z} blocked`).toBe(false);
        expect(reach(s.x, s.z), `${f.id} seat ${s.x},${s.z} unreachable`).toBe(true);
      }
    }
  });
});
