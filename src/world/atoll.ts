// L'aéroport de l'île, vu d'avion et du sol : une longue bande de sable avec sa piste, le lagon, et l'île des vacances en face.
import * as THREE from 'three';
import type { Game } from '../game';
import { matiereMer } from './altitude';
import { Flore, type Plante } from './flora';
import { AERO, bloc, colle, Kit } from './kit';
import { pistes, PISTE } from './paysage';
import { bruit, rivage, sol, ZONE } from './relief';

const PI = Math.PI, V = THREE.Vector3, sm = THREE.MathUtils.smoothstep;
/** Niveau de l'eau autour de l'aéroport, place de l'île des vacances (repère de l'aéroport). */
export const EAU = -1.4, HOTEL = { x: 330, z: 420 };
const hasard = (s: number) => () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646;

/** Distance au bord de la bande de sable : positive sur la terre. Le quai (x de -75 à 20) est tiré droit. */
export function bord(x: number, z: number) {
  const r = 90, qx = Math.abs(x - 540) - (800 - r), qz = Math.abs(z + 62) - (122 - r), d = r - Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - Math.min(Math.max(qx, qz), 0), k = Math.max(sm(Math.abs(x + 27), 60, 190), z < -62 ? 1 : 0);
  return d + ((bruit(x * 0.007 + 5, z * 0.007 + 2) - 0.5) * 40 + (bruit(x * 0.031, z * 0.031 + 8) - 0.5) * 12) * k;
}
/** Hauteur du sable de l'aéroport. */
const hauteur = (d: number) => (d > 0 ? EAU + 1.26 * sm(d, 0, 15) : EAU - 0.09 * -d);
/** Profondeur de l'eau : lagon clair au sud, récif puis grand large au nord. */
function profondeur(x: number, z: number) {
  const d = -bord(x, z), i = -rivage(x - HOTEL.x, z - HOTEL.z), lagon = sm(z, -60, 40) * (1 - sm(Math.hypot((x - 420) / 1.7, z - 330), 420, 640)), pente = (e: number) => 0.35 * (1 - Math.exp(-Math.max(0, e) / 5)) + 0.022 * Math.max(0, e), plat = 0.9 + 1.7 * bruit(x * 0.008, z * 0.008 + 3) + 0.8 * (bruit(x * 0.03 + 9, z * 0.03) - 0.5); let f = pente(d) + 24 * sm(d, 60, 190);
  f = THREE.MathUtils.lerp(f, Math.min(pente(d) * 1.5, plat), lagon); return Math.min(f, i < 110 ? Math.min(pente(i) + 9 * sm(i, 25, 110), Math.max(f, 1.2)) : f);
}

