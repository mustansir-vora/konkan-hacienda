// Finishes: floors, wall paint, ceilings, joinery colours, tiles, exterior. All are switchable layers.
// Palette = "A shared colour story" (Interior Concept deck p2) + cupboard schedule (p23).
import * as THREE from 'three';
import { registerLayer } from './layers.js';
import { pbr } from './materials.js';
import { pip } from './house.js';
import { LV } from './house.js';

export const PALETTE = [
  ['ivory', 'Ivory', '#EDE6D8'], ['oat', 'Oat', '#C9BBA5'], ['sage', 'Sage', '#939781'], ['mango', 'Mango leaf', '#515C40'],
  ['laterite', 'Laterite', '#994C3B'], ['terracotta', 'Terracotta', '#B56C48'], ['teak', 'Teak', '#795038'], ['brass', 'Brass', '#AE9058'],
  ['petrol', 'Petrol', '#365C68'], ['indigo', 'Indigo', '#253E70'], ['stone', 'Stone', '#A4AAA4'], ['deepolive', 'Deep olive', '#343D2D'],
  ['dustysage', 'Dusty sage', '#A4A58D'], ['mushroom', 'Mushroom', '#B5AD99'], ['sand', 'Sand', '#C4B49A'], ['tobacco', 'Tobacco', '#89634C'],
  ['heritage', 'Heritage olive', '#737E60'], ['forest', 'Forest olive', '#394537'], ['white', 'Warm white', '#F4EFE6'],
];
const P = Object.fromEntries(PALETTE.map(([id, label, hex]) => [id, { id, label, hex }]));
const pal = (ids) => ids.map((i) => P[i]);
export const swatchOpt = (c, makeSet) => ({ id: c.id, label: c.label, swatch: c.hex, set: makeSet(c) });

const FLOORS = [
  ['flag_olive', 'Flagstone – olive-grey', { tex: 'stone_tiles', size: 3, rough: 1, normal: 1 }, '#6f7566'],
  ['flag_grey', 'Flagstone – grey', { tex: 'stone_tiles_02', size: 3, rough: 1 }, '#8a8c88'],
  ['flag_dark', 'Dark slate', { tex: 'monastery_stone_floor', size: 2.5 }, '#4a4743'],
  ['flag_warm', 'Warm stone paving', { tex: 'stone_pathway', size: 2.5 }, '#8d7a62'],
  ['slate_brown', 'Brown slate', { tex: 'slate_floor_02', size: 2.5 }, '#7c5b3c'],
  ['marble_beige', 'Beige marble', { tex: 'marble_01', size: 1.8, rough: 0.55 }, '#d8cdb8'],
  ['marble_grey', 'Grey marble', { tex: 'marble_01', size: 1.8, rough: 0.5, tint: '#a9adb0' }, '#a2a6a8'],
  ['terracotta', 'Terracotta tiles', { tex: 'terracotta_floor_tiles', size: 2 }, '#9a4f35'],
  ['terrazzo', 'Terrazzo', { tex: 'terrazzo_tiles', size: 2, rough: 0.5 }, '#c9bda7'],
  ['oak', 'Oak planks', { tex: 'wood_floor', size: 2 }, '#b98d57'],
  ['parquet', 'Herringbone parquet', { tex: 'herringbone_parquet', size: 2 }, '#a67c4a'],
];
const WETFLOORS = FLOORS.filter(([id]) => !['oak', 'parquet'].includes(id));
const DECKS_GF = [
  ['teak_deck', 'Teak deck', { tex: 'wood_floor_deck', size: 2, rough: 0.7 }, '#8a5a38'],
  ['weathered', 'Weathered planks', { tex: 'weathered_planks', size: 2 }, '#9a8a74'],
  ['flag_olive', 'Flagstone – olive-grey', { tex: 'stone_tiles', size: 3 }, '#6f7566'],
  ['slate_brown', 'Brown slate', { tex: 'slate_floor_02', size: 2.5 }, '#7c5b3c'],
  ['terracotta', 'Terracotta tiles', { tex: 'terracotta_floor_tiles', size: 2 }, '#9a4f35'],
];

