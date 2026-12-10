// PBR material helpers. Textures are Poly Haven CC0 sets in assets/textures/<id>/{diff,nor,arm}.jpg
// UVs in this project are in METRES; `size` is the real-world edge length of one texture tile.
import * as THREE from 'three';

export const manager = new THREE.LoadingManager();
const loader = new THREE.TextureLoader(manager);
let aniso = 8;
export const setAniso = (n) => { aniso = n; };

const baseCache = new Map();
function baseTex(url, srgb) {
  const key = url + (srgb ? '#s' : '#l');
  let t = baseCache.get(key);
  if (!t) {
    t = loader.load(url);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    baseCache.set(key, t);
  }
  return t;
}
function tiled(url, srgb, size, rot) {
  const b = baseTex(url, srgb);
  const t = b.clone();           // shares the GPU upload through Texture.source, own repeat
  t.needsUpdate = true;
  t.repeat.set(1 / size[0], 1 / size[1]);
  if (rot) { t.rotation = rot; }
  return t;
}

// average colour of a loaded diffuse map (linear) – used to make paint colours exact
const avgCache = new Map();
function averageColor(tex, cb) {
  const key = tex.source;
  if (avgCache.has(key)) return cb(avgCache.get(key));
  const go = () => {
    const img = tex.image; if (!img || !img.width) return;
    const c = document.createElement('canvas'); c.width = c.height = 16;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data;
    let r = 0, gg = 0, b = 0; const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
    const col = new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
    avgCache.set(key, col); cb(col);
  };
  if (tex.image && tex.image.width) go();
  else { const prev = tex.onUpdate; tex.onUpdate = function () { if (prev) prev.call(this); tex.onUpdate = prev || null; go(); }; }
}

const BASE = 'assets/textures/';
/**
 * spec: { tex?:string id, size?:number|[w,h] metres, tint?:css/hex colour, exact?:bool (tint = exact average colour),
 *         rough?:number (multiplier or constant if no tex), metal?:number, normal?:number, ao?:number,
 *         rot?:radians, opacity?:number, emissive?:colour, emissiveIntensity?:number, side?:THREE.Side }
 */
export function applyPBR(mat, spec = {}) {
  const size = Array.isArray(spec.size) ? spec.size : [spec.size || 2, spec.size || 2];
  const tint = new THREE.Color(spec.tint !== undefined ? spec.tint : 0xffffff);
  mat.userData.spec = spec;
  ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'].forEach((k) => { mat[k] = null; });
  if (spec.tex) {
    const id = spec.tex;
    mat.map = tiled(`${BASE}${id}/diff.jpg`, true, size, spec.rot);
    mat.normalMap = tiled(`${BASE}${id}/nor.jpg`, false, size, spec.rot);
    const arm = tiled(`${BASE}${id}/arm.jpg`, false, size, spec.rot);
    mat.roughnessMap = arm; mat.aoMap = arm;
    if (spec.metal) mat.metalnessMap = arm;
    mat.normalScale = new THREE.Vector2(spec.normal ?? 1, spec.normal ?? 1);
    mat.aoMapIntensity = spec.ao ?? 1;
    mat.roughness = spec.rough ?? 1;
    mat.metalness = spec.metal ?? 0;
    if (spec.exact) {
      mat.color.setRGB(1, 1, 1);
      const d = mat.map;
      averageColor(d, (avg) => {
        const t = tint.clone();
        mat.color.setRGB(Math.min(t.r / Math.max(avg.r, 0.02), 4), Math.min(t.g / Math.max(avg.g, 0.02), 4), Math.min(t.b / Math.max(avg.b, 0.02), 4));
        mat.needsUpdate = true;
      });
    } else mat.color.copy(tint);
  } else if (spec.map) {
    mat.map = spec.map; mat.color.copy(tint);
    mat.roughness = spec.rough ?? 0.8; mat.metalness = spec.metal ?? 0;
    if (spec.bump) { mat.bumpMap = spec.bump; mat.bumpScale = spec.bumpScale ?? 1; }
  } else {
    mat.color.copy(tint); mat.roughness = spec.rough ?? 0.8; mat.metalness = spec.metal ?? 0;
  }
  if (spec.opacity !== undefined) { mat.transparent = spec.opacity < 1; mat.opacity = spec.opacity; }
  if (spec.emissive !== undefined) { mat.emissive = new THREE.Color(spec.emissive); mat.emissiveIntensity = spec.emissiveIntensity ?? 1; }
  if (spec.side !== undefined) mat.side = spec.side;
  mat.needsUpdate = true;
  return mat;
}

