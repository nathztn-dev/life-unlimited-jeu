// Métier d'artisan : on prend la caisse à outils, un habitant appelle, on va chez lui et on répare pour de vrai (voir banc.ts et chantiers.ts).
import * as THREE from 'three';
import type { Game } from '../game';
import type { Npc } from '../entities/npc';
import { eur } from '../data/articles';
import { h } from '../ui/dom';
import { Banc } from './banc';
import { CHANTIERS, type Chantier } from './chantiers';

const V = THREE.Vector3, hasard = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)], TARIF = [20, 25, 32, 40, 50];
type Appel = { c: Chantier; n: Npc; home: string; lieu: THREE.Vector3; fin: number; salue: boolean };

export class Artisan {
  on = false; appel: Appel | null = null; banc: Banc | null = null; private attente = 0; private pos = new V(0, -100, 0); private caisse = new THREE.Group(); private dernier = ''; private maison = '';
  constructor(private g: Game) {
    const P = g.town.places.spots.outils, A = g.assets, box = (c: string, x: number, y: number, z: number, w: number, e: number, d: number) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, e, d), A.plain(c, 0.45, 0.15, true)); k.position.set(x, y, z); k.castShadow = true; this.caisse.add(k); }; box('#b5302a', 0, -0.2, 0, 0.17, 0.15, 0.36); box('#8f2521', 0, -0.115, 0, 0.15, 0.03, 0.34); box('#22262a', 0, -0.01, 0, 0.022, 0.022, 0.17); for (const s of [-1, 1]) box('#22262a', 0, -0.055, s * 0.08, 0.02, 0.1, 0.014); box('#e8c32f', 0.086, -0.19, 0, 0.003, 0.04, 0.2); this.caisse.visible = false; g.view.scene.add(this.caisse);
    g.things.add({ id: 'caisse-artisan', pos: P, reach: 2, sight: false, label: () => (!g.player.free || g.player.held ? null : this.on ? 'Reposer la caisse à outils' : g.carriere.data.m === 'artisan' ? 'Prendre la caisse à outils' : 'La caisse à outils des artisans'), use: () => (this.on ? this.stop() : this.start()) });
    g.things.add({ id: 'panne', pos: this.pos, reach: 2.1, sight: false, label: () => (this.on && this.appel && !this.banc?.ouvert && g.player.free && this.chez ? (this.banc ? 'Reprendre la réparation' : `Réparer : ${this.appel.c.nom.toLowerCase()}`) : null), use: () => this.repare() });
  }
  get niveau() { return this.g.carriere.niveau('artisan'); }
  private get chez() { return !!this.appel && this.g.homes.of(this.appel.home)?.inside(this.g.player.pos); }
  start() {
    if (this.g.partie.on) { this.g.hud.toast('Pas de travail ni de cours quand on joue à plusieurs.'); return; }
    const g = this.g; if (g.carriere.data.m !== 'artisan') { g.hud.toast('Choisis d’abord le métier d’artisan au comptoir.'); return; } const non = g.besoins.refusTravail; if (non) { g.hud.toast(non); return; } if (g.jobs.on || g.focus || g.docteur.on || g.cuistot.on) { g.hud.toast('Termine d’abord ce que tu fais.'); return; }
    this.on = true; this.attente = 6; g.sound.thud(2); g.hud.toast(g.clock.hour >= 8 && g.clock.hour < 20 ? 'Caisse en main. Un appel ne va pas tarder.' : 'Caisse en main. Les gens appellent entre 8 h et 20 h.');
  }
  stop(mot = true) { if (!this.on) return; this.on = false; this.banc?.libere(); this.banc = null; this.oublie(); this.caisse.visible = false; if (mot) this.g.hud.toast('Tu reposes la caisse à outils.'); this.g.save(); }
  private oublie() { this.appel = null; this.pos.set(0, -100, 0); if (this.g.carte.but?.nom.startsWith('Dépannage')) this.g.carte.vers(null, false); }
  /** Quelqu'un appelle. */
  sonne(id?: string) {
    const g = this.g, n = this.niveau, L = CHANTIERS.filter((c) => (id ? c.id === id : c.niv <= n && c.id !== this.dernier)), neufs = L.filter((c) => c.niv === n), c = neufs.length && Math.random() < 0.5 ? hasard(neufs) : hasard(L), gens = g.npcs.list.filter((k) => k.life && !k.p.jumeau && k.p.home !== this.maison && g.homes.of(k.p.home)?.spots.some((s) => s.kind === c.ou)); if (!gens.length) return;
    const q = hasard(gens), H = g.homes.of(q.p.home), s = H.spots.find((k) => k.kind === c.ou)!, f = new V(Math.sin(s.face), 0, Math.cos(s.face)); this.dernier = c.id; this.maison = q.p.home; this.appel = { c, n: q, home: q.p.home, lieu: s.pos.clone(), fin: g.clock.minutes + 300, salue: false }; this.pos.copy(s.pos).addScaledVector(f, c.ou === 'canape' ? 0 : 0.35); this.pos.y += c.ou === 'wc' ? 0.6 : c.ou === 'canape' ? 0.5 : 0.95;
    const G = H.gate.c; g.tel.recoit(q.p.id, `${hasard(c.appel)} C’est chez moi, je t’ai mis l’adresse. Entre, c’est ouvert.`); g.carte.vers({ x: G.x, z: G.z, nom: `Dépannage chez ${q.p.name}` }, false); g.hud.toast(`${c.icone} ${c.nom} chez ${q.p.name}. Suis le trajet violet.`);
  }
  private repare() {
    const g = this.g, a = this.appel; if (!a || g.mode !== 'play' || !g.player.free) return; const non = g.besoins.refusTravail; if (non) { g.hud.toast(non); return; } if (!this.banc) { this.banc = new Banc(g, `${a.c.icone} ${a.c.nom} · chez ${a.n.p.name}`, a.lieu, a.c.monte, (abandon) => { if (!abandon) this.bilan(); else if (this.banc?.fautes && this.regle) { this.banc.libere(); this.banc = null; this.regle = false; } }); } this.banc.ouvre(); if (g.carriere.xp('artisan') === 0) this.banc.dit('Choisis un outil en bas, puis touche un repère. Réfléchis à l’ordre !');
  }
  private regle = false;
  note() { const b = this.banc!, a = this.appel!, tout = b.T.reste(), R = tout.filter((x) => !x.includes('par terre')), teste = b.T.teste(); if (tout.length > R.length) b.fautes.push({ pts: 8, mot: 'Tu as laissé de l’eau par terre.' }); let n = 100; for (const f of b.fautes) n -= f.pts; if (R.length) n = Math.min(n, 30) - 5 * (R.length - 1); else if (!teste) n -= 12; const t = b.t - (150 + a.c.niv * 45); if (t > 0) n -= Math.min(12, t / 12); return { n: Math.round(Math.max(0, Math.min(100, n))), R, teste }; }
  private bilan() {
    if (this.regle) return; const g = this.g, a = this.appel!, b = this.banc!, { n, R, teste } = this.note(), ok = !R.length, e = Math.round(((ok ? 8 + TARIF[this.niveau] * (0.55 + n / 220) + a.c.niv * 4 : 5) + (n > 92 ? 5 : 0)) * g.besoins.paie * 10) / 10, xp = Math.round(4 + (n / 100) * 14 + a.c.niv * 4); this.regle = true;
    const et = Math.round(n / 20), mot = !ok ? 'Euh… ça ne marche toujours pas. Je vais appeler quelqu’un d’autre.' : b.fautes.some((f) => f.pts >= 30) ? 'C’est réparé, mais tu m’as fait une de ces peurs !' : n > 88 ? 'Impeccable ! Je donne ton numéro à tout l’immeuble.' : n > 65 ? 'Merci, ça marche ! C’est du bon travail.' : 'Bon… ça marche. Mais quel chantier !';
    g.carriere.data.suivi.chantiers = (g.carriere.data.suivi.chantiers ?? 0) + 1; g.carriere.gagne('artisan', e, xp, `Dépannage chez ${a.n.p.name}`); g.needs.add('energie', -5); if (n > 75) g.needs.add('plaisir', 10); a.n.feel(ok ? (n > 65 ? 8 : 3) : -6);
    b.affiche(h('div.k-choix.k-bilan', {}, h('div.k-note', {}, h('b', {}, ok ? 'C’est réparé' : 'Pas réparé'), h('span.etoiles', {}, '★'.repeat(et) + '☆'.repeat(5 - et)), h('em', {}, `+${eur(e)} · +${xp} points`)), h('p', {}, `${a.n.p.name} : « ${mot} »`), ...R.map((x) => h('p.k-moins', {}, '✗ ' + x + '.')), ...(ok && !teste ? [h('p.k-moins', {}, '✗ Tu es parti sans tester.')] : []), ...b.fautes.map((f) => h('p.k-moins', {}, '✗ ' + f.mot)), h('p.k-pourquoi', {}, a.c.lecon), h('div.k-rang', {}, h('span'), h('button.k-ok', { onclick: () => { b.ferme(); this.oublie(); this.attente = 14 + Math.random() * 16; if (!a.n.hidden && this.g.homes.of(a.home)?.inside(a.n.pos)) this.g.hud.bubble(a.n, ok ? 'Merci encore ! Bonne journée.' : 'Bon… au revoir.'); } }, 'Ranger les outils')))); g.save();
  }
  update(dt: number) {
    const g = this.g, c = g.player.char; if (!this.on) return; if (g.loin) { this.stop(false); return; } const vu = !g.player.view && !g.player.eye && !g.player.held && !g.player.ride && !this.banc?.ouvert; this.caisse.visible = vu; if (vu) { const m = c.bones['Bip01_R_Hand']; if (m) { this.caisse.position.setFromMatrixPosition(m.matrixWorld); this.caisse.position.y -= 0.075; this.caisse.rotation.y = c.root.rotation.y; } }
    const a = this.appel; if (!a) { const H = g.clock.hour; if (H >= 8 && H < 20 && g.mode === 'play' && !g.tel.ouvert && (this.attente -= dt) <= 0) this.sonne(); return; } if (this.banc?.ouvert) return;
    if (g.clock.minutes > a.fin) { g.tel.recoit(a.n.p.id, 'Tu n’es pas venu… J’ai trouvé quelqu’un d’autre. Une autre fois.'); a.n.feel(-3); this.banc?.libere(); this.banc = null; this.oublie(); this.attente = 20; return; }
    if (!a.salue && this.chez) { a.salue = true; if (!a.n.hidden && g.homes.of(a.home).inside(a.n.pos)) { a.n.say(hasard(['Ah, te voilà ! C’est par là.', 'Merci d’être venu si vite. Regarde ça…', 'Entre, entre ! C’est là que ça ne va pas.'])); } g.hud.toast(`La panne est ${a.c.ou === 'wc' ? 'aux toilettes' : a.c.ou === 'canape' ? 'au salon, vers le canapé' : 'dans la cuisine'}.`); }
  }
}