function floorLayer(id, sub, label, slots, def, options = FLOORS, group = 'Floors') {
  registerLayer({ id, group, sub, label, default: def, options: options.map(([oid, olabel, spec, sw]) => ({ id: oid, label: olabel, swatch: sw, set: [].concat(slots).map((slot) => ({ slot, spec })) })) });
}
// --- Floors ---------------------------------------------------------------------------
floorLayer('floor.hall', 'Ground floor', 'Main hall, dining & bar', 'floor.hall', 'flag_olive');
floorLayer('floor.tv', 'Ground floor', 'Guest sitting / TV room', 'floor.tv', 'flag_olive');
floorLayer('floor.foyer', 'Ground floor', 'Entrance & foyer', 'floor.foyer', 'flag_olive');
floorLayer('floor.passage', 'Ground floor', 'Internal passage & stair hall', 'floor.passage', 'flag_olive');
floorLayer('floor.kitchen', 'Ground floor', 'Cold kitchen', 'floor.kitchen', 'flag_olive');
floorLayer('floor.hotk', 'Ground floor', 'Hot kitchen & external passage', ['floor.hotk', 'floor.extpass'], 'flag_olive');
floorLayer('floor.gbath', 'Ground floor', 'Guest & powder bathrooms', ['floor.guestbath', 'floor.powder'], 'flag_olive', WETFLOORS);
floorLayer('deck.gf', 'Ground floor', 'Decks & porch', 'deck.gf', 'flag_olive', DECKS_GF);
floorLayer('floor.master', 'First floor', 'Master bedroom, sitting & dressing', 'floor.master', 'flag_olive');
floorLayer('floor.mbath', 'First floor', 'Master bathroom', 'floor.mbath', 'flag_olive', WETFLOORS);
floorLayer('floor.arya', 'First floor', "Arya's bedroom & wardrobe", ['floor.arya', 'floor.arya_wd'], 'flag_olive');
floorLayer('floor.abath', 'First floor', "Arya's bathroom", 'floor.abath', 'flag_olive', WETFLOORS);
floorLayer('floor.fpass', 'First floor', 'Landing, passage & utility', ['floor.fpass', 'floor.utility'], 'flag_olive');
floorLayer('deck.ff', 'First floor', 'Terrace & balconies', 'deck.ff', 'teak_deck', DECKS_GF);

// --- Wall colours ----------------------------------------------------------------------
const WALL_ROOMS = [
  ['Ground floor', 'hall', 'Main hall, dining & bar'], ['Ground floor', 'tvroom', 'Guest sitting / TV room'], ['Ground floor', 'foyer', 'Entrance & foyer'],
  ['Ground floor', 'passage', 'Internal passage & stair hall'], ['Ground floor', 'kitchen', 'Cold kitchen'], ['Ground floor', 'hotk', 'Hot kitchen'], ['Ground floor', 'extpass', 'External passage'],
  ['Ground floor', 'guestbath', 'Guest bathroom'], ['Ground floor', 'powder', 'Powder bathroom'],
  ['First floor', 'master', 'Master bedroom'], ['First floor', 'dress', 'Master dressing'], ['First floor', 'mbath', 'Master bathroom'], ['First floor', 'arya', "Arya's bedroom"], ['First floor', 'wardrobe', "Arya's walk-in wardrobe"],
  ['First floor', 'abath', "Arya's bathroom"], ['First floor', 'fpass', 'Landing & passage'], ['First floor', 'utility', 'Utility'],
];
const PAINT_IDS = ['ivory', 'white', 'oat', 'sand', 'mushroom', 'dustysage', 'sage', 'heritage', 'mango', 'deepolive', 'terracotta', 'laterite', 'tobacco', 'petrol', 'indigo', 'stone'];
const paintSpec = (c, tex = 'plastered_wall_02') => ({ tex, size: 3, tint: c.hex, exact: true, rough: 0.9, normal: 0.6, ao: 0.8 });
for (const [sub, rid, label] of WALL_ROOMS) {
  registerLayer({ id: `wall.${rid}`, group: 'Wall colours', sub, label, default: 'ivory', options: [...pal(PAINT_IDS).map((c) => swatchOpt(c, (cc) => [{ slot: `wall.${rid}`, spec: paintSpec(cc) }])),
    { id: 'limewash', label: 'Lime-wash (rough)', swatch: '#e6dcc8', set: [{ slot: `wall.${rid}`, spec: { tex: 'white_plaster_rough_01', size: 2.5, tint: '#EDE6D8', exact: true, rough: 0.95, normal: 1.2 } }] },
    { id: 'clay', label: 'Clay plaster', swatch: '#b99a78', set: [{ slot: `wall.${rid}`, spec: { tex: 'clay_plaster', size: 2.5, rough: 0.95, normal: 1 } }] }] });
}

