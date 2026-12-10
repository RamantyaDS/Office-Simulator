// The page: the business picker first, then the 3D office with its HUD (clock and speed, floors, modes, the lift
// panel and the stick in the boss mode).
import { Canvas } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { TOUCH, onKey, stick } from '../input';
import { hhmm, weekday } from '../sim/clock';
import { FLOORS } from '../sim/biz/startup';
import { LIFT_DOOR, STAIR_DOOR } from '../sim/layout';
import { World } from '../scene/World';
import { game, look, useUI, type Mode } from '../state';
import { doing, visible } from '../sim/staff';
import { COMMANDS, POLICIES, command, policy, runway, targets } from '../sim/company';
import { loadSaved } from '../sim/save';
import { choose, closeEvent, continueSaved, feed, newGame, nextWorkDay, openEvent } from '../actions';
import { setMuted, sfx, startAudio } from '../audio';
import { BOSS_FLOOR, BOSS_SEAT } from '../scene/World';
import { hhmm as fmt } from '../sim/clock';
import { candidates, fire, hire, type Candidate } from '../sim/hire';
import { ACHIEVEMENTS } from '../sim/achieve';

const BIZ = [
  { id: 'startup', name: 'Startup aplikasi', note: 'Engineer, desain, marketing, support. Kejar fitur rilis, tutup bug, cari pengguna sebelum uang habis.', ready: true },
  { id: 'dealer', name: 'Dealer alat berat', note: 'Sales unit, service, sparepart, IT, finance.', ready: false },
  { id: 'arsitek', name: 'Biro arsitek', note: 'Drafter, desain, proyek. Tender dan revisi.', ready: false },
  { id: 'agensi', name: 'Agensi kreatif', note: 'Kreatif, akun, produksi video. Revisi tanpa akhir.', ready: false },
];

function Landing() {
  const set = useUI((s) => s.set);
  const company = useUI((s) => s.company);
  const [biz, setBiz] = useState('startup');
  const [saved] = useState(loadSaved);
  return (
    <div className="landing">
      <div className="card">
        <h1>Office Simulator</h1>
        <p className="sub">Jadi bos satu gedung kantor. Jelajahi lantai demi lantai, perintah karyawan, kejar target harian.</p>
        <h3>Pilih jenis usaha</h3>
        <div className="biz">
          {BIZ.map((b) => (
            <button key={b.id} className={biz === b.id ? 'on' : ''} disabled={!b.ready} onClick={() => setBiz(b.id)}>
              <b>{b.name}</b>
              <span>{b.ready ? b.note : 'Segera hadir'}</span>
            </button>
          ))}
        </div>
        <label className="name">
          Nama perusahaan
          <input value={company} maxLength={24} onChange={(e) => set({ company: e.target.value })} />
        </label>
        {saved && (
          <button
            className="go"
            onClick={() => {
              startAudio();
              continueSaved(saved);
              set({ screen: 'play', mode: 'gedung' });
            }}
          >
            Lanjutkan {saved.name} · hari {saved.day + 1}
          </button>
        )}
        <button
          className={saved ? 'go alt' : 'go'}
          onClick={() => {
            startAudio();
            if (saved) newGame();
            set({ screen: 'play', mode: 'gedung' });
          }}
        >
          {saved ? 'Mulai perusahaan baru' : 'Masuk kantor'}
        </button>
      </div>
    </div>
  );
}

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'gedung', label: 'Gedung', hint: 'Ketuk lantai untuk masuk. Geser untuk memutar, cubit/scroll untuk zoom.' },
  { id: 'pantau', label: 'Pantau', hint: 'Ketuk karyawan untuk melihat kartunya. Geser memutar, dua jari/klik kanan menggeser, cubit/scroll zoom.' },
  { id: 'bos', label: 'Mode bos', hint: TOUCH ? 'Joystick untuk jalan, geser layar untuk memutar kamera.' : 'WASD jalan, Shift cepat, seret mouse untuk memutar kamera, E di depan lift.' },
];

