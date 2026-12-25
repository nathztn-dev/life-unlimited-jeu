// Marchandises des commerces : boîtes, conserves, bouteilles, livres... regroupées en un seul objet, avec des étiquettes dessinées ici.
import * as THREE from 'three';
import type { Assets } from '../core/assets';

type Art = 'rond' | 'epi' | 'tasse' | 'goutte' | 'feuille' | 'carre' | 'poisson' | 'coeur';
/** nom, fond, bandeau, dessin, couleur du dessin */
const LABELS: [string, string, string, Art, string][] = [
  ['Pâtes', '#1f4e8c', '#f4f0e2', 'epi', '#e8b84a'], ['Riz long', '#f3efe4', '#2f7d4f', 'epi', '#c9b27a'], ['Café', '#3a2419', '#d9a441', 'tasse', '#f1e4cf'], ['Thé vert', '#3f7a4d', '#f2efdc', 'feuille', '#bcd98a'],
  ['Céréales', '#e58a1f', '#fff6df', 'rond', '#f6d25c'], ['Biscuits', '#b23a2e', '#fbeed3', 'rond', '#d79a4e'], ['Chocolat', '#4a2a1c', '#e9c98f', 'carre', '#7a4a2c'], ['Sucre', '#f7f5ef', '#2c6fb0', 'carre', '#cfe0ee'],
  ['Farine', '#efe6d2', '#8a5a2b', 'epi', '#c79a4b'], ['Sel fin', '#2d6ea3', '#ffffff', 'goutte', '#dcecf6'], ['Tomates', '#c22f22', '#f8f2df', 'rond', '#e8503a'], ['Petits pois', '#3f8a3c', '#f6f3de', 'rond', '#8dc558'],
  ['Maïs doux', '#f0b92a', '#2f6b35', 'epi', '#fff0a8'], ['Haricots', '#8e4a2e', '#f5ecd6', 'rond', '#c98a5a'], ['Thon', '#2a7f9c', '#f3f6f4', 'poisson', '#cfe6ec'], ['Sardines', '#d8a92c', '#1f3f63', 'poisson', '#41658c'],
  ['Soupe', '#d96a2b', '#fdf2dc', 'tasse', '#f7c56a'], ['Confiture', '#8f1f3a', '#fbeedd', 'coeur', '#d8455f'], ['Miel', '#e0a02a', '#5a3413', 'goutte', '#f9d676'], ['Lait', '#f4f7f9', '#2e6cb5', 'goutte', '#bcd6ee'],
  ['Jus d’orange', '#f08a1d', '#ffffff', 'rond', '#ffc04a'], ['Jus de pomme', '#8fae2f', '#fffbe6', 'rond', '#d9e47a'], ['Limonade', '#f3e25a', '#2f7a4c', 'rond', '#fbf5b5'], ['Eau', '#5fb0d8', '#ffffff', 'goutte', '#dff2fb'],
  ['Yaourt', '#f5f2f4', '#c2456b', 'coeur', '#eba3b6'], ['Beurre', '#f2dc84', '#2d5f93', 'carre', '#fff3bd'], ['Fromage', '#f0c04a', '#a33022', 'rond', '#ffe08a'], ['Compote', '#cfd884', '#7a4a22', 'rond', '#eef0b8'],
  ['Lessive', '#2b57a8', '#f6d33a', 'goutte', '#8fc1ee'], ['Savon', '#d8e6dc', '#3a7d68', 'feuille', '#8cc3a5'], ['Mouchoirs', '#e9d9e6', '#7a4f8c', 'feuille', '#c7a4d0'], ['Croquettes', '#7b3f98', '#f7e7c8', 'coeur', '#e6b45c'],
  ['Moutarde', '#d9a81e', '#6b1f1c', 'carre', '#f2d774'], ['Huile', '#c9b23a', '#365a2a', 'goutte', '#f0e48a'], ['Vinaigre', '#7a2436', '#f3e6d0', 'goutte', '#c66a78'], ['Glace', '#bfe3ee', '#d0527c', 'rond', '#f6c7d4'],
];
const N = 8, WHITE = 63;
let sheet: THREE.CanvasTexture | null = null;
function atlas() {
  if (sheet) return sheet; const S = 256, c = document.createElement('canvas'); c.width = c.height = S * N; const x = c.getContext('2d')!; x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.textAlign = 'center'; x.textBaseline = 'middle';
  LABELS.forEach(([name, bg, band, art, col], i) => {
    const X = (i % N) * S, Y = Math.floor(i / N) * S, dark = (h: string) => parseInt(h.slice(1, 3), 16) * 0.3 + parseInt(h.slice(3, 5), 16) * 0.59 + parseInt(h.slice(5, 7), 16) * 0.11 < 140;
    x.save(); x.beginPath(); x.rect(X, Y, S, S); x.clip(); x.fillStyle = bg; x.fillRect(X, Y, S, S); x.fillStyle = band; x.fillRect(X, Y + 44, S, 66); x.globalAlpha = 0.35; x.fillRect(X, Y + 236, S, 6); x.fillRect(X, Y + 118, S, 4); x.globalAlpha = 1;
    x.fillStyle = dark(band) ? '#fff' : '#22201d'; let f = 46; x.font = `700 ${f}px Georgia, serif`; const w = x.measureText(name).width; if (w > 226) { f *= 226 / w; x.font = `700 ${f}px Georgia, serif`; } x.fillText(name, X + S / 2, Y + 79);
    x.fillStyle = col; x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 3; const cx = X + S / 2, cy = Y + 178; x.beginPath();
    if (art === 'rond') { for (const [a, b, r] of [[-34, 8, 30], [32, 10, 28], [0, -14, 34]]) { x.moveTo(cx + a + r, cy + b); x.arc(cx + a, cy + b, r, 0, 7); } }
    else if (art === 'epi') for (let k = 0; k < 9; k++) { const a = -0.9 + k * 0.225; x.moveTo(cx, cy + 46); x.ellipse(cx + Math.sin(a) * 46, cy + 10 - Math.cos(a) * 34, 7, 24, a, 0, 7); }
    else if (art === 'tasse') { x.rect(cx - 36, cy - 20, 62, 50); x.moveTo(cx + 50, cy); x.arc(cx + 30, cy, 18, 0, 7); }
    else if (art === 'goutte') { x.moveTo(cx, cy - 50); x.bezierCurveTo(cx + 54, cy + 14, cx + 30, cy + 48, cx, cy + 48); x.bezierCurveTo(cx - 30, cy + 48, cx - 54, cy + 14, cx, cy - 50); }
    else if (art === 'feuille') for (const s of [-1, 1]) { x.moveTo(cx, cy + 40); x.quadraticCurveTo(cx + s * 74, cy + 10, cx + s * 30, cy - 46); x.quadraticCurveTo(cx - s * 6, cy - 10, cx, cy + 40); }
    else if (art === 'carre') for (const [a, b] of [[-30, -24], [6, -24], [-30, 12], [6, 12]]) x.rect(cx + a - 6, cy + b, 32, 32);
    else if (art === 'poisson') { x.ellipse(cx - 8, cy, 48, 24, 0, 0, 7); x.moveTo(cx + 34, cy); x.lineTo(cx + 66, cy - 24); x.lineTo(cx + 66, cy + 24); x.closePath(); }
    else { x.moveTo(cx, cy + 44); x.bezierCurveTo(cx - 84, cy - 14, cx - 34, cy - 60, cx, cy - 22); x.bezierCurveTo(cx + 34, cy - 60, cx + 84, cy - 14, cx, cy + 44); }
    x.fill(); x.stroke(); x.restore();
  });
  sheet = new THREE.CanvasTexture(c); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 8; return sheet;
}
/** Numéro d'une étiquette d'après son nom. */
const LIST = new Map(LABELS.map((l, i) => [l[0], i]));

