// Studio : le logiciel du développeur. Maquette d'abord, puis le vrai code (HTML, CSS, JavaScript), l'aperçu, les demandes du client et Pixel.
import type { Ordi, Vue } from '../ui/ordi';
import { h } from '../ui/dom';
import type { Affaire } from './affaires';
import { BESOINS, PALETTES, PLANS, POLICES, squelette, type Cle, type Maquette } from './besoins';
import { Editeur, type Langue } from './editeur';
import { assemble, essaie, traduis, type Fichiers } from './page';
import { demande, relis } from './pixel';

const NOMS: Record<Langue, string> = { html: 'index.html', css: 'style.css', js: 'script.js' };
/** L'aperçu : la page tourne dans un cadre isolé, à la taille d'un téléphone ou d'un ordinateur. */
export class Apercu {
  el: HTMLElement; private C: HTMLIFrameElement; private boite: HTMLElement; private mot: HTMLElement; private T = 0; private ligne = 0; large = false; private ecoute: (e: MessageEvent) => void;
  constructor(private erreur: (l: number) => void = () => {}, private outils = true) {
    this.C = h<HTMLIFrameElement>('iframe', { sandbox: 'allow-scripts', title: 'Aperçu' }); this.boite = h('div.s-boite', {}, this.C); this.mot = h('div.s-mot', { hidden: true }); const b = h('button.s-taille', { onclick: () => { this.large = !this.large; b.textContent = this.large ? '🖥️ Ordinateur' : '📱 Téléphone'; this.cadre(); } }, '📱 Téléphone'); this.el = h('div.s-apercu', {}, this.boite, this.mot, outils && b);
    this.ecoute = (e) => { if (e.source !== this.C.contentWindow || !e.data?.page) return; const d = e.data; if (d.erreur) { const l = this.ligne ? d.ligne - this.ligne : 0, vrai = l > 0 && l < 2000; this.dit((vrai ? `script.js, ligne ${l}. ` : '') + traduis(d.erreur), true); if (vrai) this.erreur(l); } else this.dit(d.log ?? d.info); }; addEventListener('message', this.ecoute);
  }
  private dit(t: string, faute = false) { this.mot.hidden = false; this.mot.textContent = t; this.mot.classList.toggle('faute', faute); }
  montre(f: Fichiers, vite = false) { clearTimeout(this.T); this.T = window.setTimeout(() => { const A = assemble(f); this.mot.hidden = true; this.erreur(0); this.ligne = A.doc.slice(0, A.doc.lastIndexOf('<script>\n')).split('\n').length; this.C.srcdoc = A.doc; this.cadre(); }, vite ? 0 : 450); }
  /** Ajuste la page à la place disponible. */
  cadre() { const W = this.boite.clientWidth, H = this.boite.clientHeight; if (!W || !H) return; const w = this.large ? 960 : 390, k = this.large ? W / w : Math.min(1, W / w), l = this.large ? W : Math.min(W, w * k); this.C.style.cssText = `width:${w}px;height:${H / k}px;transform:scale(${k});left:${(W - l) / 2}px`; }
  ferme() { removeEventListener('message', this.ecoute); clearTimeout(this.T); }
}

export class Studio implements Vue {
  el = h('div.studio'); private a: Affaire | null = null; private ap: Apercu | null = null; private ed: Editeur | null = null; private f: Langue = 'html'; private onglet: 'apercu' | 'demandes' | 'pixel' = 'apercu'; private etape = ''; private taille = 0; private fil: [string, boolean][] = []; private essai = false;
  constructor(private o: Ordi) { const L = this.projets(); this.a = L.find((x) => x.id === o.projetOuvert) ?? (L.length === 1 ? L[0] : null); this.dessine(); }
  private projets() { return this.o.A.encours.filter((a) => a.m === 'web'); }
  ferme() { this.ap?.ferme(); this.ap = null; this.o.g.save(); }
  maj() { if (this.a && this.a.etape + this.a.enPanne !== this.etape) this.dessine(); const w = this.ap?.el.clientWidth ?? 0; if (w !== this.taille) { this.taille = w; this.ap?.cadre(); } }
  private dessine() {
    this.ap?.ferme(); this.ap = null; this.ed = null; const a = this.a; this.etape = a ? a.etape + a.enPanne : ''; this.taille = 0; if (!a) { this.liste(); return; } this.o.projetOuvert = a.id; if (a.etape === 'maquette') this.maquette(a); else if (a.etape === 'travail') this.code(a); else this.attente(a);
  }
  private liste() { const L = this.projets(); this.el.replaceChildren(L.length ? h('div.o-bureau', {}, h('h2', {}, 'Tes projets'), ...L.map((a) => h('button.o-carte', { onclick: () => { this.a = a; this.dessine(); } }, h('div', {}, h('b', {}, a.f.nom), h('span', {}, a.f.type)), h('em', {}, this.o.A.delai(a))))) : h('div.o-vide', {}, h('p', {}, 'Pas de site à faire pour l’instant.'), h('button.o-gros', { onclick: () => this.o.va('offres') }, 'Trouver un client'), h('p', {}, 'Tu veux t’entraîner ? Ouvre « Apprendre ».'))); }
  private tete(a: Affaire, ...reste: (HTMLElement | null)[]) { return h('header.s-tete', {}, h('button.s-retour', { onclick: () => { this.a = null; this.dessine(); }, 'aria-label': 'Projets' }, '‹'), h('b', {}, a.f.nom), h('span', {}, this.o.A.delai(a)), ...reste); }
  private attente(a: Affaire) { this.el.replaceChildren(this.tete(a), h('div.o-vide', {}, h('p', {}, a.etape === 'attente' ? `${a.f.patron} regarde ton travail. Sa réponse arrive par mail dans quelques minutes.` : 'Ce projet est livré.'), h('button.o-gros', { onclick: () => this.o.courrier(a) }, 'Voir les mails'))); }

