// Les animaux de la jungle : chacun vit sa vie (il broute, dort, vole, chasse), et réagit quand tu approches.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Item } from '../world/things';
import type { Jungle } from '../world/jungle';
import { ALCOVE, BASSIN, CAMP, GEANTS, larg, PONT_Y, RIV, rive, SENTIERS } from '../world/jungle';
import { Trace } from '../world/ailleurs';
import { colle } from '../world/kit';
import { charge, Corps, type Espece } from './bestiaire';
import { ecorce } from '../render/feuillage';
import { wrap } from './character';

const V = THREE.Vector3, PI = Math.PI, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, ease = (dt: number, k: number) => 1 - Math.exp(-dt * k), rnd = (a: number, b: number) => a + Math.random() * (b - a);
export type Cle = 'capybara' | 'caiman' | 'singe' | 'paresseux' | 'jaguar' | 'grenouille' | 'ara' | 'toucan' | 'boa' | 'morpho';
/** Un animal qu'on peut photographier : son milieu (repère du monde) et sa taille. */
export type Sujet = { cle: Cle; centre: THREE.Vector3; rayon: number; la: boolean };
type Monde = { dt: number; t: number; p: THREE.Vector3; v: number; heure: number };

/** Base : un corps, une place, une humeur. */
abstract class Bete implements Sujet {
  centre = new V(); la = true; corps: Corps; pos = new V(); face = 0; pente = 0; protected etat = ''; protected dans = 0; protected ph = Math.random() * 9; protected cou = 0; protected baisse = 0;
  constructor(protected a: Animaux, readonly cle: Cle, readonly rayon: number, protected loin: number, protected haut: number, espece: Espece = cle as Espece) { this.corps = new Corps(a.M.get(espece)!); a.m.group.add(this.corps.root); this.corps.mesh.castShadow = true; this.corps.mesh.receiveShadow = true; }
  protected get m() { return this.a.m; } protected y(x: number, z: number) { return this.m.relief.y(x, z); }
  abstract vit(w: Monde, d: number): void;
  update(w: Monde) { const d = this.pos.distanceTo(w.p); this.vit(w, d); const r = this.corps.root; r.position.copy(this.pos); r.rotation.set(this.pente, this.face, 0, 'YXZ'); this.centre.set(this.m.o.x + this.pos.x, this.pos.y + this.haut, this.m.o.z + this.pos.z); const c = this.a.cam.distanceTo(this.centre); r.visible = this.la && c < this.loin; this.corps.mesh.castShadow = c < this.loin * 0.6; }
  protected os(n: string) { return this.corps.os[n]; }
  /** Angle vers un point, par rapport au corps. */ protected vers(p: THREE.Vector3) { return wrap(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.face); }
  /** Avance vers un point en suivant le sol. Vrai quand on y est. */
  protected va(b: THREE.Vector3, v: number, dt: number, eau: boolean | number = false, vire = 4) { const dx = b.x - this.pos.x, dz = b.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.25) return true; const e = wrap(Math.atan2(dx, dz) - this.face); this.face += e * ease(dt, vire); const k = Math.min(d, v * dt) * (Math.abs(e) > 1.2 ? 0.25 : 1); this.pos.x += Math.sin(this.face) * k; this.pos.z += Math.cos(this.face) * k; this.ph += k; this.sol(dt, eau); return false; }
  /** Pose l'animal sur le sol, penché comme la pente. eau : hauteur de flottaison. */
  protected sol(dt: number, eau: boolean | number = false, demi = 0.35) { const s = Math.sin(this.face), c = Math.cos(this.face), f = eau === false ? -99 : eau === true ? -0.2 : eau, a = Math.max(f, this.y(this.pos.x + s * demi, this.pos.z + c * demi)), b = Math.max(f, this.y(this.pos.x - s * demi, this.pos.z - c * demi)); this.pos.y += ((a + b) / 2 - this.pos.y) * ease(dt, 12); this.pente += (-Math.atan2(a - b, demi * 2) - this.pente) * ease(dt, 8); }
  /** Pattes : foulee = longueur d'un pas (m), k = amplitude. */
  protected marche(foulee: number, k: number, dt: number, bas = false) { const w = (this.ph / foulee) * 2 * PI; for (const [n, o] of [['avG', 0], ['arD', bas ? 0.5 * PI : 0], ['avD', PI], ['arG', bas ? 1.5 * PI : PI]] as const) { const b = this.os(n); b.rotation.x += (Math.sin(w + o) * k - b.rotation.x) * ease(dt, 18); const q = this.os('bas' + n); if (q) q.rotation.x += (Math.max(0, Math.cos(w + o)) * k * 1.3 - q.rotation.x) * ease(dt, 18); } }
  protected tete(dt: number, cap: number, bas: number, v = 4) { this.cou += (clamp(cap, -0.95, 0.95) - this.cou) * ease(dt, v); this.baisse += (bas - this.baisse) * ease(dt, v); this.os('tete').rotation.set(this.baisse, this.cou, 0, 'YXZ'); }
}