/** Travel by lift or stairs: a short fade, then the boss steps out on the other floor. */
function travel(to: number) {
  const b = game.boss;
  const el = document.querySelector('.fade') as HTMLElement | null;
  el?.classList.add('on');
  setTimeout(() => {
    sfx('ting');
    Object.assign(b, { floor: to, x: LIFT_DOOR.x, z: LIFT_DOOR.z + 3.6, yaw: 0, speed: 0 });
    look.yaw = Math.PI;
    useUI.getState().set({ floor: to });
    el?.classList.remove('on');
  }, 450);
}

function LiftPanel() {
  useUI((s) => s.tick);
  const b = game.boss;
  const nearLift = Math.hypot(b.x - LIFT_DOOR.x, b.z - LIFT_DOOR.z) < 1.4;
  const nearStair = Math.hypot(b.x - STAIR_DOOR.x, b.z - STAIR_DOOR.z) < 1.4;
  if (!nearLift && !nearStair) return null;
  return (
    <div className="lift">
      <b>{nearLift ? 'Lift' : 'Tangga'}</b>
      <div>
        {(nearLift ? FLOORS.map((_, i) => i) : [b.floor + 1, b.floor - 1].filter((i) => i >= 0 && i < FLOORS.length))
          .slice()
          .reverse()
          .map((i) => (
            <button key={i} disabled={i === b.floor} onClick={() => travel(i)}>
              {FLOORS[i].short}
            </button>
          ))}
      </div>
    </div>
  );
}

const STEPS = [
  { t: 'Selamat datang, Bos!', b: 'Ini gedung kantormu, dibelah seperti rumah boneka. Ketuk satu lantai untuk masuk, atau pakai tombol lantai di kanan.' },
  { t: 'Mode Pantau', b: 'Lihat satu lantai dari atas. Ketuk karyawan untuk membuka kartunya: apa yang sedang dikerjakan, energi, mood, dan tombol perintah (fokus, ngopi, puji, tegur, bonus, lembur).' },
  { t: 'Mode Bos', b: 'Jalan sendiri keliling kantor. Karyawan yang main HP atau bergosip langsung pura-pura kerja saat kamu dekat, dan ketahuan kalau kamu cukup dekat. Ruang bos ada di L4: duduk di meja untuk dokumen, telepon, dan rekrut.' },
  { t: 'Target harian', b: 'Di atas ada kas, pengguna, dan target hari ini: fitur, bug, tiket, kampanye. Jam 18.00 keluar rapor. Uang habis berarti bangkrut. Capai 100 ribu pengguna untuk pendanaan Seri A.' },
  { t: 'Kejadian & kebijakan', b: 'Server down, investor datang, listrik padam… game berhenti dan kamu memutuskan. Atur kebijakan kantor (kopi gratis, larangan HP, WFH Jumat) di tombol Kebijakan. Selamat memimpin!' },
];

function Tutorial() {
  const [i, setI] = useState(() => (localStorage.getItem('office-tut') ? -1 : 0));
  useEffect(() => {
    const open = () => setI(0);
    addEventListener('office-help', open);
    return () => removeEventListener('office-help', open);
  }, []);
  if (i < 0) return null;
  const done = () => {
    localStorage.setItem('office-tut', '1');
    setI(-1);
  };
  const st = STEPS[i];
  return (
    <div className="report tut" role="dialog" aria-label="Panduan">
      <div className="card">
        <small className="meta">
          {i + 1}/{STEPS.length}
        </small>
        <h2>{st.t}</h2>
        <p className="lead">{st.b}</p>
        <div className="row">
          <button className="go alt" onClick={done}>
            Lewati
          </button>
          <button className="go" onClick={() => (i + 1 < STEPS.length ? setI(i + 1) : done())}>
            {i + 1 < STEPS.length ? 'Lanjut' : 'Mulai kerja'}
          </button>
        </div>
      </div>
    </div>
  );
}

