// First floor – MASTER SUITE: bedroom (Option-2 bed orientation, Option-1 as an extra bed option), sitting & study, dressing room, master bathroom, master terrace.
// Plan frame: the bedroom/dressing/terrace are built in a "master frame" (u = along the terrace glass wall, v = into the room, 1 unit = 1 m) so everything lines up with the
// slightly-rotated wing; the bathroom is built straight from first-floor plan pixels (ctx.fA) because its walls are axis aligned.
import * as THREE from 'three';
import { proc } from '../materials.js';
import { getState, onChange } from '../layers.js';
import { MAT, F1, C1, box, rbox, cyl, sphere, mesh, group, add, glb, rugMesh, artFrame, sofaRun, cabinetRun, pendant, ceilingFan, recessed, fixture, sconce, layer, deg, toward } from './kit.js';

const M = MAT;
const C = { IVORY: '#ede6d8', OAT: '#c9bba5', SAGE: '#939781', MANGO: '#515c40', LATERITE: '#994c3b', TERRA: '#b56c48', TEAK: '#795038', BRASS: '#ae9058', STONE: '#a4aaa4', OLIVE: '#343d2d' };
const G = 'Furniture & decor';
const RM = 'Master bedroom, sitting & study', DR = 'Master dressing', BA = 'Master bathroom', TE = 'Master terrace';
const PI = Math.PI;

// ---------------------------------------------------------------------------------------------------------------------------------
// master frame
// ---------------------------------------------------------------------------------------------------------------------------------
let MF = null;
function frameOf(ctx) {
  if (MF) return MF;
  const O = ctx.fA(255, 815), U = ctx.fA(768, 598);
  let ux = U[0] - O[0], uz = U[1] - O[1]; const n = Math.hypot(ux, uz); ux /= n; uz /= n;
  const vx = -uz, vz = ux;
  MF = { O, th: Math.atan2(-uz, ux), W: (u, v) => [O[0] + u * ux + v * vx, O[1] + u * uz + v * vz] };
  return MF;
}
/** root (world) + loc (rotated frame, y = first floor): loc-space x = u, z = v; yaw 0 faces +v (south), PI/2 faces +u (east). */
function newRoom(ctx, name) {
  const f = frameOf(ctx); const root = group(name); const loc = group('loc', [f.O[0], F1, f.O[1]], f.th); root.add(loc);
  return { root, loc, W: f.W };
}
const faceTo = (a, b) => toward(a, b);

