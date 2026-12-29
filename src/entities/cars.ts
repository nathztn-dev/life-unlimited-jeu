// Les voitures : conduite, collisions, phares, bruit du moteur et caméra. Personne n'est jamais blessé : la voiture freine toute seule devant quelqu'un.
import * as THREE from 'three';
import { G, groups, RAPIER } from '../core/physics';
import { wrap } from './character';
import type { Game } from '../game';
import type { Item } from '../world/things';
import type { Pilote } from './engins';
import type { Masse } from './trafic';

export type Spec = {
  id: string; label: string; model: string; scale: number;
  /** Largeur, hauteur, longueur (avant mise à l'échelle). */ size: [number, number, number];
  /** Rayon des roues, essieu avant, essieu arrière. */ wheels: [number, number, number];
  /** Bassin du conducteur, puis centre du volant (x vers la gauche, y vers le haut, z vers l'avant) et son rayon. */ seat: [number, number, number]; hands: [number, number, number, number]; /** Le modèle n'a pas de volant : on en fabrique un. */ rim?: boolean;
  /** Vitesse maximale et accélération. */ top: number; pull: number; mass: number; tone: number;
  /** Place de départ : x, z, direction. */ home: [number, number, number];
};
const SPECS: Spec[] = [
  { id: 'citadine', label: 'la citadine', model: 'voiture_citadine', scale: 1.12, size: [1.31, 1.32, 3.25], wheels: [0.228, 1.074, -0.917], seat: [0.29, 0.42, -0.2], hands: [0.255, 0.755, 0.33, 0.135], top: 13, pull: 3.4, mass: 800, tone: 1.15, home: [11.5, 23.1, -Math.PI / 2] },
  { id: 'fourgonnette', label: 'la fourgonnette de la boulangerie', model: 'voiture_fourgonnette', scale: 1, size: [2.0, 2.43, 4.6], wheels: [0.356, 1.13, -1.607], seat: [0.45, 1.06, 0.95], hands: [0.45, 1.36, 1.38, 0.18], rim: true, top: 11, pull: 2.5, mass: 1700, tone: 0.8, home: [99, 28.4, Math.PI / 2] },
  { id: 'berline', label: 'la berline rouge', model: 'voiture_berline', scale: 1, size: [1.76, 1.49, 4.5], wheels: [0.308, 1.471, -1.324], seat: [0.38, 0.45, 0.02], hands: [0.4, 0.93, 0.56, 0.17], top: 16, pull: 4, mass: 1400, tone: 1, home: [119.4, 34.5, 0] },
];
const ROAD = -0.29, FEET = groups(0xffff, G.STATIC | G.DOOR | G.NPC | G.PLAYER_WALL | G.ITEM);

