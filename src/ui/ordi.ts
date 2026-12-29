// L'ordinateur : quatre applications en grand (Clients, Créer, Messages, Banque). Des clients attendent dès l'allumage.
// Le monde continue de vivre derrière, mais on ne le dessine pas : le téléphone respire.
import './ordi.css';
import type { Game } from '../game';
import { eur } from '../data/articles';
import { FICHES5, type Metier5 } from '../data/metiers';
import type { Affaire, Bureau, Offre } from '../ordi/affaires';
import { BESOINS } from '../ordi/besoins';
import { Cours } from '../ordi/cours';
import { MontageVue } from '../ordi/montage';
import { assemble } from '../ordi/page';
import { Serpent } from '../ordi/serpent';
import { Studio } from '../ordi/studio';
import { teinte } from '../systems/telephone';
import { h, type Ecran } from './dom';

export type Appli = 'accueil' | 'clients' | 'creer' | 'mail' | 'banque' | 'cours' | 'serpent';
/** Ce que chaque logiciel sait faire quand on l'ouvre. */
export type Vue = { el: HTMLElement; maj?(dt: number): void; ferme?(): void };
const APPLIS: [Appli, string, string, string][] = [['clients', 'Clients', '🤝', '#d9772b'], ['creer', 'Créer', '✨', '#7a35c9'], ['mail', 'Messages', '✉️', '#1f6feb'], ['banque', 'Banque', '💶', '#2f8f4a']];
const NOMS: Record<Appli, string> = { accueil: '', clients: 'Clients', creer: 'Créer', mail: 'Messages', banque: 'Banque', cours: 'Apprendre', serpent: 'Serpent' };
export const etoiles = (n: number) => h('span.etoiles', { title: `${n} sur 5` }, '★'.repeat(Math.floor(n)) + (n % 1 ? '½' : ''), h('i', {}, '★'.repeat(5 - Math.ceil(n))));
const rond = (nom: string) => h('i.rond', { style: `background:${teinte(nom)}` }, nom[0]);

