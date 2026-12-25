// The tiles: one geometry per shape (felt, woven strip, plastic corners), drawn with instancing.
import {
  BufferAttribute, BufferGeometry, DynamicDrawUsage, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedMesh,
  Matrix4, MeshStandardMaterial, Path, Shape as Outline, Vector2, Vector3, type Quaternion,
} from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { BIG_SET, SHAPES, type Shape } from '../geom/types.ts';
import type { ThemeId } from './types.ts';
import { CORNERS, HALF_X, HOLES } from './pose.ts';
import { felt, rng, weave } from './textures.ts';

const INSET = .0062;      // half of the visible seam
const HALF = .0089;      // half of 9 mm
const STRIP = .06;       // strip width
const GAP = .011;        // felt line between strip and corner
export const THICK = .0216; // room one tile takes in a stack (corner caps are the thickest part)

/** Real 3D look of each set: edging, corner plastic, felt. */
export const PALETTE: Record<ThemeId, { strip: string; cap: string; felt: string }> = {
  charcoal: { strip: '#5c6067', cap: '#868b94', felt: '#979ca5' },
  teal: { strip: '#3fbfae', cap: '#62cfbf', felt: '#8b929b' },
  blue: { strip: '#2478c8', cap: '#3d8edb', felt: '#949ca8' },
  orange: { strip: '#ec5f22', cap: '#f8763a', felt: '#9a9896' },
  pine: { strip: '#2b6a51', cap: '#3d8267', felt: '#a7a397' },
  sand: { strip: '#c9a976', cap: '#d9bd90', felt: '#8f8a84' },
};

