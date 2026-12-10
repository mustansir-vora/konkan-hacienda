// Shared furniture-building kit. Conventions:
//  * World coords in metres, Y up. All `pos` are [x, z] on the floor unless noted; floors: GF y=0.45, FF y=3.9.
//  * Rotation angles are radians about Y. face(a): a=0 -> front faces +Z, a=PI/2 -> +X, a=PI -> -Z, a=-PI/2 -> -X.
//  * Object origin = floor-level centre, so `g.position.set(x, floorY, z)`.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { pbr, proc } from '../materials.js';
import { model } from '../models.js';
import { registerLayer } from '../layers.js';

export const F0 = 0.45, F1 = 3.9, C0 = 3.65, C1 = 6.9;
export const FY = (fl) => (fl === 0 ? F0 : F1);
export const CY = (fl) => (fl === 0 ? C0 : C1);
export const toward = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]);
export const deg = (d) => (d * Math.PI) / 180;
export const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const dist2 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// ---- materials -----------------------------------------------------------------------------
export const MAT = {
  wood: (tint = '#8a5a38', o = {}) => pbr({ tex: 'wood_planks', size: 1.4, tint, rough: 0.6, ...o }),
  teak: () => pbr({ tex: 'teak_veneer', size: 1.2, tint: '#9a6c48', rough: 0.55 }),
  darkwood: () => pbr({ tex: 'dark_wood', size: 1.2, rough: 0.55 }),
  walnut: () => pbr({ tex: 'walnut_veneer', size: 1.2, rough: 0.5 }),
  oak: () => pbr({ tex: 'oak_veneer_01', size: 1.2, rough: 0.55 }),
  fabric: (c, tex = 'rough_linen', o = {}) => pbr({ tex, size: 0.8, tint: c, rough: 1, exact: true, ...o }),
  boucle: (c = '#d8cdb8') => pbr({ tex: 'poly_wool_herringbone', size: 0.45, tint: c, rough: 1, normal: 2.2, exact: true }),
  velvet: (c) => pbr({ tex: 'velour_velvet', size: 0.6, tint: c, rough: 0.85, exact: true }),
  leather: (c = '#7a4a2a') => pbr({ tex: 'brown_leather', size: 0.8, tint: c, rough: 0.5, exact: true }),
  brass: () => pbr({ tint: '#AE9058', rough: 0.3, metal: 1 }),
  steel: () => pbr({ tint: '#15171a', rough: 0.45, metal: 0.8 }),
  plain: (c, rough = 0.6, metal = 0) => pbr({ tint: c, rough, metal }),
  stone: (tex = 'marble_01', tint = '#e8e2d6') => pbr({ tex, size: 1.6, tint, rough: 0.35 }),
  cane: (c = '#c9a56a') => pbr({ map: proc('cane', { color: c }), rough: 0.8, tint: '#ffffff', side: THREE.DoubleSide }),
  glass: () => new THREE.MeshPhysicalMaterial({ color: 0xeaf4f0, roughness: 0.03, metalness: 0, transmission: 0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
  ceramic: (c = '#f1ede4') => pbr({ tint: c, rough: 0.25 }),
  emissive: (c = 0xffe2b0, i = 2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.6 }),
  rug: (name, args, rep = 1) => { const t = proc(name, args); return pbr({ map: t, rough: 1, tint: '#ffffff' }); },
};

// ---- primitives ------------------------------------------------------------------------------
const shadowy = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };
export function mesh(geo, mat, pos = [0, 0, 0], ry = 0, cast = true) { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.y = ry; return shadowy(m, cast); }
/** box with bottom at pos.y */
export function box(w, h, d, mat, pos = [0, 0, 0], ry = 0) { return mesh(new THREE.BoxGeometry(w, h, d), mat, [pos[0], pos[1] + h / 2, pos[2]], ry); }
export function rbox(w, h, d, r, mat, pos = [0, 0, 0], ry = 0) { return mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)), mat, [pos[0], pos[1] + h / 2, pos[2]], ry); }
export function cyl(rt, rb, h, mat, pos = [0, 0, 0], seg = 28) { return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, [pos[0], pos[1] + h / 2, pos[2]]); }
export function sphere(r, mat, pos = [0, 0, 0], sx = 1, sy = 1, sz = 1) { const m = mesh(new THREE.SphereGeometry(r, 28, 18), mat, pos); m.scale.set(sx, sy, sz); return m; }
export function group(name, pos, ry = 0) { const g = new THREE.Group(); g.name = name; if (pos) g.position.set(...pos); g.rotation.y = ry; return g; }
export const add = (g, ...c) => { c.flat().forEach((x) => x && g.add(x)); return g; };
/** Box lying along a->b (xz). */
export function span(a, b, w, h, mat, y = 0, thick = 0.05) { const L = dist2(a, b); const m = box(L, h, thick, mat, [(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2], -Math.atan2(b[1] - a[1], b[0] - a[0])); return m; }

/** thick sector (annulus segment) – used for curved sofas, curved counters, round-ended things. angles: radians, direction measured as atan2(dx,dz)-style via cos/sin(x,z). */
export function sector(rIn, rOut, a0, a1, h, mat, { center = [0, 0], y = 0, bevel = 0.03, steps = 40 } = {}) {
  const s = new THREE.Shape();
  // shape in (x, -z) plane then extruded in +z and rotated so extrusion goes up
  const pt = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
  const first = pt(rOut, a0); s.moveTo(first[0], first[1]);
  for (let i = 1; i <= steps; i++) { const p = pt(rOut, a0 + ((a1 - a0) * i) / steps); s.lineTo(p[0], p[1]); }
  for (let i = steps; i >= 0; i--) { const p = pt(rIn, a0 + ((a1 - a0) * i) / steps); s.lineTo(p[0], p[1]); }
  const geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(h - bevel * 2, 0.01), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 4 });
  geo.rotateX(-Math.PI / 2); // extrusion -> +Y, shape y -> -z  (so shape angle a maps to (cos a, -sin a) in xz)
  geo.translate(0, bevel, 0);
  const m = new THREE.Mesh(geo, mat); m.position.set(center[0], y, center[1]); return shadowy(m);
}

