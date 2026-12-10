// The people: arrival, fingerprint, the walk (and the lift) to their seat, work, needs that send them for coffee,
// the toilet and lunch on the roof, slacking on the phone, dozing off, and going home. Stepped in game minutes;
// the scene only reads where everyone is and what they are doing.
import { STAFF, type Persona } from './biz/startup';
import { FLOORS } from './biz/startup';
import { DAY_END, DAY_START } from './clock';
import { ENTRANCE, LIFT_DOOR, TOILET_DOOR, place, seats, spots, walkGrid, type Seat, type Spot } from './layout';
import { findPath, type Pt } from './path';
import { office, policy } from './policy';

export type Act = 'off' | 'walk' | 'lift' | 'absen' | 'work' | 'sleep' | 'phone' | 'chat' | 'coffee' | 'rest' | 'lunch' | 'toilet' | 'print' | 'left';
export type Pose = 'stand' | 'walk' | 'sit' | 'type' | 'sleep' | 'phone' | 'eat' | 'drink';
export type Thought = '' | 'sleep' | 'food' | 'coffee' | 'toilet' | 'phone' | 'chat' | 'fire' | 'happy';

/** Where a trip ends and what happens there. */
interface Goal {
  floor: number;
  x: number;
  z: number;
  yaw: number;
  act: Act;
  dur: number; // game minutes
  sit: boolean;
  spot?: string;
}
export interface Emp {
  id: number;
  p: Persona;
  seat: Seat;
  seatFloor: number;
  energy: number;
  hunger: number;
  bladder: number;
  mood: number;
  floor: number;
  x: number;
  z: number;
  yaw: number;
  act: Act;
  until: number;
  path: Pt[] | null;
  pi: number;
  goal: Goal | null;
  liftT: number;
  arriveAt: number;
  leaveAt: number;
  lunchAt: number;
  hadLunch: boolean;
  lastCoffee: number;
  pose: Pose;
  sit: boolean;
  /** Walk animation phase. */
  phase: number;
  spot?: string;
  // today's record and the boss's doings
  out: number;
  slackMin: number;
  praised: boolean;
  lembur: boolean;
  bonusToday: number;
  caught: number;
  scoldUntil: number;
  wfh: boolean;
  /** Left the company. */
  resigned?: boolean;
  /** Who they are gossiping with. */
  chatWith?: number;
  /** Approved day off tomorrow. */
  leaveTomorrow?: boolean;
}

/** Walking speed (m per game minute: at ×1 one game minute passes in a real second). */
export const WALK = 1.5;
const GRIDS = FLOORS.map(walkGrid);
const SPOTS = FLOORS.map(spots);
const ROOF = FLOORS.length - 1;
const FINGER = (() => {
  const it = FLOORS[0].items.find((i) => i.k === 'finger')!;
  const [x, z] = place(it, 0, 0.5);
  return { x, z };
})();

/** Small seeded random generator (the same day plays the same way in tests). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Staff {
  emps: Emp[];
  taken: Map<string, number>;
  rand: () => number;
}

export function createStaff(seed = 1): Staff {
  const free = FLOORS.map((f) => seats(f).filter((s) => !s.boss));
  const emps = STAFF.map((p, id) => {
    const list = free[p.floor];
    const k = p.post ? list.findIndex((s) => s.post === p.post) : list.findIndex((s) => !s.post);
    const seat = list.splice(k, 1)[0];
    return { id, p: { ...p }, seat, seatFloor: p.floor, energy: 90, hunger: 10, bladder: 10, mood: 70, floor: 0, x: 0, z: 0, yaw: 0, act: 'off', until: 0, path: null, pi: 0, goal: null, liftT: 0, arriveAt: 0, leaveAt: 0, lunchAt: 0, hadLunch: false, lastCoffee: -999, pose: 'stand', sit: false, phase: 0, out: 0, slackMin: 0, praised: false, lembur: false, bonusToday: 0, caught: 0, scoldUntil: 0, wfh: false } as Emp;
  });
  const st: Staff = { emps, taken: new Map(), rand: rng(seed) };
  startDay(st);
  return st;
}

const has = (e: Emp, t: string) => e.p.traits.includes(t as never);

/** Morning: everyone is out, with today's arrival, lunch and leaving times. */
export function startDay(st: Staff) {
  const r = st.rand;
  st.taken.clear();
  for (const e of st.emps) {
    let arrive = DAY_START - 15 + r() * 40;
    if (has(e, 'rajin')) arrive = DAY_START - 25 + r() * 20;
    if (has(e, 'telatan')) arrive = DAY_START + 15 + r() * 50;
    if (e.p.post === 'satpam') arrive = DAY_START - 30;
    Object.assign(e, {
      act: 'off',
      floor: 0,
      x: ENTRANCE.x,
      z: ENTRANCE.z + 1,
      path: null,
      goal: null,
      arriveAt: arrive,
      leaveAt: 17 * 60 + r() * 40 + (has(e, 'rajin') ? 20 : 0) - (has(e, 'mager') ? 15 : 0),
      lunchAt: 12 * 60 - 10 + r() * 35,
      hadLunch: false,
      lastCoffee: -999,
      energy: 75 + r() * 25,
      hunger: 5 + r() * 15,
      bladder: r() * 25,
      pose: 'stand',
      sit: false,
      spot: undefined,
    });
  }
}

