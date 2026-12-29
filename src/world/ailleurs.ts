// Base des destinations de voyage construites sur un vrai relief (montagne, jungle) : grille de hauteurs, sol solide, aller et venir.
// Chacune est dans la même scène que la ville, très loin d'elle, et n'est construite qu'au premier voyage.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../game';

const sm = THREE.MathUtils.smoothstep;
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Bruit doux entre 0 et 1. */
export function bruit(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
/** Sommets partagés : ombrage lisse. */ export const lisse = (g: THREE.BufferGeometry) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g, 1e-4); };
/** Un peu de hasard, mais toujours le même. */
export function hasard(s: number) { return () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646; }

/** Ligne souple au sol (piste, rivière, sentier) : pour chaque point, la distance au milieu et l'endroit du tracé. */
export class Trace {
  pts: THREE.Vector2[]; long: number; private cum: number[] = [0];
  constructor(P: [number, number][], pas = 4) { const c = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), n = Math.max(2, Math.round(c.getLength() / pas)); this.pts = c.getSpacedPoints(n).map((p) => new THREE.Vector2(p.x, p.z)); for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + this.pts[i].distanceTo(this.pts[i - 1])); this.long = this.cum[this.cum.length - 1]; }
  /** d : distance au tracé, s : mètres depuis le départ, c : de quel côté (+ à droite en descendant le tracé). */
  pres(x: number, z: number, max = Infinity) { const P = this.pts; let b = max * max, r: { d: number; s: number; c: number; x: number; z: number } | null = null; for (let i = 1; i < P.length; i++) { const a = P[i - 1], q = P[i], ux = q.x - a.x, uz = q.y - a.y, l = ux * ux + uz * uz, t = THREE.MathUtils.clamp(((x - a.x) * ux + (z - a.y) * uz) / l, 0, 1), px = a.x + ux * t, pz = a.y + uz * t, dx = x - px, dz = z - pz, d = dx * dx + dz * dz; if (d < b) { b = d; r = { d: Math.sqrt(d), s: this.cum[i - 1] + Math.sqrt(l) * t, c: Math.sign(uz * dx - ux * dz) || 1, x: px, z: pz }; } } return r; }
  /** Point et direction à s mètres du départ. */
  a(s: number) { const P = this.pts; s = THREE.MathUtils.clamp(s, 0, this.long); let i = 1; while (i < P.length - 1 && this.cum[i] < s) i++; const t = (s - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1]), a = P[i - 1], b = P[i]; return { x: a.x + (b.x - a.x) * t, z: a.y + (b.y - a.y) * t, cap: Math.atan2(b.x - a.x, b.y - a.y) }; }
}

