// The playroom: warm floor and rug, quiet out-of-focus walls, window daylight, and soft contact shadows.
import {
  AdditiveBlending, BackSide, BoxGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Group, HalfFloatType, LinearFilter, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, OrthographicCamera, PlaneGeometry, PMREMGenerator, Scene, ShaderMaterial, Shape, ShapeGeometry, SRGBColorSpace, Vector2, Vector3,
  WebGLRenderTarget, type Texture, type WebGLRenderer,
} from 'three';
import { boards, canvas2d, rng, wool } from './textures.ts';

export const ROOM = 10.5;   // half of the room's width
const TALL = 7;
export const SUN = new Vector3(-.62, 1.15, .78).normalize();

/** Image-based daylight: a warm room with big bright windows, painted as plain boxes. */
export function daylight(renderer: WebGLRenderer) {
  const s = new Scene();
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, power: number, side: typeof BackSide | typeof DoubleSide = DoubleSide) => {
    const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side }));
    m.position.set(x, y, z); s.add(m);
  };
  box(20, 9, 20, 0, 3.4, 0, '#efe6da', .62, BackSide);
  box(19.8, .1, 19.8, 0, -1, 0, '#dcbd97', 1.05);
  box(19.8, .1, 19.8, 0, 7.7, 0, '#ffffff', 1.25);
  box(.1, 5, 6, -9.8, 3.4, 4, '#f3f8ff', 9);
  box(.1, 5, 4, -9.8, 3.4, -4.5, '#f3f8ff', 6);
  box(6, 4.6, .1, 3.5, 3.4, 9.8, '#fff6e8', 5);
  box(4, 3, .1, 6, 3.4, -9.8, '#fff3e2', 1.6);
  box(.1, 4, 5, 9.8, 3, 2, '#ffeeda', 1.8);
  const pm = new PMREMGenerator(renderer), rt = pm.fromScene(s, .035, .1, 60);
  pm.dispose();
  s.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); o.material.dispose(); } });
  return rt;
}

export function sun(size: number, reach: number) {
  const l = new DirectionalLight('#ffedd2', 3.3);
  l.castShadow = true;
  l.shadow.mapSize.set(size, size);
  const c = l.shadow.camera;
  c.left = c.bottom = -reach; c.right = c.top = reach; c.near = 1; c.far = 20;
  l.shadow.radius = 4.5; l.shadow.normalBias = .012; l.shadow.bias = -.0004;
  l.position.copy(SUN).multiplyScalar(10);
  return l;
}