  // ---------- La maquette ----------
  private maquette(a: Affaire) {
    const M: Maquette = a.maq ? { ...a.maq } : { palette: 'sobre', police: 'moderne', plan: 'centre' }; this.ap = new Apercu(undefined, false); const montre = () => { const s = squelette(a.f, M); s.html = s.html.replace('<h1>Mon site</h1>', `<h1>${a.f.nom}</h1>\n<p>${a.f.slogan}</p>`).replace('<main>\n', `<main>\n<h2>Bienvenue</h2><p>Ici, il y aura tes textes, tes prix et tes photos.</p><button>${a.f.appel}</button>`); this.ap!.montre(s, true); };
    const groupe = (k: keyof Maquette, t: string, L: [string, HTMLElement | string][]) => { const d = h('div.s-choix'); for (const [id, x] of L) { const b = h('button' + (M[k] === id ? '.sel' : ''), { onclick: () => { M[k] = id; for (const y of d.children) y.classList.toggle('sel', y === b); this.o.g.sound.click(); montre(); } }, x); d.append(b); } return h('div', {}, h('h4', {}, t), d); };
    this.el.replaceChildren(this.tete(a, h('button.o-btn', { onclick: () => { this.o.A.maquette(a, M); this.o.dit(`Maquette envoyée à ${a.f.patron}.`); this.dessine(); } }, 'Envoyer la maquette')), h('div.s-corps', {}, h('div.s-reglages', {}, h('p.o-aide', {}, `« ${a.f.gout} »`), groupe('palette', 'Couleurs', Object.entries(PALETTES).map(([id, p]) => [id, h('span.s-pal', {}, ...[p.c[0], p.c[2], p.c[4]].map((c) => h('i', { style: `background:${c}` })), p.nom)])), groupe('police', 'Écriture', Object.entries(POLICES).map(([id, p]) => [id, h('span', { style: `font-family:${p.css.replace(/"/g, "'")}` }, p.nom)])), groupe('plan', 'Mise en page', Object.entries(PLANS).map(([id, p]) => [id, p.nom]))), this.ap.el)); montre();
  }

