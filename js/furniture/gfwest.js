// Ground floor WEST: cold kitchen, hot (service) kitchen, external passage, kitchen passage, hall deck and pool surround.
// Plan coordinates are pixels of the GF crop (ctx.A(x,y) -> world [x,z]); +x east, +z south, rotation.y=0 faces +z.
// Most carpentry is built through a small geometry batcher (one merged mesh per material) so each option stays light.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { pbr, proc } from '../materials.js';
import { MAT, F0, C0, group, add, glb, rugMesh, artFrame, pendant, ceilingFan, recessed, fixture, layer as kitLayer, sofaRun, toward, deg, lerp2, dist2 } from './kit.js';

const G = 'Furniture & decor';
const pending = []; const layer = (...a) => pending.push(a);
const OLIVE = '#515C40', IVORY = '#e7dfcd', SAGE = '#939781', TERRA = '#b56c48', TEAK = '#795038', INDIGO = '#253e70', PETROL = '#365c68';
const ONE = new THREE.Vector3(1, 1, 1), AY = new THREE.Vector3(0, 1, 0);
const dark = () => MAT.plain('#1c1a17', 0.8);
const steel = () => pbr({ tint: '#bfc2c3', rough: 0.3, metal: 1 });
const blackM = () => MAT.plain('#15161a', 0.38, 0.25);
const copper = () => pbr({ tint: '#b8733a', rough: 0.32, metal: 1 });
const brass = () => MAT.brass();
const fab = (c) => MAT.plain(c, 1);
const paint = (c, r = 0.55) => MAT.plain(c, r);

// ------------------------------------------------------------------------------------------------
// geometry batcher: collect (geometry, material) with a local frame, emit one mesh per material
// ------------------------------------------------------------------------------------------------
function scaleUV(g, w, h, d) { const uv = g.attributes.uv; const dm = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dm[f][0], uv.getY(k) * dm[f][1]); } }
class B {
  constructor() { this.parts = new Map(); this.base = new THREE.Matrix4(); this.t = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); }
  at(x = 0, y = 0, z = 0, ry = 0) { this.base.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(AY, ry), ONE); return this; }
  put(geo, mat, x, y, z, ry = 0, rx = 0, rz = 0) {
    this.e.set(rx, ry, rz, 'YXZ'); this.q.setFromEuler(this.e); this.t.compose(new THREE.Vector3(x, y, z), this.q, ONE);
    const g = geo.clone(); g.applyMatrix4(this.base.clone().multiply(this.t));
    let a = this.parts.get(mat); if (!a) { a = []; this.parts.set(mat, a); } a.push(g); return this;
  }
  box(mat, w, h, d, x, y, z, ry = 0, uv = false, rx = 0, rz = 0) { const g = new THREE.BoxGeometry(w, h, d); if (uv) scaleUV(g, w, h, d); return this.put(g, mat, x, y + h / 2, z, ry, rx, rz); }
  rbox(mat, w, h, d, r, x, y, z, ry = 0, rx = 0, rz = 0) { return this.put(new RoundedBoxGeometry(w, h, d, 2, Math.max(0.001, Math.min(r, w / 2 - 0.0005, h / 2 - 0.0005, d / 2 - 0.0005))), mat, x, y + h / 2, z, ry, rx, rz); }
  cyl(mat, rt, rb, h, x, y, z, seg = 20) { return this.put(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y + h / 2, z); }
  cylc(mat, rt, rb, h, x, y, z, ry = 0, rx = 0, rz = 0, seg = 14, open = false) { return this.put(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat, x, y, z, ry, rx, rz); }
  sph(mat, r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 18) { const g = new THREE.SphereGeometry(r, seg, Math.max(8, seg >> 1)); g.scale(sx, sy, sz); return this.put(g, mat, x, y, z); }
  seg(mat, r, p, q, n = 6) {
    const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const L = d.length(); const geo = new THREE.CylinderGeometry(r, r, L, n);
    const m = new THREE.Matrix4().compose(new THREE.Vector3((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2), new THREE.Quaternion().setFromUnitVectors(AY, d.normalize()), ONE);
    geo.applyMatrix4(this.base.clone().multiply(m)); let a = this.parts.get(mat); if (!a) { a = []; this.parts.set(mat, a); } a.push(geo); return this;
  }
  out(name = 'batch', cast = true) {
    const g = new THREE.Group(); g.name = name;
    for (const [mat, geos] of this.parts) {
      const list = geos.some((q) => !q.index) ? geos.map((q) => (q.index ? q.toNonIndexed() : q)) : geos;
      const m = new THREE.Mesh(mergeGeometries(list, false), mat); m.castShadow = cast && !mat.transparent; m.receiveShadow = true; g.add(m);
    }
    return g;
  }
}

// tile materials (procedural glazed tiles scaled to real size)
const tileCache = new Map();
function tileMat(color, tile = 0.1, rough = 0.22) {
  const k = color + tile + rough; if (tileCache.has(k)) return tileCache.get(k);
  const t = proc('glazed', { color, tiles: 6, seed: 7 }).clone(); t.needsUpdate = true; t.repeat.set(1 / (tile * 6), 1 / (tile * 6));
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: 0 }); tileCache.set(k, m); return m;
}
const stripeCache = new Map();
function stripeMat(c1, c2, n = 12) {
  const k = c1 + c2 + n; if (stripeCache.has(k)) return stripeCache.get(k);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 8; const g = cv.getContext('2d');
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect((i * 512) / n, 0, 512 / n + 1, 8); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }); stripeCache.set(k, m); return m;
}
function marbleMat(base = '#efebe2', vein = '#9a9a94', seed = 5) {
  const k = 'mb' + base + vein + seed; if (tileCache.has(k)) return tileCache.get(k);
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  let s = seed; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 9; i++) { g.strokeStyle = vein; g.globalAlpha = 0.12 + r() * 0.25; g.lineWidth = 0.6 + r() * 2.2; g.beginPath(); let x = r() * 512, y = 0; g.moveTo(x, y); for (let j = 0; j < 8; j++) { x += (r() - 0.5) * 120; y += 64; g.quadraticCurveTo(x + (r() - 0.5) * 60, y - 32, x, y); } g.stroke(); }
  g.globalAlpha = 1; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.4, 1 / 1.4); t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.18, metalness: 0 }); tileCache.set(k, m); return m;
}
const TOPS = {
  marble: () => marbleMat(),
  granite: () => paint('#3d3f3e', 0.25),
  teak: () => pbr({ tex: 'teak_veneer', size: 1.2, tint: '#a37653', rough: 0.5 }),
  quartz: () => paint('#ebe7de', 0.28),
  terrazzo: () => pbr({ tex: 'terrazzo_tiles', size: 1.0, tint: '#e6e0d4', rough: 0.4 }),
  steel: () => steel(),
};

// ------------------------------------------------------------------------------------------------
// frames + cabinetry
// ------------------------------------------------------------------------------------------------
/** run frame: axis 'x'|'z' (run direction), from/to along axis, back = wall-face coordinate on the other axis, front = +1/-1 direction the fronts face. */
function runFrame(o) {
  const { axis, from, to, back, front, D } = o; const ac = (from + to) / 2, pc = back + (front * D) / 2;
  const ry = axis === 'x' ? (front > 0 ? 0 : Math.PI) : (front > 0 ? Math.PI / 2 : -Math.PI / 2);
  const px = axis === 'x' ? ac : pc, pz = axis === 'x' ? pc : ac; const c = Math.cos(ry), s = Math.sin(ry);
  const wpt = (a, p) => (axis === 'x' ? [a, p] : [p, a]);
  const loc = (wx, wz) => [(wx - px) * c - (wz - pz) * s, (wx - px) * s + (wz - pz) * c];
  return { px, pz, ry, loc, wpt, L: to - from };
}
const resolveMods = (mods, L) => { const fixed = mods.reduce((a, m) => a + (m[1] || 0), 0); return mods.map((m) => [m[0], m[1] == null ? L - fixed : m[1]]); };

function pullAt(b, kind, u, y, zf, vertical, len = 0.14) {
  const br = brass();
  if (kind === 'knob') { b.sph(br, 0.016, u, y, zf + 0.026); b.cylc(br, 0.004, 0.004, 0.026, u, y, zf + 0.013, 0, Math.PI / 2); }
  else if (kind === 'cup') { b.box(br, 0.1, 0.012, 0.02, u, y - 0.012, zf + 0.012); b.box(br, 0.1, 0.03, 0.006, u, y - 0.012, zf + 0.004); b.box(br, 0.1, 0.006, 0.034, u, y - 0.015, zf + 0.018); }
  else { // bar with two posts
    b.cylc(br, 0.0065, 0.0065, len, u, y, zf + 0.03, 0, 0, vertical ? 0 : Math.PI / 2, 10);
    const o = len / 2 - 0.02; for (const k of [-1, 1]) b.cylc(br, 0.0045, 0.0045, 0.03, vertical ? u : u + k * o, vertical ? y + k * o : y, zf + 0.015, 0, Math.PI / 2, 0, 8);
  }
}
/** one door/drawer front with raised shaker frame. */
function front(b, mat, u, y0, w, h, zf, shaker = true) {
  b.box(mat, w - 0.005, h - 0.005, 0.02, u, y0 + 0.0025, zf - 0.01);
  if (shaker && w > 0.22 && h > 0.2) {
    const fw = Math.min(0.065, w / 4, h / 4), t = 0.009, zz = zf + t / 2 - 0.001;
    b.box(mat, w - 0.005, fw, t, u, y0 + h - fw - 0.0025, zz); b.box(mat, w - 0.005, fw, t, u, y0 + 0.0025, zz);
    b.box(mat, fw, h - 2 * fw - 0.005, t, u - (w - 0.005) / 2 + fw / 2, y0 + fw + 0.0025, zz); b.box(mat, fw, h - 2 * fw - 0.005, t, u + (w - 0.005) / 2 - fw / 2, y0 + fw + 0.0025, zz);
  }
}
/** base cabinets / tall units. mods: [[type, widthAlongAxis|null]] in increasing axis order. types: d1 d2 dr3 dd (drawer+doors) sink */
function cab(b, o) {
  const { D = 0.6, y = F0, H = 0.9, mat, top, topT = 0.04, pl = 0.1, pull = 'bar', sink, overB = 0, overF = 0.02, drawerPull } = o;
  const f = runFrame({ ...o, D }); const mods = resolveMods(o.mods, f.L); const zf = D / 2; const fh = H - pl - topT;
  b.at(f.px, y, f.pz, f.ry);
  b.box(dark(), f.L - 0.02, pl, D - 0.09, 0, 0, -0.03);
  b.box(mat, f.L, fh, D - 0.02, 0, pl, -0.01);
  let cur = o.from;
  mods.forEach(([type, w], i) => {
    const [u] = f.loc(...f.wpt(cur + w / 2, o.back)); cur += w; const y0 = pl;
    const door = (uu, ww, yy, hh, side) => {
      if (hh > 1.3) { const h1 = hh * 0.6; front(b, mat, uu, yy, ww, h1 - 0.003, zf); front(b, mat, uu, yy + h1 + 0.003, ww, hh - h1 - 0.003, zf); pullAt(b, pull, uu + side * (ww / 2 - 0.05), yy + h1 - 0.1, zf, true, 0.2); }
      else { front(b, mat, uu, yy, ww, hh, zf); pullAt(b, pull, uu + side * (ww / 2 - 0.05), yy + hh - (hh > 0.5 ? 0.12 : 0.07), zf, pull !== 'cup', 0.13); }
    };
    if (type === 'd1') door(u, w, y0, fh, i % 2 ? 1 : -1);
    else if (type === 'd2') { door(u - w / 4, w / 2, y0, fh, 1); door(u + w / 4, w / 2, y0, fh, -1); }
    else if (type === 'dr3') { const hs = [0.27, 0.33, 0.4].map((k) => k * fh); let yy = y0; for (const hh of hs) { front(b, mat, u, yy, w, hh - 0.004, zf); pullAt(b, drawerPull || (pull === 'cup' ? 'cup' : pull), u, yy + hh * 0.62, zf, false, Math.min(0.2, w * 0.4)); yy += hh; } }
    else { const dh = 0.17; front(b, mat, u, y0 + fh - dh, w, dh - 0.004, zf, false); pullAt(b, drawerPull || pull, u, y0 + fh - dh * 0.5, zf, false, Math.min(0.18, w * 0.4)); const bh = fh - dh - 0.004; if (w > 0.7) { door(u - w / 4, w / 2, y0, bh, 1); door(u + w / 4, w / 2, y0, bh, -1); } else door(u, w, y0, bh, i % 2 ? 1 : -1); }
  });
  if (top) {
    const y0 = H - topT, x0 = -f.L / 2, x1 = f.L / 2, z0 = -D / 2 - overB, z1 = D / 2 + overF; const pc = (u0, u1, v0, v1) => b.box(top, u1 - u0, topT, v1 - v0, (u0 + u1) / 2, y0, (v0 + v1) / 2, 0, true);
    if (!sink) pc(x0, x1, z0, z1);
    else {
      const A = f.loc(...f.wpt(sink.a0, sink.p0)), C = f.loc(...f.wpt(sink.a1, sink.p1)); const h0 = Math.min(A[0], C[0]), h1 = Math.max(A[0], C[0]), v0 = Math.min(A[1], C[1]), v1 = Math.max(A[1], C[1]);
      pc(x0, h0, z0, z1); pc(h1, x1, z0, z1); pc(h0, h1, z0, v0); pc(h0, h1, v1, z1);
      const st = steel(), dp = sink.d || 0.2, t = 0.006, cx = (h0 + h1) / 2, cz = (v0 + v1) / 2;
      b.box(st, h1 - h0, t, v1 - v0, cx, H - dp, cz); b.box(st, h1 - h0, dp, t, cx, H - dp, v0); b.box(st, h1 - h0, dp, t, cx, H - dp, v1); b.box(st, t, dp, v1 - v0, h0, H - dp, cz); b.box(st, t, dp, v1 - v0, h1, H - dp, cz);
      if (sink.double) b.box(st, t, dp * 0.8, v1 - v0, cx, H - dp, cz); // divider
      b.box(st, h1 - h0 + 0.03, 0.004, 0.015, cx, H + 0.0005, v0 - 0.0075); b.box(st, h1 - h0 + 0.03, 0.004, 0.015, cx, H + 0.0005, v1 + 0.0075); b.box(st, 0.015, 0.004, v1 - v0 + 0.03, h0 - 0.0075, H + 0.0005, cz); b.box(st, 0.015, 0.004, v1 - v0 + 0.03, h1 + 0.0075, H + 0.0005, cz);
      const nb = sink.double ? 2 : 1; for (let k = 0; k < nb; k++) b.cylc(dark(), 0.025, 0.025, 0.004, cx + (sink.double ? (k ? 1 : -1) * (h1 - h0) / 4 : 0), H - dp + 0.006, cz, 0, 0, 0, 16);
    }
  }
}
/** wall units / open shelves. style: shaker | glass | open */
function upper(b, o) {
  const { D = 0.33, H = 0.72, y0, mat, style = 'shaker', pull = 'knob', rows = 2 } = o; const f = runFrame({ ...o, D });
  b.at(f.px, y0, f.pz, f.ry); const zf = D / 2, L = f.L, br = brass();
  if (style === 'open') {
    const wood = pbr({ tex: 'teak_veneer', size: 1.2, tint: '#a07050', rough: 0.5 });
    for (let k = 0; k < rows; k++) { const yy = (H / rows) * k + 0.04; b.box(wood, L, 0.035, D, 0, yy, 0, 0, true); for (const s of [-1, 1]) b.box(br, 0.012, 0.1, 0.14, s * (L / 2 - 0.15), yy - 0.08, -D / 2 + 0.07); }
    return f;
  }
  b.box(mat, L, H, D - 0.02, 0, 0, -0.01);
  const n = Math.max(1, Math.round(L / 0.5)), w = L / n;
  for (let i = 0; i < n; i++) {
    const u = -L / 2 + w * (i + 0.5);
    if (style === 'glass') {
      const t = 0.045, gm = MAT.glass(); front(b, mat, u, 0.01, w, 0.02, zf, false); b.box(mat, w - 0.005, t, 0.025, u, H - t - 0.005, zf - 0.0125); b.box(mat, w - 0.005, t, 0.025, u, 0.005, zf - 0.0125); b.box(mat, t, H - 0.01, 0.025, u - w / 2 + t / 2 + 0.0025, 0.005, zf - 0.0125); b.box(mat, t, H - 0.01, 0.025, u + w / 2 - t / 2 - 0.0025, 0.005, zf - 0.0125);
      b.box(gm, w - 2 * t, H - 2 * t, 0.004, u, t, zf - 0.012); b.box(MAT.plain('#f0ebe0', 0.5), w - 0.04, 0.015, D - 0.06, u, H * 0.5, -0.02);
      for (let k = 0; k < 3; k++) b.cyl(MAT.ceramic('#f1ede4'), 0.095, 0.08, 0.016 * 3, u - 0.0 + (k - 1) * 0.001, H * 0.5 + 0.015, -0.02, 18);
      pullAt(b, pull, u + (i % 2 ? 1 : -1) * (w / 2 - 0.05), 0.08, zf, true, 0.12);
    } else { front(b, mat, u, 0.005, w, H - 0.01, zf); pullAt(b, pull, u + (i % 2 ? 1 : -1) * (w / 2 - 0.05), 0.09, zf, pull !== 'cup', 0.1); }
  }
  return f;
}
/** hanging shelf item helpers (placed in world coords with a fresh frame) */
const jarAt = (b, x, y, z, r, h, body, lid) => { b.cyl(body, r, r, h, x, y, z, 16); b.cyl(lid || brass(), r * 0.92, r * 0.92, 0.02, x, y + h, z, 16); };