/** A wall painted small and shown large, so it is softly out of focus like a photo background. */
function wall(kind: 'window' | 'shelf' | 'art' | 'plain'): CanvasTexture {
  const W = 512, H = 176, { c, g } = canvas2d(W, H), rand = rng(kind.length * 13);
  const px = W / (ROOM * 2);              // pixels per unit
  const y = (u: number) => H - u * px * H / (TALL * px);
  const base = g.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#f2cfae'); base.addColorStop(.75, '#edc39d'); base.addColorStop(1, '#d9a57c');
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  const side = g.createLinearGradient(0, 0, W, 0);
  side.addColorStop(0, 'rgba(120,84,52,.20)'); side.addColorStop(.16, 'rgba(120,84,52,0)'); side.addColorStop(.84, 'rgba(120,84,52,0)'); side.addColorStop(1, 'rgba(120,84,52,.20)');
  g.fillStyle = side; g.fillRect(0, 0, W, H);
  const rect = (x: number, y0: number, w: number, h: number, color: string) => { g.fillStyle = color; g.fillRect(W / 2 + x * px, y(y0 + h), w * px, y(y0) - y(y0 + h)); };
  if (kind === 'window') {
    for (const x of [-5.4, 1.8]) {
      rect(x - .22, .9, 4.04, 4.7, '#fbf4ea');
      const sky = g.createLinearGradient(0, y(5.4), 0, y(1.1));
      sky.addColorStop(0, '#eef8ff'); sky.addColorStop(.5, '#fffdf4'); sky.addColorStop(1, '#dfeec9');
      g.fillStyle = sky; g.fillRect(W / 2 + x * px, y(5.4), 3.6 * px, y(1.1) - y(5.4));
      for (let i = 0; i < 26; i++) { g.fillStyle = `hsla(${84 + rand() * 40} 42% ${66 + rand() * 18}% / .35)`; g.beginPath(); g.arc(W / 2 + (x + rand() * 3.6) * px, y(1.2 + rand() * 1.5), (4 + rand() * 9), 0, 7); g.fill(); }
      rect(x + 1.74, 1.1, .12, 4.3, '#fbf4ea'); rect(x, 3.2, 3.6, .1, '#fbf4ea');
      rect(x - .45, .8, 4.5, .16, '#fffaf2');
    }
  }
  if (kind === 'shelf') {
    // A low cabinet, two shelves, soft books and toys.
    rect(-6.6, .15, 6.2, 1.55, '#fbf1e3');
    for (let i = 0; i < 4; i++) rect(-6.5 + i * 1.53, .28, 1.4, 1.28, i % 2 ? '#f2b39a' : '#f6e4cb');
    for (const [x, h, w] of [[-6.3, 3.1, 3.6], [-6.3, 4.4, 3.6], [2.6, 3.4, 4.2]]) {
      rect(x, h, w, .12, '#fffaf1'); rect(x, h - .1, w, .1, 'rgba(120,84,52,.18)');
      let at = x + .2;
      while (at < x + w - .5) {
        const bw = .1 + rand() * .16, bh = .45 + rand() * .35;
        if (rand() > .24) rect(at, h + .12, bw, bh, ['#e98a6b', '#f3c16a', '#7fb8b0', '#f6ead6', '#d7836a', '#8fb0cc'][Math.floor(rand() * 6)]);
        at += bw + (rand() > .85 ? .4 : .02);
      }
    }
    g.fillStyle = '#f0a37f'; g.beginPath(); g.arc(W / 2 - 1.5 * px, y(2.05), 8, 0, 7); g.fill();
    g.fillStyle = '#86b48d'; for (let i = 0; i < 12; i++) { g.beginPath(); g.ellipse(W / 2 + (7.9 + (rand() - .5) * 1.3) * px, y(1.6 + rand() * 1.9), 4, 10, rand() * 3, 0, 7); g.fill(); }
    rect(7.5, .15, .8, .95, '#e2a27c');
  }
  if (kind === 'art') {
    for (const [x, w, h, a, b] of [[-5, 1.7, 2.1, '#f5cf8b', '#e88c66'], [-2.6, 1.4, 1.7, '#bcd8cf', '#6fa79d'], [3, 2.3, 1.7, '#f4b79d', '#fbe6c4']] as const) {
      rect(x, 2.7, w, h, '#fffaf2'); rect(x + .16, 2.86, w - .32, h - .32, a);
      g.fillStyle = b; g.beginPath(); g.arc(W / 2 + (x + w / 2) * px, y(2.7 + h * .45), w * .24 * px, 0, 7); g.fill();
    }
  }
  rect(-ROOM, 0, ROOM * 2, .34, '#fdf5ea'); rect(-ROOM, .34, ROOM * 2, .05, 'rgba(120,84,52,.22)');
  // Defocus: shrink, then let the GPU enlarge it.
  const small = canvas2d(W / 2, H / 2); small.g.imageSmoothingQuality = 'high'; small.g.drawImage(c, 0, 0, W / 2, H / 2);
  g.globalAlpha = .5;
  for (const [dx, dy] of [[-1.5, 0], [1.5, 0], [0, -1.2], [0, 1.2]]) g.drawImage(small.c, dx, dy, W, H);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.minFilter = LinearFilter; t.generateMipmaps = false;
  return t;
}

