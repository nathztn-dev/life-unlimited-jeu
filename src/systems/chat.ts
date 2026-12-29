// Le chat écrit : près d'un habitant, Entrée ouvre une zone de saisie. Il répond selon ce que tu écris, qui il est et ce qui s'est passé.
import { GOUTS, MOTIFS, REP, simplifie, type Intent } from '../data/dialogue';
import { accorde, BOULOT, HISTOIRES, reg, tire } from '../data/paroles';
import { ARTICLES } from '../data/articles';
import { heure } from '../data/lessons';
import type { Npc } from '../entities/npc';
import type { Game } from '../game';
import { NOMS } from './meteo';
import { Demandes } from './demandes';
import { Ia } from './ia';
import type { Causeur } from './causeurs';
import { teinte } from './telephone';

const JEUNES_ELEVES = ['adam', 'chloe', 'fig1', 'fig2', 'fig3', 'fig4', 'fig5', 'theo', 'sofia'];
const LIEUX: [RegExp, string, string][] = [
  [/boulang|pain/, 'boulangerie', 'La boulangerie, La Mie Dorée, sur la place'], [/superette|supermarche|courses|magasin|epicerie/, 'superette', 'La supérette du Marché, sur la place'], [/restaurant|resto|manger/, 'restaurant', 'Le Tilleul, le restaurant de la place'], [/vetement|habits|boutique|fil/, 'mode', 'Fil & Coton, sur la place'],
  [/ecole|lycee|college|classe/, 'ecole', 'L’École des Tilleuls'], [/colis|consigne|livraison/, 'consigne', 'La consigne à colis, au milieu de la place'], [/parc/, 'parc', 'Le parc'], [/chez moi|maison/, 'maison', 'Ta maison'], [/aeroport|navette|avion|plage|mer\b/, 'aeroport', 'La navette pour l’aéroport, en face de ton jardin'], [/place|fontaine/, 'consigne', 'La place du Marché'],
];
const REDOUBLE = 'Dix-neuf ans, comme toi. J’ai raté ma seconde à l’époque, alors je la refais au cours pour adultes.';
const AGES: Record<string, string> = { ...Object.fromEntries(['adam', 'chloe', 'fig1', 'fig2', 'fig3', 'fig4', 'fig5'].map((i) => [i, REDOUBLE])), lena: 'Vingt ans. Et je dors comme si j’en avais quatre-vingts.', noah: 'Vingt ans tout rond.' };
const PROFS: Record<string, string> = { paul: 'les maths', helene: 'le français et l’anglais', marc: 'l’histoire et les SES', ines: 'la SVT et la physique' };
const CONSEILS: [RegExp, string][] = [
  [/math/, 'En maths, refais les exemples du cours sans regarder, puis vérifie. C’est là que ça rentre.'], [/francais/, 'En français, cite toujours le texte et dis quel effet ça produit.'], [/histoire|geo/, 'En histoire, fais une frise avec cinq dates, pas plus, et raconte-la à voix haute.'], [/svt/, 'En SVT, un schéma vaut dix lignes. Refais-le de mémoire.'], [/ses/, 'En SES, apprends les définitions et trouve un exemple pour chacune.'], [/anglais/, 'En anglais, dix mots par jour, à voix haute. Pas cent la veille.'], [/physique|chimie/, 'En physique-chimie, écris toujours la formule et les unités avant de calculer.'], [/./, 'Relis le soir même, puis deux jours après. Et dors, ça compte.'],
];

/** Ici, c'est toujours le jeu qui répond : une vraie action, ou une information exacte. Pour le reste, l'IA prend la parole si elle est branchée. */
const DU_JEU: Intent[] = ['partir', 'suivre', 'attendre', 'mener', 'ou_qui', 'lieu', 'cours', 'note', 'prix', 'heure', 'jour', 'meteo', 'argent', 'donner', 'travail', 'invite', 'aeroport_q', 'age', 'drague', 'couple', 'bye'];