// ------------------------------------------------------------------------------------------------
// appliances
// ------------------------------------------------------------------------------------------------
function hob(b, kind, x, y, z, ry, { w = 0.6, d = 0.52, burners = 4 } = {}) {
  b.at(x, y, z, ry); const glassHob = kind !== 'steel', base = glassHob ? blackM() : steel(), grate = MAT.plain('#0f0f10', 0.5, 0.6);
  b.box(base, w, 0.016, d, 0, 0, 0);
  const pts = burners === 2 ? [[-w / 4, 0], [w / 4, 0]] : [[-w / 4, -d / 4], [w / 4, -d / 4], [-w / 4, d / 4], [w / 4, d / 4]];
  if (kind === 'induction') { for (const [u, v] of pts) { b.cyl(MAT.plain('#3a3b40', 0.3), 0.09, 0.09, 0.003, u, 0.016, v, 28); b.cyl(MAT.plain('#15161a', 0.3), 0.07, 0.07, 0.004, u, 0.016, v, 28); } return; }
  for (const [u, v] of pts) { b.cyl(brass(), 0.05, 0.05, 0.014, u, 0.016, v, 20); b.cyl(MAT.plain('#222', 0.5), 0.03, 0.03, 0.01, u, 0.03, v, 16); for (let k = 0; k < 4; k++) b.box(grate, 0.2, 0.012, 0.012, u, 0.052, v, (k * Math.PI) / 4 + 0.0, false); b.cyl(grate, 0.075, 0.075, 0.006, u, 0.046, v, 20); }
  for (let k = 0; k < (burners === 2 ? 2 : 4); k++) b.cylc(kind === 'glass' ? steel() : blackM(), 0.017, 0.017, 0.02, -w / 2 + (k + 0.5) * (w / (burners === 2 ? 2 : 4)), 0.01, d / 2 - 0.0, 0, Math.PI / 2);
}
function hood(b, kind, x, y, z, ry, { w = 0.9, d = 0.5, topY = C0 } = {}) {
  b.at(x, y, z, ry); const m = kind === 'copper' ? copper() : kind === 'black' ? blackM() : steel();
  // truncated canopy + chimney to ceiling
  const g = new THREE.CylinderGeometry(0.2, 0.5, 0.26, 4, 1); g.rotateY(Math.PI / 4); g.scale(w / 0.707 * 0.7, 1, d / 0.707 * 0.7);
  b.put(g, m, 0, 0.13, 0); b.box(m, w, 0.03, d, 0, 0, 0);
  const cw = Math.min(0.34, w * 0.4), ch = topY - y - 0.26; b.box(m, cw, ch, cw * 0.85, 0, 0.26, -d / 2 + cw * 0.5 + 0.02);
  if (kind === 'copper') b.box(brass(), w * 0.8, 0.02, 0.01, 0, 0.02, d / 2 - 0.12);
  b.box(MAT.plain('#fff3d8', 0.5), 0.1, 0.005, 0.08, w / 4, -0.003, 0.0); b.box(MAT.plain('#fff3d8', 0.5), 0.1, 0.005, 0.08, -w / 4, -0.003, 0.0);
}
function tap(b, kind, x, y, z, ry) {
  b.at(x, y, z, ry); const m = kind === 'black' ? blackM() : kind === 'brass' ? brass() : steel();
  b.cyl(m, 0.026, 0.03, 0.03, 0, 0, 0, 16); b.cyl(m, 0.012, 0.012, 0.3, 0, 0.03, 0, 12);
  const g = new THREE.TorusGeometry(0.1, 0.011, 8, 24, Math.PI); b.put(g, m, 0, 0.33, 0.1, Math.PI / 2, 0, 0); // arc toward +z
  b.cyl(m, 0.011, 0.011, 0.1, 0, 0.23, 0.2, 10); b.box(m, 0.07, 0.012, 0.012, 0.04, 0.17, 0);
}
function fridge(b, kind, x, z, ry, { W = 0.78, D = 0.7, H = 1.85 } = {}) {
  b.at(x, F0, z, ry); const body = kind === 'black' ? blackM() : kind === 'cream' ? paint('#e9dfc7', 0.25) : steel(); const hm = kind === 'cream' ? brass() : steel();
  b.box(dark(), W - 0.04, 0.06, D - 0.1, 0, 0, 0); b.rbox(body, W, H - 0.06, D, 0.02, 0, 0.06, 0);
  b.box(dark(), W - 0.02, 0.004, 0.004, 0, 0.06 + (H - 0.06) * 0.35, D / 2); b.box(dark(), 0.004, (H - 0.06) * 0.65, 0.004, 0, 0.06 + (H - 0.06) * 0.35, D / 2);
  for (const s of [-1, 1]) b.cylc(hm, 0.011, 0.011, 0.5, s * 0.045, 1.1 + 0.25, D / 2 + 0.03, 0, 0, 0, 10);
  b.cylc(hm, 0.011, 0.011, 0.4, 0, 0.62, D / 2 + 0.03, 0, 0, Math.PI / 2, 10);
}

// ------------------------------------------------------------------------------------------------
// COLD KITCHEN  (plan: crops/gf_A px x548-930 y1232-1455; south run 12'-5", hob run on east wall)
// ------------------------------------------------------------------------------------------------
const kc = (ctx) => { const A = ctx.A; return { xw: A(548, 0)[0] + 0.17, xe: A(930, 0)[0] - 0.17, zn: A(0, 1232)[1] + 0.115, zs: A(0, 1455)[1] - 0.17, wall: A(930, 0)[0] - 0.115 }; };
const SINK_C = (k) => (k.xw + 0.5 + 0.45); // sink module centre (under window 1)
const coldBase = (topKind, pull, topPull) => (ctx) => {
  const k = kc(ctx), b = new B(), mat = ctx.mats.slot('joinery.coldk'), top = TOPS[topKind]();
  const sc = SINK_C(k);
  cab(b, { axis: 'x', from: k.xw, to: k.xe, back: k.zs, front: -1, D: 0.6, mat, top, pull, mods: [['d1', 0.5], ['sink', 0.9], ['dr3', 0.6], ['d2', 0.8], ['dr3', 0.6], ['d2', null]], sink: { a0: sc - 0.34, a1: sc + 0.34, p0: k.zs - 0.5, p1: k.zs - 0.12, d: 0.2 } });
  cab(b, { axis: 'z', from: k.zn + 0.6, to: k.zs - 0.6, back: k.xe, front: -1, D: 0.6, mat, top, pull, mods: [['dd', 0.72], ['d1', null]] });
  cab(b, { axis: 'x', from: -9.15, to: k.xe, back: k.zn, front: 1, D: 0.6, mat, top, pull, mods: [['dr3', 0.55], ['d2', 0.75], ['d1', null]] });
  return b.out('coldk-base');
};
layer('furn.coldk.base', G, 'Cold kitchen', 'Base cabinets & worktop', [
  ['marble', 'Olive shaker, marble top, brass bars', coldBase('marble', 'bar'), '#e6dfd0'],
  ['teak', 'Olive shaker, teak butcher top, knobs', coldBase('teak', 'knob'), '#a37653'],
  ['granite', 'Olive shaker, honed granite, cup pulls', coldBase('granite', 'cup'), '#6f716f'],
]);

const coldApp = (kind, tapKind) => (ctx) => {
  const k = kc(ctx), b = new B(), H = F0 + 0.9;
  const hz = k.zn + 0.6 + 0.36;
  hob(b, kind === 'steel' ? 'steel' : 'glass', k.xe - 0.3, H, hz, -Math.PI / 2, { w: 0.6, d: 0.52, burners: 4 });
  hood(b, kind === 'brass' ? 'copper' : kind === 'black' ? 'black' : 'steel', k.xe - 0.25, F0 + 1.62, hz, -Math.PI / 2, { w: 0.9, d: 0.5 });
  tap(b, tapKind, SINK_C(k), H, k.zs - 0.09, Math.PI);
  fridge(b, kind === 'brass' ? 'cream' : kind === 'black' ? 'black' : 'steel', -9.56, k.zn + 0.355, 0);
  return b.out('coldk-appliances');
};
layer('furn.coldk.appliances', G, 'Cold kitchen', 'Hob, hood, tap & fridge', [
  ['steel', 'Stainless hob, chimney hood & fridge', coldApp('steel', 'steel'), '#bfc2c3'],
  ['black', 'Black glass hob, black hood & fridge', coldApp('black', 'black'), '#15161a'],
  ['brass', 'Copper hood, brass tap, cream fridge', coldApp('brass', 'brass'), '#b8733a'],
]);

