// Les affaires des métiers de bureau (développeur web, monteur vidéo) : annonces, prix, mails, délais, surprises, paiements, avis.
// Le temps passe même quand l'ordinateur est fermé. Les clients répondent avec des règles écrites ici, sans IA.
import { eur } from '../data/articles';
import type { Carriere } from '../systems/carriere';
import { BESOINS, squelette, type Cle, type Maquette, type Regle } from './besoins';
import { moderne } from './modele';
import { des, invente, VOISINS, type Faits } from './clients';
import type { Bilan, Fichiers } from './page';
import { audience, brief, critique, premiere, range, STYLES, type Montage, type Style } from './video';

export type Bureau = 'web' | 'video';
export type Mail = { moi?: boolean; info?: boolean; t: number; txt: string };
export type Question = 'ajout' | 'avance' | 'retard' | 'entretien';
export type Etape = 'maquette' | 'travail' | 'attente' | 'paiement' | 'fini' | 'perdu';
export type Affaire = {
  id: number; m: Bureau; niv: number; f: Faits; /** Ce que disait le premier mail (Pixel s'en tient à ça). */ f0: Faits; cles: Cle[]; prix: number; limite: number; etape: Etape; /** Prochaine réponse du client. */ prochain: number; mails: Mail[]; vus: number; humeur: number; tours: number;
  maq?: Maquette; code?: Fichiers; montage?: Montage; coche: string[]; res?: { ko: string[]; malus: number; mieux?: string }; surprise: 'change' | 'ajout' | 'avance' | null; surpriseT: number; question?: Question; ajout?: Cle; report?: boolean; tard?: boolean;
  note?: number; avis?: string; fin?: number; entretien?: boolean; /** Panne après la livraison. */ panne?: number; enPanne?: boolean; vues?: number; courbe?: number[];
};
export type Offre = { id: number; m: Bureau; niv: number; f: Faits; cles: Cle[]; budget: number; jours: number; titre: string; txt: string; exp: number; etat: 'libre' | 'envoyee' | 'refusee'; prix?: number; repT?: number; score?: number; retour?: string; montage?: Montage };

const JOUR = 1440, pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)], cap = (s: string) => s[0].toUpperCase() + s.slice(1), sans = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const BUDGET: [number, number][] = [[60, 90], [120, 180], [250, 350], [450, 700]], XP = [22, 40, 70, 110];
const PAR_NIV = (n: number) => (Object.keys(BESOINS) as Cle[]).filter((k) => BESOINS[k].niv === n && k !== 'titre');
const SALUT: Record<Faits['caractere'], string> = { cool: 'Salut !', presse: 'Bonjour, je fais court.', exigeant: 'Bonjour,', perdu: 'Bonjour ! Alors moi, l’informatique, je n’y connais rien…' };
const FIN: Record<Faits['caractere'], string> = { cool: 'Voilà, amuse-toi bien !', presse: 'J’attends ton retour. Vite.', exigeant: 'Je relirai chaque mot. Merci d’avance.', perdu: 'Si je dis une bêtise, corrige-moi !' };
/** Ce que le client aime, quand c'est réussi. */
const BRAVO: Partial<Record<Cle, string>> = { slogan: 'Mon slogan est bien mis en valeur.', horaires: 'On trouve les horaires tout de suite.', prix: 'Les prix sont très clairs.', photo: 'La photo donne envie !', adresse: 'L’adresse est là.', tel: 'Toucher le numéro pour appeler, génial.', bouton: 'Le bouton marche, j’adore.', menu: 'Le menu est super pratique.', mobile: 'Sur mon téléphone c’est parfait.', aime: 'Le compteur de « J’aime », je vais cliquer toute la journée.', formulaire: 'Les gens vont pouvoir me laisser leur mail.', faq: 'La question qui se déplie, très malin.', sombre: 'Le mode sombre, la classe.', hasard: 'Le bouton « Surprise » m’amuse beaucoup.', calcul: 'Le calcul du total tombe juste.', liste: 'La liste se remplit bien.', filtre: 'La recherche trie comme il faut.', rebours: 'Le compte à rebours met la pression !' };
const passe = (a: Affaire) => a.etape === 'fini' || a.etape === 'perdu';

export class Affaires {
  constructor(private c: Carriere) {}
  private get d() { return this.c.data; } private get now() { return this.c.g.clock.minutes; }
  get liste() { return this.d.affaires; } get offres() { return this.d.offres; }
  get encours() { return this.liste.filter((a) => !passe(a)); } get nonLus() { return this.liste.reduce((n, a) => n + Math.max(0, a.mails.length - a.vus), 0); }
  /** Moyenne des avis, de 1 à 5. */
  reputation(m: Bureau) { const L = this.liste.filter((a) => a.m === m && a.note); return L.length ? L.reduce((s, a) => s + a.note!, 0) / L.length : 0; }
  private quand(t: number) { const j = Math.floor(t / JOUR) - Math.floor(this.now / JOUR), h = Math.floor((t % JOUR) / 60); return `${j <= 0 ? 'ce soir' : j === 1 ? 'demain' : `dans ${j} jours`}, ${h} h`; }
  /** « demain, 20 h » */ delai(a: Affaire) { return a.limite < this.now ? 'en retard' : this.quand(a.limite); }

