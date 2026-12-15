// Landscape: procedural mango orchard, compound wall & gate, entrance path, pool paving, shrubs, distant hills.
import * as THREE from 'three';
import { proc, pbr } from './materials.js';
import { registerLayer } from './layers.js';

const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const G = 'Exterior & outdoors', SUB = 'Landscape';

/** box with UVs in metres so tiled PBR textures keep their real scale */
function metricBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]); }
  return g;
}
function offsetConvex(poly, d) { // outward offset of a convex polygon
  const n = poly.length; let area = 0; for (let i = 0; i < n; i++) { const q = poly[(i + 1) % n]; area += poly[i][0] * q[1] - q[0] * poly[i][1]; } const sgn = area > 0 ? 1 : -1;
  const lines = poly.map((p, i) => { const q = poly[(i + 1) % n]; const dx = q[0] - p[0], dz = q[1] - p[1]; const L = Math.hypot(dx, dz); const nx = (sgn * dz) / L, nz = (-sgn * dx) / L; return { p: [p[0] + nx * d, p[1] + nz * d], d: [dx / L, dz / L] }; });
  return poly.map((_, i) => { const a = lines[(i + n - 1) % n], b = lines[i]; const det = a.d[0] * b.d[1] - a.d[1] * b.d[0]; if (Math.abs(det) < 1e-6) return b.p; const t = ((b.p[0] - a.p[0]) * b.d[1] - (b.p[1] - a.p[1]) * b.d[0]) / det; return [a.p[0] + a.d[0] * t, a.p[1] + a.d[1] * t]; });
}


function opaqueLeaf({ hue = 100, seed = 3, density = 160, base = '#4a6a34', rep = 7 } = {}) {
  const src = proc('leaves', { hue, seed, density }).image; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 512, 512); g.globalAlpha = 0.8; g.drawImage(src, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(rep, rep); return t;
}

