// Le couple, avec Léna ou Noah seulement (adultes, comme le personnage joué). Il commence après la rencontre. Mots doux, câlins, bisous. Rien de sexuel, jamais.
import * as THREE from 'three';
import type { Npc } from '../entities/npc';
import type { Game } from '../game';

export type Histoire = { /** Avec qui (id), ou null. */ avec: string | null; /** Jour du début. */ depuis: number };
const QUI = ['lena', 'noah'], pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const SEXUEL = / (sexe|sexuel|sexuelle|coucher? avec (moi|toi)|couche avec|faire l amour|(fait|faisons|fais moi) l amour|baise|(te|me) baiser|niquer?|nue?s?|a poil|deshabille|seins?|nichons?|bite|penis|fesses|strip tease|striptease|porno?|orgasme|sodomi\w*|suce) /;
const ROMPRE = / (je te quitte|c est fini (entre nous|nous deux)|je veux rompre|on (se separe|rompt)|on arrete (nous deux|d etre ensemble)|je romps) /;
const CALIN = / (calin|calins|serre moi|prends moi dans tes bras|dans tes bras|dans mes bras) /, BISOU = / (bisous?|embrasse( moi)?|t embrasser|un baiser) /;
const DEMANDE = / (sors avec moi|sortir avec (moi|toi)|etre (ma|mon) (copine|copain|petite amie|petit ami|meuf|mec)|en couple|tu veux sortir|sortir ensemble|on sort ensemble) /, MARIAGE = / (epouse moi|marie moi|on se marie|m epouser|te marier) /;
const DOUX = / (je t aime|tu me plais|je te kiffe|amoureux|amoureuse|tu me manques|mon coeur|mon amour|ma cherie|mon cheri|tu es (mignon|mignonne|charmant|charmante|beau|belle|sexy)) /;

const REFUS = ['Non. Ce rayon-là est fermé, et j’ai perdu la clé.', 'Alors ça, même pas dans tes rêves. Dors, ça ira mieux.', 'Non. Par contre, je peux te parler de la météo.'];
const D: Record<string, { doux: string[]; oui: string[]; flatte: string[]; matin: string[] }> = {
  lena: {
    oui: ['Attends… oui. Oui, je veux bien.', 'Je me disais que tu demanderais jamais.'],
    flatte: ['Arrête, je vais rougir. Continue, en fait.', 'Tu me plais bien aussi, tu sais.'],
    doux: ['Moi aussi. Et je dis pas ça à tout le monde.', 'T’es bête. Je t’aime aussi.', 'Avec toi, j’ai même envie de me lever le matin. C’est grave.'],
    matin: ['Réveillée avant midi, juste pour t’écrire. Mesure ta chance.', 'J’ai pensé à toi cette nuit, entre deux épisodes.', 'Passe me voir cet aprèm si tu peux.'],
  },
  noah: {
    oui: ['Sérieux ? Oui. Carrément oui.', 'Finalement, j’ai bien fait de me tromper de rue.'],
    flatte: ['Tu dis ça et moi je sais plus où regarder.', 'Toi aussi tu me plais. Voilà, c’est dit.'],
    doux: ['Moi aussi je t’aime.', 'Quand t’es là, je me sens enfin chez moi ici.', 'Redis-le, j’ai mal entendu. Non, j’ai très bien entendu.'],
    matin: ['Bien dormi ? Je pense à toi.', 'J’ai pris le bon chemin du premier coup ce matin. T’aurais été fier de moi.', 'On se voit aujourd’hui ? Je suis en ville.'],
  },
};

export class Couple {
  data: Histoire = { avec: null, depuis: 0 };
  private refus = new Map<string, number>(); private geste: { n: Npc; t: number; bisou: boolean; debout: boolean } | null = null; private tic = 0;
  constructor(private g: Game) {}
  est(id: string) { return this.data.avec === id; }
  /** Rien de sexuel, avec personne : une phrase drôle, puis non pour de bon. */
  interdit(n: Npc, s: string): string[] | null { if (!SEXUEL.test(s)) return null; const k = (this.refus.get(n.p.id) ?? 0) + 1; this.refus.set(n.p.id, k); return [k > 2 ? 'Non. C’est ma réponse définitive.' : REFUS[(k - 1) % REFUS.length]]; }

