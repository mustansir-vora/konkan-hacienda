// First floor – ARYA'S WING: bedroom (Option 1 plan, headboard wall + lobby), walk-in wardrobe, bathroom, two balconies,
// the landing & internal passage and the utility room.  All layers are switchable (Furniture & decor group).
// Placement works in per-wall local frames: fr(a,b,toward) -> group whose local +x runs along a->b, +z points into the room, y=0 is the floor.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { proc, pbr } from '../materials.js';
import { MAT, F1, C1, box, rbox, cyl, sphere, mesh, group, add, glb, rugMesh, artFrame, pendant, sconce, ceilingFan, recessed, fixture, layer, sector, deg, lerp2, dist2 } from './kit.js';

const G = 'Furniture & decor';
const INDIGO = '#253e70', PETROL = '#3d626b', IVORY = '#e9e1d0', OAT = '#c9bba5', TEAK = '#795038', BRASS = '#ae9058', TERRA = '#b56c48', SAGE = '#939781', LEAF = '#515c40', SAND = '#c4b49a';
const faceUV = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const PI = Math.PI;

// ---------------------------------------------------------------------------------------------------------------- frames
function fr(a, b, toward) {
  let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz); dx /= L; dz /= L;
  let nx = -dz, nz = dx;
  if ((toward[0] - a[0]) * nx + (toward[1] - a[1]) * nz < 0) { a = b; dx = -dx; dz = -dz; nx = -nx; nz = -nz; }
  const yaw = Math.atan2(-dz, dx); const g = group('frame', [a[0], F1, a[1]], yaw);
  return { g, L, yaw, o: a, dir: [dx, dz], n: [nx, nz], w: (u, v) => [a[0] + dx * u + nx * v, a[1] + dz * u + nz * v], loc: (q) => [(q[0] - a[0]) * dx + (q[1] - a[1]) * dz, (q[0] - a[0]) * nx + (q[1] - a[1]) * nz] };
}
/** place `o` in a parent at local (u,v), yaw ry, height y */
const put = (parent, o, u, v, ry = 0, y = 0) => { o.position.set(u, y, v); o.rotation.y = ry; parent.add(o); return o; };
const roomPoly = (ctx, id) => ctx.house.rooms[id].poly;
const roomC = (ctx, id) => ctx.house.rooms[id].centroid;
const gl = (name, o = {}) => glb(name, { pos: [0, 0], y: 0, ...o });
const FRONT = {}; // per-model yaw offsets (GLB front -> +z), filled from in-browser checks
const gm = (name, o = {}) => { const m = gl(name, { ...o, ry: (o.ry || 0) + (FRONT[name] || 0) }); return m; };
const mirrorMat = () => new THREE.MeshStandardMaterial({ color: 0xe6eef0, metalness: 1, roughness: 0.05 });
const moroMat = (rx = 1, ry = 1, args) => { const t = proc('moroccan', args || {}).clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.32, color: 0xffffff }); };
const printMat = (ink = INDIGO, bg = '#efe7d6', rx = 2, ry = 2, motif = 'flower') => { const t = proc('blockprint', { ink, bg, motif }).clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide }); };
const sheerMat = () => new THREE.MeshStandardMaterial({ color: 0xf3eee3, roughness: 1, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
const tintC = (c, k = 1.3) => new THREE.Color(c).multiplyScalar(k);
const FAB = (c, o = {}) => MAT.fabric(tintC(c), 'rough_linen', { exact: false, ...o });
const VEL = (c) => pbr({ tint: tintC(c, 1.1), rough: 0.85 });
const BOU = (c) => pbr({ tex: 'poly_wool_herringbone', size: 0.45, tint: tintC(c, 1.2), rough: 1, normal: 2.2 });

// ---------------------------------------------------------------------------------------------------------------- shared geometry helpers
/** vertical reeded/fluted ribs along x (width w) of height h; origin bottom-centre */
function ribs(w, h, pitch, r, mat, depth = 1) {
  const n = Math.max(1, Math.floor(w / pitch)), x0 = -((n - 1) * pitch) / 2, gs = [];
  for (let i = 0; i < n; i++) { const gg = new THREE.CylinderGeometry(r, r, h, 6); gg.scale(1, 1, depth); gg.translate(x0 + i * pitch, h / 2, 0); gs.push(gg); }
  const m = new THREE.Mesh(mergeGeometries(gs), mat); m.castShadow = m.receiveShadow = true; return m;
}
function drape(w, h, mat, { folds = 5, amp = 0.045 } = {}) {
  const geo = new THREE.PlaneGeometry(w, h, folds * 10, 1); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w + 0.5) * folds * PI * 2) * amp);
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.position.y = h / 2; m.castShadow = true; return m;
}
function pull(mat, len = 0.18, vertical = true) { const m = mesh(new THREE.CylinderGeometry(0.0065, 0.0065, len, 8), mat, [0, 0, 0], 0, false); if (!vertical) m.rotation.z = PI / 2; return m; }
function books(g, u, v, y, n = 4, ry = 0, cols = [INDIGO, TERRA, SAGE, IVORY, PETROL]) { let h = 0; for (let i = 0; i < n; i++) { const t = 0.025 + (i % 3) * 0.008; const b = box(0.2 - (i % 2) * 0.02, t, 0.14, MAT.plain(cols[i % cols.length], 0.8), [u, y + h, v], ry + (i % 2) * 0.12); b.castShadow = false; g.add(b); h += t; } return h; }
function putModel(parent, name, u, v, y, o = {}) { const m = gm(name, o); m.position.set(u, y, v); m.rotation.y = o.ry || 0; parent.add(m); return m; }

// ---------------------------------------------------------------------------------------------------------------- procedural furniture (origin = floor centre, front = +z)
function tubChair(c1 = INDIGO, c2 = TERRA, wood = '#5b3a24') {
  const g = group('tub-chair'); const seat = VEL(c1), back = BOU(c2), w = MAT.wood(wood);
  for (const [x, z] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.26], [0.24, 0.26]]) { const l = cyl(0.016, 0.012, 0.28, w, [x * 1.1, 0, z * 1.1], 8); l.rotation.set(z > 0 ? -0.12 : 0.12, 0, x > 0 ? 0.12 : -0.12); g.add(l); }
  g.add(cyl(0.36, 0.34, 0.1, MAT.plain('#2b2018', 0.6), [0, 0.26, 0.02]));
  g.add(cyl(0.33, 0.33, 0.12, seat, [0, 0.35, 0.03]));
  g.add(sector(0.3, 0.46, PI / 2 - 1.75, PI / 2 + 1.75, 0.5, back, { center: [0, 0.02], y: 0.36, bevel: 0.05 }));
  g.add(rbox(0.5, 0.1, 0.4, 0.05, MAT.fabric(IVORY), [0, 0.47, 0.04]));
  return g;
}
function caneChair(frame = '#6a4228', cane = '#c9a56a') {
  const g = group('cane-chair'); const wood = MAT.wood(frame);
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.add(cyl(0.018, 0.014, 0.44, wood, [x, 0, z], 8));
  g.add(rbox(0.46, 0.05, 0.46, 0.02, wood, [0, 0.42, 0])); g.add(rbox(0.42, 0.04, 0.42, 0.03, FAB('#d9ccb0'), [0, 0.47, 0.01]));
  g.add(cyl(0.017, 0.015, 0.46, wood, [-0.2, 0.44, -0.22], 8)); g.add(cyl(0.017, 0.015, 0.46, wood, [0.2, 0.44, -0.22], 8));
  g.add(rbox(0.4, 0.27, 0.02, 0.01, MAT.cane(cane), [0, 0.56, -0.22])); g.add(rbox(0.44, 0.04, 0.035, 0.015, wood, [0, 0.9, -0.22])); g.add(rbox(0.44, 0.035, 0.035, 0.015, wood, [0, 0.54, -0.22]));
  return g;
}
function bedBuilder(style, { w = 1.8, l = 2.05, duvet = INDIGO, throwC = TERRA } = {}) {
  const g = group('bed'); const sheet = FAB('#f1ece1'); const z0 = 0.1, zc = z0 + l / 2;
  const frameM = style === 'teak' ? MAT.teak() : style === 'velvet' ? MAT.oak() : MAT.walnut();
  g.add(box(w - 0.12, 0.1, l - 0.12, MAT.plain('#1d1a17', 0.8), [0, 0, zc]));
  g.add(rbox(w + 0.06, 0.17, l, 0.025, frameM, [0, 0.1, zc]));
  g.add(rbox(w, 0.24, l - 0.06, 0.07, sheet, [0, 0.27, zc]));
  const dm = FAB(duvet), dl = l * 0.72, dz = z0 + l - dl / 2 + 0.04;
  g.add(rbox(w + 0.04, 0.1, dl, 0.045, dm, [0, 0.49, dz]));
  for (const s of [-1, 1]) g.add(rbox(0.05, 0.36, dl - 0.02, 0.02, dm, [s * (w / 2 + 0.03), 0.2, dz]));
  g.add(rbox(w + 0.05, 0.11, 0.34, 0.05, sheet, [0, 0.52, z0 + l - dl + 0.04 + 0.17]));
  g.add(rbox(w + 0.12, 0.035, 0.5, 0.015, FAB(throwC), [0, 0.59, z0 + l - 0.3]));
  for (const s of [-1, 1]) { const p = rbox(0.62, 0.17, 0.42, 0.07, sheet, [s * 0.45, 0.5, z0 + 0.3]); p.rotation.x = -0.2; g.add(p); const e = rbox(0.58, 0.5, 0.13, 0.05, FAB(INDIGO === duvet ? '#c9bba5' : '#9aa7c4'), [s * 0.45, 0.62, z0 + 0.1]); e.rotation.x = -0.12; g.add(e); }
  const lum = rbox(0.55, 0.3, 0.11, 0.06, printMat(INDIGO, '#efe7d6', 1, 1), [0, 0.6, z0 + 0.52]); lum.rotation.x = -0.45; g.add(lum);
  const hw = w + 0.5;
  if (style === 'teak') { g.add(rbox(hw, 1.3, 0.05, 0.01, MAT.darkwood(), [0, 0.1, 0.03])); const f = ribs(hw - 0.1, 1.2, 0.075, 0.022, MAT.teak(), 1.4); f.position.set(0, 0.15, 0.07); g.add(f); g.add(rbox(hw, 0.05, 0.1, 0.015, MAT.teak(), [0, 1.35, 0.06])); }
  else if (style === 'velvet') { const vm = VEL('#2c4574'); g.add(rbox(w + 0.34, 1.2, 0.11, 0.05, vm, [0, 0.1, 0.055])); const seams = ribs(w + 0.2, 1.05, 0.2, 0.005, MAT.plain('#16254a', 0.9), 1); seams.scale.z = 1; seams.position.set(-0.0, 0.18, 0.115); g.add(seams); g.add(box(0.05, 1.2, 0.12, frameM, [-(w + 0.34) / 2 - 0.02, 0.1, 0.055])); g.add(box(0.05, 1.2, 0.12, frameM, [(w + 0.34) / 2 + 0.02, 0.1, 0.055])); }
  else { g.add(rbox(hw - 0.1, 1.15, 0.08, 0.02, MAT.walnut(), [0, 0.1, 0.04])); const tile = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.62), moroMat(1.7 / 0.9, 0.62 / 0.9)); tile.position.set(0, 0.74, 0.085); tile.receiveShadow = true; g.add(tile); g.add(box(1.76, 0.03, 0.03, MAT.brass(), [0, 1.06, 0.09])); g.add(box(1.76, 0.03, 0.03, MAT.brass(), [0, 0.4, 0.09])); }
  return g;
}
function tableLamp(ctx, kind, world, y) {
  const g = group('lamp'); const warm = new THREE.MeshStandardMaterial({ color: 0xf5e8cc, emissive: 0xffc27a, emissiveIntensity: 0.25, roughness: 0.9, side: THREE.DoubleSide });
  if (kind === 'ceramic') { g.add(mesh(new THREE.SphereGeometry(0.13, 24, 16), MAT.ceramic('#2c4a82'), [0, 0.15, 0], 0, false)); g.add(cyl(0.035, 0.07, 0.1, MAT.ceramic('#2c4a82'), [0, 0.22, 0])); g.add(cyl(0.18, 0.12, 0.2, warm, [0, 0.36, 0], 24)); }
  else if (kind === 'brass') { g.add(cyl(0.07, 0.09, 0.03, MAT.brass(), [0, 0, 0])); g.add(cyl(0.012, 0.012, 0.3, MAT.brass(), [0, 0.03, 0], 8)); g.add(mesh(new THREE.SphereGeometry(0.05, 16, 12), MAT.brass(), [0, 0.2, 0], 0, false)); g.add(cyl(0.12, 0.17, 0.2, warm, [0, 0.31, 0], 24)); }
  else { g.add(cyl(0.05, 0.08, 0.22, MAT.wood('#6a4228'), [0, 0, 0])); g.add(mesh(new THREE.SphereGeometry(0.19, 24, 16), warm, [0, 0.38, 0], 0, false)); }
  fixture(ctx, [world[0], F1 + y + 0.4, world[1]], { parent: g, local: [0, 0.38, 0], color: 0xffcf94, intensity: 2.2, distance: 4.5 });
  return g;
}
function planterPot(r = 0.22, c = '#b56c48') { const g = group('pot'); g.add(cyl(r * 0.8, r, r * 1.5, MAT.plain(c, 0.85), [0, 0, 0], 20)); g.add(cyl(r * 0.78, r * 0.78, 0.02, MAT.plain('#3b2a1e', 1), [0, r * 1.45, 0], 20)); return g; }
function wardrobeRun(ctx, L, H, D, style) {
  const g = group('wardrobe-run'); const jm = ctx.mats.slot('joinery.wardrobe'); const n = Math.max(2, Math.round(L / 0.62)), dw = L / n, flH = 0.95;
  g.add(box(L, H - 0.1, D - 0.03, jm, [L / 2, 0.1, D / 2 - 0.015])); g.add(box(L - 0.04, 0.1, D - 0.1, MAT.plain('#1d1b18', 0.8), [L / 2, 0, D / 2 - 0.04]));
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * dw;
    const fl = ribs(dw - 0.012, flH - 0.1, 0.048, 0.019, jm, 0.9); fl.position.set(cx, 0.1, D - 0.012); g.add(fl);
    if (style === 'cane') { g.add(box(dw - 0.012, H - flH - 0.06, 0.02, MAT.wood('#6a4228'), [cx, flH + 0.05, D - 0.015])); g.add(box(dw - 0.1, H - flH - 0.18, 0.012, MAT.cane('#cfb27a'), [cx, flH + 0.11, D - 0.003])); }
    else g.add(box(dw - 0.012, H - flH - 0.06, 0.022, jm, [cx, flH + 0.05, D - 0.011]));
    const hx = cx + (i % 2 ? -1 : 1) * (dw / 2 - 0.06);
    const hm = style === 'wood' ? MAT.wood('#8a5a38') : MAT.brass();
    const h1 = pull(hm, style === 'brass' ? 0.34 : 0.2); h1.position.set(hx, flH + 0.62, D + 0.018); g.add(h1);
    const h2 = pull(hm, 0.12); h2.position.set(hx, flH - 0.22, D + 0.002); h2.rotation.z = PI / 2; g.add(h2);
  }
  g.add(box(L, 0.02, 0.02, MAT.brass(), [L / 2, H - 0.03, D + 0.005])); // brass top trim
  return g;
}