const matCache = new Map();
/** Shared (cached) material from a spec. Use `slot()` when the material must be mutable per-layer. */
export function pbr(spec) {
  const key = JSON.stringify(spec, (k, v) => (v && v.isTexture ? v.uuid : v));
  let m = matCache.get(key);
  if (!m) { m = applyPBR(new THREE.MeshStandardMaterial(), spec); matCache.set(key, m); }
  return m;
}
/** A fresh material which layers can mutate. */
export function slotMaterial(spec) { return applyPBR(new THREE.MeshStandardMaterial(), spec); }

// ---------------------------------------------------------------------------
// procedural textures (canvas) – for patterns that must be exact
// ---------------------------------------------------------------------------
function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  return t;
}
const procCache = new Map();
export function proc(name, a = {}) {
  const key = name + JSON.stringify(a);
  if (procCache.has(key)) return procCache.get(key);
  const t = PROCS[name](a); t.userData.proc = name; procCache.set(key, t); return t;
}

function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

const PROCS = {
  // Moroccan zellige / encaustic cement tile – indigo, petrol and ivory. One tile = 4 × 4 repeat of a star motif.
  moroccan({ a = '#253e70', b = '#365c68', bg = '#efe7d6', size = 1024 } = {}) {
    return canvasTex(size, size, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      const n = 4, s = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const cx = i * s + s / 2, cy = j * s + s / 2;
        g.save(); g.translate(cx, cy);
        // 8-point star
        g.fillStyle = a; g.beginPath();
        for (let k = 0; k < 16; k++) { const r = k % 2 ? s * 0.2 : s * 0.46; const ang = (k * Math.PI) / 8; g.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); }
        g.closePath(); g.fill();
        g.fillStyle = bg; g.beginPath(); g.arc(0, 0, s * 0.17, 0, 7); g.fill();
        g.fillStyle = b; g.beginPath(); g.arc(0, 0, s * 0.1, 0, 7); g.fill();
        // corner lozenges
        g.fillStyle = b;
        for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          g.save(); g.translate(dx * s / 2, dy * s / 2); g.rotate(Math.PI / 4);
          g.fillRect(-s * 0.13, -s * 0.13, s * 0.26, s * 0.26);
          g.fillStyle = bg; g.fillRect(-s * 0.06, -s * 0.06, s * 0.12, s * 0.12); g.fillStyle = b; g.restore();
        }
        g.restore();
      }
      // grout lines
      g.strokeStyle = 'rgba(70,60,45,.55)'; g.lineWidth = 3;
      for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
    });
  },
  // glazed (zellige-like) plain tile with variation – for bathroom walls
  glazed({ color = '#365c68', size = 512, seed = 3, tiles = 6 } = {}) {
    return canvasTex(size, size, (g, w, h) => {
      const r = rand(seed), s = w / tiles;
      g.fillStyle = '#d9d2c2'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < tiles; i++) for (let j = 0; j < tiles; j++) {
        const base = new THREE.Color(color); const v = 0.86 + r() * 0.28; base.multiplyScalar(v);
        const hex = '#' + base.getHexString();
        const grad = g.createLinearGradient(i * s, j * s, (i + 1) * s, (j + 1) * s);
        grad.addColorStop(0, hex); grad.addColorStop(1, '#' + base.clone().multiplyScalar(0.88).getHexString());
        g.fillStyle = grad; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
      }
    });
  },
  // woven jute rug (herringbone-ish weave)
  jute({ color = '#b79a68', size = 1024 } = {}) {
    return canvasTex(size, size, (g, w, h) => {
      const r = rand(11); g.fillStyle = color; g.fillRect(0, 0, w, h);
      const cell = 18;
      for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) {
        const v = 0.78 + r() * 0.4; const c = new THREE.Color(color).multiplyScalar(v);
        g.fillStyle = '#' + c.getHexString();
        const horiz = ((x / cell) + (y / cell)) % 2 === 0;
        for (let k = 0; k < 4; k++) { if (horiz) g.fillRect(x, y + k * 4.5, cell, 3.4); else g.fillRect(x + k * 4.5, y, 3.4, cell); }
      }
    });
  },
  // Persian / kilim style rug. a,b,c = colours
  rug({ bg = '#7a2f26', a = '#d9c8a0', b = '#253e70', c = '#b56c48', w: W = 1024, h: H = 1536 } = {}) {
    return canvasTex(W, H, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      const border = (inset, wid, col) => { g.strokeStyle = col; g.lineWidth = wid; g.strokeRect(inset, inset, w - inset * 2, h - inset * 2); };
      border(18, 24, a); border(60, 8, c); border(86, 36, b); border(140, 6, a); border(158, 4, c);
      // border diamonds
      g.fillStyle = a;
      for (let x = 112; x < w - 100; x += 56) for (const y of [102, h - 102]) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-9, -9, 18, 18); g.restore(); }
      for (let y = 112; y < h - 100; y += 56) for (const x of [102, w - 102]) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-9, -9, 18, 18); g.restore(); }
      // field medallions
      const fx = w / 2; const cols = [a, b, c];
      for (let m = 0; m < 3; m++) {
        const cy = h * (0.22 + m * 0.28);
        for (let k = 0; k < 4; k++) {
          g.save(); g.translate(fx, cy); g.rotate((k * Math.PI) / 4);
          g.fillStyle = cols[(k + m) % 3]; g.beginPath(); g.moveTo(0, -150); g.lineTo(44, 0); g.lineTo(0, 150); g.lineTo(-44, 0); g.closePath(); g.fill(); g.restore();
        }
        g.fillStyle = bg; g.beginPath(); g.arc(fx, cy, 34, 0, 7); g.fill(); g.fillStyle = a; g.beginPath(); g.arc(fx, cy, 16, 0, 7); g.fill();
      }
      // speckle
      const r = rand(5); g.globalAlpha = 0.12; g.fillStyle = '#000';
      for (let i = 0; i < 9000; i++) g.fillRect(r() * w, r() * h, 2, 2);
      g.globalAlpha = 1;
    });
  },
  // dhurrie – flat-weave stripes
  dhurrie({ bg = '#e8dcc2', a = '#253e70', b = '#b56c48', w: W = 1024, h: H = 1024 } = {}) {
    return canvasTex(W, H, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      const bands = [[0, 70, a], [90, 20, b], [130, 8, a], [160, 90, b], [270, 14, a], [300, 120, a]];
      for (let rep = 0; rep < 1; rep++) for (const [y, hh, col] of bands) { g.fillStyle = col; g.fillRect(0, y * 2.4, w, hh * 2.4); }
      g.fillStyle = bg; for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 300 * 2.4 + 140); g.lineTo(x + 32, 300 * 2.4 + 60); g.lineTo(x + 64, 300 * 2.4 + 140); g.fill(); }
      const r = rand(9); g.globalAlpha = 0.1; g.fillStyle = '#000'; for (let i = 0; i < 7000; i++) g.fillRect(r() * w, r() * h, 3, 1); g.globalAlpha = 1;
    });
  },
  // block-print cushion / textile
  blockprint({ bg = '#efe7d6', ink = '#253e70', size = 512, motif = 'flower' } = {}) {
    return canvasTex(size, size, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = ink;
      const n = 4, s = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        g.save(); g.translate(i * s + s / 2 + (j % 2 ? s / 2 : 0), j * s + s / 2);
        if (motif === 'stripe') { g.fillRect(-s / 2, -s * 0.06, s, s * 0.12); }
        else {
          for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); g.beginPath(); g.ellipse(0, -s * 0.2, s * 0.07, s * 0.16, 0, 0, 7); g.fill(); }
          g.fillStyle = bg; g.beginPath(); g.arc(0, 0, s * 0.07, 0, 7); g.fill(); g.fillStyle = ink;
        }
        g.restore();
      }
    });
  },
  // cane / rattan webbing (octagonal weave) – use with alphaMap-less opaque material
  cane({ color = '#c9a56a', size = 512 } = {}) {
    return canvasTex(size, size, (g, w, h) => {
      g.fillStyle = '#4a3320'; g.fillRect(0, 0, w, h);
      const s = 32; g.lineCap = 'round';
      const col = new THREE.Color(color);
      for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
        g.strokeStyle = '#' + col.clone().multiplyScalar(0.9).getHexString(); g.lineWidth = 5;
        g.beginPath(); g.moveTo(x, y + s / 2); g.lineTo(x + s, y + s / 2); g.stroke();
        g.beginPath(); g.moveTo(x + s / 2, y); g.lineTo(x + s / 2, y + s); g.stroke();
        g.strokeStyle = '#' + col.getHexString(); g.lineWidth = 3;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y + s); g.stroke();
        g.beginPath(); g.moveTo(x + s, y); g.lineTo(x, y + s); g.stroke();
      }
    });
  },
  // botanical print for framed art (stylised ferns/leaves on cream)
  botanical({ bg = '#efe6d2', ink = '#4a5a3a', seed = 1, w: W = 512, h: H = 768 } = {}) {
    return canvasTex(W, H, (g, w, h) => {
      const r = rand(seed * 77); g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 3; g.lineCap = 'round';
      const stem = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + (x1 - x0) * 0.2 + 30, (y0 + y1) / 2, x1, y1); g.stroke(); };
      for (let s = 0; s < 3; s++) {
        const bx = w * (0.25 + 0.25 * s), tx = bx + (r() - 0.5) * 80;
        stem(bx, h * 0.92, tx, h * 0.16);
        for (let k = 0; k < 14; k++) {
          const t = 0.08 + k / 16; const y = h * 0.92 - (h * 0.76) * t; const x = bx + (tx - bx) * t + 24 * Math.sin(t * 3);
          const len = 70 * (1 - t * 0.55);
          for (const dir of [-1, 1]) { g.save(); g.translate(x, y); g.rotate(dir * (0.9 + r() * 0.3) - Math.PI / 2 + (dir > 0 ? Math.PI : 0)); g.beginPath(); g.ellipse(len / 2, 0, len / 2, 9 * (1 - t * 0.4), 0, 0, 7); g.globalAlpha = 0.82; g.fill(); g.restore(); }
        }
      }
      g.globalAlpha = 1; g.strokeStyle = '#8a7a58'; g.lineWidth = 2; g.strokeRect(14, 14, w - 28, h - 28);
    });
  },
  // pichwai-like warm abstract art
  pichwai({ seed = 4, w: W = 640, h: H = 480 } = {}) {
    return canvasTex(W, H, (g, w, h) => {
      const r = rand(seed * 31); const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#13301f'); grd.addColorStop(1, '#0c1c14'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const x = r() * w, y = r() * h, s = 14 + r() * 36; const hue = ['#e9b5a0', '#d9a23a', '#b56c48', '#8fae7a', '#f3e6c8'][Math.floor(r() * 5)];
        g.fillStyle = hue; g.globalAlpha = 0.85;
        g.save(); g.translate(x, y); g.rotate(r() * 6); for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.ellipse(0, -s * 0.5, s * 0.22, s * 0.5, 0, 0, 7); g.fill(); } g.restore();
      }
      g.globalAlpha = 1; g.strokeStyle = '#b9923d'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    });
  },
  // simple coloured canvas e.g. Warli / abstract art
  abstract({ bg = '#efe6d2', c1 = '#994c3b', c2 = '#253e70', c3 = '#515c40', seed = 2, w: W = 512, h: H = 640 } = {}) {
    return canvasTex(W, H, (g, w, h) => {
      const r = rand(seed * 53); g.fillStyle = bg; g.fillRect(0, 0, w, h);
      for (const [c, n] of [[c1, 3], [c2, 3], [c3, 2]]) for (let i = 0; i < n; i++) { g.fillStyle = c; g.globalAlpha = 0.9; g.beginPath(); g.ellipse(r() * w, r() * h, 40 + r() * 120, 30 + r() * 90, r() * 3, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    });
  },
  // fish-tank back panel gradient + soft caustics (static)
  aquarium({ size = 1024 } = {}) {
    return canvasTex(size, size / 2, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2f8f86'); gr.addColorStop(0.55, '#14565a'); gr.addColorStop(1, '#0a2f33'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const r = rand(8); g.globalAlpha = 0.07; g.fillStyle = '#fff';
      for (let i = 0; i < 60; i++) { g.beginPath(); g.ellipse(r() * w, r() * h * 0.6, 20 + r() * 110, 4 + r() * 14, r(), 0, 7); g.fill(); }
      g.globalAlpha = 1;
    });
  },
  // soft radial for light cones / fake shadow blobs
  blob() {
    return canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  },
  // leaf cluster card (alpha) for foliage
  leaves({ hue = 108, seed = 1, size = 512, density = 120 } = {}) {
    const t = canvasTex(size, size, (g, w, h) => {
      const r = rand(seed * 17); g.clearRect(0, 0, w, h);
      for (let i = 0; i < density; i++) {
        const x = w * (0.1 + r() * 0.8), y = h * (0.1 + r() * 0.8); const a = r() * Math.PI * 2; const L = 36 + r() * 52;
        const l = 22 + r() * 22, s = 38 + r() * 18;
        g.save(); g.translate(x, y); g.rotate(a);
        g.fillStyle = `hsl(${hue + (r() - 0.5) * 24},${s}%,${l}%)`; g.beginPath(); g.ellipse(L / 2, 0, L / 2, L / 5, 0, 0, 7); g.fill();
        g.strokeStyle = `hsl(${hue},40%,${l + 18}%)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); g.stroke(); g.restore();
      }
    });
    t.colorSpace = THREE.SRGBColorSpace; return t;
  },
};
