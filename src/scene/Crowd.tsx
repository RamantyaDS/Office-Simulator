// Everyone in the building drawn with seven instanced meshes (torso, head, hair, long hair, arms, thighs, shins),
// coloured per person and posed per frame: walking, sitting, typing, dozing on the desk, on the phone, eating,
// drinking. Thought bubbles float over heads; tapping a person selects them.
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FH } from '../sim/layout';
import { thought, visible, type Emp, type Thought } from '../sim/staff';
import { drawer, game, useUI } from '../state';
import { GEOS } from './kit';

const N = 30;
const BASE = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75 });
const HIT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

const m = new THREE.Matrix4();
const root = new THREE.Matrix4();
const hip = new THREE.Matrix4();
const tmp = new THREE.Matrix4();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const T = (x: number, y: number, z: number) => tmp.clone().makeTranslation(x, y, z);
const RX = (a: number) => tmp.clone().makeRotationX(a);
const S = (x: number, y: number, z: number) => tmp.clone().makeScale(x, y, z);

interface PoseAngles {
  hipY: number;
  torso: number;
  head: number;
  arm: [number, number];
  thigh: [number, number];
  knee: [number, number];
}
function angles(e: Emp, t: number): PoseAngles {
  const sitting = e.pose === 'sit' || e.pose === 'type' || e.pose === 'sleep' || e.pose === 'phone' || (e.pose === 'eat' && e.sit);
  const p: PoseAngles = { hipY: 0.86, torso: 0, head: 0, arm: [0, 0], thigh: [0, 0], knee: [0, 0] };
  if (sitting) {
    p.hipY = 0.52;
    p.thigh = [-Math.PI / 2, -Math.PI / 2];
    p.knee = [Math.PI / 2, Math.PI / 2];
    p.torso = 0.05;
  }
  switch (e.pose) {
    case 'walk': {
      const s = Math.sin(e.phase) * 0.55;
      p.thigh = [s, -s];
      p.knee = [Math.max(0, -s) * 0.9 + 0.1, Math.max(0, s) * 0.9 + 0.1];
      p.arm = [-s * 0.8, s * 0.8];
      break;
    }
    case 'type': {
      const k = Math.sin(t * 9 + e.id) * 0.06;
      p.arm = [-1.25 + k, -1.25 - k];
      p.head = 0.1;
      break;
    }
    case 'sleep':
      p.torso = 0.85;
      p.head = 0.5;
      p.arm = [-1.9, -1.9];
      break;
    case 'phone':
      p.arm = [-0.6, -2.3];
      p.head = 0.35;
      p.torso = 0.15;
      break;
    case 'eat':
      p.arm = [-0.9, -1.6 - (Math.sin(t * 3 + e.id) > 0.6 ? 0.8 : 0)];
      break;
    case 'drink':
      p.arm = [0, -2.1];
      p.head = -0.15;
      break;
    case 'stand':
      p.arm = [Math.sin(t * 0.8 + e.id) * 0.04, -Math.sin(t * 0.8 + e.id) * 0.04];
      break;
  }
  return p;
}

const EMOJI: Record<Exclude<Thought, ''>, string> = { sleep: '😴', food: '🍔', coffee: '☕', toilet: '🚻', phone: '📱', chat: '💬', fire: '🔥', happy: '😊' };
const BUBBLES = Object.fromEntries(
  Object.entries(EMOJI).map(([k, ch]) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d')!;
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath();
    g.arc(64, 58, 50, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(52, 100);
    g.lineTo(64, 124);
    g.lineTo(76, 100);
    g.fill();
    g.font = '58px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(ch, 64, 62);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return [k, new THREE.SpriteMaterial({ map: tex, depthTest: true, transparent: true })];
  }),
) as Record<Exclude<Thought, ''>, THREE.SpriteMaterial>;

