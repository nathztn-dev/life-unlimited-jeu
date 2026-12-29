// La rencontre avec Léna ou Noah : il ou elle t'aborde dans la rue, vous parlez un peu (chat écrit), puis vous marchez ensemble. Une fois par personne ; si tu refuses ou si tu pars, ce sera un autre jour.
import * as THREE from 'three';
import type { Npc } from '../entities/npc';
import type { Game } from '../game';
import { roomAt } from '../world/house';

/** Rencontres faites, et moment (minutes de jeu) du dernier essai manqué : une heure après, on peut reprendre. */
export type Faits = { faites: string[]; rate: Record<string, number> };
type Texte = { /** Pour t'aborder. */ bonjour: string[]; /** Après ta première réponse, puis après la deuxième. */ suite: string[]; propose: string[]; /** Pendant la marche. */ marche: string[]; fin: string[]; non: string[]; message: string };

const TEXTES: Record<string, Texte> = {
  lena: {
    bonjour: ['Hé, salut ! C’est toi qui habites la maison d’à côté ?', 'Je te vois passer depuis des jours, et je t’ai jamais parlé.'],
    suite: ['Moi c’est Léna, je vis chez Karim. Enfin, c’est surtout lui qui vit avec mon bazar.', 'Et toi, tu fais quoi quand t’as rien à faire ?'],
    propose: ['Ça me va. Moi je sors toujours à cette heure-ci, sinon je vois plus le jour.', 'J’allais marcher un peu. Tu viens avec moi ?'],
    marche: ['Je dors super mal, alors la nuit je regarde des séries. Et après je regrette.', 'Quand je suis arrivée ici, je connaissais personne. Karim m’a fait des crêpes le premier soir.', 'J’aimerais bien voir la mer la nuit, un jour. Tout le monde y va en plein soleil.'],
    fin: ['Voilà. Ça m’a fait du bien, vraiment.', 'Je te laisse mon numéro. On se refait ça ?'],
    non: ['Pas de souci. Une autre fois.'], message: 'C’est Léna. Merci pour la balade, c’était cool. À bientôt !',
  },
  noah: {
    bonjour: ['Salut ! Excuse-moi, t’es du quartier ?', 'Je viens d’arriver en ville et je me suis encore trompé de rue.'],
    suite: ['Ah, tant mieux. Moi c’est Noah. Je connais trois personnes ici, et t’es la troisième.', 'Et toi, tu fais quoi de tes journées ?'],
    propose: ['Pas mal. Moi j’essaie de retenir les rues, et j’ai du boulot.', 'On marche un peu ? Ça m’évitera de me perdre tout seul.'],
    marche: ['J’ai tout quitté en deux semaines. Sur le moment, ça paraissait une bonne idée.', 'Ce que j’aime ici, c’est que les gens disent bonjour. Au début, je croyais qu’ils se trompaient de personne.', 'Le soir, je m’assois sur le banc de la place et j’écoute la fontaine. C’est bête, mais ça me calme.'],
    fin: ['Et voilà, sans se perdre. Enfin, presque.', 'Tiens, prends mon numéro. On se refait ça ?'],
    non: ['Ça marche. Une prochaine fois.'], message: 'Salut, c’est Noah. Merci pour la balade. Maintenant je connais au moins une rue !',
  },
};
/** Où l'on va ensemble : le parc, ou la fontaine si on est déjà au parc. */
const BUTS: [number, number][] = [[4.5, 41.5], [86.4, 51.6]];
const QUESTION = /^ (c est quoi|qui |quoi|ou |quand|comment|pourquoi|est ce|tu fais|tu sais|tu connais|t es |tu es )/;
const OUI = / (oui|ouais|ouai|yes|ok|okay|d accord|grave|carrement|bien sur|vas y|avec plaisir|allez|allons y|go|j arrive|je viens|je te suis|volontiers|pourquoi pas|on y va|ca marche) /;
const NON = / (non|nan|no|pas envie|jamais|bof|pas maintenant|une autre fois|plus tard|j ai pas le temps|je peux pas|pas possible) /;

export class Rencontre {
  data: Faits = { faites: [], rate: {} };
  /** 0 : personne · 1 à 3 : on parle · 4 : on marche. */ etape = 0;
  private n: Npc | null = null; private t = 0; private repos = 4; private dits = 0; private texte = ''; private ou = new THREE.Vector3();
  constructor(private g: Game) {}
  get avec() { return this.n; }

