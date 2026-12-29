// Se baigner dans le bassin : deux plongeoirs, des éclaboussures, le courant et la poussée de la cascade.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Jungle } from './jungle';
import { CHUTE, HAUT, RIV } from './jungle';
import { bloc, colle } from './kit';

const V = THREE.Vector3, PI = Math.PI, sm = THREE.MathUtils.smoothstep, N = 90;
export class Baignade {
  private g; private gouttes!: THREE.Points; private gv = new Float32Array(N * 3); private vie = 0; private plouf = 0; private haut = -99; private sol = 0; record = 0; /** Temps passé dans l'eau (s). */ nage = 0;
  constructor(g: Game, private m: Jungle) { this.g = g; }
  build() {
    const g = this.g, m = this.m, A = g.assets, bois = A.mat('weathered_planks', { size: 1.4, color: new THREE.Color(1.15, 0.92, 0.7), rough: 0.95 }), fonce = A.mat('weathered_planks', { size: 0.9, color: new THREE.Color(0.62, 0.46, 0.33), rough: 0.95 }), P = g.physics, o = m.o, B: THREE.BufferGeometry[] = [], F: THREE.BufferGeometry[] = [];
    // Le grand saut : une planche au bord de la falaise, à côté de la chute
    const bx = -0.4, bz = -105, y = HAUT + 0.35; for (let i = 0; i < 15; i++) B.push(bloc(1.5, 0.06, 0.28, bx, y - 0.03, bz - 1.2 + i * 0.3)); for (const s of [-0.6, 0.6]) F.push(bloc(0.14, 0.18, 6, bx + s, y - 0.15, bz + 0.2)); F.push(bloc(0.12, 0.12, 3.2, bx - 0.6, y - 1.25, bz + 1.1, 0.72), bloc(0.12, 0.12, 3.2, bx + 0.6, y - 1.25, bz + 1.1, 0.72)); P.staticBox(o.x + bx, y - 0.09, o.z + bz + 0.9, 1.5, 0.18, 4.6); const rampe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 1.9)); rampe.position.set(o.x + bx, y - 0.2, o.z + bz - 2.1); rampe.rotation.x = -0.24; rampe.updateMatrixWorld(true); m.solIds.add(P.staticMesh(rampe).handle); for (const s of [-0.72, 0.72]) { for (const z of [-1.2, 0.7]) F.push(bloc(0.07, 1.05, 0.07, bx + s, y + 0.5, bz + z)); F.push(bloc(0.05, 0.05, 2, bx + s, y + 1, bz - 0.25)); }
    // Le petit saut : une tour de bois au bord du bassin
    const px = 4.2, pz = -92.6, h = 4.7, sol = m.relief.y(px + 3.2, pz); B.push(bloc(3.4, 0.08, 2, px, h - 0.04, pz)); P.staticBox(o.x + px, h - 0.1, o.z + pz, 3.4, 0.2, 2); for (const [a, b] of [[-0.6, -0.85], [-0.6, 0.85], [1.55, -0.85], [1.55, 0.85]]) { const f = m.relief.y(px + a, pz + b); F.push(bloc(0.16, h - f + 0.6, 0.16, px + a, (h + f - 0.6) / 2, pz + b)); } for (const s of [-0.95, 0.95]) { F.push(bloc(2.5, 0.05, 0.05, px + 0.45, h + 1, pz + s)); for (const a of [-0.75, 0.45, 1.65]) F.push(bloc(0.07, 1.05, 0.07, px + a, h + 0.5, pz + s)); P.staticBox(o.x + px + 0.45, h + 0.55, o.z + pz + s, 2.5, 1.1, 0.06); }
    const n = 19, L = 6.2, x0 = px + 1.7, bas = m.relief.y(x0 + L, pz); for (let i = 1; i <= n; i++) { const t = i / n; B.push(bloc(0.36, 0.06, 1.2, x0 + L * (1 - t) + 0.14, bas + (h - bas) * t - 0.03, pz)); } const pente = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(L, h - bas), 0.12, 1.24)); pente.position.set(o.x + x0 + L / 2, (h + bas) / 2 - 0.06, o.z + pz); pente.rotation.z = -Math.atan2(h - bas, L); pente.updateMatrixWorld(true); m.solIds.add(P.staticMesh(pente).handle); const li = new THREE.BoxGeometry(Math.hypot(L, h - bas) + 0.2, 0.18, 0.07); for (const s of [-0.63, 0.63]) for (const e of [-0.14, 0.95]) { const q = li.clone(); if (e > 0) q.scale(1, 0.4, 0.9); q.rotateZ(-Math.atan2(h - bas, L)); q.translate(x0 + L / 2, (h + bas) / 2 + e, pz + s); F.push(q); } void sol;
    const add = (l: THREE.BufferGeometry[], mat: THREE.Material) => { const k = new THREE.Mesh(colle(l), mat); k.castShadow = k.receiveShadow = true; m.group.add(k); }; add(B, bois); add(F, fonce); m.k.texte('Le petit saut · 5 m', px + 0.5, h + 0.62, pz + 1, 1.9, 0.3, 0, '#2d6a72', '#fff6dd', false); m.k.texte('Le grand saut · 21 m', bx + 0.79, y + 0.62, bz - 0.25, 1.7, 0.28, PI / 2, '#b5532a', '#fff6dd', false); m.k.texte('Le grand saut · 21 m', bx - 0.79, y + 0.62, bz - 0.25, 1.7, 0.28, -PI / 2, '#b5532a', '#fff6dd', false);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); const c = document.createElement('canvas'); c.width = c.height = 32; const q = c.getContext('2d')!, gr = q.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, 32, 32); this.gouttes = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color: '#dfeff2', size: 0.17, transparent: true, depthWrite: false, opacity: 0.85 })); this.gouttes.visible = false; this.gouttes.frustumCulled = false; m.group.add(this.gouttes);
  }
  /** Gerbe d'eau, plus haute quand on tombe de haut. */
  gerbe(x: number, z: number, v: number) { const P = this.gouttes.geometry.attributes.position; for (let i = 0; i < N; i++) { const a = Math.random() * 6.28, r = 0.15 + Math.random() * 0.35, k = v * (0.12 + Math.random() * 0.24); P.setXYZ(i, x + Math.cos(a) * r, 0.05, z + Math.sin(a) * r); this.gv.set([Math.cos(a) * k * 0.75, k * (0.8 + Math.random() * 1.2), Math.sin(a) * k * 0.75], i * 3); } this.vie = 1.6; this.gouttes.visible = true; }
  eclabousse(v: number) {
    const g = this.g, p = g.player.pos, saut = this.haut; this.plouf = Math.min(1, v / 5); g.sound.plouf(Math.min(1, v / 6)); this.gerbe(p.x - this.m.o.x, p.z - this.m.o.z, Math.min(16, v)); g.input.vibre(0.4, 0.6, 180);
    if (saut > 2.6) { const h = Math.round(saut); g.needs.add('plaisir', Math.min(30, 6 + h)); g.hud.toast(h > 15 ? `Un saut de ${h} mètres ! Tout le bassin en tremble.` : `Beau saut : ${h} mètres !`); this.record = Math.max(this.record, h); } this.haut = -99;
  }
  update(dt: number) {
    const g = this.g, p = g.player, m = this.m, x = p.pos.x - m.o.x, z = p.pos.z - m.o.z, u = m.riviere.u.uNage.value as THREE.Vector4; this.plouf *= Math.exp(-dt * 1.6);
    if (p.state === 'free' && !p.nage) { if (p.grounded) this.haut = p.pos.y; } else if (p.nage) this.haut = -99; const W = p.state === 'free' && p.pos.y < 0.1 ? m.eau(p.pos.x, p.pos.z) : null; u.set(x, z, W ? Math.min(1, p.speed * 0.5 + 0.12) + this.plouf * 1.6 : this.plouf, p.speed);
    if (p.nage) {
      this.nage += dt; g.needs.add('plaisir', dt * 0.55); g.needs.add('hygiene', dt * 0.8);
      // Le courant de la rivière, et la cascade qui repousse
      const r = RIV.pres(x, z, 12); let vx = 0, vz = 0; if (r && r.s > 16) { const a = RIV.a(r.s), k = 0.45 * (1 - Math.min(1, r.d / 9)); vx = Math.sin(a.cap) * k; vz = Math.cos(a.cap) * k; } const dc = Math.hypot((x - CHUTE.x) * 0.55, z - CHUTE.z - CHUTE.jet), f = (1 - sm(dc, 0.8, 3.6)) * 2.4; vz += f; if (vx || vz) { p.vel.x += (vx * 2.4 * dt); p.vel.z += (vz * 2.4 * dt); } if (z > 150) { p.vel.z = Math.min(p.vel.z, 0); g.hud.hint('Plus loin, le courant est trop fort.'); }
    }
    if (this.vie > 0) { this.vie -= dt; const P = this.gouttes.geometry.attributes.position, v = this.gv; for (let i = 0; i < N; i++) { v[i * 3 + 1] -= 9.8 * dt; P.setXYZ(i, P.getX(i) + v[i * 3] * dt, P.getY(i) + v[i * 3 + 1] * dt, P.getZ(i) + v[i * 3 + 2] * dt); if (P.getY(i) < -0.1) P.setY(i, -5); } P.needsUpdate = true; if (this.vie <= 0) this.gouttes.visible = false; }
  }
}
