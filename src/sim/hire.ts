// Hiring and firing: someone leaves, the desk stays; the boss picks one of three candidates for the same role.
import type { Persona, Trait } from './biz/startup';
import type { Company } from './company';
import type { Emp, Staff } from './staff';

const FIRST = ['Andi', 'Bella', 'Cahyo', 'Dinda', 'Eko', 'Farah', 'Galih', 'Hana', 'Irfan', 'Jihan', 'Krisna', 'Lusi', 'Miko', 'Nabila', 'Oki', 'Prita', 'Rizky', 'Salsa', 'Teddy', 'Vina', 'Wahyu', 'Yuni', 'Zaki', 'Tiara'];
const TRAITS: Trait[] = ['rajin', 'mager', 'gosip', 'perfeksionis', 'jenius', 'telatan', 'penjilat', 'ramah'];
const SHIRTS = ['#3b5cc0', '#d9653b', '#3f9b6b', '#8a5cc2', '#d4a32c', '#2c8a95', '#c94a4a', '#5aa0c8', '#e0a3c0'];
const QUOTES = ['Saya siap belajar, Pak!', 'Di kantor lama saya juara.', 'Kapan gajian ya?', 'Saya suka tantangan.', 'Boleh WFH nggak?', 'Kopi di sini enak.'];

export interface Candidate {
  p: Persona;
}

/** Three people who applied for an empty desk (better ones ask for more). */
export function candidates(st: Staff, slot: Emp): Candidate[] {
  const r = st.rand;
  return [0, 1, 2].map((i) => {
    const skill = Math.round(50 + r() * 45);
    const t = r() < 0.7 ? [TRAITS[Math.floor(r() * TRAITS.length)]] : [];
    const long = r() < 0.5;
    return {
      p: {
        ...slot.p,
        name: FIRST[Math.floor(r() * FIRST.length)] + (i === 2 && r() < 0.3 ? ' Jr.' : ''),
        traits: t,
        skill,
        salary: Math.round(slot.p.salary * (0.6 + skill / 110) * 10) / 10,
        quote: QUOTES[Math.floor(r() * QUOTES.length)],
        story: 'Karyawan baru, masih masa percobaan.',
        look: { ...slot.p.look, shirt: SHIRTS[Math.floor(r() * SHIRTS.length)], long },
      },
    };
  });
}

/** The new person takes the empty desk from tomorrow; hiring costs a recruitment fee. */
export function hire(c: Company, slot: Emp, cand: Candidate) {
  slot.p = cand.p;
  slot.resigned = false;
  slot.mood = 80;
  slot.energy = 90;
  c.cash -= 5;
}

/** Firing: the desk is empty from now on, the others are uneasy for a while. */
export function fire(c: Company, st: Staff, e: Emp) {
  e.resigned = true;
  if (e.act !== 'off' && e.act !== 'left') Object.assign(e, { act: 'left', path: null, goal: null });
  for (const o of st.emps) if (o !== e && !o.resigned) o.mood = Math.max(0, o.mood - 5);
  c.reputation = Math.max(-100, c.reputation - 8);
}
