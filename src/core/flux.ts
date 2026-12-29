// Images à la demande (téléphone) : chaque image de matière garde une miniature. La version nette se charge quand on s'en approche ou qu'on la regarde, puis se vide.
// Avant, tout ce qu'on avait croisé restait en mémoire, et Safari finissait par recharger la page.
import * as THREE from 'three';
import { petiteImage, type Points } from './mobile';

type Genre = 'couleur' | 'relief';
type Fiche = { s: THREE.Source<Points | null>; blob: Blob; genre: Genre; mini: Points; /** Taille de l'image d'origine. */ max: number; /** Taille nette en mémoire (0 : miniature). */ n: number; textures: Set<THREE.Texture>; vu: number; veut: number; d: number; charge: boolean; o: number };
type Props = { __webglTexture?: WebGLTexture };
const fiches = new WeakMap<object, Fiche>(), toutes = new Set<Fiche>(), nettes = new WeakSet<WebGLTexture>(); let gl: THREE.WebGLRenderer | null = null;
const MINI: Record<Genre, number> = { couleur: 64, relief: 16 }, PAS = [64, 128, 256, 512, 1024, 2048];
const cle = (t: THREE.Texture) => t.source as unknown as object, props = (t: THREE.Texture) => (gl as unknown as { properties: { get(o: unknown): Props } }).properties.get(t);

/** Range une image compressée : la texture montre sa miniature en attendant. */
async function range(s: THREE.Source<Points | null>, blob: Blob, genre: Genre, mini: number) {
  const url = URL.createObjectURL(blob); try { let max = 0; const p = await petiteImage(url, mini, (w, h) => (max = Math.max(w, h))); s.data = p; const f: Fiche = { s, blob, genre, mini: p, max, n: 0, textures: new Set(), vu: 0, veut: 0, d: 99, charge: false, o: 0 }; fiches.set(s, f); toutes.add(f); } finally { URL.revokeObjectURL(url); }
}
const telecharge = async (url: string) => { const r = await fetch(url); if (!r.ok && r.status) throw new Error('Image introuvable : ' + url); return r.blob(); };
/** Image d'un fichier : une seule source par fichier, partagée par toutes les matières. */
export function source(url: string, genre: Genre) { const s = new THREE.Source<Points | null>(null); return { s, p: telecharge(url).then((b) => range(s, b, genre, MINI[genre])) }; }
/** Texture d'un fichier, en remplacement du chargeur de Three.js. */
export async function texture(url: string, genre: Genre = 'couleur') { const { s, p } = source(url, genre); await p; const t = new THREE.Texture(); t.source = s as never; t.needsUpdate = true; return t; }
/** Chargeur donné au lecteur de modèles 3D : garde l'image compressée du modèle. */
export const chargeur = { load(url: string, ok: (t: THREE.Texture) => void, _: unknown, non: (e: unknown) => void) { const s = new THREE.Source<Points | null>(null); telecharge(url).then((b) => range(s, b, 'couleur', 128)).then(() => { const t = new THREE.Texture(); t.source = s as never; t.needsUpdate = true; ok(t); }, non); } };
/** Dit à quoi sert l'image d'un modèle : les reliefs ont droit à moins de place que les couleurs. */
export function genre(t: THREE.Texture, g: Genre) { const f = fiches.get(cle(t)); if (!f || f.genre === g) return; f.genre = g; const a = f.mini, N = MINI[g], k = Math.min(1, N / Math.max(a.width, a.height)); if (k === 1) return; const w = Math.max(1, Math.round(a.width * k)), h = Math.max(1, Math.round(a.height * k)), d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (Math.floor(((y + 0.5) * a.height) / h) * a.width + Math.floor(((x + 0.5) * a.width) / w)) * 4; for (let c = 0; c < 4; c++) d[(y * w + x) * 4 + c] = a.data[i + c]; } f.mini = f.s.data = { data: d, width: w, height: h }; }
/** L'image entière, pour lire ses couleurs (pas la miniature). */
export async function entiere(t: THREE.Texture, max: number): Promise<{ image: unknown }> { const f = fiches.get(cle(t)); if (!f) return t; const url = URL.createObjectURL(f.blob); try { return { image: await petiteImage(url, max) }; } finally { URL.revokeObjectURL(url); } }