// ---- decor helpers -----------------------------------------------------------------------------
/** Floor rug. type: 'rug' | 'dhurrie' | 'jute' | 'blockprint' ; round if r given */
export function rugMesh({ w = 2.4, d = 1.6, r = 0, name = 'rug', args = {}, y = 0.012, pos, ry = 0, color }) {
  const t = proc(name, args).clone(); t.needsUpdate = true; t.repeat.set(1, 1);
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 1, color: color || 0xffffff });
  const geo = r ? new THREE.CylinderGeometry(r, r, 0.012, 48) : new THREE.BoxGeometry(w, 0.012, d);
  if (r) { const uv = geo.attributes.uv; /* cylinder top uv already planar */ }
  const m = mesh(geo, mat, [pos[0], y + 0.006, pos[1]], ry, false); m.receiveShadow = true; return m;
}
/** framed picture on a wall. pos [x,y,z] centre; ry facing direction (the picture's front faces `face(ry)`). */
export function artFrame({ w = 0.8, h = 1.0, pos, ry = 0, tex = 'botanical', args = {}, frame = '#2b1d14', mat: m0, depth = 0.035 }) {
  const g = group('art', pos, ry);
  const fm = new THREE.MeshStandardMaterial({ color: frame, roughness: 0.5 });
  const t = m0 ? null : proc(tex, args);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m0 || new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); pic.position.z = depth / 2 + 0.002; pic.receiveShadow = true;
  const fr = [mesh(new THREE.BoxGeometry(w + 0.07, 0.04, depth), fm, [0, h / 2 + 0.02, 0], 0, false), mesh(new THREE.BoxGeometry(w + 0.07, 0.04, depth), fm, [0, -h / 2 - 0.02, 0], 0, false), mesh(new THREE.BoxGeometry(0.04, h, depth), fm, [-w / 2 - 0.02, 0, 0], 0, false), mesh(new THREE.BoxGeometry(0.04, h, depth), fm, [w / 2 + 0.02, 0, 0], 0, false)];
  const back = mesh(new THREE.BoxGeometry(w, h, depth * 0.6), fm, [0, 0, 0], 0, false);
  return add(g, pic, fr, back);
}
/** Place a GLB. Returns group. y = absolute floor height. */
export function glb(name, { pos, y = 0, ry = 0, h, w, scale, tint, mat, onLoad }) { return model(name, { pos: [pos[0], y, pos[1]], rot: ry, fitHeight: h, fitWidth: w, scale, tint, mat, onLoad }); }

