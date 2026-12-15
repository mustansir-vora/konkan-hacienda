import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { manager, setAniso } from './materials.js';
import { setModelAniso, updateModelCull } from './models.js';
import { mergeStatic } from './merge.js';
import { createMats, applySlot } from './slots.js';
import { buildHouse, LV, pip } from './house.js';
import { initLayers, buildLayerUI, resetAll, shareLink, setRoomFilter } from './layers.js';
import { defaultNeutrals } from './catalog-finishes.js';
import './furniture/index.js';
import { registerLandscape } from './landscape.js';
registerLandscape();
import { Walker } from './controls.js';
import { Minimap } from './minimap.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#gl');
const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

// ---------------------------------------------------------------------------------------
// renderer / scene
// ---------------------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()); setAniso(maxAniso); setModelAniso(maxAniso);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.08, 900);
scene.add(camera);

const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 26, bottom: -26, near: 5, far: 200 });
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xdfeaf2, 0x8a7b62, 0.25); scene.add(hemi);

// ---------------------------------------------------------------------------------------
// context shared with every module
// ---------------------------------------------------------------------------------------
const mats = createMats();
const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff2dc, emissive: 0xffc27a, emissiveIntensity: 0.0, roughness: 0.4 });
const ctx = { THREE, renderer, scene, camera, mats, bulbMat, fans: [], fixtures: [], quality: 'high' };
ctx.lights = {
  /** add({x,y,z,color,intensity,distance}) – intensity in candela (≈ 6–40 for a lamp). Only the nearest N are lit at once. */
  add(def) { const f = { color: 0xffd9a0, intensity: 12, distance: 9, on: true, ...def }; ctx.fixtures.push(f); return f; },
};
ctx.addFan = (obj, speed = 4) => { obj.userData.fanSpeed = speed; ctx.fans.push(obj); return obj; };
window.__app = ctx;

// slots needed before the house is built
defaultNeutrals((key, spec) => applySlot(mats, key, spec));
ctx.house = buildHouse(ctx);
scene.add(ctx.house.group);
ctx.A = (x, y) => ctx.house.px(x + 180, y + 484); ctx.B = (x, y) => ctx.house.px(x + 1620, y + 484); ctx.fA = (x, y) => ctx.house.px(x + 792, y + 484); ctx.fB = (x, y) => ctx.house.px(x + 1872, y + 484);
initLayers(ctx, scene);

// ---------------------------------------------------------------------------------------
// moods, HDRI, sun
// ---------------------------------------------------------------------------------------
const MOODS = {
  day:     { hdri: 'kloofendal_43d_clear_puresky', sun: 0xfff1dc, sunI: 3.6, env: 0.95, expo: 1.0, bulbs: 0.12, fog: 0xbfd4e2, fogD: 0.00085, hemi: 0.22 },
  golden:  { hdri: 'qwantani_late_afternoon_puresky', sun: 0xffb673, sunI: 3.0, env: 0.9, expo: 1.05, bulbs: 0.55, fog: 0xd9b48d, fogD: 0.0012, hemi: 0.2 },
  evening: { hdri: 'qwantani_dusk_2_puresky', sun: 0x9aa8d8, sunI: 0.35, env: 0.8, expo: 1.35, bulbs: 1.0, fog: 0x7d7f9a, fogD: 0.0015, hemi: 0.16 },
};
const hdrCache = {};
let mood = 'day', moodApplied = null, userExposure = 1, lightsOn = true, fansOn = true;
let adapt = { expo: 1, env: 1 };

