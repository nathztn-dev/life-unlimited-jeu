// L'ordinateur : il prend tout l'écran. Mails, Trouve-Client, Studio (code), Montage (vidéo), Web, Apprendre, Ma carrière, Serpent.
// Le monde continue de vivre derrière, mais on ne le dessine pas : le téléphone respire.
import './ordi.css';
import type { Game } from '../game';
import { eur } from '../data/articles';
import { FICHES5, SEUILS, type Metier5 } from '../data/metiers';
import type { Affaire, Offre } from '../ordi/affaires';
import { BESOINS } from '../ordi/besoins';
import { Cours } from '../ordi/cours';
import { MontageVue } from '../ordi/montage';
import { assemble } from '../ordi/page';
import { Serpent } from '../ordi/serpent';
import { Studio } from '../ordi/studio';
import { teinte } from '../systems/telephone';
import { h, type Ecran } from './dom';

export type Appli = 'accueil' | 'mail' | 'offres' | 'studio' | 'montage' | 'web' | 'cours' | 'carriere' | 'serpent';
/** Ce que chaque logiciel sait faire quand on l'ouvre. */
export type Vue = { el: HTMLElement; maj?(dt: number): void; ferme?(): void };
const APPLIS: [Appli, string, string, string][] = [['accueil', 'Bureau', '🏠', '#3a4350'], ['mail', 'Mails', '✉️', '#1f6feb'], ['offres', 'Trouve-Client', '🔎', '#d9772b'], ['studio', 'Studio', '💻', '#2b2f3a'], ['montage', 'Montage', '🎬', '#7a35c9'], ['web', 'En ligne', '🌍', '#1c8f7c'], ['cours', 'Apprendre', '📘', '#c9a21c'], ['carriere', 'Ma carrière', '📈', '#2f8f4a'], ['serpent', 'Serpent', '🐍', '#3f7a2f']];
export const etoiles = (n: number) => h('span.etoiles', { title: `${n} sur 5` }, '★'.repeat(Math.floor(n)) + (n % 1 ? '½' : ''), h('i', {}, '★'.repeat(5 - Math.ceil(n))));
const rond = (nom: string) => h('i.rond', { style: `background:${teinte(nom)}` }, nom[0]);

