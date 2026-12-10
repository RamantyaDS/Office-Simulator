// The startup's numbers: what each person's work adds up to (features, bugs closed, tickets answered, campaigns),
// the day's targets, users, rating, money and runway, the boss's commands and office policies, the daily report.
import { DAY_END } from './clock';
import { FLOORS } from './biz/startup';
import { goTo, type Emp, type Staff } from './staff';
import { spots } from './layout';
import { office, policy } from './policy';
import { checkAchievements } from './achieve';
export { policy };

export type Dept = 'dev' | 'qa' | 'support' | 'design' | 'marketing' | 'hr' | 'finance' | 'front';
export function deptOf(role: string): Dept {
  if (/Backend|Frontend|DevOps/.test(role)) return 'dev';
  if (/QA/.test(role)) return 'qa';
  if (/Support/.test(role)) return 'support';
  if (/UI\/UX|Desainer/.test(role)) return 'design';
  if (/Marketing|Content/.test(role)) return 'marketing';
  if (/HR/.test(role)) return 'hr';
  if (/Finance/.test(role)) return 'finance';
  return 'front';
}

export type Policy = keyof typeof policy;
export const POLICIES: { id: Policy; name: string; note: string }[] = [
  { id: 'kopiGratis', name: 'Kopi gratis', note: 'Ngopi lebih nendang, mood +4. Biaya Rp 0,6 jt/hari.' },
  { id: 'laranganHP', name: 'Larangan main HP', note: 'Jarang ada yang main HP, tapi yang mager kesal (mood −6).' },
  { id: 'wfhJumat', name: 'WFH hari Jumat', note: 'Jumat sebagian kerja dari rumah (output 80%), mood +5 sepanjang minggu.' },
  { id: 'jamFleksibel', name: 'Jam masuk fleksibel', note: 'Datang lebih santai, mood +3. Pagi lebih sepi.' },
];

export interface Day {
  dev: number; // feature points
  design: number;
  bugs: number; // bugs closed
  tickets: number; // tickets answered
  campaign: number; // campaign points
  features: number; // features released today
  campaigns: number; // campaigns launched today
  caught: number; // slackers caught by the boss
}
export interface Company {
  cash: number; // Rp juta
  users: number;
  rating: number;
  bugsOpen: number;
  ticketsIn: number; // tickets arrived today
  devCarry: number;
  designCarry: number;
  campCarry: number;
  today: Day;
  history: Report[];
  reputation: number; // −100 (galak) … 100 (baik)
  funded: boolean;
  /** What the boss has bought: design and dev speed, chairs, a cheaper cloud contract. */
  perks: { design: number; dev: number; chairs: boolean; cloud: number };
  achievements?: string[];
}
export interface Report {
  day: number;
  targets: { label: string; got: number; want: number }[];
  stars: number;
  newUsers: number;
  revenue: number;
  cost: number;
  cash: number;
  runway: number;
  rating: number;
  best: string;
  worst: string;
  note: string;
  earned?: string[];
}

export const FEATURE_DEV = 200;
export const FEATURE_DESIGN = 60;
export const CAMPAIGN = 3;
const emptyDay = (): Day => ({ dev: 0, design: 0, bugs: 0, tickets: 0, campaign: 0, features: 0, campaigns: 0, caught: 0 });
export const newCompany = (): Company => ({ cash: 6000, users: 20000, rating: 4.2, bugsOpen: 14, ticketsIn: 24, devCarry: 0, designCarry: 0, campCarry: 0, today: emptyDay(), history: [], reputation: 0, funded: false, perks: { design: 1, dev: 1, chairs: false, cloud: 1 } });

/** The day's targets: they grow as the company does (one more feature every fourth day, …). */
export const targets = (c: Company) => {
  const n = c.history.length;
  return [
    { key: 'features', label: 'Fitur rilis', want: 2 + Math.floor(n / 4) },
    { key: 'bugs', label: 'Bug ditutup', want: Math.min(c.bugsOpen, 10 + n) || 1 },
    { key: 'tickets', label: 'Tiket dijawab', want: c.ticketsIn },
    { key: 'campaigns', label: 'Kampanye', want: 3 + Math.floor(n / 5) },
  ] as const;
};

const has = (e: Emp, t: string) => e.p.traits.includes(t as never);

