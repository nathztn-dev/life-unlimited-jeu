// Écran titre, pause et armoire (personnalisation).
import { DESTINATIONS, type Loin } from '../data/destinations';
import type { Quality } from '../render/renderer';
import type { Look } from '../entities/character';
import { enfile, garde, habit, valide, type Habit, type Slot } from '../entities/habits';
import { Home } from './home';
export const VERSION = '1.39.0';
export type Settings = { /** Douche faite à la main ou toute seule. */ shower: 'manuelle' | 'automatique'; quality: Quality; volume: number; sens: number; /** Bouton pour voler. */ superman?: 'non' | 'oui' };
export const AVATARS = ['Male_Perso', 'Female_Perso', 'Male_Adult_17', 'Male_Adult_10', 'Male_Adult_16', 'Male_Adult_04', 'Female_Adult_01', 'Female_Adult_17', 'Female_Adult_05'];
const COLORS = ['#22262b', '#e8e6e0', '#7b8490', '#a3262e', '#c8662b', '#d9b13b', '#3f6b45', '#2b6f86', '#27407a', '#6b4a7f', '#c98ba0', '#7a5a3e'];
const html = (s: string) => { const d = document.createElement('div'); d.innerHTML = s.trim(); return d.firstElementChild as HTMLElement; };

const seg = (k: string, list: string[]) => `<div class="seg">${list.map((q) => `<button data-${k}="${q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}</div>`;