function MuteButton() {
  const muted = useUI((s) => s.muted);
  return (
    <button className="mute" onClick={() => setMuted(!muted)} aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}>
      {muted ? '🔇' : '🔊'}
    </button>
  );
}

function Stick() {
  const [p, setP] = useState<{ x: number; y: number } | null>(null);
  const R = 46;
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > R) {
      dx = (dx / m) * R;
      dy = (dy / m) * R;
    }
    stick.x = dx / R;
    stick.y = -dy / R;
    setP({ x: dx, y: dy });
  };
  const end = () => {
    stick.x = stick.y = 0;
    setP(null);
  };
  return (
    <div
      className="stick"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={(e) => p && move(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <i style={{ transform: `translate(${p?.x ?? 0}px, ${p?.y ?? 0}px)` }} />
    </div>
  );
}

const TRAIT: Record<string, string> = { rajin: 'Rajin', mager: 'Mager', gosip: 'Tukang gosip', perfeksionis: 'Perfeksionis', jenius: 'Jenius', telatan: 'Sering telat', penjilat: 'Penjilat bos', ramah: 'Ramah' };

function Bar({ label, v, bad }: { label: string; v: number; bad?: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(100, v)));
  const warn = bad ? pct > 70 : pct < 30;
  return (
    <div className="bar">
      <span>{label}</span>
      <i>
        <b style={{ width: `${pct}%` }} className={warn ? 'warn' : ''} />
      </i>
      <em>{pct}</em>
    </div>
  );
}

function FireButton({ id }: { id: number }) {
  const [sure, setSure] = useState(-1);
  const set = useUI((s) => s.set);
  const e = game.staff.emps[id];
  if (e.p.post) return null;
  return (
    <button
      className={`fire ${sure === id ? 'sure' : ''}`}
      onClick={() => {
        if (sure !== id) return setSure(id);
        const name = e.p.name;
        fire(game.company, game.staff, e);
        setSure(-1);
        feed(`${name} diberhentikan. Mejanya kosong.`);
        set({ selected: -1 });
      }}
      onBlur={() => setSure(-1)}
    >
      {sure === id ? `Yakin pecat ${e.p.name}? Ketuk lagi` : 'Pecat'}
    </button>
  );
}

function PersonCard() {
  useUI((s) => s.tick);
  const sel = useUI((s) => s.selected);
  const set = useUI((s) => s.set);
  const reply = useUI((s) => s.reply);
  const e = game.staff.emps[sel];
  if (!e) return null;
  return (
    <aside className="person" aria-label={`Kartu ${e.p.name}`}>
      <button className="x" onClick={() => set({ selected: -1 })} aria-label="Tutup">
        ×
      </button>
      <div className="head">
        <span className="ava" style={{ background: e.p.look.shirt }}>
          {e.p.name.replace(/^(Pak|Bu) /, '')[0]}
        </span>
        <div>
          <b>{e.p.name}</b>
          <small>
            {e.p.role} · {FLOORS[e.seatFloor].short}
          </small>
        </div>
      </div>
      <p className="doing">{e.resigned ? 'Sudah keluar dari perusahaan' : doing(e)}</p>
      {e.p.traits.length > 0 && (
        <div className="chips">
          {e.p.traits.map((t) => (
            <span key={t}>{TRAIT[t]}</span>
          ))}
        </div>
      )}
      <Bar label="Energi" v={e.energy} />
      <Bar label="Mood" v={e.mood} />
      <Bar label="Lapar" v={e.hunger} bad />
      <Bar label="Kebelet" v={e.bladder} bad />
      <div className="cmds">
        {COMMANDS.map((c) => (
          <button key={c.id} title={c.note} onClick={() => set({ reply: `${e.p.name}: ${command(game.company, game.staff, e, c.id, game.clock.min)}` })}>
            {c.label}
          </button>
        ))}
      </div>
      <FireButton id={e.id} />
      {reply && reply.startsWith(e.p.name) && <p className="reply">{reply}</p>}
      {e.lembur && <p className="meta">Lembur malam ini</p>}
      <p className="quote">“{e.p.quote}”</p>
      <p className="story">{e.p.story}</p>
      <p className="meta">
        Skill {e.p.skill} · Gaji Rp {e.p.salary} jt/bln
      </p>
    </aside>
  );
}