export class Chat {
  readonly ia: Ia; /** La réponse trouvée peut être remplacée par celle de l'IA. */ private libre = false; private tour = 0; readonly demandes: Demandes; ouvert: Npc | null = null; private el: HTMLElement | null = null; private champ!: HTMLInputElement; private fil!: HTMLElement;
  private dernier = new Map<string, number>(); private insultes = new Map<string, { n: number; t: number }>(); private rien = 0; /** Ce qui s'est déjà dit, par personne (le temps d'une partie ouverte). */ private passe = new Map<string, [string, string, boolean][]>(); /** À qui tu parles au micro, sans fenêtre ouverte. */ private oral: Npc | null = null;
  dire(n: Npc, texte: string) { this.oral = n; this.fil ??= document.createElement('div'); this.tient(n, 8); this.envoie(texte); }
  constructor(private g: Game) { this.demandes = new Demandes(g); this.ia = new Ia(g); }

  /** L'habitant à qui l'on peut écrire : le plus proche, visible et réveillé. */
  get proche(): Npc | null {
    const p = this.g.player.pos; let best: Npc | null = null, d0 = 2.8;
    if (!this.g.loin) for (const n of this.g.npcs.list) { if (n.hidden || n.life?.asleep) continue; const d = n.pos.distanceTo(p); if (d < d0) { d0 = d; best = n; } }
    for (const c of this.g.causeurs) { const d = c.pos.distanceTo(p); if (d < d0 && !c.hidden && c.libre) { d0 = d; best = c as unknown as Npc; } } return best;
  }
  /** La personne que désigne cette chose « Parler à… » (null si elle propose autre chose). */
  parleur(aim: unknown): Npc | null {
    const n = this.g.npcs.list.find((k) => k.aim === aim); if (n) return n.hidden || n.life?.asleep || this.g.mission.data.etape === 1 ? null : n;
    const c = this.g.causeurs.find((k) => k.aim === aim); return c && !c.hidden && c.libre ? (c as unknown as Npc) : null;
  }
  /** Celui qu'on a visé, avant le plus proche. */ vise: Npc | null = null;