  // ---------- Les annonces ----------
  private besoins(niv: number, D: ReturnType<typeof des>): Cle[] {
    const N = [[3], [2, 2], [2, 2, 2], [1, 2, 2, 2]][niv - 1], L: Cle[] = ['titre']; N.forEach((n, i) => { const P = PAR_NIV(i + 1); while (n-- > 0 && P.length) L.push(P.splice(D.n(P.length), 1)[0]); });
    if (L.includes('menu')) for (const k of ['prix', 'horaires'] as Cle[]) if (!L.includes(k)) L.push(k); return L;
  }
  private offre(m: Bureau, niv: number, f?: Faits): Offre {
    let id = ++this.d.graine; const vus = [...this.d.offres, ...this.liste].map((o) => o.f.nom), G = (i: number) => invente(i * 13 + (m === 'web' ? 1 : 2)); for (let k = 0; !f && k < 12 && (vus.includes(G(id).nom) || this.d.offres.some((o) => o.f.type === G(id).type)); k++) id = ++this.d.graine; const D = des(id * 31 + 5); D.r(); const F = f ?? G(id), [a, b] = BUDGET[niv - 1], budget = Math.round((a + D.r() * (b - a)) / 5) * 5, cles = m === 'web' ? this.besoins(niv, D) : [], montage = m === 'video' ? range(brief(F, niv, id), premiere(F)) : undefined;
    const titre = m === 'web' ? pick([`Site pour ${F.type}`, `${F.nom} cherche son site`, `Un site, un vrai, pour ${F.nom}`]) : pick([`Vidéo : ${montage!.brief.sujet}`, `${F.nom} cherche un monteur`]);
    const txt = m === 'web' ? `${SALUT[F.caractere]} Je m’occupe de ${F.nom}, ${F.type}. Il me faut une page web avec : ${cles.filter((k) => k !== 'titre').slice(0, 4).map((k) => BESOINS[k].nom.toLowerCase()).join(', ')}${cles.length > 5 ? '…' : '.'}` : `${SALUT[F.caractere]} Je m’occupe de ${F.nom}, ${F.type}. J’ai filmé ${montage!.rushs.length} rushs, il me faut une vidéo : ${montage!.brief.sujet}. Entre ${montage!.brief.min} et ${montage!.brief.max} secondes.`;
    return { id, m, niv, f: F, cles, budget, jours: niv, titre, txt, exp: this.now + JOUR * (1 + D.r()), etat: 'libre', montage };
  }
  /** De nouvelles annonces chaque matin, selon ton niveau. */
  annonces(m: Bureau) { const n = this.c.niveau(m), H = (k: number) => Math.max(1, Math.min(4, k)); for (const niv of n === 0 ? [1, 1, 2] : [H(n + 1), H(n + 1), H(n), H(n + 2)]) this.d.offres.push(this.offre(m, niv)); }
  /** On propose ses services à un commerçant, sur place. */
  voisin(id: string, m: Bureau): Offre | null { const f = VOISINS[id]; if (!f || this.d.demarches.includes(id + m)) return null; this.d.demarches.push(id + m); const o = this.offre(m, Math.max(1, Math.min(4, this.c.niveau(m) + 1)), structuredClone(f)); o.titre = `${f.nom} (vu sur place)`; o.budget = Math.round((o.budget * 1.15) / 5) * 5; o.exp = this.now + JOUR * 3; this.d.offres.unshift(o); return o; }