/** How well someone works now (0.2–1.3). */
export function focus(e: Emp, bossNear: boolean) {
  let f = 0.3 + 0.7 * Math.sqrt(e.energy / 100) * ((e.mood / 100 + 0.3) / 1.3);
  if (e.hunger > 70) f -= 0.15;
  if (has(e, 'jenius')) f *= 1.3;
  if (has(e, 'rajin')) f *= 1.1;
  if (has(e, 'mager')) f *= 0.85;
  if (has(e, 'penjilat')) f *= bossNear ? 1.2 : 0.85;
  if (e.scoldUntil > 0) f *= 1.1;
  return Math.max(0.2, Math.min(1.3, f));
}

/** Back to work: off the phone, or the chat ends (the gossiper walks back to their own desk). */
function stopSlacking(st: Staff, e: Emp, now: number) {
  if (e.act === 'chat') {
    e.until = now;
    const g = e.chatWith !== undefined ? e : st.emps.find((o) => o.chatWith === e.id);
    if (g) g.until = now;
    return;
  }
  e.act = 'work';
  e.until = now + 1;
}

export interface Boss {
  floor: number;
  x: number;
  z: number;
  present: boolean; // walking the floors in the boss mode
}

/** Work, the boss's presence, and policies, for dMin game minutes. */
export function stepCompany(c: Company, st: Staff, boss: Boss, now: number, dMin: number, feed: (t: string) => void) {
  if (dMin <= 0) return;
  const d = c.today;
  office.repMood = c.reputation > 30 ? 4 : c.reputation < -30 ? -6 : 0;
  office.chairs = c.perks.chairs;
  for (const e of st.emps) {
    const near = boss.present && boss.floor === e.floor && Math.hypot(boss.x - e.x, boss.z - e.z) < 6;
    if (e.scoldUntil > 0) e.scoldUntil = Math.max(0, e.scoldUntil - dMin);
    // the boss walks by: phones go away; caught red-handed when he is right there
    if ((e.act === 'phone' || e.act === 'chat') && near) {
      const dist = Math.hypot(boss.x - e.x, boss.z - e.z);
      if (dist < 2.2) {
        const wasChat = e.act === 'chat';
        stopSlacking(st, e, now);
        e.mood = Math.max(0, e.mood - 4);
        e.caught++;
        d.caught++;
        feed(wasChat ? `${e.p.name} ketahuan bergosip!` : `${e.p.name} ketahuan main HP!`);
      } else if (st.rand() < 0.08 * dMin) stopSlacking(st, e, now);
    }
    if (e.act === 'phone' || e.act === 'sleep' || e.act === 'chat') e.slackMin += dMin;
    if (e.act !== 'work') continue;
    const r = (e.p.skill / 100) * focus(e, near) * dMin * (policy.wfhJumat && e.wfh ? 0.8 : 1);
    e.out += r;
    switch (deptOf(e.p.role)) {
      case 'dev':
        d.dev += r * 0.25 * c.perks.dev;
        break;
      case 'design':
        d.design += r * 0.25 * c.perks.design;
        break;
      case 'qa':
        d.bugs += r * 0.032;
        break;
      case 'support':
        d.tickets += r * 0.085;
        break;
      case 'marketing':
        d.campaign += r * 0.012;
        break;
      case 'hr':
        // HR keeps the office happy
        for (const o of st.emps) if (o.act !== 'off' && o.act !== 'left') o.mood = Math.min(100, o.mood + r * 0.004);
        break;
    }
  }
  // features and campaigns as their points come in
  while (c.devCarry + d.dev >= FEATURE_DEV * (d.features + 1) && c.designCarry + d.design >= FEATURE_DESIGN * (d.features + 1)) {
    d.features++;
    c.bugsOpen += 3;
    feed(`Fitur baru rilis! (${d.features} hari ini)`);
  }
  while (c.campCarry + d.campaign >= CAMPAIGN * (d.campaigns + 1)) {
    d.campaigns++;
    feed(`Kampanye marketing tayang (${d.campaigns} hari ini)`);
  }
}

/** Daily cost (Rp juta): salaries over 22 working days, rent, servers, policies. */
export function dailyCost(c: Company, st: Staff) {
  const pay = st.emps.reduce((s, e) => s + (e.resigned ? 0 : e.p.salary), 0) / 22;
  return pay + 4 + c.users * 0.00012 * c.perks.cloud + (policy.kopiGratis ? 0.6 : 0) + (c.perks.dev > 1 ? 0.5 : 0) + st.emps.reduce((s, e) => s + e.bonusToday, 0);
}
/** Months of money left at today's burn. */
export function runway(c: Company, st: Staff) {
  const burn = (dailyCost(c, st) - c.users * 0.000025) * 22;
  return burn <= 0 ? 99 : c.cash / burn;
}

