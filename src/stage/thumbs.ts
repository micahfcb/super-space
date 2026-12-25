// Pictures of finished designs, drawn by the same renderer in small idle slices.
import {
  Color, HalfFloatType, Mesh, NoBlending, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, ShadowMaterial, UnsignedByteType, Vector3,
  WebGLRenderTarget, type Texture, type WebGLRenderer,
} from 'three';
import { BIG_SET, type Build, type Shape } from '../geom/types.ts';
import { direction, elevation, fitPoints } from './camera.ts';
import { bakeLight, panelPose, plate } from './pose.ts';
import { ContactShadow, sun, SUN } from './room.ts';
import { paint, tileMaterials, TileSet, type TileMaterials } from './tiles.ts';
import type { ThemeId } from './types.ts';

const W = 640, H = 480;
interface Job { build: Build; theme: ThemeId; resolve: (url: string) => void }

export class Thumbnailer {
  private cache = new Map<string, Promise<string>>();
  private urls = new Map<string, string>();
  private queue: Job[] = [];
  private running = false; private dead = false;
  private kit: ReturnType<Thumbnailer['make']> | null = null;

  constructor(private gl: WebGLRenderer, private env: Texture, private state: () => 'free' | 'busy' | 'stop') {}

  get(build: Build, theme: ThemeId): Promise<string> {
    const key = `${build.id}|${theme}`;
    let p = this.cache.get(key);
    if (!p) { p = new Promise<string>((resolve) => { this.queue.push({ build, theme, resolve }); }); this.cache.set(key, p); void this.run(); }
    return p;
  }
  /** After a colour change: old pictures stay for a moment, so the page never shows a broken image. */
  keepOnly(theme: ThemeId) {
    const old = [...this.urls].filter(([k]) => !k.endsWith(`|${theme}`));
    setTimeout(() => { for (const [k, u] of old) { if (this.urls.get(k) !== u || this.theme === k.split('|')[1]) continue; URL.revokeObjectURL(u); this.urls.delete(k); this.cache.delete(k); } }, 15000);
    this.theme = theme;
  }
  private theme: ThemeId | null = null;
  refresh(env: Texture) { this.env = env; if (this.kit) this.kit.scene.environment = env; }