export class Car {
  pos = new THREE.Vector3(); yaw = 0; v = 0; steer = 0; root = new THREE.Group(); quat = new THREE.Quaternion();
  readonly w: number; readonly h: number; readonly l: number; private r: number; private zf: number; private zr: number;
  private wheels: { o: THREE.Object3D; front: boolean }[] = []; private spin = 0; private rim = new THREE.Group(); private body: RAPIER.RigidBody; private box: RAPIER.Cuboid; private pitch = 0; private roll = 0; private y = ROAD; private lean = 0; private dive = 0; private drift = 0;
  private glow: THREE.Sprite[] = []; private stop: THREE.Sprite[] = []; handle = [new THREE.Vector3(), new THREE.Vector3()]; braking = false; private hitT = 0;
  constructor(private g: Game, public s: Spec) {
    const k = s.scale; this.w = s.size[0] * k; this.h = s.size[1] * k; this.l = s.size[2] * k; this.r = s.wheels[0] * k; this.zf = s.wheels[1] * k; this.zr = s.wheels[2] * k;
    const o = g.assets.prop(s.model, false); o.scale.setScalar(k); this.root.add(o); g.view.scene.add(this.root);
    o.traverse((c) => { if (/^wheel_/.test(c.name) && !/^wheel_/.test(c.parent?.name ?? '')) { c.rotation.order = 'YXZ'; this.wheels.push({ o: c, front: /_f[lr]/.test(c.name) }); } });
    const halo = (x: number, y: number, z: number, c: string, size: number, list: THREE.Sprite[]) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); m.position.set(x, y, z); m.scale.setScalar(size); m.visible = false; this.root.add(m); list.push(m); };
    for (const e of [-1, 1]) { halo(e * this.w * 0.36, this.h * 0.42, this.l / 2 + 0.03, '#fff1d0', 0.55, this.glow); halo(e * this.w * 0.38, this.h * 0.45, -this.l / 2 - 0.03, '#ff2a18', 0.27, this.stop); }
    if (s.rim) { const [x, y, z, r] = s.hands, m = g.assets.plain('#1c1d1f', 0.5), put = (geo: THREE.BufferGeometry, rz = 0) => { const n = new THREE.Mesh(geo, m); n.rotation.z = rz; this.rim.add(n); }; put(new THREE.TorusGeometry(r, 0.013, 10, 36)); for (const a of [0, 2.1, -2.1]) { const g2 = new THREE.CylinderGeometry(0.008, 0.008, r, 6); g2.translate(0, r / 2, 0); put(g2, a + Math.PI); } const col = new THREE.CylinderGeometry(0.018, 0.018, 0.5, 8); col.rotateX(Math.PI / 2); col.translate(0, 0, 0.25); put(col); this.rim.position.set(x, y, z + 0.06); this.rim.rotation.set(0.75, 0, 0, 'XYZ'); this.root.add(this.rim); }
    const P = g.physics; this.body = P.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()); const hy = (this.h - 0.2) / 2;
    P.world.createCollider(RAPIER.ColliderDesc.cuboid(this.w / 2 - 0.03, hy * 0.55, this.l / 2 - 0.02).setTranslation(0, 0.2 + hy * 0.55, 0).setCollisionGroups(groups(G.STATIC, 0xffff)).setFriction(0.5), this.body);
    const cab = s.id === 'fourgonnette' ? this.l * 0.44 : this.l * 0.27; P.world.createCollider(RAPIER.ColliderDesc.cuboid(this.w / 2 - 0.14, hy * 0.46, cab).setTranslation(0, 0.2 + hy * 1.54, -this.l * 0.06).setCollisionGroups(groups(G.STATIC, 0xffff)).setFriction(0.5), this.body);
    this.box = new RAPIER.Cuboid(this.w / 2 - 0.02, (this.h - 0.55) / 2, this.l / 2); this.park();
  }
  /** Remise à sa place de départ. */
  park(at: [number, number, number] = this.s.home) { this.pos.set(at[0], ROAD, at[1]); this.yaw = at[2]; this.v = this.steer = this.drift = 0; this.ground(1); this.apply(); this.body.setTranslation(this.pos, true); this.body.setRotation(this.quat, true); }
  owns(c: RAPIER.Collider) { return c.parent()?.handle === this.body.handle; }
  get dir() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  /** Point de la voiture (x gauche, y haut, z avant) → monde. */
  at(x: number, y: number, z: number) { return new THREE.Vector3(x, y, z).applyQuaternion(this.quat).add(this.root.position); }
  /** Monde → repère de la voiture vue de dessus : [gauche, avant]. */
  local(p: THREE.Vector3): [number, number] { const dx = p.x - this.pos.x, dz = p.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [dx * c - dz * s, dx * s + dz * c]; }

  /** Ce que toucherait la voiture à cet endroit. */
  private touches(x: number, z: number, yaw: number) {
    const out: RAPIER.Collider[] = []; this.g.physics.world.intersectionsWithShape({ x, y: this.pos.y + 0.36 + (this.h - 0.55) / 2, z }, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, this.box, (c) => { out.push(c); return true; }, undefined, FEET, undefined, this.body, (c) => !(c.parent() === null && !c.isEnabled())); return out;
  }
  private ignore = new Set<number>();
  private free(x: number, z: number, yaw: number) {
    let ok = true; for (const c of this.touches(x, z, yaw)) {
      if (this.ignore.has(c.handle)) continue; const i = this.g.things.byCollider(c.handle);
      if (i && !i.held && i.mass < 32) { this.shove(i); continue; } ok = false;
    }
    return ok;
  }
  /** Un petit objet sur la route : il est poussé, la voiture ralentit à peine. */
  private shove(i: Item) { if (i.fixed) i.free(); const d = this.dir.multiplyScalar(this.v), n = i.aim.clone().sub(this.pos).setY(0).normalize(); i.body.setLinvel({ x: d.x * 1.05 + n.x, y: Math.min(3, 0.6 + Math.abs(this.v) * 0.18), z: d.z * 1.05 + n.z }, true); if (this.hitT <= 0 && Math.abs(this.v) > 1.5) { this.hitT = 0.5; this.g.sound.thud(3 + Math.abs(this.v)); this.g.npcs.noise(i.aim, i); } this.v *= 1 - Math.min(0.2, i.mass * 0.006); }

  /** gas : 1 = accélère, -1 = freine ou recule. turn : 1 = gauche. */
  drive(dt: number, gas: number, turn: number, hand: boolean) {
    const S = this.s, f = Math.abs(this.v); this.braking = hand || (gas !== 0 && Math.sign(gas) !== Math.sign(this.v) && f > 0.4); this.hitT -= dt;
    // Quelqu'un devant : la voiture freine d'elle-même
    let near = Infinity; const sg = Math.sign(this.v || gas); for (const n of this.g.npcs.list) { if (n.hidden || Math.abs(n.pos.y - this.pos.y) > 1.5) continue; const [a, b] = this.local(n.pos), d = b * sg - this.l / 2; if (Math.abs(a) < this.w / 2 + 0.4 && d > -0.3 && d < near) near = d; } const calm = Math.sqrt(2 * 6.5 * Math.max(0, near - 0.7));
    let a = 0; if (gas > 0) a = this.v < -0.3 ? 8 * gas : S.pull * (gas - Math.max(0, this.v) / S.top); else if (gas < 0) a = this.v > 0.3 ? 8 * gas : this.v > 4 * gas ? 2.2 * gas : 0;
    a -= this.v * 0.09 + Math.sign(this.v) * (gas ? 0 : 0.9); const was = this.v; this.v += a * dt; if (!gas && was * this.v < 0) this.v = 0; if (hand) this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 6 * dt);
    if (Math.abs(this.v) > calm) { this.v = Math.sign(this.v) * Math.max(calm, Math.abs(this.v) - 11 * dt); this.braking = true; }
    // Direction : moins de braquage à grande vitesse, et une limite d'adhérence
    const max = 0.62 / (1 + f * 0.13); this.steer += (turn * max - this.steer) * (1 - Math.exp(-dt * (turn ? 5 : 8))); const base = this.zf - this.zr; let rate = (this.v * Math.tan(this.steer)) / base; const grip = hand ? 10 : 7; if (Math.abs(rate * this.v) > grip) rate = (Math.sign(rate) * grip) / f; if (hand && f > 3) rate *= 1.45;
    this.drift += ((hand && f > 4 ? -rate * f * 0.16 : 0) - this.drift) * (1 - Math.exp(-dt * 3)); this.lean += (THREE.MathUtils.clamp(-rate * this.v * 0.006, -0.05, 0.05) - this.lean) * (1 - Math.exp(-dt * 6)); this.dive += (THREE.MathUtils.clamp(-(this.v - was) / Math.max(dt, 1e-3) * 0.0035, -0.03, 0.035) - this.dive) * (1 - Math.exp(-dt * 6));
    const n = Math.max(1, Math.ceil((Math.abs(this.v) * dt) / 0.15)), h = dt / n; this.ignore = new Set(this.touches(this.pos.x, this.pos.z, this.yaw).map((c) => c.handle));
    for (let i = 0; i < n && (this.v || rate); i++) {
      const y = this.yaw + rate * h, m = this.yaw + (rate * h) / 2, sx = Math.sin(m), sz = Math.cos(m), x = this.pos.x + sx * this.v * h + sz * this.drift * h, z = this.pos.z + sz * this.v * h - sx * this.drift * h; if (this.free(x, z, y)) { this.pos.x = x; this.pos.z = z; this.yaw = y; continue; }
      // On frotte : la voiture glisse le long de l'obstacle
      let ok = false; for (const [o, q] of [[0.03, 0.012], [0.03, -0.012], [0.07, 0.03], [0.07, -0.03]]) for (const s of [1, -1]) { const X = x + sz * o * s, Z = z - sx * o * s; if (!ok && this.free(X, Z, this.yaw + q)) { this.pos.x = X; this.pos.z = Z; this.yaw += q; ok = true; } }
      if (ok) { this.v *= 1 - Math.min(0.5, dt * 1.6); if (this.hitT <= 0 && f > 2) { this.hitT = 0.35; this.g.sound.brush(1.5); } continue; }
      if (Math.abs(this.v) > 1.5 && this.hitT <= 0) { this.hitT = 0.6; this.g.sound.thud(4 + Math.abs(this.v) * 2); this.g.cars.jolt = Math.min(0.12, Math.abs(this.v) * 0.012); this.g.input.vibre(Math.min(1, Math.abs(this.v) * 0.09), 0.4, 220); } this.v = Math.abs(this.v) > 1.5 ? -this.v * 0.14 : 0; break;
    }
    this.spin += (this.v * dt) / this.r;
  }
  /** Suit la hauteur du sol sous chaque roue (trottoirs, bosses). */
  private ground(dt: number) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = this.w * 0.42, W = this.g.physics.world, y = (a: number, b: number) => { const h = W.castRay(new RAPIER.Ray({ x: this.pos.x + a * c + b * s, y: this.pos.y + 0.9, z: this.pos.z - a * s + b * c }, { x: 0, y: -1, z: 0 }), 4, true, undefined, groups(0xffff, G.STATIC), undefined, this.body, (k) => !this.g.things.byCollider(k.handle)); return h ? this.pos.y + 0.9 - h.timeOfImpact : this.pos.y; };
    const fl = y(x, this.zf), fr = y(-x, this.zf), rl = y(x, this.zr), rr = y(-x, this.zr), k = dt >= 1 ? 1 : 1 - Math.exp(-dt * 13), lim = (n: number) => THREE.MathUtils.clamp(n, -0.2, 0.2);
    this.y += ((fl + fr + rl + rr) / 4 - this.y) * k; this.pitch += (lim(-Math.atan2((fl + fr - rl - rr) / 2, this.zf - this.zr)) - this.pitch) * k; this.roll += (lim(Math.atan2((fl + rl - fr - rr) / 2, x * 2)) - this.roll) * k; this.pos.y = this.y;
  }
  private apply() {
    this.quat.setFromEuler(new THREE.Euler(this.pitch + this.dive, this.yaw, this.roll + this.lean, 'YXZ')); this.root.position.set(this.pos.x, this.y, this.pos.z); this.root.quaternion.copy(this.quat); this.rim.rotation.z = -this.steer * 1.3; for (const w of this.wheels) w.o.rotation.set(this.spin, w.front ? this.steer : 0, 0);
    for (const [i, e] of [1, -1].entries()) this.handle[i].copy(this.at(e * (this.w / 2), this.h * 0.55, this.s.seat[2] * this.s.scale));
  }
  /** Phares forcés par le conducteur (null = selon l'heure). */ feux: boolean | null = null;
  update(dt: number, mine: boolean, night: boolean) {
    if (!mine) { this.braking = false; if (this.v || this.steer) { this.v = 0; this.dive *= 0.9; } this.steer *= 0.9; } const d = Math.hypot(this.pos.x - this.g.player.pos.x, this.pos.z - this.g.player.pos.z); this.root.visible = d < 130; if (!mine && Math.abs(this.steer) < 1e-3 && Math.abs(this.lean) < 1e-3) this.lean = this.dive = 0; else { this.lean *= mine ? 1 : 0.9; this.ground(dt); this.apply(); this.body.setNextKinematicTranslation(this.root.position); this.body.setNextKinematicRotation(this.quat); }
    for (const m of this.glow) m.visible = mine && night; for (const m of this.stop) { m.visible = mine && (night || this.braking); m.material.opacity = this.braking ? 1 : 0.45; }
  }
}
let round: THREE.CanvasTexture | null = null;
function dot() { if (round) return round; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return (round = new THREE.CanvasTexture(c)); }

