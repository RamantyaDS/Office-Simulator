import { describe, expect, it } from 'vitest';
import { checkAchievements } from './achieve';
import { dailyCost, newCompany, type Report } from './company';
import { candidates, fire, hire } from './hire';
import { createStaff, startDay, stepStaff } from './staff';

describe('hiring and firing', () => {
  it('a fired person stops coming and costs nothing; a hire takes the desk', () => {
    const st = createStaff(6);
    const c = newCompany();
    const e = st.emps.find((x) => x.p.name === 'Bayu')!;
    const cost = dailyCost(c, st);
    fire(c, st, e);
    expect(dailyCost(c, st)).toBeLessThan(cost);
    startDay(st);
    for (let now = 7 * 60; now < 11 * 60; now += 0.5) stepStaff(st, now, 0.5);
    expect(e.act).toBe('off');
    const cs = candidates(st, e);
    expect(cs).toHaveLength(3);
    expect(cs.every((x) => x.p.role === 'Frontend Engineer')).toBe(true);
    hire(c, e, cs[0]);
    expect(e.p.name).toBe(cs[0].p.name);
    startDay(st);
    for (let now = 7 * 60; now < 11 * 60; now += 0.5) stepStaff(st, now, 0.5);
    expect(e.act).not.toBe('off');
  });
  it('achievements are earned once', () => {
    const c = newCompany();
    const r = { stars: 3 } as Report;
    c.history.push(r);
    expect(checkAchievements(c, r).map((a) => a.id)).toEqual(['pertama', 'tiga']);
    expect(checkAchievements(c, r)).toEqual([]);
  });
});