function sunFromHDR(tex) {
  const { data, width, height } = tex.image; const half = data instanceof Uint16Array; const dec = THREE.DataUtils.fromHalfFloat;
  let max = 0; const stride = 4; const L = (i) => (half ? 0.2126 * dec(data[i]) + 0.7152 * dec(data[i + 1]) + 0.0722 * dec(data[i + 2]) : 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
  for (let i = 0; i < data.length; i += stride * 3) { const v = L(i); if (v > max) max = v; }
  let sx = 0, sy = 0, sz = 0, w = 0;
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const i = (y * width + x) * stride; const v = L(i); if (v < max * 0.55) continue;
    const az = ((x + 0.5) / width - 0.5) * Math.PI * 2, el = (0.5 - (y + 0.5) / height) * Math.PI; // row 0 = top
    const c = Math.cos(el); sx += c * Math.cos(az) * v; sy += Math.sin(el) * v; sz += c * Math.sin(az) * v; w += v;
  }
  const d = new THREE.Vector3(sx / w, sy / w, sz / w).normalize(); return d;
}
function loadHDR(name) {
  if (hdrCache[name]) return hdrCache[name];
  hdrCache[name] = new Promise((res, rej) => new RGBELoader(manager).load(`assets/hdri/${name}.hdr`, (t) => {
    t.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromEquirectangular(t).texture; pm.dispose();
    res({ bg: t, env, sun: sunFromHDR(t) });
  }, undefined, rej));
  return hdrCache[name];
}
async function applyMood(name) {
  const m = MOODS[name]; mood = name;
  const h = await loadHDR(m.hdri); if (mood !== name) return;
  scene.background = h.bg; scene.backgroundBlurriness = 0.015; scene.backgroundIntensity = name === 'evening' ? 0.9 : 1;
  scene.environment = h.env; scene.fog = new THREE.FogExp2(m.fog, m.fogD);
  const c = ctx.house.bounds; const ctr = new THREE.Vector3((c[0] + c[2]) / 2, 2, (c[1] + c[3]) / 2);
  sun.position.copy(ctr).addScaledVector(h.sun, 90); sun.target.position.copy(ctr); sun.color.set(m.sun); sun.intensity = m.sunI;
  sun.visible = h.sun.y > 0.03; hemi.intensity = m.hemi; moodApplied = name; ctx.sunDir = h.sun; updateBulbs();
  document.querySelectorAll('#mood-seg button').forEach((b) => b.classList.toggle('on', b.dataset.mood === name));
}
function updateBulbs() { const m = MOODS[mood]; bulbMat.emissiveIntensity = lightsOn ? 0.15 + m.bulbs * 2.4 : 0; }

// ---------------------------------------------------------------------------------------
// light pool – only the nearest fixtures are real lights
// ---------------------------------------------------------------------------------------
const POOL = 12; const pool = []; for (let i = 0; i < POOL; i++) { const l = new THREE.PointLight(0xffd9a0, 0, 8, 2); l.castShadow = false; l.visible = false; scene.add(l); pool.push(l); }
let poolT = 0;
const treeVisible = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
function updatePool(dt) {
  poolT -= dt; if (poolT > 0) return; poolT = 0.25;
  const m = MOODS[mood]; const k = lightsOn ? 0.2 + m.bulbs * 1.4 : 0; const cp = camera.position;
  const list = ctx.fixtures.filter((f) => f.on !== false && treeVisible(f.obj)).map((f) => ({ f, d: (f.x - cp.x) ** 2 + (f.y - cp.y) ** 2 + (f.z - cp.z) ** 2 })).sort((a, b) => a.d - b.d).slice(0, POOL);
  pool.forEach((l, i) => { const e = list[i]; if (!e || k <= 0) { l.visible = false; l.intensity = 0; return; } const f = e.f; l.visible = true; l.position.set(f.x, f.y, f.z); l.color.set(f.color); l.intensity = f.intensity * k; l.distance = f.distance; });
}

// ---------------------------------------------------------------------------------------
// post-processing / quality
// ---------------------------------------------------------------------------------------
let composer = null, gtao = null, bloom = null;
function setupComposer() {
  const w = innerWidth, h = innerHeight; const dpr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(w * dpr, h * dpr, { type: THREE.HalfFloatType, samples: ctx.quality === 'high' ? 4 : 2 });
  composer = new EffectComposer(renderer, rt); composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  if (ctx.quality === 'high') {
    gtao = new GTAOPass(scene, camera, w, h); gtao.output = GTAOPass.OUTPUT.Default; gtao.blendIntensity = 1.0;
    gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.15, samples: 14, distanceFallOff: 1.0, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
    composer.addPass(gtao);
    bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.16, 0.55, 0.92); composer.addPass(bloom);
  }
  composer.addPass(new OutputPass());
}
function setQuality(q) {
  ctx.quality = q; try { localStorage.setItem('konkan.quality', q); } catch (e) { /* */ }
  const dpr = Math.min(devicePixelRatio || 1, q === 'high' ? 2 : q === 'med' ? 1.5 : 1); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  const ms = q === 'high' ? 4096 : q === 'med' ? 2048 : 1024; sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  composer = null; gtao = null; bloom = null; if (q !== 'low') setupComposer();
  document.querySelectorAll('#quality-seg button').forEach((b) => b.classList.toggle('on', b.dataset.q === q));
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); if (composer) { composer.setSize(innerWidth, innerHeight); } });