// --- Ceilings --------------------------------------------------------------------------
const plasterCeil = { tex: 'plastered_wall_03', size: 3, tint: '#EDE6D8', exact: true, rough: 0.95, normal: 0.3 };
const plankCeil = { tex: 'wood_planks', size: 2, tint: '#8a5a38', rough: 0.6 };
const darkPlank = { tex: 'dark_wood', size: 2, rough: 0.55 };
function beams(zone, spec = {}) {
  return (ctx) => {
    const g = new THREE.Group(); const mat = pbr({ tex: 'wood_planks', size: 1.2, tint: '#7a4c2e', rough: 0.65, rot: Math.PI / 2 });
    const rooms = ctx.house.roomList.filter((r) => r.zone === zone);
    const w = spec.w || 0.15, h = spec.h || 0.22, gap = spec.gap || 1.15;
    for (const r of rooms) {
      const a = [Math.cos(r.axis), Math.sin(r.axis)], b = [-a[1], a[0]]; // beams run along b, spaced along a
      const cs = r.poly.map((p) => (p[0] - r.centroid[0]) * a[0] + (p[1] - r.centroid[1]) * a[1]); const s0 = Math.min(...cs), s1 = Math.max(...cs);
      for (let s = s0 + gap * 0.6; s < s1 - 0.3; s += gap) {
        let run = null; const ts = r.poly.map((p) => (p[0] - r.centroid[0]) * b[0] + (p[1] - r.centroid[1]) * b[1]); const t0 = Math.min(...ts) - 0.2, t1 = Math.max(...ts) + 0.2;
        const segs = []; let start = null;
        for (let t = t0; t <= t1; t += 0.12) { const pt = [r.centroid[0] + a[0] * s + b[0] * t, r.centroid[1] + a[1] * s + b[1] * t]; const inn = pip(pt, r.poly); if (inn && start === null) start = t; if (!inn && start !== null) { segs.push([start, t - 0.12]); start = null; } }
        if (start !== null) segs.push([start, t1]);
        for (const [ta, tb] of segs) {
          if (tb - ta < 0.6) continue; const len = tb - ta; const cx = r.centroid[0] + a[0] * s + b[0] * (ta + tb) / 2, cz = r.centroid[1] + a[1] * s + b[1] * (ta + tb) / 2;
          const y = (r.floor === 0 ? LV.ceil0 : LV.ceil1) - h / 2;
          const m = new THREE.Mesh(new THREE.BoxGeometry(len, h, w), mat); m.position.set(cx, y, cz); m.rotation.y = -Math.atan2(b[1], b[0]); m.castShadow = true; m.receiveShadow = true; g.add(m);
        }
      }
    }
    return g;
  };
}
function ceilLayer(zone, sub, label, def, beamSpec) {
  registerLayer({ id: `ceil.${zone}`, group: 'Ceilings', sub, label, default: def, options: [
    { id: 'plaster', label: 'Plain plaster', swatch: '#EDE6D8', set: [{ slot: `ceil.${zone}`, spec: plasterCeil }] },
    { id: 'beams', label: 'Timber beams on plaster', swatch: '#7a4c2e', set: [{ slot: `ceil.${zone}`, spec: plasterCeil }], build: beams(zone, beamSpec) },
    { id: 'planks', label: 'Teak plank ceiling', swatch: '#8a5a38', set: [{ slot: `ceil.${zone}`, spec: plankCeil }] },
    { id: 'planks_beams', label: 'Planks with beams', swatch: '#5f3a22', set: [{ slot: `ceil.${zone}`, spec: darkPlank }], build: beams(zone, { ...beamSpec, w: 0.18 }) },
  ] });
}
ceilLayer('hall', 'Ground floor', 'Main hall, dining & bar', 'beams'); ceilLayer('tv', 'Ground floor', 'Guest sitting / TV room', 'beams');
ceilLayer('foyer', 'Ground floor', 'Foyer, passages & landing', 'plaster'); ceilLayer('kitchen', 'Ground floor', 'Kitchens & service areas', 'plaster');
ceilLayer('bath', 'All floors', 'Bathrooms & utility', 'planks'); ceilLayer('bedroom', 'First floor', 'Master & Arya bedrooms', 'beams');
registerLayer({ id: 'ceil.deck', group: 'Ceilings', sub: 'Outdoors', label: 'Balcony & terrace soffits', default: 'planks', options: [
  { id: 'planks', label: 'Teak plank soffit', swatch: '#8a5a38', set: [{ slot: 'ceil.deck', spec: plankCeil }] }, { id: 'plaster', label: 'Plain plaster', swatch: '#EDE6D8', set: [{ slot: 'ceil.deck', spec: plasterCeil }] } ] });

