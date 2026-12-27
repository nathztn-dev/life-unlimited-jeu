// La circulation : quelques voitures qui roulent à droite dans les rues, contournent les voitures garées, laissent passer les gens et klaxonnent si on les bloque.
import * as THREE from 'three';
import { G, groups, RAPIER } from '../core/physics';
import { Character, wrap } from './character';
import type { Game } from '../game';
import { ombreSeule, regroupe, resume, uni } from '../render/allege';
import { NOEUDS, type P2, RUES, voisins } from '../data/routes';
import type { Spec } from './cars';

/** Écart entre l'axe de la rue et la voie, demi-largeur de la rue, rayon du demi-tour. */
const VOIE = 1.55, BORD = 3.8, RAYON = 3.6, SOL = -0.29;
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const dir = (a: number, b: number): P2 => { const [x, z] = NOEUDS[a], [u, w] = NOEUDS[b], l = Math.hypot(u - x, w - z); return [(u - x) / l, (w - z) / l]; };
type Pt = { x: number; z: number; /** Cap imposé (demi-tour). */ yaw?: number; /** Marche arrière. */ r?: boolean };
/** Un bout de trajet : ligne droite d'une rue, virage à un carrefour ou demi-tour. */
class Bout {
  cum: number[] = [0]; long: number;
  constructor(public pts: Pt[], public vmax: number, /** Carrefour traversé. */ public n = -1, public rue: [number, number] | null = null) { for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)); this.long = this.cum[pts.length - 1]; }
  /** Où se trouve l'essieu avant au début ou à la fin (un demi-tour est tracé pour le milieu de la voiture). */
  bord(i: number, zf: number): Pt { const p = this.pts[i]; return p.yaw === undefined ? { x: p.x, z: p.z } : { x: p.x + Math.sin(p.yaw) * zf, z: p.z + Math.cos(p.yaw) * zf }; }
  /** Position et cap à une distance du début. */
  a(s: number): { x: number; z: number; h: number; yaw?: number; r?: boolean } {
    let i = 1; while (i < this.pts.length - 1 && this.cum[i] < s) i++; const p = this.pts[i - 1], q = this.pts[i], k = clamp((s - this.cum[i - 1]) / Math.max(1e-6, this.cum[i] - this.cum[i - 1]), 0, 1);
    return { x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k, h: Math.atan2(q.x - p.x, q.z - p.z), yaw: p.yaw === undefined || q.yaw === undefined ? undefined : p.yaw + wrap(q.yaw - p.yaw) * k, r: q.r };
  }
}
/** Ce qui occupe la chaussée : voiture garée, conduite ou de passage. */
export type Masse = { pos: THREE.Vector3; yaw: number; v: number; w: number; h: number; l: number; local(p: THREE.Vector3): [number, number] };
/** Voitures bâchées du décor. */
const BACHES: [number, number][] = [[26.5, 28.2], [-9, 23.4]];

