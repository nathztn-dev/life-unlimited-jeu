// Le réseau des rues : sert au GPS de la carte, à la circulation et à la police.
export type P2 = [number, number];
/** Carrefours et bouts de rue (axe de la chaussée) : x, z. */
export const NOEUDS: P2[] = [[-39, 25.8], [66, 25.8], [122, 25.8], [66, -22], [122, -22], [66, 77], [122, 77]];
/** Rues : d'un nœud à l'autre. */
export const RUES: [number, number][] = [[0, 1], [1, 2], [1, 3], [3, 4], [4, 2], [1, 5], [5, 6], [6, 2]];
const loin = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Nœuds reliés à celui-ci. */
export const voisins = (n: number) => RUES.filter((r) => r.includes(n)).map(([a, b]) => (a === n ? b : a));
/** Le point de la rue la plus proche : [rue, point, distance]. */
export function surRue(p: P2): [number, P2, number] {
  let best: [number, P2, number] = [0, NOEUDS[0], Infinity];
  RUES.forEach(([i, j], r) => { const a = NOEUDS[i], b = NOEUDS[j], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz))), q: P2 = [a[0] + dx * t, a[1] + dz * t], d = loin(p, q); if (d < best[2]) best = [r, q, d]; });
  return best;
}
/** Le plus court chemin par les rues, départ et arrivée compris (sans les bouts hors des rues). */
export function trajet(de: P2, a: P2): P2[] {
  const [r0, p0] = surRue(de), [r1, p1] = surRue(a); if (r0 === r1) return [p0, p1];
  const D = NOEUDS.map(() => Infinity), av = NOEUDS.map(() => -1), vu = new Set<number>(); for (const n of RUES[r0]) D[n] = loin(p0, NOEUDS[n]);
  for (;;) { let c = -1; D.forEach((d, i) => { if (!vu.has(i) && d < Infinity && (c < 0 || d < D[c])) c = i; }); if (c < 0) break; vu.add(c); for (const v of voisins(c)) { const d = D[c] + loin(NOEUDS[c], NOEUDS[v]); if (d < D[v] - 1e-6) { D[v] = d; av[v] = c; } } }
  const [e, f] = RUES[r1], fin = D[e] + loin(NOEUDS[e], p1) <= D[f] + loin(NOEUDS[f], p1) ? e : f, L: P2[] = [p1]; for (let c = fin; c >= 0; c = av[c]) L.unshift(NOEUDS[c]); L.unshift(p0);
  return L.filter((q, i) => !i || loin(q, L[i - 1]) > 0.05);
}
/** Distance de chaque nœud jusqu'à un point, par les rues. */
export function distances(a: P2): number[] { const [r, p] = surRue(a), D = NOEUDS.map(() => Infinity); for (const n of RUES[r]) D[n] = loin(p, NOEUDS[n]); for (let k = 0; k < NOEUDS.length; k++) for (const [i, j] of RUES) { const l = loin(NOEUDS[i], NOEUDS[j]); D[i] = Math.min(D[i], D[j] + l); D[j] = Math.min(D[j], D[i] + l); } return D; }
export const longueur = (L: P2[]) => L.reduce((s, q, i) => (i ? s + loin(q, L[i - 1]) : 0), 0);
