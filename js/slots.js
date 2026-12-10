// Material registry. "Slots" are shared, mutable materials – layer options re-skin them in place.
import * as THREE from 'three';
import { slotMaterial, applyPBR, proc } from './materials.js';

export function createMats() {
  const slots = new Map();
  const mats = {
    slots,
    slot(key) { let m = slots.get(key); if (!m) { m = slotMaterial({ tint: 0xcfcfcf, rough: 0.85 }); m.name = key; slots.set(key, m); } return m; },
    glass: new THREE.MeshStandardMaterial({ color: 0xdfeee8, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xae9058, roughness: 0.32, metalness: 1 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x1f8a94, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.86, clearcoat: 1, side: THREE.DoubleSide }),
  };
  mats.glass.name = 'glass';
  return mats;
}

/** Apply a slot spec ({tex,size,tint,exact,rough,...}) to a slot. `map` may be a proc name: {proc:'moroccan',args:{}} */
export function applySlot(mats, key, spec) {
  const m = mats.slot(key);
  const s = { ...spec };
  if (s.proc) { s.map = proc(s.proc, s.args || {}); const rep = s.repeat || 1; s.map = s.map.clone(); s.map.needsUpdate = true; s.map.repeat.set(rep, rep); delete s.proc; delete s.args; }
  applyPBR(m, s);
  if (s.map && s.size) { const sz = Array.isArray(s.size) ? s.size : [s.size, s.size]; s.map.repeat.set(1 / sz[0], 1 / sz[1]); }
  return m;
}