// ---------------------------------------------------------------------------------------------
// trees
// ---------------------------------------------------------------------------------------------
function noisyBlob() {
  const g = new THREE.IcosahedronGeometry(1, 3); const p = g.attributes.position; const r = rng(7); const v = new THREE.Vector3();
  const seeds = Array.from({ length: 5 }, () => [r() * 6, r() * 6, r() * 6]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let n = 0; seeds.forEach((s, k) => { n += Math.sin(v.x * (2.2 + k) + s[0]) * Math.sin(v.y * (2.6 + k) + s[1]) * Math.sin(v.z * (2.4 + k) + s[2]); }); v.multiplyScalar(1 + n * 0.09); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}

function buildTrees(ctx, { count, seed, near = 0 }) {
  const root = new THREE.Group(); root.name = 'mango-trees'; const r = rng(seed);
  const B = ctx.house.bounds; const pool = ctx.house.poolPoly; const pb = [Math.min(...pool.map((p) => p[0])) - 7, Math.min(...pool.map((p) => p[1])) - 7, Math.max(...pool.map((p) => p[0])) + 7, Math.max(...pool.map((p) => p[1])) + 7];
  const ok = (x, z) => !(x > B[0] - 13 && x < B[2] + 13 && z > B[1] - 12 && z < B[3] + 12) && !(x > pb[0] && x < pb[2] && z > pb[1] && z < pb[3]) && !(x > 14 && Math.abs(z + 2) < 5.5) && Math.abs(x) < 44 && Math.abs(z) < 38;
  const pts = [];
  for (let tries = 0; pts.length < count && tries < 4000; tries++) { const x = (r() * 2 - 1) * 44, z = (r() * 2 - 1) * 38; if (!ok(x, z)) continue; if (pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 10.5)) continue; pts.push([x, z, 0.72 + r() * 0.34, r() * 6.28]); }
  // a few shade trees closer in
  [[-27, 3, 1.0], [-6, 17.5, 0.95], [6, -17, 1.0], [26, 12, 0.9]].slice(0, near).forEach(([x, z, s]) => pts.push([x, z, s, r() * 6.28]));

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.36, 1, 10, 4); trunkGeo.translate(0, 0.5, 0);
  const bark = pbr({ tex: 'dark_wood', size: 1.0, tint: '#7a6a58', rough: 1, normal: 1.6 });
  const trunks = new THREE.InstancedMesh(trunkGeo, bark, pts.length * 4); trunks.castShadow = true; trunks.receiveShadow = true;
  const blobGeo = noisyBlob(); const leafTex = opaqueLeaf();
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, color: 0xb9d092, roughness: 0.95, metalness: 0 });
  const blobs = new THREE.InstancedMesh(blobGeo, leafMat, pts.length * 7); blobs.castShadow = true; blobs.receiveShadow = true;
  const cardGeo = new THREE.PlaneGeometry(1.5, 1.5); const cardTex = proc('leaves', { hue: 96, seed: 9, density: 70 });
  const cardMat = new THREE.MeshStandardMaterial({ map: cardTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, color: 0xb4cc8f });
  const cards = new THREE.InstancedMesh(cardGeo, cardMat, pts.length * 60); cards.receiveShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(); let ti = 0, bi = 0, ci = 0;
  for (const [x, z, sc, rot] of pts) {
    const H = 3.0 * sc; // trunk height to first fork
    p.set(x, 0, z); e.set(0, rot, 0); q.setFromEuler(e); s.set(sc * 1.15, H, sc * 1.15); m.compose(p, q, s); trunks.setMatrixAt(ti++, m);
    const crown = [];
    for (let b = 0; b < 3; b++) { const a = rot + (b / 3) * 6.28 + r() * 0.5, tilt = 0.5 + r() * 0.35, L = H * (0.85 + r() * 0.4); p.set(x, H * 0.82, z); e.set(0, 0, 0); q.setFromEuler(new THREE.Euler(tilt * Math.cos(a), 0, tilt * -Math.sin(a), 'XYZ')); s.set(sc * 0.6, L, sc * 0.6); m.compose(p, q, s); trunks.setMatrixAt(ti++, m); crown.push([x + Math.sin(a) * Math.sin(tilt) * L, H * 0.82 + Math.cos(tilt) * L, z + Math.cos(a) * Math.sin(tilt) * L]); }
    const cx = x, cy = H + 2.9 * sc, cz = z;
    for (let b = 0; b < 7; b++) { const a = (b / 7) * 6.28 + r(), rad = b === 0 ? 0 : (1.9 + r() * 1.5) * sc; const bx = cx + Math.cos(a) * rad, bz = cz + Math.sin(a) * rad, by = cy + (r() - 0.5) * 1.6 * sc - (b === 0 ? 0 : 0.5 * sc); const rs = (2.3 + r() * 1.0) * sc; p.set(bx, by, bz); q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)); s.set(rs * 1.15, rs * 0.78, rs * 1.15); m.compose(p, q, s); blobs.setMatrixAt(bi++, m); }
    for (let c = 0; c < 60; c++) { const a = r() * 6.28, el = Math.acos(1 - r() * 1.5), rad = (3.5 + r() * 1.3) * sc; p.set(cx + Math.sin(el) * Math.cos(a) * rad * 1.05, cy + Math.cos(el) * rad * 0.7 - 0.4 * sc, cz + Math.sin(el) * Math.sin(a) * rad * 1.05); q.setFromEuler(new THREE.Euler(r() * 3.1, r() * 6.2, r() * 3.1)); const k = (0.55 + r() * 0.5) * sc; s.set(k, k, k); m.compose(p, q, s); cards.setMatrixAt(ci++, m); }
  }
  trunks.count = ti; blobs.count = bi; cards.count = ci; [trunks, blobs, cards].forEach((o) => { o.instanceMatrix.needsUpdate = true; o.frustumCulled = false; root.add(o); });
  cards.castShadow = false;
  // a little fruit: mangoes dangling in a few canopies
  const fruitGeo = new THREE.SphereGeometry(0.075, 12, 10); fruitGeo.scale(1, 1.25, 0.9); const fr = new THREE.InstancedMesh(fruitGeo, new THREE.MeshStandardMaterial({ color: 0xd9a21f, roughness: 0.5 }), pts.length * 14);
  let fi = 0; for (const [x, z, sc] of pts) for (let k = 0; k < 14; k++) { const a = r() * 6.28, rad = (2.6 + r() * 1.6) * sc; p.set(x + Math.cos(a) * rad, 3.0 * sc + 2.6 * sc + (r() - 0.6) * 1.6, z + Math.sin(a) * rad); q.identity(); s.setScalar(1); m.compose(p, q, s); fr.setMatrixAt(fi++, m); }
  fr.count = fi; fr.frustumCulled = false; root.add(fr);
  return root;
}