export class Flux {
  /** Place permise sur la carte graphique (octets), et finesse la plus grande. */ private budget = 170e6; private tailles: Record<Genre, number> = { couleur: 1024, relief: 512 };
  /** Plus grand que 1 : la scène entière ne tient pas, on affine un peu moins. */ serre = 1; total = 0; private t = 0; private i = 0; private enCours = 0; private prets: { f: Fiche; p: Points; n: number }[] = []; private autour = 0;
  private M = new WeakMap<THREE.Material, { t: number; L: [THREE.Texture, number][]; A: THREE.Texture[] }>(); /** Panneaux, écrans et dessins faits par le jeu : gardés sur la carte graphique seulement quand on les voit. */ private dessins = new Map<THREE.Texture, number>(); private C = new THREE.Vector3(); private B = new THREE.Box3(); private inv = new THREE.Matrix4(); private formes = new Map<THREE.BufferGeometry, number>();
  constructor(private view: { gl: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera }) { gl = view.gl; view.gl.domElement.addEventListener('webglcontextrestored', () => { this.total = 0; for (const f of toutes) { f.n = 0; f.o = 0; } }); }
  /** Moins de 1 si le jeu a planté il y a peu. */ prudence = 1;
  qualite(q: 'basse' | 'moyenne' | 'haute') { this.budget = { basse: 140e6, moyenne: 180e6, haute: 240e6 }[q] * this.prudence; this.tailles = { basse: { couleur: 1024, relief: 512 }, moyenne: { couleur: 1024, relief: 512 }, haute: { couleur: 2048, relief: 1024 } }[q]; this.serre = 1; }
  /** Images encore attendues près de toi. */ get attente() { let n = this.enCours + this.prets.length; for (const f of toutes) if (!f.charge && f.veut > f.n && this.t - f.vu < 1 && f.d < 14) n++; return n; }
  get etat() { let nettes = 0; for (const f of toutes) if (f.n) nettes++; return { images: toutes.size, nettes, mo: Math.round(this.total / 1e6), serre: +this.serre.toFixed(2), attente: this.attente, formes: this.formes.size, dessins: this.dessins.size }; }

