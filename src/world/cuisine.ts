// Cuisine ouverte du restaurant : on y apporte sa pêche, le cuisinier la grille sous tes yeux, le serveur l'amène à table.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Vacancier } from '../entities/vacancier';
import type { Island } from './island';
import type { Builder } from './builder';
import { sign } from './facade';
import { ILE } from './relief';
import { Steam } from '../render/steam';
import { ESPECES, type NomPoisson } from '../systems/peche';

const V = THREE.Vector3, PI = Math.PI;
export type Commande = { id: string; nom: NomPoisson; /** Temps de cuisson restant (s). */ t: number; pret: boolean; /** Déjà commandé à table. */ pris: boolean; o: THREE.Object3D | null };
/** Repère de l'hôtel : le fourneau contre le mur du fond, un plan de travail de chaque côté. */
const X = -9.72, Z = -12.53, PLAN = 0.92;
export class Cuisine {
  plats: Commande[] = []; chef: Vacancier | null = null; private poele = new THREE.Group(); private cuit: { c: Commande; o: THREE.Object3D; m: THREE.MeshStandardMaterial[] } | null = null; private fumee: Steam; private n = 0; private t = 0; private son = 0; private feu: THREE.MeshStandardMaterial; private toque: THREE.Group | null = null;
  constructor(private g: Game, private ile: Island, private parent: THREE.Object3D, /** Hauteur du sol de l'hôtel. */ private sol: number) { this.fumee = new Steam(parent, 9, 0.3); this.feu = new THREE.MeshStandardMaterial({ color: '#16202c', emissive: '#3f8cff', emissiveIntensity: 0, transparent: true, opacity: 0.85 }); }
  /** Du repère de l'hôtel au monde (sert aussi après la construction). */ private at(x: number, y: number, z: number) { return new V(ILE.x + x, this.sol + y, ILE.z + z); }
  /** Où le serveur se place pour prendre l'assiette, et où elle attend. */
  get passe() { return { poste: this.at(-10.75, 0, -11.72), plat: this.at(-10.5, PLAN + 0.03, -12.45) }; }
  private depot(k: number) { return this.at(-10.52, PLAN + 0.004 + k * 0.03, -12.5); }