  /** Ce que vaut une candidature : le prix et le message comptent. */
  private juge(o: Offre, prix: number, msg: string) {
    const t = sans(msg), k = prix / o.budget, mots = t.split(/\s+/).filter(Boolean).length; let s = 0.42, r = ''; const premier = !this.liste.some((a) => a.m === o.m);
    if (/idiot|debile|con\b|merde|nul\b/.test(t)) return { s: 0, r: 'Charmant. Je vais chercher ailleurs.' }; if (/bonjour|salut|bonsoir|hello/.test(t)) s += 0.08; else r ||= 'Même pas bonjour ?'; if (t.includes(sans(o.f.nom)) || sans(o.f.type).split(' ').some((w) => w.length > 4 && t.includes(w)) || t.includes(sans(o.f.patron))) s += 0.2; else r ||= 'Ton message aurait pu être envoyé à n’importe qui.';
    if (/demain|jour|delai|vite|rapide|heure|semaine/.test(t)) s += 0.08; if (mots >= 8) s += 0.12; else r ||= 'Trois mots, c’est un peu court pour me convaincre.'; if (k <= 0.7) { s += 0.12; } else if (k <= 1) s += 0.12; else if (k <= 1.2) { s -= 0.16; r = `J’ai trouvé moins cher : mon budget, c’était ${eur(o.budget)}.`; } else { s -= 0.6; r = `${eur(prix)} ? J’avais écrit ${eur(o.budget)}.`; }
    const rep = this.reputation(o.m); if (rep) s += (rep - 3.4) * 0.12; s -= Math.max(0, o.niv - this.c.niveau(o.m) - 1) * 0.3; if (premier && k <= 1.05) s = 1; if (!r) r = 'J’ai choisi quelqu’un qui avait déjà fait un projet comme le mien.'; return { s, r };
  }
  propose(o: Offre, prix: number, msg: string) { const J = this.juge(o, prix, msg); o.etat = 'envoyee'; o.prix = prix; o.score = J.s; o.retour = J.r; o.repT = this.now + 5 + Math.random() * 13; this.c.g.save(); }
  private repond(o: Offre) {
    const i = this.d.offres.indexOf(o); if (Math.random() > o.score!) { o.etat = 'refusee'; o.exp = this.now + 420; this.notif(o.f.patron, 'Non merci. ' + o.retour); return; } this.d.offres.splice(i, 1);
    const f = structuredClone(o.f), D = des(o.id * 77), S = D.r(), sur: Affaire['surprise'] = o.niv === 1 ? (S < 0.55 ? 'change' : null) : S < 0.4 ? 'change' : S < 0.7 ? (o.m === 'web' ? 'ajout' : 'change') : S < 0.88 ? 'avance' : null, t = this.now, fin = (Math.floor(t / JOUR) + o.jours) * JOUR + 20 * 60;
    const a: Affaire = { id: o.id, m: o.m, niv: o.niv, f, f0: structuredClone(f), cles: o.cles, prix: o.prix!, limite: fin, etape: o.m === 'web' ? 'maquette' : 'travail', prochain: 0, mails: [], vus: 0, humeur: 3, tours: 0, coche: [], surprise: sur, surpriseT: o.m === 'video' ? t + 25 + D.r() * 30 : 0, montage: o.montage };
    this.d.affaires.unshift(a); this.ecrit(a, this.briefe(a));
  }
  /** Le mail qui explique tout. */
  private briefe(a: Affaire) {
    const f = a.f, tete = `${f.caractere === 'cool' ? 'Super !' : 'Bonjour,'} c’est d’accord pour ${eur(a.prix)}, on y va ensemble.`; if (a.m === 'web') return `${tete}\n\nCe qu’il me faut :\n${a.cles.map((k) => '• ' + BESOINS[k].dit(f)).join('\n')}\n\nPour le style : ${f.gout} Montre-moi d’abord une maquette.\n\nIl me le faut pour ${this.quand(a.limite)}. ${FIN[f.caractere]}\n${f.patron}`;
    const B = a.montage!.brief; return `${tete}\n\nJe t’ai mis ${a.montage!.rushs.length} rushs dans le dossier. Le sujet : ${B.sujet}.\n\n• Entre ${B.min} et ${B.max} secondes, ${B.format === 'vertical' ? 'en vertical (pour les téléphones)' : 'à l’horizontale'}.\n• On doit absolument voir « ${a.montage!.rushs[B.garde].nom} ».\n• Le texte « ${B.titre} » à un moment.${B.fin ? `\n• À la fin, on lit « ${B.fin} ».` : ''}\n• Une musique ${STYLES[B.musique].mot}.\n\nAttention, certains passages sont ratés, je filme avec mon téléphone. Coupe-les.\n\nIl me la faut pour ${this.quand(a.limite)}. ${FIN[f.caractere]}\n${f.patron}`;
  }