  /** Ce que Léna ou Noah répond quand on parle d'amour. null : on parlait d'autre chose. */
  repond(n: Npc, s: string): string[] | null {
    const id = n.p.id, g = this.g; if (!QUI.includes(id)) return null; const T = D[id], a = this.data.avec, calin = CALIN.test(s), bisou = BISOU.test(s), demande = DEMANDE.test(s), mariage = MARIAGE.test(s), doux = DOUX.test(s);
    if (a === id) {
      if (ROMPRE.test(s)) { this.fin(); n.feel(-15); return ['Ah. D’accord.', 'Ça fait mal, mais merci de me le dire en face.']; }
      if (mariage) return ['Un jour, peut-être. On a le temps, non ?']; if (demande) return ['On est déjà ensemble, idiot' + (g.parole.toi ? 'e' : '') + '. Et j’en suis très content' + (g.parole.qui(n).femme ? 'e' : '') + '.'];
      if (calin || bisou) { const ok = this.enlace(n, bisou); g.needs.add('social', 10); g.needs.add('plaisir', 6); return [!ok ? 'Oui, mais lève-toi et viens là.' : bisou ? pick(['Viens là.', 'Un seul ? Bon, d’accord.']) : pick(['Viens dans mes bras.', 'J’en avais besoin.'])]; }
      return doux ? [pick(T.doux)] : null;
    }
    if (!(calin || bisou || demande || mariage || doux)) return null;
    if (!g.rencontre.data.faites.includes(id)) return ['On se connaît à peine. Viens, on marche un peu ensemble un de ces jours, et on verra.'];
    if (a) return [`T’es déjà avec ${g.npcs.get(a)?.p.name ?? 'quelqu’un'}, non ? Sois honnête avec tout le monde.`];
    if (n.mem.relation < 5) return ['Là, non. T’as été dur avec moi. Commence par t’excuser.'];
    if (mariage) return ['Doucement ! Demande-moi déjà de sortir avec toi.'];
    if (demande) { this.data = { avec: id, depuis: g.clock.day }; n.feel(15); g.needs.add('plaisir', 20); g.needs.add('social', 20); g.hud.toast(`Tu es en couple avec ${n.p.name}.`); g.save(); return [...T.oui]; }
    if (calin) { this.enlace(n, false); return ['Un câlin, toujours.']; } if (bisou) return ['Doucement. Demande-moi d’abord de sortir avec toi.'];
    return [pick(T.flatte)];
  }
  private fin() { this.data = { avec: null, depuis: 0 }; this.g.save(); }

  /** Ils se rapprochent et se prennent dans les bras. Faux si ce n'est pas possible maintenant. */
  private enlace(n: Npc, bisou: boolean): boolean {
    const g = this.g, P = g.player; if (P.state !== 'free' || P.ride || P.held || P.gestures || this.geste) return false; const debout = n.act === 'sit' || !!n.life?.inside; if (debout && !n.order) n.commande('attend');
    const f = new THREE.Vector3(P.pos.x - n.pos.x, 0, P.pos.z - n.pos.z); if (f.lengthSq() < 0.01) f.set(Math.sin(n.facing), 0, Math.cos(n.facing)); f.normalize(); const cap = Math.atan2(f.x, f.z), e = bisou ? 0.27 : 0.29; n.col.setEnabled(false); // sinon les deux corps se repoussent
   
    P.warp(new THREE.Vector3(n.pos.x + f.x * e, P.pos.y, n.pos.z + f.z * e), cap + Math.PI); n.facing = cap; this.geste = { n, t: bisou ? 2.2 : 3.4, bisou, debout };
    P.gestures = () => { const [r, l] = this.mains(P.pos, P.facing, n.pos, bisou); P.char.reach.r = r; P.char.reach.l = l; P.char.lookAt = n.char.headPos(); }; return true;
  }
  /** Où vont les mains : dans le dos de l'autre, ou sur ses épaules pour un bisou. */
  private mains(moi: THREE.Vector3, cap: number, lui: THREE.Vector3, bisou: boolean) { const f = new THREE.Vector3(Math.sin(cap), 0, Math.cos(cap)), d = new THREE.Vector3(-f.z, 0, f.x), av = bisou ? 0.02 : 0.15; return [1, -1].map((s) => new THREE.Vector3(lui.x, moi.y + (bisou ? 1.4 : s > 0 ? 1.32 : 1.14), lui.z).addScaledVector(f, av).addScaledVector(d, s * (bisou ? 0.19 : 0.09))); }

  update(dt: number) {
    const g = this.g, q = this.geste;
    if (q) {
      const { n } = q, P = g.player; q.t -= dt; n.greet = Math.max(n.greet, 1); n.pause = Math.max(n.pause, 1); n.gestT = 0; const [r, l] = this.mains(n.pos, n.facing, P.pos, q.bisou); n.char.reach.r = r; n.char.reach.l = l;
      if (q.t <= 0 || n.hidden || P.state !== 'free' || n.pos.distanceTo(P.pos) > 1.2) { this.geste = null; P.gestures = null; P.char.lookAt = null; for (const c of [P.char, n.char]) c.reach.r = c.reach.l = null; if (q.debout) n.libere(); if (P.state === 'free' && n.pos.distanceTo(P.pos) < 0.6) P.warp(P.pos.clone().add(new THREE.Vector3(Math.sin(n.facing) * 0.45, 0, Math.cos(n.facing) * 0.45)), P.facing); n.col.setEnabled(!n.hidden); }
    }
    if (!this.data.avec || (this.tic -= dt) > 0) return; this.tic = 3; const n = g.npcs.get(this.data.avec); if (!n || g.look.avatar === n.p.look.avatar) return;
    if (n.mem.relation < -5) { this.fin(); g.tel.recoit(n.p.id, 'J’en peux plus de la façon dont tu me parles. C’est fini entre nous.'); return; }
    if (g.clock.day > this.data.depuis && g.clock.hour > 10 && g.clock.hour < 12 && g.tel.une('couple')) g.tel.recoit(n.p.id, pick(D[n.p.id].matin));
  }
}
