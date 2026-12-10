import { describe, expect, it } from 'vitest';
import { DAY_START, MORNING } from './clock';
import { newCompany, startCompanyDay, stepCompany } from './company';
import { EVENT_IDS, makeEvent, pickEvent, scheduleEvents } from './events';
import { createStaff, rng, stepStaff } from './staff';

function midday(seed: number) {
  const st = createStaff(seed);
  const c = newCompany();
  startCompanyDay(c, st, 0);
  for (let now = MORNING; now < 11 * 60; now += 0.25) {
    stepStaff(st, now, 0.25);
    stepCompany(c, st, { floor: 0, x: 0, z: 0, present: false }, now, 0.25, () => {});
  }
  return { st, c };
}

describe('events', () => {
  it('one to three a day, during working hours', () => {
    const r = rng(4);
    for (let i = 0; i < 50; i++) {
      const t = scheduleEvents(r);
      expect(t.length).toBeGreaterThanOrEqual(1);
      expect(t.length).toBeLessThanOrEqual(3);
      for (const x of t) {
        expect(x).toBeGreaterThanOrEqual(9 * 60);
        expect(x).toBeLessThanOrEqual(16.5 * 60);
      }
    }
  });
  it('every choice of every event does something and says what happened', () => {
    for (const id of EVENT_IDS) {
      const { c, st } = midday(3);
      // someone unhappy for the resignation event
      st.emps[11].mood = 30;
      const ev = makeEvent(id, c, st);
      expect(ev, id).toBeTruthy();
      for (const ch of ev!.choices) {
        const { c: c2, st: st2 } = midday(3);
        st2.emps[11].mood = 30;
        const ev2 = makeEvent(id, c2, st2)!;
        const before = JSON.stringify([c2.cash, c2.users, c2.rating, c2.today, c2.bugsOpen, c2.ticketsIn, st2.emps.map((e) => [e.mood, e.energy, e.lembur, e.resigned, e.p.salary])]);
        const msg = ev2.choices.find((x) => x.label === ch.label)!.run(c2, st2);
        expect(typeof msg).toBe('string');
        expect(msg.length).toBeGreaterThan(5);
        const after = JSON.stringify([c2.cash, c2.users, c2.rating, c2.today, c2.bugsOpen, c2.ticketsIn, st2.emps.map((e) => [e.mood, e.energy, e.lembur, e.resigned, e.p.salary])]);
        // a few choices are "do nothing" by design
        if (!/Tidak dulu|Bilang sedang sibuk|Ucapkan selamat|Bagus, lanjutkan|Restart router/.test(ch.label)) expect(after, `${id}: ${ch.label}`).not.toBe(before);
      }
    }
  });
  it('picks only events fitting the hour, each once a day', () => {
    const { c, st } = midday(8);
    const seen = new Set<string>();
    const got = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const ev = pickEvent(c, st, DAY_START + 30, seen);
      if (ev) {
        expect(got.has(ev.id)).toBe(false);
        got.add(ev.id);
      }
    }
    expect(got.has('hackathon')).toBe(false); // afternoons only
  });
});