/** Row of cabinet doors along a->b. The cabinet sits on the LEFT of a->b when side=1 (normal = (-dz,dx)); side=-1 mirrors it. `depth` is perpendicular to the wall line. */
export function cabinetRun(ctx, { a, b, y = 0, h = 0.9, depth = 0.6, side = 1, mat, top, topT = 0.04, plinth = 0.1, doors = 0.55, pull = true, gap = 0.004, topOver = 0.02, topMat, pullY }) {
  if (side < 0) { [a, b] = [b, a]; }
  const L = dist2(a, b); const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; const nx = -dz, nz = dx;
  const g = group('cabinet-run'); const holder = new THREE.Group();
  holder.position.set((a[0] + b[0]) / 2 + (nx * depth) / 2, y, (a[1] + b[1]) / 2 + (nz * depth) / 2);
  holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(dx, 0, dz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)));
  const n = Math.max(1, Math.round(L / doors)); const w = L / n; const fh = h - plinth - (top ? topT : 0);
  holder.add(box(L, fh, depth - 0.03, mat, [0, plinth, -0.012]));
  holder.add(box(L - 0.04, plinth, depth - 0.08, MAT.plain('#1d1b18', 0.8), [0, 0, -0.02]));
  const py = pullY ?? (fh > 0.9 ? 1.0 : plinth + fh - 0.1);
  for (let i = 0; i < n; i++) {
    const cx = (i - (n - 1) / 2) * w;
    holder.add(box(w - gap * 2, fh - 0.01, 0.022, mat, [cx, plinth, depth / 2 - 0.02]));
    if (pull) { const hx = cx + (w / 2 - 0.07) * (i % 2 ? -1 : 1); holder.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 8), MAT.brass(), [hx, py, depth / 2 + 0.012], 0, false)); }
  }
  if (top) holder.add(box(L + topOver, topT, depth + topOver, topMat || top, [0, h - topT, 0.005]));
  g.add(holder); return g;
}
export function wallUnit(ctx, o) { return cabinetRun(ctx, { depth: 0.34, h: 0.75, plinth: 0, top: null, pull: true, ...o }); }

// ---- sofas, beds --------------------------------------------------------------------------------
/** Curved modular sofa along an arc. `a0..a1` in radians as measured by atan2(z,x) around `center` (so the sofa wraps around the point `center`).
 *  The open side (front) faces the centre. */