// --- Joinery / cupboard colours (cupboard paint schedule, deck p23) ------------------------
const JOIN = [
  ['foyer', 'Entrance & foyer', 'deepolive'], ['tv', 'Guest sitting / TV room', 'dustysage'], ['hall', 'Main family hall', 'mango'], ['dining', 'Dining room', 'mango'],
  ['bar', 'Aquarium & bar', 'forest'], ['coldk', 'Cold kitchen', 'heritage'], ['hotk', 'Hot kitchen', 'mushroom'], ['guestbath', 'Guest bathroom', 'tobacco'],
  ['powder', 'Powder bathroom', 'laterite'], ['master', 'Master bedroom & dressing (not in schedule – to be confirmed)', 'teak'], ['arya', "Arya's room", 'petrol'], ['wardrobe', "Arya's walk-in wardrobe", 'petrol'], ['abath', "Arya's bathroom", 'sand'],
];
const SCHEDULE_HEX = { foyer: '#414D37', tv: '#A4A58D', hall: '#555F43', dining: '#515C40', bar: '#394537', coldk: '#737E60', hotk: '#B5AD99', guestbath: '#89634C', powder: '#934B3C', arya: '#3D626B', wardrobe: '#3D626B', abath: '#C4B49A' };
for (const [key, label, def] of JOIN) {
  const opts = pal(PALETTE.map((p) => p[0])).filter((c) => c.id !== 'white').map((c) => swatchOpt(c, (cc) => [{ slot: `joinery.${key}`, spec: { tint: cc.hex, rough: 0.5 } }]));
  if (SCHEDULE_HEX[key]) opts.unshift({ id: 'schedule', label: 'Schedule colour', swatch: SCHEDULE_HEX[key], set: [{ slot: `joinery.${key}`, spec: { tint: SCHEDULE_HEX[key], rough: 0.5 } }] });
  registerLayer({ id: `joinery.${key}`, group: 'Joinery & cupboards', sub: key.startsWith('a') || key === 'master' || key === 'wardrobe' ? 'First floor' : 'Ground floor', label, default: SCHEDULE_HEX[key] ? 'schedule' : def, options: opts });
}

// --- Wet-area wall tiles ---------------------------------------------------------------
const tile = (proc, args, rep, sw) => ({ proc, args, repeat: rep, rough: 0.28, size: 1, tint: '#ffffff', swatch: sw });
const TILES = (room) => [
  ['none', 'Painted (no tile)', { tint: '#EDE6D8', rough: 0.8 }, '#EDE6D8'],
  ['stone', 'Stone-look tile', { tex: 'stone_tile_wall', size: 1.2, rough: 0.6 }, '#8a8a82'],
  ['glaze_petrol', 'Glazed petrol', { proc: 'glazed', args: { color: '#365c68', seed: 3 }, repeat: 0.5, rough: 0.2 }, '#365c68'],
  ['glaze_green', 'Glazed olive', { proc: 'glazed', args: { color: '#515c40', seed: 5 }, repeat: 0.5, rough: 0.2 }, '#515c40'],
  ['glaze_terra', 'Glazed terracotta', { proc: 'glazed', args: { color: '#b56c48', seed: 7 }, repeat: 0.5, rough: 0.2 }, '#b56c48'],
  ['glaze_sand', 'Glazed sand', { proc: 'glazed', args: { color: '#c4b49a', seed: 9 }, repeat: 0.5, rough: 0.2 }, '#c4b49a'],
  ['subway', 'White subway', { tex: 'long_white_tiles', size: 1.0, rough: 0.25 }, '#f1eee8'],
  ...(room === 'abath' ? [['moroccan', 'Blue Moroccan tile (Arya only)', { proc: 'moroccan', args: {}, repeat: 0.5, rough: 0.3 }, '#253e70']] : []),
];
for (const [rid, label, sub, def] of [['guestbath', 'Guest bathroom', 'Ground floor', 'stone'], ['powder', 'Powder bathroom', 'Ground floor', 'none'], ['mbath', 'Master bathroom', 'First floor', 'stone'], ['abath', "Arya's bathroom", 'First floor', 'glaze_petrol']]) {
  registerLayer({ id: `tile.${rid}`, group: 'Tiles & wet areas', sub, label: `${label} – wall tile`, default: def, options: TILES(rid).map(([id, l, spec, sw]) => ({ id, label: l, swatch: sw, set: [{ slot: `tile.${rid}`, spec }] })) });
}

