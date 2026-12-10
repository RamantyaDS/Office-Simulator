// One storey: slab, wood floor, the lift and stair core, the furniture, interior glass, and the outside walls. The
// outside walls between the camera and the room hide themselves (the diorama cut), the far ones stay.
import { Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CORE, D, FH, SLAB, W, WALL_H, type FloorDef } from '../sim/layout';
import { useUI } from '../state';
import { GEOS, MATS, floorTexture, furniture } from './kit';

const box = (x: number, y: number, z: number, w: number, h: number, d: number) => ({ x, y, z, w, h, d });
type B = ReturnType<typeof box>;

const SLAB_MAT = new THREE.MeshStandardMaterial({ color: '#f1ebe1', roughness: 0.9 });
const FRAME = new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.5 });
const WOOD = new THREE.MeshStandardMaterial({ roughness: 0.75, map: floorTexture(false) });
const ROOF = new THREE.MeshStandardMaterial({ roughness: 0.95, map: floorTexture(true) });
WOOD.map!.repeat.set(W / 4, D / 4);
ROOF.map!.repeat.set(W / 4, D / 4);
const LIFT = new THREE.MeshStandardMaterial({ color: '#b8c0c6', roughness: 0.3, metalness: 0.5 });
const HOLE = new THREE.MeshStandardMaterial({ color: '#3a3f44', roughness: 1 });

