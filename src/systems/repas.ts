// Manger au restaurant de l'hôtel : la carte, le service, et le vrai geste. On appuie, la fourchette se plante ; on relâche, elle va à la bouche.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Vacancier } from '../entities/vacancier';
import { HAND, PEN, Surface, layout, write, type Zone } from '../ui/surface';
import { Assiette, oublie, prepare, type NomPlat } from '../world/assiette';
import type { Lamp } from '../render/lighting';
import { Errand } from './errand';
import type { Cuisine } from '../world/cuisine';
import { ESPECES } from './peche';

const V = THREE.Vector3, UP = new V(0, 1, 0), clamp = THREE.MathUtils.clamp, sm = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
type Mets = { id: string; plat?: NomPlat; nom: string; detail?: string; dit?: string; faim?: number; jus?: string; soif?: number };
const CARTE: { titre: string; mets: Mets[] }[] = [
  { titre: 'Pour commencer', mets: [{ id: 'salade', plat: 'salade', nom: 'Salade du jardin', detail: 'feta, œuf, croûtons', dit: 'La salade du jardin.', faim: 18 }] },
  { titre: 'Les plats', mets: [{ id: 'saumon', plat: 'saumon', nom: 'Saumon grillé', detail: 'purée de patate douce, citron', dit: 'Le saumon grillé et sa purée de patate douce.', faim: 45 }, { id: 'poulet', plat: 'poulet', nom: 'Poulet épicé', detail: 'riz parfumé, citron vert', dit: 'Le poulet épicé, avec son riz.', faim: 45 }] },
  { titre: 'Le dessert', mets: [{ id: 'tarte', plat: 'tarte', nom: 'Tarte aux fruits rouges', detail: 'fraises, framboises, crème', dit: 'Et la tarte aux fruits rouges !', faim: 20 }] },
  { titre: 'À boire', mets: [{ id: 'ananas', nom: 'Jus d’ananas', jus: '#f2b824' }, { id: 'pasteque', nom: 'Jus de pastèque', jus: '#d9413c' }, { id: 'eau', nom: 'Eau fraîche', jus: '#dcecee' }] },
];
const METS = CARTE.flatMap((c) => c.mets), PLATEAU = 0.76;
/** Ce que l'hôtel donne : tables, chaises, couverts à remplacer, chemin du serveur. */
export type Salle = { /** La cuisine grille ce qu'on a pêché. */ cuisine: Cuisine; chaises: { p: THREE.Vector3; face: number; pris: boolean }[]; serveur: () => Vacancier | null; ouvert: () => boolean; /** Cache ou remontre l'assiette et le verre du décor. */ couvert: (chaise: number, on: boolean) => void; /** Poste du serveur, allée, buffet (monde). */ poste: THREE.Vector3; allee: number; passe: number; buffet: THREE.Vector3; plats: THREE.Vector3; parent: THREE.Object3D };
type Pose = { p: THREE.Vector3; q: THREE.Quaternion };
type Geste = 'table' | 'suit' | 'pique' | 'leve' | 'tient' | 'porte' | 'retour';