// ---------------------------------------------------------------------------------------------
// compound wall + gate
// ---------------------------------------------------------------------------------------------
function buildWall(kind) {
  const g = new THREE.Group(); g.name = 'compound-wall';
  const mat = kind === 'laterite' ? pbr({ tex: 'red_sandstone_wall', size: 1.8, rough: 1 }) : pbr({ tex: 'white_stucco', size: 2.5, tint: '#d9cdb6', exact: true, rough: 0.95 });
  const cap = pbr({ tex: 'stone_tiles', size: 1.5, tint: '#8d8a82' });
  const X = 48, Z = 42, H = 1.5, T = 0.3, gateZ = -2, gateW = 4.4;
  const add = (w, h, d, x, y, z, mm = mat) => { const o = new THREE.Mesh(metricBox(w, h, d), mm); o.position.set(x, y + h / 2, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  const run = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0); const ang = Math.atan2(z1 - z0, x1 - x0); const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; const a = add(L, H, T, mx, 0, mz); a.rotation.y = -ang; const c = add(L + 0.1, 0.07, T + 0.12, mx, H, mz, cap); c.rotation.y = -ang; };
  run(-X, -Z, X, -Z); run(-X, Z, X, Z); run(-X, -Z, -X, Z);
  run(X, -Z, X, gateZ - gateW / 2); run(X, gateZ + gateW / 2, X, Z);
  for (const [x, z] of [[-X, -Z], [X, -Z], [-X, Z], [X, Z], [X, gateZ - gateW / 2], [X, gateZ + gateW / 2]]) { add(0.55, 2.1, 0.55, x, 0, z); add(0.7, 0.1, 0.7, x, 2.1, z, cap); }
  // iron gate, leaves swung open
  const iron = pbr({ tint: '#1a1c1e', rough: 0.5, metal: 0.8 });
  for (const sd of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(X, 0, gateZ + sd * gateW / 2); piv.rotation.y = sd * 1.25; const lw = gateW / 2 - 0.05;
    for (let i = 0; i <= 12; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.7, 0.025), iron); b.position.set(0, 0.95, -sd * (0.05 + (lw * i) / 12)); b.castShadow = true; piv.add(b); }
    for (const y of [0.15, 0.95, 1.75]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, lw), iron); rail.position.set(0, y, -sd * lw / 2); piv.add(rail); }
    g.add(piv); }
  return g;
}