export function curvedSofa({ center, r = 2.2, depth = 0.95, a0, a1, seatH = 0.42, backH = 0.82, mat, base = MAT.wood('#8a5a38'), y = 0, cushions = 3 }) {
  const g = group('curved-sofa');
  // note sector(): shape angle a -> xz (cos a, -sin a). Our a is atan2(z,x) so use -a.
  const A0 = -a1, A1 = -a0;
  const rOut = r + depth / 2, rIn = r - depth / 2;
  g.add(sector(rIn, rOut, A0, A1, 0.18, base, { center, y: y + 0.12, bevel: 0.015 }));            // wooden base
  g.add(sector(rIn + 0.04, rOut - 0.02, A0, A1, seatH - 0.18, mat, { center, y: y + 0.28, bevel: 0.05 })); // seat
  g.add(sector(rOut - 0.28, rOut, A0, A1, backH - seatH + 0.1, mat, { center, y: y + seatH + 0.1, bevel: 0.06 })); // back
  // seat cushions: slightly raised wedges + scatter cushions
  const n = cushions * 2; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; const aa = (A0 + (A1 - A0) * t); const aw = (A1 - A0) / n * 0.94; g.add(sector(rIn + 0.05, rOut - 0.3, aa - aw / 2, aa + aw / 2, 0.1, mat, { center, y: y + seatH + 0.0, bevel: 0.035, steps: 4 })); }
  return g;
}
/** Straight sofa along a->b with the front on the LEFT of a->b. Arms optional. */
export function sofaRun({ a, b, y = 0, depth = 0.92, seatH = 0.44, backH = 0.84, mat, base = MAT.wood('#6a4228'), arms = [true, true], armW = 0.2, cushionW = 0.85, pillows = [], backCol, radius = 0.09 }) {
  const L = dist2(a, b); const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; const nx = -dz, nz = dx;
  const g = new THREE.Group(); g.position.set((a[0] + b[0]) / 2 + nx * depth / 2, y, (a[1] + b[1]) / 2 + nz * depth / 2);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(dx, 0, dz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)));
  const aw = (arms[0] ? armW : 0) + (arms[1] ? armW : 0); const inner = L - aw; const cx0 = (arms[0] ? armW : 0) - L / 2;
  g.add(box(L - 0.1, 0.1, depth - 0.1, base, [0, 0.06, 0]));
  g.add(rbox(L, seatH - 0.18, depth, radius, mat, [0, 0.16, 0]));
  g.add(rbox(L, backH - seatH + 0.1, 0.26, radius, mat, [0, seatH - 0.02, -depth / 2 + 0.13]));
  if (arms[0]) g.add(rbox(armW, backH * 0.72 - 0.16, depth, 0.07, mat, [-L / 2 + armW / 2, 0.16, 0]));
  if (arms[1]) g.add(rbox(armW, backH * 0.72 - 0.16, depth, 0.07, mat, [L / 2 - armW / 2, 0.16, 0]));
  const n = Math.max(1, Math.round(inner / cushionW)); const cw = inner / n;
  for (let i = 0; i < n; i++) { const cx = cx0 + cw * (i + 0.5); g.add(rbox(cw - 0.015, 0.15, depth - 0.3, 0.06, mat, [cx, seatH - 0.1, 0.1])); g.add(rbox(cw - 0.03, 0.36, 0.17, 0.07, backCol || mat, [cx, seatH + 0.05, -depth / 2 + 0.34], 0)); g.children[g.children.length - 1].rotation.x = -0.14; }
  pillows.forEach(([u, c, sz = 0.42]) => { const p = rbox(sz, sz * 0.9, 0.13, 0.06, MAT.fabric(c), [(u - 0.5) * (L - 0.3), seatH + 0.1, -depth / 2 + 0.42]); p.rotation.x = -0.28; g.add(p); });
  return g;
}
export function bed({ w = 1.8, l = 2.05, y = 0, frameMat, headMat, matt = MAT.fabric('#efe9dc'), linen = '#f3eee4', throwC = '#515C40', headH = 1.15, pillows = 4, base = 0.32, wallSide = -1 }) {
  const g = group('bed'); // headboard at local -z, foot toward +z, centre origin
  g.add(box(w + 0.1, base, l, frameMat, [0, y, 0]));
  g.add(rbox(w - 0.06, 0.26, l - 0.08, 0.06, matt, [0, y + base, 0.0]));
  g.add(rbox(w - 0.04, 0.05, l * 0.72, 0.02, MAT.fabric(linen), [0, y + base + 0.26, l * 0.12]));       // duvet
  g.add(rbox(w + 0.06, 0.045, 0.62, 0.02, MAT.fabric(throwC), [0, y + base + 0.285, l * 0.30]));        // throw
  g.add(rbox(w + 0.28, headH, 0.12, 0.03, headMat || frameMat, [0, y + 0.05, -l / 2 - 0.06]));
  const pw = (w - 0.2) / Math.min(pillows, 2); for (let i = 0; i < pillows; i++) { const row = i < 2 ? 0 : 1; const col = i % 2; g.add(rbox(Math.min(0.62, pw - 0.04), 0.14, 0.42, 0.06, MAT.fabric(row ? '#c9bba5' : linen), [(col - 0.5) * pw, y + base + 0.28 + row * 0.1, -l / 2 + 0.3 + row * 0.12], row ? 0.0 : 0.05)); }
  return g;
}

// ---- lights ---------------------------------------------------------------------------------------
/** Register a point-light fixture. The light is only active while `parent` (and its ancestors) are visible, so it follows its layer.
 *  world = [x,y,z] of the light; local = [x,y,z] of the bulb mesh inside `parent` (defaults to a bulb at `world`, i.e. parent at origin). */