function insetCorners(shape: Shape, by: number): Vector2[] {
  const c = CORNERS[shape].map(([x, y]) => new Vector2(x, y)), n = c.length;
  return c.map((p, i) => {
    const a = c[(i + n - 1) % n].clone().sub(p).normalize(), b = c[(i + 1) % n].clone().sub(p).normalize();
    const half = Math.acos(a.dot(b)) / 2;
    return p.clone().add(a.add(b).normalize().multiplyScalar(by / Math.sin(half)));
  });
}
function rounded(points: Vector2[], radii: number[]): Outline {
  const o = new Outline(), n = points.length;
  points.forEach((p, i) => {
    const r = radii[i];
    const from = points[(i + n - 1) % n].clone().sub(p).setLength(r).add(p), to = points[(i + 1) % n].clone().sub(p).setLength(r).add(p);
    if (i) o.lineTo(from.x, from.y); else o.moveTo(from.x, from.y);
    o.quadraticCurveTo(p.x, p.y, to.x, to.y);
  });
  o.closePath();
  return o;
}
function slab(o: Outline, half: number, bevel: number, steps: number): BufferGeometry {
  const g = new ExtrudeGeometry(o, { depth: 2 * (half - bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: steps, curveSegments: 7 });
  g.translate(0, 0, -(half - bevel));
  return toCreasedNormals(g, .7);
}

function feltPart(shape: Shape): BufferGeometry {
  const pts = insetCorners(shape, INSET + .004);
  const o = rounded(pts, pts.map(() => .035));
  const hole = HOLES[shape];
  if (hole) {
    const [w, h, r] = hole, p = new Path();
    p.moveTo(-w + r, -h); p.lineTo(w - r, -h); p.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
    p.lineTo(w, h - r); p.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
    p.lineTo(-w + r, h); p.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
    p.lineTo(-w, -h + r); p.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
    o.holes.push(p);
  }
  return slab(o, .0069, .0022, 2);
}

const legFor = (angle: number) => angle < 1.2 ? .135 : angle < 1.8 ? .124 : .102;

function rimParts(shape: Shape): { strips: BufferGeometry; caps: BufferGeometry } {
  const pts = insetCorners(shape, INSET), n = pts.length;
  const legs = pts.map((p, i) => {
    const a = pts[(i + n - 1) % n].clone().sub(p), b = pts[(i + 1) % n].clone().sub(p);
    return legFor(Math.acos(a.dot(b) / a.length() / b.length()));
  });
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const A = new Vector3(), B = new Vector3();
  const tri = (p: number[][], q: number[][], u: number[][]) => {
    A.set(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]); B.set(p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]);
    A.cross(B);
    const order = A.x * q[0][0] + A.y * q[0][1] + A.z * q[0][2] < 0 ? [0, 2, 1] : [0, 1, 2];
    for (const k of order) { pos.push(...p[k]); nor.push(...q[k]); uv.push(...u[k]); }
  };
  // Cross-section of the strip: inner lip, flat front, round rim, flat back, inner lip. [inward, z, normal in, normal z, v]
  const R = .0078, prof: [number[], number[]][] = [];
  const line = (a: number[], b: number[]) => prof.push([a, b]);
  line([STRIP, .006, 1, 0, 0], [STRIP, HALF - .0012, 1, 0, .02]);
  line([STRIP, HALF - .0012, .7, .7, .02], [STRIP - .002, HALF, 0, 1, .05]);
  line([STRIP - .002, HALF, 0, 1, .05], [R, HALF, 0, 1, .86]);
  for (let i = 0; i < 8; i++) {
    const at = (k: number) => { const f = Math.PI / 2 - Math.PI * k / 8, c = Math.cos(f), s = Math.sin(f); return [R - R * c, HALF * s, -c, s, .86 + .28 * k / 8]; };
    line(at(i), at(i + 1));
  }
  line([R, -HALF, 0, -1, .86], [STRIP - .002, -HALF, 0, -1, .05]);
  line([STRIP - .002, -HALF, 0, -1, .05], [STRIP, -HALF + .0012, .7, -.7, .02]);
  line([STRIP, -HALF + .0012, 1, 0, .02], [STRIP, -.006, 1, 0, 0]);

  const caps: BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n], dir = q.clone().sub(p), len = dir.length(); dir.normalize();
    const inn = new Vector2(-dir.y, dir.x), from = legs[i] + GAP, to = len - legs[(i + 1) % n] - GAP;
    const at = (a: number, s: number[]) => [p.x + dir.x * a + inn.x * s[0], p.y + dir.y * a + inn.y * s[0], s[1]];
    const no = (s: number[]) => [inn.x * s[2], inn.y * s[2], s[3]];
    for (const [s, t] of prof) {
      const u0 = from / .12, u1 = to / .12;
      tri([at(from, s), at(to, s), at(to, t)], [no(s), no(s), no(t)], [[u0, s[4]], [u1, s[4]], [u1, t[4]]]);
      tri([at(from, s), at(to, t), at(from, t)], [no(s), no(t), no(t)], [[u0, s[4]], [u1, t[4]], [u0, t[4]]]);
      for (const [a, k] of [[from, -1], [to, 1]]) {
        const e = [dir.x * k, dir.y * k, 0], m = [STRIP / 2, 0];
        tri([at(a, m), at(a, s), at(a, t)], [e, e, e], [[0, .5], [.05, s[4]], [.05, t[4]]]);
      }
    }
    // Corner cap: a moulded triangle on a thin lip, like a photo corner.
    const back = pts[(i + n - 1) % n].clone().sub(p).normalize(), L = legs[i];
    const corner = (leg: number, tip: number) => rounded([p.clone(), p.clone().addScaledVector(dir, leg), p.clone().addScaledVector(back, leg)], [.034, tip, tip]);
    caps.push(slab(corner(L - .012, .006), .0106, .0034, 3), slab(corner(L, .004), .0086, .001, 1));
  }
  const strips = new BufferGeometry();
  strips.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  strips.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  strips.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  return { strips, caps: mergeGeometries(caps)! };
}

export type TileMaterials = MeshStandardMaterial[]; // felt, strip, cap

/** Adds the baked daylight, the highlight and a per-tile felt offset to a standard material. */
function patch(m: MeshStandardMaterial, isFelt: boolean) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aoA; attribute vec4 aoB; attribute vec4 fx;
varying vec4 vAoA; varying vec4 vAoB; varying vec3 vSpot; varying float vGlow;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
vMapUv += fx.xy;
#endif
#ifdef USE_NORMALMAP
vNormalMapUv += fx.xy;
#endif
vAoA = aoA; vAoB = aoB; vGlow = fx.z; vSpot = vec3(position.x / fx.w, position.y / .28, normal.z);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vAoA; varying vec4 vAoB; varying vec3 vSpot; varying float vGlow;`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
{
  vec2 b = clamp(vSpot.xy * .5 + .5, -.15, 1.15);
  float f = mix(mix(vAoA.x, vAoA.y, b.x), mix(vAoA.z, vAoA.w, b.x), b.y);
  float k = mix(mix(vAoB.x, vAoB.y, b.x), mix(vAoB.z, vAoB.w, b.x), b.y);
  float face = mix(k, f, smoothstep(-.5, .5, vSpot.z));
  float lit = clamp(mix(max(.5, face), face, abs(vSpot.z)), .05, 1.);
  reflectedLight.indirectDiffuse *= lit;
  reflectedLight.indirectSpecular *= lit * lit;
  ${isFelt ? 'reflectedLight.indirectDiffuse += diffuseColor.rgb * lit * .16 * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);' : ''}
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vGlow * vec3(.34, .085, .01);`);
  };
  m.customProgramCacheKey = () => isFelt ? 'felt' : 'rim';
  return m;
}

