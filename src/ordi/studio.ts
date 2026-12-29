// « Créer » : le site en grand, une barre pour dire ce qu'on veut, et une IA qui écrit le vrai code. On peut aussi modifier à la main.
import type { Ordi, Vue } from '../ui/ordi';
import { h } from '../ui/dom';
import { eur } from '../data/articles';
import type { Affaire } from './affaires';
import { BESOINS, PALETTES } from './besoins';
import { PHOTOS, type Faits } from './clients';
import { Editeur, type Langue } from './editeur';
import { iaSite } from './iasite';
import { moderne, theme } from './modele';
import { assemble, essaie, traduis, type Bilan, type Fichiers } from './page';
import { demande } from './pixel';

/** Les éléments de la page, dans l'ordre : ceux qu'on peut choisir avec le doigt. */
const elements = (D: Document) => [...D.body.querySelectorAll<HTMLElement>('*')].filter((e) => e.tagName !== 'SCRIPT');
const lis = (html: string) => new DOMParser().parseFromString(html, 'text/html');
function marque(f: Fichiers): Fichiers { const D = lis(f.html); elements(D).forEach((e, i) => e.setAttribute('data-e', String(i))); return { ...f, html: '<!DOCTYPE html>\n' + D.documentElement.outerHTML }; }
const CHOISIR = `<style>[data-e]{cursor:pointer}[data-choisi]{outline:3px dashed #0a84ff!important;outline-offset:2px}</style><script>addEventListener('click',function(e){e.preventDefault();e.stopImmediatePropagation();var el=e.target.closest('[data-e]');document.querySelectorAll('[data-choisi]').forEach(function(x){x.removeAttribute('data-choisi')});if(el)el.setAttribute('data-choisi','');parent.postMessage({page:true,touche:el?+el.getAttribute('data-e'):-1},'*')},true)</script>`;
const TEINTES = ['#ffffff', '#141417', '#d2352b', '#e07a2c', '#f2c230', '#3f8f4f', '#2787c7', '#7a45c4', '#e0608c'];

const NOMS: Record<Langue, string> = { html: 'index.html', css: 'style.css', js: 'script.js' };
/** L'aperçu : la page tourne dans un cadre isolé, à la taille d'un téléphone ou d'un ordinateur. */
export class Apercu {
  el: HTMLElement; private C: HTMLIFrameElement; private boite: HTMLElement; private mot: HTMLElement; private T = 0; private ligne = 0; large = false; private ecoute: (e: MessageEvent) => void;
  /** Modifier à la main : toucher un élément le choisit au lieu de le faire marcher. */ edition = false;
  constructor(private erreur: (l: number) => void = () => {}, private outils = true, private touche: (n: number) => void = () => {}) {
    this.C = h<HTMLIFrameElement>('iframe', { sandbox: 'allow-scripts', title: 'Aperçu' }); this.boite = h('div.s-boite', {}, this.C); this.mot = h('div.s-mot', { hidden: true }); const b = h('button.s-taille', { onclick: () => { this.large = !this.large; b.textContent = this.large ? '🖥️ Ordinateur' : '📱 Téléphone'; this.cadre(); } }, '📱 Téléphone'); this.el = h('div.s-apercu', {}, this.boite, this.mot, outils && b);
    this.ecoute = (e) => { if (e.source !== this.C.contentWindow || !e.data?.page) return; const d = e.data; if (d.touche !== undefined) { this.touche(d.touche); return; } if (d.erreur) { const l = this.ligne ? d.ligne - this.ligne : 0, vrai = l > 0 && l < 2000; this.dit((vrai ? `script.js, ligne ${l}. ` : '') + traduis(d.erreur), true); if (vrai) this.erreur(l); } else this.dit(d.log ?? d.info); }; addEventListener('message', this.ecoute);
  }
  private dit(t: string, faute = false) { this.mot.hidden = false; this.mot.textContent = t; this.mot.classList.toggle('faute', faute); }
  montre(f: Fichiers, vite = false) { clearTimeout(this.T); this.T = window.setTimeout(() => { const A = assemble(this.edition ? marque(f) : f); if (this.edition) A.doc += CHOISIR; this.mot.hidden = true; this.erreur(0); this.ligne = A.doc.slice(0, A.doc.lastIndexOf('<script>\n')).split('\n').length; this.C.srcdoc = A.doc; this.cadre(); }, vite ? 0 : 450); }
  /** Ajuste la page à la place disponible. */
  cadre() { const W = this.boite.clientWidth, H = this.boite.clientHeight; if (!W || !H) return; const w = this.large ? 960 : 390, k = this.large ? W / w : Math.min(1, W / w), l = this.large ? W : Math.min(W, w * k); this.C.style.cssText = `width:${w}px;height:${H / k}px;transform:scale(${k});left:${(W - l) / 2}px`; }
  ferme() { removeEventListener('message', this.ecoute); clearTimeout(this.T); }
}