function rugShape(w: number, d: number, r: number) {
  const s = new Shape();
  s.moveTo(-w + r, -d); s.lineTo(w - r, -d); s.absarc(w - r, -d + r, r, -Math.PI / 2, 0, false);
  s.lineTo(w, d - r); s.absarc(w - r, d - r, r, 0, Math.PI / 2, false);
  s.lineTo(-w + r, d); s.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-w, -d + r); s.absarc(-w + r, -d + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** Soft patches of window light and a soft rug border shadow, drawn as gradients. */
function sunPatch(): CanvasTexture {
  const S = 128, { c, g } = canvas2d(S, S);
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  for (const [x, y] of [[14, 14], [66, 14], [14, 66], [66, 66]]) for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(255,214,150,.085)'; const k = i * .9; g.fillRect(x + k - 4, y + k - 4, 56 - 2 * k, 56 - 2 * k); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}
function edgeShadow(): CanvasTexture {
  const S = 128, { c, g } = canvas2d(S, S);
  for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(70,40,18,.055)'; g.fillRect(i, i, S - 2 * i, S - 2 * i); }
  return new CanvasTexture(c);
}

export function buildRoom(): Group {
  const room = new Group(), wood = boards(), rug = wool();
  wood.repeat.set(1 / 4, 1 / 4);
  const floorGeo = new PlaneGeometry(44, 44); const uv = floorGeo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 44, uv.getY(i) * 44);
  const floor = new Mesh(floorGeo, new MeshStandardMaterial({ map: wood, roughness: .46, envMapIntensity: .8 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.022; floor.receiveShadow = true;
  room.add(floor);

  const under = new Mesh(new PlaneGeometry(10.9, 9.9), new MeshBasicMaterial({ map: edgeShadow(), transparent: true, depthWrite: false }));
  under.rotation.x = -Math.PI / 2; under.position.set(.05, -.018, -.04); under.renderOrder = 1; room.add(under);

  const wool1 = new MeshStandardMaterial({ map: rug.map, normalMap: rug.normal, normalScale: new Vector2(.9, .9), roughness: 1, envMapIntensity: .85 });
  const mat = new Mesh(new ShapeGeometry(rugShape(5.1, 4.6, .35), 10), wool1);
  mat.rotation.x = -Math.PI / 2; mat.position.y = -.002; mat.receiveShadow = true; room.add(mat);
  const band = rugShape(5.1, 4.6, .35); band.holes.push(rugShape(4.86, 4.36, .24));
  const trim = new Mesh(new ShapeGeometry(band, 10), new MeshStandardMaterial({ map: rug.map, normalMap: rug.normal, color: '#e59a72', roughness: 1 }));
  trim.rotation.x = -Math.PI / 2; trim.position.y = -.0005; trim.receiveShadow = true; room.add(trim);

  const patch = new Mesh(new PlaneGeometry(3.4, 4.2), new MeshBasicMaterial({ map: sunPatch(), blending: AdditiveBlending, transparent: true, depthWrite: false, opacity: .2 }));
  patch.rotation.set(-Math.PI / 2, 0, .38); patch.position.set(-5.3, .004, -3.4); patch.renderOrder = 3; room.add(patch);
  const patch2 = patch.clone(); patch2.position.set(5.9, .004, -5.6); room.add(patch2);

  const kinds = ['shelf', 'plain', 'art', 'window'] as const; // -z, +x, +z, -x
  kinds.forEach((k, i) => {
    const m = new Mesh(new PlaneGeometry(ROOM * 2, TALL), new MeshBasicMaterial({ map: wall(k), color: new Color(1.3, 1.22, 1.14) }));
    const a = -i * Math.PI / 2;
    m.position.set(-Math.sin(a) * ROOM, TALL / 2 - .022, -Math.cos(a) * ROOM); m.rotation.y = a;
    room.add(m);
  });
  const top = new Mesh(new PlaneGeometry(ROOM * 2, ROOM * 2), new MeshBasicMaterial({ color: '#fbe6d0' }));
  top.rotation.x = Math.PI / 2; top.position.y = TALL - .022; room.add(top);
  return room;
}

const COVER_VERT = `varying float vY;
void main() {
  vec4 p = vec4(position, 1.);
  #ifdef USE_INSTANCING
  p = instanceMatrix * p;
  #endif
  p = modelMatrix * p; vY = p.y; gl_Position = projectionMatrix * viewMatrix * p;
}`;

/** Grounds everything: looks up from the floor, keeps what is close, blurs it, and darkens the floor. */
export class ContactShadow {
  readonly plane: Mesh;
  private a: WebGLRenderTarget; private b: WebGLRenderTarget;
  private cam: OrthographicCamera;
  private cover = new ShaderMaterial({
    vertexShader: COVER_VERT, side: DoubleSide,
    fragmentShader: `varying float vY; void main() { gl_FragColor = vec4(exp(-max(vY, 0.) * 16.), exp(-max(vY, 0.) * .55), 0., 1.); }`,
  });
  private blur = new ShaderMaterial({
    uniforms: { map: { value: null as Texture | null }, step: { value: new Vector2() } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform vec2 step;
void main() { vec2 s = vec2(0.); float w = 0.;
  for (int i = -7; i <= 7; i++) { float f = float(i), k = exp(-f * f / 18.); w += k;
    s.r += texture2D(map, vUv + step * f).r * k; s.g += texture2D(map, vUv + step * f * 3.6).g * k; }
  gl_FragColor = vec4(s / w, 0., 1.); }`,
  });
  private quad = new Mesh(new PlaneGeometry(2, 2), this.blur);
  private qs = new Scene();

  constructor(private span: number, size: number, strength = 1) {
    const o = { type: HalfFloatType, depthBuffer: true, generateMipmaps: false };
    this.a = new WebGLRenderTarget(size, size, o); this.b = new WebGLRenderTarget(size, size, { ...o, depthBuffer: false });
    this.cam = new OrthographicCamera(-span / 2, span / 2, span / 2, -span / 2, 0, 5);
    this.cam.up.set(0, 0, 1); this.cam.position.set(0, -.04, 0); this.cam.lookAt(0, 1, 0);
    this.quad.frustumCulled = false; this.qs.add(this.quad);
    this.plane = new Mesh(new PlaneGeometry(span, span), new ShaderMaterial({
      uniforms: { map: { value: this.a.texture }, k: { value: strength } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform float k;
void main() { vec4 s = texture2D(map, vec2(vUv.x, 1. - vUv.y)); float d = 1. - (1. - s.r * .8) * (1. - s.g * .6);
  gl_FragColor = vec4(vec3(.10, .065, .045) , clamp(d * k, 0., .94)); }`,
    }));
    this.plane.rotation.x = -Math.PI / 2; this.plane.position.y = .002; this.plane.renderOrder = 2;
  }
  render(r: WebGLRenderer, scene: Scene, only: Group) {
    const hidden = scene.children.filter((o) => o !== only && o.visible);
    for (const o of hidden) o.visible = false;
    const { background, environment } = scene, old = r.getRenderTarget(), color = r.getClearColor(new Color()), alpha = r.getClearAlpha(), auto = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate;
    scene.background = null; scene.environment = null; scene.overrideMaterial = this.cover;
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    r.setClearColor(0, 0);
    r.setRenderTarget(this.a); r.clear(); r.render(scene, this.cam);
    scene.overrideMaterial = null; scene.background = background; scene.environment = environment;
    for (const o of hidden) o.visible = true;
    const px = .012 / this.span * 1.4;
    this.blur.uniforms.map.value = this.a.texture; this.blur.uniforms.step.value.set(px, 0);
    r.setRenderTarget(this.b); r.render(this.qs, this.cam);
    this.blur.uniforms.map.value = this.b.texture; this.blur.uniforms.step.value.set(0, px);
    r.setRenderTarget(this.a); r.render(this.qs, this.cam);
    r.setRenderTarget(old); r.setClearColor(color, alpha); r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = need;
  }
  dispose() {
    this.a.dispose(); this.b.dispose(); this.cover.dispose(); this.blur.dispose(); this.quad.geometry.dispose();
    this.plane.geometry.dispose(); (this.plane.material as ShaderMaterial).dispose();
  }
}
