// Le restaurant : lire la carte, commander, être servi à table, manger, payer l'addition.
import * as THREE from 'three';
import type { Game } from '../game';
import { CARTE, PLATS, eur, type Plat } from '../data/articles';
import { HAND, PEN, Surface, layout, write } from '../ui/surface';
import { plat } from '../world/wares';
import { Errand, type Etape } from './errand';

export class Resto {
  private phase: 'rien' | 'attend' | 'mange' | 'addition' = 'rien'; private card: Surface; private bill: Surface; private seat = { p: new THREE.Vector3(), f: 0, t: new THREE.Vector3(), id: '' }; private spot = new THREE.Vector3(0, -50, 0); private queue: Plat[] = []; private plate: THREE.Group | null = null; private kind: Plat = 'soupe'; private left = 0; private due = 0; private run: Errand | null = null; private bite = 0; private open = false; private idle = 0; private dishes: THREE.Group[] = [];

  constructor(private g: Game) {
    this.card = new Surface(0.2, 0.28, 900, 0.85); this.bill = new Surface(0.075, 0.13, 330, 0.9); for (const s of [this.card, this.bill]) { g.view.scene.add(s.mesh); s.mesh.visible = false; s.mesh.castShadow = false; g.light.bindInside(s.mesh.material, true); s.mesh.material.color.set('#cfcac0'); }
    g.things.add({ id: 'table-resto', pos: this.spot, reach: 1.3, sight: false, label: () => this.label(), use: () => this.act() });
  }
  private get here() { const p = this.g.player; return p.state === 'sit' && this.g.shops.shop === 'restaurant'; }
  private waiter() { return this.g.shops.seller('restaurant'); }

