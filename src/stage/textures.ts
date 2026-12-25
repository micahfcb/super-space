// Every surface is painted in code: no downloads.
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, SRGBColorSpace, type Texture } from 'three';

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function canvas2d(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, g: c.getContext('2d', { willReadFrequently: true })! };
}
function finish<T extends Texture>(t: T, color: boolean, aniso: number): T {
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}
export const colorTexture = (c: HTMLCanvasElement, aniso = 8) => finish(new CanvasTexture(c), true, aniso);

/** Normal map from the brightness of a canvas (wraps at the borders). */
export function normalTexture(c: HTMLCanvasElement, strength: number, aniso = 8): DataTexture {
  const { width: w, height: h } = c;
  const src = c.getContext('2d')!.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const up = ((y + h - 1) % h) * w, down = ((y + 1) % h) * w, row = y * w;
    for (let x = 0; x < w; x++) {
      const l = src[(row + (x + w - 1) % w) * 4], r = src[(row + (x + 1) % w) * 4];
      const u = src[(up + x) * 4], d = src[(down + x) * 4];
      const nx = (l - r) / 255 * strength, ny = (d - u) / 255 * strength;
      const k = 127.5 / Math.sqrt(nx * nx + ny * ny + 1), i = ((h - 1 - y) * w + x) * 4;
      out[i] = 127.5 + nx * k; out[i + 1] = 127.5 + ny * k; out[i + 2] = 127.5 + k; out[i + 3] = 255;
    }
  }
  return finish(new DataTexture(out, w, h, RGBAFormat), false, aniso);
}

/** Heathered felt: thousands of short curled fibres, light and dark. One texture covers one unit (20 inches). */
export function felt() {
  const S = 1024, rand = rng(7);
  const col = canvas2d(S, S), hgt = canvas2d(S, S);
  col.g.fillStyle = '#babcc0'; col.g.fillRect(0, 0, S, S);
  hgt.g.fillStyle = '#808080'; hgt.g.fillRect(0, 0, S, S);
  // Soft clouds where fibres bunch up.
  for (let i = 0; i < 260; i++) {
    const x = rand() * S, y = rand() * S, r = 14 + rand() * 46, v = rand() > .5;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (x + ox < -r || x + ox > S + r || y + oy < -r || y + oy > S + r) continue;
      const gr = col.g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, v ? 'rgba(255,255,255,.022)' : 'rgba(46,50,58,.022)'); gr.addColorStop(1, v ? 'rgba(255,255,255,0)' : 'rgba(46,50,58,0)');
      col.g.fillStyle = gr; col.g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  const layers: [string, string, number, number, number][] = [
    // colour, height, count, width, length
    ['rgba(70,74,84,.30)', 'rgba(40,40,40,.4)', 9000, 1.5, 12],
    ['rgba(252,252,254,.32)', 'rgba(225,225,225,.4)', 9000, 1.5, 12],
    ['rgba(80,85,96,.40)', 'rgba(70,70,70,.45)', 9000, 1.1, 14],
    ['rgba(255,255,255,.55)', 'rgba(255,255,255,.5)', 9000, 1.1, 14],
    ['rgba(46,49,58,.46)', 'rgba(20,20,20,.5)', 4200, 1, 11],
    ['rgba(255,255,255,.75)', 'rgba(255,255,255,.6)', 1500, 1, 22],
  ];
  for (const [ink, high, count, width, len] of layers) {
    const path = new Path2D();
    for (let i = 0; i < count; i++) {
      const x = rand() * S, y = rand() * S, a = (rand() + rand() - 1) * 1.9, l = len * (.5 + rand());
      const dx = Math.cos(a) * l, dy = Math.sin(a) * l, bend = (rand() - .5) * l * .9;
      const edge = l + 4;
      for (const ox of x < edge ? [0, S] : x > S - edge ? [0, -S] : [0]) for (const oy of y < edge ? [0, S] : y > S - edge ? [0, -S] : [0]) {
        path.moveTo(x + ox - dx / 2, y + oy - dy / 2);
        path.quadraticCurveTo(x + ox - dy / l * bend, y + oy + dx / l * bend, x + ox + dx / 2, y + oy + dy / 2);
      }
    }
    for (const [g, style] of [[col.g, ink], [hgt.g, high]] as const) { g.strokeStyle = style; g.lineWidth = width; g.lineCap = 'round'; g.stroke(path); }
  }
  return { map: colorTexture(col.c), normal: normalTexture(hgt.c, 1.6) };
}

