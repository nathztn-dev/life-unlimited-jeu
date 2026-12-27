// Outils de construction partagés par l'aéroport, l'avion et l'aérogare de l'île.
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Game } from '../game';
import type { Lamp } from '../render/lighting';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder } from './builder';
import { sign } from './facade';

const V = THREE.Vector3, UP = new V(0, 1, 0);
/** Le voyage se passe loin de la ville et de l'île, dans la même scène. */
export const AERO = { x: -3000, z: 0 };

/** Panneau qui coulisse : porte vitrée, portillon, porte des toilettes. */
export class Volet {
  k = 0; ouvert = false; private home: THREE.Vector3;
  constructor(public mesh: THREE.Object3D, private dir: THREE.Vector3, private col: RAPIER.Collider | null, /** S'ouvre tout seul quand quelqu'un est plus près que cela. */ public auto = 0, private v = 2.4, public at = mesh.position.clone()) { this.home = mesh.position.clone(); }
  set(v: boolean, tout = false) { this.ouvert = v; if (tout) this.k = v ? 1 : 0; this.col?.setEnabled(!v); this.pose(); }
  private pose() { const e = this.k * this.k * (3 - 2 * this.k); this.mesh.position.copy(this.home).addScaledVector(this.dir, e); }
  update(dt: number, gens: THREE.Vector3[]) { if (this.auto) { const o = gens.some((p) => Math.abs(p.y - this.at.y) < 3 && Math.hypot(p.x - this.at.x, p.z - this.at.z) < this.auto); if (o !== this.ouvert) this.set(o); } const but = this.ouvert ? 1 : 0; if (this.k === but) return; this.k = THREE.MathUtils.clamp(this.k + Math.sign(but - this.k) * dt * this.v, 0, 1); this.pose(); }
}

