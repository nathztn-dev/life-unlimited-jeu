// Pêcher au ponton : on vise l'eau, on arme, on lance ; le bouchon plonge, on ferre, on ramène. Les gros tirent : il faut leur rendre du fil, sinon la ligne casse.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Island } from '../world/island';
import type { Item } from '../world/things';
import type { NomPlat } from '../world/assiette';
import { aPlat } from '../world/fonds';
import { sign } from '../world/facade';
import { ILE } from '../world/relief';
import { Gouttes } from '../render/embruns';
import { Fil, Ronds } from '../render/fil';
import { Canne, PRISE, TALON } from '../entities/canne';
import { wrap } from '../entities/character';

const V = THREE.Vector3, UP = new V(0, 1, 0), clamp = THREE.MathUtils.clamp, alea = (a: number, b: number) => a + Math.random() * (b - a), sm = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export type NomPoisson = 'maquereau' | 'sar' | 'barbier' | 'bar' | 'barracuda' | 'thon';
type Espece = { un: string; le: string; src: string; l: number; kg: [number, number]; /** 0 = petit, facile ; sinon sa force. */ force: number; plat: NomPlat; cuit: string; faim: number; teinte?: [number, number, number]; /** Gros poisson : porté dans les bras, demi-épaisseur du corps (m). */ gras?: number };
export const ESPECES: Record<NomPoisson, Espece> = {
  maquereau: { un: 'Un maquereau', le: 'le maquereau', src: 'peche/maquereau', l: 0.34, kg: [0.3, 0.7], force: 0, plat: 'grille_long', cuit: 'Maquereau grillé', faim: 38 },
  sar: { un: 'Un sar', le: 'le sar', src: 'peche/sar', l: 0.3, kg: [0.4, 0.9], force: 0, plat: 'grille_sar', cuit: 'Sar grillé', faim: 40 },
  barbier: { un: 'Un barbier rouge', le: 'le barbier', src: 'peche/barbier', l: 0.27, kg: [0.3, 0.6], force: 0, plat: 'grille_barbier', cuit: 'Barbier grillé', faim: 36 },
  bar: { un: 'Un bar rayé', le: 'le bar', src: 'peche/bar', l: 0.68, kg: [3, 6], force: 0.8, gras: 0.05, plat: 'grille_bar', cuit: 'Bar grillé', faim: 48 },
  barracuda: { un: 'Un barracuda', le: 'le barracuda', src: 'mer/barracuda', l: 1.12, kg: [6, 11], force: 1, gras: 0.055, plat: 'grille_long', cuit: 'Barracuda grillé', faim: 48 },
  thon: { un: 'Un thon', le: 'le thon', src: 'peche/thon', l: 0.98, kg: [13, 21], force: 1.2, gras: 0.1, plat: 'grille_thon', cuit: 'Pavé de thon grillé', faim: 52, teinte: [0.95, 1.2, 0.78] },
};
const PETITS: NomPoisson[] = ['maquereau', 'sar', 'barbier'], GROS: NomPoisson[] = ['bar', 'bar', 'barracuda', 'thon'];
export const poids = (kg: number) => (kg < 1 ? Math.round(kg * 100) * 10 + ' g' : kg.toFixed(1).replace('.', ',') + ' kg');

/** Un poisson : tête vers +z, il ondule dans l'eau et se débat dehors. */
export class Poisson {
  objet = new THREE.Group(); private u = { uNage: { value: new V() } }; private ph = 0; kg: number; e: Espece; /** Force des coups de queue. */ vif = 1;
  constructor(public nom: NomPoisson, src: { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }[]) {
    const e = (this.e = ESPECES[nom]), k = Math.random(), L = e.l; this.kg = e.kg[0] + (e.kg[1] - e.kg[0]) * k; this.objet.scale.setScalar(0.92 + k * 0.16);
    for (const { geo, mat } of src) { const m = new THREE.Mesh(geo, mat.clone()), M = m.material as THREE.MeshStandardMaterial; m.castShadow = true; if (e.teinte) M.color.setRGB(...e.teinte); M.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = 'uniform vec3 uNage;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n{ float t = clamp(.55 - position.z / ${L.toFixed(3)}, 0., 1.); transformed.x += ${L.toFixed(3)} * (t * sqrt(t) * uNage.x * sin(uNage.y + position.z * ${(5 / L).toFixed(3)}) + t * t * uNage.z); }`); }; M.customProgramCacheKey = () => 'poisson' + L; this.objet.add(m); }
  }
  bouge(dt: number, vite = 1) { this.ph += dt * vite * 9; this.u.uNage.value.set(0.13 * this.vif, this.ph, Math.sin(this.ph * 0.37) * 0.05 * this.vif); }
  /** Bouche au point donné, corps vers l'arrière de « d ». */
  bouche(p: THREE.Vector3, d: THREE.Vector3, dos = UP) { const z = d.clone().normalize(), x = dos.clone().cross(z); if (x.lengthSq() < 1e-4) x.set(1, 0, 0).cross(z); x.normalize(); this.objet.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z)); this.objet.position.copy(p).addScaledVector(z, -this.e.l * 0.47 * this.objet.scale.x); }
  jette() { this.objet.removeFromParent(); for (const m of this.objet.children) ((m as THREE.Mesh).material as THREE.Material).dispose(); }
}

type Etat = 'non' | 'tient' | 'arme' | 'vole' | 'attend' | 'touche' | 'lutte' | 'leve' | 'montre' | 'casse';
export class Peche {
  etat: Etat = 'non'; private t = 0; private canne!: Canne; private rack: THREE.Object3D[] = []; private fil!: Fil; private ronds!: Ronds; private gouttes!: Gouttes; private bouchon = new THREE.Group(); private pret: Promise<void> | null = null; private modeles = new Map<NomPoisson, { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }[]>();
  // Canne et fil
  private e = 1; private ar = 0; private coup = 0; private pli = 0; private vibre = 0; private mou = 0; private fin = new V(); private avant = new V(); private long = 0.6; private talon = 0;
  // Le lancer et l'attente
  private de = new V(); private but = new V(); private duree = 1; private poisson: Poisson | null = null; private prochain = 0; private mordille = 0; private plonge = 0; private cote = 0; private rate = 0; private goute = false; /** Clic appuyé, même un peu trop tôt. */ private veut = false; /** Manette : prochain petit coup de moulinet. */ private attire = 0; private sillage = 0;
  // Le combat
  private phi = 0; private d = 0; private prof = 0.4; private T = 0; private tire = false; private ph = 0; private E = 1; private sens = 1; private saute = -1; private rouge = 0; private cran = 0; private dMax = 14; private prises = 0; private pitie = 0; /** Depuis quand il tire (s). */ private effort = 0; private aide = 0; private dep = new V();
  // Ce qui est pêché
  private poses: { i: Item; p: Poisson; t: number }[] = []; seau: Item | null = null; private dedans: { p: Poisson; o: THREE.Object3D }[] = []; private vols: { p: Poisson; a: THREE.Vector3; b: THREE.Vector3; t: number; d: number; h: number; fin: () => void }[] = []; private fuyards: { p: Poisson; v: THREE.Vector3; t: number }[] = []; private n = 0;
  constructor(private g: Game, private ile: Island, readonly ponton: { x: number; y: number; e: number }) {}

