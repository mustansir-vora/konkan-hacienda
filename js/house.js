// Builds the architectural shell from the traced plan (js/plan-data.js).
import * as THREE from 'three';
import { GF, FF, toWorld, M_PER_PX, ORIGIN } from './plan-data.js';
import { slotMaterial } from './materials.js';

// ---- vertical levels (metres) -------------------------------------------------
export const LV = { ground: 0, f0: 0.45, ceil0: 3.65, slab: 0.25, f1: 3.9, ceil1: 6.9, roof: 7.15, glazeH: 2.7, doorH: 2.1 };
export const floorY = (i) => (i === 0 ? LV.f0 : LV.f1);
export const ceilY = (i) => (i === 0 ? LV.ceil0 : LV.ceil1);
export const WALL_T = 0.23;

const CEIL_ZONE = { hall: 'hall', tv: 'tv', foyer: 'foyer', passage: 'foyer', fpass: 'foyer', kitchen: 'kitchen', hotk: 'kitchen', extpass: 'kitchen', guestbath: 'bath', powder: 'bath', mbath: 'bath', abath: 'bath', utility: 'bath', master: 'bedroom', arya: 'bedroom', arya_wd: 'bedroom' };
const TILED = { guestbath: 2.4, powder: 2.4, mbath: 2.4, abath: 2.4 };

// ---- small geometry kit ---------------------------------------------------------
class Geo {
  constructor(n = 1) { this.b = Array.from({ length: n }, () => ({ p: [], n: [], u: [], i: [] })); }
  tri(k, a, b, c, nrm, ua, ub, uc) {
    const s = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (s.dot(nrm) < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    const B = this.b[k]; const base = B.p.length / 3;
    for (const [v, uv] of [[a, ua], [b, ub], [c, uc]]) { B.p.push(v.x, v.y, v.z); B.n.push(nrm.x, nrm.y, nrm.z); B.u.push(uv[0], uv[1]); }
    B.i.push(base, base + 1, base + 2);
  }
  quad(k, a, b, c, d, nrm, uva, uvb, uvc, uvd) { this.tri(k, a, b, c, nrm, uva, uvb, uvc); this.tri(k, a, c, d, nrm, uva, uvc, uvd); }
  build() {
    const pos = [], nor = [], uv = [], idx = []; const g = geoGroups(this.b, pos, nor, uv, idx);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); g.forEach((x) => geo.addGroup(x[0], x[1], x[2]));
    geo.computeBoundingSphere();
    return geo;
  }
}
function geoGroups(buckets, pos, nor, uv, idx) {
  const groups = []; let vbase = 0;
  buckets.forEach((B, k) => {
    const start = idx.length;
    for (let i = 0; i < B.i.length; i++) idx.push(B.i[i] + vbase);
    pos.push(...B.p); nor.push(...B.n); uv.push(...B.u);
    vbase += B.p.length / 3;
    groups.push([start, B.i.length, k]);
  });
  return groups;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Oriented box along p0->p1 with thickness t, from y0..y1. buckets 0:A face 1:B face 2:other */
function boxPiece(geo, p0, p1, t, y0, y1, u0 = 0, vOff = 0) {
  const dx = p1[0] - p0[0], dz = p1[1] - p0[1]; const L = Math.hypot(dx, dz); if (L < 1e-4) return;
  const d = [dx / L, dz / L], n = [-d[1], d[0]], h = t / 2;
  const A0 = [p0[0] + n[0] * h, p0[1] + n[1] * h], A1 = [p1[0] + n[0] * h, p1[1] + n[1] * h];
  const B0 = [p0[0] - n[0] * h, p0[1] - n[1] * h], B1 = [p1[0] - n[0] * h, p1[1] - n[1] * h];
  const nA = V(n[0], 0, n[1]), nB = V(-n[0], 0, -n[1]), nUp = V(0, 1, 0), nD0 = V(-d[0], 0, -d[1]), nD1 = V(d[0], 0, d[1]);
  const v = (P, y) => V(P[0], y, P[1]);
  geo.quad(0, v(A0, y0), v(A1, y0), v(A1, y1), v(A0, y1), nA, [u0, y0 + vOff], [u0 + L, y0 + vOff], [u0 + L, y1 + vOff], [u0, y1 + vOff]);
  geo.quad(1, v(B1, y0), v(B0, y0), v(B0, y1), v(B1, y1), nB, [u0 + L, y0 + vOff], [u0, y0 + vOff], [u0, y1 + vOff], [u0 + L, y1 + vOff]);
  geo.quad(2, v(A0, y1), v(A1, y1), v(B1, y1), v(B0, y1), nUp, [u0, 0], [u0 + L, 0], [u0 + L, t], [u0, t]);
  geo.quad(2, v(B0, y0), v(A0, y0), v(A0, y1), v(B0, y1), nD0, [0, y0], [t, y0], [t, y1], [0, y1]);
  geo.quad(2, v(A1, y0), v(B1, y0), v(B1, y1), v(A1, y1), nD1, [0, y0], [t, y0], [t, y1], [0, y1]);
  if (y1 - y0 < 0.9) geo.quad(2, v(B0, y0), v(B1, y0), v(A1, y0), v(A0, y0), V(0, -1, 0), [0, 0], [L, 0], [L, t], [0, t]);
}

function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; }
function centroid(p) {
  let a = 0, cx = 0, cz = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; const f = p[i][0] * q[1] - q[0] * p[i][1]; a += f; cx += (p[i][0] + q[0]) * f; cz += (p[i][1] + q[1]) * f; }
  a /= 2; return Math.abs(a) < 1e-6 ? p[0] : [cx / (6 * a), cz / (6 * a)];
}
export function pip(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > pt[1]) !== (zj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function flatPoly(poly, y, up, uvScale = 1) {
  const geo = new Geo(1);
  const contour = poly.map((p) => new THREE.Vector2(p[0], p[1]));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  const nrm = V(0, up ? 1 : -1, 0);
  for (const t of tris) { const [a, b, c] = t.map((i) => poly[i]); geo.tri(0, V(a[0], y, a[1]), V(b[0], y, b[1]), V(c[0], y, c[1]), nrm, [a[0] * uvScale, a[1] * uvScale], [b[0] * uvScale, b[1] * uvScale], [c[0] * uvScale, c[1] * uvScale]); }
  return geo;
}
/** side skirt of a polygon between y0..y1 (outward normals) */
function polySides(poly, y0, y1) {
  const geo = new Geo(1); const area = polyArea(poly); const sgn = area > 0 ? 1 : -1;
  let u = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]; const dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz); if (L < 1e-4) continue;
    const nrm = V(sgn * dz / L, 0, -sgn * dx / L);
    geo.quad(0, V(a[0], y0, a[1]), V(b[0], y0, b[1]), V(b[0], y1, b[1]), V(a[0], y1, a[1]), nrm, [u, y0], [u + L, y0], [u + L, y1], [u, y1]);
    u += L;
  }
  return geo;
}
function offsetPoly(poly, d) { // naive radial offset about centroid (ok for convex-ish)
  const c = centroid(poly); return poly.map((p) => { const dx = p[0] - c[0], dz = p[1] - c[1]; const L = Math.hypot(dx, dz) || 1; return [p[0] + (dx / L) * d, p[1] + (dz / L) * d]; });
}