export class Repas {
  private carte = new Surface(0.2, 0.28, 900, 0.85); private spot = new V(0, -50, 0); private choix = new Set<string>(); /** Chaise du repas. */ private i = -1;
  private vue: 'non' | 'carte' | 'table' = 'non'; private etat: 'rien' | 'attend' | 'mange' | 'fini' = 'rien'; private file: Mets[] = []; private boisson: Mets | null = null; private plat: Assiette | null = null; private mets: Mets | null = null; private run: Errand | null = null; private pause = 0; private absent = 0; private charge = false;
  // Fourchette
  private geste: Geste = 'table'; private t = 0; private fourchette = new THREE.Group(); private cur: Pose = { p: new V(), q: new THREE.Quaternion() }; private dep: Pose = { p: new V(), q: new THREE.Quaternion() }; private pt = new V(); private bouchee: { objet: THREE.Object3D; part: number } | null = null; private relache = false; private mache = 9; private vise: THREE.Vector3 | null = null; private vide = 0;
  // Verre
  private verre: Verre | null = null; private bois = 0; private boit = false; private incl = 0; private viseVerre = false; private glou = 0; private tb = 0; private main = 0;
  /** La suspension au-dessus de ta table : elle éclaire l'assiette et donne des ombres à la fourchette. */ private lampe: Lamp = { id: 'repas', pos: new V(0, -50, 0), color: '#ffe3bd', power: 3.4, on: false, glow: [], kind: 'small' };
  constructor(private g: Game, private s: Salle) {
    g.light.lamps.push(this.lampe);
    const c = this.carte; g.view.scene.add(c.mesh, this.fourchette); c.mesh.visible = c.mesh.castShadow = this.fourchette.visible = false; c.mesh.material.color.set('#d8d2c6');
    g.things.add({ id: 'table-hotel', pos: this.spot, reach: 1.4, sight: false, label: () => (this.assis < 0 || this.vue !== 'non' ? null : this.etat === 'rien' ? (this.carte.mesh.visible ? 'Lire la carte' : null) : this.i === this.assis ? 'Reprendre ton repas' : null), use: () => (this.etat === 'rien' ? this.lire() : this.attable()) });
    void this.metal();
  }
  /** La fourchette : origine entre les pointes, manche vers +z, creux vers +y. */
  private async metal() { const o = await this.g.assets.glb('models/table/fourchette.glb'), b = new THREE.Box3().setFromObject(o), m = new THREE.MeshStandardMaterial({ color: '#d9dcde', metalness: 1, roughness: 0.24 }); let y = -9; const v = new V(); o.traverse((k) => { const e = k as THREE.Mesh; if (!e.isMesh) return; e.material = m; e.castShadow = true; for (let i = 0; i < e.geometry.attributes.position.count; i++) { v.fromBufferAttribute(e.geometry.attributes.position, i).applyMatrix4(e.matrixWorld); if (v.z < b.min.z + 0.002) y = Math.max(y, v.y); } }); this.g.light.bindInside(m, true); o.position.set(0, -y, -b.min.z); this.fourchette.add(o); }