// ---------------------------------------------------------------------------------------
// player, minimap, UI
// ---------------------------------------------------------------------------------------
const walker = new Walker(camera, canvas, ctx.house); ctx.walker = walker;
const minimap = new Minimap($('#minimap'), ctx.house, walker);
const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200); };
let labelT; walker.onRoom = (r) => { setRoomFilter(r); const el = $('#room-label'); el.textContent = r ? r.name : 'Outdoors'; el.classList.add('show'); clearTimeout(labelT); labelT = setTimeout(() => el.classList.remove('show'), 2600); };

function spawnPoint(room) { if (pip(room.centroid, room.poly)) return room.centroid; const b = room.bbox; for (let i = 0; i < 400; i++) { const p = [b[0] + Math.random() * (b[2] - b[0]), b[1] + Math.random() * (b[3] - b[1])]; if (pip(p, room.poly)) return p; } return room.poly[0]; }
function buildGoto(floor) {
  const list = $('#goto-list'); list.innerHTML = '';
  if (floor === 'x') {
    [['Front of house (orbit)', 'orbit'], ['Walk outside – near the pool', 'pool'], ['Walk outside – front entrance', 'entrance']].forEach(([l, k]) => { const b = document.createElement('button'); b.textContent = l; b.onclick = () => { if (k === 'orbit') walker.setMode('orbit'); else if (k === 'pool') { const c = ctx.house.poolPoly[0]; walker.teleport(c[0] - 4, c[1] + 6, 0, 200); } else { const p = ctx.house.rooms['porch'] || ctx.house.decks.find((d) => d.id === 'porch'); walker.teleport(p.centroid[0] + 2.8, p.centroid[1] + 0.5, 0, 90); } closeDrawer(); }; list.appendChild(b); });
    return;
  }
  const rooms = ctx.house.roomList.concat(ctx.house.decks).filter((r) => r.floor === +floor);
  rooms.forEach((r) => { const b = document.createElement('button'); b.textContent = r.name; b.onclick = () => { const p = spawnPoint(r); walker.teleport(p[0], p[1], r.floor, THREE.MathUtils.radToDeg(r.axis) + 90); closeDrawer(); }; list.appendChild(b); });
}

