// Le tableau de la classe : le prof y écrit en direct, lettre par lettre, et trace les schémas.
import { glyph, HAND, layout, Surface } from '../ui/surface';

type Ink = 'blanc' | 'jaune' | 'rouge' | 'vert' | 'bleu';
type Pen = { line: (pts: [number, number][], ink?: Ink, w?: number, close?: boolean) => void; text: (s: string, x: number, y: number, ink?: Ink, size?: number, mid?: boolean) => void; fill: (pts: [number, number][], ink: Ink) => void };
const oval = (x: number, y: number, a: number, b: number, n = 26, from = 0, to = Math.PI * 2): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const t = from + ((to - from) * i) / n; return [x + Math.cos(t) * a, y + Math.sin(t) * b]; });

/** Schémas : zone de 940 × 480. */
const DRAWINGS: Record<string, (p: Pen) => void> = {
  affine(p) { const X = 250, Y = 330, U = 58; p.line([[60, Y], [800, Y]]); p.line([[X, 470], [X, 20]]); p.line([[786, Y - 9], [800, Y], [786, Y + 9]]); p.line([[X - 9, 34], [X, 20], [X + 9, 34]]); for (let i = 1; i < 6; i++) { p.line([[X + i * U, Y - 7], [X + i * U, Y + 7]]); if (i < 6) p.line([[X - 7, Y - i * U], [X + 7, Y - i * U]]); } p.text('0', X - 28, Y + 34, 'blanc', 32); p.text('1', X + U - 7, Y + 40, 'blanc', 32); p.text('1', X - 32, Y - U + 34, 'blanc', 32); p.line([[X - U * 1.1, Y + U * 1.2], [X + U * 2.05, Y - U * 5.1]], 'jaune', 6); p.line(oval(X, Y - U, 11, 11, 12), 'rouge', 5); p.text('b = 1', X - 150, Y - U + 6, 'rouge', 42); p.line([[X + U, Y - 3 * U], [X + 2 * U, Y - 3 * U], [X + 2 * U, Y - 5 * U]], 'vert', 4); p.text('+1', X + U * 1.2, Y - 3 * U + 40, 'vert', 38); p.text('+2 = a', X + 2 * U + 16, Y - 4 * U + 12, 'vert', 42); p.text('y = 2x + 1', X + 260, 70, 'jaune', 46); },
  carre(p) { const x = 290, y = 60, a = 240, b = 130, s = a + b; p.line([[x, y], [x + s, y], [x + s, y + s], [x, y + s]], 'blanc', 5, true); p.line([[x + a, y], [x + a, y + s]], 'blanc', 4); p.line([[x, y + a], [x + s, y + a]], 'blanc', 4); p.text('a', x + a / 2, y - 14, 'blanc', 42, true); p.text('b', x + a + b / 2, y - 14, 'blanc', 42, true); p.text('a', x - 36, y + a / 2 + 12, 'blanc', 42); p.text('b', x - 36, y + a + b / 2 + 12, 'blanc', 42); p.text('a²', x + a / 2, y + a / 2 + 16, 'jaune', 60, true); p.text('b²', x + a + b / 2, y + a + b / 2 + 16, 'jaune', 52, true); p.text('ab', x + a + b / 2, y + a / 2 + 14, 'vert', 48, true); p.text('ab', x + a / 2, y + a + b / 2 + 14, 'vert', 48, true); },
  vecteur(p) { p.line([[110, 400], [430, 160]], 'jaune', 7); p.line([[388, 164], [430, 160], [414, 198]], 'jaune', 7); p.text('A', 70, 430, 'blanc', 46); p.text('B', 442, 160, 'blanc', 46); p.text('{AB}', 210, 250, 'jaune', 46); p.line([[470, 420], [790, 180]], 'vert', 7); p.line([[748, 184], [790, 180], [774, 218]], 'vert', 7); p.text('D', 430, 450, 'blanc', 46); p.text('C', 802, 184, 'blanc', 46); p.text('{DC} = {AB}', 660, 360, 'vert', 46); p.line([[110, 400], [470, 420]], 'blanc', 2); p.line([[430, 160], [790, 180]], 'blanc', 2); },
  arbre(p) { const l = (x: number, y: number, X: number, Y: number, t: string) => { p.line([[x, y], [X, Y]]); p.text(t, (x + X) / 2 - 20, (y + Y) / 2 - 16, 'vert', 34); }; l(80, 240, 330, 120, '1/2'); l(80, 240, 330, 360, '1/2'); p.text('Pile', 342, 132, 'blanc', 42); p.text('Face', 342, 374, 'blanc', 42); l(430, 118, 650, 60, '1/2'); l(430, 122, 650, 180, '1/2'); l(430, 358, 650, 300, '1/2'); l(430, 362, 650, 420, '1/2'); ['Pile', 'Face', 'Pile', 'Face'].forEach((t, i) => p.text(t, 662, 72 + i * 120, 'blanc', 40)); p.text('→ 1/4', 762, 72, 'jaune', 42); },
  frise1(p) { frise(p, [['−509', 'République', 110], ['−44', 'César assassiné', 560], ['−27', 'Auguste', 770]], [110, 770, 'République'], 'Empire'); },
  frise2(p) { frise(p, [['−27', 'Auguste', 90], ['212', 'Caracalla', 380], ['313', 'Milan', 520], ['380', 'Théodose', 660], ['476', 'fin (Occident)', 820]], [90, 820, 'Empire'], ''); },
  cellules(p) { p.line(oval(200, 215, 165, 150, 34), 'blanc', 5); p.line(oval(190, 210, 52, 46), 'jaune', 5); p.text('noyau', 192, 222, 'jaune', 32, true); for (const [x, y] of [[100, 130], [290, 130], [285, 300], [110, 300]] as const) { p.line(oval(x, y, 30, 15, 14), 'rouge', 4); p.line([[x - 18, y], [x - 9, y - 8], [x, y + 7], [x + 9, y - 8], [x + 18, y]], 'rouge', 3); } p.text('animale', 200, 420, 'blanc', 44, true); p.line([[500, 60], [900, 60], [900, 370], [500, 370]], 'vert', 9, true); p.line([[514, 74], [886, 74], [886, 356], [514, 356]], 'blanc', 3, true); p.line(oval(735, 225, 118, 92, 28), 'bleu', 5); p.text('vacuole', 735, 238, 'bleu', 38, true); p.line(oval(560, 215, 32, 40), 'jaune', 5); p.text('noyau', 560, 286, 'jaune', 28, true); for (const [x, y] of [[570, 115], [680, 100], [800, 104], [600, 330], [740, 335], [860, 320]] as const) { p.line(oval(x, y, 27, 15, 14), 'vert', 4); p.line([[x - 14, y], [x + 14, y]], 'vert', 3); } p.line(oval(862, 170, 14, 24, 12), 'rouge', 4); p.text('végétale', 700, 420, 'blanc', 44, true); p.text('rouge : mitochondries   vert : paroi, chloroplastes', 30, 468, 'blanc', 30); },
  adn(p) { const f = (k: number) => Array.from({ length: 61 }, (_, i) => [40 + i * 11.5, 190 + Math.sin(i * 0.21 + k) * 110] as [number, number]); const a = f(0), b = f(Math.PI); for (let i = 3; i < 60; i += 4) if (Math.abs(a[i][1] - b[i][1]) > 60) { const m = (a[i][1] + b[i][1]) / 2, t = i % 8 < 4; p.line([a[i], [a[i][0], m]], t ? 'rouge' : 'vert', 5); p.line([[a[i][0], m], b[i]], t ? 'jaune' : 'bleu', 5); } p.line(a, 'blanc', 7); p.line(b, 'blanc', 7); p.text('A – T', 200, 400, 'jaune', 50, true); p.text('C – G', 420, 400, 'vert', 50, true); p.text('2 brins', 660, 400, 'blanc', 44, true); },
  offre(p) { p.line([[150, 40], [150, 400], [820, 400]], 'blanc', 5); p.text('prix', 60, 60, 'blanc', 38); p.text('quantité', 700, 446, 'blanc', 38); p.line(Array.from({ length: 20 }, (_, i) => [190 + i * 28, 90 + 270 * (1 - Math.exp(-i * 0.11)) * 1.12] as [number, number]), 'rouge', 6); p.line(Array.from({ length: 20 }, (_, i) => [190 + i * 28, 372 - 0.9 * i * i - i * 0.4] as [number, number]), 'vert', 6); p.text('Demande', 700, 350, 'rouge', 40); p.text('Offre', 740, 70, 'vert', 40); p.line(oval(466, 280, 12, 12, 12), 'jaune', 6); p.line([[150, 280], [466, 280], [466, 400]], 'jaune', 3); p.text('équilibre', 490, 270, 'jaune', 42); },
};
function frise(p: Pen, dates: [string, string, number][], band: [number, number, string], next: string) { p.line([[30, 230], [910, 230]], 'blanc', 5); p.line([[894, 220], [910, 230], [894, 240]], 'blanc', 5); p.line([[band[0], 205], [band[1], 205]], 'jaune', 10); p.text(band[2], (band[0] + band[1]) / 2, 180, 'jaune', 42, true); if (next) p.text(next, 800, 190, 'vert', 42); dates.forEach(([d, t, x], i) => { p.line([[x, 214], [x, 246 + (i % 2) * 90]], 'blanc', 4); p.text(d, x, 288 + (i % 2) * 90, 'rouge', 44, true); p.text(t, x, 326 + (i % 2) * 90, 'blanc', 34, true); }); }

