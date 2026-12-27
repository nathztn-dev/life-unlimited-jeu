// Retouche des deux visages principaux : joues creusées, pommettes et mâchoire dessinées, tête un peu plus petite.
import * as THREE from 'three';

/** Centre (x d'un côté, y, z), étendue, déplacement (x vers l'extérieur, y, z). */
type Touche = [x: number, y: number, z: number, rx: number, ry: number, rz: number, dx: number, dy: number, dz: number];
const FEMME: Touche[] = [
  [0.052, 0.81, 0.05, 0.02, 0.022, 0.035, -0.0032, 0, -0.0032], // joues plus plates
  [0.064, 0.8, 0.03, 0.018, 0.026, 0.045, -0.0032, 0, 0], // bas du visage plus fin
  [0.055, 0.85, 0.06, 0.014, 0.011, 0.03, 0.001, 0.0005, 0.0018], // pommettes
  [0.062, 0.787, 0.0, 0.012, 0.01, 0.025, 0.0022, -0.001, 0], // angle de la mâchoire
  [0.04, 0.768, 0.05, 0.02, 0.01, 0.03, -0.001, 0.004, -0.002], // rondeur sous la joue
  [0.012, 0.764, 0.095, 0.013, 0.009, 0.03, 0.0005, -0.001, 0.002], // menton
];
const HOMME: Touche[] = [
  [0.05, 0.812, 0.055, 0.015, 0.018, 0.03, -0.004, 0, -0.0045], [0.058, 0.85, 0.06, 0.013, 0.01, 0.03, 0.0015, 0, 0.002], [0.064, 0.788, 0.005, 0.014, 0.012, 0.03, 0.002, -0.001, 0],
];
export const TETE = { m: 0.95, f: 0.93 };

export function sculpte(g: THREE.BufferGeometry, homme: boolean, T = homme ? HOMME : FEMME) {
  if (g.userData.sculpte) return; g.userData.sculpte = true; const p = g.attributes.position, N = g.attributes.normal, n = p.count, avant = new Float32Array(n * 3), apres = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i); v.toArray(avant, i * 3); const s = Math.sign(v.x), x = Math.abs(v.x), bord = Math.min(1, x / 0.006);
    for (const [a, b, c, rx, ry, rz, dx, dy, dz] of T) { const w = Math.exp(-(((x - a) / rx) ** 2 + ((v.y - b) / ry) ** 2 + ((avant[i * 3 + 2] - c) / rz) ** 2) / 2); v.x += s * bord * dx * w; v.y += dy * w; v.z += dz * w; } v.toArray(apres, i * 3);
  }
  // Le relief change, donc la lumière aussi : on corrige les normales (les points doublés aux coutures sont réunis).
  const cle = new Map<string, number>(), id = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(avant[i * 3] * 5e4)},${Math.round(avant[i * 3 + 1] * 5e4)},${Math.round(avant[i * 3 + 2] * 5e4)}`; let j = cle.get(k); if (j === undefined) cle.set(k, (j = cle.size)); id[i] = j; }
  const I = g.index!, norm = (P: Float32Array) => { const o = new Float32Array(cle.size * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let t = 0; t < I.count; t += 3) { const q = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; a.fromArray(P, q[0] * 3); b.fromArray(P, q[1] * 3).sub(a); c.fromArray(P, q[2] * 3).sub(a); b.cross(c); for (const i of q) { o[id[i] * 3] += b.x; o[id[i] * 3 + 1] += b.y; o[id[i] * 3 + 2] += b.z; } } for (let i = 0; i < o.length; i += 3) { a.fromArray(o, i).normalize().toArray(o, i); } return o; };
  const n0 = norm(avant), n1 = norm(apres), R = new Float32Array(n * 3), d = new THREE.Vector3(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(N, i); d.fromArray(n1, id[i] * 3); v.add(d).sub(new THREE.Vector3().fromArray(n0, id[i] * 3)).normalize().toArray(R, i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(apres, 3)); g.setAttribute('normal', new THREE.BufferAttribute(R, 3));
}