/** Capybara : très calme. Il ne part à l'eau que si on lui court dessus. */
class Capybara extends Bete {
  private but = new V(); private calin = 0; private regard = 0;
  constructor(a: Animaux, private chez: { x: number; z: number }, private ech: number, private eau: THREE.Vector3, i: number) {
    super(a, 'capybara', 0.55 * ech, 48, 0.36 * ech); this.corps.root.scale.setScalar(ech); this.pos.set(chez.x, this.y(chez.x, chez.z), chez.z); this.face = rnd(-3, 3); this.etat = 'broute'; this.dans = rnd(3, 9); this.sol(1);
    a.g.things.add({ id: 'npc-capy' + i, pos: this.centre, reach: 2, sight: false, label: () => (a.m.on && this.la && (this.etat === 'broute' || this.etat === 'marche') && a.g.player.free && !a.g.player.held ? 'Caresser le capybara' : null), use: () => { this.etat = 'calin'; this.dans = 4; a.g.player.facing = Math.atan2(this.centre.x - a.g.player.pos.x, this.centre.z - a.g.player.pos.z); a.g.player.char.reach.r = this.centre.clone().add(new V(0, 0.2 * ech, 0)); a.g.needs.add('plaisir', 7); a.g.needs.add('social', 4); a.g.sound.tone(720, 0.12, 0.03, 'sine', 980); a.g.sound.tone(860, 0.1, 0.025, 'sine', 1100, 0.16); a.g.hud.hint('Il ferme les yeux. Les capybaras adorent ça.'); } });
  }
  vit(w: Monde, d: number) {
    const { dt } = w; this.dans -= dt; const nage = this.y(this.pos.x, this.pos.z) < -0.25;
    if (this.etat !== 'fuit' && this.etat !== 'nage' && this.etat !== 'calin' && d < 3.2 && w.v > 3) { this.etat = 'fuit'; this.a.g.sound.tone(1500, 0.1, 0.05 * sm(12 - d, 0, 8), 'square', 900); }
    if (this.etat === 'calin') { this.tete(dt, 0, -0.32 + Math.sin(w.t * 5) * 0.03, 3); this.marche(0.6, 0, dt); if (this.dans < 0 || d > 2.6) { this.etat = 'broute'; this.dans = rnd(4, 9); this.a.g.player.char.reach.r = null; } return; }
    if (this.etat === 'broute') { this.regard -= dt; if (this.regard < 0) this.regard = rnd(3, 7); const leve = this.regard < 1.8 || d < 4; this.tete(dt, leve ? (d < 7 ? this.vers(w.p) : Math.sin(w.t * 0.4 + this.ph) * 0.4) : Math.sin(w.t * 0.7) * 0.15, leve ? -0.05 : 0.62 + Math.sin(w.t * 9) * 0.035, 3); this.marche(0.6, 0, dt); this.sol(dt); if (this.dans < 0) { const b = this.a.libre(this.chez.x, this.chez.z, 6, 0.8); if (b) this.but.copy(b); this.etat = 'marche'; this.dans = 14; } }
    else if (this.etat === 'marche') { this.tete(dt, 0, 0.12 + Math.sin((this.ph / 0.6) * 2 * PI) * 0.04); this.marche(0.62, 0.42, dt); if (this.va(this.but, 0.75, dt) || this.dans < 0) { this.etat = 'broute'; this.dans = rnd(6, 16); } }
    else if (this.etat === 'fuit') { this.tete(dt, 0, -0.1); this.marche(1.1, 0.75, dt); if (nage && !this.calin) { this.calin = 1; if (d < 22) this.a.g.sound.plouf(0.35); this.m.bain.gerbe(this.pos.x, this.pos.z, 5); } if (this.va(this.eau, nage ? 1.5 : 4.6, dt, true, 7)) { this.etat = 'nage'; this.dans = 22; } }
    else { this.tete(dt, Math.sin(w.t * 0.5) * 0.3, -0.18); this.marche(0.5, 0.3, dt); const a = w.t * 0.22 + this.ph * 0.01; this.but.set(this.eau.x + Math.sin(a) * 1.4, 0, this.eau.z + Math.cos(a) * 2.2); if (this.dans > 0 || d < 7) this.va(this.but, 0.5, dt, true, 1.5); else { this.calin = 0; this.but.set(this.chez.x, 0, this.chez.z); if (this.va(this.but, 1, dt, true)) { this.etat = 'broute'; this.dans = 6; } } }
    if (nage) { this.pos.y = Math.max(this.pos.y, -0.24 * this.ech) - 0.0; this.pente = -0.12; }
  }
}

/** Caïman : immobile sur sa vasière, il se glisse dans l'eau si on s'approche. */
class Caiman extends Bete {
  private fond = 0; private tour = 0;
  constructor(a: Animaux, private lit: THREE.Vector3, private cap: number, private eau: THREE.Vector3) { super(a, 'caiman', 0.95, 62, 0.2); this.pos.copy(lit); this.face = cap; this.etat = 'repos'; this.dans = 6; this.sol(1, false, 0.6); }
  vit(w: Monde, d: number) {
    const { dt } = w, q = (k: number, v: number) => { for (const [i, n] of ['q1', 'q2', 'q3'].entries()) this.os(n).rotation.y = Math.sin(w.t * v - i * 0.9) * k * (0.5 + i * 0.3); }; this.dans -= dt; const g = this.os('gueule');
    if (this.etat === 'repos') { q(0.05, 0.5); this.marche(0.6, 0, dt); const ouvre = this.dans < 0 ? Math.min(1, -this.dans * 1.4) * (d < 14 ? 1 : 0.8) : 0; g.rotation.x += (ouvre * 0.5 - g.rotation.x) * ease(dt, 3); this.tete(dt, d < 12 ? this.vers(w.p) * 0.4 : 0, -g.rotation.x * 0.45, 2); if (this.dans < -7) this.dans = rnd(9, 20); if (d < 5.2 || (d < 9 && w.v > 3)) { this.etat = 'glisse'; if (d < 9) this.a.g.sound.tone(70, 0.9, 0.12, 'sawtooth', 48); } }
    else if (this.etat === 'glisse') { g.rotation.x *= Math.exp(-dt * 8); q(0.4, 7); this.marche(0.75, 0.7, dt); this.tete(dt, 0, 0); const av = this.pos.y; if (this.va(this.eau, 2.6, dt, -0.15, 5)) { this.etat = 'nage'; this.dans = 40; this.tour = Math.atan2(this.pos.x - this.eau.x, this.pos.z - this.eau.z); } if (av > -0.05 && this.pos.y <= -0.05) { this.a.g.sound.plouf(0.45); this.m.bain.gerbe(this.pos.x, this.pos.z, 6); } }
    else if (this.etat === 'nage') { q(0.5, 2.6); this.marche(1, 0, dt); this.tour += dt * 0.09; const b = new V(this.eau.x + Math.sin(this.tour) * 2.2, 0, this.eau.z + Math.cos(this.tour) * 5); this.va(b, 0.6, dt, -0.15, 1.2); this.fond += ((d < 5 ? 1.5 : 0) - this.fond) * ease(dt, 0.8); this.pos.y = Math.max(this.y(this.pos.x, this.pos.z) + 0.05, -0.17 - this.fond); this.pente = 0; if (this.dans < 0 && d > 17) this.etat = 'revient'; }
    else { q(0.3, 3); this.marche(0.75, 0.6, dt); if (d < 9) { this.etat = 'glisse'; return; } if (this.va(this.lit, 0.7, dt, -0.15, 2)) { this.face += wrap(this.cap - this.face) * ease(dt, 2); if (Math.abs(wrap(this.cap - this.face)) < 0.1) { this.etat = 'repos'; this.dans = 12; } } }
  }
}

