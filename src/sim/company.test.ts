import { describe, expect, it } from 'vitest';
import { DAY_END, DAY_START, MORNING, newClock } from './clock';
import { command, endDay, newCompany, runway, startCompanyDay, stepCompany, type Boss } from './company';
import { policy } from './policy';
import { apply, serialize } from './save';
import { createStaff, startDay, stepStaff } from './staff';

const away: Boss = { floor: 0, x: 0, z: 0, present: false };
function playDay(seed: number, boss: Boss = away, each?: (now: number, st: ReturnType<typeof createStaff>, c: ReturnType<typeof newCompany>) => void) {
  const st = createStaff(seed);
  const c = newCompany();
  startCompanyDay(c, st, 0);
  const dt = 0.2;
  for (let now = MORNING; now < DAY_END; now += dt) {
    const t = Math.min(DAY_END, now + dt);
    stepStaff(st, t, dt);
    stepCompany(c, st, boss, t, dt, () => {});
    each?.(t, st, c);
  }
  stepStaff(st, DAY_END, 0.01);
  return { st, c, rep: endDay(c, st, 0) };
}

describe('the company day', () => {
  it('a normal day gets close to the targets and costs money', () => {
    const { c, rep } = playDay(5);
    const got = Object.fromEntries(rep.targets.map((t) => [t.label, t.got]));
    expect(got['Fitur rilis']).toBeGreaterThanOrEqual(1);
    expect(got['Fitur rilis']).toBeLessThanOrEqual(4);
    expect(got['Bug ditutup']).toBeGreaterThanOrEqual(6);
    expect(got['Tiket dijawab']).toBeGreaterThanOrEqual(15);
    expect(got['Kampanye']).toBeGreaterThanOrEqual(2);
    expect(rep.stars).toBeGreaterThanOrEqual(2);
    expect(c.cash).toBeLessThan(6000);
    expect(rep.runway).toBeGreaterThan(6);
    expect(rep.runway).toBeLessThan(24);
  });

  it('the boss walking by catches someone on the phone', () => {
    let caught = 0;
    playDay(9, away, (now, st, c) => {
      const e = st.emps.find((x) => x.act === 'phone');
      if (e && now > DAY_START + 60 && caught === 0) {
        const b: Boss = { floor: e.floor, x: e.x + 1, z: e.z, present: true };
        stepCompany(c, st, b, now, 0.1, () => {});
        caught = c.today.caught;
        expect(e.act).toBe('work');
      }
    });
    expect(caught).toBe(1);
  });

  it('banning phones means less slacking', () => {
    const slack = (on: boolean) => {
      policy.laranganHP = on;
      const { st } = playDay(11);
      policy.laranganHP = false;
      return st.emps.reduce((s, e) => s + e.slackMin, 0);
    };
    expect(slack(true)).toBeLessThan(slack(false) * 0.6);
  });

  it('commands: focus, praise once, bonus costs, overtime adds work and tires', () => {
    const st = createStaff(2);
    const c = newCompany();
    const e = st.emps.find((x) => x.p.name === 'Bayu')!;
    Object.assign(e, { act: 'phone', floor: 1, x: e.seat.x, z: e.seat.z });
    command(c, st, e, 'fokus', 600);
    expect(e.act).toBe('work');
    const m = e.mood;
    command(c, st, e, 'puji', 600);
    expect(e.mood).toBeGreaterThan(m);
    const m2 = e.mood;
    command(c, st, e, 'puji', 600);
    expect(e.mood).toBe(m2);
    const cash = c.cash;
    command(c, st, e, 'bonus', 600);
    expect(c.cash).toBe(cash - 1);
    command(c, st, e, 'lembur', 600);
    const out = e.out;
    endDay(c, st, 0);
    expect(e.out).toBeGreaterThan(out);
    const en = e.energy;
    startDay(st);
    const before = e.energy;
    e.lembur = true;
    startCompanyDay(c, st, 1);
    expect(e.energy).toBeLessThan(before);
    void en;
  });

  it('saves and loads the company, the day and the policies', () => {
    const { st, c } = playDay(4);
    const clock = newClock();
    clock.day = 3;
    policy.kopiGratis = true;
    const s = JSON.parse(JSON.stringify(serialize('Lompat Labs', clock, c, st)));
    policy.kopiGratis = false;
    const clock2 = newClock();
    const c2 = newCompany();
    const st2 = createStaff(1);
    apply(s, clock2, c2, st2);
    expect(clock2.day).toBe(3);
    expect(c2.cash).toBeCloseTo(c.cash);
    expect(c2.users).toBe(c.users);
    expect(policy.kopiGratis).toBe(true);
    expect(st2.emps[5].mood).toBeCloseTo(st.emps[5].mood);
    policy.kopiGratis = false;
    expect(runway(c2, st2)).toBeGreaterThan(0);
  });
});