export class Auto implements Masse {
  pos = new V(); yaw = 0; v = 0; w: number; h: number; l: number; zf: number; root = new THREE.Group(); on = true; /** Partie avec toi. */ vole = false; private avant = new V(); protected s = 0; protected suite: Bout[] = []; private ici: [number, number]; /** Écart latéral pour contourner. */ private d = 0; private dBut = 0; private but = 0; private vue = 0; private attend = 0; private bloqueT = 0; private kl = 0; private par: 'moi' | 'autre' | null = null;
  private pres = new THREE.Group(); private loin: THREE.Mesh; private roues: { o: THREE.Group; av: boolean }[] = []; private tourne = 0; private braque = 0; private corps: RAPIER.RigidBody; private col: RAPIER.Collider; private feux: THREE.Sprite[]; private stops: THREE.Sprite[]; private nappe: THREE.Mesh; private freine = false; private rayon: number; private proche = false;
  constructor(protected g: Game, public m: Modele, protected T: Trafic, rue: [number, number], part: number) {
    const s = m.spec, k = s.scale; this.w = s.size[0] * k; this.h = s.size[1] * k; this.l = s.size[2] * k; this.zf = s.wheels[1] * k; this.rayon = s.wheels[0] * k; this.ici = rue;
    for (const [mat, geo] of m.pres) { const o = new THREE.Mesh(geo, mat); o.receiveShadow = true; this.pres.add(o); } for (const r of m.roues) { const o = new THREE.Group(); o.rotation.order = 'YXZ'; o.position.copy(r.at); for (const [mat, geo] of r.G) o.add(new THREE.Mesh(geo, mat)); this.pres.add(o); this.roues.push({ o, av: r.at.z > 0 }); }
    if (m.chauffeur) this.pres.add(new THREE.Mesh(m.chauffeur, uni)); this.loin = new THREE.Mesh(m.loin, uni); this.loin.castShadow = true; this.root.add(this.pres, this.loin); this.root.userData.libre = true; g.view.scene.add(this.root);
    const h = g.cars.halo, e = this.w * 0.36; this.feux = [-1, 1].map((c) => h(this.root, c * e, this.h * 0.42, this.l / 2 + 0.03, '#fff1d0', 0.55)); this.stops = [-1, 1].map((c) => h(this.root, c * e, this.h * 0.45, -this.l / 2 - 0.03, '#ff2a18', 0.27)); this.nappe = g.cars.nappe(); this.nappe.position.set(0, 0.03, this.l / 2 + 0.2); this.root.add(this.nappe);
    const P = g.physics; this.corps = P.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()); this.col = P.world.createCollider(RAPIER.ColliderDesc.cuboid(this.w / 2 - 0.03, (this.h - 0.2) / 2, this.l / 2 - 0.03).setTranslation(0, this.h / 2 + 0.1, 0).setCollisionGroups(groups(G.STATIC, 0xffff)).setFriction(0.4), this.corps); this.place(rue, part);
  }
  /** Une couche de plus dessinée sur la voiture (gyrophare). */ get coque() { return this.root; }
  /** Pose la voiture sur une rue, à une fraction de sa longueur. */
  place(rue: [number, number], part: number) { this.libere(); this.ici = rue; this.suite = [this.T.droit(rue[0], rue[1], null)]; this.d = this.dBut = this.v = this.attend = 0; const b = this.suite[0]; this.s = b.long * part; const p = b.a(this.s); this.yaw = p.h; this.avant.set(p.x, SOL, p.z); this.complete(); this.pose(); this.corps.setTranslation(this.pos, true); this.corps.setRotation(this.root.quaternion, true); }
  private libere() { for (const [n, a] of this.T.pris) if (a === this) this.T.pris.delete(n); }
  local(p: THREE.Vector3): [number, number] { const dx = p.x - this.pos.x, dz = p.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [dx * c - dz * s, dx * s + dz * c]; }
  /** Choisit la suite du trajet : on ne revient en arrière qu'au bout d'une impasse. */
  protected choix(de: number, a: number): number { const L = voisins(a).filter((n) => n !== de); return L.length ? pick(L) : de; }
  private complete() {
    while (this.suite.length < 3 || this.suite.reduce((t, b) => t + b.long, -this.s) < 32) { const [a, b] = this.ici, c = this.choix(a, b), t = this.T.virage(a, b, c), der = this.suite[this.suite.length - 1]; if (der.rue) { const n = new Bout([der.pts[0], t.bord(0, this.zf)], der.vmax, -1, der.rue); der.pts = n.pts; der.cum = n.cum; der.long = n.long; } this.suite.push(t, this.T.droit(b, c, t.bord(t.pts.length - 1, this.zf))); this.ici = [b, c]; }
  }
  /** Point du trajet à une distance devant l'essieu avant, avec le contournement prévu. */
  private devant(l: number, d: number) { let s = this.s + l, i = 0; while (i < this.suite.length - 1 && s > this.suite[i].long) s -= this.suite[i++].long; const p = this.suite[i].a(s); return { ...p, x: p.x + Math.cos(p.h) * d, z: p.z - Math.sin(p.h) * d, i }; }

  /** Ce qu'il y a devant : règle l'allure et l'écart. */
  private regarde() {
    const g = this.g, T = this.T, b = this.suite[0], lib = Math.max(9, 5 + this.v * 2.1); let vmax = b.vmax * this.k, stop = Infinity, qui: 'moi' | 'autre' | null = null; const freinage = (d: number, v: number) => Math.sqrt(v * v + 2 * 2.4 * Math.max(0, d));
    let reste = b.long - this.s; for (let i = 1; i < this.suite.length && reste < 26; i++) { const n = this.suite[i]; vmax = Math.min(vmax, freinage(reste - 0.5, n.vmax * (1 + (this.k - 1) * 0.5))); if (n.n >= 0 && voisins(n.n).length > 2) { const p = T.pris.get(n.n); if (p && p !== this && !this.urgence) stop = Math.min(stop, reste - 1.2); else if (reste < 11) T.pris.set(n.n, this); } reste += n.long; }
    // Voitures garées sur le côté : on s'écarte, en laissant passer celles d'en face
    let d = 0; const V0 = b.rue ? b : b.pts[0].yaw === undefined ? this.suite[1] : null; if (V0) { const o0 = V0.a(0), sh = Math.sin(o0.h), ch = Math.cos(o0.h), tF = (this.avant.x - o0.x) * sh + (this.avant.z - o0.z) * ch, p0 = { x: o0.x + sh * tF, z: o0.z + ch * tF, h: o0.h }, c = ch, s = sh, t0 = (q: THREE.Vector3 | { x: number; z: number }) => (q.x - p0.x) * s + (q.z - p0.z) * c, lat = (q: THREE.Vector3 | { x: number; z: number }) => (q.x - p0.x) * c - (q.z - p0.z) * s;
      const gare = (q: { x: number; z: number }, w: number, l: number, yaw: number) => { const t = t0(q), o = lat(q), r = Math.abs(Math.sin(yaw - p0.h)), k = Math.abs(Math.cos(yaw - p0.h)), dl = (w * k + l * r) / 2, dt = (l * k + w * r) / 2; if (t + dt + this.l < 0 || t - dt > 6 + this.v * 1.1 || Math.abs(o) - dl > this.w / 2 + 0.28) return; const g1 = o + dl + this.w / 2 + 0.38, dr = o - dl - this.w / 2 - 0.38, gm = BORD + VOIE - this.w / 2 - 0.12, dm = -(BORD - VOIE - this.w / 2 - 0.12), okG = g1 <= gm, okD = dr >= dm; if (!okG && !okD) return; const e = okG && (!okD || g1 < -dr) ? g1 : dr;
        if (e > 0.45 && this.d < e - 0.35 && t - dt > 0.5) for (const m of T.masses) if (m !== this && Math.abs(m.v) > 0.5 && Math.cos(m.yaw - p0.h) < -0.6) { const u = t0(m.pos), y = lat(m.pos); if (u > 0 && u < t + dt + 24 && Math.abs(y - VOIE * 2) < 2.2) stop = Math.min(stop, t - dt - this.l * 0.5 - 1.5); } if (Math.abs(e) > Math.abs(d)) d = e; };
      for (const m of g.cars.list) if (m !== g.cars.mine) gare(m.pos, m.w, m.l, m.yaw); if (this.urgence) for (const m of T.autos) if (m !== this && m.on && m.v < 3 && Math.cos(m.yaw - o0.h) > 0.6) gare(m.pos, m.w, m.l, m.yaw); for (const [x, z] of BACHES) gare({ x, z }, 1.95, 4.6, Math.PI / 2); }
    // Une sirène derrière : on se range à droite et on ralentit
    const S = T.sirene; if (S && S !== this && b.rue && S.v > 1) { const [a, e] = this.local(S.pos); if (e < 2 && e > -34 && Math.abs(a) < 5) { d = Math.min(d, -(BORD - VOIE - this.w / 2 - 0.12)); vmax = Math.min(vmax, e > -20 ? 0.9 : 3); } }
    this.dBut = d; if (Math.abs(d) > 0.45) vmax = Math.min(vmax, 5.5 * this.k); const dd = Math.abs(this.d - d) < 0.3 ? d : this.d;
    // Le couloir devant la voiture : personnes et véhicules
    const p = g.player, gens: [THREE.Vector3, 'moi' | 'autre'][] = []; if (!p.ride && Math.abs(p.pos.y - this.pos.y) < 1.4 && p.pos.distanceTo(this.pos) < lib + 5) gens.push([p.pos, 'moi']); for (const n of g.npcs.list) if (!n.hidden && !n.life?.inside && Math.abs(n.pos.x - this.pos.x) < lib + 5 && Math.abs(n.pos.z - this.pos.z) < lib + 5) gens.push([n.pos, 'autre']);
    const autos = T.masses.filter((m) => m !== this && m.pos.distanceTo(this.pos) < lib + 8); const q = new V();
    for (let l = -0.4; l < lib; l += 0.9) { const c = this.devant(l, l < 3 ? this.d + (dd - this.d) * Math.max(0, l / 3) : dd), av = this.l / 2 - this.zf; q.set(c.x, this.pos.y, c.z); let hit = false;
      for (const [o, w] of gens) { const m = Math.hypot(o.x - c.x, o.z - c.z), rue = Math.abs((o.x - c.x) * Math.cos(c.h) - (o.z - c.z) * Math.sin(c.h) - VOIE) < 3.5; if (m < this.w / 2 + (rue && l > 1 ? 1.05 : 0.45)) { if (l - av - 1 < stop) { stop = l - av - 1; qui = w; } hit = true; } }
      for (const m of autos) { const [a, e] = m.local(q); if (Math.abs(a) < m.w / 2 + this.w / 2 + 0.12 && Math.abs(e) < m.l / 2 + 0.3) { const face = Math.cos(m.yaw - c.h) < -0.5 && Math.abs(m.v) > 0.3, k = l - av - (face ? 8 : 1.9); if (k < stop) { stop = k; qui = m === g.cars.mine ? 'moi' : 'autre'; } hit = true; } } if (hit) break; }
    this.par = stop < 1.2 ? qui : null; this.but = this.arret ? 0 : Math.min(vmax, stop < 0.25 ? 0 : Math.sqrt(2 * 3.6 * stop)); this.presse = stop < (this.v * this.v) / 9;
  }
  private presse = false; /** Allure (1 = conduite normale), et arrêt demandé : pour la police. */ protected k = 1; arret = false; protected urgence = false;
  update(dt: number, nuit: boolean) {
    const g = this.g, T = this.T; if ((this.vue -= dt) <= 0) { this.vue = 0.09 + Math.random() * 0.04; this.regarde(); }
    // Jamais personne sous les roues
    const P = g.player; const rec = this.suite[0].a(this.s).r; let touche = false; for (const o of [...(P.ride ? [] : [P.pos]), ...(rec ? g.npcs.list.filter((n) => !n.hidden).map((n) => n.pos) : [])]) { const [a, c] = this.local(o), b = rec ? -c : c; if (Math.abs(a) < this.w / 2 + 0.34 && b < this.l / 2 + 0.6 + this.v * 0.12 && b > this.l / 2 - 0.7 && Math.abs(o.y - this.pos.y) < 1.5) touche = true; }
    const was = this.v, bout = this.suite[0]; if (this.attend > 0) { this.attend -= dt; this.v = 0; } else if (touche) this.v = 0; else this.v += clamp(this.but - this.v, -(this.presse ? 11 : this.urgence ? 7 : 4.5) * dt, (this.urgence ? 4.2 : 2.1) * dt); this.v = Math.max(0, this.v); this.freine = this.v < was - 0.4 * dt || (this.v < 0.05 && this.but < 0.1);
    const pas = this.v * dt, r0 = bout.a(this.s).r; this.s += pas; if (this.s >= bout.long && this.suite.length > 1) { this.s -= bout.long; this.suite.shift(); this.complete(); } if (this.suite[0].rue && this.s > 4) for (const [n, a] of T.pris) if (a === this && n !== this.suite[1]?.n) T.pris.delete(n); const c = this.suite[0].a(this.s), rr = c.r; if (!!rr !== !!r0 && this.suite[0].n === 0) this.attend = 0.55;
    this.d += clamp(this.dBut - this.d, -1, 1) * Math.min(1, dt * Math.min(2.4, this.v * 0.6)); const F = new V(c.x + Math.cos(c.h) * this.d, SOL, c.z - Math.sin(c.h) * this.d), av = this.yaw;
    if (c.yaw !== undefined) { this.yaw = c.yaw; this.avant.copy(F).add(new V(Math.sin(c.yaw), 0, Math.cos(c.yaw)).multiplyScalar(this.zf)); } else if (pas > 0) { const L = this.zf - this.m.spec.wheels[2] * this.m.spec.scale, ar = this.avant.clone().add(new V(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).multiplyScalar(L)); this.avant.copy(F); this.yaw = Math.atan2(F.x - ar.x, F.z - ar.z); }
    const but = pas > 1e-4 ? clamp((wrap(this.yaw - av) / pas) * 2.4 * (rr ? -1 : 1), -0.6, 0.6) : this.braque; this.braque += (but - this.braque) * (1 - Math.exp(-dt * 7)); this.tourne += ((rr ? -pas : pas) / this.rayon) % (Math.PI * 2); this.pose(); const dj = this.pos.distanceTo(P.pos);
    // Bloquée : elle klaxonne après toi, et si ça dure elle repart d'ailleurs, hors de ta vue
    if (this.v < 0.1 && !this.attend) this.bloqueT += dt; else this.bloqueT = Math.max(0, this.bloqueT - dt * 3); if (!this.urgence && this.par === 'moi' && this.bloqueT > 3.2 && (this.kl -= dt) <= 0) { this.kl = 5 + Math.random() * 3; g.sound.horn(this.m.spec.tone, clamp(1.3 - dj / 30, 0.1, 1)); if (this.bloqueT > 7 && dj < 12) g.hud.sub(this.m.nom, pick(['Wesh, tu bouges ou quoi ?', 'Oh ! Le trottoir, c’est fait pour ça !', 'Allez, j’ai pas toute la journée !', 'Sérieux ? Au milieu de la route ?', 'Bon, tu te décides ?'])); }
    if (!this.urgence && this.bloqueT > 24 && dj > 32 && !T.vu(this.pos)) T.replace(this);
    // Ce qu'on dessine : tout de près, un seul bloc de loin
    const oeil = g.view.camera.position.distanceTo(this.pos), pr = oeil < (this.proche ? 40 : 36); if (pr !== this.proche || !this.root.visible) { this.proche = pr; this.pres.visible = pr; this.loin.material = pr ? ombreSeule : uni; } this.root.visible = this.on && oeil < 190; const n = this.pres.children[this.pres.children.length - 1]; if (this.m.chauffeur) n.visible = oeil < 24;
    if (pr) for (const w of this.roues) w.o.rotation.set(this.tourne, w.av ? this.braque : 0, 0); for (const f of this.feux) f.visible = nuit; for (const f of this.stops) { f.visible = nuit || (this.freine && oeil < 60); f.material.opacity = this.freine ? 1 : 0.45; } this.nappe.visible = nuit && oeil < 70;
    if (this.col.isEnabled() !== dj < 30) this.col.setEnabled(dj < 30); if (dj < 34) { this.corps.setNextKinematicTranslation(this.root.position); this.corps.setNextKinematicRotation(this.root.quaternion); }
  }
  private pose() { this.pos.set(this.avant.x - Math.sin(this.yaw) * this.zf, SOL, this.avant.z - Math.cos(this.yaw) * this.zf); this.root.position.copy(this.pos); this.root.rotation.set(0, this.yaw, 0); }
  /** Range la voiture hors du jeu, ou la remet. */
  montre(v: boolean) { this.on = v; this.root.visible = v; this.col.setEnabled(v); if (!v) this.libere(); }
}
type Modele = { spec: Spec; nom: string; pres: [THREE.Material, THREE.BufferGeometry][]; roues: { at: THREE.Vector3; G: [THREE.Material, THREE.BufferGeometry][] }[]; loin: THREE.BufferGeometry; chauffeur: THREE.BufferGeometry | null };