const TOP = 26, ROW = 67, COL = [44, 1056], BIG = 64, SIZE = 57;
export class Board {
  s: Surface; private q: { cost: number; run: () => void; at?: [number, number] }[] = []; private debt = 0; private up = 0; private dirty = false; private col = 0; private y = 0; private start = 0; private art = false; private title = ''; private inks: Record<Ink, string | CanvasPattern>; /** Où se trouve la craie (pixels), null = au repos. */ hand: { x: number; y: number } | null = null; tick = 0;
  constructor(w: number, h: number, private white: boolean) {
    this.s = new Surface(w, h, 2048, white ? 0.35 : 0.9); const C: Record<Ink, string> = white ? { blanc: '#23303a', jaune: '#b9441f', rouge: '#c22f2f', vert: '#1f7a45', bleu: '#2562a8' } : { blanc: '#f1f0e6', jaune: '#f3d06a', rouge: '#f0a08f', vert: '#a9dc9f', bleu: '#9fcdf0' };
    this.inks = C; if (!white) { this.inks = {} as Record<Ink, CanvasPattern>; for (const k of Object.keys(C) as Ink[]) { const n = document.createElement('canvas'); n.width = n.height = 128; const x = n.getContext('2d')!; x.fillStyle = C[k]; x.fillRect(0, 0, 128, 128); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.55})`; x.fillRect(Math.random() * 128, Math.random() * 128, 1.6, 1.6); } this.inks[k] = this.s.ctx.createPattern(n, 'repeat')!; } }
    this.ground(0, 0, this.s.W, this.s.H);
  }
  private bg: HTMLCanvasElement | null = null;
  /** Fond du tableau : traces de craie effacée. */
  private ground(x: number, y: number, w: number, h: number) {
    if (!this.bg) { this.bg = document.createElement('canvas'); this.bg.width = this.s.W; this.bg.height = this.s.H; const c = this.bg.getContext('2d')!; c.fillStyle = this.white ? '#f5f7f5' : '#24463b'; c.fillRect(0, 0, this.s.W, this.s.H); if (!this.white) for (let i = 0; i < 40; i++) { const X = Math.random() * this.s.W, Y = Math.random() * this.s.H, r = 120 + Math.random() * 260; c.save(); c.translate(X, Y); c.rotate(-0.3 + Math.random() * 0.6); c.scale(1, 0.35); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(225,232,220,.05)'); g.addColorStop(1, 'rgba(225,232,220,0)'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore(); } }
    this.s.ctx.drawImage(this.bg, x, y, w, h, x, y, w, h); this.dirty = true;
  }
  get busy() { return this.q.length > 0; }
  /** Efface tout et commence un nouveau cours. */
  reset() { this.q = []; this.s.zones = []; this.s.leave(); this.ground(0, 0, this.s.W, this.s.H); this.col = 0; this.y = this.start = TOP; this.art = false; this.title = ''; this.hand = null; this.used = false; }
  private wipe(col: number) { const x = col ? 1024 : 0, y = col ? 0 : this.start; const n = 14, w = 1024 / n; for (let i = 0; i < n; i++) this.q.push({ cost: 1.2, run: () => this.ground(x + i * w, y, w + 1, this.s.H - y), at: [x + (i + 0.5) * w, y + 200] }); }
  /** Ajoute des lignes (séparées par |) et, si besoin, un schéma. */
  add(text = '', art = '') {
    if (art && DRAWINGS[art]) { if (this.used || this.art) this.wipe(1); this.used = true; if (this.col === 1) { this.col = 0; if (this.y > this.start) this.wipe(0); this.y = this.start; } this.art = true; }
    const lines = text ? text.split('|') : []; if (lines.length && this.y + lines.length * ROW > this.s.H - 8) { if (this.col === 0 && !this.art) { this.col = 1; if (this.used) this.wipe(1); this.used = true; this.y = TOP; } else { this.col = 0; this.wipe(0); this.y = this.start; } }
    for (const l of lines) this.line(l); if (art && DRAWINGS[art]) this.sketch(DRAWINGS[art]);
  }
  /** La colonne de droite a déjà servi. */ private used = false;
  private line(l: string) {
    const c = this.s.ctx, big = l.startsWith('# '), key = l.startsWith('* '), t = big || key ? l.slice(2) : l, size = big ? BIG : SIZE; let s = size; let L = layout(c, t, s, HAND); if (L.width > 950) { s = (size * 950) / L.width; L = layout(c, t, s, HAND); } const x = COL[this.col], y = this.y + ROW * 0.78, ink = this.inks[key ? 'jaune' : 'blanc'];
    for (const g of L.glyphs) this.q.push({ cost: g.ch === ' ' ? 0.5 : 1, run: () => glyph(c, g, x, y, HAND, ink), at: [x + g.x, y - 14] }); if (big) this.q.push({ cost: 3, run: () => this.stroke([[x, y + 14], [x + L.width, y + 12]], 'jaune', 4), at: [x + L.width, y] }); this.y += big ? ROW + 14 : ROW; if (big && !this.title) { this.title = t; this.start = this.y; }
  }
  private stroke(p: [number, number][], ink: Ink, w: number) { const c = this.s.ctx; c.strokeStyle = this.inks[ink]; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
  private sketch(make: (p: Pen) => void) {
    const X = 1064, Y = 50, o = (p: [number, number][]) => p.map(([x, y]) => [x + X, y + Y] as [number, number]);
    make({ line: (pts, ink = 'blanc', w = 4, close) => { const p = o(close ? [...pts, pts[0]] : pts); for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 45)); for (let k = 0; k < n; k++) { const m = (u: number): [number, number] => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; this.q.push({ cost: n > 1 ? 0.7 : 0.35, run: () => this.stroke([m(k / n), m((k + 1) / n)], ink, w), at: m((k + 1) / n) }); } } },
      text: (s, x, y, ink = 'blanc', size = 36, mid) => { const c = this.s.ctx, L = layout(c, s, size, HAND), x0 = x + X - (mid ? L.width / 2 : 0); for (const g of L.glyphs) this.q.push({ cost: 0.7, run: () => glyph(c, g, x0, y + Y, HAND, this.inks[ink]), at: [x0 + g.x, y + Y] }); },
      fill: (pts, ink) => this.q.push({ cost: 2, run: () => { const c = this.s.ctx, p = o(pts); c.save(); c.globalAlpha = 0.25; c.fillStyle = this.inks[ink]; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.fill(); c.restore(); }, at: o(pts)[0] }) });
  }
  /** Question à la classe : trois réponses à viser. */
  ask(q: string, choices: string[]) {
    this.col = 0; this.wipe(0); this.y = this.start + 6; const c = this.s.ctx; c.font = `${SIZE}px ${HAND}`; const words = q.split(' '), out: string[] = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (layout(c, t, SIZE, HAND).width > 930 && cur) { out.push(cur); cur = w; } else cur = t; } out.push(cur); out.forEach((l) => this.line('* ' + l)); this.y += 16;
    const Z = choices.map((t, i) => { const z = { x: COL[0] - 16, y: this.y, w: 960, h: ROW + 4, id: String(i), label: 'Répondre ' + 'ABC'[i] }; this.line('ABC'[i] + '.  ' + t); this.y += 8; return z; }); this.q.push({ cost: 1, run: () => { this.s.zones = Z; } });
  }
  /** Entoure la bonne réponse. */
  ring(i: number) { const z = this.s.zones[i]; this.s.zones = []; this.s.leave(); if (!z) return; const p = oval(z.x + z.w * 0.4, z.y + z.h / 2 + 4, z.w * 0.42, z.h * 0.56, 30, -2, 4.6); for (let k = 1; k < p.length; k++) this.q.push({ cost: 0.5, run: () => this.stroke([p[k - 1], p[k]], 'vert', 5), at: p[k] }); }
  /** Après la question : la colonne sera effacée à la prochaine ligne. */
  turn() { this.y = this.s.H; if (!this.art) { this.col = 1; this.used = true; } }
  /** Dessine tout de suite ce qui reste (cours déjà commencé). */
  flush() { for (const k of this.q) k.run(); this.q = []; this.hand = null; this.push(); }
  private push() { if (this.dirty) { this.dirty = false; this.s.dirty(); } }
  update(dt: number, speed = 17) {
    if (this.q.length) { this.debt += dt * speed; let n = 0; while (this.q.length && this.debt >= this.q[0].cost) { const k = this.q.shift()!; this.debt -= k.cost; k.run(); n++; if (k.at) this.hand = { x: k.at[0], y: k.at[1] }; } if (n) { this.dirty = true; this.tick += n; } } else { this.debt = 0; this.hand = null; }
    if ((this.up -= dt) < 0) { this.up = 0.07; this.push(); }
  }
}
