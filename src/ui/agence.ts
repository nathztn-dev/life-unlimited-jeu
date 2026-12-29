// La Maison de l'emploi : cinq grandes cartes, un appui choisit. On peut changer quand on veut, l'expérience reste.
import type { Game } from '../game';
import { FICHES5, type Metier5 } from '../data/metiers';
import { h, type Ecran } from './dom';

/** Ce qu'on gagne au début (voir affaires, docteur, cuistot, artisan). */
const SALAIRE: Record<Metier5, string> = { web: 'dès 60 € le site', video: 'dès 60 € la vidéo', medecin: '18 à 40 € le patient', cuisinier: '5 € et plus le plat', artisan: '≈ 30 € la réparation' };

export class Agence implements Ecran {
  private el: HTMLElement | null = null; private m: Metier5 = 'web'; readonly opaque = true;
  constructor(private g: Game) {}
  ouvre(m?: Metier5) { const g = this.g; if (this.el || g.mode !== 'play') return; this.m = m ?? g.carriere.data.m ?? 'web'; this.el = h('div.agence', { tabIndex: -1 }); this.el.dataset.ecran = '1'; this.el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') this.ferme(); }); document.body.append(this.el); this.dessine(); g.montre(this); this.el.focus({ preventScroll: true }); g.sound.pick(); }
  ferme() { if (!this.el) return; this.el.remove(); this.el = null; this.g.montre(null); }
  private dessine() {
    const C = this.g.carriere;
    this.el!.replaceChildren(h('header', {}, h('h2', {}, 'Choisis ton métier'), h('button.fermer', { onclick: () => this.ferme() }, 'Fermer')),
      h('div.g-cartes', {}, ...(Object.keys(FICHES5) as Metier5[]).map((k) => { const f = FICHES5[k], mien = C.data.m === k; return h('button' + (mien ? '.mien' : k === this.m ? '.sel' : ''), { style: `--c:${f.couleur}`, onclick: () => this.prend(k) }, h('i', {}, f.icone), h('b', {}, f.nom), h('strong', {}, SALAIRE[k]), h('small', {}, mien ? 'Ton métier · GPS' : f.lieu)); })),
      h('div.g-petits', {}, h('span', {}, 'Petit boulot :'), ...([['Boulanger', 'boulangerie', 96.5, 34.8], ['Caissier', 'superette', 98, 34.8], ['Livreur', 'consigne', 94, 31.4]] as [string, string, number, number][]).map(([t, id, x, z]) => h('button', { onclick: () => { this.ferme(); this.g.carte.vers({ x, z, nom: t, id }); } }, t))));
  }
  /** Un appui : le métier est choisi et le GPS y mène. */
  private prend(m: Metier5) {
    const g = this.g, C = g.carriere, F = FICHES5[m]; if (C.data.m !== m) C.choisit(m); this.ferme();
    const r = F.gps === 'emploi' ? null : g.carte.reperes().find((x) => x.id === F.gps); if (r) g.carte.vers({ x: r.x, z: r.z, nom: F.nom, id: r.id }); g.hud.toast(F.debut);
  }
}