export class Menu {
  private el: HTMLElement; private ward: HTMLElement; private sheet: HTMLElement; private home = new Home();
  constructor(private cb: { /** Cache-cache à plusieurs. */ cache: () => void; quitte: () => void; play: () => void; tidy: () => void; reset: () => void; settings: (s: Settings) => void; look: (l: Look) => void; closeWardrobe: () => void; carte: () => void; /** Aller sur l'île ou en revenir. */ voyage: (ou?: Loin) => void; /** Bouton d'essai : de l'argent facile. */ argent: () => void; /** Plantages et erreurs notés. */ journal: () => string; /** Vêtement déjà acheté ? */ owns: (id: string) => boolean }, private s: Settings, private look: Look) {
    const tuile = (k: string, i: string, t: string) => `<button data-${k}><i>${i}</i><span>${t}</span></button>`;
    this.el = html(`<div class="menu"><div class="pz"><header><h2 class="script">Pause</h2><p data-when></p></header><div class="pz-grand">${tuile('play', '▶', 'Reprendre')}</div><div class="pz-tuiles">${tuile('carte', '🗺️', 'Carte')}${tuile('ile', '✈️', 'Voyager')}${tuile('jeux', '🎮', 'Les jeux')}${tuile('set', '⚙️', 'Réglages')}</div><div class="pz-petits"><button data-tidy><span>Tout ranger et réparer</span></button><button data-argent><span>+500 € (essai)</span></button><button data-new><span>Nouvelle vie</span></button></div></div></div>`);
    this.jeux = html(`<div class="sheet jeux-pause" role="dialog" aria-label="Les jeux"><div class="page"><header><h2 class="script">Les jeux</h2><button data-back>Retour</button></header><div class="jeux"><button class="sel" data-libre><i>🏠</i><b>Mode libre</b><small>Tu y es</small></button><button disabled><i>💎</i><b>Chasse au trésor</b><small>Bientôt</small></button><button data-cache><i>🙈</i><b>Cache-cache</b><small>2 à 4 joueurs</small></button></div></div></div>`);
    this.sheet = html(`<div class="sheet" role="dialog" aria-label="Réglages"><div class="page"><header><h2 class="script">Réglages</h2><button data-back>Retour</button></header>
      <div class="set"><label>Qualité graphique</label>${seg('q', ['basse', 'moyenne', 'haute'])}<label>Douche</label>${seg('s', ['manuelle', 'automatique'])}<label>Mode vol (Superman)</label>${seg('v', ['non', 'oui'])}
      <label for="vol">Volume</label><input id="vol" type="range" min="0" max="1" step="0.05" value="${s.volume}"><label for="sens">Sensibilité (souris, stick)</label><input id="sens" type="range" min="0.3" max="2.5" step="0.1" value="${s.sens}"></div>
      <div class="help"><section><h3>À pied</h3><p><kbd>ZQSD</kbd>se déplacer</p><p><kbd>Maj</kbd>courir</p><p><kbd>Espace</kbd>sauter</p><p><kbd>Molette</kbd>zoom</p><p><kbd>M</kbd>carte et GPS</p><p><kbd>T</kbd>téléphone</p></section><section><h3>Les objets</h3><p><kbd>Clic</kbd>utiliser, prendre, poser</p><p><kbd>Clic long</kbd>soulever un meuble</p><p><kbd>Clic droit</kbd>lancer</p><p><kbd>R</kbd>tourner</p><p><kbd>F</kbd>manger, dormir</p></section><section><h3>En voiture</h3><p><kbd>Espace</kbd>frein à main</p><p><kbd>H</kbd>klaxon</p><p><kbd>F</kbd>phares</p><p><kbd>E</kbd>sortir</p></section><section class="large"><h3>Manette, comme dans GTA</h3><div data-pad></div></section></div>
      <p class="gpu">Version ${VERSION}<span data-gpu></span></p><button class="journal" data-journal>Journal de plantage</button><pre class="journal-texte" data-jt hidden></pre></div></div>`);
    this.ward = html(`<div class="ward" role="dialog" aria-label="Armoire"><header><h2 class="script">Ton armoire</h2><div class="row"><button data-prev aria-label="Personnage précédent">‹</button><span data-n></span><button data-next aria-label="Personnage suivant">›</button></div></header>
      <div class="rail" data-rail></div>
      <div class="teintes"><h3>Haut</h3><div class="sw" data-k="top"></div><h3>Bas</h3><div class="sw" data-k="bottom"></div></div>
      <footer><label for="hgt">Taille</label><input id="hgt" type="range" min="0.92" max="1.06" step="0.01"><button class="main" data-ok>C'est moi</button></footer></div>`);
    this.choix = html(`<div class="sheet choix" role="dialog" aria-label="Partir en voyage"><div class="page"><header><h2 class="script">Où veux-tu partir ?</h2><button data-back>Retour</button></header><div class="lieux">${Object.entries(DESTINATIONS).map(([id, d]) => `<button data-ou="${id}" style="--t:${d.teinte}"><b>${d.nom}</b><small>${d.sous}</small></button>`).join('')}</div></div></div>`);
    document.body.append(this.el, this.ward, this.sheet, this.choix, this.jeux);
    const $ = (q: string, r = this.el) => r.querySelector(q) as HTMLElement;
    for (const r of [document.getElementById('home')!, this.el]) {
      $('[data-play]', r).onclick = () => cb.play(); $('[data-set]', r).onclick = () => this.settings(true); let sure = 0;
      $('[data-new]', r).onclick = (e) => { const c = e.currentTarget as HTMLElement, b = c.querySelector('span') ?? c; if (!sure) { b.textContent = 'Effacer ta partie ?'; sure = window.setTimeout(() => { sure = 0; b.textContent = 'Nouvelle vie'; }, 3500); } else { clearTimeout(sure); cb.reset(); } };
    }
    $('[data-jeux]').onclick = () => this.voirJeux(true); $('[data-back]', this.jeux).onclick = () => this.voirJeux(false); $('[data-libre]', this.jeux).onclick = () => { this.voirJeux(false); if (this.plusieurs) cb.quitte(); else cb.play(); }; $('[data-cache]', this.jeux).onclick = () => { this.voirJeux(false); cb.cache(); }; $('[data-cache]', document.getElementById('home')!).onclick = () => cb.cache(); this.jeux.onclick = (e) => { if (e.target === this.jeux) this.voirJeux(false); }; $('[data-tidy]').onclick = () => cb.tidy(); $('[data-carte]').onclick = () => cb.carte(); $('[data-ile]').onclick = () => (this.parti ? cb.voyage() : this.part(true)); this.choix.querySelectorAll<HTMLElement>('[data-ou]').forEach((b) => (b.onclick = () => { this.part(false); cb.voyage(b.dataset.ou as Loin); })); $('[data-back]', this.choix).onclick = () => this.part(false); this.choix.onclick = (e) => { if (e.target === this.choix) this.part(false); }; $('[data-argent]').onclick = () => cb.argent(); $('[data-back]', this.sheet).onclick = () => this.settings(false); this.sheet.onclick = (e) => { if (e.target === this.sheet) this.settings(false); };
    addEventListener('keydown', (e) => { if (e.code !== 'Escape') return; if (this.sheet.classList.contains('on')) this.settings(false); if (this.choix.classList.contains('on')) this.part(false); if (this.jeux.classList.contains('on')) this.voirJeux(false); });
    this.sheet.querySelectorAll<HTMLElement>('[data-q]').forEach((b) => (b.onclick = () => { this.s.quality = b.dataset.q as Quality; this.marks(); cb.settings(this.s); }));
    this.sheet.querySelectorAll<HTMLElement>('[data-s]').forEach((b) => (b.onclick = () => { this.s.shower = b.dataset.s as Settings['shower']; this.marks(); cb.settings(this.s); }));
    $('[data-journal]', this.sheet).onclick = () => { const p = $('[data-jt]', this.sheet); p.hidden = !p.hidden; p.textContent = cb.journal(); if (!p.hidden) p.scrollIntoView({ block: 'nearest' }); };
    this.sheet.querySelectorAll<HTMLElement>('[data-v]').forEach((b) => (b.onclick = () => { this.s.superman = b.dataset.v as 'non' | 'oui'; this.marks(); cb.settings(this.s); }));
    ($('#vol', this.sheet) as HTMLInputElement).oninput = (e) => { this.s.volume = +(e.target as HTMLInputElement).value; cb.settings(this.s); }; ($('#sens', this.sheet) as HTMLInputElement).oninput = (e) => { this.s.sens = +(e.target as HTMLInputElement).value; cb.settings(this.s); };
    const W = this.ward; const step = (d: number) => { this.look.avatar = AVATARS[(AVATARS.indexOf(this.look.avatar) + d + AVATARS.length) % AVATARS.length]; this.change(); };
    $('[data-prev]', W).onclick = () => step(-1); $('[data-next]', W).onclick = () => step(1); $('[data-ok]', W).onclick = () => cb.closeWardrobe(); ($('#hgt', W) as HTMLInputElement).oninput = (e) => { this.look.height = +(e.target as HTMLInputElement).value; this.change(); };
    W.querySelectorAll<HTMLElement>('.sw').forEach((r) => { const k = r.dataset.k as 'top' | 'bottom'; for (const c of [null, ...COLORS]) { const b = document.createElement('button'); b.dataset.c = c ?? ''; b.title = c ? 'Couleur' : "Couleur d'origine"; if (c) b.style.background = c; else b.textContent = '×'; b.onclick = () => { this.look[k] = c; this.change(); }; r.append(b); } });
    this.marks(); this.change(false);
  }
  /** Pour la manette : l'écran ouvert, comment en sortir. */
  get ouvert() {
    const R = this.jeux.classList.contains('on') ? { racine: this.jeux, retour: () => this.voirJeux(false), reprendre: () => this.voirJeux(false) } : this.choix.classList.contains('on') ? { racine: this.choix, retour: () => this.part(false), reprendre: () => this.part(false) } : this.sheet.classList.contains('on') ? { racine: this.sheet, retour: () => this.settings(false), reprendre: () => this.settings(false) } : this.ward.classList.contains('on') ? { racine: this.ward, retour: () => this.cb.closeWardrobe(), reprendre: () => this.cb.closeWardrobe(), onglet: (d: number) => (this.ward.querySelector(d < 0 ? '[data-prev]' : '[data-next]') as HTMLElement).click() } : this.el.classList.contains('on') ? { racine: this.el, retour: () => this.cb.play(), reprendre: () => this.cb.play() } : null; return R;
  }
  /** Page des réglages, commune à l'accueil et à la pause. */
  private settings(v: boolean) { this.sheet.classList.toggle('on', v); if (v) (this.sheet.querySelector('[data-back]') as HTMLElement).focus({ preventScroll: true }); }
  /** Rappel des boutons de la manette, avec les dessins de la bonne marque. */
  manette(b: (i: number) => string) { (this.sheet.querySelector('[data-pad]') as HTMLElement).innerHTML = ([['<kbd>stick gauche</kbd>', 'bouger'], [b(10), 'courir, klaxon'], [b(0), 'sauter, frein à main'], [b(3), 'interagir, monter, sortir'], [b(2), 'manger, dormir'], [b(1), 'retour, phares'], [b(7) + b(6), 'accélérer, freiner'], [b(7), 'lancer un objet'], [b(11), 'regarder derrière'], ['<kbd>croix ↑</kbd>', 'téléphone'], ['<kbd>croix ↓</kbd>', 'carte et GPS'], ['<kbd>croix ↓</kbd>' + b(2), 'changer de vue'], ['<kbd>stick droit ↻</kbd>', 'mouliner'], [b(9), 'pause']] as [string, string][]).map(([k, t]) => `<p>${k}${t}</p>`).join(''); }
  private marks() { for (const [k, v] of [['q', this.s.quality], ['s', this.s.shower], ['v', this.s.superman ?? 'non']]) this.sheet.querySelectorAll<HTMLElement>(`[data-${k}]`).forEach((b) => { const on = b.dataset[k] === v; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on)); }); }
  private racks = '';
  /** Penderie : une rangée de vêtements par emplacement, en photos. */
  private rail() {
    const R = this.ward.querySelector('[data-rail]') as HTMLElement, a = this.look.avatar, g = garde(a); this.ward.classList.toggle('perso', !!g.length); if (!g.length) { this.racks = ''; return; }
    const mine = g.filter((h) => this.cb.owns(h.id)), key = a + mine.length; if (this.racks !== key) {
      this.racks = key; R.replaceChildren(); const tile = (label: string, img: string | null, data: string) => { const b = document.createElement('button'); b.className = 'piece'; b.dataset.p = data; b.title = label; b.setAttribute('aria-label', label); if (img) { const i = new Image(96, 96); i.src = `models/habits/${img}.webp`; i.alt = ''; i.draggable = false; b.append(i); } else b.textContent = label; return b; };
      const all = tile("Tenue d'origine", null, ''); all.className = 'origine'; all.onclick = () => { this.look.tenue = null; this.change(); }; R.append(all);
      for (const [slot, titre] of [['haut', 'Haut'], ['veste', 'Par-dessus'], ['bas', 'Bas'], ['pieds', 'Chaussures'], ['plage', 'Vêtements de plage']] as [Slot | 'plage', string][]) {
        const L = mine.filter((h) => (slot === 'plage' ? h.plage : h.slot === slot && !h.plage)); if (!L.length) continue; const row = html(`<section data-s="${slot}"><h3>${titre}<span></span></h3><div></div></section>`), box = row.lastElementChild!;
        for (const h of L) { const b = tile(h.nom, h.id, h.id); b.onclick = () => this.put(h); box.append(b); } R.append(row);
      }
      if (mine.length < g.length) R.append(html('<p class="boutique">D’autres vêtements t’attendent chez Fil & Coton, place du Marché.</p>'));
    }
    const t = this.look.tenue ?? null, on = t ? [t.haut, t.bas, t.pieds, t.veste] : ['']; R.querySelectorAll<HTMLElement>('[data-p]').forEach((b) => { const s = on.includes(b.dataset.p!); b.classList.toggle('sel', s); b.setAttribute('aria-pressed', String(s)); });
    R.querySelectorAll<HTMLElement>('section').forEach((r) => { const off = r.dataset.s === 'bas' && !!habit(t?.haut)?.entier && !t?.veste; const k = r.dataset.s, w = k === 'plage' ? on.map(habit).find((h) => h?.plage) : habit(t?.[k as Slot]); r.querySelector('span')!.textContent = off || (k !== 'plage' && w?.plage) ? '' : w?.nom ?? ''; r.classList.toggle('off', off); });
  }
  private put(h: Habit) { this.look.tenue = enfile(this.look.avatar, this.look.tenue, h); this.change(); }
  private change(send = true) { const W = this.ward; this.look.tenue = valide(this.look.avatar, this.look.tenue); this.rail(); (W.querySelector('[data-n]') as HTMLElement).textContent = `${AVATARS.indexOf(this.look.avatar) + 1} / ${AVATARS.length}`; (W.querySelector('#hgt') as HTMLInputElement).value = String(this.look.height); W.querySelectorAll<HTMLElement>('.sw').forEach((r) => r.querySelectorAll<HTMLElement>('button').forEach((b) => b.classList.toggle('sel', (this.look[r.dataset.k as 'top'] ?? '') === b.dataset.c))); if (send) this.cb.look(this.look); }
  /** Avancement du chargement (0 à 1), ou message d'erreur. */
  progress(t: string, k?: number) { this.home.$('[data-load]').textContent = t; if (k !== undefined) this.home.$('.load i').style.setProperty('--k', String(k)); }
  ready(saved: boolean, gpu: string, when: string) {
    const H = this.home; H.$('[data-play] [data-l]').textContent = saved ? 'Continuer' : 'Commencer'; (H.$('[data-new]') as HTMLButtonElement).hidden = !saved; for (const q of ['[data-play]', '[data-cache]', '[data-new]', '[data-set]']) (H.$(q) as HTMLButtonElement).disabled = false; /* la chasse au trésor arrive bientôt */ H.$('.load').classList.add('done'); H.$('[data-when]').textContent = saved ? when : ''; (this.sheet.querySelector('[data-gpu]') as HTMLElement).textContent = ' · ' + gpu;
  }
  /** Libellé du bouton de voyage. */
  private choix: HTMLElement; private parti = false; private part(v: boolean) { this.choix.classList.toggle('on', v); if (v) (this.choix.querySelector('[data-ou]') as HTMLElement).focus({ preventScroll: true }); }
  surIle(v: boolean) { this.parti = v; (this.el.querySelector('[data-ile] span') as HTMLElement).textContent = v ? 'Rentrer en ville' : 'Voyager'; }
  /** À plusieurs : on ne range pas, on ne triche pas et l'on n'efface pas sa partie ; « Mode libre » quitte. */
  aPlusieurs(v: boolean) { this.plusieurs = v; for (const q of ['[data-tidy]', '[data-argent]', '[data-new]']) (this.el.querySelector(q) as HTMLElement).hidden = v; (this.jeux.querySelector('[data-libre] small') as HTMLElement).textContent = v ? 'Quitter la partie' : 'Tu y es'; this.jeux.querySelector('[data-libre]')!.classList.toggle('sel', !v); this.jeux.querySelector('[data-cache]')!.classList.toggle('sel', v); }
  private plusieurs = false;
  private jeux: HTMLElement; private voirJeux(v: boolean) { this.jeux.classList.toggle('on', v); if (v) (this.jeux.querySelector('[data-libre]') as HTMLElement).focus({ preventScroll: true }); }
  show(v: boolean, pause = false, when = '') { if (!v) { this.home.leave(); this.settings(false); this.part(false); this.voirJeux(false); } if (pause || !v) this.el.classList.toggle('on', v); if (pause) (this.el.querySelector('[data-when]') as HTMLElement).textContent = when; }
  wardrobe(v: boolean, look?: Look) { if (look) { this.look = { ...look }; this.change(false); } this.ward.classList.toggle('on', v); }
}
