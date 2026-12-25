// Extérieurs : façades des maisons et des immeubles, toits, vitrines, enseignes.
import * as THREE from 'three';
import { Builder, type Hole } from './builder';
import { LEVEL, type HomePlan, type Side, type WinPlan } from '../data/plans';
import type { Assets } from '../core/assets';

const E = 0.26, GROUND = -0.15;
type Look = { mat: THREE.Material; shutter?: string | null; /** vitres opaques définitives (logement qu'on ne visite pas) */ closed?: boolean; rail?: boolean };

export const facadeMat = (A: Assets, c: string) => (c === 'brick' ? A.mat('brick_wall_006', { size: 2.4, color: '#e9ddd6' }) : c === 'stone' ? A.mat('beige_wall_001', { size: 2.2, color: '#efe4d2' }) : A.mat('painted_plaster_wall', { size: 3, color: c, normal: 0.8 }));

/** Murs extérieurs d'un niveau, dans le repère courant (0..w, 0..d). lit = matière des vitres vues de loin. */
export function faces(b: Builder, far: Builder, w: number, d: number, win: WinPlan[], y0: number, y1: number, lit: THREE.Material, k: Look, sides: Side[], gate?: [Side, number, number]) {
  const A = b.assets, trim = A.plain('#ecebe5', 0.5), iron = A.plain('#23272b', 0.5, 0.6), stone = A.mat('brushed_concrete', { size: 1.6, color: '#f0ece6' });
  for (const side of sides) {
    const ns = side === 'N' || side === 'S', len = ns ? w : d, dir = side === 'S' || side === 'E' ? 1 : -1, face = side === 'S' ? d : side === 'E' ? w : 0, here = win.filter((f) => f[0] === side).sort((p, q) => p[1] - q[1]);
    const holes: Hole[] = here.map((f) => ({ a: f[1], b: f[2], y0: f[3], y1: f[4] })); if (gate && gate[0] === side) holes.push({ a: gate[1], b: gate[1] + gate[2], y0, y1: 2.1 });
    b.wall(ns ? 'x' : 'z', 0, len, y0, y1, holes, [{ mat: k.mat, at: face - (dir * E) / 2, t: E }]);
    const put = (bb: Builder, m: THREE.Material, u: number, y: number, out: number, su: number, sy: number, so: number, shadow = true) => (ns ? bb.box(m, u, y, face + dir * out, su, sy, so, { shadow }) : bb.box(m, face + dir * out, y, u, so, sy, su, { shadow }));
    here.forEach(([, a, c, l, h], i) => {
      const m = (a + c) / 2, ww = c - a, y = (l + h) / 2, hh = h - l; put(k.closed ? b : far, lit, m, y, -0.17, ww, hh, 0.02, false);
      if (k.closed) { for (const [u, yy, su, sy] of [[m, l + 0.03, ww, 0.06], [m, h - 0.03, ww, 0.06], [a + 0.03, y, 0.06, hh], [c - 0.03, y, 0.06, hh], [m, y, 0.07, hh]]) put(b, trim, u, yy, -0.14, su, sy, 0.05); put(b, stone, m, l - 0.03, 0.04, ww + 0.14, 0.06, 0.2); }
      if (k.shutter && ww < 2.3 && hh > 0.9) for (const [u, free] of [[a - 0.25, a - (i ? here[i - 1][2] : 0)], [c + 0.25, (here[i + 1]?.[1] ?? len) - c]]) if (free > 0.98 || (free > 0.5 && (u < 1.2 || u > len - 1.2))) { const s = A.plain(k.shutter, 0.6); put(b, s, u, y, 0.025, 0.44, hh + 0.06, 0.035); for (const t of [-0.3, 0.3]) put(b, s, u, y + hh * t, 0.05, 0.38, 0.06, 0.02); }
      if (k.rail && ns) { put(b, iron, m, l + 0.42, 0.12, ww + 0.1, 0.035, 0.035); put(b, iron, m, l + 0.05, 0.12, ww + 0.1, 0.025, 0.025); const n = Math.round(ww / 0.13); for (let j = 0; j <= n; j++) put(b, iron, a + (ww * j) / n, l + 0.23, 0.12, 0.014, 0.4, 0.014); }
    });
  }
}