export function fixture(ctx, world, { parent, local, color = 0xffd7a0, intensity = 10, distance = 8, bulb = 0 } = {}) {
  const a = bulb ? new THREE.Mesh(new THREE.SphereGeometry(bulb, 16, 12), ctx.bulbMat) : new THREE.Object3D();
  const l = local || world; a.position.set(l[0], l[1], l[2]); a.castShadow = false; a.userData.keep = true; if (parent) parent.add(a);
  ctx.lights.add({ x: world[0], y: world[1], z: world[2], color, intensity, distance, obj: a }); return a;
}
/** Round paper/rattan pendant hanging from ceiling. */
export function pendant(ctx, [x, z], { fl = 0, drop = 1.0, r = 0.3, color = '#e8dcc2', cord = '#1a1a1a', intensity = 14, dist = 9, flat = 1 } = {}) {
  const g = group('pendant', [x, CY(fl), z]);
  g.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, drop, 6), MAT.plain(cord), [0, -drop / 2, 0], 0, false));
  const sm = new THREE.MeshStandardMaterial({ color, roughness: 0.9, emissive: 0xffc27a, emissiveIntensity: 0.0 }); sm.userData.glow = true;
  const shade = mesh(new THREE.SphereGeometry(r, 28, 20), sm, [0, -drop - r * 0.4, 0], 0, false); shade.scale.y = flat; g.add(shade);
  fixture(ctx, [x, CY(fl) - drop - r * 0.4, z], { parent: g, local: [0, -drop - r * 0.4, 0], intensity, distance: dist, bulb: 0.05 });
  return g;
}
export function sconce(ctx, [x, y, z], ry = 0, { intensity = 4 } = {}) {
  const g = group('sconce', [x, y, z], ry); const plate = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 20), MAT.brass(), [0, 0, 0.01], 0, false); plate.rotation.set(Math.PI / 2, 0, 0); g.add(plate);
  const off = [Math.sin(ry) * 0.18, Math.cos(ry) * 0.18]; fixture(ctx, [x + off[0], y, z + off[1]], { parent: g, local: [0, 0, 0.1], color: 0xffcf94, intensity, distance: 5, bulb: 0.07 }); return g;
}
export function ceilingFan(ctx, [x, z], fl = 0, { drop = 0.35, span: s = 1.25 } = {}) {
  const g = group('fan', [x, CY(fl), z]); g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, drop, 10), MAT.plain('#2a2420', 0.5), [0, -drop / 2, 0], 0, false));
  const rot = group('rotor', [0, -drop, 0]); rot.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 24), MAT.plain('#2a2420', 0.4, 0.4), [0, 0, 0], 0, false));
  for (let i = 0; i < 4; i++) { const b = group('blade', [0, 0, 0], (i * Math.PI) / 2); b.add(mesh(new THREE.BoxGeometry(s / 2, 0.012, 0.16), MAT.wood('#6a4228'), [s / 4 + 0.1, 0, 0], 0, false)); rot.add(b); }
  g.add(rot); ctx.addFan(rot, 5); return g;
}
export function recessed(ctx, pts, fl = 0, { intensity = 5, distance = 6 } = {}) {
  const g = group('downlights'); for (const [x, z] of pts) { g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 20), ctx.bulbMat, [x, CY(fl) - 0.008, z], 0, false)); fixture(ctx, [x, CY(fl) - 0.4, z], { parent: g, local: [x, CY(fl) - 0.4, z], color: 0xffe0b4, intensity, distance }); } return g;
}

// ---- registration shortcut ---------------------------------------------------------------------------
/** layer('Furniture', 'Main hall', 'Sofa', [[id,label,builder,swatch?]...], {optional, default}) */
export function layer(id, group, sub, label, opts, { optional = true, def } = {}) {
  registerLayer({ id, group, sub, label, optional, default: def ?? opts[0][0], options: opts.map(([oid, olabel, build, swatch]) => ({ id: oid, label: olabel, swatch, build })) });
}
/** Common room-local frame helper: converts (u,v) offsets in a rotated frame to world xz. */
export function frame(origin, angle) { const c = Math.cos(angle), s = Math.sin(angle); return (u, v) => [origin[0] + u * c - v * s, origin[1] + u * s + v * c]; }