// ---------------------------------------------------------------------------------------------
// path, pool paving, shrubs, hills
// ---------------------------------------------------------------------------------------------
function buildPath(ctx, kind) {
  const g = new THREE.Group(); g.name = 'path'; const porch = ctx.house.decks.find((d) => d.id === 'porch'); const P = porch ? porch.centroid : [15.5, -2];
  const x0 = P[0] + 1.6, x1 = 48.2; const w = 2.6; const z = P[1] + 0.4;
  const mat = kind === 'gravel' ? pbr({ tex: 'dirt', size: 2, tint: '#c8b79a', rough: 1 }) : pbr({ tex: 'stone_pathway', size: 2.2, tint: '#a29783', rough: 0.9 });
  const geo = new THREE.PlaneGeometry(x1 - x0, w); geo.rotateX(-Math.PI / 2); const u = geo.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (x1 - x0), u.getY(i) * w);
  const m = new THREE.Mesh(geo, mat); m.position.set((x0 + x1) / 2, 0.025, z); m.receiveShadow = true; g.add(m);
  // edge stones
  const edge = pbr({ tex: 'stone_tiles', size: 1.2, tint: '#8a8578' }); for (const sd of [-1, 1]) { const e = new THREE.Mesh(metricBox(x1 - x0, 0.06, 0.18), edge); e.position.set((x0 + x1) / 2, 0.03, z + sd * (w / 2 + 0.09)); e.receiveShadow = true; g.add(e); }
  return g;
}
function buildApron(ctx, kind) {   // bare red laterite forecourt in front of the entrance, as in the drone photos
  const g = new THREE.Group(); g.name = 'forecourt'; const porch = ctx.house.decks.find((d) => d.id === 'porch'); const P = porch ? porch.centroid : [15.5, -2];
  const mat = pbr({ tex: 'red_laterite_soil_stones', size: 3, tint: kind === 'dry' ? '#b5a98f' : '#e2a784', rough: 1 });
  const cx = P[0] + 5.2, cz = P[1] + 0.8, rx = 9.5, rz = 8.2; const pts = [];
  const r = rng(11); for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; const k = 1 + (r() - 0.5) * 0.16; pts.push(new THREE.Vector2(Math.cos(a) * rx * k, Math.sin(a) * rz * k)); }
  const geo = new THREE.ShapeGeometry(new THREE.Shape(pts)); geo.rotateX(-Math.PI / 2); const u = geo.attributes.uv, pp = geo.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, pp.getX(i), pp.getZ(i));
  const m = new THREE.Mesh(geo, mat); m.position.set(cx, 0.012, cz); m.receiveShadow = true; g.add(m);
  return g;
}
// coconut palms: a leaning grove east and south of the house, as seen in the drone photos
function buildPalms(ctx) {
  const root = new THREE.Group(); root.name = 'palms'; const r = rng(31); const B = ctx.house.bounds; const pool = ctx.house.poolPoly;
  const variants = 3; const trunkG = [], crownG = [];
  for (let v = 0; v < variants; v++) {
    const H = 7.5 + v * 1.6, lean = 0.9 + v * 0.35; const seg = 9; const tp = [], ti = [], tn = [];
    const centre = (t) => new THREE.Vector3(lean * t * t * 1.1, H * t, 0.25 * lean * t * t);
    for (let i = 0; i <= seg; i++) { const t = i / seg, c = centre(t), rad = 0.2 - 0.09 * t; for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; tp.push(c.x + Math.cos(a) * rad, c.y, c.z + Math.sin(a) * rad); tn.push(Math.cos(a), 0, Math.sin(a)); } }
    for (let i = 0; i < seg; i++) for (let k = 0; k < 8; k++) { const a = i * 8 + k, b = i * 8 + (k + 1) % 8; ti.push(a, a + 8, b, b, a + 8, b + 8); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(tn, 3)); tg.setIndex(ti); trunkG.push(tg);
    const top = centre(1); const cp = [], cn = [], ci = []; const fronds = 17;
    for (let f = 0; f < fronds; f++) {
      const az = (f / fronds) * Math.PI * 2 + r() * 0.3, len = 3.2 + r() * 0.8, droop = 0.9 + r() * 0.7, rise = 0.5 + r() * 0.8; const dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)); const side = new THREE.Vector3(-dir.z, 0, dir.x); const base = cp.length / 3;
      for (let i = 0; i <= 6; i++) { const t = i / 6; const pos = top.clone().addScaledVector(dir, len * t).add(new THREE.Vector3(0, rise * Math.sin(t * Math.PI * 0.7) * 1.2 - droop * t * t * 1.6 + 0.1, 0)); const w = 0.36 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - 0.25 * t) + 0.03;
        for (const sg of [-1, 1]) { const q = pos.clone().addScaledVector(side, sg * w).add(new THREE.Vector3(0, -w * 0.55, 0)); cp.push(q.x, q.y, q.z); cn.push(0, 1, 0); } }
      for (let i = 0; i < 6; i++) { const a = base + i * 2; ci.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('normal', new THREE.Float32BufferAttribute(cn, 3)); cg.setIndex(ci); crownG.push(cg);
  }
  const bark = new THREE.MeshStandardMaterial({ color: 0x8b7a62, roughness: 1 }); const leaf = new THREE.MeshStandardMaterial({ color: 0x4a6b2c, roughness: 0.85, side: THREE.DoubleSide });
  const pts = []; const inPool = (x, z) => pool.some((p) => Math.hypot(p[0] - x, p[1] - z) < 6);
  for (let tries = 0; pts.length < 46 && tries < 3000; tries++) {
    const east = r() < 0.55; const x = east ? B[2] + 6 + r() * 26 : (r() * 2 - 1) * 42; const z = east ? B[1] - 14 + r() * 34 : B[3] + 8 + r() * 24;
    if (x > B[0] - 12 && x < B[2] + 6 && z > B[1] - 12 && z < B[3] + 8) continue; if (x > 14 && Math.abs(z + 2) < 6.5) continue; if (inPool(x, z)) continue; if (pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3.6)) continue; pts.push([x, z, 0.85 + r() * 0.5, r() * 6.28, Math.floor(r() * variants)]);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  for (let v = 0; v < variants; v++) {
    const mine = pts.filter((t) => t[4] === v); if (!mine.length) continue;
    const tI = new THREE.InstancedMesh(trunkG[v], bark, mine.length), cI = new THREE.InstancedMesh(crownG[v], leaf, mine.length); tI.castShadow = cI.castShadow = true; tI.receiveShadow = true;
    mine.forEach((t, i) => { p.set(t[0], 0, t[1]); e.set(0, t[3], 0); q.setFromEuler(e); sc.setScalar(t[2]); m4.compose(p, q, sc); tI.setMatrixAt(i, m4); cI.setMatrixAt(i, m4); });
    root.add(tI, cI);
  }
  return root;
}
function buildPoolDeck(ctx, kind) {
  const g = new THREE.Group(); g.name = 'pool-paving'; const out = offsetConvex(ctx.house.poolPoly, 2.4); const inn = offsetConvex(ctx.house.poolPoly, 0.34);
  const shape = new THREE.Shape(out.map((p) => new THREE.Vector2(p[0], p[1]))); shape.holes.push(new THREE.Path(inn.map((p) => new THREE.Vector2(p[0], p[1]))));
  const geo = new THREE.ShapeGeometry(shape); geo.rotateX(Math.PI / 2); // (x,y)->(x, 0, y)
  geo.computeBoundingBox(); const pos = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i), pos.getZ(i));
  const mat = kind === 'teak' ? pbr({ tex: 'wood_floor_deck', size: 2, rough: 0.7 }) : kind === 'travertine' ? pbr({ tex: 'marble_tiles', size: 1.6, tint: '#d8ccb4', rough: 0.6 }) : pbr({ tex: 'stone_tiles', size: 3, tint: '#8f9484', rough: 1 });
  const m = new THREE.Mesh(geo, mat); m.position.y = 0.03; m.receiveShadow = true; g.add(m); return g;
}
function buildShrubs(ctx, kind) {
  const g = new THREE.Group(); g.name = 'shrubs'; const r = rng(31); const blob = new THREE.IcosahedronGeometry(1, 2);
  const leaf = new THREE.MeshStandardMaterial({ map: opaqueLeaf({ hue: 112, seed: 5, density: 90, base: '#476a35', rep: 2 }), color: 0xc4dba0, roughness: 0.95 });
  const flowers = [0xd6336c, 0xe8742c, 0xf2f0e6].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  const spots = []; const porch = ctx.house.decks.find((d) => d.id === 'porch'); const pc = porch ? porch.centroid : [15.5, -2]; const z0 = pc[1] + 0.4;
  for (let x = pc[0] + 3.5; x < 44; x += 2.6) for (const sd of [-1, 1]) spots.push([x + r(), z0 + sd * (2.5 + r() * 0.4), 0.7 + r() * 0.3]);   // path border
  const B = ctx.house.bounds; for (let x = B[0] - 2; x < B[2] + 3; x += 3.2) { spots.push([x, B[3] + 1.8 + r(), 0.8 + r() * 0.5]); spots.push([x + 1.4, B[1] - 2.2 - r(), 0.8 + r() * 0.5]); }
  for (let z = -40; z < 40; z += 4.5) { spots.push([-46.5 + r() * 0.6, z, 1.1 + r() * 0.5]); spots.push([46.4 - r() * 0.5, z, 1.0 + r() * 0.4]); }
  for (let x = -46; x < 46; x += 4.5) { spots.push([x, -40.6 + r() * 0.6, 1.1 + r() * 0.4]); spots.push([x, 40.6 - r() * 0.5, 1.1 + r() * 0.4]); }
  const keep = spots.filter(([x, z]) => !(Math.abs(x - 47) < 3.2 && Math.abs(z + 2) < 3.5));
  const im = new THREE.InstancedMesh(blob, leaf, keep.length * 3); im.castShadow = true; im.receiveShadow = true; const fl = flowers.map((mt) => new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mt, keep.length * 4)); const fc = [0, 0, 0];
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); let i = 0;
  for (const [x, z, k] of keep) for (let j = 0; j < 3; j++) { p.set(x + (r() - 0.5) * 0.8, 0.45 * k, z + (r() - 0.5) * 0.8); q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, 0)); s.set(0.7 * k, 0.55 * k, 0.7 * k); m.compose(p, q, s); im.setMatrixAt(i++, m);
    if (kind === 'flowering' && j === 1) { const c = Math.floor(r() * 3); for (let f = 0; f < 3; f++) { p.set(x + (r() - 0.5) * 1.0, 0.55 * k + r() * 0.35, z + (r() - 0.5) * 1.0); s.setScalar(0.09 + r() * 0.05); q.identity(); m.compose(p, q, s); fl[c].setMatrixAt(fc[c]++, m); } } }
  im.count = i; im.frustumCulled = false; g.add(im); fl.forEach((f, idx) => { f.count = fc[idx]; f.frustumCulled = false; if (fc[idx]) g.add(f); });
  return g;
}
function buildHills() {
  const g = new THREE.Group(); g.name = 'hills'; const r = rng(11);
  const mk = (r0, r1, hmax, col, seed, segT = 160, segR = 10) => {
    const geo = new THREE.PlaneGeometry(1, 1, segT, segR); const pos = geo.attributes.position; const colA = new Float32Array(pos.count * 3); const rr = rng(seed); const ph = Array.from({ length: 6 }, () => [rr() * 6.28, 1 + Math.floor(rr() * 5)]);
    const c = new THREE.Color(col); const haze = new THREE.Color(0x9db3c4);
    for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) + 0.5, v = pos.getY(i) + 0.5; const th = u * Math.PI * 2; const rad = r0 + (r1 - r0) * v; let h = 0; ph.forEach(([p0, f], k) => { h += Math.sin(th * (f + k) + p0) / (1 + k * 0.7); }); h = (h * 0.35 + 0.55) * hmax; const edge = Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.5); pos.setXYZ(i, Math.cos(th) * rad, Math.max(0, h) * edge * (v < 0.98 ? 1 : 0.9) + 0.05, Math.sin(th) * rad); const k = Math.min(1, (h / hmax) * 0.5 + 0.2); const cc = c.clone().lerp(haze, 0.08 + 0.3 * (1 - k)); colA[i * 3] = cc.r; colA[i * 3 + 1] = cc.g; colA[i * 3 + 2] = cc.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(colA, 3)); geo.computeVertexNormals();
    const uvA = new Float32Array(pos.count * 2); for (let i = 0; i < pos.count; i++) { uvA[i * 2] = pos.getX(i) / 30; uvA[i * 2 + 1] = pos.getZ(i) / 30; } geo.setAttribute('uv', new THREE.BufferAttribute(uvA, 2));
    const gm = pbr({ tex: 'leafy_grass', size: 30, rough: 1 }); const hm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: gm.map, fog: true }); const mesh = new THREE.Mesh(geo, hm); mesh.receiveShadow = false; mesh.frustumCulled = false; return mesh;
  };
  g.add(mk(95, 175, 11, '#35502a', 5)); g.add(mk(165, 300, 34, '#2f4a27', 6)); g.add(mk(285, 460, 70, '#3a5232', 8, 120, 8));
  return g;
}

