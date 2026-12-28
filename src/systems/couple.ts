// Le couple, avec Léna ou Noah seulement (adultes, comme le personnage joué). Il commence après la rencontre. Mots doux, câlins, bisous. Rien de sexuel, jamais.
import * as THREE from 'three';
import type { Npc } from '../entities/npc';
import type { Game } from '../game';
import { wrap } from '../entities/character';

export type Histoire = { /** Avec qui (id), ou null. */ avec: string | null; /** Jour du début. */ depuis: number };
const QUI = ['lena', 'noah'], pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const SEXUEL = / (sexe|sexuel|sexuelle|coucher? avec (moi|toi)|couche avec|faire l amour|(fait|faisons|fais moi) l amour|baise|(te|me) baiser|niquer?|nue?s?|a poil|deshabille|seins?|nichons?|bite|penis|fesses|strip tease|striptease|porno?|orgasme|sodomi\w*|suce) /;
const ROMPRE = / (je te quitte|c est fini (entre nous|nous deux)|je veux rompre|on (se separe|rompt)|on arrete (nous deux|d etre ensemble)|je romps) /;
const CALIN = / (calin|calins|serre moi|prends moi dans tes bras|dans tes bras|dans mes bras) /, BISOU = / (bisous?|embrasse( moi)?|t embrasser|un baiser) /;
const DEMANDE = / (sors avec moi|sortir avec (moi|toi)|etre (ma|mon) (copine|copain|petite amie|petit ami|meuf|mec)|en couple|tu veux sortir|sortir ensemble|on sort ensemble) /, MARIAGE = / (epouse moi|marie moi|on se marie|m epouser|te marier) /;
const MAIN = / ((donne|prends?|tiens|tenir) (moi )?(la|ta|ma) main|main dans la main|on se (tient|donne) la main) /, LACHE = / (lache|lacher|lache moi) (la|ma|ta)? ?main /;
const OUI = / (oui|ouais|ouai|ok|viens|carrement|bien sur|avec plaisir|toujours|grave|allez) /, NON = / (non|nan|pas maintenant|plus tard|une autre fois) /;
const DOUX = / (je t aime|tu me plais|je te kiffe|amoureux|amoureuse|tu me manques|mon coeur|mon amour|ma cherie|mon cheri|tu es (mignon|mignonne|charmant|charmante|beau|belle|sexy)) /;

