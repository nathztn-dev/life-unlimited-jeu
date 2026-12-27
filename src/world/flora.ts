// Végétation de l'île : vrais modèles 3D près de toi, images légères au loin. C'est ce qui permet d'en mettre des centaines.
import * as THREE from 'three';
import type { Assets } from '../core/assets';

/** Une plante : espèce, position, échelle, rotation. */
export type Plante = { k: number; x: number; y: number; z: number; s: number; r: number };
/** Espèces : modèle, case dans l'image des lointains, taille de cette image (m), distance du vrai modèle, tronc solide (m). */
export const ESPECES = [
  { nom: 'palmier_coco', w: 8.2, loin: 40, tronc: 0.2 }, { nom: 'palmier_penche', w: 8.6, loin: 46, tronc: 0.2 }, { nom: 'palmier_haut', w: 11, loin: 42, tronc: 0.18 }, { nom: 'palmier_courbe', w: 7.4, loin: 38, tronc: 0.2 },
  { nom: 'bananier', w: 2.9, loin: 19, tronc: 0.09 }, { nom: 'monstera', w: 2.127, loin: 16, tronc: 0 }, { nom: 'arbuste_ile', w: 1.7, loin: 14, tronc: 0 },
];
const NB = [12, 8, 12, 10, 12, 20, 20]; // au plus, tout près
/** Modèles et vent partagés entre l'île et l'aéroport de l'île : rien n'est chargé deux fois. */ let MODELES: Promise<THREE.Group[]> | null = null; const VENT = { value: 0 };
type Piece = { mesh: THREE.InstancedMesh; m: THREE.Matrix4 };

export class Flore {
  private pieces: Piece[][] = []; private base: THREE.Vector2[] = []; private far!: THREE.InstancedMesh; private cases!: THREE.InstancedBufferAttribute; private wind = VENT; private frustum = new THREE.Frustum(); private M = ESPECES.map(() => [] as THREE.Matrix4[]);
  private ready: THREE.Matrix4[] = []; quality = 1;
  constructor(private parent: THREE.Object3D, private assets: Assets, public list: Plante[], private origin: THREE.Vector3) {}