const drawer = $('#drawer'); let drawerOpen = false;
function setDrawer(o) { drawerOpen = o; drawer.classList.toggle('hidden', !o); $('#btn-options').setAttribute('aria-expanded', o); $('#btn-options').textContent = o ? 'Close' : 'Options'; if (o && document.pointerLockElement) document.exitPointerLock(); }
const closeDrawer = () => setDrawer(false);
$('#btn-options').onclick = () => setDrawer(!drawerOpen); $('#btn-close').onclick = closeDrawer;
$('#tabs').querySelectorAll('button').forEach((b) => b.onclick = () => { $('#tabs').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.id === `tab-${b.dataset.tab}`)); });
$('#floor-seg').querySelectorAll('button').forEach((b) => b.onclick = () => { $('#floor-seg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); buildGoto(b.dataset.floor); });
$('#mood-seg').querySelectorAll('button').forEach((b) => b.onclick = () => applyMood(b.dataset.mood));
$('#mode-seg').querySelectorAll('button').forEach((b) => b.onclick = () => { walker.setMode(b.dataset.mode); $('#mode-seg').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); });
$('#quality-seg').querySelectorAll('button').forEach((b) => b.onclick = () => setQuality(b.dataset.q));
$('#exposure').oninput = (e) => { userExposure = +e.target.value; $('#exp-val').textContent = userExposure.toFixed(2); };
$('#eye').oninput = (e) => { walker.eye = +e.target.value; $('#eye-val').textContent = walker.eye.toFixed(2) + ' m'; };
$('#tg-lights').onchange = (e) => { lightsOn = e.target.checked; updateBulbs(); poolT = 0; };
$('#tg-fans').onchange = (e) => { fansOn = e.target.checked; };
{ let n = 0; for (const g of ctx.house.floorsG) n += mergeStatic(g); console.info('house meshes merged:', n); }
const cut = []; ctx.house.group.traverse((o) => { if (o.isMesh && /^(ceil\.|roof\.|slabedge|deckceil)/.test(o.name)) cut.push(o); });
ctx.cutOn = false;
ctx.showFloors = (f) => { ctx.house.floorsG[0].visible = f !== '1'; ctx.house.floorsG[1].visible = f !== '0'; document.querySelectorAll('#floors-seg button').forEach((b) => b.classList.toggle('on', b.dataset.fl === f)); };
document.querySelectorAll('#floors-seg button').forEach((b) => { b.onclick = () => ctx.showFloors(b.dataset.fl); });
ctx.setCutaway = (on) => { ctx.cutOn = on; cut.forEach((m) => { m.visible = !on; }); ctx.layerRoot.children.forEach((h) => { if (/^layer:(ceil|beam)/.test(h.name)) h.visible = !on; }); const c = $('#tg-cutaway'); if (c) c.checked = on; };
$('#tg-cutaway').onchange = (e) => ctx.setCutaway(e.target.checked);
$('#tg-minimap').onchange = (e) => minimap.setOpen(e.target.checked);
$('#btn-reset-layers').onclick = () => { resetAll(); toast('Layers reset to defaults'); };
$('#btn-share-layers').onclick = async () => { const l = shareLink(); try { await navigator.clipboard.writeText(l); toast('Link copied – it restores this exact setup'); } catch (e) { prompt('Copy this link', l); } };
addEventListener('keydown', (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.code === 'KeyF') setDrawer(!drawerOpen); if (e.code === 'KeyM') { const c = $('#tg-minimap'); c.checked = !c.checked; minimap.setOpen(c.checked); } });
buildLayerUI($('#layer-list'), $('#layer-search')); setRoomFilter(walker.room); buildGoto(0);
setDrawer(false); $('#exp-val').textContent = '1.00'; $('#eye-val').textContent = walker.eye.toFixed(2) + ' m';
document.addEventListener('pointerlockchange', () => { $('#start-hint').classList.toggle('hidden', touch || !!document.pointerLockElement || walker.mode !== 'walk'); });

// ---------------------------------------------------------------------------------------
// loop
// ---------------------------------------------------------------------------------------
const clock = new THREE.Clock(); let started = false;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  walker.update(dt);
  // eye adaptation: brighter exposure indoors, less IBL leaking into rooms
  const m = MOODS[mood]; const indoors = walker.mode === 'walk' && walker.indoors;
  adapt.expo += ((indoors ? 1.22 : 1) - adapt.expo) * (1 - Math.exp(-2.5 * dt)); adapt.env += ((indoors ? 0.55 : 1) - adapt.env) * (1 - Math.exp(-2.5 * dt));
  renderer.toneMappingExposure = m.expo * userExposure * adapt.expo; scene.environmentIntensity = m.env * adapt.env;
  if (fansOn) for (const f of ctx.fans) f.rotation.y += dt * (f.userData.fanSpeed || 4);
  if ((cullTick = (cullTick + 1) % 6) === 0) updateModelCull(camera.position, walker.mode === 'orbit' ? 0.4 : 1);
  updatePool(dt); minimap.draw();
  if (composer) composer.render(dt); else renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------------------
// boot
// ---------------------------------------------------------------------------------------
let cullTick = 0;
const bar = $('#loader-bar'), msg = $('#loader-msg');
manager.onProgress = (url, i, n) => { if (!started) { bar.style.width = `${Math.round((i / Math.max(n, 1)) * 100)}%`; msg.textContent = url.split('/').slice(-2).join('/'); } };
let q0 = 'high'; try { q0 = localStorage.getItem('konkan.quality') || (touch ? 'med' : 'high'); } catch (e) { q0 = touch ? 'med' : 'high'; }
setQuality(q0);
await applyMood('day');
// initial spawn: inside the entrance foyer, looking toward the main hall
{ const f = ctx.house.rooms['foyer']; const h = ctx.house.rooms['hall']; const p = spawnPoint(f); const dx = h.centroid[0] - p[0], dz = h.centroid[1] - p[1]; walker.teleport(p[0], p[1], 0, THREE.MathUtils.radToDeg(Math.atan2(-dx, -dz))); }
// give textures a moment to arrive, then reveal
renderer.compile(scene, camera);
await new Promise((r) => setTimeout(r, 600));
started = true; $('#loader').classList.add('done'); setTimeout(() => $('#loader').remove(), 1000);
if (!touch) $('#start-hint').classList.remove('hidden');
if (touch) $('#dpad').classList.remove('hidden');
frame();
