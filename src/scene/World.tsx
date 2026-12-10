// The scene: the plaza and the street, the sun of the office day, the building as the current mode shows it, and
// the camera (orbit in the building and floor views, behind the boss in the boss mode).
import { OrbitControls, Text } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OC } from 'three-stdlib';
import { dayT, tick } from '../sim/clock';
import { FLOORS } from '../sim/biz/startup';
import { CORE, D, FH, W, seats } from '../sim/layout';
import { setTyping } from '../audio';
import { drawer, game, look, useUI } from '../state';
import { stepStaff } from '../sim/staff';
import { stepCompany } from '../sim/company';
import { feed, finishDay, happenings } from '../actions';
import { Crowd } from './Crowd';
import { Boss, stepBoss } from './Boss';
import { FloorView, Shell } from './FloorView';
import { GEOS, MATS } from './kit';

const TOP = FLOORS.length * FH;
/** The boss's chair (L4) and where the camera sits for the desk view. */
export const BOSS_FLOOR = FLOORS.findIndex((f) => seats(f).some((s) => s.boss));
export const BOSS_SEAT = seats(FLOORS[BOSS_FLOOR]).find((s) => s.boss)!;

/** Sun across the office day: cool and high in the morning from the east, low and golden from the west at five. */
function Sun() {
  const light = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const { scene } = useThree();
  const mode = useUI((s) => s.mode);
  const floor = useUI((s) => s.floor);
  const bg = useMemo(() => new THREE.Color(), []);
  const c = useMemo(() => new THREE.Color(), []);
  useEffect(() => {
    scene.background = bg;
    scene.fog = new THREE.Fog(bg, 120, 320);
  }, [scene, bg]);
  useFrame(() => {
    const t = dayT(game.clock);
    const az = 0.35 + t * 2.4; // from the east-north-east round to the west
    const el = 0.35 + Math.sin(Math.min(1, t * 1.1) * Math.PI) * 0.55 - Math.max(0, t - 0.85) * 1.2;
    const L = light.current!;
    const cy = mode === 'gedung' ? TOP / 2 : floor * FH;
    const r = 40;
    L.position.set(Math.cos(az) * Math.cos(el) * r, cy + Math.sin(Math.max(0.12, el)) * r, -Math.sin(az) * Math.cos(el) * r * 0.6 + 12);
    L.target.position.set(0, cy, 0);
    L.target.updateMatrixWorld();
    const warm = THREE.MathUtils.smoothstep(t, 0.55, 1);
    c.setRGB(1, 0.96 - warm * 0.22, 0.9 - warm * 0.42);
    L.color.copy(c);
    L.intensity = 2.2 - warm * 0.4;
    hemi.current!.intensity = 0.9 - warm * 0.25;
    bg.setRGB(0.94 - warm * 0.02, 0.9 - warm * 0.08, 0.84 - warm * 0.16);
    const sc = L.shadow.camera;
    const half = mode === 'gedung' ? 22 : 15;
    if (sc.right !== half) {
      Object.assign(sc, { left: -half, right: half, top: half, bottom: -half });
      sc.updateProjectionMatrix();
    }
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={['#fff4e6', '#a08060', 0.9]} />
      <directionalLight ref={light} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-camera-near={1} shadow-camera-far={120} />
    </>
  );
}

const PLAZA = new THREE.MeshStandardMaterial({ color: '#e2d9cb', roughness: 0.95 });
const ROAD = new THREE.MeshStandardMaterial({ color: '#5b5f63', roughness: 0.9 });
const GRASS = new THREE.MeshStandardMaterial({ color: '#a9bf8a', roughness: 1 });
const LINE = new THREE.MeshStandardMaterial({ color: '#f2efe6', roughness: 0.8 });
const TRUNK = new THREE.MeshStandardMaterial({ color: '#7a5a3c', roughness: 0.9 });
const NEIGH = [new THREE.MeshStandardMaterial({ color: '#d8cfc2', roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: '#c9d2d6', roughness: 0.9 })];

/** Around the building: plaza, lawns, the street in front, trees, two low neighbours. */
function Env() {
  const trees = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let x = -26; x <= 26; x += 6.5) pts.push([x, 12.5, 0.9 + ((x * 7) % 3) * 0.1]);
    [[-18, -4], [-19, 3], [18, -6], [19, 2], [-17, -11], [17, -12]].forEach(([x, z]) => pts.push([x, z, 1.1]));
    const trunk = new THREE.InstancedMesh(GEOS.cyl, TRUNK, pts.length);
    const crown = new THREE.InstancedMesh(GEOS.ico, MATS.leaf, pts.length);
    const o = new THREE.Object3D();
    pts.forEach(([x, z, k], i) => {
      o.position.set(x, 1 * k, z);
      o.scale.set(0.22, 2 * k, 0.22);
      o.rotation.set(0, 0, 0);
      o.updateMatrix();
      trunk.setMatrixAt(i, o.matrix);
      o.position.set(x, 2.8 * k, z);
      o.scale.set(2.6 * k, 2.4 * k, 2.6 * k);
      o.rotation.set(0, i, 0);
      o.updateMatrix();
      crown.setMatrixAt(i, o.matrix);
    });
    for (const m of [trunk, crown]) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.computeBoundingSphere();
    }
    return [trunk, crown];
  }, []);
  return (
    <group>
      <mesh material={PLAZA} rotation={[-Math.PI / 2, 0, 0]} position={[0, -SLAB_Y, 2]} receiveShadow>
        <planeGeometry args={[70, 34]} />
      </mesh>
      <mesh material={GRASS} rotation={[-Math.PI / 2, 0, 0]} position={[0, -SLAB_Y - 0.01, -6]} receiveShadow>
        <planeGeometry args={[260, 200]} />
      </mesh>
      <mesh material={ROAD} rotation={[-Math.PI / 2, 0, 0]} position={[0, -SLAB_Y + 0.005, 21]} receiveShadow>
        <planeGeometry args={[260, 10]} />
      </mesh>
      {Array.from({ length: 22 }, (_, i) => (
        <mesh key={i} material={LINE} rotation={[-Math.PI / 2, 0, 0]} position={[-105 + i * 10, -SLAB_Y + 0.01, 21]}>
          <planeGeometry args={[4, 0.18]} />
        </mesh>
      ))}
      {trees.map((t, i) => (
        <primitive key={i} object={t} />
      ))}
      <mesh material={NEIGH[0]} position={[-40, 6, -6]} castShadow receiveShadow>
        <boxGeometry args={[16, 12, 18]} />
      </mesh>
      <mesh material={NEIGH[1]} position={[40, 8, -4]} castShadow receiveShadow>
        <boxGeometry args={[14, 16, 20]} />
      </mesh>
    </group>
  );
}
const SLAB_Y = 0.3;

