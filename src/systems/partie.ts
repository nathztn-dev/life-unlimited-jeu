/** Jouer à plusieurs (4 au plus) : on se voit dans le même monde, et le cache-cache.
 *  Celui qui a créé la partie (l'hôte) tient le compte des manches ; les autres suivent ce qu'il annonce.
 *  Pendant qu'on est à plusieurs, la partie solo est mise de côté : rien n'est enregistré, et « Quitter » la retrouve telle quelle. */
import * as THREE from 'three';
import type { Game } from '../game';
import { Autre, type Place } from '../entities/autre';
import type { Look } from '../entities/character';
import type { Interactable } from '../world/things';
import { Reseau, type Message, type Refus } from './reseau';
import { Salon } from '../ui/salon';
import { NEEDS } from './needs';

export type Carte = 'ville' | 'ile' | 'mont' | 'jungle';
export const CARTES: Record<Carte, string> = { ville: 'La ville', ile: 'L’île', mont: 'La montagne', jungle: 'La jungle' };
export type Phase = 'salon' | 'depart' | 'cache' | 'cherche' | 'fin';
export type Etat = { phase: Phase; carte: Carte; chercheur: number; /** Secondes restantes. */ reste: number; joueurs: number[]; trouves: number[]; scores: Record<string, number>; manche: number };
export const MOTS = ['Par ici !', 'Attends-moi !', 'Bien joué !', 'Trop fort !'];
/** Durées en secondes. */ export const DUREES = { depart: 45, cache: 60, cherche: 180, fin: 15 };

export class Partie {
  readonly net = new Reseau(); readonly ui: Salon;
  /** On a rejoint une partie (même si la liaison est tombée) : la sauvegarde solo ne bouge plus. */ on = false;
  E: Etat = { phase: 'salon', carte: 'ville', chercheur: 0, reste: 0, joueurs: [], trouves: [], scores: {}, manche: 0 };
  readonly autres = new Map<number, Autre>();
  private fin = 0; private prets = new Set<number>(); private envoi = 0; private dernier = ''; private dernierT = 0; private etatT = 0; private tenue = ''; private noms: HTMLDivElement; private gele = false;
  private attrape: Interactable;
  private pseudo = ''; private reprise = false;

  constructor(private g: Game) {
    this.noms = document.createElement('div'); this.noms.className = 'joueurs'; document.querySelector('canvas#game')!.after(this.noms);
    this.ui = new Salon(g, this);
    this.net.recoit = (m) => this.recoit(m); this.net.coupe = () => this.perdu();
    this.attrape = { id: 'attraper', pos: new THREE.Vector3(), label: () => (this.proie ? (this.proie.place?.b ? 'Fouiller le buisson' : 'Attraper') : null), use: () => { if (this.proie) this.prend(this.proie.id); } };
  }

  // ---------- Ce que le jeu demande ----------
  /** Une manche est en cours (pour ceux qui la jouent) : pas de vol, de voiture ni de voyage. */
  get enManche() { return this.on && this.E.phase !== 'salon' && this.E.phase !== 'fin' && this.E.joueurs.includes(this.net.id); }
  get chercheur() { return this.enManche && this.E.chercheur === this.net.id; }
  get cherche() { return this.chercheur && this.E.phase === 'cherche'; }
  get peutSeCacher() { return !this.enManche || (!this.chercheur && !this.E.trouves.includes(this.net.id) && this.E.phase !== 'depart'); }
  /** Secondes restantes dans la phase en cours. */ get reste() { return Math.max(0, Math.ceil((this.fin - performance.now()) / 1000)); }
  nom(id: number) { return this.net.joueurs.get(id) ?? 'Joueur'; }

  private proie: Autre | null = null;
  /** Le bouton à proposer : pour le chercheur, attraper quelqu'un juste devant ; pendant une manche, pas de véhicule. */
  bouton(vise: Interactable | null) {
    this.proie = null; if (!this.enManche) return vise;
    if (this.cherche) {
      const P = this.g.player.pos;
      for (const a of this.autres.values()) { const q = a.place?.b ? a.place : null, pos = q ? new THREE.Vector3().fromArray(q.p) : a.pos; if (!pos || !this.E.joueurs.includes(a.id) || this.E.trouves.includes(a.id) || a.place!.z !== this.ici()) continue; if (Math.hypot(pos.x - P.x, pos.z - P.z) < 1.8 && Math.abs(pos.y - P.y) < 1.5) { this.proie = a; this.attrape.pos.copy(pos).setY(pos.y + 1); return this.attrape; } }
    }
    return vise && /^(voiture-|engin-|braque-|arret-)/.test(vise.id) ? null : vise;
  }

