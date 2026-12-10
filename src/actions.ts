// What the UI does to the game: the office chat, closing the day, the next morning, saving and loading.
import { nextDay } from './sim/clock';
import { endDay, startCompanyDay } from './sim/company';
import { morningPapers, phoneCall, pickEvent, scheduleEvents, type Choice, type GameEvent } from './sim/events';
import { sfx } from './audio';
import { apply, clearSaved, serialize, store, type Saved } from './sim/save';
import { startDay } from './sim/staff';
import { game, useUI } from './state';

export function feed(text: string) {
  game.feed.push({ text, at: performance.now() });
  if (game.feed.length > 6) game.feed.shift();
  game.log.push({ min: game.clock.min, text });
  sfx('pop');
}

/** Something happens: pause and ask the boss. */
export function openEvent(ev: GameEvent) {
  if (useUI.getState().event) return;
  game.day.resume = game.clock.speed || game.day.resume || 1;
  game.clock.speed = 0;
  useUI.getState().set({ event: ev, eventMsg: '' });
  sfx('alert');
}
export function choose(ch: Choice) {
  const msg = ch.run(game.company, game.staff);
  game.log.push({ min: game.clock.min, text: msg });
  useUI.getState().set({ eventMsg: msg });
}
export function closeEvent() {
  useUI.getState().set({ event: null, eventMsg: '' });
  game.clock.speed = game.day.resume || 1;
}

/** The clock passed one of today's event or call times. */
export function happenings() {
  const d = game.day;
  const now = game.clock.min;
  if (d.times.length && now >= d.times[0]) {
    d.times.shift();
    const ev = pickEvent(game.company, game.staff, now, d.seen);
    if (ev) openEvent(ev);
  }
  if (d.calls.length && now >= d.calls[0]) {
    d.calls.shift();
    const ev = phoneCall(game.company, game.staff);
    if (ev) {
      d.missed.push(ev);
      feed('Telepon masuk di meja bos (L4)');
      sfx('ring');
    }
  }
}

function persist(day = game.clock.day) {
  const s = serialize(useUI.getState().company, game.clock, game.company, game.staff);
  s.day = day;
  store(s);
}

/** 18.00: the report, saved as the next morning. */
export function finishDay() {
  const rep = endDay(game.company, game.staff, game.clock.day);
  useUI.getState().set({ report: rep, selected: -1 });
  const c = { ...game.clock };
  nextDay(c);
  persist(c.day);
}

function morning() {
  startDay(game.staff);
  startCompanyDay(game.company, game.staff, game.clock.day % 7);
  const d = game.day;
  d.times = scheduleEvents(game.staff.rand);
  d.calls = scheduleEvents(game.staff.rand).slice(0, 2);
  d.seen.clear();
  d.papers = morningPapers(game.company, game.staff);
  d.missed = [];
  game.log = [];
}

export function nextWorkDay() {
  nextDay(game.clock);
  morning();
  useUI.getState().set({ report: null });
  persist();
}

export function continueSaved(s: Saved) {
  apply(s, game.clock, game.company, game.staff);
  game.clock.min = game.clock.min; // morning of the saved day
  morning();
  useUI.getState().set({ company: s.name });
}

export function newGame() {
  clearSaved();
}