// wall units / open shelves (north wall above the corner run + east wall south of the hood)
const coldUppers = (style) => (ctx) => {
  const k = kc(ctx), b = new B(), mat = paint(IVORY, 0.5), y0 = F0 + 1.45, pull = style === 'glass' ? 'cup' : 'knob';
  const runs = [{ axis: 'x', from: -9.15, to: k.xe, back: k.zn, front: 1 }, { axis: 'z', from: k.zn + 0.6 + 0.9, to: k.zs, back: k.xe, front: -1 }];
  for (const r of runs) upper(b, { ...r, y0, mat, style, pull, H: style === 'open' ? 0.8 : 0.72, D: style === 'open' ? 0.26 : 0.33 });
  const g = b.out('coldk-uppers');
  if (style === 'open') { // brass pots, jars & plates on the timber shelves
    const items = [['brass_pot_01', 0.3], ['brass_pot_02', 0.3], ['brass_pot_01', 0.22], ['antique_ceramic_vase_01', 0.26], ['wooden_bowl_02', 0.16], ['brass_pot_02', 0.26]];
    const put = (i, x, y, z, ry = 0) => { const [n, hh] = items[i % items.length]; g.add(glb(n, { pos: [x, z], y, ry, w: n === 'brass_pot_02' ? hh : undefined, h: n === 'brass_pot_02' ? undefined : hh })); };
    const rowsY = [F0 + 1.45 + 0.075, F0 + 1.45 + 0.8 / 2 + 0.075];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) put(i + r * 2, -8.95 + i * 0.45, rowsY[r] - 0.0, k.zn + 0.14, 0);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 2; i++) put(i + r + 1, k.xe - 0.14, rowsY[r], k.zs - 0.25 - i * 0.4, -Math.PI / 2);
  }
  return g;
};
layer('furn.coldk.uppers', G, 'Cold kitchen', 'Wall units & shelves', [
  ['ivory', 'Ivory shaker wall units', coldUppers('shaker'), '#e7dfcd'],
  ['glass', 'Ivory glass-front cabinets', coldUppers('glass'), '#f0ebe0'],
  ['open', 'Open teak shelves with brass pots', coldUppers('open'), '#a07050'],
]);

const coldSplash = (kind) => (ctx) => {
  const k = kc(ctx), b = new B(); const m = kind === 'marble' ? marbleMat('#f2eee6') : tileMat(kind === 'sage' ? '#8d9b7b' : '#e7dcc6', 0.1, 0.18);
  const y = F0 + 0.9, h = 0.6, t = 0.012;
  b.box(m, 1.767, h, t, (-9.15 + k.xe) / 2, y, k.zn + t / 2, 0, true);                 // north
  b.box(m, k.zs - (k.zn + 0.6), h, t, k.wall - t / 2, y, (k.zn + 0.6 + k.zs) / 2, Math.PI / 2, true);  // east
  for (const [x0, x1] of [[k.xw, -11.43], [-10.08, -9.29], [-7.64, k.xe]]) b.box(m, x1 - x0, h, t, (x0 + x1) / 2, y, k.zs - t / 2, 0, true);
  return b.out('coldk-splash');
};
layer('furn.coldk.splash', G, 'Cold kitchen', 'Backsplash', [
  ['sage', 'Sage zellige tile', coldSplash('sage'), '#8d9b7b'],
  ['marble', 'White marble slab', coldSplash('marble'), '#efe9dd'],
  ['ivory', 'Ivory handmade tile', coldSplash('ivory'), '#e7dcc6'],
]);

const coldWindow = (kind) => (ctx) => {
  const A = ctx.A, k = kc(ctx), b = new B(), z = k.zs + 0.1; const wins = [[A(585, 0)[0], A(695, 0)[0]], [A(760, 0)[0], A(895, 0)[0]]];
  for (const [x0, x1] of wins) {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    if (kind === 'roman') { const lin = fab('#e4dac4'); b.box(lin, w - 0.06, 0.5, 0.02, cx, F0 + 1.9, z - 0.1, 0, true); b.box(brass(), w, 0.02, 0.03, cx, F0 + 2.36, z - 0.12); for (let i = 0; i < 3; i++) b.box(lin, w - 0.06, 0.02, 0.03, cx, F0 + 2.0 - i * 0.16 + 0.1, z - 0.095); }
    else if (kind === 'cafe') { const bp = pbr({ map: proc('blockprint', { bg: '#efe7d6', ink: INDIGO }), rough: 1, tint: '#ffffff' }); b.cylc(brass(), 0.008, 0.008, w + 0.06, cx, F0 + 1.75, z - 0.12, 0, 0, Math.PI / 2); b.box(bp, w - 0.05, 0.55, 0.012, cx, F0 + 1.2, z - 0.12, 0, true); for (let i = 0; i < 6; i++) b.box(bp, 0.02, 0.57, 0.016, cx - (w - 0.05) / 2 + (i + 0.5) * ((w - 0.05) / 6), F0 + 1.2, z - 0.12); }
    else { const sh = new THREE.MeshStandardMaterial({ color: '#f3eee2', roughness: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }); b.cylc(blackM(), 0.01, 0.01, w + 0.3, cx, F0 + 2.45, z - 0.1, 0, 0, Math.PI / 2); for (const s of [-1, 1]) b.box(sh, 0.34, 1.9, 0.02, cx + s * (w / 2 + 0.05), F0 + 0.55, z - 0.1, 0, true); }
  }
  return b.out('coldk-window');
};
layer('furn.coldk.window', G, 'Cold kitchen', 'Window dressing', [
  ['roman', 'Linen roman blinds', coldWindow('roman'), '#e4dac4'],
  ['cafe', 'Block-print café curtains', coldWindow('cafe'), INDIGO],
  ['sheer', 'Sheer cotton side panels', coldWindow('sheer'), '#f3eee2'],
]);

const mangoBowl = (g, x, y, z) => {
  g.add(glb('wooden_bowl_01', { pos: [x, z], y, w: 0.32 })); const b = new B(); const cols = ['#e8a62c', '#d9852a', '#9aa832', '#e8b63c', '#c9772a'];
  cols.forEach((c, i) => { const a = (i / 5) * Math.PI * 2; b.sph(MAT.plain(c, 0.42), 0.05, x + Math.cos(a) * 0.07, y + 0.085 + (i % 2) * 0.012, z + Math.sin(a) * 0.07, 1.05, 0.88, 0.8, 14); }); b.sph(MAT.plain('#e8a62c', 0.42), 0.05, x, y + 0.115, z, 1.05, 0.88, 0.8, 14);
  g.add(b.out('mangoes'));
};
const board = (b, x, y, z, ry = 0) => { const w = pbr({ tex: 'teak_veneer', size: 1.2, tint: '#b08560', rough: 0.55 }); b.box(w, 0.4, 0.025, 0.26, x, y, z, ry, true); b.cylc(w, 0.02, 0.02, 0.025, x + Math.cos(ry) * 0.2, y + 0.0125, z - Math.sin(ry) * 0.2, 0, Math.PI / 2, 0, 12); };
const coldDecor = (kind) => (ctx) => {
  const k = kc(ctx), g = group('coldk-decor'), H = F0 + 0.9, y = H + 0.0; const sx = -9.0;
  if (kind === 'mango') {
    mangoBowl(g, sx, H, k.zs - 0.3); const b = new B(); board(b, -8.1, H, k.zs - 0.3, 0.1); jarAt(b, -7.75, H, k.zs - 0.15, 0.06, 0.18, MAT.ceramic('#d9cfb8'), brass()); jarAt(b, -7.58, H, k.zs - 0.2, 0.045, 0.14, MAT.ceramic('#c8b99a'), brass()); g.add(b.out('d1'));
    g.add(glb('tea_set_01', { pos: [k.xe - 0.3, k.zn + 0.28 + 0.0], y: H, w: 0.5, ry: 0 }));
  } else if (kind === 'baskets') {
    g.add(glb('wicker_basket_02', { pos: [-9.05, k.zs - 0.3], y: H, w: 0.4 })); g.add(glb('wicker_basket_01', { pos: [-8.35, k.zs - 0.3], y: H, w: 0.34, ry: 0.3 }));
    g.add(glb('wicker_basket_02', { pos: [-9.56, k.zn + 0.355], y: F0 + 1.85, w: 0.44, ry: 0 })); g.add(glb('wicker_basket_02', { pos: [-9.56 + 0.05, k.zn + 0.355], y: F0 + 1.85 + 0.22, w: 0.3, ry: 0.4 }));
    for (const [px, pz, n] of [[-8.7, k.zn + 0.3, 'planter_pot_clay'], [-8.2, k.zn + 0.28, 'planter_pot_clay']]) { g.add(glb(n, { pos: [px, pz], y: H, h: 0.14 })); g.add(glb('potted_plant_04', { pos: [px, pz], y: H + 0.12, h: 0.3 })); }
  } else {
    const b = new B(); jarAt(b, sx - 0.5, H, k.zs - 0.25, 0.07, 0.22, MAT.ceramic('#efe8d8'), MAT.plain('#3b2a1f', 0.6)); jarAt(b, sx - 0.3, H, k.zs - 0.22, 0.055, 0.17, MAT.ceramic('#efe8d8'), MAT.plain('#3b2a1f', 0.6)); jarAt(b, sx - 0.15, H, k.zs - 0.28, 0.065, 0.2, MAT.ceramic('#cbbfa5'), brass());
    g.add(b.out('d2')); g.add(glb('brass_pot_01', { pos: [-8.3, k.zs - 0.3], y: H, w: 0.3 })); g.add(glb('antique_ceramic_vase_01', { pos: [-7.66, k.zs - 0.2], y: H, h: 0.34 }));
    g.add(glb('vintage_oil_lamp', { pos: [k.xe - 0.2, k.zn + 0.25], y: H, h: 0.32 }));
  }
  return g;
};
layer('decor.coldk.counter', G, 'Cold kitchen', 'Counter styling', [
  ['mango', 'Mango bowl, board & jars', coldDecor('mango'), '#e8a62c'],
  ['baskets', 'Wicker baskets & herbs', coldDecor('baskets'), '#c9a56a'],
  ['jars', 'Ceramic jars, brass pot & lamp', coldDecor('jars'), '#efe8d8'],
]);

const coldRunner = (kind) => (ctx) => {
  const k = kc(ctx), g = group('coldk-rug'), pos = [-9.45, 6.45];
  if (kind === 'jute') g.add(rugMesh({ w: 2.5, d: 0.75, name: 'jute', args: {}, pos, y: F0, ry: 0 }));
  else if (kind === 'kilim') g.add(rugMesh({ w: 2.4, d: 0.8, name: 'dhurrie', args: { bg: '#e8dcc2', a: INDIGO, b: TERRA }, pos, y: F0, ry: Math.PI / 2 }));
  else { g.add(rugMesh({ w: 2.3, d: 0.8, name: 'rug', args: { bg: '#7a2f26', a: '#d9c8a0', b: INDIGO, c: TERRA }, pos, y: F0, ry: Math.PI / 2 })); g.add(glb('wooden_stool_01', { pos: [-10.55, k.zn + 0.6 + 0.35], y: F0, h: 0.45, ry: 0.5 })); }
  return g;
};
layer('decor.coldk.rug', G, 'Cold kitchen', 'Kitchen runner', [
  ['jute', 'Natural jute runner', coldRunner('jute'), '#b79a68'],
  ['kilim', 'Indigo & terracotta dhurrie', coldRunner('kilim'), INDIGO],
  ['persian', 'Red kilim runner + stool', coldRunner('persian'), '#7a2f26'],
]);

const domeShade = (ctx, [x, z], { drop = 1.1, r = 0.2, m, intensity = 14 }) => {
  const g = group('dome', [x, C0, z]), b = new B(); b.cylc(MAT.plain('#1a1a1a', 0.5), 0.004, 0.004, drop, 0, -drop / 2, 0, 0, 0, 0, 6);
  b.put(new THREE.CylinderGeometry(0.05, r, 0.17, 28, 1, true), m, 0, -drop - 0.085, 0); b.cyl(MAT.plain('#1a1a1a', 0.4), 0.03, 0.03, 0.04, 0, -drop + 0.0, 0, 10);
  g.add(b.out('dome')); fixture(ctx, [x, C0 - drop - 0.1, z], { parent: g, local: [0, -drop - 0.1, 0], intensity, distance: 9, bulb: 0.045 }); return g;
};
const domeMat = (c, metal) => new THREE.MeshStandardMaterial({ color: c, roughness: metal ? 0.3 : 0.7, metalness: metal ? 1 : 0, side: THREE.DoubleSide });
layer('light.coldk', G, 'Cold kitchen', 'Kitchen lighting', [
  ['rattan', 'Two rattan pendants', (ctx) => { const g = group('l'); for (const x of [-10.85, -8.4]) g.add(pendant(ctx, [x, 6.42], { drop: 1.15, r: 0.2, color: '#d9c08a', intensity: 12, dist: 7 })); return g; }, '#d9c08a'],
  ['brass', 'Brass dome pendants', (ctx) => { const g = group('l'); const m = domeMat('#ae9058', true); for (const x of [-10.85, -8.4]) g.add(domeShade(ctx, [x, 6.42], { drop: 1.1, r: 0.21, m, intensity: 12 })); return g; }, '#ae9058'],
  ['downlights', 'Downlights + under-cabinet glow', (ctx) => { const k = kc(ctx), g = group('l'); g.add(recessed(ctx, [[-10.7, 6.2], [-8.9, 6.2], [-9.8, 5.7], [-8.2, 6.8]], 0, { intensity: 4, distance: 5 })); const b = new B(); b.box(MAT.emissive(0xffd9a0, 1.6), 1.6, 0.012, 0.03, -8.45, F0 + 1.43, k.zn + 0.2); g.add(b.out('strip', false)); return g; }, '#fff0cf'],
]);
layer('fans.coldk', G, 'Cold kitchen', 'Ceiling fan', [
  ['timber', 'Compact timber-blade fan', (ctx) => { const g = group('f'); g.add(ceilingFan(ctx, [-9.5, 6.4], 0, { span: 1.05, drop: 0.3 })); return g; }, '#6a4228'],
  ['modern', 'Modern 3-blade fan (GLB)', (ctx) => { const g = group('f'); g.add(glb('ceiling_fan', { pos: [-9.5, 6.4], y: C0 - 0.42, w: 1.1, onLoad: (gg, wrap) => ctx.addFan(wrap, 5) })); return g; }, '#2a2420'],
]);