/** Extérieur complet d'une maison (ou la part de façade d'un appartement). Repère courant = coin du logement. */
export function exterior(o: HomePlan, scene: THREE.Object3D, far: THREE.Object3D, A: Assets, P: Builder['physics'], lit: THREE.Material, flat?: { base: string; wall: string; shutter: string }) {
  const b = new Builder(scene, A, P), f = new Builder(far, A, P), { w, d, style: S, levels } = o, was = P.o;
  if (flat && o.flat) { const up = o.flat.level > 0; faces(b, f, w, d, levels[0].win, up ? 0 : GROUND, LEVEL, lit, { mat: facadeMat(A, up ? flat.wall : flat.base), shutter: up ? flat.shutter : null, rail: up }, ['N', 'S', 'O']); b.flush(); f.flush(); return; }
  const mat = facadeMat(A, S.wall), trim = A.plain('#ecebe5', 0.5), stone = A.mat('brushed_concrete', { size: 1.6, color: '#f0ece6' }), top = levels.length * LEVEL, [, ga] = o.front, dx = ga + 0.5;
  levels.forEach((l, i) => { P.o = { ...was, y: was.y + i * LEVEL }; faces(b, f, w, d, l.win, i ? 0 : GROUND - 0.02, LEVEL + (S.roof === 'plat' ? 0.4 : 0), lit, { mat, shutter: S.shutter }, ['N', 'S', 'O', 'E'], i ? undefined : ['S', ga, 1]); }); P.o = was;
  for (const [x, z, sx, sz] of [[w / 2, 0, w + 0.08, 0.06], [0, d / 2, 0.06, d], [w, d / 2, 0.06, d], [ga / 2, d, ga, 0.06], [(ga + 1 + w) / 2, d, w - ga - 1, 0.06]]) b.box(stone, x, GROUND + 0.14, z, sx + 0.02, 0.32, sz + 0.02); // soubassement
  if (levels.length > 1) for (const [x, z, sx, sz] of [[w / 2, 0, w + 0.1, 0.1], [w / 2, d, w + 0.1, 0.1], [0, d / 2, 0.1, d + 0.1], [w, d / 2, 0.1, d + 0.1]]) b.box(trim, x, LEVEL - 0.06, z, sx, 0.12, sz); // bandeau entre les étages
  // Toit
  const [ax, az] = P.pt(0, 0), [bx, bz] = P.pt(w, d), x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
  if (S.roof === 'plat') { b.box(A.mat('concrete_floor_02', { size: 3 }), w / 2, top + 0.1, d / 2, w - 0.4, 0.2, d - 0.4); for (const [x, z, sx, sz] of [[w / 2, 0.12, w + 0.12, 0.36], [w / 2, d - 0.12, w + 0.12, 0.36], [0.12, d / 2, 0.36, d], [w - 0.12, d / 2, 0.36, d]]) b.box(A.plain('#4b4f52', 0.5, 0.4), x, top + 0.42, z, sx, 0.05, sz); b.box(A.mat('wood_cabinet_worn_long', { size: 1.4, color: '#d8b48c' }), dx, 2.32, d + 0.55, 3.4, 0.12, 1.2); }
  else { P.o = { x: 0, z: 0, r: 0, y: 0 }; b.gable(A.mat(S.roof, { size: 3, normal: 1.4 }), mat, x0, x1, z0, z1, top, d * 0.29, 0.45); b.box(A.mat('brick_wall_006', { size: 2 }), x0 + (x1 - x0) * 0.72, top + d * 0.29 - 0.1, (z0 + z1) / 2 + 0.8, 0.7, 1.7, 0.55); P.o = was; for (const x of [0.12, w - 0.12]) b.box(trim, x, top / 2 - 0.05, d + 0.05, 0.08, top, 0.08); }
  // Perron, encadrement, auvent, allée, muret
  for (const [x, y, sx, sy] of [[ga - 0.06, 1.06, 0.12, 2.24], [ga + 1.06, 1.06, 0.12, 2.24], [dx, 2.16, 1.24, 0.12]]) b.box(trim, x, y, d + 0.03, sx, sy, 0.1);
  b.box(stone, dx, GROUND + 0.03, d + 0.42, 1.7, 0.09, 0.84, { solid: true }); if (S.roof !== 'plat') { b.box(A.mat(S.roof, { size: 1.6 }), dx, 2.42, d + 0.42, 1.9, 0.06, 0.9); for (const s of [-0.8, 0.8]) b.box(trim, dx + s, 2.28, d + 0.3, 0.06, 0.22, 0.6); }
  const lane = 8.5; b.box(A.mat('concrete_pavers_02', { size: 2, color: '#e8dfd6' }), dx, GROUND - 0.035, d + lane / 2, 1.3, 0.1, lane, { shadow: false });
  for (const [a, c] of [[-0.4, dx - 0.8], [dx + 0.8, w + 0.4]]) { b.box(S.wall === 'brick' ? mat : stone, (a + c) / 2, GROUND + 0.3, d + 8.35, c - a, 0.6, 0.2, { solid: true }); b.box(trim, (a + c) / 2, GROUND + 0.62, d + 8.35, c - a + 0.05, 0.05, 0.28); }
  b.flush(); f.flush();
}

