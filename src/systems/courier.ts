// Métier de livreur : prendre les colis à la consigne, charger la fourgonnette, trouver l'adresse, remettre en main propre.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Npc } from '../entities/npc';
import type { Item } from '../world/things';
import { colis, consigne, numero } from '../world/workshop';

type Colis = { i: Item; home: string; nom: string; adr: string; etat: 'dehors' | 'charge' | 'livre'; casse: boolean; v: number };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mix = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);
/** Numéro de rue et indice pour chaque maison. */
const RUES: Record<string, [number, string]> = { martin: [2, 'maison en briques'], diallo: [6, 'maison beige, à côté de chez toi'], petit: [8, 'maison claire, porte jaune'], nguyen: [10, 'maison verte, au bout'], roche: [1, 'maison blanche à toit plat'], moreau: [3, 'maison en briques, côté parc'], lopez: [5, 'maison rose saumon'], bernard: [7, 'maison grise, porte rouge'] };

export class Courier {
  private list: Colis[] = []; private trunk = V(0, -50, 0); private at: THREE.Vector3; private f: THREE.Vector3; /** Sonnette : maison, secondes écoulées, quelqu'un à l'intérieur ? */ private ring = { home: '', t: 0, here: false }; private points: { id: string; pos: THREE.Vector3; n: THREE.Vector3 }[] = [];
  constructor(private g: Game) {
    const W = g.town.works.consigne; W.y = g.physics.groundY(W.x, W.z, 1) ?? 0; const o = consigne(g.assets); this.at = W.clone(); this.f = V(0, 0, -1); o.position.copy(W); o.rotation.y = Math.PI; g.view.scene.add(o); g.physics.staticBox(W.x, W.y + 0.357, W.z, 2, 0.715, 0.56); g.physics.staticBox(W.x, W.y + 1.6, W.z, 2, 0.67, 0.56); g.physics.staticBox(W.x, W.y + 1, W.z + 0.26, 2, 0.6, 0.04); g.physics.staticBox(W.x - 0.78, W.y + 1, W.z, 0.42, 0.6, 0.54); for (const x of [0.99, 0.47, -0.05]) g.physics.staticBox(W.x + x, W.y + 1, W.z, 0.03, 0.6, 0.54);
    g.things.add({ id: 'consigne', pos: W.clone().add(V(-0.78, 1.38, -0.27)), reach: 1.8, sight: false, label: () => this.label(), use: () => this.use() }); g.things.add({ id: 'coffre', pos: this.trunk, reach: 1.7, sight: false, label: () => this.trunkLabel(), use: () => this.load() });
    for (const [id, [n]] of Object.entries({ ...RUES, toi: [4, ''] as [number, string] })) { const k = id === 'toi' ? null : g.homes.of(id).gate, c = k ? k.c : g.house.at(6.4, 0, 9), q = k ? k.n : V(0, 0, 1); const s = numero(String(n)), side = V(q.z, 0, -q.x); s.position.copy(c).addScaledVector(q, k ? 0.17 : 0.2).addScaledVector(side, -0.86).setY(c.y + 1.75); s.rotation.y = Math.atan2(q.x, q.z); if (k) { g.view.scene.add(s); const b = new THREE.Group(), brass = g.assets.plain('#b08d4c', 0.35, 0.9), knob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 20), g.assets.plain('#f3efe4', 0.4)); knob.rotation.x = Math.PI / 2; knob.position.z = 0.012; b.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.012), brass), knob); b.position.copy(c).addScaledVector(q, 0.175).addScaledVector(side, -0.86).setY(c.y + 1.2); b.rotation.y = s.rotation.y; g.view.scene.add(b); this.points.push({ id, pos: c.clone().addScaledVector(q, 0.18).addScaledVector(side, -0.86).setY(c.y + 1.2), n: q }); } }
    for (const p of this.points) g.things.add({ id: 'livrer-' + p.id, pos: p.pos, reach: 1.9, sight: false, label: () => this.doorLabel(p.id), use: () => this.door(p.id, p.pos, p.n) });
  }
  private get van() { return this.g.cars.list.find((c) => c.s.id === 'fourgonnette')!; }
  /** Adresses qui restent à livrer (pour la carte), et celle du colis en cours. */
  get cibles() { return this.g.jobs.on === 'livreur' ? this.list.filter((c) => c.etat !== 'livre').map((c) => this.lieu(c)) : []; }
  get cible() { const c = this.g.jobs.on === 'livreur' ? this.held() ?? this.next : null; return c && c.etat !== 'livre' ? this.lieu(c) : null; }
  private lieu(c: Colis) { const k = this.g.homes.of(c.home).gate.c; return { id: c.home, nom: c.nom, x: k.x, z: k.z }; }
  private held() { const h = this.g.player.held; return this.list.find((c) => c.i === h) ?? null; }
  loaded(i: Item) { return this.list.some((c) => c.i === i && c.etat === 'charge'); }
  get gain() { const l = this.list.filter((c) => c.etat === 'livre'); return l.length ? l.reduce((a, c) => a + c.v, 0) + (this.home ? 4 : 0) : 0; }
  /** Fourgonnette ramenée près de la consigne. */
  private get home() { return this.van.pos.distanceTo(this.at) < 13; }

  private label() { const g = this.g, J = g.jobs, h = g.clock.hour; if (!g.player.free || g.player.held) return null; if (J.on === 'livreur') { const n = this.list.filter((c) => c.etat !== 'livre').length; return n ? `Arrêter la tournée (${n} colis non livré${n > 1 ? 's' : ''})` : 'Terminer la tournée et être payé'; } if (J.on) return null; if (J.fait('livreur')) return 'Plus de colis aujourd’hui'; return h >= 8 && h < 18.5 ? 'Partir en tournée (3 colis)' : 'Consigne ouverte de 8 h à 18 h 30'; }
  private use() { const g = this.g, J = g.jobs, h = g.clock.hour; if (J.on === 'livreur') { J.stop(); return; } if (J.on || J.fait('livreur') || h < 8 || h >= 18.5) return; J.on = 'livreur'; this.start(); }
  private start() {
    const g = this.g; this.clear(); mix(mix(Object.keys(RUES)).sort((a, b) => +this.inside(b) - +this.inside(a)).filter((id, k) => k < 2 || !this.inside(id) || k > 5).slice(0, 3)).forEach((id, k) => { const [n, hint] = RUES[id], h = g.homes.of(id), nom = h.o.name.replace(/^Chez /, ''), adr = `${n}, rue des Tilleuls (${hint})`, p = this.at.clone().addScaledVector(this.f, 0.08).add(V(0.73 - k * 0.52, 0.72, 0)), i = g.things.item('colis-' + g.clock.day + k, '', { label: `le colis pour ${nom}`, mass: 2.2 }, p.x, p.y, p.z, Math.PI, { obj: colis(g.assets, nom, adr, k) }); g.prise(i); this.list.push({ i, home: id, nom, adr, etat: 'dehors', casse: false, v: 0 }); }); g.sound.door(true); g.hud.toast('Trois colis à livrer. Charge-les à l’arrière de la fourgonnette, garée tout près.');
  }
  private clear() { for (const c of this.list) { if (this.g.player.held === c.i) this.g.player.drop(); if (this.g.things.items.includes(c.i)) this.g.things.remove(c.i); } this.list = []; }
  stop() { const l = this.list.filter((c) => c.etat === 'livre').length, k = this.list.filter((c) => c.casse).length, b = this.home; this.clear(); return `${l} colis livré${l > 1 ? 's' : ''}${k ? `, dont ${k} abîmé${k > 1 ? 's' : ''}` : ''}${b ? ', fourgonnette ramenée' : ''}.`; }

  // ---------- Fourgonnette ----------
  private trunkLabel() { if (this.g.jobs.on !== 'livreur' || this.g.cars.mine) return null; const h = this.held(); if (h) return 'Charger ' + h.i.kind.label; if (this.g.player.held || !this.g.player.free) return null; const c = this.next; return c ? 'Prendre ' + c.i.kind.label : null; }
  /** Le colis dont l'adresse est la plus proche. */
  private get next() { const p = this.van.pos; return this.list.filter((c) => c.etat === 'charge').sort((a, b) => this.g.homes.of(a.home).gate.c.distanceTo(p) - this.g.homes.of(b.home).gate.c.distanceTo(p))[0] ?? null; }
  private load() {
    const g = this.g, h = this.held(); g.sound.door(!h); if (h) { g.player.drop(); h.etat = 'charge'; h.i.obj.visible = false; h.i.place(V(this.van.pos.x, -3, this.van.pos.z), new THREE.Quaternion()); h.i.body.setEnabled(false); const n = this.list.filter((c) => c.etat === 'dehors').length; g.hud.toast(n ? `Chargé. Encore ${n}.` : `Tout est chargé. En route : ${this.next!.nom}, ${this.next!.adr}.`); return; }
    const c = this.next; if (!c) return; c.etat = 'dehors'; c.i.obj.visible = true; c.i.body.setEnabled(true); c.i.place(this.trunk.clone().setY(this.trunk.y - 0.1), new THREE.Quaternion()); g.player.take(c.i);
  }
  /** F : lire l'étiquette. */
  read(i: Item) { const c = this.list.find((k) => k.i === i); if (!c) return false; this.g.hud.toast(`${c.nom}, ${c.adr}.`); return true; }

  // ---------- À la porte ----------
  private inside(id: string) { return this.g.npcs.list.some((k) => k.p.home === id && k.life?.inside && !k.life.asleep); }
  /** Personne n'est venu ouvrir. */
  private get absent() { return this.ring.t > (this.ring.here ? 28 : 1.2); }
  private doorLabel(id: string) { const c = this.held(); if (!c || c.etat === 'livre') return null; if (this.ring.home === id) return this.absent ? 'Laisser le colis devant la porte' : null; return 'Sonner pour livrer'; }
  private door(id: string, pos: THREE.Vector3, n: THREE.Vector3) {
    const g = this.g, c = this.held(); if (!c) return; if (this.ring.home === id) { if (!this.absent) return; g.player.drop(); c.i.place(pos.clone().addScaledVector(n, 0.55).setY((g.physics.groundY(pos.x + n.x * 0.55, pos.z + n.z * 0.55, pos.y) ?? 0) + 0.02), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(n.x, n.z))); this.done(c, 5, 'Colis laissé devant la porte.'); return; }
    g.sound.bell(); if (c.home !== id) { g.hud.toast('Ce n’est pas la bonne adresse. Relis l’étiquette (F).'); return; } this.ring = { home: id, t: 0, here: this.inside(id) };
  }
  /** Le colis tenu devant cette maison, s'il est pour elle. */
  pour(id: string) { const c = this.held(); return c && c.home === id && c.etat !== 'livre' ? c.i : null; }
  waiting(i: Item) { return this.list.some((c) => c.i === i && c.etat !== 'livre'); }
  /** Remis en main propre. */
  give(n: Npc) { const c = this.held(); if (!c || c.home !== n.p.home) return false; this.g.player.drop(); this.g.things.remove(c.i); n.say(c.casse ? 'Oh… le carton est tout abîmé. Bon, merci quand même.' : n.mem.talks ? 'Mon colis, super ! Merci beaucoup.' : 'C’est pour moi ? Merci !'); n.greet = 4; n.gestT = 1.5; n.feel(c.casse ? -3 : 6); this.done(c, 8, `Colis remis à ${n.p.name}.`); return true; }
  label2(n: Npc) { const c = this.held(); return c && c.home === n.p.home ? `Donner le colis à ${n.p.name}` : null; }
  private done(c: Colis, v: number, t: string) { c.etat = 'livre'; c.v = c.casse ? 3 : v; this.ring = { home: '', t: 0, here: false }; const k = this.next, n = this.list.filter((x) => x.etat !== 'livre').length; this.g.hud.toast(`${t} ${k ? `Prochain arrêt : ${k.nom}, ${k.adr}.` : n ? 'Il reste un colis à charger.' : 'Tournée finie ! Ramène la fourgonnette à la consigne pour être payé.'}`); }

  update(dt: number) {
    if (this.g.jobs.on !== 'livreur') { this.trunk.set(0, -50, 0); return; } const v = this.van; this.trunk.copy(v.at(0, 0.95, -v.l / 2 - 0.12)); const r = this.ring; if (r.home) { const was = r.t; r.t += dt; if (was < 0.8 && r.t >= 0.8) { if (r.here) this.g.homes.of(r.home).knock(); else this.g.hud.toast('Personne ne répond. Tu peux laisser le colis devant la porte.'); } const h = this.points.find((q) => q.id === r.home)!; if (h.pos.distanceTo(this.g.player.pos) > 7) r.home = ''; }
    for (const c of this.list) if (c.etat === 'dehors' && !c.i.held && !c.casse) { const s = c.i.speed, was = (c.i.obj.userData.v as number) ?? 0; c.i.obj.userData.v = s; if (was - s > 4 && was > 4.4) { c.casse = true; this.g.sound.smash(); this.g.hud.toast('Aïe… quelque chose s’est cassé dans le colis.'); } }
  }
}