  // ---------- Le code ----------
  private code(a: Affaire) {
    const f = a.code!; this.ap = new Apercu((l) => this.ed && (this.f === 'js' || !l) && this.ed.erreur(l)); this.ed = new Editeur(this.f, (s) => { f[this.f] = s; this.ap!.montre(f); }); this.ed.met(f[this.f], this.f); const fich = h('div.s-onglets'), droite = h('div.s-onglets'), vue = h('div.s-vue');
    const ouvre = (l: Langue, montre?: string) => { this.f = l; this.ed!.met(f[l], l); for (const b of fich.children) b.classList.toggle('sel', (b as HTMLElement).dataset.k === l); if (montre) setTimeout(() => this.ed?.montre(montre), 30); }; for (const l of ['html', 'css', 'js'] as Langue[]) fich.append(h('button' + (l === this.f ? '.sel' : ''), { onclick: () => ouvre(l), 'data-k': l }, NOMS[l]));
    const va = (k: Studio['onglet']) => { this.onglet = k; for (const b of droite.children) b.classList.toggle('sel', (b as HTMLElement).dataset.k === k); vue.replaceChildren(k === 'apercu' ? this.ap!.el : k === 'demandes' ? this.demandes(a) : this.pixel(a, f, ouvre)); if (k === 'apercu') { this.ap!.montre(f, true); requestAnimationFrame(() => this.ap?.cadre()); } }; for (const [k, t] of [['apercu', 'Aperçu'], ['demandes', 'Demandes'], ['pixel', '✨ Pixel']] as [Studio['onglet'], string][]) droite.append(h('button', { onclick: () => va(k), 'data-k': k }, t));
    const envoie = h<HTMLButtonElement>('button.o-btn', { onclick: async () => { if (this.essai) return; this.essai = true; envoie.textContent = 'Envoi…'; const b = await essaie(f, this.o.A.regles(a)); this.essai = false; if (this.a !== a || a.etape !== 'travail') return; this.o.A.envoieWeb(a, b); this.o.g.sound.whoosh(); this.o.dit(`C’est parti ! ${a.f.patron} va regarder.`); this.dessine(); } }, 'Envoyer au client'); this.el.replaceChildren(this.tete(a, envoie), h('div.s-corps', {}, h('div.s-gauche', {}, fich, this.ed.el), h('div.s-droite', {}, droite, vue))); va(this.onglet);
  }
  /** Les mails du client, et une liste que l'on coche soi-même. */
  private demandes(a: Affaire) {
    const coche = (k: Cle) => { const b = h<HTMLInputElement>('input', { type: 'checkbox', checked: a.coche.includes(k), onchange: () => { a.coche = b.checked ? [...a.coche, k] : a.coche.filter((x) => x !== k); } }); return h('label.s-coche', {}, b, BESOINS[k].nom); };
    return h('div.s-demandes', {}, h('p.o-aide', {}, 'Coche toi-même ce que tu penses avoir fini. Personne ne vérifie à ta place : c’est le client qui jugera.'), ...a.cles.map(coche), h('h4', {}, 'Ses mails'), ...a.mails.filter((m) => !m.info && !m.moi).map((m) => h('div.o-mail', {}, m.txt)).reverse());
  }
  private pixel(a: Affaire, f: Fichiers, ouvre: (l: Langue, m?: string) => void) {
    if (!this.fil.length) this.fil.push(['Je suis Pixel, ton assistant. Dis-moi quoi faire : « ajoute les prix », « mets le bouton en vert », « le bouton ne marche pas », « vérifie ». J’écris le code, tu le relis.', false]); const L = h('div.s-fil'), T = h<HTMLInputElement>('input', { type: 'text', placeholder: 'Dis-lui quoi faire…', autocomplete: 'off', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') envoie(); } }), peint = () => { L.replaceChildren(...this.fil.map(([t, moi]) => h('div.o-mail' + (moi ? '.moi' : ''), {}, t))); L.scrollTop = 1e6; }; let avant: Fichiers | null = null;
    const envoie = async () => { const t = T.value.trim(); if (!t) return; T.value = ''; this.fil.push([t, true]); peint(); const s = t.toLowerCase();
      if (/annule|remets comme avant|reviens/.test(s)) { if (avant) { Object.assign(f, avant); avant = null; ouvre(this.f); this.ap!.montre(f); this.fil.push(['C’est annulé, le code est comme avant.', false]); } else this.fil.push(['Il n’y a rien à annuler.', false]); peint(); return; }
      if (/v[ée]rifi|relis|compare|il manque/.test(s)) { const b = await essaie(f, this.o.A.regles(a)); this.fil.push([relis(a.cles.filter((k) => !b.res[k]), b.allure), false]); peint(); return; }
      const r = demande(t, f, a.f0); if (r.f) { avant = { ...f }; Object.assign(f, r.f); this.ap!.montre(f); this.o.g.sound.tone(880, 0.08, 0.03, 'triangle', 1320); } if (r.ou) ouvre(r.ou, r.montre); this.fil.push([r.dit, false]); setTimeout(peint, 250); };
    const dicte = h('button.s-micro', { title: 'Parler', onclick: () => dicter(T, dicte, () => void envoie()) }, '🎤'); setTimeout(peint); return h('div.s-pixel', {}, L, h('div.o-ecrire', {}, T, micro() ? dicte : null, h('button.o-btn', { onpointerdown: (e: Event) => e.preventDefault(), onclick: () => void envoie() }, 'OK')));
  }
}
type Reco = { lang: string; interimResults: boolean; onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string }; isFinal: boolean }; length: number } }) => void; onend: () => void; onerror: () => void; start(): void; stop(): void };
const micro = () => (window as unknown as Record<string, new () => Reco>).SpeechRecognition ?? (window as unknown as Record<string, new () => Reco>).webkitSpeechRecognition;
/** On parle au lieu d'écrire : le navigateur transcrit. */
export function dicter(T: HTMLInputElement | HTMLTextAreaElement, b: HTMLElement, fini: () => void) { const M = micro(); if (!M || b.classList.contains('on')) return; const r = new M(); r.lang = 'fr-FR'; r.interimResults = true; r.onresult = (e) => { T.value = e.results[e.results.length - 1][0].transcript; }; r.onerror = () => b.classList.remove('on'); r.onend = () => { b.classList.remove('on'); if (T.value.trim()) fini(); }; b.classList.add('on'); try { r.start(); } catch { b.classList.remove('on'); } }