// ------------------------------------------------------------------------------------------------
// HOT (SERVICE) KITCHEN – open with mosquito nets.  Long counters (16'-8"), sink + drainer on the west, double hob on the south run,
// service table island, back wall carrying splashback, hood and shelves.
// ------------------------------------------------------------------------------------------------
const hk = (ctx) => { const A = ctx.A; return { xw: A(55, 0)[0] + 0.1, xe: A(548, 0)[0] + 0.115, zs: A(0, 1468)[1] - 0.17, zn: A(0, 1175)[1] + 0.06, hobx: A(320, 0)[0], isl: A(305, 1240) }; };
const hkMat = (ctx, kind) => (kind === 'greige' ? ctx.mats.slot('joinery.hotk') : paint(OLIVE, 0.5));
const SOUTH_RUN = (K) => ({ axis: 'x', from: K.xw + 0.65, to: K.xe, back: K.zs, front: -1, D: 0.62 });
const hotCounters = (kind, topKind, pull) => (ctx) => {
  const K = hk(ctx), b = new B(), mat = hkMat(ctx, kind), top = TOPS[topKind](), H = F0 + 0.9;
  const hx = K.hobx;
  // south run: split around the hob unit (0.9 m, centred on the hob)
  const s0 = K.xw + 0.65; const pre = hx - 0.45 - s0;
  cab(b, { ...SOUTH_RUN(K), mat, top, pull, mods: [['d2', 0.8], ['dr3', 0.6], ['d1', pre - 1.4], ['dd', 0.9], ['dr3', 0.6], ['d2', 0.8], ['dr3', 0.6], ['d1', null]] });
  // west run with double-bowl sink + drainer
  cab(b, { axis: 'z', from: K.zn, to: K.zs, back: K.xw, front: 1, D: 0.65, mat, top, pull, mods: [['d2', 0.58], ['sink', 1.4], ['dr3', 0.62], ['d2', null]], sink: { a0: 5.05, a1: 5.98, p0: K.xw + 0.08, p1: K.xw + 0.56, d: 0.2, double: true } });
  // drainer plate with grooves
  const dpx = K.xw + 0.32; b.at(0, 0, 0, 0); b.box(steel(), 0.5, 0.004, 0.46, dpx, H, 6.22); for (let i = 0; i < 7; i++) b.box(dark(), 0.38, 0.002, 0.008, dpx, H + 0.004, 6.03 + i * 0.065);
  // back wall behind the south run (plaster) carrying splash, hood & shelves; low upstand at the west net
  b.box(paint('#e6dfcf', 0.8), K.xe - (K.xw - 0.05), 2.55, 0.12, (K.xw - 0.05 + K.xe) / 2, F0, K.zs + 0.06);
  b.box(paint('#e6dfcf', 0.8), 0.06, 0.45, 3.4, K.xw - 0.02, H, (K.zn + K.zs) / 2);
  // under-counter sill / baseboard trim at the net
  return b.out('hotk-counters');
};
layer('furn.hotk.counters', G, 'Hot kitchen (service)', 'Counters, sink & back wall', [
  ['greige', 'Mushroom greige, white quartz', hotCounters('greige', 'quartz', 'bar'), '#b5ad99'],
  ['olive', 'Deep olive, marble top', hotCounters('olive', 'marble', 'cup'), OLIVE],
  ['olive_teak', 'Olive with teak worktop', hotCounters('olive', 'teak', 'knob'), '#a37653'],
]);

const hotSplash = (color, tile, rough) => (ctx) => {
  const K = hk(ctx), b = new B(), m = tileMat(color, tile, rough), y = F0 + 0.9, t = 0.012;
  b.box(m, K.xe - (K.xw + 0.65), 1.1, t, (K.xw + 0.65 + K.xe) / 2, y, K.zs - 0.0 - t / 2, 0, true);
  b.box(m, 3.35, 0.45, t, K.xw + t / 2 + 0.05, y, (K.zn + K.zs) / 2, Math.PI / 2, true);
  return b.out('hotk-splash');
};
layer('furn.hotk.splash', G, 'Hot kitchen (service)', 'Easy-clean splashback', [
  ['greige', 'Greige glazed tile', hotSplash('#b8ad99', 0.15, 0.2), '#b8ad99'],
  ['teal', 'Deep teal glazed tile', hotSplash('#2f6f72', 0.1, 0.12), PETROL],
  ['ivory', 'Ivory gloss tile', hotSplash('#ece4d2', 0.1, 0.12), '#ece4d2'],
]);

const hotHob = (kind, n) => (ctx) => { const K = hk(ctx), b = new B(); hob(b, kind, K.hobx, F0 + 0.9, K.zs - 0.31, Math.PI, { w: 0.86, d: 0.5, burners: n }); return b.out('hotk-hob'); };
layer('furn.hotk.hob', G, 'Hot kitchen (service)', 'Double hob', [
  ['steel', 'Stainless double-burner hob', hotHob('steel', 2), '#bfc2c3'],
  ['glass', 'Black glass 4-burner hob', hotHob('glass', 4), '#15161a'],
  ['induction', 'Induction cooktop', hotHob('induction', 4), '#3a3b40'],
]);
const hotHood = (kind) => (ctx) => { const K = hk(ctx), b = new B(); hood(b, kind, K.hobx, F0 + 1.7, K.zs - 0.3, Math.PI, { w: 0.95, d: 0.55 }); return b.out('hotk-hood'); };
layer('furn.hotk.hood', G, 'Hot kitchen (service)', 'Extractor hood', [
  ['steel', 'Stainless chimney hood', hotHood('steel'), '#bfc2c3'],
  ['copper', 'Copper chimney hood', hotHood('copper'), '#b8733a'],
  ['black', 'Matt black hood', hotHood('black'), '#15161a'],
]);
const hotTap = (kind) => (ctx) => { const K = hk(ctx), b = new B(); tap(b, kind, K.xw + 0.1, F0 + 0.9, 5.52, Math.PI / 2); return b.out('hotk-tap'); };
layer('furn.hotk.tap', G, 'Hot kitchen (service)', 'Sink tap', [
  ['steel', 'Steel gooseneck tap', hotTap('steel'), '#bfc2c3'],
  ['brass', 'Brass bridge tap', hotTap('brass'), '#ae9058'],
  ['black', 'Matt black tap', hotTap('black'), '#15161a'],
]);

// service table island (plan x260-350, y1175-1305) with overhang for stools on its west face
const hotIsland = (kind) => (ctx) => {
  const K = hk(ctx), b = new B(), mat = hkMat(ctx, kind === 'steel' ? 'olive' : 'greige'); const cx = K.isl[0] + 0.1, back = cx - 0.45, z0 = 4.5, z1 = 5.98;
  cab(b, { axis: 'z', from: z0, to: z1, back, front: 1, D: 0.8, mat, top: null, topT: 0.05, H: 0.9, pull: 'bar', mods: [['dr3', 0.62], ['d2', null]] });
  b.at(0, 0, 0, 0);
  const tm = kind === 'butcher' ? pbr({ tex: 'teak_veneer', size: 1.2, tint: '#a37653', rough: 0.5 }) : kind === 'steel' ? steel() : marbleMat('#f2eee6');
  const r = kind === 'marble' ? 0.16 : kind === 'steel' ? 0.012 : 0.03, th = kind === 'butcher' ? 0.07 : 0.045;
  b.rbox(tm, 1.12, th, z1 - z0 + 0.1, r, back + 0.4 - 0.14, F0 + 0.9 - 0.05 - 0.0, (z0 + z1) / 2);
  if (kind === 'steel') b.cylc(brass(), 0.012, 0.012, 1.3, back + 0.8 + 0.06, F0 + 0.62, (z0 + z1) / 2, 0, Math.PI / 2, 0, 10), b.cylc(brass(), 0.012, 0.012, 1.3, back + 0.8 + 0.06, F0 + 0.62, (z0 + z1) / 2, 0, Math.PI / 2, 0, 10);
  const g = b.out('island');
  if (kind !== 'steel') g.add(glb('wooden_bowl_01', { pos: [back + 0.5, 5.2], y: F0 + 0.95, w: 0.3 }));
  return g;
};
layer('furn.hotk.service', G, 'Hot kitchen (service)', 'Service table', [
  ['butcher', 'Greige base, teak butcher top', hotIsland('butcher'), '#a37653'],
  ['steel', 'Olive base, steel prep top', hotIsland('steel'), '#bfc2c3'],
  ['marble', 'Greige base, rounded marble top', hotIsland('marble'), '#efe9dd'],
]);

const stoolB = (b, x, z, h, kind) => {
  const wood = kind === 'cane' ? pbr({ tex: 'dark_wood', size: 1.2, rough: 0.55 }) : pbr({ tex: 'teak_veneer', size: 1.2, tint: '#9a6c48', rough: 0.55 });
  b.at(x, F0, z, 0);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.put(new THREE.CylinderGeometry(0.016, 0.012, h - 0.04, 8), wood, sx * 0.11, (h - 0.04) / 2, sz * 0.11, 0, sz * 0.07, -sx * 0.07); }
  b.cylc(wood, 0.13, 0.13, 0.012, 0, h * 0.35, 0, 0, 0, 0, 16); b.cyl(kind === 'cane' ? MAT.cane() : wood, 0.17, 0.17, 0.045, 0, h - 0.045, 0, 24);
  if (kind === 'cane') b.cyl(fab('#d6c9ab'), 0.145, 0.145, 0.02, 0, h, 0, 24);
};
const hotStools = (kind) => (ctx) => {
  const K = hk(ctx), g = group('stools'), x = K.isl[0] - 0.72; const zs = [4.78, 5.24, 5.7];
  if (kind === 'glb') for (const z of zs) g.add(glb('bar_chair_round_01', { pos: [x, z], y: F0, h: 0.75, ry: Math.PI / 2 }));
  else { const b = new B(); for (const z of zs) stoolB(b, x, z, 0.65, kind); g.add(b.out('stools')); }
  return g;
};
layer('furn.hotk.stools', G, 'Hot kitchen (service)', 'Stools at the service table', [
  ['teak', 'Teak round stools', hotStools('teak'), '#9a6c48'],
  ['cane', 'Cane-top stools', hotStools('cane'), '#c9a56a'],
  ['glb', 'Cushioned bar stools', hotStools('glb'), '#394537'],
]);

const hotShelves = (kind) => (ctx) => {
  const K = hk(ctx), b = new B(), zs = K.zs, y0 = F0 + 1.5; const segs = [[K.xw + 0.8, K.hobx - 0.65], [K.hobx + 0.65, K.xe - 0.1]];
  const g = new THREE.Group(); g.name = 'hotk-shelves';
  if (kind === 'cabinets') { for (const [a, c] of segs) upper(b, { axis: 'x', from: a, to: c, back: zs, front: -1, y0: F0 + 1.55, H: 0.75, D: 0.33, mat: paint('#c9c0ac', 0.5), style: 'shaker', pull: 'bar' }); g.add(b.out('hk-wallunits')); return g; }
  if (kind === 'steel') {
    const st = steel(); for (const [a, c] of segs) { b.cylc(st, 0.012, 0.012, c - a, (a + c) / 2, F0 + 1.95, zs - 0.12, 0, 0, Math.PI / 2, 10); b.box(st, c - a, 0.02, 0.26, (a + c) / 2, F0 + 1.45, zs - 0.15); b.box(st, 0.015, 0.5, 0.015, a + 0.05, F0 + 1.45, zs - 0.12); b.box(st, 0.015, 0.5, 0.015, c - 0.05, F0 + 1.45, zs - 0.12);
      for (let i = 0; i < 4; i++) { const x = a + 0.25 + i * ((c - a - 0.4) / 3); b.cylc(st, 0.004, 0.004, 0.16, x, F0 + 1.87, zs - 0.12, 0, 0, 0, 6); } }
    g.add(b.out('hk-rack'));
    segs.forEach(([a, c], j) => { g.add(glb('brass_pot_01', { pos: [a + 0.3, zs - 0.14], y: F0 + 1.47, w: 0.3 })); g.add(glb('brass_pot_02', { pos: [c - 0.35, zs - 0.15], y: F0 + 1.47, w: 0.34 })); g.add(glb('brass_pot_01', { pos: [(a + c) / 2, zs - 0.15], y: F0 + 1.47, w: 0.24 })); });
    return g;
  }
  for (const [a, c] of segs) upper(b, { axis: 'x', from: a, to: c, back: zs, front: -1, y0, H: 0.8, D: 0.26, style: 'open', rows: 2 });
  g.add(b.out('hk-shelves'));
  segs.forEach(([a, c], j) => { const n = Math.floor((c - a) / 0.42); for (let i = 0; i < n; i++) { const x = a + 0.25 + i * ((c - a - 0.4) / Math.max(1, n - 1)); const nm = ['brass_pot_01', 'antique_ceramic_vase_01', 'brass_pot_02', 'ceramic_vase_01'][(i + j) % 4]; g.add(glb(nm, { pos: [x, zs - 0.13], y: y0 + 0.075 + ((i + j) % 2) * 0, h: nm === 'brass_pot_02' ? undefined : 0.26, w: nm === 'brass_pot_02' ? 0.3 : undefined })); if (i % 2 === 0) g.add(glb('wicker_basket_02', { pos: [x, zs - 0.13], y: y0 + 0.4 + 0.075, w: 0.3 })); } });
  return g;
};
layer('furn.hotk.shelves', G, 'Hot kitchen (service)', 'Shelving', [
  ['timber', 'Open timber shelves with brass', hotShelves('timber'), '#a07050'],
  ['steel', 'Steel rail, pots & rack', hotShelves('steel'), '#bfc2c3'],
  ['cabinets', 'Greige wall cabinets', hotShelves('cabinets'), '#c9c0ac'],
]);

