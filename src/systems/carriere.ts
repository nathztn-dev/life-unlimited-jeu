// Le métier choisi à la Maison de l'emploi : expérience, niveaux, gains, et tout ce qui avance même quand on fait autre chose.
import type { Game } from '../game';
import { eur } from '../data/articles';
import { FICHES5, SEUILS, type Metier5 } from '../data/metiers';
import { Affaires, type Affaire, type Offre } from '../ordi/affaires';
import { teinte } from './telephone';

export type DonneesCarriere = { m: Metier5 | null; xp: Partial<Record<Metier5, number>>; gains: Partial<Record<Metier5, number>>; affaires: Affaire[]; offres: Offre[]; /** Démarches faites sur place. */ demarches: string[]; graine: number; jour: number; jourEntretien: number; lecons: string[]; record: number; /** Le site à soi. */ perso?: { html: string; css: string; js: string }; /** Suivi des métiers sur place. */ suivi: Record<string, number> };
const VIDE = (): DonneesCarriere => ({ m: null, xp: {}, gains: {}, affaires: [], offres: [], demarches: [], graine: Math.floor(Math.random() * 9e5) + 100, jour: 0, jourEntretien: 0, lecons: [], record: 0, suivi: {} });

export class Carriere {
  data = VIDE(); readonly affaires: Affaires; private m = -1;
  constructor(readonly g: Game) {
    this.affaires = new Affaires(this);
    // On peut aussi pousser la porte des commerces : une petite annonce est affichée à gauche de l'entrée.
    const S = g.town.places.spots; for (const [id, qui, oui] of [['boulangerie', 'linh', 'Un %s pour la boulangerie ? J’y pense depuis des mois. Je t’envoie les détails ce soir.'], ['restaurant', 'elise', 'Un %s ? Les gens me demandent toujours la carte au téléphone… Allez, écris-moi.'], ['mode', 'nora', 'Un %s, oui, mais joli. Je t’envoie ce que je veux.'], ['superette', 'omar', 'Un %s pour la supérette ? Pourquoi pas. Regarde tes annonces.']] as const)
      g.things.add({ id: 'demarche-' + id, pos: S['annonce-' + id], reach: 2.6, sight: false, label: () => { const m = this.data.m; return g.player.free && (m === 'web' || m === 'video') && !this.data.demarches.includes(id + m) ? (m === 'web' ? 'Proposer de faire leur site' : 'Proposer de faire leur vidéo') : null; }, use: () => {
        const m = this.data.m as 'web' | 'video', o = this.affaires.voisin(id, m), n = g.npcs.get(qui); if (!o || !n) return; const t = oui.replace('%s', m === 'web' ? 'site' : 'film').replace('Un film', 'Une vidéo');
        if (!n.hidden && n.pos.distanceTo(g.player.pos) < 14) { g.hud.bubble(n, t); n.char.visage.parle = 2; } else g.tel.recoit(n.p.name, t); // parti déjeuner : la réponse arrive au téléphone
        g.needs.add('social', 6); setTimeout(() => g.hud.toast(`Nouvelle annonce sur ton ordinateur : ${o.f.nom}, ${o.budget} €.`), 1600); g.save();
      } });
  }
  load(d?: DonneesCarriere) { if (d) this.data = { ...VIDE(), ...d }; }
  xp(m: Metier5) { return this.data.xp[m] ?? 0; }
  /** Niveau de 0 à 4. */
  niveau(m: Metier5) { const x = this.xp(m); let n = 0; while (n < SEUILS.length - 1 && x >= SEUILS[n + 1]) n++; return n; }
  titre(m: Metier5) { return FICHES5[m].niveaux[this.niveau(m)]; }
  /** Avancée vers le niveau suivant, de 0 à 1. */
  avance(m: Metier5) { const n = this.niveau(m), x = this.xp(m); return n >= SEUILS.length - 1 ? 1 : (x - SEUILS[n]) / (SEUILS[n + 1] - SEUILS[n]); }

  choisit(m: Metier5) {
    const neuf = this.data.xp[m] === undefined; if (this.data.m === m) return; this.data.m = m; this.data.xp[m] ??= 0; const F = FICHES5[m]; if (m === 'web' || m === 'video') this.data.jour = 0; this.g.hud.toast(neuf ? `Te voilà ${F.nom.toLowerCase()}, niveau « ${F.niveaux[0]} ».` : `Tu reprends ton métier : ${F.nom.toLowerCase()}, « ${this.titre(m)} ».`);
    this.g.tel.recoit('Maison de l’emploi', `C’est noté : ${F.nom.toLowerCase()}. ${F.debut}`, F.gps); this.g.sound.bell(); this.g.save();
  }
  /** Un travail payé : l'argent, l'expérience, et peut-être un niveau de plus. */
  gagne(m: Metier5, e: number, xp: number, mot: string) {
    const g = this.g, n = this.niveau(m); if (e > 0) g.shops.pay(-e, mot); this.data.gains[m] = Math.round(((this.data.gains[m] ?? 0) + e) * 100) / 100; this.data.xp[m] = this.xp(m) + xp; if (xp > 0) g.defis.note('travail'); const k = this.niveau(m);
    if (e > 0) this.notif('Banque', `+${eur(e)} · ${mot}`); if (k > n) { const F = FICHES5[m]; g.sound.bell(); setTimeout(() => { this.notif(F.nom, `Niveau supérieur : ${F.niveaux[k]} !`); g.hud.toast(`${F.icone} Niveau supérieur : ${F.niveaux[k]} !`); }, 900); g.needs.add('plaisir', 30); } g.save();
  }
  /** Prévient le joueur : sur l'écran de l'ordinateur s'il est ouvert, sinon en haut de l'écran. */
  notif(de: string, txt: string) { const g = this.g; if (g.ordi?.ouvert) g.ordi.notif(de, txt); else if (g.mode === 'play' || g.mode === 'carte') g.hud.notif(de, txt, teinte(de)); g.sound.tone(1318, 0.09, 0.035, 'sine'); g.sound.tone(1660, 0.14, 0.03, 'sine', 1660, 0.09); }
  update() {
    const g = this.g, m = Math.floor(g.clock.minutes); if (m === this.m) return; this.m = m; this.affaires.minute();
    if (!this.data.m && !g.loin && g.clock.hour > 8 && g.clock.hour < 20 && g.tel.une('emploi', true)) g.tel.recoit('Maison de l’emploi', 'Bonjour ! Cinq métiers t’attendent chez nous : développeur, monteur vidéo, médecin, cuisinier, artisan. Passe quand tu veux, on est rue des Tilleuls, à côté du parc.', 'emploi');
  }
}
