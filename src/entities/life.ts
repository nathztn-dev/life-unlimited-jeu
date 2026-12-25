// La vie d'un habitant chez lui : emploi du temps, petites pauses, déplacements entre les meubles, objets en main, tenues.
// Chaque activité est une suite d'étapes (fonction*) : on avance d'une étape à chaque image.
import * as THREE from 'three';
import { wrap } from './character';
import type { Npc } from './npc';
import type { Game } from '../game';
import type { HomeLife, Task } from '../data/people';
import { FREE_ENTRY, type Home, type PrivateRoom, type Spot } from '../world/homes';
import { inRoom } from '../world/house';

type Step<T = void> = Generator<void, T, void>;
type Pose = (t: number, dt: number) => void;
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)], rnd = (a: number, b: number) => a + Math.random() * (b - a);
const TALK: [string, string][] = [['Tu as vu mes clés ?', 'Sur la table, comme toujours.'], ['On mange quoi ce soir ?', 'Des pâtes. Encore.'], ['Tu as entendu la musique hier soir ?', 'C’était moi, désolé·e !'], ['Il faudrait racheter du café.', 'J’ajoute ça à la liste.'], ['Tu as croisé le nouveau voisinage ?', 'Oui, ça a l’air sympa.'], ['C’est ton tour pour la vaisselle.', 'Je l’ai faite hier !'], ['Tu dors jamais, toi ?', 'Si, le matin. C’est très bien le matin.']];

export class Life {
  inside = false; hidden = false; posture: 'stand' | 'sit' | 'lie' = 'stand'; doing = ''; asleep = false;
  /** Quelqu'un a toqué : c'est à moi d'ouvrir. */
  door = 0; private gen: Step | null = null; private dt = 0; private instant = false; private breakT = 12; private outfit = ''; private pose: Pose | null = null; private poseT = 0; private look: THREE.Vector3 | null = null; private done = ''; private recent: string[] = [];
  private props = new Map<string, THREE.Object3D>(); private held = new Set<string>(); private room = ''; private wasDark = false; private anim = 'idle_breathe_01'; private stuck = 0; private warnT = 0; private hello = false; private leaving = ''; private gone = ''; private lastWc = -999; private moving = 0; private priv: PrivateRoom | null = null; private shut: PrivateRoom | null = null; private chatWith: Life | null = null; private chatLead = false;
  constructor(private g: Game, private n: Npc, private h: Home, private hl: HomeLife) {}
  /** Hauteur des pieds dans le monde. */
  private get y() { return this.n.pos.y; } private set y(v: number) { this.n.pos.y = v; }
  private get id() { return this.n.p.id; }
  private get mates() { return this.g.npcs.list.filter((k) => k !== this.n && k.p.home === this.n.p.home && k.life?.inside).map((k) => k.life!); }

  // ---------- Entrer, sortir ----------
  enter(teleport: boolean) {
    this.stop(); this.inside = true; this.instant = teleport; this.leaving = this.doing = ''; this.door = 0; this.room = ''; this.done = ''; this.n.act = 'stand'; this.y = this.h.y; this.wear('jour'); this.breakT = rnd(9, 17); this.gen = this.main(teleport);
    this.n.char.mats.forEach((m) => this.g.light.bindInside(m, true)); if (teleport) this.update(0.016);
  }
  /** Interrompt tout et rend ce qui était occupé. */
  stop() { this.gen?.return(); this.gen = null; this.reset(); this.release(); if (this.priv) { this.priv.busy = null; this.priv = null; } this.shut = null; this.hidden = this.asleep = false; this.posture = 'stand'; this.inside = false; this.chatWith = null; this.h.blankets.get(this.id)!.visible = false; this.n.char.mats.forEach((m) => this.g.light.bindInside(m, false)); }
  wants(place: string) { this.leaving = place; }

