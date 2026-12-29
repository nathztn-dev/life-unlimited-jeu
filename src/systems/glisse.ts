// Le ski et la luge : pente, carres, frottements, sauts et chutes. On chausse avec F, on déchausse avec E.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Montagne } from '../world/montagne';
import type { Pilote } from '../entities/engins';
import { G, groups, RAPIER } from '../core/physics';
import { Poudre, Sillons } from '../render/neige';
import { bloc, colle } from '../world/kit';
import { mergeCouleur } from '../world/telesiege';
import { wrap } from '../entities/character';

const V = THREE.Vector3, PI = Math.PI, sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, ease = (dt: number, k: number) => 1 - Math.exp(-dt * k), Y = new V(0, 1, 0), GR = 9.81;
export type Loue = 'skis' | 'luge';
export type DonneesSki = { loue: Loue | null; max: number; saut: number; chutes: number; descentes: number };

/** Une paire de skis : planche courbée, fixation et chaussure. */
export function ski(teinte: string, chausse = true) {
  const g = new THREE.BoxGeometry(1, 0.016, 1.68, 2, 1, 28), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const z = P.getZ(i), u = z / 0.84, w = 0.036 + 0.016 * u * u, bout = u > 0.86 ? Math.sqrt(Math.max(0, 1 - ((u - 0.86) / 0.145) ** 2)) : 1; P.setX(i, P.getX(i) * 2 * w * bout); P.setY(i, P.getY(i) + 0.008 + (u > 0.72 ? ((u - 0.72) / 0.28) ** 2 * 0.11 : 0)); P.setZ(i, z + 0.06); } g.computeVertexNormals();
  if (!chausse) return mergeCouleur([[g, teinte], [bloc(0.06, 0.006, 0.4, 0, 0.02, 0.55), '#f3f5f6'], [colle([bloc(0.07, 0.035, 0.07, 0, 0.035, 0.17), bloc(0.07, 0.045, 0.09, 0, 0.04, -0.17)]), '#1b1f22']]);
  return mergeCouleur([[g, teinte], [bloc(0.06, 0.006, 0.4, 0, 0.02, 0.55), '#f3f5f6'], [colle([bloc(0.07, 0.035, 0.07, 0, 0.035, 0.17), bloc(0.07, 0.045, 0.09, 0, 0.04, -0.17)]), '#1b1f22'], [colle([bloc(0.105, 0.1, 0.3, 0, 0.085, 0.01), (() => { const c = new THREE.CylinderGeometry(0.066, 0.06, 0.2, 14); c.scale(1, 1, 1.18); c.rotateX(0.2); c.translate(0, 0.2, -0.035); return c; })()]), '#2b3238'], [colle([bloc(0.112, 0.016, 0.03, 0, 0.12, 0.06), bloc(0.112, 0.016, 0.03, 0, 0.12, 0.12), bloc(0.14, 0.02, 0.03, 0, 0.22, 0.01, 0.2)]), teinte]]);
}
export function baton() { const a = new THREE.CylinderGeometry(0.008, 0.006, 1.12, 8); a.translate(0, -0.52, 0); const b = new THREE.CylinderGeometry(0.045, 0.045, 0.008, 14); b.translate(0, -1.0, 0); const c = new THREE.CylinderGeometry(0.017, 0.014, 0.13, 10); return mergeCouleur([[a, '#d8dde0'], [b, '#1c2023'], [c, '#1c2023']]); }
/** Casque et masque, autour de la tête (origine : milieu du crâne). */
export function casque(teinte: string) { const c = new THREE.SphereGeometry(0.128, 28, 18, 0, PI * 2, 0, PI * 0.56); c.scale(0.96, 1.04, 1.12); const b = new THREE.TorusGeometry(0.124, 0.011, 8, 32); b.rotateX(PI / 2); b.scale(0.96, 1, 1.12); b.translate(0, -0.022, 0); const m = new THREE.SphereGeometry(0.134, 24, 10, PI * 0.18, PI * 0.64, PI * 0.42, PI * 0.2); m.scale(0.9, 1, 1.08); const l = new THREE.TorusGeometry(0.128, 0.016, 8, 40); l.rotateX(PI / 2); l.scale(0.96, 0.9, 1.13); l.translate(0, 0.012, 0); return mergeCouleur([[c, teinte], [b, '#1a1d20'], [l, '#20262b'], [m, '#e0762a']]); }