export class Trafic {
  autos: Auto[] = []; /** Voiture de police en intervention. */ sirene: Auto | null = null; /** Carrefours occupés. */ pris = new Map<number, Auto>(); /** Tout ce qui roule ou stationne. */ masses: Masse[] = []; private low = false; private modeles: Modele[] = []; private pret = false;
  constructor(private g: Game) {}
  /** Prépare les modèles allégés, puis pose les voitures dans la ville. */
  init() {
    if (this.pret) return; this.pret = true; const S = this.g.cars.list.map((c) => c.s), A = this.g.assets.avatars, gens = ['Male_Adult_12', 'Female_Adult_05', 'Male_Adult_16', 'Female_Adult_17', 'Male_Adult_04'].filter((n) => A.has(n));
    const L: [string, string | null][] = [['citadine', '#d9cfb4'], ['berline', '#35404a'], ['fourgonnette', null], ['citadine', '#8c2f28']]; this.modeles = L.map(([id, c], i) => this.modele(S.find((s) => s.id === id)!, c, gens[i % gens.length]));
    const R: [[number, number], number][] = [[[2, 1], 0.5], [[1, 3], 0.6], [[6, 5], 0.3], [[1, 0], 0.35]]; this.autos = this.modeles.map((m, i) => new Auto(this.g, m, this, R[i][0], R[i][1])); this.regle();
  }
  modele(spec: Spec, teinte: string | null, avatar?: string): Modele {
    const g = this.g, o = g.assets.prop(spec.model, false); o.scale.setScalar(spec.scale); const boite = new THREE.Group(); boite.add(o); const roue = (c: THREE.Object3D) => /^wheel_/.test(c.name);
    if (teinte) { const peint = new Map<THREE.Material, THREE.Material>(); o.traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; const k = m.material as THREE.MeshStandardMaterial; if (!/^(paint|Material_1407)$/.test(k.name)) return; let n = peint.get(k) as THREE.MeshStandardMaterial; if (!n) { n = k.clone(); n.color.set(teinte); peint.set(k, n); } m.material = n; }); }
    const pres = regroupe(boite, roue), loin = resume(boite), roues: Modele['roues'] = []; boite.traverse((c) => { if (!roue(c) || (c.parent && roue(c.parent))) return; const at = new V().setFromMatrixPosition(c.matrixWorld); roues.push({ at, G: regroupe(c, undefined, new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z)) }); });
    return { spec, nom: avatar?.startsWith('Female') ? 'Conductrice' : 'Conducteur', pres, loin, roues, chauffeur: avatar ? this.chauffeur(spec, avatar) : null };
  }
  /** Un habitant assis au volant, figé en un seul maillage. */
  private chauffeur(s: Spec, avatar: string) {
    const k = s.scale, [x, y, z] = s.seat, [hx, hy, hz, R] = s.hands, c = new Character(this.g.assets, { avatar, height: 0.97, top: null, bottom: null }); c.root.position.set(x * k, y * k - 0.47, z * k); c.play('sit_chair_idle_neutral_01', 0); c.reach.l = new V(hx * k + R, hy * k, hz * k - 0.03); c.reach.r = new V(hx * k - R, hy * k, hz * k - 0.03); c.root.updateMatrixWorld(true); for (let i = 0; i < 14; i++) c.update(0.06); const b = new THREE.Group(); b.add(c.root); return resume(b);
  }
  // ---------- Le tracé des voies ----------
  private coin(a: number, b: number, c: number): [P2, P2, P2, number] { const i = dir(a, b), o = dir(b, c), [x, z] = NOEUDS[b], ri: P2 = [-i[1], i[0]], ro: P2 = [-o[1], o[0]], droit = i[0] * o[0] + i[1] * o[1] > 0.9; return [i, o, droit ? [x + ri[0] * VOIE, z + ri[1] * VOIE] : [x + (ri[0] + ro[0]) * VOIE, z + (ri[1] + ro[1]) * VOIE], droit ? 6 : o[0] * ri[0] + o[1] * ri[1] > 0 ? 4.4 : 6.2]; }
  /** La voie de droite d'une rue, après le virage donné. */
  droit(a: number, b: number, t: Pt | null) { const d = dir(a, b), r: P2 = [-d[1], d[0]], [x, z] = NOEUDS[a], [u, w] = NOEUDS[b], p = t ?? { x: x + d[0] * 7 + r[0] * VOIE, z: z + d[1] * 7 + r[1] * VOIE }; return new Bout([{ x: p.x, z: p.z }, { x: u - d[0] * 7 + r[0] * VOIE, z: w - d[1] * 7 + r[1] * VOIE }], 8.6, -1, [a, b]); }
  virage(a: number, b: number, c: number): Bout {
    if (a === c) return this.demiTour(a, b); const [i, o, P, k] = this.coin(a, b, c), L: Pt[] = [], S = [P[0] - i[0] * k, P[1] - i[1] * k], E = [P[0] + o[0] * k, P[1] + o[1] * k]; for (let j = 0; j <= 12; j++) { const t = j / 12, u = 1 - t; L.push({ x: u * u * S[0] + 2 * u * t * P[0] + t * t * E[0], z: u * u * S[1] + 2 * u * t * P[1] + t * t * E[1] }); }
    return new Bout(L, i[0] * o[0] + i[1] * o[1] > 0.9 ? 7 : k < 5 ? 3.3 : 4.2, b);
  }
  /** Demi-tour en trois temps au bout d'une impasse : avant, marche arrière, avant. */
  private demiTour(a: number, b: number): Bout {
    const d = dir(a, b), h0 = Math.atan2(d[0], d[1]), r: P2 = [-d[1], d[0]], [x, z] = NOEUDS[b], c1 = Math.cos(1.309), a2 = Math.acos(c1 + VOIE / RAYON - 1), L: Pt[] = []; let X = x - d[0] * 3 + r[0] * VOIE, Z = z - d[1] * 3 + r[1] * VOIE; const met = (h: number, rec: boolean) => L.push({ x: X, z: Z, yaw: h0 + h, r: rec }); met(0, false);
    for (const [de, vers, sg] of [[0, 1.309, 1], [1.309, a2, -1], [a2, Math.PI, 1]]) for (let i = 1; i <= 10; i++) { const m = de + ((vers - de) * (i - 0.5)) / 10, q = (RAYON * (vers - de)) / 10; X += Math.sin(h0 + m) * q * sg; Z += Math.cos(h0 + m) * q * sg; met(de + ((vers - de) * i) / 10, sg < 0); }
    return new Bout(L, 1.7, b);
  }
  /** Est-ce que la caméra voit cet endroit ? */
  vu(p: THREE.Vector3) { const c = this.g.view.camera, q = p.clone().setY(1).project(c), d = c.position.distanceTo(p); return d < 25 || (d < 170 && q.z < 1 && Math.abs(q.x) < 1.15 && Math.abs(q.y) < 1.3); }
  /** Remet une voiture bloquée ailleurs, hors de vue. */
  replace(a: Auto) { for (let i = 0; i < 20; i++) { const r = pick(RUES), s: [number, number] = Math.random() < 0.5 ? [r[0], r[1]] : [r[1], r[0]], t = 0.2 + Math.random() * 0.6, A = NOEUDS[s[0]], B = NOEUDS[s[1]], p = new V(A[0] + (B[0] - A[0]) * t, 0, A[1] + (B[1] - A[1]) * t); if (!this.vu(p) && this.masses.every((m) => m === a || m.pos.distanceTo(p) > 14)) { a.place(s, t); return; } } }
  setQuality(low: boolean) { this.low = low; this.regle(); }
  private regle() { this.autos.forEach((a, i) => { const v = !a.vole && (!this.low || i < 2); if (a.on !== v) a.montre(v); }); }
  /** Un piéton sur le trottoir attend qu'une voiture lancée soit passée. */
  attend(p: THREE.Vector3, cap: number) { for (const a of this.autos) { if (!a.on || a.v < 2) continue; const [x, z] = a.local(p); if (z < -1 || z > a.l / 2 + a.v * 1.25 || Math.abs(x) > a.w / 2 + 2.3 || Math.abs(x) < a.w / 2 + 0.55) continue; const vers = Math.sin(cap - a.yaw) * -Math.sign(x); if (vers > 0.35) return true; } return false; }
  private n = 0;
  update(dt: number) {
    if (!this.pret) { if (++this.n > 50) this.init(); return; } const g = this.g, h = g.clock.hour, nuit = h < 7 || h > 18.8; this.masses = [...g.cars.list, ...this.autos.filter((a) => a.on), ...(this.sirene ? [this.sirene] : [])]; g.cars.tous = this.masses; let best: Auto | null = null, bd = 45; for (const a of this.autos) if (a.on) { a.update(dt, nuit); const d = a.pos.distanceTo(g.view.camera.position); if (d < bd) { bd = d; best = a; } }
    const c = g.view.camera, r = best ? new V(best.pos.x - c.position.x, 0, best.pos.z - c.position.z).normalize().dot(new V(1, 0, 0).applyQuaternion(c.quaternion)) : 0; g.sound.voisine(best ? (0.16 + (best.v / 9) * 0.5) * best.m.spec.tone : 0, best ? (1 - bd / 45) ** 2 * (g.room ? 0.25 : 1) * (0.35 + best.v / 12) : 0, r);
  }
}
