// Saving the game in the browser at the end of each day: the company, the day, the policies and how everyone feels.
import type { Clock } from './clock';
import type { Company } from './company';
import { policy } from './policy';
import type { Staff } from './staff';
import type { Persona } from './biz/startup';

const KEY = 'office-sim-v1';
export interface Saved {
  v: 1;
  name: string;
  day: number;
  company: Company;
  policy: typeof policy;
  people: { mood: number; energy: number; resigned?: boolean; salary?: number; leaveTomorrow?: boolean; p?: Persona }[];
}

export function serialize(name: string, clock: Clock, c: Company, st: Staff): Saved {
  return { v: 1, name, day: clock.day, company: JSON.parse(JSON.stringify(c)), policy: { ...policy }, people: st.emps.map((e) => ({ mood: e.mood, energy: e.energy, resigned: !!e.resigned, salary: e.p.salary, leaveTomorrow: !!e.leaveTomorrow, p: e.p })) };
}
export function apply(s: Saved, clock: Clock, c: Company, st: Staff) {
  clock.day = s.day;
  Object.assign(c, JSON.parse(JSON.stringify(s.company)));
  c.perks ??= { design: 1, dev: 1, chairs: false, cloud: 1 };
  Object.assign(policy, s.policy);
  s.people.forEach((p, i) => {
    const e = st.emps[i];
    if (!e) return;
    Object.assign(e, { mood: p.mood, energy: p.energy, resigned: p.resigned, leaveTomorrow: p.leaveTomorrow });
    if (p.p) e.p = { ...p.p };
    if (p.salary) e.p.salary = p.salary;
  });
}
export function store(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode: no saving */
  }
}
export function loadSaved(): Saved | null {
  try {
    const t = localStorage.getItem(KEY);
    const s = t ? (JSON.parse(t) as Saved) : null;
    return s && s.v === 1 ? s : null;
  } catch {
    return null;
  }
}
export function clearSaved() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing */
  }
}