export class Glisse implements Pilote {
  /** En train de glisser. */ on = false; loue: Loue | null = null; data: DonneesSki = { loue: null, max: 0, saut: 0, chutes: 0, descentes: 0 };
  pos = new V(); vel = new V(); yaw = 0; private n = new V(0, 1, 0); private steer = 0; private pen = 0; private frein = 0; private tuck = 0; enlair = false; private airT = 0; private depart = new V(); private tours = 0; private flex = 0; private y = 0; private chute = 0; private sens = 1; private relT = 0; private poussee = 0; private grince = 0;
  private skis: THREE.Mesh[] = []; private batons: THREE.Mesh[] = []; /** Avec et sans chaussure. */ private geos: THREE.BufferGeometry[] = []; private casque!: THREE.Mesh; private luge!: THREE.Mesh; private poudre!: Poudre; private sillons!: Sillons; private Qs = new THREE.Quaternion(); private Qb = new THREE.Quaternion(); private forme = new RAPIER.Capsule(0.45, 0.24); private reste = 9; private last = 0; private emis = 0; private hautZ = 0; private siege = false; private secoue = 0; private epaule = false;
  constructor(private g: Game, private m: Montagne) {}
  get vite() { return Math.hypot(this.vel.x, this.vel.z); }
  build() {
    const P = this.m.monde, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 }), add = (g: THREE.BufferGeometry) => { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; o.visible = false; o.frustumCulled = false; P.add(o); return o; }, s = ski('#c8322b'); this.geos = [s, ski('#c8322b', false)]; this.skis = [add(s), add(s)]; const b = baton(); this.batons = [add(b), add(b)]; this.casque = add(casque('#e9edf0'));
    const L: THREE.BufferGeometry[] = [], F: THREE.BufferGeometry[] = []; for (let i = 0; i < 6; i++) L.push(bloc(0.075, 0.018, 1.02, -0.2 + i * 0.08, 0.27, -0.05)); for (const z of [-0.42, 0.3]) L.push(bloc(0.5, 0.03, 0.05, 0, 0.245, z)); for (const x of [-0.21, 0.21]) { const c = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(x, 0.03, -0.6), new V(x, 0.02, 0), new V(x, 0.03, 0.42), new V(x, 0.12, 0.62), new V(x, 0.3, 0.66), new V(x, 0.36, 0.52)]), 24, 0.017, 7); L.push(c); for (const z of [-0.42, 0.3]) L.push(bloc(0.03, 0.22, 0.03, x, 0.13, z)); F.push(bloc(0.028, 0.012, 1.1, x, 0.012, -0.08)); } this.luge = add(mergeCouleur([[colle(L), '#b98246'], [colle(F), '#c3cacf']]));
    this.poudre = new Poudre(P); this.sillons = new Sillons(P);
  }

  // ---------- Matériel ----------
  loueMat(k: Loue | null) { this.loue = this.data.loue = k; if (!k && this.on) this.leave(true); this.habit(); }
  /** Tenue chaude prêtée avec le matériel : jamais ajoutée à tes affaires. */
  habit() { const p = this.g.player, look = this.g.look; if (!this.loue || !this.m.on) { p.char.setLook(this.g.shops.saved); return; } const h = look.avatar === 'Male_Perso', f = look.avatar === 'Female_Perso'; if (!h && !f) return; p.char.setLook({ ...look, tenue: h ? { haut: 'h_tee_noir', bas: 'h_jogging', pieds: 'h_baskets', veste: 'h_doudoune' } : { haut: 'f_hoodie_marine', bas: 'f_jogging', pieds: look.tenue?.pieds?.includes('basket') ? look.tenue.pieds : 'f_baskets', veste: null } }); }
  suit(v: boolean) { this.siege = v; }
  /** Une aide au clavier quand on marche avec son matériel. */
  get aide(): [string, string][] { return this.loue && !this.on && this.g.player.free && !this.g.player.held ? [['F', this.loue === 'skis' ? 'Chausser les skis' : 'S’asseoir sur la luge']] : []; }
  chausse() {
    const p = this.g.player; if (!this.loue || this.on || !p.free || p.held || this.m.abri(p.pos)) return false; const face = p.facing; p.drive(this); this.on = true; this.pos.copy(p.pos); this.pos.y = this.m.sol(p.pos.x, p.pos.z); this.y = this.pos.y; this.vel.set(0, 0, 0); this.yaw = face; this.last = face; this.steer = this.pen = this.frein = this.tuck = this.chute = this.airT = 0; this.enlair = false; this.reste = 9; this.hautZ = this.pos.z; p.char.pedals = this.loue === 'luge'; p.char.play(this.loue === 'luge' ? 'sit_chair_idle_neutral_01' : 'idle_breathe_01', 0.2); this.g.sound.thud(2); this.g.sound.tinte(0.6); this.sillons.coupe(); if (p.zoom < 0.62) p.zoom = 0.9;
    if (!this.data.descentes) this.g.hud.toast(this.loue === 'skis' ? 'Laisse-toi glisser. Tourne en travers de la pente pour ralentir, S pour freiner.' : 'Pousse avec Z, tourne avec Q et D, freine avec S.'); this.assis(0.016); return true;
  }
  leave(force = false) {
    if (!this.on) return; const m = !force && this.vite < 4.5 && !this.enlair && this.chute <= 0 ? this.m.remontee(this.pos) : null; if (m) { this.leave(true); m.go(); return; } if (!force && (this.vite > 2.2 || this.enlair || this.chute > 0)) { this.g.hud.hint('Arrête-toi d’abord : freine avec S.'); return; } const p = this.g.player, a = this.pos.clone().add(new V(Math.cos(this.yaw) * 0.5, 0.05, -Math.sin(this.yaw) * 0.5)); this.on = false; p.char.ski = null; p.char.pedals = false; this.g.sound.embruns(0); this.g.sound.skid(0); this.g.hud.dial(''); p.facing = this.yaw; if (this.hautZ < this.pos.z - 60) this.data.descentes++; p.alight(a); p.camYaw = this.yaw + PI; this.g.sound.tinte(0.6);
  }
  get touches(): [string, string][] { return this.loue === 'luge' ? [['Z Q S D', 'Diriger'], ['E', this.m.remontee(this.pos)?.mot ?? 'Descendre']] : [['Z', this.vite > 4 ? 'Position de vitesse' : 'Pousser'], ['Q D', 'Tourner'], ['S', 'Freiner'], ['Espace', 'Sauter'], ['E', this.m.remontee(this.pos)?.mot ?? 'Déchausser']]; }

  // ---------- Mouvement ----------
  update(dt: number) {
    if (!this.on) return; const g = this.g, I = g.input, luge = this.loue === 'luge', m = this.m, o = m.o, R = m.relief, p = this.pos, v = this.vel; const gaz = this.chute > 0 ? 0 : I.gaz, turn = this.chute > 0 ? 0 : I.volant, lx = () => p.x - o.x, lz = () => p.z - o.z;
    this.steer += (turn - this.steer) * ease(dt, turn ? 7 : 9); this.frein += (Math.max(0, -gaz) - this.frein) * ease(dt, 7); const dame = m.dame(lx(), lz()); R.n(lx(), lz(), this.n, 1.6); const n = this.n, vit = this.vite;
    this.tuck += ((gaz > 0 && vit > 4 && !luge ? 1 : 0) - this.tuck) * ease(dt, 4);
    if (!this.enlair) {
      const rate = luge ? lerp(1.5, 0.85, sm(vit, 4, 16)) : vit < 1.2 ? 2 : lerp(2.15, 1.05, sm(vit, 4, 22)) * (1 - this.tuck * 0.35); this.yaw += this.steer * rate * dt * (luge && vit < 0.6 ? 0.8 : 1);
      const f = new V(Math.sin(this.yaw), 0, Math.cos(this.yaw)); f.addScaledVector(n, -f.dot(n)).normalize(); const s = n.clone().cross(f), pes = new V(0, -GR, 0).addScaledVector(n, GR * n.y); let vf = v.dot(f), vs = v.dot(s); vf += pes.dot(f) * dt; vs += pes.dot(s) * dt;
      const mu = luge ? lerp(0.055, 0.028, dame) : lerp(0.055, 0.02, dame), air = luge ? 0.0034 : lerp(0.0042, 0.0019, this.tuck), av = Math.abs(vf); let stop = mu * GR * n.y + air * vf * vf;
      // Carres : elles retiennent les skis de côté. Un virage propre garde presque toute la vitesse, un dérapage la mange.
      const prise = luge ? 2.6 : lerp(3, 6.8, dame) * (1 - 0.72 * this.frein), perdu = vs * (1 - Math.exp(-dt * prise)); vs -= perdu; vf += Math.sign(vf || 1) * Math.abs(perdu) * (luge ? 0.35 : 0.5) * (1 - this.frein * 0.8); this.grince += (Math.min(1, Math.abs(vs) / 5 + this.frein * Math.min(1, vit / 9)) - this.grince) * ease(dt, 9);
      if (this.frein > 0.05) { const b = this.frein * (luge ? 4.2 : vit > 5 ? 6.4 : 4.6); stop += b; vs -= clamp(vs, -b * dt, b * dt); } if (this.chute > 0) stop += 4.5;
      // Départ à grands coups de bâtons, puis on relance tant qu'on tient « avancer »
      if (gaz > 0 && vit < 8) { this.poussee += dt * 1.4; vf += (Math.sin(this.poussee * PI * 2) > -0.2 ? 7.5 : 3) * gaz * dt; } else { this.poussee = 0; if (gaz > 0 && vit < 24) vf += 3.2 * gaz * dt; }
      vf -= Math.sign(vf) * Math.min(Math.abs(vf), stop * dt); if (vf < 0) vf *= Math.exp(-dt * 7); if (vit < 0.5 && gaz <= 0 && pes.dot(f) < 0.9) { vf *= Math.exp(-dt * 6); vs *= Math.exp(-dt * 10); } v.copy(f).multiplyScalar(vf).addScaledVector(s, vs);
      if (I.hit('Space') && this.chute <= 0) { v.addScaledVector(Y, 3.3 + Math.min(1.1, av * 0.06)); this.decolle(); g.sound.whoosh(); }
    } else { this.yaw += this.steer * 3.4 * dt; this.tours += this.steer * 3.4 * dt; v.y -= GR * dt; const f = 1 - 0.0045 * vit * dt; v.x *= f; v.z *= f; this.airT += dt; this.grince *= Math.exp(-dt * 8); }
    // Déplacement, en suivant exactement le sol
    const ax = p.x, az = p.z; p.addScaledVector(v, dt); this.heurte(ax, az); const sol = m.sol(p.x, p.z), pas = Math.hypot(p.x - ax, p.z - az);
    if (this.enlair) { if (p.y <= sol) this.atterrit(sol); } else if (p.y - sol > 0.3 * pas + 0.012 && vit > 3.5 && v.y > -99) { this.decolle(); } else { p.y = sol; R.n(lx(), lz(), n, 1.6); const vn = v.dot(n); const l = v.length(); v.addScaledVector(n, -vn); if (l > 0.01 && Math.abs(vn) < l * 0.5) v.setLength(l - Math.abs(vn) * 0.12); }
    if (this.chute > 0) { this.chute -= dt; if (this.chute <= 0) { this.chute = 0; g.hud.hint('Allez, on repart.'); } }
    if (this.vite * 3.6 > this.data.max) this.data.max = this.vite * 3.6; this.hautZ = Math.min(this.hautZ, p.z);
    // Bruits : air, neige qui crisse
    const k = Math.min(1, this.vite / 20); g.sound.embruns(this.enlair ? k * 0.35 : k * (0.35 + 0.65 * (1 - dame * 0.4))); g.sound.skid(this.enlair ? 0 : this.grince * Math.min(1, this.vite / 6) * 0.75); g.hud.speed(Math.round(this.vite * 3.6)); g.needs.add('plaisir', dt * 0.25 * k); this.assis(dt); this.gerbe(dt, dame);
  }
  private decolle() { this.enlair = true; this.airT = 0; this.tours = 0; this.depart.copy(this.pos); this.sillons.coupe(); }
  private atterrit(sol: number) {
    const g = this.g, m = this.m, p = this.pos, v = this.vel; p.y = sol; this.enlair = false; m.relief.n(p.x - m.o.x, p.z - m.o.z, this.n, 1.6); const vn = -v.dot(this.n), cap = Math.atan2(v.x, v.z); let ecart = Math.abs(wrap(this.yaw - cap)); v.addScaledVector(this.n, vn); const d = Math.hypot(p.x - this.depart.x, p.z - this.depart.z), T = this.airT; this.flex = Math.min(0.28, vn * 0.04); if (T > 0.25) { g.sound.thud(Math.min(5, vn * 0.7)); this.bouffee(14 + vn * 5, 1); this.secoue = Math.min(0.12, vn * 0.012); }
    if (this.chute > 0) return; if (vn > 12.5 || (ecart > 1.05 && this.vite > 5)) { this.tombe(ecart > 1.05 ? 'Skis de travers à la réception !' : 'Trop haut, réception trop plate !'); return; } if (T > 0.75) { const tr = Math.round(Math.abs(this.tours) / (PI * 2)), t = tr ? `${tr * 360} ! ` : ''; if (d > this.data.saut) this.data.saut = d; g.hud.toast(`${t}Saut de ${d.toFixed(1).replace('.', ',')} m`); g.needs.add('plaisir', 2 + tr * 5 + Math.min(5, d * 0.25)); g.input.vibre(0.2, 0.4, 120); } ecart = 0;
  }
  tombe(mot: string) { if (this.chute > 0) return; const g = this.g; this.chute = 2.3; this.sens = Math.random() < 0.5 ? -1 : 1; this.data.chutes++; g.sound.thud(5); g.sound.plouf(0.25); this.secoue = 0.18; this.bouffee(70, 1.6); g.hud.toast(mot); g.needs.add('energie', -2); g.input.vibre(0.8, 0.5, 260); this.sillons.coupe(); }
  /** Arbres, pylônes, murs : on tape dedans si on va vite, sinon on glisse contre. */
  private heurte(ax: number, az: number) {
    const p = this.pos, W = this.g.physics.world, touche = (x: number, z: number) => { let c = -1; W.intersectionsWithShape({ x, y: p.y + 0.95, z }, { x: 0, y: 0, z: 0, w: 1 }, this.forme, (k) => { if (k.handle !== this.m.solId && !this.m.solIds.has(k.handle)) { c = k.handle; return false; } return true; }, undefined, groups(0xffff, G.STATIC)); return c; }, c = touche(p.x, p.z); if (c < 0) return; const v = this.vel, vit = this.vite, t = W.getCollider(c)?.translation(); let nx = ax - (t?.x ?? 0), nz = az - (t?.z ?? 0); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const choc = -(v.x * nx + v.z * nz); p.x = ax; p.z = az; if (choc > 5.5 || (l > 6 && vit > 6)) { v.x = nx * 1.6; v.z = nz * 1.6; v.y = Math.min(v.y, 0); this.tombe(l > 6 ? 'Aïe ! Droit dedans.' : Math.random() < 0.5 ? 'Aïe ! Un sapin.' : 'Le sapin a gagné.'); return; }
    if (l > 6) { v.multiplyScalar(-0.2); v.y = 0; return; } if (choc > 0) { v.x += nx * choc * 1.15; v.z += nz * choc * 1.15; } p.x += nx * 0.03; p.z += nz * 0.03;
  }

  // ---------- Corps et matériel ----------
  private assis(dt: number) {
    const p = this.g.player, C = p.char, n = this.n, luge = this.loue === 'luge', vit = this.vite, tour = this.steer * (vit > 1.2 ? lerp(2.15, 1.05, sm(vit, 4, 22)) : 0), H = C.look.height; this.flex *= Math.exp(-dt * 5); this.y += (this.pos.y - this.y) * ease(dt, 30); if (Math.abs(this.y - this.pos.y) > 0.25) this.y = this.pos.y + Math.sign(this.y - this.pos.y) * 0.25; const pos = new V(this.pos.x, this.y, this.pos.z);
    const penBut = this.enlair ? 0 : -clamp(Math.atan((vit * tour) / GR), -0.72, 0.72) * (luge ? 0.35 : 0.95); this.pen += (penBut - this.pen) * ease(dt, 6);
    const N = this.enlair ? n.clone().lerp(Y, 0.6).normalize() : n, f = new V(Math.sin(this.yaw), 0, Math.cos(this.yaw)); f.addScaledVector(N, -f.dot(N)).normalize(); const cible = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(N.clone().cross(f), N, f)); this.Qs.slerp(cible, dt > 0.017 && this.airT === 0 ? 1 : ease(dt, 18));
    const up = Y.clone().lerp(N, 0.62).normalize(), h = new V(Math.sin(this.yaw), 0, Math.cos(this.yaw)); h.addScaledVector(up, -h.dot(up)).normalize(); this.Qb.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(h), up, h)); const roul = (a: number) => new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), a), ch = this.chute > 0 ? Math.min(1, (2.3 - this.chute) * 5) * Math.min(1, this.chute * 1.6) : 0; this.Qb.multiply(roul(this.pen + ch * 1.35 * this.sens));
    p.facing = this.yaw; p.pos.copy(this.pos); this.g.player.vel.set(0, 0, 0);
    if (luge) { const at = (x: number, y: number, z: number) => new V(x, y, z).applyQuaternion(this.Qs).add(pos); this.luge.position.copy(pos); this.luge.quaternion.copy(this.Qs).multiply(roul(this.pen * 0.4)); p.ride = { pos: at(0, 0.27 - 0.47 * H, -0.28), quat: this.Qb }; C.reach.l = at(0.26, 0.3, 0.02); C.reach.r = at(-0.26, 0.3, 0.02); C.ski = null; return; }
    // Skis parallèles, en chasse-neige à petite vitesse, en travers pour s'arrêter net
    const lent = 1 - sm(vit, 4.5, 8), V1 = this.frein * lent * 0.36, trav = this.frein * (1 - lent) * 1.05 * (Math.sign(this.steer || 1)), flex = 0.1 + this.tuck * 0.2 + this.flex + Math.abs(this.pen) * 0.12 + this.frein * 0.08 + (this.enlair ? 0.12 : 0), Qk = ch > 0 ? this.Qb : this.Qs, eq = 0.125 + this.frein * lent * 0.13;
    const pieds = [1, -1].map((e) => { const a = -e * V1 + trav, q = Qk.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Y, a)).multiply(roul(ch > 0 ? 0 : this.pen * 0.85 + e * V1 * 0.6)), c = new V(e * eq, 0, e * this.steer * -0.05 + (this.frein * lent) * -0.05).applyQuaternion(Qk).add(pos); return { c, q, dir: new V(0, 0, 1).applyQuaternion(q), up: new V(0, 1, 0).applyQuaternion(q) }; }); pieds.forEach((k, i) => { this.skis[i].position.copy(k.c); this.skis[i].quaternion.copy(k.q); });
    const ch0 = pieds.map((k) => k.c.clone().addScaledVector(k.up, 0.125).addScaledVector(k.dir, -0.045)); C.ski = { l: ch0[0], r: ch0[1], dl: pieds[0].dir, dr: pieds[1].dir, up: pieds[0].up, buste: 0.26 + this.tuck * 0.62 + this.flex, tete: -0.16 - this.tuck * 0.5 }; const base = pos.clone().addScaledVector(new V(0, 1, 0).applyQuaternion(this.Qb), 0.035 - flex).addScaledVector(h, -flex * 0.42); p.ride = { pos: base, quat: this.Qb };
    const mains = (e: number) => { const q = this.poussee > 0 && !this.enlair ? Math.sin(this.poussee * PI * 2) : 0, x = e * lerp(0.34, 0.13, this.tuck), y = lerp(0.98, 0.98, this.tuck) + q * 0.13, z = lerp(0.4, 0.46, this.tuck) + q * 0.18; return new V(x * H, y * H, z).applyQuaternion(this.Qb).add(base); }; C.reach.l = mains(1); C.reach.r = mains(-1); const D = (x: number, y: number, z: number) => new V(x, y, z).applyQuaternion(this.Qb), plis: [number, number, number, number, number] = [0.5, 0.9, 1, 1, 1]; C.prise.l = { doigts: D(-0.5, -0.1, 0.85), paume: D(-0.8, 0.1, -0.5), plis }; C.prise.r = { doigts: D(0.5, -0.1, 0.85), paume: D(0.8, 0.1, -0.5), plis };
  }
  /** Neige soulevée et traces au sol. */
  private gerbe(dt: number, dame: number) {
    const vit = this.vite, v = this.vel, R = Math.random; if (!this.enlair && this.chute <= 0 && vit > 0.4) { const L = (this.loue === 'luge' ? [0.21, -0.21] : [0.125, -0.125]).map((x) => { const q = new V(x, 0, -0.3).applyQuaternion(this.Qs).add(this.pos); q.y = this.m.sol(q.x, q.z); return q; }) as [THREE.Vector3, THREE.Vector3], c = new V(1, 0, 0).applyQuaternion(this.Qs); this.sillons.pose(L, c, 0.035 + this.grince * 0.09 + (1 - dame) * 0.035, 0.42 + this.grince * 0.3); } else this.sillons.coupe();
    if (this.enlair) return; const f = (this.grince * 1.1 + (1 - dame) * 0.5 * sm(vit, 3, 10) + Math.abs(this.pen) * 0.5) * sm(vit, 2, 9) + (this.chute > 0 ? 0.7 * sm(vit, 0.5, 4) : 0); this.emis += dt * f * 110; const cote = Math.sign(-this.pen || this.steer || 1); while (this.emis > 1) { this.emis--; const q = new V((R() - 0.5) * 0.4 + cote * 0.12, 0.04, (R() - 0.5) * 1.3).applyQuaternion(this.Qs).add(this.pos), e = new V(cote * (0.8 + R() * 2.2), 0.8 + R() * 1.8, 0).applyQuaternion(this.Qs); this.poudre.jet(q, v.x * 0.55 + e.x * f, e.y * (0.5 + f * 0.6), v.z * 0.55 + e.z * f, 0.05 + R() * 0.16 * (0.5 + f), 0.45 + R() * 0.7); }
  }
  /** Boule de neige qui éclate. */ eclat(p: THREE.Vector3) { const R = Math.random; for (let i = 0; i < 26; i++) { const a = R() * 6.28, s = R() * 1.8; this.poudre.jet(p.clone(), Math.cos(a) * s, 0.4 + R() * 1.8, Math.sin(a) * s, 0.03 + R() * 0.07, 0.35 + R() * 0.4); } }
  private bouffee(n: number, k: number) { const R = Math.random; for (let i = 0; i < n; i++) { const a = R() * 6.28, s = (0.6 + R() * 2.4) * k; this.poudre.jet(this.pos.clone().add(new V(Math.cos(a) * 0.3, 0.1 + R() * 0.3, Math.sin(a) * 0.3)), this.vel.x * 0.5 + Math.cos(a) * s, 0.8 + R() * 2.4 * k, this.vel.z * 0.5 + Math.sin(a) * s, 0.08 + R() * 0.2, 0.6 + R() * 0.8); } }

  /** Après l'animation du corps : bâtons, casque, skis portés. */
  apres(dt: number) {
    const g = this.g, p = g.player, C = p.char, cam = g.view.camera, jour = clamp(g.sky.sun.intensity / 3, 0.06, 1); this.poudre.update(dt, g.view.gl.domElement.height, cam, 0.4 + jour * 1.7); const dedans = this.m.abri(p.pos), skis = this.loue === 'skis' && !dedans, vu = C.root.visible, mainsVues = vu || this.on; this.casque.visible = skis && vu; this.luge.visible = this.loue === 'luge' && !dedans && !this.siege; for (const s of this.skis) { s.visible = skis; s.geometry = this.geos[this.on || this.siege ? 0 : 1]; } for (const b of this.batons) b.visible = skis && this.on && mainsVues; if (!this.loue) return;
    const q = this.on ? this.Qb : C.root.getWorldQuaternion(new THREE.Quaternion()), D = (x: number, y: number, z: number) => new V(x, y, z).applyQuaternion(q); if (this.casque.visible) { this.casque.position.copy(C.headPos()).add(D(0, 0.112, 0.03)); this.casque.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), this.on ? 0.1 + this.tuck * 0.12 : 0.02)); }
    if (this.on && skis) { for (const [i, s] of [[0, 'L'], [1, 'R']] as const) { const e = i ? -1 : 1, b = this.batons[i], h = C.joint(`Bip01_${s}_Hand`).add(D(e * -0.02, -0.02, 0.07)), pl = this.poussee > 0 ? Math.max(0, Math.sin(this.poussee * PI * 2)) : 0, d = D(e * 0.12, -lerp(0.62, 1, pl), lerp(-0.85, -0.25, pl) - this.tuck * 0.5).normalize(); b.position.copy(h); b.quaternion.setFromUnitVectors(new V(0, -1, 0), d); } return; }
    if (this.siege && skis) { for (const [i, s] of [[0, 'L'], [1, 'R']] as const) { const f = C.joint(`Bip01_${s}_Foot`); this.skis[i].quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), 0.12)); this.skis[i].position.copy(f).add(D(0, -0.13, 0.05)); } return; }
    if (skis) { const e = C.joint('Bip01_R_UpperArm'), a = new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), 0.36); this.skis.forEach((s, i) => { s.quaternion.copy(q).multiply(a).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), i ? PI / 2 : -PI / 2)); s.position.copy(e).add(D(-0.03 + i * 0.05, 0.13, -0.05)); }); if (p.free && !p.held) { C.reach.r = e.clone().add(D(-0.005, -0.055, 0.34)); this.epaule = true; } else if (this.epaule) { C.reach.r = null; this.epaule = false; } return; }
    if (this.luge.visible && !this.on) { const h = p.pos.clone().add(D(0.1, 0, -1.15)); h.y = this.m.sol(h.x, h.z); this.luge.position.copy(h); const n = this.m.relief.n(h.x - this.m.o.x, h.z - this.m.o.z), f = D(0, 0, 1); f.addScaledVector(n, -f.dot(n)).normalize(); this.luge.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(n.clone().cross(f), n, f)); }
  }
  range() { if (this.on) this.leave(true); if (this.epaule) { this.g.player.char.reach.r = null; this.epaule = false; } }

  camera(dt: number, cam: THREE.PerspectiveCamera) {
    const p = this.g.player, I = this.g.input, vit = this.vite, C = p.char; this.reste = I.regarde ? 0 : this.reste + dt; this.secoue *= Math.exp(-dt * 7); const cap = vit > 2.5 ? this.yaw + clamp(wrap(Math.atan2(this.vel.x, this.vel.z) - this.yaw), -0.9, 0.9) * 0.6 : this.enlair ? this.last : this.yaw, moi = wrap(p.camYaw - cap - PI); this.last = cap; const pente = Math.atan2(this.n.x * Math.sin(cap) + this.n.z * Math.cos(cap), this.n.y), pre = p.zoom < 0.62; if (this.reste > 1 && !this.enlair) { const k = ease(dt, pre ? 5 : 3.2); p.camYaw -= moi * k; p.camPitch += (0.14 + Math.max(0, pente) * 0.75 - p.camPitch) * k; }
    if (pre) { const h = this.pos.clone(); h.y = this.y; cam.position.copy(h).add(new V(0, 1.6 * C.look.height - 0.16 - this.tuck * 0.32 - this.flex, 0.1).applyQuaternion(this.Qb)); cam.rotation.set(-p.camPitch, p.camYaw, -this.pen * 0.5, 'YXZ'); C.opacity(0); } else { C.opacity(1); const to = new V(this.pos.x, this.y + 1.25, this.pos.z), d = p.camDir().negate(); cam.position.copy(to).addScaledVector(d, 3.3 * p.zoom + 0.5 + Math.min(1.5, vit * 0.06)); cam.position.y = Math.max(cam.position.y, this.m.plancher(cam.position.x, cam.position.z) + 0.35); cam.lookAt(to.x, to.y - 0.05, to.z); }
    cam.position.y -= this.secoue * (0.5 + 0.5 * Math.sin(performance.now() / 22));
  }
}