const inside = (e: Emp) => e.act !== 'off' && e.act !== 'left';
/** Is the person seen (not in the lift, the toilet, or out)? */
export const visible = (e: Emp) => inside(e) && e.act !== 'lift' && e.act !== 'toilet';

function release(st: Staff, e: Emp) {
  if (e.spot) st.taken.delete(e.spot);
  e.spot = undefined;
}

/** Send someone to a place, by lift if it is on another floor. */
export function goTo(st: Staff, e: Emp, g: Goal) {
  release(st, e);
  e.goal = g;
  e.sit = false;
  if (g.spot) {
    st.taken.set(g.spot, e.id);
    e.spot = g.spot;
  }
  const target = g.floor === e.floor ? g : { x: LIFT_DOOR.x, z: LIFT_DOOR.z };
  e.path = findPath(GRIDS[e.floor], e, target);
  e.pi = 1;
  e.act = 'walk';
  if (!e.path) {
    // nowhere to walk: jump there (never expected; the layout tests check every place is reached)
    Object.assign(e, { floor: g.floor, x: g.x, z: g.z });
    arrive(st, e, 0);
  }
}

const atSeat = (e: Emp, act: Act, dur: number, now: number): Goal => ({ floor: e.seatFloor, x: e.seat.x, z: e.seat.z, yaw: e.seat.yaw, act, dur, sit: true, ...(now ? {} : {}) });

/** Reached the end of a walk: take the lift on, or start what the trip was for. */
function arrive(st: Staff, e: Emp, now: number) {
  const g = e.goal!;
  if (g.floor !== e.floor) {
    e.act = 'lift';
    e.liftT = 0.6 + Math.abs(g.floor - e.floor) * 0.25 + st.rand() * 1.2;
    e.path = null;
    return;
  }
  e.path = null;
  e.x = g.x;
  e.z = g.z;
  e.yaw = g.yaw;
  e.sit = g.sit;
  e.act = g.act;
  e.until = now + g.dur;
  e.goal = null;
}