/** Ribbed woven strip. u runs along the side, v from the inner edge (0) over the rim. */
export function weave() {
  const W = 256, H = 128, rand = rng(21), RIBS = 16;
  const col = canvas2d(W, H), hgt = canvas2d(W, H);
  const a = col.g.createImageData(W, H), b = hgt.g.createImageData(W, H);
  const tone = Array.from({ length: RIBS }, () => (rand() - .5) * 10);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = x / W * RIBS, rib = Math.sin((p % 1) * Math.PI);
    const thread = .5 + .5 * Math.sin(y / H * Math.PI * 2 * 20 + (Math.floor(p) % 2) * Math.PI);
    const v = y / H, stitch = Math.abs(v - .16) < .018 || Math.abs(v - .84) < .018 ? 1 : 0;
    const h = (.25 + .75 * Math.sqrt(rib)) * (.82 + .18 * thread) - stitch * .3;
    const c = 150 + 92 * h + tone[Math.floor(p)] + (rand() - .5) * 14, i = (y * W + x) * 4;
    a.data[i] = a.data[i + 1] = a.data[i + 2] = c; a.data[i + 3] = 255;
    b.data[i] = b.data[i + 1] = b.data[i + 2] = Math.max(0, h) * 255; b.data[i + 3] = 255;
  }
  col.g.putImageData(a, 0, 0); hgt.g.putImageData(b, 0, 0);
  return { map: colorTexture(col.c, 12), normal: normalTexture(hgt.c, 1.1, 12) };
}

/** Oak boards. One texture covers 4 x 4 units; boards run along x. */
export function boards() {
  const S = 1024, rand = rng(5), ROWS = 12, h = S / ROWS;
  const { c, g } = canvas2d(S, S);
  for (let r = 0; r < ROWS; r++) {
    let x = -rand() * 400;
    while (x < S) {
      const w = 480 + rand() * 420, l = 47 + rand() * 9, hue = 25 + rand() * 5;
      const end = Math.min(x + w, S);
      g.save(); g.beginPath(); g.rect(x, r * h, end - x, h); g.clip();
      g.fillStyle = `hsl(${hue} 56% ${l}%)`; g.fillRect(x, r * h, w, h);
      for (let i = 0; i < 26; i++) {
        const y = r * h + rand() * h, a = .04 + rand() * .10;
        g.strokeStyle = rand() > .35 ? `rgba(112,70,34,${a})` : `rgba(255,236,206,${a})`;
        g.lineWidth = .6 + rand() * 2.2;
        g.beginPath(); g.moveTo(x, y);
        g.bezierCurveTo(x + w * .3, y + (rand() - .5) * 16, x + w * .6, y + (rand() - .5) * 16, x + w, y + (rand() - .5) * 8);
        g.stroke();
      }
      g.restore();
      g.fillStyle = 'rgba(70,42,20,.5)'; g.fillRect(end - 1, r * h, 1.4, h);
      x += w;
    }
    g.fillStyle = 'rgba(70,42,20,.55)'; g.fillRect(0, r * h, S, 1.5);
  }
  return colorTexture(c);
}

/** Looped wool rug, one texture per unit. */
export function wool() {
  const S = 512, rand = rng(11);
  const { c, g } = canvas2d(S, S), hgt = canvas2d(S, S);
  g.fillStyle = '#d3bd9c'; g.fillRect(0, 0, S, S);
  hgt.g.fillStyle = '#555'; hgt.g.fillRect(0, 0, S, S);
  const n = 64, s = S / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const px = (x + (y % 2) / 2 + .5 + (rand() - .5) * .3) * s, py = (y + .5 + (rand() - .5) * .3) * s, v = rand();
    for (const ox of px > S - s ? [0, -S] : [0]) {
      g.fillStyle = v > .5 ? `rgba(255,250,240,${(v - .5) * .9})` : `rgba(140,112,78,${(.5 - v) * .55})`;
      g.beginPath(); g.ellipse(px + ox, py, s * .56, s * .4, (rand() - .5) * .8, 0, 7); g.fill();
      const l = Math.round(150 + rand() * 105);
      hgt.g.fillStyle = `rgb(${l},${l},${l})`;
      hgt.g.beginPath(); hgt.g.ellipse(px + ox, py, s * .42, s * .3, 0, 0, 7); hgt.g.fill();
    }
  }
  return { map: colorTexture(c), normal: normalTexture(hgt.c, 1.2) };
}