  // ---------- Emploi du temps ----------
  private slot(): { task: Task; key: string } {
    const c = this.g.clock, k = Math.sin(c.day * 12.9 + this.id.length * 78.2 + this.id.charCodeAt(0)) * 43758.5, shift = (k - Math.floor(k)) * 0.5 - 0.25, h = (c.hour - shift + 24) % 24; // chaque jour, un petit décalage
    let s = this.hl.plan[0]; for (const p of this.hl.plan) if (h >= p.from) s = p; return { task: s.do, key: c.day + ':' + s.from };
  }
  private get interrupted() { return !!this.leaving || this.door > 0 || !!this.chatWith; }
  private *main(teleport: boolean): Step {
    if (!teleport) { yield* this.hold(0.6); if (this.h.front.open) this.h.front.toggle(); }
    while (true) {
      this.reset(); this.release();
      if (this.door > 0) { yield* this.answer(); continue; }
      if (this.leaving) { yield* this.exit(); return; }
      if (this.chatWith) { yield* this.chat(); continue; }
      const { task, key } = this.slot(), first = this.done !== key;
      if (task === 'dormir') yield* this.sleep(key);
      else {
        if (this.outfit === 'pyjama' && task !== 'tele' && this.g.clock.hour > 5 && this.g.clock.hour < 20 && task !== 'douche') yield* this.dress('jour');
        if (task === 'douche' && first) { if (yield* this.shower()) this.done = key; }
        else if ((task === 'repas' || task === 'petit-dej') && first) { this.done = key; if (task === 'petit-dej') yield* this.fridge(); yield* this.eat(rnd(24, 32)); }
        else if (task === 'cuisine') { if (!(yield* this.cook(key))) yield* this.phone(8); }
        else if (this.breakT <= 0) { this.breakT = this.h.inside(this.g.player.pos) ? rnd(9, 17) : rnd(35, 85); yield* this.pause(); }
        else if (task === 'tele') yield* this.watch(rnd(25, 55));
        else yield* this.free();
      }
      this.instant = false; yield;
    }
  }
  private choose(list: string[]) { const l = list.filter((x) => !this.recent.includes(x)), c = pick(l.length ? l : list); this.recent = [c, ...this.recent].slice(0, 3); return c; }
  private *free(): Step {
    const d = rnd(25, 55);
    switch (this.choose(['tele', 'lecture', 'telephone', 'menage', 'sport', 'gouter', ...(this.mates.length ? ['parler', 'parler'] : [])])) {
      case 'tele': return yield* this.watch(d); case 'lecture': return yield* this.read(d); case 'menage': return yield* this.sweep(4); case 'sport': return yield* this.sport(d * 0.6);
      case 'gouter': yield* this.fridge(); return yield* this.eat(16); case 'parler': return yield* this.propose(); default: return yield* this.phone(d * 0.6);
    }
  }
  /** Petite pause au milieu d'une activité. */
  private *pause(): Step {
    const wc = this.g.clock.minutes - this.lastWc > 100; switch (this.choose([...(wc ? ['toilettes'] : []), 'mains', 'telephone', 'balai', 'lecture', 'sport', ...(this.mates.length ? ['parler', 'parler'] : [])])) {
      case 'toilettes': return yield* this.toilet(); case 'mains': return yield* this.hands(); case 'balai': return yield* this.sweep(3); case 'lecture': return yield* this.read(18); case 'sport': return yield* this.sport(14); case 'parler': return yield* this.propose(); default: return yield* this.phone(14);
    }
  }

  // ---------- Briques de base ----------
  private reset() { this.pose = null; this.look = null; this.n.char.reach.r = this.n.char.reach.l = null; for (const o of this.props.values()) o.visible = false; this.anim = 'idle_breathe_01'; this.moving = 0; }
  private take(key: string) { const w = this.h.taken.get(key); if (w && w !== this.id) return false; this.h.taken.set(key, this.id); this.held.add(key); return true; }
  private release() { for (const k of this.held) if (this.h.taken.get(k) === this.id) this.h.taken.delete(k); this.held.clear(); }
  /** Réserve une place ; si elle est prise, attend un peu avec son téléphone. */
  private *reserve(key: string): Step<boolean> { if (this.take(key)) return true; this.doing = 'attend'; let ok = false; yield* this.hold(18, this.phonePose(), { anim: 'cell_phone_textmessage', until: () => (ok = this.take(key)) }); this.reset(); return ok; }
  private spot(id: string): Spot | null { const s = this.h.spots.find((k) => k.id === id)!; return this.h.usable(s) ? s : null; }
  /** Point dans le repère de la personne (droite, haut, devant) → monde. */
  private at(x: number, y: number, z: number) { const f = this.n.facing, s = this.n.char.look.height; return new THREE.Vector3(this.n.pos.x - Math.cos(f) * x + Math.sin(f) * z, this.y + y * s, this.n.pos.z + Math.sin(f) * x + Math.cos(f) * z); }
  private *hold(secs: number, pose: Pose | null = null, o: { anim?: string; until?: () => boolean; free?: boolean } = {}): Step {
    this.pose = pose; this.poseT = 0; this.anim = o.anim ?? (this.posture === 'sit' ? 'sit_chair_idle_neutral_01' : 'idle_breathe_01'); let t = 0; if (this.instant && secs < 3) return; this.instant = false;
    while (t < secs) { yield; t += this.dt; if (o.until?.()) break; if (o.free && (this.breakT <= 0 || this.interrupted)) break; }
    this.pose = null; this.n.char.reach.r = this.n.char.reach.l = null;
  }
  private *turn(face: number): Step { if (this.instant) { this.n.facing = face; return; } let t = 0; while (Math.abs(wrap(face - this.n.facing)) > 0.06 && t < 1.2) { this.n.facing += wrap(face - this.n.facing) * (1 - Math.exp(-this.dt * 9)); t += this.dt; yield; } this.n.facing = face; }
  /** Va quelque part en contournant les meubles, ouvre les portes sur son passage. */
  private *go(to: THREE.Vector3, face?: number): Step<boolean> {
    const n = this.n, p = n.pos, end = to.clone();
    if (this.instant) { p.copy(end); if (face !== undefined) n.facing = face; return true; }
    let path = this.h.route(p, end); if (!path) return false; path.push(end); this.stuck = 0; this.pose = null; let tries = 0, squeeze = 0;
    while (path.length) {
      const t: THREE.Vector3 = path[0], dx = t.x - p.x, dz = t.z - p.z, l = Math.hypot(dx, dz), last = path.length === 1; if (l < (last ? 0.05 : 0.16)) { p.y = Math.abs(t.y - p.y) < 0.2 ? t.y : p.y; path.shift(); continue; }
      const wall = this.h.doors.find((d) => { const q = this.h.fromDoor(d, p); return Math.abs(q.z) < 0.75 && Math.abs(q.x) < 0.85 && q.z * this.h.fromDoor(d, t).z < 0; });
      if (wall && Math.abs(wall.door.angle) < 1.15) { const pr = this.h.privates.find((k) => k.at === wall); if (pr?.busy && pr.busy !== this.id) return false; if (!wall.door.open) wall.door.toggle(); this.moving = 0; yield; continue; }
      const pl = this.g.player.pos, pd = Math.hypot(pl.x - p.x, pl.z - p.z) + (Math.abs(pl.y - p.y) > 1 ? 9 : 0);
      squeeze -= this.dt; if (squeeze <= 0 && pd < 0.55 && ((pl.x - p.x) * dx + (pl.z - p.z) * dz) / (pd * l + 1e-6) > 0.3) { // tu es sur le passage
        this.moving = 0; this.stuck += this.dt; if (this.stuck > 1.2) { this.stuck = 0; if (tries++ === 0) n.say(pick(['Pardon, je passe.', 'Tu permets ?', 'Oups, attention.'])); const r = this.h.route(p, end, pl); if (r) { path = r; path.push(end); } if (!r || tries > 2) squeeze = 2; /* vraiment coincé : il se faufile */ } yield; continue;
      }
      const v = Math.min({ chaleureux: 1.15, timide: 1.05, bougon: 0.95, energique: 1.3 }[n.p.mood], last ? 0.35 + l * 2 : 9), a = Math.atan2(dx, dz); n.facing += wrap(a - n.facing) * (1 - Math.exp(-this.dt * 9)); const k = Math.min(l, v * this.dt * (Math.abs(wrap(a - n.facing)) > 1.2 ? 0.25 : 1)); p.y += (t.y - p.y) * Math.min(1, k / l); p.x += (dx / l) * k; p.z += (dz / l) * k; this.moving = v; yield;
    }
    this.moving = 0; if (face !== undefined) yield* this.turn(face); return true;
  }
  private faceOf(s: Spot) { return s.face + (s.on?.turned ?? 0); }
  private *sit(s: Spot): Step<boolean> {
    if (!(yield* this.go(s.near ?? s.pos))) return false; if (!this.h.usable(s)) return false; const n = this.n, f = this.faceOf(s); yield* this.turn(f); this.posture = 'sit'; const from = n.pos.clone(), quick = this.instant;
    if (!quick) { n.char.play('sit_down_chair_01', 0.2, { once: true, speed: 1.5 }); this.anim = 'sit_down_chair_01'; let t = 0; while (t < 1) { t = Math.min(1, t + this.dt / 0.7); n.pos.set(THREE.MathUtils.lerp(from.x, s.pos.x, t), THREE.MathUtils.lerp(from.y, s.pos.y - 0.47, t), THREE.MathUtils.lerp(from.z, s.pos.z, t)); yield; } let w = 0; while ((w += this.dt) < 1.1) yield; }
    n.pos.set(s.pos.x, s.pos.y - 0.47, s.pos.z); n.facing = f; this.anim = 'sit_chair_idle_neutral_01'; return true;
  }
  private *stand(s: Spot): Step { if (this.posture !== 'sit') return; const n = this.n, to = s.near ?? s.pos, from = n.pos.clone(); this.pose = null; this.anim = 'sit_stand_up_chair_01'; n.char.play(this.anim, 0.15, { once: true, speed: 1.6 }); let t = 0; while (t < 1) { t = Math.min(1, t + this.dt / 1.2); const k = Math.max(0, t * 2 - 1); n.pos.set(THREE.MathUtils.lerp(from.x, to.x, k), THREE.MathUtils.lerp(from.y, s.near ? to.y : from.y, k), THREE.MathUtils.lerp(from.z, to.z, k)); yield; } this.posture = 'stand'; this.anim = 'idle_breathe_01'; }

