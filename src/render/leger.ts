// Deux finesses dans un même modèle : complet de près, léger de loin et dans les ombres. Les personnages ne sont jamais allégés.
import * as THREE from 'three';
import { TACTILE } from '../core/mobile';

type Plages = { plein: [number, number]; leger: [number, number] };
type Outil = { ready: Promise<void>; simplify(i: Uint32Array, p: Float32Array, pas: number, but: number, erreur: number): [Uint32Array, number]; simplifySloppy(i: Uint32Array, p: Float32Array, pas: number, verrous: null, but: number, erreur: number): [Uint32Array, number] };
let S: Outil | null = null; const MIN = 2200;
const outil = async () => { if (!S) { /* @ts-expect-error : module livré avec Three.js, sans types */
  const m = await import('three/examples/jsm/libs/meshopt_simplifier.module.js'); S = m.MeshoptSimplifier as Outil; await S.ready; } return S; };

/** Feuillage : une carte sur trois, un peu plus grande. De loin, la masse de l'arbre reste la même. */
function feuilles(g: THREE.BufferGeometry, idx: Uint32Array) {
  const p = g.attributes.position, n = p.count, chef = new Int32Array(n).map((_, i) => i), tete = (i: number) => { while (chef[i] !== i) i = chef[i] = chef[chef[i]]; return i; }; for (let i = 0; i < idx.length; i += 3) { const a = tete(idx[i]); chef[tete(idx[i + 1])] = a; chef[tete(idx[i + 2])] = a; }
  // Sommets communs (couture de texture) : même carte
  const lieu = new Map<string, number>(); for (let i = 0; i < n; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`, j = lieu.get(k); if (j === undefined) lieu.set(k, i); else chef[tete(i)] = tete(j); }
  const cartes = new Map<number, number[]>(); for (let i = 0; i < idx.length; i += 3) { const t = tete(idx[i]); let L = cartes.get(t); if (!L) cartes.set(t, (L = [])); L.push(idx[i], idx[i + 1], idx[i + 2]); } if (cartes.size < 60) return null;
  const noms = Object.keys(g.attributes), neuf: Record<string, number[]> = {}, I: number[] = [], c = new THREE.Vector3(); for (const k of noms) neuf[k] = []; let q = n, r = 0; for (const L of cartes.values()) { if (r++ % 3) continue; const som = [...new Set(L)], ou = new Map(som.map((s, i) => [s, q + i])); c.set(0, 0, 0); for (const s of som) c.x += p.getX(s), c.y += p.getY(s), c.z += p.getZ(s); c.divideScalar(som.length); for (const s of som) for (const k of noms) { const a = g.attributes[k]; for (let e = 0; e < a.itemSize; e++) { let v = a.getComponent(s, e); if (k === 'position') { const m = c.getComponent(e); v = m + (v - m) * 1.62; } neuf[k].push(v); } } for (const s of L) I.push(ou.get(s)!); q += som.length; }
  for (const k of noms) { const a = g.attributes[k], t = new Float32Array(q * a.itemSize); for (let i = 0; i < n; i++) for (let e = 0; e < a.itemSize; e++) t[i * a.itemSize + e] = a.getComponent(i, e); t.set(neuf[k], n * a.itemSize); g.setAttribute(k, new THREE.BufferAttribute(t, a.itemSize)); } return Uint32Array.from(I);
}
/** Copie du modèle (mêmes points, sans rien toucher à l'original) avec la version légère à la suite de la complète. */
async function prepare(src: THREE.BufferGeometry, feuillage: boolean): Promise<THREE.BufferGeometry | null> {
  if (!src.index || src.groups.length > 1 || Object.keys(src.morphAttributes).length) return null; const g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.boundingSphere = src.boundingSphere; g.boundingBox = src.boundingBox; const O = await outil(), idx = Uint32Array.from(src.index.array), p = g.attributes.position; let I: Uint32Array | null = feuillage ? feuilles(g, idx) : null;
  if (!I) { const P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { P[i * 3] = p.getX(i); P[i * 3 + 1] = p.getY(i); P[i * 3 + 2] = p.getZ(i); } I = O.simplify(idx, P, 3, Math.floor(idx.length / 15) * 3, 0.03)[0]; /* troncs pleins de coutures : méthode plus franche */ if (I.length > idx.length * 0.75 && idx.length > 24000) I = O.simplifySloppy(idx, P, 3, null, Math.floor(idx.length / 9) * 3, 0.02)[0]; } if (I.length > idx.length * 0.75 || !I.length) return null;
  const tout = new (g.attributes.position.count > 65535 ? Uint32Array : Uint16Array)(idx.length + I.length); tout.set(idx); tout.set(I, idx.length); g.setIndex(new THREE.BufferAttribute(tout, 1)); g.userData.plages = { plein: [0, idx.length], leger: [idx.length, I.length] } satisfies Plages; g.setDrawRange(0, idx.length); return g;
}
/** Branche un maillage : `loin` (rangé dans userData) choisit la finesse à l'image, l'ombre est toujours légère. */
function branche(m: THREE.Mesh, g: THREE.BufferGeometry) { m.geometry = g; const avant = m.onBeforeRender, met = (k: keyof Plages) => { const P = g.userData.plages as Plages | undefined; if (P) g.setDrawRange(...P[k]); }; m.onBeforeRender = function (...a) { met(m.userData.loin ? 'leger' : 'plein'); avant.apply(this, a); }; m.onBeforeShadow = () => met('leger'); m.onAfterShadow = () => met('plein'); }

export class Finesses {
  private L: { m: THREE.Mesh; r: number; seuil: number }[] = []; private vus = new WeakSet<THREE.Object3D>(); private i = 0; private C = new THREE.Vector3(); private M = new THREE.Matrix4();
  /** Prépare tout ce qui est lourd et fixe dans ces objets. */
  async ajoute(racines: THREE.Object3D[]) {
    const file = new Map<THREE.BufferGeometry, { f: boolean; L: { m: THREE.Mesh; r: number; seuil: number }[] }>(), va = (o: THREE.Object3D) => { if (o.userData.entier || (o as THREE.SkinnedMesh).isSkinnedMesh) return; const m = o as THREE.Mesh; if (m.isMesh && !this.vus.has(m) && m.geometry.index && m.geometry.index.count >= MIN * 3 && !Array.isArray(m.material)) { this.vus.add(m); const f = (m.material as THREE.MeshStandardMaterial).alphaTest > 0, im = m as THREE.InstancedMesh, g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); m.updateWorldMatrix(true, false); let s = m.getWorldScale(this.C).x; if (im.isInstancedMesh) { im.getMatrixAt(0, this.M); s *= this.M.getMaxScaleOnAxis(); if (!im.boundingSphere) im.computeBoundingSphere(); } const r = g.boundingSphere!.radius * s; const e = file.get(g) ?? { f, L: [] }; file.set(g, e); e.L.push({ m, r, seuil: THREE.MathUtils.clamp(r * 11, 5, 15) }); } o.children.forEach(va); };
    racines.forEach(va); for (const [g, { f, L }] of file) { const n = await prepare(g, f); if (n) for (const e of L) { branche(e.m, n); this.L.push(e); } }
  }
  /** Quelques objets par image : lequel est loin ? */
  update(cam: THREE.Vector3) { const L = this.L; for (let k = Math.min(L.length, 40); k > 0; k--) { this.i = (this.i + 1) % L.length; const { m, seuil } = L[this.i], im = m as THREE.InstancedMesh, b = im.isInstancedMesh ? im.boundingSphere! : m.geometry.boundingSphere!; const d = this.C.copy(b.center).applyMatrix4(m.matrixWorld).distanceTo(cam) - (im.isInstancedMesh ? b.radius : 0); m.userData.loin = d > seuil * (TACTILE ? 0.65 : 1) * (m.userData.loin ? 0.92 : 1); } }
}