let shared: { geo: Record<Shape, BufferGeometry>; felt: ReturnType<typeof felt>; weave: ReturnType<typeof weave> } | null = null;
function library() {
  if (shared) return shared;
  const geo = {} as Record<Shape, BufferGeometry>;
  for (const s of SHAPES) {
    const { strips, caps } = rimParts(s);
    geo[s] = mergeGeometries([feltPart(s), strips, caps], true)!;
  }
  return (shared = { geo, felt: felt(), weave: weave() });
}

export function tileMaterials(): TileMaterials {
  const { felt: f, weave: w } = library();
  return [
    patch(new MeshStandardMaterial({ map: f.map, normalMap: f.normal, normalScale: new Vector2(.75, .75), roughness: .97 }), true),
    patch(new MeshStandardMaterial({ map: w.map, normalMap: w.normal, normalScale: new Vector2(.8, .8), roughness: .72 }), false),
    patch(new MeshStandardMaterial({ roughness: .4 }), false),
  ];
}
export function paint(m: TileMaterials, theme: ThemeId) {
  const p = PALETTE[theme];
  m[0].color.set(p.felt).multiplyScalar(1.9);
  m[1].color.set(p.strip).multiplyScalar(1.35);
  m[2].color.set(p.cap);
}

/** All 24 tiles, one instanced mesh per shape. */
export class TileSet extends Group {
  private meshes = {} as Record<Shape, InstancedMesh>;
  private m = new Matrix4();
  private one = new Vector3();

  constructor(materials: TileMaterials) {
    super();
    const { geo } = library(), rand = rng(3);
    for (const s of SHAPES) {
      const n = BIG_SET[s], g = new BufferGeometry();
      for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo[s].getAttribute(k));
      for (const r of geo[s].groups) g.addGroup(r.start, r.count, r.materialIndex);
      const fx = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { fx[i * 4] = rand(); fx[i * 4 + 3] = HALF_X[s] * .62; }
      g.setAttribute('fx', new InstancedBufferAttribute(fx, 4).setUsage(DynamicDrawUsage));
      for (const k of ['aoA', 'aoB']) g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4).setUsage(DynamicDrawUsage));
      const mesh = new InstancedMesh(g, materials, n);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.meshes[s] = mesh;
      this.add(mesh);
    }
  }
  place(s: Shape, i: number, pos: Vector3, quat: Quaternion, scale = 1) {
    this.meshes[s].setMatrixAt(i, this.m.compose(pos, quat, this.one.setScalar(scale)));
  }
  light(s: Shape, i: number, ao: Float32Array, glow: number) {
    const g = this.meshes[s].geometry;
    (g.getAttribute('aoA') as BufferAttribute).set(ao.subarray(0, 4), i * 4);
    (g.getAttribute('aoB') as BufferAttribute).set(ao.subarray(4, 8), i * 4);
    (g.getAttribute('fx') as BufferAttribute).setZ(i, glow);
  }
  commit() {
    for (const s of SHAPES) {
      const m = this.meshes[s];
      m.instanceMatrix.needsUpdate = true;
      for (const k of ['aoA', 'aoB', 'fx']) (m.geometry.getAttribute(k) as BufferAttribute).needsUpdate = true;
    }
  }
  dispose() { for (const s of SHAPES) { this.meshes[s].geometry.dispose(); this.meshes[s].dispose(); } }
}

export function disposeLibrary() {
  if (!shared) return;
  for (const s of SHAPES) shared.geo[s].dispose();
  for (const t of [shared.felt, shared.weave]) { t.map.dispose(); t.normal.dispose(); }
  shared = null;
}