/** Grille de hauteurs : la même forme pour l'image, les pas et les skis. */
export class Relief {
  h: Float32Array; nx: number; nz: number;
  constructor(readonly x0: number, readonly z0: number, x1: number, z1: number, readonly pas: number, f: (x: number, z: number) => number) { this.nx = Math.round((x1 - x0) / pas); this.nz = Math.round((z1 - z0) / pas); this.h = new Float32Array((this.nx + 1) * (this.nz + 1)); for (let j = 0; j <= this.nz; j++) for (let i = 0; i <= this.nx; i++) this.h[j * (this.nx + 1) + i] = f(x0 + i * pas, z0 + j * pas); }
  get x1() { return this.x0 + this.nx * this.pas; } get z1() { return this.z0 + this.nz * this.pas; }
  /** Petites grilles plus fines posées par-dessus (tremplins). */ fins: Relief[] = [];
  dans(x: number, z: number) { return x > this.x0 && x < this.x1 && z > this.z0 && z < this.z1; }
  /** Hauteur exacte, posée sur les triangles dessinés. */
  y(x: number, z: number) { for (const f of this.fins) if (f.dans(x, z)) return f.grille(x, z); return this.grille(x, z); }
  private grille(x: number, z: number) { const n = this.nx + 1, u0 = THREE.MathUtils.clamp((x - this.x0) / this.pas, 0, this.nx - 1e-4), v0 = THREE.MathUtils.clamp((z - this.z0) / this.pas, 0, this.nz - 1e-4), i = Math.floor(u0), j = Math.floor(v0), u = u0 - i, v = v0 - j, k = j * n + i, h = this.h, a = h[k], b = h[k + 1], c = h[k + n + 1], d = h[k + n]; return u + v <= 1 ? a + (b - a) * u + (d - a) * v : c + (d - c) * (1 - u) + (b - c) * (1 - v); }
  /** Pente adoucie : normale du sol. */
  n(x: number, z: number, o = new THREE.Vector3(), e = this.pas * 0.8) {
    // Sur un tremplin : la pente de la rampe jusqu'à la lèvre, sans compter le vide juste après
    for (const f of this.fins) if (f.dans(x, z)) { if (z > f.z1 - 1) return o.set(this.grille(x - e, z) - this.grille(x + e, z), 2 * e, this.grille(x, z - e) - this.grille(x, z + e)).normalize(); const d = 0.45; return o.set(f.grille(x - d, z) - f.grille(x + d, z), 2 * d, f.grille(x, z - 2 * d) - f.grille(x, z)).normalize(); }
    return o.set(this.y(x - e, z) - this.y(x + e, z), 2 * e, this.y(x, z - e) - this.y(x, z + e)).normalize();
  }
  geo(extra?: { nom: string; n: number; f: (x: number, z: number, y: number, out: number[]) => void }) {
    const { nx, nz, pas, x0, z0, h } = this, N = (nx + 1) * (nz + 1), pos = new Float32Array(N * 3), uv = new Float32Array(N * 2), I = new Uint32Array(nx * nz * 6), ex = extra ? new Float32Array(N * extra.n) : null, o: number[] = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i, x = x0 + i * pas, z = z0 + j * pas; pos[k * 3] = x; pos[k * 3 + 1] = h[k]; pos[k * 3 + 2] = z; uv[k * 2] = x / 2.6; uv[k * 2 + 1] = -z / 2.6; if (ex) { extra!.f(x, z, h[k], o); for (let q = 0; q < extra!.n; q++) ex[k * extra!.n + q] = o[q]; } }
    let q = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, c = d + 1; I[q++] = a; I[q++] = d; I[q++] = b; I[q++] = b; I[q++] = d; I[q++] = c; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (ex) g.setAttribute(extra!.nom, new THREE.BufferAttribute(ex, extra!.n)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals(); return g;
  }
}

/** Petite image de bruit qui se répète (x : grandes taches, y : fines, z : grains). */ let BRUIT: THREE.DataTexture | null = null;
export function texBruit() {
  if (BRUIT) return BRUIT; const N = 128, d = new Uint8Array(N * N * 4), per = (x: number, y: number, p: number, s: number) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const H = (a: number, b: number) => hash((a % p) + s, (b % p) + s * 2); return (H(i, j) * (1 - u) + H(i + 1, j) * u) * (1 - v) + (H(i, j + 1) * (1 - u) + H(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, a = per(u * 4, v * 4, 4, 1) * 0.55 + per(u * 8, v * 8, 8, 5) * 0.3 + per(u * 16, v * 16, 16, 9) * 0.15, b = per(u * 16, v * 16, 16, 3) * 0.5 + per(u * 32, v * 32, 32, 7) * 0.5; d.set([a * 255, b * 255, hash(x + 0.5, y + 0.5) * 255, 255], (y * N + x) * 4); }
  BRUIT = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); BRUIT.wrapS = BRUIT.wrapT = THREE.RepeatWrapping; BRUIT.magFilter = THREE.LinearFilter; BRUIT.minFilter = THREE.LinearMipmapLinearFilter; BRUIT.generateMipmaps = true; BRUIT.needsUpdate = true; return BRUIT;
}