export function Crowd() {
  const mode = useUI((s) => s.mode);
  const floor = useUI((s) => s.floor);
  const selected = useUI((s) => s.selected);
  const meshes = useMemo(() => {
    const mk = (n: number) => {
      const im = new THREE.InstancedMesh(GEOS.box, BASE, n);
      im.castShadow = true;
      im.receiveShadow = true;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      return im;
    };
    const parts = { torso: mk(N), head: mk(N), hair: mk(N), hairBack: mk(N), arm: mk(N * 2), thigh: mk(N * 2), shin: mk(N * 2) };
    const c = new THREE.Color();
    for (const e of game.staff.emps) {
      const L = e.p.look;
      parts.torso.setColorAt(e.id, c.set(L.shirt));
      parts.head.setColorAt(e.id, c.set(L.skin));
      parts.hair.setColorAt(e.id, c.set(L.hair));
      parts.hairBack.setColorAt(e.id, c.set(L.hair));
      for (const s of [0, 1]) {
        parts.arm.setColorAt(e.id * 2 + s, c.set(L.shirt));
        parts.thigh.setColorAt(e.id * 2 + s, c.set(L.pants));
        parts.shin.setColorAt(e.id * 2 + s, c.set(L.pants).multiplyScalar(0.8));
      }
    }
    const hit = new THREE.InstancedMesh(GEOS.box, HIT, N);
    hit.frustumCulled = false;
    return { parts, hit };
  }, []);
  const sprites = useMemo(() => game.staff.emps.map(() => new THREE.Sprite(BUBBLES.sleep)), []);
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const { parts, hit } = meshes;
    for (const e of game.staff.emps) {
      const show = visible(e) && (mode === 'gedung' || e.floor === floor);
      const sp = sprites[e.id];
      if (!show) {
        for (const k of ['torso', 'head', 'hair', 'hairBack'] as const) parts[k].setMatrixAt(e.id, ZERO);
        for (const s of [0, 1]) for (const k of ['arm', 'thigh', 'shin'] as const) parts[k].setMatrixAt(e.id * 2 + s, ZERO);
        hit.setMatrixAt(e.id, ZERO);
        sp.visible = false;
        continue;
      }
      const a = angles(e, t);
      const y = e.floor * FH;
      const dz = mode === 'gedung' ? drawer[e.floor] : 0;
      root.makeRotationY(e.yaw).setPosition(e.x, y, e.z + dz);
      hip.copy(root).multiply(T(0, a.hipY, 0)).multiply(RX(a.torso));
      parts.torso.setMatrixAt(e.id, m.copy(hip).multiply(T(0, 0.28, 0)).multiply(S(0.42, 0.56, 0.24)));
      const head = hip.clone().multiply(T(0, 0.58, 0)).multiply(RX(a.head));
      parts.head.setMatrixAt(e.id, m.copy(head).multiply(T(0, 0.14, 0)).multiply(S(0.22, 0.25, 0.22)));
      parts.hair.setMatrixAt(e.id, m.copy(head).multiply(T(0, 0.29, -0.01)).multiply(S(0.24, 0.07, 0.24)));
      parts.hairBack.setMatrixAt(e.id, e.p.look.long ? m.copy(head).multiply(T(0, 0.1, -0.12)).multiply(S(0.24, 0.34, 0.06)) : ZERO);
      for (const s of [0, 1]) {
        const side = s ? 1 : -1;
        parts.arm.setMatrixAt(e.id * 2 + s, m.copy(hip).multiply(T(side * 0.27, 0.5, 0)).multiply(RX(a.arm[s])).multiply(T(0, -0.28, 0)).multiply(S(0.11, 0.58, 0.13)));
        const th = root.clone().multiply(T(side * 0.1, a.hipY, 0)).multiply(RX(a.thigh[s]));
        parts.thigh.setMatrixAt(e.id * 2 + s, m.copy(th).multiply(T(0, -0.21, 0)).multiply(S(0.16, 0.44, 0.18)));
        parts.shin.setMatrixAt(e.id * 2 + s, m.copy(th).multiply(T(0, -0.42, 0)).multiply(RX(a.knee[s])).multiply(T(0, -0.2, 0.02)).multiply(S(0.15, 0.42, 0.2)));
      }
      hit.setMatrixAt(e.id, m.copy(root).multiply(T(0, 0.9, 0)).multiply(S(0.75, 1.8, 0.75)));
      const th = thought(e);
      sp.visible = th !== '' && mode !== 'gedung';
      if (sp.visible) {
        sp.material = BUBBLES[th as Exclude<Thought, ''>];
        sp.position.set(e.x, y + a.hipY + 1.35 + Math.sin(t * 2 + e.id) * 0.04, e.z + dz);
        sp.scale.setScalar(0.55);
      }
      if (e.id === selected && ring.current) ring.current.position.set(e.x, y + 0.02, e.z + dz);
    }
    for (const im of Object.values(parts)) im.instanceMatrix.needsUpdate = true;
    hit.instanceMatrix.needsUpdate = true;
    if (ring.current) {
      const e = game.staff.emps[selected];
      ring.current.visible = selected >= 0 && !!e && visible(e) && (mode === 'gedung' || e.floor === floor);
    }
  });
  const pick = (ev: ThreeEvent<MouseEvent>) => {
    if (ev.delta > 6 || ev.instanceId === undefined) return;
    ev.stopPropagation();
    useUI.getState().set({ selected: ev.instanceId });
  };
  return (
    <group>
      {Object.values(meshes.parts).map((im, i) => (
        <primitive key={i} object={im} />
      ))}
      <primitive object={meshes.hit} onClick={mode === 'gedung' ? undefined : pick} />
      {sprites.map((s, i) => (
        <primitive key={i} object={s} />
      ))}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.42, 0.56, 28]} />
        <meshBasicMaterial color="#e0793b" />
      </mesh>
    </group>
  );
}
