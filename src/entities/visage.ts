// Expressions du visage : sourire, tristesse, colère, moue de bisou, bouche qui parle, yeux fermés.
// Les deux personnages principaux ont un visage d'une seule pièce : on calcule les déformations. Les autres ont de petits os (coins de la bouche, sourcils, mâchoire).
import * as THREE from 'three';
import { sculpte } from './sculpte';

export type Humeur = 'neutre' | 'doux' | 'sourire' | 'triste' | 'fache' | 'bisou';
/** Sourire, tristesse, colère, bisou, paupières baissées. */
const AIR: Record<Humeur, [number, number, number, number, number]> = { neutre: [0, 0, 0, 0, 0], doux: [0.4, 0, 0, 0, 0.04], sourire: [1, 0, 0, 0, 0.14], triste: [0, 1, 0, 0, 0.16], fache: [0, 0.35, 1.3, 0, 0.12], bisou: [0.15, 0, 0, 1, 0] };
/** Centre (x du côté gauche, y), étendue, déplacement (x vers l'extérieur, y, z), dans le repère de la tête. */
type Bosse = [x: number, y: number, rx: number, ry: number, dx: number, dy: number, dz: number];
const FORMES = (c: number): Bosse[][] => [
  [[c + 0.002, 0.798, 0.0165, 0.015, 0.0066, 0.0088, -0.0026], [0.044, 0.83, 0.018, 0.017, 0.002, 0.0055, 0.005], [0, 0.793, 0.0125, 0.012, 0, -0.0008, -0.001], [0.02, 0.893, 0.016, 0.012, 0, 0.0028, 0]],
  [[c, 0.795, 0.014, 0.013, 0.0005, -0.0042, 0], [0.017, 0.893, 0.013, 0.012, -0.001, 0.0065, 0], [0.055, 0.893, 0.014, 0.012, 0, -0.003, 0]],
  [[0.018, 0.893, 0.016, 0.012, -0.003, -0.0065, 0.001], [c, 0.796, 0.012, 0.01, -0.001, -0.002, 0]],
  [[c, 0.796, 0.012, 0.012, -0.0085, 0, 0.003], [0, 0.796, 0.02, 0.013, 0, 0, 0.007]],
];
/** Ajoute les formes au visage, une seule fois par modèle. */
function formes(m: THREE.SkinnedMesh, homme: boolean) {
  const g = m.geometry, M = g.morphAttributes.position!; if (g.userData.visage) return; g.userData.visage = true; sculpte(g, homme); const p = g.attributes.position, n = p.count, v = new THREE.Vector3(), F = FORMES(homme ? 0.031 : 0.0255);
  const A = [...F, null].map((f) => {
    const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(p, i); const av = THREE.MathUtils.smoothstep(v.z, 0.02, 0.06); if (!av || v.y < 0.74) continue; const s = Math.sign(v.x), x = Math.abs(v.x);
      if (f) for (const [bx, by, rx, ry, dx, dy, dz] of f) { const w = av * Math.exp(-(((x - bx) / rx) ** 2 + ((v.y - by) / ry) ** 2) / 2); a[i * 3] += s * Math.min(1, x / 0.006) * dx * w; a[i * 3 + 1] += dy * w; a[i * 3 + 2] += dz * w; }
      else if (v.y < 0.7965) { const w = av * Math.exp(-((x / 0.03) ** 2)) * THREE.MathUtils.smoothstep(v.y, 0.745, 0.785); a[i * 3 + 1] = -0.0075 * w; a[i * 3 + 2] = -0.001 * w; } // la mâchoire descend
    } return new THREE.BufferAttribute(a, 3);
  });
  g.morphAttributes.position = [M[0], ...A]; if (g.morphAttributes.normal) delete g.morphAttributes.normal;
}