  async load() {
    const got = await (MODELES ??= Promise.all(ESPECES.map((e) => this.assets.glb(`models/ile/${e.nom}.glb`))).catch((x) => { MODELES = null; throw x; }));
    got.forEach((src, k) => {
      src.updateMatrixWorld(true); const v = new THREE.Vector3(), c = new THREE.Vector2(); let n = 0; const P: Piece[] = [];
      src.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); if (v.y < 0.22) { c.x += v.x; c.y += v.z; n++; } } });
      if (n) c.divideScalar(n); this.base.push(c); // pied du tronc : c'est lui qui est planté, pas le milieu du feuillage
      src.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh) return; const mat = m.material as THREE.MeshStandardMaterial; mat.roughness = Math.max(0.62, mat.roughness); mat.metalness = 0; mat.metalnessMap = null; if (mat.map) mat.map.anisotropy = 4; if (!mat.userData.flore) { mat.userData.flore = true; if (mat.alphaTest > 0) { mat.alphaTest = 0.38; mat.color.multiplyScalar(1.25); } if (k >= 4) mat.side = THREE.DoubleSide; this.sway(mat, k < 4 ? 0.05 : 0.035); }
        const im = new THREE.InstancedMesh(m.geometry, mat, NB[k]); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; this.parent.add(im); P.push({ mesh: im, m: new THREE.Matrix4().makeTranslation(-c.x, 0, -c.y).multiply(m.matrixWorld) });
      }); this.pieces.push(P);
    });
    // Lointains : une image par plante, toujours tournée vers la caméra
    const tex = await new THREE.TextureLoader().loadAsync('textures/ile_lointain.webp'); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); const p = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < p.count; i++) { const n = new THREE.Vector3(p.getX(i) * 1.5, 0.35 + p.getY(i) * 0.7, 0.45).normalize(); N.setXYZ(i, n.x, n.y, n.z); }
    const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.42, roughness: 1, color: new THREE.Color(1.15, 1.15, 1.05) }); mat.onBeforeCompile = (s) => { s.vertexShader = 'attribute vec3 aCase;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vec2 q = uv; if (aCase.z > .5) q.x = 1. - q.x; vMapUv = (q * .992 + .004 + aCase.xy) * vec2(.25, .5);'); };
    this.cases = new THREE.InstancedBufferAttribute(new Float32Array(this.list.length * 3), 3); g.setAttribute('aCase', this.cases); this.far = new THREE.InstancedMesh(g, mat, this.list.length); this.far.frustumCulled = false; this.far.receiveShadow = false; this.parent.add(this.far);
    this.ready = this.list.map((e) => new THREE.Matrix4().compose(new THREE.Vector3(e.x, e.y, e.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), e.r), new THREE.Vector3(e.s, e.s, e.s)));
  }

  /** Le vent : les palmes bougent, le pied reste en place. */
  private sway(m: THREE.MeshStandardMaterial, k: number) {
    m.onBeforeCompile = (s) => {
      s.uniforms.uWind = this.wind; if (m.alphaTest > 0 || m.side === THREE.DoubleSide) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;');
      s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition; float haut = smoothstep(1.5, 9., mvPosition.y), a = uWind*1.2 + mvPosition.x*.11 + mvPosition.z*.09, f = uWind*2.9 + dot(mvPosition.xyz, vec3(1.7,1.1,1.4));
          mvPosition.xz += vec2(sin(a) + .35*sin(a*2.3), .6*cos(a*.8)) * ${(k * 3).toFixed(3)} * haut; mvPosition.y += sin(f) * ${k.toFixed(3)} * haut;
        #endif
        mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
    }; m.customProgramCacheKey = () => 'flore' + k + (m.alphaTest > 0) + m.side;
  }

  /** Répartit les plantes entre vrais modèles et images, selon où est la caméra. */
  update(dt: number, cam: THREE.PerspectiveCamera) {
    this.wind.value += dt; const E = cam.position, cx = E.x - this.origin.x, cz = E.z - this.origin.z, S = new THREE.Sphere(), W = this.origin; this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const l of this.M) l.length = 0; let n = 0; const A = this.cases.array as Float32Array, F = this.far.instanceMatrix.array as Float32Array;
    this.list.forEach((e, i) => {
      const dx = cx - e.x, dz = cz - e.z, d = Math.hypot(dx, dz), sp = ESPECES[e.k], h = sp.w * e.s; S.center.set(e.x + W.x, e.y + h / 2, e.z + W.z); S.radius = h * 0.75; const seen = this.frustum.intersectsSphere(S);
      if (d < sp.loin * this.quality && this.M[e.k].length < NB[e.k]) { if (seen || d < 26) this.M[e.k].push(this.ready[i]); return; } if (!seen) return;
      const a = Math.atan2(dx, dz), c = Math.cos(a), s = Math.sin(a), o = n * 16; F[o] = c * h; F[o + 1] = 0; F[o + 2] = -s * h; F[o + 3] = 0; F[o + 4] = 0; F[o + 5] = h; F[o + 6] = 0; F[o + 7] = 0; F[o + 8] = s; F[o + 9] = 0; F[o + 10] = c; F[o + 11] = 0; const off = -this.base[e.k].x * e.s * (i % 2 ? -1 : 1); F[o + 12] = e.x + c * off; F[o + 13] = e.y; F[o + 14] = e.z - s * off; F[o + 15] = 1;
      A[n * 3] = e.k % 4; A[n * 3 + 1] = e.k < 4 ? 1 : 0; A[n * 3 + 2] = i % 2; n++;
    });
    this.far.count = n; this.far.instanceMatrix.needsUpdate = this.cases.needsUpdate = true; const T = new THREE.Matrix4();
    this.pieces.forEach((P, k) => { for (const { mesh, m } of P) { this.M[k].forEach((x, i) => mesh.setMatrixAt(i, T.multiplyMatrices(x, m))); mesh.count = this.M[k].length; mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; } });
  }
}
