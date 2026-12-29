// Le regard : à chaque image, seul ce qui est devant la caméra est dessiné. Dès qu'on tourne la tête, ce qui passe derrière disparaît du dessin.
// Three.js le fait déjà pour les objets seuls. Ici : les objets répétés (arbres, buissons, tuiles…), triés un par un, et les personnages.
// Les ombres restent justes : ce qui est derrière toi mais dont l'ombre tombe devant est gardé, dans l'ombre seulement.
import * as THREE from 'three';

type Lot = { m: THREE.InstancedMesh; /** Vraies places, dans l'ordre d'origine. */ base: Float32Array; teintes: Float32Array | null; /** Centre et rayon de chaque objet. */ S: Float32Array; sale: boolean; n: number; /** Combien sont vus, puis combien font aussi une ombre. */ vus: number; ombres: number; /** Tri de la dernière image. */ cle: number; etat: Uint8Array };
const V = new THREE.Vector3(), M = new THREE.Matrix4(), PORTEE = 44;

export class Regard {
  private lots: Lot[] = []; private connus = new WeakSet<THREE.Object3D>(); private gens: { m: THREE.SkinnedMesh; os: THREE.Bone }[] = []; private age = 99; private F = new THREE.Frustum(); private camera: THREE.Camera | null = null;
  /** Mesure : objets répétés présents, et dessinés. */ total = 0; dessines = 0;
  constructor(private scene: THREE.Scene) {}