  /** Le chercheur fouille une cachette. */
  fouille(cachette: string) {
    if (!this.cherche) return; this.g.cachettes.secoue(cachette); this.net.envoie({ t: 'fouille', c: cachette }); this.g.sound.whoosh();
    const dedans = [...this.autres.values()].filter((a) => a.place?.c === cachette && this.E.joueurs.includes(a.id) && !this.E.trouves.includes(a.id));
    if (!dedans.length) this.g.hud.toast('Personne ici.'); for (const a of dedans) this.prend(a.id);
  }
  private prend(qui: number) { if (this.E.trouves.includes(qui)) return; this.g.hud.toast(`Trouvé : ${this.nom(qui)} !`); this.net.envoie({ t: 'pris', qui }); if (this.net.suisHote) this.trouve(qui); }

  // ---------- Entrer, sortir ----------
  /** Entre dans une partie, ou la crée. Renvoie la raison du refus, ou null. */
  async rejoins(code: string, pseudo: string, creer: boolean): Promise<Refus | null> {
    try { await this.net.rejoins(code, pseudo, creer); } catch (e) { return e as Refus; }
    this.pseudo = pseudo;
    if (!this.on) { this.g.save(); this.g.noSave = true; this.on = true; this.g.police.annule(); this.g.evenements.arrete(); this.g.hud.but(null); this.g.clock.minutes = Math.floor(this.g.clock.minutes / 1440) * 1440 + 13 * 60; for (const [n] of NEEDS) this.g.needs.set(n, 100); }
    this.E = { phase: 'salon', carte: 'ville', chercheur: 0, reste: 0, joueurs: [], trouves: [], scores: {}, manche: 0 }; this.vide(); for (const [id, n] of this.net.joueurs) if (id !== this.net.id) this.ajoute(id, n);
    this.salue(); this.dernier = ''; return null;
  }
  /** Quitter : on recharge, et l'on retrouve sa partie solo telle qu'elle était. */
  quitte() { this.net.ferme(); location.reload(); }
  /** La liaison est tombée (souvent parce qu'on a changé d'application) : on revient dans la même partie dès qu'on est de retour. */
  private async perdu() {
    this.vide(); this.E.phase = 'salon'; this.applique('salon'); if (this.reprise) return; this.reprise = true;
    const code = this.net.code;
    for (let i = 0; i < 3 && !this.net.ouvert; i++) {
      while (document.hidden) await new Promise((r) => setTimeout(r, 500));
      await new Promise((r) => setTimeout(r, i ? 2500 : 300));
      if (!this.net.ouvert && !(await this.rejoins(code, this.pseudo, false))) this.g.hud.toast('De retour dans la partie.');
    }
    this.reprise = false; if (!this.net.ouvert) { this.g.hud.toast('Connexion perdue avec la partie.'); this.ui.ouvre(); } else this.ui.dessine();
  }
  private vide() { for (const a of this.autres.values()) a.retire(); this.autres.clear(); }
  private ajoute(id: number, nom: string) { let a = this.autres.get(id); if (!a) this.autres.set(id, (a = new Autre(this.g, id, nom, this.noms))); return a; }
  private salue() { const look = this.g.player.char.look; this.tenue = this.g.player.char.tenueKey; this.net.envoie({ t: 'salut', look }); }