export class Cars implements Pilote {
  /** Toutes les voitures, celles de la circulation comprises (voir trafic.ts). */ tous: Masse[] = [];
  /** Halo d'un phare. */ halo = (o: THREE.Object3D, x: number, y: number, z: number, c: string, size: number) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); m.position.set(x, y, z); m.scale.setScalar(size); m.visible = false; o.add(m); return m; };
  /** Lumière des phares sur la route. */ nappe() { const m = new THREE.Mesh(this.pool.geometry, (this.nappeM ??= Object.assign((this.pool.material as THREE.MeshBasicMaterial).clone(), { opacity: 0.075 }))); m.visible = false; return m; } private nappeM?: THREE.MeshBasicMaterial;
  /** Rien à afficher en roulant ; arrêté, on peut sortir. (Phares automatiques la nuit.) */ get touches(): [string, string][] { return Math.abs(this.mine?.v ?? 0) < 1.5 ? [['E', 'Sortir']] : []; }
  list: Car[]; mine: Car | null = null; jolt = 0; private beam = new THREE.SpotLight('#ffeccb', 0, 38, 0.55, 0.7, 1.3); /** Qualité basse : simple tache de lumière sur la route. */ private pool!: THREE.Mesh; private low = false; private rest = 0; private last = 0; private inside = false; private dist = 5; private shout = 0;
  constructor(private g: Game) {
    this.list = SPECS.map((s) => new Car(g, s)); g.view.scene.add(this.beam, this.beam.target);
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d')!, im = x.createImageData(64, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const v = 1 - j / 127, w = 0.22 + v * 0.75, u = Math.abs(i / 31.5 - 1) / w, k = Math.max(0, 1 - u * u) ** 2 * Math.min(1, v * 7) * (1 - v) ** 2; im.data.set([255, 232, 196, 255 * k], (j * 64 + i) * 4); } x.putImageData(im, 0, 0); const geo = new THREE.PlaneGeometry(7, 16); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI); geo.translate(0, 0, 8); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; this.pool = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.pool.visible = false; g.view.scene.add(this.pool);
    for (const c of this.list) this.poignees(c);
  }
  /** Une voiture de plus (volée dans la circulation). */
  ajoute(c: Car) { this.list.push(c); this.poignees(c); }
  private poignees(c: Car) { for (const [i, p] of c.handle.entries()) this.g.things.add({ id: `voiture-${c.s.id}${i}`, pos: p, reach: 1.9, sight: false, label: () => (this.g.player.free && !this.g.player.held ? 'Conduire ' + c.s.label : null), use: () => this.enter(c) }); }
  enter(c: Car) { this.mine = c; this.g.player.drive(this); this.g.player.camYaw = c.yaw + Math.PI; this.g.player.camPitch = 0.22; this.last = c.yaw; this.rest = 9; this.g.sound.door(false); this.seat(c); this.g.hud.toast('Z pour avancer, S pour freiner ou reculer. Molette : vue du conducteur.'); }
  /** On veut sortir en roulant : la voiture freine d'abord, puis on descend. */ private sort = false;
  leave(force = false) {
    const c = this.mine; if (!c) return; if (!force && Math.abs(c.v) > 1.5) { this.sort = true; return; }
    this.sort = false; this.mine = null; c.v = 0; this.g.player.alight(this.exit(c)); this.g.player.camYaw = c.yaw + Math.PI; this.g.sound.engine(0, 0); this.g.sound.door(false); this.g.hud.speed(null); this.beam.intensity = 0;
  }
  /** Endroit libre à côté de la voiture : portière gauche, puis droite, derrière, devant. */
  private exit(c: Car) {
    const z = c.s.seat[2] * c.s.scale, W = this.g.physics, cap = new RAPIER.Capsule(0.55, 0.22), at = [[c.w / 2 + 0.42, z], [-c.w / 2 - 0.42, z], [c.w / 2 + 0.42, -1], [-c.w / 2 - 0.42, -1], [0, -c.l / 2 - 0.6], [0, c.l / 2 + 0.6]].map(([x, k]) => c.at(x, 0, k));
    for (const p of at) { const y = W.groundY(p.x, p.z, c.pos.y + 0.9) ?? c.pos.y; if (Math.abs(y - c.pos.y) < 0.4 && !W.world.intersectionWithShape({ x: p.x, y: y + 0.95, z: p.z }, { x: 0, y: 0, z: 0, w: 1 }, cap, undefined, groups(0xffff, G.STATIC | G.DOOR | G.PLAYER_WALL))) return p.setY(y); }
    return at[4];
  }
  /** Le conducteur sur son siège, mains sur le volant. */
  private seat(c: Car) {
    const p = this.g.player, k = c.s.scale, [x, y, z] = c.s.seat, [hx, hy, hz, R] = c.s.hands, a = -c.steer * 1.3; p.pos.copy(c.at(x * k, y * k - 0.47, z * k)); p.facing = c.yaw; p.ride = { pos: p.pos, quat: c.quat }; p.exitTo(c.at(c.w / 2 + 0.5, 0.05, z * k));
    p.char.reach.l = c.at(hx * k + Math.cos(a) * R, hy * k - Math.sin(a) * R * 0.9, hz * k - 0.03); p.char.reach.r = c.at(hx * k - Math.cos(a) * R, hy * k + Math.sin(a) * R * 0.9, hz * k - 0.03);
  }
  horn() {
    const c = this.mine; if (!c) return; this.g.sound.horn(c.s.tone);
    for (const n of this.g.npcs.list) if (!n.hidden && !n.life?.inside) { const [a, b] = c.local(n.pos); if (b > 0 && b < c.l / 2 + 9 && Math.abs(a) < c.w / 2 + 0.9) this.push(c, n, a, true); else if (n.pos.distanceTo(c.pos) < 9) n.greet = Math.max(n.greet, 1.5); }
  }
  private push(c: Car, n: Game['npcs']['list'][number], a: number, loud = false) { const s = a >= 0 ? 1 : -1; n.dodge(s * Math.cos(c.yaw), -s * Math.sin(c.yaw)); const t = performance.now(); if (t > this.shout && (loud || Math.abs(c.v) > 5)) { this.shout = t + 6000; n.say(this.g.parole.dit(n, loud ? 'klaxon' : 'voiture')); } }

  /** Un piéton contourne les voitures : renvoie sa nouvelle direction, ou null si rien ne gêne. */
  around(p: THREE.Vector3, h: number, l: number): number | null {
    for (const c of this.tous.length ? this.tous : this.list) {
      if (Math.abs(c.v) > 1 && c !== this.mine) continue; if (Math.abs(p.x - c.pos.x) > 6 || Math.abs(p.z - c.pos.z) > 6 || Math.abs(p.y - c.pos.y) > 1.5) continue; const [x, z] = c.local(p), H = h - c.yaw, X = c.w / 2 + 0.42, Z = c.l / 2 + 0.42, dx = Math.sin(H), dz = Math.cos(H);
      if (Math.abs(x) < X && Math.abs(z) < Z) return X - Math.abs(x) < Z - Math.abs(z) ? c.yaw + Math.sign(x || 1) * (Math.PI / 2) * (dz > 0 ? 0.55 : 1.45) : c.yaw + (z > 0 ? 0 : Math.PI) + (dx > 0 ? 1 : -1) * (z > 0 ? 1 : -1) * 0.7;
      let t0 = 0, t1 = Math.min(l, 2.4); for (const [o, d, m] of [[x, dx, X], [z, dz, Z]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(o) > m) t0 = 9; continue; } const u = (-m - o) / d, v = (m - o) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } if (t0 >= t1) continue;
      let lo = 0, hi = 0; for (const i of [-1, 1]) for (const j of [-1, 1]) { const a = wrap(Math.atan2(i * X - x, j * Z - z) - H); lo = Math.min(lo, a); hi = Math.max(hi, a); } return h + (hi < -lo ? hi + 0.12 : lo - 0.12);
    }
    return null;
  }
  update(dt: number) {
    const I = this.g.input, c = this.mine, h = this.g.clock.hour, night = h < 7 || h > 18.8;
    if (c) {
      const gas = this.sort ? -Math.sign(c.v) : I.gaz, turn = I.volant, hand = I.is('Space'); c.drive(dt, gas, turn, hand); if (this.sort && Math.abs(c.v) < 0.8) { this.leave(); return; } if (I.hit('KeyH')) this.horn(); if (I.hit('KeyF')) { c.feux = !(c.feux ?? night); this.g.sound.click(); }
      const f = Math.abs(c.v); for (const n of this.g.npcs.list) if (!n.hidden && !n.life?.inside && f > 0.8) { const [a, b] = c.local(n.pos), d = b * Math.sign(c.v) - c.l / 2; if (d > -c.l && d < f * 1.5 + 2.2 && Math.abs(a) < c.w / 2 + 0.7) this.push(c, n, a); }
      const top = c.s.top, gear = Math.min(3, Math.floor((f / top) * 4)), in4 = (f / top) * 4 - gear; this.g.sound.engine((0.22 + in4 * 0.55 + gear * 0.06) * c.s.tone, 0.35 + (gas ? 0.65 : 0)); this.g.sound.skid(hand && f > 3 ? 1 : 0); this.g.hud.speed(Math.round(f * 3.6)); this.g.needs.add('plaisir', dt * 0.12 * Math.min(1, f / 5));
    }
    for (const k of this.list) { if (k !== c) k.feux = null; k.update(dt, k === c, (k === c ? k.feux : null) ?? night); }
    const phare = !!c && (c.feux ?? night); if (c) { this.seat(c); this.beam.position.copy(c.at(0, c.h * 0.45, c.l / 2 + 0.1)); this.beam.target.position.copy(c.at(0, -0.6, c.l / 2 + 9)); this.beam.intensity = phare ? 60 : 0; this.pool.position.copy(c.at(0, 0.03, c.l / 2 + 0.2)); this.pool.rotation.y = c.yaw; } this.pool.visible = phare && night && this.low;
  }
  setQuality(low: boolean) { this.low = low; this.beam.visible = !low; }
  /** Caméra : derrière la voiture, ou à la place du conducteur quand on zoome au plus près. */
  camera(dt: number, cam: THREE.PerspectiveCamera) {
    const c = this.mine!, p = this.g.player, I = this.g.input; this.rest = I.regarde ? 0 : this.rest + dt; const was = this.inside; this.inside = p.zoom < 0.62; this.jolt *= Math.exp(-dt * 8);
    if (this.inside) {
      p.camYaw += wrap(c.yaw - this.last); if (!was) { p.camYaw = c.yaw + Math.PI; p.camPitch = 0.1; } if (this.rest > 1.5 && Math.abs(c.v) > 2) { const k = 1 - Math.exp(-dt * 2); p.camYaw += wrap(c.yaw + Math.PI - p.camYaw) * k; p.camPitch += (0.08 - p.camPitch) * k; }
      const [x, y, z] = c.s.seat, k = c.s.scale, off = Math.abs(wrap(p.camYaw - c.yaw - Math.PI)); cam.position.copy(c.at(x * k, y * k + 0.69 * p.char.look.height, z * k + 0.13)); cam.rotation.set(-p.camPitch, p.camYaw, 0, 'YXZ'); p.char.opacity(off < 1.1 ? 1 : 0);
    } else {
      if (this.rest > 1.1 && Math.abs(c.v) > 1) { const k = 1 - Math.exp(-dt * 2.4); p.camYaw += wrap(c.yaw + Math.PI - p.camYaw) * k; p.camPitch += (0.2 - p.camPitch) * k; }
      const to = c.at(0, c.h * 0.95 + 0.25, 0), d = p.camDir().negate(), want = (c.l * 0.75 + 2.1) * p.zoom, free = this.g.physics.sweep(to, d, want, 0.16, G.STATIC | G.DOOR, (h) => { const k = this.g.physics.world.getCollider(h); return !!this.g.things.byCollider(h) || (!!k && c.owns(k)); });
      this.dist = was || free < this.dist ? free : this.dist + (free - this.dist) * (1 - Math.exp(-dt * 4)); cam.position.copy(to).addScaledVector(d, this.dist); cam.position.y = Math.max(cam.position.y - this.jolt, c.pos.y + 0.35); cam.rotation.set(-p.camPitch, p.camYaw, 0, 'YXZ'); p.char.opacity(1);
    }
    this.last = c.yaw; const fov = 62 + Math.min(10, Math.abs(c.v) * 0.6); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * (1 - Math.exp(-dt * 4)); cam.updateProjectionMatrix(); }
  }
  save() { return Object.fromEntries(this.list.map((c) => [c.s.id, [c.pos.x, c.pos.z, c.yaw] as [number, number, number]])); }
  load(d?: Record<string, [number, number, number]>) { for (const c of this.list) if (d?.[c.s.id]?.every(Number.isFinite)) c.park(d[c.s.id]); }
  tidy() { for (const c of this.list) if (c !== this.mine) c.park(); }
}
