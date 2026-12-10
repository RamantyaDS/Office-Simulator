// Business type "Startup aplikasi": the five floors of Lompat Labs. Coordinates: x east, z south (the street), metres
// from the building centre; the lift and stair core takes the north-east corner (see layout.ts).
import type { FloorDef, Item, Wall } from '../layout';

/** A pod of desks in two facing rows of `cols`, centred at (x, z), the rows' dividers on z. */
function pod(x: number, z: number, cols: number): Item[] {
  const out: Item[] = [];
  for (let i = 0; i < cols; i++) {
    const dx = x + (i - (cols - 1) / 2) * 1.42;
    out.push({ k: 'desk', x: dx, z: z + 0.37, q: 0 }, { k: 'desk', x: dx, z: z - 0.37, q: 2 });
  }
  return out;
}
/** A glass room's outline with a doorway (gap from d0 to d1 along one side). */
const glass = (x1: number, z1: number, x2: number, z2: number): Wall => ({ x1, z1, x2, z2, glass: true });

export const FLOORS: FloorDef[] = [
  {
    id: 'l1',
    name: 'Lantai 1 · Lobby & Support',
    short: 'L1',
    accent: 'orange',
    items: [
      { k: 'reception', x: 0, z: 0.8 },
      { k: 'logo', x: -2, z: -7.9 },
      { k: 'rug', x: -8.5, z: 4.9, size: [3.4, 3.6] },
      { k: 'sofa', x: -8.5, z: 3.4 },
      { k: 'coffeeTable', x: -8.5, z: 4.9 },
      { k: 'sofa', x: -8.5, z: 6.4, q: 2 },
      { k: 'satpam', x: 4.6, z: 6.3 },
      { k: 'finger', x: 6.3, z: -2.4 },
      ...pod(-8.9, -4.6, 2),
      { k: 'dispenser', x: -11.6, z: -1.2 },
      { k: 'printer', x: -5.6, z: -7.5 },
      { k: 'plantBig', x: -11.3, z: 7.3 },
      { k: 'plantBig', x: 2.3, z: 7.2 },
      { k: 'plantBig', x: -2.3, z: 7.2 },
      { k: 'plant', x: 6.5, z: -7.4 },
      { k: 'plant', x: -11.5, z: -7.5 },
      { k: 'plant', x: 11.4, z: 7.4 },
      { k: 'lamp', x: -10.8, z: 2.4 },
    ],
    walls: [],
  },
  {
    id: 'l2',
    name: 'Lantai 2 · Engineering',
    short: 'L2',
    accent: 'blue',
    items: [
      ...pod(-8.2, -4.4, 2),
      ...pod(-3.3, -4.4, 2),
      ...pod(1.6, -4.4, 2),
      { k: 'whiteboard', x: -11.93, z: 1.8, q: 1 },
      { k: 'server', x: -11.5, z: 6.9, q: 1 },
      { k: 'server', x: -11.5, z: 5.75, q: 1 },
      { k: 'server', x: -11.5, z: 4.6, q: 1 },
      { k: 'rug', x: 4, z: 4.2, size: [4, 3.2] },
      { k: 'sofa', x: 4, z: 3.0 },
      { k: 'coffeeTable', x: 4, z: 4.3 },
      { k: 'beanbag', x: 3, z: 5.4 },
      { k: 'beanbag2', x: 5, z: 5.5 },
      { k: 'printer', x: 5.6, z: -7.5 },
      { k: 'dispenser', x: 6.4, z: -1.2 },
      { k: 'plantBig', x: -5.7, z: 7.2 },
      { k: 'plant', x: -11.5, z: -7.5 },
      { k: 'plant', x: 11.4, z: 7.4 },
      { k: 'plant', x: 9.2, z: 1.5 },
    ],
    walls: [],
  },
  {
    id: 'l3',
    name: 'Lantai 3 · Desain & Marketing',
    short: 'L3',
    accent: 'pink',
    items: [
      ...pod(-8.2, -4.4, 2),
      ...pod(-3.3, -4.4, 2),
      { k: 'moodboard', x: -11.93, z: 2, q: 1 },
      { k: 'podcast', x: 3.5, z: 4.2 },
      { k: 'tv', x: 3.5, z: 1.6 },
      { k: 'rug', x: 3.5, z: 4.2, size: [3.6, 3] },
      { k: 'sofa', x: -7.5, z: 5.2, q: 2 },
      { k: 'coffeeTable', x: -7.5, z: 3.8 },
      { k: 'beanbag2', x: -9.6, z: 3.6 },
      { k: 'printer', x: 0.4, z: -7.5 },
      { k: 'plantBig', x: -11.3, z: 7.3 },
      { k: 'plant', x: 6.5, z: -7.4 },
      { k: 'plant', x: 0.4, z: 7.3 },
      { k: 'plant', x: 11.4, z: 7.4 },
      { k: 'lamp', x: -4.5, z: 5.8 },
    ],
    walls: [glass(1, 1, 3, 1), glass(4.3, 1, 6.5, 1), glass(1, 1, 1, 7.9), glass(6.5, 1, 6.5, 7.9)],
  },
  {
    id: 'l4',
    name: 'Lantai 4 · Ruang Bos, Rapat & HR/Finance',
    short: 'L4',
    accent: 'teal',
    items: [
      { k: 'bossDesk', x: -8.5, z: -4.6, q: 2 },
      { k: 'rug', x: -8.5, z: -4.6, size: [4, 3] },
      { k: 'shelf', x: -11.75, z: -5, q: 1 },
      { k: 'sofa', x: -10.9, z: -2.9, q: 2 },
      { k: 'plantBig', x: -5.6, z: -7.4 },
      { k: 'meeting', x: 0.5, z: -5.8 },
      { k: 'tv', x: 0.5, z: -7.6 },
      { k: 'plant', x: 3.5, z: -7.5 },
      ...pod(-5.5, 3.8, 2),
      { k: 'shelf', x: -11.75, z: 4.2, q: 1 },
      { k: 'printer', x: -1.5, z: 6.8 },
      { k: 'dispenser', x: 6.4, z: -1.2 },
      { k: 'plantBig', x: 5.5, z: 6.8 },
      { k: 'plant', x: -11.5, z: 7.4 },
      { k: 'plant', x: 11.4, z: 7.4 },
      { k: 'lamp', x: 2.5, z: 4.5 },
    ],
    walls: [glass(-5, -8, -5, -4.3), glass(-5, -3, -5, -1.6), glass(-12, -1.6, -5, -1.6), glass(-3, -8, -3, -3.4), glass(4.2, -8, 4.2, -3.4), glass(-3, -3.4, -0.3, -3.4), glass(1, -3.4, 4.2, -3.4)],
  },
  {
    id: 'atap',
    name: 'Atap · Pantry & Rooftop',
    short: 'Atap',
    accent: 'yellow',
    roof: true,
    items: [
      { k: 'counter', x: -5, z: -7.3 },
      { k: 'dispenser', x: -2.9, z: -7.4 },
      { k: 'cafeTable', x: -8, z: -3.4 },
      { k: 'cafeTable', x: -4.5, z: -3.4 },
      { k: 'cafeTable', x: -6.2, z: -0.4 },
      { k: 'parasol', x: -8, z: -3.4 },
      { k: 'parasol', x: -4.5, z: -3.4 },
      { k: 'parasol', x: -6.2, z: -0.4 },
      { k: 'pingpong', x: 2.5, z: -4.5 },
      { k: 'arcade', x: -11.3, z: 5.2, q: 1 },
      { k: 'arcade', x: -11.3, z: 6.3, q: 1 },
      { k: 'rug', x: 3.5, z: 4.5, size: [5, 4] },
      { k: 'beanbag', x: 2.2, z: 4 },
      { k: 'beanbag2', x: 3.6, z: 5.4 },
      { k: 'beanbag', x: 5, z: 4.1 },
      { k: 'sofa', x: -6, z: 5.8, q: 2 },
      { k: 'coffeeTable', x: -6, z: 4.4 },
      { k: 'plantBig', x: -11.2, z: -7.3 },
      { k: 'plantBig', x: 11.2, z: 7.2 },
      { k: 'plantBig', x: -11.2, z: 7.4 },
      { k: 'plantBig', x: 6.3, z: -7.2 },
      { k: 'plant', x: 0, z: 7.4 },
    ],
    walls: [],
  },
];

