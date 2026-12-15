// First-person walkthrough (mouse + keyboard, touch look + D-pad), collision, stairs, orbit mode.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LV } from './house.js';
import { pip } from './house.js';

const PR = 0.2;        // player radius
const STEP = 0.52;      // max step-up
export class Walker {
  constructor(camera, dom, house) {
    this.camera = camera; this.dom = dom; this.house = house;
    this.pos = new THREE.Vector3(0, LV.ground, 0); this.yaw = 0; this.pitch = 0; this.vy = 0; this.eye = 1.62;
    this.keys = new Set(); this.touchDir = { f: 0, b: 0, l: 0, r: 0 }; this.mode = 'walk'; this.locked = false; this.camY = 0;
    this.speed = 1.55; this.onRoom = null; this._room = null; this.enabled = true; this.dragging = false;
    this.orbit = new OrbitControls(camera, dom); this.orbit.enabled = false; this.orbit.enableDamping = true; this.orbit.dampingFactor = 0.08; this.orbit.maxPolarAngle = Math.PI * 0.495; this.orbit.minDistance = 4; this.orbit.maxDistance = 140;
    this._bind();
  }
  get floor() { return this.pos.y > LV.f1 - 0.9 ? 1 : 0; }
  setMode(m) {
    this.mode = m;
    if (m === 'orbit') { this.orbit.enabled = true; if (document.pointerLockElement) document.exitPointerLock(); this.camera.fov = 45; const b = this.house.bounds; const c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; this.orbit.target.set(c[0], 3, c[1]); this.camera.position.set(c[0] + 6, 28, c[1] + 46); this.camera.updateProjectionMatrix(); this.orbit.update(); document.body.classList.remove('locked'); }
    else { this.orbit.enabled = false; this.camera.fov = 70; this.camera.updateProjectionMatrix(); this._apply(); }
  }
  teleport(x, z, floor = 0, yawDeg = null) {
    const y = this.groundAt(x, z, floor === 1 ? LV.f1 + 0.1 : LV.f0 + 0.1);
    this.pos.set(x, y ?? (floor === 1 ? LV.f1 : LV.f0), z); this.vy = 0; this.camY = this.pos.y;
    if (yawDeg !== null) this.yaw = THREE.MathUtils.degToRad(yawDeg); this.pitch = 0;
    if (this.mode !== 'walk') this.setMode('walk'); this._apply(); this._detectRoom(true);
  }
  groundAt(x, z, fromY) {
    let best = null;
    for (const w of this.house.walkables) {
      let y = null;
      if (w.fn) y = w.fn(x, z); else if (w.ground || pip([x, z], w.poly)) y = w.y;
      if (y === null || y === undefined) continue;
      if (y <= fromY + STEP && (best === null || y > best)) best = y;
    }
    return best;
  }
  _collide(x, z, fl) {
    for (let it = 0; it < 2; it++) for (const c of this.house.colliders) {
      if (c.fl !== fl) continue;
      const dx = c.x2 - c.x1, dz = c.z2 - c.z1; const L2 = dx * dx + dz * dz;
      let t = L2 < 1e-9 ? 0 : ((x - c.x1) * dx + (z - c.z1) * dz) / L2; t = Math.max(0, Math.min(1, t));
      const qx = c.x1 + dx * t, qz = c.z1 + dz * t; let ex = x - qx, ez = z - qz; const d = Math.hypot(ex, ez); const min = PR + c.r;
      if (d < min) { if (d < 1e-5) { const nl = Math.hypot(dz, dx) || 1; ex = -dz / nl; ez = dx / nl; } else { ex /= d; ez /= d; } x = qx + ex * min; z = qz + ez * min; }
    }
    return [x, z];
  }
  update(dt) {
    if (this.mode === 'orbit') { this.orbit.update(); return; }
    if (!this.enabled) return;
    const k = this.keys; const run = k.has('ShiftLeft') || k.has('ShiftRight');
    let f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + this.touchDir.f - this.touchDir.b;
    let s = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0) + this.touchDir.r - this.touchDir.l;
    if (k.has('ArrowLeft')) this.yaw += 1.8 * dt; if (k.has('ArrowRight')) this.yaw -= 1.8 * dt;
    const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
    const sp = this.speed * (run ? 2.1 : 1);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    // forward = -Z rotated by yaw
    const mx = (-sy * f + cy * s) * sp * dt, mz = (-cy * f - sy * s) * sp * dt;
    let x = this.pos.x + mx, z = this.pos.z + mz; const fl = this.floor;
    [x, z] = this._collide(x, z, fl);
    // vertical
    const gy = this.groundAt(x, z, this.pos.y);
    if (gy !== null) {
      if (gy >= this.pos.y - 0.02) { this.pos.y = gy; this.vy = 0; }
      else { this.vy -= 18 * dt; this.pos.y = Math.max(gy, this.pos.y + this.vy * dt); if (this.pos.y <= gy) this.vy = 0; }
    }
    this.pos.x = x; this.pos.z = z;
    this._apply(dt); this._detectRoom();
  }
  _apply(dt = 1) {
    const targetY = this.pos.y + this.eye;
    this.camY = dt >= 1 ? targetY : THREE.MathUtils.lerp(this.camY, targetY, 1 - Math.exp(-14 * dt));
    this.camera.position.set(this.pos.x, this.camY, this.pos.z);
    this.camera.rotation.order = 'YXZ'; this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
  _detectRoom(force) {
    const r = this.house.roomAtWorld(this.floor, this.pos.x, this.pos.z); const id = r ? r.id : this.pos.y < LV.f0 - 0.1 ? 'out' : 'outdoors';
    if (id !== this._room || force) { this._room = id; this.indoors = !!(r && !r.deck); this.room = r; if (this.onRoom) this.onRoom(r); }
  }
  _look(dx, dy, sens = 0.0024) { this.yaw -= dx * sens; this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.35, 1.35); }
  _bind() {
    const dom = this.dom;
    addEventListener('keydown', (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; this.keys.add(e.code); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    // look around only while the mouse button is held down (click & drag); no pointer lock, so moving or scrolling never turns the view
    dom.addEventListener('mousedown', (e) => { if (this.mode !== 'walk' || e.button !== 0) return; this.dragging = true; this._moved = 0; document.body.classList.add('dragging'); e.preventDefault(); });
    const stop = () => { this.dragging = false; document.body.classList.remove('dragging'); };
    addEventListener('mouseup', stop); addEventListener('blur', stop); document.addEventListener('mouseleave', stop);
    addEventListener('mousemove', (e) => { if (this.mode !== 'walk' || !this.dragging) return; if (!(e.buttons & 1)) { stop(); return; } this._moved += Math.abs(e.movementX) + Math.abs(e.movementY); this._look(-e.movementX, -e.movementY, 0.003); });   // inverted: dragging right turns the view left, dragging up looks down
    // touch look (multi-touch safe: only touches that started on the canvas)
    const tmap = new Map();
    dom.addEventListener('touchstart', (e) => { document.body.classList.add('touch'); for (const t of e.changedTouches) tmap.set(t.identifier, [t.clientX, t.clientY]); }, { passive: true });
    dom.addEventListener('touchmove', (e) => { if (this.mode !== 'walk') return; for (const t of e.changedTouches) { const p = tmap.get(t.identifier); if (!p) continue; this._look(t.clientX - p[0], t.clientY - p[1], 0.0042); tmap.set(t.identifier, [t.clientX, t.clientY]); } e.preventDefault(); }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) tmap.delete(t.identifier); };
    dom.addEventListener('touchend', end); dom.addEventListener('touchcancel', end);
    dom.addEventListener('wheel', (e) => { if (this.mode === 'walk') { this.camera.fov = THREE.MathUtils.clamp(this.camera.fov + e.deltaY * 0.03, 40, 90); this.camera.updateProjectionMatrix(); e.preventDefault(); } }, { passive: false });
    // dpad
    const map = { f: 'f', b: 'b', l: 'l', r: 'r' };
    document.querySelectorAll('#dpad button').forEach((b) => {
      const d = map[b.dataset.dir]; const on = (e) => { document.body.classList.add('touch'); this.touchDir[d] = 1; b.classList.add('on'); e.preventDefault(); }; const off = (e) => { this.touchDir[d] = 0; b.classList.remove('on'); e.preventDefault(); };
      b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('touchend', off, { passive: false }); b.addEventListener('touchcancel', off, { passive: false });
      b.addEventListener('mousedown', on); b.addEventListener('mouseup', off); b.addEventListener('mouseleave', off);
    });
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) document.body.classList.add('touch');
  }
}