/** What someone at their desk decides to do next. */
function decide(st: Staff, e: Emp, now: number) {
  const r = st.rand;
  if (now >= e.leaveAt) return goTo(st, e, { floor: 0, x: ENTRANCE.x, z: ENTRANCE.z, yaw: 0, act: 'left', dur: 0, sit: false });
  if (e.bladder > 80) return goTo(st, e, { floor: e.floor, x: TOILET_DOOR.x, z: TOILET_DOOR.z, yaw: Math.PI / 2, act: 'toilet', dur: 3 + r() * 2, sit: false });
  if (!e.hadLunch && now >= e.lunchAt && !e.p.post) {
    e.hadLunch = true;
    const free = SPOTS[ROOF].rest.map((s, i) => ({ s, k: `${ROOF}:r${i}` })).filter((o) => !st.taken.has(o.k));
    if (free.length && r() < 0.8) {
      const o = free[Math.floor(r() * free.length)];
      return goTo(st, e, { floor: ROOF, x: o.s.x, z: o.s.z, yaw: o.s.yaw, act: 'lunch', dur: 30 + r() * 15, sit: o.s.sit, spot: o.k });
    }
    e.act = 'lunch';
    e.until = now + 25;
    return;
  }
  if (e.energy < 38 && now - e.lastCoffee > 70) {
    e.lastCoffee = now;
    const own = SPOTS[e.floor].coffee;
    const fl = own.length ? e.floor : ROOF;
    const list = SPOTS[fl].coffee;
    const i = Math.floor(r() * list.length);
    const s: Spot = list[i];
    return goTo(st, e, { floor: fl, x: s.x, z: s.z, yaw: s.yaw, act: 'coffee', dur: 3 + r() * 3, sit: false, spot: `${fl}:c${i}:${e.id}` });
  }
  if (e.energy < 14) {
    e.act = 'sleep';
    e.until = now + 8 + r() * 12;
    return;
  }
  const slack = (has(e, 'mager') ? 0.035 : 0.006) * (e.mood < 50 ? 2 : 1) * (policy.laranganHP ? 0.3 : 1);
  if (r() < slack) {
    e.act = 'phone';
    e.until = now + 5 + r() * 8;
    return;
  }
  if (has(e, 'gosip') && r() < (policy.laranganHP ? 0.008 : 0.012)) {
    const mates = st.emps.filter((o) => o !== e && o.act === 'work' && o.floor === e.floor && !o.p.post && Math.hypot(o.x - o.seat.x, o.z - o.seat.z) < 0.05);
    const o = mates[Math.floor(r() * mates.length)];
    if (o) {
      // stand in the aisle behind their chair, facing them
      const bx = o.seat.x - Math.sin(o.seat.yaw) * 0.75;
      const bz = o.seat.z - Math.cos(o.seat.yaw) * 0.75;
      const dur = 6 + r() * 6;
      goTo(st, e, { floor: e.floor, x: bx, z: bz, yaw: o.seat.yaw, act: 'chat', dur, sit: false });
      o.act = 'chat';
      o.until = now + dur + 3;
      e.chatWith = o.id;
      return;
    }
  }
  if (!e.p.post && r() < 0.004 && SPOTS[e.floor].printer.length) {
    const s = SPOTS[e.floor].printer[0];
    return goTo(st, e, { floor: e.floor, x: s.x, z: s.z, yaw: s.yaw, act: 'print', dur: 1.5, sit: false });
  }
  e.act = 'work';
  e.until = now + 1;
}

/** Advance everyone by dMin game minutes (now = the clock after the step). */
export function stepStaff(st: Staff, now: number, dMin: number) {
  if (dMin <= 0) return;
  for (const e of st.emps) {
    // needs
    if (inside(e)) {
      e.hunger = Math.min(100, e.hunger + 0.15 * dMin);
      e.bladder = Math.min(100, e.bladder + (0.18 + (e.id % 5) * 0.02) * dMin);
      const drain = (e.act === 'sleep' ? -0.5 : e.act === 'work' ? 0.11 : 0.05) * (office.chairs && e.act !== 'sleep' ? 0.85 : 1);
      e.energy = Math.max(0, Math.min(100, e.energy - drain * dMin));
      let target = 72 + (has(e, 'rajin') ? 6 : 0) - (has(e, 'mager') ? 4 : 0) + office.repMood;
      if (e.hunger > 70) target -= 15;
      if (e.energy < 25) target -= 12;
      if (e.bladder > 85) target -= 10;
      e.mood += (target - e.mood) * Math.min(1, 0.02 * dMin);
    }
    switch (e.act) {
      case 'off':
        if (!e.resigned && now >= e.arriveAt && now < DAY_END - 30) {
          Object.assign(e, { floor: 0, x: ENTRANCE.x + (st.rand() - 0.5) * 2, z: ENTRANCE.z, act: 'walk' });
          goTo(st, e, { floor: 0, x: FINGER.x, z: FINGER.z, yaw: Math.PI, act: 'absen', dur: 0.5, sit: false });
        }
        break;
      case 'walk': {
        const p = e.path!;
        let d = WALK * dMin;
        while (d > 0 && e.pi < p.length) {
          const q = p[e.pi];
          const dx = q.x - e.x;
          const dz = q.z - e.z;
          const L = Math.hypot(dx, dz);
          if (L > 1e-4) e.yaw = Math.atan2(dx, dz);
          if (L <= d) {
            e.x = q.x;
            e.z = q.z;
            d -= L;
            e.pi++;
          } else {
            e.x += (dx / L) * d;
            e.z += (dz / L) * d;
            d = 0;
          }
        }
        e.phase += WALK * dMin * 3.2;
        if (e.pi >= p.length) arrive(st, e, now);
        break;
      }
      case 'lift':
        e.liftT -= dMin;
        if (e.liftT <= 0) {
          const g = e.goal!;
          Object.assign(e, { floor: g.floor, x: LIFT_DOOR.x + (st.rand() - 0.5) * 0.8, z: LIFT_DOOR.z + 0.4 });
          goTo(st, e, g);
        }
        break;
      case 'absen':
        if (now >= e.until) goTo(st, e, atSeat(e, 'work', 1, now));
        break;
      case 'work':
        if (now >= e.until) decide(st, e, now);
        break;
      case 'sleep':
      case 'phone':
        if (now >= e.until) {
          e.act = 'work';
          e.until = now + 1;
        }
        break;
      case 'chat':
        if (now >= e.until) {
          if (e.chatWith !== undefined) {
            // the gossiper goes back to their desk; the one at their desk just turns back
            const o = st.emps[e.chatWith];
            if (o.act === 'chat') {
              o.act = 'work';
              o.until = now + 1;
            }
            e.chatWith = undefined;
            goTo(st, e, atSeat(e, 'work', 1, now));
          } else {
            e.act = 'work';
            e.until = now + 1;
          }
        }
        break;
      case 'lunch':
        if (now >= e.until) {
          e.hunger = 0;
          e.energy = Math.min(100, e.energy + 10);
          e.mood = Math.min(100, e.mood + 5);
          if (e.floor === e.seatFloor && Math.hypot(e.x - e.seat.x, e.z - e.seat.z) < 0.1) {
            e.act = 'work';
            e.until = now + 1;
          } else goTo(st, e, atSeat(e, 'work', 1, now));
        }
        break;
      case 'coffee':
      case 'toilet':
      case 'print':
        if (now >= e.until) {
          if (e.act === 'coffee') e.energy = Math.min(100, e.energy + (policy.kopiGratis ? 42 : 32));
          if (e.act === 'toilet') e.bladder = 0;
          goTo(st, e, atSeat(e, 'work', 1, now));
        }
        break;
      case 'rest':
        if (now >= e.until) goTo(st, e, atSeat(e, 'work', 1, now));
        break;
      case 'left':
        break;
    }
    e.pose = poseOf(e);
  }
  // the end of the day: whoever is still in goes home
  if (now >= DAY_END) for (const e of st.emps) if (inside(e)) Object.assign(e, { act: 'left', path: null, goal: null });
}