const hotDecor = (kind) => (ctx) => {
  const K = hk(ctx), g = group('hk-decor'), H = F0 + 0.9, zc = K.zs - 0.32, b = new B();
  const L = [K.xw + 1.0, K.xw + 1.9], R = [K.hobx + 0.7, K.hobx + 1.6, K.hobx + 2.3];
  if (kind === 'brass') { g.add(glb('brass_pot_01', { pos: [L[0], zc], y: H, w: 0.34 })); g.add(glb('brass_pot_02', { pos: [R[0], zc], y: H, w: 0.34 })); g.add(glb('brass_pot_01', { pos: [R[1], zc], y: H, w: 0.26 })); g.add(glb('wooden_bowl_01', { pos: [L[1], zc], y: H, w: 0.3 })); jarAt(b, R[2], H, zc, 0.07, 0.22, steel(), steel()); }
  else if (kind === 'jars') { for (let i = 0; i < 6; i++) jarAt(b, L[0] + i * 0.15 - 0.2, H, zc, 0.055, 0.18 + (i % 2) * 0.04, MAT.ceramic(i % 2 ? '#efe8d8' : '#cbbfa5'), MAT.plain('#3b2a1f', 0.6)); g.add(glb('wicker_basket_02', { pos: [R[0], zc], y: H, w: 0.4 })); g.add(glb('wicker_basket_01', { pos: [R[1], zc], y: H, w: 0.36, ry: 0.4 })); jarAt(b, R[2], H, zc, 0.08, 0.26, MAT.ceramic('#d9cfb8'), brass()); }
  else { g.add(glb('tea_set_01', { pos: [L[1], zc], y: H, w: 0.6 })); g.add(glb('vintage_oil_lamp', { pos: [L[0], zc], y: H, h: 0.34 })); board(b, R[0], H, zc, 0.05); g.add(glb('antique_ceramic_vase_01', { pos: [R[1], zc], y: H, h: 0.36 })); g.add(glb('wooden_bowl_02', { pos: [R[2], zc], y: H, w: 0.2 })); }
  g.add(b.out('d'));
  return g;
};
layer('decor.hotk.counter', G, 'Hot kitchen (service)', 'Counter styling', [
  ['brass', 'Brass & copper cookware', hotDecor('brass'), '#ae9058'],
  ['jars', 'Spice jars & baskets', hotDecor('jars'), '#c9b690'],
  ['tea', 'Tea set, lamp & board', hotDecor('tea'), '#efe8d8'],
]);
const hotRug = (kind) => (ctx) => { const K = hk(ctx), g = group('hk-rug'), pos = [K.hobx, K.zs - 1.15];
  if (kind === 'jute') g.add(rugMesh({ w: 2.4, d: 0.85, name: 'jute', args: {}, pos, y: F0 }));
  else if (kind === 'dhurrie') g.add(rugMesh({ w: 2.5, d: 0.85, name: 'dhurrie', args: { bg: '#e8dcc2', a: OLIVE, b: TERRA }, pos, y: F0, ry: Math.PI / 2 }));
  else g.add(rugMesh({ w: 2.5, d: 0.85, name: 'rug', args: { bg: '#2f4a52', a: '#d9c8a0', b: '#b56c48', c: '#d9c8a0' }, pos, y: F0, ry: Math.PI / 2 }));
  return g; };
layer('decor.hotk.rug', G, 'Hot kitchen (service)', 'Floor mat', [
  ['jute', 'Natural jute mat', hotRug('jute'), '#b79a68'],
  ['dhurrie', 'Olive & terracotta dhurrie', hotRug('dhurrie'), OLIVE],
  ['kilim', 'Petrol kilim runner', hotRug('kilim'), '#2f4a52'],
]);

layer('light.hotk', G, 'Hot kitchen (service)', 'Service-kitchen lighting', [
  ['rattan', 'Two rattan pendants over the table', (ctx) => { const K = hk(ctx), g = group('l'); for (const z of [4.85, 5.6]) g.add(pendant(ctx, [K.isl[0] + 0.1, z], { drop: 1.2, r: 0.2, color: '#d9c08a', intensity: 12, dist: 7 })); g.add(recessed(ctx, [[K.hobx, K.zs - 0.9]], 0, { intensity: 4, distance: 5 })); return g; }, '#d9c08a'],
  ['brass', 'Brass dome pendants', (ctx) => { const K = hk(ctx), g = group('l'), m = domeMat('#ae9058', true); for (const z of [4.85, 5.6]) g.add(domeShade(ctx, [K.isl[0] + 0.1, z], { drop: 1.15, r: 0.22, m, intensity: 12 })); g.add(recessed(ctx, [[K.hobx, K.zs - 0.9]], 0, { intensity: 4, distance: 5 })); return g; }, '#ae9058'],
  ['factory', 'Black factory domes + downlights', (ctx) => { const K = hk(ctx), g = group('l'), m = domeMat('#1b1c1f', false); for (const z of [4.85, 5.6]) g.add(domeShade(ctx, [K.isl[0] + 0.1, z], { drop: 1.15, r: 0.24, m, intensity: 12 })); g.add(recessed(ctx, [[K.hobx - 1.4, K.zs - 0.9], [K.hobx + 1.4, K.zs - 0.9]], 0, { intensity: 4, distance: 5 })); return g; }, '#1b1c1f'],
]);
layer('fans.hotk', G, 'Hot kitchen (service)', 'Ceiling fans', [
  ['timber', 'Two timber-blade fans', (ctx) => { const K = hk(ctx), g = group('f'); g.add(ceilingFan(ctx, [K.xe - 1.2, 6.0], 0)); g.add(ceilingFan(ctx, [K.xw + 1.6, 3.7], 0)); return g; }, '#6a4228'],
  ['modern', 'Two modern fans', (ctx) => { const K = hk(ctx), g = group('f'); for (const [x, z] of [[K.xe - 1.2, 6.0], [K.xw + 1.6, 3.7]]) g.add(glb('ceiling_fan', { pos: [x, z], y: C0 - 0.5, w: 1.3, onLoad: (gg, wrap) => ctx.addFan(wrap, 5) })); return g; }, '#2a2420'],
]);

// ------------------------------------------------------------------------------------------------
// EXTERNAL PASSAGE  (open covered veranda strip north of the hot kitchen, nets on the north & west)
// ------------------------------------------------------------------------------------------------
const extZ = (ctx) => ctx.A(0, 1042)[1] + 0.3;
const extBench = (kind) => (ctx) => {
  const K = hk(ctx), z = extZ(ctx), g = group('ep-bench'), x = -16.0;
  if (kind === 'painted') { g.add(glb('painted_wooden_bench', { pos: [x, z + 0.1], y: F0, w: 1.5, ry: 0 })); g.add(glb('wicker_basket_02', { pos: [x - 0.45, z + 0.12], y: F0, w: 0.4 })); g.add(glb('wicker_basket_02', { pos: [x + 0.4, z + 0.12], y: F0, w: 0.36, ry: 0.5 })); g.add(glb('potted_plant_02', { pos: [x - 1.2, z], y: F0, h: 0.8 })); }
  else if (kind === 'teak') { const b = new B(), wood = pbr({ tex: 'teak_veneer', size: 1.2, tint: '#8a5a38', rough: 0.55 }); b.at(x, F0, z + 0.2, 0);
    for (let i = 0; i < 7; i++) b.box(wood, 1.6, 0.03, 0.05, 0, 0.42, -0.22 + i * 0.075); for (const sx of [-0.7, 0.7]) { b.box(wood, 0.06, 0.42, 0.5, sx, 0, 0); b.box(wood, 0.05, 0.4, 0.04, sx, 0.42, -0.24); }
    for (let i = 0; i < 4; i++) b.box(wood, 1.6, 0.04, 0.03, 0, 0.62 + i * 0.07, -0.25, 0, true); b.rbox(fab(OLIVE), 1.4, 0.07, 0.46, 0.03, 0, 0.45, 0.0); b.rbox(fab(TERRA), 0.45, 0.4, 0.1, 0.05, -0.4, 0.5, -0.17, 0, -0.25);
    g.add(b.out('bench')); g.add(glb('potted_plant_01', { pos: [x + 1.2, z], y: F0, h: 1.1 })); g.add(glb('wicker_basket_01', { pos: [x - 0.5, z + 0.5], y: F0, w: 0.4 })); }
  else { g.add(glb('wooden_stool_01', { pos: [x - 0.35, z + 0.45], y: F0, h: 0.45, ry: 0.3 })); g.add(glb('wooden_stool_01', { pos: [x + 0.55, z + 0.45], y: F0, h: 0.45 })); g.add(glb('round_wooden_table_02', { pos: [x + 0.1, z + 0.4], y: F0, h: 0.55 })); g.add(glb('tea_set_01', { pos: [x + 0.1, z + 0.4], y: F0 + 0.56, w: 0.35 })); }
  return g;
};
layer('furn.extpass.seat', G, 'External passage', 'Utility seat by the net', [
  ['bench', 'Painted bench with baskets', extBench('painted'), '#5f7a8a'],
  ['teak', 'Teak slatted bench, olive cushion', extBench('teak'), '#8a5a38'],
  ['stools', 'Stools & little table', extBench('stools'), '#c9a56a'],
]);
const extPlants = (kind) => (ctx) => {
  const z = extZ(ctx) - 0.05, g = group('ep-plants'), x0 = -17.4;
  if (kind === 'boxes') { g.add(glb('planter_box_02', { pos: [-14.3, z], y: F0, w: 1.1, ry: 0 })); g.add(glb('planter_box_01', { pos: [-17.2, z + 0.05], y: F0, w: 0.9 })); g.add(glb('potted_plant_02', { pos: [-14.3, z], y: F0 + 0.2, h: 0.7 })); }
  else if (kind === 'clay') { for (const [x, h] of [[-17.3, 0.5], [-14.7, 0.6], [-13.7, 0.45]]) { g.add(glb('planter_pot_clay', { pos: [x, z], y: F0, h })); g.add(glb('potted_plant_04', { pos: [x, z], y: F0 + h - 0.05, h: 0.55 })); } g.add(glb('potted_plant_01', { pos: [-17.4, z + 0.8], y: F0, h: 1.3 })); }
  else { g.add(glb('potted_plant_01', { pos: [-17.3, z + 0.15], y: F0, h: 1.4 })); g.add(glb('potted_plant_02', { pos: [-14.4, z + 0.1], y: F0, h: 0.95 })); g.add(glb('potted_plant_02', { pos: [-13.5, z + 0.1], y: F0, h: 0.8, tint: '#c9d8b0' })); }
  return g;
};
layer('decor.extpass.plants', G, 'External passage', 'Planters', [
  ['boxes', 'Herb planter boxes', extPlants('boxes'), '#6f7f4a'],
  ['clay', 'Terracotta pots', extPlants('clay'), TERRA],
  ['lush', 'Leafy potted plants', extPlants('lush'), '#515C40'],
]);
const hangLantern = (ctx, x, z, model, h, drop = 1.3, intensity = 6) => { const g = group('hl', [x, C0, z]); const b = new B(); b.cylc(dark(), 0.004, 0.004, drop, 0, -drop / 2, 0, 0, 0, 0, 6); g.add(b.out('chain', false)); g.add(glb(model, { pos: [0, 0], y: -drop - h, h })); fixture(ctx, [x, C0 - drop - h * 0.5, z], { parent: g, local: [0, -drop - h * 0.5, 0], color: 0xffc27a, intensity, distance: 6, bulb: 0.03 }); return g; };
layer('light.extpass', G, 'External passage', 'Passage lanterns', [
  ['lantern', 'Two hanging lanterns', (ctx) => { const g = group('l'), z = extZ(ctx) + 0.5; for (const x of [-16.5, -13.8]) g.add(hangLantern(ctx, x, z, 'Lantern_01', 0.4)); return g; }, '#ae9058'],
  ['diya', 'Brass diya lanterns', (ctx) => { const g = group('l'), z = extZ(ctx) + 0.5; for (const x of [-16.5, -13.8]) g.add(hangLantern(ctx, x, z, 'brass_diya_lantern', 0.5, 1.1)); return g; }, '#ae9058'],
  ['rattan', 'Rattan pendants', (ctx) => { const g = group('l'), z = extZ(ctx) + 0.5; for (const x of [-16.5, -13.8]) g.add(pendant(ctx, [x, z], { drop: 1.0, r: 0.24, color: '#d9c08a', intensity: 10, dist: 6 })); return g; }, '#d9c08a'],
]);