export class Atoll {
  group = new THREE.Group(); private k: Kit; private balises!: THREE.PointsMaterial; private mer!: ReturnType<typeof matiereMer>; private flore!: Flore; private manche!: THREE.Object3D;
  constructor(private g: Game) { this.k = new Kit(g, this.group, { ...AERO, y: 0 }, 'atoll'); this.group.visible = false; }
  async build() { this.k.dans(() => this.fait()); await this.flore.load(); }
  private grille(x0: number, x1: number, z0: number, z1: number, pas: number, f: (x: number, z: number) => { y: number; c?: THREE.Color; fond?: number } | null, mat: THREE.Material, ox = 0, oz = 0) {
    const nx = Math.round((x1 - x0) / pas), nz = Math.round((z1 - z0) / pas), P: number[] = [], C: number[] = [], F: number[] = [], I: number[] = [], id = new Int32Array((nx + 1) * (nz + 1)).fill(-1); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * pas, z = z0 + j * pas, r = f(x, z); if (!r) continue; id[j * (nx + 1) + i] = P.length / 3; P.push(x + ox, r.y, z + oz); if (r.c) C.push(r.c.r, r.c.g, r.c.b); if (r.fond !== undefined) F.push(r.fond); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = id[j * (nx + 1) + i], b = id[j * (nx + 1) + i + 1], c = id[(j + 1) * (nx + 1) + i + 1], d = id[(j + 1) * (nx + 1) + i]; if (a >= 0 && d >= 0 && c >= 0) I.push(a, d, c); if (a >= 0 && c >= 0 && b >= 0) I.push(a, c, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (C.length) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); if (F.length) g.setAttribute('aFond', new THREE.Float32BufferAttribute(F, 1)); const uv = new Float32Array((P.length / 3) * 2); for (let i = 0; i < P.length / 3; i++) { uv[i * 2] = P[i * 3] / 5; uv[i * 2 + 1] = -P[i * 3 + 2] / 5; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals(); const m = this.k.mesh(g, mat, 0, 0, 0); m.castShadow = false; return m;
  }
  private fait() {
    const k = this.k, A = this.g.assets, r = hasard(77), sable = new THREE.Color('#d8c7a0'), mouille = new THREE.Color('#a8956c'), herbe = new THREE.Color('#7e9150'), herbe2 = new THREE.Color('#a3a565'), terre = A.mat('dense_sand', { size: 1, rough: 1 }).clone(); terre.vertexColors = true; terre.color.setRGB(1.9, 2.2, 2.75);
    // Bande de sable et herbe rase
    this.grille(-330, 1410, -240, 110, 10, (x, z) => { const d = bord(x, z); if (d < -26) return null; const v = sm(d, 20, 44) * sm(bruit(x * 0.02, z * 0.02) + bruit(x * 0.11, z * 0.11) * 0.5, 0.35, 0.75), c = sable.clone().lerp(mouille, 1 - sm(d, 0, 5)).lerp(herbe.clone().lerp(herbe2, bruit(x * 0.05, z * 0.05 + 4)), v); return { y: hauteur(d), c }; }, terre);
    // L'île des vacances, à sa vraie forme, en plus simple
    this.grille(ZONE.x0, ZONE.x1, ZONE.z0, ZONE.z1, 3.5, (x, z) => { const d = rivage(x, z); if (d < -14) return null; const v = sm(d, 22, 34) * 0.9, c = sable.clone().lerp(mouille, 1 - sm(d, 0, 4)).lerp(herbe, v); return { y: EAU + sol(x, z, d), c }; }, terre, HOTEL.x, HOTEL.z);
    { const M: THREE.BufferGeometry[] = [], T: THREE.BufferGeometry[] = [], h = (x: number, z: number) => EAU + sol(x, z); M.push(bloc(26, 5.4, 8, HOTEL.x - 14, h(-14, -16) + 2.8, HOTEL.z - 16), bloc(2.2, 0.5, 34, HOTEL.x + 26, EAU + 0.9, HOTEL.z + 66)); const toit = (x: number, z: number, w: number, d: number, y: number) => { const c = new THREE.CylinderGeometry(0.01, 0.72, 1, 4, 1); c.rotateY(PI / 4); c.scale(w, 3.4, d); c.translate(HOTEL.x + x, y, HOTEL.z + z); T.push(c); }; toit(-14, -16, 30, 11, h(-14, -16) + 7); toit(-34, 14, 9, 8, h(-34, 14) + 4.4); k.mesh(colle(M), A.plain('#efe6d3', 0.9), 0, 0, 0); k.mesh(colle(T), A.plain('#a98a58', 1), 0, 0, 0); }
    // Bancs de sable
    for (const [X, Z, R] of [[-90, 330, 34], [560, 620, 26], [820, 260, 40], [-330, 520, 24], [1080, 480, 30]]) this.grille(-R * 1.8, R * 1.8, -R * 1.8, R * 1.8, 5, (x, z) => { const d = R * (0.75 + 0.5 * bruit(x * 0.03 + X, z * 0.03 + Z)) - Math.hypot(x * 0.7, z * 1.15); return d < -8 ? null : { y: EAU + (d > 0 ? 0.7 * (1 - Math.exp(-d / 9)) : d * 0.06), c: sable.clone().lerp(mouille, 1 - sm(d, 0, 4)) }; }, terre, X, Z);
    // Eau : maille serrée près des terres, puis le grand large
    this.mer = matiereMer(this.g); const eau = this.grille(-900, 2020, -820, 1300, 20, (x, z) => (bord(x, z) > 24 ? null : { y: EAU, fond: profondeur(x, z) }), this.mer.m); eau.receiveShadow = false; const L: THREE.BufferGeometry[] = []; for (const [a, b, c, d] of [[-9000, -9000, 11000, -820], [-9000, 1300, 11000, 9000], [-9000, -820, -900, 1300], [2020, -820, 11000, 1300]]) { const p = new THREE.PlaneGeometry(c - a, d - b); p.rotateX(-PI / 2); p.translate((a + c) / 2, EAU, (b + d) / 2); L.push(p); } const gl = colle(L), n = gl.attributes.position.count, F = new Float32Array(n); for (let i = 0; i < n; i++) F[i] = profondeur(THREE.MathUtils.clamp(gl.attributes.position.getX(i), -900, 2020), THREE.MathUtils.clamp(gl.attributes.position.getZ(i), -820, 1300)); gl.setAttribute('aFond', new THREE.BufferAttribute(F, 1)); k.mesh(gl, this.mer.m, 0, 0, 0).castShadow = false;
    this.balises = pistes(k, r, -19.7); this.manche = new THREE.Group(); { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, 3.4, 14, 1, true), A.plain('#e2602b', 0.9, 0, false, { side: THREE.DoubleSide })); m.rotation.z = PI / 2 + 0.25; m.position.set(1.75, -0.4, 0); this.manche.add(m); this.manche.position.copy(k.at(-34, 6.8, -46)); this.group.add(this.manche); k.mesh(new THREE.CylinderGeometry(0.07, 0.09, 7, 10), A.plain('#e8e8e4', 0.5), -34, 3.5, -46); }
    // Petite tour de contrôle
    { const blanc = A.plain('#ece7da', 0.85), verre = new THREE.MeshStandardMaterial({ color: '#16242c', roughness: 0.05, metalness: 0.4 }); k.box(blanc, 70, 4.5, 30, 5, 9.2, 5); k.mesh(new THREE.CylinderGeometry(4, 3.4, 2.6, 8), verre, 70, 10.3, 30); k.mesh(new THREE.CylinderGeometry(0.3, 5, 1.9, 8), A.plain('#a98a58', 1), 70, 12.5, 30); }
    // Palmiers
    const P: Plante[] = [], met = (x: number, z: number, y: number) => P.push({ k: (r() * 4) | 0, x: AERO.x + x, y: y - 0.06, z, s: 0.82 + r() * 0.35, r: r() * 6.3 }); for (let i = 0; i < 900 && P.length < 78; i++) { const x = -250 + r() * 760, z = 24 + r() * 60, d = bord(x, z); if (d > 6 && !(x > -72 && x < 26) && !(x > 58 && x < 82) && !P.some((p) => Math.hypot(p.x - AERO.x - x, p.z - z) < 7)) met(x, z, hauteur(d)); } for (const [x, z] of [[-63, 28.5], [-62, 41], [-14.5, 29.5], [-13, 42.5], [-64, 12.5], [-34, 33.6], [-50.5, 40.5]]) met(x, z, hauteur(bord(x, z)));
    for (let i = 0; i < 900 && P.length < 150; i++) { const x = -70 + r() * 140, z = -52 + r() * 104, d = rivage(x, z); if (d > 24 && Math.hypot(x + 14, (z + 14) * 1.3) > 20 && !P.some((p) => Math.hypot(p.x - AERO.x - HOTEL.x - x, p.z - HOTEL.z - z) < 6.5)) met(HOTEL.x + x, HOTEL.z + z, EAU + sol(x, z, d)); }
    this.flore = new Flore(this.group, A, P, new V(0, 0, 0)); void PISTE;
  }
  private faux = new THREE.PerspectiveCamera(); private inv = new THREE.Matrix4();
  update(dt: number, nuit: number, face: THREE.Quaternion, cam: THREE.PerspectiveCamera) {
    const t = performance.now() / 1000; this.manche.rotation.y = 0.5 + Math.sin(t * 0.4) * 0.25; this.balises.opacity = nuit; this.mer.maj(dt, face, 0.00017);
    // Les palmiers se tournent vers la caméra, même quand le paysage défile : on la remet dans le repère du paysage.
    const F = this.faux; this.inv.copy(this.group.matrixWorld).invert(); F.position.copy(cam.position).applyMatrix4(this.inv); F.projectionMatrix.copy(cam.projectionMatrix); F.matrixWorldInverse.multiplyMatrices(cam.matrixWorldInverse, this.group.matrixWorld); this.flore.update(dt, F);
  }
}