// bed orientation: Option 2 (client's choice) = head on the west wall; Option 1 = head on the south (dressing) wall
const BED = { 2: { pos: [1.34, 2.2], yaw: PI / 2 }, 1: { pos: [2.15, 2.66], yaw: PI } };
const bedOrient = () => { const s = getState()['furn.master.bed']; return typeof s === 'string' && s.endsWith('_o1') ? 1 : 2; };
/** wrap a child built in bed-local space (head at -z, foot +z, origin = mattress centre) */
function atBed(o, child) { const g = group('at-bed', [BED[o].pos[0], 0, BED[o].pos[1]], BED[o].yaw); g.add(child); return g; }
/** bed-local (x,z) -> room-local [u,v] */
function bedPt(o, x, z) { const { pos, yaw } = BED[o]; return [pos[0] + x * Math.cos(yaw) + z * Math.sin(yaw), pos[1] - x * Math.sin(yaw) + z * Math.cos(yaw)]; }
/** layer builder whose content depends on the bed orientation; mk(ctx, o) -> Object3D. Builds lazily and flips with the bed layer. */
function oriented(mk) {
  return (ctx) => {
    const root = group('oriented'); const parts = {};
    const upd = () => { const o = bedOrient(); if (!parts[o]) { parts[o] = mk(ctx, o); root.add(parts[o]); } if (parts[1]) parts[1].visible = o === 1; if (parts[2]) parts[2].visible = o === 2; };
    upd(); onChange(upd); return root;
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// material / geometry helpers
// ---------------------------------------------------------------------------------------------------------------------------------
// fabrics: plain colour + weave normal map (the shared 'exact' fabric materials depend on async average-colour tinting, so we keep our own)
const _tl = new THREE.TextureLoader(); const _nt = new Map(); const _fm = new Map();
function normalTex(id) { if (!_nt.has(id)) { const t = _tl.load(`assets/textures/${id}/nor.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(7, 7); _nt.set(id, t); } return _nt.get(id); }
function fabm(c, id, ns, rough) { const k = c + id + ns + rough; if (!_fm.has(k)) _fm.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough, normalMap: normalTex(id), normalScale: new THREE.Vector2(ns, ns) })); return _fm.get(k); }
const fab = (c) => fabm(c, 'rough_linen', 0.8, 1);
const sheet = (c) => fabm(c, 'cotton_jersey', 0.5, 0.95);
const boucle = (c = '#d8cdb8') => fabm(c, 'poly_wool_herringbone', 1.6, 1);
const velvet = (c) => fabm(c, 'velour_velvet', 0.35, 0.78);
const leather = (c = '#7a4a2a') => fabm(c, 'brown_leather', 0.9, 0.5);
const _cane = new Map();
function caneMat(color = '#c9a56a', rx = 4, ry = 4) {
  const k = color + rx + ry;
  if (!_cane.has(k)) { const t = proc('cane', { color }).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; _cane.set(k, new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide })); }
  return _cane.get(k);
}
const _tm = new Map();
function texMat(name, args, rx = 1, ry = 1, o = {}) {
  const k = name + JSON.stringify(args) + rx + ry; if (!_tm.has(k)) { const t = proc(name, args).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; _tm.set(k, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide, ...o })); }
  return _tm.get(k);
}
const _books = new Map();
function bookMat(seed = 1) {
  if (_books.has(seed)) return _books.get(seed);
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  let s = seed * 7919 + 13; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const cols = ['#7a2f26', '#515c40', '#c9bba5', '#2c3f66', '#b56c48', '#2b2b2b', '#e8dcc2', '#8c8f78', '#ae9058', '#5a3a26', '#a84b3b'];
  let x = 2;
  while (x < 506) { const w = 9 + r() * 20; const h = 76 + r() * 46; g.fillStyle = cols[(r() * cols.length) | 0]; g.fillRect(x, 128 - h, w - 1.5, h); g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x + w - 3.5, 128 - h, 2, h); if (r() < 0.6) { g.fillStyle = '#d9c58a'; g.fillRect(x + 2, 128 - h + 9, w - 6, 2.5); } x += w; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, alphaTest: 0.5, side: THREE.DoubleSide }); _books.set(seed, m); return m;
}
/** a row of book spines (front facing +z) */
function bookRow(w, h, seed, pos) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bookMat(seed)); p.position.set(pos[0], pos[1] + h / 2, pos[2]); p.castShadow = false; return p; }
/** box with UVs in metres (so wood grain keeps its real scale) */
function wbox(w, h, d, mat, pos = [0, 0, 0], ry = 0) {
  const m = box(w, h, d, mat, pos, ry); const uv = m.geometry.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]); }
  uv.needsUpdate = true; return m;
}
const tube = (a, b, r, mat, seg = 8) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b); const L = va.distanceTo(vb); const m = mesh(new THREE.CylinderGeometry(r, r, L, seg), mat, [0, 0, 0], 0, false); m.position.copy(va).add(vb).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()); return m; };
const archShape = (w, h, r, y0 = 0) => { const s = new THREE.Shape(); const x = w / 2; s.moveTo(-x, y0); s.lineTo(x, y0); s.lineTo(x, y0 + h - r); s.absarc(x - r, y0 + h - r, r, 0, PI / 2, false); s.lineTo(-x + r, y0 + h); s.absarc(-x + r, y0 + h - r, r, PI / 2, PI, false); s.lineTo(-x, y0); return s; };
const ellipseShape = (a, b, hole) => { const s = new THREE.Shape(); s.absellipse(0, 0, a, b, 0, PI * 2, false, 0); if (hole) { const p = new THREE.Path(); p.absellipse(0, 0, a - hole, b - hole, 0, PI * 2, true, 0); s.holes.push(p); } return s; };
const extrudeUp = (shape, depth, mat, bevel = 0.012, y = 0, pos = [0, 0]) => { const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 40 }); geo.rotateX(-PI / 2); const m = new THREE.Mesh(geo, mat); m.position.set(pos[0], y + bevel, pos[1]); m.castShadow = m.receiveShadow = true; return m; };
const rodX = (len, y, z, mat, x = 0, r = 0.016) => { const m = cyl(r, r, len, mat, [0, 0, 0], 12); m.rotation.z = PI / 2; m.position.set(x, y, z); m.castShadow = false; return m; };
/** horizontal cylinder bar along x */
const hbar = (len, pos, mat, r = 0.013) => { const m = cyl(r, r, len, mat, [0, 0, 0], 10); m.rotation.z = PI / 2; m.position.set(...pos); m.castShadow = false; return m; };
let _flute = null;
function flutedMat() {
  if (_flute) return _flute;
  const c = document.createElement('canvas'); c.width = 256; c.height = 8; const g = c.getContext('2d');
  for (let i = 0; i < 32; i++) { const gr = g.createLinearGradient(i * 8, 0, i * 8 + 8, 0); gr.addColorStop(0, 'rgba(226,238,233,0.66)'); gr.addColorStop(0.5, 'rgba(250,253,251,0.3)'); gr.addColorStop(1, 'rgba(222,234,229,0.66)'); g.fillStyle = gr; g.fillRect(i * 8, 0, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  _flute = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false }); return _flute;
}

/** gathered curtain panel, front faces +z, hangs from y=0 down to -h (origin at the top) */
function drape(w, h, mat, { folds = 6, amp = 0.05, tint } = {}) {
  const geo = new THREE.PlaneGeometry(w, h, Math.max(8, folds * 8), 1); const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin((x / w + 0.5) * folds * PI * 2) * amp); uv.setXY(i, uv.getX(i) * w / 0.8, uv.getY(i) * h / 0.8); }
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.position.y = -h / 2; m.castShadow = true; m.receiveShadow = true; return m;
}
const sheerMat = (c = '#f3eee2', o = 0.42) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false });

/** table lamp. origin at its base; bulb glows with the global lights toggle. */
function tableLamp(ctx, kind) {
  const g = group('lamp'); const br = M.brass();
  const shadeM = (c, o = 0.93) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, transparent: true, opacity: o, side: THREE.DoubleSide, emissive: 0x000000 });
  if (kind === 'ceramic') {
    g.add(sphere(0.1, M.ceramic('#3c4a38'), [0, 0.13, 0], 1, 1.25, 1)); g.add(cyl(0.022, 0.03, 0.12, br, [0, 0.26, 0], 12));
    g.add(mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.26, 32, 1, true), shadeM('#efe3c8'), [0, 0.5, 0], 0, false));
  } else if (kind === 'brass') {
    g.add(cyl(0.05, 0.09, 0.2, br, [0, 0, 0], 20)); g.add(cyl(0.02, 0.02, 0.2, br, [0, 0.2, 0], 10)); g.add(sphere(0.045, br, [0, 0.24, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.22, 32, 1, true), shadeM('#f1e8d2'), [0, 0.52, 0], 0, false));
  } else {
    g.add(cyl(0.035, 0.07, 0.3, M.teak(), [0, 0, 0], 16)); g.add(cyl(0.012, 0.012, 0.12, br, [0, 0.3, 0], 8));
    const dome = mesh(new THREE.SphereGeometry(0.2, 28, 14, 0, PI * 2, 0, PI / 2), caneMat('#c9a56a', 3, 3), [0, 0.38, 0], 0, false); dome.scale.y = 0.85; g.add(dome);
  }
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), ctx.bulbMat); b.position.y = kind === 'ceramic' ? 0.46 : 0.44; b.castShadow = false; g.add(b);
  return g;
}

/** bedside table, front faces +z, origin at floor centre. top = 0.56 */
function nightstand(kind) {
  const g = group('nightstand'); const br = M.brass();
  if (kind === 'teak') {
    const t = M.teak(), d = M.darkwood();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.017, 0.026, 0.17, t, [sx * 0.21, 0, sz * 0.16], 10));
    g.add(wbox(0.5, 0.36, 0.4, t, [0, 0.17, 0])); g.add(rbox(0.56, 0.03, 0.45, 0.012, t, [0, 0.53, 0]));
    for (const y of [0.18, 0.355]) { g.add(wbox(0.44, 0.15, 0.02, d, [0, y, 0.2])); const p = cyl(0.007, 0.007, 0.12, br, [0, y + 0.075, 0.222], 8); p.rotation.z = PI / 2; g.add(p); }
  } else if (kind === 'cane') {
    const p = M.plain('#e4dac6', 0.55);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.016, 0.02, 0.2, M.teak(), [sx * 0.21, 0, sz * 0.16], 10));
    g.add(rbox(0.52, 0.03, 0.42, 0.01, p, [0, 0.53, 0])); g.add(box(0.5, 0.03, 0.4, p, [0, 0.2, 0]));
    for (const sx of [-1, 1]) g.add(box(0.03, 0.3, 0.4, p, [sx * 0.235, 0.23, 0])); g.add(box(0.5, 0.3, 0.02, p, [0, 0.23, -0.19]));
    g.add(box(0.46, 0.17, 0.014, M.teak(), [0, 0.36, 0.19])); g.add(box(0.4, 0.13, 0.016, caneMat('#c9a56a', 2, 1), [0, 0.38, 0.198]));
    g.add(rbox(0.3, 0.06, 0.26, 0.03, fab('#d9ccb0'), [0, 0.23, 0]));
  } else { // classic carved
    g.add(glb('ClassicNightstand_01', { pos: [0, 0], y: 0, h: 0.56 }));
  }
  return g;
}

/** arm chair, cane back + olive cushion (boards: teak frame, cane back), front +z */
function caneLounge(cushion = C.MANGO, frame = M.teak()) {
  const g = group('cane-lounge');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.022, 0.03, 0.38, frame, [sx * 0.27, 0, sz * 0.26], 10));
  g.add(rbox(0.62, 0.05, 0.6, 0.02, frame, [0, 0.36, 0])); g.add(rbox(0.54, 0.12, 0.5, 0.05, fab(cushion), [0, 0.41, 0.03]));
  const back = group('back', [0, 0.4, -0.27]); back.rotation.x = -0.2;
  back.add(box(0.036, 0.52, 0.036, frame, [-0.28, 0, 0]), box(0.036, 0.52, 0.036, frame, [0.28, 0, 0]), rbox(0.6, 0.05, 0.045, 0.015, frame, [0, 0.5, 0]), rbox(0.6, 0.04, 0.04, 0.015, frame, [0, 0.04, 0]));
  const c = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.42), caneMat('#c9a56a', 3, 3)); c.position.set(0, 0.28, 0); back.add(c); back.add(rbox(0.46, 0.3, 0.08, 0.04, fab(cushion), [0, 0.1, 0.07]));
  g.add(back);
  for (const sx of [-1, 1]) { g.add(rbox(0.05, 0.04, 0.6, 0.015, frame, [sx * 0.3, 0.58, -0.02])); g.add(cyl(0.02, 0.02, 0.2, frame, [sx * 0.3, 0.38, 0.25], 8)); }
  return g;
}
function deskChair(kind) {
  const g = group('desk-chair');
  if (kind === 'leather') {
    const bl = M.steel(), lt = leather('#7a4a2a');
    g.add(cyl(0.025, 0.025, 0.3, bl, [0, 0.07, 0], 10)); for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; const s = box(0.3, 0.025, 0.035, bl, [Math.cos(a) * 0.15, 0.04, Math.sin(a) * 0.15], -a); g.add(s); g.add(sphere(0.022, bl, [Math.cos(a) * 0.29, 0.03, Math.sin(a) * 0.29])); }
    g.add(rbox(0.52, 0.09, 0.5, 0.04, lt, [0, 0.4, 0])); const b = rbox(0.5, 0.5, 0.09, 0.04, lt, [0, 0.52, -0.24]); b.rotation.x = -0.12; g.add(b);
    for (const sx of [-1, 1]) g.add(rbox(0.04, 0.04, 0.34, 0.015, bl, [sx * 0.28, 0.62, -0.02]));
  } else {
    const t = M.teak();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.017, 0.022, 0.43, t, [sx * 0.2, 0, sz * 0.2], 8));
    g.add(rbox(0.46, 0.05, 0.46, 0.02, t, [0, 0.43, 0])); g.add(rbox(0.4, 0.05, 0.4, 0.02, fab('#d9ccb0'), [0, 0.48, 0]));
    for (const sx of [-1, 1]) g.add(cyl(0.017, 0.017, 0.46, t, [sx * 0.2, 0.46, -0.22], 8));
    g.add(rbox(0.44, 0.04, 0.04, 0.015, t, [0, 0.9, -0.22])); const c = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), caneMat('#c9a56a', 3, 3)); c.position.set(0, 0.7, -0.22); g.add(c); g.add(rbox(0.44, 0.035, 0.04, 0.015, t, [0, 0.54, -0.22]));
  }
  return g;
}
/** TV 55" (front +z) */
function tv(w = 1.22) { const g = group('tv'); const h = w * 0.5625; g.add(box(w, h, 0.035, M.plain('#0c0d0e', 0.35, 0.4), [0, 0, 0])); const s = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.03, h - 0.03), new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.08, metalness: 0.6 })); s.position.z = 0.0185; g.add(s); return g; }
/** open book shelf bay w x h x d (front +z), origin = floor centre */
function bookcase(w, h, d, { rows = 5, seed = 3, items = true } = {}) {
  const g = group('bookcase'); const t = M.teak(), dk = M.plain('#2a1f18', 0.9);
  for (const sx of [-1, 1]) g.add(wbox(0.035, h, d, t, [sx * (w / 2 - 0.0175), 0, 0]));
  g.add(wbox(w, 0.035, d, t, [0, 0.08, 0])); g.add(wbox(w + 0.02, 0.04, d + 0.02, t, [0, h - 0.04, 0])); g.add(box(w - 0.06, h - 0.1, 0.012, dk, [0, 0.1, -d / 2 + 0.006])); g.add(box(w, 0.08, d - 0.04, dk, [0, 0, 0]));
  const step = (h - 0.2) / rows;
  for (let i = 0; i < rows; i++) {
    const y = 0.115 + i * step; if (i) g.add(wbox(w - 0.06, 0.03, d - 0.02, t, [0, y, 0.0]));
    const bh = Math.min(step - 0.07, 0.3); if (i % 3 !== 2 || !items) g.add(bookRow(w - 0.1, bh, seed + i, [0, y + 0.03, d / 2 - 0.14]));
    else { g.add(rbox(0.22, 0.2, 0.22, 0.04, M.ceramic('#d6cbb4'), [-w / 4, y + 0.03, 0.0])); g.add(sphere(0.07, M.plain(C.TERRA, 0.7), [w / 4 - 0.1, y + 0.1, 0.02])); g.add(rbox(0.3, 0.1, 0.22, 0.04, caneMat('#b78b55', 1, 1), [0.0, y + 0.03, 0.04])); }
  }
  return g;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// BED  (frames) + linen + bedside + bench
// ---------------------------------------------------------------------------------------------------------------------------------
function bedFrame(style) {
  const g = group('bed'); const teak = M.teak(); const matt = sheet('#efe9dc');
  if (style === 'teak') {
    g.add(wbox(1.98, 0.2, 2.12, teak, [0, 0.14, -0.03]));
    for (const [x, z] of [[-0.93, -1.03], [0.93, -1.03], [-0.93, 0.97], [0.93, 0.97]]) g.add(cyl(0.035, 0.048, 0.14, teak, [x, 0, z], 14));
    g.add(rbox(1.8, 0.29, 2.0, 0.08, matt, [0, 0.33, -0.07]));
    const hb = new THREE.Mesh(new THREE.ExtrudeGeometry(archShape(2.16, 1.24, 0.42), { depth: 0.07, bevelEnabled: false }), teak); hb.position.set(0, 0, -1.2); hb.castShadow = true; g.add(hb);
    const cn = new THREE.Mesh(new THREE.ExtrudeGeometry(archShape(1.96, 1.04, 0.32, 0.1), { depth: 0.01, bevelEnabled: false }), caneMat('#cdaa6e', 4.5, 4.5)); cn.position.set(0, 0, -1.2 + 0.07); cn.castShadow = false; g.add(cn);
    g.add(box(2.0, 0.045, 0.05, teak, [0, 0.62, -1.12]));
  } else if (style === 'uphol') {
    const bo = boucle('#d3c7b0');
    g.add(wbox(2.0, 0.15, 2.14, M.darkwood(), [0, 0.06, -0.03]));
    g.add(rbox(1.84, 0.3, 2.02, 0.08, matt, [0, 0.31, -0.07]));
    g.add(rbox(2.5, 1.22, 0.13, 0.06, bo, [0, 0.06, -1.14]));
    for (let i = -3; i <= 3; i++) g.add(cyl(0.155, 0.155, 1.06, bo, [i * 0.33, 0.12, -1.06], 20));
    g.add(rbox(2.5, 0.07, 0.17, 0.03, M.darkwood(), [0, 0.0, -1.14]));
  } else { // slat: low walnut platform, teak slat wall panel, leather head cushion
    const wn = M.walnut();
    g.add(wbox(2.04, 0.22, 2.16, wn, [0, 0.1, -0.03])); g.add(rbox(1.8, 0.29, 2.0, 0.08, matt, [0, 0.33, -0.07]));
    for (let i = 0; i < 23; i++) g.add(wbox(0.075, 2.05, 0.03, M.teak(), [(i - 11) * 0.118, 0.25, -1.17]));
    g.add(rbox(2.0, 0.5, 0.1, 0.05, fab('#bfae92'), [0, 0.64, -1.08]));
  }
  return g;
}
function linenSet(p) {
  const g = group('linen'); const du = sheet(p.duvet), sh = sheet(p.sheet);
  g.add(rbox(1.88, 0.1, 1.46, 0.045, du, [0, 0.6, 0.3]));
  for (const s of [-1, 1]) g.add(rbox(0.05, 0.3, 1.46, 0.02, du, [s * 0.935, 0.36, 0.3]));
  g.add(rbox(1.88, 0.3, 0.05, 0.02, du, [0, 0.38, 1.03])); g.add(rbox(1.86, 0.115, 0.3, 0.04, sh, [0, 0.6, -0.46]));
  for (const s of [-1, 1]) { g.add(rbox(0.74, 0.17, 0.46, 0.075, sh, [s * 0.46, 0.62, -0.78])); const e = rbox(0.62, 0.58, 0.15, 0.07, fab(p.pillow), [s * 0.42, 0.66, -1.0]); e.rotation.x = -0.2; g.add(e); }
  g.add(rbox(0.5, 0.26, 0.12, 0.05, texMat('blockprint', { bg: p.accent[0], ink: p.accent[1] }, 1, 1, { side: THREE.FrontSide }), [0.0, 0.76, -0.52]));
  const th = rbox(1.96, 0.04, 0.56, 0.015, fab(p.throwC), [0, 0.7, 0.66]); g.add(th); for (const s of [-1, 1]) g.add(rbox(0.04, 0.2, 0.5, 0.015, fab(p.throwC), [s * 0.975, 0.52, 0.66]));
  return g;
}
const LINENS = {
  mango: { duvet: '#efe9dc', sheet: '#f6f1e6', pillow: '#c9bba5', throwC: '#515c40', accent: ['#e8dcc2', '#994c3b'] },
  terra: { duvet: '#d8cbb0', sheet: '#f1ebdd', pillow: '#e6dcc8', throwC: '#b56c48', accent: ['#efe7d6', '#515c40'] },
  sage: { duvet: '#a9ae96', sheet: '#f3eee2', pillow: '#939781', throwC: '#e8e0cc', accent: ['#efe7d6', '#365c68'] },
  white: { duvet: '#f6f2e9', sheet: '#faf7f0', pillow: '#f0ebdf', throwC: '#d9cfb8', accent: ['#f3eee2', '#ae9058'] },
};

// ---------------------------------------------------------------------------------------------------------------------------------
// MASTER BEDROOM layers
// ---------------------------------------------------------------------------------------------------------------------------------
function registerBedroom() {
  const bed = (style, o) => (ctx) => { const r = newRoom(ctx, 'bed'); r.loc.add(atBed(o, bedFrame(style))); return r.root; };
  layer('furn.master.bed', G, RM, 'Bed & headboard (orientation)', [
    ['teak_o2', 'Option 2 · teak & cane arch (west wall)', bed('teak', 2), '#8a5a38'],
    ['uphol_o2', 'Option 2 · channelled oat headboard', bed('uphol', 2), '#d3c7b0'],
    ['slat_o2', 'Option 2 · walnut platform, teak slats', bed('slat', 2), '#5a3a26'],
    ['teak_o1', 'Option 1 · teak & cane (south wall)', bed('teak', 1), '#a8794e'],
    ['uphol_o1', 'Option 1 · channelled oat (south wall)', bed('uphol', 1), '#c4b69c'],
  ]);

  layer('decor.master.linen', G, RM, 'Bed linen & cushions', Object.entries({ mango: 'Ivory with mango-leaf throw', terra: 'Oat with terracotta throw', sage: 'Sage duvet, ivory throw', white: 'Crisp white hotel linen' }).map(([k, l]) => [k, l, oriented((ctx, o) => { const r = newRoom(ctx, 'linen'); r.loc.add(atBed(o, linenSet(LINENS[k]))); return r.root; }), LINENS[k].throwC === '#e8e0cc' ? '#a9ae96' : LINENS[k].throwC]));

  const side = (kind, lamp) => oriented((ctx, o) => {
    const r = newRoom(ctx, 'bedside'); const inner = group('bs');
    for (const s of [-1, 1]) { const t = nightstand(kind); t.position.set(s * 1.38, 0, -0.95); inner.add(t); const l = tableLamp(ctx, lamp); l.position.set(s * 1.38, 0.57, -0.97); inner.add(l); }
    r.loc.add(atBed(o, inner)); return r.root;
  });
  layer('furn.master.bedside', G, RM, 'Bedside tables & lamps', [
    ['teak', 'Teak drawers · ceramic lamps', side('teak', 'ceramic'), '#795038'],
    ['cane', 'Ivory & cane · rattan lamps', side('cane', 'rattan'), '#c9a56a'],
    ['classic', 'Carved classic · brass lamps', side('classic', 'brass'), '#5a3a26'],
  ]);

  const bench = (kind) => oriented((ctx, o) => {
    const r = newRoom(ctx, 'bench'); const b = group('bench', [0, 0, 1.38]);
    if (kind === 'boucle') { for (const sx of [-1, 1]) b.add(cyl(0.02, 0.03, 0.18, M.teak(), [sx * 0.68, 0, 0.14], 10), cyl(0.02, 0.03, 0.18, M.teak(), [sx * 0.68, 0, -0.14], 10)); b.add(rbox(1.56, 0.26, 0.44, 0.1, boucle('#d8cdb8'), [0, 0.18, 0])); b.add(rbox(1.5, 0.03, 0.4, 0.012, M.teak(), [0, 0.15, 0])); }
    else if (kind === 'slat') { for (const sx of [-1, 1]) b.add(wbox(0.05, 0.43, 0.42, M.teak(), [sx * 0.7, 0, 0])); for (let i = 0; i < 6; i++) b.add(wbox(1.5, 0.035, 0.055, M.teak(), [0, 0.43, -0.2 + i * 0.08])); b.add(rbox(1.4, 0.05, 0.28, 0.025, fab(C.MANGO), [0.0, 0.0 + 0.465, 0])); b.add(rbox(0.5, 0.05, 0.34, 0.02, fab('#e8e0cc'), [0.35, 0.51, 0.0]));}
    else { for (const sx of [-1, 1]) { const p = cyl(0.27, 0.27, 0.4, caneMat('#b98d57', 2, 1), [sx * 0.5, 0, 0], 28); b.add(p); b.add(cyl(0.285, 0.285, 0.05, fab('#d8cdb8'), [sx * 0.5, 0.4, 0], 28)); } }
    r.loc.add(atBed(o, b)); return r.root;
  });
  layer('furn.master.bench', G, RM, 'Bench at the foot of the bed', [
    ['boucle', 'Bouclé bench on teak legs', bench('boucle'), '#d8cdb8'],
    ['slat', 'Teak slatted bench, olive cushion', bench('slat'), '#795038'],
    ['poufs', 'Pair of cane poufs', bench('poufs'), '#b98d57'],
  ]);

  const bedRug = (kind) => oriented((ctx, o) => {
    const r = newRoom(ctx, 'bed-rug'); const g = group('rug', [0, 0, 0.55]);
    const spec = { kilim: { w: 3.0, d: 2.9, name: 'rug', args: { bg: '#c9bba5', a: '#7a2f26', b: '#515c40', c: '#b56c48' } }, dhurrie: { w: 3.0, d: 2.9, name: 'dhurrie', args: { bg: '#e8dcc2', a: '#515c40', b: '#b56c48' } }, jute: { w: 3.0, d: 2.9, name: 'jute', args: {} } }[kind];
    g.add(rugMesh({ ...spec, pos: [0, 0], y: 0.012, ry: 0 })); r.loc.add(atBed(o, g)); return r.root;
  });
  layer('furn.master.rug', G, RM, 'Rug under the bed', [
    ['kilim', 'Oat & oxblood kilim', bedRug('kilim'), '#7a2f26'],
    ['dhurrie', 'Ivory & mango dhurrie', bedRug('dhurrie'), '#e8dcc2'],
    ['jute', 'Natural jute', bedRug('jute'), '#b79a68'],
  ]);

  // ---------------------------------------------------------------- TV / media
  const consoleBody = (variant) => {
    const g = group('console'); const t = variant === 'walnut' ? M.walnut() : M.teak(); const br = M.brass();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.02, 0.03, 0.14, M.darkwood(), [sx * 0.8, 0, sz * 0.15], 10));
    g.add(wbox(1.8, 0.36, 0.42, t, [0, 0.12, 0])); g.add(rbox(1.84, 0.03, 0.45, 0.012, t, [0, 0.48, 0]));
    for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.58; g.add(box(0.54, 0.31, 0.015, M.darkwood(), [x, 0.14, 0.215])); if (variant === 'walnut') { const p = cyl(0.007, 0.007, 0.1, br, [x, 0.3, 0.235], 8); p.rotation.z = PI / 2; g.add(p); } else g.add(box(0.46, 0.23, 0.012, caneMat('#c9a56a', 2.5, 2), [x, 0.18, 0.226])); }
    return g;
  };
  const tvUnit = (variant) => oriented((ctx, o) => {
    const r = newRoom(ctx, 'tv'); const g = group('tv-unit'); g.add(consoleBody(variant));
    if (variant === 'slat') { for (let i = 0; i < 24; i++) g.add(wbox(0.0735, 1.0, 0.035, M.teak(), [(i - 11.5) * 0.0755, 0.5, -0.19])); g.add(wbox(1.86, 0.04, 0.06, M.darkwood(), [0, 1.5, -0.19])); const t = tv(); t.position.set(0, 0.98, -0.14); g.add(t); g.add(sphere(0.12, M.ceramic('#d6cbb4'), [0.7, 0.62, 0.02], 1, 1.3, 1)); g.add(rbox(0.3, 0.05, 0.22, 0.02, fab(C.OAT), [-0.65, 0.51, 0.02])); g.add(rbox(0.26, 0.04, 0.2, 0.02, fab(C.TERRA), [-0.65, 0.56, 0.02])); }
    else if (variant === 'walnut') { g.add(box(0.7, 0.025, 0.4, M.steel(), [0, 0, -0.5])); g.add(cyl(0.03, 0.03, 0.9, M.steel(), [0, 0.02, -0.5], 12)); const t = tv(); t.position.set(0, 1.0, -0.47); g.add(t); g.add(glb('brass_vase_02', { pos: [0.7, 0.02], y: 0.51, h: 0.3 })); g.add(glb('wooden_bowl_01', { pos: [-0.6, 0.0], y: 0.51, w: 0.3 })); }
    else { // art & plants (no TV)
      const f = artFrame({ w: 1.15, h: 0.85, pos: [0, 0.5 + 0.45, -0.14], ry: 0, tex: 'abstract', args: { bg: '#efe6d2', c1: '#994c3b', c2: '#365c68', c3: '#515c40' }, frame: '#2b1d14' }); f.rotation.x = -0.07; g.add(f);
      g.add(glb('brass_vase_03', { pos: [0.72, 0.02], y: 0.51, h: 0.42 })); g.add(glb('potted_plant_02', { pos: [-0.72, 0.0], y: 0.51, h: 0.55 })); }
    g.rotation.y = o === 2 ? -PI / 2 : 0; g.position.set(...(o === 2 ? [4.15, 0, 2.2] : [1.3, 0, 0.42]));
    r.loc.add(g); return r.root;
  });
  layer('furn.master.tv', G, RM, 'TV unit / media wall', [
    ['slat', 'Teak console with slatted TV panel', tvUnit('slat'), '#795038'],
    ['walnut', 'Walnut console, floor-stand TV', tvUnit('walnut'), '#4a3324'],
    ['art', 'Console with art & plant (no TV)', tvUnit('art'), '#994c3b'],
  ]);

  // ---------------------------------------------------------------- sitting area
  const sofa = (mk, pil) => (ctx) => { const r = newRoom(ctx, 'sofa'); r.loc.add(sofaRun({ a: [8.5, 1.18], b: [8.5, 3.66], y: 0, depth: 0.92, mat: mk(), base: M.wood('#6a4228'), arms: [true, true], pillows: [], radius: 0.1 }));
    pil.forEach(([t, c, sz = 0.46]) => { const g = group('pillow', [8.16, 0.47, 1.18 + 0.4 + t * 1.68], -PI / 2); const p = rbox(sz, sz * 0.9, 0.13, 0.06, fab(c), [0, 0, 0]); p.rotation.x = -0.3; g.add(p); r.loc.add(g); }); return r.root; };
  layer('furn.master.sofa', G, RM, 'Sitting-area sofa (3-seater)', [
    ['oat', 'Oatmeal bouclé', sofa(() => boucle('#d3c7b0'), [[0.18, C.SAGE], [0.82, C.TERRA, 0.4]]), '#d3c7b0'],
    ['sage', 'Sage linen', sofa(() => fab(C.SAGE), [[0.18, '#efe7d6'], [0.82, C.LATERITE, 0.4]]), C.SAGE],
    ['terra', 'Terracotta velvet', sofa(() => velvet('#a85a3c'), [[0.18, '#e8dcc2'], [0.82, C.MANGO, 0.4]]), '#a85a3c'],
    ['leather', 'Tan leather', sofa(() => leather('#c98f58'), [[0.2, '#e8dcc2'], [0.8, C.MANGO, 0.4]]), '#a87a50'],
  ]);
  const chairs = (mk) => (ctx) => {
    const r = newRoom(ctx, 'chairs'); const defs = [[[7.15, 0.98], [7.0, 2.4]], [[6.1, 3.35], [7.0, 2.4]]];
    defs.forEach(([p, t], i) => { const c = mk(); c.position.set(p[0], 0, p[1]); c.rotation.y = faceTo(p, t); r.loc.add(c); }); return r.root;
  };
  const glbChair = (name, h, tint) => () => glb(name, { pos: [0, 0], y: 0, h, tint });
  layer('furn.master.chairs', G, RM, 'Accent chairs (×2)', [
    ['cane', 'Teak & cane lounge, olive cushion', chairs(() => caneLounge(C.MANGO)), '#515c40'],
    ['cane_terra', 'Teak & cane lounge, terracotta', chairs(() => caneLounge('#a85a3c')), '#a85a3c'],
    ['classic', 'Classic upholstered armchair', chairs(glbChair('ArmChair_01', 0.95, '#efe8d8')), '#d8d0bc'],
    ['midcentury', 'Mid-century lounge (leather)', chairs(glbChair('mid_century_lounge_chair', 0.85)), '#795038'],
  ]);
  const tables = (kind) => (ctx) => {
    const r = newRoom(ctx, 'tables'); const g = r.loc;
    if (kind === 'stone') { const st = M.stone('marble_01', '#d9cfba'); g.add(cyl(0.3, 0.34, 0.38, M.teak(), [7.0, 0, 2.45], 32)); const top = cyl(0.5, 0.5, 0.045, st, [7.0, 0.38, 2.45], 40); top.scale.set(1, 1, 0.72); top.rotation.y = 0.5; g.add(top);
      g.add(cyl(0.21, 0.21, 0.5, M.wood('#6a4228'), [6.45, 0, 3.35], 28)); g.add(cyl(0.23, 0.23, 0.025, M.brass(), [6.45, 0.5, 3.35], 28)); g.add(cyl(0.2, 0.2, 0.4, st, [8.15, 0, 4.0], 28)); }
    else if (kind === 'round') { g.add(glb('coffee_table_round_01', { pos: [7.0, 2.45], y: 0, w: 0.95 })); g.add(glb('side_table_tall_01', { pos: [6.45, 3.4], y: 0, h: 0.55 })); g.add(glb('side_table_01', { pos: [8.15, 4.0], y: 0, h: 0.45 })); }
    else { g.add(glb('modern_coffee_table_01', { pos: [7.0, 2.45], y: 0, w: 1.1, ry: PI / 2 })); g.add(glb('side_table_01', { pos: [6.45, 3.4], y: 0, h: 0.5 })); g.add(glb('side_table_tall_01', { pos: [8.15, 4.0], y: 0, h: 0.55 })); }
    // tabletop styling
    const y0 = kind === 'stone' ? 0.425 : kind === 'round' ? 0.5 : 0.4;
    g.add(rbox(0.3, 0.05, 0.22, 0.01, M.plain('#5a3a26', 0.7), [6.95, y0, 2.5], 0.3)); g.add(rbox(0.26, 0.04, 0.2, 0.01, M.plain('#d8cfbc', 0.7), [6.95, y0 + 0.05, 2.5], 0.2)); g.add(glb('wooden_bowl_01', { pos: [7.15, 2.35], y: y0, w: 0.26 }));
    return r.root;
  };
  layer('furn.master.tables', G, RM, 'Coffee & nesting tables', [
    ['stone', 'Stone-top nesting tables', tables('stone'), '#d9cfba'],
    ['round', 'Round teak tables', tables('round'), '#795038'],
    ['modern', 'Slim modern coffee table', tables('modern'), '#b5ad99'],
  ]);
  const rug2 = (name, args, w, d) => (ctx) => { const r = newRoom(ctx, 'sit-rug'); r.loc.add(rugMesh({ w, d, name, args, pos: [7.0, 2.5], y: 0.012, ry: 0 })); return r.root; };
  layer('furn.master.rug2', G, RM, 'Sitting-area rug', [
    ['jute', 'Natural jute weave', rug2('jute', {}, 3.2, 2.6), '#b79a68'],
    ['dhurrie', 'Ivory dhurrie, terracotta', rug2('dhurrie', { bg: '#e8dcc2', a: '#b56c48', b: '#515c40' }, 3.2, 2.6), '#e8dcc2'],
    ['kilim', 'Sage & oxblood kilim', rug2('rug', { bg: '#939781', a: '#d9c8a0', b: '#7a2f26', c: '#515c40' }, 3.0, 2.4), '#939781'],
  ]);

  // ---------------------------------------------------------------- study
  const deskItems = (g, y) => { g.add(glb('desk_lamp_arm_01', { pos: [-0.75, -0.18], y, h: 0.5 })); g.add(rbox(0.32, 0.03, 0.22, 0.01, M.plain('#5a3a26', 0.7), [0.55, y, -0.12], 0.2)); g.add(rbox(0.28, 0.03, 0.2, 0.01, M.plain('#d8cfbc', 0.7), [0.55, y + 0.03, -0.12], 0.4)); g.add(glb('ceramic_vase_01', { pos: [0.8, -0.2], y, h: 0.26 })); const lap = box(0.34, 0.015, 0.23, M.steel(), [-0.05, y, 0.0]); g.add(lap); };
  const desk = (kind) => (ctx) => {
    const r = newRoom(ctx, 'desk'); const g = group('desk', [5.75, 0, 7.02], PI); // user side +z faces north
    if (kind === 'teak') {
      const t = M.teak(); g.add(wbox(1.9, 0.04, 0.72, t, [0, 0.72, 0])); for (const sx of [-1, 1]) g.add(wbox(0.04, 0.72, 0.68, t, [sx * 0.93, 0, 0])); g.add(wbox(1.8, 0.4, 0.02, t, [0, 0.32, -0.3]));
      g.add(wbox(0.42, 0.66, 0.6, t, [0.69, 0.05, 0])); for (let i = 0; i < 3; i++) { g.add(wbox(0.38, 0.19, 0.02, M.darkwood(), [0.69, 0.08 + i * 0.2, 0.3])); const p = cyl(0.006, 0.006, 0.1, M.brass(), [0.69, 0.17 + i * 0.2, 0.32], 8); p.rotation.z = PI / 2; g.add(p); }
    } else {
      const wn = M.walnut(), st = M.steel(); g.add(wbox(1.9, 0.04, 0.75, wn, [0, 0.72, 0])); for (const sx of [-1, 1]) { g.add(box(0.03, 0.72, 0.62, st, [sx * 0.85, 0, 0])); g.add(box(0.03, 0.03, 0.7, st, [sx * 0.85, 0, 0])); }
      g.add(box(1.7, 0.025, 0.03, st, [0, 0.42, -0.28])); g.add(wbox(0.5, 0.16, 0.5, wn, [0.55, 0.52, 0.0])); g.add(box(0.46, 0.12, 0.012, M.darkwood(), [0.55, 0.54, 0.255])); const p = cyl(0.006, 0.006, 0.12, M.brass(), [0.55, 0.6, 0.265], 8); p.rotation.z = PI / 2; g.add(p);
    }
    deskItems(g, 0.76); r.loc.add(g);
    const ch = deskChair(kind === 'teak' ? 'cane' : 'leather'); ch.position.set(5.5, 0, 6.2); ch.rotation.y = 0.12; r.loc.add(ch); return r.root;
  };
  const builtDesk = (ctx) => {
    const r = newRoom(ctx, 'desk-bi'); const a = [6.75, 7.29], b = [4.85, 7.29];
    r.loc.add(cabinetRun(ctx, { a, b, y: 0, h: 0.76, depth: 0.58, side: 1, mat: ctx.mats.slot('joinery.master'), top: M.oak(), topT: 0.04, topOver: 0.03, doors: 0.48, pull: true, plinth: 0.06 }));
    const sh = wbox(1.9, 0.035, 0.26, M.oak(), [5.8, 1.55, 7.15]); r.loc.add(sh); r.loc.add(wbox(1.9, 0.035, 0.26, M.oak(), [5.8, 1.95, 7.15]));
    r.loc.add(bookRow(1.5, 0.28, 11, [5.8, 1.585, 7.12])); r.loc.add(bookRow(1.5, 0.26, 21, [5.8, 1.985, 7.12])); r.loc.add(wbox(1.9, 0.03, 0.04, M.darkwood(), [5.8, 1.5, 7.27]));
    const g = group('di', [5.8, 0.76, 7.0], PI); deskItems(g, 0.0); r.loc.add(g);
    const ch = deskChair('cane'); ch.position.set(5.5, 0, 6.15); ch.rotation.y = -0.1; r.loc.add(ch); return r.root;
  };
  layer('furn.master.desk', G, RM, 'Study desk & chair', [
    ['teak', 'Teak writing desk, cane chair', desk('teak'), '#795038'],
    ['walnut', 'Walnut desk on steel legs, leather chair', desk('walnut'), '#4a3324'],
    ['builtin', 'Built-in joinery desk with shelves', builtDesk, '#8a6a3a'],
  ]);

  // ---------------------------------------------------------------- storage / bookshelf on the diagonal wall
  const diag = () => { const A = [8.6, 6.57], B = [6.94, 7.26]; const d = [B[0] - A[0], B[1] - A[1]]; const L = Math.hypot(d[0], d[1]); const dn = [d[0] / L, d[1] / L]; const n = [-dn[1], dn[0]]; /* into the room (north-west) */ return { A, B, L, dn, n, c: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], yaw: Math.atan2(n[0], n[1]) }; };
  const storage = (kind) => (ctx) => {
    const r = newRoom(ctx, 'storage'); const D = diag();
    if (kind === 'joinery') { r.loc.add(cabinetRun(ctx, { a: D.A, b: D.B, y: 0, h: 2.35, depth: 0.5, side: 1, mat: ctx.mats.slot('joinery.master'), pull: true, doors: 0.5, plinth: 0.08 })); }
    else if (kind === 'teak') { const n = 2, w = D.L / n; for (let i = 0; i < n; i++) { const c = [D.A[0] + D.dn[0] * w * (i + 0.5) + D.n[0] * 0.19, D.A[1] + D.dn[1] * w * (i + 0.5) + D.n[1] * 0.19]; const b = bookcase(w - 0.02, 2.2, 0.36, { rows: 6, seed: 5 + i * 7 }); b.position.set(c[0], 0, c[1]); b.rotation.y = D.yaw; r.loc.add(b); } }
    else { const c1 = [D.A[0] + D.dn[0] * 0.65 + D.n[0] * 0.3, D.A[1] + D.dn[1] * 0.65 + D.n[1] * 0.3], c2 = [D.A[0] + D.dn[0] * 1.55 + D.n[0] * 0.3, D.A[1] + D.dn[1] * 1.55 + D.n[1] * 0.3]; r.loc.add(glb('wooden_bookshelf_worn', { pos: c1, y: 0, h: 2.0, ry: D.yaw })); r.loc.add(glb('wooden_display_shelves_01', { pos: c2, y: 0, h: 1.5, ry: D.yaw + PI / 2 })); r.loc.add(glb('wicker_basket_02', { pos: [c2[0] + D.n[0] * 0.15, c2[1] + D.n[1] * 0.15], y: 0, w: 0.4 })); }
    return r.root;
  };
  layer('furn.master.storage', G, RM, 'Bookshelves & storage (study corner)', [
    ['bookcase', 'Teak bookcases with books', storage('teak'), '#795038'],
    ['joinery', 'Full-height joinery cupboards', storage('joinery'), '#6f5a3c'],
    ['rustic', 'Rustic bookshelf & display shelves', storage('rustic'), '#8a6a3a'],
  ]);

  // ---------------------------------------------------------------- wall art
  const art = (kind) => oriented((ctx, o) => {
    const r = newRoom(ctx, 'art'); const g = group('art');
    if (kind === 'botanical') { for (let i = -1; i <= 1; i++) g.add(artFrame({ w: 0.5, h: 0.7, pos: [i * 0.66, 1.78, -1.16], ry: 0, tex: 'botanical', args: { seed: i + 3 }, frame: '#2b1d14' })); }
    else if (kind === 'abstract') { g.add(artFrame({ w: 1.5, h: 1.0, pos: [0, 1.7, -1.16], ry: 0, tex: 'abstract', args: { bg: '#efe6d2', c1: '#994c3b', c2: '#365c68', c3: '#515c40' }, frame: '#2b1d14' })); }
    else { for (const [x, y, rr] of [[-0.55, 1.62, 0.26], [0.05, 1.95, 0.36], [0.62, 1.6, 0.24]]) { const d = cyl(rr, rr, 0.03, caneMat('#c9a56a', 2.5, 2.5), [x, 0, -1.15], 32); d.rotation.x = PI / 2; d.position.set(x, y, -1.15); g.add(d); const rim = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.016, 8, 40), M.teak()); rim.position.set(x, y, -1.14); g.add(rim); } }
    r.loc.add(atBed(o, g));
    // study wall piece (south wall above the desk) – independent of bed orientation
    const s = group('study-art'); if (kind === 'botanical') { s.add(artFrame({ w: 0.6, h: 0.8, pos: [5.8, 1.6, 7.31], ry: PI, tex: 'botanical', args: { seed: 9 } })); } else if (kind === 'abstract') { s.add(glb('ornate_mirror_01', { pos: [5.8, 7.3], y: 1.2, w: 0.75, ry: PI })); } else { s.add(artFrame({ w: 0.9, h: 0.6, pos: [5.8, 1.65, 7.31], ry: PI, tex: 'pichwai', args: {} })); }
    r.loc.add(s);
    return r.root;
  });
  layer('decor.master.art', G, RM, 'Wall art over the bed & desk', [
    ['botanical', 'Botanical triptych', art('botanical'), '#4a5a3a'],
    ['abstract', 'Large abstract canvas & mirror', art('abstract'), '#994c3b'],
    ['cane', 'Woven cane discs', art('cane'), '#c9a56a'],
  ]);

  // ---------------------------------------------------------------- curtains
  const curtains = (kind) => (ctx) => {
    const r = newRoom(ctx, 'curtains'); const g = r.loc; const br = M.brass();
    const mat = kind === 'sage' ? fab(C.SAGE) : kind === 'print' ? texMat('blockprint', { bg: '#efe7d6', ink: '#994c3b' }, 1.2, 4) : fab(C.OAT);
    const rodM = kind === 'pelmet' ? M.teak() : br;
    g.add(rodX(6.5, 2.82, 0.2, rodM, 3.4)); for (const x of [0.1, 6.7]) g.add(sphere(0.03, rodM, [x, 2.82, 0.2]));
    for (const [x, w] of [[0.85, 1.2], [5.95, 1.2]]) { const d = drape(w, 2.78, mat, { folds: 7, amp: 0.055 }); d.position.set(x, 2.8, 0.22); g.add(d); }
    if (kind === 'voile') { const d = drape(4.3, 2.78, sheerMat('#f3eee2', 0.4), { folds: 14, amp: 0.035 }); d.position.set(3.4, 2.8, 0.16); g.add(d); }
    if (kind === 'pelmet') g.add(wbox(6.7, 0.24, 0.16, M.teak(), [3.4, 2.62, 0.2]));
    // east windows
    g.add(tube([8.46, 2.7, 0.4], [8.46, 2.7, 4.1], 0.014, rodM)); for (const v of [0.78, 3.82]) { const d = drape(0.62, 2.6, kind === 'voile' ? sheerMat('#f3eee2', 0.5) : mat, { folds: 4, amp: 0.045 }); d.position.set(8.47, 2.7, v); d.rotation.y = -PI / 2; g.add(d); }
    return r.root;
  };
  layer('decor.master.curtains', G, RM, 'Curtains', [
    ['sage', 'Sage linen drapes, brass rod', curtains('sage'), C.SAGE],
    ['voile', 'Oat linen with ivory voile', curtains('voile'), '#e8dcc2'],
    ['print', 'Block-print cotton, laterite', curtains('print'), '#994c3b'],
    ['pelmet', 'Oat linen, teak pelmet', curtains('pelmet'), '#795038'],
  ]);

  // ---------------------------------------------------------------- plants & accessories
  layer('decor.master.plants', G, RM, 'Plants', [
    ['lush', 'Lush potted plants', (ctx) => { const r = newRoom(ctx, 'plants'); r.loc.add(glb('potted_plant_01', { pos: [8.05, 0.75], y: 0, h: 1.55 })); r.loc.add(glb('potted_plant_02', { pos: [4.45, 7.0], y: 0, h: 0.95 })); r.loc.add(glb('potted_plant_02', { pos: [1.7, 0.42], y: 0, h: 0.85 })); return r.root; }, C.MANGO],
    ['palms', 'Tall palms in clay', (ctx) => { const r = newRoom(ctx, 'plants'); r.loc.add(glb('planter_pot_clay', { pos: [8.05, 0.75], y: 0, h: 0.55 })); r.loc.add(glb('potted_plant_04', { pos: [8.05, 0.75], y: 0.4, h: 1.7 })); r.loc.add(glb('potted_plant_01', { pos: [4.45, 7.0], y: 0, h: 1.3 })); return r.root; }, '#6f7f4a'],
  ]);
  layer('decor.master.accessories', G, RM, 'Baskets, vases & throws', [
    ['baskets', 'Wicker baskets & brass urn', (ctx) => { const r = newRoom(ctx, 'acc'); r.loc.add(glb('wicker_basket_02', { pos: [8.0, 3.95], y: 0, w: 0.42 })); r.loc.add(glb('brass_vase_01', { pos: [4.5, 1.0], y: 0, h: 0.75 })); r.loc.add(glb('wicker_basket_01', { pos: [4.6, 3.55], y: 0, w: 0.45 })); return r.root; }, '#b98d57'],
    ['ceramics', 'Ceramic floor vases', (ctx) => { const r = newRoom(ctx, 'acc'); r.loc.add(glb('antique_ceramic_vase_01', { pos: [4.5, 1.0], y: 0, h: 0.7 })); r.loc.add(glb('ceramic_vase_03', { pos: [8.0, 3.95], y: 0, h: 0.5 })); return r.root; }, '#365c68'],
  ]);

  // ---------------------------------------------------------------- lighting & fans
  const dl = (ctx, W, pts) => recessed(ctx, pts.map((p) => W(p[0], p[1])), 1, { intensity: 4 });
  layer('light.master', G, RM, 'Bedroom lighting', [
    ['pendant', 'Rattan pendant over seating + downlights', (ctx) => { const { root, W } = newRoom(ctx, 'light'); root.add(pendant(ctx, W(7.0, 2.45), { fl: 1, drop: 0.36, r: 0.36, color: '#d9c08a', intensity: 12, dist: 9 })); root.add(dl(ctx, W, [[2.0, 1.1], [2.0, 3.3], [5.5, 6.1]])); return root; }, '#d9c08a'],
    ['bedpend', 'Brass bedside pendants + downlights', oriented((ctx, o) => { const { root, W } = newRoom(ctx, 'light'); for (const s of [-1, 1]) { const p = bedPt(o, s * 1.38, -0.8); root.add(pendant(ctx, W(p[0], p[1]), { fl: 1, drop: 1.2, r: 0.14, color: '#d9c08a', cord: '#ae9058', intensity: 5, dist: 5, flat: 0.8 })); } root.add(dl(ctx, W, [[7.0, 2.45], [5.5, 6.1]])); return root; }), '#ae9058'],
    ['chandelier', 'Brass chandelier + downlights', (ctx) => { const { root, W } = newRoom(ctx, 'light'); const c = W(7.0, 2.45); root.add(glb('Chandelier_02', { pos: c, y: C1 - 1.0, h: 0.85 })); fixture(ctx, [c[0], C1 - 0.75, c[1]], { parent: root, intensity: 14, distance: 9 }); root.add(dl(ctx, W, [[2.0, 1.1], [2.0, 3.3], [5.5, 6.1]])); return root; }, '#ae9058'],
    ['down', 'Downlights only', (ctx) => { const { root, W } = newRoom(ctx, 'light'); root.add(dl(ctx, W, [[2.0, 1.2], [2.0, 3.2], [6.9, 2.45], [5.5, 6.1]])); return root; }, '#fff0cf'],
  ]);
  layer('fans.master', G, RM, 'Ceiling fans', [
    ['two', 'Two timber fans (bed + seating)', (ctx) => { const { root, W } = newRoom(ctx, 'fans'); root.add(ceilingFan(ctx, W(2.1, 2.3), 1)); root.add(ceilingFan(ctx, W(6.9, 2.45), 1)); return root; }, '#6a4228'],
    ['bed', 'Single fan over the bed', (ctx) => { const { root, W } = newRoom(ctx, 'fans'); root.add(ceilingFan(ctx, W(2.1, 2.3), 1, { span: 1.4 })); return root; }, '#8a5a38'],
    ['sitstudy', 'Seating + study fans', (ctx) => { const { root, W } = newRoom(ctx, 'fans'); root.add(ceilingFan(ctx, W(6.9, 2.45), 1)); root.add(ceilingFan(ctx, W(5.4, 6.0), 1, { span: 1.1 })); return root; }, '#5a3a26'],
  ]);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// MASTER DRESSING
// ---------------------------------------------------------------------------------------------------------------------------------
const vN = (u) => 3.88 + 0.0711 * (u - 0.08) + 0.15; // inner face of the skewed north wall
function runFrame(a, b, depth, side) { // like cabinetRun's holder: x along a->b, z outward (front +z), origin at the run centre mid-depth
  if (side < 0) [a, b] = [b, a];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; const nx = -dz, nz = dx;
  const h = new THREE.Group(); h.position.set((a[0] + b[0]) / 2 + nx * depth / 2, 0, (a[1] + b[1]) / 2 + nz * depth / 2);
  h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(dx, 0, dz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz))); return { h, L };
}
function clothes(g, w, y, seed) { const cols = ['#ede6d8', '#515c40', '#c9bba5', '#994c3b', '#365c68', '#939781', '#2b2b2b', '#b56c48']; let x = -w / 2 + 0.06, i = 0; while (x < w / 2 - 0.08) { const c = cols[(seed + i * 3) % cols.length]; const ww = 0.045 + ((seed + i) % 3) * 0.015; g.add(rbox(ww, 0.85 - ((i % 3) * 0.08), 0.35, 0.012, fab(c), [x, y - 0.85 + (i % 3) * 0.08, 0])); x += ww + 0.012; i++; } }
function registerDress() {
  const wardrobe = (kind) => (ctx) => {
    const r = newRoom(ctx, 'wardrobe'); const { W } = r; const a = W(0.28, vN(0.28)), b = W(3.8, vN(3.8)); const slot = ctx.mats.slot('joinery.master');
    if (kind === 'shaker') { r.root.add(cabinetRun(ctx, { a, b, y: F1, h: 2.45, depth: 0.6, side: 1, mat: slot, pull: true, doors: 0.58, plinth: 0.1 })); }
    else {
      const { h, L } = runFrame(a, b, 0.6, 1); h.position.y = F1; const n = Math.round(L / 0.6), w = L / n;
      h.add(box(L, 2.4, 0.56, slot, [0, 0.1, -0.02])); h.add(box(L, 0.1, 0.5, M.plain('#1d1b18', 0.8), [0, 0, -0.0]));
      if (kind === 'cane') {
        const t = M.teak(), c = caneMat('#c9a56a', 2.2, 5);
        for (let i = 0; i < n; i++) { const cx = (i - (n - 1) / 2) * w; h.add(box(w - 0.01, 2.3, 0.02, M.darkwood(), [cx, 0.1, 0.285])); h.add(box(w - 0.12, 2.1, 0.012, c, [cx, 0.2, 0.298]));
          for (const sx of [-1, 1]) h.add(box(0.04, 2.3, 0.03, t, [cx + sx * (w / 2 - 0.03), 0.1, 0.29])); h.add(box(w - 0.01, 0.04, 0.03, t, [cx, 2.36, 0.29])); h.add(box(w - 0.01, 0.04, 0.03, t, [cx, 0.1, 0.29]));
          const p = cyl(0.008, 0.008, 0.28, M.brass(), [cx + (i % 2 ? -1 : 1) * (w / 2 - 0.09), 0.95, 0.32], 8); h.add(p); }
        h.add(box(L + 0.03, 0.04, 0.62, t, [0, 2.5, 0.0]).clone());
      } else { // open teak rail & shelves
        const t = M.teak(); h.children.length = 0; h.add(box(L, 2.4, 0.03, M.plain('#2a1f18', 0.9), [0, 0.05, -0.27]));
        for (let i = 0; i <= n; i++) h.add(wbox(0.035, 2.4, 0.56, t, [(i - n / 2) * w, 0.05, 0]));
        h.add(wbox(L, 0.04, 0.58, t, [0, 0.03, 0])); h.add(wbox(L + 0.04, 0.05, 0.6, t, [0, 2.4, 0]));
        for (let i = 0; i < n; i++) { const cx = (i - (n - 1) / 2) * w; if (i % 3 === 1) { for (const y of [0.55, 1.05, 1.55, 2.0]) h.add(wbox(w - 0.04, 0.03, 0.54, t, [cx, y, 0])); for (const [y, c] of [[0.58, '#ede6d8'], [1.08, '#c9bba5'], [1.58, '#939781']]) { for (let k = 0; k < 3; k++) h.add(rbox(w - 0.14, 0.09, 0.34, 0.03, fab(k % 2 ? c : '#e8e0cc'), [cx, y + k * 0.1, -0.04])); } h.add(glb('wicker_basket_01', { pos: [cx, 0.0], y: 2.03, w: 0.42 })); }
          else { h.add(hbar(w - 0.04, [cx, 1.95, 0], M.brass())); h.add(wbox(w - 0.04, 0.03, 0.54, t, [cx, 2.05, 0])); const gg = group('cl', [cx, 1.95, 0]); clothes(gg, w - 0.1, 0, 3 + i * 5); h.add(gg); if (i % 3 === 0) { h.add(hbar(w - 0.04, [cx, 1.0, 0], M.brass())); const g2 = group('cl2', [cx, 1.0, 0]); clothes(g2, w - 0.1, 0, 11 + i * 3); h.add(g2); } } }
      }
      r.root.add(h);
    }
    return r.root;
  };
  layer('furn.dress.wardrobe', G, DR, 'Wardrobe cabinetry (north wall)', [
    ['shaker', 'Shaker doors in joinery colour', wardrobe('shaker'), '#795038'],
    ['cane', 'Cane-panel doors, teak frames', wardrobe('cane'), '#c9a56a'],
    ['open', 'Open teak rails, shelves & baskets', wardrobe('open'), '#8a5a38'],
  ]);

  const southUnit = (kind) => (ctx) => {
    const r = newRoom(ctx, 'dress-south'); const { W } = r; const a = W(3.8, 7.28), b = W(0.28, 7.28); const { h, L } = runFrame(a, b, 0.5, 1); h.position.y = F1; const t = M.teak();
    const n = Math.round(L / 0.88), w = L / n;
    if (kind === 'drawers') { const slot = ctx.mats.slot('joinery.master'); h.add(box(L, 1.0, 0.46, slot, [0, 0.08, -0.02])); h.add(rbox(L + 0.03, 0.04, 0.5, 0.01, M.stone('marble_01', '#e8e2d6'), [0, 1.08, 0.0]));
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const cx = (i - (n - 1) / 2) * w; h.add(box(w - 0.04, 0.27, 0.02, M.darkwood(), [cx, 0.12 + k * 0.3, 0.235])); h.add(box(w - 0.22, 0.17, 0.012, caneMat('#c9a56a', 1.5, 1), [cx, 0.17 + k * 0.3, 0.248])); const p = cyl(0.006, 0.006, 0.1, M.brass(), [cx, 0.26 + k * 0.3, 0.262], 8); p.rotation.z = PI / 2; h.add(p); }
      for (let i = 0; i < n; i++) { const cx = (i - (n - 1) / 2) * w; h.add(wbox(w - 0.1, 0.03, 0.22, t, [cx, 1.5, 0.12])); h.add(wbox(w - 0.1, 0.03, 0.22, t, [cx, 1.95, 0.12])); h.add(bookRow(w - 0.2, 0.3, 31 + i, [cx, 1.53, 0.1])); h.add(glb('ceramic_vase_02', { pos: [cx - 0.2, 0.12], y: 1.98, h: 0.22 })); } }
    else { for (let i = 0; i <= n; i++) h.add(wbox(0.035, 2.3, 0.44, t, [(i - n / 2) * w, 0.05, 0])); h.add(box(L, 2.3, 0.02, M.plain('#2a1f18', 0.9), [0, 0.05, -0.22])); h.add(wbox(L, 0.04, 0.46, t, [0, 0.05, 0]));
      const glassM = M.glass();
      for (let i = 0; i < n; i++) { const cx = (i - (n - 1) / 2) * w; for (const y of [0.5, 0.95, 1.4, 1.85]) h.add(wbox(w - 0.04, 0.03, 0.42, t, [cx, y, 0]));
        if (kind === 'shoes') { for (const [y, k] of [[0.53, 0], [0.98, 1]]) for (let q = 0; q < 4; q++) h.add(rbox(0.095, 0.08, 0.26, 0.035, leather(['#5a3a26', '#2b2b2b', '#c9a070', '#7a4a2a'][(q + k) % 4]), [cx - 0.3 + q * 0.2 + (q % 2 ? -0.05 : 0.05), y, 0.0]));
          for (const [y, c] of [[1.43, '#ede6d8'], [1.88, '#c9bba5']]) for (let k = 0; k < 3; k++) h.add(rbox(w - 0.16, 0.08, 0.32, 0.03, fab(k % 2 ? c : '#e8e0cc'), [cx, y + k * 0.085, 0.0])); h.add(glb('wicker_basket_01', { pos: [cx, 0], y: 0.07, w: 0.4 })); }
        else { h.add(box(w - 0.06, 1.1, 0.012, glassM, [cx, 0.08, 0.22])); h.add(box(w - 0.06, 1.1, 0.012, glassM, [cx, 1.22, 0.22])); h.add(rbox(0.26, 0.13, 0.2, 0.05, leather('#7a4a2a'), [cx - 0.15, 0.5 + 0.03, 0])); h.add(rbox(0.26, 0.17, 0.14, 0.05, leather('#c9a070'), [cx + 0.15, 0.95 + 0.03, 0])); h.add(rbox(0.3, 0.12, 0.2, 0.04, fab(C.MANGO), [cx, 1.4 + 0.03, 0])); } } }
    r.root.add(h); return r.root;
  };
  layer('furn.dress.shelves', G, DR, 'Shelving & display (south wall)', [
    ['shoes', 'Open teak shelves — shoes & baskets', southUnit('shoes'), '#8a5a38'],
    ['drawers', 'Cane drawers, marble top & shelves', southUnit('drawers'), '#c9a56a'],
    ['glass', 'Glass-fronted display bays', southUnit('glass'), '#a8b8b0'],
  ]);

  const island = (kind) => (ctx) => {
    const r = newRoom(ctx, 'island'); const g = group('island', [2.0, 0, 5.78]);
    if (kind === 'drawer') { g.add(box(1.5, 0.88, 0.78, ctx.mats.slot('joinery.master'), [0, 0.06, 0])); g.add(box(1.4, 0.06, 0.7, M.plain('#1d1b18', 0.8), [0, 0, 0])); g.add(rbox(1.62, 0.045, 0.9, 0.015, M.stone('marble_01', '#e8e2d6'), [0, 0.94, 0]));
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { g.add(box(0.66, 0.24, 0.02, M.darkwood(), [s * 0.35, 0.1 + k * 0.28, 0.395])); const p = cyl(0.006, 0.006, 0.12, M.brass(), [s * 0.35, 0.2 + k * 0.28, 0.42], 8); p.rotation.z = PI / 2; g.add(p); }
      g.add(rbox(0.5, 0.025, 0.3, 0.01, M.brass(), [-0.45, 0.985, 0])); g.add(glb('brass_vase_04', { pos: [0.55, 0.0], y: 0.985, h: 0.3 })); g.add(glb('wooden_bowl_02', { pos: [-0.45, 0.0], y: 1.0, w: 0.28 })); }
    else if (kind === 'boucle') { g.add(rbox(1.5, 0.44, 0.62, 0.17, boucle('#d8cdb8'), [0, 0.1, 0])); for (const sx of [-1, 1]) g.add(cyl(0.02, 0.03, 0.12, M.teak(), [sx * 0.62, 0, 0.0], 10)); g.add(rbox(0.5, 0.05, 0.4, 0.02, fab(C.TERRA), [0.45, 0.545, 0.0], 0.15)); }
    else { g.add(cyl(0.5, 0.5, 0.44, velvet('#5f6a4a'), [-0.3, 0, 0], 40)); g.add(cyl(0.505, 0.505, 0.02, M.brass(), [-0.3, 0.2, 0], 40)); g.add(rbox(0.96, 0.04, 0.44, 0.015, M.teak(), [0.55, 0.43, 0.15])); for (const [x, z] of [[0.2, -0.0], [0.9, 0.0], [0.2, 0.3], [0.9, 0.3]]) g.add(cyl(0.02, 0.02, 0.43, M.teak(), [x + 0.05, 0, z + 0.0 - 0.07], 8)); g.add(rbox(0.3, 0.05, 0.2, 0.02, fab(C.OAT), [0.55, 0.47, 0.15])); }
    r.loc.add(g); return r.root;
  };
  layer('furn.dress.island', G, DR, 'Island / ottoman', [
    ['drawer', 'Drawer island, marble top', island('drawer'), '#795038'],
    ['boucle', 'Bouclé ottoman bench', island('boucle'), '#d8cdb8'],
    ['round', 'Round velvet pouf & teak stool', island('round'), '#5f6a4a'],
  ]);

  const mirror = (kind) => (ctx) => {
    const r = newRoom(ctx, 'dress-mirror'); const g = r.loc; const mirrM = new THREE.MeshStandardMaterial({ color: 0xc8d2d0, roughness: 0.04, metalness: 0.9 });
    if (kind === 'cheval') { const m = group('cheval', [0.5, 0, 4.72], PI / 2); const t = M.teak(); for (const sx of [-1, 1]) m.add(box(0.045, 1.85, 0.05, t, [sx * 0.37, 0, 0])); m.add(box(0.8, 0.05, 0.05, t, [0, 1.8, 0])); m.add(box(0.8, 0.05, 0.05, t, [0, 0.12, 0])); const pn = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.68), mirrM); pn.position.set(0, 0.97, 0.02); m.add(pn); for (const sx of [-1, 1]) m.add(box(0.05, 0.06, 0.5, t, [sx * 0.37, 0, -0.15 * 0]).clone()); m.rotation.x = 0; g.add(m); for (const sx of [-1, 1]) g.add(tube([0.35, 0.0, 4.72 + sx * 0.36], [0.12, 0.7, 4.72 + sx * 0.36], 0.018, t)); }
    else if (kind === 'arch') { const m = group('arch', [0.14, 0, 4.7], PI / 2); const sh = archShape(0.8, 1.9, 0.4, 0.05); const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: false }), M.brass()); m.add(fr); const pn = new THREE.Mesh(new THREE.ExtrudeGeometry(archShape(0.74, 1.84, 0.37, 0.08), { depth: 0.01, bevelEnabled: false }), mirrM); pn.position.z = 0.036; m.add(pn); g.add(m); }
    else { const m = group('round', [0.14, 1.55, 4.72], PI / 2); m.add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.025, 10, 48), M.brass())); const pn = new THREE.Mesh(new THREE.CircleGeometry(0.4, 48), mirrM); pn.position.z = 0.01; m.add(pn); g.add(m); const m2 = group('round2', [3.86, 1.5, 4.7], -PI / 2); m2.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 10, 48), M.brass())); const p2 = new THREE.Mesh(new THREE.CircleGeometry(0.3, 48), mirrM); p2.position.z = 0.01; m2.add(p2); g.add(m2); }
    return r.root;
  };
  layer('decor.dress.mirror', G, DR, 'Mirrors', [
    ['cheval', 'Teak cheval mirror', mirror('cheval'), '#795038'],
    ['arch', 'Tall brass arch mirror', mirror('arch'), '#ae9058'],
    ['round', 'Round brass mirrors', mirror('round'), '#d8c48a'],
  ]);
  const runner = (name, args, w, d) => (ctx) => { const r = newRoom(ctx, 'dress-rug'); r.loc.add(rugMesh({ w, d, name, args, pos: [1.95, 5.78], y: 0.012, ry: 0 })); return r.root; };
  layer('furn.dress.rug', G, DR, 'Runner rug', [
    ['jute', 'Natural jute runner', runner('jute', {}, 3.4, 1.2), '#b79a68'],
    ['kilim', 'Terracotta kilim runner', runner('rug', { bg: '#994c3b', a: '#e8dcc2', b: '#515c40', c: '#ae9058' }, 3.4, 1.2), '#994c3b'],
    ['dhurrie', 'Ivory & sage dhurrie', runner('dhurrie', { bg: '#e8dcc2', a: '#939781', b: '#b56c48' }, 3.4, 1.2), '#939781'],
  ]);
  layer('light.dress', G, DR, 'Dressing room lighting', [
    ['pendant', 'Brass dome pendant + downlights', (ctx) => { const { root, W } = newRoom(ctx, 'dl'); root.add(pendant(ctx, W(2.0, 5.78), { fl: 1, drop: 0.7, r: 0.26, color: '#ae9058', intensity: 8, dist: 6, flat: 0.7 })); root.add(recessed(ctx, [W(0.9, 4.9), W(3.1, 4.9), W(2.0, 6.9)], 1, { intensity: 4 })); return root; }, '#ae9058'],
    ['rattan', 'Twin rattan pendants + downlights', (ctx) => { const { root, W } = newRoom(ctx, 'dl'); for (const u of [1.3, 2.7]) root.add(pendant(ctx, W(u, 5.78), { fl: 1, drop: 0.8, r: 0.22, color: '#d9c08a', intensity: 6, dist: 6 })); root.add(recessed(ctx, [W(2.0, 4.8), W(2.0, 6.9)], 1, { intensity: 4 })); return root; }, '#d9c08a'],
    ['down', 'Downlights only', (ctx) => { const { root, W } = newRoom(ctx, 'dl'); root.add(recessed(ctx, [W(0.9, 4.9), W(3.1, 4.9), W(0.9, 6.7), W(3.1, 6.7)], 1, { intensity: 5 })); return root; }, '#fff0cf'],
  ]);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// MASTER BATHROOM (built in world frame from plan pixels)
// ---------------------------------------------------------------------------------------------------------------------------------
const WALL_X = 68; // interior face of the bathroom west wall (plan px)
function registerBath() {
  const P = (ctx) => (x, y) => ctx.fA(x, y);
  const glassPanel = (a, b, h, style) => { // a,b world [x,z]
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const g = group('glass', [(a[0] + b[0]) / 2, F1, (a[1] + b[1]) / 2], -Math.atan2(b[1] - a[1], b[0] - a[0]));
    const bl = M.plain('#16181a', 0.45, 0.6), br = M.brass();
    if (style === 'fluted') { const fm = flutedMat(); g.add(new THREE.Mesh(new THREE.BoxGeometry(L, h, 0.012), fm).translateY(h / 2)); g.add(box(L, 0.03, 0.03, br, [0, 0, 0])); g.add(box(L, 0.03, 0.03, br, [0, h, 0])); for (const sx of [-1, 1]) g.add(box(0.03, h, 0.03, br, [sx * L / 2, 0, 0])); }
    else { g.add(new THREE.Mesh(new THREE.BoxGeometry(L, h, 0.01), M.glass()).translateY(h / 2)); if (style === 'black') { for (const y of [0, h * 0.5, h]) g.add(box(L, 0.03, 0.035, bl, [0, y - 0.015, 0])); const n = Math.max(2, Math.round(L / 0.55)); for (let i = 0; i <= n; i++) g.add(box(0.025, h, 0.035, bl, [-L / 2 + (L / n) * i, 0, 0])); } else { g.add(box(L, 0.02, 0.03, M.steel(), [0, 0, 0])); for (const sx of [-0.45, 0.45]) { const k = cyl(0.012, 0.012, 0.04, br, [0, 0, 0], 10); k.rotation.x = PI / 2; k.position.set(sx * L, h * 0.5, 0.012); g.add(k); } } }
    return g;
  };
  const shower = (style) => (ctx) => {
    const p = P(ctx); const root = group('shower'); const stone = M.stone('stone_tiles', '#9a9b93');
    const A = p(252, 1114), B = p(318, 1236), D = p(392, 1226);
    const tray = rbox(1.5, 0.03, 1.5, 0.01, stone, [0, 0, 0]); tray.position.set(...[p(320, 1170)[0], F1 + 0.015, p(320, 1170)[1]]); root.add(tray);
    root.add(glassPanel(A, B, 2.15, style)); root.add(glassPanel(B, D, 2.15, style));
    const br = M.brass(); const hd = p(335, 1168); root.add(cyl(0.012, 0.012, 0.55, br, [hd[0], F1 + 2.4, hd[1]], 8)); const disc = cyl(0.14, 0.14, 0.015, br, [hd[0], F1 + 2.4, hd[1]], 32); root.add(disc);
    const wv = p(386, 1158); const plate = box(0.16, 0.16, 0.025, br, [wv[0], F1 + 1.1, wv[1]], -0.45); root.add(plate); root.add(cyl(0.015, 0.015, 0.5, br, [wv[0] - 0.05, F1 + 1.4, wv[1] + 0.05], 8));
    root.add(glb('wooden_stool_01', { pos: p(338, 1200), y: F1, h: 0.4 }));
    return root;
  };
  layer('furn.mbath.shower', G, BA, 'Shower screen & fittings', [
    ['clear', 'Frameless clear glass, brass rain head', shower('clear'), '#cfe4e0'],
    ['black', 'Black steel-framed glass', shower('black'), '#16181a'],
    ['fluted', 'Fluted glass, brass profile', shower('fluted'), '#ae9058'],
  ]);

  const wcBowl = (kind) => { const g = group('wc'); const ce = M.ceramic('#f4f0e6');
    if (kind === 'wall') { const b = sphere(0.2, ce, [0, 0.35, 0.1], 0.95, 0.75, 1.5); g.add(b); g.add(rbox(0.38, 0.18, 0.12, 0.06, ce, [0, 0.3, -0.18])); g.add(rbox(0.52, 0.82, 0.14, 0.01, M.plain('#d8d0c0', 0.7), [0, 0, -0.3])); g.add(rbox(0.16, 0.08, 0.01, 0.01, M.brass(), [0, 0.7, -0.22])); const seat = cyl(0.19, 0.19, 0.03, ce, [0, 0.46, 0.1], 28); seat.scale.set(0.95, 1, 1.45); g.add(seat); }
    else { g.add(rbox(0.42, 0.4, 0.2, 0.05, ce, [0, 0.55, -0.27])); g.add(cyl(0.12, 0.16, 0.2, ce, [0, 0, 0.05], 20)); const b = sphere(0.2, ce, [0, 0.27, 0.06], 0.95, 0.65, 1.4); g.add(b); const seat = cyl(0.19, 0.19, 0.04, M.teak(), [0, 0.42, 0.06], 28); seat.scale.set(0.95, 1, 1.4); g.add(seat); g.add(cyl(0.03, 0.03, 0.05, M.brass(), [0, 0.96, -0.27], 10)); }
    return g; };
  const wc = (kind, partStyle) => (ctx) => {
    const p = P(ctx); const root = group('wc'); const f = (x, y) => p(x, y);
    const place = (obj, [x, y], ry) => { const w = f(x, y); obj.position.set(w[0], F1, w[1]); obj.rotation.y = ry; root.add(obj); };
    place(wcBowl(kind), [246, 912], faceTo(f(246, 912), f(262, 940))); place(wcBowl(kind), [312, 1034], faceTo(f(312, 1034), f(280, 1048)));
    // partitions
    const pm = partStyle === 'glass' ? M.plain('#d8d0bd', 0.85) : M.plain('#e6dec9', 0.9); const dm = M.teak();
    const wall = (a, b, h = 2.1, th = 0.07, mat = pm) => { const A = f(...a), B = f(...b); const m = span(A, B, h, mat, F1, th); root.add(m); return m; };
    const span = (a, b, h, mat, y, th) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return box(L, h, th, mat, [(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2], -Math.atan2(b[1] - a[1], b[0] - a[0])); };
    wall([195, 990], [326, 990]); wall([252, 1108], [384, 1108]);
    // front screens with doors
    const door = (a, b, y0 = 0) => { const A = f(...a), B = f(...b); const L = Math.hypot(B[0] - A[0], B[1] - A[1]); const g = new THREE.Group(); g.position.set((A[0] + B[0]) / 2, F1, (A[1] + B[1]) / 2); g.rotation.y = -Math.atan2(B[1] - A[1], B[0] - A[0]); g.add(wbox(L, 2.0, 0.04, dm, [0, 0.08, 0])); const hnd = cyl(0.01, 0.01, 0.2, M.brass(), [L / 2 - 0.1, 1.0, 0.05], 8); g.add(hnd); root.add(g); };
    if (partStyle === 'glass') { const gl = (a, b) => { const A = f(...a), B = f(...b); root.add(glassPanel(A, B, 2.1, 'fluted')); }; door([166, 931], [195, 990]); gl([195, 994], [222, 1049]); door([222, 1052], [252, 1108]); }
    else { wall([166, 931], [195, 990], 2.1, 0.07, M.plain('#e6dec9', 0.9)); door([196, 994], [222, 1049]); wall([222, 1052], [252, 1108], 2.1, 0.07); }
    return root;
  };
  layer('furn.mbath.wc', G, BA, 'WC cubicles', [
    ['wallhung', 'Wall-hung WCs, fluted-glass cubicles', wc('wall', 'glass'), '#e6dec9'],
    ['floor', 'Floor-standing WCs, plastered cubicles', wc('floor', 'plaster'), '#c9bba5'],
  ]);

  // vanity along the west wall
  const vanity = (kind) => (ctx) => {
    const p = P(ctx); const c = p(WALL_X + 25, 1120); const g = group('vanity', [c[0], F1, c[1]], PI / 2); const br = M.brass();
    const L = 2.3, D = 0.58;
    let body, top, basin;
    if (kind === 'stone') { body = M.stone('stone_tiles', '#a8a9a0'); top = M.stone('stone_tiles', '#d2cdbf'); }
    else if (kind === 'teak') { body = M.teak(); top = M.stone('marble_01', '#ece6da'); }
    else { body = ctx.mats.slot('joinery.master'); top = M.stone('terrazzo_tiles', '#ddd5c4'); }
    g.add(rbox(L - 0.1, 0.78, D - 0.06, kind === 'stone' ? 0.03 : 0.006, body, [0, 0.06, -0.01])); g.add(box(L - 0.2, 0.06, D - 0.16, M.plain('#1d1b18', 0.8), [0, 0, -0.01]));
    g.add(rbox(L, 0.05, D, kind === 'stone' ? 0.025 : 0.01, top, [0, 0.84, 0]));
    for (const s of [-1, 1]) {
      if (kind === 'stone') { g.add(sphere(0.23, M.ceramic('#f1ede4'), [s * 0.55, 0.9, 0.02], 1, 0.42, 0.95)); } else if (kind === 'teak') { g.add(rbox(0.5, 0.13, 0.36, 0.06, M.ceramic('#f4f0e6'), [s * 0.55, 0.89, 0.02])); } else { g.add(cyl(0.21, 0.17, 0.14, M.ceramic('#efe8d6'), [s * 0.55, 0.89, 0.02], 36)); }
      const bx = s * 0.55; g.add(cyl(0.011, 0.011, 0.3, br, [bx, 0.89, -0.2], 10)); const sp = tube([bx, 1.19, -0.2], [bx, 1.19, -0.07], 0.011, br); g.add(sp); g.add(sphere(0.02, br, [bx, 1.19, -0.07]));
      g.add(box(0.44, 0.22, 0.02, kind === 'teak' ? M.darkwood() : M.plain(kind === 'stone' ? '#74756f' : '#e8dcc2', 0.7), [s * 0.55, 0.08, D / 2 - 0.04])); g.add(box(0.44, 0.22, 0.02, kind === 'teak' ? M.darkwood() : M.plain(kind === 'stone' ? '#74756f' : '#e8dcc2', 0.7), [s * 0.55, 0.34, D / 2 - 0.04]));
      const pl = cyl(0.007, 0.007, 0.14, br, [s * 0.55, 0.52, D / 2 - 0.015], 8); pl.rotation.z = PI / 2; g.add(pl);
    }
    g.add(glb('brass_vase_02', { pos: [0, -0.02], y: 0.89, h: 0.3 })); g.add(glb('wooden_bowl_01', { pos: [0.95, 0.0], y: 0.89, w: 0.22 }));
    return g;
  };
  layer('furn.mbath.vanity', G, BA, 'Double vanity', [
    ['stone', 'Grey stone, curved counter, vessel bowls', vanity('stone'), '#80817b'],
    ['teak', 'Teak drawers, white marble top', vanity('teak'), '#795038'],
    ['joinery', 'Painted joinery, terrazzo top', vanity('joinery'), '#c9bba5'],
  ]);

  // mirrors
  const mirrors = (kind) => (ctx) => {
    const p = P(ctx); const root = group('mirrors'); const mm = new THREE.MeshStandardMaterial({ color: 0xc8d2d0, roughness: 0.04, metalness: 0.9 });
    for (const y of [1074, 1166]) { const c = p(WALL_X + 3, y); const g = group('m', [c[0], F1 + 1.55, c[1]], PI / 2);
      if (kind === 'round') { g.add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.02, 10, 48), M.brass())); const d = new THREE.Mesh(new THREE.CircleGeometry(0.34, 48), mm); d.position.z = 0.01; g.add(d); }
      else if (kind === 'arch') { const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(archShape(0.62, 1.0, 0.31, -0.5), { depth: 0.03, bevelEnabled: false }), M.teak()); g.add(fr); const d = new THREE.Mesh(new THREE.ExtrudeGeometry(archShape(0.54, 0.92, 0.27, -0.46), { depth: 0.01, bevelEnabled: false }), mm); d.position.z = 0.031; g.add(d); }
      else { g.add(box(0.6, 0.9, 0.03, M.plain('#1d1b18', 0.5, 0.4), [0, -0.45, 0])); const d = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.86), mm); d.position.set(0, 0, 0.017); g.add(d); }
      root.add(g); }
    return root;
  };
  layer('decor.mbath.mirrors', G, BA, 'Mirrors', [
    ['round', 'Round brass mirrors', mirrors('round'), '#ae9058'],
    ['arch', 'Arched teak-framed mirrors', mirrors('arch'), '#795038'],
    ['frame', 'Slim black-framed mirrors', mirrors('frame'), '#2a2a2a'],
  ]);

  // freestanding tub
  const tub = (kind) => (ctx) => {
    const p = P(ctx); const c = p(215, 1342); const g = group('tub', [c[0], F1, c[1]], 0.04); const br = M.brass();
    if (kind === 'ofuro') { const t = M.teak(); g.add(wbox(1.4, 0.58, 0.07, t, [0, 0, 0.39])); g.add(wbox(1.4, 0.58, 0.07, t, [0, 0, -0.39])); g.add(wbox(0.07, 0.58, 0.85, t, [0.665, 0, 0])); g.add(wbox(0.07, 0.58, 0.85, t, [-0.665, 0, 0])); g.add(box(1.3, 0.3, 0.75, M.ceramic('#efeadb'), [0, 0, 0])); g.add(box(1.26, 0.01, 0.7, new THREE.MeshStandardMaterial({ color: 0xb9d3cf, roughness: 0.05, transparent: true, opacity: 0.55 }), [0, 0.46, 0])); for (let i = 0; i < 5; i++) g.add(wbox(1.0, 0.025, 0.07, t, [0, 0.0, 0.62 + i * 0.075 - 0.0]).clone()), g.children[g.children.length - 1].position.set(0, 0.585, -0.3 + i * 0.15);
      g.add(tube([-0.9, 0.0, 0.1], [-0.9, 0.85, 0.1], 0.016, br)); g.add(tube([-0.9, 0.85, 0.1], [-0.6, 0.85, 0.1], 0.016, br)); }
    else { const mat = kind === 'copper' ? new THREE.MeshStandardMaterial({ color: 0xb87349, roughness: 0.32, metalness: 1 }) : M.ceramic('#f3efe4'); const inner = kind === 'copper' ? M.ceramic('#efe8d8') : mat;
      g.add(extrudeUp(ellipseShape(0.88, 0.42), 0.14, mat, 0.012, 0)); g.add(extrudeUp(ellipseShape(0.88, 0.42, 0.065), 0.4, mat, 0.012, 0.14)); const w = extrudeUp(ellipseShape(0.8, 0.355), 0.012, inner, 0, 0.12); g.add(w);
      g.add(tube([0.95, 0.0, 0.0], [0.95, 0.78, 0.0], 0.017, br)); g.add(tube([0.95, 0.78, 0.0], [0.7, 0.78, 0.0], 0.017, br)); g.add(sphere(0.03, br, [0.95, 0.8, 0.0])); }
    return g;
  };
  layer('furn.mbath.tub', G, BA, 'Freestanding bathtub', [
    ['oval', 'White stone-resin oval tub', tub('oval'), '#f3efe4'],
    ['copper', 'Hammered copper tub', tub('copper'), '#b87349'],
    ['ofuro', 'Teak soaking tub (ofuro)', tub('ofuro'), '#795038'],
  ]);

  // towel rails
  const towels = (kind) => (ctx) => {
    const p = P(ctx); const root = group('towels'); const br = M.brass(); const tw = (c) => sheet(c);
    const c = p(WALL_X + 6, 1310); const g = group('t', [c[0], F1, c[1]], PI / 2);
    if (kind === 'ladder') { const t = M.teak(); for (const sx of [-1, 1]) { const r = box(0.04, 1.65, 0.04, t, [sx * 0.3, 0, 0]); r.rotation.x = 0.07; g.add(r); } for (let i = 0; i < 5; i++) { const y = 0.35 + i * 0.3; const rg = cyl(0.014, 0.014, 0.6, t, [0, y, 0.07 * (y / 1.65)], 10); rg.rotation.z = PI / 2; rg.position.y = y; g.add(rg); } for (const [y, col] of [[1.2, '#ede6d8'], [0.75, '#939781']]) g.add(rbox(0.5, 0.45, 0.04, 0.02, tw(col), [0, y - 0.1, 0.09])); }
    else if (kind === 'brass') { for (const y of [0.95, 1.2, 1.45]) { const rg = cyl(0.014, 0.014, 0.8, br, [0, 0, 0.1], 12); rg.rotation.z = PI / 2; rg.position.y = y; g.add(rg); for (const sx of [-1, 1]) g.add(box(0.03, 0.03, 0.1, br, [sx * 0.4, y - 0.015, 0.05])); } g.add(rbox(0.7, 0.5, 0.03, 0.02, tw('#ede6d8'), [0, 0.92, 0.13])); g.add(rbox(0.7, 0.45, 0.03, 0.02, tw('#c9bba5'), [0, 1.2, 0.13])); }
    else { const bl = M.steel(); for (let i = 0; i < 6; i++) g.add(box(0.7, 0.025, 0.045, bl, [0, 0.8 + i * 0.12, 0.06])); for (const sx of [-1, 1]) g.add(box(0.03, 0.8, 0.045, bl, [sx * 0.34, 0.76, 0.06])); g.add(rbox(0.6, 0.3, 0.04, 0.02, tw('#515c40'), [0, 1.1, 0.1])); }
    root.add(g);
    const s2 = p(330, 1398); const g2 = group('hooks', [s2[0], F1, s2[1]], PI); g2.add(wbox(0.7, 0.08, 0.025, M.teak(), [0, 1.55, 0.0])); for (let i = -1; i <= 1; i++) g2.add(sphere(0.02, br, [i * 0.22, 1.55, 0.04])); g2.add(rbox(0.38, 0.8, 0.04, 0.02, tw('#e8dcc2'), [-0.22, 0.75, 0.06])); root.add(g2);
    return root;
  };
  layer('furn.mbath.towels', G, BA, 'Towel rails & hooks', [
    ['ladder', 'Teak towel ladder', towels('ladder'), '#795038'],
    ['brass', 'Brass bar rails', towels('brass'), '#ae9058'],
    ['black', 'Black steel heated rail', towels('black'), '#2a2a2a'],
  ]);

  const stool = (kind) => (ctx) => { const p = P(ctx); const c = p(318, 1338); const g = group('stool', [c[0], F1, c[1]]);
    if (kind === 'teak') { g.add(glb('wooden_stool_01', { pos: [0, 0], y: 0, h: 0.46 })); g.add(rbox(0.3, 0.08, 0.2, 0.03, sheet('#ede6d8'), [0, 0.46, 0])); g.add(glb('brass_candleholders', { pos: [0.0, 0.0], y: 0.54, w: 0.2 })); }
    else if (kind === 'stone') { g.add(cyl(0.2, 0.18, 0.46, M.stone('stone_tiles', '#a4aaa4'), [0, 0, 0], 32)); g.add(glb('tea_set_01', { pos: [0, 0], y: 0.46, w: 0.3 })); }
    else { g.add(glb('wicker_basket_02', { pos: [0, 0], y: 0, w: 0.5 })); g.add(glb('painted_wooden_stool', { pos: [0.0, 0.5], y: 0, h: 0.46 })); }
    return g; };
  layer('furn.mbath.stool', G, BA, 'Stool by the tub', [
    ['teak', 'Teak stool with towel', stool('teak'), '#795038'],
    ['stone', 'Stone drum side table', stool('stone'), '#a4aaa4'],
    ['wicker', 'Wicker basket & painted stool', stool('wicker'), '#b98d57'],
  ]);

  layer('decor.mbath.plants', G, BA, 'Plants', [
    ['lush', 'Fern, palm & trailing pot', (ctx) => { const p = P(ctx); const g = group('plants'); const a = p(96, 1394), b = p(430, 1260); g.add(glb('potted_plant_01', { pos: a, y: F1, h: 1.45 })); g.add(glb('potted_plant_02', { pos: p(WALL_X + 20, 1204), y: F1 + 0.89, h: 0.45 })); g.add(glb('potted_plant_02', { pos: p(140, 1030), y: F1, h: 0.9 })); return g; }, C.MANGO],
    ['clay', 'Clay pots with greenery', (ctx) => { const p = P(ctx); const g = group('plants'); g.add(glb('planter_pot_clay', { pos: p(96, 1394), y: F1, h: 0.5 })); g.add(glb('potted_plant_04', { pos: p(96, 1394), y: F1 + 0.35, h: 1.5 })); g.add(glb('potted_plant_01', { pos: p(150, 1030), y: F1, h: 1.1 })); return g; }, '#6f7f4a'],
  ]);

  const light = (kind) => (ctx) => { const p = P(ctx); const g = group('bl'); const wx = p(WALL_X + 2, 1000);
    const sc = (y, ry) => { const w = p(WALL_X + 3, y); g.add(sconce(ctx, [w[0], F1 + 1.75, w[1]], PI / 2, { intensity: 3.5 })); };
    if (kind === 'sconce') { sc(1030); sc(1215); const d = recessed(ctx, [p(215, 1342), p(300, 1130)], 1, { intensity: 4 }); g.add(d); }
    else if (kind === 'pendant') { g.add(pendant(ctx, p(215, 1342), { fl: 1, drop: 1.0, r: 0.24, color: '#e8dcc2', intensity: 8, dist: 6 })); sc(1030); sc(1215); }
    else g.add(recessed(ctx, [p(215, 1342), p(300, 1130), p(130, 1120), p(140, 1260)], 1, { intensity: 5 }));
    return g; };
  layer('light.mbath', G, BA, 'Bathroom lighting', [
    ['sconce', 'Brass sconces + downlights', light('sconce'), '#ae9058'],
    ['pendant', 'Pendant over tub + sconces', light('pendant'), '#e8dcc2'],
    ['down', 'Downlights only', light('down'), '#fff0cf'],
  ]);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// MASTER TERRACE (master frame: u east along the glass wall, v from 0 (glass) to about -3 (rail))
// ---------------------------------------------------------------------------------------------------------------------------------
function outdoorSofa(L, wood, cush, { backH = 0.8 } = {}) {
  const g = group('outdoor-sofa'); const d = 0.85;
  for (const sx of [-1, 1]) g.add(cyl(0.025, 0.03, 0.14, wood, [sx * (L / 2 - 0.08), 0, 0.3], 8), cyl(0.025, 0.03, 0.14, wood, [sx * (L / 2 - 0.08), 0, -0.3], 8));
  g.add(wbox(L, 0.1, d - 0.08, wood, [0, 0.14, 0.0]));
  for (const sx of [-1, 1]) { g.add(wbox(0.07, 0.35, d - 0.08, wood, [sx * (L / 2 - 0.035), 0.24, 0.0])); g.add(wbox(0.09, 0.04, d - 0.04, wood, [sx * (L / 2 - 0.045), 0.58, 0.0])); }
  g.add(wbox(L - 0.1, 0.05, 0.06, wood, [0, 0.24, -d / 2 + 0.07])); for (let i = 0; i < 7; i++) g.add(wbox(L - 0.16, 0.035, 0.03, wood, [0, 0.34 + i * 0.075, -d / 2 + 0.08 - i * 0.012]));
  const n = Math.max(2, Math.round((L - 0.2) / 0.62)); const cw = (L - 0.2) / n;
  for (let i = 0; i < n; i++) { const cx = -((L - 0.2) / 2) + cw * (i + 0.5); g.add(rbox(cw - 0.015, 0.14, d - 0.22, 0.06, fab(cush), [cx, 0.24, 0.07])); const b = rbox(cw - 0.03, 0.4, 0.15, 0.07, fab(cush), [cx, 0.38, -d / 2 + 0.22]); b.rotation.x = -0.2; g.add(b); }
  return g;
}
function registerTerrace() {
  const lounge = (kind) => (ctx) => {
    const r = newRoom(ctx, 'terrace-lounge'); const g = r.loc; const t = M.teak();
    if (kind === 'teak') {
      const s = outdoorSofa(1.95, t, '#515c40'); s.position.set(1.2, 0, -0.62); s.rotation.y = PI; g.add(s);
      for (const [x, z, tx, tz] of [[0.45, -2.2, 1.3, -1.6], [2.2, -2.2, 1.3, -1.6]]) { const c = caneLounge('#515c40'); c.position.set(x, 0, z); c.rotation.y = faceTo([x, z], [tx, tz]); c.scale.setScalar(1.08); g.add(c); }
      g.add(cyl(0.45, 0.4, 0.42, M.teak(), [1.3, 0, -1.65], 36)); g.add(cyl(0.5, 0.5, 0.04, M.stone('marble_01', '#d9cfba'), [1.3, 0.42, -1.65], 40)); g.add(glb('wooden_bowl_02', { pos: [1.3, -1.65], y: 0.46, w: 0.28 }));
    } else if (kind === 'rattan') {
      const s = outdoorSofa(2.2, M.plain('#b98d57', 0.8), '#e8dcc2'); s.position.set(1.4, 0, -0.62); s.rotation.y = PI; g.add(s);
      const s2 = outdoorSofa(1.3, M.plain('#b98d57', 0.8), '#e8dcc2'); s2.position.set(0.4, 0, -1.95); s2.rotation.y = PI / 2; g.add(s2);
      g.add(cyl(0.38, 0.34, 0.4, caneMat('#b98d57', 2.5, 1), [1.6, 0, -1.7], 32)); g.add(cyl(0.34, 0.34, 0.04, M.teak(), [1.6, 0.4, -1.7], 32)); g.add(cyl(0.26, 0.26, 0.4, caneMat('#b98d57', 2, 1), [2.4, 0, -2.1], 28)); g.add(cyl(0.27, 0.27, 0.06, fab('#e8dcc2'), [2.4, 0.4, -2.1], 28));
    } else { // bistro dining
      g.add(cyl(0.05, 0.1, 0.72, t, [1.4, 0, -1.55], 14)); g.add(cyl(0.6, 0.6, 0.04, M.stone('marble_01', '#e8e2d6'), [1.4, 0.72, -1.55], 40)); g.add(cyl(0.3, 0.3, 0.03, t, [1.4, 0.0, -1.55], 28));
      for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + 0.6; const x = 1.4 + Math.cos(a) * 0.95, z = -1.55 + Math.sin(a) * 0.95; const c = deskChair('cane'); c.position.set(x, 0, z); c.rotation.y = faceTo([x, z], [1.4, -1.55]); g.add(c); }
      g.add(glb('ceramic_vase_04', { pos: [1.4, -1.55], y: 0.76, h: 0.3 }));
    }
    return r.root;
  };
  layer('furn.terrace.lounge', G, TE, 'Outdoor lounge set', [
    ['teak', 'Teak sofa, cane chairs & stone table', lounge('teak'), '#795038'],
    ['rattan', 'Rattan sectional with cane poufs', lounge('rattan'), '#b98d57'],
    ['dining', 'Bistro table with four chairs', lounge('dining'), '#c9a56a'],
  ]);

  const daybed = (kind) => (ctx) => {
    const r = newRoom(ctx, 'daybed'); const g = group('daybed', [5.95, 0, -1.85]); const t = M.teak();
    if (kind === 'cane') { for (const [x, z] of [[-0.5, -1.1], [0.5, -1.1], [-0.5, 1.1], [0.5, 1.1]]) g.add(cyl(0.03, 0.03, 2.2, t, [x, 0, z], 10)); g.add(rbox(1.1, 0.12, 2.3, 0.03, caneMat('#b98d57', 3, 6), [0, 0.3, 0])); g.add(rbox(1.0, 0.2, 2.1, 0.08, fab('#efe9dc'), [0, 0.42, 0])); const can = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4, 12, 12), sheerMat('#f6f1e4', 0.5)); can.rotation.x = -PI / 2; can.position.y = 2.2; g.add(can); for (const sz of [-1, 1]) g.add(box(1.14, 0.03, 0.03, t, [0, 2.17, sz * 1.1])); g.add(rbox(0.9, 0.2, 0.3, 0.1, fab(C.TERRA), [0, 0.62, -0.8])); }
    else if (kind === 'chaise') { for (const x of [-0.45, 0.45]) { const cg = group('chaise', [x, 0, 0]); cg.add(wbox(0.7, 0.04, 1.9, t, [0, 0.3, 0])); for (const sx of [-1, 1]) cg.add(cyl(0.02, 0.025, 0.3, t, [sx * 0.3, 0, 0.8], 8), cyl(0.02, 0.025, 0.3, t, [sx * 0.3, 0, -0.8], 8)); cg.add(rbox(0.66, 0.1, 1.85, 0.05, fab('#e8dcc2'), [0, 0.34, 0])); const hd = rbox(0.6, 0.12, 0.45, 0.05, fab('#e8dcc2'), [0, 0.42, -0.62]); hd.rotation.x = -0.3; cg.add(hd); g.add(cg); } }
    else { g.add(wbox(1.0, 0.18, 2.2, t, [0, 0.12, 0])); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.03, 0.04, 0.14, t, [sx * 0.45, 0, sz * 1.0], 10)); g.add(wbox(1.04, 0.3, 0.06, t, [0, 0.3, 1.1])); g.add(wbox(0.06, 0.3, 2.2, t, [-0.5, 0.3, 0])); g.add(wbox(0.06, 0.3, 2.2, t, [0.5, 0.3, 0])); g.add(rbox(0.94, 0.16, 2.1, 0.06, fab(C.MANGO), [0, 0.3, 0.0])); g.add(rbox(0.9, 0.2, 0.34, 0.1, fab('#e8dcc2'), [0, 0.46, -0.85])); const b = cyl(0.11, 0.11, 0.9, fab(C.TERRA), [0, 0, 0], 20); b.rotation.z = PI / 2; b.position.set(0, 0.53, -0.55); g.add(b); g.add(rbox(0.5, 0.25, 0.1, 0.04, texMat('blockprint', { bg: '#efe7d6', ink: '#515c40' }, 1, 1, { side: THREE.FrontSide }), [0.1, 0.46, 0.4], 0.5)); }
    r.loc.add(g); return r.root;
  };
  layer('furn.terrace.daybed', G, TE, 'Day-bed', [
    ['teak', 'Teak day-bed, mango-leaf mattress', daybed('teak'), '#515c40'],
    ['cane', 'Cane day-bed with voile canopy', daybed('cane'), '#c9a56a'],
    ['chaise', 'Pair of teak sun loungers', daybed('chaise'), '#e8dcc2'],
  ]);

  const planters = (kind) => (ctx) => {
    const r = newRoom(ctx, 'planters'); const g = r.loc;
    const spots = [[0.45, -2.78], [2.6, -2.8], [4.4, -2.82], [6.45, -2.7], [6.55, -0.4]];
    if (kind === 'clay') { spots.forEach(([u, v], i) => { g.add(glb(i % 2 ? 'potted_plant_01' : 'potted_plant_02', { pos: [u, v], y: 0, h: i % 2 ? 1.5 : 1.0 })); }); g.add(glb('planter_pot_clay', { pos: [3.2, -0.45], y: 0, h: 0.45 })); }
    else if (kind === 'box') { for (const [u, v] of [[1.7, -2.82], [3.6, -2.84], [5.0, -2.84]]) { g.add(glb('planter_box_02', { pos: [u, v], y: 0, w: 1.25 })); g.add(glb('potted_plant_02', { pos: [u, v], y: 0.22, h: 0.7 })); } g.add(glb('potted_plant_01', { pos: [0.4, -2.75], y: 0, h: 1.5 })); g.add(glb('potted_plant_01', { pos: [6.5, -2.6], y: 0, h: 1.6 })); }
    else { spots.slice(0, 4).forEach(([u, v]) => { const b = cyl(0.3, 0.26, 0.5, caneMat('#b98d57', 3, 1.5), [u, 0, v], 28); g.add(b); g.add(glb('potted_plant_04', { pos: [u, v], y: 0.3, h: 1.7 })); }); }
    return r.root;
  };
  layer('decor.terrace.planters', G, TE, 'Planters', [
    ['clay', 'Terracotta pots & mango saplings', planters('clay'), C.TERRA],
    ['box', 'Teak planter boxes along the rail', planters('box'), '#795038'],
    ['palms', 'Palms in cane baskets', planters('palms'), '#6f7f4a'],
  ]);

  const lantern = (h, col, glass) => { const g = group('lantern'); const br = M.brass(); g.add(cyl(0.11, 0.12, 0.04, br, [0, 0, 0], 8)); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; g.add(cyl(0.007, 0.007, h - 0.1, br, [Math.cos(a) * 0.1, 0.04, Math.sin(a) * 0.1], 6)); } g.add(cyl(0.1, 0.1, h - 0.12, new THREE.MeshStandardMaterial({ color: glass, roughness: 0.1, transparent: true, opacity: 0.28, depthWrite: false }), [0, 0.05, 0], 14)); g.add(mesh(new THREE.ConeGeometry(0.14, 0.09, 8), br, [0, h - 0.07, 0], 0, false)); g.add(sphere(0.012, br, [0, h - 0.01, 0])); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 6, 16, PI), br); ring.position.y = h; g.add(ring); return g; };
  const lanterns = (kind) => (ctx) => {
    const r = newRoom(ctx, 'lanterns'); const g = r.loc;
    const add1 = (u, v, h, color = '#e8dcc2') => { const l = lantern(h, color); l.position.set(u, 0, v); g.add(l); const flame = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), ctx.bulbMat); flame.position.set(u, 0.12, v); g.add(flame); return [u, v]; };
    if (kind === 'floor') { const A = add1(0.35, -0.5, 0.75), B = add1(6.5, -2.3, 0.9, '#e8cfa0'), C2 = add1(3.9, -2.75, 0.6); for (const [u, v] of [A, B]) { const w = r.W(u, v); fixture(ctx, [w[0], F1 + 0.5, w[1]], { parent: r.root, color: 0xffcf94, intensity: 3, distance: 5 }); } }
    else if (kind === 'table') { g.add(glb('brass_candleholders', { pos: [1.3, -1.65], y: 0.46, w: 0.4 })); add1(1.8, -1.9, 0.3); add1(5.95, -0.55, 0.35); const w = r.W(1.3, -1.65); fixture(ctx, [w[0], F1 + 0.8, w[1]], { parent: r.root, color: 0xffcf94, intensity: 3, distance: 5 }); }
    else { g.add(glb('Lantern_01', { pos: [0.6, -0.4], y: 0, h: 0.5 })); g.add(glb('brass_diya_lantern', { pos: [6.5, -2.3], y: 0, h: 0.6 })); g.add(glb('Lantern_01', { pos: [3.9, -2.8], y: 0, h: 0.45 })); g.add(glb('vintage_oil_lamp', { pos: [1.3, -1.65], y: 0.46, h: 0.4 })); const w = r.W(1.3, -1.65); fixture(ctx, [w[0], F1 + 0.9, w[1]], { parent: r.root, color: 0xffcf94, intensity: 3, distance: 5 }); }
    return r.root;
  };
  layer('decor.terrace.lanterns', G, TE, 'Lanterns', [
    ['floor', 'Brass & glass floor lanterns', lanterns('floor'), '#ae9058'],
    ['table', 'Candle lanterns on the table', lanterns('table'), '#e8cfa0'],
    ['vintage', 'Vintage oil lamps & diyas', lanterns('vintage'), '#8c6a3a'],
  ]);

  const trug = (name, args, o) => (ctx) => { const r = newRoom(ctx, 'terrace-rug'); r.loc.add(rugMesh({ ...o, name, args, pos: [1.5, -1.6], y: 0.012, ry: 0 })); return r.root; };
  layer('furn.terrace.rug', G, TE, 'Outdoor rug', [
    ['jute', 'Round natural jute', trug('jute', {}, { r: 1.3 }), '#b79a68'],
    ['dhurrie', 'Ivory & olive dhurrie', trug('dhurrie', { bg: '#e8dcc2', a: '#515c40', b: '#b56c48' }, { w: 3.0, d: 2.5 }), '#e8dcc2'],
    ['print', 'Terracotta block-print', trug('blockprint', { bg: '#efe7d6', ink: '#994c3b' }, { w: 3.0, d: 2.5 }), '#994c3b'],
  ]);
}

export function registerMaster() {
  registerBedroom(); registerDress(); registerBath(); registerTerrace();
}