// ------------------------------------------------------------------------------------------------
// KITCHEN PASSAGE (hall-side corridor between the hall niche, the cold kitchen door and the external passage)
// ------------------------------------------------------------------------------------------------
const passWall = (ctx) => ({ zN: ctx.A(0, 1232)[1] - 0.115, xE: ctx.A(930, 0)[0] + 0.115, xW: ctx.A(548, 0)[0] + 0.115 }); // exterior faces of the kitchen block
const tallUnit = (kind) => (ctx) => {
  const P = passWall(ctx), g = group('wp-tall'), z0 = 2.82, z1 = 3.7;
  if (kind === 'olive') { const b = new B(); cab(b, { axis: 'z', from: z0, to: z1, back: P.xW, front: 1, D: 0.62, H: 2.3, topT: 0.0001, mat: ctx.mats.slot('joinery.coldk'), top: null, pull: 'bar', mods: [['d2', null]] }); b.at(P.xW + 0.31, F0 + 2.3, (z0 + z1) / 2, 0); b.box(ctx.mats.slot('joinery.coldk'), 0.62, 0.03, z1 - z0 + 0.02, 0, 0, 0); g.add(b.out('tall')); }
  else if (kind === 'chinese') g.add(glb('chinese_cabinet', { pos: [P.xW + 0.28, (z0 + z1) / 2], y: F0, h: 2.1, ry: Math.PI / 2 }));
  else { g.add(glb('wooden_bookshelf_worn', { pos: [P.xW + 0.3, (z0 + z1) / 2], y: F0, h: 1.9, ry: Math.PI / 2 })); }
  return g;
};
layer('furn.wpass.tall', G, 'Kitchen passage', 'Tall unit (pantry)', [
  ['olive', 'Full-height olive pantry unit', tallUnit('olive'), '#737E60'],
  ['chinese', 'Carved painted cabinet', tallUnit('chinese'), '#8c3a2a'],
  ['shelf', 'Worn teak bookshelf', tallUnit('shelf'), '#795038'],
]);
const consoleAt = (kind) => (ctx) => {
  const P = passWall(ctx), g = group('wp-console'), x = -9.15, z = P.zN - 0.25;
  if (kind === 'classic') g.add(glb('ClassicConsole_01', { pos: [x, z], y: F0, h: 0.85, ry: Math.PI }));
  else if (kind === 'chinese') g.add(glb('chinese_console_table', { pos: [x, z], y: F0, h: 0.82, ry: Math.PI }));
  else g.add(glb('drawer_cabinet', { pos: [x, z], y: F0, h: 0.85, ry: Math.PI }));
  return g;
};
layer('furn.wpass.console', G, 'Kitchen passage', 'Console under the art', [
  ['classic', 'Carved teak console', consoleAt('classic'), '#795038'],
  ['chinese', 'Lacquered console', consoleAt('chinese'), '#8c3a2a'],
  ['drawers', 'Teak drawer cabinet', consoleAt('drawers'), '#8a5a38'],
]);
const consoleDecor = (kind) => (ctx) => {
  const P = passWall(ctx), g = group('wp-cdecor'), x = -9.15, z = P.zN - 0.25, y = F0 + 0.86;
  if (kind === 'lamp') { g.add(glb('vintage_oil_lamp', { pos: [x - 0.4, z], y, h: 0.45 })); g.add(glb('antique_ceramic_vase_01', { pos: [x + 0.4, z], y, h: 0.36 })); g.add(glb('wooden_bowl_02', { pos: [x, z], y, w: 0.18 })); }
  else if (kind === 'brass') { g.add(glb('brass_vase_02', { pos: [x - 0.4, z], y, h: 0.4 })); g.add(glb('brass_pot_01', { pos: [x + 0.35, z], y, w: 0.22 })); g.add(glb('brass_candleholders', { pos: [x, z], y, w: 0.4 })); }
  else { g.add(glb('wicker_basket_02', { pos: [x - 0.4, z], y, w: 0.34 })); g.add(glb('ceramic_vase_01', { pos: [x + 0.3, z], y, h: 0.34 })); g.add(glb('ceramic_vase_03', { pos: [x + 0.45, z], y, h: 0.3 })); g.add(glb('standing_picture_frame_01', { pos: [x - 0.05, z], y, h: 0.2, ry: Math.PI })); }
  return g;
};
layer('decor.wpass.console', G, 'Kitchen passage', 'Console styling', [
  ['lamp', 'Oil lamp & ceramic vase', consoleDecor('lamp'), '#d9cfb8'],
  ['brass', 'Brass vase, pot & candles', consoleDecor('brass'), '#ae9058'],
  ['basket', 'Basket, vases & photo', consoleDecor('basket'), '#c9a56a'],
]);
const passArt = (kind) => (ctx) => {
  const P = passWall(ctx), g = group('wp-art'), z = P.zN - 0.02, y = F0 + 1.8, ry = Math.PI;
  if (kind === 'botanical') { for (let i = 0; i < 3; i++) g.add(artFrame({ w: 0.36, h: 0.5, pos: [-9.7 + i * 0.55, y, z], ry, tex: 'botanical', args: { seed: i + 1 }, frame: '#2b1d14' })); }
  else if (kind === 'pichwai') g.add(artFrame({ w: 1.1, h: 0.8, pos: [-9.15, y - 0.05, z], ry, tex: 'pichwai', frame: '#6a4228' }));
  else { g.add(glb('ornate_mirror_01', { pos: [-9.15, z - 0.03], y: F0 + 1.15, w: 0.85, ry: Math.PI })); g.add(artFrame({ w: 0.4, h: 0.55, pos: [-10.1, y, z], ry, tex: 'abstract', frame: '#2b1d14' })); g.add(artFrame({ w: 0.4, h: 0.55, pos: [-8.2, y, z], ry, tex: 'botanical', args: { seed: 5 }, frame: '#2b1d14' })); }
  return g;
};
layer('decor.wpass.art', G, 'Kitchen passage', 'Wall art above console', [
  ['botanical', 'Botanical print trio', passArt('botanical'), '#4a5a3a'],
  ['pichwai', 'Pichwai panel', passArt('pichwai'), '#b56c48'],
  ['mirror', 'Antique mirror & prints', passArt('mirror'), '#ae9058'],
]);
const artworkWall = (kind) => (ctx) => {
  const P = passWall(ctx), g = group('wp-artwork'), x = P.xE + 0.02, z = ctx.A(0, 1300)[1], y = F0 + 1.75, ry = Math.PI / 2;
  if (kind === 'pichwai') g.add(artFrame({ w: 1.5, h: 1.05, pos: [x, y, z + 0.2], ry, tex: 'pichwai', frame: '#4a3020' }));
  else if (kind === 'abstract') g.add(artFrame({ w: 1.0, h: 1.3, pos: [x, y, z + 0.2], ry, tex: 'abstract', frame: '#1f1a15' }));
  else { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) g.add(artFrame({ w: 0.42, h: 0.56, pos: [x, y - 0.35 + j * 0.7, z - 0.1 + i * 0.6], ry, tex: 'botanical', args: { seed: 3 + i * 2 + j }, frame: '#2b1d14' })); }
  return g;
};
layer('decor.wpass.artwork', G, 'Kitchen passage', 'Artwork wall (kitchen east wall)', [
  ['pichwai', 'Pichwai panel', artworkWall('pichwai'), '#b56c48'],
  ['abstract', 'Abstract canvas', artworkWall('abstract'), INDIGO],
  ['gallery', 'Botanical gallery grid', artworkWall('gallery'), '#4a5a3a'],
]);
layer('light.wpass', G, 'Kitchen passage', 'Passage lighting', [
  ['sconces', 'Brass wall sconces + downlight', (ctx) => { const P = passWall(ctx), g = group('l'); for (const x of [-10.2, -8.1]) g.add(sconceAt(ctx, [x, F0 + 1.75, P.zN - 0.0], Math.PI)); g.add(recessed(ctx, [[-9.15, 3.9]], 0, { intensity: 5, distance: 6 })); return g; }, '#ae9058'],
  ['lanterns', 'Two hanging lanterns', (ctx) => { const g = group('l'); for (const x of [-10.9, -7.7]) g.add(hangLantern(ctx, x, 4.2, 'lantern_chandelier_01', 0.55, 1.2, 8)); return g; }, '#ae9058'],
  ['downlights', 'Recessed downlights', (ctx) => { const g = group('l'); g.add(recessed(ctx, [[-10.2, 3.9], [-8.6, 3.9], [-9.4, 4.55]], 0, { intensity: 5, distance: 6 })); return g; }, '#fff0cf'],
]);
function sconceAt(ctx, [x, y, z], ry) { // flat brass wall light, light sits 0.18 off the wall
  const g = group('sconce', [x, y, z], ry), b = new B(); b.box(brass(), 0.07, 0.16, 0.02, 0, -0.08, 0.01); b.cylc(brass(), 0.012, 0.012, 0.16, 0, 0, 0.09, 0, Math.PI / 2, 0, 8); b.put(new THREE.CylinderGeometry(0.05, 0.075, 0.16, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8dcc2, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffc27a, emissiveIntensity: 0.25 }), 0, 0.09, 0.16);
  g.add(b.out('s', false)); fixture(ctx, [x + Math.sin(ry) * 0.18, y + 0.05, z + Math.cos(ry) * 0.18], { parent: g, local: [0, 0.05, 0.18], color: 0xffcf94, intensity: 4, distance: 5, bulb: 0.025 }); return g;
}
layer('fans.wpass', G, 'Kitchen passage', 'Ceiling fan', [
  ['timber', 'Timber-blade fan', (ctx) => { const g = group('f'); g.add(ceilingFan(ctx, [-9.2, 3.7], 0)); return g; }, '#6a4228'],
  ['modern', 'Modern 3-blade fan', (ctx) => { const g = group('f'); g.add(glb('ceiling_fan', { pos: [-9.2, 3.7], y: C0 - 0.55, w: 1.3, onLoad: (gg, wrap) => ctx.addFan(wrap, 5) })); return g; }, '#2a2420'],
]);