export class Ordi implements Ecran {
  ouvert = false; readonly opaque = true; el: HTMLElement; private vue: HTMLElement; private dock: HTMLElement; private heure: HTMLElement; private notifs: HTMLElement; private appli: Appli = 'accueil'; private V: Vue | null = null; private t = 0; private assis = 0; private cle = ''; private choix = { mail: 0, offre: 0, web: 0 };
  constructor(readonly g: Game) {
    this.dock = h('nav.o-dock'); this.vue = h('section.o-vue'); this.heure = h('span.o-heure'); this.notifs = h('div.o-notifs');
    this.el = h('div.ordi', { hidden: true }, h('header.o-barre', {}, h('b', {}, 'Ordinateur'), this.heure, h('button.o-off', { onclick: () => this.ferme(), title: 'Éteindre (Échap)' }, '⏻ Éteindre')), h('div.o-corps', {}, this.dock, this.vue), this.notifs); this.el.dataset.ecran = '1';
    for (const [id, nom, ic, c] of APPLIS) this.dock.append(h('button', { onclick: () => this.va(id), title: nom, 'data-app': id }, h('i', { style: `background:${c}` }, ic), h('span', {}, nom), h('u', { hidden: true })));
    this.el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); const a = document.activeElement as HTMLElement; if (a && /TEXTAREA|INPUT/.test(a.tagName)) a.blur(); else this.ferme(); } }); for (const k of ['keyup', 'mousedown', 'wheel', 'touchstart']) this.el.addEventListener(k, (e) => e.stopPropagation(), { passive: true });
    document.body.append(this.el);
  }
  get c() { return this.g.carriere; } get A() { return this.g.carriere.affaires; }

  // ---------- Ouvrir, fermer ----------
  ouvre(app?: Appli) { const g = this.g; if (this.ouvert || g.mode !== 'play') return; this.ouvert = true; g.tel.ferme(); g.montre(this); this.el.hidden = false; this.el.tabIndex = -1; this.el.focus({ preventScroll: true }); g.sound.tone(523, 0.12, 0.04, 'sine'); g.sound.tone(784, 0.2, 0.04, 'sine', 784, 0.12); this.va(app ?? (this.A.nonLus ? 'mail' : 'accueil')); }
  ferme() { if (!this.ouvert) return; this.V?.ferme?.(); this.V = null; this.vue.replaceChildren(); this.ouvert = false; this.el.hidden = true; const g = this.g; g.montre(null); g.sound.tone(784, 0.1, 0.03, 'sine', 523); if (g.player.state === 'sit') g.player.getUp(); g.save(); }
  va(a: Appli) { this.V?.ferme?.(); this.appli = a; this.el.dataset.app = a; for (const b of this.dock.children) b.classList.toggle('sel', (b as HTMLElement).dataset.app === a); this.g.sound.click(); this.cle = ''; this.V = { accueil: () => this.accueil(), mail: () => this.mail(), offres: () => this.annonces(), studio: () => new Studio(this), montage: () => new MontageVue(this), web: () => this.web(), cours: () => new Cours(this), carriere: () => this.carriere(), serpent: () => new Serpent(this) }[a](); this.vue.replaceChildren(this.V.el); this.vue.scrollTop = 0; this.pastilles(); }
  /** Ouvre un projet dans le bon logiciel. */
  projet(a: Affaire) { this.projetOuvert = a.id; this.va(a.m === 'web' ? 'studio' : 'montage'); } projetOuvert = 0;
  courrier(a: Affaire) { this.choix.mail = a.id; this.va('mail'); }
  notif(de: string, txt: string) { if (this.appli === 'mail' && !['Banque', 'Trouve-Client'].includes(de) && !/^Niveau/.test(txt)) return; const e = h('button.o-notif', { onclick: () => { e.remove(); this.va(de === 'Trouve-Client' ? 'offres' : 'mail'); } }, rond(de), h('div', {}, h('b', {}, de), h('span', {}, txt))); this.notifs.append(e); while (this.notifs.children.length > 2) this.notifs.firstChild!.remove(); setTimeout(() => e.remove(), 6000); }
  dit(txt: string) { const e = h('div.o-dit', {}, txt); this.notifs.append(e); setTimeout(() => e.remove(), 3200); }

  // ---------- À chaque image ----------
  /** Assis devant l'ordinateur : il s'allume. */
  update(dt: number) { const p = this.g.player, la = p.state === 'sit' && !!p.seatId?.startsWith('ordi'); if (!la) { this.assis = 0; if (this.ouvert) this.ferme(); return; } if (this.ouvert) return; this.assis += dt; if (this.assis > 0.8) { this.assis = -1e9; this.ouvre(); } }
  maj(dt: number) {
    const v = visualViewport; if (v) { this.el.style.setProperty('--vh', Math.round(v.height) + 'px'); this.el.style.setProperty('--vt', Math.round(v.offsetTop) + 'px'); this.el.classList.toggle('clavier', v.height < innerHeight - 90); } this.V?.maj?.(dt); if ((this.t += dt) < 0.4) return; this.t = 0; const g = this.g; this.heure.textContent = `${g.when} · ${eur(g.money)}`; this.pastilles();
    const cle = JSON.stringify([this.A.liste.map((a) => [a.id, a.etape, a.mails.length, a.question, a.enPanne]), this.A.offres.map((o) => [o.id, o.etat]), this.c.data.m, g.clock.day]); if (cle !== this.cle) { const avant = this.cle; this.cle = cle; if (avant && ['accueil', 'mail', 'offres', 'web', 'carriere'].includes(this.appli)) this.rafraichit(); }
  }
  private rafraichit() { const t = this.vue.querySelector<HTMLTextAreaElement>('textarea'), txt = t?.value, F = document.activeElement === t && t; if (F && this.appli === 'offres') return; const y = this.vue.querySelector('.o-liste')?.scrollTop ?? 0; this.V = ({ accueil: () => this.accueil(), mail: () => this.mail(), offres: () => this.annonces(), web: () => this.web(), carriere: () => this.carriere() } as Record<string, () => Vue>)[this.appli](); this.vue.replaceChildren(this.V.el); const l = this.vue.querySelector('.o-liste'); if (l) l.scrollTop = y; const n = this.vue.querySelector<HTMLTextAreaElement>('textarea'); if (n && txt) n.value = txt; if (n && F) n.focus(); }
  private pastilles() { const N: Partial<Record<Appli, number>> = { mail: this.A.nonLus, offres: this.A.offres.filter((o) => o.etat === 'libre').length, studio: this.A.encours.filter((a) => a.m === 'web' && (a.etape === 'travail' || a.etape === 'maquette')).length, montage: this.A.encours.filter((a) => a.m === 'video' && a.etape === 'travail').length }; for (const b of this.dock.children) { const n = N[(b as HTMLElement).dataset.app as Appli] ?? 0, u = b.querySelector('u')!; u.hidden = !n; u.textContent = String(n); } }

  // ---------- Le bureau ----------
  private etat(a: Affaire) { return a.enPanne ? 'En panne : à réparer' : { maquette: 'Choisir la maquette', travail: a.m === 'web' ? 'Coder la page' : 'Monter la vidéo', attente: `${a.f.patron} regarde…`, paiement: 'Paiement attendu', fini: 'Terminé', perdu: 'Perdu' }[a.etape]; }
  private accueil(): Vue {
    const c = this.c, m = c.data.m, L = this.A.encours, bureau = m === 'web' || m === 'video', el = h('div.o-bureau');
    if (m) el.append(h('h2', {}, `${FICHES5[m].icone} ${FICHES5[m].nom}`), h('p.o-sous', {}, `${c.titre(m)} · ${c.xp(m)} points d’expérience`));
    if (!m) el.append(h('h2', {}, 'Bienvenue'), h('p', {}, 'Tu n’as pas encore de métier. Va à la Maison de l’emploi, rue des Tilleuls, à côté du parc : c’est là qu’on choisit.'), h('button.o-gros', { onclick: () => { this.ferme(); this.g.carte.vers({ x: -30, z: 35.6, nom: 'Maison de l’emploi', id: 'emploi' }); } }, 'M’y conduire (GPS)'));
    else if (!bureau) el.append(h('p', {}, `Ton métier se passe ailleurs : ${FICHES5[m].lieu.toLowerCase()}. Ici, tu peux quand même apprendre à coder ou jouer.`));
    if (L.length) el.append(h('h3', {}, 'À faire'), ...L.map((a) => h('button.o-carte', { onclick: () => (a.question || a.etape === 'paiement' ? this.courrier(a) : this.projet(a)) }, rond(a.f.nom), h('div', {}, h('b', {}, a.f.nom), h('span', {}, this.etat(a))), h('em' + (a.limite < this.g.clock.minutes + 300 ? '.vite' : ''), {}, a.etape === 'paiement' ? eur(a.prix) : this.A.delai(a)))));
    else if (bureau) el.append(h('h3', {}, 'Rien en cours'), h('p', {}, 'Un freelance qui attend ne gagne rien : va chercher un client.'), h('button.o-gros', { onclick: () => this.va('offres') }, 'Trouver un client')); return { el };
  }

  // ---------- Les mails ----------
  private mail(): Vue {
    const L = [...this.A.liste].filter((a) => a.mails.length).sort((a, b) => b.mails[b.mails.length - 1].t - a.mails[a.mails.length - 1].t); if (!L.length) return { el: h('div.o-vide', {}, 'Aucun mail. Tes clients t’écriront ici.') }; const a = L.find((x) => x.id === this.choix.mail) ?? L[0]; this.choix.mail = a.id; const g = this.g; a.vus = a.mails.length;
    const fil = h('div.o-fil', {}, ...a.mails.map((m) => h('div.o-mail' + (m.moi ? '.moi' : m.info ? '.info' : ''), {}, m.txt))); const T = h<HTMLTextAreaElement>('textarea', { rows: 1, placeholder: `Écrire à ${a.f.patron}…`, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); envoie(); } } });
    const envoie = () => { const t = T.value.trim(); if (!t) return; T.value = ''; this.A.message(a, t); g.sound.tone(900, 0.06, 0.03); this.rafraichit(); }; const travail = a.etape === 'maquette' || a.etape === 'travail';
    const el = h('div.o-deux', {}, h('div.o-liste', {}, ...L.map((x) => h('button.o-ligne' + (x === a ? '.sel' : '') + (x.mails.length > x.vus ? '.neuf' : ''), { onclick: () => { this.choix.mail = x.id; this.rafraichit(); } }, rond(x.f.nom), h('div', {}, h('b', {}, x.f.nom), h('span', {}, x.mails[x.mails.length - 1].txt.replace(/\s+/g, ' ').slice(0, 60)))))),
      h('div.o-lecture', {}, h('header', {}, h('div', {}, h('b', {}, `${a.f.patron}, ${a.f.nom}`), h('span', {}, `${this.etat(a)}${travail || a.etape === 'attente' ? ` · pour ${this.A.delai(a)}` : ''} · ${eur(a.prix)}`)), travail && h('button.o-btn', { onclick: () => this.projet(a) }, a.etape === 'maquette' ? 'Faire la maquette' : 'Ouvrir le projet')), fil,
        a.question ? h('div.o-choix', {}, ...this.A.choix(a).map(([k, t]) => h('button', { onclick: () => { this.A.tranche(a, k); this.rafraichit(); } }, t))) : h('div.o-ecrire', {}, T, h('button.o-btn', { onclick: envoie, onpointerdown: (e: Event) => e.preventDefault() }, 'Envoyer')))); setTimeout(() => (fil.scrollTop = 1e6)); return { el };
  }

  // ---------- Trouve-Client ----------
  private annonces(): Vue {
    const c = this.c, m = c.data.m; if (m !== 'web' && m !== 'video') return { el: h('div.o-vide', {}, 'Trouve-Client est réservé aux développeurs web et aux monteurs vidéo. On choisit son métier à la Maison de l’emploi, rue des Tilleuls.') };
    const L = this.A.offres.filter((o) => o.m === m); if (!L.length) return { el: h('div.o-vide', {}, h('p', {}, 'Plus d’annonces pour aujourd’hui. De nouvelles arrivent chaque matin.'), h('p', {}, 'Tu peux aussi aller voir les commerçants de la place : propose-leur tes services sur place.')) };
    const o = L.find((x) => x.id === this.choix.offre) ?? L[0]; this.choix.offre = o.id; const n = c.niveau(m);
    const el = h('div.o-deux', {}, h('div.o-liste', {}, ...L.map((x) => h('button.o-ligne' + (x === o ? '.sel' : ''), { onclick: () => { this.choix.offre = x.id; this.va('offres'); } }, rond(x.f.nom), h('div', {}, h('b', {}, x.titre), h('span', {}, x.etat === 'envoyee' ? 'Réponse attendue…' : x.etat === 'refusee' ? 'Refusé' : `Budget ${eur(x.budget)} · ${'●'.repeat(x.niv)}${'○'.repeat(4 - x.niv)}`))))), h('div.o-lecture', {}, h('header', {}, h('div', {}, h('b', {}, o.titre), h('span', {}, `Budget : ${eur(o.budget)} · à rendre sous ${o.jours} jour${o.jours > 1 ? 's' : ''} · difficulté ${o.niv}/4`))), this.fiche(o, n))); return { el };
  }
  private fiche(o: Offre, n: number) {
    if (o.etat !== 'libre') return h('div.o-fil', {}, h('div.o-mail', {}, o.txt), h('div.o-mail.info', {}, o.etat === 'envoyee' ? `Ta proposition à ${eur(o.prix!)} est partie. ${o.f.patron} réfléchit : sa réponse arrive dans quelques minutes.` : `${o.f.patron} a dit non : « ${o.retour} »`)); let prix = o.budget; const P = h('b.o-prix', {}, eur(prix)), bouge = (d: number) => { prix = Math.max(10, prix + d); P.textContent = eur(prix); this.g.sound.click(); };
    const T = h<HTMLTextAreaElement>('textarea', { rows: 3, placeholder: `Bonjour ${o.f.patron}, …` }); const envoie = () => { if (this.A.encours.length >= 4) { this.dit('Tu as déjà quatre projets en cours. Finis-en un d’abord.'); return; } this.A.propose(o, prix, T.value); this.g.sound.whoosh(); T.blur(); this.va('offres'); };
    return h('div.o-fil', {}, h('div.o-mail', {}, o.txt), o.cles.length ? h('p.o-aide', {}, `Il demande ${o.cles.length} choses : ${o.cles.map((k) => BESOINS[k].nom.toLowerCase()).join(', ')}.`) : null, o.niv > n + 1 ? h('p.o-aide.vite', {}, 'C’est au-dessus de ton niveau : il hésitera à te choisir.') : null, h('div.o-offre', {}, h('label', {}, 'Ton prix'), h('div.o-pas', {}, h('button', { onclick: () => bouge(-5) }, '−'), P, h('button', { onclick: () => bouge(5) }, '+'))), h('label', {}, 'Ton message. Dis-lui bonjour, parle de son activité et du délai : ça compte.'), T, h('button.o-gros', { onclick: envoie, onpointerdown: (e: Event) => e.preventDefault() }, 'Envoyer ma proposition'));
  }

  // ---------- En ligne ----------
  private web(): Vue {
    const L = this.A.liste.filter((a) => (a.etape === 'fini' || a.etape === 'paiement') && (a.code || a.montage)); if (!L.length) return { el: h('div.o-vide', {}, 'Ce que tu livres apparaît ici, en ligne, avec les avis des clients.') }; const a = L.find((x) => x.id === this.choix.web) ?? L[0]; this.choix.web = a.id; const site = 'www.' + a.f.nom.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '') + '.test';
    const corps = h('div.o-page'); if (a.code) { const F = h<HTMLIFrameElement>('iframe', { sandbox: 'allow-scripts', title: a.f.nom }); F.srcdoc = assemble(a.code).doc; corps.append(F); } else corps.append(h('div.o-stat', {}, h('strong', {}, (a.vues ?? 0).toLocaleString('fr-FR') + ' vues'), h('p', {}, 'Part des spectateurs encore là, seconde après seconde :'), courbe(a.courbe ?? []), h('p', {}, `${Math.round(a.courbe?.[a.courbe.length - 1] ?? 0)} % ont regardé jusqu’au bout.`)));
    return { el: h('div.o-deux', {}, h('div.o-liste', {}, ...L.map((x) => h('button.o-ligne' + (x === a ? '.sel' : ''), { onclick: () => { this.choix.web = x.id; this.va('web'); } }, rond(x.f.nom), h('div', {}, h('b', {}, x.f.nom), x.note ? etoiles(x.note) : h('span', {}, ''))))), h('div.o-lecture', {}, h('header', {}, h('div', {}, h('b', {}, a.m === 'web' ? site : `Vidéo : ${a.montage!.brief.sujet}`), h('span', {}, a.avis ? `« ${a.avis} »` : ''))), corps)) };
  }

  // ---------- Ma carrière ----------
  private carriere(): Vue {
    const c = this.c, m = c.data.m, el = h('div.o-bureau'); const T = (Object.keys(FICHES5) as Metier5[]).filter((k) => c.data.xp[k] !== undefined); if (!T.length) return { el: h('div.o-vide', {}, 'Choisis un métier à la Maison de l’emploi : ta progression s’affichera ici.') };
    for (const k of T) { const F = FICHES5[k], n = c.niveau(k), L = this.A.liste.filter((a) => a.m === k && a.note); el.append(h('div.o-metier' + (k === m ? '.sel' : ''), {}, h('h3', {}, `${F.icone} ${F.nom}${k === m ? ' · ton métier' : ''}`), h('div.o-paliers', {}, ...F.niveaux.map((x, i) => h('span' + (i <= n ? '.ok' : ''), {}, x))), h('div.o-jauge', {}, h('i', { style: `width:${Math.round(c.avance(k) * 100)}%` })), h('p', {}, n < 4 ? `${c.xp(k)} / ${SEUILS[n + 1]} points · gagné : ${eur(c.data.gains[k] ?? 0)}` : `Niveau maximum · gagné : ${eur(c.data.gains[k] ?? 0)}`), ...L.slice(0, 3).map((a) => h('p.o-avis', {}, etoiles(a.note!), ` ${a.f.patron} : « ${a.avis} »`)))); }
    return { el };
  }
}
/** Petite courbe d'audience. */
export function courbe(C: number[], tete = -1) {
  const W = 300, H = 90, p = C.map((v, i) => `${((i / Math.max(1, C.length - 1)) * W).toFixed(1)},${(H - 4 - (v / 100) * (H - 10)).toFixed(1)}`).join(' '), d = h('div.o-courbe'); d.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polygon points="0,${H} ${p} ${W},${H}" fill="rgba(160,79,224,.28)"/><polyline points="${p}" fill="none" stroke="#c58bff" stroke-width="2.5" vector-effect="non-scaling-stroke"/>${tete >= 0 ? `<line x1="${tete * W}" x2="${tete * W}" y1="0" y2="${H}" stroke="#fff"/>` : ''}</svg>`; return d;
}