const OS: [string, number, number, number, number, number, number, number, number, number][] = [ // os, puis (haut, avant) pour : sourire, tristesse, colère, bisou ; dernier : écart de côté au sourire (cm)
  ['MouthCorner', 0.75, -0.15, -0.6, 0, -0.15, 0, 0, 0.25, 0.45], ['InnerEyebrow', 0.05, 0, 0.55, 0, -0.55, 0.05, 0, 0, 0], ['OuterEyebrow', 0.1, 0, -0.2, 0, 0.1, 0, 0, 0, 0],
];
export class Visage {
  humeur: Humeur = 'neutre'; /** Secondes pendant lesquelles la bouche bouge. */ parle = 0; /** Yeux fermés, de 0 à 1. */ yeux = 0;
  private v = [0, 0, 0, 0, 0, 0, 0]; private t = Math.random() * 9; private cils = 2;
  private formes: number[] | null = null; private lids: number[][] = []; private os: { o: THREE.Object3D; r: THREE.Vector3; k: number[]; s: number }[] = []; private pau: { o: THREE.Object3D; r: THREE.Vector3 }[] = []; private jaw: { o: THREE.Object3D; q: THREE.Quaternion } | null = null;

  relie(model: THREE.Object3D, own: boolean, homme: boolean) {
    this.formes = null; this.lids = []; this.os = []; this.pau = []; this.jaw = null;
    model.traverse((o) => {
      const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && m.morphTargetInfluences?.length) { if (own && (m.material as THREE.Material).name === 'head') { formes(m, homme); m.updateMorphTargets(); this.formes = m.morphTargetInfluences!; } this.lids.push(m.morphTargetInfluences!); }
      if (own) return; for (const [n, ...k] of OS) for (const c of ['L', 'R']) if (o.name === `Bip01_${c}${n}`) this.os.push({ o, r: o.position.clone(), k, s: c === 'L' ? 1 : -1 });
      if (/^Bip01_[LR]EyeBlinkTop$/.test(o.name)) this.pau.push({ o, r: o.position.clone() }); if (o.name === 'Bip01_MJaw') this.jaw = { o, q: o.quaternion.clone() };
    });
  }
  update(dt: number) {
    if (!this.lids.length && !this.os.length) return; this.t += dt; this.parle = Math.max(0, this.parle - dt); const A = AIR[this.humeur], v = this.v, k = 1 - Math.exp(-dt * 4.5);
    for (let i = 0; i < 5; i++) v[i] += (A[i] - v[i]) * k; v[5] += ((this.parle > 0 ? 0.15 + 0.85 * Math.abs(Math.sin(this.t * 9.5) * Math.sin(this.t * 3.7 + 1)) : 0) - v[5]) * (1 - Math.exp(-dt * 18)); v[6] += (this.yeux - v[6]) * (1 - Math.exp(-dt * 7));
    this.cils -= dt; if (this.cils < -0.2) this.cils = 2 + Math.random() * 4; const ferme = Math.max(this.cils < 0 ? Math.sin(Math.min(1, -this.cils / 0.2) * Math.PI) : 0, v[4], v[6]);
    for (const l of this.lids) l[0] = ferme; const f = this.formes; if (f) for (const [i, j] of [[1, 0], [2, 1], [3, 2], [4, 3], [5, 5]]) f[i] = v[j];
    for (const { o, r, k: K, s } of this.os) { let h = 0, a = 0; for (let i = 0; i < 4; i++) { h += K[i * 2] * v[i]; a += K[i * 2 + 1] * v[i]; } o.position.set(r.x + h, r.y + a, r.z + s * (K[8] * v[0] - (K[8] ? 0.6 * v[3] : 0))); }
    for (const { o, r } of this.pau) o.position.set(r.x - 1.05 * ferme, r.y, r.z); if (this.jaw) this.jaw.o.quaternion.copy(this.jaw.q).multiply(Q.setFromAxisAngle(Z, -0.13 * v[5]));
  }
}
const Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