/** In the boss mode: whoever stands or sits within reach can be talked to. */
function nearby() {
  const b = game.boss;
  let best = -1;
  let d0 = 1.8;
  for (const e of game.staff.emps) {
    if (!visible(e) || e.floor !== b.floor) continue;
    const d = Math.hypot(e.x - b.x, e.z - b.z);
    if (d < d0) {
      d0 = d;
      best = e.id;
    }
  }
  return best;
}

function Talk() {
  useUI((s) => s.tick);
  const set = useUI((s) => s.set);
  const id = nearby();
  if (id < 0) return null;
  const e = game.staff.emps[id];
  return (
    <button className="talk" onClick={() => set({ selected: id })}>
      {TOUCH ? 'Sapa' : 'E · Sapa'} {e.p.name}
    </button>
  );
}

const rp = (jt: number) => (Math.abs(jt) >= 1000 ? `Rp ${(jt / 1000).toFixed(1).replace('.', ',')} M` : `Rp ${Math.round(jt)} jt`);
const num = (n: number) => Math.round(n).toLocaleString('id-ID');

function Kpi() {
  useUI((s) => s.tick);
  const c = game.company;
  const d = c.today;
  const got: Record<string, number> = { features: d.features, bugs: Math.floor(d.bugs), tickets: Math.floor(d.tickets), campaigns: d.campaigns };
  return (
    <div className="kpi">
      <span className="money" title="Kas dan runway">
        <b>{rp(c.cash)}</b> · {runway(c, game.staff).toFixed(1).replace('.', ',')} bln
      </span>
      <span title="Pengguna aktif dan rating aplikasi">
        <b>{num(c.users)}</b> pengguna · ★{c.rating.toFixed(1).replace('.', ',')}
      </span>
      {targets(c).map((t) => (
        <span key={t.key} className={got[t.key] >= t.want ? 'done' : ''}>
          {t.label} <b>{Math.min(got[t.key], 999)}/{t.want}</b>
        </span>
      ))}
      <span className="mini">
        {targets(c)
          .map((t) => `${t.label[0]} ${Math.min(got[t.key], 99)}/${t.want}`)
          .join(' · ')}
      </span>
    </div>
  );
}

function Feed() {
  useUI((s) => s.tick);
  const now = performance.now();
  const items = game.feed.filter((f) => now - f.at < 6000).slice(-3);
  return (
    <div className="feed" aria-live="polite">
      {items.map((f) => (
        <p key={f.at}>{f.text}</p>
      ))}
    </div>
  );
}

function Policies() {
  const open = useUI((s) => s.policies);
  const set = useUI((s) => s.set);
  const [, bump] = useState(0);
  if (!open) return null;
  return (
    <aside className="policies" aria-label="Kebijakan kantor">
      <button className="x" onClick={() => set({ policies: false })} aria-label="Tutup">
        ×
      </button>
      <b>Kebijakan kantor</b>
      {POLICIES.map((p) => (
        <label key={p.id}>
          <input
            type="checkbox"
            checked={policy[p.id]}
            onChange={(e) => {
              policy[p.id] = e.target.checked;
              bump((n) => n + 1);
            }}
          />
          <span>
            <b>{p.name}</b>
            <small>{p.note}</small>
          </span>
        </label>
      ))}
      <small className="meta">Berlaku mulai besok pagi (larangan HP dan kopi gratis langsung).</small>
    </aside>
  );
}