  /** Place occupée → table la plus proche. */
  private settle() {
    const p = this.g.player; if (this.seat.id === p.seatId) return this.seat.t.y > 0; const T = this.g.town.places.tables, q = p.pos, t = T.reduce((a, b) => (Math.hypot(a.x - q.x, a.z - q.z) < Math.hypot(b.x - q.x, b.z - q.z) ? a : b)); if (this.phase !== 'rien') return false;
    this.seat = { p: q.clone().setY(q.y + 0.47), f: p.facing, t: Math.hypot(t.x - q.x, t.z - q.z) < 1.15 ? t.clone() : new THREE.Vector3(0, -50, 0), id: p.seatId }; if (this.seat.t.y < 0) return false; this.print(); const f = this.fwd(); this.spot.copy(q).addScaledVector(f, 0.5).setY(t.y + 0.01); return true;
  }
  private fwd() { return new THREE.Vector3(Math.sin(this.seat.f), 0, Math.cos(this.seat.f)); }
  private lay(s: Surface, at: THREE.Vector3, turn = 0) { const f = this.fwd().applyAxisAngle(new THREE.Vector3(0, 1, 0), turn), up = new THREE.Vector3(0, 1, 0); s.mesh.visible = true; s.mesh.position.copy(at); s.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.clone().cross(up), f, up)); }

  private label() {
    if (!this.here || this.open || this.bite > 0 || this.seat.id !== this.g.player.seatId) return null;
    if (this.phase === 'rien') return this.waiter() ? 'Lire la carte' : null; if (this.phase === 'mange') return `${PLATS[this.kind].drink ? 'Boire' : 'Manger'} ${PLATS[this.kind].le}`; if (this.phase === 'addition') return `Payer l’addition, ${eur(this.due)}`; return null;
  }
  private act() { if (this.phase === 'rien') { const non = this.g.besoins.refusCommerce; if (non) this.g.hud.toast(non); else this.read(); } else if (this.phase === 'mange') this.eat(); else if (this.phase === 'addition') this.pay(); }

  // ---------- La carte ----------
  private print() {
    const s = this.card, x = s.ctx, W = s.W, H = s.H; x.fillStyle = '#f7efdd'; x.fillRect(0, 0, W, H); x.strokeStyle = '#6b2f2a'; x.lineWidth = 5; x.strokeRect(34, 34, W - 68, H - 68); x.lineWidth = 1.5; x.strokeRect(46, 46, W - 92, H - 92); s.zones = [];
    const mid = (t: string, y: number, z: number, f: string, c: string) => write(x, t, W / 2 - layout(x, t, z, f).width / 2, y, z, f, c); mid('Le Tilleul', 190, 130, PEN, '#6b2f2a'); mid('Cuisine du marché', 246, 40, HAND, '#8a6a4a'); x.beginPath(); x.moveTo(W / 2 - 90, 282); x.lineTo(W / 2 + 90, 282); x.stroke(); let y = 390;
    CARTE.forEach((c, i) => { const w = write(x, c.nom, 100, y, 56, HAND, '#2b211b'), p = eur(c.prix), q = layout(x, p, 56, HAND).width; write(x, p, W - 100 - q, y, 56, HAND, '#6b2f2a'); x.fillStyle = '#b79f80'; for (let d = 118 + w; d < W - 120 - q; d += 16) x.fillRect(d, y - 6, 4, 4); if (c.detail) write(x, c.detail, 100, y + 44, 36, HAND, '#8a6a4a'); s.zones.push({ x: 74, y: y - 62, w: W - 148, h: 124, id: String(i) }); y += 156; }); s.dirty();
  }
  private read() {
    const g = this.g, p = g.player; this.open = true; this.print(); g.focus = this; p.char.armsOnly(true); const f = this.fwd(), up = new THREE.Vector3(0, 1, 0), r = f.clone().cross(up), e = this.eye(), c = e.clone().addScaledVector(f, 0.36).add(new THREE.Vector3(0, -0.13, 0)), n = e.clone().sub(c).normalize(), u = n.clone().cross(r).normalize(), m = this.card.mesh; m.visible = true; m.position.copy(c); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, n)); p.camYaw = Math.atan2(-f.x, -f.z); p.camPitch = Math.atan2(0.13, 0.36); g.sound.pick();
    p.gestures = () => { p.char.reach.r = c.clone().addScaledVector(r, 0.125).addScaledVector(u, -0.165).addScaledVector(f, -0.05); p.char.reach.l = c.clone().addScaledVector(r, -0.125).addScaledVector(u, -0.165).addScaledVector(f, -0.05); };
    p.view = (dt, cam) => { const y0 = Math.atan2(-f.x, -f.z), d = p.camYaw - y0; p.camYaw = y0 + THREE.MathUtils.clamp(d, -0.4, 0.4); p.camPitch = THREE.MathUtils.clamp(p.camPitch, -0.1, 0.85); cam.position.copy(e); cam.rotation.set(-p.camPitch, p.camYaw, 0, 'YXZ'); if (Math.abs(cam.fov - 52) > 0.05) { cam.fov += (52 - cam.fov) * (1 - Math.exp(-dt * 8)); cam.updateProjectionMatrix(); } };
  }
  private eye() { return this.seat.p.clone().add(new THREE.Vector3(0, 0.74 * this.g.player.char.look.height, 0)).addScaledVector(this.fwd(), 0.12); }
  private shut() { const p = this.g.player; if (!this.open) return; this.open = false; this.g.focus = null; p.view = null; p.gestures = null; p.char.reach.r = p.char.reach.l = null; p.char.armsOnly(false); this.card.leave(); this.card.mesh.visible = false; }
  controls() {
    const g = this.g, z = this.card.aim(g.view.camera); g.hud.setAim(!!z); g.hud.setKeys([['Clic', 'Commander'], ['E', 'Reposer la carte']]); if (g.input.hit('KeyE')) { this.shut(); return; } if (!z || !g.input.hit('Mouse0')) return;
    const c = CARTE[+z.id], n = this.waiter(); this.shut(); if (!n) { g.hud.toast('Il n’y a plus personne en salle.'); return; } if (g.money < c.prix) { n.say(`${c.nom}, c’est ${eur(c.prix)}. Tu as de quoi ?`); g.hud.toast('Tu n’as pas assez d’argent sur toi.'); return; } this.due = c.prix; this.queue = [...c.plats]; this.phase = 'attend'; n.say(`C’est noté : ${c.nom.toLowerCase()} !`); this.serve();
  }

  // ---------- Le service ----------
  private serve() {
    const g = this.g, n = this.waiter(), k = this.queue.shift(); if (!k || !n) { this.phase = 'addition'; this.check(); return; } const S = g.town.places.spots, at = (id: string) => S['resto-' + id].clone().setY(n.pos.y), T = this.seat.t, lane = at('allee'), side = new THREE.Vector3(lane.x, n.pos.y, T.z), by = new THREE.Vector3(lane.x + (T.x - lane.x) * 0.36, n.pos.y, T.z), to = this.spot, go = (...l: string[]): Etape[] => l.map((i) => ({ p: at(i) })), A = S['resto-assiette']; this.phase = 'attend';
    const e = (this.run = new Errand(n, [...go('bout', 'coin', 'salle', 'passe'), { p: at('plats'), look: A, wait: k === 'jus' ? 1 : 2.4, hand: A, do: () => { e.carry = plat(g.assets, g.town.places, k); g.view.scene.add(e.carry); this.lit(e.carry); g.sound.pick(); } }, { p: lane }, { p: side }, { p: by, look: to, wait: 0.7, hand: to, do: () => { const old = this.plate; e.carry?.removeFromParent(); e.carry = null; this.put(k); if (old) { this.dishes = this.dishes.filter((d) => d !== old); e.carry = old; } /* elle débarrasse l'assiette vide */ n.say(k === 'tarte' ? 'Et la tarte, encore tiède.' : k === 'jus' ? 'Et un jus bien frais.' : `Voilà ${PLATS[k].le}. Bon appétit !`); n.greet = 1.5; } }, { p: side }, { p: lane }, { p: at('plats'), look: A, wait: 0.5, hand: A, do: () => { e.carry?.removeFromParent(); e.carry = null; } }, ...go('passe', 'salle', 'coin', 'bout', 'bar')]));
  }
  private lit(o: THREE.Object3D) { o.traverse((k) => { const m = (k as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m) this.g.light.bindInside(m, true); }); }
  private put(k: Plat) { const o = plat(this.g.assets, this.g.town.places, k); this.lit(o); this.g.view.scene.add(o); o.position.copy(this.spot); o.rotation.y = this.seat.f + Math.PI; this.plate = o; this.dishes.push(o); this.kind = k; this.left = 4; this.phase = 'mange'; this.g.sound.thud(0.8); }
  /** Une bouchée : la main va à l'assiette puis à la bouche. */
  private eat() { this.bite = 1.15; }
  private swallow() { const g = this.g, k = PLATS[this.kind], r = this.plate!.getObjectByName('reste')!; this.left--; g.needs.add('faim', k.food / 4); g.needs.add('plaisir', 1.5); if (k.drink) g.needs.add('vessie', -3); g.sound.eat(); const s = this.left / 4; if (this.kind === 'jus') r.scale.set(1, Math.max(0.02, s), 1); else if (this.kind === 'soupe') { r.scale.set(0.45 + s * 0.55, 1, 0.45 + s * 0.55); r.position.y = -0.03 * (1 - s); } else { const l = r.children.length ? r.children : []; if (this.kind === 'poulet') l.forEach((c, i) => (c.visible = i / l.length < s)); else r.scale.set(1, 1, Math.max(0.05, s)); } r.visible = this.left > 0; if (this.left <= 0) { if (this.queue.length) { this.phase = 'attend'; this.idle = 1.5; } else { this.phase = 'addition'; this.idle = 1.2; } } }
  private check() {
    const s = this.bill, x = s.ctx, W = s.W; x.fillStyle = '#fbfaf4'; x.fillRect(0, 0, W, s.H); write(x, 'Le Tilleul', 62, 86, 64, PEN, '#6b2f2a'); write(x, 'Addition', 30, 190, 44, HAND, '#333'); write(x, eur(this.due), 30, 260, 70, HAND, '#1d2430'); write(x, 'Merci et', 30, 390, 40, HAND, '#777'); write(x, 'à bientôt !', 30, 440, 40, HAND, '#777'); s.dirty(); const f = this.fwd(), r = f.clone().cross(new THREE.Vector3(0, 1, 0)); this.lay(s, this.spot.clone().addScaledVector(r, 0.19).addScaledVector(f, -0.02), 0.2);
  }
  private pay() { const g = this.g; if (g.money < this.due) { g.hud.toast(`Il te manque ${eur(this.due - g.money)}.`); return; } g.shops.pay(this.due, 'Le Tilleul'); this.due = 0; this.bill.mesh.visible = false; this.phase = 'rien'; const n = this.waiter(); if (n) { n.feel(3); n.say('Merci ! C’était bon ?'); n.greet = 2; } g.needs.add('social', 6); this.idle = 25; g.save(); }

  /** Il quitte le restaurant : rend ce qui n'a pas été payé. */
  quit() { this.shut(); const owed = this.dishes.length ? this.due : 0; this.due = 0; this.queue = []; this.run?.stop(); this.run = null; this.clear(); this.phase = 'rien'; this.bill.mesh.visible = this.card.mesh.visible = false; this.seat.id = ''; this.bite = 0; return owed; }
  private clear() { for (const d of this.dishes) d.removeFromParent(); this.dishes = []; this.plate = null; }

  update(dt: number) {
    const g = this.g, p = g.player; if (this.run && !this.run.update(dt)) this.run = null; if (this.open && !this.here) this.shut();
    if (this.idle > 0 && (this.idle -= dt) <= 0) { if (this.phase === 'attend' && !this.run) this.serve(); else if (this.phase === 'attend') this.idle = 0.5; else if (this.phase === 'addition') this.check(); else if (this.phase === 'rien') this.clear(); }
    if (this.phase === 'attend' && !this.run && this.idle <= 0) this.serve();
    if (this.here && !this.open) { if (this.settle() && this.phase === 'rien') this.lay(this.card, this.spot.clone().setY(this.spot.y + 0.002), 0.12); else if (this.phase !== 'rien') this.card.mesh.visible = false; } else if (!this.open) this.card.mesh.visible = false;
    if (this.phase === 'rien' && this.dishes.length && this.card.mesh.visible) this.card.mesh.visible = false;
    if (this.bite > 0) { this.bite -= dt; const m = p.char.headPos().addScaledVector(this.fwd(), 0.13); m.y -= 0.03; p.char.reach.r = this.bite > 0.7 ? this.spot.clone().setY(this.spot.y + 0.07) : this.bite > 0.2 ? m : null; if (this.bite <= 0.35 && this.bite + dt > 0.35) this.swallow(); }
  }
}