// --- Exterior & architecture -------------------------------------------------------------
registerLayer({ id: 'ext', group: 'Exterior & outdoors', sub: 'Building', label: 'Exterior wall finish', default: 'ivory', options: [
  ...['ivory', 'oat', 'sand', 'terracotta', 'laterite', 'mushroom', 'sage'].map((k) => swatchOpt(P[k], (c) => [{ slot: 'ext', spec: { tex: 'white_stucco', size: 3, tint: c.hex, exact: true, rough: 0.95, normal: 1 } }])),
  { id: 'lateritestone', label: 'Laterite stone', swatch: '#9a5a3a', set: [{ slot: 'ext', spec: { tex: 'red_sandstone_wall', size: 3, rough: 1 } }] }] });
registerLayer({ id: 'plinth', group: 'Exterior & outdoors', sub: 'Building', label: 'Plinth & base', default: 'laterite', options: [
  { id: 'laterite', label: 'Laterite stone', swatch: '#9a5a3a', set: [{ slot: 'plinth', spec: { tex: 'red_sandstone_wall', size: 2.5, rough: 1 } }] },
  { id: 'stacked', label: 'Stacked stone', swatch: '#7e7a70', set: [{ slot: 'plinth', spec: { tex: 'stacked_stone_wall', size: 2.5, rough: 1 } }] },
  { id: 'plain', label: 'Plain plaster', swatch: '#c9bba5', set: [{ slot: 'plinth', spec: { tex: 'white_stucco', size: 3, tint: '#C9BBA5', exact: true } }] }] });
registerLayer({ id: 'col', group: 'Exterior & outdoors', sub: 'Building', label: 'Columns', default: 'plaster', options: [
  { id: 'plaster', label: 'Plaster', swatch: '#c9bba5', set: [{ slot: 'col', spec: { tex: 'white_stucco', size: 2, tint: '#C9BBA5', exact: true } }] },
  { id: 'stone', label: 'Stone clad', swatch: '#7e7a70', set: [{ slot: 'col', spec: { tex: 'stacked_stone_wall', size: 1.5 } }] },
  { id: 'teak', label: 'Teak timber', swatch: '#795038', set: [{ slot: 'col', spec: { tex: 'wood_planks', size: 1.2, tint: '#7a4c2e' } }] }] });
registerLayer({ id: 'roof', group: 'Exterior & outdoors', sub: 'Building', label: 'Roof surface', default: 'white', options: [
  { id: 'white', label: 'White waterproofed slab', swatch: '#e9e6df', set: [{ slot: 'roof', spec: { tex: 'white_stucco', size: 4, tint: '#b9b6ae', exact: true, rough: 0.92, normal: 0.4 } }] },
  { id: 'terracotta', label: 'Terracotta tile', swatch: '#9a4f35', set: [{ slot: 'roof', spec: { tex: 'clay_roof_tiles', size: 2.5, rough: 0.85 } }] },
  { id: 'brick', label: 'Clay tile (dark)', swatch: '#6b3a28', set: [{ slot: 'roof', spec: { tex: 'clay_roof_tiles_02', size: 2.5 } }] },
  { id: 'screed', label: 'Grey waterproofed screed', swatch: '#8d8a85', set: [{ slot: 'roof', spec: { tex: 'concrete_floor_painted', size: 3, tint: '#9b9892' } }] }] });
registerLayer({ id: 'frame', group: 'Exterior & outdoors', sub: 'Windows, doors & railings', label: 'Window & glazing frames', default: 'black', options: [
  { id: 'black', label: 'Black steel', swatch: '#15171a', set: [{ slot: 'frame', spec: { tint: '#14161a', rough: 0.45, metal: 0.8 } }] },
  { id: 'bronze', label: 'Dark bronze', swatch: '#3b2f27', set: [{ slot: 'frame', spec: { tint: '#3b2f27', rough: 0.4, metal: 0.8 } }] },
  { id: 'teak', label: 'Teak timber', swatch: '#795038', set: [{ slot: 'frame', spec: { tex: 'wood_planks', size: 1.2, tint: '#7a4c2e', rough: 0.55 } }] },
  { id: 'olive', label: 'Olive green', swatch: '#515C40', set: [{ slot: 'frame', spec: { tint: '#3f4a33', rough: 0.45, metal: 0.4 } }] }] });
