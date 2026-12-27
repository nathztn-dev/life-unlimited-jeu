// Valises, bacs, carrousel, chariots, portique et navette : le matériel de l'aéroport, en formes simples.
import * as THREE from 'three';
import { arrondi, bloc, colle, type Kit } from './kit';

const PI = Math.PI, V = THREE.Vector3;
const rond = (r: number, h: number, x: number, y: number, z: number, axe: 'x' | 'y' | 'z' = 'z', n = 12) => { const g = new THREE.CylinderGeometry(r, r, h, n); if (axe === 'z') g.rotateX(PI / 2); if (axe === 'x') g.rotateZ(PI / 2); g.translate(x, y, z); return g; };

/** Coque et accessoires d'une valise à roulettes debout (0,40 × 0,64 × 0,25). La poignée sort si tiree. */
function formes() {
  const c = new THREE.ExtrudeGeometry(arrondi(0.36, 0.54, 0.07), { depth: 0.17, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.025, bevelSegments: 2, curveSegments: 3 }); c.translate(0, 0.345, -0.085); const nerv: THREE.BufferGeometry[] = []; for (let i = -3; i <= 3; i++) nerv.push(bloc(0.018, 0.46, 0.25, i * 0.047, 0.345, 0));
  const roues: THREE.BufferGeometry[] = []; for (const x of [-0.15, 0.15]) for (const z of [-0.09, 0.09]) { roues.push(rond(0.026, 0.022, x, 0.026, z, 'x', 10)); roues.push(bloc(0.05, 0.03, 0.05, x, 0.06, z)); } roues.push(bloc(0.14, 0.022, 0.03, 0, 0.635, 0)); roues.push(bloc(0.008, 0.5, 0.245, 0.206, 0.345, 0), bloc(0.008, 0.5, 0.245, -0.206, 0.345, 0));
  return { coque: colle([c, ...nerv]), details: colle(roues) };
}
let F: ReturnType<typeof formes> | null = null; export const formesValise = () => (F ??= formes());
/** Une valise complète ; poignee = tige télescopique sortie. */
export class Valise {
  root = new THREE.Group(); private tige = new THREE.Group(); private tag: THREE.Mesh;
  constructor(kit: Kit, couleur: string) {
    const A = kit.A, f = formesValise(), coque = new THREE.Mesh(f.coque, A.plain(couleur, 0.32, 0.05)), det = new THREE.Mesh(f.details, A.plain('#22282c', 0.55)), alu = A.plain('#c4cace', 0.25, 0.9); for (const x of [-0.07, 0.07]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.42, 8), alu); m.position.set(x, 0.84, 0.05); this.tige.add(m); } const h = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.026, 0.03), A.plain('#22282c', 0.55)); h.position.set(0, 1.05, 0.05); this.tige.add(h);
    this.tag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.004), A.plain('#ffffff', 0.7)); this.tag.position.set(0.05, 0.57, 0.135); this.tag.rotation.z = 0.2; this.root.add(coque, det, this.tige, this.tag); this.root.traverse((o) => (o.castShadow = o.receiveShadow = true)); this.tag.visible = false; this.root.visible = false;
  }
  poignee(v: boolean) { this.tige.visible = v; } etiquette(v: boolean) { this.tag.visible = v; }
  /** Point à saisir, dans le monde. */
  prise() { this.root.updateMatrixWorld(true); return this.root.localToWorld(new V(0, 1.05, 0.05)); }
}
export const COULEURS = ['#8c2f39', '#2f3e46', '#c9a227', '#3d5a80', '#6b705c', '#1b1b1e', '#b56576', '#457b9d', '#e07a5f', '#5c4d7d'];

