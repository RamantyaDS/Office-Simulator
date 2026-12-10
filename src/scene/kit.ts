// Materials of the warm diorama look and the instanced furniture of a floor: every primitive of one shape and one
// material on the floor goes into one InstancedMesh (a floor is a dozen or two draw calls whatever its furniture).
import * as THREE from 'three';
import { KIT, itemYaw, type FloorDef, type Mat, type Prim, type Shape } from '../sim/layout';

const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });

export const MATS: Record<Mat, THREE.Material> = {
  wood: std('#c8935e', { roughness: 0.7 }),
  woodDark: std('#7a5236', { roughness: 0.6 }),
  white: std('#f4f2ee', { roughness: 0.6 }),
  wall: std('#f3ede4'),
  dark: std('#2f3338', { roughness: 0.6 }),
  metal: std('#a3abb2', { roughness: 0.4, metalness: 0.3 }),
  screen: std('#1b1f24', { roughness: 0.3, emissive: '#1d2a3a', emissiveIntensity: 0.6 }),
  fabric: std('#8e9aa3'),
  leaf: std('#4f8a3c'),
  leaf2: std('#6aa84f'),
  pot: std('#e6ddcf'),
  sofa: std('#5d8a6a'),
  red: std('#c94a4a'),
  purple: std('#7c5cc2'),
  orange: std('#e0893b'),
  yellow: std('#e0b020'),
  blue: std('#3b5cc0'),
  pink: std('#d9568f'),
  teal: std('#2f9e8a'),
  led: std('#46e08a', { emissive: '#46e08a', emissiveIntensity: 1.2 }),
  glass: new THREE.MeshStandardMaterial({ color: '#cfe6f0', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false }),
  carpet: std('#7d8f86', { roughness: 1 }),
  paper: std('#fbfaf6'),
};
/** Rugs take the floor's accent, a little muted. */
const RUGS: Partial<Record<Mat, THREE.Material>> = {};
export function rugMat(accent: Mat) {
  if (!RUGS[accent]) {
    const c = new THREE.Color((MATS[accent] as THREE.MeshStandardMaterial).color).lerp(new THREE.Color('#e9e2d6'), 0.45);
    RUGS[accent] = std(`#${c.getHexString()}`, { roughness: 1 });
  }
  return RUGS[accent]!;
}

export const GEOS: Record<Shape, THREE.BufferGeometry> = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  sph: new THREE.SphereGeometry(0.5, 14, 10),
  cone: new THREE.ConeGeometry(0.5, 1, 16),
};

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const v = new THREE.Vector3();
const s = new THREE.Vector3();

/** The floor's furniture as instanced meshes (in floor coordinates, y 0 = the floor surface). */
export function furniture(f: FloorDef): THREE.InstancedMesh[] {
  const groups = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; ms: THREE.Matrix4[]; glass: boolean }>();
  for (const it of f.items) {
    const kit = KIT[it.k];
    const base = new THREE.Matrix4().compose(v.set(it.x, 0, it.z), q.setFromAxisAngle(up, itemYaw(it)), s.set(1, 1, 1));
    for (const p of kit.prims as Prim[]) {
      const mat = it.k === 'rug' ? rugMat(f.accent) : MATS[p.m];
      const key = `${p.s}|${it.k === 'rug' ? 'rug' : p.m}`;
      if (!groups.has(key)) groups.set(key, { geo: GEOS[p.s], mat, ms: [], glass: p.m === 'glass' });
      const d = it.size && it.k === 'rug' ? [it.size[0], p.d[1], it.size[1]] : p.d;
      m4.compose(v.set(p.p[0], p.p[1], p.p[2]), q.setFromAxisAngle(up, p.ry ?? 0), s.set(d[0], d[1], d[2]));
      groups.get(key)!.ms.push(base.clone().multiply(m4));
    }
  }
  return [...groups.values()].map((g) => {
    const im = new THREE.InstancedMesh(g.geo, g.mat, g.ms.length);
    g.ms.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = !g.glass;
    im.receiveShadow = !g.glass;
    im.computeBoundingSphere();
    return im;
  });
}

/** Wood planks (or roof tiles) drawn once on a canvas. */
export function floorTexture(roof: boolean) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const g = cv.getContext('2d')!;
  if (roof) {
    g.fillStyle = '#cfc8bc';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = '#b9b2a6';
    g.lineWidth = 3;
    for (let i = 0; i <= 512; i += 128) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 512);
      g.moveTo(0, i);
      g.lineTo(512, i);
      g.stroke();
    }
  } else {
    const rows = 16;
    const h = 512 / rows;
    for (let r = 0; r < rows; r++) {
      let x = -((r * 173) % 400);
      while (x < 512) {
        const w = 200 + ((r * 97 + x * 13) % 160);
        const l = 55 + ((r * 31 + Math.floor(x)) % 5);
        g.fillStyle = `hsl(30, 42%, ${l}%)`;
        g.fillRect(x, r * h, w, h);
        g.fillStyle = 'rgba(70,40,20,0.22)';
        g.fillRect(x, r * h, 2, h);
        x += w;
      }
      g.fillStyle = 'rgba(70,40,20,0.2)';
      g.fillRect(0, r * h, 512, 1);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