  // ---------- Messages ----------
  private recoit(m: Message) {
    const de = m.de ?? 0;
    if (m.t === 'entre') { this.ajoute(m.id as number, m.nom as string); this.salue(); this.dernier = ''; this.g.hud.toast(`${m.nom} a rejoint la partie.`); if (this.net.suisHote) this.annonce(); }
    else if (m.t === 'part') { const a = this.autres.get(m.id as number); if (a) { this.g.hud.toast(`${a.nom} est parti.`); a.retire(); this.autres.delete(m.id as number); } if (this.net.suisHote) this.depart_de(m.id as number); }
    else if (m.t === 'salut') { const L = m.look as Look; if (L && typeof L.avatar === 'string') this.ajoute(de, this.nom(de)).habille(L); }
    else if (m.t === 'p') { const p = m.d as Place; if (p && Array.isArray(p.p) && Array.isArray(p.q)) this.ajoute(de, this.nom(de)).recoit(p); }
    else if (m.t === 'etat' && de === this.net.hote) this.suit(m.E as Etat);
    else if (m.t === 'pret' && this.net.suisHote) this.prets.add(de);
    else if (m.t === 'fouille') this.g.cachettes.secoue(m.c as string);
    else if (m.t === 'pris') { if (this.net.suisHote) this.trouve(m.qui as number); if (m.qui === this.net.id) this.attrape_moi(); }
    else if (m.t === 'mot') { const t = MOTS[m.i as number]; if (t) { if (this.enManche) this.g.hud.toast(`${this.nom(de)} : ${t}`); else this.autres.get(de)?.dit(t); } }
    this.ui.dessine();
  }
  dire(i: number) { this.net.envoie({ t: 'mot', i }); this.g.hud.toast(`Toi : ${MOTS[i]}`); }
  private attrape_moi() { this.g.cachettes.sors(); this.g.hud.toast('Trouvé !'); this.g.sound.whoosh(); }

  // ---------- L'hôte mène la partie ----------
  /** Lance une manche sur la carte choisie. */
  lance(carte: Carte) {
    if (!this.net.suisHote || this.net.joueurs.size < 2 || (this.E.phase !== 'salon' && this.E.phase !== 'fin')) return;
    const joueurs = [...this.net.joueurs.keys()].sort((a, b) => a - b);
    this.prets.clear(); this.passe({ phase: 'depart', carte, joueurs, chercheur: joueurs[this.E.manche % joueurs.length], trouves: [], reste: DUREES.depart });
  }
  choisis(carte: Carte) { if (this.net.suisHote) { this.E.carte = carte; this.annonce(); this.ui.dessine(); } }
  private annonce() { this.E.reste = this.reste; this.net.envoie({ t: 'etat', E: this.E }); }
  private passe(change: Partial<Etat>) { const avant = this.E.phase; Object.assign(this.E, change); this.fin = performance.now() + this.E.reste * 1000; this.net.envoie({ t: 'etat', E: this.E }); if (this.E.phase !== avant) this.applique(this.E.phase); this.ui.dessine(); }
  private trouve(qui: number) {
    if (this.E.phase !== 'cherche' || this.E.trouves.includes(qui) || !this.E.joueurs.includes(qui)) return;
    const s = { ...this.E.scores }; s[this.E.chercheur] = (s[this.E.chercheur] ?? 0) + 1; this.passe({ trouves: [...this.E.trouves, qui], scores: s, reste: this.reste });
  }
  private depart_de(id: number) {
    if (this.E.phase === 'salon') return this.annonce();
    const joueurs = this.E.joueurs.filter((j) => j !== id);
    if (id === this.E.chercheur || joueurs.length < 2) this.passe({ phase: 'salon', joueurs: [], reste: 0 }); else this.passe({ joueurs, reste: this.reste });
  }
  private mene() {
    const E = this.E, fini = this.reste <= 0, caches = E.joueurs.filter((j) => j !== E.chercheur);
    if (E.phase === 'depart' && (fini || E.joueurs.every((j) => this.prets.has(j)))) this.passe({ phase: 'cache', reste: DUREES.cache });
    else if (E.phase === 'cache' && fini) this.passe({ phase: 'cherche', reste: DUREES.cherche });
    else if (E.phase === 'cherche' && (fini || caches.every((j) => E.trouves.includes(j)))) { const s = { ...E.scores }; for (const j of caches) if (!E.trouves.includes(j)) s[j] = (s[j] ?? 0) + 2; this.passe({ phase: 'fin', scores: s, manche: E.manche + 1, reste: DUREES.fin }); }
    else if (E.phase === 'fin' && fini) this.passe({ phase: 'salon', reste: 0 });
  }
  /** Ce que l'hôte annonce. */
  private suit(E: Etat) {
    if (!E || !(E.carte in CARTES)) return; const avant = this.E.phase; this.E = E; this.fin = performance.now() + E.reste * 1000; if (E.phase !== avant) this.applique(E.phase);
  }