  /** Images d'une matière, avec la largeur (m) couverte par une image répétée (0 : image posée une fois sur l'objet). */
  private images(m: THREE.Material) {
    let k = this.M.get(m); if (k && this.t - k.t < 3) { for (const t of k.A) this.dessins.set(t, this.t); return k.L; } const S = new Set<THREE.Texture>(); for (const v of Object.values(m)) if ((v as THREE.Texture)?.isTexture) S.add(v as THREE.Texture);
    const U = (gl as unknown as { properties: { get(o: unknown): { uniforms?: Record<string, { value: unknown }> } } }).properties.get(m).uniforms; if (U) for (const u in U) { const v = U[u]?.value as THREE.Texture | null; if (v?.isTexture) S.add(v); }
    const L: [THREE.Texture, number][] = [], A: THREE.Texture[] = []; for (const t of S) if (fiches.has(cle(t))) L.push([t, t.wrapS === THREE.RepeatWrapping && t.repeat.x !== 1 ? 1 / Math.abs(t.repeat.x) : 0]); else if (t.image && !t.isRenderTargetTexture && !(t as THREE.CubeTexture).isCubeTexture && !(t as THREE.VideoTexture).isVideoTexture && !(t as THREE.DepthTexture).isDepthTexture) { A.push(t); this.dessins.set(t, this.t); } this.M.set(m, { t: this.t, L, A }); return L;
  }
  /** Un objet qu'on voit, ou tout près : note la finesse utile pour ses images. */
  private vois(o: THREE.Object3D, mat: THREE.Material | THREE.Material[], P: THREE.Vector3, px: number) {
    const m = o as THREE.Mesh, G = m.geometry; if (!G) return; this.formes.set(G, this.t); if (Array.isArray(mat)) { for (const x of mat) this.vois(o, x, P, px); return; } const L = this.images(mat); if (!L.length) return;
    const peau = (m as THREE.SkinnedMesh).isSkinnedMesh, im = m as THREE.InstancedMesh, e = m.matrixWorld.elements; let d: number, r: number;
    if (peau) { d = Math.max(0.6, this.C.set(e[12], e[13] + 1, e[14]).distanceTo(P) - 0.4); r = 0.9; }
    else if (im.isInstancedMesh) { if (!im.boundingSphere) im.computeBoundingSphere(); const s = im.boundingSphere!; d = Math.max(1.2, this.C.copy(s.center).applyMatrix4(m.matrixWorld).distanceTo(P) - s.radius * m.matrixWorld.getMaxScaleOnAxis()); r = G.boundingSphere?.radius ?? 1; }
    else { if (!G.boundingBox) G.computeBoundingBox(); if (!G.boundingSphere) G.computeBoundingSphere(); const k = m.matrixWorld.getMaxScaleOnAxis(); this.B.copy(G.boundingBox!); d = Math.max(0.6, this.B.distanceToPoint(this.C.copy(P).applyMatrix4(this.inv.copy(m.matrixWorld).invert())) * k); r = G.boundingSphere!.radius * k; }
    for (const [t, tuile] of L) {
      const f = fiches.get(cle(t))!, w = ((tuile ? Math.min(tuile, r * 2) * 1.1 : r * 2.6) * px) / d / this.serre; f.textures.add(t); if (f.vu !== this.t) { f.vu = this.t; f.veut = 0; f.d = 99; } f.d = Math.min(f.d, d);
      if (w > 90) f.veut = Math.max(f.veut, Math.min(this.tailles[f.genre], f.max, PAS.find((x) => x >= w * 0.72) ?? 2048)); if (f.n && !f.charge) { const g = props(t).__webglTexture; if (g && !nettes.has(g)) { this.total -= f.o; f.n = f.o = 0; } } }
  }
  /** Lance le chargement le plus utile. */
  private lance(max: number) {
    while (this.enCours + this.prets.length < max) {
      let b: Fiche | null = null, s = 0; for (const f of toutes) if (!f.charge && f.vu > 0 && this.t - f.vu < 1.2 && f.veut > f.n) { const k = (f.n ? 1 : 6) * (f.genre === 'couleur' ? 2 : 1) * f.veut / (f.d + 1); if (k > s) { s = k; b = f; } } if (!b) return;
      const f = b, n = f.veut; f.charge = true; this.enCours++; const url = URL.createObjectURL(f.blob); petiteImage(url, n).then((p) => { this.prets.push({ f, p, n }); }, () => { f.charge = false; f.veut = 0; f.max = 0; }).finally(() => { URL.revokeObjectURL(url); this.enCours--; });
    }
  }
  /** Envoie une image à la carte graphique (ou remet la miniature), puis oublie la copie en nombres. */
  private pose(f: Fiche, p: Points | null, n: number) {
    for (const t of f.textures) t.dispose(); this.total -= f.o; f.o = f.n = 0; if (!p) return; f.s.data = p; for (const t of f.textures) t.needsUpdate = true; const vus = new Set<WebGLTexture>();
    for (const t of f.textures) { gl!.initTexture(t); const g = props(t).__webglTexture; if (g) { nettes.add(g); vus.add(g); } } f.s.data = f.mini; f.n = n; f.o = p.width * p.height * 5.33 * Math.max(1, vus.size); this.total += f.o;
  }
  /** Vide ce qu'on ne voit plus : le plus ancien d'abord. */
  private vide() {
    const L = [...toutes].filter((f) => f.n && !f.charge && this.t - f.vu > 2).sort((a, b) => a.vu - b.vu); for (const f of L) { if (this.total < this.budget * 0.92 && this.t - f.vu < 75) break; this.pose(f, null, 0); }
    // Seules les images à l'écran comptent pour choisir la finesse : le reste s'en va tout seul
    let vues = 0; for (const f of toutes) if (f.n && this.t - f.vu <= 2) vues += f.o;
    if (vues > this.budget) { this.serre = Math.min(4, this.serre * 1.12); const G = [...toutes].filter((f) => f.n > f.veut && !f.charge).sort((a, b) => b.o - a.o)[0]; if (G) { G.charge = true; const n = Math.max(MINI[G.genre], G.veut), url = URL.createObjectURL(G.blob); this.enCours++; petiteImage(url, n).then((p) => this.prets.push({ f: G, p, n }), () => (G.charge = false)).finally(() => { URL.revokeObjectURL(url); this.enCours--; }); } } else if (vues < this.budget * 0.75 && this.serre > 1) this.serre = Math.max(1, this.serre * 0.97);
    // Les formes aussi : celles qu'on n'a pas vues depuis longtemps quittent la carte graphique, et reviennent toutes seules
    for (const [g, t] of this.formes) if (this.t - t > 45) { g.dispose(); this.formes.delete(g); }
    for (const [d, t] of this.dessins) if (this.t - t > 30) { d.dispose(); this.dessins.delete(d); }
  }
  /** Après un voyage : tout ce qui n'est pas ici s'en va d'un coup. */
  purge() { for (const f of toutes) if (f.n && !f.charge && this.t - f.vu > 1.5) this.pose(f, null, 0); for (const [g, t] of this.formes) if (this.t - t > 1.5) { g.dispose(); this.formes.delete(g); } for (const [d, t] of this.dessins) if (this.t - t > 1.5) { d.dispose(); this.dessins.delete(d); } }
  /** À appeler après chaque image. vite : écran de chargement, on ne ménage pas la fluidité. */
  update(dt: number, joueur: THREE.Vector3, vite = false) {
    this.t += dt; this.i++; const cam = this.view.camera, P = cam.position, px = this.view.gl.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));
    if (vite || this.i % 9 === 0) { const R = (this.view.gl as unknown as { renderLists: { get(s: THREE.Scene, n: number): Record<'opaque' | 'transmissive' | 'transparent', { object: THREE.Object3D; material: THREE.Material }[]> } }).renderLists.get(this.view.scene, 0); for (const k of ['opaque', 'transmissive', 'transparent'] as const) for (const i of R[k]) this.vois(i.object, i.material, P, px); }
    // Tout près, même derrière toi : prêt avant que tu te retournes
    if ((this.autour -= dt) < 0 || vite) { this.autour = 1.1; const va = (o: THREE.Object3D) => { if (!o.visible) return; const m = o as THREE.Mesh; if (m.isMesh && m.material) { const G = m.geometry; if (!G.boundingSphere) G.computeBoundingSphere(); const e = m.matrixWorld.elements, s = G.boundingSphere!, r = s.radius * Math.max(1, Math.abs(e[0]) + Math.abs(e[1]) + Math.abs(e[2])); if ((m as THREE.InstancedMesh).isInstancedMesh || Math.hypot(e[12] - joueur.x, e[14] - joueur.z) - r - s.center.length() < 9) this.vois(m, m.material, P, px * 0.8); } for (const c of o.children) va(c); }; va(this.view.scene); }
    if (this.prets.length) for (const { f, p, n } of this.prets.splice(0, vite ? 99 : 1)) { this.pose(f, p, n); f.charge = false; }
    this.lance(vite ? 6 : 2); if (this.i % 20 === 0) this.vide();
  }
}