/** Tapis à bagages ovale avec des valises qui tournent. Centre (x, z), allongé selon x. */
export class Carrousel {
  readonly L = 2.7; readonly r = 1.12; private inst: THREE.InstancedMesh[] = []; private n = 9; private t = 0; private tex: THREE.CanvasTexture; tienne: Valise | null = null; /** Position de ta valise sur le tour (en mètres), ou null. */ u: number | null = null; marche = false;
  constructor(private kit: Kit, private x: number, private z: number) {
    const A = kit.A, inox = A.plain('#b9c0c4', 0.3, 0.85, true), c = document.createElement('canvas'); c.width = 128; c.height = 64; const q = c.getContext('2d')!; q.fillStyle = '#25292c'; q.fillRect(0, 0, 128, 64); q.strokeStyle = '#3c4348'; q.lineWidth = 5; for (const o of [0, 64]) { q.beginPath(); q.moveTo(o + 4, 0); q.quadraticCurveTo(o + 40, 32, o + 4, 64); q.stroke(); } this.tex = new THREE.CanvasTexture(c); this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.tex.colorSpace = THREE.SRGBColorSpace; const tapis = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.8 }); A.insideMats.add(tapis);
    const N = 60, bande = (a: number, b: number, ya: number, yb: number, mat: THREE.Material, su = 1) => { const P: number[] = [], U: number[] = [], I: number[] = []; for (let i = 0; i <= N; i++) { const s = (i / N) * this.tour; for (const [d, y] of [[a, ya], [b, yb]]) { const p = this.pt(s, d); P.push(p.x, y, p.z); } U.push(s * su, 0, s * su, 1); } for (let i = 0; i < N; i++) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = kit.mesh(g, mat, x, 0, z); m.castShadow = false; return m; };
    const ds = A.plain('#b9c0c4', 0.3, 0.85, true, { side: THREE.DoubleSide }); (tapis as THREE.MeshStandardMaterial).side = THREE.DoubleSide; bande(-0.42, 0.42, 0.36, 0.36, tapis, 2.2); bande(0.42, 0.5, 0.36, 0.4, ds); bande(0.5, 0.52, 0.4, 0, ds); bande(-0.42, -0.48, 0.36, 0.42, ds); bande(-0.48, -0.5, 0.42, 0, ds); kit.box(inox, x, 0.42, z, this.L * 2 + 0.7, 0.05, (this.r - 0.48) * 2, { shadow: true }); kit.box(A.plain('#dfe3e5', 0.5, 0, true), x, 0.95, z, 1.5, 1.1, 0.9); kit.box(A.plain('#1a1d1f', 0.8, 0, true), x - 0.76, 0.75, z, 0.02, 0.6, 0.7, { shadow: false });
    kit.solide(x, 0.3, z, this.L * 2, 0.6, (this.r + 0.5) * 2); for (const s of [-1, 1]) kit.solide(x + s * (this.L + 0.55), 0.3, z, 1.15, 0.6, 2.1);
    const f = formesValise(); for (const g of [f.coque, f.details]) { const m = new THREE.InstancedMesh(g, g === f.coque ? new THREE.MeshStandardMaterial({ roughness: 0.4 }) : A.plain('#22282c', 0.55), this.n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; kit.group.add(m); this.inst.push(m); if (g === f.coque) { A.insideMats.add(m.material as THREE.MeshStandardMaterial); for (let i = 0; i < this.n; i++) m.setColorAt(i, new THREE.Color(COULEURS[i])); } } this.update(0);
  }
  get tour() { return 4 * this.L + 2 * PI * this.r; }
  /** Point du tour (local), d = écart vers l'extérieur. */
  private pt(s: number, d = 0) { const { L, r } = this, T = this.tour; s = ((s % T) + T) % T; const R = r + d; if (s < 2 * L) return { x: -L + s, z: R, a: 0 }; s -= 2 * L; if (s < PI * r) { const a = s / r; return { x: L + Math.sin(a) * R, z: Math.cos(a) * R, a }; } s -= PI * r; if (s < 2 * L) return { x: L - s, z: -R, a: PI }; s -= 2 * L; const a = PI + s / r; return { x: -L + Math.sin(a) * R, z: Math.cos(a) * R, a }; }
  private pose(s: number, i: number) { const p = this.pt(s), k = this.kit; return new THREE.Matrix4().compose(k.at(this.x + p.x, 0.5, this.z + p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2, p.a + (i % 3) * 0.5 - 0.4, 0, 'YXZ')), new V(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -0.33, 0)); }
  /** Où est ta valise. */ ou = new V(0, -50, 0);
  /** Fait sortir ta valise du tapis central. */
  livre(v: Valise) { this.tienne = v; this.u = 0; v.poignee(false); v.root.visible = true; this.marche = true; }
  prend() { this.u = null; this.ou.y = -50; const v = this.tienne; this.tienne = null; return v; }
  update(dt: number) {
    if (this.marche) { this.t += dt * 0.42; this.tex.offset.x = -this.t * 2.2; } const pas = this.tour / (this.n + 1); for (let i = 0; i < this.n; i++) { const m = this.pose(this.t + (i + 1) * pas, i); for (const k of this.inst) k.setMatrixAt(i, m); } for (const k of this.inst) k.instanceMatrix.needsUpdate = true;
    if (this.tienne && this.u !== null) { this.u += this.marche ? dt * 0.42 : 0; const m = this.pose(this.t, 1), r = this.tienne.root; m.decompose(r.position, r.quaternion, r.scale); const p = this.pt(this.t); this.ou.copy(this.kit.at(this.x + p.x, 0.6, this.z + p.z)); }
  }
}

