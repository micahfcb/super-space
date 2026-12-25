// Framing: the closest camera that keeps a set of points inside the free part of the canvas.
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface Insets { top: number; right: number; bottom: number; left: number }
export interface Shot { target: Vector3; az: number; el: number; dist: number } // radians
const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

export class Rig {
  w = 1; h = 1;
  insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  private from: Shot | null = null; private to: Shot | null = null;
  private t = 0; private dur = 1;
  private slide = { x: 0, y: 0 };

  constructor(readonly camera: PerspectiveCamera, readonly controls: OrbitControls) {}

  get free() {
    const { top, right, bottom, left } = this.insets, w = Math.max(80, this.w - left - right), h = Math.max(80, this.h - top - bottom);
    return { w, h, x: left + w / 2, y: top + h / 2 };
  }
  /** Lens and off-centre shift: the orbit point sits in the middle of the free area. */
  lens() {
    const { w, h, camera } = this, f = this.free;
    camera.fov = MathUtils.lerp(43, 30, MathUtils.clamp((f.w / f.h - .5) / .8, 0, 1)) * Math.min(1.25, h / f.h);
    camera.aspect = w / h;
    this.slide = { x: w / 2 - f.x, y: h / 2 - f.y };
    camera.setViewOffset(w, h, this.slide.x, this.slide.y, w, h);
  }
  fit(points: Vector3[], az: number, el: number, pad = .9): Shot {
    const f = this.free, focal = this.h / 2 / Math.tan(MathUtils.degToRad(this.camera.fov) / 2);
    return fitPoints(points, az, el, f.w / 2 * pad / focal, f.h / 2 * pad / focal);
  }
  now(): Shot {
    const d = this.camera.position.clone().sub(this.controls.target), dist = d.length();
    return { target: this.controls.target.clone(), az: Math.atan2(d.x, d.z), el: Math.asin(MathUtils.clamp(d.y / dist, -1, 1)), dist };
  }
  put(s: Shot) {
    this.controls.target.copy(s.target);
    this.camera.position.copy(s.target).add(direction(s.az, s.el).multiplyScalar(s.dist));
    this.camera.position.y = Math.max(.12, this.camera.position.y);
    this.camera.lookAt(s.target);
  }
  go(s: Shot, seconds: number) {
    if (seconds <= 0) { this.stop(); this.put(s); return; }
    this.from = this.now(); this.to = { ...s, target: s.target.clone() };
    this.to.az = this.from.az + Math.atan2(Math.sin(s.az - this.from.az), Math.cos(s.az - this.from.az));
    this.t = 0; this.dur = seconds;
  }
  stop() { this.from = this.to = null; }
  get goal(): Shot { return this.to ?? this.now(); }
  get moving() { return !!this.to; }
  step(dt: number) {
    if (!this.from || !this.to) return;
    this.t = Math.min(1, this.t + dt / this.dur);
    const k = ease(this.t), a = this.from, b = this.to;
    this.put({
      target: a.target.clone().lerp(b.target, k), az: MathUtils.lerp(a.az, b.az, k), el: MathUtils.lerp(a.el, b.el, k),
      dist: Math.exp(MathUtils.lerp(Math.log(a.dist), Math.log(b.dist), k)),
    });
    if (this.t >= 1) this.stop();
  }
}

export const direction = (az: number, el: number) => new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

/** kx, ky: half width and height of the free area, one unit in front of the camera. Exact, no iteration. */
export function fitPoints(points: Vector3[], az: number, el: number, kx: number, ky: number): Shot {
  const back = direction(az, el), right = new Vector3(Math.cos(az), 0, -Math.sin(az)), up = back.clone().cross(right);
  const m = [-Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of points) {
    const x = p.dot(right), y = p.dot(up), z = p.dot(back);
    m[0] = Math.max(m[0], x / kx + z); m[1] = Math.max(m[1], -x / kx + z);
    m[2] = Math.max(m[2], y / ky + z); m[3] = Math.max(m[3], -y / ky + z);
  }
  // Depth of the camera along `back`, then put the target at the depth of the middle of the points.
  const depth = Math.max((m[0] + m[1]) / 2, (m[2] + m[3]) / 2);
  const cx = kx * (m[0] - m[1]) / 2, cy = ky * (m[2] - m[3]) / 2;
  const mid = points.reduce((s, p) => s + p.dot(back), 0) / Math.max(1, points.length);
  return { target: right.multiplyScalar(cx).addScaledVector(up, cy).addScaledVector(back, mid), az, el, dist: Math.max(.8, depth - mid) };
}

/** Flat designs are seen from above, tall ones from the usual low angle (`low`, radians). */
export function elevation(min: Vector3, max: Vector3, low: number): number {
  const slim = (max.y - min.y) / Math.max(.5, max.x - min.x, max.z - min.z);
  return MathUtils.lerp(MathUtils.degToRad(60), low, MathUtils.smoothstep(slim, 0, .85));
}
