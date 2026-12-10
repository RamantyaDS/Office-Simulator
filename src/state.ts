// Game state: what React shows (screen, mode, floor) in a small store; what changes every frame (the clock, the
// boss) in plain objects the scene and the sim mutate.
import { create } from 'zustand';
import { newClock } from './sim/clock';
import { createStaff } from './sim/staff';
import { newCompany, startCompanyDay, type Report } from './sim/company';

export type Mode = 'gedung' | 'pantau' | 'bos';
export interface UI {
  screen: 'landing' | 'play';
  mode: Mode;
  floor: number;
  /** Floor slid out in the building view (hover). */
  hover: number;
  company: string;
  /** The person whose card is open (−1: none). */
  selected: number;
  /** The day's report when the working day is over. */
  report: Report | null;
  policies: boolean;
  /** What the person last told the boss. */
  reply: string;
  tick: number;
  set: (p: Partial<UI>) => void;
}
export const useUI = create<UI>((set) => ({
  screen: 'landing',
  mode: 'gedung',
  floor: 1,
  hover: -1,
  company: 'Lompat Labs',
  selected: -1,
  report: null,
  policies: false,
  reply: '',
  tick: 0,
  set: (p) => set(p),
}));

export const game = {
  clock: newClock(),
  boss: { floor: 0, x: 0, z: 6.5, yaw: Math.PI, speed: 0, phase: 0 },
  staff: createStaff(Date.now() % 100000),
  company: newCompany(),
  /** Office chat: the latest happenings, shown as toasts. */
  feed: [] as { text: string; at: number }[],
};
startCompanyDay(game.company, game.staff, 0);
/** How far each storey is slid out in the building view (the people on it go with it). */
export const drawer = new Float32Array(8);
/** Camera orbit for the boss's follow camera (yaw about the boss, set by dragging). */
export const look = { yaw: Math.PI, pitch: 0.45, dist: 6.5 };
