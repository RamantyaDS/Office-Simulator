// The office day: 08.00 to 18.00 game time in about ten minutes at ×1 (one game minute per real second), the week
// from Monday, paused or run ×1–×4.
export const DAY_START = 8 * 60;
export const DAY_END = 18 * 60;
/** Game minutes per real second at ×1. */
export const RATE = 1;
export const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export interface Clock {
  day: number; // 0 = the first Monday
  min: number; // minutes since midnight
  speed: number; // 0 (paused), 1, 2, 4
}
export const newClock = (): Clock => ({ day: 0, min: DAY_START, speed: 1 });

/** Run the clock for dt real seconds; returns true when the working day ended in this step. */
export function tick(c: Clock, dt: number) {
  if (c.speed === 0 || c.min >= DAY_END) return false;
  c.min = Math.min(DAY_END, c.min + dt * RATE * c.speed);
  return c.min >= DAY_END;
}
/** Next working day (weekends skipped), back at 08.00. */
export function nextDay(c: Clock) {
  do c.day++;
  while (c.day % 7 >= 5);
  c.min = DAY_START;
}
export const weekday = (c: Clock) => DAYS[c.day % 7];
export const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}.${String(Math.floor(min % 60)).padStart(2, '0')}`;
/** 0 at the start of the working day, 1 at its end. */
export const dayT = (c: Clock) => (c.min - DAY_START) / (DAY_END - DAY_START);
