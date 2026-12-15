// Layer system: categories with switchable options. Drives both 3D state and the Options UI.
//
// registerLayer({
//   id:'furn.hall.sofa', group:'Furniture', sub:'Main family hall', label:'Sofa',
//   default:'curved', optional:true,         // optional => adds "None" and an eye toggle
//   options:[{ id, label, swatch?:'#hex',
//              set?:[{slot:'floor.hall', spec:{...}}],     // re-skin material slots
//              build?:(ctx)=>THREE.Object3D }]            // geometry (world coords), built lazily & cached
// })
import * as THREE from 'three';
import { mergeStatic } from './merge.js';
import { applySlot } from './slots.js';
import { layerAppliesTo } from './roomfilter.js';

export const registry = [];
const byId = new Map();
let CTX = null;
const state = {};            // id -> optionId | 'none'
const holders = new Map();   // id -> Group (object layers)
const listeners = new Set();

export function registerLayer(def) { if (byId.has(def.id)) return; def.visible = true; registry.push(def); byId.set(def.id, def); }
export const getLayer = (id) => byId.get(id);
export const onChange = (fn) => listeners.add(fn);

export function initLayers(ctx, parent) {
  CTX = ctx; ctx.layerRoot = new THREE.Group(); ctx.layerRoot.name = 'layers'; parent.add(ctx.layerRoot);
  const saved = loadState();
  for (const def of registry) {
    const want = saved[def.id];
    const val = want && (want === 'none' ? def.optional : def.options.some((o) => o.id === want)) ? want : def.default ?? def.options[0].id;
    state[def.id] = val;
  }
  for (const def of registry) applyLayer(def, state[def.id], true);
}

function ensureHolder(def) {
  let h = holders.get(def.id);
  if (!h) { h = new THREE.Group(); h.name = `layer:${def.id}`; CTX.layerRoot.add(h); holders.set(def.id, h); h.userData.opts = new Map(); }
  return h;
}

export function applyLayer(def, optId, silent) {
  const opt = def.options.find((o) => o.id === optId);
  state[def.id] = optId;
  if (opt && opt.set) for (const s of opt.set) applySlot(CTX.mats, s.slot, s.spec);
  if (def.options.some((o) => o.build)) {
    const h = ensureHolder(def);
    h.children.forEach((c) => { c.visible = false; });
    if (opt && opt.build && optId !== 'none') {
      let o = h.userData.opts.get(optId);
      if (!o) { try { o = opt.build(CTX); } catch (e) { console.error('layer build failed', def.id, optId, e); o = new THREE.Group(); } o.userData.optId = optId; h.add(o); try { mergeStatic(o); } catch (e) { console.warn('merge skipped', def.id, e); } h.userData.opts.set(optId, o); o.traverse((c) => { if (c.isMesh) { if (c.castShadow === false && c.userData.noShadow) return; if (c.userData.noShadow) return; c.castShadow = c.castShadow !== false; c.receiveShadow = true; } }); }
      o.visible = def.visible;
    }
    h.visible = def.visible;
  }
  if (!silent) { saveState(); listeners.forEach((f) => f(def)); }
}
export function setOption(id, optId) { const def = byId.get(id); if (def) applyLayer(def, optId); }
export function setVisible(id, v) { const def = byId.get(id); if (!def) return; def.visible = v; const h = holders.get(id); if (h) h.visible = v; if (def.options.some((o) => o.set) && !def.options.some((o) => o.build)) { /* slot layers: visibility = 'none' option */ } saveState(); listeners.forEach((f) => f(def)); }
export const getState = () => ({ ...state });
export function resetAll() { try { localStorage.removeItem('konkan.layers'); } catch (e) { /* */ } for (const def of registry) { def.visible = true; applyLayer(def, def.default ?? def.options[0].id, true); } listeners.forEach((f) => f(null)); }