// ------------------------------------------------------------------------------------------------
// HALL DECK  (red rectangle on the plan, north of the hall glazing). Local frame: s along the wall, t outward (away from the hall)
// ------------------------------------------------------------------------------------------------
const deckFrame = (ctx) => { const O = ctx.A(660, 640), E = ctx.A(1163, 425); const L = dist2(O, E), u = [(E[0] - O[0]) / L, (E[1] - O[1]) / L], v = [u[1], -u[0]]; return { O, u, v, L, P: (s, t) => [O[0] + u[0] * s + v[0] * t, O[1] + u[1] * s + v[1] * t], ry: (d) => Math.atan2(d[0], d[1]) }; };
const DY = F0 + 0.004;
function outdoorChair(b, x, z, ry, { wood, cush, low = true, rattan = false }) {
  b.at(x, DY, z, ry);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(wood, 0.045, 0.3, 0.045, sx * 0.26, 0, sz * 0.26);
  b.box(wood, 0.6, 0.05, 0.6, 0, 0.3, 0); // seat frame
  for (const sx of [-1, 1]) { b.box(wood, 0.05, 0.05, 0.6, sx * 0.3, 0.46, 0); b.box(wood, 0.05, 0.22, 0.05, sx * 0.3, 0.3, 0.26); b.box(wood, 0.05, 0.05, 0.62, sx * 0.3, 0.52, 0.0); }
  b.box(wood, 0.04, 0.5, 0.04, -0.26, 0.3, -0.28, 0, false, 0.3); b.box(wood, 0.04, 0.5, 0.04, 0.26, 0.3, -0.28, 0, false, 0.3);
  const back = rattan ? MAT.cane() : wood; b.box(back, 0.56, 0.42, 0.03, 0, 0.5, -0.36, 0, false, -0.32);
  b.rbox(cush, 0.54, 0.12, 0.54, 0.05, 0, 0.35, 0.02); b.rbox(cush, 0.54, 0.4, 0.1, 0.05, 0, 0.48, -0.3, 0, -0.32);
}
const deckLounger = (kind) => (ctx) => {
  const D = deckFrame(ctx), g = group('hd-lounger'), c = ctx.A(692, 508), b = new B(); const ry = Math.atan2(D.v[0], D.v[1]);
  const wood = pbr({ tex: 'teak_veneer', size: 1.2, tint: '#8a5a38', rough: 0.55 });
  if (kind === 'daybed') {
    b.at(c[0], DY, c[1], ry); b.box(wood, 0.9, 0.22, 2.0, 0, 0.1, 0, 0, true); for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(wood, 0.07, 0.1, 0.07, sx * 0.4, 0, sz * 0.94);
    b.rbox(fab('#ece5d4'), 0.88, 0.16, 1.96, 0.07, 0, 0.32, 0.0); b.rbox(fab(OLIVE), 0.8, 0.24, 0.2, 0.1, 0, 0.46, -0.78); b.rbox(fab(TERRA), 0.5, 0.18, 0.18, 0.08, -0.12, 0.46, -0.55, 0.2); b.rbox(fab('#c9bba5'), 0.88, 0.02, 0.6, 0.01, 0, 0.48, 0.6);
    g.add(b.out('daybed'));
  } else if (kind === 'chaise') {
    b.at(c[0], DY, c[1], ry); const cane = MAT.cane(); for (const sx of [-1, 1]) { b.box(wood, 0.06, 0.05, 1.9, sx * 0.34, 0.26, 0); for (const sz of [-1, 1]) b.box(wood, 0.06, 0.28, 0.06, sx * 0.34, 0, sz * 0.88); }
    b.box(cane, 0.62, 0.03, 1.25, 0, 0.31, 0.32); b.box(cane, 0.62, 0.03, 0.8, 0, 0.55, -0.58, 0, false, -0.5, 0);
    b.rbox(fab('#e4dac4'), 0.6, 0.09, 1.2, 0.04, 0, 0.34, 0.32); b.rbox(fab('#e4dac4'), 0.6, 0.09, 0.76, 0.04, 0, 0.5, -0.56, 0, -0.5); b.rbox(fab(PETROL), 0.45, 0.14, 0.2, 0.06, 0, 0.58, -0.88);
    g.add(b.out('chaise'));
  } else {
    const A = (s, t) => D.P(s, t); const p0 = c, a = [c[0] - D.v[0] * 0.95, c[1] - D.v[1] * 0.95], bb = [c[0] + D.v[0] * 0.95, c[1] + D.v[1] * 0.95];
    // straight olive outdoor sofa along the lounger axis, front facing the hall-side view
    g.add(sofaRun({ a: bb, b: a, y: DY, depth: 0.85, seatH: 0.4, backH: 0.75, mat: fab(OLIVE), base: wood, arms: [true, true], armW: 0.14, cushionW: 0.8, pillows: [[0.3, '#b56c48'], [0.7, '#e9e1d0']] }));
  }
  return g;
};
layer('furn.hdeck.lounger', G, 'Hall deck & poolside', 'Deck daybed / lounger', [
  ['daybed', 'Teak daybed with bolsters', deckLounger('daybed'), '#8a5a38'],
  ['chaise', 'Cane chaise longue', deckLounger('chaise'), '#c9a56a'],
  ['sofa', 'Olive outdoor sofa', deckLounger('sofa'), OLIVE],
]);
const deckChairs = (kind) => (ctx) => {
  const g = group('hd-chairs'), A = ctx.A, t = A(982, 382), cs = [A(1030, 312), A(1066, 400), A(930, 430)]; const b = new B();
  const wood = kind === 'teak' ? pbr({ tex: 'teak_veneer', size: 1.2, tint: '#8a5a38', rough: 0.55 }) : pbr({ tex: 'dark_wood', size: 1.2, rough: 0.55 });
  if (kind === 'glb') { for (const p of cs) g.add(glb('painted_wooden_chair_02', { pos: p, y: DY, h: 0.9, ry: toward(p, t) })); }
  else for (const p of cs) outdoorChair(b, p[0], p[1], toward(p, t), { wood, cush: fab(kind === 'teak' ? '#e4dac4' : OLIVE), rattan: kind === 'rattan' });
  g.add(b.out('chairs'));
  const tb = new B(); tb.at(t[0], DY, t[1], 0);
  if (kind === 'glb') g.add(glb('round_wooden_table_02', { pos: t, y: DY, h: 0.55 }));
  else { tb.cyl(wood, 0.34, 0.3, 0.5, 0, 0, 0, 24); tb.cyl(kind === 'teak' ? wood : marbleMat('#e6dfd0', '#a09a8c', 9), 0.46, 0.46, 0.05, 0, 0.5, 0, 36); g.add(tb.out('table')); }
  return g;
};
layer('furn.hdeck.lounge', G, 'Hall deck & poolside', 'Deck lounge chairs & table', [
  ['teak', 'Teak lounge chairs, teak table', deckChairs('teak'), '#8a5a38'],
  ['rattan', 'Dark frame, cane backs & stone table', deckChairs('rattan'), '#4a3324'],
  ['glb', 'Painted chairs & wooden table', deckChairs('glb'), '#7a8f9a'],
]);
const deckRug = (kind) => (ctx) => { const A = ctx.A, D = deckFrame(ctx), g = group('hd-rug'), t = A(990, 380), ry = Math.atan2(D.u[0], D.u[1]) - Math.PI / 2;
  if (kind === 'jute') g.add(rugMesh({ r: 1.05, name: 'jute', args: {}, pos: t, y: DY }));
  else if (kind === 'dhurrie') g.add(rugMesh({ w: 2.2, d: 1.5, name: 'dhurrie', args: { bg: '#e8dcc2', a: PETROL, b: TERRA }, pos: t, y: DY, ry: ry + Math.PI / 2 }));
  else g.add(rugMesh({ w: 2.2, d: 1.5, name: 'blockprint', args: { bg: '#efe7d6', ink: INDIGO }, pos: t, y: DY, ry: ry + Math.PI / 2 }));
  return g; };
layer('decor.hdeck.rug', G, 'Hall deck & poolside', 'Outdoor rug', [
  ['jute', 'Round jute rug', deckRug('jute'), '#b79a68'],
  ['dhurrie', 'Petrol & terracotta dhurrie', deckRug('dhurrie'), PETROL],
  ['blockprint', 'Indigo block-print rug', deckRug('blockprint'), INDIGO],
]);
const deckPlants = (kind) => (ctx) => { const D = deckFrame(ctx), g = group('hd-plants'), P = D.P;
  const at = (s, t, n, h, o = {}) => g.add(glb(n, { pos: P(s, t), y: DY, h, ...o }));
  if (kind === 'lush') { at(0.5, 2.1, 'potted_plant_01', 1.5); at(3.0, 2.2, 'potted_plant_02', 1.0); at(6.3, 2.0, 'potted_plant_01', 1.3); at(6.2, 0.5, 'potted_plant_02', 0.9); }
  else if (kind === 'clay') { for (const [s, t, h] of [[0.4, 2.1, 0.7], [3.4, 2.2, 0.55], [6.3, 2.1, 0.8]]) { at(s, t, 'planter_pot_clay', h); g.add(glb('potted_plant_04', { pos: P(s, t), y: DY + h - 0.05, h: 0.6 })); } at(0.4, 0.5, 'potted_plant_01', 1.2); }
  else { at(1.2, 2.35, 'planter_box_02', 0.4, { w: 1.2 }); at(4.6, 2.35, 'planter_box_02', 0.4, { w: 1.2 }); at(2.9, 2.3, 'potted_plant_01', 1.4); at(0.4, 0.4, 'potted_plant_02', 1.0); }
  return g; };
layer('decor.hdeck.plants', G, 'Hall deck & poolside', 'Deck plants', [
  ['lush', 'Leafy potted plants', deckPlants('lush'), '#515C40'],
  ['clay', 'Terracotta pots', deckPlants('clay'), TERRA],
  ['boxes', 'Planter boxes & tall plant', deckPlants('boxes'), '#6f7f4a'],
]);
const parasol = (b, x, z, y, { r = 1.5, c1 = '#efe7d6', c2 = TERRA, square = false, h = 2.3, off = 0 } = {}) => {
  b.at(x, y, z, 0); const wood = pbr({ tex: 'teak_veneer', size: 1.2, tint: '#8a5a38', rough: 0.55 });
  b.cyl(MAT.plain('#2a2a2a', 0.6, 0.5), 0.14, 0.17, 0.05, off, 0, 0, 20); b.cyl(wood, 0.022, 0.025, h, off, 0.05, 0, 10);
  if (square) { b.put(new THREE.ConeGeometry(r * 0.9, 0.3, 4, 1, true).rotateY(Math.PI / 4), stripeMat(c1, c2, 8), off, y * 0 + h + 0.1, 0); }
  else b.put(new THREE.ConeGeometry(r, 0.34, 24, 1, true), stripeMat(c1, c2, 12), off, h + 0.15, 0);
  b.cyl(wood, 0.02, 0.02, 0.1, off, h + 0.3, 0, 8);
};
const deckShade = (kind) => (ctx) => { const A = ctx.A, t = A(982, 382), g = group('hd-shade'), b = new B();
  if (kind === 'terra') parasol(b, t[0] - 0.9, t[1] - 0.1, DY, { r: 1.35, c1: '#efe7d6', c2: TERRA });
  else if (kind === 'indigo') parasol(b, t[0] - 0.9, t[1] - 0.1, DY, { r: 1.3, c1: '#efe7d6', c2: INDIGO, square: true });
  else { parasol(b, t[0] - 0.9, t[1] - 0.1, DY, { r: 1.4, c1: '#d9cfb8', c2: '#c9bba5', h: 2.4 }); }
  g.add(b.out('parasol')); return g; };
layer('decor.hdeck.shade', G, 'Hall deck & poolside', 'Deck parasol', [
  ['terra', 'Terracotta stripe parasol', deckShade('terra'), TERRA],
  ['indigo', 'Indigo stripe square parasol', deckShade('indigo'), INDIGO],
  ['natural', 'Natural linen parasol', deckShade('natural'), '#d9cfb8'],
]);
const deckTable = (kind) => (ctx) => { const t = ctx.A(982, 382), g = group('hd-tdecor'), y = DY + 0.56;
  if (kind === 'lantern') { g.add(glb('brass_diya_lantern', { pos: t, y, h: 0.38 })); g.add(glb('wooden_bowl_02', { pos: [t[0] + 0.2, t[1] + 0.1], y, w: 0.18 })); }
  else if (kind === 'tea') { g.add(glb('tea_set_01', { pos: t, y, w: 0.55 })); g.add(glb('ceramic_vase_01', { pos: [t[0] + 0.22, t[1] - 0.15], y, h: 0.25 })); }
  else { g.add(glb('wooden_bowl_01', { pos: t, y, w: 0.3 })); const b = new B(); ['#e8a62c', '#d9852a', '#9aa832'].forEach((c, i) => b.sph(MAT.plain(c, 0.42), 0.05, t[0] + Math.cos(i * 2.1) * 0.06, y + 0.09, t[1] + Math.sin(i * 2.1) * 0.06, 1.05, 0.88, 0.8, 14)); g.add(b.out('m')); g.add(glb('brass_candleholders', { pos: [t[0] - 0.2, t[1] + 0.12], y, w: 0.3 })); }
  return g; };
layer('decor.hdeck.table', G, 'Hall deck & poolside', 'Table styling', [
  ['lantern', 'Brass lantern & bowl', deckTable('lantern'), '#ae9058'],
  ['tea', 'Tea set & vase', deckTable('tea'), '#efe8d8'],
  ['fruit', 'Mango bowl & candles', deckTable('fruit'), '#e8a62c'],
]);
layer('light.hdeck', G, 'Hall deck & poolside', 'Deck lighting', [
  ['lanterns', 'Four floor lanterns', (ctx) => { const D = deckFrame(ctx), g = group('l'); for (const [s, t] of [[0.6, 0.5], [3.2, 0.5], [5.6, 0.6], [5.0, 2.2]]) { const p = D.P(s, t); g.add(glb('Lantern_01', { pos: p, y: DY, h: 0.5 })); fixture(ctx, [p[0], DY + 0.3, p[1]], { parent: g, color: 0xffc27a, intensity: 3.5, distance: 5, bulb: 0.02 }); } return g; }, '#ae9058'],
  ['sconces', 'Wall lights along the hall glazing', (ctx) => { const D = deckFrame(ctx), g = group('l'), ry = Math.atan2(D.v[0], D.v[1]); for (const s of [1.2, 3.4, 5.6]) { const p = D.P(s, 0.12); g.add(sconceAt(ctx, [p[0], F0 + 2.0, p[1]], ry)); } return g; }, '#ae9058'],
  ['strings', 'Festoon bulbs over the deck', (ctx) => { const D = deckFrame(ctx), g = group('l'), b = new B(); const a = D.P(0.2, 2.3), c = D.P(6.4, 2.3), n = 18; const cord = dark(); const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, p = lerp2(a, c, t); pts.push([p[0], F0 + 2.75 - Math.sin(t * Math.PI) * 0.35, p[1]]); } b.at(0, 0, 0, 0); for (let i = 0; i < n; i++) b.seg(cord, 0.004, pts[i], pts[i + 1], 4);
    g.add(b.out('cord', false)); [4, 9, 14].forEach((i) => { fixture(ctx, [pts[i][0], pts[i][1] - 0.05, pts[i][2]], { parent: g, color: 0xffd7a0, intensity: 4, distance: 6, bulb: 0.03 }); }); for (let i = 1; i < n; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), ctx.bulbMat); m.position.set(pts[i][0], pts[i][1] - 0.04, pts[i][2]); g.add(m); } return g; }, '#ffd7a0'],
]);

