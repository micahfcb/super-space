// Pure tile maths: local outlines, panel -> pose, symmetries, and ray tests against tiles.
import { Quaternion, Vector3, Matrix4 } from 'three';
import type { Panel, Shape } from '../geom/types.ts';

export type P2 = readonly [number, number];
const H = Math.sqrt(3) / 2;

/** Corners in the tile's own plane, counter-clockwise, in the same order as Panel.v. The origin is the pivot. */
export const CORNERS: Record<Shape, readonly P2[]> = {
  square: [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]],
  window: [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]],
  triangle: [[-.5, -H / 3], [.5, -H / 3], [0, H * 2 / 3]],
  trapezoid: [[-1, -H / 2], [1, -H / 2], [.5, H / 2], [-.5, H / 2]],
  rectangle: [[-1, -.5], [1, -.5], [1, .5], [-1, .5]],
  door: [[-1, -.5], [1, -.5], [1, .5], [-1, .5]],
};
/** Half width, half height and corner radius of the cut-out. */
export const HOLES: Partial<Record<Shape, readonly [number, number, number]>> = {
  window: [.325, .3125, .062],
  door: [.8, .325, .062],
};
/** Half of the tile's extent along its local x axis. */
export const HALF_X: Record<Shape, number> = { square: .5, window: .5, triangle: .5, trapezoid: 1, rectangle: 1, door: 1 };

export interface Pose { pos: Vector3; quat: Quaternion }

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const turn = (axis: Vector3, deg: number) => new Quaternion().setFromAxisAngle(axis, deg * Math.PI / 180);
const spins = (n: number) => Array.from({ length: n }, (_, i) => turn(Z, 360 / n * i));
const withFlip = (list: Quaternion[]) => [...list, ...list.map((q) => q.clone().multiply(turn(Y, 180)))];
const SYMMETRY: Record<Shape, Quaternion[]> = {
  square: withFlip(spins(4)), window: withFlip(spins(2)), triangle: withFlip(spins(3)),
  trapezoid: withFlip(spins(1)), rectangle: withFlip(spins(2)), door: withFlip(spins(2)),
};
const QUARTER = turn(Z, 90);

export function panelPose(p: Panel): Pose {
  const [a, b, c] = p.v.map((v) => new Vector3(...v));
  const x = b.clone().sub(a).normalize();
  const z = x.clone().cross(c.clone().sub(a)).normalize();
  const y = z.clone().cross(x);
  const quat = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
  const [cx, cy] = CORNERS[p.shape][0];
  const pos = a.clone().addScaledVector(x, -cx).addScaledVector(y, -cy);
  // The window is a little wider than tall: keep the wide side level.
  if (p.shape === 'window' && Math.abs(x.y) > Math.abs(y.y) + .01) quat.multiply(QUARTER);
  return { pos, quat };
}

/** The same pose seen through the tile's symmetry, as close as possible to `from`, so tiles never spin for no reason. */
export function nearestTurn(shape: Shape, to: Quaternion, from: Quaternion): Quaternion {
  let best = to, score = -1;
  for (const s of SYMMETRY[shape]) {
    const q = to.clone().multiply(s), d = Math.abs(q.dot(from));
    if (d > score + 1e-4) { score = d; best = q; }
  }
  return best;
}

/** A tile prepared for fast ray tests. */
export interface Plate { shape: Shape; o: Vector3; x: Vector3; y: Vector3; z: Vector3 }
export function plate(shape: Shape, pose: Pose): Plate {
  return {
    shape, o: pose.pos.clone(), x: X.clone().applyQuaternion(pose.quat),
    y: Y.clone().applyQuaternion(pose.quat), z: Z.clone().applyQuaternion(pose.quat),
  };
}

function inside(shape: Shape, x: number, y: number): boolean {
  const c = CORNERS[shape];
  for (let i = 0; i < c.length; i++) {
    const [ax, ay] = c[i], [bx, by] = c[(i + 1) % c.length];
    if ((bx - ax) * (y - ay) - (by - ay) * (x - ax) < 0) return false;
  }
  const h = HOLES[shape];
  return !(h && Math.abs(x) < h[0] && Math.abs(y) < h[1]);
}

/** Distance along the ray to the first tile, or Infinity. */
export function castRay(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, plates: Plate[], skip: number): number {
  let near = Infinity;
  for (let i = 0; i < plates.length; i++) {
    if (i === skip) continue;
    const p = plates[i], z = p.z;
    const dn = dx * z.x + dy * z.y + dz * z.z;
    if (dn > -1e-5 && dn < 1e-5) continue;
    const rx = p.o.x - ox, ry = p.o.y - oy, rz = p.o.z - oz;
    const t = (rx * z.x + ry * z.y + rz * z.z) / dn;
    if (t < 1e-3 || t >= near) continue;
    const hx = dx * t - rx, hy = dy * t - ry, hz = dz * t - rz;
    if (inside(p.shape, hx * p.x.x + hy * p.x.y + hz * p.x.z, hx * p.y.x + hy * p.y.y + hz * p.y.z)) near = t;
  }
  return near;
}

// Cosine-weighted directions over a hemisphere (z up).
const RAYS = Array.from({ length: 26 }, (_, i) => {
  const r = Math.sqrt((i + .5) / 26), a = i * 2.399963;
  return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)] as const;
});

/** Soft daylight that reaches four spots on each face of each tile: 8 numbers per tile (front 4, back 4). */
export function bakeLight(plates: Plate[], out: Float32Array[]): void {
  plates.forEach((p, i) => {
    const sx = HALF_X[p.shape] * .62;
    for (let k = 0; k < 8; k++) {
      const side = k < 4 ? 1 : -1;
      const ly = k & 2 ? .28 : -.28;
      const lx = (k & 1 ? sx : -sx) * (p.shape === 'triangle' ? (k & 2 ? .3 : .9) : 1);
      const ox = p.o.x + p.x.x * lx + p.y.x * ly + p.z.x * side * .012;
      const oy = p.o.y + p.x.y * lx + p.y.y * ly + p.z.y * side * .012;
      const oz = p.o.z + p.x.z * lx + p.y.z * ly + p.z.z * side * .012;
      let sum = 0;
      for (const [a, b, c] of RAYS) {
        const n = c * side;
        const dx = p.x.x * a + p.y.x * b + p.z.x * n;
        const dy = p.x.y * a + p.y.y * b + p.z.y * n;
        const dz = p.x.z * a + p.y.z * b + p.z.z * n;
        const t = castRay(ox, oy, oz, dx, dy, dz, plates, i);
        if (t < Infinity) sum += .11 + .18 * Math.min(1, t / 2);
        else sum += dy < 0 ? .62 : 1;
      }
      out[i][k] = sum / RAYS.length;
    }
  });
}