function ReportCard() {
  const r = useUI((s) => s.report);
  if (!r) return null;
  const bust = game.company.cash <= 0;
  return (
    <div className="report" role="dialog" aria-label="Rapor harian">
      <div className="card">
        <h2>
          Rapor hari {r.day + 1} <span className="stars">{'★'.repeat(r.stars)}{'☆'.repeat(3 - r.stars)}</span>
        </h2>
        <ul className="tg">
          {r.targets.map((t) => (
            <li key={t.label} className={t.got >= t.want ? 'ok' : ''}>
              <span>{t.label}</span>
              <b>
                {t.got}/{t.want}
              </b>
            </li>
          ))}
        </ul>
        <p>
          Pengguna {r.newUsers >= 0 ? '+' : ''}
          {num(r.newUsers)} → {num(game.company.users)} · rating ★{r.rating.toFixed(1).replace('.', ',')}
        </p>
        <p>
          Pemasukan {rp(r.revenue)} · biaya {rp(r.cost)} · kas {rp(r.cash)} · runway {r.runway.toFixed(1).replace('.', ',')} bulan
        </p>
        <p>Karyawan terbaik: {r.best}</p>
        <p>Paling santai: {r.worst}</p>
        {r.note && <p className="note">{r.note}</p>}
        {r.earned && r.earned.length > 0 && <p className="note">Pencapaian baru: {r.earned.join(', ')}</p>}
        {bust ? (
          <button
            className="go"
            onClick={() => {
              newGame();
              location.reload();
            }}
          >
            Mulai lagi dari awal
          </button>
        ) : (
          <button className="go" onClick={nextWorkDay}>
            Lanjut ke hari berikutnya
          </button>
        )}
      </div>
    </div>
  );
}