/** Bac gris de la sécurité, avec téléphone, clés et portefeuille quand il est plein. */
export function bac(kit: Kit) { const A = kit.A, g = new THREE.Group(), gris = A.plain('#8d979d', 0.6, 0, true), add = (m: THREE.Material, a: number, b: number, c: number, x: number, y: number, z: number, to: THREE.Object3D = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; }; add(gris, 0.42, 0.015, 0.56, 0, 0.01, 0); for (const s of [-1, 1]) { add(gris, 0.015, 0.11, 0.56, s * 0.21, 0.06, 0); add(gris, 0.42, 0.11, 0.015, 0, 0.06, s * 0.28); } const plein = new THREE.Group(); add(A.plain('#111417', 0.2, 0.3, true), 0.075, 0.01, 0.155, -0.08, 0.025, -0.1, plein).rotation.y = 0.3; add(A.plain('#6b4a33', 0.7, 0, true), 0.1, 0.022, 0.09, 0.07, 0.03, -0.05, plein).rotation.y = -0.2; add(A.plain('#c9a227', 0.3, 0.9, true), 0.03, 0.006, 0.06, 0.03, 0.022, 0.13, plein); add(A.plain('#c0c6c9', 0.3, 0.9, true), 0.02, 0.006, 0.07, 0.06, 0.022, 0.14, plein).rotation.y = 0.7; g.add(plein); return { root: g, plein }; }

/** Portique de sécurité ; passage dans le sens z. */
export function portique(kit: Kit, x: number, z: number) {
  const A = kit.A, gris = A.plain('#d5dadd', 0.45, 0, true), noir = A.plain('#2a3034', 0.5, 0, true), led = new THREE.MeshStandardMaterial({ color: '#0d1a12', emissive: '#2dff7a', emissiveIntensity: 0.4 }); for (const s of [-1, 1]) { kit.box(gris, x + s * 0.5, 1.08, z, 0.12, 2.16, 0.62); kit.box(noir, x + s * 0.5, 0.05, z, 0.16, 0.1, 0.7); kit.box(led, x + s * 0.5, 1.2, z + 0.315, 0.03, 1.7, 0.01, { shadow: false }); kit.box(led, x + s * 0.5, 1.2, z - 0.315, 0.03, 1.7, 0.01, { shadow: false }); kit.solide(x + s * 0.5, 1.1, z, 0.12, 2.2, 0.62); } kit.box(gris, x, 2.24, z, 1.12, 0.2, 0.62); kit.box(noir, x, 2.24, z + 0.312, 0.5, 0.1, 0.01, { shadow: false }); kit.box(led, x, 2.24, z + 0.318, 0.42, 0.03, 0.005, { shadow: false }); return led;
}