function Boxes({ list, mat, shadow = true }: { list: B[]; mat: THREE.Material; shadow?: boolean }) {
  const im = useMemo(() => {
    const m = new THREE.InstancedMesh(GEOS.box, mat, list.length);
    const o = new THREE.Object3D();
    list.forEach((b, i) => {
      o.position.set(b.x, b.y, b.z);
      o.scale.set(b.w, b.h, b.d);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    m.computeBoundingSphere();
    return m;
  }, [list, mat, shadow]);
  return <primitive object={im} />;
}

/** A glass curtain wall along x (at z) or along z (at x), from a to b, with mullions every ~2 m; gaps skipped. */
function curtain(alongX: boolean, at: number, a: number, b: number, gaps: [number, number][] = []) {
  const frame: B[] = [];
  const glass: B[] = [];
  const segs: [number, number][] = [];
  let s0 = a;
  for (const [g0, g1] of gaps) {
    segs.push([s0, g0]);
    s0 = g1;
  }
  segs.push([s0, b]);
  const put = (c: number, y: number, len: number, h: number, t: number, list: B[]) => list.push(alongX ? box(c, y, at, len, h, t) : box(at, y, c, t, h, len));
  for (const [x0, x1] of segs) {
    const len = x1 - x0;
    if (len <= 0.05) continue;
    put((x0 + x1) / 2, WALL_H / 2, len, WALL_H, 0.03, glass);
    put((x0 + x1) / 2, 0.06, len, 0.12, 0.12, frame);
    put((x0 + x1) / 2, WALL_H - 0.05, len, 0.1, 0.12, frame);
    const n = Math.max(1, Math.round(len / 2));
    for (let i = 0; i <= n; i++) put(x0 + (len * i) / n, WALL_H / 2, 0.08, WALL_H, 0.12, frame);
  }
  return { frame, glass };
}

/** The four outside walls; `side` is the outward normal used to hide the near ones. */
function outside(f: FloorDef, index: number) {
  if (f.roof) {
    const h = 1.1;
    const t = 0.2;
    return [
      { n: [0, -1], solid: [box(-2.5, h / 2, -D / 2 + t / 2, W - 5, h, t)], frame: [], glass: [] },
      { n: [0, 1], solid: [box(0, h / 2, D / 2 - t / 2, W, h, t)], frame: [], glass: [] },
      { n: [-1, 0], solid: [box(-W / 2 + t / 2, h / 2, 0, t, h, D)], frame: [], glass: [] },
      { n: [1, 0], solid: [box(W / 2 - t / 2, h / 2, 2.5, t, h, D - 5)], frame: [], glass: [] },
    ];
  }
  const north = curtain(true, -D / 2 + 0.06, -W / 2, CORE.x0);
  const south = curtain(true, D / 2 - 0.06, -W / 2, W / 2, index === 0 ? [[-1.6, 1.6]] : []);
  return [
    { n: [0, -1], solid: [], ...north },
    { n: [0, 1], solid: [], ...south },
    { n: [-1, 0], solid: [box(-W / 2 + 0.08, WALL_H / 2, 0, 0.16, WALL_H, D)], frame: [], glass: [] },
    { n: [1, 0], solid: [box(W / 2 - 0.08, WALL_H / 2, (CORE.z1 + D / 2) / 2, 0.16, WALL_H, D / 2 - CORE.z1)], frame: [], glass: [] },
  ];
}

export function FloorView({ f, index, y = index * FH }: { f: FloorDef; index: number; y?: number }) {
  const items = useMemo(() => furniture(f), [f]);
  const sides = useMemo(() => outside(f, index), [f, index]);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const g = useRef<THREE.Group>(null);
  const inner = useMemo(() => {
    const frame: B[] = [];
    const glass: B[] = [];
    for (const w of f.walls) {
      const alongX = Math.abs(w.z2 - w.z1) < 1e-6;
      const c = curtain(alongX, alongX ? w.z1 : w.x1, alongX ? Math.min(w.x1, w.x2) : Math.min(w.z1, w.z2), alongX ? Math.max(w.x1, w.x2) : Math.max(w.z1, w.z2));
      frame.push(...c.frame);
      glass.push(...c.glass);
    }
    return { frame, glass };
  }, [f]);
  const core = useMemo(() => {
    const cw = CORE.x1 - CORE.x0;
    const cd = CORE.z1 - CORE.z0;
    const h = f.roof ? 3 : WALL_H;
    return {
      walls: [box((CORE.x0 + CORE.x1) / 2, h / 2, (CORE.z0 + CORE.z1) / 2, cw, h, cd)],
      lift: [box(8.25, 1.05, CORE.z1 + 0.02, 1.3, 2.1, 0.04)],
      hole: [box(10.75, 1.1, CORE.z1 + 0.02, 1.5, 2.2, 0.03)],
      slit: [box(8.25, 1.05, CORE.z1 + 0.045, 0.02, 2.1, 0.01), box(8.25, 2.35, CORE.z1 + 0.04, 0.5, 0.18, 0.02)],
    };
  }, [f]);
  const cam = new THREE.Vector3();
  useFrame(({ camera }) => {
    if (!g.current) return;
    cam.copy(camera.position);
    g.current.worldToLocal(cam);
    sides.forEach((s, i) => {
      const o = refs.current[i];
      if (!o) return;
      const half = s.n[0] !== 0 ? W / 2 : D / 2;
      const d = cam.x * s.n[0] + cam.z * s.n[1] - half;
      o.visible = d < 0 || !!f.roof;
    });
  });
  return (
    <group ref={g} position={[0, y, 0]}>
      <mesh material={SLAB_MAT} position={[0, -SLAB / 2, 0]} receiveShadow castShadow>
        <boxGeometry args={[W + 0.2, SLAB, D + 0.2]} />
      </mesh>
      <mesh material={f.roof ? ROOF : WOOD} position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>
      {items.map((im, i) => (
        <primitive key={i} object={im} />
      ))}
      {f.items
        .filter((it) => it.k === 'logo')
        .map((it, i) => (
          <Logo key={i} x={it.x} z={it.z} />
        ))}
      <Boxes list={core.walls} mat={MATS.wall} />
      <Boxes list={core.lift} mat={LIFT} />
      <Boxes list={core.hole} mat={HOLE} shadow={false} />
      <Boxes list={core.slit} mat={FRAME} shadow={false} />
      {inner.frame.length > 0 && <Boxes list={inner.frame} mat={FRAME} />}
      {inner.glass.length > 0 && <Boxes list={inner.glass} mat={MATS.glass} shadow={false} />}
      {sides.map((s, i) => (
        <group key={i} ref={(o) => (refs.current[i] = o)}>
          {s.solid.length > 0 && <Boxes list={s.solid} mat={MATS.wall} />}
          {s.frame.length > 0 && <Boxes list={s.frame} mat={FRAME} />}
          {s.glass.length > 0 && <Boxes list={s.glass} mat={MATS.glass} shadow={false} />}
        </group>
      ))}
    </group>
  );
}

/** A storey seen from outside only (the floors under the one being played): slab, tinted glass, walls. */
const SHELL_GLASS = new THREE.MeshStandardMaterial({ color: '#b9cdd3', roughness: 0.25, metalness: 0.1 });
export function Shell({ index }: { index: number }) {
  return (
    <group position={[0, index * FH, 0]}>
      <mesh material={SLAB_MAT} position={[0, -SLAB / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[W + 0.2, SLAB, D + 0.2]} />
      </mesh>
      <mesh material={SHELL_GLASS} position={[0, WALL_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[W - 0.1, WALL_H, D - 0.1]} />
      </mesh>
    </group>
  );
}

/** The company's name on the lobby's logo wall. */
function Logo({ x, z }: { x: number; z: number }) {
  const name = useUI((s) => s.company);
  return (
    <Text position={[x, 1.9, z + 0.05]} fontSize={0.42} maxWidth={3.6} color="#ffffff" anchorX="center" anchorY="middle" letterSpacing={0.06}>
      {(name || 'Perusahaan').toUpperCase()}
    </Text>
  );
}