// ------------------------------------------------------------------------------------------------
// POOL SURROUND  (pool polygon = ctx.house.poolPoly; ground y = 0)
// ------------------------------------------------------------------------------------------------
const PY = 0.035; // top of paving
const poolInfo = (ctx) => {
  const P = ctx.house.poolPoly, cen = [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length];
  const edge = (i0, i1) => { const a = P[i0], b = P[i1], L = dist2(a, b), w = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; let n = [w[1], -w[0]]; const m = [(a[0] + b[0]) / 2 - cen[0], (a[1] + b[1]) / 2 - cen[1]]; if (n[0] * m[0] + n[1] * m[1] < 0) n = [-n[0], -n[1]]; return { a, w, n, L, pt: (t, o) => [a[0] + w[0] * t + n[0] * o, a[1] + w[1] * t + n[1] * o], ry: Math.atan2(w[0], w[1]) }; };
  return { P, W: edge(0, 3), N: edge(0, 1), E: edge(1, 2) };
};
function sunLounger(b, x, z, ry, { frame, pad, tilt = 0.7 }) {
  b.at(x, PY, z, ry); const fm = frame === 'white' ? paint('#ece8de', 0.5) : frame === 'rattan' ? pbr({ tex: 'dark_wood', size: 1.2, rough: 0.55 }) : pbr({ tex: 'teak_veneer', size: 1.2, tint: '#8a5a38', rough: 0.55 });
  const pm = fab(pad);
  for (const sx of [-1, 1]) { b.box(fm, 0.05, 0.05, 1.45, sx * 0.3, 0.27, 0.25); for (const sz of [-0.38, 0.9]) b.box(fm, 0.05, 0.3, 0.05, sx * 0.3, 0, sz); }
  b.box(fm, 0.58, 0.03, 1.45, 0, 0.3, 0.25, 0, true);
  const cs = Math.cos(tilt), sn = Math.sin(tilt); b.box(frame === 'rattan' ? MAT.cane() : fm, 0.58, 0.03, 0.62, 0, 0.3 + 0.31 * sn, -0.48 - 0.31 * cs, 0, true, tilt);
  b.box(fm, 0.04, 0.3 * sn + 0.02, 0.04, -0.28, 0.3, -0.5 - 0.15 * cs * 0 , 0, false, 0); b.box(fm, 0.04, 0.3, 0.04, 0.28, 0.3, -0.5, 0, false, 0.0);
  b.rbox(pm, 0.56, 0.07, 1.4, 0.03, 0, 0.33, 0.25); b.rbox(pm, 0.56, 0.07, 0.6, 0.03, 0, 0.33 + 0.33 * sn, -0.5 - 0.33 * cs, 0, tilt);
  b.rbox(fab('#f1ece0'), 0.4, 0.08, 0.2, 0.04, 0, 0.4 + 0.45 * sn, -0.55 - 0.45 * cs, 0, tilt);
  for (const sx of [-1, 1]) b.cylc(MAT.plain('#222', 0.6), 0.04, 0.04, 0.03, sx * 0.3, 0.04, 0.92, 0, 0, Math.PI / 2, 12);
}
const poolLoungers = (kind) => (ctx) => {
  const I = poolInfo(ctx), g = group('pool-loungers'), b = new B();
  const style = { west: { frame: 'teak', pad: '#ece5d4' }, north: { frame: 'rattan', pad: '#939781' }, mix: { frame: 'white', pad: '#d98a64' } }[kind];
  if (kind === 'west') { for (const t of [1.5, 4.2]) for (const o of [0.85, 1.65]) { const p = I.W.pt(t, o); sunLounger(b, p[0], p[1], I.W.ry + Math.PI, style); } }
  else if (kind === 'north') { for (const o of [-1.6, -0.55, 0.55, 1.6]) { const p = I.N.pt(I.N.L / 2 + o, 1.5); sunLounger(b, p[0], p[1], 0, style); } }
  else { for (const t of [1.6, 4.2]) { const p = I.W.pt(t, 0.9); sunLounger(b, p[0], p[1], I.W.ry + Math.PI, style); } for (const o of [-1.0, 1.0]) { const p = I.N.pt(I.N.L / 2 + o, 1.5); sunLounger(b, p[0], p[1], 0, style); } }
  g.add(b.out('loungers')); return g;
};
layer('furn.poolside.loungers', G, 'Pool & hall deck', 'Sun loungers', [
  ['west', 'Teak loungers ×4 on the west bank', poolLoungers('west'), '#8a5a38'],
  ['north', 'Cane loungers ×4 at the shallow end', poolLoungers('north'), '#939781'],
  ['mix', 'White-frame loungers ×4, both ends', poolLoungers('mix'), '#d98a64'],
]);
const tablePoints = (I) => [I.W.pt(1.5, 1.25), I.W.pt(4.2, 1.25), I.N.pt(I.N.L / 2, 1.5)];
const sideTables = (kind) => (ctx) => {
  const I = poolInfo(ctx), g = group('pool-tables'), b = new B(); const wood = pbr({ tex: 'teak_veneer', size: 1.2, tint: '#8a5a38', rough: 0.55 });
  for (const p of tablePoints(I)) {
    if (kind === 'drum') { b.at(p[0], PY, p[1], 0); b.cyl(wood, 0.2, 0.17, 0.42, 0, 0, 0, 20); b.cyl(wood, 0.23, 0.23, 0.03, 0, 0.42, 0, 24); }
    else if (kind === 'stone') { b.at(p[0], PY, p[1], 0); b.cyl(marbleMat('#ddd4c0', '#a09a8c', 3), 0.19, 0.2, 0.44, 0, 0, 0, 24); b.cyl(brass(), 0.2, 0.2, 0.012, 0, 0.44, 0, 24); }
    else g.add(glb('round_wooden_table_02', { pos: p, y: PY, h: 0.45 }));
  }
  g.add(b.out('tables')); return g;
};
layer('furn.poolside.sidetables', G, 'Pool & hall deck', 'Side tables', [
  ['drum', 'Teak drum tables', sideTables('drum'), '#8a5a38'],
  ['stone', 'Stone & brass stools', sideTables('stone'), '#d9d0bc'],
  ['wood', 'Round wooden tables', sideTables('wood'), '#795038'],
]);
const poolParasol = (kind) => (ctx) => {
  const I = poolInfo(ctx), g = group('pool-parasol'), b = new B(); const pts = kind === 'large' ? [I.N.pt(I.N.L / 2, 1.5)] : [I.W.pt(1.5, 1.25), I.W.pt(4.2, 1.25)];
  for (const p of pts) parasol(b, p[0], p[1], PY, kind === 'terra' ? { r: 1.25, c1: '#efe7d6', c2: TERRA } : kind === 'indigo' ? { r: 1.25, c1: '#efe7d6', c2: INDIGO } : { r: 1.9, c1: '#d9cfb8', c2: '#bfae8d', h: 2.5 });
  g.add(b.out('parasols')); return g;
};
layer('furn.poolside.parasol', G, 'Pool & hall deck', 'Parasols', [
  ['terra', 'Terracotta-stripe parasols', poolParasol('terra'), TERRA],
  ['indigo', 'Indigo-stripe parasols', poolParasol('indigo'), INDIGO],
  ['large', 'One large linen parasol (shallow end)', poolParasol('large'), '#d9cfb8'],
]);
const apron = (kind) => (ctx) => {
  const I = poolInfo(ctx), b = new B(); const m = kind === 'kota' ? pbr({ tex: 'stone_tiles_02', size: 1.0, tint: '#a9aca4', rough: 0.85 }) : kind === 'teak' ? pbr({ tex: 'weathered_planks', size: 1.2, tint: '#b79a72', rough: 0.7 }) : pbr({ tex: 'terracotta_floor_tiles', size: 1.0, tint: '#d4a083', rough: 0.8 });
  const strip = (E, t0, t1, o0, o1) => { const c = E.pt((t0 + t1) / 2, (o0 + o1) / 2); b.at(c[0], 0, c[1], E.ry); b.box(m, o1 - o0, PY, t1 - t0, 0, 0, 0, 0, true); };
  strip(I.W, 0.3, 6.4, 0.1, 2.7); strip(I.N, -2.6, I.N.L + 0.4, 0.1, 3.0);
  // corner infill NW
  const c = I.N.pt(-1.2, 1.7); b.at(c[0], 0, c[1], 0); b.box(m, 2.4, PY, 2.8, 0, 0, 0, 0, true);
  return b.out('apron', false);
};
layer('furn.poolside.apron', G, 'Pool & hall deck', 'Pool-side paving', [
  ['kota', 'Kota stone slabs', apron('kota'), '#a9aca4'],
  ['teak', 'Weathered timber boards', apron('teak'), '#b79a72'],
  ['terracotta', 'Terracotta tiles', apron('terra'), '#d4a083'],
]);
const towels = (kind) => (ctx) => {
  const I = poolInfo(ctx), g = group('pool-towels'), b = new B(); const cols = { warm: ['#b56c48', '#efe7d6', '#d9b48a'], indigo: ['#253e70', '#efe7d6', '#5a74a8'], olive: ['#515C40', '#c9bba5', '#939781'] }[kind];
  tablePoints(I).forEach((p, i) => { b.at(p[0], PY + 0.45, p[1], i * 0.7); for (let k = 0; k < 3; k++) b.rbox(fab(cols[k % 3]), 0.3 - k * 0.02, 0.03, 0.2, 0.012, 0, k * 0.03, 0, 0.05 * k); });
  // folded towels laid over the head of two west-bank loungers
  for (const [t, o] of [[1.5, 0.85], [4.2, 1.65]]) { const p = I.W.pt(t - 0.55, o); b.at(p[0], PY + 0.4, p[1], I.W.ry); b.rbox(fab(cols[0]), 0.5, 0.02, 0.5, 0.01, 0, 0, 0, 0.0); }
  g.add(b.out('towels')); const bp = I.N.pt(I.N.L / 2 + 2.3, 1.2); g.add(glb('wicker_basket_02', { pos: bp, y: PY, w: 0.5 })); g.add(glb('wooden_bowl_01', { pos: tablePoints(I)[0], y: PY + 0.46, w: 0.2 }));
  return g;
};
layer('decor.poolside.towels', G, 'Pool & hall deck', 'Towels & basket', [
  ['warm', 'Terracotta & ivory towels', towels('warm'), '#b56c48'],
  ['indigo', 'Indigo & ivory towels', towels('indigo'), '#253e70'],
  ['olive', 'Olive & oat towels', towels('olive'), '#515C40'],
]);
const poolPlanters = (kind) => (ctx) => {
  const I = poolInfo(ctx), g = group('pool-planters'); const at = (E, t, o, n, h, ex = {}) => g.add(glb(n, { pos: E.pt(t, o), y: PY, h, ...ex }));
  if (kind === 'clay') { at(I.W, 0.2, 3.0, 'planter_pot_clay', 0.8); at(I.W, 0.2, 3.0, 'potted_plant_04', 0.9); at(I.N, -1.4, 2.7, 'planter_pot_clay', 0.9); at(I.N, I.N.L + 0.9, 2.7, 'planter_pot_clay', 0.9); at(I.W, 5.9, 2.6, 'potted_plant_01', 1.6); }
  else if (kind === 'lush') { at(I.W, 0.4, 3.0, 'potted_plant_01', 1.7); at(I.N, I.N.L + 0.8, 2.6, 'potted_plant_02', 1.1); at(I.N, -1.2, 2.6, 'potted_plant_02', 1.0); at(I.W, 5.9, 2.7, 'potted_plant_01', 1.5); }
  else { at(I.W, 3.0, 2.9, 'planter_box_02', 0.45, { w: 1.5 }); at(I.N, I.N.L / 2, 3.0, 'planter_box_02', 0.45, { w: 1.5 }); at(I.W, 3.0, 2.9, 'potted_plant_02', 1.0); at(I.N, I.N.L / 2, 3.0, 'potted_plant_02', 1.0); }
  return g;
};
layer('decor.poolside.planters', G, 'Pool & hall deck', 'Planters & potted plants', [
  ['clay', 'Terracotta pots & palms', poolPlanters('clay'), TERRA],
  ['lush', 'Lush potted plants', poolPlanters('lush'), '#515C40'],
  ['boxes', 'Long planter boxes', poolPlanters('boxes'), '#6f7f4a'],
]);
layer('light.poolside', G, 'Pool & hall deck', 'Pool-side lighting', [
  ['lanterns', 'Four garden lanterns', (ctx) => { const I = poolInfo(ctx), g = group('l'); for (const p of [I.W.pt(0.6, 2.3), I.W.pt(3.0, 2.3), I.W.pt(5.4, 2.3), I.N.pt(I.N.L / 2, 2.6)]) { g.add(glb('Lantern_01', { pos: p, y: PY, h: 0.55 })); fixture(ctx, [p[0], PY + 0.35, p[1]], { parent: g, color: 0xffc27a, intensity: 3.5, distance: 5, bulb: 0.02 }); } return g; }, '#ae9058'],
  ['bollards', 'Low brass bollard lights', (ctx) => { const I = poolInfo(ctx), g = group('l'), b = new B(); for (const p of [I.W.pt(0.6, 2.5), I.W.pt(3.0, 2.5), I.W.pt(5.4, 2.5), I.N.pt(I.N.L / 2, 2.8)]) { b.at(p[0], PY, p[1], 0); b.cyl(brass(), 0.05, 0.06, 0.5, 0, 0, 0, 14); b.cyl(MAT.emissive(0xffd9a0, 1.8), 0.045, 0.045, 0.06, 0, 0.5, 0, 14); b.cyl(brass(), 0.06, 0.05, 0.02, 0, 0.56, 0, 14); fixture(ctx, [p[0], PY + 0.55, p[1]], { parent: g, color: 0xffcf94, intensity: 3, distance: 5 }); } g.add(b.out('b', false)); return g; }, '#ae9058'],
]);

export function registerGfWest() { for (const a of pending) kitLayer(...a); }
