// The 3D stage: 24 physical tiles in a sunny playroom. See types.ts for the contract.
import { ACESFilmicToneMapping, MathUtils, PCFShadowMap, PerspectiveCamera, Quaternion, Scene, TOUCH, Vector3, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { analyze } from '../geom/analyze.ts';
import { BIG_SET, SHAPES, type Analysis, type Build, type Shape } from '../geom/types.ts';
import { direction, elevation, Rig, type Shot } from './camera.ts';
import { SeamFlash, TileGlow } from './glow.ts';
import { bakeLight, castRay, HALF_X, nearestTurn, panelPose, plate, type Plate, type Pose } from './pose.ts';
import { buildRoom, ContactShadow, daylight, sun, SUN } from './room.ts';
import { rng } from './textures.ts';
import { Thumbnailer } from './thumbs.ts';
import { disposeLibrary, paint, THICK, tileMaterials, TileSet } from './tiles.ts';
import type { Stage, StageOptions, ThemeId } from './types.ts';

type Move = (t: number) => boolean; // t in seconds since the move began; true when it has landed
interface Tile {
  shape: Shape; n: number; pos: Vector3; quat: Quaternion; vel: Vector3; scale: number;
  move: Move | null; t: number; rest: Pose;            // rest: where it belongs right now
  ao: Float32Array; aoTo: Float32Array; glow: number; glowTo: number;
}
interface Layout { build: Build; poses: Pose[]; shift: Vector3; min: Vector3; max: Vector3; az: number; owner: (Tile | null)[]; away: boolean; stack: Map<Tile, Pose>; joints: Analysis['joints'] | null }

const FLIGHT = 1.34;      // seconds until the click
const SETTLE = .26;       // the tiny bounce after it
const smooth = (a: number, b: number, t: number) => { const k = MathUtils.clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const spring = (t: number) => t >= 1 ? 1 : (1 - Math.exp(-7 * t) * (Math.cos(6.2 * t) + 7 / 6.2 * Math.sin(6.2 * t))) / 1.00135;

export function createStage(canvas: HTMLCanvasElement, options: StageOptions): Stage {
  let gl: WebGLRenderer;
  try { gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch { throw new Error('This device cannot show 3D: WebGL is not available.'); }
  let theme: ThemeId = options.theme, reduced = options.reducedMotion;
  gl.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1.1;
  gl.shadowMap.enabled = true; gl.shadowMap.type = PCFShadowMap; gl.shadowMap.autoUpdate = false;
  const sharp = Math.min(2, window.devicePixelRatio || 1); // still pictures are always this sharp
  let quick = sharp, ratio = sharp;                          // moving pictures may be softer on slow devices
  const useRatio = (r: number) => { if (r !== ratio) { ratio = r; gl.setPixelRatio(r); dirty = true; } };

  const scene = new Scene();
  scene.background = null; gl.setClearColor('#f2cfae', 1);
  let env = daylight(gl);
  scene.environment = env.texture; scene.environmentIntensity = .52;
  const mats = tileMaterials(); paint(mats, theme);
  const set = new TileSet(mats), key = sun(2048, 4.6), room = buildRoom();
  const contact = new ContactShadow(11, 512);
  const ghost = new TileGlow(true), newest = new TileGlow(false), seams = new SeamFlash();
  scene.add(room, contact.plane, key, key.target, set, ghost, newest, seams);

  const camera = new PerspectiveCamera(36, 1, .08, 80);
  camera.position.set(3, 2, 6);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: .085, enablePan: false, rotateSpeed: .8, zoomSpeed: .9, minPolarAngle: .12, maxPolarAngle: Math.PI / 2 - .035 });
  controls.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_ROTATE };
  const rig = new Rig(camera, controls);

  const tiles: Tile[] = SHAPES.flatMap((shape) => Array.from({ length: BIG_SET[shape] }, (_, n) => ({
    shape, n, pos: new Vector3(), quat: new Quaternion(), vel: new Vector3(), scale: 1, move: null, t: 0,
    rest: { pos: new Vector3(), quat: new Quaternion() }, ao: new Float32Array(8).fill(1), aoTo: new Float32Array(8).fill(1), glow: 0, glowTo: 0,
  })));

  let layout: Layout | null = null, mode: 'show' | 'guide' = 'show', placed = 0;
  let pending: (() => void) | null = null;
  let raf = 0, last = 0, dirty = true, tilesDirty = true, aoLive = true, dead = false, lost = false, started = false;
  let dragging = false, touched = false, userView = false, drift = 0;
  let flashT = -1, ghostT = -1, newestLevel = 0, newestTo = 0;
  const effects = { snapAt: null as null | (() => void) };

  // ---------- layout ----------

  /** Neat piles beside the build: squares, triangles and long tiles. The next tile to use is always on top. */
  function pile(l: Layout, order: Tile[], away = 0) {
    const { min, max, az } = l, f = rig.free, tall = f.w / f.h < 1.05;
    // The world axis that faces the camera most, so the piles line up with the room.
    const q = Math.round(az / (Math.PI / 2)) * Math.PI / 2, lean = Math.atan2(Math.sin(az - q), Math.cos(az - q));
    const fx = Math.round(Math.sin(q)), fz = Math.round(Math.cos(q)), rx = fz, rz = -fx; // front and right
    const along = (x: number, z: number, v: Vector3) => v.x * x + v.z * z;
    const front = Math.max(along(fx, fz, min), along(fx, fz, max)), half = Math.max(along(rx, rz, min), along(rx, rz, max));
    const s = lean < -.02 ? -1 : 1, wide = half * 2;
    const groups: Tile[][] = [[], [], []];
    for (const t of order) groups[t.shape === 'triangle' ? 1 : HALF_X[t.shape] === 1 ? 2 : 0].push(t);
    const spots: [number, number][] = [];
    if (tall && wide < 3.4) { // two short rows in front
      const c = (front + 1.45) * Math.tan(MathUtils.clamp(lean, -.8, .8)) * .85; // straight below the build on screen
      const w = front + (groups[2].length ? 1.98 : .98), k = groups[0].length && groups[1].length ? .56 : 0;
      spots.push([c - k, w], [c + k, w], [c, front + .92]);
    } else if (tall) { const c = (front + 1.05) * Math.tan(MathUtils.clamp(lean, -.8, .8)) * .6; spots.push([c - 1.66, front + 1.05], [c + 1.66, front + 1.05], [c, front + 1.05]); }
    else { const u = s * (half + 1.42); spots.push([u - .56, front - .02], [u + .56, front - .02], [u, front - 1.12]); }
    if (away) { // out of the picture: off to the side of the camera
      const u = s * away * Math.cos(lean), w = -s * away * Math.sin(lean);
      spots.splice(0, 3, [u - .56, w + .5], [u + .56, w + .5], [u, w - .6]);
    }
    const turnQ = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(fx, fz)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2));
    const rand = rng(17);
    l.stack.clear();
    groups.forEach((g, k) => g.forEach((t, i) => {
      const [u, w] = spots[k], tw = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (rand() - .5) * .035);
      l.stack.set(t, {
        pos: new Vector3(rx * u + fx * w + (rand() - .5) * .012, THICK * (i + .52), rz * u + fz * w + (rand() - .5) * .012),
        quat: tw.multiply(turnQ),
      });
    }));
  }

  /** Decides which physical tile becomes which panel: nearest first, per shape. */
  function lay(build: Build): Layout {
    const raw = build.panels.map(panelPose), min = new Vector3(Infinity, Infinity, Infinity), max = min.clone().negate(), v = new Vector3();
    for (const p of build.panels) for (const c of p.v) { v.set(...c); min.min(v); max.max(v); }
    const shift = new Vector3(-(min.x + max.x) / 2, 0, -(min.z + max.z) / 2);
    min.add(shift); max.add(shift);
    for (const p of raw) p.pos.add(shift);
    const owner: (Tile | null)[] = raw.map(() => null), used = new Set<Tile>();
    for (const s of SHAPES) {
      const free = tiles.filter((t) => t.shape === s), pairs: [number, Tile, number][] = [];
      build.panels.forEach((p, i) => { if (p.shape === s) for (const t of free) pairs.push([t.pos.distanceToSquared(raw[i].pos), t, i]); });
      pairs.sort((a, b) => a[0] - b[0]);
      for (const [, t, i] of pairs) if (!owner[i] && !used.has(t)) { owner[i] = t; used.add(t); }
    }
    const l: Layout = { build, poses: raw, shift, min, max, az: MathUtils.degToRad(build.view ?? 30), owner, away: false, stack: new Map(), joints: null };
    const spare = tiles.filter((t) => !used.has(t)).sort((a, b) => a.pos.y - b.pos.y);
    const queue = owner.filter((t) => t !== null).reverse();
    pile(l, [...spare, ...queue]);
    // Explore: only the spare tiles are on the floor, so they pile up from the floor.
    return l;
  }
  /** Explore: the spare tiles lie beside the build if there is room for all of them, otherwise just outside the picture. */
  function spareOnly(l: Layout) {
    const used = new Set(l.owner), spare = tiles.filter((t) => !used.has(t)).sort((a, b) => a.pos.y - b.pos.y);
    pile(l, spare); l.away = false;
    const e = tilt(l), tight = rig.fit(cloud(l, false), l.az, e, .88), all = rig.fit(cloud(l, true), l.az, e, .93);
    if (!l.stack.size || all.dist <= tight.dist * 1.2) return;
    l.away = true;
    const reach = Math.hypot(l.max.x, l.max.z) + 1.5, edge = Math.tan(MathUtils.degToRad(camera.fov) / 2) / rig.h * (rig.w + Math.abs(rig.free.x * 2 - rig.w));
    pile(l, spare, Math.max(reach, edge * (tight.dist + 1.2) + 1.9));
  }

  /** Sets where every tile belongs, and the daylight each one will get there. */
  function settle(l: Layout, count: number) {
    const at = new Map<Tile, Pose>(l.stack);
    l.owner.forEach((t, i) => { if (t && i < count) at.set(t, l.poses[i]); });
    for (const t of tiles) { const p = at.get(t) ?? { pos: t.pos, quat: t.quat }; t.rest = { pos: p.pos.clone(), quat: nearestTurn(t.shape, p.quat, t.quat) }; }
    bakeLight(tiles.map((t) => plate(t.shape, t.rest)), tiles.map((t) => t.aoTo));
    aoLive = true;
  }

  // ---------- moves ----------

  function rest(t: Tile) { t.move = null; t.pos.copy(t.rest.pos); t.quat.copy(t.rest.quat); t.vel.set(0, 0, 0); t.scale = 1; }

  /** An arc from the current pose (and speed) to the rest pose. */
  function fly(t: Tile, delay: number, dur: number, lift: number) {
    const p0 = t.pos.clone(), q0 = t.quat.clone(), v0 = t.vel.clone().clampLength(0, 6), p1 = t.rest.pos.clone(), q1 = t.rest.quat.clone();
    const far = p0.distanceTo(p1), turned = q0.angleTo(q1);
    if (far < .004 && turned < .01 && v0.length() < .01) { rest(t); return 0; }
    const arc = Math.min(1.1, lift + far * .24), s0 = t.scale;
    t.t = 0;
    t.move = (now) => {
      const k = MathUtils.clamp((now - delay) / dur, 0, 1), e = spring(k), coast = Math.min(now, dur) * Math.pow(1 - Math.min(1, now / dur), 3);
      t.pos.copy(p0).lerp(p1, e).addScaledVector(v0, coast);
      t.pos.y = Math.max(THICK / 2, t.pos.y + arc * Math.sin(Math.PI * Math.min(1, k * 1.02)) * (1 - k * .35));
      t.quat.copy(q0).slerp(q1, Math.min(1, smooth(0, .82, k)));
      t.scale = MathUtils.lerp(s0, 1, k);
      return k >= 1;
    };
    return delay + dur;
  }

  function rearrange(total: number) {
    const order = [...tiles].sort((a, b) => a.rest.pos.y - b.rest.pos.y || a.rest.pos.x - b.rest.pos.x), dur = total * .66;
    order.forEach((t, i) => fly(t, (total - dur) * i / (order.length - 1), dur, .16));
  }

  /** The hero move: out of the pile, a look at the camera, then home with a click. */
  function heroFlight(t: Tile, i: number, l: Layout, lead: number) {
    const shot = rig.goal, back = direction(shot.az, shot.el), cam = shot.target.clone().addScaledVector(back, shot.dist);
    const p0 = t.pos.clone(), q0 = t.quat.clone(), home = l.stack.get(t)!, p1 = l.poses[i].pos.clone();
    const show = shot.target.clone().addScaledVector(back, shot.dist * .3).lerp(p1, .22).lerp(home.pos.clone().setY(shot.target.y), .12);
    show.y = Math.max(.62, show.y - shot.dist * .05);
    const look = new Quaternion().setFromRotationMatrix(new PerspectiveCamera().matrix.lookAt(cam, show, new Vector3(0, 1, 0)));
    const qs = nearestTurn(t.shape, look.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, .6, 0).normalize(), -.2)), home.quat);
    const q1 = nearestTurn(t.shape, l.poses[i].quat, qs);
    t.rest = { pos: p1.clone(), quat: q1.clone() };
    // Comes in from outside: along the face normal that points away from the build, a little from above.
    const n = new Vector3(0, 0, 1).applyQuaternion(q1), mid = new Vector3(0, (l.min.y + l.max.y) * .35, 0);
    if (n.dot(p1.clone().sub(mid)) < 0) n.negate();
    const pre = p1.clone().addScaledVector(n, .26).add(new Vector3(0, .1, 0));
    pre.y = Math.max(pre.y, p1.y);
    let clicked = false;
    t.t = 0;
    t.move = (now) => {
      const s = now - lead;
      if (s < 0) { // back to the pile first (replay)
        const k = smooth(0, lead, now); t.pos.copy(p0).lerp(home.pos, k); t.pos.y += Math.sin(Math.PI * k) * .4; t.quat.copy(q0).slerp(home.quat, k); return false;
      }
      const a = lead ? home.pos : p0, qa = lead ? home.quat : q0;
      const up = smooth(0, .42, s), go = smooth(.62, 1.14, s), inn = Math.pow(MathUtils.clamp((s - 1.12) / (FLIGHT - 1.12), 0, 1), 2);
      t.pos.copy(a).lerp(show, up);
      t.pos.y += Math.sin(Math.PI * up) * .22 + Math.sin(s * 5) * .008 * up * (1 - go);
      t.pos.lerp(pre, go); t.pos.y += Math.sin(Math.PI * go) * .16; t.pos.lerp(p1, inn);
      t.quat.copy(qa).slerp(qs, up); t.quat.slerp(q1, smooth(.6, 1.12, s));
      if (s >= FLIGHT) {
        if (!clicked) { clicked = true; effects.snapAt?.(); }
        const b = s - FLIGHT; // the magnet lets it ring for an instant
        t.pos.addScaledVector(n, .022 * Math.exp(-b * 16) * Math.abs(Math.sin(b * 26)));
      }
      return s >= FLIGHT + SETTLE;
    };
  }

  // ---------- camera ----------

  const cloud = (l: Layout, withPiles: boolean) => {
    const pts = l.build.panels.flatMap((p) => p.v.map((c) => new Vector3(...c).add(l.shift)));
    if (!withPiles) return pts;
    // In a tall picture each pile corner also counts mirrored, so the build stays in the middle.
    const mirror = aspect() === 'tall' || mode === 'show';
    const right = new Vector3(Math.cos(l.az), 0, -Math.sin(l.az));
    for (const [t, p] of l.stack) for (const x of [-1, 1]) for (const y of [-.5, .5]) {
      const c = new Vector3(x * HALF_X[t.shape], y, 0).applyQuaternion(p.quat).add(p.pos);
      pts.push(c); if (mirror) pts.push(c.clone().addScaledVector(right, -2 * c.dot(right)));
    }
    return pts;
  };
  const tilt = (l: Layout) => elevation(l.min, l.max, MathUtils.degToRad(mode === 'guide' ? 21 : 16));
  function frame(l: Layout, az = l.az, el = tilt(l)): Shot {
    const near = mode === 'guide' || (!l.away && l.stack.size > 0);
    const shot = rig.fit(cloud(l, near), az, el, near ? .93 : .88);
    controls.minDistance = Math.max(1, shot.dist * .35); controls.maxDistance = Math.min(17, shot.dist * 1.5);
    return shot;
  }
  function aim(shot: Shot, seconds: number) {
    controls.minDistance = Math.min(controls.minDistance, shot.dist * .9);
    rig.go(shot, reduced ? 0 : seconds);
  }
  /** Share of the tile that this camera direction sees, 0 to 1, weighted by how much it faces the camera. */
  function seen(p: Plate, others: Plate[], shot: Shot) {
    const cam = shot.target.clone().addScaledVector(direction(shot.az, shot.el), shot.dist), d = new Vector3(), at = new Vector3();
    let open = 0, n = 0;
    for (const x of [-.7, 0, .7]) for (const y of [-.32, .02, .32]) {
      if (p.shape === 'triangle' && y > 0 && x) continue;
      at.copy(p.o).addScaledVector(p.x, x * HALF_X[p.shape] * (y > 0 && p.shape === 'trapezoid' ? .6 : 1)).addScaledVector(p.y, y);
      d.copy(cam).sub(at); const far = d.length(); d.divideScalar(far); n++;
      if (castRay(at.x + d.x * .01, at.y + d.y * .01, at.z + d.z * .01, d.x, d.y, d.z, others, -1) > far) open++;
    }
    const face = Math.abs(d.copy(cam).sub(p.o).normalize().dot(p.z));
    return open / n * Math.min(1, .25 + face * 1.5);
  }
  /** Turns only as far as needed so the new tile's place is visible. */
  function reveal(l: Layout, i: number, cut = false) {
    if (dragging) return;
    const p = plate(l.build.panels[i].shape, l.poses[i]);
    const others = l.poses.slice(0, i).map((q, k) => plate(l.build.panels[k].shape, q)), base = rig.goal;
    let best = base, top = seen(p, others, base);
    if (top < .78) {
      for (const el of [base.el, .36, .6, .85]) for (let k = 1; k <= 9; k++) for (const s of [-1, 1]) {
        const turn = s * k * Math.PI / 9, shot = { ...base, az: base.az + turn, el };
        const score = Math.min(.92, seen(p, others, shot)) - Math.abs(turn) * .07 - Math.abs(el - base.el) * .1;
        if (score > top + .04) { top = score; best = shot; }
      }
    }
    const kept = userView ? base.dist : 0;
    if (best !== base) { const f = frame(l, best.az, best.el); aim(kept ? { ...f, dist: MathUtils.clamp(kept, f.dist * .8, f.dist * 1.3) } : f, cut ? 0 : .85); userView = false; return; }
    // Out of the free area (zoomed in too far): step back.
    const c = l.poses[i].pos.clone().project(camera), fr = rig.free, px = (c.x + 1) / 2 * rig.w, py = (1 - c.y) / 2 * rig.h;
    if (Math.abs(px - fr.x) > fr.w * .47 || Math.abs(py - fr.y) > fr.h * .47) { aim(frame(l, base.az, base.el), .85); userView = false; }
  }

  // ---------- frame loop ----------

  function wake() { dirty = true; if (!raf && !dead && !lost && started) { raf = requestAnimationFrame(tick); } }
  let slow = 0, counted = 0;

  function draw() {
    if (tilesDirty) {
      for (const t of tiles) { set.place(t.shape, t.n, t.pos, t.quat, t.scale); set.light(t.shape, t.n, t.ao, t.glow); }
      set.commit(); gl.shadowMap.needsUpdate = true; contact.render(gl, scene, set); tilesDirty = false;
    }
    gl.render(scene, camera);
  }

  function tick(now: number) {
    raf = 0;
    if (dead || lost) return;
    const gapMs = last ? now - last : 16.7, dt = Math.min(.1, gapMs / 1000);
    let live = false;
    const moving = tiles.some((t) => t.move);
    if (moving) {
      live = tilesDirty = true;
      for (const t of tiles) {
        if (!t.move) continue;
        const x = t.pos.x, y = t.pos.y, z = t.pos.z; t.t += dt;
        const landed = t.move(t.t);
        if (landed) rest(t); else t.vel.set(t.pos.x - x, t.pos.y - y, t.pos.z - z).divideScalar(Math.max(.001, dt));
      }
      // Older tablets: trade a little sharpness for a smooth flight. (Longer gaps are the browser pausing us, not a slow GPU.)
      if (last && gapMs < 70) { counted++; slow += gapMs; if (counted >= 24) { if (slow / counted > 27) quick = Math.max(1.2, quick * .8); counted = slow = 0; } }
      useRatio(quick);
    } else counted = slow = 0;
    if (aoLive) {
      const k = 1 - Math.exp(-dt * (moving ? 5 : 9)); let gap = 0;
      for (const t of tiles) {
        for (let i = 0; i < 8; i++) { const d = t.aoTo[i] - t.ao[i]; gap = Math.max(gap, Math.abs(d)); t.ao[i] += reduced ? d : d * k; }
        const g = t.glowTo - t.glow; gap = Math.max(gap, Math.abs(g)); t.glow += reduced ? g : g * k;
      }
      if (gap < .004) { aoLive = false; for (const t of tiles) { t.ao.set(t.aoTo); t.glow = t.glowTo; } }
      live = tilesDirty = true;
    }
    if (ghostT >= 0) { ghostT += dt; ghost.level = Math.min(1, ghostT / .18) * (.78 + .22 * Math.sin(ghostT * 7)); live = true; }
    if (flashT >= 0) { flashT += dt; const f = flashT / .75; seams.level = f >= 1 ? 0 : Math.min(1, flashT / .05) * (1 - f) ** 1.6; if (f >= 1) flashT = -1; live = true; }
    if (Math.abs(newestLevel - newestTo) > .004) { newestLevel += (newestTo - newestLevel) * (reduced ? 1 : 1 - Math.exp(-dt * 8)); newest.level = newestLevel; live = true; } else if (newestLevel !== newestTo) newest.level = newestLevel = newestTo;

    if (rig.moving) { rig.step(dt); live = true; }
    else if (!touched && !reduced && mode === 'show' && !moving && layout && drift < 60) { // a slow sway until the first touch
      const a = .16 * Math.sin(drift * .22); drift += dt; const s = rig.now(); s.az += .16 * Math.sin(drift * .22) - a; rig.put(s); live = true;
    }
    if (controls.update(dt)) live = true;

    if (!live) useRatio(sharp);
    if (dirty || live) {
      draw();
      dirty = false;
    }
    if (pending && !tiles.some((t) => t.move)) { const p = pending; pending = null; p(); }
    if (live || dirty) { last = now; raf ||= requestAnimationFrame(tick); } else last = 0;
  }

  /** A newer call ends the older one: its promise resolves, and tiles continue from where they are. */
  function begin(): Promise<void> {
    const old = pending; pending = null; old?.();
    ghostT = -1; ghost.level = 0; effects.snapAt = null;
    return new Promise((r) => { pending = r; });
  }
  function mark(i: number | null) {
    for (const t of tiles) t.glowTo = 0;
    newestTo = 0; aoLive = true;
    if (i === null || !layout) return;
    const t = layout.owner[i]; if (!t) return;
    t.glowTo = .05; newestTo = .95;
    newest.at(t.shape, layout.poses[i]);
  }
  function jointsOf(l: Layout, i: number) {
    if (!l.joints) { try { l.joints = analyze(l.build.panels).joints; } catch { l.joints = []; } }
    return l.joints.filter((j) => (j.a === i && j.b < i) || (j.b === i && j.a < i));
  }
  function flash(l: Layout, i: number) { seams.aim(jointsOf(l, i), l.shift); flashT = 0; }
  function sunOver(l: Layout) {
    const c = new Vector3(0, Math.max(1, l.max.y * .5), 0);
    key.target.position.copy(c); key.position.copy(c).addScaledVector(SUN, 10); key.target.updateMatrixWorld();
  }
  function arrange(instant: boolean, seconds: number) {
    if (instant) for (const t of tiles) { rest(t); t.ao.set(t.aoTo); } else rearrange(seconds);
    tilesDirty = true;
  }

  // ---------- size, context, visibility ----------

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (w !== rig.w || h !== rig.h) { rig.w = w; rig.h = h; gl.setSize(w, h, false); rig.lens(); reframe(0); }
    if (!started) { started = true; if (layout) { rig.stop(); rig.put(frame(layout)); } }
    wake();
    // Draw right away: a resized canvas is blank until the next frame.
    if (!lost && layout) draw();
  }
  let shape = '';
  const aspect = () => rig.free.w / rig.free.h < 1.05 ? 'tall' : 'wide';
  function reframe(seconds: number) {
    if (!layout) return;
    const now = aspect(), was = layout.away;
    if (mode === 'show') spareOnly(layout); else if (now !== shape) restack(layout);
    if (now !== shape || layout.away || was) { shape = now; settle(layout, mode === 'show' ? Infinity : placed); arrange(seconds === 0 || reduced, .5); }
    if (!userView) aim(frame(layout), seconds);
  }
  const restack = (l: Layout) => { const used = new Set(l.owner), queue = l.owner.filter((t) => t !== null).reverse(); pile(l, [...tiles.filter((t) => !used.has(t)), ...queue]); };

  const watch = new ResizeObserver(resize); watch.observe(canvas);
  const onStart = () => { dragging = touched = userView = true; rig.stop(); wake(); };
  const onEnd = () => { dragging = false; wake(); };
  controls.addEventListener('start', onStart); controls.addEventListener('end', onEnd); controls.addEventListener('change', wake);
  const onLost = (e: Event) => { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; };
  const onBack = () => {
    lost = false; last = 0;
    env = daylight(gl); scene.environment = env.texture; thumbs.refresh(env.texture);
    tilesDirty = true; wake();
  };
  const onVisible = () => { last = 0; if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); };
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack);
  document.addEventListener('visibilitychange', onVisible);

  const thumbs = new Thumbnailer(gl, env.texture, () => dead || lost || document.hidden ? 'stop' : tiles.some((t) => t.move) || rig.moving || dragging ? 'busy' : 'free');

  function rebuild(build: Build) {
    layout = lay(build); shape = aspect(); sunOver(layout); return layout;
  }

  const stage: Stage = {
    show(build, opts) {
      const done = begin(), first = !layout, instant = opts?.instant || reduced || first;
      const same = layout?.build === build;
      mode = 'show'; placed = build.panels.length;
      const l = rebuild(build); spareOnly(l); settle(l, Infinity); mark(null);
      arrange(instant, 1.2);
      if (!same || !userView) { userView = false; aim(frame(l), instant ? 0 : 1.1); }
      drift = 0; resize(); wake();
      return done;
    },
    guide(build, count, opts) {
      count = MathUtils.clamp(Math.round(count), 0, build.panels.length);
      const same = mode === 'guide' && layout?.build === build;
      if (same && count === placed) { if (!pending) return Promise.resolve(); const old = pending; return new Promise((r) => { pending = () => { old(); r(); }; }); }
      const forward = same && count === placed + 1, done = begin(), instant = opts?.instant || reduced || !layout;
      const entering = !same;
      mode = 'guide';
      const l = same ? layout! : rebuild(build);
      if (!same) restack(l);
      placed = count;
      if (forward) {
        const i = count - 1, t = l.owner[i], landing = tiles.filter((x) => x.move);
        for (const x of tiles) x.glowTo = 0;
        newestTo = 0; settle(l, count);
        if (!t || instant) { arrange(true, 0); reveal(l, i); options.onSnap?.(); mark(i); flash(l, i); wake(); return done; }
        for (const x of landing) if (x !== t) fly(x, 0, .32, .04);
        reveal(l, i);
        launch(l, i, t, 0);
        wake(); return done;
      }
      settle(l, count); arrange(instant, entering ? 1.2 : .5); mark(count ? count - 1 : null);
      if (entering) { userView = false; aim(frame(l), instant ? 0 : 1); }
      resize(); if (count) reveal(l, count - 1, instant && entering); wake();
      return done;
    },
    replay() {
      const l = layout, i = placed - 1, t = l?.owner[i];
      if (!l || !t || mode !== 'guide' || i < 0) return Promise.resolve();
      const done = begin();
      for (const x of tiles) if (x.move && x !== t) rest(x);
      mark(null);
      if (reduced) { rest(t); options.onSnap?.(); mark(i); flash(l, i); wake(); return done; }
      reveal(l, i); launch(l, i, t, .4); wake();
      return done;
    },
    setTheme(next) { theme = next; paint(mats, next); thumbs.keepOnly(next); wake(); },
    setReducedMotion(on) { reduced = on; if (on) { for (const t of tiles) if (t.move) rest(t); if (ghostT >= 0) { effects.snapAt?.(); } rig.stop(); tilesDirty = true; } wake(); },
    setInsets(i) {
      const o = rig.insets; if (o.top === i.top && o.right === i.right && o.bottom === i.bottom && o.left === i.left) return;
      rig.insets = { ...i }; if (rig.w > 1) { rig.lens(); reframe(started && layout ? .5 : 0); } wake();
    },
    resetView() { if (!layout) return; userView = false; aim(frame(layout), .7); wake(); },
    thumbnail: (build) => thumbs.get(build, theme),
    dispose() {
      if (dead) return;
      dead = true; cancelAnimationFrame(raf); watch.disconnect(); controls.dispose(); pending?.(); pending = null;
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack); document.removeEventListener('visibilitychange', onVisible);
      thumbs.dispose(); set.dispose(); contact.dispose(); ghost.dispose(); newest.dispose(); seams.dispose(); env.dispose(); key.dispose();
      room.traverse((o) => { const m = o as { geometry?: { dispose(): void }; material?: { map?: { dispose(): void } | null; normalMap?: { dispose(): void } | null; dispose(): void } }; m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.normalMap?.dispose(); m.material?.dispose(); });
      for (const m of mats) m.dispose();
      disposeLibrary(); gl.dispose();
    },
  };
  function launch(l: Layout, i: number, t: Tile, lead: number) {
    ghost.at(t.shape, l.poses[i]); ghostT = 0; jointsOf(l, i);
    effects.snapAt = () => { effects.snapAt = null; ghostT = -1; ghost.level = 0; mark(i); flash(l, i); options.onSnap?.(); };
    heroFlight(t, i, l, lead);
  }
  resize();
  return stage;
}