/** Ara ou toucan : posé, il surveille ; trop près, il s'envole vers un autre perchoir. */
class Oiseau extends Bete {
  private vol: Corps; private i = 0; private t = 0; private long = 1; private de = new V(); private a2 = new V(); private c = new V(); private jette = 0; private capT = 0; private penche = 0;
  constructor(a: Animaux, cle: 'ara' | 'toucan', private P: THREE.Vector3[], i: number, private cri: (p: THREE.Vector3) => void) { super(a, cle, 0.33, 60, 0.16); this.vol = new Corps(a.M.get(`${cle}_vol`)!); a.m.group.add(this.vol.root); this.vol.mesh.castShadow = true; this.i = i % P.length; this.pos.copy(P[this.i]); this.face = rnd(-3, 3); this.etat = 'pose'; this.dans = rnd(30, 90); a.pris.add(P[this.i]); }
  private envole() { const L = this.P.filter((p) => !this.a.pris.has(p) && p.distanceTo(this.pos) > 5); if (!L.length) { this.dans = 15; return; } const b = L[Math.floor(Math.random() * L.length)]; this.a.pris.delete(this.P[this.i]); this.a.pris.add(b); this.i = this.P.indexOf(b); this.de.copy(this.pos); this.a2.copy(b); this.long = this.de.distanceTo(b); this.c.copy(this.de).lerp(b, 0.5); this.c.y = Math.max(this.de.y, b.y) + 3 + this.long * 0.12; this.c.x += rnd(-6, 6); this.c.z += rnd(-6, 6); this.t = 0; this.etat = 'vol'; this.cri(this.centre); }
  vit(w: Monde, d: number) {
    const { dt } = w; this.dans -= dt; const posé = this.etat === 'pose'; this.corps.mesh.visible = posé; this.vol.root.visible = !posé && this.a.cam.distanceTo(this.centre) < 90;
    if (posé) { this.jette -= dt; if (this.jette < 0) { this.jette = rnd(0.5, 3); this.capT = d < 7 ? this.vers(w.p) : rnd(-1.4, 1.4); this.penche = rnd(-0.35, 0.3); if (Math.random() < 0.06 && d < 40) this.cri(this.centre); } this.tete(dt, this.capT, this.penche, 11); this.os('queue').rotation.x = Math.sin(w.t * 1.3 + this.ph) * 0.05; this.pente = Math.sin(w.t * 0.9 + this.ph) * 0.02; if (d < 2.4 || (d < 5 && w.v > 3) || this.dans < 0) this.envole(); return; }
    this.t += (dt * 7.5) / this.long; const k = Math.min(1, this.t), e = k * k * (3 - 2 * k), p = (u: number, o = new V()) => o.copy(this.de).multiplyScalar((1 - u) ** 2).addScaledVector(this.c, 2 * u * (1 - u)).addScaledVector(this.a2, u * u), av = p(Math.min(1, e + 0.02)).sub(p(Math.max(0, e - 0.02))); p(e, this.pos); const cap = Math.atan2(av.x, av.z), e2 = wrap(cap - this.face); this.face += e2 * ease(dt, 6);
    bat(this.vol, w.t * (k > 0.85 ? 26 : 19) + this.ph, k > 0.45 && k < 0.7 ? 0.35 : 1); const r = this.vol.root; r.position.copy(this.pos); r.rotation.set(-Math.atan2(av.y, Math.hypot(av.x, av.z)) - (k > 0.85 ? (k - 0.85) * 5 : 0), this.face, clamp(-e2 * 1.2, -0.7, 0.7), 'YXZ'); if (k >= 1) { this.etat = 'pose'; this.dans = rnd(35, 110); this.pos.copy(this.a2); this.jette = 0; }
  }
}
/** Un battement d'ailes. */
function bat(c: Corps, t: number, k: number) { const a = Math.sin(t) * 0.75 * k + 0.12, b = Math.sin(t - 0.9) * 0.6 * k; c.os.aileG.rotation.z = a; c.os.aileD.rotation.z = -a; c.os.boutG.rotation.z = b; c.os.boutD.rotation.z = -b; c.os.corps.position.y = c.base.corps.y - Math.sin(t) * 0.02 * k; }
/** Aras qui tournent au-dessus de la canopée. */
class Vol extends Bete {
  constructor(a: Animaux, private n: number) { super(a, 'ara', 0.45, 130, 0, 'ara_vol'); }
  vit(w: Monde) { const a = w.t * 0.105 + this.n * 0.1, f = (u: number) => new V(-14 + Math.sin(u) * 62 + Math.sin(u * 2.3) * 9 + (this.n % 2) * 1.8, 29 + Math.sin(u * 1.7) * 5 + this.n * 0.9, -14 + Math.cos(u) * 58), p = f(a), q = f(a + 0.02), z = f(a + 0.05); this.la = w.heure > 6.5 && w.heure < 19; this.pos.copy(p); this.face = Math.atan2(q.x - p.x, q.z - p.z); this.pente = -Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)); bat(this.corps, w.t * 15 + this.n * 2, Math.sin(w.t * 0.5 + this.n) > 0.55 ? 0.2 : 1); this.corps.os.corps.rotation.z = clamp(-wrap(Math.atan2(z.x - q.x, z.z - q.z) - this.face) * 3, -0.5, 0.5); }
}