  // ---------- Où est-on ? ----------
  private get assis() { const p = this.g.player; if (p.state !== 'sit' || !p.seatId.startsWith('hotel')) return -1; return this.s.chaises.findIndex((c) => Math.hypot(c.p.x - p.pos.x, c.p.z - p.pos.z) < 0.12); }
  private get f() { const c = this.s.chaises[this.i]; return new V(Math.sin(c.face), 0, Math.cos(c.face)); }
  private get r() { return this.f.cross(UP); }
  /** Point de la table : u à droite, v devant (depuis le centre de la table), y au-dessus de la nappe. */
  private tab(u: number, v: number, y = 0) { const c = this.s.chaises[this.i]; return c.p.clone().addScaledVector(this.f, 0.74 + v).addScaledVector(this.r, u).setY(c.p.y - 0.46 + PLATEAU + y); }
  private oeil() { const c = this.s.chaises[this.i]; return c.p.clone().addScaledVector(this.f, 0.12).add(new V(0, 0.74 * this.g.player.char.look.height, 0)); }
  private couche(o: THREE.Object3D, p: THREE.Vector3, tour: number) { const f = this.f.applyAxisAngle(UP, tour); o.position.copy(p); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.clone().cross(UP), f, UP)); }

  /** Ta pêche, grillée ou en train de cuire : offerte. */
  private get prises(): Mets[] { return this.s.cuisine.plats.filter((c) => !c.pris).slice(0, 3).map((c) => { const e = ESPECES[c.nom]; return { id: c.id, plat: e.plat, nom: e.cuit, detail: 'pêché par toi, offert', dit: `Et voilà ${e.le} que tu as pêché !`, faim: e.faim }; }); }
  /** Tout ce qu'on peut commander, dans l'ordre du service. */ private get tout() { return [...CARTE[0].mets, ...this.prises, ...CARTE.slice(1).flatMap((c) => c.mets)]; }

  // ---------- La carte ----------
  private ecrit() {
    const s = this.carte, x = s.ctx, W = s.W, H = s.H, mid = (t: string, y: number, z: number, f: string, c: string) => write(x, t, W / 2 - layout(x, t, z, f).width / 2, y, z, f, c); s.zones = []; x.fillStyle = '#f8f3e6'; x.fillRect(0, 0, W, H); x.strokeStyle = '#2f7f8b'; x.lineWidth = 5; x.strokeRect(34, 34, W - 68, H - 68); x.lineWidth = 1.5; x.strokeRect(46, 46, W - 92, H - 92);
    mid('Hôtel du Lagon', 150, 104, PEN, '#2f7f8b'); mid('compris dans ton séjour', 200, 36, HAND, '#8a7a5e'); let y = 268; const P = this.prises, L = P.length ? [{ titre: 'Ta pêche du jour', mets: P }, ...CARTE] : CARTE, k = Math.min(1, 862 / L.reduce((a, c) => a + 70 + c.mets.reduce((b, m) => b + (m.detail ? 96 : 66), 0), 0));
    for (const c of L) { write(x, c.titre, 92, y, 50 * k, PEN, '#c0673f'); x.strokeStyle = '#d9c9ab'; x.beginPath(); x.moveTo(92 + layout(x, c.titre, 50 * k, PEN).width + 18, y - 12 * k); x.lineTo(W - 92, y - 12 * k); x.stroke(); y += 24 * k; for (const m of c.mets) { const h = (m.detail ? 96 : 66) * k, z: Zone = { x: 70, y, w: W - 140, h, id: m.id }; s.zones.push(z); x.strokeStyle = '#6f6350'; x.lineWidth = 3; x.strokeRect(98, y + 16 * k, 34 * k, 34 * k); write(x, m.nom, 156, y + 50 * k, 50 * k, HAND, '#2b2620'); if (m.detail) write(x, m.detail, 156, y + 84 * k, 32 * k, HAND, '#8a7a5e'); if (this.choix.has(m.id)) { x.strokeStyle = '#1f4fa0'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(102, y + 32 * k); x.lineTo(116, y + 47 * k); x.lineTo(98 + 48 * k, y + 5 * k); x.stroke(); } y += h; } y += 46 * k; }
    if (this.choix.size) { s.zones.push({ x: 230, y: H - 134, w: W - 460, h: 76, id: 'ok' }); x.fillStyle = '#2f7f8b'; x.beginPath(); x.roundRect(230, H - 134, W - 460, 76, 16); x.fill(); mid('C’est choisi !', H - 80, 52, HAND, '#fff'); } s.dirty();
  }
  private lire() { const g = this.g; this.i = this.assis; if (this.i < 0) return; for (const m of this.tout) if (m.plat) void prepare(g.assets, m.plat).catch(() => {}); for (const m of this.prises) this.choix.add(m.id); this.vue = 'carte'; this.ecrit(); this.prend(); g.sound.pick(); }
  private attable() { this.vue = 'table'; this.geste = 'table'; this.prend(); }

  /** Vue à la première personne, assis à table. */
  private prend() {
    const g = this.g, p = g.player, f = this.f, y0 = Math.atan2(-f.x, -f.z); g.focus = this; p.char.armsOnly(true); if (Math.abs(Math.atan2(Math.sin(p.camYaw - y0), Math.cos(p.camYaw - y0))) > 1.2 || this.vue === 'carte') p.camYaw = y0; p.camYaw = y0 + Math.atan2(Math.sin(p.camYaw - y0), Math.cos(p.camYaw - y0)); p.camPitch = this.vue === 'carte' ? Math.atan2(0.13, 0.36) : 0.5;
    p.view = (dt, cam) => { const large = this.vue === 'carte' ? 0.4 : 1.35; p.camYaw = y0 + clamp(p.camYaw - y0, -large, large); p.camPitch = clamp(p.camPitch, this.vue === 'carte' ? -0.1 : -0.4, this.vue === 'carte' ? 0.85 : 1.2); const m = this.mache < 1.1 ? Math.sin(this.mache * 17) * 0.0022 * (1 - this.mache / 1.1) : 0, b = sm(this.incl); cam.position.copy(this.oeil()).y += m; cam.rotation.set(-p.camPitch + m * 1.2 + b * 0.16, p.camYaw, 0, 'YXZ'); if (Math.abs(cam.fov - 52) > 0.05) { cam.fov += (52 - cam.fov) * (1 - Math.exp(-dt * 8)); cam.updateProjectionMatrix(); } };
    p.gestures = (dt) => (this.vue === 'carte' ? this.tientCarte() : this.mains(dt));
  }
  private tientCarte() { const f = this.f, r = this.r, R = this.g.player.char, e = this.oeil(), c = e.clone().addScaledVector(f, 0.36).add(new V(0, -0.13, 0)), n = e.sub(c).normalize(), u = n.clone().cross(r).normalize(), m = this.carte.mesh; m.visible = true; m.position.copy(c); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, n)); for (const [k, s] of [['r', 1], ['l', -1]] as const) { R.reach[k] = c.clone().addScaledVector(r, 0.125 * s).addScaledVector(u, -0.165).addScaledVector(f, -0.05); R.prise[k] = null; } }
  private lache() { const p = this.g.player; if (this.vue === 'non') return; this.vue = 'non'; this.g.focus = null; p.view = null; p.gestures = null; p.char.reach.r = p.char.reach.l = p.char.prise.r = p.char.prise.l = null; p.char.armsOnly(false); this.carte.leave(); this.g.hud.setAim(false); if (this.bouchee) { this.avale(true); } this.geste = 'table'; this.boit = false; this.bois = this.incl = this.main = 0; this.verre?.pose(); }

  controls() {
    const g = this.g, I = g.input; if (this.vue === 'carte') {
      const z = this.carte.aim(g.view.camera); g.hud.setAim(!!z); g.hud.setKeys([['Clic', z?.id === 'ok' ? 'Commander' : 'Cocher'], ['E', 'Reposer la carte']]); if (I.hit('KeyE')) { this.lache(); return; } if (!z || !I.hit('Mouse0')) return;
      if (z.id === 'ok') { this.commande(); return; } const jus = METS.find((m) => m.id === z.id)?.jus; if (this.choix.has(z.id)) this.choix.delete(z.id); else { if (jus) for (const m of METS) if (m.jus) this.choix.delete(m.id); this.choix.add(z.id); } g.sound.scratch(); this.ecrit(); return;
    }
    const cam = g.view.camera, o = cam.position, d = new V(0, 0, -1).applyQuaternion(cam.quaternion), clic = I.hit('Mouse0'), bas = I.down.has('Mouse0'), libre = this.geste === 'suit' || this.geste === 'retour' || this.geste === 'table'; if (I.hit('KeyE')) { this.lache(); g.player.getUp(); return; }
    // Que vise-t-on ? Le verre, le plat, ou la salle.
    this.viseVerre = !!this.verre && this.verre.plein > 0.02 && !this.boit && this.bois <= 0 && new THREE.Ray(o, d).distanceSqToSegment(this.verre.base.clone().setY(this.verre.base.y + 0.07), this.verre.base.clone().setY(this.verre.base.y + 0.17)) < 0.045 ** 2; this.vise = null;
    if (this.plat && !this.viseVerre && d.y < -0.05) { const c = this.plat.objet.position, f = this.f, r = this.r; let u = 0, w = 0, h = 0.075; for (; h > 0; h -= 0.0015) { const q = o.clone().addScaledVector(d, (c.y + h - o.y) / d.y).sub(c); u = q.dot(r); w = -q.dot(f); if (h <= (this.plat.haut(u, w) ?? 0)) break; } h = Math.max(h, 0.002); /* premier point du relief sur le regard */ if (Math.hypot(u, w) < this.plat.rayon * 1.12) this.vise = new V(u, h, w); }
    const appel = !this.vise && !this.viseVerre && this.etat === 'mange' && d.y > -0.35 && this.plat; g.hud.setAim(this.viseVerre || !!this.vise);
    g.hud.setKeys([...(this.boit ? [['Maintenir', 'Boire']] : this.geste === 'tient' || this.geste === 'leve' || this.geste === 'pique' ? [['Relâcher', 'Manger']] : this.viseVerre ? [['Clic', 'Boire']] : this.vise ? [['Appuyer', 'Piquer'], ['Relâcher', 'Porter à la bouche']] : appel ? [['Clic', 'J’ai fini, merci']] : []) as [string, string][], ['E', 'Se lever']]);
    if (this.viseVerre && clic) { this.boit = true; this.bois = 0; g.sound.pick(); } else if (this.vise && libre && (clic || (bas && this.vide <= 0)) && !this.boit) { this.dep = { p: this.cur.p.clone(), q: this.cur.q.clone() }; this.pt.copy(this.vise); this.geste = 'pique'; this.t = 0; this.relache = !bas; } else if (appel && clic) { this.main = 1.6; this.debarrasse('Je te débarrasse ?'); }
    if (!bas) this.relache = true;
  }

  // ---------- Les mains ----------
  /** Repère de la fourchette : h = des dents vers le manche, creux = côté du creux. */
  private tenue(h: THREE.Vector3, creux: THREE.Vector3) { const z = h.clone().normalize(), y = creux.clone().addScaledVector(z, -creux.dot(z)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); }
  private monde(p: THREE.Vector3) { return this.plat!.objet.position.clone().addScaledVector(this.r, p.x).addScaledVector(this.f, -p.z).setY(this.plat!.objet.position.y + p.y); }
  private mains(dt: number) {
    const g = this.g, C = g.player.char, f = this.f, r = this.r, e = this.oeil(), F = this.cur; this.t += dt; this.vide -= dt;
    // Où elle devrait être : posée, au-dessus du plat, ou à la bouche
    const dir = (a: number, b: number, c: number) => new V().addScaledVector(r, a).addScaledVector(UP, b).addScaledVector(f, c), pq = this.tenue(dir(0.6, 0.47, -0.6), dir(0, -1, 0)), bq = this.tenue(dir(0.66, -0.16, 0.7), dir(0.1, -1, -0.45)), bouche = e.clone().add(dir(0.004, -0.078, 0.052)), a = this.vise ?? this.pt, dessus = this.plat ? this.monde(new V(a.x, Math.max(a.y, 0.012) + 0.042, a.z)) : this.tab(0.2, -0.26, 0.06);
    const suit = (k: number) => { F.p.lerp(dessus, 1 - Math.exp(-dt * k)); F.q.slerp(pq, 1 - Math.exp(-dt * k)); }, G = this.geste, mange = !!this.plat && this.etat === 'mange';
    if (G === 'table') { if (mange) { this.geste = 'suit'; if (!this.vise) this.pt.set(0.02, 0.03, 0.02); } } else if (G === 'suit') { if (!mange) this.geste = 'table'; suit(16); }
    else if (G === 'pique') { const k = clamp(this.t / 0.13, 0, 1), au = this.monde(new V(this.pt.x, Math.max(0.002, this.pt.y - 0.019), this.pt.z)); F.p.lerpVectors(this.dep.p, au, k * k); F.q.slerpQuaternions(this.dep.q, pq, k); if (k >= 1) this.plante(); }
    else if (G === 'leve') { const k = sm(this.t / 0.2); suit(2 + k * 14); if (this.t > 0.2) this.geste = 'tient'; }
    if (this.geste === 'tient') { suit(13); if (this.relache) { this.geste = 'porte'; this.t = 0; this.dep = { p: F.p.clone(), q: F.q.clone() }; } }
    else if (G === 'porte') { const k = sm(this.t / 0.58), m = this.dep.p.clone().lerp(bouche, 0.55).add(dir(0.05, 0.015, 0.05)), u = this.dep.p.clone().lerp(m, k), w = m.clone().lerp(bouche, k); F.p.copy(u.lerp(w, k)); F.q.slerpQuaternions(this.dep.q, bq, sm(this.t / 0.5)); if (this.t > 0.58 && this.bouchee) this.avale(); if (this.t > 0.7) { this.geste = 'retour'; this.t = 0; this.dep = { p: F.p.clone(), q: F.q.clone() }; } }
    else if (G === 'retour') { const k = sm(this.t / 0.36); F.p.lerpVectors(this.dep.p, dessus, k); F.q.slerpQuaternions(this.dep.q, pq, k); if (this.t > 0.36) this.geste = mange ? 'suit' : 'table'; }
    // La main : bout du manche dans la paume, index allongé dessus
    const o = this.fourchette, tenue = this.geste !== 'table'; if (tenue) { o.position.copy(F.p); o.quaternion.copy(F.q); const h = new V(0, 0, 1).applyQuaternion(F.q), y = new V(0, 1, 0).applyQuaternion(F.q), x = new V(1, 0, 0).applyQuaternion(F.q); C.reach.r = F.p.clone().addScaledVector(h, 0.258).addScaledVector(y, -0.047).addScaledVector(x, -0.017); C.prise.r = { doigts: h.clone().negate().addScaledVector(y, 0.1), paume: y.clone().addScaledVector(x, 0.25), plis: [0.4, -0.2, 0.85, 1.05, 1.1] }; }
    else { this.couche(o, this.tab(0.2, -0.24, 0.006), 0); const q = this.tenue(f.clone().negate(), UP); o.position.copy(this.tab(0.2, -0.17, 0.028)); o.quaternion.copy(q); F.p.copy(o.position); F.q.copy(q); C.reach.r = this.main > 0 ? e.clone().add(dir(0.2, 0.02 + Math.sin(this.main * 9) * 0.015, 0.26)) : this.tab(0.25, -0.38, 0.045); C.prise.r = this.main > 0 ? { doigts: dir(0, 1, 0.1), paume: dir(-0.2, 0, 1), plis: [0.1, 0.05, 0.05, 0.08, 0.1] } : { doigts: dir(-0.35, -0.1, 1), paume: dir(0, -1, 0), plis: [0, -0.1, -0.1, -0.05, 0] }; }
    this.gauche(dt, dir, e); this.main -= dt;
  }
  private gauche(dt: number, dir: (a: number, b: number, c: number) => THREE.Vector3, e: THREE.Vector3) {
    const g = this.g, C = g.player.char, v = this.verre; if (!v || (!this.boit && this.bois <= 0)) { C.reach.l = this.tab(-0.22, -0.4, 0.045); C.prise.l = { doigts: dir(0.4, -0.1, 1), paume: dir(0, -1, 0), plis: [0, -0.1, -0.1, -0.05, 0] }; return; }
    // bois : 0 = main au verre, 1 = prise, 2 = verre aux lèvres
    const boit = this.boit && (g.input.down.has('Mouse0') || this.bois < 2 || this.tb < 0.6) && v.plein > 0.005; if (!boit) this.boit = false; this.bois = clamp(this.bois + (boit ? dt * (this.bois < 1 ? 4 : 2.4) : -dt * (this.bois < 1 ? 5 : 2.6)), 0, 2); const k = sm(this.bois - 1); this.incl += ((this.bois >= 2 && boit ? 1 : 0) - this.incl) * (1 - Math.exp(-dt * 7));
    this.tb = this.bois >= 2 ? this.tb + dt : 0; if (this.bois >= 2 && boit) { const a = v.plein; v.plein = Math.max(0, v.plein - dt * 0.2); g.needs.add('plaisir', (a - v.plein) * 8); g.needs.add('vessie', (v.plein - a) * 9); if ((this.glou -= dt) <= 0) { this.glou = 0.48; g.sound.gorgee(); } } else this.glou = this.bois >= 1 && this.bois < 2 && boit ? 0.35 : Math.min(this.glou, 0);
    // Le bord du verre va aux lèvres, puis il s'incline
    const an = k * (0.2 + this.incl * (0.7 + (1 - v.plein) * 0.45)), ax = dir(0, 1, 0).applyAxisAngle(this.r, an), levre = e.clone().add(dir(-0.004, -0.083, 0.06)), but = levre.addScaledVector(ax, -0.168).addScaledVector(ax.clone().cross(this.r).negate(), -0.03), p = v.base.clone().lerp(but, k); p.y += Math.sin(k * Math.PI) * 0.03; v.place(p, ax); if (this.bois <= 0 && !boit) { v.pose(); g.sound.verre(0.8); }
    const tourne = (q: THREE.Vector3) => q.applyAxisAngle(this.r, an * 0.75), main = p.clone().addScaledVector(ax, 0.05).add(tourne(dir(-0.052, -0.004, -0.085))); C.reach.l = this.tab(-0.22, -0.4, 0.045).lerp(main, sm(this.bois)); C.prise.l = { doigts: tourne(dir(0.3, 0.05, 1)), paume: tourne(dir(1, 0, -0.3)), plis: [0.7, 0.7, 0.85, 0.95, 1] };
  }
  /** Les dents touchent : un morceau part avec, ou elles tintent sur l'assiette. */
  private plante() {
    const g = this.g, b = this.plat!.pique(this.pt.x, this.pt.z); this.geste = 'leve'; this.t = 0; if (!b) { g.sound.tinte(); this.geste = 'suit'; this.vide = 0.45; return; } g.sound.pique(); if (this.plat!.nom === 'salade') g.sound.munch(0.5); if (b.haut > 0 && b.y < 0.02) g.sound.tinte(0.25);
    // Le morceau garde sa place exacte dans l'assiette, puis suit les dents
    const o = b.objet, w = this.monde(new V(b.x, b.y, b.z)), q = new THREE.Quaternion().setFromAxisAngle(UP, this.plat!.objet.rotation.y), inv = this.cur.q.clone().invert(), tete = this.cur.p.clone().addScaledVector(UP, -Math.min(0.012, b.haut * 0.6)); const decal = w.sub(this.cur.p); decal.x *= 0.35; decal.z *= 0.35; decal.y = Math.min(decal.y, tete.y - this.cur.p.y); o.position.copy(decal.applyQuaternion(inv)); o.quaternion.copy(inv.multiply(q)); this.fourchette.add(o); this.bouchee = { objet: o, part: b.part };
  }
  private avale(vite = false) { const g = this.g, b = this.bouchee; if (!b) return; b.objet.removeFromParent(); (b.objet as THREE.Mesh).geometry.dispose(); this.bouchee = null; this.mache = 0; g.needs.add('faim', (this.mets?.faim ?? 30) * b.part); g.needs.add('plaisir', 14 * b.part); if (!vite) for (const [t, v] of [[60, 1.5], [330, 1.2], [600, 1], [860, 0.7]]) setTimeout(() => g.mode === 'play' && g.sound.munch(v), t); if (this.plat && this.plat.reste < 0.12 && this.etat === 'mange') { this.etat = 'attend'; this.pause = 1.6; } }

  // ---------- Le service ----------
  private commande() {
    const g = this.g, n = this.s.serveur(); if (!n || !this.s.ouvert()) { this.lache(); g.hud.toast('Il n’y a plus personne en salle.'); return; } const L = this.tout.filter((m) => this.choix.has(m.id)); for (const c of this.s.cuisine.plats) if (this.choix.has(c.id)) c.pris = true; this.boisson = L.find((m) => m.jus) ?? null; this.file = L.filter((m) => m.plat); this.choix.clear(); this.carte.leave(); this.carte.mesh.visible = false; this.etat = 'attend'; this.pause = 0.4; this.absent = 0; n.say(this.file.length > 1 ? 'Très bon choix ! Je t’apporte ça.' : 'C’est noté, j’arrive !'); this.fourchette.visible = true; this.attable();
  }
  /** « J'ai fini » : on enlève l'assiette, même entamée. */
  private debarrasse(dit: string) { if (this.run) return; this.etat = 'attend'; this.pause = 0.8; this.geste = 'table'; if (this.bouchee) this.avale(true); this.s.serveur()?.say(dit); }
  private async sert() {
    const g = this.g, s = this.s, n = s.serveur(); if (this.charge || !n) return; const K = s.cuisine, peche = K.plats.find((c) => c.id === this.file[0]?.id); if (peche && !peche.pret) { this.pause = 0.6; return; } const m = this.file.shift() ?? null, jus = this.boisson; this.boisson = null; if (!m && !jus && !this.plat) { this.fin(); return; } this.charge = true; let A: Assiette | null = null; try { if (m?.plat) A = await Assiette.sert(g.assets, m.plat); } catch (e) { console.warn(e); g.hud.toast('Ce plat n’est pas arrivé, essaie encore.'); } this.charge = false; if (this.i < 0 || this.etat !== 'attend') { A?.dispose(); return; }
    const y = n.pos.y, P = (x: number, z: number) => new V(x, y, z), but = this.tab(0, -0.25), ch = s.chaises[this.i].p, x = ch.x + this.f.x * 0.5, cote = Math.sign(ch.z - s.allee), pres = P(x, s.allee + cote * 0.42), pl = new THREE.Group(), pt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.185, 0.012, 36), g.assets.plain('#4a3626', 0.45)), V2 = jus ? new Verre(g, jus.jus!) : null; pt.castShadow = true; pl.add(pt); pl.position.set(0, -50, 0);
    const pose = (o: THREE.Object3D, a: number, b: number) => { pl.add(o); o.position.set(a, 0.007, b); }; if (n.hidden) return;
    const E = (this.run = new Errand(n, [
      { p: P(s.passe, s.allee) }, ...(peche ? [{ p: P(s.passe, K.passe.poste.z) }] : []), { p: (peche ? K.passe.poste : s.buffet).clone().setY(y), look: peche ? K.passe.plat : s.plats, wait: A ? 1.7 : 1, hand: peche ? K.passe.plat : s.plats, do: () => { if (peche) K.sort(peche.id); if (A) { pose(A.objet, jus ? -0.03 : 0, 0); A.objet.rotation.y = 0; } if (V2) { pose(V2.objet, A ? 0.14 : 0, A ? 0.09 : 0); this.porte = V2; } s.parent.add(pl); E.carry = pl; g.sound.tinte(0.5); } }, ...(peche ? [{ p: P(s.passe, K.passe.poste.z) }] : []), { p: P(s.passe, s.allee) }, { p: P(x, s.allee) },
      { p: pres, look: but, wait: 0.75, hand: but, do: () => { const vieux = this.plat; if (vieux) { pose(vieux.objet, 0, 0); this.plat = null; } if (A) { this.met(A, m!); } if (V2) { this.verre?.dispose(); this.porte = null; this.verre = V2; s.parent.add(V2.objet); V2.base.copy(this.tab(-0.24, -0.16, 0.001)); V2.pose(); g.sound.verre(); } n.say(A ? (m!.dit ?? 'Voilà !') + (this.file.length ? '' : ' Bon appétit !') : V2 ? 'Voilà, bien frais !' : 'C’était bon ?'); if (!A) { if (V2 && !vieux) this.etat = 'fini'; else this.pause = 1.4; } this.vieux = vieux; } },
      { p: P(x, s.allee) }, { p: P(s.passe, s.allee) }, { p: s.buffet.clone().setY(y), look: s.plats, wait: 0.6, hand: s.plats, do: () => { this.vieux?.dispose(); this.vieux = null; } }, { p: P(s.passe, s.allee) }, { p: s.poste.clone().setY(y) },
    ]));
  }
  private vieux: Assiette | null = null; /** Verre sur le plateau. */ private porte: Verre | null = null;
  private met(A: Assiette, m: Mets) { this.plat = A; this.mets = m; this.s.parent.add(A.objet); A.objet.position.copy(this.tab(0, -0.25, 0.001)); A.objet.rotation.y = this.s.chaises[this.i].face + Math.PI; this.s.couvert(this.i, false); this.etat = 'mange'; this.g.sound.thud(0.7); this.g.sound.tinte(0.4); }
  private fin() { this.etat = 'fini'; this.g.save(); }
  /** On remet la table comme avant. */
  private range() { this.run?.stop(); this.run = null; this.plat?.dispose(); this.vieux?.dispose(); this.verre?.dispose(); this.porte?.dispose(); this.plat = this.vieux = this.verre = this.porte = null; this.fourchette.visible = this.carte.mesh.visible = false; for (const m of this.file) { const c = this.s.cuisine.plats.find((q) => q.id === m.id); if (c) c.pris = false; } if (this.i >= 0) this.s.couvert(this.i, true); this.i = -1; this.lampe.on = false; this.etat = 'rien'; this.file = []; this.boisson = null; this.absent = 0; this.pause = 0; this.spot.y = -50; }

  update(dt: number) {
    if (this.run && !this.run.update(dt)) this.run = null; this.porte?.surPlateau(); const k = this.assis; this.mache += dt; if (this.vue !== 'non' && (k < 0 || !this.g.ile?.on)) this.lache();
    if (this.etat === 'rien') { // la carte attend sur la table
      if (this.vue === 'non') { const on = k >= 0 && this.s.ouvert() && !!this.s.serveur(); if (on) { this.i = k; if (!this.carte.mesh.visible) this.ecrit(); this.couche(this.carte.mesh, this.tab(0, -0.25, 0.002), 0.12); this.s.couvert(k, false); this.spot.copy(this.tab(0, -0.25, 0.01)); } else if (this.i >= 0) this.range(); this.carte.mesh.visible = on; } return;
    }
    this.lampe.on = k === this.i; this.lampe.pos.copy(this.tab(-0.3, -0.3, 1.15)); this.spot.copy(this.tab(0, -0.25, 0.03)); if ((this.pause -= dt) <= 0 && this.etat === 'attend' && !this.run) void this.sert();
    if (k !== this.i) { if ((this.absent += dt) > 40 || !this.g.ile?.on || this.etat === 'fini') { this.range(); oublie(); } } else { this.absent = 0; if (this.etat === 'fini' && !this.verre && this.vue === 'non') this.etat = 'rien'; }
  }
}