/** Texte peint sur un panneau (enseignes). */
export function sign(text: string, w: number, h: number, bg: string, fg = '#ffffff', font = 'Georgia, serif') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round((1024 * h) / w); const x = c.getContext('2d')!; x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = c.height * 0.62; x.font = `600 ${s}px ${font}`; const l = x.measureText(text).width; if (l > 940) { s *= 940 / l; x.font = `600 ${s}px ${font}`; } x.fillText(text, 512, c.height / 2 + s * 0.04);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
}

/** Immeuble de décor. Repère courant = milieu, façade vers +z. */
export function decor(b: Builder, w: number, d: number, floors: number, color: string, lits: THREE.Material[], base = 'brick', /** Rez-de-chaussée construit à part (on peut y entrer). */ hollow = false) {
  const A = b.assets, wall = facadeMat(A, color), low = base === 'brick' ? A.mat('large_red_bricks', { size: 1.6, color: '#d8c4bb' }) : facadeMat(A, base), H = floors * 2.9 + 1, front = d / 2, trim = A.plain('#ecebe5', 0.5), iron = A.plain('#23272b', 0.5, 0.6);
  if (!hollow) b.box(low, 0, 1.4, 0, w, 3.1, d, { solid: true }); b.box(wall, 0, 2.95 + (H - 3) / 2, 0, w - 0.06, H - 3, d - 0.06, { solid: true }); b.box(trim, 0, 2.95, 0, w + 0.12, 0.14, d + 0.12); b.box(trim, 0, H, 0, w + 0.3, 0.22, d + 0.3); b.box(A.mat('concrete_floor_02', { size: 3, color: '#8b8f92' }), 0, H + 0.1, 0, w - 0.5, 0.08, d - 0.5);
  const n = Math.floor(w / 2.6);
  for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
    const wx = -w / 2 + (w / n) * (i + 0.5), y = f * 2.9 + 1.55, z = front + 0.02; if (f === 0 && hollow) continue; if (f === 0 && i === Math.floor(n / 2)) { b.box(A.plain('#2b3a44', 0.4), wx, 1.0, z, 1.3, 2.3, 0.06); continue; }
    b.box(lits[(f * 7 + i * 3) % lits.length], wx, y, z, 1.25, 1.45, 0.03, { shadow: false }); for (const s of [-1, 1]) { b.box(trim, wx + s * 0.64, y, z + 0.02, 0.06, 1.55, 0.09); b.box(trim, wx, y + s * 0.75, z + 0.02, 1.34, 0.07, 0.12); } b.box(trim, wx, y, z + 0.02, 0.05, 1.45, 0.05);
    if (f > 0 && i % 2 && !hollow) { b.box(trim, wx, y - 0.85, front + 0.45, 1.9, 0.1, 0.9); for (let k = 0; k <= 9; k++) b.box(iron, wx - 0.92 + k * 0.204, y - 0.38, front + 0.87, 0.02, 0.86, 0.02); b.box(iron, wx, y + 0.06, front + 0.87, 1.9, 0.04, 0.05); }
  }
}