/** Singe capucin : joueur, et voleur de nourriture. */
class Singe extends Bete {
  private but = new V(); private de = new V(); private saut = 0; private butin = 0; private cri = 0; private paix = 12;
  constructor(a: Animaux, private branche: THREE.Vector3, private capB: number, private pied: THREE.Vector3) { super(a, 'singe', 0.3, 44, 0.28); this.pos.copy(branche); this.face = capB; this.etat = 'perche'; this.dans = rnd(6, 16); }
  private queue(t: number, k = 1) { this.os('q1').rotation.set(Math.sin(t * 1.4 + this.ph) * 0.1 * k, Math.sin(t * 1.1) * 0.25 * k, 0); this.os('q2').rotation.y = Math.sin(t * 1.1 - 0.7) * 0.3 * k; this.os('q3').rotation.y = Math.sin(t * 1.1 - 1.4) * 0.35 * k; }
  private assis(dt: number) { const k = ease(dt, 8); this.os('corps').rotation.x += (-0.62 - this.os('corps').rotation.x) * k; for (const s of ['G', 'D']) { this.os('ar' + s).rotation.x += (-0.55 - this.os('ar' + s).rotation.x) * k; this.os('basar' + s).rotation.x += (1.05 - this.os('basar' + s).rotation.x) * k; } }
  private droit(dt: number) { this.os('corps').rotation.x *= Math.exp(-dt * 10); }
  private bond(b: THREE.Vector3, dt: number, v = 5.5) { if (this.saut === 0) this.de.copy(this.pos); const L = Math.max(1, this.de.distanceTo(b)); this.saut = Math.min(1, this.saut + (dt * v) / L); const k = this.saut; this.pos.copy(this.de).lerp(b, k); this.pos.y += Math.sin(k * PI) * Math.min(1.1, L * 0.22); const dx = b.x - this.de.x, dz = b.z - this.de.z; if (Math.hypot(dx, dz) > 0.3) this.face += wrap(Math.atan2(dx, dz) - this.face) * ease(dt, 12); this.pente = 0; for (const n of ['avG', 'avD']) this.os(n).rotation.x += (-1 - this.os(n).rotation.x) * ease(dt, 12); for (const n of ['arG', 'arD']) this.os(n).rotation.x += (0.9 - this.os(n).rotation.x) * ease(dt, 12); if (k >= 1) { this.saut = 0; return true; } return false; }
  vit(w: Monde, d: number) {
    const { dt } = w, g = this.a.g, h = g.player.held as Item | null; this.dans -= dt; this.paix -= dt; this.cri -= dt; this.queue(w.t); this.la = true;
    const tentant = !!h && !!h.kind.food && !h.kind.drink && !h.eaten; if (tentant && d < 15 && this.paix < 0 && (this.etat === 'perche' || this.etat === 'joue') && g.player.free) { this.etat = this.etat === 'perche' ? 'saute' : 'vise'; this.paix = 1; this.a.crie(this.centre); }
    if (this.etat === 'perche') { this.assis(dt); const gr = Math.sin(w.t * 0.35 + this.ph) > 0.5; for (const [n, s] of [['avG', 1], ['avD', -1]] as const) this.os(n).rotation.x += ((gr && s > 0 ? -1.5 + Math.sin(w.t * 13) * 0.14 : 0.35) - this.os(n).rotation.x) * ease(dt, 6); this.tete(dt, d < 9 ? this.vers(w.p) : Math.sin(w.t * 0.8) * 0.7, 0.5 + (gr ? 0.15 : 0), 7); this.face += wrap(this.capB - this.face) * ease(dt, 3); if (this.dans < 0 && this.butin <= 0) { this.etat = 'descend'; } }
    else if (this.etat === 'descend' || this.etat === 'saute') { this.droit(dt); if (this.bond(this.pied, dt)) { this.etat = this.etat === 'saute' ? 'vise' : 'joue'; this.dans = rnd(12, 26); this.but.copy(this.pied); } }
    else if (this.etat === 'joue') { this.droit(dt); this.marche(0.42, 0.75, dt); this.tete(dt, Math.sin(w.t * 1.7) * 0.5, -0.1, 7); if (this.va(this.but, 1.7, dt, false, 7) || (d < 1.6 && !tentant)) { const b = this.a.libre(this.pied.x, this.pied.z, 5, 0.5); if (b) this.but.copy(b); if (d < 1.6 || this.dans < 0) this.etat = 'rentre'; } }
    else if (this.etat === 'vise') { this.droit(dt); this.marche(0.62, 1, dt); this.tete(dt, 0, -0.35, 9); this.but.copy(w.p); if (!tentant || d > 22) { this.etat = 'rentre'; } else if (d < 0.95 && h) { g.player.drop(); h.consume(); this.butin = 14; this.paix = 150; this.etat = 'rentre'; this.a.crie(this.centre); this.a.vole(h); } else this.va(this.but, 4.7, dt, false, 9); }
    else if (this.etat === 'rentre') { this.droit(dt); if (this.saut > 0 || Math.hypot(this.pied.x - this.pos.x, this.pied.z - this.pos.z) < 0.6) { if (this.bond(this.branche, dt)) { this.etat = 'perche'; this.dans = rnd(10, 28); } } else { this.marche(0.6, 1, dt); this.tete(dt, 0, -0.2); this.va(this.pied, this.butin > 0 ? 5.2 : 2.6, dt, false, 9); } }
    if (this.butin > 0 && this.etat === 'perche') { this.butin -= dt; for (const n of ['avG', 'avD']) this.os(n).rotation.x = -1.35 + Math.sin(w.t * 6) * 0.1; this.os('tete').rotation.x = 0.75; } if (this.cri < 0) { this.cri = rnd(14, 40); if (d < 45) this.a.crie(this.centre, 0.5); }
  }
}

