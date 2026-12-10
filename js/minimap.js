// Mini-map: draws the traced plan for the floor the player is on. Tap/click to teleport.
import { GF, FF, toWorld } from './plan-data.js';
import { LV } from './house.js';

export class Minimap {
  constructor(canvas, house, walker) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.house = house; this.w = walker; this.open = false; this.fl = 0;
    const b = house.bounds; const pad = 3; this.b = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
    const W = this.b[2] - this.b[0], H = this.b[3] - this.b[1]; this.s = Math.min(canvas.width / W, canvas.height / H);
    this.ox = (canvas.width - W * this.s) / 2; this.oz = (canvas.height - H * this.s) / 2;
    canvas.addEventListener('pointerdown', (e) => { const r = canvas.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * canvas.width, py = ((e.clientY - r.top) / r.height) * canvas.height; const x = (px - this.ox) / this.s + this.b[0], z = (py - this.oz) / this.s + this.b[1]; const room = house.roomAtWorld(this.fl, x, z); if (room) { this.w.teleport(x, z, this.fl); } e.stopPropagation(); });
    this.polys = { 0: this._polys(GF), 1: this._polys(FF) };
  }
  _polys(D) { return { rooms: D.rooms.map((r) => r.poly.map(toWorld)), decks: D.decks.map((r) => r.poly.map(toWorld)), walls: D.walls.map((w) => ({ k: w.kind, p: w.pts.map(toWorld) })) }; }
  setOpen(o) { this.open = o; this.c.classList.toggle('open', o); }
  P(x, z) { return [(x - this.b[0]) * this.s + this.ox, (z - this.b[1]) * this.s + this.oz]; }
  draw() {
    if (!this.open) return; const g = this.g, fl = this.w.floor; this.fl = fl; const D = this.polys[fl];
    g.clearRect(0, 0, this.c.width, this.c.height);
    const path = (poly) => { g.beginPath(); poly.forEach((p, i) => { const q = this.P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); };
    // pool (ground floor only)
    if (fl === 0) { path(this.house.poolPoly); g.fillStyle = 'rgba(70,160,175,.55)'; g.fill(); }
    g.fillStyle = 'rgba(160,130,90,.28)'; for (const d of D.decks) { path(d); g.fill(); }
    g.fillStyle = 'rgba(236,228,210,.2)'; g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
    for (const r of D.rooms) { path(r); g.fill(); g.stroke(); }
    for (const w of D.walls) { g.strokeStyle = w.k === 'glass' ? 'rgba(120,190,230,.9)' : w.k === 'rail' ? 'rgba(200,200,200,.45)' : 'rgba(245,240,228,.95)'; g.lineWidth = w.k === 'solid' ? 3 : 1.6; g.beginPath(); w.p.forEach((p, i) => { const q = this.P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.stroke(); }
    // player
    const p = this.P(this.w.pos.x, this.w.pos.z); const a = this.w.mode === 'walk' ? this.w.yaw : 0;
    g.save(); g.translate(p[0], p[1]); g.rotate(-a);
    g.fillStyle = 'rgba(201,162,90,.28)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 38, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62); g.closePath(); g.fill();
    g.fillStyle = '#c9a25a'; g.strokeStyle = '#1a1d15'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '600 15px Inter,sans-serif'; g.fillText(fl === 0 ? 'GROUND FLOOR' : 'FIRST FLOOR', 12, 22);
  }
}