/** Building view: every storey stacked, the hovered one slid out towards the street like a drawer; tap to go in. */
function Stack() {
  const hover = useUI((s) => s.hover);
  const set = useUI((s) => s.set);
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame((_, dt) => {
    refs.current.forEach((g, i) => {
      if (!g) return;
      const want = i === hover ? 4 : 0;
      g.position.z += (want - g.position.z) * Math.min(1, dt * 8);
      drawer[i] = g.position.z;
    });
  });
  return (
    <>
      {FLOORS.map((f, i) => (
        <group
          key={f.id}
          ref={(o) => (refs.current[i] = o)}
          onPointerOver={(e) => {
            e.stopPropagation();
            set({ hover: i });
          }}
          onPointerOut={() => useUI.getState().hover === i && set({ hover: -1 })}
          onClick={(e) => {
            e.stopPropagation();
            if (e.delta > 6) return;
            set({ floor: i, mode: 'pantau', hover: -1 });
          }}
        >
          <FloorView f={f} index={i} />
          <Text position={[W / 2 + 0.6, i * FH + 1.6, D / 2 - 0.5]} rotation={[0, Math.PI / 4, 0]} fontSize={0.9} color="#3a3530" anchorX="left" outlineWidth={0.02} outlineColor="#fff">
            {f.short}
          </Text>
        </group>
      ))}
    </>
  );
}