  // ---------- Tout de suite : des clients qui attendent, on accepte, on livre ----------
  /** L'ordinateur s'allume : au moins trois clients attendent. */
  attente(m: Bureau) { const n = this.c.niveau(m); for (let k = 0; k < 6 && this.offres.filter((o) => o.m === m && o.etat === 'libre').length < 3; k++) this.d.offres.push(this.offre(m, Math.max(1, Math.min(4, n + (k === 2 ? 1 : 0))))); }
  accepte(o: Offre): Affaire {
    const i = this.d.offres.indexOf(o); if (i >= 0) this.d.offres.splice(i, 1); const f = structuredClone(o.f), t = this.now;
    const a: Affaire = { id: o.id, m: o.m, niv: o.niv, f, f0: structuredClone(f), cles: o.cles, prix: o.budget, limite: (Math.floor(t / JOUR) + o.jours + 1) * JOUR + 20 * 60, etape: 'travail', prochain: 0, mails: [], vus: 0, humeur: 4, tours: 0, coche: [], surprise: null, surpriseT: 0, montage: o.montage, code: o.m === 'web' ? moderne(f) : undefined };
    a.mails.push({ t, txt: o.m === 'web' ? `Merci ! Ce qu’il me faut :\n${a.cles.map((k) => '• ' + BESOINS[k].dit(f)).join('\n')}\n\n${f.gout}\n${f.patron}` : this.briefe(a) }); a.vus = a.mails.length; this.d.affaires.unshift(a); this.c.g.save(); return a;
  }
  /** Ce que le client dit de ton site, et ce qu'il paie. */
  juge2(a: Affaire, b: Bilan): { dit: string; prix: number; note: number; manque: number } {
    const ko = a.cles.filter((k) => !b.res[k]), A = b.allure, illisible = !A || A.contraste < 2.6, fait = a.cles.filter((k) => b.res[k] && k !== 'titre');
    if (ko.length || illisible) {
      const L = ko.slice(0, 2).map((k) => BESOINS[k].rate(a.f)); if (!A) L.unshift('La page ne s’ouvre pas chez moi.'); else if (illisible) L.push('Il y a un texte que je n’arrive pas à lire : sa couleur se confond avec le fond.');
      const part = Math.max(0.25, 1 - (ko.length / Math.max(1, a.cles.length)) * 0.8 - (illisible ? 0.15 : 0)); return { dit: `${fait.length ? `${BRAVO[fait[0]] ?? 'C’est un bon début.'} Mais… ` : ''}${L.join(' ')}`, prix: Math.round(a.prix * part), note: Math.max(1, Math.min(4, 5 - ko.length)), manque: ko.length || 1 };
    }
    const extras = (['photo', 'menu', 'sombre', 'faq'] as Cle[]).filter((k) => !a.cles.includes(k) && b.res[k]), tard = this.now > a.limite;
    const mots = fait.slice(-2).map((k) => BRAVO[k]).filter(Boolean).join(' '), plus = extras.length ? ` Et tu as ajouté ${extras.map((k) => BESOINS[k].nom.toLowerCase()).join(' et ')} sans que je le demande : je rajoute un petit bonus !` : '';
    return { dit: `Tout y est ! ${mots}${plus}${A!.contraste < 4 ? ' Juste un texte un peu pâle.' : ''}${tard ? ' Dommage pour le retard.' : ''}`, prix: Math.round(a.prix * (1 + Math.min(2, extras.length) * 0.1) * (tard ? 0.85 : 1)), note: A!.contraste < 4 || tard ? 4 : 5, manque: 0 };
  }
  livreVite(a: Affaire, b: Bilan) {
    const J = this.juge2(a, b); a.etape = 'fini'; a.enPanne = false; a.question = undefined; a.prochain = a.surpriseT = 0; a.note = J.note; a.avis = J.dit.slice(0, 120); a.fin = this.now; a.prix = J.prix;
    this.info(a, `Payé : ${eur(J.prix)}. ${a.f.patron} : « ${J.dit} »`); this.c.gagne('web', J.prix, Math.round(XP[a.niv - 1] * (0.6 + J.note / 8)), `Site : ${a.f.nom}`);
    for (const x of this.liste.filter(passe).slice(14)) this.d.affaires.splice(this.d.affaires.indexOf(x), 1); this.c.g.save(); return J;
  }

