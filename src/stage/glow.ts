// Step highlights: a glowing outline of a tile, and flashes along the seams it joins.
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, Quaternion, ShapeGeometry, Shape as Outline, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SHAPES, type Joint, type Shape } from '../geom/types.ts';
import { CORNERS, HOLES, type Pose } from './pose.ts';

export const HOT = new Color('#ff4d0a');
const UP = new Vector3(0, 1, 0);

function outline(shape: Shape): BufferGeometry {
  const c = CORNERS[shape], parts: BufferGeometry[] = [], n = c.length;
  c.forEach(([ax, ay], i) => {
    const [bx, by] = c[(i + 1) % n], len = Math.hypot(bx - ax, by - ay);
    const g = new CylinderGeometry(.013, .013, len, 8, 1, true);
    g.rotateZ(Math.atan2(by - ay, bx - ax) - Math.PI / 2); g.translate((ax + bx) / 2, (ay + by) / 2, 0);
    const s = new SphereGeometry(.013, 8, 6); s.translate(ax, ay, 0);
    parts.push(g, s);
  });
  return mergeGeometries(parts)!;
}
/** A flat halo that fades out on both sides of the outline. */
function halo(shape: Shape): BufferGeometry {
  const c = CORNERS[shape], n = c.length, pos: number[] = [], col: number[] = [];
  const offset = (d: number) => c.map(([x, y], i) => {
    const [px, py] = c[(i + n - 1) % n], [qx, qy] = c[(i + 1) % n];
    const al = Math.hypot(px - x, py - y), bl = Math.hypot(qx - x, qy - y);
    const ux = (px - x) / al, uy = (py - y) / al, vx = (qx - x) / bl, vy = (qy - y) / bl;
    const half = Math.acos(ux * vx + uy * vy) / 2, m = Math.hypot(ux + vx, uy + vy), k = d / Math.sin(half) / m;
    return [x + (ux + vx) * k, y + (uy + vy) * k];
  });
  const rings = [[-.075, 0], [-.03, .22], [0, .6], [.05, .2], [.13, 0]].map(([d, a]) => [offset(d), a] as const);
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) {
    const [A, a] = rings[r], [B, b] = rings[r + 1], j = (i + 1) % n;
    for (const [p, al] of [[A[i], a], [A[j], a], [B[j], b], [A[i], a], [B[j], b], [B[i], b]] as const) { pos.push(p[0], p[1], 0); col.push(1, 1, 1, al); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 4));
  return g;
}
function fill(shape: Shape): BufferGeometry {
  const o = new Outline(); CORNERS[shape].forEach(([x, y], i) => i ? o.lineTo(x, y) : o.moveTo(x, y));
  const h = HOLES[shape];
  if (h) { const p = new Outline(); p.moveTo(-h[0], -h[1]); p.lineTo(h[0], -h[1]); p.lineTo(h[0], h[1]); p.lineTo(-h[0], h[1]); p.closePath(); o.holes.push(p); }
  return new ShapeGeometry(o);
}
const flat = (o: object = {}) => new MeshBasicMaterial({ color: HOT, transparent: true, depthWrite: false, toneMapped: false, side: 2, ...o });

/** `ghost` marks an empty place (with halo and tint). Without it, only a slim rim around a real tile. */
export class TileGlow extends Group {
  private rim = {} as Record<Shape, BufferGeometry>;
  private halos = {} as Record<Shape, BufferGeometry>;
  private fills = {} as Record<Shape, BufferGeometry>;
  private front = new Mesh(undefined, flat());
  private ghostly = new Mesh(undefined, flat({ depthTest: false }));
  private soft = new Mesh(undefined, flat({ vertexColors: true }));
  private tint = new Mesh(undefined, flat());
  constructor(private ghost: boolean) {
    super();
    for (const s of SHAPES) { this.rim[s] = outline(s); if (ghost) { this.halos[s] = halo(s); this.fills[s] = fill(s); } }
    this.add(this.front, this.ghostly);
    if (ghost) this.add(this.soft, this.tint);
    [this.tint, this.soft, this.ghostly, this.front].forEach((m, i) => { m.renderOrder = 10 + i; m.frustumCulled = false; });
    this.visible = false;
  }
  at(shape: Shape, pose: Pose) {
    this.front.geometry = this.ghostly.geometry = this.rim[shape];
    if (this.ghost) { this.soft.geometry = this.halos[shape]; this.tint.geometry = this.fills[shape]; }
    this.position.copy(pose.pos); this.quaternion.copy(pose.quat);
  }
  set level(a: number) {
    this.visible = a > .004;
    this.front.material.opacity = a; this.ghostly.material.opacity = a * (this.ghost ? .34 : .10);
    this.soft.material.opacity = a; this.tint.material.opacity = a * .16;
  }
  dispose() {
    for (const s of SHAPES) { this.rim[s].dispose(); this.halos[s]?.dispose(); this.fills[s]?.dispose(); }
    for (const m of [this.front, this.ghostly, this.soft, this.tint]) m.material.dispose();
  }
}

export class SeamFlash extends Group {
  private geo = new CylinderGeometry(1, 1, 1, 10, 1, true);
  private core = flat({ color: '#fff3dc' });
  private aura = flat({ opacity: .4 });
  private pool: Mesh[] = [];
  aim(joints: Joint[], shift: Vector3) {
    while (this.pool.length < joints.length * 2) {
      const mesh = new Mesh(this.geo, this.pool.length % 2 ? this.aura : this.core);
      mesh.renderOrder = 15; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; this.pool.push(mesh); this.add(mesh);
    }
    this.pool.forEach((mesh, i) => {
      const j = joints[i >> 1]; mesh.visible = !!j; if (!j) return;
      const p = new Vector3(...j.p).add(shift), q = new Vector3(...j.q).add(shift), d = q.clone().sub(p), len = d.length();
      const r = i % 2 ? .034 : .0135;
      mesh.matrix.compose(p.add(q).multiplyScalar(.5), new Quaternion().setFromUnitVectors(UP, d.normalize()), new Vector3(r, len * .98, r));
    });
  }
  set level(a: number) { this.visible = a > .004; this.core.opacity = a; this.aura.opacity = a * .5; }
  dispose() { this.geo.dispose(); this.core.dispose(); this.aura.dispose(); }
}