function loadState() {
  try {
    const h = new URLSearchParams(location.hash.replace(/^#/, '')).get('l');
    if (h) return JSON.parse(decodeURIComponent(escape(atob(h))));
    return JSON.parse(localStorage.getItem('konkan.layers') || '{}');
  } catch (e) { return {}; }
}
function diffState() { const o = {}; for (const def of registry) { const d = def.default ?? def.options[0].id; if (state[def.id] !== d) o[def.id] = state[def.id]; if (!def.visible) o[def.id + '#hidden'] = 1; } return o; }
function saveState() { try { localStorage.setItem('konkan.layers', JSON.stringify(diffState())); } catch (e) { /* */ } }
export function shareLink() { const s = btoa(unescape(encodeURIComponent(JSON.stringify(diffState())))); return `${location.origin}${location.pathname}#l=${s}`; }

// ---------------------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------------------
const roomFilter = { on: false, room: null, apply: null };
/** Show only the options of this room (null = outdoors); call whenever the visitor enters another room. */
export function setRoomFilter(room) { roomFilter.on = true; roomFilter.room = room || null; if (roomFilter.apply) roomFilter.apply(); }

export function buildLayerUI(root, search) {
  const groups = new Map();
  for (const def of registry) { if (!groups.has(def.group)) groups.set(def.group, new Map()); const g = groups.get(def.group); if (!g.has(def.sub || '')) g.set(def.sub || '', []); g.get(def.sub || '').push(def); }
  root.innerHTML = '';
  const refs = [];
  for (const [gname, subs] of groups) {
    const g = document.createElement('div'); g.className = 'grp';
    const count = [...subs.values()].reduce((a, b) => a + b.length, 0);
    g.innerHTML = `<h3>${gname}<span>${count}</span></h3><div class="body"></div>`;
    g.querySelector('h3').onclick = () => g.classList.toggle('open');
    const body = g.querySelector('.body');
    for (const [sname, defs] of subs) {
      if (sname) { const h = document.createElement('div'); h.className = 'sub-h'; h.textContent = sname; body.appendChild(h); }
      for (const def of defs) {
        const c = document.createElement('div'); c.className = 'cat'; c.dataset.q = `${gname} ${sname} ${def.label} ${def.options.map((o) => o.label).join(' ')}`.toLowerCase();
        const chips = def.options.map((o) => `<button class="chip${state[def.id] === o.id ? ' on' : ''}" data-o="${o.id}">${o.swatch ? `<i style="background:${o.swatch}"></i>` : ''}${o.label}</button>`).join('') + (def.optional ? `<button class="chip${state[def.id] === 'none' ? ' on' : ''}" data-o="none">None</button>` : '');
        c.innerHTML = `<div class="cat-top"><label class="name">${def.label}</label>${def.options.some((o) => o.build) ? `<button class="eye${def.visible ? '' : ' off'}" title="Show / hide this layer">👁</button>` : ''}</div><div class="opts">${chips}</div>`;
        c.querySelectorAll('.chip').forEach((b) => { b.onclick = () => { setOption(def.id, b.dataset.o); c.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === b)); }; });
        const eye = c.querySelector('.eye'); if (eye) eye.onclick = () => { setVisible(def.id, !def.visible); eye.classList.toggle('off', !def.visible); };
        body.appendChild(c); refs.push({ def, el: c });
      }
    }
    root.appendChild(g);
  }
  if (root.firstChild) root.firstChild.classList.add('open');
  // ---- filtering: only the layers of the room the visitor is in (plus the search box) ----
  root.parentNode.querySelectorAll(':scope > .room-h').forEach((e) => e.remove());
  const head = document.createElement('div'); head.className = 'room-h'; root.parentNode.insertBefore(head, root);
  const empty = document.createElement('div'); empty.className = 'room-empty'; empty.textContent = 'Nothing to customise here.'; root.appendChild(empty);
  const refilter = () => {
    const q = search.value.trim().toLowerCase(); const byRoom = roomFilter.on; const room = roomFilter.room;
    head.style.display = byRoom ? '' : 'none'; head.innerHTML = byRoom ? `Options for <b>${room ? room.name : 'Outdoors'}</b>` : '';
    let total = 0;
    for (const { def, el } of refs) { const hit = (!byRoom || layerAppliesTo(def, room)) && (!q || el.dataset.q.includes(q)); el.style.display = hit ? '' : 'none'; if (hit) total++; }
    root.querySelectorAll('.grp').forEach((g) => { let any = false; g.querySelectorAll('.cat').forEach((c) => { if (c.style.display !== 'none') any = true; }); g.style.display = any ? '' : 'none'; if (q || byRoom) g.classList.add('open'); const n = [...g.querySelectorAll('.cat')].filter((c) => c.style.display !== 'none').length; g.querySelector('h3 span').textContent = n; });
    root.querySelectorAll('.sub-h').forEach((h) => { let n = h.nextElementSibling, any = false; while (n && n.classList.contains('cat')) { if (n.style.display !== 'none') any = true; n = n.nextElementSibling; } h.style.display = any && !byRoom ? '' : 'none'; });   // sub-headings only repeat the room name when filtered to one room
    empty.style.display = total ? 'none' : '';
  };
  search.oninput = refilter; roomFilter.apply = refilter; refilter();
  onChange((def) => { if (def === null) buildLayerUI(root, search); });
}
