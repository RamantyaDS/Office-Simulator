// Things that happen during the day: a few each day at random times; the game pauses and the boss picks what to
// do. Every choice changes the numbers or how people feel.
import type { Company } from './company';
import type { Emp, Staff } from './staff';

export interface Choice {
  label: string;
  note?: string;
  run: (c: Company, st: Staff) => string;
}
export interface GameEvent {
  id: string;
  title: string;
  text: string;
  choices: Choice[];
}
interface Def {
  id: string;
  weight: number;
  /** Only between these game minutes. */
  from?: number;
  to?: number;
  make: (c: Company, st: Staff) => GameEvent | null;
}

const inside = (e: Emp) => e.act !== 'off' && e.act !== 'left' && !e.resigned;
const who = (st: Staff, name: string) => st.emps.find((e) => e.p.name === name && inside(e));
const all = (st: Staff, f: (e: Emp) => void) => st.emps.filter(inside).forEach(f);
const mood = (e: Emp | undefined, d: number) => e && (e.mood = Math.max(0, Math.min(100, e.mood + d)));
const rp = (jt: number) => (jt >= 1 ? `Rp ${jt.toLocaleString('id-ID')} jt` : `Rp ${Math.round(jt * 1000)} rb`);

const DEFS: Def[] = [
  {
    id: 'server',
    weight: 3,
    make: (c, st) => {
      const dimas = who(st, 'Dimas');
      return {
        id: 'server',
        title: 'Server down!',
        text: 'Aplikasi tidak bisa dibuka. Pengguna mulai ramai mengeluh di media sosial.',
        choices: [
          dimas
            ? {
                label: 'Suruh Dimas tangani',
                note: 'DevOps andalan',
                run: () => {
                  c.today.dev = Math.max(0, c.today.dev - 30);
                  c.rating -= 0.03;
                  mood(dimas, -6);
                  return 'Dimas: "Aman, Pak. Cuma disk penuh." Server pulih dalam 20 menit.';
                },
              }
            : {
                label: 'Telepon Dimas di rumah',
                note: 'Dia belum datang',
                run: () => {
                  c.rating -= 0.1;
                  return 'Dimas memperbaiki dari kasur. Butuh satu jam, rating turun sedikit.';
                },
              },
          {
            label: 'Semua engineer turun tangan',
            note: 'Cepat, tapi fitur tertunda',
            run: () => {
              c.today.dev = Math.max(0, c.today.dev - 120);
              return 'Server pulih dalam 10 menit. Pekerjaan fitur hari ini tertunda.';
            },
          },
          {
            label: 'Biarkan, nanti juga pulih',
            run: () => {
              c.rating -= 0.3;
              c.users = Math.max(1000, c.users - 600);
              return 'Server mati dua jam. 600 pengguna menghapus aplikasi.';
            },
          },
        ],
      };
    },
  },
  {
    id: 'investor',
    weight: 1.5,
    from: 9 * 60 + 30,
    to: 15 * 60,
    make: (c, st) => ({
      id: 'investor',
      title: 'Investor mampir',
      text: 'Seorang angel investor kebetulan lewat dan ingin melihat kantor.',
      choices: [
        {
          label: 'Ajak keliling kantor',
          run: () => {
            const ppl = st.emps.filter(inside);
            const avg = ppl.reduce((s, e) => s + e.mood, 0) / Math.max(1, ppl.length);
            const slack = ppl.filter((e) => e.act === 'phone' || e.act === 'sleep').length;
            if (avg > 62 && slack <= 3) {
              c.cash += 750;
              return `Investor terkesan suasana kantor (mood rata-rata ${Math.round(avg)}). Dana Rp 750 jt masuk!`;
            }
            return slack > 3 ? `Investor melihat ${slack} orang main HP atau tidur. "Saya pikir-pikir dulu."` : 'Investor bilang kantornya terasa tegang. Belum ada keputusan.';
          },
        },
        { label: 'Bilang sedang sibuk', run: () => 'Investor pergi. Mungkin lain kali.' },
      ],
    }),
  },
  {
    id: 'printer',
    weight: 2,
    make: (c, st) => ({
      id: 'printer',
      title: 'Printer macet lagi',
      text: 'Kertas tersangkut, lampu oranye berkedip. Antrean print menumpuk.',
      choices: [
        {
          label: 'Panggil teknisi',
          note: rp(1.5),
          run: () => {
            c.cash -= 1.5;
            return 'Teknisi datang, printer normal lagi.';
          },
        },
        {
          label: 'Suruh Joko memukulnya',
          note: 'Metode tradisional',
          run: () => {
            if (st.rand() < 0.5) {
              mood(who(st, 'Joko'), 5);
              return 'Plak! Printer langsung jalan. Joko bangga.';
            }
            c.today.design = Math.max(0, c.today.design - 20);
            return 'Printer makin rusak. Tim desain kehilangan setengah jam.';
          },
        },
      ],
    }),
  },
  {
    id: 'listrik',
    weight: 1.5,
    make: (c, st) => ({
      id: 'listrik',
      title: 'Listrik padam',
      text: 'PLN padam di seluruh blok. Monitor gelap, AC mati.',
      choices: [
        {
          label: 'Nyalakan genset',
          note: `${rp(3)} solar`,
          run: () => {
            c.cash -= 3;
            return 'Genset menyala dalam 15 detik. Kerja jalan terus.';
          },
        },
        {
          label: 'Tunggu PLN',
          run: () => {
            c.today.dev = Math.max(0, c.today.dev - 60);
            c.today.design = Math.max(0, c.today.design - 18);
            c.today.tickets = Math.max(0, c.today.tickets - 6);
            all(st, (e) => mood(e, -4));
            return 'Satu jam tanpa listrik. Pekerjaan tertunda, semua kepanasan.';
          },
        },
      ],
    }),
  },
  {
    id: 'viral',
    weight: 1.5,
    make: (c, st) => {
      const g = who(st, 'Gilang') ?? who(st, 'Melati');
      if (!g) return null;
      return {
        id: 'viral',
        title: `Konten ${g.p.name} viral!`,
        text: `Video TikTok buatan ${g.p.name} tentang aplikasi kita ditonton 2 juta kali.`,
        choices: [
          {
            label: `Kasih bonus ${g.p.name}`,
            note: rp(2),
            run: () => {
              c.cash -= 2;
              c.users += 2500;
              mood(g, 25);
              return `+2.500 pengguna baru. ${g.p.name} makin semangat bikin konten.`;
            },
          },
          {
            label: 'Bagus, lanjutkan',
            run: () => {
              c.users += 2500;
              return '+2.500 pengguna baru.';
            },
          },
        ],
      };
    },
  },
  {
    id: 'bugparah',
    weight: 2,
    make: (c) => ({
      id: 'bugparah',
      title: 'Bug parah dilaporkan',
      text: 'Pengguna tidak bisa login di Android lama. Ulasan bintang satu berdatangan.',
      choices: [
        {
          label: 'Hotfix sekarang',
          note: 'Fitur hari ini tertunda',
          run: () => {
            c.today.dev = Math.max(0, c.today.dev - 140);
            c.rating += 0.05;
            return 'Hotfix rilis sore ini. Pengguna lega.';
          },
        },
        {
          label: 'Masukkan backlog',
          run: () => {
            c.bugsOpen += 5;
            c.rating -= 0.15;
            return 'Bug menunggu. Rating turun, backlog bug bertambah.';
          },
        },
      ],
    }),
  },
  {
    id: 'ultah',
    weight: 1.5,
    from: 9 * 60,
    to: 16 * 60,
    make: (c, st) => {
      const ppl = st.emps.filter(inside);
      if (!ppl.length) return null;
      const e = ppl[Math.floor(st.rand() * ppl.length)];
      return {
        id: 'ultah',
        title: `${e.p.name} ulang tahun!`,
        text: `Hari ini ${e.p.name} (${e.p.role}) ulang tahun.`,
        choices: [
          {
            label: 'Belikan kue untuk semua',
            note: rp(0.5),
            run: () => {
              c.cash -= 0.5;
              all(st, (o) => mood(o, 6));
              mood(e, 15);
              c.reputation = Math.min(100, c.reputation + 4);
              return 'Semua kumpul di pantry, tiup lilin. Mood kantor naik.';
            },
          },
          {
            label: 'Ucapkan selamat saja',
            run: () => {
              mood(e, 5);
              return `${e.p.name}: "Makasih, Pak!"`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'resign',
    weight: 1,
    make: (c, st) => {
      const ppl = st.emps.filter((e) => inside(e) && !e.p.post).sort((a, b) => a.mood - b.mood);
      const e = ppl[0];
      if (!e || e.mood > 55) return null;
      return {
        id: 'resign',
        title: `${e.p.name} mau resign`,
        text: `${e.p.name} (${e.p.role}, mood ${Math.round(e.mood)}) ditawari startup sebelah dengan gaji lebih besar.`,
        choices: [
          {
            label: 'Naikkan gaji',
            note: '+Rp 2 jt/bulan',
            run: () => {
              e.p.salary += 2;
              mood(e, 30);
              return `${e.p.name} batal resign. "Terima kasih, Pak!"`;
            },
          },
          {
            label: 'Ajak ngobrol dari hati ke hati',
            run: () => {
              if (st.rand() < 0.55 || c.reputation > 30) {
                mood(e, 15);
                return `${e.p.name} merasa didengar dan memutuskan bertahan.`;
              }
              e.resigned = true;
              return `${e.p.name} tetap pergi. Mejanya kosong mulai besok.`;
            },
          },
          {
            label: 'Biarkan pergi',
            run: () => {
              e.resigned = true;
              all(st, (o) => mood(o, -3));
              return `${e.p.name} pamit. Kantor terasa sedikit lebih sepi.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'ac',
    weight: 1.5,
    make: (c, st) => {
      const fl = 1 + Math.floor(st.rand() * 3);
      return {
        id: 'ac',
        title: `AC lantai ${fl + 1} mati`,
        text: 'Suhu naik ke 31°C. Orang-orang mulai mengipas dengan map.',
        choices: [
          {
            label: 'Panggil teknisi AC',
            note: rp(2),
            run: () => {
              c.cash -= 2;
              return 'AC dingin lagi dalam satu jam.';
            },
          },
          {
            label: 'Bawa kipas angin',
            run: () => {
              st.emps.filter((e) => inside(e) && e.seatFloor === fl).forEach((e) => mood(e, -10));
              return `Lantai ${fl + 1} gerah seharian. Mood mereka turun.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'hackathon',
    weight: 1,
    from: 14 * 60,
    to: 16 * 60 + 30,
    make: (c, st) => ({
      id: 'hackathon',
      title: 'Usul hackathon malam ini',
      text: 'Para engineer mau begadang mengerjakan fitur impian mereka.',
      choices: [
        {
          label: 'Setuju! Traktir makan malam',
          note: rp(3),
          run: () => {
            c.cash -= 3;
            st.emps.filter((e) => inside(e) && /Engineer/.test(e.p.role)).forEach((e) => {
              e.lembur = true;
              mood(e, 8);
            });
            return 'Engineer lembur malam ini dengan semangat. Besok mereka capek.';
          },
        },
        { label: 'Tidak dulu', run: () => 'Semua pulang tepat waktu.' },
      ],
    }),
  },
  {
    id: 'gosip',
    weight: 1.5,
    make: (c, st) => {
      const src = who(st, 'Putri') ?? who(st, 'Wulan') ?? who(st, 'Melati');
      if (!src) return null;
      return {
        id: 'gosip',
        title: 'Gosip PHK beredar',
        text: `Katanya dari ${src.p.name}: "Bulan depan bakal ada pengurangan karyawan." Semua jadi gelisah.`,
        choices: [
          {
            label: 'Klarifikasi lewat pengumuman',
            run: () => {
              all(st, (e) => mood(e, 4));
              c.reputation = Math.min(100, c.reputation + 3);
              return 'Pengumuman di speaker: tidak ada PHK. Semua lega.';
            },
          },
          {
            label: `Tegur ${src.p.name}`,
            run: () => {
              mood(src, -15);
              all(st, (e) => mood(e, -2));
              c.reputation = Math.max(-100, c.reputation - 4);
              return `${src.p.name} kesal. Gosipnya berhenti, tapi suasana kaku.`;
            },
          },
          {
            label: 'Diamkan',
            run: () => {
              all(st, (e) => mood(e, -8));
              return 'Gosip makin liar. Mood kantor turun.';
            },
          },
        ],
      };
    },
  },
  {
    id: 'kopi',
    weight: 1.5,
    make: (c, st) => ({
      id: 'kopi',
      title: 'Kopi di pantry habis',
      text: 'Toples kopi kosong. Ada yang sudah menguap tiga kali.',
      choices: [
        {
          label: 'Beli kopi premium',
          note: rp(1),
          run: () => {
            c.cash -= 1;
            all(st, (e) => mood(e, 4));
            return 'Kopi baru datang. Aroma pantry harum lagi.';
          },
        },
        {
          label: 'Besok saja',
          run: () => {
            all(st, (e) => (e.energy = Math.max(0, e.energy - 10)));
            return 'Semua lemas sepanjang sore.';
          },
        },
      ],
    }),
  },
  {
    id: 'wifi',
    weight: 1.5,
    make: (c, st) => ({
      id: 'wifi',
      title: 'WiFi lemot!',
      text: '"Internet mati!" teriak satu lantai. Video call klien putus-putus.',
      choices: [
        {
          label: 'Panggil vendor internet',
          note: rp(1.5),
          run: () => {
            c.cash -= 1.5;
            return 'Vendor mengganti modem. Internet kencang lagi.';
          },
        },
        {
          label: 'Restart router sendiri',
          run: () => {
            if (st.rand() < 0.65) return 'Cabut, tunggu 10 detik, colok. Berhasil! Kamu pahlawan IT hari ini.';
            c.today.tickets = Math.max(0, c.today.tickets - 5);
            c.today.dev = Math.max(0, c.today.dev - 30);
            return 'Router malah tidak mau menyala lagi. Setengah jam kerja hilang.';
          },
        },
      ],
    }),
  },
  {
    id: 'kompetitor',
    weight: 1,
    make: (c, st) => ({
      id: 'kompetitor',
      title: 'Kompetitor rilis fitur yang sama',
      text: 'Startup sebelah baru saja meluncurkan fitur yang sedang kita kerjakan.',
      choices: [
        {
          label: 'Semua engineer lembur',
          run: () => {
            st.emps.filter((e) => inside(e) && /Engineer/.test(e.p.role)).forEach((e) => {
              e.lembur = true;
              mood(e, -6);
            });
            return 'Engineer lembur malam ini untuk mengejar. Mereka kurang senang.';
          },
        },
        {
          label: 'Fokus ke kualitas',
          run: () => {
            c.rating += 0.05;
            return 'Kita rilis belakangan, tapi lebih rapi. Pengguna setia menghargainya.';
          },
        },
      ],
    }),
  },
  {
    id: 'klien',
    weight: 1.5,
    make: (c, st) => ({
      id: 'klien',
      title: 'Klien besar menelepon',
      text: 'Perusahaan logistik yang memakai aplikasi kita komplain, minta bicara langsung dengan bos.',
      choices: [
        {
          label: 'Angkat sendiri',
          run: () => {
            c.reputation = Math.min(100, c.reputation + 2);
            c.rating += 0.03;
            return 'Kamu menenangkan klien dan menjanjikan perbaikan. Mereka puas.';
          },
        },
        {
          label: 'Lempar ke tim support',
          run: () => {
            c.ticketsIn += 5;
            mood(who(st, 'Reza'), -5);
            return 'Tim support kebanjiran 5 tiket tambahan dari klien itu.';
          },
        },
      ],
    }),
  },
];

/** Times today when something will happen (one to three, between 09.00 and 16.30). */
export function scheduleEvents(rand: () => number) {
  const n = 1 + Math.floor(rand() * 3);
  return Array.from({ length: n }, () => 9 * 60 + rand() * (7.5 * 60)).sort((a, b) => a - b);
}

/** Pick an event fitting the hour (not one already seen today). */
export function pickEvent(c: Company, st: Staff, now: number, seen: Set<string>): GameEvent | null {
  const fit = DEFS.filter((d) => !seen.has(d.id) && (d.from ?? 0) <= now && now <= (d.to ?? 24 * 60));
  for (let tries = 0; tries < 6 && fit.length; tries++) {
    const total = fit.reduce((s, d) => s + d.weight, 0);
    let r = st.rand() * total;
    const d = fit.find((x) => (r -= x.weight) < 0) ?? fit[0];
    const ev = d.make(c, st);
    if (ev) {
      seen.add(d.id);
      return ev;
    }
    fit.splice(fit.indexOf(d), 1);
  }
  return null;
}
export const EVENT_IDS = DEFS.map((d) => d.id);
/** One event by id (for tests and debugging). */
export const makeEvent = (id: string, c: Company, st: Staff) => DEFS.find((d) => d.id === id)?.make(c, st) ?? null;

/** Papers waiting on the boss's desk each morning (approve or refuse). */
const REQUESTS: Def[] = [
  {
    id: 'cuti',
    weight: 2,
    make: (c, st) => {
      const ppl = st.emps.filter((e) => !e.resigned && !e.p.post);
      const e = ppl[Math.floor(st.rand() * ppl.length)];
      return {
        id: 'cuti',
        title: `Pengajuan cuti: ${e.p.name}`,
        text: `${e.p.name} (${e.p.role}) minta cuti besok untuk acara keluarga.`,
        choices: [
          {
            label: 'Setujui',
            run: () => {
              mood(e, 15);
              e.leaveTomorrow = true;
              return `Disetujui. ${e.p.name} libur besok dan pulang dengan senyum.`;
            },
          },
          {
            label: 'Tolak',
            run: () => {
              mood(e, -12);
              return `Ditolak. ${e.p.name} kecewa.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'reimburse',
    weight: 2,
    make: (c, st) => {
      const ppl = st.emps.filter((e) => !e.resigned);
      const e = ppl[Math.floor(st.rand() * ppl.length)];
      const amt = 0.2 + Math.round(st.rand() * 8) / 10;
      return {
        id: 'reimburse',
        title: `Reimburse ${rp(amt)}`,
        text: `${e.p.name} mengajukan penggantian ongkos taksi ke kantor klien.`,
        choices: [
          {
            label: 'Setujui',
            run: () => {
              c.cash -= amt;
              mood(e, 5);
              return 'Dicap DISETUJUI. Finance akan mentransfer.';
            },
          },
          {
            label: 'Tolak',
            run: () => {
              mood(e, -8);
              return 'Ditolak: "nota tidak lengkap".';
            },
          },
        ],
      };
    },
  },
  {
    id: 'monitor',
    weight: 1,
    make: (c) =>
      c.perks.design > 1
        ? null
        : {
            id: 'monitor',
            title: 'Monitor baru untuk tim desain',
            text: 'Laras: "Warna di monitor lama melenceng, Pak. Kami butuh monitor yang akurat warnanya."',
            choices: [
              {
                label: 'Setujui',
                note: rp(12),
                run: () => {
                  c.cash -= 12;
                  c.perks.design = 1.12;
                  return 'Monitor baru dipasang. Tim desain bekerja 12% lebih cepat.';
                },
              },
              { label: 'Tolak', run: () => 'Tim desain tetap memakai monitor lama.' },
            ],
          },
  },
  {
    id: 'kursi',
    weight: 1,
    make: (c) =>
      c.perks.chairs
        ? null
        : {
            id: 'kursi',
            title: 'Kursi ergonomis',
            text: 'Bu Ratna: "Banyak yang mengeluh sakit pinggang. Usul ganti semua kursi."',
            choices: [
              {
                label: 'Setujui',
                note: rp(30),
                run: () => {
                  c.cash -= 30;
                  c.perks.chairs = true;
                  return 'Kursi baru datang. Semua lebih tahan lama bekerja (energi turun lebih lambat).';
                },
              },
              { label: 'Tolak', run: () => 'Kursi lama tetap dipakai. Pinggang tetap pegal.' },
            ],
          },
  },
  {
    id: 'tools',
    weight: 1,
    make: (c) =>
      c.perks.dev > 1
        ? null
        : {
            id: 'tools',
            title: 'Langganan tools AI untuk engineer',
            text: 'Kevin: "Dengan asisten coding, kita bisa lebih cepat, Pak."',
            choices: [
              {
                label: 'Setujui',
                note: 'Rp 0,5 jt/hari',
                run: () => {
                  c.perks.dev = 1.15;
                  return 'Langganan aktif. Engineer 15% lebih produktif.';
                },
              },
              { label: 'Tolak', run: () => 'Engineer tetap mengetik manual.' },
            ],
          },
  },
];

/** Phone calls that come in during the day (answered from the boss's desk). */
const CALLS: Def[] = [
  {
    id: 'media',
    weight: 1,
    make: (c) => ({
      id: 'media',
      title: 'Telepon dari media',
      text: 'Wartawan portal teknologi ingin wawancara tentang startup kita.',
      choices: [
        {
          label: 'Terima wawancara',
          run: () => {
            c.users += 400;
            c.reputation = Math.min(100, c.reputation + 2);
            return 'Artikel terbit sore ini. +400 pengguna penasaran.';
          },
        },
        { label: 'Tolak dengan sopan', run: () => 'Mungkin lain kali.' },
      ],
    }),
  },
  {
    id: 'vendor',
    weight: 1,
    make: (c) => ({
      id: 'vendor',
      title: 'Vendor cloud menelepon',
      text: 'Mereka menawarkan kontrak setahun: biaya server lebih murah, bayar di muka Rp 40 jt.',
      choices: [
        {
          label: 'Ambil kontraknya',
          note: 'Rp 40 jt sekarang',
          run: () => {
            c.cash -= 40;
            c.perks.cloud = 0.6;
            return 'Kontrak ditandatangani. Biaya server turun 40%.';
          },
        },
        { label: 'Tidak sekarang', run: () => 'Biaya server tetap seperti biasa.' },
      ],
    }),
  },
  {
    id: 'mama',
    weight: 0.6,
    make: () => ({
      id: 'mama',
      title: 'Telepon dari Mama',
      text: '"Nak, sudah makan belum? Jangan kerja terus."',
      choices: [{ label: 'Sudah, Ma', run: () => 'Mama: "Ya sudah. Jangan pulang malam-malam."' }],
    }),
  },
];

/** The morning's papers on the boss's desk. */
export function morningPapers(c: Company, st: Staff): GameEvent[] {
  const out: GameEvent[] = [];
  const pool = [...REQUESTS];
  const n = 2 + Math.floor(st.rand() * 2);
  while (out.length < n && pool.length) {
    const d = pool.splice(Math.floor(st.rand() * pool.length), 1)[0];
    const ev = d.make(c, st);
    if (ev) out.push(ev);
  }
  return out;
}
/** A call coming in now and then. */
export function phoneCall(c: Company, st: Staff): GameEvent | null {
  const d = CALLS[Math.floor(st.rand() * CALLS.length)];
  return d.make(c, st);
}
