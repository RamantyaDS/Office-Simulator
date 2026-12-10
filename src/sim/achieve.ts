// Achievements, checked at each daily report.
import type { Company, Report } from './company';

export const ACHIEVEMENTS: { id: string; name: string; note: string; test: (c: Company, r: Report) => boolean }[] = [
  { id: 'pertama', name: 'Hari pertama', note: 'Selesaikan satu hari kerja', test: () => true },
  { id: 'tiga', name: 'Bintang tiga', note: 'Dapat rapor ★★★', test: (_, r) => r.stars === 3 },
  { id: 'sidak', name: 'Sidak jitu', note: 'Tangkap 3 orang bermalas-malasan dalam sehari', test: (c) => c.today.caught >= 3 },
  { id: 'seminggu', name: 'Seminggu sempurna', note: 'Lima rapor ★★★ berturut-turut', test: (c) => c.history.length >= 5 && c.history.slice(-5).every((h) => h.stars === 3) },
  { id: 'baik', name: 'Bos idaman', note: 'Reputasi bos di atas 50', test: (c) => c.reputation > 50 },
  { id: 'galak', name: 'Bos killer', note: 'Reputasi bos di bawah −50', test: (c) => c.reputation < -50 },
  { id: 'seratus', name: 'Seratus ribu', note: '100.000 pengguna', test: (c) => c.users >= 100000 },
  { id: 'rating', name: 'Bintang lima', note: 'Rating aplikasi 4,8 ke atas', test: (c) => c.rating >= 4.8 },
];

/** Newly earned achievements (added to the company's list). */
export function checkAchievements(c: Company, r: Report) {
  const got = (c.achievements ??= []);
  const fresh = ACHIEVEMENTS.filter((a) => !got.includes(a.id) && a.test(c, r));
  got.push(...fresh.map((a) => a.id));
  return fresh;
}