  // ---------- Les mails ----------
  private notif(de: string, txt: string) { this.c.notif(de, txt); }
  private ecrit(a: Affaire, txt: string) { a.mails.push({ t: this.now, txt }); this.notif(a.f.patron, txt.replace(/\s+/g, ' ').slice(0, 90)); }
  private info(a: Affaire, txt: string) { a.mails.push({ t: this.now, txt, info: true }); a.vus = a.mails.length; }
  /** Le joueur écrit librement à son client. */
  message(a: Affaire, txt: string) {
    a.mails.push({ moi: true, t: this.now, txt }); a.vus = a.mails.length; const t = sans(txt), f = a.f; let r = '';
    if (/connard|merde|idiot|debile|ta gueule|nul\b/.test(t)) { a.humeur--; r = 'Je vais faire comme si je n’avais pas lu. Restons professionnels.'; }
    else if (passe(a)) r = /merci|plaisir/.test(t) ? 'C’est moi qui remercie !' : 'Notre projet est terminé, mais je garde ton contact !';
    else if (/temps|delai|retard|report|plus tard|repousse|demain/.test(t)) { if (a.report) r = 'Je t’ai déjà donné du temps. Cette fois, il me le faut.'; else { a.report = true; a.limite += 720; r = f.caractere === 'presse' ? `Ça ne m’arrange pas du tout. Bon. ${cap(this.quand(a.limite))}, pas une minute de plus.` : `Merci de prévenir, c’est honnête. Je te laisse jusqu’à ${this.quand(a.limite)}.`; } }
    else if (/style|couleur|gout|ambiance|maquette/.test(t) && a.m === 'web') r = f.gout; else if (/horaire|heure/.test(t) && a.m === 'web') r = `Les horaires : ${f.horaires}.`; else if (/prix|tarif/.test(t) && a.m === 'web') r = `Les prix : ${f.prix.map(([n, p]) => `${n} ${eur(p)}`).join(', ')}.`; else if (/adresse|telephone|numero/.test(t)) r = `${cap(f.adresse)}, et mon numéro : ${f.tel}.`; else if (/slogan/.test(t)) r = `« ${f.slogan} ».`;
    else if (/musique/.test(t) && a.montage) r = `Une musique ${STYLES[a.montage.brief.musique].mot}, comme je te disais.`; else if (/argent|payer|paiement|paye|euros?/.test(t)) r = a.etape === 'paiement' ? 'Oui, oui, ça arrive.' : `On a dit ${eur(a.prix)}. Je paie à la livraison.`; else if (/fini|pret|termine|livr/.test(t)) r = 'Super ! Envoie-le-moi, je regarde tout de suite.'; else if (/bonjour|salut|ca va/.test(t)) r = 'Bonjour ! Alors, ça avance ?'; else if (/merci/.test(t)) r = 'De rien !'; else r = pick(['D’accord, je te fais confiance.', 'Je ne suis pas sûr de comprendre, mais fais au mieux.', 'C’est toi l’expert !']);
    setTimeout(() => this.ecrit(a, r), 1500 + Math.random() * 2500);
  }
  /** Les choix qu'un client te laisse. */
  choix(a: Affaire): [string, string][] {
    if (a.question === 'ajout') return [['oui', 'D’accord, c’est offert'], ['prix', `D’accord, pour ${eur(this.plus(a))} de plus`], ['non', 'Non, ce n’était pas prévu']]; if (a.question === 'avance') return [['prix', `Oui, contre ${eur(this.plus(a))} de plus`], ['oui', 'Oui, sans supplément'], ['non', 'Non, on garde la date']];
    if (a.question === 'retard') return [['doux', 'Relancer gentiment'], ['ferme', 'Relancer fermement']]; if (a.question === 'entretien') return [['oui', 'D’accord, 3 € par jour'], ['non', 'Non merci']]; return [];
  }
  private plus(a: Affaire) { return Math.max(10, Math.round((a.prix * 0.2) / 5) * 5); }
  tranche(a: Affaire, k: string) {
    const q = a.question, e = this.plus(a), L = this.choix(a).find((x) => x[0] === k); if (!q || !L) return; a.question = undefined; a.mails.push({ moi: true, t: this.now, txt: L[1] + '.' }); a.vus = a.mails.length; let r = '';
    if (q === 'ajout') { if (k === 'non') { r = 'Bon, je comprends. Tant pis.'; if (Math.random() < 0.4) a.humeur -= 0.5; } else { a.cles.push(a.ajout!); if (k === 'prix') { a.prix += e; r = `Ça marche, on passe à ${eur(a.prix)}.`; } else { a.humeur += 0.7; r = 'Oh, merci ! Je m’en souviendrai.'; } } }
    if (q === 'avance') { if (k === 'non') { a.humeur -= 0.5; r = 'Je me débrouillerai autrement, alors. On garde la date.'; } else { a.limite = Math.max(this.now + 420, a.limite - 600); if (k === 'prix') { a.prix += e; r = `Marché conclu : ${eur(a.prix)}, et je le reçois ${this.quand(a.limite)}.`; } else { a.humeur += 0.7; r = `Tu me sauves ! ${cap(this.quand(a.limite))}, donc.`; } } }
    if (q === 'retard') { a.prochain = this.now + (k === 'ferme' ? 6 : 25); a.humeur -= k === 'ferme' ? 0.3 : 0; r = k === 'ferme' ? 'Oh là, d’accord, je m’en occupe tout de suite.' : 'Ah oui, pardon, j’avais oublié ! Je fais ça dans l’heure.'; }
    if (q === 'entretien') { a.entretien = k === 'oui'; r = k === 'oui' ? 'Parfait. Si ça casse, je t’écris !' : 'Pas de souci.'; } setTimeout(() => this.ecrit(a, r), 1200); this.c.g.save();
  }

