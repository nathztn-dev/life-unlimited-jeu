// Serpent : le petit jeu de l'ordinateur. Flèches, ZQSD ou un glissement du doigt.
import { h } from '../ui/dom';
import type { Ordi, Vue } from '../ui/ordi';
const N = 18, M = 12;
export class Serpent implements Vue {
  private C = h<HTMLCanvasElement>('canvas', { width: N * 30, height: M * 30 }); private mot = h('p.o-sous'); el = h('div.serpent', { tabIndex: 0 }, this.C, this.mot); private S: [number, number][] = []; private d: [number, number] = [1, 0]; private file: [number, number][] = []; private P: [number, number] = [0, 0]; private t = 0; private fini = true; private doigt: [number, number] | null = null; private touche: (e: KeyboardEvent) => void;
  constructor(private o: Ordi) {
    this.touche = (e) => { const D: Record<string, [number, number]> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }; const d = D[e.code]; if (d) { e.preventDefault(); this.va(d); } else if (e.code === 'Space' && this.fini) this.neuf(); }; o.el.addEventListener('keydown', this.touche);
    this.el.addEventListener('pointerdown', (e) => { if (this.fini) this.neuf(); this.doigt = [e.clientX, e.clientY]; }); this.el.addEventListener('pointermove', (e) => { const D = this.doigt; if (!D) return; const x = e.clientX - D[0], y = e.clientY - D[1]; if (Math.hypot(x, y) < 22) return; this.doigt = [e.clientX, e.clientY]; this.va(Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]); }); this.el.addEventListener('pointerup', () => (this.doigt = null)); this.dit('Touche pour jouer. Flèches, ou glisse ton doigt.'); this.peint();
  }
  ferme() { this.o.el.removeEventListener('keydown', this.touche); }
  private dit(t: string) { this.mot.textContent = `${t} Record : ${this.o.c.data.record}.`; }
  private neuf() { this.S = [[5, 6], [4, 6], [3, 6]]; this.d = [1, 0]; this.file = []; this.fini = false; this.pomme(); this.dit('Mange les pommes.'); }
  private va(d: [number, number]) { const l = this.file[this.file.length - 1] ?? this.d; if (this.file.length < 2 && (d[0] !== -l[0] || d[1] !== -l[1])) this.file.push(d); }
  private pomme() { do this.P = [Math.floor(Math.random() * N), Math.floor(Math.random() * M)]; while (this.S.some((s) => s[0] === this.P[0] && s[1] === this.P[1])); }
  maj(dt: number) {
    if (this.fini) return; this.o.g.needs.add('plaisir', dt * 6); if ((this.t += dt) < Math.max(0.085, 0.19 - this.S.length * 0.003)) return; this.t = 0; this.d = this.file.shift() ?? this.d; const [x, y] = this.S[0], q: [number, number] = [x + this.d[0], y + this.d[1]], G = this.o.g.sound;
    if (q[0] < 0 || q[1] < 0 || q[0] >= N || q[1] >= M || this.S.slice(0, -1).some((s) => s[0] === q[0] && s[1] === q[1])) { this.fini = true; const n = this.S.length - 3; if (n > this.o.c.data.record) this.o.c.data.record = n; G.tone(300, 0.4, 0.06, 'square', 80); this.dit(`Perdu ! ${n} pomme${n > 1 ? 's' : ''}. Touche pour rejouer.`); return; }
    this.S.unshift(q); if (q[0] === this.P[0] && q[1] === this.P[1]) { G.tone(660, 0.09, 0.05, 'square', 990); this.pomme(); this.dit(`${this.S.length - 3} pomme${this.S.length > 4 ? 's' : ''}.`); } else this.S.pop(); this.peint();
  }
  private peint() { const c = this.C.getContext('2d')!; for (let y = 0; y < M; y++) for (let x = 0; x < N; x++) { c.fillStyle = (x + y) % 2 ? '#24331f' : '#283922'; c.fillRect(x * 30, y * 30, 30, 30); } this.S.forEach(([x, y], i) => { c.fillStyle = i ? '#7fd06a' : '#b6f09a'; c.beginPath(); c.roundRect(x * 30 + 2, y * 30 + 2, 26, 26, 8); c.fill(); }); if (this.S.length) { c.font = '24px "Apple Color Emoji", "Noto Color Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🍎', this.P[0] * 30 + 15, this.P[1] * 30 + 17); } }
}