// ======================================================================================
export function buildHouse(ctx) {
  const { mats } = ctx;                       // mats.slot(key) -> mutable material
  const group = new THREE.Group(); group.name = 'house';
  const colliders = []; const walkables = []; const rooms = {};
  const floorsG = [new THREE.Group(), new THREE.Group()]; floorsG[0].name = 'GF'; floorsG[1].name = 'FF';
  floorsG.forEach((g) => group.add(g));
  const W = (p) => toWorld(p);

  const mesh = (geo, mat, parent, { cast = true, receive = true, name = '' } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.name = name; parent.add(m); return m; };

  // ---- rooms ------------------------------------------------------------------
  const prep = (floor, defs, deck) => defs.map((r) => {
    const poly = r.poly.map(W); const ctr = centroid(poly);
    let best = 0, ang = 0; for (let i = 0; i < poly.length; i++) { const q = poly[(i + 1) % poly.length]; const L = Math.hypot(q[0] - poly[i][0], q[1] - poly[i][1]); if (L > best) { best = L; ang = Math.atan2(q[1] - poly[i][1], q[0] - poly[i][0]); } }
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
    const room = { id: r.id, name: r.name, floor, deck: !!deck, group: r.group || r.id, poly, centroid: ctr, axis: ang, area: Math.abs(polyArea(poly)), bbox: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], y: floorY(floor), tileH: deck ? 0 : TILED[r.group] || 0, zone: deck ? 'deck' : (CEIL_ZONE[r.group] || 'hall') };
    rooms[r.id] = room; return room;
  });
  const gfRooms = prep(0, GF.rooms), ffRooms = prep(1, FF.rooms);
  const gfDecks = prep(0, GF.decks.map((d) => ({ ...d, group: 'deck' })), true), ffDecks = prep(1, FF.decks.map((d) => ({ ...d, group: 'deck' })), true);
  const roomsOf = (fl) => (fl === 0 ? gfRooms : ffRooms);
  const wallMatOf = (r) => mats.slot(`wall.${r.id}`);
  const extMat = mats.slot('ext');
  const roomAt = (fl, pt) => { for (const r of roomsOf(fl)) if (pip(pt, r.poly)) return r; return null; };

  // ---- floors, ceilings, slabs ---------------------------------------------------
  const plinthMat = mats.slot('plinth'); const roofMat = mats.slot('roof');
  // ---- roof eaves: the slabs in the drone photos cantilever past the walls with a thick white fascia -----
  const EAVE = 0.38, FASCIA = 0.26;
  const inAny = (pt, list) => list.some((q) => pip(pt, q.poly));
  const addEaves = (fl, r, rms, dks, top, g) => {
    const poly = r.poly, n = poly.length, sgn = polyArea(poly) > 0 ? 1 : -1;
    const others = [...rms.filter((q) => q !== r), ...dks]; const above = fl === 0 ? [...ffRooms, ...ffDecks] : [];
    const nrm = []; const exp = [];
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n]; const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; const nx = (sgn * dz) / L, nz = (-sgn * dx) / L; nrm.push([nx, nz]);
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const out = [m[0] + nx * 0.3, m[1] + nz * 0.3], inn = [m[0] - nx * 0.25, m[1] - nz * 0.25];
      exp.push(L > 0.4 && !inAny(out, others) && !(fl === 0 && inAny(inn, above)) && !inAny(out, fl === 0 ? ffRooms.concat(ffDecks) : []));
    }
    if (!exp.some(Boolean)) return;
    const vtx = poly.map((p, i) => { const e1 = exp[(i + n - 1) % n], e2 = exp[i]; const n1 = nrm[(i + n - 1) % n], n2 = nrm[i];
      if (e1 && e2) { const k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; const f = EAVE / Math.max(k, 0.5); return [p[0] + (n1[0] + n2[0]) * f, p[1] + (n1[1] + n2[1]) * f]; }
      if (e1) return [p[0] + n1[0] * EAVE, p[1] + n1[1] * EAVE]; if (e2) return [p[0] + n2[0] * EAVE, p[1] + n2[1] * EAVE]; return p; });
    const top2 = new Geo(1), soff = new Geo(1), fas = new Geo(1); const up = V(0, 1, 0), dn = V(0, -1, 0); let u = 0;
    for (let i = 0; i < n; i++) {
      if (!exp[i]) continue; const j = (i + 1) % n; const a = poly[i], b = poly[j], qa = vtx[i], qb = vtx[j]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      top2.quad(0, V(a[0], top, a[1]), V(b[0], top, b[1]), V(qb[0], top, qb[1]), V(qa[0], top, qa[1]), up, [a[0], a[1]], [b[0], b[1]], [qb[0], qb[1]], [qa[0], qa[1]]);
      soff.quad(0, V(a[0], top - FASCIA, a[1]), V(b[0], top - FASCIA, b[1]), V(qb[0], top - FASCIA, qb[1]), V(qa[0], top - FASCIA, qa[1]), dn, [a[0], a[1]], [b[0], b[1]], [qb[0], qb[1]], [qa[0], qa[1]]);
      const o = V(nrm[i][0], 0, nrm[i][1]); fas.quad(0, V(qa[0], top - FASCIA, qa[1]), V(qb[0], top - FASCIA, qb[1]), V(qb[0], top, qb[1]), V(qa[0], top, qa[1]), o, [u, top - FASCIA], [u + L, top - FASCIA], [u + L, top], [u, top]); u += L;
    }
    mesh(top2.build(), roofMat, g, { cast: fl === 0, name: `roof.ov.${r.id}` });
    mesh(fas.build(), extMat, g, { name: `slabedge.ov.${r.id}` });
    mesh(soff.build(), extMat, g, { cast: false, name: `deckceil.ov.${r.id}` });
  };

  [[0, gfRooms, gfDecks], [1, ffRooms, ffDecks]].forEach(([fl, rms, dks]) => {
    const y = floorY(fl), g = floorsG[fl];
    for (const r of rms) {
      mesh(flatPoly(r.poly, y + (fl === 1 ? 0.004 : 0), true, 1).build(), mats.slot(`floor.${r.group}`), g, { cast: false, name: `floor.${r.id}` });
      mesh(flatPoly(r.poly, ceilY(fl), false, 1).build(), mats.slot(`ceil.${CEIL_ZONE[r.group] || 'hall'}`), g, { cast: false, name: `ceil.${r.id}` });
      // slab body (roof / floor structure)
      const top = ceilY(fl) + LV.slab;
      mesh(polySides(offsetPoly(r.poly, 0.0), ceilY(fl), top).build(), plinthMat === null ? extMat : extMat, g, { name: `slabedge.${r.id}` });
      if (fl === 0) { mesh(flatPoly(r.poly, top, true, 1).build(), roofMat, g, { cast: true, name: `roof.${r.id}` }); } else mesh(flatPoly(r.poly, top, true, 1).build(), roofMat, g, { name: `roof.${r.id}` });
      if (fl === 0) mesh(polySides(r.poly, LV.ground - 0.25, y).build(), plinthMat, g, { name: `plinth.${r.id}` });
      walkables.push({ floor: fl, poly: r.poly, y });
      addEaves(fl, r, rms, dks, top, g);
    }
    for (const d of dks) {
      const mat = mats.slot(fl === 0 ? 'deck.gf' : 'deck.ff');
      mesh(flatPoly(d.poly, y + 0.004, true, 1).build(), mat, g, { cast: false, name: `deck.${d.id}` });
      mesh(polySides(d.poly, fl === 0 ? LV.ground - 0.25 : ceilY(0), y).build(), fl === 0 ? plinthMat : extMat, g, { name: `deckedge.${d.id}` });
      if (fl === 1) mesh(flatPoly(d.poly, ceilY(0), false, 1).build(), mats.slot('ceil.deck'), g, { cast: false, name: `deckceil.${d.id}` });
      walkables.push({ floor: fl, poly: d.poly, y });
    }
  });

  // ---- walls ---------------------------------------------------------------------
  const frameMat = mats.slot('frame'), doorMat = mats.slot('door'), railMat = mats.slot('rail'), colMat = mats.slot('col');
  const glassMat = mats.glass;
  const doors = [];            // for layer visibility (doors on/off)
  const wallsByFloor = [[], []];

  const addCollider = (fl, a, b, half) => colliders.push({ fl, x1: a[0], z1: a[1], x2: b[0], z2: b[1], r: half });

  const wallPiece = (fl, g, a, b, t, y0, y1, u0, collide) => {
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.01) return;
    const geo = new Geo(3);
    boxPiece(geo, a, b, t, y0, y1, u0);
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); const n = [-dz / L, dx / L];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const off = t / 2 + 0.22;
    const rA = roomAt(fl, [mid[0] + n[0] * off, mid[1] + n[1] * off]), rB = roomAt(fl, [mid[0] - n[0] * off, mid[1] - n[1] * off]);
    const mA = rA ? wallMatOf(rA) : extMat, mB = rB ? wallMatOf(rB) : extMat;
    const m = mesh(geo.build(), [mA, mB, rA || rB ? mats.slot('wallEdge') : extMat], g, { name: 'wall' });
    if (collide) addCollider(fl, a, b, t / 2);
    // tile cladding on wet-area faces
    const clad = (room, sgn) => {
      if (!room || !room.tileH) return;
      const y1c = Math.min(y1, y0 + room.tileH); if (y1c <= y0 + 0.05) return;
      const gg = new Geo(1); const o = t / 2 + 0.006; const nn = V(n[0] * sgn, 0, n[1] * sgn);
      const p0 = [a[0] + n[0] * sgn * o, a[1] + n[1] * sgn * o], p1 = [b[0] + n[0] * sgn * o, b[1] + n[1] * sgn * o];
      gg.quad(0, V(p0[0], y0, p0[1]), V(p1[0], y0, p1[1]), V(p1[0], y1c, p1[1]), V(p0[0], y1c, p0[1]), nn, [u0, y0], [u0 + L, y0], [u0 + L, y1c], [u0, y1c]);
      mesh(gg.build(), mats.slot(`tile.${room.id}`), g, { cast: false, name: 'tile' });
    };
    clad(rA, 1); clad(rB, -1);
    return m;
  };

  const frameBox = (g, a, b, w, y0, y1, depth = 0.07) => { // thin frame member from a->b (xz) of height range, depth in wall
    const geo = new Geo(1); const dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz); if (L < 1e-3) return;
    const geoB = new Geo(3); boxPiece(geoB, a, b, depth, y0, y1, 0);
    return mesh(geoB.build(), [frameMat, frameMat, frameMat], g, { name: 'frame', cast: true });
  };
  const glassPane = (g, a, b, y0, y1) => {
    const geo = new Geo(1); const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); const n = [-dz / L, dx / L];
    geo.quad(0, V(a[0], y0, a[1]), V(b[0], y0, b[1]), V(b[0], y1, b[1]), V(a[0], y1, a[1]), V(n[0], 0, n[1]), [0, 0], [L, 0], [L, y1 - y0], [0, y1 - y0]);
    const m = new THREE.Mesh(geo.build(), glassMat); m.name = 'glass'; m.renderOrder = 5; g.add(m);
    // double-sided look: mesh side set in material
  };

  const STAIR = { S: [2.055, 4.574], th: (-20 * Math.PI) / 180, L: 3.34 };
  const allOpen = [GF, FF].map((D) => D.walls.filter((x) => x.kind !== 'rail').flatMap((x) => x.open || []));   // an opening cuts whichever wall it really lies on
  const toPx = ([x, z]) => [x / M_PER_PX + ORIGIN[0], z / M_PER_PX + ORIGIN[1]];
  {  // the stair head opens onto the first-floor gallery rail: the rail is cut from ~2 m before the head to just beyond the landing
    const su = [Math.cos(STAIR.th), Math.sin(STAIR.th)]; const head = [STAIR.S[0] + su[0] * STAIR.L, STAIR.S[1] + su[1] * STAIR.L];
    const ra = [3.4, 3.3], rb = [6.6, 2.2]; const rl = Math.hypot(rb[0] - ra[0], rb[1] - ra[1]), rd = [(rb[0] - ra[0]) / rl, (rb[1] - ra[1]) / rl];
    const proj = (q) => Math.max(0.3, Math.min(rl - 0.3, (q[0] - ra[0]) * rd[0] + (q[1] - ra[1]) * rd[1]));
    const t0 = proj([head[0] - su[0] * 2.0, head[1] - su[1] * 2.0]), t1 = proj([head[0] + su[0] * 1.4, head[1] + su[1] * 1.4]);
    allOpen[1].push({ a: toPx([ra[0] + rd[0] * t0, ra[1] + rd[1] * t0]), b: toPx([ra[0] + rd[0] * t1, ra[1] + rd[1] * t1]), type: 'arch' });
  }
  const buildWall = (fl, w) => {
    const g = floorsG[fl]; const y0 = floorY(fl), top = ceilY(fl); const t = w.t || WALL_T;
    wallsByFloor[fl].push(w);
    const pts = w.pts.map(W); let uBase = 0;
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s], b = pts[s + 1]; const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.02) continue;
      const d = [dx / L, dz / L];
      // openings on this segment
      const ops = [];
      for (const o of allOpen[fl]) {
        const oa = W(o.a), ob = W(o.b); const t0 = (oa[0] - a[0]) * d[0] + (oa[1] - a[1]) * d[1]; const t1 = (ob[0] - a[0]) * d[0] + (ob[1] - a[1]) * d[1];
        const lo = Math.min(t0, t1), hi = Math.max(t0, t1);
        const px = (oa[0] + ob[0]) / 2, pz = (oa[1] + ob[1]) / 2; const dist = Math.abs((px - a[0]) * -d[1] + (pz - a[1]) * d[0]);
        if (dist < (o.type === 'door' ? 0.75 : 0.4) && hi > -0.2 && lo < L + 0.2) {
          let l0 = Math.max(0.0, lo), h0 = Math.min(L, hi); const minW = o.type === 'door' ? 0.95 : o.type === 'slider' ? 1.15 : 0;   // traced gaps are approximate: keep real-world clear widths
          if (h0 - l0 < minW) { const c = (l0 + h0) / 2; l0 = Math.max(0, c - minW / 2); h0 = Math.min(L, l0 + minW); l0 = Math.max(0, h0 - minW); }
          ops.push({ lo: l0, hi: h0, type: o.type, rev: t1 < t0 });
        }
      }
      ops.sort((p, q) => p.lo - q.lo);
      const ext0 = s === 0 ? t / 2 : t / 2, ext1 = t / 2; // overlap at joints
      const P = (u) => [a[0] + d[0] * u, a[1] + d[1] * u];
      const segs = []; let cur = -ext0;
      for (const o of ops) { if (o.lo > cur + 0.02) segs.push({ solid: [cur, o.lo] }); segs.push({ op: o }); cur = o.hi; }
      if (L + ext1 > cur + 0.02) segs.push({ solid: [cur, L + ext1] });

      const kind = w.kind;
      for (const sg of segs) {
        if (sg.solid) {
          const [s0, s1] = sg.solid; const pa = P(s0), pb = P(s1);
          if (kind === 'solid') wallPiece(fl, g, pa, pb, t, y0, top, uBase + s0, true);
          else if (kind === 'glass') {
            // glazing system: continuous glass with mullions; solid band above glazeH
            const gh = y0 + LV.glazeH; wallPiece(fl, g, pa, pb, t, gh, top, uBase + s0, false);
            const len = s1 - s0, n = Math.max(1, Math.round(len / 1.25)); const step = len / n;
            const gt = 0.045;
            for (let k = 0; k <= n; k++) { const pk = P(s0 + k * step); frameBox(g, [pk[0] - d[0] * 0.02, pk[1] - d[1] * 0.02], [pk[0] + d[0] * 0.02, pk[1] + d[1] * 0.02], 0.04, y0, gh, 0.08); }
            frameBox(g, pa, pb, 0.04, gh - 0.05, gh, 0.08); frameBox(g, pa, pb, 0.04, y0, y0 + 0.08, 0.08);
            for (let k = 0; k < n; k++) glassPane(g, P(s0 + k * step + 0.02), P(s0 + (k + 1) * step - 0.02), y0 + 0.08, gh - 0.05);
            addCollider(fl, pa, pb, 0.06);
          } else if (kind === 'rail') {
            const len = s1 - s0, n = Math.max(1, Math.round(len / 0.12)); const rh = 1.05;
            frameRail(g, pa, pb, y0, rh); addCollider(fl, pa, pb, 0.05);
          }
        } else {
          const o = sg.op; const pa = P(o.lo), pb = P(o.hi); const wd = o.hi - o.lo;
          if (kind === 'rail') continue;
          if (o.type !== 'window') {   // threshold sill: floors of adjoining rooms stop at the wall faces, so bridge the doorway
            const nn = [-d[1], d[0]], h = t / 2 + 0.2; const cx = (pa[0] + pb[0]) / 2, cz = (pa[1] + pb[1]) / 2;
            walkables.push({ floor: fl, poly: [[pa[0] + nn[0] * h, pa[1] + nn[1] * h], [pb[0] + nn[0] * h, pb[1] + nn[1] * h], [pb[0] - nn[0] * h, pb[1] - nn[1] * h], [pa[0] - nn[0] * h, pa[1] - nn[1] * h]], y: y0 });
            const sill = new THREE.Mesh(new THREE.BoxGeometry(wd, 0.03, 2 * h), plinthMat); sill.position.set(cx, y0 - 0.012 + (fl === 1 ? 0.004 : 0), cz); sill.rotation.y = -Math.atan2(d[1], d[0]); sill.receiveShadow = true; g.add(sill);
          }
          if (o.type === 'door' && kind === 'solid') {
            wallPiece(fl, g, pa, pb, t, y0 + LV.doorH, top, uBase + o.lo, false);
            frameBox(g, pa, [pa[0] + d[0] * 0.05, pa[1] + d[1] * 0.05], 0.05, y0, y0 + LV.doorH, t + 0.05);
            frameBox(g, [pb[0] - d[0] * 0.05, pb[1] - d[1] * 0.05], pb, 0.05, y0, y0 + LV.doorH, t + 0.05);
            frameBox(g, pa, pb, 0.05, y0 + LV.doorH - 0.05, y0 + LV.doorH, t + 0.05);
            // open door leaf (hinged at pa, swung ~100°)
            const leaf = new THREE.Mesh(new THREE.BoxGeometry(wd - 0.06, LV.doorH - 0.06, 0.045), doorMat); leaf.castShadow = true; leaf.receiveShadow = true;
            const pivot = new THREE.Group(); const hinge = P(o.lo + 0.03); pivot.position.set(hinge[0], y0 + (LV.doorH - 0.04) / 2, hinge[1]);
            leaf.position.set((wd - 0.06) / 2, 0, 0.03); pivot.add(leaf); pivot.rotation.y = -Math.atan2(d[1], d[0]) - (o.rev ? 1.75 : -1.75) * 0.9;
            leaf.name = 'doorleaf'; const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8), mats.brass); handle.rotation.z = Math.PI / 2; handle.position.set(wd - 0.2, 0, 0.04); pivot.add(handle);
            pivot.userData.noMerge = true; g.add(pivot); doors.push(pivot);
          } else if (o.type === 'window' && kind === 'solid') {
            const sill = y0 + 0.9, head = y0 + 2.4;
            wallPiece(fl, g, pa, pb, t, y0, sill, uBase + o.lo, true);
            wallPiece(fl, g, pa, pb, t, head, top, uBase + o.lo, false);
            frameBox(g, pa, pb, 0.04, sill, sill + 0.05, t); frameBox(g, pa, pb, 0.04, head - 0.05, head, t);
            frameBox(g, pa, [pa[0] + d[0] * 0.05, pa[1] + d[1] * 0.05], 0.05, sill, head, t); frameBox(g, [pb[0] - d[0] * 0.05, pb[1] - d[1] * 0.05], pb, 0.05, sill, head, t);
            const mid = P((o.lo + o.hi) / 2); frameBox(g, mid, [mid[0] + d[0] * 0.04, mid[1] + d[1] * 0.04], 0.04, sill, head, t);
            glassPane(g, pa, pb, sill + 0.05, head - 0.05); addCollider(fl, pa, pb, t / 2);
          } else { // slider (passable opening in glazing) or generic arch
            const gh = y0 + (kind === 'glass' ? LV.glazeH : LV.doorH + 0.3);
            if (kind === 'solid') wallPiece(fl, g, pa, pb, t, gh, top, uBase + o.lo, false);
            frameBox(g, pa, pb, 0.04, gh - 0.06, gh, 0.1);
            frameBox(g, pa, [pa[0] + d[0] * 0.05, pa[1] + d[1] * 0.05], 0.05, y0, gh, 0.1); frameBox(g, [pb[0] - d[0] * 0.05, pb[1] - d[1] * 0.05], pb, 0.05, y0, gh, 0.1);
            // parked sliding leaf covers one third of the opening, rest is a clear doorway
            const third = Math.max(0, Math.min(wd / 3, wd - 1.0)), lf0 = o.rev ? pb : pa; const dir = o.rev ? -1 : 1;
            const la = [lf0[0] + d[0] * dir * 0.05, lf0[1] + d[1] * dir * 0.05], lb = [lf0[0] + d[0] * dir * third, lf0[1] + d[1] * dir * third];
            if (third > 0.2) { glassPane(g, la, lb, y0 + 0.08, gh - 0.08); frameBox(g, lb, [lb[0] + d[0] * 0.04 * dir, lb[1] + d[1] * 0.04 * dir], 0.05, y0, gh, 0.1); addCollider(fl, la, lb, 0.05); }
          }
        }
      }
      uBase += L;
    }
  };
  const frameRail = (g, a, b, y0, rh) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); const d = [dx / L, dz / L];
    const geo = new Geo(3); boxPiece(geo, a, b, 0.05, y0 + rh - 0.04, y0 + rh, 0); boxPiece(geo, a, b, 0.035, y0 + 0.08, y0 + 0.1, 0);
    const n = Math.max(1, Math.round(L / 0.11));
    for (let k = 0; k <= n; k++) { const u = (L * k) / n; const p = [a[0] + d[0] * u, a[1] + d[1] * u]; boxPiece(geo, [p[0] - d[0] * 0.007, p[1] - d[1] * 0.007], [p[0] + d[0] * 0.007, p[1] + d[1] * 0.007], 0.014, y0 + 0.1, y0 + rh - 0.04, 0); }
    mesh(geo.build(), [railMat, railMat, railMat], g, { name: 'rail' });
  };

  GF.walls.forEach((w) => buildWall(0, w));
  FF.walls.forEach((w) => buildWall(1, w));

  // ---- columns -------------------------------------------------------------------
  const colG = new THREE.BoxGeometry(0.34, 1, 0.34);
  const allSegs = [...GF.walls.map((w) => [0, w]), ...FF.walls.map((w) => [1, w])];
  [[0, GF.columns], [1, FF.columns]].forEach(([fl, cols]) => {
    for (const c of cols) {
      const p = W(c); let ang = 0, bd = 1e9;
      for (const [f, w] of allSegs) { if (f !== fl) continue; const pts = w.pts.map(W); for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; const dx = b[0] - a[0], dz = b[1] - a[1]; const L2 = dx * dx + dz * dz; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)); const q = [a[0] + dx * t, a[1] + dz * t]; const dd = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dd < bd) { bd = dd; ang = Math.atan2(dz, dx); } } }
      const h = ceilY(fl) - floorY(fl); const m = new THREE.Mesh(colG, colMat); m.scale.y = h; m.position.set(p[0], floorY(fl) + h / 2, p[1]); m.rotation.y = -ang; m.castShadow = m.receiveShadow = true; m.name = 'column'; floorsG[fl].add(m);
      colliders.push({ fl, x1: p[0], z1: p[1], x2: p[0], z2: p[1], r: 0.2 });
    }
  });

  // ---- staircase (GF -> FF) ---------------------------------------------------------------
  // Per the plan: a short 4-riser flight (A) from the passage tip, a 3-riser curved winder, then a 13-riser flight (B)
  // along the ARTWORK wall; B tops out at the guest-bath wall where the first-floor landing meets the passage.
  const stair = (() => {
    const base = LV.f0, N = 20, riser = (LV.f1 - base) / N;
    const g = floorsG[0]; const mat = mats.slot('stair'); const pxw = ([x, y]) => W([x, y]);
    const ang = STAIR.th, u = [Math.cos(ang), Math.sin(ang)], n = [-u[1], u[0]];         // u: along flight B (east-north-east), n: to its south side
    const wdt = 1.15, S = STAIR.S, L = STAIR.L, E = [S[0] + u[0] * L, S[1] + u[1] * L];
    const addStep = (polyPx, k, solidFrom = LV.ground) => {   // polyPx: plan-pixel polygon; k: riser index (1..N)
      const poly = polyPx.map(pxw); const y = base + riser * k;
      mesh(flatPoly(poly, y, true, 1).build(), mat, g, { name: 'stair.tread' });
      mesh(polySides(poly, solidFrom, y).build(), mat, g, { name: 'stair.riser' });
      walkables.push({ floor: 0, poly, y, stair: true });
    };
    // intersection helper (plan px): line p + t*d with segment a-b
    const hit = (p0, d, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1]; const den = d[0] * ey - d[1] * ex; const t = ((a[0] - p0[0]) * ey - (a[1] - p0[1]) * ex) / den; return [p0[0] + d[0] * t, p0[1] + d[1] * t]; };
    // ---- flight A: four risers between the big dining/foyer wall (west) and the yellow window wall (east)
    const YA = [1790, 1548], YB = [1818, 1615], dA = [Math.cos(-0.385), Math.sin(-0.385)];
    const Wp = [[1653, 1603], [1663, 1627], [1675, 1648], [1685, 1670]]; const Ep = Wp.map((q) => hit(q, dA, YA, YB));
    for (let i = 0; i < 3; i++) addStep([Wp[i], Ep[i], Ep[i + 1], Wp[i + 1]], i + 1);
    // ---- winder: three wedges fanning from the inner corner, from line 4 round to the first tread of flight B
    const Pv = [1836, 1623], R = 160; const a0 = Math.atan2(Wp[3][1] - Pv[1], Wp[3][0] - Pv[0]), a1 = ang + Math.PI / 2;
    for (let k = 0; k < 3; k++) {
      const t0 = a0 + (a1 - a0) * (k / 3), t1 = a0 + (a1 - a0) * ((k + 1) / 3), tm = (t0 + t1) / 2; const pt = (t, r) => [Pv[0] + Math.cos(t) * r, Pv[1] + Math.sin(t) * r];
      const poly = [Pv, pt(t0, R * 1.02), pt(tm, R * 1.03), pt(t1, R * 1.02)]; if (k === 0) poly.splice(1, 0, Ep[3]);
      addStep(poly, 4 + k);
    }
    // ---- flight B: 13 risers along the north wall
    const t = L / 13; const BA = [1852, 1630]; const up = [u[0], u[1]], np = [n[0], n[1]]; const wpx = wdt / M_PER_PX, tpx = t / M_PER_PX;
    for (let j = 0; j < 13; j++) {
      const p0 = [BA[0] + up[0] * tpx * j, BA[1] + up[1] * tpx * j]; const p1 = [p0[0] + np[0] * wpx, p0[1] + np[1] * wpx];
      const p2 = [p1[0] + up[0] * tpx, p1[1] + up[1] * tpx], p3 = [p0[0] + up[0] * tpx, p0[1] + up[1] * tpx];
      addStep([p0, p1, p2, p3], 7 + j, j > 11 ? base + riser * (7 + j) - 0.25 : LV.ground);
    }
    // ---- balustrade: arc + south edge of flight B (open sides in the plan); flight A is closed by walls on both sides
    {
      const railG = new Geo(3); const pts = []; const nA = 8;
      for (let q = 0; q <= nA; q++) { const tt = a0 + (a1 - a0) * (q / nA); pts.push(pxw([Pv[0] + Math.cos(tt) * R * 1.04, Pv[1] + Math.sin(tt) * R * 1.04])); }
      for (let q = 0; q < pts.length - 1; q++) { const yy = base + riser * (4 + Math.min(2, Math.floor((q / nA) * 3))) ; boxPiece(railG, pts[q], pts[q + 1], 0.045, yy + 0.88, yy + 0.92, 0); boxPiece(railG, pts[q], [pts[q][0] + 0.0001, pts[q][1]], 0.02, yy, yy + 0.9, 0);
        colliders.push({ fl: 0, x1: pts[q][0], z1: pts[q][1], x2: pts[q + 1][0], z2: pts[q + 1][1], r: 0.06, stair: true }); }
      const a = [S[0] + n[0] * wdt / 2, S[1] + n[1] * wdt / 2], b = [E[0] + n[0] * wdt / 2, E[1] + n[1] * wdt / 2];
      const first = pts[pts.length - 1]; for (let k = 0; k < 13; k++) { const t0 = k / 13, t1 = (k + 1) / 13; const p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1]; const yy = base + riser * (7 + k);
        boxPiece(railG, p0, p1, 0.045, yy + 0.86, yy + 0.9, 0); boxPiece(railG, p0, [p0[0] + 0.0001, p0[1]], 0.02, yy, yy + 0.9, 0); }
      mesh(railG.build(), [railMat, railMat, railMat], g, { name: 'stairrail' });
      colliders.push({ fl: 0, x1: pts[pts.length - 1][0], z1: pts[pts.length - 1][1], x2: a[0], z2: a[1], r: 0.06, stair: true });
      colliders.push({ fl: 0, x1: a[0], z1: a[1], x2: b[0], z2: b[1], r: 0.06, stair: true });
      colliders.push({ fl: 1, x1: a[0], z1: a[1], x2: b[0], z2: b[1], r: 0.06, stair: true });   // guards the stairwell edge on the first floor
    }
    // ---- first-floor landing slab at the head of the stair (over the guest-bath roof), meeting the passage
    {
      const l0 = L - 0.2, l1 = L + 0.9; const hw = wdt / 2 + 0.05; const c = (a, b) => [S[0] + u[0] * a + n[0] * b, S[1] + u[1] * a + n[1] * b];
      const poly = [c(l0, -hw), c(l1, -hw), c(l1, hw), c(l0, hw)];
      mesh(flatPoly(poly, LV.f1 + 0.004, true, 1).build(), mats.slot('floor.fpass'), floorsG[1], { cast: false, name: 'floor.landing' });
      mesh(polySides(poly, LV.f1 - 0.25, LV.f1).build(), extMat, floorsG[1], { name: 'slabedge.landing' });
      mesh(flatPoly(poly, LV.f1 - 0.25, false, 1).build(), mats.slot('ceil.deck'), floorsG[1], { cast: false, name: 'deckceil.landing' });
      walkables.push({ floor: 1, poly, y: LV.f1 });
      frameRail(floorsG[1], c(l0, hw), c(l1, hw), LV.f1, 1.05); frameRail(floorsG[1], c(l1, hw), c(l1, -0.05), LV.f1, 1.05); addCollider(1, c(l1, hw), c(l1, -0.05), 0.05);
      addCollider(1, c(l0, hw), c(l1, hw), 0.05);
    }
    return { S, E, u, n, L, wdt };
  })();

  // ---- pool, ground, landscape base ---------------------------------------------
  const poolPoly = GF.pool.map(W);
  const ground = (() => {
    const R = 140; const shape = [[-R, -R], [R, -R], [R, R], [-R, R]];
    const geo = new Geo(1);
    const outer = shape.map((p) => new THREE.Vector2(p[0], p[1])); const hole = poolPoly.map((p) => new THREE.Vector2(p[0], p[1]));
    const tris = THREE.ShapeUtils.triangulateShape(outer, [hole]); const all = [...shape, ...poolPoly];
    for (const t of tris) { const [a, b, c] = t.map((i) => all[i]); geo.tri(0, V(a[0], 0, a[1]), V(b[0], 0, b[1]), V(c[0], 0, c[1]), V(0, 1, 0), [a[0], a[1]], [b[0], b[1]], [c[0], c[1]]); }
    return mesh(geo.build(), mats.slot('ground'), group, { cast: false, name: 'ground' });
  })();
  const pool = new THREE.Group(); pool.name = 'pool'; group.add(pool);
  {
    const depth = 1.4; const geo = polySides(poolPoly, -depth, 0); const inward = new Geo(1);
    // inner walls face inward: flip by building reversed polygon
    mesh(polySides([...poolPoly].reverse(), -depth, 0).build(), mats.slot('poolTile'), pool, { cast: false, name: 'poolwall' });
    mesh(flatPoly(poolPoly, -depth, true, 1).build(), mats.slot('poolTile'), pool, { cast: false, name: 'poolfloor' });
    const water = new THREE.Mesh(flatPoly(poolPoly, -0.12, true, 1).build(), mats.water); water.name = 'water'; water.renderOrder = 4; pool.add(water);
    // coping
    const cop = offsetPoly(poolPoly, 0.35); const ring = new Geo(1);
    for (let i = 0; i < poolPoly.length; i++) { const a = poolPoly[i], b = poolPoly[(i + 1) % poolPoly.length]; const oa = cop[i], ob = cop[(i + 1) % cop.length]; ring.quad(0, V(a[0], 0.02, a[1]), V(b[0], 0.02, b[1]), V(ob[0], 0.02, ob[1]), V(oa[0], 0.02, oa[1]), V(0, 1, 0), [a[0], a[1]], [b[0], b[1]], [ob[0], ob[1]], [oa[0], oa[1]]); }
    mesh(ring.build(), mats.slot('coping'), pool, { cast: false, name: 'coping' });
    for (let i = 0; i < poolPoly.length; i++) { const a = poolPoly[i], b = poolPoly[(i + 1) % poolPoly.length]; colliders.push({ fl: 0, x1: a[0], z1: a[1], x2: b[0], z2: b[1], r: 0.12, pool: true }); }
  }
  walkables.push({ floor: 0, poly: [[-R2(), -R2()], [R2(), -R2()], [R2(), R2()], [-R2(), R2()]], y: LV.ground, ground: true });
  function R2() { return 140; }

  // entrance steps (plinth 0.45 -> ground) in front of the foyer porch
  {
    const porch = rooms['porch'] || gfDecks.find((d) => d.id === 'porch'); if (porch) {
      const mat = mats.slot('plinth'); const c = porch.centroid; const geoB = new THREE.BoxGeometry(1, 1, 1); const g = floorsG[0];
      const e = porch.poly; // use the two outermost points as step run
      const far = e.reduce((best, p) => (p[0] > best[0] ? p : best), e[0]);
      for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(geoB, mat); m.scale.set(1.8 - i * 0.2, 0.15, 3.2 - i * 0.2); m.position.set(far[0] - 0.4 + (i + 1) * 0.0 + 0.45 + i * 0.4, 0.45 - 0.15 * (i + 1) + 0.075 - 0.075, far[1] - 1.0); m.castShadow = m.receiveShadow = true; g.add(m); }
    }
  }

  // ---- spawn & useful lookups ------------------------------------------------------
  const ceilingOf = (fl) => ceilY(fl);
  const info = {
    group, floorsG, rooms, roomList: [...gfRooms, ...ffRooms], decks: [...gfDecks, ...ffDecks], colliders, walkables, doors, stair, pool, ground, poolPoly, walls: wallsByFloor,
    roomAtWorld(fl, x, z) { for (const r of roomsOf(fl)) if (pip([x, z], r.poly)) return r; for (const d of (fl === 0 ? gfDecks : ffDecks)) if (pip([x, z], d.poly)) return d; return null; },
    px: (x, y) => W([x, y]), W, ceilingOf,
    bounds: (() => { let a = [1e9, 1e9, -1e9, -1e9]; for (const r of [...gfRooms, ...ffRooms, ...gfDecks, ...ffDecks]) { a = [Math.min(a[0], r.bbox[0]), Math.min(a[1], r.bbox[1]), Math.max(a[2], r.bbox[2]), Math.max(a[3], r.bbox[3])]; } return a; })(),
  };
  return info;
}