  // ---------- Le travail ----------
  regles(a: Affaire) { return Object.fromEntries(a.cles.map((k) => [k, BESOINS[k].regle(a.f)])) as Record<string, Regle>; }
  /** Envoie la maquette : le client dira si elle lui plaît. */
  maquette(a: Affaire, m: Maquette) { a.maq = m; a.etape = 'attente'; a.prochain = this.now + 4 + Math.random() * 6; a.mails.push({ moi: true, t: this.now, txt: 'Voici une première maquette. Qu’en dis-tu ?' }); a.vus = a.mails.length; a.res = undefined; this.c.g.save(); }
  /** Envoie la page : bilan de l'essai fait dans un vrai cadre. */
  envoieWeb(a: Affaire, b: Bilan) {
    const ko = a.cles.filter((k) => !b.res[k]).map((k) => BESOINS[k].rate(a.f)), A = b.allure; let malus = 0, mieux = ''; if (!A) ko.unshift('La page ne s’ouvre pas chez moi. Tout est blanc.');
    else { if (A.contraste < 2.6) ko.push('Il y a un texte que je n’arrive pas à lire : sa couleur se confond avec le fond.'); else if (A.contraste < 4) { malus += 0.3; mieux = 'un texte est un peu pâle'; } if (A.bord < 6) { malus += 0.3; mieux ||= 'le texte colle au bord de l’écran'; } if (A.titre < 1.4) { malus += 0.2; mieux ||= 'le titre pourrait être plus grand'; } }
    this.envoi(a, ko, malus, mieux);
  }
  envoieVideo(a: Affaire) { const A = audience(a.montage!); this.envoi(a, critique(a.montage!), A.garde > 55 ? 0 : A.garde > 40 ? 0.3 : 0.8, A.garde > 55 ? '' : 'on décroche un peu avant la fin'); }
  private envoi(a: Affaire, ko: string[], malus: number, mieux: string) { a.res = { ko, malus, mieux }; a.etape = 'attente'; a.prochain = this.now + (a.enPanne ? 4 : 6) + Math.random() * 10; a.tours++; a.mails.push({ moi: true, t: this.now, txt: a.enPanne ? 'C’est réparé, tu peux regarder.' : a.tours === 1 ? 'C’est prêt ! Tu peux regarder.' : 'J’ai corrigé. Et maintenant ?' }); a.vus = a.mails.length; this.c.g.save(); }

