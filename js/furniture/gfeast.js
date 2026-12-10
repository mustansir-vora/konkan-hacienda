// Ground floor EAST – guest sitting / TV room, entrance foyer, powder & guest bathrooms, internal passage / stair gallery, porch and TV-room deck.
// Plan coordinates are pixels of the GF "Option 2" crop (gf_B.png) -> ctx.B(x,y).  Most pieces are authored in a *wall frame*: a Group whose local
// +x runs along a wall and local +z points into the room, so everything is placed in metres relative to the wall it stands against.
import * as THREE from 'three';
import { proc, pbr } from '../materials.js';
import { MAT, F0, C0, box, rbox, cyl, sphere, mesh, group, add, glb, rugMesh, artFrame, pendant, ceilingFan, recessed, fixture, layer, deg, lerp2, toward } from './kit.js';

const INNER = 0.12; // wall centre-line -> finished inner face
const TAU = Math.PI * 2;
const IVORY = '#e9e1d0', OAT = '#cfc2ab', SAGE = '#939781', OLIVE = '#515c40', RUST = '#994c3b', TERRA = '#b56c48', INDIGO = '#253e70', TEAK = '#795038', LATERITE = '#934b3c';
const lerpP = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const fabricMap = (name, args) => new THREE.MeshStandardMaterial({ map: proc(name, args), roughness: 1, side: THREE.DoubleSide });
const dbl = { side: THREE.DoubleSide };

// Tinted fabric whose colour is corrected by the texture's real average colour (kit's `exact` path never fires for textures another material already uploaded).
const avgTex = new Map();
function fab(hex, tex = 'rough_linen', o = {}) {
  const { size = 0.8, ...rest } = o;
  const m = pbr({ tex, size, tint: '#ffffff', rough: 1, tag: hex, ...rest });
  if (!m.userData.tinted) {
    m.userData.tinted = true; const t = new THREE.Color(hex);
    const go = () => {
      const img = m.map && m.map.image; if (!img || !img.width) { setTimeout(go, 150); return; }
      let a = avgTex.get(tex);
      if (!a) { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let r = 0, gg = 0, b = 0; const n = d.length / 4; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } a = new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace); avgTex.set(tex, a); }
      m.color.setRGB(Math.min(t.r / Math.max(a.r, 0.02), 4), Math.min(t.g / Math.max(a.g, 0.02), 4), Math.min(t.b / Math.max(a.b, 0.02), 4)); m.needsUpdate = true;
    };
    go();
  }
  return m;
}
const fabB = (c = '#d8cdb8') => fab(c, 'poly_wool_herringbone', { size: 0.45, normal: 2.2 });
const fabL = (c = '#7a4a2a') => fab(c, 'brown_leather', { rough: 0.5 });


// ------------------------------------------------------------------------------------------------ wall frames
/** Frame along plan wall p0->p1 (crop px) with +z pointing toward `inside` (px). `off` = metres from the wall centre line. */
function wallFrame(ctx, p0, p1, inside, { off = INNER } = {}) {
  let a = ctx.B(...p0), b = ctx.B(...p1); const c = ctx.B(...inside);
  let dx = b[0] - a[0], dz = b[1] - a[1]; let L = Math.hypot(dx, dz); let nx = -dz / L, nz = dx / L;
  if ((c[0] - a[0]) * nx + (c[1] - a[1]) * nz < 0) { [a, b] = [b, a]; dx = -dx; dz = -dz; nx = -nx; nz = -nz; }
  const ux = dx / L, uz = dz / L; const o = [a[0] + nx * off, a[1] + nz * off]; const ang = Math.atan2(dz, dx);
  const g = group('frame', [o[0], F0, o[1]], -ang);
  g.updateMatrixWorld(true);
  const f = {
    g, L, o, u: [ux, uz], n: [nx, nz], ry: -ang,
    at: (px) => { const p = ctx.B(...px); const rx = p[0] - o[0], rz = p[1] - o[1]; return [rx * ux + rz * uz, rx * nx + rz * nz]; },
    w: (u, y, v) => [o[0] + u * ux + v * nx, F0 + y, o[1] + u * uz + v * nz],
    add: (...c) => { add(g, ...c); return g; },
    // local x for a plan point `t` (0..1) along the original p0->p1 segment
    ut: (t) => f.at(lerpP(p0, p1, t))[0],
  };
  return f;
}
const faceLocal = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]);

// ------------------------------------------------------------------------------------------------ small builders
const setGlow = (m) => { m.userData.glow = true; return m; };
const shadeMat = (c = '#efe6d2') => setGlow(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, emissive: 0xffc27a, emissiveIntensity: 0, side: THREE.DoubleSide }));
const glassMat = () => new THREE.MeshStandardMaterial({ color: 0xcfe0dc, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
const mirrorGlass = () => new THREE.MeshStandardMaterial({ color: 0xaebcbc, roughness: 0.1, metalness: 0.92, side: THREE.DoubleSide });
const dark = (r = 0.6) => MAT.plain('#1d1b18', r);

function books(parent, x, y, z, n = 3, ry = 0, cols = ['#7a2f26', '#2f5d62', '#d9c8a0', '#515c40']) {
  const g = group('books', [x, y, z], ry); let h = 0;
  for (let i = 0; i < n; i++) { const t = 0.03 + (i % 3) * 0.008; g.add(box(0.26 - i * 0.02, t, 0.19 - i * 0.012, MAT.plain(cols[i % cols.length], 0.8), [((i * 7) % 3 - 1) * 0.008, h, 0], (i % 2) * 0.1)); h += t; }
  parent.add(g); return g;
}
function lamp(ctx, f, u, v, y, { shade = '#efe6d2', base = '#2f5d62', h = 0.42, sr = 0.17, intensity = 3.2 } = {}) {
  const g = group('table-lamp', [u, y, v]);
  g.add(sphere(0.1, MAT.ceramic(base), [0, 0.12, 0], 1, 1.25, 1)); g.add(cyl(0.025, 0.04, h - 0.2, MAT.ceramic(base), [0, 0.22, 0], 12)); g.add(cyl(0.05, 0.05, 0.02, MAT.brass(), [0, h - 0.2 + 0.2, 0], 12));
  g.add(mesh(new THREE.CylinderGeometry(sr * 0.72, sr, 0.24, 28, 1, true), shadeMat(shade), [0, h + 0.12, 0], 0, false));
  f.g.add(g); fixture(ctx, f.w(u, y + h + 0.1, v), { parent: f.g, local: [u, y + h + 0.1, v], intensity, distance: 5, color: 0xffcf94 });
  return g;
}
function wallLight(ctx, f, u, h, { style = 'cone', intensity = 4, v0 = 0 } = {}) {
  const g = group('wall-light', [u, h, v0]);
  const plate = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.016, 20), MAT.brass(), [0, 0, 0.008], 0, false); plate.rotation.x = Math.PI / 2; g.add(plate);
  g.add(box(0.016, 0.016, 0.15, MAT.brass(), [0, -0.008, 0.08]));
  if (style === 'cone') g.add(mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.17, 24, 1, true), shadeMat('#efe3c8'), [0, 0.06, 0.19], 0, false));
  else g.add(sphere(0.075, setGlow(new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.2, emissive: 0xffc27a, emissiveIntensity: 0 })), [0, 0, 0.19]));
  f.g.add(g); fixture(ctx, f.w(u, h, v0 + 0.19), { parent: f.g, local: [u, h, v0 + 0.19], intensity, distance: 5, color: 0xffcf94 });
  return g;
}
function pictureLight(ctx, f, u, h, { intensity = 3 } = {}) { // slim brass picture light
  const g = group('picture-light', [u, h, 0]);
  g.add(rbox(0.46, 0.035, 0.06, 0.015, MAT.brass(), [0, 0, 0.05])); g.add(box(0.02, 0.02, 0.1, MAT.brass(), [0, -0.01, 0.02]));
  f.g.add(g); fixture(ctx, f.w(u, h - 0.1, 0.18), { parent: f.g, local: [u, h - 0.1, 0.18], intensity, distance: 4, color: 0xffcf94 });
  return g;
}
function curtain(w, h, mat, folds = 7, amp = 0.05) {
  const geo = new THREE.PlaneGeometry(w, h, Math.max(12, folds * 10), 1); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, amp * Math.sin((p.getX(i) / w + 0.5) * folds * TAU));
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.position.y = h / 2; m.castShadow = false; m.receiveShadow = true; return m;
}
function rod(len, parent, x, y, z) { const g = group('rod', [x, y, z]); const r = mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 10), MAT.brass(), [0, 0, 0], 0, false); r.rotation.z = Math.PI / 2; g.add(r); for (const s of [-1, 1]) g.add(sphere(0.026, MAT.brass(), [s * len / 2, 0, 0])); parent.add(g); }

// --- curved-wall helpers (foyer) ---------------------------------------------------------------------
function polyOff(ctx, px, inside, d) {
  const P = px.map((p) => ctx.B(...p)), c = ctx.B(...inside); const segN = [];
  for (let i = 0; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], L = Math.hypot(dx, dz); let n = [-dz / L, dx / L]; const m = [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2]; if ((c[0] - m[0]) * n[0] + (c[1] - m[1]) * n[1] < 0) n = [-n[0], -n[1]]; segN.push({ n, L, t: [dx / L, dz / L] }); }
  const pts = P.map((p, i) => { const a = segN[Math.max(0, i - 1)].n, b = segN[Math.min(segN.length - 1, i)].n; let nx = a[0] + b[0], nz = a[1] + b[1]; const l = Math.hypot(nx, nz); nx /= l; nz /= l; const k = d / Math.max(0.6, nx * b[0] + nz * b[1]); return [p[0] + nx * k, p[1] + nz * k]; });
  return { pts, segN };
}
const polyLen = (pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
function polyAt(po, s) {
  const pts = po.pts; let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) { const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], L = Math.hypot(dx, dz); if (s <= acc + L || i === pts.length - 2) { const t = Math.min(1, Math.max(0, (s - acc) / L)); return { p: [pts[i][0] + dx * t, pts[i][1] + dz * t], t: po.segN[i].t, n: po.segN[i].n, yaw: Math.atan2(po.segN[i].n[0], po.segN[i].n[1]) }; } acc += L; }
}
function slab(ptsA, ptsB, h, mat, y = 0, bevel = 0.012) {
  const s = new THREE.Shape(); ptsA.forEach((p, i) => (i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1]))); for (let i = ptsB.length - 1; i >= 0; i--) s.lineTo(ptsB[i][0], -ptsB[i][1]);
  const geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(h - 2 * bevel, 0.005), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 1 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, bevel, 0);
  const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; return m;
}
function ribbon(pts, y0, y1, mat, uvScale = 1) {
  const pos = [], uv = [], idx = []; let acc = 0;
  pts.forEach((p, i) => { if (i) acc += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); pos.push(p[0], y0, p[1], p[0], y1, p[1]); uv.push(acc / uvScale, y0 / uvScale, acc / uvScale, y1 / uvScale); if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = false; m.receiveShadow = true; return m;
}
function archShape(kind, w, h) {
  const s = new THREE.Shape();
  if (kind === 'round') { s.absarc(0, h / 2, w / 2, 0, TAU, false); return s; }
  if (kind === 'arch') { s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0); return s; }
  if (kind === 'pill') { const r = w / 2; s.moveTo(-r, r); s.absarc(0, r, r, Math.PI, TAU, false); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, r); return s; }
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0); return s;
}
/** Framed mirror facing +z, bottom-centre at origin. */
function mirrorMesh(kind, w, h, frameMat, { border = 0.04, depth = 0.045 } = {}) {
  const g = group('mirror'); const sh = archShape(kind, w, h);
  const fg = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 24 });
  g.add(mesh(fg, frameMat, [0, 0, 0], 0, false));
  const gg = new THREE.ShapeGeometry(sh, 24); gg.translate(0, -h / 2, 0); gg.scale((w - border * 2) / w, (h - border * 2) / h, 1); gg.translate(0, h / 2, 0);
  const gl = mesh(gg, mirrorGlass(), [0, 0, depth + 0.011], 0, false); g.add(gl);
  return g;
}
function urn(h = 0.85, r = 0.3, col = '#b0603f') {
  const pts = [[0.0, 0], [0.55, 0], [0.62, 0.04], [0.88, 0.25], [1.0, 0.45], [0.9, 0.7], [0.6, 0.86], [0.42, 0.93], [0.5, 0.97], [0.52, 1.0], [0.4, 1.0], [0.36, 0.95]].map(([x, y]) => new THREE.Vector2(x * r, y * h));
  return mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshStandardMaterial({ color: col, roughness: 0.75, side: THREE.DoubleSide }), [0, 0, 0]);
}
function branches(n = 9, h = 1.0, spread = 0.35, seed = 3, leaf = '#5f7a3c', bloom = null) {
  const g = group('branches'); let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const lm = new THREE.MeshStandardMaterial({ color: leaf, roughness: 0.7 }), sm = MAT.plain('#4a3a24', 0.8), bm = bloom ? new THREE.MeshStandardMaterial({ color: bloom, roughness: 0.6 }) : null;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, tilt = 0.15 + r() * 0.4, len = h * (0.7 + r() * 0.5); const st = mesh(new THREE.CylinderGeometry(0.006, 0.01, len, 5), sm, [Math.cos(a) * Math.sin(tilt) * len / 2, len / 2, Math.sin(a) * Math.sin(tilt) * len / 2], 0, false);
    st.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt); g.add(st);
    for (let k = 0; k < 11; k++) { const t = 0.3 + k * 0.065; const isB = bm && k % 2 === 1; const lf = sphere(isB ? 0.026 : 0.034, isB ? bm : lm, [Math.cos(a) * Math.sin(tilt) * len * t + (r() - 0.5) * 0.1, len * t * Math.cos(tilt), Math.sin(a) * Math.sin(tilt) * len * t + (r() - 0.5) * 0.1], isB ? 1 : 1.7, isB ? 1 : 0.22, isB ? 1 : 0.7); lf.rotation.set((r() - 0.5) * 1.2, r() * 6, (r() - 0.5) * 1.2); lf.castShadow = false; g.add(lf); }
  }
  return g;
}
const pillow = (c, w = 0.44, hgt = 0.4, tex) => rbox(w, hgt, 0.13, 0.06, tex ? new THREE.MeshStandardMaterial({ map: proc('blockprint', tex), roughness: 1 }) : fab(c), [0, 0, 0]);
function plantAt(name, parentGroup, [x, z], h, y = 0, ry = 0, tint) { parentGroup.add(glb(name, { pos: [x, z], y, h, ry, tint })); }
function toilet(kind = 'close') {
  const g = group('wc'); const ce = MAT.ceramic('#f3efe6');
  if (kind === 'close') { g.add(rbox(0.38, 0.4, 0.2, 0.04, ce, [0, 0.4, -0.3])); g.add(rbox(0.4, 0.04, 0.22, 0.02, ce, [0, 0.8, -0.3])); g.add(cyl(0.018, 0.018, 0.03, MAT.brass(), [0.0, 0.84, -0.3], 10)); }
  else g.add(rbox(0.4, 0.95, 0.12, 0.02, MAT.plain('#d6cdb8', 0.6), [0, 0.0, -0.4]));
  if (kind === 'close') { g.add(rbox(0.36, 0.38, 0.5, 0.12, ce, [0, 0.0, -0.1])); }
  const bowl = sphere(0.2, ce, [0, 0.27, 0.0], 1.0, 0.8, 1.45); g.add(bowl);
  g.add(rbox(0.38, 0.02, 0.52, 0.02, ce, [0, 0.42, 0.0])); // rim/seat
  g.add(rbox(0.34, 0.025, 0.46, 0.02, MAT.plain('#efe9dc', 0.4), [0, 0.445, 0.02]));
  if (kind === 'wall') { g.add(rbox(0.12, 0.016, 0.08, 0.006, MAT.brass(), [0, 0.95, -0.32])); g.children[0].position.y = 0.0; }
  return g;
}