  // ---------- Construction ----------
  async build() {
    const g = this.g, A = g.assets, { x, y, e } = this.ponton, S = this.ile.gensParent, [canne, seau] = await Promise.all([A.glb('models/peche/canne.glb'), A.glb('models/peche/seau.glb')]), W = (a: number, b: number, c: number) => new V(ILE.x + x + a, y + b, ILE.z + e + c);
    this.canne = new Canne(canne); this.canne.root.visible = false; S.add(this.canne.root); const lum = this.ile.sea.u.uLum; this.fil = new Fil(S, 46, lum); this.ronds = new Ronds(S, lum); this.gouttes = new Gouttes(this.ile.group, 260, false, lum);
    // Le râtelier : deux poteaux, deux barres, deux cannes ; le panneau au-dessus
    const G = new THREE.Group(), bois = A.mat('weathered_planks', { size: 0.9, color: new THREE.Color().setScalar(2.4) }), box = (a: number, b: number, c: number, l: number, h: number, p: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), bois); m.position.set(a, b, c); m.castShadow = m.receiveShadow = true; G.add(m); }; G.position.copy(W(0, 0, 0)); this.ile.gensParent.add(G);
    box(1.42, 0.6, 0.16, 0.08, 1.2, 0.08); box(2.72, 0.98, 0.16, 0.08, 1.96, 0.08); box(2.07, 0.34, 0.2, 1.3, 0.07, 0.05); box(2.07, 1.08, 0.2, 1.3, 0.07, 0.05); for (const a of [1.78, 2.3]) for (const c of [-0.055, 0.055]) box(a + c, 1.08, 0.255, 0.025, 0.06, 0.07); { const s = sign('Pêche', 0.62, 0.24, '#f3ead6', '#12405a'), d = sign('Pêche', 0.62, 0.24, '#f3ead6', '#12405a'); s.position.set(2.72, 1.8, 0.215); d.position.set(2.72, 1.8, 0.105); d.rotation.y = Math.PI; G.add(s, d); box(2.72, 1.8, 0.16, 0.66, 0.28, 0.06); }
    for (const a of [1.78, 2.3]) { const c = new Canne(canne).root; c.position.set(a, 0.69, 0.27); c.rotation.set(-Math.PI / 2 - 0.045, 0, a > 2 ? 0.5 : -0.3); G.add(c); this.rack.push(c); } G.updateMatrixWorld(true);
    g.things.add({ id: 'cannes', pos: W(2.04, 0.95, 0.3), reach: 2.2, sight: false, label: () => (!this.ile.on || !g.player.free || g.player.nage || g.player.held ? null : this.etat === 'non' ? 'Prendre une canne' : 'Reposer la canne'), use: () => (this.etat === 'non' ? this.prend() : this.range()) });
    // Le seau
    seau.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = m.receiveShadow = true; (m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide; } }); const p = W(1.1, 0.02, 0.55), eau = new THREE.Mesh(new THREE.CircleGeometry(0.128, 24), A.plain('#5b8a93', 0.08)); eau.rotation.x = -Math.PI / 2; eau.position.set(0, 0.19, 0); const brut = new THREE.Group(); brut.add(...aPlat(seau).map((q) => { const m = new THREE.Mesh(q.geo, q.mat); m.castShadow = m.receiveShadow = true; return m; }));
    this.seau = this.objet('seau-peche', '', { label: 'le seau', mass: 3, hollow: true }, p.x, p.y, p.z, 0.6, { obj: brut }); this.seau.obj.add(eau); g.prise(this.seau);
    // Le bouchon : rouge et blanc, antenne fine
    const prof = (P: [number, number][], c: string, r = 0.35) => { const m = new THREE.Mesh(new THREE.LatheGeometry(P.map(([a, b]) => new THREE.Vector2(a, b)), 20), A.plain(c, r)); m.castShadow = true; this.bouchon.add(m); }; prof([[0, -0.06], [0.006, -0.055], [0.022, -0.035], [0.033, -0.01], [0.035, 0.004]], '#f4f1ea'); prof([[0.035, 0.004], [0.033, 0.018], [0.022, 0.036], [0.008, 0.048], [0.004, 0.052]], '#e0301e'); prof([[0.004, 0.05], [0.004, 0.1], [0, 0.1]], '#f4f1ea'); prof([[0.0055, 0.1], [0.0055, 0.118], [0, 0.118]], '#ff6a1f'); this.bouchon.visible = false; S.add(this.bouchon);
  }
  private charge() { return (this.pret ??= Promise.all((Object.keys(ESPECES) as NomPoisson[]).map(async (n) => { const P = aPlat(await this.g.assets.glb(`models/${ESPECES[n].src}.glb`)), b = new THREE.Box3(); for (const p of P) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox!); } const k = ESPECES[n].l / (b.max.z - b.min.z), c = b.getCenter(new V()); for (const p of P) { p.geo.translate(-c.x, -c.y, -c.z); p.geo.scale(k, k, k); const m = ESPECES[n].gras; if (m) { const q = p.geo.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), e = Math.abs(x) - m * 1.15; if (e > 0) q.setXYZ(i, Math.sign(x) * (m * 1.15 + e * 0.2), q.getY(i), q.getZ(i) - e * 0.85); } } /* nageoires repliées le long du corps */ p.geo.computeBoundingSphere(); } this.modeles.set(n, P); })).then(() => {}).catch((e) => { this.pret = null; throw e; })); }
  /** Un poisson à montrer ailleurs (dans la poêle). */ exemple(n: NomPoisson) { const M = this.modeles.get(n); if (!M) { void this.charge().catch(() => {}); return null; } return new Poisson(n, M); }
  /** Un objet qui appartient à l'île : caché en ville, comme elle. */
  private objet(...a: Parameters<Game['things']['item']>) { const t = this.g.things, was = t.scene; t.scene = this.ile.gensParent; try { return t.item(...a); } finally { t.scene = was; } }
  private nouveau(n: NomPoisson) { const M = this.modeles.get(n); if (!M) return null; const p = new Poisson(n, M); this.ile.gensParent.add(p.objet); return p; }

  // ---------- Prendre et ranger la canne ----------
  private prend() { const g = this.g, p = g.player; void this.charge().catch(() => g.hud.toast('Les poissons ne sont pas arrivés, vérifie ta connexion.')); this.etat = 'tient'; this.t = 0; this.e = 1; this.ar = this.pli = this.talon = 0; this.long = 0.62; g.focus = this; this.rack[1].visible = false; this.canne.root.visible = true; this.fil.mesh.visible = this.bouchon.visible = true; g.sound.pick(); p.gestures = (dt) => this.gestes(dt); this.fin.copy(p.pos).add(new V(0, 1.6, 0)); this.avant.copy(this.fin); if (!this.prises && !this.aide) { this.aide = 1; g.hud.toast('Vise l’eau, garde le clic appuyé, puis relâche pour lancer.'); } }
  /** Repose la canne au râtelier, où qu'on soit. */
  range() { const g = this.g, p = g.player; if (this.etat === 'non') return; this.etat = 'non'; if (this.poisson) this.fuit(); if (g.focus === this) g.focus = null; p.gestures = null; p.cap = p.focale = p.cadre = null; p.char.lookAt = null; p.char.reach.r = p.char.reach.l = p.char.prise.r = p.char.prise.l = null; this.canne.root.visible = this.fil.mesh.visible = this.bouchon.visible = false; this.rack[1].visible = true; g.sound.tendu(0); g.sound.pick(); g.hud.setAim(false); }
  /** On part de l'île : la canne et le seau restent au ponton, le poisson tenu aussi. */
  quitte() { this.range(); const p = this.g.player, i = p.held, s = this.seau; if (i && (i === s || this.poses.some((q) => q.i === i))) { p.held = null; i.setHeld(false); if (i !== s) this.poses.filter((q) => q.i === i).forEach((q) => this.oublie(q)); } if (s) s.place(s.spawn, s.spawnQ); }
  private va(e: Etat) { this.etat = e; this.t = 0; }

  // ---------- Commandes ----------
  /** Où tomberait le bouchon : là où on regarde, entre 5 et 17 mètres. */
  private vise() { const g = this.g, c = g.view.camera, p = g.player.pos, d = new V(0, 0, -1).applyQuaternion(c.quaternion), o = c.position, t = d.y < -0.02 ? -o.y / d.y : 99, q = o.clone().addScaledVector(d, Math.min(t, 40)).sub(p).setY(0), l = q.length(); return q.multiplyScalar(clamp(l, 5, 15) / (l || 1)).add(p).setY(0); }
  /** L'eau où l'on peut pêcher : assez de fond, et rien au-dessus. */
  private eau(x: number, z: number) { const w = this.ile.eau(x, z); return w && w.calme - w.fond > 0.55 && (this.g.physics.groundY(x, z, 2.5) ?? -9) < w.calme - 0.2 ? w : null; }
  controls() {
    const g = this.g, I = g.input, H = g.hud, E = I.hit('KeyE'), clic = I.hit('Mouse0') || (this.etat === 'touche' && I.moulin > 1), bas = I.is('Mouse0'); H.setAim(false);
    if (this.etat === 'tient') {
      const t = this.t > 0.25 ? g.findTarget() : null; H.setAim(!!t); H.setKeys(t ? [['Clic', t.label() ?? '']] : [['Maintenir', 'Armer'], ['Relâcher', 'Lancer'], ['E', 'Ranger la canne']]); if (E && (!t || t.id === 'cannes')) { this.range(); return; } if (E && t) { this.range(); t.use(); return; } if (clic) this.veut = true; else if (!bas) this.veut = false; if (!this.veut || this.t < 0.2) return; this.veut = false;
      if (t) { if (t.id !== 'cannes') this.range(); t.use(); return; } this.va('arme');
    } else if (this.etat === 'arme') { H.setKeys([['Relâcher', 'Lancer']]); if (!bas && this.t > 0.32) this.lance(); }
    else if (this.etat === 'attend') { H.setKeys([['Clic', 'Agiter le bouchon'], ['E', 'Ramener la ligne']]); if (E) this.rembobine(); else if (clic) this.agite(); else if (I.moulin > 0.35 && !this.goute && this.t > this.attire) { this.attire = this.t + 0.9; this.agite(); } }
    else if (this.etat === 'touche') { H.setKeys([['Clic', 'Ferrer !']]); H.setAim(true); if (clic) this.ferre(); }
    else if (this.etat === 'lutte') { const gros = this.poisson!.e.force > 0; H.setKeys(!gros ? [['Maintenir', 'Ramener']] : this.tire ? [['Relâcher', 'Il tire, laisse-lui du fil !']] : [['Maintenir', 'Ramener']]); }
    else if (this.etat === 'montre') { H.setKeys([['Clic', 'Garder'], ['Clic droit', 'Relâcher']]); if (this.t > 0.45) { if (clic || I.hit('KeyE')) this.garde(); else if (I.hit('Mouse2')) this.rend(); } }
    else H.setKeys([]);
  }

  private lance() { const g = this.g; this.va('vole'); this.but.copy(this.vise()); this.de.copy(this.fin); this.duree = 0.62 + this.but.distanceTo(g.player.pos) * 0.028; this.vibre = 1; g.sound.fouet(); }
  private pose() {
    const g = this.g, w = this.ile.eau(this.but.x, this.but.z), ok = this.eau(this.but.x, this.but.z); if (!ok) { this.but.y = Math.max(g.physics.groundY(this.but.x, this.but.z, 2.5) ?? 0, w?.y ?? -9); g.sound.thud(0.6); g.hud.hint(w ? 'Il n’y a pas assez de fond ici.' : 'Vise l’eau, plus loin.'); this.rembobine(); return; }
    if (ok.d === -9 && ok.calme > 0.5) { g.sound.goutte(); g.hud.toast('Aucun poisson dans la piscine… essaie plutôt le ponton.'); this.rembobine(); return; }
    this.va('attend'); this.attire = 0; this.dMax = Math.max(9, this.but.distanceTo(g.player.pos)); this.mou = 0.5; this.rate = 0; this.goute = false; this.prochain = this.prises ? alea(3.2, 6.5) : 3; if (this.pitie) this.prochain = 2.6; this.but.y = ok.y; this.ronds.pose(this.but, 0.75, 1.5); this.ronds.pose(this.but, 0.4, 1, 0.7); this.gicle(this.but, 14, 0.5); g.sound.goutte(1.4);
  }
  /** Choisit qui vient voir : le premier est toujours petit ; plus on lance loin, plus il y a de gros. */
  private qui(): NomPoisson { const loin = this.but.distanceTo(this.g.player.pos), gros = !!this.prises && Math.random() < 0.18 + Math.max(0, loin - 6) * 0.03; const T = (gros ? GROS : PETITS).filter((n) => this.modeles.has(n)), L = T.length ? T : [...this.modeles.keys()]; return L[Math.floor(Math.random() * L.length)]; }
  private agite() { this.plonge = Math.max(this.plonge, 0.045); this.ronds.pose(this.but, 0.35, 0.9, 0.7); this.g.sound.goutte(0.6); this.coup = 0.25; if (this.poisson && this.goute) { this.goute = false; this.prochain = this.t + 2.4; this.g.hud.hint('Trop tôt : attends que le bouchon plonge.'); } else if (!this.poisson && this.rate < 3) { this.rate++; this.prochain -= 0.5; } }
  private ferre() { const g = this.g, P = this.poisson!; this.va('lutte'); this.coup = 1; const q = this.but.clone().sub(g.player.pos); this.phi = Math.atan2(q.x, q.z); this.d = Math.hypot(q.x, q.z); this.T = 0.3; this.E = 1; this.tire = false; this.ph = P.e.force ? alea(0.7, 1.2) : 9; this.saute = -1; this.rouge = 0; this.prof = 0.4; this.sens = Math.random() < 0.5 ? -1 : 1; this.gicle(this.but, 30, 1); this.ronds.pose(this.but, 1.1, 1.3); g.sound.splash(); g.sound.goutte(1.5); if (P.e.force && this.aide < 3) { this.aide++; g.hud.toast('C’est un gros ! Quand il tire, relâche. Quand il fatigue, ramène.'); } }
  private rembobine() { if (this.poisson) this.fuit(); this.de.copy(this.bouchon.position); this.va('leve'); this.g.sound.cran(); }
  private fuit() { const P = this.poisson; if (!P) return; const a = Math.random() * 6.28; this.poisson = null; this.fuyards.push({ p: P, v: new V(Math.sin(a) * 2.4, -0.35, Math.cos(a) * 2.4), t: 0 }); }
  private casse() { const g = this.g; g.sound.casse(); g.input.vibre(1, 0.6, 260); g.sound.tendu(0); this.fuit(); this.pitie++; this.vibre = 1.6; this.va('casse'); g.hud.toast(this.pitie > 1 ? 'La ligne a cassé… il reviendra, relance !' : 'La ligne a cassé ! Relâche dès qu’elle devient rouge.'); }

  /** On le garde : dans le seau s'il est petit et que le seau est près, sinon à tes pieds. */
  private garde() {
    const g = this.g, P = this.poisson!, p = g.player.pos, s = this.seau; this.poisson = null; this.va('tient'); this.pend(); g.needs.add('plaisir', 6);
    if (s && !P.e.force && !s.held && !s.eaten && s.upright && this.dedans.length < 8 && s.aim.distanceTo(p) < 9 && Math.abs(s.aim.y - p.y) < 1.5) { this.vol(P, s.aim.clone().add(new V(0, 0.12, 0)), 0.55, 0.5, () => { this.auSeau(P); g.sound.goutte(1.6); g.sound.thud(0.5); }); return; } this.aTerre(P);
  }
  private aTerre(P: Poisson) { const g = this.g, p = g.player, a0 = p.facing; let q = p.pos.clone(); for (const a of [0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.5, -2.5, 3.14]) { const x = p.pos.x + Math.sin(a0 + a) * 1.05, z = p.pos.z + Math.cos(a0 + a) * 1.05, y = g.physics.groundY(x, z, p.pos.y + 0.6); if (y !== null && Math.abs(y - p.pos.y) < 0.25) { q = new V(x, y, z); break; } } this.vol(P, q.add(new V(0, 0.12, 0)), P.e.force ? 0.8 : 0.5, P.e.force ? 0.5 : 0.35, () => this.chose(P)); }
  private rend() { const g = this.g, P = this.poisson!; this.poisson = null; this.va('tient'); this.pend(); g.needs.add('plaisir', 4); this.vol(P, this.but.clone().setY(-0.1), 0.6, 0.4, () => { this.gicle(P.objet.position, 26, 0.9); this.ronds.pose(P.objet.position.clone().setY(0), 0.9, 1.2); g.sound.splash(); this.fuyards.push({ p: P, v: new V(Math.sin(this.phi) * 2, -0.3, Math.cos(this.phi) * 2), t: 0 }); }); }
  private vol(p: Poisson, b: THREE.Vector3, d: number, h: number, fin: () => void) { this.vols.push({ p, a: p.objet.position.clone(), b, t: 0, d, h, fin }); }
  private pend() { this.long = 0.62; this.fin.copy(this.canne.bout()).y -= 0.62; this.avant.copy(this.fin); }

  // ---------- Les poissons pêchés ----------
  /** Couché sur le flanc, en travers : un vrai objet qu'on prend, qu'on pose, qu'on lance. */
  private chose(P: Poisson, ou = P.objet.position.clone(), angle = this.g.player.facing) {
    const g = this.g, o = new THREE.Group(), k = P.objet; k.removeFromParent(); k.position.set(0, 0, 0); k.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(0, 1, 0), new V(0, 0, -1), new V(-1, 0, 0))); P.vif = 1; o.add(k); const i = this.objet('poisson-' + ++this.n, '', { label: P.e.le, mass: Math.min(8, Math.max(0.4, P.kg)), long: P.e.gras }, ou.x, ou.y, ou.z, angle, { obj: o }); g.prise(i); this.poses.push({ i, p: P, t: 0 }); g.sound.thud(P.e.force ? 3 : 1); if (this.poses.length > 8) { const v = this.poses.find((q) => !q.i.held); if (v) this.oublie(v); }
  }
  private oublie(q: { i: Item; p: Poisson }) { this.g.things.remove(q.i); q.p.jette(); this.poses = this.poses.filter((x) => x !== q); }
  private auSeau(P: Poisson) { const n = this.dedans.length, a = n * 2.4 + 0.4, o = P.objet; o.removeFromParent(); this.seau!.obj.add(o); const L = P.e.l * o.scale.x; P.vif = 0; P.bouge(0); o.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2 - 0.3 - (n % 3) * 0.08, a, 0, 'YXZ')); const d = new V(0, 0, 1).applyQuaternion(o.quaternion); o.position.set(Math.sin(a) * 0.035, 0.05, Math.cos(a) * 0.035).addScaledVector(d, -L * 0.5); this.dedans.push({ p: P, o }); }
  /** Poissons que contient ce qu'on porte. */
  contenu(i: Item | null) { return !i ? [] : i === this.seau ? this.dedans.map((q) => q.p) : this.poses.filter((q) => q.i === i).map((q) => q.p); }
  /** On les donne : ils quittent la main ou le seau. */
  donne(i: Item) { const L = this.contenu(i).map((p) => p.nom); if (i === this.seau) { for (const q of this.dedans) q.p.jette(); this.dedans = []; } else { const q = this.poses.find((x) => x.i === i); this.g.player.held = null; if (q) this.oublie(q); } return L; }
  get data() { return this.dedans.map((q) => q.p.nom); }
  load(L: NomPoisson[]) { if (!L.length) return; void this.charge().then(() => { for (const n of L.slice(0, 8)) { const P = this.modeles.has(n) && this.nouveau(n); if (P) this.auSeau(P); } }).catch(() => {}); }

  // ---------- Chaque image, canne en main ----------
  private gestes(dt: number) {
    const g = this.g, p = g.player, C = p.char, c = this.canne, bas = g.input.is('Mouse0') || g.input.moulin > 0.65, E = this.etat; this.t += dt; const eloigne = E === 'attend' || E === 'touche' || E === 'lutte' || E === 'vole'; const cible = E === 'lutte' ? this.fin : this.but, cap = eloigne ? Math.atan2(cible.x - p.pos.x, cible.z - p.pos.z) : null; p.cap = cap ?? p.camYaw + Math.PI; p.focale = E === 'attend' || E === 'touche' ? 38 : E === 'lutte' ? 42 : E === 'montre' || E === 'leve' ? 38 : null; p.cadre = E === 'lutte' || E === 'touche' || E === 'attend' ? 0.95 : E === 'montre' || E === 'leve' ? 0.6 : null;
    if (eloigne && cap !== null) { const dv = wrap(cap + Math.PI - p.camYaw), bord = E === 'lutte' ? 0.16 : 0.42; if (Math.abs(dv) > bord && Math.abs(g.input.mouseX) < 1) p.camYaw += (dv - Math.sign(dv) * bord) * (1 - Math.exp(-dt * 1.8)); }
    if (E === 'attend' || E === 'touche') this.attente(dt); else if (E === 'lutte') this.combat(dt, bas); else if (E === 'casse' && this.t > 0.95) { this.va('tient'); this.pend(); }
    // Position de la canne
    const e = this.etat, P = this.poisson, force = e === 'lutte' ? this.T : 0, vise = e === 'arme' ? 2.3 : e === 'vole' ? (this.t < 0.2 ? 0.3 : 0.62) : e === 'attend' || e === 'touche' ? 0.5 : e === 'lutte' ? 0.95 - force * 0.32 + (bas ? 0.08 : 0) : e === 'leve' || e === 'montre' ? 1.08 : 1; this.coup *= Math.exp(-dt * 5); this.e += (vise + this.coup * 0.5 - this.e) * (1 - Math.exp(-dt * (e === 'vole' && this.t < 0.2 ? 17 : e === 'arme' ? 8 : 6)));
    this.ar += ((e === 'arme' ? 1 : 0) - this.ar) * (1 - Math.exp(-dt * (e === 'vole' ? 13 : 9))); this.talon += ((e === 'arme' || e === 'vole' ? 1 : 0) - this.talon) * (1 - Math.exp(-dt * 10));
    const h = C.look.height, f = new V(Math.sin(p.facing), 0, Math.cos(p.facing)), r = f.clone().cross(UP), D = f.clone().multiplyScalar(Math.cos(this.e)).addScaledVector(UP, Math.sin(this.e)).addScaledVector(r, e === 'tient' ? 0.1 : 0.02).normalize(), x = UP.clone().multiplyScalar(Math.cos(this.e)).addScaledVector(f, -Math.sin(this.e)).cross(D).normalize(), y = D.clone().cross(x), main = p.pos.clone().setY(C.root.position.y).addScaledVector(r, 0.15 + this.ar * 0.07).addScaledVector(f, 0.33 - this.ar * 0.2 + this.coup * -0.06).addScaledVector(UP, (1.04 + this.ar * 0.42 + this.coup * 0.08) * h);
    c.root.position.copy(main).addScaledVector(D, -PRISE); c.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, D));
    // La canne plie du côté où ça tire ; après un lancer ou une casse, elle vibre
    this.vibre *= Math.exp(-dt * 3.4); let a = 0, u = 0, v = 1; const B = c.root.position.clone().addScaledVector(D, 1.576); if (e === 'lutte' || (e === 'leve' && P) || e === 'montre') { const q = this.fin.clone().sub(B).normalize(), s = Math.sqrt(Math.max(0, 1 - q.dot(D) ** 2)); u = q.dot(x); v = q.dot(y); a = s * (e === 'lutte' ? 0.35 + force * 1.25 : 0.25 + Math.min(0.5, P!.kg * 0.25)); if (this.tire && e === 'lutte') a += Math.sin(this.t * 31) * 0.05 * force; } else if (e === 'touche') { a = 0.28 + Math.sin(this.t * 24) * 0.07; v = -1; } else if (this.vibre > 0.02) { a = this.vibre * Math.cos(this.t * 17) * 0.85; } else { a = 0.05; v = -1; }
    const k = 1 - Math.exp(-dt * 16); this.pli += (a - this.pli) * (e === 'vole' || e === 'casse' ? 1 : k); if (a) this.sensP.lerp(new THREE.Vector2(u, v), this.vibre > 0.02 && e !== 'lutte' ? 1 : k); c.plie(this.pli, this.sensP.x, this.sensP.y); c.root.updateMatrixWorld(true);
    // Les mains : la droite serre la poignée, la gauche tient la manivelle (ou le talon pour lancer)
    const G = c.point(PRISE), F = f.clone().multiplyScalar(Math.sin(this.e)).addScaledVector(UP, -Math.cos(this.e)).addScaledVector(D, 0.5).normalize(), gr = r.clone().negate(); C.reach.r = G.clone().addScaledVector(F, -0.088).addScaledVector(r, 0.034); C.prise.r = { doigts: F, paume: gr, plis: [0.75, 0.8, 0.95, 1.05, 1.1] };
    const K = c.bouton(), T = c.point(TALON), Fl = f.clone().addScaledVector(UP, -0.35).addScaledVector(r, 0.35).normalize(), Ft = D.clone().cross(gr).negate().addScaledVector(D, 0.3).normalize(); const ma = K.addScaledVector(Fl, -0.105).addScaledVector(r, -0.03), mb = T.addScaledVector(Ft, -0.085).addScaledVector(r, -0.035); C.reach.l = ma.lerp(mb, this.talon); C.prise.l = { doigts: Fl.lerp(Ft, this.talon).normalize(), paume: r.clone(), plis: [0.75, 0.85, 0.95, 1, 1.05] };
    C.lookAt = eloigne || e === 'montre' ? this.fin : null; this.ligne(dt);
  }
  private sensP = new THREE.Vector2(0, 1);

  /** Le bout du fil : bouchon qui pend, qui vole, qui flotte, ou poisson. Puis on dessine le fil. */
  private ligne(dt: number) {
    const g = this.g, e = this.etat, S = this.canne.bout(), b = this.bouchon, P = this.poisson, dist = g.view.camera.position.distanceTo(b.position); let mou = 0; b.visible = e !== 'casse'; b.scale.setScalar(clamp(dist / 6, 1, 2.6)); const pendule = () => { const q = this.fin.clone(), v = q.clone().sub(this.avant).multiplyScalar(Math.exp(-dt * 0.9)); this.avant.copy(q); this.fin.add(v).y -= 9.8 * dt * dt; const l = this.fin.clone().sub(S), m = l.length(); if (m > this.long) this.fin.copy(S).addScaledVector(l, this.long / m); };
    if (e === 'tient' || e === 'arme') { pendule(); b.position.copy(this.fin); b.quaternion.setFromUnitVectors(UP, S.clone().sub(this.fin).normalize()); }
    else if (e === 'vole') { const k = clamp((this.t - 0.1) / this.duree, 0, 1); if (this.t < 0.1) { pendule(); this.de.copy(this.fin); b.position.copy(this.fin); } else { b.position.lerpVectors(this.de, this.but, k).y += Math.sin(k * Math.PI) * (1.2 + this.duree * 1.3); this.fin.copy(b.position); mou = -0.5 * k; if (Math.random() < 0.5) g.sound.cran(0.35); if (k >= 1) this.pose(); } b.rotation.set(this.t * 9, 0, this.t * 5); }
    else if (e === 'attend' || e === 'touche') { this.mou += (0.32 - this.mou) * dt * 0.8; mou = this.mou; b.position.copy(this.but); b.rotation.set(Math.sin(this.t * 1.3) * 0.12, 0, 0.1 + Math.sin(this.t * 1.7) * 0.1 + this.plonge * 2); this.fin.copy(this.but).y += 0.05 * b.scale.x; }
    else if (e === 'lutte') { mou = Math.max(0, 0.3 - this.T) * 0.6; const u = S.clone().sub(this.fin).normalize(); b.position.copy(this.fin).addScaledVector(u, 0.9); b.quaternion.setFromUnitVectors(UP, u); }
    else if (e === 'leve') { const k = sm(this.t / (P ? 0.6 : 0.55)), au = S.clone().add(new V(0, -this.long, 0)); if (P) { this.long = 0.62 + P.e.l * 0.2; this.fin.lerpVectors(this.dep, au, k).y += Math.sin(k * Math.PI) * 0.25; b.position.copy(S).lerp(this.fin, 0.45); P.vif = 1.5; P.bouge(dt, 2.6); P.bouche(this.fin, S.clone().sub(this.fin).lerp(new V(0, 1, 0), 0.5)); if (Math.random() < 0.5) this.gicle(P.objet.position, 2, 0.25); if (this.t > 0.6) this.sort(); } else { this.long = 0.62; b.position.lerpVectors(this.de, au, k); this.fin.copy(b.position); if ((this.cran -= dt) < 0) { this.cran = 0.05; g.sound.cran(0.7); this.canne.tourne(0.8); } if (this.t > 0.55) { this.va('tient'); this.avant.copy(this.fin); } } }
    else if (e === 'montre' && P) { pendule(); const u = S.clone().sub(this.fin).normalize(); b.position.copy(S).lerp(this.fin, 0.5); b.quaternion.setFromUnitVectors(UP, u); P.vif = Math.max(0.12, P.vif * Math.exp(-dt * 0.55)); P.bouge(dt, 1 + P.vif * 1.6); if (P.vif > 0.5 && Math.random() < dt * 5) this.fin.addScaledVector(new V(alea(-1, 1), 0, alea(-1, 1)), 0.025); const cam = g.view.camera.position.clone().sub(this.fin).setY(0).normalize(); P.bouche(this.fin, u, UP.clone().cross(cam).applyAxisAngle(UP, Math.sin(this.t * 0.9) * 0.5)); }
    else if (e === 'casse') { this.fin.copy(S).add(new V(0, -0.45, 0)); }
    const E = this.fin, L = this.canne.passe(), w = this.ile.eau(E.x, E.z), sol = e === 'attend' || e === 'touche' ? (w?.y ?? 0) + 0.012 : -99; for (let i = 1; i <= 40; i++) { const k = i / 40, q = S.clone().lerp(E, k); q.y -= mou * 4 * k * (1 - k) * (0.4 + 0.6 * k) * Math.min(1, S.distanceTo(E) * 0.2) * 2.4; if (q.y < sol && k > 0.3) q.y = sol; L.push(q); }
    const c = this.fil.u.uCoul.value, r = this.etat === 'lutte' && P!.e.force ? this.rouge : 0; c.setRGB(1, 1 - 0.86 * sm(r), 1 - 0.95 * sm(r * 1.6)); this.fil.u.uAl.value = 0.62 + 0.38 * r; this.fil.trace(L, g.view.gl); this.fil.u.uEp.value *= 1 + r * 0.9; if (this.etat !== 'non' && this.fil.mesh.visible === false) this.fil.mesh.visible = true;
  }

  /** Le bouchon attend : un poisson s'approche, mordille, puis il plonge. */
  private attente(dt: number) {
    const g = this.g, w = this.ile.eau(this.but.x, this.but.z), reste = this.prochain - this.t; if (!w || this.but.distanceTo(g.player.pos) > 25) { this.rembobine(); return; } const e = this.etat;
    if (e === 'attend' && !this.poisson && reste < 2.6 && this.modeles.size) { this.poisson = this.nouveau(this.qui()); this.cote = Math.random() * 6.28; }
    const P = this.poisson; this.plonge *= Math.exp(-dt * 7);
    if (P) { const k = e === 'touche' ? 0 : sm((reste - 0.1) / 2.5), a = this.cote + k * 1.4, l = 0.03 + k * 5, y = Math.max(w.fond + 0.12, w.y - 0.22 - k * 0.7 - (e === 'touche' ? 0.3 : 0)), q = new V(this.but.x + Math.sin(a) * l, y, this.but.z + Math.cos(a) * l), d = new V(-Math.sin(a), 0.12, -Math.cos(a)); P.vif = 0.8; P.bouge(dt, k > 0.02 ? 1.3 : 0.5); P.bouche(q, d); if (k > 0.03 && (this.sillage -= dt) < 0) { this.sillage = 0.16; this.ronds.pose(q.clone().setY(w.y), 0.3 + P.e.l * 0.45, 0.9, 0.55); } }
    if (e === 'attend') {
      if (P && reste <= 0) { this.mordille -= dt; if (!this.goute) { this.goute = true; this.mordille = alea(0.9, 1.7); this.cran = 0.1; } // il goûte
        if ((this.cran -= dt) < 0 && this.mordille > 0.25) { this.cran = alea(0.32, 0.5); this.plonge = 0.05; this.ronds.pose(this.but, 0.4, 0.9, 0.8); g.sound.goutte(0.7); g.input.vibre(0, 0.35, 90); this.coup = 0.06; }
        if (this.mordille <= 0) { this.va('touche'); this.ronds.pose(this.but, 0.9, 1.1); this.ronds.pose(this.but, 0.5, 0.8); g.input.vibre(0.5, 0.9, 260); this.gicle(this.but, 18, 0.6); g.sound.goutte(1.6); g.sound.splash(); if (this.aide < 2 && !this.prises) { this.aide = 2; g.hud.toast('Ça mord : clique !'); } } }
    } else { this.plonge = Math.max(this.plonge, 0.2 + Math.sin(this.t * 19) * 0.03); if (Math.random() < dt * 5) this.ronds.pose(this.but, 0.5, 0.8, 0.7); const large = 1.75 + (this.prises < 3 ? 0.7 : 0) + this.pitie * 0.2; if (this.t > large) { this.va('attend'); this.rate = 0; this.goute = false; this.prochain = alea(2.6, 3.6); this.cote = Math.random() * 6.28; g.hud.hint('Raté, mais il va revenir.'); } }
    this.but.y += (w.y - this.plonge * this.bouchon.scale.x - this.but.y) * (1 - Math.exp(-dt * 14));
  }

  /** Le combat. Petit : on ramène. Gros : il alterne coups de force et repos. */
  private combat(dt: number, bas: boolean) {
    const g = this.g, P = this.poisson!, f = P.e.force, p = g.player.pos, ox = this.d; let v = 0; this.E = Math.max(0, this.E - dt * 0.05);
    if (!f) { v = bas ? -3.1 : this.d < this.dMax ? 0.35 : 0; this.T += ((bas ? 0.4 + Math.sin(this.t * 7) * 0.08 : 0.14) - this.T) * (1 - Math.exp(-dt * 8)); }
    else {
      if ((this.ph -= dt) < 0) { this.tire = !this.tire && this.E > 0.08; this.effort = 0; this.ph = this.tire ? alea(1.6, 2.4) * (0.65 + 0.35 * this.E) : alea(1.7, 2.7) + (1 - this.E) * 1.4; if (this.tire) { this.sens *= Math.random() < 0.6 ? -1 : 1; this.E -= 0.09; if (this.d > 4.5 && Math.random() < 0.4) { this.saute = 0; this.gicle(this.fin, 60, 1.4); g.sound.splash(); } } }
      if (this.tire) { v = bas ? -0.1 : 1.5 * f * (this.d < this.dMax + 5 ? 1 : 0.1); this.effort += dt; if (bas) { if (this.effort > 0.25) this.T += (dt * 0.47 * f) / (1 + 0.55 * this.pitie); } else this.T += (0.36 - this.T) * (1 - Math.exp(-dt * 7)); } else { v = bas ? -2 : 0; this.T += ((bas ? 0.45 : 0.12) - this.T) * (1 - Math.exp(-dt * 4)); }
      this.rouge += (sm((this.T - 0.5) / 0.45) - this.rouge) * (1 - Math.exp(-dt * 12)); if (this.T >= 1.02) { this.casse(); return; }
    }
    // Il va et vient, sans passer sous le ponton
    const lat = (f ? (this.tire ? 2.2 * f : 0.7) : 1) * this.sens; if (Math.random() < dt * 0.35) this.sens *= -1; let ph = this.phi + (lat * dt) / Math.max(3, this.d), d = this.d + v * dt; const libre = (a: number, l: number) => this.eau(p.x + Math.sin(a) * l, p.z + Math.cos(a) * l); if (!libre(ph, d)) { this.sens *= -1; ph = this.phi; } if (!libre(ph, d)) { if (v < 0) { this.arrive(); return; } d = this.d; } this.phi = ph; this.d = d; if (d < 2.2) { this.arrive(); return; }
    const x = p.x + Math.sin(ph) * d, z = p.z + Math.cos(ph) * d, w = this.ile.eau(x, z); if (!w) return; this.prof += ((this.tire && !bas ? 1 : 0.28) - this.prof) * dt * 1.5; let y = Math.max(w.fond + 0.15, w.y - this.prof), dy = 0; if (this.saute >= 0) { this.saute += dt / 0.95; const s = this.saute; y = w.y - 0.25 + 4.6 * s * (1 - s); dy = (1 - 2 * s) * 2.4; if (s >= 1) { this.saute = -1; this.gicle(new V(x, w.y, z), 80, 1.6); this.ronds.pose(new V(x, w.y, z), 1.6, 1.5); g.sound.plouf(0.35); } }
    this.fin.set(x, y, z); const surf = new V(x, w.y, z); P.vif = this.tire ? 1.5 : 0.9; P.bouge(dt, this.tire ? 2.6 : 1.5); const va = new V(Math.cos(ph) * lat, dy, -Math.sin(ph) * lat).addScaledVector(new V(-Math.sin(ph), 0, -Math.cos(ph)), this.tire ? -1.4 : 1.6); P.bouche(this.fin, va); if (y > w.y - 0.45) { if (Math.random() < dt * (this.tire ? 26 : 9)) this.gicle(surf, 5, this.tire ? 1 : 0.55); if (Math.random() < dt * 3.5) this.ronds.pose(surf, this.tire ? 0.9 : 0.6, 1.1, 0.8); }
    // Moulinet : il tourne dans un sens ou dans l'autre
    const tour = ox - this.d; this.canne.tourne(bas && !this.tire ? dt * 13 : 0); if ((this.cran -= Math.abs(tour) * 1.7 + (bas ? dt * 0.8 : 0)) < 0) { this.cran = 0.11; g.sound.cran(this.tire && !bas ? 1.3 : 0.8); } g.sound.tendu(f ? this.T : this.T * 0.4);
    // Manette : il se sent dans les mains ; pousser le stick gauche à l'opposé le fatigue
    if (this.tire) g.input.vibre(0.15 + this.T * 0.75, 0.3 + this.T * 0.4, 130); if (f && this.tire && g.input.contre * Math.sign(lat) > 0.35) { this.E = Math.max(0, this.E - dt * 0.12); this.ph -= dt * 0.45; }
  }
  private arrive() { const P = this.poisson!, g = this.g; this.dep.copy(this.fin); this.but.copy(this.fin).setY(0); g.sound.tendu(0); g.sound.splash(); this.gicle(this.fin.clone().setY(0), P.e.force ? 90 : 36, P.e.force ? 1.5 : 1); this.ronds.pose(this.fin.clone().setY(0), 1.4, 1.4); this.tire = false; this.prises++; this.pitie = 0; const dit = `${P.e.un} de ${poids(P.kg)} !`; g.hud.toast(dit); if (P.e.force) { this.poisson = null; this.va('tient'); this.pend(); g.needs.add('plaisir', 12); this.aTerre(P); if (this.aide < 9) { this.aide = 9; setTimeout(() => g.hud.toast('Prends-le dans tes bras et porte-le à la cuisine de l’hôtel.'), 1800); } } else this.va('leve'); }
  private sort() { this.va('montre'); this.avant.copy(this.fin); this.poisson!.vif = 1.3; this.g.needs.add('plaisir', 5); }

  private gicle(p: THREE.Vector3, n: number, f: number) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = Math.random() * 1.1 * f; this.gouttes.jet(p.x - ILE.x, p.y + 0.03, p.z - ILE.z, Math.cos(a) * s, (0.7 + Math.random() * 1.9) * f, Math.sin(a) * s, 0.008 + Math.random() * 0.016, 0.45 + Math.random() * 0.35); } }

  // ---------- Chaque image, toujours ----------
  update(dt: number, live: boolean) {
    const g = this.g, p = g.player; this.gouttes.update(dt, g.view.gl, g.view.camera); this.ronds.update(dt); if (this.etat !== 'non' && (!p.free || p.nage || p.ride || p.held || !this.ile.on || g.focus !== this)) this.range(); if (!live) return;
    for (const v of [...this.vols]) { v.t += dt / v.d; const k = Math.min(1, v.t), o = v.p.objet; o.position.lerpVectors(v.a, v.b, k).y += Math.sin(k * Math.PI) * v.h; o.rotateX(dt * 4); v.p.vif = 1.4; v.p.bouge(dt, 2.4); if (k >= 1) { this.vols = this.vols.filter((q) => q !== v); v.fin(); } }
    for (const q of [...this.fuyards]) { q.t += dt; q.p.objet.position.addScaledVector(q.v, dt); q.p.objet.position.y = Math.min(q.p.objet.position.y, -0.25); q.p.vif = 1.2; q.p.bouge(dt, 2.4); q.p.objet.quaternion.setFromUnitVectors(new V(0, 0, 1), q.v.clone().normalize()); if (q.t > 2.2) { q.p.jette(); this.fuyards = this.fuyards.filter((x) => x !== q); } }
    // Par terre, il se débat un moment ; jeté à l'eau, il repart
    for (const q of [...this.poses]) { const { i, p: P } = q, o = i.obj.position; q.t += dt; const vie = Math.max(0, 1 - q.t / 9); P.vif = vie * 1.1; if (vie > 0) P.bouge(dt, 0.6 + vie * 2); if (!i.held && vie > 0.25 && Math.random() < dt * 3.2 * vie) { const m = i.mass; i.body.applyImpulse({ x: 0, y: m * (1 + Math.random() * 0.8), z: 0 }, true); i.body.applyTorqueImpulse({ x: (Math.random() - 0.5) * m * 0.03, y: (Math.random() - 0.5) * m * 0.06, z: (Math.random() - 0.5) * m * 0.03 }, true); g.sound.thud(0.8); } const w = i.held ? null : this.ile.eau(o.x, o.z); if (w && o.y < w.y - 0.05 && w.y - w.fond > 0.3) { this.gicle(o.clone().setY(w.y), 40, 1.1); this.ronds.pose(o.clone().setY(w.y), 1.2, 1.3); g.sound.splash(); const at = o.clone(), a = Math.random() * 6.28; P.objet.removeFromParent(); this.poses = this.poses.filter((x) => x !== q); g.things.remove(i); this.ile.gensParent.add(P.objet); P.objet.position.copy(at); this.fuyards.push({ p: P, v: new V(Math.sin(a) * 2, -0.25, Math.cos(a) * 2), t: 0 }); } }
    // Le seau renversé se vide
    const s = this.seau; if (s && this.dedans.length && !s.held && !s.upright) { const L = this.dedans; this.dedans = []; L.forEach((q, k) => { const at = s.aim.clone().add(new V(Math.sin(k * 2.4) * 0.3, 0.15 + k * 0.05, Math.cos(k * 2.4) * 0.3)); q.o.scale.copy(q.p.objet.scale); this.chose(q.p, at, k); }); }
    if (s && !s.held) { const w = this.ile.eau(s.obj.position.x, s.obj.position.z); if (w && s.obj.position.y < w.y - 0.3) s.place(s.spawn, s.spawnQ); }
  }
}
