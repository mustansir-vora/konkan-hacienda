// GLTF model helper (Poly Haven CC0 models in assets/models/<id>/<id>.gltf, 1 unit = 1 metre, Y up).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { manager } from './materials.js';

const loader = new GLTFLoader(manager);
const cache = new Map();
const heavy = new Set();
const _v = new THREE.Vector3();
/** Hide heavy decor models far from the camera (call every few frames). `scale` widens the radius (e.g. for exterior views). */
export function updateModelCull(camPos, scale = 1) {
  for (const g of heavy) {
    if (!g.parent) { heavy.delete(g); continue; }
    g.getWorldPosition(_v); const R = g.userData.cullR * scale; const d = _v.distanceTo(camPos);
    const vis = d < (g.visible ? R * 1.1 : R * 0.95); if (vis !== g.visible) g.visible = vis;
  }
}
let anisotropy = 8;
export const setModelAniso = (n) => { anisotropy = n; };

function load(name) {
  if (!cache.has(name)) {
    cache.set(name, new Promise((res, rej) => loader.load(`assets/models/${name}/${name}.gltf`, (g) => {
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; const ms = [].concat(o.material); ms.forEach((m) => { ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'].forEach((k) => { if (m[k]) m[k].anisotropy = anisotropy; }); }); } });
      res(g.scene);
    }, undefined, (e) => { console.warn('model failed', name, e); rej(e); })));
  }
  return cache.get(name);
}

/**
 * Returns a Group immediately; the model is attached when loaded.
 * opts: { pos:[x,y,z], rot:yawRadians, scale:number|[x,y,z], fitHeight:metres, fitWidth:metres, tint:colour, mat:(mesh)=>void, castShadow:true }
 * `pos` is the base-centre of the model (bounding-box bottom-centre).
 */
export function model(name, opts = {}) {
  const g = new THREE.Group(); g.name = `model:${name}`;
  if (opts.pos) g.position.set(...opts.pos);
  g.rotation.y = opts.rot || 0;
  load(name).then((src) => {
    const m = skClone(src);
    // clone materials so per-instance tinting doesn't leak
    m.traverse((o) => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map((x) => x.clone()) : o.material.clone(); if (opts.tint) { [].concat(o.material).forEach((mm) => mm.color && mm.color.multiply(new THREE.Color(opts.tint))); } if (opts.mat) opts.mat(o); } });
    const box = new THREE.Box3().setFromObject(m); const size = box.getSize(new THREE.Vector3()); const ctr = box.getCenter(new THREE.Vector3());
    let s = 1; if (opts.fitHeight) s = opts.fitHeight / size.y; else if (opts.fitWidth) s = opts.fitWidth / Math.max(size.x, size.z); else if (opts.scale) s = typeof opts.scale === 'number' ? opts.scale : 1;
    const wrap = new THREE.Group(); m.position.set(-ctr.x, -box.min.y, -ctr.z); wrap.add(m);
    if (Array.isArray(opts.scale)) wrap.scale.set(...opts.scale); else wrap.scale.setScalar(s);
    g.add(wrap); g.userData.size = size.clone().multiplyScalar(s); g.userData.loaded = true; if (opts.onLoad) opts.onLoad(g, wrap);
    // heavy photogrammetry-style models (plants, lanterns, baskets) are distance-culled and stop casting shadows
    let tris = 0; m.traverse((o) => { if (o.isMesh && o.geometry) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    if (tris > 5000) { g.userData.tris = tris; g.userData.cullR = tris > 40000 ? 8 : tris > 15000 ? 11 : 15; heavy.add(g); m.traverse((o) => { if (o.isMesh) o.castShadow = false; }); }
  }).catch(() => {});
  return g;
}
export const preload = (names) => Promise.all(names.map((n) => load(n).catch(() => null)));
