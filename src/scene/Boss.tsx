// The player: the boss in a navy suit, walked in the boss mode (WASD / stick, camera-relative, Shift to hurry),
// stopped by furniture and walls through the floor's walk grid.
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { axis, held, stick } from '../input';
import { FLOORS } from '../sim/biz/startup';
import { FH, blocked, walkGrid } from '../sim/layout';
import { game, look, useUI } from '../state';

const WALK = 1.6;
const RUN = 3.6;
const R = 0.28;
export const GRIDS = FLOORS.map(walkGrid);
const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const free = (g: Uint8Array, x: number, z: number) => {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (blocked(g, x + Math.cos(a) * R, z + Math.sin(a) * R)) return false;
  }
  return !blocked(g, x, z);
};

export function stepBoss(dt: number) {
  const b = game.boss;
  const f = axis(['s', 'arrowdown'], ['w', 'arrowup']) + stick.y;
  const r = axis(['a', 'arrowleft'], ['d', 'arrowright']) + stick.x;
  const mag = Math.min(1, Math.hypot(f, r));
  let want = 0;
  if (mag > 0.1) {
    // forward is away from the camera
    const dir = Math.atan2(-r, f) + look.yaw + Math.PI;
    b.yaw += angleDiff(dir, b.yaw) * Math.min(1, dt * 12);
    want = (held.has('shift') ? RUN : WALK) * mag;
  }
  b.speed += (want - b.speed) * Math.min(1, dt * 10);
  const g = GRIDS[b.floor];
  const nx = b.x + Math.sin(b.yaw) * b.speed * dt;
  const nz = b.z + Math.cos(b.yaw) * b.speed * dt;
  // slide along what is in the way
  if (free(g, nx, nz)) {
    b.x = nx;
    b.z = nz;
  } else if (free(g, nx, b.z)) b.x = nx;
  else if (free(g, b.x, nz)) b.z = nz;
  b.phase += b.speed * dt * 3.2;
}

const M = {
  suit: new THREE.MeshStandardMaterial({ color: '#25324a', roughness: 0.7 }),
  shirt: new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.7 }),
  tie: new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: 0.6 }),
  skin: new THREE.MeshStandardMaterial({ color: '#c99a72', roughness: 0.7 }),
  hair: new THREE.MeshStandardMaterial({ color: '#1e1712', roughness: 0.8 }),
  shoe: new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.5 }),
};

export function Boss() {
  const root = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const arms = useRef<(THREE.Group | null)[]>([]);
  const mode = useUI((s) => s.mode);
  const floor = useUI((s) => s.floor);
  const ring = useMemo(() => new THREE.MeshBasicMaterial({ color: '#f0a01e', transparent: true, opacity: 0.8, depthWrite: false }), []);
  useFrame((_, dt) => {
    const b = game.boss;
    const g = root.current!;
    g.visible = (mode === 'gedung' || b.floor === floor) && !useUI.getState().desk;
    g.position.set(b.x, b.floor * FH, b.z);
    g.rotation.y = b.yaw;
    const k = Math.min(1, b.speed / 1.2);
    const s = Math.sin(b.phase) * 0.6 * k;
    legs.current[0]!.rotation.x = s;
    legs.current[1]!.rotation.x = -s;
    arms.current[0]!.rotation.x = -s * 0.8;
    arms.current[1]!.rotation.x = s * 0.8;
    g.position.y += Math.abs(Math.cos(b.phase)) * 0.03 * k;
    void dt;
  });
  const leg = (i: number, x: number) => (
    <group ref={(o) => (legs.current[i] = o)} position={[x, 0.86, 0]}>
      <mesh material={M.suit} position={[0, -0.4, 0]} castShadow>
        <boxGeometry args={[0.16, 0.8, 0.18]} />
      </mesh>
      <mesh material={M.shoe} position={[0, -0.82, 0.05]} castShadow>
        <boxGeometry args={[0.17, 0.09, 0.28]} />
      </mesh>
    </group>
  );
  const arm = (i: number, x: number) => (
    <group ref={(o) => (arms.current[i] = o)} position={[x, 1.38, 0]}>
      <mesh material={M.suit} position={[0, -0.3, 0]} castShadow>
        <boxGeometry args={[0.12, 0.6, 0.14]} />
      </mesh>
      <mesh material={M.skin} position={[0, -0.65, 0]}>
        <boxGeometry args={[0.1, 0.11, 0.11]} />
      </mesh>
    </group>
  );
  return (
    <group ref={root}>
      <mesh material={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} visible={mode !== 'bos'}>
        <ringGeometry args={[0.4, 0.52, 24]} />
      </mesh>
      {leg(0, -0.1)}
      {leg(1, 0.1)}
      <mesh material={M.suit} position={[0, 1.15, 0]} castShadow>
        <boxGeometry args={[0.44, 0.58, 0.24]} />
      </mesh>
      <mesh material={M.shirt} position={[0, 1.3, 0.122]}>
        <boxGeometry args={[0.14, 0.26, 0.01]} />
      </mesh>
      <mesh material={M.tie} position={[0, 1.24, 0.13]}>
        <boxGeometry args={[0.05, 0.24, 0.01]} />
      </mesh>
      {arm(0, -0.29)}
      {arm(1, 0.29)}
      <mesh material={M.skin} position={[0, 1.58, 0]} castShadow>
        <boxGeometry args={[0.22, 0.25, 0.22]} />
      </mesh>
      <mesh material={M.hair} position={[0, 1.72, -0.01]} castShadow>
        <boxGeometry args={[0.24, 0.07, 0.24]} />
      </mesh>
    </group>
  );
}
