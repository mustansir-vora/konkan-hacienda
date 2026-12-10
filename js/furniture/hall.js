// Ground floor – main family hall (living), dining, aquarium & bar.  Layout: Discussed_Furniture "Option 2" (organic curved seating, circled by client).
// Plan coordinates below are in the label space of the GF Option-1/2 crops (ctx.A(x,y) -> world).
import * as THREE from 'three';
import { proc } from '../materials.js';
import { MAT, F0, C0, box, rbox, cyl, sphere, mesh, group, add, glb, rugMesh, artFrame, curvedSofa, sofaRun, cabinetRun, pendant, ceilingFan, recessed, fixture, layer, sector, deg, dist2, lerp2, toward } from './kit.js';

const ryAlong = (a, b) => -Math.atan2(b[1] - a[1], b[0] - a[0]);
const faceTo = (from, to) => toward(from, to);

// colours from the "colour story"
const OAT = '#cfc2ab', IVORY = '#e9e1d0', SAGE = '#939781', TERRA = '#b56c48', INDIGO = '#253e70', TEAK = '#795038', BRASS = '#ae9058';

export function registerHall() {
  const G = 'Furniture & decor', SUB = 'Main family hall';
  // ---------------------------------------------------------------- sofas
  const sofaSet = (fabric, mkMat) => (ctx) => {
    const A = ctx.A, g = group('hall-sofas'); const mat = mkMat(); const base = MAT.wood('#7a4c2e');
    // east curved unit wrapping the coffee table
    g.add(curvedSofa({ center: A(1090, 745), r: 1.95, depth: 0.95, a0: deg(-82), a1: deg(52), mat, base, y: F0, cushions: 3 }));
    // west run along the niche wall with chaise end
    g.add(sofaRun({ a: A(940, 1010), b: A(812, 765), y: F0, depth: 0.95, mat, base, arms: [true, false], pillows: [[0.2, '#939781'], [0.45, '#b56c48']], radius: 0.12 }));
    const ch = A(930, 1030), ch2 = A(985, 960); g.add(rbox(0.95, 0.4, 1.15, 0.12, mat, [(ch[0] + ch2[0]) / 2 + 0.05, F0 + 0.12, (ch[1] + ch2[1]) / 2 - 0.1], ryAlong(A(812, 765), A(940, 1010)) - 0.0));
    return g;
  };
  layer('furn.hall.sofa', G, SUB, 'Family sofa (curved modular)', [
    ['oat', 'Oatmeal bouclé', sofaSet('oat', () => MAT.boucle(OAT)), OAT],
    ['ivory', 'Ivory bouclé', sofaSet('ivory', () => MAT.boucle('#efe9dc')), '#efe9dc'],
    ['sage', 'Sage linen', sofaSet('sage', () => MAT.fabric(SAGE, 'rough_linen')), SAGE],
    ['terracotta', 'Terracotta velvet', sofaSet('terra', () => MAT.velvet('#a85a3c')), '#a85a3c'],
    ['indigo', 'Indigo velvet', sofaSet('indigo', () => MAT.velvet('#2c4574')), '#2c4574'],
    ['leather', 'Tan leather', sofaSet('leather', () => MAT.leather('#d6a070')), '#a87a50'],
  ], { optional: true });

  // ---------------------------------------------------------------- accent chairs
  const chairs = (model, h, tint) => (ctx) => {
    const A = ctx.A, g = group('hall-chairs'); const c = A(1090, 800);
    for (const p of [A(1055, 600), A(860, 700), A(1185, 915)]) g.add(glb(model, { pos: p, y: F0, ry: faceTo(p, c), h, tint }));
    return g;
  };
  layer('furn.hall.chairs', G, SUB, 'Accent chairs (×3)', [
    ['modern', 'Modern arm chair', chairs('modern_arm_chair_01', 0.82), '#8c8f78'],
    ['midcentury', 'Mid-century lounge', chairs('mid_century_lounge_chair', 0.85), '#795038'],
    ['armchair', 'Classic arm chair', chairs('ArmChair_01', 0.9), '#b5ad99'],
    ['green', 'Green club chair', chairs('GreenChair_01', 0.85), '#515C40'],
  ]);

  // ---------------------------------------------------------------- tables
  layer('furn.hall.tables', G, SUB, 'Coffee & nesting tables', [
    ['sculptural', 'Sculptural stone & wood', (ctx) => { const A = ctx.A, g = group('tables'); const c = A(1112, 748); const st = MAT.stone('marble_01', '#d9cfba');
      g.add(rbox(1.15, 0.38, 0.9, 0.35, st, [c[0], F0, c[1]], deg(-20))); g.add(rbox(1.0, 0.04, 0.78, 0.02, MAT.wood('#6a4228'), [c[0], F0 + 0.38, c[1]], deg(-20)));
      const n1 = A(960, 845), n2 = A(1000, 890); g.add(cyl(0.38, 0.38, 0.46, MAT.wood('#8a5a38'), [n1[0], F0, n1[1]])); g.add(cyl(0.3, 0.3, 0.36, st, [n2[0], F0, n2[1]])); g.add(cyl(0.31, 0.31, 0.03, MAT.brass(), [n2[0], F0 + 0.36, n2[1]])); return g; }, '#d9cfba'],
    ['round_wood', 'Round teak tables', (ctx) => { const A = ctx.A, g = group('tables'); const c = A(1112, 748); g.add(glb('coffee_table_round_01', { pos: c, y: F0, w: 1.0 })); g.add(glb('side_table_01', { pos: A(960, 850), y: F0, h: 0.5 })); g.add(glb('side_table_tall_01', { pos: A(1000, 895), y: F0, h: 0.6 })); return g; }, '#795038'],
    ['modern', 'Modern coffee table', (ctx) => { const A = ctx.A, g = group('tables'); g.add(glb('modern_coffee_table_01', { pos: A(1112, 748), y: F0, w: 1.15, ry: deg(-20) })); g.add(glb('side_table_01', { pos: A(960, 850), y: F0, h: 0.5 })); return g; }, '#b5ad99'],
  ]);

  // ---------------------------------------------------------------- rug
  layer('furn.hall.rug', G, SUB, 'Area rug', [
    ['dhurrie', 'Ivory & indigo dhurrie', (ctx) => { const A = ctx.A; const g = group('rug'); g.add(rugMesh({ w: 4.8, d: 3.6, name: 'dhurrie', args: { bg: '#e8dcc2', a: '#253e70', b: '#b56c48' }, pos: [...A(1030, 860)].map((v, i) => v), y: F0, ry: ryAlong(A(660, 640), A(1163, 425)) })); return g; }, '#e8dcc2'],
    ['persian', 'Terracotta kilim', (ctx) => { const A = ctx.A; const g = group('rug'); g.add(rugMesh({ w: 4.6, d: 3.4, name: 'rug', args: { bg: '#7a2f26', a: '#d9c8a0', b: '#253e70', c: '#b56c48' }, pos: A(1030, 860), y: F0, ry: ryAlong(A(660, 640), A(1163, 425)) })); return g; }, '#7a2f26'],
    ['jute', 'Natural jute (round)', (ctx) => { const A = ctx.A; const g = group('rug'); g.add(rugMesh({ r: 2.2, name: 'jute', args: {}, pos: A(1030, 860), y: F0 })); return g; }, '#b79a68'],
  ]);

  // ---------------------------------------------------------------- console at niche + hall decor
  layer('furn.hall.console', G, SUB, 'Console by the niche', [
    ['classic', 'Carved teak console', (ctx) => { const A = ctx.A, g = group('console'); const p = A(785, 800); g.add(glb('ClassicConsole_01', { pos: p, y: F0, w: 1.0, ry: ryAlong(A(770, 880), A(660, 640)) + Math.PI / 2 })); return g; }, '#795038'],
    ['chinese', 'Lacquered console', (ctx) => { const A = ctx.A, g = group('console'); g.add(glb('chinese_console_table', { pos: A(785, 800), y: F0, w: 1.0, ry: ryAlong(A(770, 880), A(660, 640)) + Math.PI / 2 })); return g; }, '#8c3a2a'],
  ]);
  layer('decor.hall.plants', G, SUB, 'Plants', [
    ['lush', 'Lush potted plants', (ctx) => { const A = ctx.A, g = group('plants'); g.add(glb('potted_plant_01', { pos: A(1140, 480), y: F0, h: 1.5 })); g.add(glb('potted_plant_02', { pos: A(1290, 860), y: F0, h: 1.3 })); g.add(glb('potted_plant_04', { pos: A(895, 1065), y: F0, h: 1.2 })); return g; }, '#515C40'],
    ['palms', 'Tall palms in clay', (ctx) => { const A = ctx.A, g = group('plants'); g.add(glb('planter_pot_clay', { pos: A(1140, 480), y: F0, h: 0.5 })); g.add(glb('potted_plant_04', { pos: A(1290, 860), y: F0, h: 1.9 })); g.add(glb('potted_plant_02', { pos: A(895, 1065), y: F0, h: 1.6 })); return g; }, '#6f7f4a'],
  ]);
  layer('decor.hall.art', G, SUB, 'Wall art & mirror', [
    ['gallery', 'Botanical gallery', (ctx) => { const A = ctx.A, g = group('art'); const w = A(1050, 1005); g.add(glb('ornate_mirror_01', { pos: A(770, 700), y: F0 + 1.1, w: 0.9, ry: deg(63) })); return g; }, '#4a5a3a'],
    ['mirror', 'Antique mirror only', (ctx) => { const A = ctx.A, g = group('art'); g.add(glb('ornate_mirror_01', { pos: A(770, 700), y: F0 + 1.1, w: 0.9, ry: deg(63) })); return g; }, '#ae9058'],
  ]);

  // ---------------------------------------------------------------- dining
  const dAx = (A) => [A(1040, 1100), A(1320, 1030)]; // long axis of the dining table
  const chairProc = (kind) => () => {
    const g = group('chair'); const wood = MAT.wood('#6a4228'); const seat = kind === 'cane' ? MAT.fabric('#d9ccb0') : MAT.velvet('#515c40');
    for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.add(cyl(0.018, 0.014, 0.45, wood, [x, 0, z], 8));
    g.add(rbox(0.46, 0.06, 0.46, 0.03, wood, [0, 0.43, 0])); g.add(rbox(0.42, 0.06, 0.42, 0.03, seat, [0, 0.49, 0.0]));
    g.add(cyl(0.018, 0.016, 0.45, wood, [-0.2, 0.45, -0.22], 8)); g.add(cyl(0.018, 0.016, 0.45, wood, [0.2, 0.45, -0.22], 8));
    if (kind === 'cane') { g.add(rbox(0.4, 0.3, 0.025, 0.02, MAT.cane(), [0, 0.62, -0.22])); g.add(rbox(0.44, 0.035, 0.035, 0.015, wood, [0, 0.93, -0.22])); g.add(rbox(0.44, 0.035, 0.035, 0.015, wood, [0, 0.6, -0.22])); } else g.add(rbox(0.42, 0.34, 0.06, 0.05, seat, [0, 0.62, -0.22]));
    return g;
  };
  const diningTable = (kind) => (ctx) => {
    const A = ctx.A; const [p0, p1] = dAx(A); const c = lerp2(p0, p1, 0.5); const ang = ryAlong(p0, p1); const g = group('dining', [c[0], F0, c[1]], ang);
    const wood = kind === 'walnut' ? MAT.walnut() : kind === 'oak' ? MAT.oak() : MAT.wood('#8a5a38');
    g.add(rbox(3.4, 0.06, 1.1, 0.05, wood, [0, 0.69, 0])); g.add(rbox(0.5, 0.69, 0.9, 0.12, MAT.darkwood(), [-1.15, 0, 0])); g.add(rbox(0.5, 0.69, 0.9, 0.12, MAT.darkwood(), [1.15, 0, 0])); g.add(box(2.2, 0.08, 0.14, MAT.darkwood(), [0, 0.6, 0]));
    // chairs: 6 per side, front faces the table
    const type = kind === 'oak' ? 'cane' : kind === 'walnut' ? 'velvet' : 'cane';
    const mk = chairProc(type);
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) { const ch = mk(); ch.position.set(-1.28 + i * 0.85, 0, side * 0.82); ch.rotation.y = side < 0 ? Math.PI : 0; g.add(ch); }
    const e1 = mk(); e1.position.set(-1.95, 0, 0); e1.rotation.y = Math.PI / 2; g.add(e1); const e2 = mk(); e2.position.set(1.95, 0, 0); e2.rotation.y = -Math.PI / 2; g.add(e2);
    // table setting & indigo ceramics
    g.add(glb('antique_ceramic_vase_01', { pos: [0, 0], y: 0.72, h: 0.38 })); g.add(glb('ceramic_vase_02', { pos: [-0.9, 0.1], y: 0.72, h: 0.22 })); g.add(glb('wooden_bowl_01', { pos: [0.8, -0.1], y: 0.72, w: 0.3 }));
    return g;
  };
  layer('furn.dining.table', G, 'Dining room', 'Dining table & chairs', [
    ['teak', 'Solid teak, cane chairs', diningTable('teak'), '#8a5a38'],
    ['oak', 'Oak, cane chairs', diningTable('oak'), '#b98d57'],
    ['walnut', 'Walnut, olive velvet chairs', diningTable('walnut'), '#4a3324'],
  ]);
  layer('light.dining', G, 'Dining room', 'Dining lights', [
    ['rattan3', 'Three rattan pendants', (ctx) => { const A = ctx.A; const [p0, p1] = dAx(A); const g = group('dl'); for (const t of [0.2, 0.5, 0.8]) g.add(pendant(ctx, lerp2(p0, p1, t), { fl: 0, drop: 1.25, r: 0.32, color: '#d9c08a', intensity: 14 })); return g; }, '#d9c08a'],
    ['brass', 'Brass linear pendant', (ctx) => { const A = ctx.A; const [p0, p1] = dAx(A); const c = lerp2(p0, p1, 0.5); const g = group('dl', [c[0], C0, c[1]], ryAlong(p0, p1)); g.add(box(2.4, 0.04, 0.06, MAT.brass(), [0, -1.2, 0])); for (const x of [-0.9, 0, 0.9]) { g.add(cyl(0.003, 0.003, 1.2, MAT.plain('#222'), [x, -1.2, 0], 6)); } g.add(fixture(ctx, [c[0], C0 - 1.3, c[1]], { parent: g, local: [0, -1.3, 0], intensity: 22, distance: 9, bulb: 0.04 })); return g; }, '#ae9058'],
    ['chandelier', 'Brass chandelier', (ctx) => { const A = ctx.A; const [p0, p1] = dAx(A); const c = lerp2(p0, p1, 0.5); const g = group('dl'); g.add(glb('Chandelier_01', { pos: c, y: C0 - 1.0, h: 0.9 })); fixture(ctx, [c[0], C0 - 1.2, c[1]], { parent: g, intensity: 20, distance: 9 }); return g; }, '#ae9058'],
  ]);
  layer('furn.dining.service', G, 'Dining room', 'Service console', [
    ['drawer', 'Teak drawer cabinet', (ctx) => { const A = ctx.A, g = group('svc'); const p = A(1050, 1190); g.add(glb('drawer_cabinet', { pos: p, y: F0, w: 0.95, ry: deg(190) })); g.add(glb('brass_vase_02', { pos: p, y: F0 + 0.9, h: 0.3 })); return g; }, '#795038'],
    ['modern', 'Modern wooden cabinet', (ctx) => { const A = ctx.A, g = group('svc'); g.add(glb('modern_wooden_cabinet', { pos: A(1050, 1190), y: F0, w: 1.1, ry: deg(190) })); return g; }, '#8a5a38'],
  ]);

  // ---------------------------------------------------------------- aquarium & bar (south wall)
  const wallW = (ctx) => ctx.house.px; // unused
  const seg = (ctx, s0, s1) => { const W = [-7.2, 7.8], E = [-0.2, 4.8]; const dn = Math.hypot(E[0] - W[0], E[1] - W[1]); const d = [(E[0] - W[0]) / dn, (E[1] - W[1]) / dn]; const pt = (s) => [W[0] + d[0] * s, W[1] + d[1] * s]; return { a: pt(s1), b: pt(s0), pt, d, n: [-d[1] * -1 * -1, 0] }; };
  const aquarium = (style) => (ctx) => {
    const g = group('aquarium'); const { a, b } = seg(ctx, 1.75, 4.6); const joinery = ctx.mats.slot('joinery.bar'); const L = dist2(a, b);
    g.add(cabinetRun(ctx, { a, b, y: F0, h: 0.8, depth: 0.62, side: 1, mat: joinery, top: MAT.stone('marble_01', '#d9d2c2'), pull: false }));
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = -dz, nz = dx; const mid = [(a[0] + b[0]) / 2 + nx * 0.34, (a[1] + b[1]) / 2 + nz * 0.34];
    const tank = group('tank', [mid[0], F0 + 0.84, mid[1]], Math.atan2(-dz, dx)); const TL = L - 0.2;
    tank.add(box(TL, 1.25, 0.5, new THREE.MeshStandardMaterial({ color: 0x2f8f9a, transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }), [0, 0.02, 0])).children[0].castShadow = false;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(TL, 1.25), new THREE.MeshStandardMaterial({ map: proc('aquarium'), color: 0xffffff, emissive: 0x2d9fb0, emissiveIntensity: 0.25 })); back.position.set(0, 0.65, -0.255); tank.add(back);
    const sand = box(TL - 0.04, 0.07, 0.46, MAT.plain('#c9b690', 1), [0, 0.03, 0]); tank.add(sand);
    for (let i = 0; i < 7; i++) { const r = 0.07 + (i % 3) * 0.05; const rock = sphere(r, MAT.plain('#6e6a60', 0.95), [-TL / 2 + 0.3 + i * (TL / 7.2), 0.09 + r * 0.5, (i % 2 ? 0.1 : -0.08)], 1.4, 0.8, 1); tank.add(rock); }
    const fishCols = ['#e8782e', '#f2c230', '#3a78c4', '#e8e4d6']; for (let i = 0; i < (style === 'reef' ? 14 : 8); i++) { const f = group('fish', [-TL / 2 + 0.2 + ((i * 0.37) % 1) * (TL - 0.4), 0.35 + ((i * 0.53) % 0.7), ((i % 3) - 1) * 0.12], (i % 2) * Math.PI); const bodyM = new THREE.MeshStandardMaterial({ color: fishCols[i % 4], roughness: 0.4 }); f.add(sphere(0.04, bodyM, [0, 0, 0], 1.7, 0.8, 0.45)); const t = mesh(new THREE.ConeGeometry(0.03, 0.05, 6), bodyM, [-0.07, 0, 0]); t.rotation.z = Math.PI / 2; f.add(t); tank.add(f); }
    if (style === 'reef') for (let i = 0; i < 6; i++) { const c = mesh(new THREE.ConeGeometry(0.06 + (i % 3) * 0.02, 0.28 + (i % 2) * 0.12, 7), MAT.plain(['#d9627a', '#e08a3a', '#7b5ec7'][i % 3], 0.7), [-TL / 2 + 0.4 + i * (TL / 6.3), 0.2, -0.1]); tank.add(c); } else for (let i = 0; i < 9; i++) { const p = mesh(new THREE.ConeGeometry(0.035, 0.5 + (i % 3) * 0.1, 5), MAT.plain('#3e7a3a', 0.8), [-TL / 2 + 0.2 + i * (TL / 9), 0.3, -0.12 + (i % 2) * 0.2]); tank.add(p); }
    tank.add(box(TL + 0.04, 0.05, 0.54, MAT.steel(), [0, 1.28, 0])); // hood
    fixture(ctx, [mid[0], F0 + 2.0, mid[1]], { parent: tank, local: [0, 1.15, 0.1], color: 0x7fd4e6, intensity: 6, distance: 5, bulb: 0.0 });
    g.add(tank); return g;
  };
  layer('furn.bar.aquarium', G, 'Aquarium & bar', 'Aquarium', [
    ['planted', 'Planted freshwater tank', aquarium('planted'), '#3e7a3a'],
    ['reef', 'Coral reef tank', aquarium('reef'), '#d9627a'],
  ]);
  const bar = (stool) => (ctx) => {
    const g = group('bar'); const joinery = ctx.mats.slot('joinery.bar'); const A = seg(ctx, 4.7, 7.05); const a = A.a, b = A.b;
    g.add(cabinetRun(ctx, { a, b, y: F0, h: 1.05, depth: 0.55, side: 1, mat: joinery, top: MAT.stone('marble_01', '#d9d2c2'), topT: 0.05, topOver: 0.08, pull: true }));
    const L = dist2(a, b), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = -dz, nz = dx;
    // back-bar shelf of bottles/glasses on the wall
    const shelfC = [(a[0] + b[0]) / 2 + nx * 0.1, (a[1] + b[1]) / 2 + nz * 0.1]; g.add(box(L - 0.3, 0.035, 0.22, MAT.wood('#6a4228'), [shelfC[0], F0 + 1.55, shelfC[1]], Math.atan2(-dz, dx)));
    for (let i = 0; i < 4; i++) { const t = 0.15 + i * 0.22; g.add(glb('wine_bottles_01', { pos: [a[0] + (b[0] - a[0]) * t + nx * 0.1, a[1] + (b[1] - a[1]) * t + nz * 0.1], y: F0 + 1.58, h: 0.3, ry: Math.atan2(-dz, dx) })); if (i > 2) break; }
    g.add(glb('brass_goblets', { pos: [a[0] + (b[0] - a[0]) * 0.5 + nx * 0.3, a[1] + (b[1] - a[1]) * 0.5 + nz * 0.3], y: F0 + 1.09, w: 0.3 }));
    for (let i = 0; i < 3; i++) { const t = 0.2 + i * 0.3; const p = [a[0] + (b[0] - a[0]) * t + nx * 1.0, a[1] + (b[1] - a[1]) * t + nz * 1.0]; g.add(glb(stool, { pos: p, y: F0, h: 0.78, ry: Math.atan2(-nx, -nz) })); }
    return g;
  };
  layer('furn.bar.cabinet', G, 'Aquarium & bar', 'Bar counter & stools', [
    ['stools', 'Bar with round stools', bar('bar_chair_round_01'), '#394537'],
    ['wooden', 'Bar with wooden stools', bar('wooden_stool_01'), '#795038'],
  ]);
  layer('furn.bar.tall', G, 'Aquarium & bar', 'Tall storage unit', [
    ['unit', 'Full-height unit', (ctx) => { const g = group('tall'); const { a, b } = seg(ctx, 0.1, 1.65); g.add(cabinetRun(ctx, { a, b, y: F0, h: 2.45, depth: 0.55, side: 1, mat: ctx.mats.slot('joinery.bar'), pull: true, doors: 0.52 })); return g; }, '#394537'],
  ]);
  layer('light.hall', G, SUB, 'Living-area lighting', [
    ['pendants', 'Statement pendant + downlights', (ctx) => { const A = ctx.A, g = group('hl'); g.add(pendant(ctx, A(1060, 830), { fl: 0, drop: 1.1, r: 0.42, color: '#e8dcc2', intensity: 16, dist: 10 })); g.add(recessed(ctx, [A(850, 760), A(1180, 640), A(1260, 840), A(1000, 1020)], 0, { intensity: 4 })); return g; }, '#e8dcc2'],
    ['downlights', 'Downlights only', (ctx) => { const A = ctx.A, g = group('hl'); g.add(recessed(ctx, [A(850, 760), A(1060, 830), A(1180, 640), A(1260, 840), A(1000, 1020), A(960, 700)], 0, { intensity: 5 })); return g; }, '#fff0cf'],
  ]);
  layer('fans.hall', G, SUB, 'Ceiling fans', [
    ['two', 'Two timber-blade fans', (ctx) => { const A = ctx.A, g = group('fans'); g.add(ceilingFan(ctx, A(920, 820), 0)); g.add(ceilingFan(ctx, A(1230, 700), 0)); return g; }, '#6a4228'],
  ]);
}