/** Verre à pied et son jus : la surface reste à plat même quand on l'incline. */
class Verre {
  objet = new THREE.Group(); base = new V(); plein = 1; private uN = { value: new THREE.Vector4() }; private jus: THREE.Mesh;
  constructor(g: Game, couleur: string) {
    const L = (P: [number, number][]) => new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x, y)), 28), cristal = g.assets.plain('#e8f4f6', 0.04, 0, false, { transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }), v = new THREE.Mesh(L([[0, 0], [0.03, 0], [0.005, 0.008], [0.005, 0.08], [0.02, 0.092], [0.034, 0.112], [0.037, 0.14], [0.036, 0.17]]), cristal), eau = couleur === '#dcecee';
    const m = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.12, side: THREE.DoubleSide, transparent: eau, opacity: eau ? 0.45 : 1 }); m.onBeforeCompile = (p) => { p.uniforms.uN = this.uN; p.vertexShader = 'varying vec3 vMo;\n' + p.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMo = (modelMatrix * vec4(position, 1.)).xyz;'); p.fragmentShader = 'uniform vec4 uN; varying vec3 vMo;\n' + p.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (vMo.y > uN.x) discard;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if (!gl_FrontFacing) normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);'); }; m.customProgramCacheKey = () => 'jus';
    this.jus = new THREE.Mesh(L([[0, 0.086], [0.018, 0.094], [0.0325, 0.113], [0.0355, 0.14], [0.0348, 0.166], [0, 0.166]]), m); this.objet.add(this.jus, v); v.renderOrder = 2;
  }
  /** Pied du verre et direction de son axe. */
  place(p: THREE.Vector3, ax: THREE.Vector3) { this.objet.position.copy(p); this.objet.quaternion.setFromUnitVectors(UP, ax); const pl = 0.088 + 0.066 * Math.pow(this.plein, 0.85); this.uN.value.x = p.y + ax.y * pl; this.jus.visible = this.plein > 0.004; }
  pose() { this.place(this.base, UP); }
  surPlateau() { this.uN.value.x = this.objet.getWorldPosition(new V()).y + 0.154; }
  dispose() { this.objet.removeFromParent(); this.objet.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); (this.jus.material as THREE.Material).dispose(); }
}