export class Ordi implements Ecran {
  ouvert = false; readonly opaque = true; el: HTMLElement; private vue: HTMLElement; private retour: HTMLElement; private titre: HTMLElement; private heure: HTMLElement; private notifs: HTMLElement; private appli: Appli = 'accueil'; private V: Vue | null = null; private t = 0; private assis = 0; private cle = ''; private choix = { mail: 0 };
  /** Le projet que « Créer » doit ouvrir. */ projetOuvert = 0;
  constructor(readonly g: Game) {
    this.retour = h('button.o-retour', { onclick: () => this.va('accueil') }, '‹ Bureau'); this.titre = h('b', {}, 'Ordinateur'); this.vue = h('section.o-vue'); this.heure = h('span.o-heure'); this.notifs = h('div.o-notifs');
    this.el = h('div.ordi', { hidden: true }, h('header.o-barre', {}, this.retour, this.titre, this.heure, h('button.o-off', { onclick: () => this.ferme(), title: 'Éteindre (Échap)' }, '⏻')), h('div.o-corps', {}, this.vue), this.notifs); this.el.dataset.ecran = '1';
    this.el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); const a = document.activeElement as HTMLElement; if (a && /TEXTAREA|INPUT/.test(a.tagName)) a.blur(); else if (this.appli !== 'accueil') this.va('accueil'); else this.ferme(); } }); for (const k of ['keyup', 'mousedown', 'wheel', 'touchstart']) this.el.addEventListener(k, (e) => e.stopPropagation(), { passive: true });
    document.body.append(this.el);
  }
  get c() { return this.g.carriere; } get A() { return this.g.carriere.affaires; }
  /** Le métier de bureau du moment : monteur vidéo, sinon développeur web. */
  private get metier(): Bureau { return this.c.data.m === 'video' ? 'video' : 'web'; }
  private get attendent() { return this.A.offres.filter((o) => o.m === this.metier && o.etat === 'libre'); }

  // ---------- Ouvrir, fermer ----------
  ouvre(app?: Appli) { const g = this.g; if (this.ouvert || g.mode !== 'play') return; this.ouvert = true; g.tel.ferme(); g.montre(this); this.el.hidden = false; this.el.tabIndex = -1; this.el.focus({ preventScroll: true }); g.sound.tone(523, 0.12, 0.04, 'sine'); g.sound.tone(784, 0.2, 0.04, 'sine', 784, 0.12); this.A.attente(this.metier); this.va(app ?? 'accueil'); }
  ferme() { if (!this.ouvert) return; this.V?.ferme?.(); this.V = null; this.vue.replaceChildren(); this.ouvert = false; this.el.hidden = true; const g = this.g; g.montre(null); g.sound.tone(784, 0.1, 0.03, 'sine', 523); if (g.player.state === 'sit') g.player.getUp(); g.save(); }
  va(a: Appli) { this.V?.ferme?.(); this.appli = a; this.el.dataset.app = a; this.retour.hidden = a === 'accueil'; this.titre.textContent = NOMS[a] || 'Ordinateur'; this.g.sound.click(); this.cle = ''; this.V = this.fait(a); this.vue.replaceChildren(this.V.el); }
  private fait(a: Appli): Vue {
    if (a === 'creer') { const p = this.A.encours.find((x) => x.id === this.projetOuvert); return (p ? p.m === 'video' : this.projetOuvert !== -1 && this.c.data.m === 'video') ? new MontageVue(this) : new Studio(this); }
    if (a === 'cours') return new Cours(this); if (a === 'serpent') return new Serpent(this);
    return { accueil: () => this.accueil(), clients: () => this.clients(), mail: () => this.mail(), banque: () => this.banque() }[a]();
  }
  /** Ouvre un projet dans le bon logiciel. */
  projet(a: Affaire) { this.projetOuvert = a.id; this.va('creer'); }
  courrier(a: Affaire) { this.choix.mail = a.id; this.va('mail'); }
  notif(de: string, txt: string) { if (this.appli === 'mail' && !['Banque', 'Clients'].includes(de) && !/^Niveau/.test(txt)) return; const e = h('button.o-notif', { onclick: () => { e.remove(); this.va(de === 'Clients' ? 'clients' : de === 'Banque' ? 'banque' : 'mail'); } }, rond(de), h('div', {}, h('b', {}, de), h('span', {}, txt))); this.notifs.append(e); while (this.notifs.children.length > 1) this.notifs.firstChild!.remove(); setTimeout(() => e.remove(), 4500); }
  dit(txt: string) { const e = h('div.o-dit', {}, txt); this.notifs.append(e); setTimeout(() => e.remove(), 3200); }

  // ---------- À chaque image ----------
  /** Assis devant l'ordinateur : il s'allume. */
  update(dt: number) { const p = this.g.player, la = p.state === 'sit' && !!p.seatId?.startsWith('ordi'); if (!la) { this.assis = 0; if (this.ouvert) this.ferme(); return; } if (this.ouvert) return; this.assis += dt; if (this.assis > 0.8) { this.assis = -1e9; this.ouvre(); } }
  maj(dt: number) {
    const v = visualViewport; if (v) { this.el.style.setProperty('--vh', Math.round(v.height) + 'px'); this.el.style.setProperty('--vt', Math.round(v.offsetTop) + 'px'); this.el.classList.toggle('clavier', v.height < innerHeight - 90); } this.V?.maj?.(dt); if ((this.t += dt) < 0.4) return; this.t = 0; const g = this.g; this.heure.textContent = `${g.when} · ${eur(g.money)}`; this.pastilles();
    const cle = JSON.stringify([this.A.liste.map((a) => [a.id, a.etape, a.mails.length, a.question, a.enPanne]), this.A.offres.map((o) => [o.id, o.etat]), this.c.data.m]); if (cle !== this.cle) { const avant = this.cle; this.cle = cle; if (avant && ['accueil', 'mail', 'clients', 'banque'].includes(this.appli)) this.rafraichit(); }
  }
  private rafraichit() { const t = this.vue.querySelector<HTMLTextAreaElement>('textarea'), txt = t?.value, F = document.activeElement === t && t; const y = this.vue.querySelector('.o-liste')?.scrollTop ?? 0; this.V = this.fait(this.appli); this.vue.replaceChildren(this.V.el); const n = this.vue.querySelector<HTMLTextAreaElement>('textarea'), l = this.vue.querySelector('.o-liste'); if (n && txt) n.value = txt; if (F) n?.focus(); if (l) l.scrollTop = y; }
  private pastilles() { const N: Partial<Record<Appli, number>> = { mail: this.A.nonLus, clients: this.attendent.length }; for (const u of this.vue.querySelectorAll<HTMLElement>('[data-app]')) { const n = N[u.dataset.app as Appli], b = u.querySelector('u')!; b.hidden = !n; b.textContent = String(n ?? ''); } }

  // ---------- Le bureau ----------
  private accueil(): Vue {
    const n = this.attendent.length, m = this.A.encours.filter((a) => a.etape === 'travail' || a.etape === 'maquette')[0];
    const el = h('div.o-accueil', {}, h('p', {}, m ? `${m.f.patron} attend son ${m.m === 'web' ? 'site' : 'film'}.` : n ? `${n} client${n > 1 ? 's' : ''} t’attend${n > 1 ? 'ent' : ''}.` : 'Crée ce que tu veux.'),
      h('div.o-grandes', {}, ...APPLIS.map(([id, nom, ic, c]) => h('button', { onclick: () => this.va(id), 'data-app': id }, h('i', { style: `background:${c}` }, ic), h('span', {}, nom), h('u', { hidden: true })))),
      h('div.o-petites', {}, h('button', { onclick: () => this.va('cours') }, '📘 Apprendre'), h('button', { onclick: () => this.va('serpent') }, '🐍 Serpent')));
    queueMicrotask(() => this.pastilles()); return { el };
  }

  // ---------- Les clients qui attendent ----------
  private accepte(o: Offre) { if (this.A.encours.length >= 4) { this.dit('Tu as déjà quatre projets en cours. Finis-en un d’abord.'); return; } if (!this.c.data.m) this.c.choisit(o.m as Metier5); const a = this.A.accepte(o); this.g.sound.whoosh(); this.projet(a); }
  private clients(): Vue {
    const L = this.attendent, cours = this.A.encours.filter((a) => a.etape === 'travail' || a.etape === 'maquette');
    const veut = (o: Offre) => (o.m === 'web' ? o.cles.filter((k) => k !== 'titre').map((k) => BESOINS[k].nom.replace(/^(Les |Le |La |L’)/, '')).join(' · ') : o.titre);
    const el = h('div.o-clients', {}, ...cours.map((a) => h('div.o-client.encours', {}, rond(a.f.nom), h('b', {}, a.f.nom), h('span', {}, 'En cours'), h('em', {}, eur(a.prix)), h('button', { onclick: () => this.projet(a) }, 'Continuer'))), ...L.map((o) => h('div.o-client', {}, rond(o.f.nom), h('b', {}, o.f.nom), h('span', {}, veut(o)), h('em', {}, eur(o.budget)), h('button', { onclick: () => this.accepte(o) }, 'Accepter'))), L.length || cours.length ? null : h('div.o-vide', {}, 'Personne pour l’instant. Reviens demain matin.'));
    return { el };
  }

  private etat(a: Affaire) { return a.enPanne ? 'En panne : à réparer' : { maquette: 'À créer', travail: a.m === 'web' ? 'Site à créer' : 'Vidéo à monter', attente: `${a.f.patron} regarde…`, paiement: 'Paiement attendu', fini: 'Terminé', perdu: 'Perdu' }[a.etape]; }

  // ---------- Les mails ----------
  private mail(): Vue {
    const L = [...this.A.liste].filter((a) => a.mails.length).sort((a, b) => b.mails[b.mails.length - 1].t - a.mails[a.mails.length - 1].t); if (!L.length) return { el: h('div.o-vide', {}, 'Aucun message. Tes clients t’écriront ici.') }; const a = L.find((x) => x.id === this.choix.mail) ?? L[0]; this.choix.mail = a.id; const g = this.g; a.vus = a.mails.length;
    const fil = h('div.o-fil', {}, ...a.mails.map((m) => h('div.o-mail' + (m.moi ? '.moi' : m.info ? '.info' : ''), {}, m.txt))); const T = h<HTMLTextAreaElement>('textarea', { rows: 1, placeholder: `Écrire à ${a.f.patron}…`, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); envoie(); } } });
    const envoie = () => { const t = T.value.trim(); if (!t) return; T.value = ''; this.A.message(a, t); g.sound.tone(900, 0.06, 0.03); this.rafraichit(); }; const travail = a.etape === 'maquette' || a.etape === 'travail';
    const el = h('div.o-deux', {}, h('div.o-liste', {}, ...L.map((x) => h('button.o-ligne' + (x === a ? '.sel' : '') + (x.mails.length > x.vus ? '.neuf' : ''), { onclick: () => { this.choix.mail = x.id; this.rafraichit(); } }, rond(x.f.nom), h('div', {}, h('b', {}, x.f.nom), h('span', {}, x.mails[x.mails.length - 1].txt.replace(/\s+/g, ' ').slice(0, 60)))))),
      h('div.o-lecture', {}, h('header', {}, h('div', {}, h('b', {}, `${a.f.patron}, ${a.f.nom}`), h('span', {}, `${this.etat(a)}${travail || a.etape === 'attente' ? ` · pour ${this.A.delai(a)}` : ''} · ${eur(a.prix)}`)), travail && h('button.o-btn', { onclick: () => this.projet(a) }, 'Ouvrir le projet')), fil,
        a.question ? h('div.o-choix', {}, ...this.A.choix(a).map(([k, t]) => h('button', { onclick: () => { this.A.tranche(a, k); this.rafraichit(); } }, t))) : h('div.o-ecrire', {}, T, h('button.o-btn', { onclick: envoie, onpointerdown: (e: Event) => e.preventDefault() }, 'Envoyer')))); setTimeout(() => (fil.scrollTop = 1e6)); return { el };
  }

  // ---------- La banque ----------
  private voirSite(a: Affaire) { const F = h<HTMLIFrameElement>('iframe', { sandbox: 'allow-scripts', title: a.f.nom }); F.srcdoc = assemble(a.code!).doc; const v = h('div.at-plein', {}, F, h('button', { onclick: () => v.remove(), 'aria-label': 'Fermer' }, '✕')); this.el.append(v); }
  private banque(): Vue {
    const c = this.c, faits = this.A.liste.filter((a) => a.etape === 'fini' && (a.code || a.montage)), M = (['web', 'video'] as Metier5[]).filter((k) => c.data.xp[k] !== undefined);
    const el = h('div.o-bureau', {}, h('div.o-solde', {}, h('span', {}, 'Sur ton compte'), h('strong', {}, eur(this.g.money))),
      ...M.map((k) => h('div.o-metier', {}, h('b', {}, `${FICHES5[k].icone} ${FICHES5[k].nom} · ${c.titre(k)}`), h('div.o-jauge', {}, h('i', { style: `width:${Math.round(c.avance(k) * 100)}%` })), h('span.o-aide', {}, `Gagné : ${eur(c.data.gains[k] ?? 0)}`))),
      faits.length ? h('h3', {}, 'Ce que tu as livré') : h('p.o-aide', {}, 'Ce que tu livres apparaîtra ici, avec la note du client.'),
      ...faits.map((a) => h('button.o-carte', { onclick: () => (a.code ? this.voirSite(a) : this.courrier(a)) }, rond(a.f.nom), h('div', {}, h('b', {}, a.f.nom), a.note ? etoiles(a.note) : h('span', {}, '')), h('em', {}, `${eur(a.prix)}${a.code ? ' · Voir' : a.vues ? ` · ${a.vues.toLocaleString('fr-FR')} vues` : ''}`))));
    return { el };
  }
}
/** Petite courbe d'audience. */
export function courbe(C: number[], tete = -1) {
  const W = 300, H = 90, p = C.map((v, i) => `${((i / Math.max(1, C.length - 1)) * W).toFixed(1)},${(H - 4 - (v / 100) * (H - 10)).toFixed(1)}`).join(' '), d = h('div.o-courbe'); d.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polygon points="0,${H} ${p} ${W},${H}" fill="rgba(160,79,224,.28)"/><polyline points="${p}" fill="none" stroke="#c58bff" stroke-width="2.5" vector-effect="non-scaling-stroke"/>${tete >= 0 ? `<line x1="${tete * W}" x2="${tete * W}" y1="0" y2="${H}" stroke="#fff"/>` : ''}</svg>`; return d;
}
