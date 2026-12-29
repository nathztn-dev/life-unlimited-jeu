// Le tri : ce qui est trop petit ou trop loin pour se voir n'est plus dessiné, et ne fait plus d'ombre. Passe en revue toute la scène petit à petit.
import * as THREE from 'three';
import { TACTILE } from '../core/mobile';
import type { Assets } from '../core/assets';
import { Murs } from './murs';

type Fiche = { m: THREE.Mesh; /** Rayon (m). */ r: number; ombre: boolean; masque: number; dedans: boolean; anim: boolean; /** Objets répétés (fruits, arbres). */ rep: boolean; ombreOn: boolean; vuOn: boolean; /** Derrière un bâtiment. */ mur?: boolean };
const C = new THREE.Vector3(), O = new THREE.Object3D(), maj = O.updateMatrixWorld;
/** Un groupe caché ne recalcule plus ses positions : il se met à jour d'un coup quand il réapparaît. */
export function paresseux(o: THREE.Object3D) { let tard = false; o.updateMatrixWorld = function (force?: boolean) { if (!this.visible) { tard = true; return; } const f = force || tard; tard = false; maj.call(this, f); }; }

/** Taille à l'écran sous laquelle un objet n'est plus dessiné. */ const PETIT = TACTILE ? 0.0048 : 0.0034;
export class Tri {
  private murs = new Murs(); private caches = new Set<Fiche>(); private K = new THREE.Vector3();
  /** Centre d'un objet simple. */
  private centre(f: Fiche) { const e = f.m.matrixWorld.elements, c = f.m.geometry.boundingSphere!.center; return this.K.set(e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12], e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13], e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14]); }
  get etat() { return { suivis: this.L.length, derriere: this.caches.size }; }
  private L: Fiche[] = []; private connus = new WeakMap<THREE.Object3D, Fiche>(); private i = 0; private age = 99; private frustum = new THREE.Frustum(); private M = new THREE.Matrix4(); private boule = new THREE.Sphere(new THREE.Vector3(), 2.6);
  /** Qualité haute : les petites choses et les ombres se voient de plus loin. */ fin = false;
  constructor(private scene: THREE.Scene, private assets: Assets, /** Groupes à ne pas toucher (île, aéroport). */ private sauf: () => THREE.Object3D[]) {}
  /** Fait la liste de ce qu'il y a dans la scène. */
  private recense() {
    this.age = 0; const L: Fiche[] = [], va = (o: THREE.Object3D) => {
      if (o.userData.libre) return; const m = o as THREE.Mesh; if (m.isMesh && !Array.isArray(m.material)) {
        let f = this.connus.get(m); if (!f) { const anim = !!(m as THREE.SkinnedMesh).isSkinnedMesh, im = m as THREE.InstancedMesh, rep = !!im.isInstancedMesh; if (rep && !im.boundingSphere) im.computeBoundingSphere(); if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); m.getWorldScale(C); if (rep) { im.getMatrixAt(0, this.M); C.multiplyScalar(this.M.getMaxScaleOnAxis()); } f = { m, r: anim ? 1 : (m.geometry.boundingSphere?.radius ?? 1) * Math.max(C.x, C.y, C.z), ombre: m.castShadow, masque: m.layers.mask, dedans: this.assets.insideMats.has(m.material as THREE.MeshStandardMaterial), anim, rep, ombreOn: true, vuOn: true }; this.connus.set(m, f); }
        if (f.r < 6 || f.anim) L.push(f);
      } for (const c of o.children) va(c);
    }; const sauf = new Set(this.sauf()); for (const c of this.scene.children) if (!sauf.has(c)) va(c); this.L = L;
  }
  /** dehors : le joueur n'est dans aucun bâtiment. */
  update(dt: number, cam: THREE.PerspectiveCamera, dehors: boolean) {
    if ((this.age += dt) > 9) this.recense(); const L = this.L, n = L.length; if (!n) return; const zoom = Math.tan((cam.fov * Math.PI) / 360) / 0.6, P = cam.position; this.frustum.setFromProjectionMatrix(this.M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.murs.regarde(P);
    // Ce qui était caché est revérifié à chaque image : il revient dès qu'il dépasse du mur
    for (const f of this.caches) if (!this.murs.cache(this.centre(f), f.r)) { f.mur = false; this.caches.delete(f); if (f.vuOn) f.m.layers.mask = f.masque; }
    for (let k = Math.min(n, Math.ceil(n / 14)); k > 0; k--) { this.i = (this.i + 1) % n; const f = L[this.i], m = f.m, e = m.matrixWorld.elements; if (f.anim) continue; const bs = f.rep ? (m as THREE.InstancedMesh).boundingSphere! : m.geometry.boundingSphere!, c = bs.center; C.set(e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12], e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13], e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14]); const d = C.distanceTo(P) - (f.rep ? bs.radius : 0);
      if (f.ombre) { const max = (TACTILE && !this.fin ? 0.55 : TACTILE ? 0.9 : 1) * (f.dedans && dehors ? (f.r > 1.2 ? 32 : 0) : !dehors && f.r < 0.15 ? 0 : !dehors && f.dedans ? 3 + f.r * 16  : 4 + f.r * 30), o = d < (f.ombreOn ? max * 1.08 : max); if (o !== f.ombreOn) { f.ombreOn = o; m.castShadow = o; } }
      const v = d < (f.r / ((this.fin ? PETIT * 0.7 : PETIT) * (f.dedans && dehors ? 3.2 : 1) * zoom)) * (f.vuOn ? 1.08 : 1); if (v !== f.vuOn) { f.vuOn = v; m.layers.mask = v && !f.mur ? f.masque : 0; }
      if (v && !f.mur && !f.rep && m.frustumCulled && dehors && d > 14 && (!m.castShadow || d > 44) && this.murs.cache(C, f.r)) { f.mur = true; this.caches.add(f); m.layers.mask = 0; } }
    // Personnages : jamais trop loin. Ceux qui sont dans ton dos ne gardent que leur ombre (voir regard.ts)
    for (const f of L) if (f.anim) { const m = f.m, e = m.matrixWorld.elements; this.boule.center.set(e[12], e[13] + 0.9, e[14]); const d = this.boule.center.distanceTo(P), v = d < 130 && !(d > 16 && this.murs.cache(this.boule.center, 1.3)), o = d < (this.frustum.intersectsSphere(this.boule) ? 30 : 14); if (v !== f.vuOn) { f.vuOn = v; m.layers.mask = v ? f.masque : 0; } if (f.ombre && o !== f.ombreOn) { f.ombreOn = o; m.castShadow = o; } }
  }
}
