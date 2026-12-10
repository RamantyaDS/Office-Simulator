// Office sounds, all synthesised (no files): the room's hum and air-con, keyboards clattering as many as are typing
// on the floor in view, the lift's ting, a pop for the office chat, an alert for events, the desk phone ringing.
import { useUI } from './state';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let typing: GainNode | null = null;
let noise: AudioBuffer | null = null;
let clickRate = 0;
let nextClick = 0;

function noiseBuffer(c: AudioContext) {
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    last = (last + 0.02 * w) / 1.02; // brown
    d[i] = last * 3.5;
  }
  return b;
}

/** Start on the first tap (browsers allow sound only after a gesture). */
export function startAudio() {
  if (ctx) return;
  const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!C) return;
  ctx = new C();
  master = ctx.createGain();
  master.gain.value = useUI.getState().muted ? 0 : 0.6;
  master.connect(ctx.destination);
  noise = noiseBuffer(ctx);
  // room tone: low hum of air-con and city
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 380;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  src.connect(lp).connect(g).connect(master);
  src.start();
  typing = ctx.createGain();
  typing.gain.value = 0.5;
  typing.connect(master);
  const loop = () => {
    if (!ctx || !typing || !noise) return;
    const now = ctx.currentTime;
    // keyboard clicks scheduled a little ahead
    while (clickRate > 0 && nextClick < now + 0.2) {
      nextClick = Math.max(nextClick, now) + (0.03 + Math.random() * 0.25) / Math.max(0.3, clickRate / 3);
      const s = ctx.createBufferSource();
      s.buffer = noise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2200 + Math.random() * 2500;
      bp.Q.value = 4;
      const e = ctx.createGain();
      e.gain.setValueAtTime(0, nextClick);
      e.gain.linearRampToValueAtTime(0.25 + Math.random() * 0.2, nextClick + 0.002);
      e.gain.exponentialRampToValueAtTime(0.001, nextClick + 0.03);
      s.connect(bp).connect(e).connect(typing);
      s.start(nextClick, Math.random() * 1.5, 0.05);
    }
    setTimeout(loop, 100);
  };
  loop();
}

export function setMuted(m: boolean) {
  useUI.getState().set({ muted: m });
  try {
    localStorage.setItem('office-muted', m ? '1' : '0');
  } catch {
    /* nothing */
  }
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.05);
}

/** How many are typing where the camera is (0 = silence; louder the closer the view). */
export function setTyping(n: number, near: number) {
  clickRate = n;
  if (typing && ctx) typing.gain.setTargetAtTime(near, ctx.currentTime, 0.3);
}

function tone(f: number, t: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  if (!ctx || !master) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function sfx(kind: 'ting' | 'pop' | 'alert' | 'ring' | 'stamp' | 'sip') {
  if (!ctx) return;
  const t = ctx.currentTime;
  switch (kind) {
    case 'ting':
      tone(1318, t, 0.9, 0.18);
      tone(1046, t + 0.18, 1.1, 0.16);
      break;
    case 'pop':
      tone(880, t, 0.12, 0.08, 'triangle');
      break;
    case 'alert':
      tone(660, t, 0.18, 0.15, 'triangle');
      tone(880, t + 0.16, 0.25, 0.15, 'triangle');
      break;
    case 'ring':
      for (let i = 0; i < 2; i++) {
        tone(1400, t + i * 0.5, 0.35, 0.08, 'square');
        tone(1750, t + i * 0.5 + 0.02, 0.35, 0.05, 'square');
      }
      break;
    case 'stamp':
      tone(120, t, 0.15, 0.4, 'triangle');
      break;
    case 'sip':
      tone(300, t, 0.3, 0.05, 'sine');
      break;
  }
}
