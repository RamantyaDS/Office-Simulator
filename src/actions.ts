// What the UI does to the game: the office chat, closing the day, the next morning, saving and loading.
import { nextDay } from './sim/clock';
import { endDay, startCompanyDay } from './sim/company';
import { apply, clearSaved, serialize, store, type Saved } from './sim/save';
import { startDay } from './sim/staff';
import { game, useUI } from './state';

export function feed(text: string) {
  game.feed.push({ text, at: performance.now() });
  if (game.feed.length > 6) game.feed.shift();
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