function poseOf(e: Emp): Pose {
  switch (e.act) {
    case 'walk':
      return 'walk';
    case 'work':
      return e.p.post ? 'sit' : 'type';
    case 'sleep':
      return 'sleep';
    case 'phone':
      return 'phone';
    case 'chat':
      return e.sit || e.chatWith === undefined ? 'sit' : 'stand';
    case 'lunch':
      return e.sit ? 'eat' : 'eat';
    case 'coffee':
      return 'drink';
    default:
      return e.sit ? 'sit' : 'stand';
  }
}

/** The bubble over someone's head. */
export function thought(e: Emp): Thought {
  if (e.act === 'sleep') return 'sleep';
  if (e.act === 'phone') return 'phone';
  if (e.act === 'chat') return 'chat';
  if (e.hunger > 75) return 'food';
  if (e.bladder > 75) return 'toilet';
  if (e.energy < 25) return 'coffee';
  return '';
}

/** What the card says someone is doing. */
export function doing(e: Emp): string {
  const g = e.goal;
  switch (e.act) {
    case 'off':
      return 'Belum datang';
    case 'left':
      return 'Sudah pulang';
    case 'walk':
      if (!g) return 'Berjalan';
      return g.act === 'chat' ? 'Mampir ke meja teman' : g.act === 'absen' ? 'Baru datang, ke mesin absen' : g.act === 'left' ? 'Pulang' : g.act === 'lunch' ? 'Ke atap untuk makan siang' : g.act === 'coffee' ? 'Mau ambil kopi' : g.act === 'toilet' ? 'Ke toilet' : g.act === 'print' ? 'Ambil hasil print' : 'Kembali ke meja';
    case 'lift':
      return 'Di dalam lift';
    case 'absen':
      return 'Absen sidik jari';
    case 'work':
      return e.p.post === 'satpam' ? 'Berjaga di pos' : e.p.post === 'reception' ? 'Menyambut tamu' : `Bekerja · ${e.p.role}`;
    case 'sleep':
      return 'Tertidur di meja';
    case 'phone':
      return 'Main HP diam-diam';
    case 'chat':
      return e.chatWith !== undefined ? 'Ngobrol (bergosip) di meja teman' : 'Diajak ngobrol teman';
    case 'coffee':
      return 'Ngopi';
    case 'lunch':
      return e.floor === ROOF ? 'Makan siang di atap' : 'Makan siang di meja';
    case 'toilet':
      return 'Di toilet';
    case 'print':
      return 'Mengambil print';
    case 'rest':
      return 'Istirahat';
  }
}