/** Paresseux : suspendu à sa branche, il bouge à peine. */
class Paresseux extends Bete {
  private s = 0; private sens = 1;
  constructor(a: Animaux, private A: THREE.Vector3, private B: THREE.Vector3) { super(a, 'paresseux', 0.36, 62, -0.26); this.face = Math.atan2(B.x - A.x, B.z - A.z); this.pente = -Math.atan2(B.y - A.y, Math.hypot(B.x - A.x, B.z - A.z)); this.s = 0.45; }
  vit(w: Monde, d: number) { const { dt } = w, dort = Math.sin(w.t * 0.03 + 1) < -0.3 && d > 6; if (!dort) { this.s += (this.sens * dt * 0.035) / this.A.distanceTo(this.B); if (this.s > 0.82) this.sens = -1; if (this.s < 0.3) this.sens = 1; } this.pos.copy(this.A).lerp(this.B, this.s); const c = w.t * 0.5; for (const [n, o] of [['avG', 0], ['arD', 0.6], ['avD', PI], ['arG', PI + 0.6]] as const) this.os(n).rotation.x = dort ? this.os(n).rotation.x * 0.99 : Math.sin(c + o) * 0.17; const salut = d < 7 && Math.sin(w.t * 0.35) > 0.55; if (salut) { this.os('avG').rotation.z += (0.9 + Math.sin(w.t * 1.6) * 0.3 - this.os('avG').rotation.z) * ease(dt, 0.9); this.os('avG').rotation.x = -0.5; } else this.os('avG').rotation.z *= Math.exp(-dt * 0.9); this.tete(dt, d < 13 ? this.vers(w.p) : Math.sin(w.t * 0.12) * 0.6, dort ? 0.4 : d < 13 ? -0.15 : 0, 0.7); }
}

/** Boa : enroulé, seule la tête bouge. */
class Boa extends Bete {
  constructor(a: Animaux, ou: THREE.Vector3, cap: number) { super(a, 'boa', 0.2, 30, -0.04); this.pos.copy(ou); this.face = cap; }
  vit(w: Monde, d: number) { const k = d < 4 ? clamp(this.vers(w.p), -0.5, 0.5) : 0; this.cou += (k + Math.sin(w.t * 0.5) * 0.13 - this.cou) * ease(w.dt, 1); this.os('cou').rotation.set(Math.sin(w.t * 0.37) * 0.07, this.cou * 0.6, 0); this.os('tete').rotation.set(Math.sin(w.t * 0.6) * 0.09, this.cou * 0.7, 0); const s = 1 + Math.sin(w.t * 0.9) * 0.012; this.corps.root.scale.set(1, s, s); }
}

/** Grenouille minuscule, au bord de l'eau : elle saute si on l'approche trop. */
class Grenouille extends Bete {
  private de = new V(); private vers2 = new V(); private k = 1;
  constructor(a: Animaux, private chez: THREE.Vector3, private i: number) { super(a, 'grenouille', 0.045, 14, 0.025); this.pos.copy(chez); this.face = rnd(-3, 3); this.dans = rnd(5, 15); }
  vit(w: Monde, d: number) {
    const { dt } = w; this.dans -= dt; if (this.k < 1) { this.k = Math.min(1, this.k + dt * 3.2); this.pos.copy(this.de).lerp(this.vers2, this.k); this.pos.y += Math.sin(this.k * PI) * 0.2; for (const n of ['arG', 'arD']) this.os(n).rotation.x = Math.sin(this.k * PI) * 1.1; return; }
    const s = 1 + Math.sin(w.t * 7 + this.i) * 0.03; this.corps.root.scale.set(s, 1 + (s - 1) * 1.6, 1); if (d < 0.75 || this.dans < 0) { this.dans = rnd(8, 24); const a = d < 0.75 ? Math.atan2(this.pos.x - w.p.x, this.pos.z - w.p.z) + rnd(-0.6, 0.6) : rnd(-3, 3), l = d < 0.75 ? 0.55 : 0.25; this.de.copy(this.pos); this.vers2.set(clamp(this.pos.x + Math.sin(a) * l, this.chez.x - 0.9, this.chez.x + 0.9), 0, clamp(this.pos.z + Math.cos(a) * l, this.chez.z - 0.9, this.chez.z + 0.9)); this.vers2.y = this.a.dessus(this.vers2.x, this.vers2.z, this.chez.y + 0.5) ?? this.chez.y; this.face = a; this.k = 0; if (d < 6) this.a.g.sound.tone(2400, 0.05, 0.02, 'sine', 3100); }
  }
}