/** 18.00: the day's numbers into a report, users and money updated. */
export function endDay(c: Company, st: Staff, day: number): Report {
  const d = c.today;
  // overtime: people who stayed work 1.5 hours more
  for (const e of st.emps)
    if (e.lembur) {
      const r = (e.p.skill / 100) * 0.8 * 90;
      e.out += r;
      const dep = deptOf(e.p.role);
      if (dep === 'dev') d.dev += r * 0.25;
      if (dep === 'design') d.design += r * 0.25;
      if (dep === 'qa') d.bugs += r * 0.032;
      if (dep === 'support') d.tickets += r * 0.085;
      if (dep === 'marketing') d.campaign += r * 0.012;
    }
  while (c.devCarry + d.dev >= FEATURE_DEV * (d.features + 1) && c.designCarry + d.design >= FEATURE_DESIGN * (d.features + 1)) {
    d.features++;
    c.bugsOpen += 3;
  }
  while (c.campCarry + d.campaign >= CAMPAIGN * (d.campaigns + 1)) d.campaigns++;
  c.devCarry = c.devCarry + d.dev - d.features * FEATURE_DEV;
  c.designCarry = Math.min(FEATURE_DESIGN * 3, c.designCarry + d.design - d.features * FEATURE_DESIGN);
  c.campCarry = c.campCarry + d.campaign - d.campaigns * CAMPAIGN;
  const bugs = Math.min(Math.floor(d.bugs), c.bugsOpen);
  c.bugsOpen -= bugs;
  const answered = Math.min(Math.floor(d.tickets), c.ticketsIn);
  const unanswered = c.ticketsIn - answered;
  c.rating = Math.max(1, Math.min(5, c.rating + 0.05 * d.features - 0.01 * Math.max(0, c.bugsOpen - 10) - 0.02 * unanswered / 5 + 0.01 * d.campaigns));
  const ratingK = (c.rating - 2.5) / 2;
  const newUsers = Math.round(d.campaigns * 450 * ratingK + d.features * 280 * ratingK - c.users * 0.002 * (c.bugsOpen > 20 ? 2 : 1));
  c.users = Math.max(1000, c.users + newUsers);
  const revenue = c.users * 0.000025 * 22 / 22;
  const cost = dailyCost(c, st);
  c.cash += revenue - cost;
  const tg = targets(c).map((t) => ({ label: t.label, want: t.want, got: t.key === 'features' ? d.features : t.key === 'campaigns' ? d.campaigns : t.key === 'bugs' ? bugs : answered }));
  const avg = tg.reduce((s, t) => s + Math.min(1.2, t.got / Math.max(1, t.want)), 0) / tg.length;
  const stars = avg >= 0.95 ? 3 : avg >= 0.65 ? 2 : 1;
  const ranked = st.emps.filter((e) => !e.p.post).sort((a, b) => b.out - a.out);
  const lazy = st.emps.filter((e) => e.slackMin > 0).sort((a, b) => b.slackMin - a.slackMin)[0];
  let note = '';
  if (!c.funded && c.users >= 100000) {
    c.funded = true;
    c.cash += 30000;
    note = 'Investor terkesan dengan 100 ribu pengguna: pendanaan Seri A Rp 30 M masuk!';
  } else if (c.cash <= 0) note = 'Uang habis. Perusahaan bangkrut…';
  const rep: Report = {
    day,
    targets: tg,
    stars,
    newUsers,
    revenue,
    cost,
    cash: c.cash,
    runway: runway(c, st),
    rating: c.rating,
    best: ranked[0] ? `${ranked[0].p.name} (${ranked[0].p.role})` : '-',
    worst: lazy ? `${lazy.p.name}, ${Math.round(lazy.slackMin)} menit main HP/tidur` : 'Tidak ada yang bermalas-malasan',
    note,
  };
  c.history.push(rep);
  rep.earned = checkAchievements(c, rep).map((a) => a.name);
  return rep;
}