export class Studio implements Vue {
  el = h('div.studio.at'); private a: Affaire | null = null; private ap: Apercu | null = null; private ed: Editeur | null = null; private lg: Langue = 'html'; private large = 0; private passe: Fichiers[] = []; private occupe = false; private choisi = -1; private vivant = true;
  private scene!: HTMLElement; private mot!: HTMLElement; private outils!: HTMLElement; private panneau!: HTMLElement; private T!: HTMLInputElement;
  constructor(private o: Ordi) { const L = this.projets(); this.a = L.find((x) => x.id === o.projetOuvert) ?? (o.projetOuvert === -1 ? null : L[0] ?? null); this.dessine(); }
  private projets() { return this.o.A.encours.filter((a) => a.m === 'web' && (a.etape === 'travail' || a.etape === 'maquette')); }
  private get f(): Fichiers { const a = this.a; if (a) { if (!a.code) { a.code = moderne(a.f); a.etape = 'travail'; } return a.code; } return (this.o.c.data.perso ??= moderne(MOI)); }
  private set f(v: Fichiers) { if (this.a) this.a.code = v; else this.o.c.data.perso = v; }
  private get faits(): Faits { return this.a?.f ?? MOI; }
  ferme() { this.vivant = false; this.ap?.ferme(); this.ap = null; this.o.g.save(); }
  maj() { const w = this.ap?.el.clientWidth ?? 0; if (w !== this.large) { this.large = w; this.ap?.cadre(); } }