  // ---------- Ce que chacun fait à chaque nouvelle étape ----------
  private applique(phase: Phase) {
    const g = this.g, joue = this.E.joueurs.includes(this.net.id);
    if (phase !== 'cache' && this.gele) { this.gele = false; g.player.freeze(false); }
    if (phase === 'depart' && joue) void this.va(this.E.carte, Math.max(0, this.E.joueurs.indexOf(this.net.id)));
    else if (phase === 'cache' && joue) { this.ui.ferme(); if (this.chercheur) { g.cachettes.sors(); g.player.stand(); g.player.freeze(true); this.gele = true; } else g.hud.toast(`Cache-toi ! ${this.nom(this.E.chercheur)} compte.`); }
    else if (phase === 'cherche' && joue) { g.sound.whoosh(); g.hud.toast(this.chercheur ? 'À toi : trouve-les !' : `${this.nom(this.E.chercheur)} te cherche…`); }
    else if (phase === 'fin') { g.cachettes.sors(); if (joue) this.ui.ouvre(); }
    this.ui.dessine();
  }
  /** Tout le monde sur la carte de la manche. */
  private async va(carte: Carte, rang: number) {
    const g = this.g; this.ui.ferme(); g.cachettes.sors(); g.chat.ferme(); g.tel.ferme(); g.ecran?.ferme(); if (g.mode === 'carte') g.fermeCarte(); if (g.mode === 'pause') g.play(); if (g.mode === 'wardrobe') g.closeWardrobe(); if (g.cars.mine) g.cars.leave(true); g.player.envol(false); this.lache();
    const va = async () => { if (carte !== 'ville') await (carte === 'ile' ? g.ile : g.autres[carte]!).prepare(); if (g.vol.on) g.vol.ferme(); g.chez(carte); const p = g.player, s = p.pos.clone(); s.x += (rang - 1.5) * 0.7; p.warp(s, p.facing); };
    for (let k = 0; k < 50 && (g.mode as string) === 'sleep'; k++) await new Promise((r) => setTimeout(r, 200));
    await g.passe(`Cache-cache : ${CARTES[carte].toLowerCase()}…`, va);
    this.net.envoie({ t: 'pret' }); if (this.net.suisHote) this.prets.add(this.net.id);
  }

  /** Une manche commence : on pose tout ce qu'on était en train de faire. */
  private lache() {
    const g = this.g, p = g.player; g.agenda.close(); g.ile.peche?.quitte(); g.house.bath.stop(false);
    if (g.focus) { g.focus = null; p.view = null; p.gestures = null; p.char.reach.l = p.char.reach.r = null; p.char.armsOnly(false); g.hud.dial(''); g.hud.sub(null); }
  }

  // ---------- Chaque image ----------
  private ici() { const g = this.g; return g.vol.on ? 'aero' : g.ile.on ? 'ile' : g.autres.mont?.on ? 'mont' : g.autres.jungle?.on ? 'jungle' : 'ville'; }
  update(dt: number) {
    if (!this.on) return; const g = this.g;
    if (this.net.suisHote) { this.mene(); if (this.E.phase !== 'salon' && (this.etatT += dt) > 3) { this.etatT = 0; this.annonce(); } }
    // Ma place, quelques fois par seconde, seulement quand elle change
    if (this.net.ouvert && (this.envoi += dt) >= 0.125) {
      this.envoi = 0; const p = g.player, r = p.char.root, n = (v: number) => Math.round(v * 100) / 100, c = g.cachettes.occupee, b = g.cachettes.portee;
      const d: Place = { z: this.ici(), p: [n(r.position.x), n(r.position.y), n(r.position.z)], q: [n(r.quaternion.x), n(r.quaternion.y), n(r.quaternion.z), n(r.quaternion.w)], a: p.char.playing, v: n(p.speed), c, b, n: p.nage };
      const s = JSON.stringify(d), t = performance.now(); if (s !== this.dernier || t - this.dernierT > 2000) { this.dernier = s; this.dernierT = t; this.net.envoie({ t: 'p', d }); }
      if (p.char.tenueKey !== this.tenue) this.salue();
    }
    const ici = this.ici(), noms = !this.enManche && !g.cachettes.dedans && g.mode === 'play'; /* en manche, un pseudo à travers les murs donnerait tout */ for (const a of this.autres.values()) a.update(dt, ici, noms);
    this.ui.update();
  }
}