// ---------------------------------------------------------------------------------------------------------------- main
export function registerArya() {
  // ===================================================================================================================
  //  ARYA'S BEDROOM  (frame R: origin at the west corner, +u along the NW glass wall, +v into the room)
  // ===================================================================================================================
  const SUB = "Arya's bedroom";
  const R = (ctx) => { const p = roomPoly(ctx, 'arya'); return fr(p[0], p[1], roomC(ctx, 'arya')); };
  const BED_U = 2.05, WALL_V = 3.8, FACE = WALL_V - 0.075; // headboard wall centre / bedroom-side face

  // ---- bed
  const bedLayer = (style, u = BED_U, opts) => (ctx) => { const f = R(ctx), g = group('arya-bed'); g.add(f.g); put(f.g, bedBuilder(style, opts), u, FACE, PI); return g; };
  layer('furn.arya.bed', G, SUB, 'Bed & headboard', [
    ['teak', 'Teak slatted headboard (Option 1)', bedLayer('teak'), '#795038'],
    ['velvet', 'Indigo channel-tufted headboard', bedLayer('velvet', BED_U, { duvet: '#d9cfb8', throwC: INDIGO }), '#2c4574'],
    ['moroccan', 'Walnut + blue Moroccan tile inset', bedLayer('moroccan'), '#253e70'],
    ['opt2', 'Option 2 placement (shifted to window side)', bedLayer('teak', 1.72, { duvet: '#3d626b', throwC: '#c9bba5' }), '#3d626b'],
  ]);

  // ---- bedside tables
  const sideTables = (kind) => (ctx) => {
    const f = R(ctx), g = group('sidetables'); g.add(f.g);
    for (const u of [0.62, 3.5]) {
      const v = FACE - 0.22;
      if (kind === 'nightstand') putModel(f.g, 'painted_wooden_nightstand', u, v, 0, { h: 0.52, ry: PI, tint: '#8fa3a0' });
      else if (kind === 'classic') putModel(f.g, 'ClassicNightstand_01', u, v, 0, { h: 0.55, ry: PI });
      else if (kind === 'moroccan') { const t = group('moro-table'); t.add(cyl(0.035, 0.05, 0.42, MAT.walnut(), [0, 0.04, 0], 12)); t.add(cyl(0.2, 0.2, 0.04, MAT.walnut(), [0, 0, 0], 24)); const top = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.04, 40), [MAT.walnut(), moroMat(0.28, 0.28), MAT.walnut()], [0, 0.48, 0], 0, true); t.add(top); put(f.g, t, u, FACE - 0.27, 0); }
      else { const s = group('shelf'); s.add(rbox(0.5, 0.2, 0.34, 0.02, MAT.teak(), [0, 0.32, 0])); s.add(box(0.5, 0.025, 0.36, MAT.wood('#6a4228'), [0, 0.52, 0])); const h = pull(MAT.brass(), 0.14, false); h.position.set(0, 0.42, 0.18); s.add(h); put(f.g, s, u, FACE - 0.2, PI); }
    }
    return g;
  };
  layer('furn.arya.sidetables', G, SUB, 'Bedside tables', [
    ['nightstand', 'Painted nightstands', sideTables('nightstand'), '#8fa3a0'],
    ['moroccan', 'Round tables, Moroccan tile tops', sideTables('moroccan'), '#253e70'],
    ['floating', 'Floating teak drawers', sideTables('floating'), '#795038'],
    ['classic', 'Carved classic nightstands', sideTables('classic'), '#5b3a24'],
  ]);

  // ---- foot-of-bed bench
  const bench = (kind) => (ctx) => {
    const f = R(ctx), g = group('bench'); g.add(f.g); const u = BED_U, v = 1.2;
    if (kind === 'velvet') { const b = group('bench'); b.add(rbox(1.5, 0.28, 0.42, 0.07, VEL('#2c4574'), [0, 0.14, 0])); for (const x of [-0.65, 0.65]) b.add(cyl(0.02, 0.015, 0.16, MAT.brass(), [x, 0, 0], 10)); put(f.g, b, u, v, 0); }
    else if (kind === 'ottoman') putModel(f.g, 'Ottoman_01', u, v, 0, { w: 0.95 });
    else if (kind === 'cane') { const b = group('bench'); b.add(rbox(1.4, 0.05, 0.4, 0.02, MAT.teak(), [0, 0.4, 0])); b.add(box(1.3, 0.04, 0.3, MAT.cane('#c9a56a'), [0, 0.43, 0])); for (const [x, z] of [[-0.62, -0.16], [0.62, -0.16], [-0.62, 0.16], [0.62, 0.16]]) b.add(cyl(0.022, 0.016, 0.4, MAT.teak(), [x, 0, z], 8)); put(f.g, b, u, v, 0); }
    else putModel(f.g, 'painted_wooden_bench', u, v, 0, { w: 1.4, ry: 0, tint: '#9fb2b0' });
    return g;
  };
  layer('furn.arya.bench', G, SUB, 'Bench at foot of bed', [
    ['velvet', 'Indigo velvet bench', bench('velvet'), '#2c4574'],
    ['cane', 'Teak & cane bench', bench('cane'), '#c9a56a'],
    ['ottoman', 'Upholstered ottoman', bench('ottoman'), '#b5ad99'],
    ['painted', 'Painted timber bench', bench('painted'), '#9fb2b0'],
  ]);

  // ---- rugs (bed rug)
  const bedRug = (name, args, w = 2.7, d = 2.3) => (ctx) => { const f = R(ctx), g = group('arya-rug'); g.add(f.g); f.g.add(rugMesh({ w, d, name, args, pos: [BED_U, 2.5], y: 0.004 })); return g; };
  layer('furn.arya.rug', G, SUB, 'Bedroom rug', [
    ['moroccan', 'Blue Moroccan-tile pattern rug', bedRug('moroccan', {}, 2.4, 2.4), '#253e70'],
    ['dhurrie', 'Indigo & ivory dhurrie', bedRug('dhurrie', { bg: '#efe7d6', a: '#253e70', b: '#3d626b' }), '#253e70'],
    ['jute', 'Natural jute', bedRug('jute', { color: '#b79a68' }), '#b79a68'],
    ['kilim', 'Terracotta kilim', bedRug('rug', { bg: '#a85a3c', a: '#efe7d6', b: '#253e70', c: '#c9a56a' }), '#a85a3c'],
  ]);

  // ---- reading corner chair (N corner)
  const CH = [4.6, 1.15], CH_FACE = [3.3, 2.5];
  const chairL = (kind) => (ctx) => {
    const f = R(ctx), g = group('arya-chair'); g.add(f.g); const ry = faceUV(CH, CH_FACE);
    if (kind === 'tub') put(f.g, tubChair(INDIGO, TERRA), CH[0], CH[1], ry);
    else if (kind === 'midcentury') putModel(f.g, 'mid_century_lounge_chair', CH[0], CH[1], 0, { h: 0.85, ry, tint: '#9fb4c4' });
    else if (kind === 'modern') putModel(f.g, 'modern_arm_chair_01', CH[0], CH[1], 0, { h: 0.82, ry, tint: '#6d8f9a' });
    else putModel(f.g, 'GreenChair_01', CH[0], CH[1], 0, { h: 0.85, ry });
    return g;
  };
  layer('furn.arya.chair', G, SUB, 'Accent chair (reading corner)', [
    ['tub', 'Sculptural indigo tub chair', chairL('tub'), '#253e70'],
    ['midcentury', 'Mid-century lounge, petrol', chairL('midcentury'), '#3d626b'],
    ['modern', 'Modern armchair', chairL('modern'), '#6d8f9a'],
    ['club', 'Green club chair', chairL('club'), '#515c40'],
  ]);
  layer('furn.arya.chair2', G, SUB, 'Second armchair (Option 2 seating)', [
    ['pair', 'Cane lounge chair', (ctx) => { const f = R(ctx), g = group('chair2'); g.add(f.g); putModel(f.g, 'modern_arm_chair_01', 3.45, 1.85, 0, { h: 0.82, ry: faceUV([3.45, 1.85], [4.7, 1.9]), tint: '#c9bba5' }); return g; }, '#c9bba5'],
    ['tub', 'Terracotta tub chair', (ctx) => { const f = R(ctx), g = group('chair2'); g.add(f.g); put(f.g, tubChair('#a85a3c', '#c9bba5'), 3.45, 1.85, faceUV([3.45, 1.85], [4.7, 1.9])); return g; }, '#a85a3c'],
  ], { def: 'none' });

  // ---- corner rug + end table + sculptural floor lamp
  const corner = (kind) => (ctx) => {
    const f = R(ctx), g = group('arya-corner'); g.add(f.g); const c = [4.45, 1.3];
    const lamp = (u, v, c1) => { const l = group('floorlamp'); l.add(cyl(0.12, 0.14, 0.03, MAT.brass(), [0, 0, 0])); l.add(cyl(0.01, 0.01, 1.3, MAT.brass(), [0, 0.03, 0], 8)); const sh = new THREE.MeshStandardMaterial({ color: c1, emissive: 0xffc27a, emissiveIntensity: 0.2, roughness: 0.9, side: THREE.DoubleSide }); l.add(cyl(0.17, 0.26, 0.3, sh, [0, 1.25, 0], 24)); put(f.g, l, u, v, 0); };
    if (kind === 'moroccan') { f.g.add(rugMesh({ r: 0.95, name: 'moroccan', args: {}, pos: c, y: 0.006 })); const t = group('endtable'); t.add(cyl(0.04, 0.06, 0.46, MAT.darkwood(), [0, 0, 0], 12)); t.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.035, 36), [MAT.brass(), moroMat(0.25, 0.25), MAT.brass()], [0, 0.48, 0], 0, true)); put(f.g, t, 5.2, 2.15, 0); lamp(5.3, 0.4, '#f1e6cc'); }
    else if (kind === 'jute') { f.g.add(rugMesh({ r: 1.0, name: 'jute', args: {}, pos: c, y: 0.006 })); putModel(f.g, 'painted_wooden_stool', 5.2, 2.1, 0, { h: 0.5, tint: '#c9bba5' }); lamp(5.3, 0.4, '#e9d9b8'); }
    else { f.g.add(rugMesh({ r: 1.05, name: 'dhurrie', args: { bg: '#efe7d6', a: '#3d626b', b: '#b56c48' }, pos: [4.2, 1.5], y: 0.006 })); const t1 = group('nest'); t1.add(cyl(0.3, 0.3, 0.03, MAT.walnut(), [0, 0.5, 0], 28)); t1.add(cyl(0.03, 0.03, 0.5, MAT.walnut(), [0, 0, 0], 8)); put(f.g, t1, 4.25, 1.55, 0); const t2 = group('nest2'); t2.add(cyl(0.22, 0.22, 0.03, MAT.brass(), [0, 0.36, 0], 28)); t2.add(cyl(0.03, 0.03, 0.36, MAT.brass(), [0, 0, 0], 8)); put(f.g, t2, 4.65, 1.9, 0); lamp(5.35, 0.4, '#d9c8a0'); }
    return g;
  };
  layer('decor.arya.corner', G, SUB, 'Reading-corner rug, table & floor lamp', [
    ['moroccan', 'Round Moroccan-tile rug + inlay table', corner('moroccan'), '#253e70'],
    ['jute', 'Round jute rug + stool', corner('jute'), '#b79a68'],
    ['opt2', 'Option 2: dhurrie + nesting tables', corner('opt2'), '#3d626b'],
  ]);

  // ---- study nook (SW wall, under the window)
  const DESK = [0.17, 1.95];
  const desk = (kind) => (ctx) => {
    const f = R(ctx), g = group('arya-desk'); g.add(f.g); const d = group('desk'); const jm = ctx.mats.slot('joinery.arya');
    const top = (m, w = 1.5) => d.add(rbox(w, 0.04, 0.58, 0.012, m, [0, 0.72, 0.3]));
    if (kind === 'petrol') { top(MAT.oak(), 1.55); d.add(box(0.42, 0.7, 0.5, jm, [-0.55, 0.02, 0.28])); for (let i = 0; i < 3; i++) { const h = pull(MAT.brass(), 0.1, false); h.position.set(-0.55, 0.12 + i * 0.22, 0.54); d.add(h); } d.add(box(0.04, 0.7, 0.5, MAT.oak(), [0.74, 0.02, 0.28])); d.add(box(1.0, 0.02, 0.02, MAT.brass(), [0.12, 0.2, 0.06])); put(f.g, d, DESK[0], DESK[1], PI / 2); put(f.g, caneChair('#5b3a24'), DESK[0] + 0.62, DESK[1] + 0.12, -PI / 2 - 0.15); }
    else if (kind === 'teak') { top(MAT.teak(), 1.4); for (const [x, z] of [[-0.64, 0.06], [0.64, 0.06], [-0.64, 0.52], [0.64, 0.52]]) d.add(cyl(0.025, 0.02, 0.72, MAT.teak(), [x, 0, z], 8)); d.add(box(0.5, 0.12, 0.5, MAT.teak(), [0.38, 0.6, 0.3])); const h = pull(MAT.brass(), 0.1, false); h.position.set(0.38, 0.66, 0.56); d.add(h); put(f.g, d, DESK[0], DESK[1], PI / 2); put(f.g, tubChair('#6d8f9a', '#c9bba5'), DESK[0] + 0.58, DESK[1] + 0.1, -PI / 2 - 0.2); }
    else { putModel(f.g, 'WoodenTable_02', DESK[0] + 0.32, DESK[1], 0, { h: 0.76, ry: PI / 2 }); putModel(f.g, 'painted_wooden_chair_02', DESK[0] + 0.85, DESK[1] + 0.05, 0, { h: 0.9, ry: -PI / 2 }); }
    return g;
  };
  layer('furn.arya.desk', G, SUB, 'Study desk & chair', [
    ['petrol', 'Oak desk + petrol drawer unit', desk('petrol'), '#3d626b'],
    ['teak', 'Teak writing desk', desk('teak'), '#795038'],
    ['table', 'Rustic table desk', desk('table'), '#8a5a38'],
  ]);
  layer('decor.arya.objects', G, SUB, 'Desk & bedside accessories', [
    ['blue', 'Blue pottery & books', (ctx) => { const f = R(ctx), g = group('objs'); g.add(f.g); putModel(f.g, 'ceramic_vase_02', DESK[0] + 0.22, DESK[1] - 0.45, 0.76, { h: 0.28, tint: '#5a7fc0' }); putModel(f.g, 'ceramic_vase_04', DESK[0] + 0.3, DESK[1] + 0.5, 0.76, { h: 0.2, tint: '#7f9fd0' }); books(f.g, DESK[0] + 0.3, DESK[1] + 0.05, 0.76, 4, PI / 2); putModel(f.g, 'desk_lamp_arm_01', DESK[0] + 0.14, DESK[1] - 0.6, 0.76, { h: 0.45, ry: PI / 2 }); putModel(f.g, 'antique_ceramic_vase_01', 0.62, FACE - 0.25, 0.52, { h: 0.2, tint: '#7f9fd0' }); return g; }, '#5a7fc0'],
    ['brass', 'Brass & terracotta', (ctx) => { const f = R(ctx), g = group('objs'); g.add(f.g); putModel(f.g, 'brass_vase_02', DESK[0] + 0.22, DESK[1] - 0.45, 0.76, { h: 0.3 }); putModel(f.g, 'planter_pot_clay', DESK[0] + 0.3, DESK[1] + 0.5, 0.76, { h: 0.16 }); books(f.g, DESK[0] + 0.3, DESK[1] + 0.05, 0.76, 3, PI / 2, [TERRA, OAT, LEAF]); putModel(f.g, 'brass_candleholders', 0.62, FACE - 0.25, 0.52, { w: 0.2 }); putModel(f.g, 'carved_wooden_elephant', DESK[0] + 0.3, DESK[1] - 0.05, 0.76, { h: 0.14, ry: PI / 2 }); return g; }, '#ae9058'],
  ]);

  // ---- headboard wall (freestanding partition - the heavy wall of the Option 1 plan) and lobby
  const headwall = (kind) => (ctx) => {
    const f = R(ctx), g = group('arya-headwall'); g.add(f.g); const U0 = 0.15, U1 = 3.95, Lw = U1 - U0, uc = (U0 + U1) / 2, H = 2.4;
    const plaster = MAT.plain('#e6dec9', 0.95);
    if (kind === 'slat') { f.g.add(box(Lw, H, 0.14, plaster, [uc, 0, WALL_V])); const fins = ribs(2.5, 2.1, 0.075, 0.024, MAT.teak(), 1.0); fins.position.set(BED_U, 0.1, FACE - 0.012); f.g.add(fins); f.g.add(box(2.55, 0.04, 0.05, MAT.darkwood(), [BED_U, 2.2, FACE - 0.012])); f.g.add(box(2.55, 0.04, 0.05, MAT.darkwood(), [BED_U, 0.08, FACE - 0.012])); }
    else if (kind === 'petrol') { const jm = ctx.mats.slot('joinery.arya'); f.g.add(box(Lw, H, 0.14, jm, [uc, 0, WALL_V])); for (const k of [0]) { const fl = ribs(Lw - 0.1, 0.95, 0.06, 0.022, jm, 0.9); fl.position.set(uc, 0.05, FACE - 0.01); f.g.add(fl); } f.g.add(box(Lw, 0.03, 0.03, MAT.brass(), [uc, 1.02, FACE - 0.004])); f.g.add(box(Lw, 0.03, 0.03, MAT.brass(), [uc, H - 0.05, FACE - 0.004])); f.g.add(box(Lw - 0.04, H - 0.02, 0.02, plaster, [uc, 0, WALL_V + 0.08])); }
    else { f.g.add(box(Lw, H, 0.14, plaster, [uc, 0, WALL_V])); f.g.add(box(1.4, 0.04, 0.12, MAT.teak(), [BED_U, 1.78, FACE - 0.06])); f.g.add(box(Lw, 0.1, 0.17, MAT.wood('#6a4228'), [uc, 0, WALL_V])); f.g.add(box(Lw, 0.025, 0.16, MAT.brass(), [uc, 1.15 - 0.4, FACE - 0.005])); }
    return g;
  };
  layer('furn.arya.headwall', G, SUB, 'Headboard wall (joinery)', [
    ['slat', 'Ivory plaster + teak slats', headwall('slat'), '#795038'],
    ['petrol', 'Petrol fluted joinery (schedule)', headwall('petrol'), '#3d626b'],
    ['plaster', 'Limewash plaster + teak ledge', headwall('plaster'), '#e6dec9'],
  ]);

  // ---- lobby bookcase (south wall, west of the door) - uses joinery key arya
  const bookcase = (kind) => (ctx) => {
    const p = roomPoly(ctx, 'arya'), f = fr(p[5], p[4], roomC(ctx, 'arya')), g = group('arya-bookcase'); g.add(f.g); const x = f.loc([8.2, -1.2])[0];
    if (kind === 'joinery') { const jm = ctx.mats.slot('joinery.arya'), b = group('bc'); b.add(box(0.95, 2.2, 0.38, jm, [0, 0, 0.19])); for (let i = 0; i < 5; i++) b.add(box(0.85, 0.02, 0.02, MAT.brass(), [0, 0.45 + i * 0.4, 0.385])); b.add(box(0.95, 0.9, 0.02, MAT.wood('#6a4228'), [0, 0.1, 0.39])); const fl = ribs(0.9, 0.85, 0.055, 0.02, jm, 0.9); fl.position.set(0, 0.1, 0.395); b.add(fl); put(f.g, b, x, 0.14, 0); }
    else if (kind === 'shelf') putModel(f.g, 'wooden_bookshelf_worn', x, 0.3, 0, { h: 1.7, ry: 0 });
    else putModel(f.g, 'wooden_display_shelves_01', x, 0.3, 0, { h: 1.7, ry: 0 });
    return g;
  };
  layer('furn.arya.bookcase', G, SUB, 'Lobby bookcase / display', [
    ['joinery', 'Petrol joinery bookcase', bookcase('joinery'), '#3d626b'],
    ['shelf', 'Rustic open bookcase', bookcase('shelf'), '#6a4a30'],
    ['display', 'Timber display shelves', bookcase('display'), '#a67c52'],
  ]);

  // ---- wall art (over the bed)
  const artBed = (kind) => (ctx) => {
    const f = R(ctx), g = group('arya-art'); g.add(f.g); const v = FACE - 0.035, y = 1.72;
    const A = (o) => f.g.add(artFrame({ ...o, pos: [o.u, o.y ?? y, o.v ?? v], ry: PI }));
    if (kind === 'botanical') { A({ u: BED_U - 0.62, w: 0.42, h: 0.62, tex: 'botanical', args: { seed: 1 } }); A({ u: BED_U, w: 0.42, h: 0.62, tex: 'botanical', args: { seed: 4, ink: '#515c40' } }); A({ u: BED_U + 0.62, w: 0.42, h: 0.62, tex: 'botanical', args: { seed: 7, ink: '#365c68' } }); f.g.add(artFrame({ pos: [BED_U, 1.5, FACE + 0.1 + 0.02], ry: 0, w: 0.9, h: 0.6, tex: 'botanical', args: { seed: 3 } })); }
    else if (kind === 'pichwai') { A({ u: BED_U, w: 1.3, h: 0.85, tex: 'pichwai', args: { seed: 4 }, frame: '#ae9058' }); A({ u: BED_U + 1.05, y: 1.5, w: 0.3, h: 0.4, tex: 'abstract', args: { c1: '#253e70', c2: '#b56c48' }, frame: '#2b1d14' }); }
    else { const mm = moroMat(1.5 / 0.9, 0.75 / 0.9); A({ u: BED_U, y: 1.65, w: 1.5, h: 0.75, mat: mm, frame: '#5b3a24' }); A({ u: BED_U - 1.0, y: 1.55, w: 0.3, h: 0.45, tex: 'abstract', args: { c1: '#3d626b', c2: '#ae9058' } }); }
    return g;
  };
  layer('decor.arya.art', G, SUB, 'Wall art above the bed', [
    ['botanical', 'Botanical triptych', artBed('botanical'), '#515c40'],
    ['pichwai', 'Pichwai + abstract', artBed('pichwai'), '#b56c48'],
    ['moroccan', 'Framed Moroccan tile panel', artBed('moroccan'), '#253e70'],
  ]);

  // ---- curtains on the NW glass wall
  const curtains = (kind) => (ctx) => {
    const f = R(ctx), g = group('arya-curtains'); g.add(f.g); const H = 2.62, v = 0.16;
    const pm = kind === 'indigo' ? printMat(INDIGO, '#efe7d6', 1.2, 2, 'flower') : kind === 'velvet' ? VEL('#365c68') : FAB('#e7dfcc', { side: THREE.DoubleSide });
    if (kind === 'velvet') pm.side = THREE.DoubleSide;
    f.g.add(box(5.5, 0.03, 0.03, MAT.brass(), [2.9, H, v - 0.04])); f.g.add(box(5.5, 0.03, 0.03, MAT.brass(), [2.9, H, v - 0.04]));
    for (const [u, w] of [[0.5, 0.78], [3.2, 0.85], [5.2, 0.8]]) put(f.g, drape(w, H - 0.05, pm, { folds: 5, amp: 0.05 }), u, v, 0, 0.03);
    for (const [u, w] of [[4.15, 1.6]]) put(f.g, drape(w, H - 0.05, sheerMat(), { folds: 7, amp: 0.035 }), u, v + 0.05, 0, 0.03);
    return g;
  };
  layer('furn.arya.curtains', G, SUB, 'Curtains', [
    ['ivory', 'Ivory linen drapes + sheers', curtains('ivory'), '#e7dfcc'],
    ['indigo', 'Indigo block-print drapes', curtains('indigo'), '#253e70'],
    ['velvet', 'Petrol velvet drapes', curtains('velvet'), '#365c68'],
  ]);

  // ---- plants
  const plants = (kind) => (ctx) => {
    const f = R(ctx), g = group('arya-plants'); g.add(f.g);
    if (kind === 'lush') { putModel(f.g, 'potted_plant_01', 5.4, 0.5, 0, { h: 1.5 }); putModel(f.g, 'potted_plant_02', 0.4, 4.05, 0, { h: 1.1 }); putModel(f.g, 'potted_plant_04', 3.0, 0.4, 0, { h: 0.9 }); }
    else { putModel(f.g, 'planter_pot_clay', 5.4, 0.5, 0, { h: 0.55 }); putModel(f.g, 'potted_plant_04', 5.4, 0.5, 0.45, { h: 1.5 }); putModel(f.g, 'potted_plant_02', 0.5, 4.05, 0, { h: 1.3 }); }
    return g;
  };
  layer('decor.arya.plants', G, SUB, 'Plants', [['lush', 'Lush potted plants', plants('lush'), '#515c40'], ['clay', 'Clay planters & palm', plants('clay'), '#6f7f4a']]);

  // ---- bedside lamp (sculptural)
  const lampL = (kind) => (ctx) => { const f = R(ctx), g = group('arya-lamp'); g.add(f.g); const u = 3.5, v = FACE - 0.25; const l = tableLamp(ctx, kind, f.w(u, v), kind === 'ball' ? 0.52 : 0.52); put(f.g, l, u, v, 0, 0.52); return g; };
  layer('decor.arya.lamp', G, SUB, 'Sculptural bedside lamp', [
    ['ceramic', 'Indigo ceramic gourd lamp', lampL('ceramic'), '#2c4a82'],
    ['brass', 'Brass & linen lamp', lampL('brass'), '#ae9058'],
    ['ball', 'Timber & paper-globe lamp', lampL('ball'), '#e9d9b8'],
  ]);

  // ---- lighting & fan
  layer('light.arya', G, SUB, 'Lighting', [
    ['rattan', 'Rattan pendant + bedhead sconces', (ctx) => { const f = R(ctx), g = group('arya-light'); g.add(pendant(ctx, f.w(4.45, 1.3), { fl: 1, drop: 1.3, r: 0.26, color: '#d9c08a', intensity: 12, dist: 8 })); for (const u of [1.05, 3.05]) g.add(sconce(ctx, [...(() => { const w = f.w(u, FACE - 0.03); return [w[0], F1 + 1.45, w[1]]; })()], f.yaw + PI, { intensity: 3 })); return g; }, '#d9c08a'],
    ['brass', 'Brass globe pendant + sconces', (ctx) => { const f = R(ctx), g = group('arya-light'); const w = f.w(3.0, 1.9); const p = group('pend', [w[0], C1, w[1]]); p.add(cyl(0.005, 0.005, 1.0, MAT.plain('#222'), [0, -1.0, 0], 6)); p.add(mesh(new THREE.SphereGeometry(0.22, 24, 16), new THREE.MeshStandardMaterial({ color: '#f3ead6', emissive: 0xffc27a, emissiveIntensity: 0.15, roughness: 0.3 }), [0, -1.2, 0], 0, false)); p.add(cyl(0.08, 0.08, 0.05, MAT.brass(), [0, -1.03, 0])); fixture(ctx, [w[0], C1 - 1.2, w[1]], { parent: p, local: [0, -1.2, 0], intensity: 12, distance: 8 }); g.add(p); for (const u of [1.05, 3.05]) { const sw = f.w(u, FACE - 0.03); g.add(sconce(ctx, [sw[0], F1 + 1.45, sw[1]], f.yaw + PI, { intensity: 3 })); } return g; }, '#ae9058'],
    ['recessed', 'Recessed downlights', (ctx) => { const f = R(ctx), g = group('arya-light'); g.add(recessed(ctx, [f.w(1.2, 1.1), f.w(3.4, 1.0), f.w(2.0, 2.9), f.w(4.4, 2.2)], 1, { intensity: 5 })); return g; }, '#fff0cf'],
  ]);
  layer('fans.arya', G, SUB, 'Ceiling fan', [
    ['timber', 'Timber-blade fan', (ctx) => { const f = R(ctx), g = group('afan'); g.add(ceilingFan(ctx, f.w(2.9, 2.2), 1)); return g; }, '#6a4228'],
    ['compact', 'Compact 1.0 m fan', (ctx) => { const f = R(ctx), g = group('afan'); g.add(ceilingFan(ctx, f.w(2.9, 2.2), 1, { span: 1.0, drop: 0.3 })); return g; }, '#2a2420'],
  ]);
  registerArya2();
}