/** Floor and boss views: the storeys below as closed shells, the current one open, nothing above. */
function Storey() {
  const floor = useUI((s) => s.floor);
  return (
    <>
      {FLOORS.slice(0, floor).map((f, i) => (
        <Shell key={f.id} index={i} />
      ))}
      <FloorView f={FLOORS[floor]} index={floor} />
    </>
  );
}

const PRESET = {
  gedung: { pos: new THREE.Vector3(46, 34, 58), target: new THREE.Vector3(0, TOP / 2 - 2, 0), fov: 30 },
  pantau: { pos: new THREE.Vector3(9.5, 12.5, 13), target: new THREE.Vector3(-1, 0.5, -1), fov: 34 },
};

function CameraRig() {
  const mode = useUI((s) => s.mode);
  const floor = useUI((s) => s.floor);
  const ctl = useRef<OC>(null);
  const { camera, gl } = useThree();
  const anim = useRef(0);
  const from = useMemo(() => ({ pos: new THREE.Vector3(), target: new THREE.Vector3() }), []);
  const to = useMemo(() => ({ pos: new THREE.Vector3(), target: new THREE.Vector3() }), []);
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (mode === 'bos') {
      const b = game.boss;
      if (b.floor !== floor) Object.assign(b, { floor, x: 8.25, z: 1.2, yaw: 0 });
      look.yaw = b.yaw + Math.PI;
      cam.fov = 50;
      cam.updateProjectionMatrix();
      return;
    }
    const p = PRESET[mode];
    const y = mode === 'pantau' ? floor * FH : 0;
    from.pos.copy(cam.position);
    from.target.copy(ctl.current?.target ?? p.target);
    to.target.copy(p.target).setY(p.target.y + y);
    // keep the viewing direction when only the floor changes
    const off = mode === 'pantau' && ctl.current && anim.current === 0 && from.target.y !== to.target.y && Math.abs(from.target.y - to.target.y) < 30 ? from.pos.clone().sub(from.target) : p.pos.clone().sub(p.target);
    to.pos.copy(to.target).add(off);
    anim.current = 0.001;
    cam.fov = p.fov;
    cam.updateProjectionMatrix();
  }, [mode, floor, camera, from, to]);
  // dragging turns the boss camera
  useEffect(() => {
    if (mode !== 'bos') return;
    let down: { x: number; y: number; yaw: number; pitch: number } | null = null;
    const el = gl.domElement;
    const dn = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY, yaw: look.yaw, pitch: look.pitch });
    const mv = (e: PointerEvent) => {
      if (!down || !(e.buttons & 1)) return;
      look.yaw = down.yaw - (e.clientX - down.x) * 0.006;
      look.pitch = THREE.MathUtils.clamp(down.pitch + (e.clientY - down.y) * 0.004, 0.15, 1.1);
    };
    const up = () => (down = null);
    const wh = (e: WheelEvent) => (look.dist = THREE.MathUtils.clamp(look.dist + e.deltaY * 0.005, 3, 12));
    el.addEventListener('pointerdown', dn);
    addEventListener('pointermove', mv);
    addEventListener('pointerup', up);
    el.addEventListener('wheel', wh, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', dn);
      removeEventListener('pointermove', mv);
      removeEventListener('pointerup', up);
      el.removeEventListener('wheel', wh);
    };
  }, [mode, gl]);
  const tgt = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    if (useUI.getState().desk) {
      const s = BOSS_SEAT;
      const y = BOSS_FLOOR * FH;
      const eye = new THREE.Vector3(s.x - Math.sin(s.yaw) * 1.1, y + 1.95, s.z - Math.cos(s.yaw) * 1.1);
      camera.position.lerp(eye, Math.min(1, dt * 5));
      camera.lookAt(s.x + Math.sin(s.yaw) * 0.85, y + 0.7, s.z + Math.cos(s.yaw) * 0.85);
      return;
    }
    if (mode === 'bos') {
      const b = game.boss;
      tgt.set(b.x, b.floor * FH + 1.4, b.z);
      // pull the camera in rather than into the lift and stair core
      let dist = look.dist;
      const inCore = (d: number) => {
        const x = tgt.x + Math.sin(look.yaw) * Math.cos(look.pitch) * d;
        const z = tgt.z + Math.cos(look.yaw) * Math.cos(look.pitch) * d;
        return x > CORE.x0 - 0.3 && z < CORE.z1 + 0.3 && z > CORE.z0 - 0.3;
      };
      while (dist > 1.2 && inCore(dist)) dist -= 0.2;
      const want = new THREE.Vector3(tgt.x + Math.sin(look.yaw) * Math.cos(look.pitch) * dist, tgt.y + Math.sin(look.pitch) * dist, tgt.z + Math.cos(look.yaw) * Math.cos(look.pitch) * dist);
      camera.position.lerp(want, Math.min(1, dt * 8));
      camera.lookAt(tgt);
      return;
    }
    const c = ctl.current;
    if (!c) return;
    if (anim.current > 0) {
      anim.current = Math.min(1, anim.current + dt * 1.8);
      const k = THREE.MathUtils.smootherstep(anim.current, 0, 1);
      camera.position.lerpVectors(from.pos, to.pos, k);
      c.target.lerpVectors(from.target, to.target, k);
      if (anim.current >= 1) anim.current = 0;
    } else if (mode === 'pantau') {
      // keep the look point over the floor
      c.target.x = THREE.MathUtils.clamp(c.target.x, -W / 2, W / 2);
      c.target.z = THREE.MathUtils.clamp(c.target.z, -D / 2, D / 2);
      c.target.y = floor * FH + 0.5;
    }
    c.update();
  });
  if (mode === 'bos') return null;
  return (
    <OrbitControls
      ref={ctl}
      makeDefault
      enableDamping
      dampingFactor={0.12}
      minPolarAngle={0.25}
      maxPolarAngle={1.25}
      minDistance={mode === 'gedung' ? 35 : 6}
      maxDistance={mode === 'gedung' ? 120 : 48}
      screenSpacePanning={false}
    />
  );
}