/** Jaguar : du soir au petit matin, il fait sa ronde près du temple. Il ne te fera rien, mais il ne se laisse pas approcher. */
class Jaguar extends Bete {
  private s = 20; private sens = 1; private fuit = 0; private v = 0;
  constructor(a: Animaux, private T: Trace) { super(a, 'jaguar', 0.72, 70, 0.55); const p = T.a(this.s); this.pos.set(p.x, this.y(p.x, p.z), p.z); this.la = false; }
  vit(w: Monde, d: number) {
    const { dt } = w, sort = w.heure > 17.5 || w.heure < 9.5; if (sort !== this.la && d > 34) { this.la = sort; if (sort) { this.s = Math.random() * this.T.long; const p = this.T.a(this.s); if (Math.hypot(p.x - w.p.x, p.z - w.p.z) < 34) { this.la = false; return; } } } if (!this.la) { this.pos.y = -40; return; }
    this.fuit -= dt; const pr = d < 16 && this.fuit < 0; if ((d < 5.5 || (d < 11 && w.v > 3)) && this.fuit < 0) { this.fuit = 6; const a = this.T.a(this.s); this.sens = (w.p.x - this.pos.x) * Math.sin(a.cap) + (w.p.z - this.pos.z) * Math.cos(a.cap) > 0 ? -1 : 1; this.a.feule(this.centre); }
    const veut = this.fuit > 0 ? 6.2 : pr ? 0 : 0.95; this.v += (veut - this.v) * ease(dt, this.fuit > 0 ? 5 : 2.5); this.s += this.v * this.sens * dt; if (this.s < 1 || this.s > this.T.long - 1) { this.s = clamp(this.s, 1, this.T.long - 1); this.sens *= -1; } const a = this.T.a(this.s), cap = a.cap + (this.sens < 0 ? PI : 0); this.pos.x += (a.x - this.pos.x) * ease(dt, 5); this.pos.z += (a.z - this.pos.z) * ease(dt, 5); this.face += wrap(cap - this.face) * ease(dt, 3); this.ph += this.v * dt; this.sol(dt, false, 0.45); if (pr) this.pos.y -= 0.0;
    this.marche(this.v > 3 ? 1.9 : 1.05, Math.min(1, this.v) * (this.v > 3 ? 0.85 : 0.48), dt, true); this.tete(dt, pr ? this.vers(w.p) : Math.sin(w.t * 0.4) * 0.25, pr ? 0.05 : 0.22, 4); this.os('buste').rotation.x = Math.sin((this.ph / 1.9) * 2 * PI) * 0.12 * sm(this.v, 2, 5); for (const [i, n] of ['q1', 'q2', 'q3'].entries()) this.os(n).rotation.set(i === 2 ? -0.35 : 0, Math.sin(w.t * (pr ? 2.6 : 1.2) - i * 0.8) * 0.28, 0);
  }
}

/** Morphos : grands papillons bleus, tous dessinés d'un coup. */
class Morphos {
  private mesh: THREE.InstancedMesh; sujets: Sujet[] = []; private uT = { value: 0 }; private L: { o: THREE.Vector3; r: number; v: number; f: number }[] = [];
  constructor(private a: Animaux, lieux: [THREE.Vector3, number, number][]) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d')!; const aile = (k: number, s: string | CanvasGradient) => { q.fillStyle = s; q.beginPath(); q.moveTo(4, 60); q.bezierCurveTo(20, 20 - k, 80, -4 - k, 120 + k, 14); q.bezierCurveTo(126 + k, 40, 100, 58, 78, 62); q.bezierCurveTo(108, 70, 106 + k, 108, 74, 120 + k); q.bezierCurveTo(44, 124, 14, 92, 4, 66); q.fill(); }; aile(0, '#0a0c14'); const gr = q.createRadialGradient(20, 60, 6, 40, 56, 84); gr.addColorStop(0, '#37b6ff'); gr.addColorStop(0.55, '#1f7df0'); gr.addColorStop(0.85, '#1546b8'); gr.addColorStop(1, '#0a0c14'); q.save(); q.translate(6, 7); q.scale(0.86, 0.88); aile(-6, gr); q.restore(); q.fillStyle = '#e8f2ff'; for (const [x, y] of [[110, 20], [103, 34], [96, 46]]) { q.beginPath(); q.arc(x, y, 2.4, 0, 7); q.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const P: number[] = [], U: number[] = [], I: number[] = [], S: number[] = []; for (const s of [1, -1]) { const o = P.length / 3; for (const [x, z] of [[0, 0.055], [0.1, 0.055], [0, -0.055], [0.1, -0.055]]) { P.push(x * s, 0, z); U.push(x / 0.1, z > 0 ? 1 : 0); S.push(s); } I.push(...(s > 0 ? [o, o + 1, o + 2, o + 1, o + 3, o + 2] : [o, o + 2, o + 1, o + 1, o + 2, o + 3])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.35, metalness: 0.15, emissive: '#0c3f9c', emissiveIntensity: 0.35, emissiveMap: t }); m.onBeforeCompile = (s) => { s.uniforms.uT = this.uT; s.vertexShader = 'attribute float aS; uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float id = instanceMatrix[3].x*3.1 + float(gl_InstanceID)*1.7; float w = uT*13. + float(gl_InstanceID)*2.1; float a = sin(w)*1.05 + .3; transformed = vec3(aS*abs(position.x)*cos(a), abs(position.x)*sin(a) - sin(w)*.012, position.z); }'); };
    for (const [o, r, n] of lieux) for (let i = 0; i < n; i++) { this.L.push({ o, r: r * rnd(0.4, 1), v: rnd(0.25, 0.5) * (i % 2 ? 1 : -1), f: rnd(0, 20) }); this.sujets.push({ cle: 'morpho', centre: new V(), rayon: 0.1, la: true }); } this.mesh = new THREE.InstancedMesh(g, m, this.L.length); this.mesh.frustumCulled = false; a.m.group.add(this.mesh);
  }
  update(w: Monde) { this.uT.value = w.t % 1000; const jour = w.heure > 6 && w.heure < 19.5, M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), un = new V(1, 1, 1), f = (l: Morphos['L'][0], t: number) => new V(l.o.x + Math.sin(t * l.v + l.f) * l.r + Math.sin(t * 1.3 + l.f * 3) * 0.6, l.o.y + 0.9 + Math.sin(t * 0.7 + l.f) * 0.7 + Math.sin(t * 2.9 + l.f * 2) * 0.22, l.o.z + Math.cos(t * l.v * 0.83 + l.f) * l.r + Math.sin(t * 1.7 + l.f) * 0.5); this.mesh.visible = jour; this.L.forEach((l, i) => { const p = f(l, w.t), n = f(l, w.t + 0.05), s = this.sujets[i]; p.y = Math.max(p.y, Math.max(0, this.a.m.relief.y(p.x, p.z)) + 0.4); e.set(-0.15, Math.atan2(n.x - p.x, n.z - p.z), 0); this.mesh.setMatrixAt(i, M.compose(p, q.setFromEuler(e), un)); s.centre.set(this.a.m.o.x + p.x, p.y, this.a.m.o.z + p.z); s.la = jour; }); this.mesh.instanceMatrix.needsUpdate = true; }
}