  ouvre(n: Npc) {
    this.ferme(); this.ouvert = n; const g = this.g; g.input.down.clear();
    const d = document.createElement('div'); d.className = 'chat'; d.innerHTML = '<header><i class="rond"></i><span><b></b><small></small></span><button class="x" aria-label="Fermer">✕</button></header><div class="fil"></div><div class="saisie"><input type="text" maxlength="120" autocomplete="off" spellcheck="false" enterkeyhint="send"><button class="envoi" aria-label="Envoyer">↑</button></div><small class="aide">Entrée : envoyer · Échap : fermer</small>'; g.hud.root.append(d); this.el = d;
    this.fil = d.querySelector('.fil')!; this.champ = d.querySelector('input')!; this.entete(n);
    if (this.ia.url) { const a = document.createElement('p'); a.className = 'avert'; a.textContent = 'Une IA répond : n’écris pas de vraies infos personnelles.'; this.fil.append(a); }
    for (const [qui, t, moi] of this.passe.get(n.p.id) ?? []) this.bulle(qui, t, moi);
    const envoyer = () => { const t = this.champ.value.trim(); if (!t) return false; this.champ.value = ''; this.envoie(t); return true; };
    for (const b of d.querySelectorAll('button')) b.addEventListener('pointerdown', (e) => e.preventDefault()); // le clavier reste ouvert
    d.querySelector<HTMLElement>('.x')!.onclick = () => this.ferme(); d.querySelector<HTMLElement>('.envoi')!.onclick = envoyer;
    this.champ.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { this.ferme(); return; } if (e.key !== 'Enter') return; e.preventDefault(); if (!envoyer()) this.ferme(); });
    this.champ.addEventListener('keyup', (e) => e.stopPropagation()); this.tient(n, 8); this.champ.focus(); setTimeout(() => this.champ.focus(), 30);
  }
  ferme() { if (!this.ouvert) return; this.ouvert = null; this.el?.remove(); this.el = null; this.g.input.down.clear(); }
  private tient(n: Npc, s: number) { n.greet = Math.max(n.greet, s); if (n.act !== 'sit') n.pause = Math.max(n.pause, s); }

  /** Appelé à chaque image tant que la zone est ouverte. */
  controls() {
    const n = this.ouvert!, G = this.g; G.hud.setAim(false); G.hud.setKeys([]);
    if (n.hidden || n.pos.distanceTo(G.player.pos) > 4.6 || (G.loin && !(n as unknown as Causeur).simple)) { this.ferme(); return; }
    this.tient(n, 1); if (G.input.hit('Mouse0')) this.champ.focus(); if (G.input.hitRaw('Escape')) this.ferme();
  }

  /** En haut de la fenêtre : à qui l'on écrit. Tant qu'on ne s'est jamais parlé, pas de nom. */
  private entete(n: Npc) {
    const d = this.el!, connu = !!n.mem.talks, r = d.querySelector<HTMLElement>('header .rond')!; r.textContent = connu ? n.p.name.replace(/^l[ae] /, '')[0].toUpperCase() : '?'; r.style.background = connu ? teinte(n.p.id) : '#55585e';
    d.querySelector('header b')!.textContent = connu ? n.p.name : 'Nouvelle rencontre'; d.querySelector('header small')!.textContent = 'Juste à côté de toi'; this.champ.placeholder = `Écris à ${connu ? n.p.name : 'cette personne'}…`;
  }
  private bulle(qui: string, t: string, moi = false) { const l = document.createElement('p'); if (moi) l.className = 'moi'; const b = document.createElement('b'); b.textContent = qui + ' '; l.append(b, t); this.fil.append(l); while (this.fil.children.length > 30) this.fil.firstChild!.remove(); this.fil.scrollTop = 1e6; return l; }
  private ligne(qui: string, t: string, moi = false) { const id = (this.ouvert ?? this.oral)!.p.id, P = this.passe.get(id) ?? []; P.push([qui, t, moi]); if (P.length > 16) P.shift(); this.passe.set(id, P); return this.bulle(qui, t, moi); }

  envoie(texte: string) {
    const n = this.ouvert ?? this.oral; if (!n) return; this.g.defis.parle(n.p.id); this.g.voix.tais(); n.tais(); this.g.voix.avec(n.p.id); this.ligne('Toi', texte, true); this.g.player.char.visage.parle = 0.4 + texte.length * 0.05;
    this.libre = false; const L = (n as unknown as Causeur).simple ? this.simple(n as unknown as Causeur, texte) : this.reponse(n, texte), tour = ++this.tour;
    if (!this.libre || !this.ia.active) { this.repond(n, texte, L); }
    else {
      const att = this.bulle(n.p.name, ''); att.className = 'ecrit'; att.innerHTML = '<i></i><i></i><i></i>'; this.tient(n, 13);
      void this.ia.demande(n, texte).then((R) => { att.remove(); if (n.hidden || n.pos.distanceTo(this.g.player.pos) > 6) return; this.repond(n, texte, R ?? L, tour !== this.tour); });
    }
    const g = this.g, m = n.mem; queueMicrotask(() => { if (this.ouvert === n) this.entete(n); }); if (g.clock.minutes - m.lastTalk > 45 && !m.stole.length && m.relation > -25) { m.lastTalk = g.clock.minutes; n.feel(4); g.needs.add('social', 12); } m.talks++;
  }

  /** Il parle (bulle et fil). `tard` : tu as déjà écrit autre chose, on n'écrit que dans le fil. */
  private repond(n: Npc, texte: string, L: string[], tard = false) {
    this.ia.retient(n, texte, L.join(' ')); if (!tard) { this.tient(n, 6); if (n.act !== 'sit') n.gestT = 2.5; n.dis([...L], 6); }
    if ((this.ouvert ?? this.oral) === n) for (const t of L) this.ligne(n.p.name, this.g.hud.mots(t));
  }

  /** Les autres visages : l'IA répond ; le jeu garde seulement ce qui ne doit pas déraper, et les au revoir. */
  private simple(c: Causeur, texte: string): string[] {
    const s = simplifie(texte), k = MOTIFS.filter(([, r]) => r.test(s)).map(([i]) => i)[0], n = c as unknown as Npc;
    if (k === 'age') return ['J’ai la vingtaine.'];
    if (k === 'drague' || k === 'couple') return [this.dit(n, 'drague_jeune')];
    if (k === 'bye') { setTimeout(() => { if (this.ouvert === n) this.ferme(); }, 1800); return [this.dit(n, 'bye')]; }
    this.libre = true; return [c.mots[Math.floor(Math.random() * c.mots.length)]];
  }

  private une(n: Npc, L: string[]) {
    const q = this.g.parole.qui(n), moi = this.g.parole.toi, f = q.femme;
    return accorde(tire(L), q, moi).replace(/\{n2\}/g, f ? 'e' : '').replace(/\{le2\}/g, f ? 'le' : '').replace(/\{se\}/g, moi ? 'se' : '').replace(/\{te\}/g, moi ? 'te' : '').replace(/\{le\}/g, moi ? 'la' : 'le').replace(/\{heure\}/g, heure(Math.round(this.g.clock.hour * 2) / 2 % 24)).replace(/\{jour\}/g, this.g.clock.dayName.toLowerCase());
  }
  private dit(n: Npc, cle: keyof typeof REP) { return this.une(n, REP[cle]![reg(n.p.id)]); }
  /** Ne compte qu'une fois par heure de jeu (pour ne pas monter la relation en répétant). */
  private neuf(n: Npc, cle: string) { const k = n.p.id + cle, t = this.g.clock.minutes, v = this.dernier.get(k) ?? -1e9; if (t - v < 60) return false; this.dernier.set(k, t); return true; }

  /** Ce que cette personne répond à ce texte. */
  reponse(n: Npc, texte: string): string[] {
    const g = this.g, s = simplifie(texte), id = n.p.id, R = reg(id), m = n.mem, trouve = MOTIFS.filter(([, r]) => r.test(s)).map(([i]) => i);
    let k: Intent | undefined = trouve[0]; const salue = trouve.includes('salut') && k !== 'salut';
    const stop = g.couple.interdit(n, s); if (stop) return stop;
    const prof = g.school.reply(n); if (prof && k !== 'insulte' && k !== 'menace') return ['Chut, on est en cours. On en parle après.'];
    if (g.mission.data.etape === 1 && /\b(caisse|fete|vol|voleur|indice|dario|vu quelque)/.test(s)) return [g.mission.indice(n) ?? 'La caisse ? J’ai rien vu, désolé.'];
    const vexe = this.insultes.get(id); if (vexe && g.clock.minutes - vexe.t > 600) this.insultes.delete(id);
    if (k === 'insulte' || k === 'menace') {
      const v = this.insultes.get(id) ?? { n: 0, t: 0 }; v.n++; v.t = g.clock.minutes; this.insultes.set(id, v); n.feel(k === 'menace' ? -18 : -9);
      if (v.n > 3) return [this.dit(n, 'saoule')]; if (k === 'menace' && v.n > 1) n.anger = 4; this.libre = k === 'insulte' && !m.stole.length; return [this.dit(n, k)];
    }
    if (k === 'excuse') { if (m.stole.length) return [this.dit(n, 'fachee')]; if (this.neuf(n, 'pardon')) { n.feel(8); this.insultes.delete(id); } return [this.dit(n, 'excuse')]; }
    if ((this.insultes.get(id)?.n ?? 0) > 3) return [this.dit(n, 'saoule')];
    if (m.stole.length) return [g.parole.dit(n, 'vole')]; if (m.relation < -25) return [g.parole.dit(n, 'froid')];
    const renc = g.rencontre.repond(n, texte, s); if (renc) return [...renc]; const amour = g.couple.repond(n, s); if (amour) return amour;
    this.libre = !k || !DU_JEU.includes(k); const out: string[] = []; if (salue) out.push(this.dit(n, 'salut'));
    out.push(...this.corps(n, k, s, R)); return out;
  }

  private gps(id: string) { const g = this.g, r = g.carte.reperes().find((x) => x.id === id); if (r) g.carte.vers({ x: r.x, z: r.z, nom: r.nom, id }); return !!r; }
  private nomme(s: string) { return this.g.npcs.list.find((x) => new RegExp('\\b' + x.p.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + '\\b').test(s)); }

  private corps(n: Npc, k: Intent | undefined, s: string, R: ReturnType<typeof reg>): string[] {
    const g = this.g, id = n.p.id, m = n.mem, jeune = R === 'jeune', tu = (a: string, b: string) => (jeune ? a : b), D = this.demandes;
    if (!k) { this.rien++; const L = [this.dit(n, 'rien')]; if (this.rien % 2 === 0) L.push(tu('Demande-moi où est un truc, ce que je fais, la météo…', 'Demandez-moi un chemin, mon métier, le temps qu’il fait…')); return L; }
    switch (k) {
      case 'age': { const a = AGES[id]; if (a) return [a]; return [this.dit(n, 'age')]; }
      case 'nom': return [tu(`Moi c’est ${n.p.name}, et toi ?`, `Je m’appelle ${n.p.name}. Enchanté${this.g.parole.qui(n).femme ? 'e' : ''}.`)];
      case 'metier': return [n.p.bio];
      case 'habite': return [n.life ? tu('J’habite dans le quartier. Si on s’entend bien, tu passeras.', 'J’habite dans le quartier. La porte est ouverte aux gens sympas.') : 'Pas très loin. Je viens ici tous les jours.'];
      case 'activite': return [n.act === 'work' || n.place.startsWith('poste') ? this.une(n, BOULOT[id] ?? ['Je travaille, là.']) : n.place.startsWith('banc') ? tu('J’chill sur un banc, j’regarde les gens.', 'Je profite du banc deux minutes.') : n.life?.inside ? tu('Rien, j’suis posé à la maison.', 'Je fais mes petites affaires à la maison.') : n.place === 'parler' ? tu('On discute, là.', 'Je bavarde avec les copains.') : tu('J’me balade, tranquille.', 'Je fais un petit tour.')];
      case 'lieu': {
        if (/toilettes| wc /.test(s)) return [tu('Chez toi, à côté de ta chambre {g}. Ou au fond des maisons.', 'Chez vous, ou chez un voisin qui veut bien.').replace(' {g}', '')];
        if (/police|commissariat/.test(s)) return ['Il n’y en a pas ici : ils arrivent quand on les appelle.'];
        if (/hopital|mairie|piscine/.test(s)) return ['Il n’y en a pas dans le coin.'];
        const l = LIEUX.find(([r]) => r.test(s)); if (!l) return [this.dit(n, 'rien')]; const ok = this.gps(l[1]); return [`${l[2]}.`, ok ? tu('Tiens, j’te l’ai mis sur ta carte.', 'Je vous le montre : suivez le repère sur votre carte.') : 'Cherche sur ta carte.'];
      }
      case 'ou_qui': { const o = this.nomme(s); if (!o) return [this.dit(n, 'rien')]; if (o === n) return [tu('Bah c’est moi {g}.', 'C’est moi, voyons.').replace(' {g}', '')]; if (o.hidden || o.life?.inside) return [`${o.p.name} doit être à l’intérieur, à cette heure-ci.`]; g.carte.vers({ x: o.pos.x, z: o.pos.z, nom: o.p.name }); return [`J’ai vu ${o.p.name} par là. Regarde ta carte.`]; }
      case 'avis': { const o = this.nomme(s); if (!o) return [this.dit(n, 'rien')]; if (o === n) return ['Moi ? Je suis formidable.']; if (o.p.bio.includes(n.p.name)) return [`${o.p.name} ? C’est ma famille, je l’aime fort.`]; return [n.p.friends.includes(o.p.id) ? `${o.p.name} ? Je l’adore. ${o.p.bio}` : `${o.p.name} ? Je connais de loin. ${o.p.bio}`]; }
      case 'meteo': { const d = g.clock.day, h = g.clock.hour, M = g.meteo, j = M.jour(d); return [`Là, il fait ${M.degres(d, h)} degrés, ${NOMS[M.maintenant(d, h)].toLowerCase()}. Aujourd’hui, de ${j.tmin} à ${j.tmax}.`, ...(/demain/.test(s) ? [`Demain : ${NOMS[M.jour(d + 1).temps].toLowerCase()}, jusqu’à ${M.jour(d + 1).tmax} degrés.`] : [])]; }
      case 'cours': { const c = g.school.next; return [c ? `Prochain cours : ${c.matiere.toLowerCase()}, ${c.jour ? c.nom.toLowerCase() : 'aujourd’hui'} à ${c.heure}.` : 'Pas de cours en vue.']; }
      case 'note': { const x = g.school.moyenne; if (x === null) return [tu('T’as pas encore de notes, profite.', 'Tu n’as pas encore de note.')]; const v = String(x).replace('.', ','); return [PROFS[id] ? `Ta moyenne est de ${v}. ${x >= 14 ? 'C’est très bien.' : x >= 10 ? 'Tu peux faire mieux.' : 'Il faut s’y mettre sérieusement.'}` : `Tu as ${v} de moyenne ? ${x >= 14 ? tu('Ah ouais, intello !', 'Bravo !') : x >= 10 ? 'Pas mal.' : tu('Aïe aïe aïe.', 'Il va falloir travailler.')}`]; }
      case 'aide_cours': return [PROFS[id] ? `Avec plaisir. J’enseigne ${PROFS[id]}.` : tu('Moi ? J’suis pas prof, mais vas-y.', 'Je ne suis pas professeur, mais un conseil :'), CONSEILS.find(([r]) => r.test(s))![1]];
      case 'prix': { const a = Object.entries(ARTICLES).find(([nom]) => s.includes(' ' + simplifie(nom).trim())); if (a) return [`${a[0]} : ${a[1].prix.toFixed(2).replace('.', ',')} €.`]; return [n.p.work === 'boulangerie' ? 'La baguette à 1,10 €, le croissant à 1,20 €. Prends et pose sur la caisse.' : n.p.work ? 'Les prix sont affichés. Pose tes articles sur la caisse.' : tu('J’sais pas, j’vends rien moi.', 'Aucune idée, demandez aux commerçants.')]; }
      case 'compliment': if (this.neuf(n, 'compliment')) n.feel(6); return [this.dit(n, 'compliment')];
      case 'gouts': return [GOUTS[id] ?? this.dit(n, 'gouts')];
      case 'histoire': { const H = HISTOIRES[id]; if (H?.length) { const h = H[Math.floor(g.clock.day + g.clock.hour) % H.length]; return h.map((t) => accorde(t, g.parole.qui(n), g.parole.toi)); } return g.parole.reponse(n); }
      case 'argent': return D.argent(n);
      case 'donner': return D.donne(n, s);
      case 'suivre': return D.ordre(n, 'suit');
      case 'attendre': return D.ordre(n, 'attend');
      case 'partir': return D.ordre(n, 'part');
      case 'mener': { const l = LIEUX.find(([r]) => r.test(s)), r = l && g.carte.reperes().find((x) => x.id === l[1]); if (!l || !r) return [this.dit(n, 'rien')]; this.gps(l[1]); return D.emmene(n, r.x, r.z, l[2]); }
      case 'ami': if (m.relation < 12) return [tu('On se connaît pas encore assez {g}, mais ça peut venir.', 'On apprend à se connaître, et on verra.').replace(' {g}', '')]; return [this.dit(n, 'ami')];
      case 'aimes_moi': { const r = m.relation; return [r > 45 ? tu('T’es un{e} vrai{e}. J’t’aime bien.', 'Je vous aime beaucoup, vraiment.').replace(/\{e\}/g, g.parole.toi ? 'e' : '') : r > 10 ? tu('T’es cool, j’ai rien à dire.', 'Je vous trouve sympathique.') : tu('Bof, j’te connais pas trop.', 'Je ne vous connais pas encore bien.')]; }
      case 'invite': {
        const h = g.clock.hour, boulot = n.act === 'work' || n.place.startsWith('poste');
        if (boulot) return [tu('Là j’bosse, pas possible.', 'Pas maintenant, je travaille.')]; if (h < 8 || h > 21) return [tu('À cette heure ? Jamais de la vie.', 'Il est trop tard pour sortir.')];
        if (m.relation < 12) return [tu('On se connaît pas assez pour ça.', 'On ne se connaît pas encore assez.')]; if (this.neuf(n, 'invite')) n.feel(3); return [tu('Vas-y, carrément ! Appelle-moi avec ton tel pour qu’on se cale ça.', 'Avec plaisir ! Appelez-moi au téléphone pour fixer ça.')];
      }
      case 'drague': case 'couple': { if (JEUNES_ELEVES.includes(id)) return [this.dit(n, 'drague_jeune')]; return [this.dit(n, k)]; }
      case 'bye': { const t = this.dit(n, 'bye'); setTimeout(() => { if (this.ouvert === n) this.ferme(); }, 1800); return [t]; }
      default: return [REP[k] ? this.dit(n, k) : this.dit(n, 'rien')];
    }
  }
}