/** The clock and the boss's walk, every frame; the HUD redraws four times a second. */
function Ticker() {
  const acc = useRef(0);
  const { camera } = useThree();
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.1);
    const before = game.clock.min;
    const ended = tick(game.clock, d);
    const dMin = game.clock.min - before;
    stepStaff(game.staff, game.clock.min, dMin);
    const b = game.boss;
    stepCompany(game.company, game.staff, { floor: b.floor, x: b.x, z: b.z, present: useUI.getState().mode === 'bos' }, game.clock.min, dMin, feed);
    happenings();
    if (ended) finishDay();
    const ui = useUI.getState();
    if (ui.mode === 'bos' && !ui.desk) stepBoss(d);
    acc.current += d;
    if (acc.current > 0.25) {
      acc.current = 0;
      // keyboards on the floor in view
      const fl = ui.mode === 'bos' ? game.boss.floor : ui.floor;
      const n = ui.mode === 'gedung' ? 0 : game.staff.emps.filter((e) => e.floor === fl && e.act === 'work' && e.pose === 'type').length;
      const near = ui.desk ? 0.25 : ui.mode === 'bos' ? 0.9 : Math.max(0.1, Math.min(0.7, 14 / Math.max(1, camera.position.distanceTo(new THREE.Vector3(0, fl * FH, 0)))));
      setTyping(n, near * (game.clock.speed ? 1 : 0));
      useUI.setState((s) => ({ tick: s.tick + 1 }));
    }
  });
  return null;
}

export function World() {
  const mode = useUI((s) => s.mode);
  return (
    <>
      <Sun />
      <Env />
      {mode === 'gedung' ? <Stack /> : <Storey />}
      <Boss />
      <Crowd />
      <CameraRig />
      <Ticker />
    </>
  );
}