/** Morning: a fresh day of work, today's support tickets from the users, the people's daily flags reset. */
export function startCompanyDay(c: Company, st: Staff, weekday: number) {
  c.today = emptyDay();
  c.ticketsIn = Math.round((c.users / 1000) * 1.2 * (c.rating < 3.5 ? 1.4 : 1));
  for (const e of st.emps) {
    if (e.lembur) {
      e.energy = Math.max(20, e.energy - 30);
      e.mood = Math.max(0, e.mood - 8);
    }
    e.out = 0;
    e.slackMin = 0;
    e.praised = false;
    e.lembur = false;
    e.bonusToday = 0;
    e.caught = 0;
    e.scoldUntil = 0;
    e.wfh = policy.wfhJumat && weekday === 4 && !e.p.post && st.rand() < 0.5;
    if (e.wfh || e.leaveTomorrow) e.arriveAt = DAY_END + 60; // stays home
    e.leaveTomorrow = false;
    if (policy.jamFleksibel) e.arriveAt += st.rand() * 25;
    if (weekday === 4) e.mood = Math.min(100, e.mood + 6); // payday
    e.mood = Math.min(100, e.mood + (policy.kopiGratis ? 4 : 0) + (policy.wfhJumat ? 5 : 0) + (policy.jamFleksibel ? 3 : 0) - (policy.laranganHP && has(e, 'mager') ? 6 : 0));
  }
}

export type Command = 'fokus' | 'ngopi' | 'puji' | 'tegur' | 'bonus' | 'lembur';
export const COMMANDS: { id: Command; label: string; note: string }[] = [
  { id: 'fokus', label: 'Fokus kerja', note: 'Berhenti main HP / bangun' },
  { id: 'ngopi', label: 'Ngopi dulu', note: 'Energi naik' },
  { id: 'puji', label: 'Puji', note: 'Mood naik' },
  { id: 'tegur', label: 'Tegur', note: 'Lebih fokus, mood turun' },
  { id: 'bonus', label: 'Bonus Rp 1 jt', note: 'Mood naik banyak' },
  { id: 'lembur', label: 'Lembur malam ini', note: '+1,5 jam kerja, besok capek' },
];

/** The boss tells someone something; returns what they answer. */
export function command(c: Company, st: Staff, e: Emp, cmd: Command, now: number): string {
  const inside = e.act !== 'off' && e.act !== 'left';
  if (!inside && cmd !== 'bonus') return e.act === 'off' ? `${e.p.name} belum datang.` : `${e.p.name} sudah pulang.`;
  switch (cmd) {
    case 'fokus':
      if (e.act === 'phone' || e.act === 'sleep') {
        e.act = 'work';
        e.until = now + 1;
        e.mood = Math.max(0, e.mood - 3);
        return has(e, 'penjilat') ? 'Siap, Pak! Tadi cuma cek email kok.' : 'Iya, Pak… maaf.';
      }
      return 'Saya lagi kerja kok, Pak.';
    case 'ngopi': {
      const sp = spots(FLOORS[e.floor]).coffee.length ? e.floor : FLOORS.length - 1;
      const s = spots(FLOORS[sp]).coffee[0];
      e.lastCoffee = now;
      goTo(st, e, { floor: sp, x: s.x, z: s.z, yaw: s.yaw, act: 'coffee', dur: 4, sit: false });
      return 'Wah, makasih Pak! Ngopi dulu.';
    }
    case 'puji':
      if (e.praised) return 'Hehe, makasih lagi, Pak.';
      e.praised = true;
      e.mood = Math.min(100, e.mood + 12);
      c.reputation = Math.min(100, c.reputation + 2);
      return has(e, 'penjilat') ? 'Bapak memang bos terbaik!' : 'Makasih, Pak! Jadi semangat.';
    case 'tegur':
      e.mood = Math.max(0, e.mood - 12);
      e.scoldUntil = 60;
      if (e.act === 'phone' || e.act === 'sleep') {
        e.act = 'work';
        e.until = now + 1;
      }
      c.reputation = Math.max(-100, c.reputation - 3);
      return has(e, 'rajin') ? 'Hah? Saya salah apa, Pak…' : 'Baik, Pak. Saya perbaiki.';
    case 'bonus':
      e.bonusToday += 1;
      c.cash -= 1;
      e.mood = Math.min(100, e.mood + 20);
      c.reputation = Math.min(100, c.reputation + 3);
      return 'Serius, Pak?! Terima kasih banyak!';
    case 'lembur':
      if (e.lembur) return 'Iya Pak, malam ini saya lembur.';
      e.lembur = true;
      e.mood = Math.max(0, e.mood - (has(e, 'rajin') ? 2 : 8));
      return has(e, 'mager') ? 'Yah… iya deh, Pak.' : 'Siap, saya lembur malam ini.';
  }
}