/** Navette : petit bus électrique. Avant vers -x, porte du côté -z. */
export function navette(kit: Kit, x: number, z: number, couleur: string, texte: string) {
  const A = kit.A, G = new THREE.Group(), peint = A.plain(couleur, 0.3, 0.1), blanc = A.plain('#f1f3f4', 0.32), noir = new THREE.MeshStandardMaterial({ color: '#10171b', roughness: 0.07, metalness: 0.3 }), caout = A.plain('#17181a', 0.85), add = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  const prof = (h0: number, h1: number, e: number) => { const s = new THREE.Shape(); s.moveTo(-3.3 + e, h0); s.lineTo(3.25 - e, h0); s.lineTo(3.25 - e, h1 - 0.25); s.quadraticCurveTo(3.25 - e, h1, 3 - e, h1); s.lineTo(-2.55 + e, h1); s.quadraticCurveTo(-2.95 + e, h1, -3.05 + e, h1 - 0.35); s.lineTo(-3.38 + e, 1.35); s.quadraticCurveTo(-3.46 + e, 1.1, -3.42 + e, 0.8); s.closePath(); return s; };
  const caisse = new THREE.ExtrudeGeometry(prof(0.36, 2.72, 0), { depth: 1.9, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.05, bevelSegments: 3, curveSegments: 6 }); caisse.translate(0, 0, -0.95); add(caisse, blanc); for (const s of [-1, 1]) { const v = add(new THREE.ShapeGeometry(arrondi(5.5, 0.95, 0.14), 4), noir); v.position.set(0.1, 1.85, s * 1.036); if (s < 0) v.rotation.y = PI; const l = add(new THREE.PlaneGeometry(6.5, 0.34), peint); l.position.set(0, 0.88, s * 1.037); if (s < 0) l.rotation.y = PI; } const pb = add(new THREE.PlaneGeometry(1.75, 0.98), noir); pb.position.set(-3.29, 1.86, 0); pb.rotation.set(0, -PI / 2, 0); pb.rotateX(-0.31); const ar = add(new THREE.PlaneGeometry(1.5, 0.8), noir); ar.position.set(3.31, 1.85, 0); ar.rotation.y = PI / 2;
  for (const X of [-2.15, 2.1]) for (const s of [-1, 1]) { add(rond(0.38, 0.24, X, 0.38, s * 0.93, 'z', 22), caout); add(rond(0.21, 0.26, X, 0.38, s * 0.93, 'z', 14), A.plain('#c4cace', 0.3, 0.8)); } for (const s of [-1, 1]) { const p = add(new THREE.CapsuleGeometry(0.09, 0.2, 4, 10), A.plain('#f5f7f8', 0.1, 0, false, { emissive: '#fff6e0', emissiveIntensity: 0.6 })); p.position.set(-3.44, 0.95, s * 0.68); p.rotation.x = PI / 2; const r = add(new THREE.BoxGeometry(0.03, 0.3, 0.12), A.plain('#a5201b', 0.25, 0, false, { emissive: '#ff2a1a', emissiveIntensity: 0.3 })); r.position.set(3.31, 1.05, s * 0.82); }
  for (const X of [-1.66, -1.06]) add(bloc(0.03, 1.95, 0.02, X, 1.42, -1.045), A.plain('#c4cace', 0.35, 0.7)); G.position.copy(kit.at(x, 0, z)); kit.group.add(G); for (const s of [-1, 1]) { const t = kit.texte(texte, x + 1.15, 0.88, z + s * 1.045, 2.6, 0.24, s > 0 ? 0 : PI, couleur, '#ffffff', false); void t; } kit.solide(x, 1.4, z, 6.7, 2.8, 2.1); return G;
}

/** Tracteur et chariots à bagages, au bord de l'avion. */
export function chariots(kit: Kit, x: number, z: number, r: number) {
  const A = kit.A, G = new THREE.Group(), jaune = A.plain('#e0b42c', 0.45), gris = A.plain('#7e878c', 0.5, 0.4), noir = A.plain('#17181a', 0.85), P: Record<string, THREE.BufferGeometry[]> = { jaune: [], gris: [], noir: [] }; P.jaune.push(bloc(2.2, 0.45, 1.2, 0, 0.6, 0), bloc(0.7, 0.4, 1.1, -0.7, 0.95, 0)); P.noir.push(bloc(0.5, 0.12, 0.9, 0.35, 0.9, 0), bloc(0.1, 0.45, 0.9, 0.62, 1.1, 0)); for (const X of [-0.7, 0.75]) for (const s of [-1, 1]) P.noir.push(rond(0.3, 0.2, X, 0.3, s * 0.55));
  for (const o of [2.9, 5.7]) { P.gris.push(bloc(2.4, 0.1, 1.4, o, 0.5, 0), bloc(0.6, 0.06, 0.06, o - 1.45, 0.45, 0)); for (const X of [-1.15, 1.15]) for (const s of [-1, 1]) { P.gris.push(bloc(0.05, 1.3, 0.05, o + X, 1.15, s * 0.65)); P.noir.push(rond(0.2, 0.14, o + X * 0.75, 0.2, s * 0.6)); } P.gris.push(bloc(2.4, 0.05, 1.4, o, 1.82, 0)); }
  for (const [k, m] of [['jaune', jaune], ['gris', gris], ['noir', noir]] as const) { const o = new THREE.Mesh(colle(P[k]), m); o.castShadow = o.receiveShadow = true; G.add(o); } const f = formesValise(), L: [THREE.Matrix4, string][] = []; for (const o of [2.9, 5.7]) for (let i = 0; i < 9; i++) L.push([new THREE.Matrix4().compose(new V(o - 0.85 + (i % 5) * 0.42, 0.55 + (i > 4 ? 0.28 : 0), (i % 2 ? 0.28 : -0.32)), new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, 0, (i % 3) * 0.1)), new V(1, 1, 1)), COULEURS[(i + o) % 10 | 0]]); const im = new THREE.InstancedMesh(f.coque, new THREE.MeshStandardMaterial({ roughness: 0.45 }), L.length); L.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color(c)); }); im.castShadow = true; G.add(im); G.position.copy(kit.at(x, 0, z)); G.rotation.y = r; kit.group.add(G); const c = Math.cos(r), s = Math.sin(r); kit.solide(x + c * 2.8, 0.9, z - s * 2.8, 8.4, 1.8, 1.5, r); return G;
}