  /** Moment calme : rien d'autre en cours. */
  private get libre() { const g = this.g, e = g.mission.data.etape, p = g.player; return !g.destins.enCours && !g.loin && !g.vol.on && !g.jobs.on && !g.police.actif && (e === 0 || e === 8) && !p.ride && p.state === 'free' && !g.chat.ouvert && !g.tel.ouvert && !roomAt(p.pos.x, p.pos.z, p.pos.y); }
  private peut(n: Npc) { return !!TEXTES[n.p.id] && !this.data.faites.includes(n.p.id) && this.g.clock.minutes - (this.data.rate[n.p.id] ?? -1e9) > 60 && !n.hidden && !n.life?.inside && !n.order && n.anger <= 0 && n.mem.relation > -5 && !n.mem.stole.length; }

  lance(n: Npc) { this.n = n; this.etape = 1; this.t = 0; this.dits = 0; n.dis([...TEXTES[n.p.id].bonjour], 8); n.pause = Math.max(n.pause, 8); }

  update(dt: number) {
    const g = this.g, n = this.n, P = g.player.pos;
    if (!n) {
      if ((this.repos -= dt) > 0) return; this.repos = 0.5; if (!this.libre) return;
      const q = g.npcs.list.find((k) => this.peut(k) && k.pos.distanceTo(P) < 6 && k.sees(P.clone().setY(P.y + 1.2), 7)); if (q) this.lance(q); return;
    }
    const d = n.pos.distanceTo(P), T = TEXTES[n.p.id]; this.t += dt;
    if (n.hidden || g.loin || n.anger > 0 || n.mem.relation < -5 || g.police.actif || d > (this.etape === 4 ? 45 : 14)) { this.annule(); return; }
    if (this.etape < 4) {
      n.greet = Math.max(n.greet, 1); if (n.act !== 'sit') n.pause = Math.max(n.pause, 1); if (this.t > 90) { this.annule(); return; }
      this.but(g.chat.ouvert ? '' : `Réponds à *${n.p.name}*`, n.aim); return;
    }
    if (!n.order) { this.annule(); return; }
    if (n.order.t === 'attend') { if (d < 6) this.fini(); else this.but(`Rejoins *${n.p.name}*`, n.aim); return; }
    this.but(`Marche avec *${n.p.name}*`, n.aim); if (this.t > 9 && d < 6 && !n.enCours && this.dits < T.marche.length) { this.t = 0; n.say(T.marche[this.dits++]); }
  }

  /** Ce qu'il ou elle répond pendant la rencontre. null : une vraie question, on y répond comme d'habitude. */
  repond(n: Npc, texte: string, s: string): string[] | null {
    const suite = this.g.destins.brut(n, texte, s); if (suite) return suite;
    if (n !== this.n || this.etape > 3) return null; const T = TEXTES[n.p.id], non = NON.test(s), oui = OUI.test(s); this.t = 0;
    // Une vraie question a droit à une vraie réponse, sans insister pour la balade
    const question = texte.includes('?') || QUESTION.test(s);
    if (this.etape < 3) { if (question) return null; return this.etape++ === 1 ? T.suite : T.propose; }
    if (non) { this.annule(); return T.non; } if (!oui) return null;
    const [x, z] = Math.hypot(n.pos.x - BUTS[0][0], n.pos.z - BUTS[0][1]) < 18 ? BUTS[1] : BUTS[0]; this.etape = 4; n.commande('mene', x, z); setTimeout(() => this.g.chat.ouvert === n && this.g.chat.ferme(), 1600); return ['Super. C’est par là.'];
  }

  private fini() {
    const g = this.g, n = this.n!, T = TEXTES[n.p.id]; n.dis([...T.fin], 8); n.feel(18); g.needs.add('social', 25); g.needs.add('plaisir', 12); n.mem.talks++; this.data.faites.push(n.p.id); this.stop();
    setTimeout(() => n.libere(), 9000); setTimeout(() => g.tel.recoit(n.p.id, T.message), 14000); g.save();
  }
  private annule() { const n = this.n!; this.data.rate[n.p.id] = this.g.clock.minutes; if (this.etape === 4) n.libere(); this.stop(); }
  private stop() { this.n = null; this.etape = 0; this.repos = 4; this.but(''); }
  private but(t: string, p?: THREE.Vector3) { if (t === this.texte && (!p || p.distanceTo(this.ou) < 0.3)) return; this.texte = t; if (p) this.ou.copy(p); this.g.hud.but(t || null, t && p ? this.ou.clone() : null); }
}