export type Sol = 'wood' | 'sable' | 'grass' | 'tile' | 'street' | 'neige';
/** Repère à mettre sur la carte. */ export type Mis = (id: string, nom: string, x: number, z: number, icone: import('../ui/carte').Icone, teinte: string, bord?: boolean) => void;
export abstract class Ailleurs {
  /** Dessin de la carte : image, coin haut gauche (monde), pixels par mètre, couleur autour. */ abstract plan(): { img: HTMLCanvasElement; x0: number; z0: number; k: number; fond: string };
  /** Ce que montre la grande carte à l'ouverture : centre (repère du lieu), largeur et hauteur en mètres. */ abstract readonly cadre: { x: number; z: number; w: number; h: number };
  abstract reperes(put: Mis): void; abstract donnees(): unknown; abstract charge(d: unknown): void;
  /** Boutons de la manette quand on conduit quelque chose ici. */ get contexte(): 'jet' | 'glisse' { return 'jet'; }
  on = false; pret = false; private made: Promise<void> | null = null; /** Décor, dans le repère du lieu. */ group = new THREE.Group(); /** Personnages et objets, dans le repère du monde. */ monde = new THREE.Group(); relief!: Relief; solId = -1; /** Autres morceaux de sol solides (pas des obstacles). */ solIds = new Set<number>();
  constructor(protected g: Game, readonly o: { x: number; z: number }) { this.group.position.set(o.x, 0, o.z); this.group.visible = this.monde.visible = false; g.view.scene.add(this.group, this.monde); }
  protected abstract build(): Promise<void>;
  abstract lieu(p: THREE.Vector3): string; abstract surface(p: THREE.Vector3): Sol; abstract get arrivee(): THREE.Vector3; abstract update(dt: number, live: boolean): void;
  /** Ce qui bouge avant le personnage (engins, télésiège). */ avant(_dt: number) {}
  /** L'eau à cet endroit (coordonnées du monde), s'il y en a. */ eau(_x: number, _z: number): { y: number; calme: number; fond: number; d: number } | null { return null; }
  /** On vient de tomber dans l'eau. */ eclabousse(_v: number) {}
  /** Une photo vient d'être prise (pas un selfie). */ photo(_cam: THREE.PerspectiveCamera, _image: string) {}
  /** Bouton « passer ». */ saute() {}
  /** Aides au clavier propres au lieu, et touches. */ get aides(): [string, string][] { return []; } touche(): boolean { return false; }
  get groupes() { return [this.group, this.monde]; }
  prepare() { return (this.made ??= this.build().then(() => { this.pret = true; }).catch((e) => { this.made = null; throw e; })); }
  montre(v: boolean) { this.on = v; this.group.visible = this.monde.visible = v; }
  /** Repère du lieu → monde. */ at(x: number, z: number, dy = 0) { return new THREE.Vector3(this.o.x + x, this.relief.y(x, z) + dy, this.o.z + z); }
  sol(x: number, z: number) { return this.relief.y(x - this.o.x, z - this.o.z); }
  plancher(x: number, z: number) { return this.sol(x, z) + 0.2; }
  /** De quel côté on regarde en arrivant. */ cap = 0;
  /** À l'abri de la neige ou de la pluie. */ abri(_p: THREE.Vector3) { return false; }
  /** Grandes montagnes tout autour, en gros morceaux : anneaux posés au bord du terrain. */
  protected horizon(R: Relief, haut: (x: number, z: number) => number, couleur: (x: number, z: number, y: number, ny: number, c: THREE.Color) => void, mat: THREE.Material, larges = [0, 12, 26, 42, 60, 82, 108, 138, 172, 210, 252, 298, 348, 402, 460, 522, 590, 664, 744, 830, 924, 1026, 1138, 1260, 1395, 1545, 1715, 1910, 2140, 2420]) {
    const { x0, x1, z0, z1 } = R, L = [x1 - x0, z1 - z0], n = 288, P: number[] = [], I: number[] = [], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, per = 2 * (L[0] + L[1]);
    for (const e of larges) for (let i = 0; i < n; i++) { let s = (i / n) * per, x: number, z: number; if (s < L[0]) { x = x0 + s; z = z0; } else if ((s -= L[0]) < L[1]) { x = x1; z = z0 + s; } else if ((s -= L[1]) < L[0]) { x = x1 - s; z = z1; } else { s -= L[0]; x = x0; z = z1 - s; } const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), w = sm(e, 60, 900), rr = 1 + e / d, X = cx + dx * rr, Z = cz + dz * rr, a = Math.atan2(dz, dx), m = 330 + e; const px = X * (1 - w) + (cx + Math.cos(a) * m) * w, pz = Z * (1 - w) + (cz + Math.sin(a) * m) * w; P.push(px, haut(px, pz) - (e ? 0 : 0.3), pz); }
    for (let r = 0; r < larges.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n), c = b + n, d = a + n; I.push(a, b, c, a, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal; if (N.getY(0) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); }
    const C = new Float32Array(P.length), c = new THREE.Color(); for (let i = 0; i < P.length / 3; i++) { couleur(P[i * 3], P[i * 3 + 2], P[i * 3 + 1], g.attributes.normal.getY(i), c); C.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); const m = new THREE.Mesh(g, mat); m.receiveShadow = false; m.frustumCulled = false; this.group.add(m); return m;
  }
}