// ====================================================================================================================
//  WARDROBE, BATHROOM, BALCONIES, LANDING & PASSAGE, UTILITY
// ====================================================================================================================
const shrub = (h = 0.9, c = '#4f6a3a') => { const g = group('shrub'); const ms = [MAT.plain(c, 0.9), MAT.plain('#5f7c43', 0.9), MAT.plain('#3f5a30', 0.9)]; for (let i = 0; i < 7; i++) { const a = i * 2.4; const s = sphere(h * (0.2 + (i % 3) * 0.05), ms[i % 3], [Math.cos(a) * h * 0.14, h * (0.45 + (i % 4) * 0.13), Math.sin(a) * h * 0.14], 1, 1.15, 1); s.castShadow = false; g.add(s); } return g; };
const pbrGlaze = () => new THREE.MeshStandardMaterial({ color: '#2c4a82', roughness: 0.22, metalness: 0.05 });
function bistroChair(kind) {
  const g = group('bistro-chair'); const fr_ = kind === 'iron' ? MAT.steel() : MAT.teak(); const cush = kind === 'iron' ? FAB('#26407a') : FAB('#cfc2ab');
  for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) g.add(cyl(0.013, 0.011, 0.44, fr_, [x, 0, z], 8));
  g.add(rbox(0.42, 0.03, 0.42, 0.01, fr_, [0, 0.44, 0])); g.add(rbox(0.38, 0.045, 0.38, 0.02, cush, [0, 0.47, 0.0]));
  for (const x of [-0.19, 0.19]) g.add(cyl(0.012, 0.011, 0.42, fr_, [x, 0.47, -0.2], 8));
  if (kind === 'iron') { g.add(rbox(0.4, 0.05, 0.02, 0.01, fr_, [0, 0.88, -0.2])); g.add(rbox(0.3, 0.2, 0.015, 0.01, fr_, [0, 0.64, -0.2])); } else { g.add(rbox(0.42, 0.28, 0.025, 0.01, MAT.cane('#c9a56a'), [0, 0.6, -0.2])); g.add(rbox(0.43, 0.035, 0.03, 0.01, fr_, [0, 0.89, -0.2])); }
  return g;
}
function bistroTable(kind, r = 0.36) {
  const g = group('bistro-table'); const fm = kind === 'iron' ? MAT.steel() : MAT.teak();
  g.add(cyl(0.03, 0.04, 0.68, fm, [0, 0.0, 0], 10)); g.add(cyl(0.2, 0.2, 0.03, fm, [0, 0, 0], 20));
  const top = mesh(new THREE.CylinderGeometry(r, r, 0.035, 40), [fm, moroMat(r * 2.2 / 0.9, r * 2.2 / 0.9), fm], [0, 0.7, 0], 0, true); g.add(top);
  return g;
}

