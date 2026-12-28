// Ce que les besoins changent pour de vrai (sous 30 : gêne ; à 0 : crise), et l'aide pour les remonter : toucher une barre.
import * as THREE from 'three';
import { NEEDS, type Need } from './needs';
import type { Game } from '../game';

const MAISON = { x: 6.4, z: 9, nom: 'Chez toi' }, PLACE = { x: 96, z: 48, nom: 'La place du Marché' };
const AIDE: Record<Need, [string, typeof MAISON]> = {
  energie: ['Dors dans ton lit : la barre se remplit d’un coup. T’asseoir ou t’allonger la remonte aussi.', MAISON],
  faim: ['Ouvre ton frigo, puis « Manger » : c’est gratuit.', MAISON],
  vessie: ['Va aux toilettes.', MAISON],
  hygiene: ['Prends une douche.', MAISON],
  social: ['Parle à quelqu’un. Il y a toujours du monde sur la place.', PLACE],
  plaisir: ['Chez toi : regarde la télé assis, mets la musique ou joue du ukulélé.', MAISON],
};

export class Besoins {
  private tic = 0; private repos = 0; /** Accident pas encore réparé : il faut te changer. */ aChanger = false;
  private ombre = document.createElement('div'); private aide = document.createElement('div'); private ferme = 0;
  constructor(private g: Game) {
    this.ombre.className = 'fatigue'; this.aide.className = 'aide-besoin'; this.aide.hidden = true; document.body.append(this.ombre, this.aide);
    document.querySelectorAll<HTMLElement>('.needs .need').forEach((e, i) => e.addEventListener('pointerdown', (k) => { k.stopPropagation(); this.explique(NEEDS[i][0], NEEDS[i][1]); }));
  }
  private v(n: Need) { return this.g.needs.get(n); }
  private explique(n: Need, nom: string) {
    const [texte, ou] = AIDE[n], a = this.aide; a.replaceChildren(); const t = document.createElement('b'), p = document.createElement('p'); t.textContent = `${nom} : ${Math.round(this.v(n))} / 100`; p.textContent = texte;
    const bouton = (mot: string, f: () => void) => { const b = document.createElement('button'); b.textContent = mot; b.addEventListener('click', () => { f(); a.hidden = true; }); return b; };
    a.append(t, p, ...(this.g.loin ? [] : [bouton('Y aller', () => this.g.carte.vers(ou))]), bouton('Fermer', () => {})); a.hidden = false; this.ferme = 9;
  }
  /** Toutes les barres hautes : en pleine forme. */
  get forme() { return NEEDS.every(([n]) => this.v(n) > 70); }
  get vitesse() { return this.v('energie') < 30 || this.v('vessie') < 30 ? 0.65 : this.forme ? 1.1 : 1; }
  get peutCourir() { return this.v('energie') >= 30 && this.v('faim') >= 30 && this.v('vessie') >= 30; }
  get paie() { return this.forme ? 1.2 : (this.v('social') < 30 ? 0.7 : 1) * (this.v('plaisir') < 30 ? 0.8 : 1); }
  /** Pourquoi un commerçant ou un patron ne veut pas de toi (ou null). */
  get refusCommerce() { return this.aChanger ? 'Change-toi d’abord : ton armoire est chez toi.' : this.v('hygiene') <= 0 ? 'Le commerçant refuse de te servir : va te laver.' : null; }
  get refusTravail() { return this.refusCommerce ?? (this.v('plaisir') <= 0 ? 'Tu n’as vraiment pas la tête à travailler. Fais-toi plaisir d’abord.' : null); }

  update(dt: number) {
    const g = this.g, p = g.player, e = this.v('energie');
    this.ombre.style.opacity = g.mode === 'play' && e < 30 ? String(0.25 + 0.45 * (1 - e / 30)) : '0';
    if (!this.aide.hidden && (this.ferme -= dt) <= 0) this.aide.hidden = true;
    if (g.mode === 'wardrobe') this.aChanger = false;
    if (g.mode !== 'play') return;
    if (e < 30 || this.v('faim') < 30 || this.v('vessie') < 30) g.hud.hint(e < 30 ? 'Tu es épuisé : va dormir.' : this.v('faim') < 30 ? 'Tu as trop faim pour courir : ouvre ton frigo.' : 'Vite, des toilettes !');
    if ((this.tic -= dt) > 0) return; this.tic = 0.5; this.repos -= 0.5;
    if (this.v('hygiene') < 30) for (const n of g.npcs.list) if (!n.hidden && n.pos.distanceTo(p.pos) < 1.6) { const d = new THREE.Vector3().subVectors(n.pos, p.pos).setY(0).normalize(); n.dodge(d.x * 0.8, d.z * 0.8); }
    if (this.repos > 0 || g.loin || !['free', 'sit', 'lie'].includes(p.state) || p.ride || p.held || g.chat.ouvert || g.school.phase !== 'libre') return;
    if (this.v('vessie') <= 0) { this.repos = 30; this.aChanger = true; g.needs.set('vessie', 100); g.needs.set('hygiene', 0); g.hud.toast('Trop tard… Prends une douche, puis change-toi.'); }
    else if (e <= 0) { this.repos = 30; p.stand(); void g.passe('Tu t’endors sur place…', () => { g.skip(240, true); g.needs.set('energie', 45); }, 'Tu te réveilles. Quelques heures ont passé.'); }
    else if (this.v('faim') <= 0) { this.repos = 30; p.stand(); void g.passe('Tu fais un malaise…', () => { g.skip(120, true); g.shops.pay(Math.min(20, g.money), 'Soins'); g.needs.set('faim', 40); p.warp(g.house.bed.front.clone(), 0); }, 'Tu te réveilles chez toi. Les soins t’ont coûté jusqu’à 20 €. Mange quelque chose.'); }
  }
}
