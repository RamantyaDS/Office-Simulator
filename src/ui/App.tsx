// The page: the business picker first, then the 3D office with its HUD (clock and speed, floors, modes, the lift
// panel and the stick in the boss mode).
import { Canvas } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { TOUCH, onKey, stick } from '../input';
import { hhmm, weekday } from '../sim/clock';
import { FLOORS } from '../sim/biz/startup';
import { LIFT_DOOR, STAIR_DOOR } from '../sim/layout';
import { World } from '../scene/World';
import { game, useUI, type Mode } from '../state';
import { doing, visible } from '../sim/staff';
import { COMMANDS, POLICIES, command, policy, runway, targets } from '../sim/company';
import { loadSaved } from '../sim/save';
import { continueSaved, newGame, nextWorkDay } from '../actions';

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
    Object.assign(b, { floor: to, x: LIFT_DOOR.x, z: LIFT_DOOR.z + 1, yaw: 0, speed: 0 });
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
      <p className="doing">{doing(e)}</p>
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
          <button key={m.id} className={mode === m.id ? 'on' : ''} onClick={() => set({ mode: m.id, floor: m.id === 'bos' ? floor : floor })}>
            {m.label}
          </button>
        ))}
      </footer>
      <p className="hint">{MODES.find((m) => m.id === mode)!.hint}</p>
      {mode === 'bos' && <LiftPanel />}
      {mode === 'bos' && <Talk />}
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