  /** Prend en charge un groupe d'objets répétés : les réglages d'avant marchent toujours, on ne change que l'ordre et le nombre dessinés. */
  private prend(m: THREE.InstancedMesh) {
    if (this.connus.has(m)) return; this.connus.add(m); if (m.userData.libre || Object.values(m.geometry.attributes).some((a) => (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute)) return; const N = m.instanceMatrix.count; if (N < 2) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const L: Lot = { m, base: (m.instanceMatrix.array as Float32Array).slice(), teintes: m.instanceColor ? (m.instanceColor.array as Float32Array).slice() : null, S: new Float32Array(N * 4), sale: true, n: 0, vus: 0, ombres: 0, cle: -1, etat: new Uint8Array(N) }, couleur = m.setColorAt.bind(m);
    m.setMatrixAt = (i, x) => { x.toArray(L.base, i * 16); L.sale = true; return m; }; m.getMatrixAt = (i, x) => { x.fromArray(L.base, i * 16); return x; };
    m.setColorAt = (i, c) => { if (!L.teintes) { couleur(i, c); L.teintes = (m.instanceColor!.array as Float32Array).slice(); } c.toArray(L.teintes, i * 3); L.sale = true; return m; }; m.getColorAt = (i, c) => { if (L.teintes) c.fromArray(L.teintes, i * 3); else c.setRGB(1, 1, 1); return c; };
    const ombre = m.onBeforeShadow, avant = m.onBeforeRender, apres = m.onAfterRender, apresO = m.onAfterShadow; let vrai = m.count;
    m.onBeforeShadow = function (...a) { vrai = m.count; m.count = Math.min(L.ombres, vrai); ombre.apply(this, a); }; m.onAfterShadow = function (...a) { m.count = vrai; apresO.apply(this, a); };
    const moi = this; m.onBeforeRender = function (...a) { vrai = m.count; if (a[2] === moi.camera) m.count = Math.min(L.vus, vrai); avant.apply(this, a); }; m.onAfterRender = function (...a) { m.count = vrai; apres.apply(this, a); }; this.lots.push(L);
  }
  private recense() {
    this.age = 0; this.gens = []; const va = (o: THREE.Object3D) => { if (!o.visible) return; if ((o as THREE.InstancedMesh).isInstancedMesh) this.prend(o as THREE.InstancedMesh); else if ((o as THREE.SkinnedMesh).isSkinnedMesh) { const m = o as THREE.SkinnedMesh; if (m.skeleton) this.gens.push({ m, os: m.skeleton.bones.find((b) => /pelvis/i.test(b.name)) ?? m.skeleton.bones[0] }); } for (const c of o.children) va(c); }; va(this.scene); this.lots = this.lots.filter((l) => { let r: THREE.Object3D = l.m; while (r.parent) r = r.parent; if (r === this.scene) return true; this.rend(l); return false; });
  }
  /** Objet retiré de la scène : on le remet comme avant. */
  private rend(l: Lot) { const m = l.m; for (const k of ['setMatrixAt', 'getMatrixAt', 'setColorAt', 'getColorAt'] as const) delete (m as Partial<THREE.InstancedMesh>)[k]; (m.instanceMatrix.array as Float32Array).set(l.base); m.instanceMatrix.needsUpdate = true; if (l.teintes && m.instanceColor) { (m.instanceColor.array as Float32Array).set(l.teintes); m.instanceColor.needsUpdate = true; } l.vus = l.ombres = l.n = 1e9; this.connus.delete(m); }

  /** Juste avant de dessiner. */
  avant(dt: number, cam: THREE.PerspectiveCamera) {
    if ((this.age += dt) > 1.5) this.recense(); this.camera = cam; cam.updateMatrixWorld(); this.F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const P = cam.position, pl = this.F.planes, A = new Float64Array(24); pl.forEach((p, i) => { A[i * 4] = p.normal.x; A[i * 4 + 1] = p.normal.y; A[i * 4 + 2] = p.normal.z; A[i * 4 + 3] = p.constant; }); this.total = this.dessines = 0;
    for (const L of this.lots) {
      const m = L.m; if (!m.visible || !m.count) continue; let q = m.parent, cache = false; while (q) { if (!q.visible) { cache = true; break; } q = q.parent; } if (cache) continue;
      const n = m.count, S = L.S, e = m.matrixWorld.elements, E = L.etat, k = m.matrixWorld.getMaxScaleOnAxis(); if (L.sale || n !== L.n) { const s = m.geometry.boundingSphere!; for (let i = 0; i < n; i++) { M.fromArray(L.base, i * 16); V.copy(s.center).applyMatrix4(M); S[i * 4] = V.x; S[i * 4 + 1] = V.y; S[i * 4 + 2] = V.z; S[i * 4 + 3] = s.radius * M.getMaxScaleOnAxis(); } }
      let change = L.sale || n !== L.n; L.sale = false; L.n = n; let a = 0, b = 0;
      for (let i = 0; i < n; i++) {
        const x0 = S[i * 4], y0 = S[i * 4 + 1], z0 = S[i * 4 + 2], x = e[0] * x0 + e[4] * y0 + e[8] * z0 + e[12], y = e[1] * x0 + e[5] * y0 + e[9] * z0 + e[13], z = e[2] * x0 + e[6] * y0 + e[10] * z0 + e[14], r0 = S[i * 4 + 3] * k; let v = 0;
        if (r0 > 1e-5) { const r = r0 * 1.03 + 0.06; v = 2; for (let j = 0; j < 24; j += 4) if (A[j] * x + A[j + 1] * y + A[j + 2] * z + A[j + 3] < -r) { v = 0; break; } if (!v && m.castShadow && Math.hypot(x - P.x, z - P.z) - r < PORTEE) v = 1; }
        if (v === 2) a++; else if (v) b++; if (E[i] !== v) { E[i] = v; change = true; }
      }
      L.vus = a; L.ombres = a + b; this.total += n; this.dessines += a; if (!change) continue; const D = m.instanceMatrix.array as Float32Array, C = L.teintes && m.instanceColor ? (m.instanceColor.array as Float32Array) : null, w = [n - 0, a, 0]; w[0] = a + b; // places : vus, puis ombres, puis le reste
      for (let i = 0; i < n; i++) { const t = w[E[i] === 2 ? 2 : E[i] === 1 ? 1 : 0]++; D.set(L.base.subarray(i * 16, i * 16 + 16), t * 16); if (C) C.set(L.teintes!.subarray(i * 3, i * 3 + 3), t * 3); } m.instanceMatrix.needsUpdate = true; if (C) m.instanceColor!.needsUpdate = true;
    }
    // Personnages et animaux : une boule autour du bassin, que Three.js sait trier pour l'image et pour les ombres
    for (const { m, os } of this.gens) { if (!m.visible) continue; const s = (m.boundingSphere ??= new THREE.Sphere()), e = os.matrixWorld.elements, k = m.matrixWorld.getMaxScaleOnAxis(); s.center.set(e[12], e[13], e[14]).applyMatrix4(M.copy(m.matrixWorld).invert()); if (!m.userData.rayon) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); m.userData.rayon = Math.max(1.55, m.geometry.boundingSphere!.radius * k * 1.4); } s.radius = m.userData.rayon / (k || 1); m.frustumCulled = true; }
  }
}