export class Animaux {
  M = new Map<Espece, ConstructorParameters<typeof Corps>[0]>(); betes: Bete[] = []; private morphos!: Morphos; cam = new V(); /** Perchoirs occupés. */ pris = new Set<THREE.Vector3>(); private t = 0; private bois: THREE.MeshStandardMaterial; private feuilles: THREE.BufferGeometry[] = []; /** Vol à l'étalage : ce que le singe t'a pris. */ vols = 0;
  constructor(readonly g: Game, readonly m: Jungle) { this.bois = new THREE.MeshStandardMaterial({ map: ecorce(), roughness: 0.96 }); }
  get sujets(): Sujet[] { return [...this.betes, ...this.morphos.sujets]; }
  /** Un coin de sol dégagé, plat et sec, autour d'un point. */
  libre(x: number, z: number, r: number, eau = 1) { const o = this.m.o; for (let i = 0; i < 12; i++) { const a = rnd(0, 6.28), d = rnd(0.3, 1) * r, X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d, y = this.m.relief.y(X, Z); if (rive(X, Z) < eau || Math.abs(this.m.relief.y(X + 0.6, Z) - y) > 0.4 || Math.abs(this.m.relief.y(X, Z + 0.6) - y) > 0.4) continue; const s = this.g.physics.groundY(o.x + X, o.z + Z, y + 2.4); if (s !== null && Math.abs(s - y) < 0.12) return new V(X, y, Z); } return null; }
  /** Le dessus de ce qui se trouve là (rocher, planche ou terre). */ dessus(x: number, z: number, de: number) { return this.g.physics.groundY(this.m.o.x + x, this.m.o.z + z, de); }
  /** Bruit placé dans l'espace : plus faible au loin. */ private vol(p: THREE.Vector3) { return clamp(1 - p.distanceTo(this.cam) / 46, 0, 1) ** 2; }
  crie(p: THREE.Vector3, k = 1) { const v = this.vol(p) * k; for (let i = 0; i < 4; i++) this.g.sound.tone(1500 + Math.random() * 500, 0.09, 0.05 * v, 'triangle', 2300 + Math.random() * 500, i * 0.12); }
  private cara(p: THREE.Vector3) { const v = this.vol(p); for (let i = 0; i < 3; i++) this.g.sound.tone(900 + Math.random() * 120, 0.2, 0.045 * v, 'sawtooth', 620, i * 0.27); }
  private croa(p: THREE.Vector3) { const v = this.vol(p); for (let i = 0; i < 5; i++) this.g.sound.tone(560, 0.11, 0.05 * v, 'square', 430, i * 0.24); }
  feule(p: THREE.Vector3) { const v = Math.max(0.25, this.vol(p)); this.g.sound.tone(95, 1.1, 0.2 * v, 'sawtooth', 55); this.g.sound.tone(140, 0.8, 0.12 * v, 'sawtooth', 70, 0.15); this.g.hud.hint('Un jaguar ! Il s’éloigne, il a plus peur que toi.'); }
  vole(i: Item) { this.vols++; const n = i.kind.label.replace(/^(le |la |l’|l'|les |un |une )/, ''); this.g.hud.toast(`Le singe t’a piqué ta nourriture (${n}) !`); this.g.needs.add('plaisir', 6); this.g.sound.whoosh(); }
  /** Vieux tronc mort avec des branches : [hauteur, angle, longueur, rayon]. Rend le milieu et le bout de chaque branche. */
  private souche(x: number, z: number, h: number, B: [number, number, number, number][]) {
    const y = this.m.relief.y(x, z), T = new THREE.CatmullRomCurve3([new V(x, y - 0.4, z), new V(x + 0.05, y + h * 0.4, z - 0.04), new V(x - 0.06, y + h * 0.8, z + 0.05), new V(x + 0.02, y + h, z)]), L: THREE.BufferGeometry[] = [new THREE.TubeGeometry(T, 10, 0.17, 9)], c = new THREE.SphereGeometry(0.17, 9, 6); c.translate(x + 0.02, y + h, z); L.push(c); const out = B.map(([hb, a, l, r]) => { const A = new V(x, y + hb, z), d = new V(Math.sin(a), 0, Math.cos(a)), E = A.clone().addScaledVector(d, l); E.y += 0.1; const cu = new THREE.LineCurve3(A, E), g = new THREE.TubeGeometry(cu, 4, r, 8), b = new THREE.SphereGeometry(r, 8, 6); b.translate(E.x, E.y, E.z); L.push(g, b); return { mil: A.clone().lerp(E, 0.62), bout: E, cap: a, r }; });
    this.feuilles.push(colle(L)); this.g.physics.world.createCollider(this.m.cyl(h, 0.19).setTranslation(this.m.o.x + x, y + h / 2, this.m.o.z + z)); return out;
  }
  async build() {
    const m = this.m, E: Espece[] = ['capybara', 'caiman', 'singe', 'paresseux', 'jaguar', 'grenouille', 'ara', 'ara_vol', 'toucan', 'toucan_vol', 'boa']; await Promise.all(E.map(async (e) => this.M.set(e, await charge(e)))); const y = (x: number, z: number) => m.relief.y(x, z);
    /** Point sur la berge : s = mètres le long de la rivière, c = côté, e = distance au bord. */ const berge = (s: number, c: number, e: number) => { const a = RIV.a(s), l = larg(s) + e; return new V(a.x + Math.cos(a.cap) * c * l, 0, a.z - Math.sin(a.cap) * c * l); };
    // Capybaras : une famille sur la berge ouest, un solitaire près du ponton
    const ouest = (z: number, e: number) => { let x = -70; while (rive(x, z) > e) x += 0.5; return new V(x, 0, z); }; const h = ouest(36, 6), ea = ouest(38, -3.5); for (const [i, [dx, dz, s]] of [[0, 0, 1], [-2.6, 2.4, 0.92], [-1, -2.2, 0.55]].entries()) this.betes.push(new Capybara(this, { x: h.x + dx, z: h.z + dz }, s, ea.clone().add(new V(i * 0.6, 0, i * 2 - 2)), i)); const q = m.quai; this.betes.push(new Capybara(this, { x: q.x + 5, z: q.z + 12 }, 0.95, new V(q.x - 4, 0, q.z + 14), 3));
    // Caïman, juste en aval du pont
    { let s = 0; while (RIV.a(s).z < 14) s += 1; const c = RIV.a(s).cap, b = berge(s, 1, 0.7), e = berge(s + 4, 1, -5); b.y = y(b.x, b.z); this.betes.push(new Caiman(this, b, c + 0.5, e)); }
    // Aras : poteaux du pont et des plateformes, vieux tronc du camp ; toucans sur les sentiers
    const vieux = [this.souche(41, 47, 5.2, [[3.4, 0.6, 1.3, 0.05], [4.4, 3.4, 1.1, 0.045]]), this.souche(24, -6, 5, [[3.1, -1.6, 1.4, 0.05], [4.2, 1.2, 1.1, 0.045]]), this.souche(-50, 27, 4.8, [[3, 0.9, 1.3, 0.05]]), this.souche(-103, -48, 5, [[3.4, 2.2, 1.2, 0.05]])]; const dessus = (b: { mil: THREE.Vector3; r: number }) => b.mil.clone().add(new V(0, b.r, 0)), P = [...m.hauteurs.perchoirs, dessus(vieux[2][0]), dessus(vieux[0][1])]; for (let i = 0; i < 3; i++) this.betes.push(new Oiseau(this, 'ara', P, [0, 3, 7][i], (p) => this.cara(p))); const Q = [vieux[0][0], vieux[1][0], vieux[1][1], vieux[3][0]].map(dessus); for (let i = 0; i < 2; i++) this.betes.push(new Oiseau(this, 'toucan', Q, i, (p) => this.croa(p))); for (let i = 0; i < 3; i++) this.betes.push(new Vol(this, i));
    // Singes, à l'entrée du camp ; boa au bord du sentier du temple ; paresseux à hauteur du pont
    for (const [i, [x, z]] of [[CAMP.x - 15.5, CAMP.z - 9], [CAMP.x + 9, CAMP.z - 15.5]].entries()) { const cap = Math.atan2(CAMP.x - x, CAMP.z - z), b = this.souche(x, z, 3.7, [[2.5, cap, 1.7, 0.075], [3.3, cap + 2.2, 0.9, 0.05]])[0], pt = b.bout.clone().add(new V(Math.sin(cap) * 1.4, 0, Math.cos(cap) * 1.4)); pt.y = y(pt.x, pt.z); this.betes.push(new Singe(this, b.mil.clone().add(new V(0, 0.07, 0)), cap + (i ? 0.5 : -0.4), pt)); }
    { const t = SENTIERS[3], a = t.a(t.long * 0.55), c = -1.9, x = a.x + Math.cos(a.cap) * c, z = a.z - Math.sin(a.cap) * c, b = this.souche(x, z, 2.7, [[1.62, a.cap + 0.25, 1.4, 0.052]])[0]; this.betes.push(new Boa(this, b.mil.clone().add(new V(0, 0.052, 0)), b.cap + PI / 2)); }
    { const [A, B] = GEANTS, u = 0.3, px = lerp(A.x, B.x, u), pz = lerp(A.z, B.z, u), g = m.grands.filter((t) => t.t === 0).sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz))[0], dx = B.x - A.x, dz = B.z - A.z, l = dx * dx + dz * dz, k = clamp(((g.x - A.x) * dx + (g.z - A.z) * dz) / l, 0, 1), cx = A.x + dx * k, cz = A.z + dz * k, d = Math.hypot(cx - g.x, cz - g.z), n = new V((cx - g.x) / d, 0, (cz - g.z) / d), hy = PONT_Y + 0.1, a = new V(g.x, hy - 0.4, g.z).addScaledVector(n, 0.3), b = new V(g.x, hy, g.z).addScaledVector(n, d - 2.3); const br = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, a.clone().lerp(b, 0.5).add(new V(0, 0.16, 0)), b]), 14, 0.075, 8), v = new THREE.SphereGeometry(0.075, 8, 6); v.translate(b.x, b.y, b.z); this.feuilles.push(colle([br, v])); const a2 = a.clone().lerp(b, 0.42).add(new V(0, 0.15, 0)), b2 = b.clone(); this.betes.push(new Paresseux(this, a2, b2)); }
    { const k = new THREE.Mesh(colle(this.feuilles), this.bois); k.castShadow = k.receiveShadow = true; m.group.add(k); }
    // Grenouilles de l'alcôve et du bassin
    for (const [i, [x, z]] of [[ALCOVE.x0 + 2.2, ALCOVE.z0 + 3], [ALCOVE.x1 - 2.4, ALCOVE.z0 + 4.4], [3.6, -99.6]].entries()) this.betes.push(new Grenouille(this, new V(x, Math.max(y(x, z), this.dessus(x, z, y(x, z) + 2) ?? 0), z), i));
    this.betes.push(new Jaguar(this, new Trace([[-64, -20], [-76, -32], [-88, -40], [-108, -42], [-116, -58], [-112, -78], [-96, -86], [-80, -80], [-58, -86], [-34, -91]], 3)));
    this.morphos = new Morphos(this, [[new V(BASSIN.x + 4, 0.6, BASSIN.z + 6), 9, 7], [new V(18, 2, -62), 5, 4], [new V(-90, 4.2, -46), 5, 4], [new V(26, 3, 24), 4, 3]]);
  }
  update(dt: number) { const p = this.g.player, o = this.m.o; this.cam.copy(this.g.view.camera.position); this.t += dt; const w: Monde = { dt: Math.min(dt, 0.1), t: this.t, p: new V(p.pos.x - o.x, p.pos.y, p.pos.z - o.z), v: p.speed, heure: (this.g.clock.minutes / 60) % 24 }; for (const b of this.betes) b.update(w); this.morphos.update(w); }
}