export type Trait = 'rajin' | 'mager' | 'gosip' | 'perfeksionis' | 'jenius' | 'telatan' | 'penjilat' | 'ramah';
export interface Persona {
  name: string;
  role: string;
  floor: number;
  post?: 'reception' | 'satpam';
  traits: Trait[];
  quote: string;
  story: string;
  skill: number;
  salary: number; // Rp juta per bulan
  look: { shirt: string; pants: string; hair: string; skin: string; long?: boolean };
}
const P = (name: string, role: string, floor: number, traits: Trait[], skill: number, salary: number, shirt: string, hair: string, skin: string, quote: string, story: string, long = false, post?: Persona['post']): Persona => ({
  name,
  role,
  floor,
  traits,
  skill,
  salary,
  quote,
  story,
  post,
  look: { shirt, pants: '#3b4250', hair, skin, long },
});
const SK = ['#f1c9a5', '#d9a37a', '#b9825a', '#8d5a3b'];
const HR = ['#1b1410', '#3a2618', '#5b3a24', '#2a2a2a'];

/** Lompat Labs' thirty people. */
export const STAFF: Persona[] = [
  P('Ayu', 'Resepsionis', 0, ['ramah'], 60, 6, '#e0793b', HR[1], SK[1], 'Selamat pagi, ada yang bisa dibantu?', 'Hafal nama semua kurir di Jakarta Barat.', true, 'reception'),
  P('Pak Darto', 'Satpam', 0, ['rajin'], 55, 5, '#2d3e5c', HR[3], SK[2], 'Siap, Pak!', 'Sudah jaga gedung ini sebelum startupnya ada.', false, 'satpam'),
  P('Nina', 'Customer Support', 0, ['ramah'], 62, 7, '#5aa0c8', HR[0], SK[0], 'Mohon maaf atas ketidaknyamanannya, Kak.', 'Pernah membalas 300 chat dalam sehari.', true),
  P('Fikri', 'Customer Support', 0, ['mager'], 50, 7, '#7cb07a', HR[0], SK[2], 'Tiketnya sudah saya eskalasi kok.', 'Jago menemukan tombol "tandai selesai".'),
  P('Wulan', 'Customer Support', 0, ['gosip'], 58, 7, '#d9568f', HR[2], SK[1], 'Eh, tau nggak sih…', 'Tahu siapa pacaran dengan siapa sebelum yang bersangkutan tahu.', true),
  P('Reza', 'Support Lead', 0, ['rajin'], 72, 11, '#3b5cc0', HR[0], SK[1], 'Antrean tiket di bawah 20, aman.', 'Bermimpi bikin chatbot yang benar-benar menolong.'),
  P('Rani', 'Backend Engineer', 1, ['rajin'], 86, 18, '#2f6fb5', HR[0], SK[0], 'Sudah saya push, tinggal review.', 'Lagi nabung buat S2 di luar negeri.', true),
  P('Putri', 'Backend Engineer', 1, ['gosip'], 70, 16, '#a35bc2', HR[1], SK[1], 'Katanya mau ada PHK lho…', 'Grup WhatsApp-nya lebih aktif dari server produksi.', true),
  P('Hendra', 'Backend Engineer', 1, ['perfeksionis'], 78, 17, '#4a7a5a', HR[3], SK[2], 'Nama variabelnya kurang deskriptif.', 'Code review-nya ditakuti seluruh lantai.'),
  P('Agus', 'Backend Engineer', 1, [], 66, 15, '#c9a23a', HR[0], SK[2], 'Di laptop saya jalan kok.', 'Masih pakai keyboard yang sama sejak kuliah.'),
  P('Kevin', 'Backend Engineer', 1, ['jenius', 'mager'], 91, 20, '#333a44', HR[0], SK[0], 'Itu bisa satu baris sebenarnya.', 'Sekali fokus bisa menulis ulang satu modul semalam.'),
  P('Bayu', 'Frontend Engineer', 1, ['mager'], 61, 14, '#d9653b', HR[1], SK[1], 'Lima menit lagi ya…', 'Juara turnamen PES antar-lantai tiga tahun berturut-turut.'),
  P('Yoga', 'Frontend Engineer', 1, ['penjilat'], 58, 14, '#2c8a95', HR[0], SK[2], 'Ide Bapak luar biasa!', 'Selalu tahu kapan bos lewat.'),
  P('Citra', 'Frontend Engineer', 1, ['rajin'], 75, 15, '#e0b020', HR[2], SK[0], 'Sudah responsif di semua HP.', 'Punya koleksi 40 HP bekas untuk testing.', true),
  P('Fajar', 'Frontend Engineer', 1, [], 68, 14, '#5d8a6a', HR[0], SK[3], 'Ganti warna tombolnya lagi?', 'Diam-diam membuat game sendiri di akhir pekan.'),
  P('Sari', 'QA Engineer', 1, ['perfeksionis'], 79, 13, '#8a5cc2', HR[1], SK[1], 'Ketemu bug lagi, tiga.', 'Belum pernah ada rilis yang lolos darinya tanpa catatan.', true),
  P('Dewi', 'QA Engineer', 1, ['ramah'], 64, 12, '#e98a8a', HR[0], SK[2], 'Coba saya reproduce dulu ya.', 'Selalu membawa kue buat yang ulang tahun.', true),
  P('Dimas', 'DevOps Engineer', 1, ['jenius', 'telatan'], 93, 21, '#2b2f33', HR[0], SK[1], 'Servernya aman… kayaknya.', 'Tidur di kantor tiap kali ada migrasi.'),
  P('Laras', 'UI/UX Designer', 2, ['perfeksionis'], 80, 15, '#f2efe6', HR[2], SK[0], 'Geser 2 piksel ke kiri.', 'Punya 14 versi logo yang tidak pernah dipakai.', true),
  P('Tegar', 'UI/UX Designer', 2, ['mager'], 63, 13, '#3d6b8a', HR[0], SK[2], 'Lagi cari inspirasi di Dribbble.', 'Ruang kerjanya penuh mainan figur.'),
  P('Indah', 'UI/UX Designer', 2, ['ramah'], 72, 14, '#e0a3c0', HR[1], SK[1], 'Yuk tes ke pengguna langsung.', 'Rajin wawancara ojol buat riset.', true),
  P('Joko', 'Desainer Grafis', 2, [], 66, 11, '#c96a3a', HR[3], SK[3], 'Fontnya jangan Comic Sans.', 'Mantan pelukis mural di Yogya.'),
  P('Melati', 'Marketing', 2, ['gosip', 'ramah'], 69, 13, '#e05a5a', HR[1], SK[1], 'Ini harus viral!', 'Kenal setengah influencer Jakarta.', true),
  P('Arif', 'Marketing', 2, ['penjilat'], 57, 13, '#4f6a8a', HR[0], SK[2], 'Laporan ROI-nya bagus, Pak.', 'Presentasinya selalu 60 slide.'),
  P('Siska', 'Marketing Lead', 2, ['rajin'], 82, 18, '#2f9e8a', HR[0], SK[0], 'Target bulan ini 50 ribu unduhan.', 'Pernah membawa startup lain jadi unicorn… hampir.', true),
  P('Gilang', 'Content Creator', 2, ['mager', 'gosip'], 60, 10, '#f0c040', HR[1], SK[1], 'Bikin konten dulu ah.', 'Akun TikTok-nya lebih terkenal dari akun kantor.'),
  P('Bu Ratna', 'HR Manager', 3, ['rajin'], 77, 16, '#8a3a5a', HR[3], SK[1], 'Absensinya sudah saya cek.', 'Tahu semua yang terjadi di gedung ini.', true),
  P('Lia', 'HR Staff', 3, ['ramah'], 62, 9, '#c8a0e0', HR[0], SK[0], 'Form cutinya sudah dikirim, Kak.', 'Mengurus arisan kantor sejak hari pertama.', true),
  P('Pak Hasan', 'Finance Manager', 3, ['perfeksionis'], 81, 19, '#3a4a3a', HR[3], SK[2], 'Runway kita tinggal berapa bulan?', 'Menyimpan semua nota sejak 2019.'),
  P('Nadia', 'Finance Staff', 3, [], 65, 10, '#6aa0a0', HR[1], SK[0], 'Reimburse-nya sudah cair.', 'Spreadsheet-nya punya 40 tab berwarna.', true),
];