// ---------------------------------------------------------------------------------------------
export function registerLandscape() {
  const holder = (build) => (ctx) => build(ctx);
  registerLayer({ id: 'land.trees', group: G, sub: SUB, label: 'Mango orchard', optional: true, default: 'orchard', options: [
    { id: 'orchard', label: 'Mango orchard', swatch: '#4b6b34', build: holder((ctx) => buildTrees(ctx, { count: 26, seed: 21, near: 4 })) },
    { id: 'sparse', label: 'Sparse trees', swatch: '#6f8f55', build: holder((ctx) => buildTrees(ctx, { count: 10, seed: 5, near: 2 })) },
    { id: 'dense', label: 'Dense grove', swatch: '#33502a', build: holder((ctx) => buildTrees(ctx, { count: 42, seed: 44, near: 4 })) },
  ] });
  registerLayer({ id: 'land.wall', group: G, sub: SUB, label: 'Compound wall & gate', optional: true, default: 'laterite', options: [
    { id: 'laterite', label: 'Laterite stone wall', swatch: '#9a5a3a', build: () => buildWall('laterite') },
    { id: 'plaster', label: 'Whitewashed wall', swatch: '#d9cdb6', build: () => buildWall('plaster') },
  ] });
  registerLayer({ id: 'land.path', group: G, sub: SUB, label: 'Entrance path', optional: true, default: 'stone', options: [
    { id: 'stone', label: 'Stone slabs', swatch: '#a29783', build: (ctx) => buildPath(ctx, 'stone') },
    { id: 'gravel', label: 'Gravel drive', swatch: '#c8b79a', build: (ctx) => buildPath(ctx, 'gravel') },
  ] });
  registerLayer({ id: 'land.apron', group: G, sub: SUB, label: 'Entrance forecourt', optional: true, default: 'red', options: [
    { id: 'red', label: 'Red laterite earth', swatch: '#b9694a', build: (ctx) => buildApron(ctx, 'red') },
    { id: 'dry', label: 'Dry packed earth', swatch: '#a89a82', build: (ctx) => buildApron(ctx, 'dry') },
  ] });
  registerLayer({ id: 'land.palms', group: G, sub: SUB, label: 'Coconut palms', optional: true, default: 'grove', options: [
    { id: 'grove', label: 'Coconut grove', swatch: '#5d7f3a', build: (ctx) => buildPalms(ctx) },
  ] });
  registerLayer({ id: 'land.pooldeck', group: G, sub: 'Pool', label: 'Pool surround paving', optional: true, default: 'flag', options: [
    { id: 'flag', label: 'Flagstone', swatch: '#8f9484', build: (ctx) => buildPoolDeck(ctx, 'flag') },
    { id: 'travertine', label: 'Travertine', swatch: '#d8ccb4', build: (ctx) => buildPoolDeck(ctx, 'travertine') },
    { id: 'teak', label: 'Teak decking', swatch: '#8a5a38', build: (ctx) => buildPoolDeck(ctx, 'teak') },
  ] });
  registerLayer({ id: 'land.shrubs', group: G, sub: SUB, label: 'Hedges & shrubs', optional: true, default: 'flowering', options: [
    { id: 'flowering', label: 'Flowering shrubs', swatch: '#d6336c', build: (ctx) => buildShrubs(ctx, 'flowering') },
    { id: 'green', label: 'Green hedges', swatch: '#4b6b34', build: (ctx) => buildShrubs(ctx, 'green') },
  ] });
  registerLayer({ id: 'land.hills', group: G, sub: SUB, label: 'Distant hills', optional: true, default: 'hills', options: [
    { id: 'hills', label: 'Konkan hills', swatch: '#4b6338', build: () => buildHills() },
  ] });
}
