// Les missions du jour : trois défis tirés au sort chaque matin, payés tout de suite, plus une prime si les trois sont faits.
import * as THREE from 'three';
import { eur } from '../data/articles';
import type { Game } from '../game';

export type Defi = { k: string; n: number; fait: boolean; /** Lieu (portefeuille, course). */ ou?: string };
export type Missions = { jour: number; liste: Defi[]; vus: string[] };
const LIEUX: Record<string, [string, number, number]> = { maison: ['de chez toi', 7.2, 20.6], ecole: ['de l’école', 127.6, 26], boulangerie: ['de la boulangerie', 96.5, 34.8], consigne: ['de la consigne à colis', 94, 31.4], parc: ['du parc', 4.5, 32.2], aeroport: ['de la navette', 12.6, 20.7] };
const TYPES: Record<string, { but: number; prix: number; nom: (d: Defi) => string }> = {
  portefeuille: { but: 1, prix: 25, nom: (d) => `Retrouve un portefeuille perdu près ${LIEUX[d.ou!][0]}` },
  course: { but: 1, prix: 25, nom: (d) => `Course contre la montre jusqu’à côté ${LIEUX[d.ou!][0]}` },
  parler: { but: 3, prix: 15, nom: () => 'Parle à 3 personnes différentes' },
  voisin: { but: 1, prix: 20, nom: () => 'Rends visite à un voisin du 2e étage des immeubles' },
  photo: { but: 1, prix: 10, nom: () => 'Prends une photo avec ton téléphone' },
  travail: { but: 1, prix: 20, nom: () => 'Fais un service (boulangerie, caisse ou livraison)' },
  conduire: { but: 300, prix: 15, nom: () => 'Roule 300 mètres en voiture' },
  achat: { but: 1, prix: 10, nom: () => 'Achète quelque chose dans un commerce' },
};
const PRIME = 30, VOISINS = ['jeanne', 'david', 'aicha', 'louis'];

