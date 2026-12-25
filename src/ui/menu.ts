// Écran titre, pause et armoire (personnalisation).
import type { Quality } from '../render/renderer';
import type { Look } from '../entities/character';
export const VERSION = '1.7.0';
export type Settings = { /** Douche faite à la main ou toute seule. */ shower: 'manuelle' | 'automatique'; quality: Quality; volume: number; sens: number };
export const AVATARS = ['Male_Perso', 'Female_Perso', 'Male_Adult_17', 'Male_Adult_10', 'Male_Adult_16', 'Male_Adult_04', 'Female_Adult_01', 'Female_Adult_17', 'Female_Adult_05'];
const COLORS = ['#22262b', '#e8e6e0', '#7b8490', '#a3262e', '#c8662b', '#d9b13b', '#3f6b45', '#2b6f86', '#27407a', '#6b4a7f', '#c98ba0', '#7a5a3e'];
const html = (s: string) => { const d = document.createElement('div'); d.innerHTML = s.trim(); return d.firstElementChild as HTMLElement; };

export class Menu {
  private el: HTMLElement; private ward: HTMLElement;
  constructor(private cb: { play: () => void; tidy: () => void; reset: () => void; settings: (s: Settings) => void; look: (l: Look) => void; closeWardrobe: () => void }, private s: Settings, private look: Look) {
    this.el = html(`<div class="menu on"><div class="panel">
      <h1>Life Unlimited</h1><p class="sub" data-sub>Chargement…</p>
      <button class="main" data-play disabled>Jouer</button><button data-tidy disabled style="display:none">Tout ranger et réparer</button><button data-new disabled>Recommencer une vie</button>
      <div class="set"><label>Qualité graphique</label><div class="seg">${['basse', 'moyenne', 'haute'].map((q) => `<button data-q="${q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}</div>
      <label>Douche</label><div class="seg">${['manuelle', 'automatique'].map((q) => `<button data-s="${q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}</div>
      <label for="vol">Volume</label><input id="vol" type="range" min="0" max="1" step="0.05" value="${s.volume}"><label for="sens">Sensibilité souris</label><input id="sens" type="range" min="0.3" max="2.5" step="0.1" value="${s.sens}"></div>
      <div class="help"><span><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> se déplacer</span><span><kbd>Maj</kbd> courir</span><span><kbd>Espace</kbd> sauter</span><span><kbd>Clic</kbd> utiliser, prendre, poser</span><span><kbd>Clic long</kbd> soulever un meuble</span><span><kbd>Clic droit</kbd> lancer</span><span><kbd>R</kbd> tourner l'objet tenu</span><span><kbd>F</kbd> utiliser, manger, dormir</span><span><kbd>Molette</kbd> zoom</span><span><kbd>H</kbd> klaxon</span><span><kbd>E</kbd> sortir de voiture</span><span><kbd>Échap</kbd> pause</span></div>
      <p class="gpu" data-gpu></p><p class="gpu">Version ${VERSION}</p></div></div>`);
    this.ward = html(`<div class="ward"><h2>Ton personnage</h2>
      <div class="row"><button data-prev aria-label="Précédent">‹</button><span data-n></span><button data-next aria-label="Suivant">›</button></div>
      <label>Haut</label><div class="sw" data-k="top"></div><label>Bas</label><div class="sw" data-k="bottom"></div>
      <label for="hgt">Taille</label><input id="hgt" type="range" min="0.92" max="1.06" step="0.01"><button class="main" data-ok>C'est moi</button></div>`);
    document.body.append(this.el, this.ward);
    const $ = (q: string, r = this.el) => r.querySelector(q) as HTMLElement;
    $('[data-play]').onclick = () => cb.play();
    $('[data-tidy]').onclick = () => cb.tidy();
    let sure = 0; $('[data-new]').onclick = (e) => { const b = e.currentTarget as HTMLElement; if (!sure) { b.textContent = 'Sûr ? Ta partie sera effacée'; sure = window.setTimeout(() => { sure = 0; b.textContent = 'Recommencer une vie'; }, 3000); } else { clearTimeout(sure); cb.reset(); } };
    this.el.querySelectorAll<HTMLElement>('[data-q]').forEach((b) => (b.onclick = () => { this.s.quality = b.dataset.q as Quality; this.marks(); cb.settings(this.s); }));
    this.el.querySelectorAll<HTMLElement>('[data-s]').forEach((b) => (b.onclick = () => { this.s.shower = b.dataset.s as Settings['shower']; this.marks(); cb.settings(this.s); }));
    ($('#vol') as HTMLInputElement).oninput = (e) => { this.s.volume = +(e.target as HTMLInputElement).value; cb.settings(this.s); }; ($('#sens') as HTMLInputElement).oninput = (e) => { this.s.sens = +(e.target as HTMLInputElement).value; cb.settings(this.s); };
    const W = this.ward; const step = (d: number) => { this.look.avatar = AVATARS[(AVATARS.indexOf(this.look.avatar) + d + AVATARS.length) % AVATARS.length]; this.change(); };
    $('[data-prev]', W).onclick = () => step(-1); $('[data-next]', W).onclick = () => step(1); $('[data-ok]', W).onclick = () => cb.closeWardrobe(); ($('#hgt', W) as HTMLInputElement).oninput = (e) => { this.look.height = +(e.target as HTMLInputElement).value; this.change(); };
    W.querySelectorAll<HTMLElement>('.sw').forEach((r) => { const k = r.dataset.k as 'top' | 'bottom'; for (const c of [null, ...COLORS]) { const b = document.createElement('button'); b.dataset.c = c ?? ''; b.title = c ? 'Couleur' : "Couleur d'origine"; if (c) b.style.background = c; else b.textContent = '×'; b.onclick = () => { this.look[k] = c; this.change(); }; r.append(b); } });
    this.marks(); this.change(false);
  }
  private marks() { this.el.querySelectorAll<HTMLElement>('[data-q]').forEach((b) => b.classList.toggle('sel', b.dataset.q === this.s.quality)); this.el.querySelectorAll<HTMLElement>('[data-s]').forEach((b) => b.classList.toggle('sel', b.dataset.s === this.s.shower)); }
  private change(send = true) { const W = this.ward; (W.querySelector('[data-n]') as HTMLElement).textContent = `Personnage ${AVATARS.indexOf(this.look.avatar) + 1} / ${AVATARS.length}`; (W.querySelector('#hgt') as HTMLInputElement).value = String(this.look.height); W.querySelectorAll<HTMLElement>('.sw').forEach((r) => r.querySelectorAll<HTMLElement>('button').forEach((b) => b.classList.toggle('sel', (this.look[r.dataset.k as 'top'] ?? '') === b.dataset.c))); if (send) this.cb.look(this.look); }
  progress(t: string) { (this.el.querySelector('[data-sub]') as HTMLElement).textContent = t; }
  ready(saved: boolean, gpu: string) { this.progress(saved ? 'Ta vie t’attend.' : 'Une nouvelle vie commence.'); this.el.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.disabled = false)); (this.el.querySelector('[data-new]') as HTMLElement).style.display = saved ? '' : 'none'; (this.el.querySelector('[data-gpu]') as HTMLElement).textContent = 'Carte graphique détectée : ' + gpu; }
  show(v: boolean, pause = false) { this.el.classList.toggle('on', v); if (pause) { this.progress('Pause'); (this.el.querySelector('[data-play]') as HTMLElement).textContent = 'Reprendre'; (this.el.querySelector('[data-tidy]') as HTMLElement).style.display = ''; (this.el.querySelector('[data-new]') as HTMLElement).style.display = ''; } }
  wardrobe(v: boolean, look?: Look) { if (look) { this.look = { ...look }; this.change(false); } this.ward.classList.toggle('on', v); }
}
