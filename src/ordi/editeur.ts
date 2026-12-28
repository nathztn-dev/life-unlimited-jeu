// L'éditeur de code : numéros de ligne, couleurs, indentation, et une barre de signes pour le téléphone.
import { h } from '../ui/dom';

export type Langue = 'html' | 'css' | 'js';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const REGLES: Record<Langue, [RegExp, string][]> = {
  html: [[/<!--[\s\S]*?-->/y, 'com'], [/<!DOCTYPE[^>]*>/iy, 'com'], [/<\/?[a-zA-Z][\w-]*/y, 'bal'], [/\/?>/y, 'bal'], [/"[^"\n]*"/y, 'txt'], [/[a-zA-Z-]+(?==)/y, 'att']],
  css: [[/\/\*[\s\S]*?\*\//y, 'com'], [/"[^"\n]*"/y, 'txt'], [/#[0-9a-fA-F]{3,8}\b/y, 'num'], [/-?\d*\.?\d+(px|em|rem|%|s|ms|vh|vw|deg)?/y, 'num'], [/[a-z-]+(?=\s*:[^{]*[;}\n])/y, 'att'], [/[.#]?[a-zA-Z][\w-]*(?=[^;{}]*\{)/y, 'bal']],
  js: [[/\/\/[^\n]*/y, 'com'], [/\/\*[\s\S]*?\*\//y, 'com'], [/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/y, 'txt'], [/\b(?:function|const|let|var|if|else|for|of|in|while|return|true|false|null|new)\b/y, 'cle'], [/\b\d+\.?\d*\b/y, 'num'], [/[a-zA-Z_$][\w$]*(?=\()/y, 'fon']],
};
export function colorie(s: string, l: Langue) { let o = '', i = 0; const R = REGLES[l]; boucle: while (i < s.length) { for (const [r, c] of R) { r.lastIndex = i; const m = r.exec(s); if (m && m[0]) { if (/\w/.test(m[0][0]) && i && /[\w$]/.test(s[i - 1])) continue; o += `<b class="k-${c}">${esc(m[0])}</b>`; i += m[0].length; continue boucle; } } o += esc(s[i++]); } return o; }
const SIGNES: Record<Langue, string[]> = { html: ['<', '>', '/', '"', '=', '#', '-', '"…"'], css: ['{', '}', ':', ';', '#', '.', '-', 'px'], js: ['(', ')', '{', '}', '"', '=', ';', '.', '+', '/'] };

export class Editeur {
  el: HTMLElement; private T: HTMLTextAreaElement; private P: HTMLElement; private N: HTMLElement; private barre: HTMLElement; private faute = 0;
  constructor(public langue: Langue, private change: (s: string) => void) {
    this.T = h<HTMLTextAreaElement>('textarea', { spellcheck: false, autocapitalize: 'off', autocomplete: 'off', wrap: 'off', autocorrect: 'off', 'aria-label': 'Code' }); this.P = h('pre'); this.N = h('div.e-num'); this.barre = h('div.e-signes'); this.el = h('div.editeur', {}, h('div.e-zone', {}, this.N, h('div.e-code', {}, this.P, this.T)), this.barre);
    this.T.addEventListener('input', (e) => { this.typo(e as InputEvent); this.peint(); this.change(this.T.value); }); this.T.addEventListener('scroll', () => this.suit()); this.T.addEventListener('keydown', (e) => this.touche(e)); this.met('', langue);
  }
  get code() { return this.T.value; }
  /** Les guillemets penchés de l'iPhone cassent le code : on les redresse. */
  private typo(e: InputEvent) { const T = this.T, v = T.value, i = T.selectionStart; if (/[“”„]/.test(v)) { T.value = v.replace(/[“”„]/g, '"'); T.setSelectionRange(i, i); } else if (this.langue !== 'html' && e.data && /[’‘]/.test(e.data) && !/[a-zà-ÿ]/i.test(v[i - 2] ?? ' ')) { T.value = v.slice(0, i - 1) + "'" + v.slice(i); T.setSelectionRange(i, i); } }
  private touche(e: KeyboardEvent) {
    const T = this.T; if (e.key === 'Tab') { e.preventDefault(); this.ecrit('  '); return; } if (e.key !== 'Enter') return; const v = T.value, i = T.selectionStart, l = v.slice(v.lastIndexOf('\n', i - 1) + 1, i), pas = /^\s*/.exec(l)![0], ouvre = /[{(]\s*$/.test(l) || (this.langue === 'html' && /<(?!\/|img|input|link|meta|br)[a-z][^>]*>\s*$/i.test(l)), apres = v[i]; e.preventDefault();
    if (ouvre && (apres === '}' || apres === ')' || v.slice(i, i + 2) === '</')) { this.ecrit('\n' + pas + '  \n' + pas); const c = T.selectionStart - pas.length - 1; T.setSelectionRange(c, c); } else this.ecrit('\n' + pas + (ouvre ? '  ' : ''));
  }
  /** Écrit à l'endroit du curseur, en gardant « annuler ». */
  ecrit(s: string) { const T = this.T; T.focus({ preventScroll: true }); let ok = false; try { ok = document.execCommand('insertText', false, s); } catch { /* vieux navigateur */ } if (!ok) { T.setRangeText(s, T.selectionStart, T.selectionEnd, 'end'); T.dispatchEvent(new Event('input')); } }
  met(code: string, langue = this.langue) {
    this.langue = langue; this.faute = 0; this.T.value = code; this.T.scrollTop = this.T.scrollLeft = 0; this.peint(); this.suit(); this.barre.replaceChildren(...SIGNES[langue].map((c) => h('button', { onpointerdown: (e: Event) => { e.preventDefault(); if (c === '"…"') { this.ecrit('""'); const i = this.T.selectionStart - 1; this.T.setSelectionRange(i, i); } else this.ecrit(c); } }, c)), h('button.long', { onpointerdown: (e: Event) => { e.preventDefault(); this.ecrit('  '); } }, '⇥'), h('button.long', { onpointerdown: (e: Event) => { e.preventDefault(); this.T.focus({ preventScroll: true }); document.execCommand('undo'); } }, 'Annuler'), h('button.long', { onpointerdown: (e: Event) => { e.preventDefault(); this.T.blur(); } }, 'OK'));
  }
  private peint() { const v = this.T.value; this.P.innerHTML = colorie(v, this.langue) + '\n'; const n = v.split('\n').length; this.N.innerHTML = Array.from({ length: n }, (_, i) => (i + 1 === this.faute ? `<b>${i + 1}</b>` : i + 1)).join('<br>'); }
  private suit() { this.P.style.transform = `translate(${-this.T.scrollLeft}px, ${-this.T.scrollTop}px)`; this.N.style.transform = `translateY(${-this.T.scrollTop}px)`; }
  /** Souligne la ligne d'une erreur dans la marge. */
  erreur(l: number) { if (l === this.faute) return; this.faute = l; this.peint(); }
  /** Montre un morceau : on défile jusqu'à lui et on le sélectionne. */
  montre(s: string) { const v = this.T.value, i = v.indexOf(s) >= 0 ? v.indexOf(s) : v.indexOf(s.trim().split('\n')[0]); if (i < 0) return; const l = v.slice(0, i).split('\n').length, H = parseFloat(getComputedStyle(this.T).lineHeight) || 18; this.T.scrollTop = Math.max(0, (l - 3) * H); this.suit(); const n = v.indexOf(s) >= 0 ? s.split('\n').length : 1, m = h('i.e-neuf', { style: `top:${(l - 1) * H + 8}px;height:${n * H}px` }); this.P.append(m); setTimeout(() => m.remove(), 2600); }
}