  private make() {
    const scene = new Scene(); scene.environment = this.env; scene.environmentIntensity = .56;
    const mats: TileMaterials = tileMaterials(), set = new TileSet(mats), key = sun(1024, 3.4), contact = new ContactShadow(9, 256, .8);
    const floor = new Mesh(new PlaneGeometry(14, 14), new ShadowMaterial({ color: '#4a2e18', opacity: .2 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    scene.add(set, key, key.target, contact.plane, floor);
    const hdr = new WebGLRenderTarget(W, H, { type: HalfFloatType, samples: 4 }), out = new WebGLRenderTarget(W, H, { type: UnsignedByteType, depthBuffer: false });
    const grade = new ShaderMaterial({
      uniforms: { map: { value: hdr.texture }, exposureK: { value: this.gl.toneMappingExposure } }, blending: NoBlending, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform float exposureK;
vec3 fit(vec3 v) { vec3 a = v * (v + .0245786) - .000090537; vec3 b = v * (.983729 * v + .4329510) + .238081; return a / b; }
void main() { vec4 c = texture2D(map, vUv); vec3 v = c.a > .001 ? c.rgb / c.a : vec3(0.);
  const mat3 I = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777);
  const mat3 O = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
  v = clamp(O * fit(I * (v * exposureK / .6)), 0., 1.);
  v = mix(v * 12.92, 1.055 * pow(v, vec3(1. / 2.4)) - .055, step(.0031308, v));
  vec2 e = smoothstep(vec2(0.), vec2(.09, .12), min(vUv, 1. - vUv)); // the shadow fades out before the picture ends
  gl_FragColor = vec4(v, c.a * mix(e.x * e.y, 1., smoothstep(.9, .98, c.a))); }`,
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), grade), qs = new Scene(); quad.frustumCulled = false; qs.add(quad);
    return { scene, mats, set, key, contact, floor, hdr, out, grade, quad, qs, cam: new PerspectiveCamera(28, W / H, .1, 60), flat: new OrthographicCamera() };
  }

  private idle(): Promise<void> {
    return new Promise((r) => { if ('requestIdleCallback' in window) requestIdleCallback(() => r(), { timeout: 160 }); else setTimeout(r, 40); });
  }
  private async calm() {
    for (;;) {
      await this.idle();
      if (this.dead) return false;
      if (this.state() === 'free') return true;
      await new Promise((r) => setTimeout(r, this.state() === 'stop' ? 300 : 120));
    }
  }
  private async run() {
    if (this.running) return;
    this.running = true;
    while (this.queue.length && !this.dead) {
      if (!await this.calm()) break;
      const job = this.queue.shift()!;
      let url = '';
      try { url = await this.draw(job); } catch (e) { console.warn('thumbnail failed', job.build.id, e); }
      const key = `${job.build.id}|${job.theme}`;
      if (this.dead) { if (url) URL.revokeObjectURL(url); url = ''; }
      if (url) this.urls.set(key, url); else this.cache.delete(key);
      job.resolve(url);
    }
    this.running = false;
  }

  private async draw({ build, theme }: Job): Promise<string> {
    const k = (this.kit ??= this.make()), { gl } = this;
    const poses = build.panels.map(panelPose), light = poses.map(() => new Float32Array(8));
    bakeLight(poses.map((p, i) => plate(build.panels[i].shape, p)), light);
    if (!await this.calm()) return '';
    const min = new Vector3(1e9, 1e9, 1e9), max = min.clone().negate(), pts = build.panels.flatMap((p) => p.v.map((v) => new Vector3(...v)));
    for (const p of pts) { min.min(p); max.max(p); }
    const mid = new Vector3(-(min.x + max.x) / 2, 0, -(min.z + max.z) / 2), n = {} as Record<Shape, number>;
    for (const s of Object.keys(BIG_SET) as Shape[]) { n[s] = 0; for (let i = 0; i < BIG_SET[s]; i++) k.set.place(s, i, new Vector3(0, -50, 0), poses[0].quat, 0); }
    build.panels.forEach((p, i) => { const at = n[p.shape]++; if (at >= BIG_SET[p.shape]) return; k.set.place(p.shape, at, poses[i].pos.add(mid), poses[i].quat); k.set.light(p.shape, at, light[i], 0); });
    k.set.commit(); paint(k.mats, theme);
    const c = new Vector3(0, max.y / 2, 0); k.key.target.position.copy(c); k.key.position.copy(c).addScaledVector(SUN, 10); k.key.target.updateMatrixWorld();
    const t = Math.tan(k.cam.fov * Math.PI / 360) * .9, shot = fitPoints(pts.map((p) => p.add(mid)), (build.view ?? 30) * Math.PI / 180, elevation(min, max, .3), t * W / H, t);
    k.cam.position.copy(shot.target).addScaledVector(direction(shot.az, shot.el), shot.dist); k.cam.lookAt(shot.target);

    const clear = gl.getClearColor(new Color()), alpha = gl.getClearAlpha(), need = gl.shadowMap.needsUpdate, old = gl.getRenderTarget();
    k.contact.render(gl, k.scene, k.set);
    gl.setClearColor(0, 0); gl.shadowMap.needsUpdate = true;
    gl.setRenderTarget(k.hdr); gl.clear(); gl.render(k.scene, k.cam);
    gl.setRenderTarget(k.out); gl.clear(); gl.render(k.qs, k.flat);
    gl.setRenderTarget(old); gl.setClearColor(clear, alpha); gl.shadowMap.needsUpdate = need;
    const px = new Uint8Array(W * H * 4);
    await gl.readRenderTargetPixelsAsync(k.out, 0, 0, W, H, px);
    if (!await this.calm()) return '';
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d')!, img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    g.putImageData(img, 0, 0);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', .9));
    return blob ? URL.createObjectURL(blob) : '';
  }

  dispose() {
    this.dead = true;
    for (const j of this.queue) j.resolve('');
    this.queue = []; for (const u of this.urls.values()) URL.revokeObjectURL(u);
    this.urls.clear(); this.cache.clear();
    const k = this.kit; if (!k) return;
    k.set.dispose(); k.contact.dispose(); k.key.dispose(); k.hdr.dispose(); k.out.dispose(); k.grade.dispose(); k.quad.geometry.dispose(); k.floor.geometry.dispose(); k.floor.material.dispose();
    for (const m of k.mats) m.dispose();
  }
}