export class Kit {
  b: Builder; volets: Volet[] = []; lampes: Lamp[] = []; glow: THREE.MeshStandardMaterial;
  /** o : origine dans le monde (y = hauteur du sol). */
  constructor(public g: Game, public group: THREE.Object3D, public o: { x: number; y: number; z: number }, public nom: string) { this.b = new Builder(group, g.assets, g.physics); this.glow = new THREE.MeshStandardMaterial({ color: '#fdfcf8', emissive: '#fff6e8', emissiveIntensity: 1, roughness: 0.6 }); }
  /** Exécute une construction dans ce repère, puis remet tout comme avant. */
  dans(f: () => void) { const g = this.g, P = g.physics, h = g.house, was = P.o, scene = g.things.scene, into = h.into; P.o = { x: this.o.x, z: this.o.z, r: 0, y: this.o.y }; g.things.scene = this.group as THREE.Scene; h.into = this.group as THREE.Group; try { f(); this.b.flush(); } finally { P.o = was; g.things.scene = scene; h.into = into; } }
  at(x: number, y: number, z: number) { return new V(this.o.x + x, this.o.y + y, this.o.z + z); }
  get A() { return this.g.assets; }
  box(m: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, o: { solid?: boolean; shadow?: boolean; rotY?: number } = {}) { this.b.box(m, x, y, z, sx, sy, sz, o); }
  solide(x: number, y: number, z: number, sx: number, sy: number, sz: number, r = 0) { return this.g.physics.staticBox(x, y, z, sx, sy, sz, r); }
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.copy(this.at(x, y, z)); m.rotation.set(rx, ry, rz, 'YXZ'); m.castShadow = m.receiveShadow = true; this.group.add(m); return m; }
  mat4(x: number, y: number, z: number, r = 0, sx = 1, sy = 1, sz = 1) { return new THREE.Matrix4().compose(this.at(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, r), new V(sx, sy, sz)); }
  im(geo: THREE.BufferGeometry, mat: THREE.Material, L: THREE.Matrix4[], ombre = true) { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((k, i) => m.setMatrixAt(i, k)); m.castShadow = ombre; m.receiveShadow = true; m.computeBoundingSphere(); this.group.add(m); return m; }
  /** Modèle répété : un seul dessin par matière. */
  modele(src: THREE.Object3D, L: THREE.Matrix4[]) { src.updateMatrixWorld(true); const out: THREE.InstancedMesh[] = []; src.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) out.push(this.im(m.geometry, m.material as THREE.Material, L.map((k) => k.clone().multiply(m.matrixWorld)))); }); return out; }
  lampe(id: string, x: number, y: number, z: number, power: number, o: Partial<Lamp> = {}) { const l: Lamp = { id: this.nom + '-' + id, pos: this.at(x, y, z), color: '#fff1de', power, on: true, glow: [], kind: 'room', ...o }; this.g.light.lamps.push(l); this.lampes.push(l); return l; }
  /** Dalle lumineuse au plafond. */
  dalle(x: number, y: number, z: number, sx: number, sz: number) { this.box(this.A.plain('#cfd3d6', 0.5, 0, true), x, y, z, sx + 0.07, 0.05, sz + 0.07, { shadow: false }); this.box(this.glow, x, y - 0.02, z, sx, 0.03, sz, { shadow: false }); }
  /** Panneau écrit. r = orientation (0 = face au sud). */
  texte(s: string, x: number, y: number, z: number, w: number, h: number, r = 0, fond = '#1d3440', encre = '#ffffff', dedans = true) { const m = sign(s, w, h, fond, encre, 'system-ui, sans-serif'); if (dedans) this.A.insideMats.add(m.material as THREE.MeshStandardMaterial); m.position.copy(this.at(x, y, z)); m.rotation.y = r; this.group.add(m); return m; }
  /** Dessin libre. lum : écran allumé. */
  dessin(x: number, y: number, z: number, w: number, h: number, r: number, paint: (c: CanvasRenderingContext2D, W: number, H: number) => void, o: { px?: number; lum?: number; rx?: number } = {}) {
    const c = document.createElement('canvas'); c.width = o.px ?? 512; c.height = Math.round((c.width * h) / w); const ctx = c.getContext('2d')!; paint(ctx, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial(o.lum ? { color: '#000', emissive: '#fff', emissiveMap: t, emissiveIntensity: o.lum, roughness: 0.3 } : { map: t, roughness: 0.7 }); if (!o.lum) this.A.insideMats.add(mat); const m = this.mesh(new THREE.PlaneGeometry(w, h), mat, x, y, z, r, o.rx ?? 0); m.castShadow = false; return { m, redraw: () => { ctx.clearRect(0, 0, c.width, c.height); paint(ctx, c.width, c.height); t.needsUpdate = true; } };
  }
  /** Porte vitrée à deux battants qui s'ouvre toute seule. axis = sens du mur. */
  portes(axis: 'x' | 'z', at: number, a: number, b: number, h = 2.4, auto = 3) {
    const w = (b - a) / 2, verre = this.verre, alu = this.A.plain('#aeb5b9', 0.35, 0.8); for (const s of [0, 1]) { const G = new THREE.Group(), c = a + w * (s + 0.5), P = (m: THREE.Material, u: number, y: number, su: number, sy: number, t: number) => { const k = new THREE.Mesh(axis === 'x' ? new THREE.BoxGeometry(su, sy, t) : new THREE.BoxGeometry(t, sy, su), m); k.position.set(axis === 'x' ? u : 0, y, axis === 'x' ? 0 : u); if (m !== verre) k.castShadow = true; G.add(k); }; P(verre, 0, 0, w - 0.04, h - 0.04, 0.012); for (const y of [-h / 2 + 0.04, h / 2 - 0.04]) P(alu, 0, y, w - 0.02, 0.07, 0.035); for (const u of [-w / 2 + 0.03, w / 2 - 0.03]) P(alu, u, 0, 0.045, h, 0.035); G.position.copy(axis === 'x' ? this.at(c, h / 2 + 0.01, at) : this.at(at, h / 2 + 0.01, c)); this.group.add(G); const d = (s ? 1 : -1) * (w - 0.06); this.volets.push(new Volet(G, axis === 'x' ? new V(d, 0, 0) : new V(0, 0, d), null, auto, 1.9, axis === 'x' ? this.at((a + b) / 2, 0, at) : this.at(at, 0, (a + b) / 2))); }
  }
  get verre() { return this.A.plain('#dbeaee', 0.04, 0, false, { transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.3 }); }
  private n = 0;
  /** Siège où l'on peut s'asseoir. */
  assise(x: number, y: number, z: number, face: number, ok: () => boolean) { const g = this.g, p = this.at(x, y, z), id = this.nom + this.n++; g.things.add({ id: 'assise-' + id, pos: this.at(x, y + 0.12, z), reach: 1.6, sight: false, label: () => (ok() && g.player.free && !g.player.held ? 'S’asseoir' : null), use: () => g.player.sit(p.clone(), face, id) }); }
}

/** Assemble des formes simples en une seule (mêmes attributs). */
export function colle(L: THREE.BufferGeometry[]) { const g = mergeGeometries(L.map((x) => { const y = x.index ? x.toNonIndexed() : x; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(k)) y.deleteAttribute(k); return y; }))!; return g; }
/** Boîte placée, à assembler avec colle(). */
export function bloc(sx: number, sy: number, sz: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) { const g = new THREE.BoxGeometry(sx, sy, sz); g.applyMatrix4(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(1, 1, 1))); return g; }
/** Rectangle aux coins arrondis, à plat (x, y). */
export function arrondi(w: number, h: number, r: number) { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; }