  private regarde(a: Affaire) {
    const f = a.f, R = a.res; a.prochain = 0;
    if (!R) { const p = a.maq!.palette as Faits['aime'][number]; if (f.deteste.includes(p)) { a.humeur -= 0.5; a.etape = 'maquette'; this.ecrit(a, `Hmm, non. ${pick(['Ça ne me ressemble pas du tout.', 'On dirait le site de quelqu’un d’autre.'])} ${f.gout}`); return; } const bien = f.aime.includes(p); if (!bien) a.humeur -= 0.3; a.etape = 'travail'; a.code = squelette(f, a.maq!); a.surpriseT = this.now + 20 + Math.random() * 40; this.ecrit(a, bien ? pick(['J’adore ! C’est exactement l’ambiance. Tu peux coder.', 'Oui ! On dirait déjà ma maison. Vas-y, code.']) : 'Ce n’est pas ce que j’imaginais, mais ça passe. Tu peux coder.'); return; }
    if (R.ko.length) { a.etape = 'travail'; a.humeur -= a.tours > 1 ? 0.6 : 0.25; const L = R.ko.slice(0, a.f.caractere === 'exigeant' ? 3 : 2); this.ecrit(a, `${a.tours > 2 ? 'Bon… encore un souci.' : pick(['J’ai regardé.', 'C’est bien parti !', 'Merci ! Quelques remarques.'])}\n\n${L.map((x) => '• ' + x).join('\n')}${R.ko.length > L.length ? '\n\nEt je crois qu’il manque encore des choses, relis mon premier mail.' : ''}`); return; }
    if (a.enPanne) { a.enPanne = false; a.etape = 'fini'; const e = a.entretien ? 15 : 30; this.ecrit(a, `Ça remarche ! Merci d’avoir fait vite. Je t’envoie ${eur(e)} pour le dérangement.`); this.c.gagne(a.m, e, 10, `Dépannage : ${f.nom}`); a.panne = undefined; return; }
    // Il a changé d'avis juste avant de valider : ça arrive.
    if (a.surprise === 'change') { a.surprise = null; if (this.change(a, 'C’est très bien ! Juste une chose… ')) { a.etape = 'travail'; return; } } a.surprise = null; this.livre(a);
  }
  /** Le client change une information en cours de route. */
  private change(a: Affaire, debut: string) {
    const f = a.f, D = des(a.id * 5 + 3); if (a.m === 'video') { const B = a.montage!.brief, i = a.montage!.rushs.findIndex((_r, k) => k !== B.garde && a.montage!.rushs[k].s === 'face'); if (B.sans === null && i >= 0 && D.r() < 0.5) { B.sans = i; this.ecrit(a, `${debut}La personne qui parle dans « ${a.montage!.rushs[i].nom} » ne veut plus apparaître. Il ne faut plus du tout ce rush.`); return true; } const S = (Object.keys(STYLES) as Style[]).filter((s) => s !== B.musique); B.musique = S[D.n(S.length)]; this.ecrit(a, `${debut}J’ai fait écouter à ma sœur : finalement, il me faut une musique ${STYLES[B.musique].mot}.`); return true; }
    const L: Cle[] = (['horaires', 'prix', 'slogan', 'tel', 'adresse'] as Cle[]).filter((k) => a.cles.includes(k)); if (!L.length) return false; const k = D.un(L);
    if (k === 'horaires') { f.horaires = f.horaires.replace(/(\d+)h(\d*)(?!.*\d+h)/, (_m, h, m) => `${(+h + 1) % 24}h${m}`); this.ecrit(a, `${debut}Mes horaires changent. C’est maintenant : ${f.horaires}.`); } else if (k === 'prix') { const p = f.prix[0]; p[1] = Math.round((p[1] * 1.1 + 0.5) * 2) / 2; this.ecrit(a, `${debut}Tout augmente… ${p[0]} passe à ${eur(p[1])}.${a.cles.includes('calcul') ? ' Le calcul du total aussi, du coup.' : ''}`); } else if (k === 'slogan') { f.slogan = pick(['Simple, bon, et juste à côté', 'On vous attendait', 'Venez comme vous êtes venus la dernière fois']); this.ecrit(a, `${debut}J’ai réfléchi toute la nuit : le nouveau slogan, c’est « ${f.slogan} ».`); } else if (k === 'tel') { f.tel = f.tel.replace(/\d\d$/, String(10 + D.n(89))); this.ecrit(a, `${debut}J’ai changé de numéro ! C’est le ${f.tel}.`); } else { f.adresse = `${3 + D.n(50)} rue du Lavoir`; this.ecrit(a, `${debut}On déménage ! La nouvelle adresse : ${f.adresse}.`); } return true;
  }
  private livre(a: Affaire) {
    a.etape = 'paiement'; const R = a.res!, n = Math.max(1, Math.min(5, Math.round((2.2 + a.humeur * 0.95 - R.malus - (a.tard ? 0.7 : 0)) * 2) / 2)); a.note = n; a.fin = this.now; if (a.m === 'video') { const A = audience(a.montage!); a.courbe = A.courbe; a.vues = Math.round((300 + 900 * a.niv ** 2) * (A.garde / 50) ** 2 * (0.7 + Math.random() * 0.8)); }
    a.avis = n >= 4.5 ? pick(['Rapide, à l’écoute, et le résultat est superbe. Je recommande !', 'Je n’y connais rien et tout a été simple. Bravo.', 'Exactement ce que je voulais, même mieux.']) : n >= 3.5 ? `Bon travail.${R.mieux ? ` Un détail : ${R.mieux}.` : ' Quelques allers-retours, mais on y est arrivé.'}` : n >= 2.5 ? 'Correct. Il a fallu répéter plusieurs fois la même chose.' : 'Fatigant. Le résultat est là, mais à quel prix…';
    const tard = !!this.liste.some((x) => x !== a && x.note) && Math.random() < 0.22; this.ecrit(a, tard ? `C’est parfait, on le met en ligne ! Pour l’argent… je te paie très bientôt, promis.` : `C’est parfait, on ${a.m === 'web' ? 'met le site en ligne' : 'publie la vidéo'} ! Je t’envoie ${eur(a.prix)} tout de suite.`); if (tard) { a.prochain = 0; a.surpriseT = this.now + 45; } else a.prochain = this.now + 2;
  }
  private paie(a: Affaire) {
    a.etape = 'fini'; a.prochain = a.surpriseT = 0; this.c.gagne(a.m, a.prix, Math.round(XP[a.niv - 1] * (0.6 + a.note! / 8)), `${a.m === 'web' ? 'Site' : 'Vidéo'} : ${a.f.nom}`); this.info(a, `Payé : ${eur(a.prix)}. Avis : ${'★'.repeat(Math.floor(a.note!))}${a.note! % 1 ? '½' : ''} « ${a.avis} »`);
    if (a.m === 'web') { const L = this.liste.filter((x) => x.m === 'web' && x.etape === 'fini').length; if (/function/.test(a.code?.js ?? '') && Math.random() < 0.45) a.panne = this.now + 500 + Math.random() * 1500; if (L >= 2 && a.note! >= 4 && !this.liste.some((x) => x.question === 'entretien') && Math.random() < 0.6) a.surpriseT = this.now + 60; }
    const F = this.liste.filter(passe); for (const x of F.slice(14)) this.d.affaires.splice(this.d.affaires.indexOf(x), 1); this.c.g.save();
  }
  /** Quelque chose casse après la mise en ligne. */
  private casse(a: Affaire) {
    const c = a.code!; const noms = [...c.js.matchAll(/function\s+([\w$]+)\s*\(/g)].map((m) => m[1]).filter((n) => c.html.includes(n + '(')); a.panne = undefined; if (!noms.length) return; const n = pick(noms), ids = [...c.js.matchAll(/getElementById\(["']([^"']+)["']\)/g)].map((m) => m[1]);
    if (Math.random() < 0.5 || !ids.length) c.js = c.js.replace(new RegExp(`function\\s+${n.replace(/\$/g, '\\$&')}\\b`), `function ${n.slice(0, -1)}`); else { const i = pick(ids); c.js = c.js.replace(`"${i}"`, `"${i}s"`); }
    a.enPanne = true; a.etape = 'travail'; a.tours = 0; a.limite = this.now + JOUR; this.ecrit(a, `Au secours ! Depuis ce matin, un bouton ne marche plus sur le site. Mon neveu a « regardé le code »… Tu peux réparer ? Je te dédommage, bien sûr.`);
  }

  // ---------- Le temps qui passe (une fois par minute du jeu) ----------
  minute() {
    const t = this.now, h = this.c.g.clock.hour, m = this.d.m; if ((m === 'web' || m === 'video') && this.d.jour !== this.c.g.clock.day && h >= 8) { this.d.jour = this.c.g.clock.day; const premier = !this.d.offres.length && !this.liste.length; this.annonces(m); if (!premier) this.notif('Clients', 'De nouveaux clients ce matin.'); }
    for (const o of [...this.d.offres]) { if (o.etat === 'envoyee') { if (t >= o.repT!) this.repond(o); } else if (t > o.exp) this.d.offres.splice(this.d.offres.indexOf(o), 1); }
    for (const a of [...this.liste]) {
      if (a.etape === 'attente' && t >= a.prochain) this.regarde(a); else if (a.etape === 'paiement') { if (a.prochain && t >= a.prochain) this.paie(a); else if (!a.prochain && !a.question && t > a.surpriseT) { a.question = 'retard'; this.info(a, `${a.f.patron} n’a toujours pas payé les ${eur(a.prix)}.`); this.notif(a.f.nom, `${a.f.patron} n’a toujours pas payé.`); } }
      else if (a.etape === 'fini') { if (a.panne && t > a.panne && h > 8 && h < 20) this.casse(a); else if (a.surpriseT && t > a.surpriseT && a.m === 'web' && a.entretien === undefined && !a.question) { a.surpriseT = 0; a.question = 'entretien'; this.ecrit(a, 'Dis, je ne veux plus m’inquiéter pour mon site. Si tu t’en occupes quand ça casse, je te paie 3 € par jour. Ça te va ?'); } }
      if (a.etape !== 'travail' && a.etape !== 'maquette') continue;
      if (a.surpriseT && t > a.surpriseT && a.etape === 'travail' && !a.enPanne && a.surprise) { const s = a.surprise; a.surpriseT = 0; if (s === 'change' && Math.random() < 0.6) { a.surprise = null; this.change(a, 'Au fait ! '); } else if (s === 'ajout' && a.m === 'web') { a.surprise = null; const L = PAR_NIV(Math.min(a.niv, 3)).filter((k) => !a.cles.includes(k) && k !== 'menu'); if (L.length) { a.ajout = pick(L); a.question = 'ajout'; this.ecrit(a, `J’ai eu une idée sous la douche. Tu pourrais ajouter ça ?\n\n• ${BESOINS[a.ajout].dit(a.f)}\n\nCe n’était pas prévu, je sais…`); } } else if (s === 'avance' && a.limite - t > 1000) { a.surprise = null; a.question = 'avance'; this.ecrit(a, 'Petit problème : j’en ai besoin plus tôt que prévu. C’est possible ?'); } }
      if (t > a.limite) { if (a.enPanne) { a.enPanne = false; a.etape = 'fini'; a.note = Math.max(1, (a.note ?? 4) - 1); a.entretien = false; this.ecrit(a, 'J’ai demandé à quelqu’un d’autre de réparer. Dommage, j’étais content de toi.'); } else if (!a.tard) { a.tard = true; a.humeur -= 0.5; a.limite = t + 720; this.ecrit(a, `C’était pour aujourd’hui… Je te laisse jusqu’à ${this.quand(a.limite)}. Après, je cherche quelqu’un d’autre.`); } else { a.etape = 'perdu'; a.note = 1; a.fin = t; a.avis = 'Jamais livré.'; a.question = undefined; this.ecrit(a, 'J’ai attendu, j’ai prévenu. J’ai pris quelqu’un d’autre. Bonne continuation.'); } }
    }
    if (this.d.jourEntretien !== this.c.g.clock.day && h >= 9) { this.d.jourEntretien = this.c.g.clock.day; const n = this.liste.filter((a) => a.entretien && !a.enPanne).length; if (n) this.c.gagne('web', n * 3, 0, `Entretien de ${n} site${n > 1 ? 's' : ''}`); }
  }
}