  build(b: Builder, d: Builder) {
    const A = this.g.assets, S = { solid: true }, inox = A.plain('#c9cdd0', 0.28, 0.85), corps = A.mat('weathered_planks', { size: 1.4, color: new THREE.Color(3.2, 3, 2.7) }), bois = A.mat('weathered_planks', { size: 0.8, color: new THREE.Color(3.6, 2.7, 1.8) }), blanc = A.plain('#f3f1ea', 0.25), carreau = A.plain('#e9efee', 0.18);
    for (const [x, w] of [[-10.52, 0.84], [-8.87, 0.92]] as const) { b.box(corps, x, 0.44, -12.56, w, 0.88, 0.64, S); d.box(inox, x, 0.9, -12.55, w + 0.02, 0.04, 0.7); } d.box(carreau, -9.7, 1.24, -12.89, 2.6, 0.62, 0.02); for (let i = 1; i < 13; i++) d.box(A.plain('#c4cfce', 0.5), -11 + i * 0.2, 1.24, -12.878, 0.006, 0.62, 0.004); for (const y of [1.08, 1.24, 1.4]) d.box(A.plain('#c4cfce', 0.5), -9.7, y, -12.878, 2.6, 0.006, 0.004);
    d.box(bois, -9.7, 1.72, -12.76, 2.5, 0.035, 0.26); for (const x of [-10.8, -8.6]) d.box(bois, x, 1.63, -12.8, 0.035, 0.16, 0.18); d.box(bois, -8.95, PLAN + 0.015, -12.5, 0.42, 0.026, 0.28); d.box(inox, -8.86, PLAN + 0.031, -12.5, 0.17, 0.003, 0.032); d.box(A.plain('#22201e', 0.5), -8.72, PLAN + 0.036, -12.5, 0.11, 0.016, 0.024);
    // Citrons, piles d'assiettes, bocaux
    const G = new THREE.Group(); this.parent.add(G); const pose = (geo: THREE.BufferGeometry, m: THREE.Material, L: [number, number, number, number?][]) => { const k = new THREE.InstancedMesh(geo, m, L.length), M = new THREE.Matrix4(); L.forEach(([x, y, z, r], i) => { const p = this.at(x, y, z); k.setMatrixAt(i, M.makeRotationY(r ?? 0).setPosition(p)); }); k.castShadow = k.receiveShadow = true; k.frustumCulled = false; G.add(k); }, tour = (P: [number, number][], n = 24) => new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x, y)), n);
    const citron = new THREE.SphereGeometry(0.031, 14, 10); citron.scale(1.28, 1, 1); pose(citron, A.plain('#f0cf2a', 0.45), [[-8.56, 0.985, -12.62, 0.3], [-8.51, 0.985, -12.55, 1.4], [-8.6, 0.985, -12.55, 2.2], [-8.555, 1.03, -12.585, 0.8]]); pose(tour([[0, 0], [0.05, 0], [0.09, 0.035], [0.1, 0.05], [0.094, 0.05], [0.05, 0.008], [0, 0.008]]), blanc, [[-8.555, PLAN, -12.585]]);
    pose(tour([[0, 0], [0.08, 0], [0.125, 0.014], [0.128, 0.019], [0.08, 0.008], [0, 0.008]], 32), blanc, Array.from({ length: 9 }, (_, i) => [-10.2, 1.738 + i * 0.011, -12.76] as [number, number, number])); const verre = A.plain('#d6cdb4', 0.12); pose(tour([[0, 0], [0.045, 0], [0.047, 0.01], [0.047, 0.11], [0.036, 0.13], [0.036, 0.15], [0, 0.15]]), verre, [[-9.9, 1.738, -12.77], [-9.78, 1.738, -12.78]]); pose(tour([[0, 0], [0.032, 0], [0.034, 0.01], [0.034, 0.17], [0.012, 0.22], [0.012, 0.27], [0, 0.27]]), A.plain('#8a9a35', 0.1), [[-9.3, PLAN, -12.76]]); pose(tour([[0, 0], [0.027, 0], [0.03, 0.05], [0.02, 0.075], [0.016, 0.09], [0, 0.093]]), blanc, [[-9.2, PLAN, -12.72], [-9.13, PLAN, -12.74]]);
    const s = sign('Cuisine · apporte ta pêche, on te la grille', 2.3, 0.24, '#54402d', '#f6e3bb'); s.position.copy(this.at(-9.7, 2.2, -12.87)); G.add(s); void this.meubles(G); const P = this.g.physics; P.staticBox(X, 0.5, Z, 0.75, 1, 0.7);
    this.g.things.add({ id: 'cuisine-hotel', pos: this.at(X, 1.05, -12.2), reach: 2.6, sight: false, label: () => (this.ile.on && this.porte ? 'Donner au cuisinier' : null), use: () => this.recoit() });
  }
  private async meubles(G: THREE.Group) {
    const A = this.g.assets, [f, p] = await Promise.all([A.glb('models/peche/fourneau.glb'), A.glb('models/peche/poele.glb')]); for (const o of [f, p]) o.traverse((k) => { k.castShadow = k.receiveShadow = true; }); f.position.copy(this.at(X, 0, Z)); G.add(f); this.poele.add(p); this.poele.position.copy(this.at(X + 0.17, 0.915, Z + 0.13)); G.add(this.poele); for (const [x, r] of [[-8.75, 0.4], [-9.25, 1.9]] as const) { const q = p.clone(); q.position.copy(this.at(x, 1.738, -12.78)); q.rotation.y = r; q.scale.setScalar(0.72); G.add(q); } const c = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.085, 26), this.feu); c.rotation.x = -PI / 2; c.position.copy(this.poele.position).y -= 0.008; G.add(c);
  }
  /** Le cuisinier : sa toque suit sa tête. */
  embauche(v: Vacancier) {
    this.chef = v; v.recoit = () => (this.porte ? (this.recoit(), true) : false); const T = (this.toque = new THREE.Group()), m = this.g.assets.plain('#f7f6f2', 0.85), a = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.094, 0.075, 28, 1, true), m), g = new THREE.SphereGeometry(0.125, 40, 18, 0, PI * 2, 0, PI * 0.62), q = g.attributes.position, u = new V(); for (let i = 0; i < q.count; i++) { u.fromBufferAttribute(q, i); const h = Math.atan2(u.z, u.x), r = Math.hypot(u.x, u.z), k = 1 + 0.055 * Math.sin(h * 11) * Math.min(1, r * 11); q.setXYZ(i, u.x * k, u.y * 0.62 + 0.012 * Math.sin(h * 3 + 1) * r * 8, u.z * k); } g.computeVertexNormals(); const b = new THREE.Mesh(g, m); b.position.y = 0.085; a.castShadow = b.castShadow = true; m.side = THREE.DoubleSide; T.add(a, b); this.parent.add(T);
  }
  private get porte() { const p = this.g.player; return !!p.held && (this.ile.peche?.contenu(p.held).length ?? 0) > 0; }
  get ouvert() { return !!this.chef && !this.chef.hidden; }
  private recoit() {
    const g = this.g, i = g.player.held; if (!i || !this.ile.peche) return; if (!this.ouvert) { g.hud.toast('La cuisine ouvre à 7 h.'); return; } const L = this.ile.peche.donne(i); if (!L.length) return; for (const nom of L) this.plats.push({ id: 'peche-' + ++this.n, nom, t: this.plats.some((c) => !c.pret) ? 6 : 11, pret: false, pris: false, o: null }); g.sound.thud(1.2); this.chef!.say(L.length > 1 ? 'Quelle pêche ! Installe-toi, je te grille tout ça.' : ESPECES[L[0]].force ? 'Quelle bête ! Installe-toi, je te prépare ça.' : 'Belle prise ! Installe-toi, je te le grille.'); g.needs.add('plaisir', 5); g.save();
  }
  /** Le serveur emporte l'assiette. */
  sort(id: string) { const c = this.plats.find((q) => q.id === id); this.plats = this.plats.filter((q) => q !== c); c?.o?.removeFromParent(); this.range(); }
  private range() { let k = 0; for (const c of this.plats) if (c.o) c.o.position.copy(this.depot(k++)); }
  get data() { return this.plats.map((c) => c.nom); } load(L: NomPoisson[]) { for (const nom of L.slice(0, 12)) if (ESPECES[nom]) this.plats.push({ id: 'peche-' + ++this.n, nom, t: 0.5, pret: false, pris: false, o: null }); }

  private async dresse(c: Commande) { try { const o = await this.g.assets.glb(`models/table/${ESPECES[c.nom].plat}.glb`); if (!this.plats.includes(c)) return; o.traverse((k) => { k.castShadow = k.receiveShadow = true; }); c.o = new THREE.Group().add(o); c.o.scale.setScalar(0.98); this.parent.add(c.o); this.range(); } catch { /* l'assiette ne s'affiche pas sur le plan, elle arrive quand même à table */ } }
  private met(c: Commande) {
    const P = this.ile.peche?.exemple(c.nom); if (!P) return; const L = P.e.l, k = Math.min(1, 0.3 / L), o = new THREE.Group(), m: THREE.MeshStandardMaterial[] = []; P.objet.scale.setScalar(k); P.objet.position.set(0, 0, 0); P.objet.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(0, 1, 0), new V(0, 0, -1), new V(-1, 0, 0))); P.objet.traverse((q) => { const e = (q as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (e) { m.push(e); e.userData.cru = e.color.clone(); } }); o.add(P.objet); o.position.set(0, 0.045, 0); o.rotation.y = 0.5; this.poele.add(o); this.cuit = { c, o, m };
  }
  update(dt: number) {
    const n = this.chef; this.fumee.update(dt); if (!n) return; this.t += dt; if (this.toque) { const h = n.char.bones['Bip01_Head']; this.toque.visible = n.char.root.visible && !n.hidden; if (this.toque.visible && h) { const q = h.getWorldQuaternion(new THREE.Quaternion()), f = new V(Math.sin(n.facing), 0, Math.cos(n.facing)), p = n.char.headPos(); if (!this.axes) this.axes = q.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), n.facing)); this.toque.quaternion.copy(q).multiply(this.axes); this.toque.position.copy(p).add(new V(0, this.haut, 0).applyQuaternion(this.toque.quaternion)).addScaledVector(f, -0.012); } }
    const c = this.plats.find((q) => !q.pret), feu = !!c && !n.hidden, C = n.char; this.feu.emissiveIntensity = feu ? 2 + Math.random() * 0.6 : 0; if (!feu) { if (this.cuit && !c) this.vide(); this.fumee.on = false; if (n.cue && !this.libre) { n.cue = null; C.reach.r = C.reach.l = null; } this.libre = true; return; }
    this.libre = false; const poste = this.at(X + 0.08, 0, -11.74); if (n.cue === null) n.cue = { p: poste, face: PI, busy: true }; if (this.cuit?.c !== c) { this.vide(); this.met(c); } const tot = 11, k = 1 - Math.min(1, c.t / tot), p = this.poele.position; c.t -= dt; this.fumee.on = true; this.fumee.pos.copy(p).y += 0.12;
    // Il secoue la poêle, puis arrose
    const s = Math.sin(this.t * 7) * 0.012 * (Math.sin(this.t * 0.9) > 0.2 ? 1 : 0); this.poele.position.z = this.at(0, 0, Z + 0.13).z + s; C.reach.l = new V(p.x + 0.17, p.y + 0.06, p.z + 0.05 + s); C.reach.r = new V(p.x - 0.13 + Math.sin(this.t * 2.6) * 0.03, p.y + 0.17 + Math.sin(this.t * 5.2) * 0.015, p.z + 0.12); if (this.cuit) { const q = this.cuit.o; q.rotation.y = 0.5 + s * 3; for (const m of this.cuit.m) m.color.copy(m.userData.cru).lerp(new THREE.Color(0.62, 0.4, 0.2), k * 0.75); }
    if ((this.son -= dt) < 0) { this.son = 0.32; const d = p.distanceTo(this.g.player.pos); if (d < 9) this.g.sound.sizzle(1.6 * (1 - d / 9)); }
    if (c.t <= 0) { c.pret = true; this.vide(); void this.dresse(c); n.cue = null; C.reach.r = C.reach.l = null; this.g.sound.tinte(0.5); if (n.pos.distanceTo(this.g.player.pos) < 14 && this.g.player.state === 'free') n.say('C’est prêt ! Assieds-toi, on te l’apporte.'); this.g.save(); }
  }
  private libre = true; private axes: THREE.Quaternion | null = null; private haut = 0.17;
  private vide() { if (!this.cuit) return; this.cuit.o.removeFromParent(); for (const m of this.cuit.m) m.dispose(); this.cuit = null; }
}