const SALUT = ['Ah, te voilà.', 'Je t’ai vu de loin, je suis venu{e} direct.', 'Hé, toi. Tu m’as manqué.', 'Coucou. T’as passé une bonne journée ?'], VEUX = 'Viens là. Un câlin ?', APRES = ['Reste encore un peu.', 'Ça va mieux, là.', 'Je suis bien avec toi.', 'Voilà. C’est tout ce qu’il me fallait.'];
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
  private refus = new Map<string, number>(); private tic = 0; private vu = -1e9; private vient: { n: Npc; t: number } | null = null; private propose = 0; private triste = { id: '', t: 0 }; private tenue = false;
  /** Le câlin ou le bisou en cours : temps passé, place de chacun, caméra d'avant. */
  private geste: { n: Npc; t: number; va: number; bisou: boolean; libre: boolean; p0: THREE.Vector3; n0: THREE.Vector3; m: THREE.Vector3; f: THREE.Vector3; cam: number; zoom: number; r: (THREE.Vector3 | null)[] } | null = null;
  constructor(private g: Game) {}
  est(id: string) { return this.data.avec === id; }
  /** Vient d'être quitté. */ peine(id: string) { return this.triste.t > 0 && this.triste.id === id; }
  get enScene() { return !!this.geste; }
  /** Rien de sexuel, avec personne : une phrase drôle, puis non pour de bon. */
  interdit(n: Npc, s: string): string[] | null { if (!SEXUEL.test(s)) return this.g.destins.repond(n, s); const k = (this.refus.get(n.p.id) ?? 0) + 1; this.refus.set(n.p.id, k); return [k > 2 ? 'Non. C’est ma réponse définitive.' : REFUS[(k - 1) % REFUS.length]]; }

  /** Ce que Léna ou Noah répond quand on parle d'amour. null : on parlait d'autre chose. */
  repond(n: Npc, s: string): string[] | null {
    const id = n.p.id, g = this.g; if (!QUI.includes(id)) return null; const T = D[id], a = this.data.avec, calin = CALIN.test(s), bisou = BISOU.test(s), demande = DEMANDE.test(s), mariage = MARIAGE.test(s), doux = DOUX.test(s);
    if (a === id) {
      if (this.propose > 0) { if (NON.test(s)) { this.propose = 0; return ['D’accord. Plus tard, alors.']; } if (OUI.test(s)) { this.propose = 0; return [this.enlace(n, false) ? 'Viens.' : 'Approche, d’abord.']; } }
      if (LACHE.test(s)) { n.libere(); return ['Déjà ? Bon.']; } if (MAIN.test(s)) { if (g.player.held) return ['T’as les mains prises.']; n.commande('main'); return [pick(['Donne.', 'Elle est froide, la tienne. Viens.', 'J’allais te le demander.'])]; }
      if (ROMPRE.test(s)) { this.triste = { id, t: 60 }; n.libere(); this.fin(); n.feel(-15); return ['Ah. D’accord.', 'Ça fait mal, mais merci de me le dire en face.']; }
      if (mariage) return ['Un jour, peut-être. On a le temps, non ?']; if (demande) return ['On est déjà ensemble, idiot' + (g.parole.toi ? 'e' : '') + '. Et j’en suis très content' + (g.parole.qui(n).femme ? 'e' : '') + '.'];
      if (calin || bisou) { const ok = this.enlace(n, bisou); g.needs.add('social', 10); g.needs.add('plaisir', 6); return [this.geste && !ok ? 'Attends, je suis bien, là.' : !ok ? 'Oui, mais lève-toi et viens là.' : bisou ? pick(['Viens là.', 'Un seul ? Bon, d’accord.']) : pick(['Viens dans mes bras.', 'J’en avais besoin.'])]; }
      return doux ? [pick(T.doux)] : null;
    }
    if (!(calin || bisou || demande || mariage || doux)) return null;
    if (!g.rencontre.data.faites.includes(id)) return ['On se connaît à peine. Viens, on marche un peu ensemble un de ces jours, et on verra.'];
    if (a) return [`T’es déjà avec ${g.npcs.get(a)?.p.name ?? 'quelqu’un'}, non ? Sois honnête avec tout le monde.`];
    if (n.mem.relation < 5) return ['Là, non. T’as été dur avec moi. Commence par t’excuser.'];
    if (mariage) return ['Doucement ! Demande-moi déjà de sortir avec toi.'];
    if (demande) { this.data = { avec: id, depuis: g.clock.day }; n.feel(15); g.needs.add('plaisir', 20); g.needs.add('social', 20); g.hud.toast(`Tu es en couple avec ${n.p.name}.`); g.save(); return g.destins.encore(id) ?? [...T.oui]; }
    if (calin) { this.enlace(n, false); return ['Un câlin, toujours.']; } if (bisou) return ['Doucement. Demande-moi d’abord de sortir avec toi.'];
    return [pick(T.flatte)];
  }
  private fin() { this.data = { avec: null, depuis: 0 }; this.g.save(); }

  /** Ils vont l'un vers l'autre, se regardent, se serrent (ou s'embrassent), puis se séparent doucement. Faux si ce n'est pas possible maintenant. */
  private enlace(n: Npc, bisou: boolean): boolean {
    const g = this.g, P = g.player, f = new THREE.Vector3(P.pos.x - n.pos.x, 0, P.pos.z - n.pos.z), d = f.length(); if (P.state !== 'free' || P.ride || P.nage || P.held || (P.gestures && !this.tenue) || this.geste || d > 4.6 || Math.abs(P.pos.y - n.pos.y) > 0.3) return false;
    if (d > 0.3 && g.physics.ray(n.pos.clone().setY(n.pos.y + 1), f.clone().normalize(), d) !== null && g.physics.ray(P.pos.clone().setY(P.pos.y + 1), f.clone().normalize().negate(), d) !== null && !n.sees(P.pos.clone().setY(P.pos.y + 1.4), 6)) return false;
    this.lache(); const libre = !n.order; if (n.act === 'sit' || n.life?.inside) n.commande('attend'); if (d < 0.01) f.set(Math.sin(n.facing), 0, Math.cos(n.facing)); f.normalize(); n.col.setEnabled(false); // sinon les deux corps se repoussent
    const cote = Math.atan2(-f.z, f.x), cam = [cote, cote + Math.PI].sort((a, b) => Math.abs(wrap(a - P.camYaw)) - Math.abs(wrap(b - P.camYaw)))[0];
    this.geste = { n, t: 0, va: Math.max(0.5, Math.abs(d - LOIN) / 2 / 0.85), bisou, libre, p0: P.pos.clone(), n0: n.pos.clone(), m: P.pos.clone().add(n.pos).multiplyScalar(0.5), f, cam, zoom: P.zoom, r: [null, null] }; P.freeze(true); P.gestures = this.gestes; g.sound.calme(1); return true;
  }
  /** Les mains du joueur, posées juste avant que son corps soit dessiné. */
  private gestes = () => { const q = this.geste, c = this.g.player.char; if (q) { [c.reach.r, c.reach.l] = q.r; } else if (this.tenue) { const n = this.main; c.reach.r = n ? this.milieu(n) : null; } };
  private get main() { const n = this.data.avec ? this.g.npcs.get(this.data.avec) : null; return n && n.order?.t === 'main' && n.cote && n.scene === null && !n.hidden && n.pos.distanceTo(this.g.player.pos) < 0.85 ? n : null; }
  private milieu(n: Npc) { return n.pos.clone().add(this.g.player.pos).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.83, 0)); }
  private lache() { if (!this.tenue) return; this.tenue = false; const P = this.g.player; if (P.gestures === this.gestes) P.gestures = null; P.char.reach.r = null; const n = this.data.avec && this.g.npcs.get(this.data.avec); if (n) n.char.reach.l = null; }

  private joue(dt: number) {
    const q = this.geste!, { n, f, bisou } = q, P = this.g.player, A = P.char, B = n.char, ease = (x: number) => THREE.MathUtils.smoothstep(x, 0, 1); q.t += dt;
    const t = q.t - q.va, t1 = 0.55, t2 = t1 + (bisou ? 0.9 : 0.8), t3 = t2 + (bisou ? 1.9 : 3.4), t4 = t3 + 1, t5 = t4 + 1; // on se regarde, on se rapproche, on reste, on se sépare, on se regarde encore
    const serre = t < t1 ? 0 : t < t3 ? ease((t - t1) / (t2 - t1)) : 1 - ease((t - t3) / (t4 - t3)), d = THREE.MathUtils.lerp(LOIN, bisou ? 0.215 : 0.235, serre), g = new THREE.Vector3(-f.z, 0, f.x);
    if (n.hidden || P.state !== 'busy') { this.termine(); return; }
    if (t < 0) { const k = q.t / q.va, v = Math.abs(q.p0.distanceTo(q.n0) - LOIN) / 2 / q.va; for (const [o, p, s] of [[P.pos, q.p0, 1], [n.pos, q.n0, -1]] as const) { const y = o.y; o.copy(p).lerp(q.m.clone().addScaledVector(f, (s * LOIN) / 2), k); o.y = y; } n.scene = v; A.play(v > 0.15 ? 'walk_neutral_01' : 'idle_breathe_01', 0.25); A.speed(v > 0.15 ? v / A.natural / A.look.height : 1); }
    else { // au câlin, chacun se décale un peu pour poser la tête sur l'épaule de l'autre ; ils se balancent doucement
      const c = bisou ? 0 : 0.065 * serre, b = Math.sin(q.t * 1.7) * 0.014 * serre * (bisou ? 0.3 : 1); for (const [o, s] of [[P.pos, 1], [n.pos, -1]] as const) { const y = o.y; o.copy(q.m).addScaledVector(f, (s * d) / 2).addScaledVector(g, s * c + b); o.y = y; } n.scene = 0; A.play('idle_breathe_01', 0.3); A.speed(1);
    }
    const cap = Math.atan2(f.x, f.z), tour = 1 - Math.exp(-dt * 7); n.facing += wrap(cap - n.facing) * tour; P.warp(P.pos, P.facing + wrap(cap + Math.PI - P.facing) * tour);
    // Regards et visages
    const pres = serre > 0.45; for (const [c, o] of [[A, B], [B, A]] as const) {
      c.lookAt = pres && !bisou ? null : o.headPos(); const V = c.visage; V.yeux = pres ? 1 : 0; V.humeur = bisou && pres ? 'bisou' : 'sourire'; const T = c.tete; T.roule = pres ? (bisou ? 0.2 : -0.3) : 0; T.baisse = !pres ? 0 : bisou ? (c === A ? 0.16 : -0.06) : 0.2; T.tourne = pres && !bisou ? -0.35 : 0;
    }
    // Mains : dans le dos pour un câlin ; sur la joue et la taille pour un bisou
    const bras = t > t1 * 0.6 && t < t3 + 0.55, dos = (o: THREE.Vector3, s: number, h: number, l: number, av: number) => new THREE.Vector3(o.x, o.y + h, o.z).addScaledVector(f, -s * av).addScaledVector(g, l), hA = A.look.height, hB = B.look.height;
    // f va de l'autre vers toi : ta droite est du côté de -g, la sienne du côté de g.
    const plis: [number, number, number, number, number] = [0.1, 0.15, 0.15, 0.2, 0.2], haut = new THREE.Vector3(0, 1, 0), non = g.clone().negate(), dehors = f.clone().negate(), P2 = (doigts: THREE.Vector3, paume: THREE.Vector3) => ({ doigts, paume, plis });
    if (!bras) { q.r = [null, null]; B.reach.r = B.reach.l = null; for (const c of [A, B]) c.prise.r = c.prise.l = null; }
    else if (bisou) {
      q.r = [B.headPos().addScaledVector(g, -0.095).addScaledVector(f, 0.075).add(new THREE.Vector3(0, -0.05, 0)), dos(n.pos, 1, 1.05 * hB, 0.17, 0.0)]; A.prise.r = P2(haut.clone().addScaledVector(f, -0.5), g); A.prise.l = P2(dehors.clone().addScaledVector(g, -0.4), non);
      B.reach.r = dos(P.pos, -1, 1.27 * hA, 0.1, -0.13); B.reach.l = dos(P.pos, -1, 1.27 * hA, -0.1, -0.13); B.prise.r = P2(haut.clone().addScaledVector(g, 0.2), f); B.prise.l = P2(haut.clone().addScaledVector(g, -0.2), f);
    } else {
      q.r = [dos(n.pos, 1, 1.2 * hB, -0.1, 0.12), dos(n.pos, 1, 1.06 * hB, 0.1, 0.12)]; A.prise.r = P2(g, f); A.prise.l = P2(non, f);
      B.reach.r = dos(P.pos, -1, 1.36 * hA, 0.1, 0.12); B.reach.l = dos(P.pos, -1, 1.25 * hA, -0.1, 0.12); B.prise.r = P2(non, dehors); B.prise.l = P2(g, dehors);
    }
    // Caméra : elle vient de côté, tout près
    const kc = 1 - Math.exp(-dt * 2.2); if (t < t2) P.camYaw += wrap(q.cam - P.camYaw) * kc; P.zoom += ((t < t3 ? 0.58 : q.zoom) - P.zoom) * kc; if (t > 0.2 && this.g.chat.ouvert) this.g.chat.ferme();
    if (t > t3 && t - dt <= t3) this.g.sound.calme(0); if (t > t4 && t - dt <= t4 && !bisou) n.say(pick(APRES)); if (t > t5) this.termine();
  }
  private termine() {
    const q = this.geste!, { n } = q, P = this.g.player; this.geste = null; if (P.gestures === this.gestes) P.gestures = null; if (P.state === 'busy') P.freeze(false); P.zoom = q.zoom; this.g.sound.calme(0);
    for (const c of [P.char, n.char]) { c.reach.r = c.reach.l = c.prise.r = c.prise.l = c.lookAt = null; c.tete.roule = c.tete.baisse = c.tete.tourne = 0; c.visage.yeux = 0; c.visage.humeur = 'sourire'; } n.scene = null; n.col.setEnabled(!n.hidden); n.pause = Math.max(n.pause, 2); n.greet = Math.max(n.greet, 4); if (q.libre) n.libere();
  }

  update(dt: number) {
    const g = this.g, P = g.player; this.triste.t -= dt; this.propose -= dt; if (this.geste) { this.joue(dt); return; }
    const n = this.data.avec ? g.npcs.get(this.data.avec) : undefined, d = n ? n.pos.distanceTo(P.pos) : 99, moi = !n || g.look.avatar === n.p.look.avatar;
    P.char.visage.humeur = n && !moi && d < 7 && !n.hidden ? 'sourire' : g.needs.get('plaisir') < 15 || g.needs.get('social') <= 0 ? 'triste' : 'neutre';
    if (!n || moi) { this.lache(); return; }
    // Main dans la main
    if (n.order?.t === 'main' && !P.held && P.state === 'free') { if (!P.gestures) { P.gestures = this.gestes; this.tenue = true; } n.char.reach.l = this.tenue && this.main ? this.milieu(n) : null; } else this.lache();
    // Il ou elle te rejoint
    if (this.vient) { const v = this.vient; v.t += dt; if (v.n !== n || !n.order || v.t > 30 || d > 28) { if (v.n.order?.t === 'suit') v.n.libere(); this.vient = null; } else if (d < 1.9) { this.vient = null; n.commande('attend'); const L = [pick(SALUT).replace('{e}', g.parole.qui(n).femme ? 'e' : '')]; if (Math.random() < 0.55) { L.push(VEUX); this.propose = 25; } n.dis(L, 9); setTimeout(() => { if (n.order?.t === 'attend' && !this.geste) n.libere(); }, 14000); } }
    if ((this.tic -= dt) > 0) return; this.tic = 1.5;
    if (n.mem.relation < -5) { this.lache(); this.triste = { id: n.p.id, t: 60 }; n.libere(); this.fin(); g.tel.recoit(n.p.id, 'J’en peux plus de la façon dont tu me parles. C’est fini entre nous.'); return; }
    if (!this.vient && !n.order && !n.hidden && !n.life?.inside && n.act !== 'work' && P.state === 'free' && !P.ride && !g.loin && !g.chat.ouvert && !g.police.actif && !g.jobs.on && d > 3 && d < 20 && g.clock.minutes - this.vu > 180 && n.sees(P.pos.clone().setY(P.pos.y + 1.3), 20)) { this.vu = g.clock.minutes; n.commande('suit'); this.vient = { n, t: 0 }; }
    if (g.clock.day > this.data.depuis && g.clock.hour > 10 && g.clock.hour < 12 && !g.destins.absente(n.p.id) && g.tel.une('couple')) g.tel.recoit(n.p.id, pick(D[n.p.id].matin));
  }
}
/** Écart quand ils se regardent avant et après. */
const LOIN = 0.66;