registerLayer({ id: 'door', group: 'Exterior & outdoors', sub: 'Windows, doors & railings', label: 'Internal doors', default: 'teak', options: [
  { id: 'teak', label: 'Teak flush', swatch: '#795038', set: [{ slot: 'door', spec: { tex: 'teak_veneer', size: 1.5, tint: '#8a6244', rough: 0.55 } }] },
  { id: 'walnut', label: 'Walnut', swatch: '#4a3324', set: [{ slot: 'door', spec: { tex: 'walnut_veneer', size: 1.5, rough: 0.5 } }] },
  { id: 'olive', label: 'Painted olive', swatch: '#515C40', set: [{ slot: 'door', spec: { tint: '#515C40', rough: 0.45 } }] },
  { id: 'ivory', label: 'Painted ivory', swatch: '#EDE6D8', set: [{ slot: 'door', spec: { tint: '#EDE6D8', rough: 0.5 } }] }] });
registerLayer({ id: 'rail', group: 'Exterior & outdoors', sub: 'Windows, doors & railings', label: 'Railings', default: 'black', options: [
  { id: 'black', label: 'Black steel', swatch: '#15171a', set: [{ slot: 'rail', spec: { tint: '#15171a', rough: 0.45, metal: 0.8 } }] },
  { id: 'brass', label: 'Aged brass', swatch: '#AE9058', set: [{ slot: 'rail', spec: { tint: '#AE9058', rough: 0.35, metal: 1 } }] },
  { id: 'teak', label: 'Teak', swatch: '#795038', set: [{ slot: 'rail', spec: { tex: 'wood_planks', size: 1, tint: '#7a4c2e' } }] }] });
registerLayer({ id: 'stair', group: 'Exterior & outdoors', sub: 'Windows, doors & railings', label: 'Staircase finish', default: 'stone', options: [
  { id: 'stone', label: 'Flagstone', swatch: '#6f7566', set: [{ slot: 'stair', spec: { tex: 'stone_tiles', size: 2 } }] },
  { id: 'teak', label: 'Teak treads', swatch: '#795038', set: [{ slot: 'stair', spec: { tex: 'stair_planks', size: 1.5, tint: '#a87a52' } }] }] });
registerLayer({ id: 'ground', group: 'Exterior & outdoors', sub: 'Landscape', label: 'Ground cover', default: 'dry', options: [
  { id: 'lawn', label: 'Lawn', swatch: '#5d7a3a', set: [{ slot: 'ground', spec: { tex: 'leafy_grass', size: 4, rough: 1, tint: '#a8b98c' } }] },
  { id: 'dry', label: 'Dry grass', swatch: '#9a8a52', set: [{ slot: 'ground', spec: { tex: 'sparse_grass', size: 4, rough: 1 } }] },
  { id: 'laterite', label: 'Red laterite soil', swatch: '#8a4a30', set: [{ slot: 'ground', spec: { tex: 'red_laterite_soil_stones', size: 3, rough: 1 } }] }] });
registerLayer({ id: 'pooltile', group: 'Exterior & outdoors', sub: 'Pool', label: 'Pool lining', default: 'petrol', options: [
  { id: 'petrol', label: 'Petrol glass tile', swatch: '#2c7c86', set: [{ slot: 'poolTile', spec: { proc: 'glazed', args: { color: '#2c7c86', seed: 21 }, repeat: 0.8, rough: 0.2, size: 1 } }] },
  { id: 'white', label: 'White', swatch: '#e8eeee', set: [{ slot: 'poolTile', spec: { proc: 'glazed', args: { color: '#cfd8d8', seed: 22 }, repeat: 0.8, rough: 0.2, size: 1 } }] }] });
registerLayer({ id: 'coping', group: 'Exterior & outdoors', sub: 'Pool', label: 'Pool coping', default: 'stone', options: [
  { id: 'stone', label: 'Flagstone', swatch: '#6f7566', set: [{ slot: 'coping', spec: { tex: 'stone_tiles', size: 2 } }] },
  { id: 'laterite', label: 'Laterite', swatch: '#9a5a3a', set: [{ slot: 'coping', spec: { tex: 'red_sandstone_wall', size: 2 } }] }] });

// neutral internal slots (no layer UI)
export function defaultNeutrals(applySlotFn) {
  applySlotFn('wallEdge', { tex: 'plastered_wall_02', size: 3, tint: '#EDE6D8', exact: true, rough: 0.9 });
}
