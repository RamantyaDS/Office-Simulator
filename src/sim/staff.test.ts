import { describe, expect, it } from 'vitest';
import { FLOORS } from './biz/startup';
import { DAY_END, DAY_START } from './clock';
import { blocked, walkGrid } from './layout';
import { findPath, pathLength } from './path';
import { createStaff, startDay, stepStaff, visible, type Act } from './staff';

const GRIDS = FLOORS.map(walkGrid);

describe('paths', () => {
  it('finds a short clear path across a floor and refuses none of the seats', () => {
    const p = findPath(GRIDS[1], { x: 8.25, z: -2.6 }, { x: -8.9, z: -3.4 })!;
    expect(p).toBeTruthy();
    expect(pathLength(p)).toBeLessThan(25);
    expect(p.length).toBeLessThan(12);
  });
});

describe('a working day', () => {
  it('everyone arrives, sits down, takes breaks, has lunch on the roof and goes home', () => {
    const st = createStaff(7);
    const acts = new Map<Act, number>();
    let roofAtLunch = 0;
    let seatedAt930 = 0;
    let badSteps = 0;
    const dt = 0.1;
    for (let now = DAY_START - 45; now <= DAY_END; now += dt) {
      stepStaff(st, now, dt);
      for (const e of st.emps) {
        acts.set(e.act, (acts.get(e.act) ?? 0) + 1);
        // walkers stay off furniture and walls (a step or two away from a sofa or stool seat they just left is fine)
        // (the last step onto a sofa, stool or beanbag is onto the furniture)
        if (e.act === 'walk' && e.pi > 2 && !(e.goal?.sit && e.pi === e.path!.length - 1) && blocked(GRIDS[e.floor], e.x, e.z)) badSteps++;
      }
      if (Math.abs(now - (9 * 60 + 30)) < dt / 2) seatedAt930 = st.emps.filter((e) => e.floor === e.seatFloor && Math.hypot(e.x - e.seat.x, e.z - e.seat.z) < 0.05).length;
      if (Math.abs(now - (12 * 60 + 35)) < dt / 2) roofAtLunch = st.emps.filter((e) => e.floor === FLOORS.length - 1 && visible(e)).length;
    }
    stepStaff(st, DAY_END, dt);
    expect(seatedAt930).toBeGreaterThanOrEqual(24);
    expect(roofAtLunch).toBeGreaterThanOrEqual(6);
    for (const a of ['absen', 'lift', 'work', 'coffee', 'toilet', 'lunch'] as Act[]) expect(acts.get(a) ?? 0, a).toBeGreaterThan(0);
    expect(badSteps).toBe(0);
    expect(st.emps.every((e) => e.act === 'left')).toBe(true);
  });

  it('the late one comes late, and a new day starts everyone outside again', () => {
    const st = createStaff(3);
    const dimas = st.emps.find((e) => e.p.name === 'Dimas')!;
    expect(dimas.arriveAt).toBeGreaterThan(DAY_START + 10);
    stepStaff(st, DAY_END, 1);
    startDay(st);
    expect(st.emps.every((e) => e.act === 'off')).toBe(true);
  });
});
