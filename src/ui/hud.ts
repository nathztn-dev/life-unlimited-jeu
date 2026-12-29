// Affichage par-dessus le jeu : heure, besoins, point de visée, bulles de dialogue, messages.
import * as THREE from 'three';
import { NEEDS, type Needs } from '../systems/needs';
import type { Clock } from '../core/clock';
import { TACTILE } from '../core/mobile';

const el = (cls: string, parent: HTMLElement, tag = 'div') => { const e = document.createElement(tag); e.className = cls; parent.appendChild(e); return e; };
export class Hud {
  root = el('hud', document.body);
  private time = el('time', this.root); private place = el('place', this.root); private needs = el('needs', this.root); private toasts = el('toasts', this.root); private keys = el('keys', this.root); private dot = el('dot', this.root); private fadeEl = el('fade', document.body);
  /** Manette : boutons à la place des touches, dans les aides et les messages. */ touche: (t: string) => string = (t) => `<kbd>${t}</kbd>`; mots: (t: string) => string = (t) => t; /** Le point vise quelque chose. */ vise = false;
  /** Température et ciel, à côté de l'heure. */ temps = '';
  private bars: HTMLElement[] = []; private bubbles = new Map<object, { e: HTMLElement; t: number; who: { char: { headPos(): THREE.Vector3 }; hidden: boolean } }>(); private lastHint = 0; private keyText = '';
  constructor() { for (const [, label] of NEEDS) { const r = el('need', this.needs); el('lbl', r).textContent = label; this.bars.push(el('fill', el('bar', r))); } }
  private meter = el('speed', this.root);
  /** Compteur de vitesse (null = à pied). */
  speed(v: number | null) { this.dial(v === null ? '' : v + ' km/h'); }
  dial(t: string) { if (this.meter.textContent !== t) this.meter.textContent = t; }
  private sautT = ''; /** On passe du clavier à la manette, ou l'inverse. */ change() { this.keyText = ''; if (this.saut) this.saut.innerHTML = this.touche('P') + this.sautT; }
  private saut: HTMLButtonElement | null = null; /** Bouton « passer » en bas à droite. */ onPasse: () => void = () => {};
  get passable() { return !!this.saut; }
  passer(t: string | null) { if (!t) { this.saut?.remove(); this.saut = null; return; } if (this.saut) return; this.saut = el('saut', this.root, 'button') as HTMLButtonElement; this.sautT = t; this.saut.innerHTML = this.touche('P') + t; this.saut.onclick = () => { this.saut?.blur(); this.onPasse(); }; }
  private purse = el('argent', this.root);
  /** Argent en poche, montré seulement quand il sert. */
  money(t: string, on: boolean) { if (this.purse.textContent !== t) this.purse.textContent = t; this.purse.classList.toggle('on', on); }
  show(v: boolean) { this.root.classList.toggle('on', v); }
  toast(t: string) { const e = el('toast', this.toasts); e.textContent = this.mots(t); setTimeout(() => e.classList.add('out'), 3600); setTimeout(() => e.remove(), 4200); while (this.toasts.children.length > 3) this.toasts.firstChild!.remove(); }
  private notifs = el('notifs', this.root);
  /** Message reçu sur le téléphone. */
  notif(nom: string, txt: string, teinte: string) { const e = el('notif', this.notifs), r = el('rond', e, 'i'); r.style.background = teinte; r.textContent = nom[0]; const d = el('txt', e); el('', d, 'b').textContent = nom; el('', d, 'span').textContent = this.mots(txt); setTimeout(() => e.classList.add('out'), 7500); setTimeout(() => e.remove(), 8100); while (this.notifs.children.length > 2) this.notifs.firstChild!.remove(); }
  hint(t: string) { if (performance.now() - this.lastHint > 6000) { this.lastHint = performance.now(); this.toast(t); } }
  get lieu() { return this.place.textContent ?? ''; }
  setPlace(t: string) { if (this.place.textContent !== t) { this.place.textContent = t; this.place.classList.remove('pop'); void this.place.offsetWidth; this.place.classList.add('pop'); } }
  /** Ce qu'on peut faire maintenant : les boutons tactiles s'en servent. */ liste: [string, string][] = [];
  setKeys(k: [string, string][]) { this.liste = k; const h = k.map(([a, b]) => `<span>${this.touche(a)}${b}</span>`).join(''); if (h !== this.keyText) { this.keys.innerHTML = this.keyText = h; this.meter.style.setProperty('--touches', Math.max(0, this.keys.offsetHeight - 26) + 'px'); } }
  /** Le point au centre : il s'agrandit quand on vise quelque chose d'utilisable. */
  setAim(on: boolean) { this.vise = on; this.dot.classList.toggle('hit', on); }
  bubble(who: { char: { headPos(): THREE.Vector3 }; hidden: boolean; p: { name: string }; mem: { talks: number } }, t: string) {
    let b = this.bubbles.get(who); if (!b) this.bubbles.set(who, (b = { e: el('bubble', this.root), t: 0, who })); b.t = 2.6 + t.length * 0.055; b.e.innerHTML = ''; const n = el('who', b.e); n.textContent = who.p.name; el('txt', b.e).textContent = this.mots(t);
  }
  private subs = el('sub', this.root); private subT = 0;
  /** Sous-titre : ce que dit le prof (null = effacer). */
  sub(who: string | null, text = '') { this.subs.innerHTML = ''; this.subs.classList.toggle('on', !!who); if (!who) return; el('who', this.subs).textContent = who; el('txt', this.subs).textContent = this.mots(text); this.subT = 5 + text.length * 0.09; }
  private butEl = el('but', this.root); private repEl = el('repere', this.root); private butTxt = ''; private butPos: THREE.Vector3 | null = null;
  /** Objectif en cours, en haut de l'écran (le mot entre * est en jaune), et l'endroit où aller, marqué d'une flèche. */
  but(texte: string | null, ou: THREE.Vector3 | null = null) { this.butPos = texte ? ou : null; const t = texte ?? ''; if (t === this.butTxt) return; this.butTxt = t; this.butEl.classList.toggle('on', !!t); if (!t) return; this.butEl.innerHTML = ''; this.mots(t).split('*').forEach((m, i) => { el('', this.butEl, i % 2 ? 'b' : 'span').textContent = m; }); }
  private repere(cam: THREE.Camera, p: THREE.Vector3) {
    const b = this.butPos, e = this.repEl, d = b ? Math.hypot(b.x - p.x, b.z - p.z) : 0; if (!b || d < 1.6) { if (e.style.opacity !== '0') e.style.opacity = '0'; return; } const v = b.clone().applyMatrix4(cam.matrixWorldInverse), dos = v.z > -0.1, s = b.clone().project(cam); let x = dos ? -s.x : s.x, y = dos ? -1 : s.y; const bord = dos || Math.abs(x) > 0.94 || Math.abs(y) > 0.86; if (dos && Math.abs(x) < 0.94) x = x < 0 ? -0.94 : 0.94; x = Math.max(-0.94, Math.min(0.94, x)); y = Math.max(-0.5, Math.min(TACTILE ? 0.5 : 0.8, y)); /* pas sur le nom du lieu */
    e.style.opacity = '1'; e.classList.toggle('bord', bord); e.style.transform = `translate(${((x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-y * 0.5 + 0.5) * innerHeight).toFixed(1)}px)`; e.style.setProperty('--a', bord ? (x < 0 ? '90deg' : '-90deg') : '0deg'); const m = Math.round(d) + ' m'; if (e.dataset.m !== m) { e.dataset.m = m; e.innerHTML = `<i></i><span>${m}</span>`; }
  }
  fade(v: boolean, text = '') { this.fadeEl.textContent = text; this.fadeEl.classList.toggle('on', v); }
  update(dt: number, clock: Clock, needs: Needs, cam: THREE.Camera, player: THREE.Vector3) {
    const t = `${clock.dayName}  ${clock.label}${this.temps && !TACTILE ? '  ·  ' + this.temps : ''}`; if (this.time.textContent !== t) this.time.textContent = t;
    if (this.subT > 0 && (this.subT -= dt) <= 0) this.sub(null); this.repere(cam, player);
    NEEDS.forEach(([n], i) => { const v = Math.round(needs.get(n)); if (this.bars[i].dataset.v !== String(v)) { this.bars[i].dataset.v = String(v); this.bars[i].style.width = v + '%'; this.bars[i].classList.toggle('low', v < 30); this.bars[i].closest('.need')!.classList.toggle('ok', v >= 35); /* les barres ne se montrent que quand ça baisse */ this.bars[i].closest('.need')!.classList.toggle('zero', v <= 0); } });
    for (const [k, b] of this.bubbles) { b.t -= dt; const h = b.who.char.headPos(), d = h.distanceTo(player); if (b.t < 0 || b.who.hidden) { b.e.remove(); this.bubbles.delete(k); continue; } h.y += 0.36; const s = h.project(cam), vis = s.z < 1 && d < 16; b.e.style.opacity = vis ? String(Math.min(1, b.t * 3)) : '0'; let y = (-s.y * 0.5 + 0.5) * innerHeight; if (TACTILE) y = Math.max(y, 62 + b.e.offsetHeight); /* pas sur les boutons du haut */ b.e.style.transform = `translate(${((s.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%) scale(${THREE.MathUtils.clamp(1.15 - d * 0.035, 0.65, 1).toFixed(2)})`; }
  }
}