/** Aspect d'un article : de quoi le refaire à l'identique une fois sorti du rayon. */
export type Forme = { k: 'box' | 'can' | 'bottle' | 'jar'; w: number; h: number; d?: number; color?: string } | { k: 'modele'; m: string; only?: string; s?: number } | { k: 'baguette' | 'pain' | 'tartelette'; c?: string; s?: [number, number, number] };
/** Un article précis, sur son étagère. n = vers où il regarde (absent : visible de partout). */
export type Stock = { art: string; shop: string; pos: THREE.Vector3; n?: THREE.Vector3; f: Forme; gone: boolean; show(on: boolean): void };

export class Goods {
  /** Rayons où l'on peut se servir (rempli seulement si un magasin est donné). */ shop = ''; stock: Stock[] = []; private fresh: { from: number; to: number; s: Stock }[] = [];
  /** Un article seul, posé à l'origine. */
  static one(assets: Assets, name: string, f: Extract<Forme, { w: number }>) { const g = new Goods({ at: (x, y, z) => new THREE.Vector3(x, y, z) }, assets, () => 0), o = new THREE.Group(); if (f.k === 'box') g.box(name, 0, 0, 0, f.w, f.h, f.d!); else if (f.k === 'can') g.can(name, 0, 0, 0, f.w, f.h); else if (f.k === 'jar') g.jar(name, 0, 0, 0, f.color!, f.w, f.h); else g.bottle(name, 0, 0, 0, f.color!, f.w, f.h); g.flush(o); return o; }
  private keep(name: string, x: number, y: number, z: number, ry: number, f: Extract<Forme, { w: number }>, make: () => void) {
    const from = this.p.length; make(); if (!this.shop) return; const a = ry + this.turn(), s: Stock = { art: name, shop: this.shop, pos: this.house.at(x, y + f.h / 2, z), n: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), f, gone: false, show: () => {} }; this.fresh.push({ from, to: this.p.length, s }); this.stock.push(s);
  }
  private p: number[] = []; private n: number[] = []; private u: number[] = []; private c: number[] = []; private i: number[] = [];
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private col = new THREE.Color();
  constructor(private house: { at(x: number, y: number, z: number): THREE.Vector3 }, private assets: Assets, private turn: () => number) {}

  /** Repère d'un article : posé en (x, y, z), tourné de ry (0 = étiquette vers +z). */
  private at(x: number, y: number, z: number, ry: number) { this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry + this.turn()); this.m.compose(this.house.at(x, y, z), this.q, new THREE.Vector3(1, 1, 1)); }
  private uv(cell: number, a: number, b: number): [number, number] { const e = 0.012, X = cell % N, Y = Math.floor(cell / N); return [(X + e + a * (1 - 2 * e)) / N, 1 - (Y + 1 - e - b * (1 - 2 * e)) / N]; }
  private vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, uv: [number, number], tint: THREE.Color) { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.m), k = new THREE.Vector3(nx, ny, nz).applyQuaternion(this.q); this.p.push(v.x, v.y, v.z); this.n.push(k.x, k.y, k.z); this.u.push(...uv); this.c.push(tint.r, tint.g, tint.b); return this.p.length / 3 - 1; }

  private block(front: number, w: number, h: number, d: number, tint: THREE.Color) {
    const F: [number[], number[], number[]][] = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]]];
    F.forEach(([n, r, t], k) => { const b = this.p.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const f = (a: number) => n[a] + r[a] * i + t[a] * j; this.vert((f(0) * w) / 2, ((f(1) + 1) * h) / 2, (f(2) * d) / 2, n[0], n[1], n[2], k < 2 ? this.uv(front, (i + 1) / 2, (j + 1) / 2) : this.uv(front, 0.03 + i * 0.01, 0.97 + j * 0.01), tint); } this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); });
  }
  /** Corps rond : profil [rayon, hauteur], étiquette entre deux hauteurs. */
  private lathe(prof: [number, number][], cell: number, label: [number, number], tint: THREE.Color, seg = 10) {
    const white = new THREE.Color('#ffffff');
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], on = y0 >= label[0] - 1e-4 && y1 <= label[1] + 1e-4 && y1 > y0, b = this.p.length / 3, l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l;
      for (let s = 0; s <= seg; s++) { const a = (s / seg) * Math.PI * 2 + Math.PI, sx = Math.sin(a), cz = Math.cos(a), q = on ? (s / seg - 0.25) * 2 : 0.5; for (const [r, y, v] of [[r0, y0, 0], [r1, y1, 1]]) this.vert(sx * r, y, cz * r, sx * nr, ny, cz * nr, on ? this.uv(cell, Math.max(0, Math.min(1, q)), v) : this.uv(WHITE, 0.5, 0.5), on ? white : tint); }
      for (let s = 0; s < seg; s++) { const o = b + s * 2; if (r0 > 0) this.i.push(o, o + 2, o + 1); if (r1 > 0) this.i.push(o + 1, o + 2, o + 3); }
    }
  }
  box(name: string, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) { this.at(x, y, z, ry); this.block(LIST.get(name)!, w, h, d, this.col.set('#ffffff')); }
  /** Bloc d'une seule couleur (livre, plateau, pile de vêtements...). */
  plain(color: string, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) { this.at(x, y, z, ry); this.block(WHITE, w, h, d, this.col.set(color)); }
  can(name: string, x: number, y: number, z: number, r = 0.038, h = 0.11, ry = 0) { this.at(x, y, z, ry); this.lathe([[r, 0], [r, 0.006], [r, h - 0.006], [r * 0.96, h], [0, h - 0.002]], LIST.get(name)!, [0.006, h - 0.006], this.col.set('#b9bdc0')); }
  bottle(name: string, x: number, y: number, z: number, color: string, r = 0.04, h = 0.29, ry = 0) { this.at(x, y, z, ry); this.lathe([[r, 0], [r, h * 0.14], [r, h * 0.52], [r, h * 0.62], [r * 0.42, h * 0.8], [r * 0.4, h * 0.93], [r * 0.46, h * 0.935], [r * 0.46, h], [0, h]], LIST.get(name)!, [h * 0.14, h * 0.52], this.col.set(color)); }
  /** Pot en verre ou pot de yaourt. */
  jar(name: string, x: number, y: number, z: number, color: string, r = 0.04, h = 0.11, ry = 0) { this.at(x, y, z, ry); this.lathe([[r, 0], [r, h * 0.12], [r, h * 0.66], [r * 0.82, h * 0.78], [r * 0.86, h * 0.8], [r * 0.86, h], [0, h]], LIST.get(name)!, [h * 0.12, h * 0.66], this.col.set(color)); }
  /** Objet rond d'une couleur (assiette, verre, pile...). */
  round(color: string, x: number, y: number, z: number, prof: [number, number][], seg = 18) { this.at(x, y, z, 0); this.lathe(prof, WHITE, [9, 9], this.col.set(color), seg); }

  /** Rayon garni : une rangée d'articles le long de x (ou de z si ry vaut ±90°). */
  row(names: string[], kind: 'box' | 'can' | 'bottle' | 'jar', x: number, y: number, z: number, len: number, ry: number, rnd: () => number, o: { w?: number; h?: number; d?: number; color?: string } = {}) {
    const w = o.w ?? { box: 0.15, can: 0.084, bottle: 0.092, jar: 0.09 }[kind], h = o.h ?? { box: 0.23, can: 0.11, bottle: 0.29, jar: 0.11 }[kind], d = o.d ?? (kind === 'box' ? 0.26 : w), n = Math.floor(len / (w * 1.06)), c = Math.cos(ry), s = Math.sin(ry), per = Math.max(3, Math.round(n / names.length));
    for (let i = 0; i < n; i++) {
      if (rnd() < 0.05) continue; const name = names[Math.min(names.length - 1, Math.floor(i / per))], u = -len / 2 + (len / n) * (i + 0.5), back = rnd() < 0.15 ? 0.05 : 0;
      for (let k = 0; k < (kind === 'box' ? 1 : 2); k++) { const v = -back - k * w * 1.05, X = x + u * c + v * s, Z = z - u * s + v * c, t = ry + (rnd() - 0.5) * 0.12; const e = kind === 'box' ? d : w, px = X - (e / 2) * s, pz = Z - (e / 2) * c, col = o.color ?? (kind === 'jar' ? '#d8d2c4' : '#5e7a4a');
        if (kind === 'box') { const H = h * (0.96 + rnd() * 0.04), T = ry + (rnd() - 0.5) * 0.03; this.keep(name, px, y, pz, ry, { k: 'box', w: w * 0.97, h: H, d }, () => this.box(name, px, y, pz, w * 0.97, H, d, T)); }
        else { const r = w * (kind === 'bottle' ? 0.45 : 0.46); this.keep(name, px, y, pz, ry, { k: kind, w: r, h, color: col }, () => (kind === 'can' ? this.can(name, px, y, pz, r, h, t) : kind === 'jar' ? this.jar(name, px, y, pz, col, r, h, t) : this.bottle(name, px, y, pz, col, r, h, t))); } }
    }
  }
  /** Livres debout sur une étagère, le long de x (ou z). */
  books(x: number, y: number, z: number, len: number, ry: number, rnd: () => number) {
    const C = ['#7a2f2a', '#2f4a63', '#4b6b4a', '#c9a45a', '#e6dcc6', '#5a3f5e', '#a8552f', '#28323a', '#8b9aa3', '#d9cdb4'], c = Math.cos(ry), s = Math.sin(ry); let u = -len / 2;
    while (u < len / 2 - 0.05) { const w = 0.018 + rnd() * 0.03, h = 0.19 + rnd() * 0.09, m = u + w / 2; if (rnd() < 0.03) { u += 0.1; continue; } this.plain(C[Math.floor(rnd() * C.length)], x + m * c - 0.09 * s, y, z - m * s - 0.09 * c, w, h, 0.17 + rnd() * 0.02, ry); u += w + 0.001; }
  }

  flush(into: THREE.Object3D, rough = 0.55) {
    if (!this.p.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    const mat = new THREE.MeshStandardMaterial({ map: atlas(), vertexColors: true, roughness: rough }); this.assets.insideMats.add(mat); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; into.add(m); const at = g.attributes.position as THREE.BufferAttribute;
    for (const { from, to, s } of this.fresh) { const home = (at.array as Float32Array).slice(from, to); s.show = (on) => { s.gone = !on; const a = at.array as Float32Array; if (on) a.set(home, from); else for (let i = from; i < to; i += 3) { a[i] = s.pos.x; a[i + 1] = -9; a[i + 2] = s.pos.z; } at.addUpdateRange(from, to - from); at.needsUpdate = true; }; } this.fresh = [];
    this.p = []; this.n = []; this.u = []; this.c = []; this.i = [];
  }
}
/** Hasard qui donne toujours la même chose (même magasin à chaque partie). */
export const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
