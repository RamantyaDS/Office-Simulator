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
        <button className="go" onClick={() => set({ screen: 'play', mode: 'gedung' })}>
          Masuk kantor
        </button>
      </div>
    </div>
  );
}

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'gedung', label: 'Gedung', hint: 'Ketuk lantai untuk masuk. Geser untuk memutar, cubit/scroll untuk zoom.' },
  { id: 'pantau', label: 'Pantau', hint: 'Geser untuk memutar, dua jari/klik kanan untuk menggeser, cubit/scroll untuk zoom.' },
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

function Hud() {
  useUI((s) => s.tick);
  const { mode, floor, company, set } = useUI();
  const c = game.clock;
  useEffect(() => {
    onKey('e', () => {
      const b = game.boss;
      if (useUI.getState().mode === 'bos' && Math.hypot(b.x - LIFT_DOOR.x, b.z - LIFT_DOOR.z) < 1.4) (document.querySelector('.lift button:not([disabled])') as HTMLButtonElement | null)?.focus();
    });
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
