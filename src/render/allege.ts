// Modèles allégés : on regroupe les morceaux d'un modèle fixe pour que la carte graphique ait beaucoup moins de choses à dessiner.
import * as THREE from 'three';
import { dessinable } from '../core/mobile';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = new THREE.Vector3(), pixels = new Map<string, Uint8ClampedArray>(), N = 128;
/** Lit une texture en petit : couleurs moyennes, suffisantes de loin. */
function lis(t: THREE.Texture) { let d = pixels.get(t.uuid); if (!d) { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(dessinable(t), 0, 0, N, N); pixels.set(t.uuid, (d = x.getImageData(0, 0, N, N).data)); } return d; }
const mod = (v: number) => ((v % 1) + 1) % 1;

/** Copie un maillage dans le repère du modèle, avec les seuls attributs utiles (positions déjà animées pour un personnage). */
function copie(m: THREE.Mesh, inv: THREE.Matrix4, teinte: boolean) {
  const G = m.geometry, n = G.attributes.position.count, M = inv.clone().multiply(m.matrixWorld), g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), peau = (m as THREE.SkinnedMesh).isSkinnedMesh;
  for (let i = 0; i < n; i++) { if (peau) m.getVertexPosition(i, V); else V.fromBufferAttribute(G.attributes.position, i); V.applyMatrix4(M).toArray(p, i * 3); } g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const idx = G.index ? Uint32Array.from(G.index.array) : Uint32Array.from({ length: n }, (_, i) => i); if (M.determinant() < 0) for (let i = 0; i < idx.length; i += 3) { const a = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = a; } g.setIndex(new THREE.BufferAttribute(idx, 1));
  if (peau || !G.attributes.normal) g.computeVertexNormals(); else { const R = new THREE.Matrix3().getNormalMatrix(M), q = new Float32Array(n * 3); for (let i = 0; i < n; i++) V.fromBufferAttribute(G.attributes.normal, i).applyMatrix3(R).normalize().toArray(q, i * 3); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); }
  const uv = G.attributes.uv, mat = m.material as THREE.MeshStandardMaterial;
  if (!teinte) { const u = new Float32Array(n * 2); if (uv) for (let i = 0; i < n; i++) { u[i * 2] = uv.getX(i); u[i * 2 + 1] = uv.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }
  else {
    const c = new Float32Array(n * 3), k = new THREE.Color(), d = uv && mat.map?.image ? lis(mat.map) : null, verre = mat.transparent && /glass|verre/i.test(mat.name);
    for (let i = 0; i < n; i++) { if (verre) k.set('#161b1f'); else if (d) { const q = (Math.floor(mod(uv.getY(i)) * (N - 1)) * N + Math.floor(mod(uv.getX(i)) * (N - 1))) * 4; k.setRGB(d[q] / 255, d[q + 1] / 255, d[q + 2] / 255, THREE.SRGBColorSpace).multiply(mat.color); } else k.copy(mat.color); k.toArray(c, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  return g;
}
const morceaux = (o: THREE.Object3D, sauf?: (c: THREE.Object3D) => boolean) => { const L: THREE.Mesh[] = [], va = (c: THREE.Object3D) => { if (sauf?.(c) || !c.visible) return; if ((c as THREE.Mesh).isMesh) L.push(c as THREE.Mesh); c.children.forEach(va); }; va(o); return L; };
/** Tout le modèle en un seul maillage, couleurs lues dans les textures : pour le voir de loin et pour son ombre. */
export function resume(o: THREE.Object3D, sauf?: (c: THREE.Object3D) => boolean) { o.updateMatrixWorld(true); const inv = o.matrixWorld.clone().invert(); return mergeGeometries(morceaux(o, sauf).map((m) => copie(m, inv, true)))!; }
/** Le modèle regroupé par matière : même aspect, moins de maillages. */
export function regroupe(o: THREE.Object3D, sauf?: (c: THREE.Object3D) => boolean, repere?: THREE.Matrix4) {
  o.updateMatrixWorld(true); const inv = repere ?? o.matrixWorld.clone().invert(), par = new Map<THREE.Material, THREE.BufferGeometry[]>(); for (const m of morceaux(o, sauf)) { const k = m.material as THREE.Material; par.set(k, [...(par.get(k) ?? []), copie(m, inv, false)]); }
  return [...par].map(([mat, L]) => [mat, mergeGeometries(L)!] as [THREE.Material, THREE.BufferGeometry]);
}
/** Dessine l'ombre sans rien montrer. */
export const ombreSeule = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
/** Couleurs par sommet, un peu brillant. */
export const uni = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });
