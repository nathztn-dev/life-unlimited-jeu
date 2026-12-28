// La Maison de l'emploi : on lit les cinq fiches métier et on choisit. On peut changer quand on veut, l'expérience reste.
import type { Game } from '../game';
import { FICHES5, PRETS, SEUILS, type Metier5 } from '../data/metiers';
import { h, type Ecran } from './dom';

export class Agence implements Ecran {
  private el: HTMLElement | null = null; private m: Metier5 = 'web'; readonly opaque = true;
  constructor(private g: Game) {}
  ouvre(m?: Metier5) { const g = this.g; if (this.el || g.mode !== 'play') return; this.m = m ?? g.carriere.data.m ?? 'web'; this.el = h('div.agence', { tabIndex: -1 }); this.el.dataset.ecran = '1'; this.el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') this.ferme(); }); document.body.append(this.el); this.dessine(); g.montre(this); this.el.focus({ preventScroll: true }); g.sound.pick(); }
  ferme() { if (!this.el) return; this.el.remove(); this.el = null; this.g.montre(null); }
  private dessine() {
    const C = this.g.carriere, m = this.m, F = FICHES5[m], n = C.niveau(m), mien = C.data.m === m, connu = C.data.xp[m] !== undefined;
    const prend = h<HTMLButtonElement>('button.prendre', { disabled: mien || !PRETS.includes(m), onclick: () => { C.choisit(m); this.ferme(); } }, mien ? 'C’est ton métier' : !PRETS.includes(m) ? 'Bientôt' : connu ? 'Reprendre ce métier' : 'Choisir ce métier');
    this.el!.replaceChildren(h('header', {}, h('h2', {}, 'Maison de l’emploi'), h('p', {}, C.data.m ? `Ton métier : ${FICHES5[C.data.m].nom.toLowerCase()}. Tu peux en changer, ton expérience est gardée.` : 'Cinq métiers, un seul à la fois. Rien n’est définitif : tu pourras changer.'), h('button.fermer', { onclick: () => this.ferme() }, 'Fermer')),
      h('div.g-corps', {}, h('div.g-liste', {}, ...(Object.keys(FICHES5) as Metier5[]).map((k) => { const f = FICHES5[k]; return h('button' + (k === m ? '.sel' : ''), { style: `--c:${f.couleur}`, onclick: () => { this.m = k; this.g.sound.click(); this.dessine(); } }, h('i', {}, f.icone), h('div', {}, h('b', {}, f.nom), h('span', {}, C.data.xp[k] !== undefined ? C.titre(k) : f.lieu))); })),
        h('div.g-fiche', { style: `--c:${F.couleur}` }, h('div.g-titre', {}, h('h2', {}, `${F.icone} ${F.nom}`), prend), h('p', {}, F.resume), h('h3', {}, 'Une journée'), h('ul', {}, ...F.fait.map((x) => h('li', {}, x))), h('h3', {}, `Où : ${F.lieu.toLowerCase()}`), h('p', {}, F.conseil), h('h3', {}, 'Ta progression'), h('div.g-niveaux', {}, ...F.niveaux.map((x, i) => h('span' + (connu && i <= n ? '.ok' : ''), {}, x))), connu && n < 4 ? h('p', {}, `${C.xp(m)} points sur ${SEUILS[n + 1]} pour le niveau suivant.`) : null,
          h('h3', {}, 'Un petit boulot en attendant ?'), h('div.g-petits', {}, ...([['Boulanger', 'boulangerie', 96.5, 34.8], ['Caissier', 'superette', 98, 34.8], ['Livreur', 'consigne', 94, 31.4]] as [string, string, number, number][]).map(([t, id, x, z]) => h('button', { onclick: () => { this.ferme(); this.g.carte.vers({ x, z, nom: t, id }); } }, `${t} (GPS)`))))));
  }
}