function EventModal() {
  const ev = useUI((s) => s.event);
  const msg = useUI((s) => s.eventMsg);
  if (!ev) return null;
  return (
    <div className="report event" role="dialog" aria-label={ev.title}>
      <div className="card">
        <h2>{ev.title}</h2>
        <p className="lead">{ev.text}</p>
        {msg ? (
          <>
            <p className="note">{msg}</p>
            <button className="go" onClick={closeEvent}>
              Oke
            </button>
          </>
        ) : (
          <div className="choices">
            {ev.choices.map((c) => (
              <button
                key={c.label}
                onClick={() => {
                  if (/Setujui|Tolak/.test(c.label)) sfx('stamp');
                  choose(c);
                }}
              >
                <b>{c.label}</b>
                {c.note && <small>{c.note}</small>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const nearDesk = () => {
  const b = game.boss;
  return b.floor === BOSS_FLOOR && Math.hypot(b.x - BOSS_SEAT.x, b.z - BOSS_SEAT.z) < 1.6;
};

function DeskButton() {
  useUI((s) => s.tick);
  const desk = useUI((s) => s.desk);
  const set = useUI((s) => s.set);
  if (desk || !nearDesk()) return null;
  const n = game.day.papers.length + game.day.missed.length;
  return (
    <button className="talk desk" onClick={() => set({ desk: true, selected: -1 })}>
      Duduk di meja bos{n ? ` · ${n} menunggu` : ''}
    </button>
  );
}

const candCache = new Map<number, Candidate[]>();
const cands = (id: number) => {
  if (!candCache.has(id)) candCache.set(id, candidates(game.staff, game.staff.emps[id]));
  return candCache.get(id)!;
};

function DeskPanel() {
  useUI((s) => s.tick);
  const set = useUI((s) => s.set);
  const [tab, setTab] = useState<'pc' | 'doc' | 'tel' | 'hr'>('doc');
  const empty = game.staff.emps.filter((e) => e.resigned);
  const d = game.day;
  const hist = game.company.history.slice(-7);
  return (
    <aside className="deskpanel" aria-label="Meja bos">
      <div className="tabs">
        <button className={tab === 'doc' ? 'on' : ''} onClick={() => setTab('doc')}>
          Dokumen {d.papers.length ? `(${d.papers.length})` : ''}
        </button>
        <button className={tab === 'tel' ? 'on' : ''} onClick={() => setTab('tel')}>
          Telepon {d.missed.length ? `(${d.missed.length})` : ''}
        </button>
        <button className={tab === 'pc' ? 'on' : ''} onClick={() => setTab('pc')}>
          Komputer
        </button>
        <button className={tab === 'hr' ? 'on' : ''} onClick={() => setTab('hr')}>
          Rekrut {empty.length ? `(${empty.length})` : ''}
        </button>
        <button
          onClick={() => {
            sfx('sip');
            feed('Slurp… kopi bos. Semangat!');
          }}
        >
          Kopi
        </button>
      </div>
      {tab === 'doc' && (
        <div className="list">
          {d.papers.length === 0 && <p className="meta">Meja bersih. Semua dokumen sudah ditandatangani.</p>}
          {d.papers.map((ev, i) => (
            <button
              key={ev.title + i}
              onClick={() => {
                d.papers.splice(i, 1);
                openEvent(ev);
              }}
            >
              <b>{ev.title}</b>
              <small>{ev.text}</small>
            </button>
          ))}
        </div>
      )}
      {tab === 'tel' && (
        <div className="list">
          {d.missed.length === 0 && <p className="meta">Tidak ada telepon masuk.</p>}
          {d.missed.map((ev, i) => (
            <button
              key={ev.title + i}
              onClick={() => {
                d.missed.splice(i, 1);
                openEvent(ev);
              }}
            >
              <b>☎ {ev.title}</b>
              <small>{ev.text}</small>
            </button>
          ))}
        </div>
      )}
      {tab === 'hr' && (
        <div className="list">
          {empty.length === 0 && <p className="meta">Semua meja terisi. Kalau ada yang keluar atau dipecat, pelamar untuk mejanya muncul di sini.</p>}
          {empty.map((slot) => (
            <div key={slot.id} className="slot">
              <b>
                Meja kosong: {slot.p.role} ({FLOORS[slot.seatFloor].short})
              </b>
              {cands(slot.id).map((c, i) => (
                <button
                  key={i}
                  onClick={() => {
                    hire(game.company, slot, c);
                    candCache.delete(slot.id);
                    feed(`${c.p.name} diterima sebagai ${c.p.role}. Mulai besok.`);
                  }}
                >
                  <b>
                    {c.p.name} · skill {c.p.skill}
                  </b>
                  <small>
                    {c.p.traits.map((t) => TRAIT[t]).join(', ') || 'Biasa saja'} · gaji Rp {c.p.salary} jt · “{c.p.quote}”
                  </small>
                </button>
              ))}
            </div>
          ))}
          <p className="meta">Biaya rekrutmen Rp 5 jt per orang.</p>
        </div>
      )}
      {tab === 'pc' && (
        <div className="pc">
          <b>Dasbor {useUI.getState().company}</b>
          <p className="meta">
            Kas {rp(game.company.cash)} · {num(game.company.users)} pengguna · bug terbuka {game.company.bugsOpen} · reputasi bos {game.company.reputation > 30 ? 'baik' : game.company.reputation < -30 ? 'galak' : 'biasa'}
          </p>
          {hist.length > 0 && (
            <div className="chart" title="Bintang rapor per hari">
              {hist.map((h) => (
                <i key={h.day} style={{ height: `${(h.stars / 3) * 100}%` }} title={`Hari ${h.day + 1}: ${h.stars} bintang`}>
                  <span>H{h.day + 1}</span>
                </i>
              ))}
            </div>
          )}
          <b>Pencapaian</b>
          <div className="chips ach">
            {ACHIEVEMENTS.map((a) => (
              <span key={a.id} className={game.company.achievements?.includes(a.id) ? 'got' : ''} title={a.note}>
                {a.name}
              </span>
            ))}
          </div>
          <b>Kotak masuk</b>
          <ul className="inbox">
            {game.log
              .slice(-12)
              .reverse()
              .map((l, i) => (
                <li key={i}>
                  <em>{fmt(l.min)}</em> {l.text}
                </li>
              ))}
            {game.log.length === 0 && <li>Belum ada kabar hari ini.</li>}
          </ul>
        </div>
      )}
      <button className="go alt" onClick={() => set({ desk: false })}>
        Berdiri dari meja
      </button>
    </aside>
  );
}

function Hud() {
  useUI((s) => s.tick);
  const { mode, floor, company, set } = useUI();
  const c = game.clock;
  useEffect(() => {
    onKey('e', () => {
      const b = game.boss;
      if (useUI.getState().mode !== 'bos') return;
      if (Math.hypot(b.x - LIFT_DOOR.x, b.z - LIFT_DOOR.z) < 1.4) (document.querySelector('.lift button:not([disabled])') as HTMLButtonElement | null)?.focus();
      else if (nearby() >= 0) set({ selected: nearby() });
    });
    onKey('escape', () => set({ selected: -1 }));
    onKey('1', () => set({ mode: 'gedung' }));
    onKey('2', () => set({ mode: 'pantau' }));
    onKey('3', () => set({ mode: 'bos' }));
  }, [set]);
  return (
    <>
      <header className="top">
        <div className="who">
          <b>{company || 'Perusahaan'}</b>
          <span>
            Hari {c.day + 1} · {weekday(c)} {hhmm(c.min)}
          </span>
        </div>
        <Kpi />
        <div className="speed" role="group" aria-label="Kecepatan waktu">
          {[0, 1, 2, 4].map((s) => (
            <button key={s} className={c.speed === s ? 'on' : ''} onClick={() => ((c.speed = s), set({}))} aria-label={s ? `Kecepatan ×${s}` : 'Jeda'}>
              {s ? `×${s}` : 'II'}
            </button>
          ))}
        </div>
      </header>
      {mode !== 'bos' && (
        <nav className="floors" aria-label="Lantai">
          {FLOORS.map((f, i) => ({ f, i }))
            .reverse()
            .map(({ f, i }) => (
              <button key={f.id} className={mode === 'pantau' && floor === i ? 'on' : ''} title={f.name} onClick={() => set({ floor: i, mode: 'pantau' })}>
                {f.short}
              </button>
            ))}
        </nav>
      )}
      {mode !== 'gedung' && <div className="where">{FLOORS[mode === 'bos' ? game.boss.floor : floor].name}</div>}
      <footer className="modes">
        {MODES.map((m) => (
          <button key={m.id} className={mode === m.id ? 'on' : ''} onClick={() => set({ mode: m.id, desk: false })}>
            {m.label}
          </button>
        ))}
      </footer>
      <p className="hint">{MODES.find((m) => m.id === mode)!.hint}</p>
      {mode === 'bos' && <LiftPanel />}
      {mode === 'bos' && !useUI.getState().desk && <Talk />}
      {mode === 'bos' && <DeskButton />}
      {mode === 'bos' && useUI.getState().desk && <DeskPanel />}
      <EventModal />
      <MuteButton />
      <button className="help" onClick={() => dispatchEvent(new Event('office-help'))} aria-label="Panduan">
        ?
      </button>
      <Tutorial />
      <PersonCard />
      <Feed />
      <button className="polbtn" onClick={() => set({ policies: !useUI.getState().policies })}>
        Kebijakan
      </button>
      <Policies />
      <ReportCard />
      {mode === 'bos' && TOUCH && <Stick />}
      <div className="fade" />
    </>
  );
}

export function App() {
  const screen = useUI((s) => s.screen);
  return (
    <>
      <Canvas shadows dpr={1} gl={{ antialias: true, powerPreference: 'high-performance' }} camera={{ position: [46, 34, 58], fov: 30, near: 0.1, far: 400 }}>
        <World />
      </Canvas>
      {screen === 'landing' ? <Landing /> : <Hud />}
    </>
  );
}