  private dessine() {
    this.ap?.ferme(); this.ed = null; this.passe = []; this.choisi = -1; this.large = 0; const a = this.a; this.o.projetOuvert = a?.id ?? -1; if (a && a.etape === 'maquette') { a.code = undefined; void this.f; }
    this.ap = new Apercu((l) => this.ed && (this.lg === 'js' || !l) && this.ed.erreur(l), false, (n) => this.choisis(n)); this.ap.large = true;
    const L = this.projets(), puces = h('div.at-puces', {}, ...L.map((x) => h('button' + (x === a ? '.sel' : ''), { onclick: () => { this.a = x; this.dessine(); } }, x.f.nom)), h('button' + (a ? '' : '.sel'), { onclick: () => { this.a = null; this.dessine(); } }, 'Mon site'));
    const B = (t: string, titre: string, f: (b: HTMLElement) => void) => { const b: HTMLElement = h('button.at-outil', { title: titre, 'aria-label': titre, onclick: () => f(b) }, t); return b; };
    this.outils = h('div.at-outils', {}, B('↶', 'Annuler', () => this.annule()), a && B('📋', 'Ce que veut le client', () => this.voit(this.demandes())), B('✏️', 'Modifier à la main', (b) => { this.ap!.edition = !this.ap!.edition; b.classList.toggle('sel', this.ap!.edition); this.voit(null); this.peint(); this.dit(this.ap!.edition ? 'Touche un titre, une photo ou un bouton.' : ''); }), B('🎨', 'Couleurs', () => this.voit(this.themes())), B('</>', 'Voir le code', (b) => this.code(b)), B('⛶', 'Plein écran', () => this.plein()));
    this.outils.firstElementChild!.setAttribute('hidden', '');
    this.T = h<HTMLInputElement>('input', { type: 'text', placeholder: 'Dis ce que tu veux : « fais tout ce que le client demande »', autocomplete: 'off', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') void this.envoie(); } });
    if (!a) this.T.placeholder = 'Dis ce que tu veux sur ton site';
    const dicte = h('button.at-micro', { title: 'Parler', onclick: () => dicter(this.T, dicte, () => void this.envoie()) }, '🎤'); this.mot = h('div.at-mot'); this.panneau = h('div.at-panneau', { hidden: true }); this.scene = h('div.at-scene', {}, this.ap.el, this.panneau, this.mot);
    this.el.replaceChildren(h('header.at-tete', {}, puces, this.outils, a ? h('button.at-livre', { onclick: () => void this.livre() }, 'Livrer') : null), this.scene, h('div.at-barre', {}, micro() ? dicte : null, this.T, h('button.at-envoi', { title: 'Envoyer', onpointerdown: (e: Event) => e.preventDefault(), onclick: () => void this.envoie() }, '➤')));
    this.peint(true);
  }
  private peint(vite = true) { this.ap?.montre(this.f, vite); requestAnimationFrame(() => this.ap?.cadre()); }
  private dit(t: string, attente = false) { this.mot.textContent = t; this.mot.classList.toggle('attente', attente); clearTimeout(this.motT); if (t && !attente) this.motT = window.setTimeout(() => (this.mot.textContent = ''), 7000); } private motT = 0;
  private garde() { this.passe.push({ ...this.f }); if (this.passe.length > 12) this.passe.shift(); this.outils.firstElementChild!.removeAttribute('hidden'); }
  private annule() { const v = this.passe.pop(); if (!v) return; this.f = v; if (!this.passe.length) this.outils.firstElementChild!.setAttribute('hidden', ''); this.ed?.met(v[this.lg], this.lg); this.voit(null); this.peint(); this.dit('Annulé.'); }
  private voit(x: HTMLElement | null) { const meme = x && this.panneau.dataset.k === x.className && !this.panneau.hidden; this.panneau.hidden = !x || !!meme; this.panneau.dataset.k = x?.className ?? ''; this.panneau.replaceChildren(...(x && !meme ? [h('button.at-x', { onclick: () => this.voit(null), 'aria-label': 'Fermer' }, '✕'), x] : [])); }

  // ---------- Dire ce qu'on veut ----------
  private async envoie() {
    const t = this.T.value.trim(); if (!t || this.occupe) return; this.T.value = ''; this.T.blur(); this.voit(null);
    const a = this.a, f = this.f, liste = a ? a.cles.map((k) => BESOINS[k].dit(a.f)) : [];
    if (/^\s*(annule|reviens|remets comme avant)/i.test(t)) { this.annule(); return; }
    this.occupe = true; this.el.classList.add('occupe'); this.dit('L’IA écrit le code…', true); this.o.g.sound.tone(660, 0.08, 0.03, 'triangle', 990);
    const r = await iaSite(t, f, a ? a.f : null, liste); this.occupe = false; this.el.classList.remove('occupe'); if (!this.vivant || this.a !== a) return;
    if (typeof r === 'object') { this.garde(); this.f = r.f; this.fin(r.dit); return; }
    // Pas d'IA : Pixel, l'assistant à règles, fait ce qu'il sait faire.
    const tout = a && /\b(tout|site|page)\b|demande/i.test(t) && /\b(fais|cr[ée]e|ajoute|mets|construis|[ée]cris)/i.test(t); let n = f, dit = '';
    if (tout) { for (const k of a.cles) { const x = demande(NOMS_DEMANDE[k] ?? '', n, a.f); if (x.f) n = x.f; } n = { ...n, html: n.html.replace(/\s*<section class="bientot">[\s\S]*?<\/section>/, '') }; dit = 'J’ai ajouté ce que le client demande.'; }
    else { const x = demande(t, f, this.faits); n = x.f ?? f; dit = x.dit; }
    if (n !== f) { this.garde(); this.f = n; } this.fin((r === 'absente' ? 'IA pas encore branchée, Pixel répond : ' : 'IA indisponible, Pixel répond : ') + dit);
  }
  private fin(mot: string) { this.ed?.met(this.f[this.lg], this.lg); this.peint(); this.dit(mot); this.o.g.sound.tone(880, 0.1, 0.03, 'triangle', 1320); this.o.g.save(); }

  // ---------- À la main ----------
  private change(n: number, fait: (e: HTMLElement) => void) { const D = lis(this.f.html), e = elements(D)[n]; if (!e) return; this.garde(); fait(e); this.f = { ...this.f, html: '<!DOCTYPE html>\n' + D.documentElement.outerHTML + '\n' }; this.ed?.met(this.f[this.lg], this.lg); this.peint(); this.o.g.save(); }
  private choisis(n: number) {
    this.choisi = n; const e = elements(lis(this.f.html))[n]; if (!e) { this.voit(null); return; } const box = h('div.at-edit'), tag = e.tagName;
    if (tag === 'IMG') box.append(h('div.at-photos', {}, ...Object.entries(PHOTOS).map(([k, [ic]]) => h('button', { onclick: () => { this.change(this.choisi, (x) => x.setAttribute('src', `photos/${k}.jpg`)); this.voit(null); } }, ic))));
    else {
      if (!e.children.length || /^(H1|H2|H3|P|BUTTON|LI|A|SUMMARY)$/.test(tag)) { const i = h<HTMLInputElement>('input', { type: 'text', value: e.textContent?.trim() ?? '' }), ok = () => { this.change(this.choisi, (x) => { const seul = [...x.childNodes].find((c) => c.nodeType === 3 && c.textContent?.trim()); if (x.children.length && seul) seul.textContent = i.value + ' '; else x.textContent = i.value; }); this.voit(null); }; i.onkeydown = (k) => { if (k.key === 'Enter') ok(); }; box.append(h('div.at-texte', {}, i, h('button.at-ok', { onclick: ok }, 'OK'))); }
      const bloc = /^(BUTTON|HEADER|SECTION|MAIN|FOOTER|NAV|DIV|LI)$/.test(tag); box.append(h('div.at-teintes', {}, ...TEINTES.map((c) => h('button', { style: `background:${c}`, 'aria-label': 'Couleur', onclick: () => this.change(this.choisi, (x) => { if (bloc) { x.style.background = c; x.style.color = /#(fff|f2c)/i.test(c) ? '#141417' : '#ffffff'; } else x.style.color = c; }) })), h('button.at-jeter', { title: 'Enlever', onclick: () => { this.change(this.choisi, (x) => x.remove()); this.voit(null); } }, '🗑')));
    }
    this.panneau.hidden = true; this.voit(box);
  }
  private themes() { return h('div.at-themes', {}, ...Object.entries(PALETTES).map(([id, p]) => h('button', { onclick: () => { this.garde(); this.f = { ...this.f, css: theme(this.f.css, id) }; this.ed?.met(this.f[this.lg], this.lg); this.peint(); this.o.g.save(); } }, ...[p.c[0], p.c[2], p.c[4]].map((c) => h('i', { style: `background:${c}` })), h('span', {}, p.nom)))); }
  private demandes() { const a = this.a!; return h('div.at-demandes', {}, h('b', {}, `${a.f.patron} veut :`), ...a.cles.map((k) => h('p', {}, BESOINS[k].dit(a.f))), h('p.o-aide', {}, a.f.gout)); }

  // ---------- Le code, le plein écran ----------
  private code(b: HTMLElement) {
    if (this.ed) { this.ed = null; b.classList.remove('sel'); this.scene.classList.remove('avec-code'); this.scene.querySelector('.at-code')?.remove(); this.peint(); return; }
    b.classList.add('sel'); this.ed = new Editeur(this.lg, (s) => { this.f[this.lg] = s; this.ap!.montre(this.f); }); this.ed.met(this.f[this.lg], this.lg);
    const onglets = h('div.s-onglets'); for (const l of ['html', 'css', 'js'] as Langue[]) onglets.append(h('button' + (l === this.lg ? '.sel' : ''), { onclick: (e: Event) => { this.lg = l; this.ed!.met(this.f[l], l); for (const x of onglets.children) x.classList.toggle('sel', x === e.currentTarget); } }, { html: 'index.html', css: 'style.css', js: 'script.js' }[l]));
    this.scene.classList.add('avec-code'); this.scene.prepend(h('div.at-code', {}, onglets, this.ed.el)); this.peint();
  }
  private plein() { const F = h<HTMLIFrameElement>('iframe', { sandbox: 'allow-scripts', title: 'Ton site' }); F.srcdoc = assemble(this.f).doc; const v = h('div.at-plein', {}, F, h('button', { onclick: () => v.remove(), 'aria-label': 'Fermer' }, '✕')); this.el.append(v); }

  // ---------- Livrer ----------
  private async livre() {
    const a = this.a; if (!a || this.occupe) return; this.occupe = true; this.voit(null); this.dit(`${a.f.patron} regarde ton site…`, true);
    const R = this.o.A.regles(a); for (const k of ['photo', 'menu', 'sombre', 'faq'] as const) R[k] ??= BESOINS[k].regle(a.f);
    const b: Bilan = await essaie(a.code!, R); this.occupe = false; if (!this.vivant || this.a !== a) return; this.dit('');
    const juge = this.o.A.juge2(a, b), carte = h('div.at-bilan', {}, h('b', {}, `${a.f.patron} :`), h('p', {}, juge.dit), juge.manque ? h('div.at-choix', {}, h('button', { onclick: () => this.voit(null) }, 'Corriger'), h('button.at-ok', { onclick: () => this.paie(a, b) }, `Livrer quand même (${eur(juge.prix)})`)) : h('div.at-choix', {}, h('button.at-ok', { onclick: () => this.paie(a, b) }, `Encaisser ${eur(juge.prix)}`)));
    this.panneau.hidden = true; this.voit(carte); this.o.g.sound.bell();
  }
  private paie(a: Affaire, b: Bilan) { const r = this.o.A.livreVite(a, b); this.o.g.sound.whoosh(); this.a = this.projets()[0] ?? null; this.dessine(); this.dit(`${a.f.nom} est en ligne. +${eur(r.prix)} · ${'★'.repeat(r.note)}`); }
}
/** Le site à soi : pas de client, tout est libre. */
const MOI: Faits = { nom: 'Mon site', type: 'un site personnel', patron: 'Toi', caractere: 'cool', slogan: 'Fait par moi', horaires: 'quand je veux', tel: '01 99 00 00 00', adresse: 'rue des Tilleuls', email: 'moi@exemple.test', prix: [['Idée', 1], ['Dessin', 2], ['Coup de main', 3]], photo: 'appareil', faq: [['C’est toi qui l’as fait ?', 'Oui.']], hasard: ['Jeu', 'Musique', 'Sport', 'Film'], aime: ['nuit'], deteste: [], gout: 'Libre.', appel: 'Me dire bonjour', merci: 'Merci !' };
/** Ce que Pixel comprend pour chaque demande, quand on lui dit « fais tout ». */
const NOMS_DEMANDE: Partial<Record<keyof typeof BESOINS, string>> = { titre: 'change le titre', slogan: 'ajoute le slogan', horaires: 'ajoute les horaires', prix: 'ajoute les prix', photo: 'ajoute la photo', adresse: 'ajoute l’adresse', tel: 'ajoute le numéro de téléphone', bouton: 'ajoute le bouton', menu: 'ajoute le menu', mobile: 'adapte au téléphone', aime: 'ajoute un compteur j’aime', formulaire: 'ajoute un formulaire pour le mail', faq: 'ajoute la question qui se déplie', sombre: 'ajoute le mode sombre', hasard: 'ajoute le bouton surprise', calcul: 'ajoute le calcul du total', liste: 'ajoute une liste à remplir', filtre: 'ajoute la recherche', rebours: 'ajoute le compte à rebours' };

type Reco = { lang: string; interimResults: boolean; onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string }; isFinal: boolean }; length: number } }) => void; onend: () => void; onerror: () => void; start(): void; stop(): void };
const micro = () => (window as unknown as Record<string, new () => Reco>).SpeechRecognition ?? (window as unknown as Record<string, new () => Reco>).webkitSpeechRecognition;
/** On parle au lieu d'écrire : le navigateur transcrit. */
export function dicter(T: HTMLInputElement | HTMLTextAreaElement, b: HTMLElement, fini: () => void) { const M = micro(); if (!M || b.classList.contains('on')) return; const r = new M(); r.lang = 'fr-FR'; r.interimResults = true; r.onresult = (e) => { T.value = e.results[e.results.length - 1][0].transcript; }; r.onerror = () => b.classList.remove('on'); r.onend = () => { b.classList.remove('on'); if (T.value.trim()) fini(); }; b.classList.add('on'); try { r.start(); } catch { b.classList.remove('on'); } }