export class Defis {
  data: Missions = { jour: 0, liste: [], vus: [] };
  private puce = document.createElement('button'); private panneau = document.createElement('div'); private chrono = 0; private dernier = new THREE.Vector3(); private objet: THREE.Mesh;
  constructor(private g: Game) {
    this.puce.className = 'puce-defis'; this.panneau.className = 'defis'; this.panneau.hidden = true; g.hud.root.append(this.puce, this.panneau);
    this.puce.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.bascule(); });
    this.objet = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.24), new THREE.MeshBasicMaterial({ color: '#ffc433', toneMapped: false })); this.objet.visible = false; g.view.scene.add(this.objet);
  }
  private nouveau() {
    const j = this.g.clock.day; let s = j * 7919 + 13; const de = (n: number) => (s = (s * 48271) % 2147483647) % n;
    const tire = <T,>(a: T[]) => a.splice(de(a.length), 1)[0], lieux = Object.keys(LIEUX), autres = ['parler', 'voisin', 'photo', 'travail', 'conduire', 'achat'];
    const L = [tire(['portefeuille', 'course']), tire(autres), tire(autres)];
    this.data = { jour: j, vus: [], liste: L.map((k) => ({ k, n: 0, fait: false, ...(k === 'portefeuille' || k === 'course' ? { ou: lieux[de(lieux.length)] } : {}) })) }; this.chrono = 0;
  }
  private defi(k: string) { return this.data.liste.find((d) => d.k === k && !d.fait); }
  /** Quelque chose vient d'arriver dans le jeu. */
  note(k: string, x = 1) { const d = this.defi(k); if (!d) return; d.n += x; if (d.n >= TYPES[k].but) this.reussi(d); }
  /** Tu as parlé à quelqu'un. */
  parle(id: string) { if (VOISINS.includes(id)) this.note('voisin'); if (!this.data.vus.includes(id)) { this.data.vus.push(id); this.note('parler'); } }
  private reussi(d: Defi) {
    d.fait = true; const g = this.g, e = TYPES[d.k].prix, tout = this.data.liste.every((x) => x.fait);
    g.shops.pay(-(e + (tout ? PRIME : 0)), 'Mission du jour'); g.hud.toast(tout ? `Les 3 missions sont faites ! +${eur(e + PRIME)} avec la prime.` : `Mission réussie : +${eur(e)}.`); g.needs.add('plaisir', tout ? 40 : 15); this.cle = ''; g.save();
  }
  bascule() { this.panneau.hidden = !this.panneau.hidden; this.cle = ''; }
  private cle = '';
  private dessine() {
    const P = this.panneau; P.replaceChildren(); const el = (t: string, txt: string, c = '') => { const e = document.createElement(t); e.textContent = txt; e.className = c; P.append(e); return e; };
    el('b', 'Missions du jour');
    for (const d of this.data.liste) {
      const T = TYPES[d.k]; el('p', `${d.fait ? '✅' : '⬜'} ${T.nom(d)}${T.but > 1 && !d.fait ? ` (${Math.floor(d.n)}/${T.but})` : ''} · ${eur(T.prix)}`, d.fait ? 'fait' : '');
      if (d.fait || (d.k !== 'course' && d.k !== 'portefeuille') || this.g.loin) continue;
      const [, x, z] = LIEUX[d.ou!], nom = d.k === 'course' ? 'Arrivée' : 'Zone de recherche';
      el('button', d.k === 'course' ? 'Partir !' : 'Y aller').addEventListener('click', () => { this.g.carte.vers({ x, z, nom }); P.hidden = true; if (d.k === 'course') this.depart(x, z); });
    }
    el('small', `Prime si les 3 sont faites : ${eur(PRIME)}. Nouvelles missions demain.`); el('button', 'Fermer', 'ferme').addEventListener('click', () => (P.hidden = true));
  }
  private depart(x: number, z: number) { const p = this.g.player.pos, d = Math.hypot(x - p.x, z - p.z); if (d < 25) { this.g.hud.toast('Trop près : éloigne-toi d’au moins 25 mètres pour partir.'); return; } this.chrono = Math.round(d / 3.4 + 6); this.dernier.copy(p); this.g.hud.toast(`C’est parti : ${this.chrono} secondes, à pied !`); }

  update(dt: number) {
    const g = this.g, p = g.player; if (this.data.jour !== g.clock.day) this.nouveau();
    const o = this.defi('portefeuille'), ville = !g.loin; this.objet.visible = !!o && ville;
    if (o && ville) { const [, x, z] = LIEUX[o.ou!], j = this.data.jour, ox = x + ((j * 37) % 5) - 2, oz = z + ((j * 53) % 3) - 1, y = g.physics.groundY(ox, oz, 1.2) ?? -0.15; this.objet.position.set(ox, y + 0.35 + Math.sin(performance.now() / 300) * 0.06, oz); this.objet.rotation.y += dt * 1.6; if (g.mode === 'play' && !p.ride && Math.hypot(p.pos.x - ox, p.pos.z - oz) < 1.3) this.note('portefeuille'); }
    if (g.mode !== 'play') return;
    if (g.cars.mine) this.note('conduire', Math.abs(g.cars.mine.v) * dt);
    const c = this.defi('course');
    if (this.chrono > 0) { this.chrono -= dt; const saut = p.pos.distanceTo(this.dernier) > 8; this.dernier.copy(p.pos); const [, x, z] = LIEUX[c?.ou ?? 'maison'];
      if (!c || p.ride || saut || g.loin) { this.chrono = 0; g.hud.toast('Course annulée : à pied seulement.'); } else if (Math.hypot(p.pos.x - x, p.pos.z - z) < 4) { this.chrono = 0; this.note('course'); } else if (this.chrono <= 0) g.hud.toast('Trop tard ! Recommence depuis les missions.'); }
    const faits = this.data.liste.filter((d) => d.fait).length, t = this.chrono > 0 ? `⏱ ${Math.ceil(this.chrono)} s` : `🎯 Missions ${faits}/3`; if (this.puce.textContent !== t) this.puce.textContent = t;
    const cle = this.data.liste.map((d) => `${d.fait}${Math.floor(d.n / (d.k === 'conduire' ? 25 : 1))}`).join(); if (!this.panneau.hidden && cle !== this.cle) { this.cle = cle; this.dessine(); }
  }
  load(d?: Missions) { if (d?.liste) this.data = d; }
}