function registerArya2() {
  // ===================================================================================================================
  //  WALK-IN WARDROBE
  // ===================================================================================================================
  const WS = "Arya's walk-in wardrobe";
  const WF = (ctx) => { const p = roomPoly(ctx, 'wardrobe'), c = roomC(ctx, 'wardrobe'); const f = fr(p[5], p[4], c); const x5 = f.loc(p[5])[0]; const sg = x5 < f.L / 2 ? 1 : -1; const xa = x5 + sg * 0.16, xb = xa + sg * 2.45; f.x0 = Math.min(xa, xb); f.xc = f.x0 + 1.225; return f; };
  const wUnits = (style) => (ctx) => {
    const p = roomPoly(ctx, 'wardrobe'), c = roomC(ctx, 'wardrobe'), f = WF(ctx), g = group('wardrobe-units'); g.add(f.g);
    put(f.g, wardrobeRun(ctx, 2.45, 2.6, 0.6, style), f.x0, 0, 0);
    // low drawer chest under the north window
    const fn = fr(p[2], p[3], c), g2 = fn.g; g.add(g2); const jm = ctx.mats.slot('joinery.wardrobe'); const xm = fn.loc([14.48, -3.46])[0];
    const ch = group('chest'); ch.add(box(1.1, 0.8, 0.46, jm, [0, 0, 0.23])); for (let i = 0; i < 3; i++) { ch.add(box(1.06, 0.002, 0.006, MAT.plain('#1d2a2d', 0.9), [0, 0.06 + i * 0.25 + 0.2, 0.465])); const h = pull(style === 'wood' ? MAT.wood('#8a5a38') : MAT.brass(), 0.12, false); h.position.set(0, 0.17 + i * 0.25, 0.48); ch.add(h); } ch.add(box(1.14, 0.03, 0.5, MAT.stone('marble_01', '#e4dccb'), [0, 0.8, 0.25]));
    put(g2, ch, xm, 0.16, 0);
    return g;
  };
  layer('furn.wardrobe.units', G, WS, 'Wardrobe units & drawer chest', [
    ['brass', 'Petrol fluted + brass bar handles', wUnits('brass'), '#3d626b'],
    ['wood', 'Petrol fluted + timber pulls', wUnits('wood'), '#8a5a38'],
    ['cane', 'Petrol fluted + cane-panel doors', wUnits('cane'), '#c9a56a'],
  ]);
  const wIsland = (kind) => (ctx) => {
    const f = WF(ctx), g = group('wardrobe-island'); g.add(f.g);
    if (kind === 'ottoman') { const b = group('b'); b.add(rbox(1.3, 0.4, 0.42, 0.08, VEL('#2c4574'), [0, 0.05, 0])); for (const x of [-0.5, 0.5]) b.add(cyl(0.02, 0.015, 0.05, MAT.brass(), [x, 0, 0], 10)); put(f.g, b, f.xc, 1.5, 0); }
    else if (kind === 'chest') { const b = group('b'); b.add(box(1.3, 0.78, 0.46, MAT.walnut(), [0, 0, 0])); for (let i = 0; i < 3; i++) { const h = pull(MAT.brass(), 0.14, false); h.position.set(0, 0.15 + i * 0.22, 0.24); b.add(h); } b.add(box(1.34, 0.03, 0.5, MAT.stone('marble_01', '#e4dccb'), [0, 0.78, 0])); put(f.g, b, f.xc, 1.5, 0); }
    else { const b = group('b'); b.add(rbox(1.3, 0.05, 0.44, 0.02, MAT.teak(), [0, 0.4, 0])); for (const x of [-0.6, 0.6]) for (const z of [-0.17, 0.17]) b.add(cyl(0.022, 0.016, 0.4, MAT.teak(), [x, 0, z], 8)); putModel(b, 'wicker_basket_01', -0.32, 0, 0.0, { w: 0.4 }); putModel(b, 'wicker_basket_02', 0.32, 0, 0.0, { w: 0.4 }); put(f.g, b, f.xc, 1.5, 0); }
    return g;
  };
  layer('furn.wardrobe.island', G, WS, 'Centre bench / island', [
    ['ottoman', 'Indigo velvet ottoman', wIsland('ottoman'), '#2c4574'],
    ['chest', 'Walnut chest with stone top', wIsland('chest'), '#4a3324'],
    ['basket', 'Teak bench + wicker baskets', wIsland('basket'), '#c9a56a'],
  ]);
  const wMirror = (kind) => (ctx) => {
    const p = roomPoly(ctx, 'wardrobe'), c = roomC(ctx, 'wardrobe'), f = fr(p[6], p[5], c), g = group('wardrobe-mirror'); g.add(f.g); const x = f.L * 0.5, v = 0.2;
    if (kind === 'ornate') putModel(f.g, 'ornate_mirror_01', x, v, 0.6, { h: 1.2, ry: 0 });
    else { const m = group('m'); const fm = kind === 'brass' ? MAT.brass() : MAT.teak(); m.add(box(0.7, 1.75, 0.04, fm, [0, 0, 0])); const gm_ = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.65), mirrorMat()); gm_.position.set(0, 0.875, 0.022); m.add(gm_); if (kind === 'brass') m.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 24, 1, false, 0, PI), fm, [0, 1.75, 0], 0, false)); m.rotation.x = -0.1; put(f.g, m, x, v, 0, 0.0); }
    return g;
  };
  layer('decor.wardrobe.mirror', G, WS, 'Full-length mirror', [
    ['brass', 'Brass-frame leaning mirror', wMirror('brass'), '#ae9058'],
    ['teak', 'Teak-frame leaning mirror', wMirror('teak'), '#795038'],
    ['ornate', 'Antique ornate mirror', wMirror('ornate'), '#8a6a40'],
  ]);
  const wRug = (name, args, w = 2.2, d = 1.2) => (ctx) => { const f = WF(ctx), g = group('wrug'); g.add(f.g); f.g.add(rugMesh({ w, d, name, args, pos: [f.xc, 1.4], y: 0.004 })); return g; };
  layer('decor.wardrobe.rug', G, WS, 'Rug', [
    ['kilim', 'Indigo kilim runner', wRug('rug', { bg: '#253e70', a: '#efe7d6', b: '#b56c48', c: '#c9a56a' }), '#253e70'],
    ['dhurrie', 'Ivory dhurrie', wRug('dhurrie', { bg: '#efe7d6', a: '#365c68', b: '#b56c48' }), '#efe7d6'],
    ['jute', 'Natural jute', wRug('jute', {}), '#b79a68'],
  ]);
  layer('light.wardrobe', G, WS, 'Lighting', [
    ['downlights', 'Warm downlights (CRI 95)', (ctx) => { const f = WF(ctx), g = group('wl'); g.add(recessed(ctx, [f.w(f.xc - 0.8, 1.2), f.w(f.xc + 0.1, 1.3), f.w(f.xc + 0.9, 1.2)], 1, { intensity: 4 })); return g; }, '#fff0cf'],
    ['pendant', 'Brass lantern pendant', (ctx) => { const f = WF(ctx), g = group('wl'); const w = f.w(f.xc, 1.35); g.add(pendant(ctx, w, { fl: 1, drop: 0.8, r: 0.2, color: '#e8dcc2', intensity: 9, dist: 6 })); return g; }, '#ae9058'],
  ]);

  // ===================================================================================================================
  //  ARYA'S BATHROOM
  // ===================================================================================================================
  const BS = "Arya's bathroom";
  const BP = (ctx) => roomPoly(ctx, 'abath'), BC = (ctx) => roomC(ctx, 'abath');
  const vanFrame = (ctx) => fr(BP(ctx)[4], BP(ctx)[3], BC(ctx));
  const vanity = (kind) => (ctx) => {
    const f = vanFrame(ctx), g = group('abath-vanity'); g.add(f.g); const jm = ctx.mats.slot('joinery.abath'), x = f.L / 2, v = 0.15, stone = MAT.stone('marble_01', '#e8e2d6'), cm = MAT.ceramic('#f4f0e6'); const b = group('vanity');
    const pullH = (xx, yy, zz) => { const h = pull(MAT.brass(), 0.16, false); h.position.set(xx, yy, zz); b.add(h); };
    if (kind === 'floating') { b.add(box(1.2, 0.5, 0.48, jm, [0, 0.36, 0.24])); b.add(box(1.2, 0.002, 0.01, MAT.plain('#3b3326', 0.9), [0, 0.61, 0.485])); pullH(-0.3, 0.72 - 0.2, 0.5); pullH(0.3, 0.52 - 0.2, 0.5); b.add(box(1.24, 0.03, 0.5, stone, [0, 0.86, 0.25])); b.add(cyl(0.19, 0.15, 0.11, cm, [0, 0.89, 0.27], 28)); const tap = cyl(0.011, 0.011, 0.26, MAT.brass(), [0, 0.89, 0.07], 8); b.add(tap); b.add(box(0.012, 0.012, 0.14, MAT.brass(), [0, 1.14, 0.13])); }
    else if (kind === 'open') { b.add(box(0.8, 0.78, 0.5, jm, [-0.2, 0.0, 0.25])); pullH(-0.2, 0.55, 0.52); b.add(box(1.2, 0.03, 0.52, stone, [0, 0.8, 0.26])); b.add(box(0.36, 0.03, 0.46, MAT.plain('#d4cbb8', 0.4), [-0.2, 0.805, 0.27])); b.add(cyl(0.012, 0.012, 0.22, MAT.brass(), [-0.2, 0.83, 0.08], 8)); b.add(box(0.012, 0.012, 0.14, MAT.brass(), [-0.2, 1.04, 0.14])); b.add(box(0.4, 0.03, 0.46, MAT.teak(), [0.4, 0.5, 0.25])); b.add(box(0.4, 0.03, 0.46, MAT.teak(), [0.4, 0.15, 0.25])); b.add(box(0.03, 0.8, 0.46, MAT.teak(), [0.6, 0.0, 0.25])); b.add(rbox(0.3, 0.12, 0.2, 0.03, FAB('#f1ece1'), [0.4, 0.53, 0.25])); b.add(rbox(0.3, 0.12, 0.2, 0.03, FAB('#e5dcc8'), [0.4, 0.18, 0.25])); }
    else { for (const [xx, zz] of [[-0.55, 0.08], [0.55, 0.08], [-0.55, 0.42], [0.55, 0.42]]) b.add(cyl(0.025, 0.02, 0.82, MAT.teak(), [xx, 0, zz], 8)); b.add(box(1.16, 0.05, 0.1, MAT.teak(), [0, 0.62, 0.08])); b.add(box(1.16, 0.05, 0.1, MAT.teak(), [0, 0.62, 0.42])); b.add(box(1.0, 0.12, 0.4, jm, [0, 0.5, 0.25])); pullH(0, 0.56, 0.46); b.add(box(1.26, 0.04, 0.5, stone, [0, 0.82, 0.25])); b.add(cyl(0.2, 0.17, 0.12, MAT.stone('marble_01', '#cfc7b4'), [0, 0.86, 0.26], 28)); b.add(cyl(0.011, 0.011, 0.3, MAT.brass(), [0, 0.86, 0.07], 8)); b.add(box(0.012, 0.012, 0.15, MAT.brass(), [0, 1.16, 0.13])); }
    put(f.g, b, x, v, 0); return g;
  };
  layer('furn.abath.vanity', G, BS, 'Vanity (sand joinery)', [
    ['floating', 'Floating sand vanity + vessel basin', vanity('floating'), '#c4b49a'],
    ['open', 'Sand vanity with open teak shelf', vanity('open'), '#c4b49a'],
    ['console', 'Teak washstand + sand drawer', vanity('console'), '#795038'],
  ]);
  const bMirror = (kind) => (ctx) => {
    const f = vanFrame(ctx), g = group('abath-mirror'); g.add(f.g); const x = f.L / 2, v = 0.14, gmat = mirrorMat();
    if (kind === 'round') { f.g.add(mesh(new THREE.CircleGeometry(0.4, 40), gmat, [x, 1.55, v + 0.005], 0, false)); const t = mesh(new THREE.TorusGeometry(0.4, 0.018, 12, 48), MAT.brass(), [x, 1.55, v + 0.01], 0, false); f.g.add(t); }
    else if (kind === 'cabinet') { f.g.add(rbox(0.9, 1.0, 0.12, 0.02, MAT.teak(), [x, 1.05, v - 0.04])); f.g.add(mesh(new THREE.PlaneGeometry(0.8, 0.9), gmat, [x, 1.55, v + 0.024], 0, false)); f.g.add(box(0.95, 0.025, 0.14, MAT.teak(), [x, 1.0, v + 0.0])); }
    else for (const s of [-1, 1]) { f.g.add(box(0.46, 0.96, 0.03, MAT.brass(), [x + s * 0.3, 1.1, v - 0.015])); f.g.add(mesh(new THREE.PlaneGeometry(0.42, 0.92), gmat, [x + s * 0.3, 1.58, v + 0.003], 0, false)); }
    return g;
  };
  layer('decor.abath.mirror', G, BS, 'Vanity mirror', [
    ['round', 'Round brass mirror', bMirror('round'), '#ae9058'],
    ['cabinet', 'Teak mirror cabinet', bMirror('cabinet'), '#795038'],
    ['twin', 'Twin slim mirrors', bMirror('twin'), '#d7dfe0'],
  ]);
  const fittings = (kind) => (ctx) => {
    const p = BP(ctx), c = BC(ctx), g = group('abath-fittings'); const cm = MAT.ceramic('#f4f0e6');
    const fw = fr(p[3], p[2], c); g.add(fw.g); const wc = group('wc'); const xw = fw.L * 0.5;
    if (kind === 'wallhung') { wc.add(box(0.5, 1.0, 0.14, ctx.mats.slot('joinery.abath'), [0, 0.0, 0.07])); wc.add(rbox(0.36, 0.34, 0.54, 0.08, cm, [0, 0.38, 0.32])); wc.add(rbox(0.38, 0.04, 0.46, 0.02, cm, [0, 0.72, 0.34])); wc.add(box(0.2, 0.12, 0.012, MAT.brass(), [0, 0.88, 0.146])); }
    else { wc.add(rbox(0.38, 0.4, 0.2, 0.04, cm, [0, 0.34, 0.12])); wc.add(rbox(0.36, 0.4, 0.5, 0.1, cm, [0, 0.0, 0.42])); wc.add(rbox(0.38, 0.04, 0.46, 0.02, cm, [0, 0.4, 0.42])); wc.add(cyl(0.025, 0.025, 0.02, MAT.brass(), [0, 0.74, 0.12], 12)); }
    put(fw.g, wc, xw, 0.14, 0);
    // shower in the west corner
    const fs = fr(p[5], p[4], c); g.add(fs.g); const sh = group('shower'); const stoneM = MAT.stone('marble_01', '#cfc7b4');
    sh.add(box(0.82, 0.04, 0.86, stoneM, [0, 0, 0.45]));
    const gl_ = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 2.0), MAT.glass()); gl_.position.set(0, 1.04, 0.9); sh.add(gl_);
    const fm = kind === 'wallhung' ? MAT.brass() : MAT.steel(); sh.add(box(0.03, 2.0, 0.03, fm, [-0.41, 0.04, 0.9])); sh.add(box(0.03, 2.0, 0.03, fm, [0.41, 0.04, 0.9])); sh.add(box(0.84, 0.03, 0.03, fm, [0, 2.0, 0.9]));
    sh.add(cyl(0.012, 0.012, 0.3, MAT.brass(), [0, 1.9, 0.12], 8)); sh.add(cyl(0.11, 0.11, 0.015, MAT.brass(), [0, 2.17, 0.24], 20)); sh.add(box(0.012, 0.012, 0.14, MAT.brass(), [0, 2.17, 0.14]));
    put(fs.g, sh, fs.L * 0.5, 0.14, 0);
    return g;
  };
  layer('furn.abath.fittings', G, BS, 'WC & shower', [
    ['wallhung', 'Wall-hung WC + frameless brass shower', fittings('wallhung'), '#f4f0e6'],
    ['floor', 'Floor WC + black-framed shower', fittings('floor'), '#15171a'],
  ]);
  const accessories = (kind) => (ctx) => {
    const p = BP(ctx), c = BC(ctx), f = vanFrame(ctx), g = group('abath-acc'); g.add(f.g); const tw = kind === 'indigo' ? ['#26407a', '#d7cdb6'] : ['#f6f2e8', '#efe9dc'];
    f.g.add(rbox(0.3, 0.06, 0.2, 0.025, FAB(tw[0]), [f.L / 2 + 0.43, 0.9, 0.3])); f.g.add(rbox(0.28, 0.05, 0.18, 0.025, FAB(tw[1]), [f.L / 2 + 0.43, 0.96, 0.3]));
    f.g.add(cyl(0.035, 0.035, 0.14, MAT.ceramic('#e5dcc8'), [f.L / 2 - 0.42, 0.9, 0.2], 16)); f.g.add(cyl(0.012, 0.012, 0.08, MAT.brass(), [f.L / 2 - 0.42, 1.04, 0.2], 8));
    putModel(f.g, kind === 'indigo' ? 'wicker_basket_02' : 'wooden_bowl_02', f.L / 2 - 0.4, 0.3, 0.9, { w: 0.2 });
    const fw = fr(p[3], p[2], c); g.add(fw.g); const rail = group('towelrail'); rail.add(box(0.03, 1.0, 0.03, MAT.brass(), [-0.3, 0.5, 0])); rail.add(box(0.03, 1.0, 0.03, MAT.brass(), [0.3, 0.5, 0])); for (const y of [0.55, 0.8]) rail.add(box(0.6, 0.02, 0.02, MAT.brass(), [0, y, 0.0]));
    rail.add(rbox(0.5, 0.5, 0.025, 0.02, FAB(tw[0]), [0, 0.57, 0.03])); rail.add(rbox(0.5, 0.18, 0.025, 0.02, FAB(tw[1]), [0, 0.82, 0.03])); put(fw.g, rail, fw.L * 0.2, 0.2, 0, 0.3);
    putModel(fw.g, 'wicker_basket_01', fw.L * 0.75, 0.4, 0, { w: 0.34 }); const mat = rbox(0.6, 0.015, 0.4, 0.007, FAB(kind === 'indigo' ? '#26407a' : '#e5dcc8'), [fw.L * 0.5, 0.0, 0.8]); fw.g.add(mat);
    return g;
  };
  layer('decor.abath.accessories', G, BS, 'Towels & accessories', [
    ['white', 'Warm white towels, sealed teak', accessories('white'), '#f1ece1'],
    ['indigo', 'Indigo towels, wicker', accessories('indigo'), '#26407a'],
  ]);
  layer('light.abath', G, BS, 'Moisture-rated lighting', [
    ['sconces', 'Brass sconces flanking mirror', (ctx) => { const f = vanFrame(ctx), g = group('bl'); for (const s of [-1, 1]) { const w = f.w(f.L / 2 + s * 0.62, 0.17); g.add(sconce(ctx, [w[0], F1 + 1.7, w[1]], f.yaw, { intensity: 3 })); } g.add(recessed(ctx, [f.w(f.L / 2, 0.9)], 1, { intensity: 4 })); return g; }, '#ae9058'],
    ['downlights', 'Recessed downlights', (ctx) => { const f = vanFrame(ctx), g = group('bl'); g.add(recessed(ctx, [f.w(0.4, 0.9), f.w(f.L - 0.2, 1.0), f.w(f.L / 2, 1.5)], 1, { intensity: 4 })); return g; }, '#fff0cf'],
  ]);

  // ===================================================================================================================
  //  BALCONIES
  // ===================================================================================================================
  const BAL = "Arya's balcony (north-west)";
  const balR = (ctx) => { const p = roomPoly(ctx, 'arya'); return fr(p[0], p[1], roomC(ctx, 'arya')); };
  const bal1 = (kind) => (ctx) => {
    const f = balR(ctx), g = group('bal1-bistro'); g.add(f.g); const c = [3.7, -1.15];
    if (kind === 'set') putModel(f.g, 'outdoor_table_chair_set_01', c[0], c[1], 0, { w: 1.3, ry: PI / 2 });
    else { put(f.g, bistroTable(kind), c[0], c[1], 0); put(f.g, bistroChair(kind), c[0] - 0.55, c[1], PI / 2); put(f.g, bistroChair(kind), c[0] + 0.55, c[1], -PI / 2); const cups = group('cups'); cups.add(cyl(0.04, 0.03, 0.08, MAT.ceramic('#2c4a82'), [0, 0, 0], 14)); put(f.g, cups, c[0] + 0.1, c[1] - 0.1, 0, 0.72); const tray = cyl(0.12, 0.12, 0.015, MAT.brass(), [0, 0, 0], 20); put(f.g, tray, c[0] - 0.08, c[1] + 0.1, 0, 0.72); }
    return g;
  };
  layer('furn.abalcony.bistro', G, BAL, 'Bistro seating', [
    ['iron', 'Black steel bistro, blue-tile top', bal1('iron'), '#253e70'],
    ['teak', 'Teak & cane bistro, blue-tile top', bal1('teak'), '#795038'],
    ['set', 'Outdoor table & chairs set', bal1('set'), '#8a6a40'],
  ]);
  const planters1 = (kind) => (ctx) => {
    const f = balR(ctx), g = group('bal1-planters'); g.add(f.g);
    if (kind === 'boxes') { putModel(f.g, 'planter_box_01', 1.2, -1.9, 0, { w: 1.1 }); putModel(f.g, 'planter_box_02', 3.2, -1.95, 0, { w: 1.1 }); putModel(f.g, 'potted_plant_01', 0.25, -0.9, 0, { h: 1.2 }); }
    else if (kind === 'clay') { for (const [u, v, h] of [[0.3, -1.8, 0.45], [1.5, -1.9, 0.6], [3.0, -1.95, 0.5], [4.3, -1.7, 0.7]]) { putModel(f.g, 'planter_pot_clay', u, v, 0, { h }); } putModel(f.g, 'potted_plant_04', 0.3, -1.8, 0.4, { h: 1.1 }); putModel(f.g, 'potted_plant_02', 4.3, -1.7, 0.6, { h: 1.2 }); }
    else for (const [u, v, h] of [[0.35, -1.8, 0.5], [2.0, -1.9, 0.42], [3.0, -1.95, 0.55], [4.2, -1.75, 0.45]]) { const pot = planterPot(0.2 * h / 0.45, '#2c4a82'); pot.children.forEach((m) => { if (m.material && m.material.color && m.material.color.getHexString() === 'b56c48') m.material = pbrGlaze(); }); const gp = group('bp'); gp.add(cyl(0.16 * h / 0.4, 0.2 * h / 0.4, h, pbrGlaze(), [0, 0, 0], 20)); const sh = shrub(h * 2.2); sh.position.y = h; gp.add(sh); put(f.g, gp, u, v, 0); }
    return g;
  };
  layer('decor.abalcony.planters', G, BAL, 'Planters & ceramics', [
    ['boxes', 'Planter boxes + palm', planters1('boxes'), '#515c40'],
    ['clay', 'Terracotta pots', planters1('clay'), '#b56c48'],
    ['blue', 'Blue-glazed pots, olive shrubs', planters1('blue'), '#2c4a82'],
  ]);
  const BAL2 = "Arya's balcony (east, off the wardrobe)";
  const bal2 = (kind) => (ctx) => {
    const g = group('bal2-bistro'); const t = [17.15, -2.1];
    if (kind === 'set') putModel(g, 'outdoor_table_chair_set_01', t[0], t[1], F1, { w: 1.3, ry: PI / 2 });
    else { const tb = bistroTable(kind); tb.position.set(t[0], F1, t[1]); g.add(tb); const c1 = bistroChair(kind); c1.position.set(t[0] - 0.55, F1, t[1]); c1.rotation.y = PI / 2; g.add(c1); const c2 = bistroChair(kind); c2.position.set(t[0] + 0.55, F1, t[1]); c2.rotation.y = -PI / 2; g.add(c2); }
    return g;
  };
  layer('furn.abalcony2.bistro', G, BAL2, 'Bistro seating', [
    ['teak', 'Teak & cane bistro, blue-tile top', bal2('teak'), '#795038'],
    ['iron', 'Black steel bistro, blue-tile top', bal2('iron'), '#253e70'],
    ['set', 'Outdoor table & chairs set', bal2('set'), '#8a6a40'],
  ]);
  const planters2 = (kind) => (ctx) => {
    const g = group('bal2-planters'); const P = [[17.6, -3.35], [18.0, -1.5], [16.55, -1.35]];
    P.forEach(([x, z], i) => {
      if (kind === 'clay') putModel(g, i === 1 ? 'potted_plant_02' : 'potted_plant_04', x, z, F1, { h: 1.0 + 0.2 * i });
      else { const gp = group('bp', [x, F1, z]); gp.add(cyl(0.2, 0.25, 0.5, pbrGlaze(), [0, 0, 0], 20)); const sh = shrub(1.0 + 0.2 * (i % 2)); sh.position.y = 0.5; gp.add(sh); g.add(gp); }
    });
    return g;
  };
  layer('decor.abalcony2.planters', G, BAL2, 'Planters & ceramics', [
    ['clay', 'Potted palms', planters2('clay'), '#515c40'],
    ['blue', 'Blue-glazed pots, olive shrubs', planters2('blue'), '#2c4a82'],
  ]);

  // ===================================================================================================================
  //  LANDING & INTERNAL PASSAGE  (stair arrives at the south-east corner - keep (5.9..7.4, 1.4..3.0) clear)
  // ===================================================================================================================
  const FS = 'Landing & internal passage';
  const lobbyWall = (ctx) => { const p = roomPoly(ctx, 'arya'); return fr(p[5], p[4], [8.2, 0.6]); }; // x east along B1->B2, z south into the passage
  const gallery = (kind) => (ctx) => {
    const f = lobbyWall(ctx), g = group('fpass-gallery'); g.add(f.g); const v = 0.145, A = (o) => f.g.add(artFrame({ ...o, pos: [o.u, o.y, v + (o.dv || 0)], ry: 0 }));
    if (kind === 'botanical') { A({ u: 0.45, y: 1.95, w: 0.34, h: 0.46, tex: 'botanical', args: { seed: 2 } }); A({ u: 0.88, y: 1.9, w: 0.3, h: 0.4, tex: 'botanical', args: { seed: 5, ink: '#365c68' } }); A({ u: 0.62, y: 1.42, w: 0.5, h: 0.36, tex: 'botanical', args: { seed: 9, ink: '#994c3b' }, frame: '#ae9058' }); A({ u: 1.04, y: 1.46, w: 0.2, h: 0.28, tex: 'botanical', args: { seed: 11 } }); A({ u: 0.3, y: 1.5, w: 0.2, h: 0.28, tex: 'botanical', args: { seed: 13, ink: '#515c40' } }); A({ u: 2.62, y: 1.7, w: 0.34, h: 0.55, tex: 'botanical', args: { seed: 6 } }); }
    else if (kind === 'indian') { A({ u: 0.62, y: 1.78, w: 0.9, h: 0.62, tex: 'pichwai', args: { seed: 4 }, frame: '#ae9058' }); A({ u: 0.3, y: 1.18, w: 0.3, h: 0.38, tex: 'abstract', args: { c1: '#994c3b', c2: '#253e70', seed: 3 } }); A({ u: 0.82, y: 1.18, w: 0.4, h: 0.38, tex: 'abstract', args: { c1: '#253e70', c2: '#ae9058', seed: 5 } }); A({ u: 2.62, y: 1.7, w: 0.36, h: 0.5, tex: 'pichwai', args: { seed: 8 } }); }
    else { f.g.add(box(1.25, 0.035, 0.12, MAT.teak(), [0.65, 1.2, 0.22])); A({ u: 0.62, y: 1.95, w: 0.9, h: 0.6, tex: 'abstract', args: { c1: '#3d626b', c2: '#b56c48', c3: '#c9bba5', seed: 12 }, frame: '#2b1d14' }); for (const [u, w, h, tx, a] of [[0.25, 0.28, 0.38, 'botanical', { seed: 1 }], [0.7, 0.34, 0.44, 'pichwai', { seed: 4 }], [1.08, 0.24, 0.32, 'botanical', { seed: 3, ink: '#365c68' }]]) { const fr_ = artFrame({ pos: [u, 1.2 + 0.018 + h / 2, 0.3], ry: 0, w, h, tex: tx, args: a }); fr_.rotation.x = -0.12; f.g.add(fr_); } A({ u: 2.62, y: 1.7, w: 0.36, h: 0.5, tex: 'botanical', args: { seed: 6 } }); }
    return g;
  };
  layer('decor.fpass.gallery', G, FS, 'Gallery wall (art)', [
    ['botanical', 'Botanical gallery cluster', gallery('botanical'), '#515c40'],
    ['indian', 'Pichwai & Indian art', gallery('indian'), '#b56c48'],
    ['ledge', 'Picture ledge + statement canvas', gallery('ledge'), '#3d626b'],
  ]);
  const console_ = (kind) => (ctx) => {
    const f = lobbyWall(ctx), g = group('fpass-console'); g.add(f.g); const x = 0.62, v = 0.3;
    if (kind === 'classic') putModel(f.g, 'ClassicConsole_01', x, v, 0, { w: 1.0, ry: 0 });
    else if (kind === 'chinese') putModel(f.g, 'chinese_console_table', x, v, 0, { w: 1.0, ry: 0 });
    else { const c = group('c'); c.add(rbox(1.0, 0.04, 0.34, 0.01, MAT.walnut(), [0, 0.78, 0])); for (const [xx, zz] of [[-0.44, -0.12], [0.44, -0.12], [-0.44, 0.12], [0.44, 0.12]]) c.add(cyl(0.015, 0.012, 0.78, MAT.brass(), [xx, 0, zz], 8)); c.add(box(0.9, 0.03, 0.3, MAT.walnut(), [0, 0.2, 0])); put(f.g, c, x, v, 0); }
    putModel(f.g, 'brass_vase_03', x - 0.25, v, 0.82, { h: 0.34 }); putModel(f.g, 'wooden_bowl_01', x + 0.2, v, 0.82, { w: 0.26 });
    return g;
  };
  layer('furn.fpass.console', G, FS, 'Console table', [
    ['classic', 'Carved teak console', console_('classic'), '#795038'],
    ['chinese', 'Lacquered console', console_('chinese'), '#8c3a2a'],
    ['slim', 'Slim walnut & brass console', console_('slim'), '#4a3324'],
  ]);
  const railF = (ctx) => fr([3.45, 3.35], [6.63, 2.25], [5.0, 1.0]); // x from the stair-top end, z north (away from the stair void)
  const benchF = (kind) => (ctx) => {
    const f = railF(ctx), g = group('fpass-bench'); g.add(f.g); const x = 2.3, v = 0.3;
    if (kind === 'painted') putModel(f.g, 'painted_wooden_bench', x, v, 0, { w: 1.4, ry: 0, tint: '#a9b8b0' });
    else { const b = group('bench'); b.add(rbox(1.5, 0.05, 0.36, 0.015, MAT.teak(), [0, 0.43, 0])); b.add(rbox(1.46, 0.03, 0.34, 0.015, FAB('#d9ccb0'), [0, 0.48, 0])); for (const xx of [-0.65, 0.65]) b.add(box(0.04, 0.43, 0.34, MAT.teak(), [xx, 0, 0])); put(f.g, b, x, v, 0); }
    return g;
  };
  layer('furn.fpass.bench', G, FS, 'Narrow bench by the stair rail', [
    ['teak', 'Teak slim bench', benchF('teak'), '#795038'],
    ['painted', 'Painted timber bench', benchF('painted'), '#a9b8b0'],
  ]);
  const runner = (name, args) => (ctx) => { const a = [2.9, 1.0], b = [8.0, -0.2], L = dist2(a, b), g = group('fpass-runner'); g.add(rugMesh({ w: L, d: 0.95, name, args, pos: lerp2(a, b, 0.5), y: F1 + 0.004, ry: -Math.atan2(b[1] - a[1], b[0] - a[0]) })); return g; };
  layer('decor.fpass.runner', G, FS, 'Passage runner', [
    ['jute', 'Woven jute runner', runner('jute', { color: '#b79a68' }), '#b79a68'],
    ['dhurrie', 'Indigo dhurrie runner', runner('dhurrie', { bg: '#efe7d6', a: '#253e70', b: '#b56c48' }), '#253e70'],
    ['kilim', 'Terracotta kilim runner', runner('rug', { bg: '#a85a3c', a: '#efe7d6', b: '#253e70', c: '#c9a56a' }), '#a85a3c'],
  ]);
  const plantsF = (kind) => (ctx) => {
    const f = railF(ctx), g = group('fpass-plants'); g.add(f.g);
    for (const [x, v, h] of [[0.95, 0.35, 1.5], [3.45, 0.3, 1.25]]) { if (kind === 'lush') putModel(f.g, x < 2 ? 'potted_plant_01' : 'potted_plant_02', x, v, 0, { h }); else { putModel(f.g, 'planter_pot_clay', x, v, 0, { h: 0.5 }); putModel(f.g, 'potted_plant_04', x, v, 0.45, { h: h }); } }
    return g;
  };
  layer('decor.fpass.plants', G, FS, 'Plants at the rail', [['lush', 'Lush potted plants', plantsF('lush'), '#515c40'], ['clay', 'Palms in clay', plantsF('clay'), '#6f7f4a']]);
  layer('light.fpass', G, FS, 'Low-glare lighting', [
    ['sconces', 'Wall sconces + lantern pendant', (ctx) => { const f = lobbyWall(ctx), g = group('fl'); for (const x of [0.15, 2.75]) { const w = f.w(x, 0.16); g.add(sconce(ctx, [w[0], F1 + 1.75, w[1]], f.yaw, { intensity: 3 })); } g.add(pendant(ctx, [4.6, 0.2], { fl: 1, drop: 1.4, r: 0.3, color: '#e8d9b8', intensity: 11, dist: 9 })); return g; }, '#ae9058'],
    ['downlights', 'Downlights', (ctx) => { const g = group('fl'); g.add(recessed(ctx, [[3.5, 1.4], [5.0, 0.4], [6.4, -0.6], [8.1, -0.2]], 1, { intensity: 5 })); return g; }, '#fff0cf'],
    ['rattan', 'Two rattan pendants', (ctx) => { const g = group('fl'); g.add(pendant(ctx, [4.0, 0.9], { fl: 1, drop: 1.3, r: 0.3, color: '#d9c08a', intensity: 11, dist: 8 })); g.add(pendant(ctx, [6.6, -0.5], { fl: 1, drop: 1.3, r: 0.3, color: '#d9c08a', intensity: 11, dist: 8 })); return g; }, '#d9c08a'],
  ]);

  // ===================================================================================================================
  //  UTILITY
  // ===================================================================================================================
  const US = 'Utility';
  // frame: origin at the SE end of the SW curved wall, +x runs NW toward the opening, +z crosses to the NE wall (strip ~1.6 m wide)
  const UF = (ctx) => fr([11.7, 1.21], [9.26, -0.99], [10.8, -0.5]);
  const washer = (kind) => {
    const g = group('washer'); const wh = MAT.plain(kind === 'steel' ? '#9aa0a2' : '#eeeeea', 0.35, kind === 'steel' ? 0.6 : 0); const dk = MAT.plain('#16191b', 0.2);
    const unit = (y) => { g.add(rbox(0.6, 0.85, 0.6, 0.02, wh, [0, y, 0])); const d = cyl(0.19, 0.19, 0.02, dk, [0, 0, 0], 28); d.rotation.x = PI / 2; d.position.set(0, y + 0.42, 0.305); g.add(d); g.add(mesh(new THREE.TorusGeometry(0.2, 0.016, 8, 28), MAT.steel(), [0, y + 0.42, 0.31], 0, false)); g.add(box(0.5, 0.06, 0.02, MAT.plain('#c9cdcd', 0.3), [0, y + 0.74, 0.305])); };
    unit(0); if (kind === 'steel') unit(0.85); return g;
  };
  const laundry = (kind) => (ctx) => {
    const f = UF(ctx), g = group('utility-laundry'); g.add(f.g);
    if (kind === 'side') { put(f.g, washer('white'), 0.55, 0.5, PI / 2); put(f.g, washer('white'), 0.55, 1.18, PI / 2); }
    else put(f.g, washer('steel'), 0.55, 0.85, PI / 2);
    return g;
  };
  layer('furn.utility.laundry', G, US, 'Washer & dryer', [
    ['side', 'White washer + dryer, side by side', laundry('side'), '#eeeeea'],
    ['tower', 'Stacked graphite-steel tower', laundry('tower'), '#9aa0a2'],
  ]);
  const shelving = (kind) => (ctx) => {
    const f = UF(ctx), g = group('utility-shelving'); g.add(f.g);
    if (kind === 'glb') putModel(f.g, 'wooden_display_shelves_01', 1.8, 0.3, 0, { h: 1.6, ry: 0 });
    else if (kind === 'timber') { const s = group('shelf'); for (const x of [-0.5, 0.5]) s.add(box(0.04, 1.8, 0.3, MAT.wood('#8a5a38'), [x, 0, 0])); for (let i = 0; i < 4; i++) s.add(box(1.0, 0.03, 0.3, MAT.wood('#a67c52'), [0, 0.2 + i * 0.45, 0])); for (let i = 0; i < 3; i++) s.add(box(0.12, 0.26, 0.1, MAT.plain(['#2c4a82', '#e8dcc2', '#b56c48'][i], 0.5), [-0.3 + i * 0.28, 0.23, 0])); s.add(rbox(0.4, 0.2, 0.26, 0.04, FAB('#e9e1d0'), [0.2, 0.68, 0])); s.add(rbox(0.4, 0.2, 0.26, 0.04, FAB('#b7ab94'), [-0.2, 1.13, 0])); put(f.g, s, 1.8, 0.3, 0); }
    else { const s = group('cup'); s.add(box(1.0, 1.9, 0.36, MAT.plain('#c4b49a', 0.6), [0, 0, 0])); for (const x of [-0.25, 0.25]) { s.add(box(0.48, 1.85, 0.012, MAT.plain('#b8a88a', 0.6), [x, 0.02, 0.186])); const h = pull(MAT.brass(), 0.14); h.position.set(x + (x < 0 ? 0.18 : -0.18), 1.0, 0.195); s.add(h); } put(f.g, s, 1.8, 0.3, 0); }
    return g;
  };
  layer('furn.utility.shelving', G, US, 'Shelving & storage', [
    ['timber', 'Open timber shelving', shelving('timber'), '#a67c52'],
    ['glb', 'Display shelves', shelving('glb'), '#8a5a38'],
    ['cupboard', 'Sand tall cupboard', shelving('cupboard'), '#c4b49a'],
  ]);
  const sink = (kind) => (ctx) => {
    const f = UF(ctx), g = group('utility-sink'); g.add(f.g); const s = group('sink');
    if (kind === 'steel') { s.add(box(1.0, 0.8, 0.5, MAT.plain('#c4b49a', 0.6), [0, 0, 0])); s.add(box(1.04, 0.03, 0.54, MAT.steel(), [0, 0.8, 0])); s.add(box(0.7, 0.01, 0.38, MAT.plain('#bfc4c6', 0.3, 0.9), [-0.1, 0.835, 0.02])); s.add(cyl(0.012, 0.012, 0.3, MAT.steel(), [0.35, 0.83, -0.18], 8)); s.add(box(0.012, 0.012, 0.16, MAT.steel(), [0.35, 1.12, -0.1])); }
    else { for (const x of [-0.4, 0.4]) for (const z of [-0.2, 0.2]) s.add(cyl(0.025, 0.02, 0.8, MAT.teak(), [x, 0, z], 8)); s.add(box(1.0, 0.06, 0.5, MAT.teak(), [0, 0.76, 0])); s.add(rbox(0.6, 0.22, 0.42, 0.05, MAT.ceramic('#f4f0e6'), [0, 0.78, 0])); s.add(cyl(0.012, 0.012, 0.35, MAT.brass(), [0, 1.0, -0.2], 8)); s.add(box(0.012, 0.012, 0.18, MAT.brass(), [0, 1.34, -0.12])); }
    put(f.g, s, 1.9, 1.2, PI); return g;
  };
  layer('furn.utility.sink', G, US, 'Utility sink', [
    ['steel', 'Steel top on sand cabinet', sink('steel'), '#bfc4c6'],
    ['belfast', 'Ceramic sink on teak stand', sink('belfast'), '#f4f0e6'],
  ]);
  const extras = (kind) => (ctx) => {
    const f = UF(ctx), g = group('utility-extras'); g.add(f.g);
    if (kind === 'ironing') { const ib = group('ib'); ib.add(rbox(0.34, 1.15, 0.035, 0.015, MAT.plain('#d9d1bd', 0.9), [0, 0, 0])); ib.add(box(0.03, 0.4, 0.03, MAT.steel(), [0, 0.0, 0.05])); ib.rotation.x = -0.06; put(f.g, ib, 2.75, 0.2, 0); putModel(f.g, 'wicker_basket_01', 2.8, 1.15, 0, { w: 0.45 }); }
    else { const b = group('bucket'); b.add(cyl(0.13, 0.11, 0.26, MAT.plain('#a9aeb0', 0.4, 0.8), [0, 0, 0], 18)); b.add(cyl(0.01, 0.01, 1.3, MAT.wood('#8a5a38'), [0.05, 0.1, 0.02], 6)); put(f.g, b, 2.8, 0.35, 0); const hmp = group('hamper'); hmp.add(cyl(0.22, 0.2, 0.55, MAT.cane('#c9a56a'), [0, 0, 0], 20)); hmp.add(cyl(0.225, 0.225, 0.04, MAT.wood('#8a5a38'), [0, 0.55, 0], 20)); put(f.g, hmp, 2.8, 1.15, 0); }
    return g;
  };
  layer('decor.utility.extras', G, US, 'Ironing board, baskets & mop bucket', [
    ['ironing', 'Ironing board + wicker baskets', extras('ironing'), '#c9a56a'],
    ['bucket', 'Mop bucket + cane hamper', extras('bucket'), '#a9aeb0'],
  ]);
}