// =================================================================================================================
export function registerGfEast() {
  const G = 'Furniture & decor';
  const S = { tv: 'Guest sitting / TV room', foyer: 'Entrance & foyer', powder: 'Powder bathroom', gb: 'Guest bathroom', pas: 'Internal passage & stair hall', porch: 'Entrance porch', deck: 'TV-room deck' };

  // ================================================================================================ TV ROOM
  const frNE = (c) => wallFrame(c, [748, 207], [1005, 545], [720, 470]);
  const frSW = (c) => wallFrame(c, [380, 495], [550, 700], [720, 470]);
  const frNW = (c) => wallFrame(c, [430, 455], [748, 207], [720, 470], { off: 0.06 });
  const SOFA = { x0: 0.8, z0: 0.06, L: 2.7, D: 0.92, chL: 1.0, chW: 0.95 };
  const TVCEN = lerp2([380, 495], [550, 700], 0.615); // TV centre on the SW wall (px)

  function lSofa(o, mat, { chaise = true, wood = '#5a3a24' } = {}) {
    const { x0, z0, L, D } = o; const g = group('sofa'); const wd = MAT.wood(wood);
    const legH = 0.11, baseH = 0.2, armW = 0.17, yS = legH + baseH;
    g.add(rbox(L, baseH, D, 0.05, mat, [x0 + L / 2, legH, z0 + D / 2]));
    g.add(rbox(L, 0.54, 0.2, 0.08, mat, [x0 + L / 2, yS, z0 + 0.1]));
    g.add(rbox(armW, 0.46, D, 0.07, mat, [x0 + L - armW / 2, yS - 0.02, z0 + D / 2]));
    const chL = chaise ? o.chL : 0;
    g.add(rbox(armW, 0.46, D + chL, 0.07, mat, [x0 + armW / 2, yS - 0.02, z0 + (D + chL) / 2]));
    for (const cx of [x0 + 0.12, x0 + L - 0.12]) for (const cz of [z0 + 0.12, z0 + D - 0.12]) g.add(cyl(0.026, 0.018, legH, wd, [cx, 0, cz], 10));
    const inner = L - armW * 2, n = Math.max(2, Math.round(inner / 0.88)), cw = inner / n;
    for (let i = 0; i < n; i++) {
      const cx = x0 + armW + cw * (i + 0.5);
      g.add(rbox(cw - 0.012, 0.14, D - 0.2, 0.06, mat, [cx, yS, z0 + 0.2 + (D - 0.2) / 2]));
      const bk = rbox(cw - 0.05, 0.36, 0.17, 0.07, mat, [cx, yS + 0.13, z0 + 0.3]); bk.rotation.x = -0.16; g.add(bk);
    }
    if (chaise) {
      const cwid = o.chW - armW; g.add(rbox(o.chW, baseH, chL, 0.05, mat, [x0 + o.chW / 2, legH, z0 + D + chL / 2]));
      g.add(rbox(cwid - 0.012, 0.14, chL - 0.02, 0.06, mat, [x0 + armW + cwid / 2, yS, z0 + D + chL / 2]));
      for (const cx of [x0 + 0.12, x0 + o.chW - 0.12]) g.add(cyl(0.026, 0.018, legH, wd, [cx, 0, z0 + D + chL - 0.1], 10));
    }
    return g;
  }
  const sofaOpt = (mkMat, o = {}) => (ctx) => { const root = group('tv-sofa'); const f = frNE(ctx); root.add(f.g); f.add(lSofa(SOFA, mkMat(), o)); return root; };
  layer('furn.tv.sofa', G, S.tv, 'Compact sofa', [
    ['oat', 'Oat linen L-sofa', sofaOpt(() => fab(OAT, 'rough_linen')), OAT],
    ['sage', 'Dusty-sage linen L-sofa', sofaOpt(() => fab('#a4a58d', 'rough_linen')), '#a4a58d'],
    ['olive', 'Olive bouclé sectional', sofaOpt(() => fabB('#6f7552')), '#6f7552'],
    ['straight', 'Straight 3-seater (ivory)', sofaOpt(() => fab('#e4dccb', 'rough_linen'), { chaise: false }), '#e4dccb'],
  ]);

  function caneChair(wood, cushion, cane = '#c9a56a') {
    const g = group('cane-chair'); const wd = MAT.wood(wood), cn = MAT.cane(cane), cu = fab(cushion, 'rough_linen');
    for (const x of [-0.29, 0.29]) { for (const z of [-0.26, 0.28]) g.add(cyl(0.022, 0.016, 0.4, wd, [x, 0, z], 10)); g.add(box(0.04, 0.035, 0.62, wd, [x, 0.6, 0.02])); g.add(cyl(0.017, 0.017, 0.2, wd, [x, 0.4, 0.27], 8)); g.add(box(0.012, 0.14, 0.5, cn, [x, 0.43, 0.02])); }
    g.add(rbox(0.6, 0.05, 0.58, 0.02, wd, [0, 0.38, 0.0])); g.add(rbox(0.54, 0.11, 0.5, 0.05, cu, [0, 0.43, 0.02]));
    const bk = group('back', [0, 0.44, -0.28]); bk.rotation.x = -0.26; bk.add(box(0.6, 0.04, 0.04, wd, [0, 0.56, 0])); bk.add(box(0.6, 0.04, 0.04, wd, [0, 0.12, 0])); bk.add(box(0.04, 0.58, 0.04, wd, [-0.28, 0.0, 0])); bk.add(box(0.04, 0.58, 0.04, wd, [0.28, 0.0, 0])); bk.add(box(0.52, 0.42, 0.012, cn, [0, 0.16, 0])); bk.add(rbox(0.46, 0.3, 0.07, 0.04, cu, [0, 0.3, 0.06]));
    g.add(bk); return g;
  }
  const chairPlace = (ctx, mk) => { const root = group('tv-chairs'); const f = frNE(ctx); root.add(f.g); const tgt = [2.6, 2.5]; for (const p of [[0.75, 3.15], [4.2, 3.2]]) { const c = mk(); c.position.set(p[0], 0, p[1]); c.rotation.y = faceLocal(p, tgt); f.add(c); } return root; };
  const chairGlb = (name, h, tint) => (ctx) => chairPlace(ctx, () => glb(name, { pos: [0, 0], y: 0, h, tint }));
  layer('furn.tv.chairs', G, S.tv, 'Lounge chairs (×2)', [
    ['cane_teak', 'Cane & teak, olive cushion', (ctx) => chairPlace(ctx, () => caneChair('#6a4228', OLIVE)), '#c9a56a'],
    ['cane_dark', 'Cane & dark wood, rust cushion', (ctx) => chairPlace(ctx, () => caneChair('#2e2018', '#a85a3c', '#d2b27a')), '#2e2018'],
    ['armchair', 'Classic upholstered armchair', chairGlb('ArmChair_01', 0.92, '#cfc6b0'), '#cfc6b0'],
    ['green', 'Green wood-frame chair', chairGlb('GreenChair_01', 0.9), '#515c40'],
  ]);

  const pebble = (w, d, h, mat, topMat) => { const g = group('pebble'); g.add(rbox(w, h - 0.04, d, Math.min(w, d) * 0.3, mat, [0, 0, 0])); g.add(rbox(w + 0.02, 0.04, d + 0.02, 0.04, topMat || mat, [0, h - 0.04, 0])); return g; };
  const tableAt = (f, g, p, ry = 0) => { g.position.set(p[0], 0, p[1]); g.rotation.y = ry; f.add(g); };
  layer('furn.tv.tables', G, S.tv, 'Coffee & nesting tables', [
    ['teak', 'Teak pebble nesting tables', (ctx) => { const root = group('tv-tables'); const f = frNE(ctx); root.add(f.g); const w = MAT.teak(); tableAt(f, pebble(0.95, 0.75, 0.44, w), [2.55, 2.55], 0.1); tableAt(f, pebble(0.55, 0.5, 0.36, MAT.darkwood()), [3.2, 3.2], -0.2); return root; }, '#795038'],
    ['stone', 'Travertine & brass nesting', (ctx) => { const root = group('tv-tables'); const f = frNE(ctx); root.add(f.g); const st = MAT.stone('marble_01', '#d9cdb4'); const mk = (w, d, h) => { const g = group('t'); g.add(rbox(w, 0.05, d, 0.02, st, [0, h - 0.05, 0])); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.012, 0.012, h - 0.05, MAT.brass(), [sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05)], 8)); return g; }; tableAt(f, mk(1.0, 0.7, 0.44), [2.55, 2.55]); tableAt(f, mk(0.5, 0.5, 0.35), [3.25, 3.15]); return root; }, '#d9cdb4'],
    ['pouf', 'Round teak table + woven pouf', (ctx) => { const root = group('tv-tables'); const f = frNE(ctx); root.add(f.g); f.add(glb('coffee_table_round_01', { pos: [2.55, 2.5], y: 0, w: 1.0 })); const pf = group('pouf', [3.4, 0, 3.3]); pf.add(cyl(0.34, 0.3, 0.1, MAT.plain('#c9a56a', 1), [0, 0.0, 0], 32)); pf.add(rbox(0.66, 0.3, 0.66, 0.22, new THREE.MeshStandardMaterial({ map: proc('jute', { color: '#b79a68' }), roughness: 1 }), [0, 0.06, 0])); f.add(pf); return root; }, '#b79a68'],
    ['leather', 'Leather ottoman + low table', (ctx) => { const root = group('tv-tables'); const f = frNE(ctx); root.add(f.g); const o = rbox(1.0, 0.42, 0.8, 0.14, fabL('#a8642c'), [2.55, 0.0, 2.6]); f.add(o); f.add(rbox(0.7, 0.04, 0.5, 0.02, MAT.wood('#4a3324'), [2.55, 0.42, 2.6])); f.add(glb('small_wooden_table_01', { pos: [3.45, 3.35], y: 0, h: 0.42 })); return root; }, '#a8642c'],
  ]);

  layer('furn.tv.side', G, S.tv, 'Side table & lamp', [
    ['drum', 'Teak drum table, pleated lamp', (ctx) => { const root = group('tv-side'); const f = frNE(ctx); root.add(f.g); f.add(cyl(0.26, 0.24, 0.52, MAT.teak(), [3.95, 0, 0.78])); f.add(cyl(0.28, 0.28, 0.03, MAT.darkwood(), [3.95, 0.52, 0.78])); lamp(ctx, f, 3.95, 0.78, 0.55, { base: '#2f5d62' }); return root; }, '#795038'],
    ['brass', 'Brass tripod table, ivory lamp', (ctx) => { const root = group('tv-side'); const f = frNE(ctx); root.add(f.g); const g = group('s', [3.95, 0, 0.78]); g.add(cyl(0.27, 0.27, 0.03, MAT.brass(), [0, 0.5, 0], 32)); for (let i = 0; i < 3; i++) { const l = cyl(0.012, 0.012, 0.55, MAT.brass(), [Math.cos(i * 2.094) * 0.16, 0, Math.sin(i * 2.094) * 0.16], 8); l.rotation.set(Math.sin(i * 2.094) * 0.1, 0, -Math.cos(i * 2.094) * 0.1); g.add(l); } f.add(g); lamp(ctx, f, 3.95, 0.78, 0.53, { base: '#e9e1d0', shade: '#e4d8c0' }); return root; }, '#ae9058'],
    ['cane', 'Cane drum table + oil lamp', (ctx) => { const root = group('tv-side'); const f = frNE(ctx); root.add(f.g); const d = cyl(0.25, 0.25, 0.5, MAT.cane(), [3.95, 0, 0.78]); f.add(d); f.add(cyl(0.27, 0.27, 0.035, MAT.wood('#6a4228'), [3.95, 0.5, 0.78])); f.add(glb('vintage_oil_lamp', { pos: [3.95, 0.78], y: 0.535, h: 0.32 })); fixture(ctx, f.w(3.95, 0.8, 0.78), { parent: f.g, local: [3.95, 0.8, 0.78], intensity: 2.2, distance: 4, color: 0xffb870 }); return root; }, '#c9a56a'],
  ]);

  // ---- TV console + TV on SW wall (joinery.tv = dusty sage)
  const tvScreen = (w = 1.12) => { const h = w * 0.5625; const g = group('tv'); g.add(rbox(w, h, 0.04, 0.008, MAT.plain('#0c0d0e', 0.4), [0, 0, 0])); g.add(box(w - 0.03, h - 0.03, 0.004, new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.08, metalness: 0.3 }), [0, 0.015, 0.021])); return g; };
  const consoleSW = (kind) => (ctx) => {
    const root = group('tv-console'); const f = frSW(ctx); root.add(f.g); const cx = f.at(TVCEN)[0]; const j = ctx.mats.slot('joinery.tv'); const L = 1.7, D = 0.42; const g = group('c', [cx, 0, D / 2 + 0.07]);
    if (kind === 'sage') {
      g.add(box(L - 0.04, 0.3, D - 0.06, dark(0.8), [0, 0.0, 0])); g.add(box(L, 0.4, D, j, [0, 0.14, 0]));
      for (let i = 0; i < 3; i++) { const x = (i - 1) * (L / 3); g.add(box(L / 3 - 0.012, 0.36, 0.02, j, [x, 0.16, D / 2 + 0.002])); g.add(box(L / 3 - 0.09, 0.28, 0.006, MAT.cane(), [x, 0.2, D / 2 + 0.014])); g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 8), MAT.brass(), [x + (i % 2 ? -1 : 1) * 0.1, 0.34, D / 2 + 0.03], 0, false)); }
      g.add(box(L + 0.04, 0.03, D + 0.03, MAT.teak(), [0, 0.54, 0]));
      for (const sx of [-1, 1]) g.add(cyl(0.02, 0.014, 0.14, MAT.wood('#4a3324'), [sx * (L / 2 - 0.1), 0, 0], 8));
    } else if (kind === 'teak') {
      g.add(box(L, 0.44, D, MAT.walnut(), [0, 0.12, 0])); for (let i = 0; i < 16; i++) g.add(box(0.034, 0.4, 0.02, MAT.teak(), [-L / 2 + 0.07 + i * (L - 0.14) / 15, 0.14, D / 2 + 0.01]));
      g.add(box(0.5, 0.32, 0.01, dark(), [-0.5, 0.2, D / 2 + 0.002])); g.add(box(L + 0.02, 0.03, D + 0.02, MAT.walnut(), [0, 0.56, 0]));
      for (const sx of [-1, 1]) g.add(box(0.04, 0.12, D - 0.06, dark(), [sx * (L / 2 - 0.1), 0, 0]));
    } else { // floating sage unit + shelves
      g.add(box(L, 0.36, D, j, [0, 0.3, 0])); g.add(box(L - 0.04, 0.3, 0.004, dark(), [0, 0.33, D / 2 + 0.002])); g.add(box(0.6, 0.3, 0.012, j, [-0.55, 0.33, D / 2 + 0.003])); g.add(box(0.6, 0.3, 0.012, j, [0.05, 0.33, D / 2 + 0.003]));
      for (const sx of [0.4]) g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 8), MAT.brass(), [sx - 0.1, 0.5, D / 2 + 0.03], 0, false));
      g.add(box(L + 0.04, 0.03, D + 0.02, MAT.teak(), [0, 0.66, 0]));
      for (const y of [1.62, 1.95]) { g.add(box(0.56, 0.03, 0.22, MAT.teak(), [L / 2 + 0.52 + 0.04, y - 0.02, -D / 2 + 0.11])); }
      books(g, L / 2 + 0.52, 1.64, -D / 2 + 0.11, 3); g.add(glb('ceramic_vase_03', { pos: [L / 2 + 0.7, -D / 2 + 0.11], y: 1.97, h: 0.22 }));
    }
    f.add(g);
    const tv = tvScreen(kind === 'teak' ? 1.2 : 1.12); const ty = kind === 'sage' ? 1.3 : kind === 'teak' ? 1.32 : 1.32; tv.position.set(cx, ty, 0.1); tv.rotation.y = 0; f.add(tv);
    // soundbar
    if (kind !== 'teak') f.add(rbox(0.8, 0.06, 0.1, 0.02, dark(), [cx, kind === 'sage' ? 0.57 : 0.69, 0.18]));
    return root;
  };
  layer('furn.tv.console', G, S.tv, 'TV console & TV', [
    ['sage', 'Dusty-sage cane-door console', consoleSW('sage'), '#a4a58d'],
    ['teak', 'Teak slatted media unit', consoleSW('teak'), '#795038'],
    ['floating', 'Floating sage unit + shelf', consoleSW('floating'), '#939781'],
  ]);

  const artU = (f) => f.at(TVCEN)[0] - 0.8;
  layer('decor.tv.art', G, S.tv, 'Art on the TV wall', [
    ['botanical', 'Pair of botanicals', (ctx) => { const root = group('tv-art'); const f = frSW(ctx); root.add(f.g); for (const y of [1.2, 1.78]) f.add(artFrame({ w: 0.3, h: 0.42, pos: [artU(f), y, 0.09], ry: 0, tex: 'botanical', args: { seed: Math.round(y * 5) }, frame: '#2b1d14' })); return root; }, '#4a5a3a'],
    ['pichwai', 'Small pichwai', (ctx) => { const root = group('tv-art'); const f = frSW(ctx); root.add(f.g); f.add(artFrame({ w: 0.34, h: 0.26, pos: [artU(f), 1.5, 0.09], ry: 0, tex: 'pichwai', frame: '#5a3a24' })); return root; }, '#b56c48'],
    ['abstract', 'Abstract in brass frame', (ctx) => { const root = group('tv-art'); const f = frSW(ctx); root.add(f.g); f.add(artFrame({ w: 0.32, h: 0.44, pos: [artU(f), 1.5, 0.09], ry: 0, tex: 'abstract', frame: '#8f7742' })); return root; }, '#994c3b'],
  ]);

  // ---- joinery TV wall: the SW wall is glazing in the plan, so the green "TV console" line is built as a full-height joinery wall between the columns
  const tvWall = (kind) => (ctx) => {
    const root = group('tv-wall'); const f = frSW(ctx); root.add(f.g); const j = ctx.mats.slot('joinery.tv');
    const ua = f.at(lerp2([380, 495], [550, 700], 0.29))[0], ub = f.at(lerp2([380, 495], [550, 700], 0.94))[0]; const x0 = Math.min(ua, ub), L = Math.abs(ub - ua), cx = x0 + L / 2, H = 2.45; const g = group('w', [cx, 0, 0]);
    if (kind === 'sage' || kind === 'batten') {
      g.add(box(L, H, 0.06, j, [0, 0, 0.03])); g.add(box(L, 0.09, 0.07, dark(0.8), [0, 0, 0.035]));
      if (kind === 'batten') for (let x = -L / 2 + 0.2; x < L / 2 - 0.1; x += 0.3) g.add(box(0.03, H - 0.12, 0.02, j, [x, 0.09, 0.07]));
      else { for (const y of [0.95, 1.4, 1.85]) g.add(box(0.46, 0.03, 0.2, MAT.teak(), [0.8, y, 0.16])); books(g, 0.7, 0.98, 0.16, 3, 0.1); g.add(glb('ceramic_vase_03', { pos: [0.95, 0.16], y: 1.43, h: 0.24 })); g.add(glb('wooden_bowl_02', { pos: [0.75, 0.16], y: 1.88, w: 0.22 })); books(g, 0.9, 1.43, 0.16, 2, -0.2); }
    } else { // teak slat wall
      g.add(box(L, H, 0.05, dark(0.9), [0, 0, 0.025])); for (let x = -L / 2 + 0.03; x < L / 2 - 0.02; x += 0.065) g.add(box(0.04, H - 0.1, 0.03, MAT.teak(), [x, 0.05, 0.065]));
      g.add(box(L, 0.08, 0.09, dark(0.8), [0, 0, 0.045]));
    }
    f.add(g); return root;
  };
  layer('furn.tv.tvwall', G, S.tv, 'TV wall joinery', [
    ['sage', 'Dusty-sage panelled wall + shelf', tvWall('sage'), '#a4a58d'],
    ['batten', 'Sage board-and-batten wall', tvWall('batten'), '#939781'],
    ['slat', 'Teak slat wall', tvWall('slat'), '#795038'],
  ]);

  const rugOpt = (name, args, w = 3.4, d = 2.5) => (ctx) => { const root = group('tv-rug'); const f = frNE(ctx); root.add(f.g); f.add(rugMesh({ w, d, name, args, pos: [2.5, 2.75], y: 0 })); return root; };
  layer('furn.tv.rug', G, S.tv, 'Dhurrie rug', [
    ['rust', 'Ivory, rust & olive dhurrie', rugOpt('dhurrie', { bg: '#e8dcc2', a: OLIVE, b: RUST }), RUST],
    ['indigo', 'Ivory & indigo dhurrie', rugOpt('dhurrie', { bg: '#e8dcc2', a: INDIGO, b: TERRA }), INDIGO],
    ['kilim', 'Terracotta kilim', rugOpt('rug', { bg: '#7a2f26', a: '#d9c8a0', b: INDIGO, c: TERRA }, 3.2, 2.2), '#7a2f26'],
    ['jute', 'Natural jute', rugOpt('jute', {}, 3.4, 2.5), '#b79a68'],
  ]);

  const cushionSet = (list) => (ctx) => {
    const root = group('tv-cushions'); const f = frNE(ctx); root.add(f.g); const { x0, z0, L } = SOFA;
    list.forEach(([x, col, tex, ry = 0.1]) => { const p = pillow(col, 0.44, 0.4, tex); p.position.set(x0 + x, 0.62, z0 + 0.36); p.rotation.set(-0.3, ry, 0); f.add(p); });
    const lc = pillow(list[0][1], 0.4, 0.34, list[0][2]); lc.position.set(0.75 + 0.5, 0.3, 3.15 - 0.05); // spare unused
    // lumbar cushions on both lounge chairs
    for (const [p, r] of [[[0.75, 3.15], faceLocal([0.75, 3.15], [2.6, 2.5])], [[4.2, 3.2], faceLocal([4.2, 3.2], [2.6, 2.5])]]) { const c = rbox(0.34, 0.24, 0.1, 0.05, fab(list[1][1]), [p[0] - Math.sin(r) * 0.18, 0.55, p[1] - Math.cos(r) * 0.18], r); c.rotation.x = -0.28; f.add(c); }
    // throw over the right arm
    const th = rbox(0.5, 0.05, 0.9, 0.02, fab(list[2][1], 'rough_linen'), [x0 + L - 0.09, 0.64, z0 + 0.5]); th.rotation.z = 0.05; f.add(th);
    return root;
  };
  layer('decor.tv.cushions', G, S.tv, 'Cushions & throw', [
    ['rust_olive', 'Rust & olive', cushionSet([[0.35, RUST, null], [0.85, OLIVE, null, -0.1], [1.4, '#ede6d8', { bg: '#ede6d8', ink: '#515c40' }, 0.15], [2.0, '#c9a56a', null, -0.15]]), RUST],
    ['indigo', 'Indigo block-print', cushionSet([[0.35, INDIGO, null], [0.85, '#ede6d8', { bg: '#ede6d8', ink: INDIGO }, -0.1], [1.4, INDIGO, { bg: '#c9bba5', ink: INDIGO, motif: 'stripe' }, 0.15], [2.0, '#b56c48', null, -0.15]]), INDIGO],
    ['neutral', 'Ivory, oat & sage', cushionSet([[0.35, '#e9e1d0', null], [0.85, SAGE, null, -0.1], [1.4, OAT, null, 0.15], [2.0, '#efe9dc', null, -0.15]]), OAT],
  ]);

  const curtainSet = (mat, folds = 7, width = 0.85, nw = true) => (ctx) => {
    const root = group('tv-curtains'); const fn = frNE(ctx); root.add(fn.g); const H = C0 - F0 - 0.1; const m = mat();
    // NE glazing: a stack either side of the slider
    for (const x of [0.4, 4.05]) { const p = curtain(width, H, m, folds); p.position.set(x, 0, 0.1); fn.add(p); }
    rod(4.5, fn.g, 2.2, H + 0.02, 0.09);
    if (nw) { const fw = frNW(ctx); root.add(fw.g); for (const x of [0.35, fw.L - 0.35]) { const p = curtain(width, H, m, folds); p.position.set(x, 0, 0.12); fw.add(p); } rod(fw.L - 0.1, fw.g, fw.L / 2, H + 0.02, 0.1); }
    return root;
  };
  layer('decor.tv.curtains', G, S.tv, 'Relaxed curtains', [
    ['ivory', 'Ivory linen sheers', curtainSet(() => new THREE.MeshStandardMaterial({ color: '#efe6d4', roughness: 1, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false })), IVORY],
    ['sage', 'Sage linen drapes', curtainSet(() => fab('#9aa088', 'rough_linen', dbl), 8, 0.95), SAGE],
    ['rust', 'Rust block-print', curtainSet(() => fabricMap('blockprint', { bg: '#e9dcc4', ink: RUST, size: 512 }), 6, 0.9), RUST],
  ]);

  layer('decor.tv.plants', G, S.tv, 'Plants', [
    ['lush', 'Lush potted plants', (ctx) => { const root = group('tv-plants'); const f = frNE(ctx); root.add(f.g); f.add(glb('potted_plant_01', { pos: [0.6, 4.7], y: 0, h: 1.35 })); f.add(glb('potted_plant_02', { pos: [4.85, 3.85], y: 0, h: 1.2 })); return root; }, '#515c40'],
    ['palm', 'Palm & clay pots', (ctx) => { const root = group('tv-plants'); const f = frNE(ctx); root.add(f.g); f.add(glb('potted_plant_04', { pos: [0.6, 4.7], y: 0, h: 1.8 })); f.add(glb('planter_pot_clay', { pos: [4.85, 3.85], y: 0, h: 0.45 })); return root; }, '#6f7f4a'],
    ['fig', 'Olive tree + fern', (ctx) => { const root = group('tv-plants'); const f = frNE(ctx); root.add(f.g); f.add(glb('potted_plant_04', { pos: [0.6, 4.7], y: 0, h: 2.1 })); f.add(glb('potted_plant_01', { pos: [4.85, 3.85], y: 0, h: 0.95 })); return root; }, '#7a8c58'],
  ]);

  layer('decor.tv.styling', G, S.tv, 'Tabletop styling', [
    ['books', 'Books, bowl & flowers', (ctx) => { const root = group('tv-styling'); const f = frNE(ctx); root.add(f.g); books(f.g, 2.45, 0.44, 2.5, 3, 0.2); f.add(glb('wooden_bowl_02', { pos: [2.7, 2.62], y: 0.44, w: 0.26 })); f.add(glb('ceramic_vase_02', { pos: [2.3, 2.4], y: 0.44, h: 0.22 })); f.add(branches(6, 0.5, 0.2, 7, '#4f6e35', '#c0357a').translateX(2.3).translateY(0.62).translateZ(2.4)); return root; }, '#c9a56a'],
    ['tea', 'Tea set & brass tray', (ctx) => { const root = group('tv-styling'); const f = frNE(ctx); root.add(f.g); f.add(cyl(0.24, 0.24, 0.015, MAT.brass(), [2.55, 0.44, 2.55], 32)); f.add(glb('brass_pot_01', { pos: [2.5, 2.55], y: 0.455, h: 0.2 })); f.add(glb('brass_goblets', { pos: [2.75, 2.6], y: 0.455, w: 0.2 })); books(f.g, 3.3, 0.355, 3.2, 2, -0.3); return root; }, '#ae9058'],
    ['basket', 'Basket with throw', (ctx) => { const root = group('tv-styling'); const f = frNE(ctx); root.add(f.g); books(f.g, 2.5, 0.44, 2.5, 4, 0.1); f.add(glb('wicker_basket_01', { pos: [4.6, 1.2], y: 0, h: 0.4 })); f.add(glb('antique_ceramic_vase_01', { pos: [2.75, 2.45], y: 0.44, h: 0.3 })); return root; }, '#b79a68'],
  ]);

  layer('light.tv', G, S.tv, 'TV-room lighting', [
    ['arc', 'Arc floor lamp + downlights', (ctx) => {
      const root = group('tv-light'); const f = frNE(ctx); root.add(f.g);
      const base = cyl(0.17, 0.17, 0.04, MAT.stone('marble_01', '#d9d2c2'), [4.0, 0, 0.55], 28); f.add(base);
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(4.0, 0.04, 0.55), new THREE.Vector3(4.0, 1.5, 0.55), new THREE.Vector3(3.6, 2.15, 0.9), new THREE.Vector3(3.0, 2.0, 1.35)]);
      f.add(mesh(new THREE.TubeGeometry(curve, 30, 0.012, 8), MAT.brass(), [0, 0, 0], 0, false));
      f.add(mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.24, 32, 1, true), shadeMat('#efe3c8'), [3.0, 1.88, 1.35], 0, false)); fixture(ctx, f.w(3.0, 1.85, 1.35), { parent: f.g, local: [3.0, 1.85, 1.35], intensity: 7, distance: 6, color: 0xffcf94 });
      root.add(recessed(ctx, [ctx.B(640, 420), ctx.B(860, 430), ctx.B(640, 600)], 0, { intensity: 4 })); return root; }, '#ae9058'],
    ['pendants', 'Rattan pendants ×2 + downlights', (ctx) => {
      const root = group('tv-light'); const f = frNE(ctx); const pts = [f.w(1.4, 0, 2.7), f.w(3.9, 0, 3.2)]; for (const p of pts) root.add(pendant(ctx, [p[0], p[2]], { fl: 0, drop: 1.25, r: 0.28, color: '#d9c08a', intensity: 8, dist: 7 }));
      root.add(f.g); root.add(recessed(ctx, [ctx.B(640, 600), ctx.B(860, 430)], 0, { intensity: 4 })); return root; }, '#d9c08a'],
    ['downlights', 'Downlights ×4 only', (ctx) => { const root = group('tv-light'); root.add(recessed(ctx, [ctx.B(620, 410), ctx.B(840, 400), ctx.B(840, 600), ctx.B(630, 610)], 0, { intensity: 5 })); return root; }, '#fff0cf'],
  ]);

  layer('fans.tv', G, S.tv, 'Ceiling fan', [
    ['timber', 'Timber 4-blade fan', (ctx) => { const root = group('tv-fan'); root.add(ceilingFan(ctx, ctx.B(740, 480), 0, { drop: 0.4, span: 1.25 })); return root; }, '#6a4228'],
    ['large', 'Large 56" sweep', (ctx) => { const root = group('tv-fan'); root.add(ceilingFan(ctx, ctx.B(740, 480), 0, { drop: 0.5, span: 1.42 })); return root; }, '#4a3324'],
    ['dark', 'Dark 3-blade fan', (ctx) => { const root = group('tv-fan'); const p = ctx.B(740, 480); root.add(glb('ceiling_fan', { pos: p, y: C0 - 0.55, w: 1.3 })); return root; }, '#2a2420'],
  ]);

  // ================================================================================================ FOYER
  const FN = [[1005, 545], [1040, 590], [1075, 603], [1130, 590], [1195, 558], [1225, 548]], FIN = [1100, 740];
  const wallPts = (ctx, d) => polyOff(ctx, FN, FIN, d);

  layer('furn.foyer.feature', G, S.foyer, 'Feature wall / column', [
    ['terracotta', 'Terracotta curved plaster wall', (ctx) => { const root = group('foyer-feature'); const po = wallPts(ctx, 0.125); root.add(ribbon(po.pts, F0, C0, pbr({ tex: 'clay_plaster', size: 1.4, tint: '#c4683f', rough: 0.95, side: THREE.DoubleSide }), 1.4)); return root; }, '#a9573a'],
    ['fluted', 'Fluted red timber cladding', (ctx) => {
      const root = group('foyer-feature'); const po = wallPts(ctx, 0.125); root.add(ribbon(po.pts, F0, C0, new THREE.MeshStandardMaterial({ color: '#5e2a1f', roughness: 0.8, side: THREE.DoubleSide }), 1));
      const pr = wallPts(ctx, 0.15); const L = polyLen(pr.pts); const m = new THREE.MeshStandardMaterial({ color: '#8c3a28', roughness: 0.5 }); const H = C0 - F0 - 0.04; const geo = new THREE.CylinderGeometry(0.034, 0.034, H, 8);
      for (let s = 0.05; s < L - 0.02; s += 0.075) { const a = polyAt(pr, s); const r = new THREE.Mesh(geo, m); r.position.set(a.p[0], F0 + H / 2 + 0.02, a.p[1]); r.castShadow = false; r.receiveShadow = true; root.add(r); }
      return root; }, '#8c3a28'],
    ['teak', 'Teak-panelled wall with brass pulls', (ctx) => {
      const root = group('foyer-feature'); const po = wallPts(ctx, 0.125); root.add(ribbon(po.pts, F0, C0, MAT.teak(), 1.2));
      const L = polyLen(po.pts); const seam = MAT.plain('#1d1510', 0.8); const H = C0 - F0;
      for (let s = 0.5; s < L; s += 0.95) { const a = polyAt(wallPts(ctx, 0.128), s); root.add(mesh(new THREE.BoxGeometry(0.012, H, 0.01), seam, [a.p[0], F0 + H / 2, a.p[1]], Math.atan2(a.t[0], a.t[1]) + Math.PI / 2, false)); }
      for (const t of [0.3, 0.7]) { const a = polyAt(wallPts(ctx, 0.2), L * t); root.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.0, 10), MAT.brass(), [a.p[0], F0 + 1.45, a.p[1]], 0, false)); }
      return root; }, '#795038'],
  ]);

  const consoleTop = (ctx, bodyMat, topMat, { h = 0.8, d1 = 0.54, plinth = true } = {}) => {
    const root = group('foyer-console'); const a = wallPts(ctx, 0.14), b = wallPts(ctx, d1 + 0.02), c = wallPts(ctx, d1 - 0.02);
    if (plinth) root.add(slab(wallPts(ctx, 0.16).pts, wallPts(ctx, d1 - 0.07).pts, 0.1, dark(0.8), F0));
    root.add(slab(a.pts, c.pts, h - 0.14, bodyMat, F0 + 0.1)); root.add(slab(a.pts, b.pts, 0.04, topMat, F0 + h - 0.04));
    return root;
  };
  layer('furn.foyer.console', G, S.foyer, 'Console along the curved wall', [
    ['teak', 'Curved teak console', (ctx) => { const root = consoleTop(ctx, MAT.teak(), MAT.walnut(), { h: 0.84 }); const L = polyLen(wallPts(ctx, 0.3).pts); const po = wallPts(ctx, 0.56); for (let s = 0.4; s < L - 0.3; s += 0.5) { const a = polyAt(po, s); root.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.09, 8), MAT.brass(), [a.p[0], F0 + 0.62, a.p[1]], 0, false)); } return root; }, '#795038'],
    ['olive', 'Deep-olive curved bench-cabinet', (ctx) => consoleTop(ctx, ctx.mats.slot('joinery.foyer'), MAT.stone('marble_01', '#d6cdb7'), { h: 0.78 }), '#414d37'],
    ['slim', 'Slim teak console (straight)', (ctx) => { const root = group('foyer-console'); const po = wallPts(ctx, 0.5); const L = polyLen(po.pts); const a = polyAt(po, L / 2); root.add(glb('chinese_console_table', { pos: a.p, y: F0, w: 2.3, ry: a.yaw + Math.PI + Math.PI })); return root; }, '#8a5a38'],
  ]);

  const mirrorMid = (ctx, mk, y) => { const root = group('foyer-mirror'); const po = wallPts(ctx, 0.15); const L = polyLen(po.pts); const a = polyAt(po, L * 0.5); const m = mk(); m.position.set(a.p[0], F0 + y, a.p[1]); m.rotation.y = a.yaw; root.add(m); return root; };
  layer('furn.foyer.mirror', G, S.foyer, 'Antique mirror', [
    ['ornate', 'Antique ornate mirror', (ctx) => mirrorMid(ctx, () => glb('ornate_mirror_01', { pos: [0, 0], y: 0, h: 1.3 }), 1.1), '#ae9058'],
    ['arch', 'Arched brass mirror', (ctx) => mirrorMid(ctx, () => mirrorMesh('arch', 0.75, 1.25, MAT.brass()), 1.1), '#ae9058'],
    ['round', 'Round teak-framed mirror', (ctx) => mirrorMid(ctx, () => mirrorMesh('round', 0.9, 0.9, MAT.wood('#4a3324'), { border: 0.05 }), 1.2), '#795038'],
  ]);

  const artAlong = (ctx, tex, args, sizes) => { const root = group('foyer-art'); const po = wallPts(ctx, 0.14); const L = polyLen(po.pts); sizes.forEach(([t, w, h, y, frame]) => { const a = polyAt(po, L * t); root.add(artFrame({ w, h, pos: [a.p[0], F0 + y, a.p[1]], ry: a.yaw, tex, args, frame: frame || '#2b1d14' })); }); return root; };
  layer('decor.foyer.art', G, S.foyer, 'Wall art', [
    ['botanical', 'Single botanical + pair', (ctx) => artAlong(ctx, 'botanical', { seed: 3 }, [[0.12, 0.5, 0.7, 1.65], [0.88, 0.4, 0.56, 1.55]]), '#4a5a3a'],
    ['pichwai', 'Pichwai pair', (ctx) => artAlong(ctx, 'pichwai', { seed: 5 }, [[0.13, 0.5, 0.38, 1.6, '#5a3a24'], [0.87, 0.5, 0.38, 1.6, '#5a3a24']]), '#b56c48'],
    ['abstract', 'Abstract pair', (ctx) => artAlong(ctx, 'abstract', { seed: 4 }, [[0.13, 0.42, 0.56, 1.6, '#8f7742'], [0.87, 0.42, 0.56, 1.6, '#8f7742']]), '#994c3b'],
  ]);

  layer('decor.foyer.centre', G, S.foyer, 'Urn / centrepiece', [
    ['tree', 'Olive tree in large pot', (ctx) => { const root = group('foyer-urn'); const p = ctx.B(1063, 745); root.add(glb('potted_plant_04', { pos: p, y: F0, h: 2.1 })); return root; }, '#6f7f4a'],
    ['urn', 'Terracotta urn with branches', (ctx) => { const root = group('foyer-urn'); const p = ctx.B(1063, 745); const u = urn(0.9, 0.32); u.position.set(p[0], F0, p[1]); root.add(u); const b = branches(11, 1.1, 0.4); b.position.set(p[0], F0 + 0.88, p[1]); root.add(b); return root; }, '#b0603f'],
    ['pedestal', 'Teak pedestal table & jar', (ctx) => { const root = group('foyer-urn'); const p = ctx.B(1063, 745); const g = group('ped', [p[0], F0, p[1]]); const w = MAT.teak(); g.add(cyl(0.58, 0.58, 0.05, MAT.walnut(), [0, 0.78, 0], 40)); g.add(cyl(0.14, 0.2, 0.5, w, [0, 0.28, 0], 24)); g.add(cyl(0.34, 0.4, 0.28, w, [0, 0, 0], 32)); g.add(glb('antique_ceramic_vase_01', { pos: [0, 0], y: 0.83, h: 0.6 })); g.add(glb('wooden_bowl_01', { pos: [0.28, 0.12], y: 0.83, w: 0.24 })); root.add(g); return root; }, '#795038'],
  ]);

  const runnerGeo = (ctx, name, args, wd, len) => { const root = group('foyer-rug'); const a = ctx.B(1205, 650), b = ctx.B(905, 690); const c = lerp2(a, b, 0.5); const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); const g = group('r', [c[0], F0, c[1]], -ang); g.add(rugMesh({ w: len, d: wd, name, args, pos: [0, 0], y: 0 })); root.add(g); return root; };
  layer('furn.foyer.runner', G, S.foyer, 'Woven runner', [
    ['persian', 'Red Persian runner', (ctx) => { const root = group('foyer-rug'); const a = ctx.B(1205, 650), b = ctx.B(905, 690); const c = lerp2(a, b, 0.5); const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); const g = group('r', [c[0], F0, c[1]], -ang); const t = proc('rug', { bg: '#7a2f26', a: '#d9c8a0', b: INDIGO, c: TERRA, w: 512, h: 1536 }).clone(); t.needsUpdate = true; const r = mesh(new THREE.BoxGeometry(3.6, 0.012, 0.95), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }), [0, 0.006, 0], 0, false); const uv = r.geometry.attributes.uv; /* rotate texture to run along x */ r.geometry.rotateY(0); t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; g.add(r); root.add(g); return root; }, '#7a2f26'],
    ['jute', 'Round jute rug', (ctx) => { const root = group('foyer-rug'); const p = ctx.B(1063, 745); root.add(rugMesh({ r: 1.25, name: 'jute', args: {}, pos: p, y: F0 })); return root; }, '#b79a68'],
    ['dhurrie', 'Block-print dhurrie runner', (ctx) => runnerGeo(ctx, 'dhurrie', { bg: '#e8dcc2', a: OLIVE, b: RUST }, 0.9, 3.6), OLIVE],
  ]);

  layer('light.foyer', G, S.foyer, 'Foyer lighting', [
    ['sconces', 'Warm brass sconces ×2', (ctx) => { const root = group('foyer-light'); const po = wallPts(ctx, 0.13); const L = polyLen(po.pts); for (const t of [0.27, 0.73]) { const a = polyAt(po, L * t); const w = group('s', [0, 0, 0]); root.add(sconceAt(ctx, a, 1.75, 'cone', 4)); } return root; }, '#ae9058'],
    ['sconce_down', 'Sconces ×2 + downlights ×2', (ctx) => { const root = group('foyer-light'); const po = wallPts(ctx, 0.13); const L = polyLen(po.pts); for (const t of [0.27, 0.73]) root.add(sconceAt(ctx, polyAt(po, L * t), 1.75, 'globe', 3.5)); root.add(recessed(ctx, [ctx.B(1000, 740), ctx.B(1150, 710)], 0, { intensity: 4 })); return root; }, '#fff0cf'],
    ['lantern', 'Hanging lantern + sconce', (ctx) => { const root = group('foyer-light'); const p = ctx.B(1063, 700); const g = group('l', [p[0], C0, p[1]]); g.add(cyl(0.004, 0.004, 0.7, dark(), [0, -0.7, 0], 6)); g.add(glb('lantern_chandelier_01', { pos: [0, 0], y: -1.45, h: 0.75 })); root.add(g); fixture(ctx, [p[0], C0 - 1.1, p[1]], { parent: g, local: [0, -1.1, 0], intensity: 12, distance: 8, color: 0xffcf94 }); const po = wallPts(ctx, 0.13); root.add(sconceAt(ctx, polyAt(po, polyLen(po.pts) * 0.73), 1.75, 'cone', 3.5)); return root; }, '#c58f4a'],
  ]);
  function sconceAt(ctx, a, h, style, intensity) {
    const g = group('sconce', [a.p[0] + a.n[0] * 0.0, F0 + h, a.p[1] + a.n[1] * 0.0], a.yaw);
    const plate = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.016, 20), MAT.brass(), [0, 0, 0.008], 0, false); plate.rotation.x = Math.PI / 2; g.add(plate); g.add(box(0.016, 0.016, 0.15, MAT.brass(), [0, -0.008, 0.08]));
    if (style === 'cone') g.add(mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.17, 24, 1, true), shadeMat('#efe3c8'), [0, 0.06, 0.19], 0, false)); else g.add(sphere(0.075, setGlow(new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.2, emissive: 0xffc27a, emissiveIntensity: 0 })), [0, 0, 0.19]));
    fixture(ctx, [a.p[0] + a.n[0] * 0.19, F0 + h, a.p[1] + a.n[1] * 0.19], { parent: g, local: [0, 0, 0.19], intensity, distance: 5, color: 0xffcf94 }); return g;
  }

  // ================================================================================================ POWDER
  const frPV = (c) => wallFrame(c, [870, 780], [945, 848], [860, 860]);    // vanity wall
  const frPE = (c) => wallFrame(c, [945, 848], [915, 970], [860, 860]);    // WC wall (window behind)
  const PVU = 0.62; // vanity centre along wall
  const vanityBox = (ctx, f, { w = 0.95, d = 0.46, h = 0.84, body, top, topT = 0.04, basin = 'vessel', tapCol = 'brass', u = PVU, stoneOver = 0.025 }) => {
    const g = group('vanity', [u, 0, d / 2 + 0.005]);
    g.add(box(w, h - topT - 0.12, d - 0.04, body, [0, 0.12, 0])); g.add(box(w - 0.05, 0.1, d - 0.1, dark(0.8), [0, 0.02, -0.01]));
    for (const sx of [-1, 1]) { g.add(box(w / 2 - 0.012, h - topT - 0.14, 0.02, body, [sx * w / 4, 0.12, d / 2 - 0.01])); g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), MAT.brass(), [sx * 0.05, h - topT - 0.12, d / 2 + 0.012], 0, false)); }
    g.add(box(w + 2 * stoneOver, topT, d + stoneOver, top, [0, h - topT, 0.005]));
    // back-splash lip
    g.add(box(w + 2 * stoneOver, 0.08, 0.02, top, [0, h, -d / 2 + 0.005]));
    const ce = MAT.ceramic('#f3efe6');
    if (basin === 'vessel') { g.add(mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.13, 36), ce, [0, h + 0.065, 0.0])); g.add(mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.02, 36), MAT.plain('#d9d1c0', 0.3), [0, h + 0.125, 0.0], 0, false)); }
    else { g.add(rbox(0.46, 0.012, 0.34, 0.1, ce, [0, h + 0.0, 0.02])); g.add(rbox(0.38, 0.01, 0.26, 0.08, MAT.plain('#cfc7b4', 0.3), [0, h + 0.012, 0.02])); }
    // tap (wall / deck mounted) – brass spout
    const tc = tapCol === 'brass' ? MAT.brass() : tapCol === 'black' ? MAT.plain('#16171a', 0.35, 0.8) : MAT.plain('#d4d6d6', 0.18, 1);
    const tz = -d / 2 + 0.06, th = basin === 'vessel' ? h + 0.1 : h + 0.04;
    g.add(mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.3 - (basin === 'vessel' ? 0 : 0.1), 12), tc, [0, th + 0.15 - (basin === 'vessel' ? 0 : 0.05), tz], 0, false));
    const sp = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.16, 10), tc, [0, th + 0.3 - (basin === 'vessel' ? 0 : 0.1), tz + 0.07], 0, false); sp.rotation.x = Math.PI / 2; g.add(sp);
    g.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 10), tc, [0.07, th + 0.03, tz], 0, false)); // lever
    f.g.add(g); return g;
  };
  layer('furn.powder.vanity', G, S.powder, 'Vanity & counter', [
    ['laterite', 'Laterite vanity, travertine top', (ctx) => { const root = group('powder-vanity'); const f = frPV(ctx); root.add(f.g); vanityBox(ctx, f, { body: ctx.mats.slot('joinery.powder'), top: MAT.stone('marble_01', '#d9cdb4') }); return root; }, LATERITE],
    ['terrazzo', 'Laterite vanity, terrazzo top', (ctx) => { const root = group('powder-vanity'); const f = frPV(ctx); root.add(f.g); vanityBox(ctx, f, { body: ctx.mats.slot('joinery.powder'), top: MAT.stone('terrazzo_tiles', '#e3d9c6'), basin: 'inset' }); return root; }, '#cdbfa4'],
    ['teak_open', 'Teak open vanity, black marble top', (ctx) => { const root = group('powder-vanity'); const f = frPV(ctx); root.add(f.g); vanityBox(ctx, f, { body: MAT.teak(), top: MAT.stone('marble_01', '#4a4a48'), tapCol: 'black' }); return root; }, '#4a4a48'],
  ]);
  const wcOpt = (kind) => (ctx) => { const root = group('powder-wc'); const f = frPE(ctx); root.add(f.g); const t = toilet(kind); const u = f.at([930, 909])[0]; t.position.set(u, 0, kind === 'wall' ? 0.45 : 0.45); t.rotation.y = 0; f.add(t); return root; };
  layer('furn.powder.wc', G, S.powder, 'WC', [
    ['close', 'Close-coupled WC', wcOpt('close'), '#f3efe6'],
    ['wall', 'Wall-hung WC, brass flush plate', wcOpt('wall'), '#d6cdb8'],
  ]);
  const mirrorOn = (fr, uFn, mk, y) => (ctx) => { const root = group('mirror'); const f = fr(ctx); root.add(f.g); const m = mk(); m.position.set(uFn(f), y, 0.012); f.add(m); return root; };
  layer('furn.powder.mirror', G, S.powder, 'Antique mirror', [
    ['ornate', 'Antique ornate mirror', mirrorOn(frPV, () => PVU, () => glb('ornate_mirror_01', { pos: [0, 0], y: 0, h: 1.05 }), 1.15), '#ae9058'],
    ['arch', 'Arched antique-brass mirror', mirrorOn(frPV, () => PVU, () => mirrorMesh('arch', 0.55, 0.95, MAT.plain('#7a6335', 0.4, 0.9)), 1.2), '#7a6335'],
    ['round', 'Round laterite-framed mirror', mirrorOn(frPV, () => PVU, () => mirrorMesh('round', 0.62, 0.62, MAT.plain('#7d3a2c', 0.6), { border: 0.045 }), 1.35), LATERITE],
  ]);
  layer('light.powder', G, S.powder, 'Powder lighting', [
    ['sconces', 'Brass sconce pair', (ctx) => { const root = group('powder-light'); const f = frPV(ctx); root.add(f.g); wallLight(ctx, f, PVU - 0.5, 1.7, { intensity: 3 }); wallLight(ctx, f, PVU + 0.5, 1.7, { intensity: 3 }); return root; }, '#ae9058'],
    ['globe', 'Globe sconces + downlight', (ctx) => { const root = group('powder-light'); const f = frPV(ctx); root.add(f.g); wallLight(ctx, f, PVU - 0.5, 1.7, { style: 'globe', intensity: 3 }); wallLight(ctx, f, PVU + 0.5, 1.7, { style: 'globe', intensity: 3 }); root.add(recessed(ctx, [ctx.B(870, 850)], 0, { intensity: 3 })); return root; }, '#f3efe6'],
    ['pendant', 'Small pendant', (ctx) => { const root = group('powder-light'); root.add(pendant(ctx, ctx.B(860, 840), { fl: 0, drop: 0.9, r: 0.17, color: '#d9c08a', intensity: 4, dist: 5 })); return root; }, '#d9c08a'],
  ]);
  layer('decor.powder.acc', G, S.powder, 'Accessories', [
    ['pattern', 'Block-print towel, tray & flowers', (ctx) => { const root = group('powder-acc'); const f = frPV(ctx); root.add(f.g); const t = rbox(0.34, 0.012, 0.2, 0.004, MAT.brass(), [PVU + 0.32, 0.88, 0.2]); f.add(t); f.add(glb('ceramic_vase_02', { pos: [PVU + 0.34, 0.2], y: 0.894, h: 0.14 })); f.add(rbox(0.3, 0.02, 0.4, 0.01, fabricMap('blockprint', { bg: '#efe6d2', ink: INDIGO }), [PVU - 0.3, 0.88, 0.2])); const fe = frPE(ctx); root.add(fe.g); const bk = glb('wicker_basket_01', { pos: [0.1, 0.3], y: 0, h: 0.32 }); fe.add(bk); { const br = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.4, 8), MAT.brass(), [0.42, 1.12, 0.07], 0, false); br.rotation.z = Math.PI / 2; fe.add(br); fe.add(rbox(0.3, 0.42, 0.03, 0.015, fab('#b56c48', 'cotton_jersey'), [0.42, 0.9, 0.075])); } return root; }, '#b56c48'],
    ['plain', 'Brass dish, candle & fern', (ctx) => { const root = group('powder-acc'); const f = frPV(ctx); root.add(f.g); f.add(cyl(0.06, 0.06, 0.01, MAT.brass(), [PVU + 0.3, 0.88, 0.22], 20)); f.add(glb('brass_candleholders', { pos: [PVU - 0.32, 0.2], y: 0.88, h: 0.16 })); f.add(glb('potted_plant_01', { pos: [PVU + 0.34, 0.14], y: 0.88, h: 0.3 })); return root; }, '#ae9058'],
  ]);

  // ================================================================================================ GUEST BATH
  const frGV = (c) => wallFrame(c, [470, 1020], [512, 1130], [610, 1010]);     // vanity wall (west)
  const frGS = (c) => wallFrame(c, [545, 1112], [660, 1050], [620, 990]);       // south wall: WC
  const frGN = (c) => wallFrame(c, [520, 922], [655, 823], [600, 1000]);        // north wall: towel rail
  const gvU = (f) => f.ut(0.66);
  const gVanity = (ctx, f, kind) => {
    const u = gvU(f); const g = group('gv', [u, 0, 0.28]); const w = 1.0, d = 0.5, h = 0.85; const tob = ctx.mats.slot('joinery.guestbath'); const ce = MAT.ceramic('#f3efe6');
    if (kind === 'tobacco') { g.add(box(w, h - 0.04, d - 0.03, tob, [0, 0, 0])); for (let i = 0; i < 2; i++) { g.add(box(w / 2 - 0.012, h - 0.06, 0.02, tob, [(i - 0.5) * w / 2, 0.0, d / 2 - 0.01])); g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 8), MAT.brass(), [(i - 0.5) * w / 2 + (i ? -0.07 : 0.07), h - 0.18, d / 2 + 0.012], 0, false)); } g.add(box(w + 0.04, 0.04, d + 0.03, MAT.stone('marble_01', '#d6cdb7'), [0, h - 0.04, 0.005])); g.add(rbox(0.4, 0.012, 0.3, 0.1, ce, [0, h, 0.02])); }
    else if (kind === 'walnut') { g.add(box(w, 0.34, d - 0.1, MAT.walnut(), [0, 0.46, 0])); g.add(box(w - 0.06, 0.03, d - 0.14, MAT.walnut(), [0, 0.26, 0])); g.add(box(w + 0.04, 0.05, d, MAT.stone('terrazzo_tiles', '#e3d9c6'), [0, h - 0.05, 0])); g.add(mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.12, 36), ce, [0, h, 0.02])); g.add(box(0.5, 0.06, 0.06, dark(), [-0.25, 0.7, -d / 2 + 0.2])); for (const sx of [-1, 1]) g.add(box(0.02, 0.4, 0.04, dark(), [sx * (w / 2 - 0.03), 0.28, -d / 2 + 0.05])); }
    else { // stone trough on teak legs
      g.add(rbox(w, 0.2, d - 0.02, 0.05, MAT.stone('marble_01', '#cfc3aa'), [0, h - 0.2, 0])); g.add(rbox(w - 0.2, 0.06, d - 0.2, 0.03, MAT.plain('#bcb09a', 0.4), [0, h - 0.06 + 0.0, 0.0])); for (const sx of [-1, 1]) g.add(box(0.05, h - 0.2, d - 0.08, MAT.teak(), [sx * (w / 2 - 0.08), 0, 0])); g.add(box(w - 0.2, 0.03, 0.3, MAT.teak(), [0, 0.3, 0.0]));
    }
    const tc = kind === 'trough' ? MAT.plain('#16171a', 0.35, 0.8) : MAT.brass(); const tz = -d / 2 + 0.06; g.add(mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.26, 12), tc, [0, h + 0.13, tz], 0, false)); const sp = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 10), tc, [0, h + 0.26, tz + 0.06], 0, false); sp.rotation.x = Math.PI / 2; g.add(sp);
    f.g.add(g); return u;
  };
  layer('furn.gb.vanity', G, S.gb, 'Vanity', [
    ['tobacco', 'Tobacco vanity, stone top', (ctx) => { const root = group('gb-vanity'); const f = frGV(ctx); root.add(f.g); gVanity(ctx, f, 'tobacco'); return root; }, '#89634c'],
    ['walnut', 'Floating walnut vanity', (ctx) => { const root = group('gb-vanity'); const f = frGV(ctx); root.add(f.g); gVanity(ctx, f, 'walnut'); return root; }, '#4a3324'],
    ['trough', 'Stone trough on teak', (ctx) => { const root = group('gb-vanity'); const f = frGV(ctx); root.add(f.g); gVanity(ctx, f, 'trough'); return root; }, '#cfc3aa'],
  ]);
  layer('furn.gb.mirror', G, S.gb, 'Rounded mirror', [
    ['round', 'Round brass mirror', mirrorOn(frGV, (f) => gvU(f), () => mirrorMesh('round', 0.7, 0.7, MAT.brass(), { border: 0.03 }), 1.3), '#ae9058'],
    ['pill', 'Tall rounded-rectangle mirror', mirrorOn(frGV, (f) => gvU(f), () => mirrorMesh('pill', 0.55, 1.0, MAT.wood('#4a3324')), 1.15), '#4a3324'],
    ['twin', 'Twin round mirrors', (ctx) => { const root = group('gb-mirror'); const f = frGV(ctx); root.add(f.g); for (const du of [-0.27, 0.27]) { const m = mirrorMesh('round', 0.5, 0.5, MAT.plain('#16171a', 0.4, 0.6), { border: 0.025 }); m.position.set(gvU(f) + du, 1.3, 0.012); f.add(m); } return root; }, '#16171a'],
  ]);
  layer('furn.gb.wc', G, S.gb, 'WC', [
    ['close', 'Close-coupled WC', (ctx) => { const root = group('gb-wc'); const f = frGS(ctx); root.add(f.g); const t = toilet('close'); t.position.set(f.at([618, 1073])[0], 0, 0.45); f.add(t); return root; }, '#f3efe6'],
    ['wall', 'Wall-hung WC', (ctx) => { const root = group('gb-wc'); const f = frGS(ctx); root.add(f.g); const t = toilet('wall'); t.position.set(f.at([618, 1073])[0], 0, 0.45); f.add(t); return root; }, '#d6cdb8'],
  ]);
  const showerBuild = (ctx, style) => {
    const root = group('gb-shower'); const C = ctx.B(770, 968), P1w = ctx.B(720, 865), P2w = ctx.B(660, 1050);
    const dN = [P1w[0] - C[0], P1w[1] - C[1]]; let l = Math.hypot(...dN); dN[0] /= l; dN[1] /= l; const dS = [P2w[0] - C[0], P2w[1] - C[1]]; l = Math.hypot(...dS); dS[0] /= l; dS[1] /= l;
    const cen = ctx.B(700, 940); const nrm = (d) => { let n = [-d[1], d[0]]; if ((cen[0] - C[0]) * n[0] + (cen[1] - C[1]) * n[1] < 0) n = [-n[0], -n[1]]; return n; }; const nN = nrm(dN), nS = nrm(dS);
    const k = INNER / (1 + nN[0] * nS[0] + nN[1] * nS[1]); const Ci = [C[0] + (nN[0] + nS[0]) * k, C[1] + (nN[1] + nS[1]) * k];
    const A = 1.0, B2 = 1.05; const P1 = [Ci[0] + dN[0] * A, Ci[1] + dN[1] * A], P2 = [Ci[0] + dS[0] * B2, Ci[1] + dS[1] * B2], P3 = [P1[0] + P2[0] - Ci[0], P1[1] + P2[1] - Ci[1]];
    root.add(slab([Ci, P1, P3, P2], [Ci], 0.05, MAT.stone('marble_01', '#cdc4b0'), F0, 0.004));
    const frameM = style === 'black' ? MAT.plain('#15171a', 0.4, 0.6) : MAT.brass(); const gm = style === 'fluted' ? new THREE.MeshStandardMaterial({ color: 0xdfe8e4, roughness: 0.4, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }) : glassMat();
    const panel = (a, b, y0, y1, fm = true) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const m = mesh(new THREE.BoxGeometry(L, y1 - y0, 0.01), gm, [(a[0] + b[0]) / 2, F0 + (y0 + y1) / 2, (a[1] + b[1]) / 2], -Math.atan2(b[1] - a[1], b[0] - a[0]), false); root.add(m); if (fm) { for (const yy of [y0 + 0.01, y1 - 0.01]) root.add(mesh(new THREE.BoxGeometry(L, 0.025, 0.03), frameM, [(a[0] + b[0]) / 2, F0 + yy, (a[1] + b[1]) / 2], -Math.atan2(b[1] - a[1], b[0] - a[0]), false)); } };
    panel(P1, P3, 0.05, 2.05); const mid = lerp2(P3, P2, 0.45); panel(P3, mid, 0.05, 2.05);
    root.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.0, 8), frameM, [P3[0], F0 + 1.05, P3[1]], 0, false)); root.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.0, 8), frameM, [mid[0], F0 + 1.05, mid[1]], 0, false));
    const door = lerp2(mid, P2, 0.5); const handle = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 8), frameM, [door[0], F0 + 1.0, door[1]], 0, false); root.add(handle);
    // rain head on NE wall + valve + hand-shower rail
    const wp = lerp2(Ci, P1, 0.5); const hy = 2.15; const arm = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.35, 10), frameM, [wp[0] + nN[0] * 0.2, F0 + hy, wp[1] + nN[1] * 0.2], 0, false); arm.rotation.set(Math.PI / 2 * Math.abs(nN[1]) * Math.sign(nN[1]), 0, -Math.PI / 2 * Math.abs(nN[0]) * Math.sign(nN[0])); root.add(arm);
    root.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 32), frameM, [wp[0] + nN[0] * 0.36, F0 + hy - 0.02, wp[1] + nN[1] * 0.36], 0, false));
    const sp = lerp2(Ci, P2, 0.5); root.add(mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.8, 8), frameM, [sp[0] + nS[0] * 0.04, F0 + 1.35, sp[1] + nS[1] * 0.04], 0, false)); root.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 20), frameM, [wp[0] + nN[0] * 0.02, F0 + 1.1, wp[1] + nN[1] * 0.02], 0, false));
    // niche shelf: teak slat mat
    root.add(mesh(new THREE.BoxGeometry(0.7, 0.02, 0.7), MAT.teak(), [(Ci[0] + P3[0]) / 2, F0 + 0.065, (Ci[1] + P3[1]) / 2], -Math.atan2(dN[1], dN[0]), false));
    return root;
  };
  layer('furn.gb.shower', G, S.gb, 'Shower screen & rain head', [
    ['brass', 'Frameless glass, brass rain head', (ctx) => showerBuild(ctx, 'brass'), '#ae9058'],
    ['black', 'Black steel-framed screen', (ctx) => showerBuild(ctx, 'black'), '#15171a'],
    ['fluted', 'Fluted glass, brass fittings', (ctx) => showerBuild(ctx, 'fluted'), '#cfe0dc'],
  ]);
  const towelSet = (kind, towelCol, towel2) => (ctx) => {
    const root = group('gb-towels'); const f = frGN(ctx); root.add(f.g); const u = f.L * 0.45; const hang = (x, y, c) => rbox(0.4, 0.62, 0.035, 0.02, fab(c, 'cotton_jersey'), [x, y, 0.06]);
    if (kind === 'ladder') { for (const sx of [-1, 1]) f.add(box(0.025, 1.3, 0.025, MAT.brass(), [u + sx * 0.32, 0.55, 0.06])); for (let i = 0; i < 5; i++) { const r = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.64, 8), MAT.brass(), [u, 0.7 + i * 0.22, 0.06], 0, false); r.rotation.z = Math.PI / 2; f.add(r); } f.add(hang(u - 0.1, 1.15, towelCol)); f.add(hang(u + 0.1, 0.93, towel2)); }
    else if (kind === 'teak') { for (const sx of [-1, 1]) f.add(box(0.04, 1.4, 0.04, MAT.teak(), [u + sx * 0.3, 0.5, 0.08])); for (let i = 0; i < 4; i++) f.add(box(0.6, 0.025, 0.025, MAT.teak(), [u, 0.8 + i * 0.28, 0.08])); f.add(hang(u - 0.12, 1.3, towelCol)); f.add(hang(u + 0.1, 1.02, towel2)); }
    else { f.add(box(0.9, 0.08, 0.02, MAT.teak(), [u, 1.65, 0.02])); for (const [du, c] of [[-0.3, towelCol], [0, towel2], [0.3, towelCol]]) { const t = rbox(0.34, 0.8, 0.04, 0.02, fab(c, 'cotton_jersey'), [u + du, 0.8, 0.08]); f.add(t); } }
    return root;
  };
  layer('furn.gb.towels', G, S.gb, 'Towel rail & towels', [
    ['ladder', 'Brass ladder rail, ivory towels', towelSet('ladder', '#efe9dc', '#cfc2ab'), '#ae9058'],
    ['teak', 'Teak ladder, tobacco towels', towelSet('teak', '#89634c', '#e4d7bd'), '#89634c'],
    ['hooks', 'Hook board, linen towels', towelSet('hooks', '#d6c7a8', '#8d9272'), '#d6c7a8'],
  ]);
  layer('light.gb', G, S.gb, 'Guest-bath lighting', [
    ['sconce', 'Brass sconces + wet-rated downlights', (ctx) => { const root = group('gb-light'); const f = frGV(ctx); root.add(f.g); const u = gvU(f); wallLight(ctx, f, u - 0.55, 1.65, { style: 'globe', intensity: 3 }); wallLight(ctx, f, u + 0.55, 1.65, { style: 'globe', intensity: 3 }); root.add(recessed(ctx, [ctx.B(690, 940), ctx.B(580, 1000)], 0, { intensity: 4 })); return root; }, '#ae9058'],
    ['downlights', 'Wet-rated downlights ×3', (ctx) => { const root = group('gb-light'); root.add(recessed(ctx, [ctx.B(690, 940), ctx.B(580, 1000), ctx.B(560, 1060)], 0, { intensity: 4 })); return root; }, '#fff0cf'],
    ['pendant', 'Globe pendant + downlight', (ctx) => { const root = group('gb-light'); root.add(pendant(ctx, ctx.B(590, 1020), { fl: 0, drop: 0.7, r: 0.15, color: '#f1ece0', intensity: 5, dist: 5 })); root.add(recessed(ctx, [ctx.B(690, 940)], 0, { intensity: 4 })); return root; }, '#f1ece0'],
  ]);
  layer('decor.gb.acc', G, S.gb, 'Plant & accessories', [
    ['plant', 'Fern, basket & soap tray', (ctx) => { const root = group('gb-acc'); const f = frGV(ctx); root.add(f.g); const u = gvU(f); f.add(glb('potted_plant_01', { pos: [u + 0.4, 0.3], y: 0.85, h: 0.36 })); f.add(rbox(0.16, 0.02, 0.1, 0.01, MAT.brass(), [u - 0.38, 0.85, 0.3])); const fs = frGS(ctx); root.add(fs.g); fs.add(glb('wicker_basket_01', { pos: [fs.at([590, 1090])[0] - 0.2, 0.25], y: 0, h: 0.34 })); return root; }, '#515c40'],
    ['stone', 'Stone tray, candle & towel roll', (ctx) => { const root = group('gb-acc'); const f = frGV(ctx); root.add(f.g); const u = gvU(f); f.add(rbox(0.3, 0.025, 0.18, 0.01, MAT.stone('marble_01', '#cfc3aa'), [u - 0.3, 0.85, 0.32])); f.add(glb('brass_candleholders', { pos: [u - 0.3, 0.32], y: 0.875, h: 0.12 })); f.add(glb('ceramic_vase_03', { pos: [u + 0.4, 0.3], y: 0.85, h: 0.2 })); return root; }, '#cfc3aa'],
  ]);

  // ================================================================================================ PASSAGE & STAIR HALL
  const frAW = (c) => wallFrame(c, [215, 1138], [380, 1078], [300, 1000]);      // ARTWORK wall (north face)
  const galleryOpt = (list) => (ctx) => { const root = group('pas-gallery'); const f = frAW(ctx); root.add(f.g); list.forEach(([x, y, w, h, tex, args, fr]) => f.add(artFrame({ w, h, pos: [x * f.L, y, 0.035], ry: 0, tex, args, frame: fr || '#2b1d14' }))); pictureLight(ctx, f, f.L * 0.5, 2.5, { intensity: 2.2 }); return root; };
  layer('furn.pas.gallery', G, S.pas, 'Gallery wall', [
    ['botanical', 'Botanical grid (6)', galleryOpt([[0.2, 1.45, 0.34, 0.46, 'botanical', { seed: 1 }], [0.5, 1.45, 0.34, 0.46, 'botanical', { seed: 2 }], [0.8, 1.45, 0.34, 0.46, 'botanical', { seed: 3 }], [0.2, 2.1, 0.34, 0.46, 'botanical', { seed: 4 }], [0.5, 2.1, 0.34, 0.46, 'botanical', { seed: 5 }], [0.8, 2.1, 0.34, 0.46, 'botanical', { seed: 6 }]]), '#4a5a3a'],
    ['salon', 'Indian salon hang', galleryOpt([[0.3, 1.9, 0.9, 0.66, 'pichwai', { seed: 4 }, '#5a3a24'], [0.78, 1.65, 0.38, 0.52, 'botanical', { seed: 8 }, '#2b1d14'], [0.7, 2.25, 0.34, 0.4, 'abstract', { seed: 6 }, '#8f7742'], [0.13, 1.38, 0.24, 0.3, 'abstract', { seed: 3 }, '#2b1d14'], [0.46, 1.32, 0.34, 0.26, 'pichwai', { seed: 9 }, '#2b1d14']]), '#b56c48'],
    ['statement', 'One large pichwai + two botanicals', galleryOpt([[0.5, 1.8, 1.2, 0.9, 'pichwai', { seed: 2 }, '#5a3a24'], [0.12, 1.75, 0.3, 0.42, 'botanical', { seed: 5 }], [0.88, 1.75, 0.3, 0.42, 'botanical', { seed: 7 }]]), '#994c3b'],
  ]);

  const benchAW = (kind) => (ctx) => {
    const root = group('pas-bench'); const f = frAW(ctx); root.add(f.g); const u = f.L * 0.5, L = 1.3, D = 0.3, g = group('b', [u, 0, D / 2 + 0.01]);
    if (kind === 'teak') { g.add(rbox(L, 0.05, D, 0.02, MAT.teak(), [0, 0.4, 0])); for (const sx of [-1, 1]) { g.add(box(0.05, 0.4, D - 0.04, MAT.teak(), [sx * (L / 2 - 0.1), 0, 0])); } g.add(box(L - 0.2, 0.03, 0.04, MAT.teak(), [0, 0.12, 0])); f.add(rbox(L - 0.1, 0.04, D - 0.04, 0.02, fab('#a7653f', 'rough_linen'), [u, 0.45, D / 2 + 0.01])); }
    else if (kind === 'cane') { g.add(rbox(L, 0.06, D, 0.02, MAT.wood('#6a4228'), [0, 0.38, 0])); g.add(box(L - 0.1, 0.1, D - 0.04, MAT.cane(), [0, 0.28, 0])); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.02, 0.014, 0.38, MAT.wood('#6a4228'), [sx * (L / 2 - 0.05), 0, sz * (D / 2 - 0.05)], 8)); }
    else { g.add(glb('painted_wooden_bench', { pos: [0, 0], y: 0, w: 1.35, ry: 0 })); }
    f.add(g); return root;
  };
  layer('furn.pas.bench', G, S.pas, 'Narrow bench', [
    ['teak', 'Teak bench with rust seat pad', benchAW('teak'), '#795038'],
    ['cane', 'Cane-slat bench', benchAW('cane'), '#c9a56a'],
    ['painted', 'Painted wooden bench', benchAW('painted'), '#8a3a2a'],
  ]);
  layer('decor.pas.accent', G, S.pas, 'Bench styling', [
    ['lamp', 'Lamp, books & brass bowl', (ctx) => { const root = group('pas-acc'); const f = frAW(ctx); root.add(f.g); const u = f.L * 0.5; f.add(glb('brass_pot_02', { pos: [u + 0.4, 0.2], y: 0.45, h: 0.2 })); f.add(glb('wicker_basket_02', { pos: [u - 0.35, 0.2], y: 0.45, h: 0.18 })); f.add(rbox(0.32, 0.02, 0.18, 0.005, fab('#c9a56a', 'rough_linen'), [u, 0.5, 0.2])); return root; }, '#ae9058'],
    ['baskets', 'Floor baskets', (ctx) => { const root = group('pas-acc'); const f = frAW(ctx); root.add(f.g); const u = f.L * 0.5; f.add(glb('wicker_basket_01', { pos: [u - 0.95, 0.35], y: 0, h: 0.4 })); f.add(glb('wicker_basket_02', { pos: [u + 0.95, 0.3], y: 0, h: 0.34 })); return root; }, '#b79a68'],
  ]);
  layer('decor.pas.plant', G, S.pas, 'Plants', [
    ['lush', 'Fern & palm', (ctx) => { const root = group('pas-plants'); const f = frAW(ctx); root.add(f.g); f.add(glb('potted_plant_01', { pos: [0.3, 0.4], y: 0, h: 1.5 })); f.add(glb('potted_plant_02', { pos: [f.L - 0.15, 0.3], y: 0, h: 0.8 })); return root; }, '#515c40'],
    ['tall', 'Tall clay-pot plant', (ctx) => { const root = group('pas-plants'); const f = frAW(ctx); root.add(f.g); f.add(glb('potted_plant_04', { pos: [0.35, 0.4], y: 0, h: 1.15 })); return root; }, '#6f7f4a'],
    ['planter', 'Terracotta planters', (ctx) => { const root = group('pas-plants'); const f = frAW(ctx); root.add(f.g); f.add(glb('planter_pot_clay', { pos: [0.35, 0.4], y: 0, h: 0.5 })); f.add(glb('potted_plant_02', { pos: [0.35, 0.4], y: 0.3, h: 1.0 })); return root; }, '#b0603f'],
  ]);
  const passRunner = (name, args, w, len) => (ctx) => { const root = group('pas-rug'); const a = ctx.B(120, 1050), b = ctx.B(395, 938); const c = lerp2(a, b, 0.5); const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); const g = group('r', [c[0], F0, c[1]], -ang); g.add(rugMesh({ w: len, d: w, name, args, pos: [0, 0], y: 0 })); root.add(g); return root; };
  layer('furn.pas.runner', G, S.pas, 'Passage runner', [
    ['persian', 'Red Persian runner', (ctx) => { const root = group('pas-rug'); const a = ctx.B(120, 1050), b = ctx.B(395, 938); const c = lerp2(a, b, 0.5); const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); const g = group('r', [c[0], F0, c[1]], -ang); const t = proc('rug', { bg: '#7a2f26', a: '#d9c8a0', b: INDIGO, c: TERRA, w: 512, h: 1536 }).clone(); t.needsUpdate = true; t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; g.add(mesh(new THREE.BoxGeometry(3.5, 0.012, 0.95), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }), [0, 0.006, 0], 0, false)); root.add(g); return root; }, '#7a2f26'],
    ['dhurrie', 'Olive & ivory dhurrie runner', passRunner('dhurrie', { bg: '#e8dcc2', a: OLIVE, b: TERRA }, 0.9, 3.4), OLIVE],
    ['jute', 'Natural jute runner', passRunner('jute', {}, 0.9, 3.4), '#b79a68'],
  ]);
  layer('light.pas', G, S.pas, 'Passage lighting', [
    ['lowglare', 'Picture lights + low-glare downlights', (ctx) => { const root = group('pas-light'); const f = frAW(ctx); root.add(f.g); pictureLight(ctx, f, f.L * 0.2, 2.45, { intensity: 2.2 }); pictureLight(ctx, f, f.L * 0.8, 2.45, { intensity: 2.2 }); root.add(recessed(ctx, [ctx.B(260, 1020), ctx.B(420, 950)], 0, { intensity: 3.5 })); return root; }, '#ae9058'],
    ['sconces', 'Brass wall sconces ×3', (ctx) => { const root = group('pas-light'); const f = frAW(ctx); root.add(f.g); for (const t of [0.12, 0.5, 0.88]) wallLight(ctx, f, f.L * t, 1.7, { intensity: 3 }); return root; }, '#ae9058'],
    ['lantern', 'Lantern pendant + downlights', (ctx) => { const root = group('pas-light'); const p = ctx.B(300, 1000); const g = group('l', [p[0], C0, p[1]]); g.add(cyl(0.004, 0.004, 0.9, dark(), [0, -0.9, 0], 6)); g.add(glb('lantern_chandelier_01', { pos: [0, 0], y: -1.6, h: 0.7 })); root.add(g); fixture(ctx, [p[0], C0 - 1.3, p[1]], { parent: g, local: [0, -1.3, 0], intensity: 10, distance: 8, color: 0xffcf94 }); root.add(recessed(ctx, [ctx.B(420, 950), ctx.B(180, 1050)], 0, { intensity: 3 })); return root; }, '#c58f4a'],
  ]);

  // ================================================================================================ PORCH
  const frPorch = (c) => wallFrame(c, [1245, 548], [1300, 798], [1380, 650], { off: 0.12 });   // outside face of the entrance wall
  layer('furn.porch.bench', G, S.porch, 'Porch bench', [
    ['teak', 'Teak slat bench', (ctx) => { const root = group('porch-bench'); const f = wallFrame(ctx, [1395, 475], [1225, 548], [1330, 640], { off: 0.2 }); root.add(f.g); const u = f.L * 0.5, L = 1.5, D = 0.45; const g = group('b', [u, 0, D / 2]); const w = MAT.teak(); for (let i = 0; i < 6; i++) g.add(box(L, 0.03, 0.065, w, [0, 0.43, -D / 2 + 0.04 + i * 0.075])); for (const sx of [-1, 1]) { g.add(box(0.05, 0.43, D, w, [sx * (L / 2 - 0.05), 0, 0])); g.add(box(0.05, 0.4, 0.05, w, [sx * (L / 2 - 0.05), 0.43, -D / 2 + 0.03])); } for (let i = 0; i < 3; i++) g.add(box(L, 0.05, 0.03, w, [0, 0.7 + i * 0.12, -D / 2])); f.add(g); return root; }, '#795038'],
    ['painted', 'Painted wooden bench', (ctx) => { const root = group('porch-bench'); const f = wallFrame(ctx, [1395, 475], [1225, 548], [1330, 640], { off: 0.2 }); root.add(f.g); f.add(glb('painted_wooden_bench', { pos: [f.L * 0.5, 0.3], y: 0, w: 1.5 })); return root; }, '#8a3a2a'],
    ['chairs', 'Two cane chairs & side table', (ctx) => { const root = group('porch-bench'); const f = wallFrame(ctx, [1395, 475], [1225, 548], [1330, 640], { off: 0.2 }); root.add(f.g); for (const du of [-0.55, 0.55]) { const c = caneChair('#6a4228', '#d9ccb0'); c.position.set(f.L * 0.5 + du, 0, 0.45); f.add(c); } f.add(cyl(0.22, 0.2, 0.5, MAT.wood('#6a4228'), [f.L * 0.5, 0, 0.4])); return root; }, '#c9a56a'],
  ]);
  layer('decor.porch.planters', G, S.porch, 'Planters', [
    ['clay', 'Terracotta pots', (ctx) => { const root = group('porch-planters'); for (const [p, h, n] of [[ctx.B(1262, 590), 1.2, 'potted_plant_02'], [ctx.B(1288, 762), 1.0, 'potted_plant_02'], [ctx.B(1385, 772), 0.8, 'potted_plant_01']]) root.add(glb(n, { pos: p, y: F0, h })); return root; }, '#b0603f'],
    ['boxes', 'Timber planter boxes', (ctx) => { const root = group('porch-planters'); for (const [p, ry] of [[ctx.B(1292, 572), -1.3], [ctx.B(1315, 778), 0.3]]) { root.add(glb('planter_box_01', { pos: p, y: F0, w: 1.1, ry })); const gr = branches(9, 0.5, 0.3, 21); gr.position.set(p[0], F0 + 0.3, p[1]); root.add(gr); } return root; }, '#795038'],
    ['agave', 'White pots with agave', (ctx) => { const root = group('porch-planters'); for (const [p, h] of [[ctx.B(1262, 590), 0.9], [ctx.B(1288, 762), 0.9], [ctx.B(1385, 772), 0.7]]) root.add(glb('potted_plant_04', { pos: p, y: F0, h })); return root; }, '#cfcfc4'],
  ]);
  layer('light.porch', G, S.porch, 'Porch lantern', [
    ['lantern', 'Hanging brass lantern', (ctx) => { const root = group('porch-light'); const p = ctx.B(1330, 650); const g = group('l', [p[0], C0, p[1]]); g.add(cyl(0.004, 0.004, 0.6, dark(), [0, -0.6, 0], 6)); g.add(glb('Lantern_01', { pos: [0, 0], y: -1.1, h: 0.5 })); root.add(g); fixture(ctx, [p[0], C0 - 0.85, p[1]], { parent: g, local: [0, -0.85, 0], intensity: 8, distance: 7, color: 0xffcf94 }); return root; }, '#ae9058'],
    ['diya', 'Brass diya lantern', (ctx) => { const root = group('porch-light'); const p = ctx.B(1330, 650); const g = group('l', [p[0], C0, p[1]]); g.add(cyl(0.004, 0.004, 0.8, dark(), [0, -0.8, 0], 6)); g.add(glb('brass_diya_lantern', { pos: [0, 0], y: -1.3, h: 0.5 })); root.add(g); fixture(ctx, [p[0], C0 - 1.05, p[1]], { parent: g, local: [0, -1.05, 0], intensity: 8, distance: 7, color: 0xffb870 }); return root; }, '#c58f4a'],
    ['pair', 'Pair of rattan pendants', (ctx) => { const root = group('porch-light'); for (const p of [ctx.B(1320, 590), ctx.B(1360, 720)]) root.add(pendant(ctx, p, { fl: 0, drop: 0.9, r: 0.22, color: '#d9c08a', intensity: 7, dist: 6 })); return root; }, '#d9c08a'],
  ]);
  layer('decor.porch.mat', G, S.porch, 'Doormat', [
    ['coir', 'Coir doormat', (ctx) => { const root = group('porch-mat'); const f = frPorch(ctx); root.add(f.g); f.add(rbox(1.2, 0.025, 0.7, 0.008, new THREE.MeshStandardMaterial({ map: proc('jute', { color: '#a58a58' }), roughness: 1 }), [f.at([1285, 665])[0], 0, 0.5])); return root; }, '#a58a58'],
    ['stripe', 'Striped cotton dhurrie', (ctx) => { const root = group('porch-mat'); const f = frPorch(ctx); root.add(f.g); f.add(rugMesh({ w: 1.5, d: 0.9, name: 'dhurrie', args: { bg: '#e8dcc2', a: OLIVE, b: RUST }, pos: [f.at([1285, 665])[0], 0.55], y: 0 })); return root; }, RUST],
  ]);

  // ================================================================================================ TV-ROOM DECK
  layer('furn.deck.set', G, S.deck, 'Outdoor lounge set', [
    ['bistro', 'Teak outdoor table & chairs', (ctx) => { const root = group('deck-set'); const f = wallFrame(ctx, [430, 455], [748, 207], [560, 300], { off: 0.3 }); root.add(f.g); f.add(glb('outdoor_table_chair_set_01', { pos: [f.L * 0.7, 0.95], y: 0, w: 1.7, ry: Math.PI / 2 })); return root; }, '#795038'],
    ['lounge', 'Cane lounge chairs & side table', (ctx) => { const root = group('deck-set'); const f = wallFrame(ctx, [430, 455], [748, 207], [560, 300], { off: 0.3 }); root.add(f.g); const cc = [f.L * 0.35, 0.95], c2 = [f.L * 0.7, 0.95]; for (const p of [cc, c2]) { const c = caneChair('#5a3a24', '#e4d7bd'); c.position.set(p[0], 0, p[1]); c.rotation.y = Math.PI; c.scale.setScalar(1.15); f.add(c); } f.add(cyl(0.25, 0.22, 0.5, MAT.wood('#6a4228'), [(cc[0] + c2[0]) / 2, 0, 0.95])); f.add(cyl(0.27, 0.27, 0.03, MAT.teak(), [(cc[0] + c2[0]) / 2, 0.5, 0.95])); return root; }, '#c9a56a'],
    ['daybed', 'Teak daybed with olive cushions', (ctx) => { const root = group('deck-set'); const f = wallFrame(ctx, [430, 455], [748, 207], [560, 300], { off: 0.3 }); root.add(f.g); const g = group('d', [f.L * 0.5, 0, 1.0]); g.add(box(2.0, 0.28, 0.9, MAT.teak(), [0, 0.1, 0])); g.add(rbox(1.94, 0.14, 0.84, 0.05, fab('#e4dccb', 'rough_linen'), [0, 0.38, 0])); for (let i = 0; i < 3; i++) g.add(rbox(0.46, 0.4, 0.14, 0.06, fab(i % 2 ? OLIVE : RUST), [-0.6 + i * 0.6, 0.6, -0.3])); f.add(g); return root; }, '#515c40'],
  ]);
  const dk = (ctx, u, v) => { const A = ctx.B(278, 372), B = ctx.B(650, 78), D = ctx.B(430, 455); return [A[0] + u * (B[0] - A[0]) + v * (D[0] - A[0]), A[1] + u * (B[1] - A[1]) + v * (D[1] - A[1])]; };
  const DECK_YAW = Math.atan2(294, 372);
  layer('decor.deck.planters', G, S.deck, 'Deck planters', [
    ['pots', 'Clay pots & palms', (ctx) => { const root = group('deck-plants'); root.add(glb('potted_plant_02', { pos: dk(ctx, 0.07, 0.3), y: F0, h: 1.4 })); root.add(glb('potted_plant_02', { pos: dk(ctx, 0.93, 0.3), y: F0, h: 1.3 })); root.add(glb('potted_plant_01', { pos: dk(ctx, 0.62, 0.14), y: F0, h: 1.0 })); return root; }, '#b0603f'],
    ['boxes', 'Planter boxes', (ctx) => { const root = group('deck-plants'); for (const u of [0.28, 0.72]) { const p = dk(ctx, u, 0.1); root.add(glb('planter_box_02', { pos: p, y: F0, w: 1.3, ry: DECK_YAW })); const gr = branches(9, 0.5, 0.3, 11 + Math.round(u * 10)); gr.position.set(p[0], F0 + 0.28, p[1]); root.add(gr); } return root; }, '#795038'],
    ['agave', 'White pots with agave', (ctx) => { const root = group('deck-plants'); for (const [u, v, h] of [[0.07, 0.3, 0.9], [0.93, 0.3, 0.9], [0.6, 0.12, 0.7]]) root.add(glb('potted_plant_04', { pos: dk(ctx, u, v), y: F0, h })); return root; }, '#cfcfc4'],
  ]);
  layer('decor.deck.lanterns', G, S.deck, 'Lanterns', [
    ['brass', 'Brass diya lanterns', (ctx) => { const root = group('deck-lanterns'); for (const p of [dk(ctx, 0.3, 0.45), dk(ctx, 0.72, 0.4)]) { root.add(glb('brass_diya_lantern', { pos: p, y: F0, h: 0.5 })); fixture(ctx, [p[0], F0 + 0.4, p[1]], { parent: root, local: [p[0], F0 + 0.4, p[1]], intensity: 2.5, distance: 4, color: 0xffb870 }); } return root; }, '#ae9058'],
    ['oil', 'Vintage oil lamps', (ctx) => { const root = group('deck-lanterns'); for (const p of [dk(ctx, 0.3, 0.45), dk(ctx, 0.72, 0.4)]) { root.add(glb('Lantern_01', { pos: p, y: F0, h: 0.4 })); fixture(ctx, [p[0], F0 + 0.35, p[1]], { parent: root, local: [p[0], F0 + 0.35, p[1]], intensity: 2.5, distance: 4, color: 0xffb870 }); } return root; }, '#7a6335'],
  ]);
}
