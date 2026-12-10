// Static-mesh merging: collapses the many small procedural meshes of a layer option into a few draw calls
// (grouped by material, shadow flags and a coarse spatial cell so frustum culling still works).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CELL = 5;           // metres
const MAX_VERTS = 60000;

function blocked(o, root) {
  for (let p = o; p && p !== root.parent; p = p.parent) {
    if (p.userData && (p.userData.noMerge || p.userData.keep || p.userData.fanSpeed !== undefined)) return true;
    if (p.isLight || (p.name && p.name.startsWith('model:'))) return true;
  }
  return false;
}

export function mergeStatic(root) {
  root.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const victims = [];
  const c = new THREE.Vector3(), m = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.geometry || !o.geometry.attributes.position) return;
    if (!o.visible || o.userData.noMerge || /^(ceil\.|roof\.|slabedge|deckceil|doorleaf)/.test(o.name) || blocked(o, root)) return;
    const g = o.geometry; if (g.morphAttributes && Object.keys(g.morphAttributes).length) return;
    const sig = Object.keys(g.attributes).sort().join(',') + (g.index ? 'i' : 'n');
    o.getWorldPosition(c); c.applyMatrix4(inv);
    const key = `${o.material.uuid}|${+o.castShadow}${+o.receiveShadow}|${o.renderOrder}|${sig}|${Math.floor(c.x / CELL)},${Math.floor(c.y / 4)},${Math.floor(c.z / CELL)}`;
    let b = buckets.get(key); if (!b) { b = { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, ro: o.renderOrder, list: [] }; buckets.set(key, b); }
    b.list.push(o);
  });
  let merged = 0;
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    let chunk = [], verts = 0;
    const flush = () => {
      if (chunk.length < 2) { chunk = []; verts = 0; return; }
      const geoms = chunk.map((o) => { const g = o.geometry.clone(); g.clearGroups(); m.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(m); return g; });
      const mg = mergeGeometries(geoms, false);
      geoms.forEach((g) => g.dispose());
      if (mg) {
        const mesh = new THREE.Mesh(mg, b.mat); mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.renderOrder = b.ro; mesh.name = 'merged';
        root.add(mesh); chunk.forEach((o) => victims.push(o)); merged += chunk.length;
      }
      chunk = []; verts = 0;
    };
    for (const o of b.list) { const n = o.geometry.attributes.position.count; if (verts + n > MAX_VERTS) flush(); chunk.push(o); verts += n; }
    flush();
  }
  for (const o of victims) { if (o.parent) o.parent.remove(o); }
  // drop now-empty groups so traversal stays cheap
  const prune = (g) => { for (const ch of [...g.children]) { if (ch.isGroup || ch.type === 'Object3D') { prune(ch); if (!ch.children.length && !ch.userData.keep && !ch.userData.noMerge && ch.userData.fanSpeed === undefined) g.remove(ch); } } };
  prune(root);
  return merged;
}