  // ---------- Tenues ----------
  private wear(o: 'jour' | 'pyjama' | 'peignoir') { this.outfit = o; const d = this.hl.days[(this.g.clock.day + this.id.length) % this.hl.days.length], L = this.n.p.look; this.n.char.setLook({ ...L, top: o === 'jour' ? d[0] : this.hl.night, bottom: o === 'jour' ? d[1] : this.hl.night, robe: o === 'peignoir' ? this.hl.robe : null }); }
  private *dress(o: 'jour' | 'pyjama' | 'peignoir'): Step {
    if (this.outfit === o) return; this.doing = 'se change'; const s = this.spot('armoire-' + this.id); if (s && (yield* this.go(s.pos, this.faceOf(s)))) yield* this.hold(1.8, (t) => { this.n.char.reach.r = this.at(-0.16, 1.25 + Math.sin(t * 4) * 0.12, 0.5); this.n.char.reach.l = this.at(0.16, 1.2, 0.5); }); this.wear(o);
  }

  // ---------- Objets en main ----------
  private prop(name: string, make: () => THREE.Object3D) { let o = this.props.get(name); if (!o) { o = make(); o.traverse((m) => (m.castShadow = true)); this.h.group.add(o); this.props.set(name, o); } o.visible = !this.hidden; return o; }
  private box(w: number, h: number, d: number, c: string, rough = 0.6) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.g.assets.plain(c, rough, 0, true)); }
  private stick(o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) { o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); }
  private hand(s: 'R' | 'L') { return new THREE.Vector3().setFromMatrixPosition(this.n.char.bones[`Bip01_${s}_Hand`].matrixWorld); }
  private mouth() { const h = this.n.char.headPos(), f = this.n.facing; return h.add(new THREE.Vector3(Math.sin(f) * 0.12, 0.02, Math.cos(f) * 0.12)); }
  private phonePose(): Pose { return () => { const o = this.prop('telephone', () => this.box(0.07, 0.145, 0.009, '#15171a', 0.2)), sit = this.posture === 'sit'; if (sit) { this.n.char.reach.r = this.at(-0.04, 0.95, 0.3); } const h = this.hand('R'), f = this.n.facing; o.position.set(h.x + Math.sin(f) * 0.05, h.y + 0.07, h.z + Math.cos(f) * 0.05); o.rotation.set(-0.5, f, 0, 'YXZ'); this.look = null; }; }

  // ---------- Activités ----------
  private *phone(secs: number): Step { this.doing = 'telephone'; yield* this.go(this.h.roam(), rnd(-3, 3)); yield* this.hold(secs, this.phonePose(), { anim: 'cell_phone_textmessage', free: true }); }
  private *watch(secs: number): Step {
    const s = this.spot('canape-' + this.id); if (!s) return yield* this.phone(12); this.doing = 'tele'; if (!(yield* this.sit(s))) return; if (!this.h.tv.on) { this.h.setTv(true); this.g.sound.click(); } this.look = this.h.tv.pos;
    yield* this.hold(secs, null, { free: true }); if (!this.mates.some((m) => m.doing === 'tele')) this.h.setTv(false); this.look = null; yield* this.stand(s);
  }
  private *read(secs: number): Step {
    const s = this.spot('canape-' + this.id); if (!s) return yield* this.phone(12); this.doing = 'lecture'; if (!(yield* this.sit(s))) return;
    const make = () => { const g = new THREE.Group(); for (const k of [-1, 1]) { const c = this.box(0.15, 0.008, 0.21, '#7a2f2a'), p = this.box(0.14, 0.014, 0.195, '#f3ecdc', 0.9); c.position.set(k * 0.074, 0, 0); p.position.set(k * 0.07, 0.01, 0); c.rotation.z = p.rotation.z = k * 0.14; g.add(c, p); } return g; };
    yield* this.hold(secs, () => { const o = this.prop('livre', make), c = this.at(0, 0.98, 0.36); o.position.copy(c); o.rotation.set(0.75, this.n.facing, 0, 'YXZ'); this.n.char.reach.r = this.at(-0.13, 0.95, 0.33); this.n.char.reach.l = this.at(0.13, 0.95, 0.33); this.look = c; }, { free: true }); this.reset(); this.anim = 'sit_chair_idle_neutral_01'; yield* this.stand(s);
  }
  private *sweep(places: number): Step {
    this.doing = 'menage'; const make = () => { const g = new THREE.Group(), s = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.35, 8), this.g.assets.plain('#b98a52', 0.6, 0, true)), b = this.box(0.28, 0.11, 0.05, '#c23b2e', 0.9); b.position.y = -0.68; g.add(s, b); return g; };
    for (let i = 0; i < places && !this.interrupted; i++) { if (!(yield* this.go(this.h.roam(), rnd(-3, 3)))) continue; let was = 0; yield* this.hold(7, (t) => { const w = Math.sin(t * 3.2), a = this.at(-0.1 + w * 0.05, 1.32, 0.24), b = this.at(w * 0.28, 0.06, 0.62), o = this.prop('balai', make); this.stick(o, b, a); const r = (k: number) => b.clone().lerp(a, k); this.n.char.reach.r = r(0.86); this.n.char.reach.l = r(0.58); this.look = b; if (w * was < 0) this.g.sound.brush(this.h.heard(this.n.pos)); was = w; }); }
  }
  private *sport(secs: number): Step {
    if (!this.take('sport')) return yield* this.phone(10); this.doing = 'sport'; const s = this.spot('sport')!; yield* this.go(s.pos, s.face);
    for (let t = 0; t < secs && !this.interrupted; t += 7) { yield* this.hold(4, () => this.n.char.speed(0.95), { anim: 'run_neutral_01' }); yield* this.hold(3, (k) => { const u = Math.sin(k * 2.1 * 1.5) * 0.5 + 0.5; this.n.char.reach.r = this.at(-0.62 + u * 0.4, 1.1 + u * 0.95, 0.05); this.n.char.reach.l = this.at(0.62 - u * 0.4, 1.1 + u * 0.95, 0.05); }); }
  }
  private *fridge(): Step { this.doing = 'frigo'; if (!(yield* this.reserve('frigo'))) return; const s = this.spot('frigo')!; if (!(yield* this.go(s.pos, s.face))) return; const f = this.h.fridge; if (!f.open) f.toggle(); yield* this.hold(2.6, (t) => { if (t > 0.6) this.n.char.reach.r = this.at(-0.1, 1.15, 0.55); }); if (f.open) f.toggle(); }
  private *cook(key: string): Step<boolean> {
    if (!(yield* this.reserve('cuisine'))) return false; this.doing = 'cuisine'; yield* this.fridge(); this.doing = 'cuisine'; const s = this.spot('cuisiniere')!; if (!(yield* this.go(s.pos, s.face))) return false; let siz = 0;
    const apron = () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.74, 20, 1, true, -1.15, 2.3), this.g.assets.mat('rough_linen', { size: 0.4, flat: true, color: '#d8d2c0', inside: true, side: THREE.DoubleSide })); return m; };
    const spoon = () => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.3, 8), this.g.assets.plain('#a9743f', 0.6, 0, true)), b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), a.material); b.scale.set(1, 1.4, 0.4); b.position.y = -0.16; g.add(a, b); return g; };
    this.h.stoveMat.emissiveIntensity = 3; this.h.pan.on = true; this.h.pan.pos.copy(this.h.stove).y += 0.08; this.g.sound.click();
    try { yield* this.hold(999, (t, dt) => { const a = this.prop('tablier', apron); a.position.copy(this.at(0, 0.9, -0.012)); a.scale.setScalar(this.n.char.look.height); a.rotation.y = this.n.facing; const c = this.h.stove.clone().add(new THREE.Vector3(Math.cos(t * 3) * 0.05, 0.05, Math.sin(t * 3) * 0.05)), top = c.clone().add(new THREE.Vector3(-Math.sin(s.face) * 0.13, 0.25, -Math.cos(s.face) * 0.13)); this.stick(this.prop('cuillere', spoon), c, top); this.n.char.reach.r = top; this.look = this.h.stove; if ((siz -= dt) < 0) { siz = 0.3; this.g.sound.sizzle(this.h.heard(this.n.pos)); } }, { until: () => this.slot().key !== key || this.interrupted }); }
    finally { this.h.stoveMat.emissiveIntensity = 0; this.h.pan.on = false; } return true;
  }
  private *eat(secs: number): Step {
    this.doing = 'repas'; const s = this.spot('table-' + this.id); if (!s) return yield* this.phone(12); if (!(yield* this.sit(s))) return;
    const plate = () => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.02, 32), this.g.assets.plain('#f3f1ec', 0.2, 0, true)); a.position.y = 0.01; g.add(a); for (let i = 0; i < 9; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.022 + (i % 3) * 0.006, 10, 8), this.g.assets.plain(['#d9a441', '#b5482f', '#6f8f3f'][i % 3], 0.7, 0, true)); f.scale.y = 0.6; f.position.set(Math.cos(i * 2.4) * 0.05, 0.03, Math.sin(i * 2.4) * 0.05); g.add(f); } return g; };
    const fork = () => { const g = new THREE.Group(), a = this.box(0.008, 0.17, 0.003, '#c9ccd0', 0.25), b = this.box(0.022, 0.05, 0.003, '#c9ccd0', 0.25); b.position.y = -0.09; g.add(a, b); return g; }, P = this.h.tables[this.id]; let bite = false;
    yield* this.hold(secs, (t) => { this.prop('assiette', plate).position.copy(P); const k = Math.max(0, Math.sin(t * 1.5)), m = this.mouth(), c = P.clone().setY(P.y + 0.05).lerp(m, k * k * (3 - 2 * k)), top = c.clone().add(this.at(-0.1, 0.13, 0.0).sub(this.at(0, 0, 0.06))); this.stick(this.prop('fourchette', fork), c, top); this.n.char.reach.r = top.clone().setY(top.y - 0.06); this.look = k > 0.5 ? null : P; if (k > 0.95 && !bite) { bite = true; if (this.h.heard(P) > 0.5) this.g.sound.munch(this.h.heard(P)); } if (k < 0.2) bite = false; }, { until: () => !!this.leaving || this.door > 0 || !this.h.usable(s) });
    this.reset(); yield* this.stand(s); if (this.interrupted) return; this.doing = 'vaisselle'; const e = this.spot('evier')!; if (!(yield* this.reserve('evier')) || !(yield* this.go(e.pos, e.face))) return; this.water(this.h.sinkWater, true); yield* this.hold(5, (t) => { this.prop('assiette', plate).position.copy(this.at(0.02, 0.98, 0.5)); this.scrub(t); }); this.water(this.h.sinkWater, false);
  }
  private scrub(t: number) { this.n.char.reach.r = this.at(-0.05 + Math.sin(t * 9) * 0.03, 1.0, 0.5); this.n.char.reach.l = this.at(0.06 - Math.sin(t * 9) * 0.03, 1.0, 0.5); }
  private water(k: { on: boolean; water: THREE.Mesh }, on: boolean) { k.on = k.water.visible = on; }
  private *hands(): Step {
    this.doing = 'mains'; const bath = this.h.privates[0], free = (!bath.busy || bath.busy === this.id) && this.take('sdb'), s = this.spot(free ? 'lavabo' : 'evier')!; if (!free && !(yield* this.reserve('evier'))) return; const w = free ? this.h.basin : this.h.sinkWater;
    if (!(yield* this.go(s.pos, s.face))) return; this.water(w, true); this.g.sound.brush(this.h.heard(this.n.pos)); yield* this.hold(6, (t) => this.scrub(t)); this.water(w, false);
  }
  private *teeth(): Step {
    const s = this.spot('lavabo')!; this.doing = 'dents'; if (!(yield* this.go(s.pos, s.face))) return; let n = 0;
    yield* this.hold(8, (t) => { const m = this.mouth(), x = Math.sin(t * 14) * 0.025, side = this.at(-0.16, 0, 0).sub(this.at(0, 0, 0)); const a = m.clone().addScaledVector(side, x * 3), b = a.clone().add(side).add(new THREE.Vector3(0, -0.02, 0)); this.stick(this.prop('brosse', () => { const g = new THREE.Group(), k = this.box(0.01, 0.17, 0.008, '#3a86c8', 0.3), h = this.box(0.012, 0.03, 0.016, '#ffffff', 0.8); h.position.y = -0.075; g.add(k, h); return g; }), a, b); this.n.char.reach.r = b.clone().add(new THREE.Vector3(0, -0.1, 0)); if (Math.floor(t * 3) !== n) { n = Math.floor(t * 3); this.g.sound.brush(this.h.heard(this.n.pos) * 0.5); } });
  }
  /** Entre, ferme la porte ; derrière, la personne n'est plus dessinée. */
  private *lockIn(pr: PrivateRoom, s: Spot): Step<boolean> {
    if (!(yield* this.go(s.pos, s.face))) return false; this.shut = null; let t = 0;
    // Tu es dans l'ouverture ou juste devant : il prévient et te laisse reculer, la porte ne se ferme pas sur toi
    if (pr.door.open && !this.instant && this.h.playerAt(pr.at)) {
      this.n.say(pr.id === 'wc' ? pick(['J’en ai pour deux minutes, tu peux reculer ?', 'J’étais là avant toi ! Tu peux reculer ?']) : 'Je vais me doucher, tu peux reculer ?');
      yield* this.turn(Math.atan2(pr.at.n.x, pr.at.n.z)); yield* this.hold(6, null, { until: () => !this.h.playerAt(pr.at) });
      if (this.h.playerAt(pr.at, 0.75)) { this.shut = pr; return false; }
    }
    if (pr.door.open) pr.door.toggle(); while (Math.abs(pr.door.angle) > 0.03 && t < 3 && !this.instant) { t += this.dt; yield; } if (this.instant) pr.door.set(0);
    if (this.occupied(pr)) { pr.door.toggle(); this.n.say(pick(['Euh… tu peux sortir, s’il te plaît ?', 'Je peux avoir la pièce pour moi ?'])); yield* this.hold(4); return false; }
    this.instant = false; this.priv = pr; pr.busy = this.id; this.hidden = true; return true;
  }
  private occupied(pr: PrivateRoom) { const p = this.g.player.pos; return inRoom(pr.room, p.x, p.z, p.y); }
  private *unlock(): Step { const p = this.priv; if (!p) return; this.hidden = false; p.busy = null; this.priv = null; this.shut = p; yield; }
  private *toilet(): Step {
    this.lastWc = this.g.clock.minutes; this.doing = 'toilettes'; const pr = this.h.privates[1], s = this.spot('wc')!; if (!(yield* this.reserve('wc')) || this.occupied(pr) || !(yield* this.lockIn(pr, s))) return; let n = 0;
    yield* this.hold(15, (t) => { if (Math.floor(t / 4) !== n) { n = Math.floor(t / 4); this.g.sound.whistle(this.h.heard(this.n.pos), n); } }); this.g.sound.flush(this.h.heard(this.n.pos)); yield* this.hold(1.2); this.n.facing = Math.atan2(pr.at.n.x, pr.at.n.z); yield* this.unlock(); yield* this.hands();
  }
  private *shower(): Step<boolean> {
    this.doing = 'douche'; const pr = this.h.privates[0], s = this.spot('douche')!; yield* this.dress('peignoir'); this.doing = 'douche'; if (!(yield* this.reserve('sdb')) || this.occupied(pr) || !(yield* this.lockIn(pr, s))) { yield* this.dress(this.g.clock.hour > 19.5 ? 'pyjama' : 'jour'); this.release(); yield* this.phone(6); return false; } let n = 0;
    this.h.showerOn = true; this.h.steam.pos.copy(pr.at.c).addScaledVector(pr.at.n, -0.45).y += 0.4; this.h.steam.on = true;
    try { yield* this.hold(20, (t) => { if (Math.floor(t / 3) !== n) { n = Math.floor(t / 3); this.g.sound.whistle(this.h.heard(this.n.pos), n); } }); } finally { this.h.showerOn = false; this.h.steam.on = false; }
    yield* this.unlock(); yield* this.teeth(); this.reset(); this.release(); yield* this.dress(this.g.clock.hour > 19.5 || this.g.clock.hour < 5 ? 'pyjama' : 'jour'); return true;
  }
  private *sleep(key: string): Step {
    yield* this.dress('pyjama'); const s = this.spot('lit-' + this.id); if (!s) return yield* this.phone(20); this.doing = 'dormir'; const edge = this.spot('bord-' + this.id)!; if (!(yield* this.sit(edge))) return yield* this.phone(12); if (!this.instant) yield* this.hold(0.8); const B = this.h.blankets.get(this.id)!, n = this.n; this.posture = 'lie'; this.asleep = true; n.pos.copy(s.pos); n.facing = this.faceOf(s); this.instant = false; B.visible = true; B.rotation.y = B.userData.turn + s.on!.turned; this.lights(false, this.room); let z = 3;
    try { yield* this.hold(99999, (_, dt) => { this.n.char.speed(0.6); if ((z -= dt) < 0) { z = 4.5; this.g.sound.snore(this.h.heard(n.pos) * (this.h.roomOf(this.g.player.pos)?.name === this.room ? 1 : 0.3)); } }, { until: () => this.slot().key !== key && this.slot().task !== 'dormir' || !!this.leaving || !this.h.usable(s) }); }
    finally { B.visible = false; this.asleep = false; this.posture = 'sit'; this.anim = 'sit_chair_idle_neutral_01'; n.pos.copy(edge.pos).y -= 0.47; n.facing = this.faceOf(edge); }
    yield* this.hold(1.4); yield* this.stand(edge);
    if (!this.leaving) yield* this.hold(2, (t) => { const u = Math.min(1, t); this.n.char.reach.r = this.at(-0.3, 1.2 + u * 0.75, 0.1); this.n.char.reach.l = this.at(0.3, 1.2 + u * 0.75, 0.1); });
  }

  // ---------- À deux ----------
  private *propose(): Step { const m = this.mates.find((k) => !k.asleep && !k.hidden && !k.interrupted && ['tele', 'lecture', 'telephone', 'menage', 'sport'].includes(k.doing) && !this.h.taken.has('causer')); if (!m || !this.take('causer')) return yield* this.phone(12); m.chatWith = this; m.chatLead = false; this.chatWith = m; this.chatLead = true; yield* this.chat(); }
  private *chat(): Step {
    const m = this.chatWith!; this.doing = 'discute'; const s = this.spot(this.chatLead ? 'causer-a' : 'causer-b')!; try {
      if (!(yield* this.go(s.pos, s.face))) return; const near = () => m.chatWith === this && m.n.pos.distanceTo(this.n.pos) < 1.4 && !m.moving; yield* this.hold(14, null, { until: () => near() || m.chatWith !== this || !!this.leaving }); if (!near()) return; const pair = pick(TALK);
      for (let k = 0; k < 4 && m.chatWith === this && !this.leaving && !this.door; k++) { const mine = (k % 2 === 0) === this.chatLead; if (this.chatLead && k < 2) (k ? m.n : this.n).say(k ? pair[1] : pair[0]); this.look = null; yield* this.hold(4, () => { this.look = m.n.char.headPos(); }, { anim: mine ? (this.chatLead ? 'gestic_talk_neutral_02' : 'gestic_talk_relaxed_01') : 'idle_breathe_01' }); }
    } finally { this.chatWith = null; }
  }

  // ---------- La porte ----------
  private *answer(): Step {
    this.doing = 'ouvre'; const s = this.spot('porte')!, F = this.h.front, m = this.n.mem, pl = () => this.g.player.pos, gone = () => pl().distanceTo(this.h.gate.c) > 5; yield* this.go(s.pos, s.face); if (gone()) { this.door = 0; return; }
    if (!F.open) F.toggle(); yield* this.hold(0.8); const angry = m.relation < -25 || m.stole.length > 0, late = this.g.clock.hour > 22.5 || this.g.clock.hour < 6.5, sleeper = this.mates.find((k) => k.asleep), met = m.talks > 0;
    const J = this.g.jobs.courier, box = J.pour(this.h.id); if (box) { // une livraison : on vient la chercher sur le pas de la porte
      const { c, n: out } = this.h.gate; this.n.say(pick(['Ah, mon colis !', 'Une livraison ? J’arrive.', 'Bonjour ! C’est pour ici ?'])); yield* this.go(c.clone().addScaledVector(out, -0.42).setY(s.pos.y), s.face); let ok = false; const ends = () => (ok = !J.pour(this.h.id) && !J.waiting(box)) || gone();
      yield* this.hold(45, () => { this.look = this.g.player.char.headPos(); if (this.g.player.held === box && pl().distanceTo(this.n.pos) < 2.2) { this.n.char.reach.r = this.at(-0.13, 1.12, 0.42); this.n.char.reach.l = this.at(0.13, 1.12, 0.42); } }, { until: ends });
      if (ok) yield* this.hold(2.2, () => { this.look = this.g.player.char.headPos(); const o = this.prop('colis', () => box.obj.clone()); o.position.copy(this.at(0, 0.98, 0.34)); o.rotation.set(0, this.n.facing, 0); this.n.char.reach.r = this.at(-0.19, 1.08, 0.36); this.n.char.reach.l = this.at(0.19, 1.08, 0.36); }); this.props.get('colis')?.removeFromParent(); this.props.delete('colis'); yield* this.go(s.pos, s.face); if (F.open) F.toggle(); this.door = 0; return;
    }
    if (angry) { this.n.say(m.stole.length ? 'Toi ? Tu me rends mes affaires, et après on verra.' : 'Non. Pas aujourd’hui.'); yield* this.hold(3, null, { anim: 'gestic_talk_angry_02' }); if (F.open) F.toggle(); this.door = 0; return; }
    this.n.say((met ? '' : `Salut ! Moi, c’est ${this.n.p.name}. `) + (late && sleeper ? `Entre, mais doucement : ${sleeper.n.p.name} dort.` : pick(['Entre, fais comme chez toi !', 'Oh, de la visite ! Entre.', 'Entre, entre, il fait bon.']))); m.talks++; this.h.invited = true; this.hello = true; this.n.feel(2);
    yield* this.hold(1.4, null, { anim: 'gestic_talk_neutral_01' }); const W = this.h.hall; yield* this.go(W, Math.atan2(this.h.gate.c.x - W.x, this.h.gate.c.z - W.z)); yield* this.hold(9, () => { this.look = this.g.player.char.headPos(); }, { until: () => this.h.inside(pl()) || gone() }); this.door = 0; if (gone() && F.open) F.toggle();
  }
  private *exit(): Step {
    yield* this.dress('jour'); this.doing = 'sort'; const F = this.h.front, { c, n: out } = this.h.gate, n = this.n, face = Math.atan2(out.x, out.z), at = () => (n.pos.x - c.x) * out.x + (n.pos.z - c.z) * out.z; yield* this.go(this.h.way[0], face); if (!F.open) F.toggle(); while (Math.abs(F.angle) < 1.1) yield;
    this.moving = 1.2; n.facing = face; while (at() < 0.95) { const k = Math.min(1, this.dt * 4); n.pos.addScaledVector(out, 1.2 * this.dt); n.pos.x += (c.x - n.pos.x) * k * Math.abs(out.z); n.pos.z += (c.z - n.pos.z) * k * Math.abs(out.x); this.y = this.h.y - (at() > 0.2 && !this.h.o.flat ? 0.07 : 0); yield; } this.gone = this.leaving; this.leaving = '';
  }

  // ---------- Chaque image ----------
  private lights(on: boolean, room: string) { for (const l of this.h.lamps) if (l.room === room && l.lamp.on !== on) { l.lamp.on = on; if (this.h.heard(this.n.pos) > 0.3) this.g.sound.click(); } }
  update(dt: number) {
    const n = this.n, C = n.char, pl = this.g.player.pos, d = Math.hypot(pl.x - n.pos.x, pl.z - n.pos.z) + (Math.abs(pl.y - n.pos.y) > 1.6 ? 6 : 0), here = this.h.inside(pl); this.dt = dt; this.breakT -= dt; n.act = this.posture === 'sit' ? 'sit' : 'stand'; n.anger0(dt); if (this.door > 0) this.door = Math.max(0.01, this.door - dt);
    const place = n.slot(); if (place !== 'maison' && !this.leaving) this.leaving = place; else if (place === 'maison' && this.leaving) this.leaving = '';
    // On te parle, tu l'as surpris... : il s'arrête un instant et te regarde
    const paused = n.pause > 0 && this.posture === 'stand' && !this.hidden && !this.instant; if (n.pause > 0) n.pause -= dt;
    if (!paused) { const r = this.gen?.next(); if (this.gone) { const to = this.gone; this.gone = ''; n.outside(to); return; } if (r?.done) this.gen = this.main(true); } else { this.moving = 0; n.facing += wrap(Math.atan2(pl.x - n.pos.x, pl.z - n.pos.z) - n.facing) * (1 - Math.exp(-dt * 5)); C.reach.r = C.reach.l = null; for (const o of this.props.values()) o.visible = false; }
    // Porte des toilettes / salle de bain refermée derrière soi
    if (!this.priv) this.shut = this.h.privates.find((k) => inRoom(k.room, n.pos.x, n.pos.z, n.pos.y) && this.h.fromDoor(k.at, n.pos).z < -0.3) ?? this.shut;
    if (this.shut && this.shut !== this.priv) { const s = this.shut, q = this.h.fromDoor(s.at, n.pos); if (q.z > 0 && Math.hypot(q.x, q.z) > 0.8 && !this.occupied(s) && !this.h.playerAt(s.at)) { if (s.door.open) s.door.toggle(); this.shut = null; } }
    // Lumière allumée en entrant quand il fait sombre, éteinte en partant
    const room = this.h.roomOf(n.pos)?.name ?? this.room, dark = this.g.clock.hour < 7.3 || this.g.clock.hour > 18.6;
    if (room !== this.room || dark !== this.wasDark) { const old = this.room; this.room = room; if (dark && !this.asleep) this.lights(true, room); for (const r of dark ? [old] : [old, room]) if (r && (r !== room || !dark) && !this.mates.some((k) => k.room === r && !k.asleep) && this.h.roomOf(pl)?.name !== r) this.lights(false, r); this.wasDark = dark; }
    // Visite surprise ou nouvel invité
    this.warnT -= dt; if (!here) this.hello = false; if (here && !this.hidden && !this.asleep && this.warnT <= 0 && d < 7 && n.sees(pl.clone().setY(pl.y + 1.3), 7)) {
      if (!this.h.invited && !FREE_ENTRY) { this.warnT = 9; n.pause = 2.5; n.greet = 3; n.feel(-7); n.say(pick(['Hé ! Qu’est-ce que tu fais chez moi ?!', 'On ne rentre pas chez les gens comme ça ! Sors !', 'Tu n’as même pas toqué…'])); }
      else if (!this.hello) { this.hello = true; this.warnT = 20; n.greet = 3; n.say(pick(['Oh, salut !', 'Tiens, on a de la visite !', 'Coucou ! Fais pas attention au bazar.'])); }
    }
    // Attitude
    const show = !this.hidden && this.h.group.visible; if (C.root.visible !== show) C.root.visible = show; n.hidden = this.hidden; n.col.setEnabled(show && this.posture === 'stand');
    if (this.posture === 'stand') { if (paused) C.play(n.anger > 0 ? 'gestic_talk_angry_02' : n.gestT > 0 ? 'gestic_talk_neutral_01' : 'idle_breathe_01', 0.3); else if (this.moving > 0.05) { C.play('walk_neutral_01', 0.22); C.speed(this.moving / C.natural / C.look.height); } else C.play(this.anim, 0.35); }
    else if (this.posture === 'lie') C.play('idle_breathe_01', 0.2); else if (this.anim === 'sit_chair_idle_neutral_01') C.play(this.anim, 0.3);
    const r = C.root; if (this.posture === 'lie') { const l = 1.68 * C.look.height - 0.12; r.rotation.set(-Math.PI / 2, n.facing, 0, 'YXZ'); r.position.set(n.pos.x + Math.sin(n.facing) * l, this.y + 0.1, n.pos.z + Math.cos(n.facing) * l); } else { r.rotation.set(0, n.facing, 0, 'XYZ'); r.position.set(n.pos.x, this.y, n.pos.z); }
    if (!paused && this.pose && !this.hidden) { this.poseT += dt; this.pose(this.poseT, dt); } else if (this.pose && this.hidden) { this.poseT += dt; this.pose(this.poseT, dt); }
    C.lookAt = this.asleep ? null : n.greet > 0 || (d < 1.8 && !this.look) ? this.g.player.char.headPos() : this.look; n.aim.set(n.pos.x, this.y + (this.posture === 'sit' ? 1.1 : 1.4), n.pos.z); n.moveBody(this.y); if (show) C.update(dt);
  }
}
