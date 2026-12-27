// Les engins de l'île : deux jet-skis et un petit sous-marin à bulle, conduits par le joueur.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../game';
import type { Island } from '../world/island';
import { G, groups, RAPIER } from '../core/physics';
import { ILE, mer, rivage, sol } from '../world/relief';
import { LIEUX, auLarge, type Fonds } from '../world/fonds';
import { sign } from '../world/facade';
import { Gouttes, Sillage } from '../render/embruns';
import { wrap } from './character';

const V = THREE.Vector3, PI = Math.PI, sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, ease = (dt: number, k: number) => 1 - Math.exp(-dt * k);
/** Ce que conduit le joueur (voiture, jet-ski, sous-marin). */
export interface Pilote { camera(dt: number, cam: THREE.PerspectiveCamera): void; leave(force?: boolean): void; touches: [string, string][] }

/** Partie commune : position dans le monde, orientation, points du véhicule. */
abstract class Engin {
  pos = new V(); vel = new V(); yaw = 0; quat = new THREE.Quaternion(); root = new THREE.Group(); protected body: RAPIER.RigidBody; abstract label: string; abstract port: [number, number, number]; /** Hauteur de l'origine au repos. */ protected flot = -0.25;
  constructor(protected g: Game, protected ile: Island) { ile.group.add(this.root); this.body = g.physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(ILE.x, -90, 0)); }
  /** Point de l'engin (x gauche, y haut, z avant) → monde. */
  at(x: number, y: number, z: number) { return new V(x, y, z).applyQuaternion(this.quat).add(this.pos); }
  local(p: THREE.Vector3): [number, number] { const dx = p.x - this.pos.x, dz = p.z - this.pos.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [dx * c - dz * s, dx * s + dz * c]; }
  get v() { return this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw); }
  get ix() { return this.pos.x - ILE.x; } get iz() { return this.pos.z - ILE.z; }
  protected mer(x: number, z: number) { return mer(x - ILE.x, z - ILE.z, this.ile.sea.t); }
  protected pose(pitch: number, roll: number) { this.quat.setFromEuler(new THREE.Euler(pitch, this.yaw, roll, 'YXZ')); this.root.position.set(this.ix, this.pos.y, this.iz); this.root.quaternion.copy(this.quat); this.body.setNextKinematicTranslation(this.pos); this.body.setNextKinematicRotation(this.quat); }
  gare() { const [x, z, y] = this.port; this.pos.set(ILE.x + x, this.flot, ILE.z + z); this.yaw = y; this.vel.set(0, 0, 0); this.pose(0, 0); this.body.setTranslation(this.pos, true); this.body.setRotation(this.quat, true); }
  get loinDuPort() { return Math.hypot(this.ix - this.port[0], this.iz - this.port[1]); }
}

export class Jet extends Engin {
  label = 'le jet-ski'; private guidon!: THREE.Object3D; private steer = 0; private pitch = 0; private roll = 0; private trim = 0; private cible = 0; enlair = false; private hitT = 0; plein = 0; private box = new RAPIER.Cuboid(0.52, 0.7, 1.5); private coeur = new RAPIER.Cuboid(0.3, 0.6, 1.1); /** Hauteur de l'eau sous la coque. */ eau = 0; private ignore = new Set<number>();
  constructor(g: Game, ile: Island, src: THREE.Object3D, public port: [number, number, number], bleu: boolean) {
    super(g, ile); const o = src.clone(true); o.traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; const t = (m.material as THREE.MeshStandardMaterial).clone(); t.roughness = Math.min(t.roughness, 0.45); if (t.transparent) t.depthWrite = false; if (bleu) { t.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ float r = max(0., diffuseColor.r - max(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.bgr * vec3(.1, .55, 1.05) + vec3(0., r*.32, 0.), smoothstep(.03, .2, r)); }'); }; t.customProgramCacheKey = () => 'jet-bleu'; } m.material = t; });
    this.root.add(o); this.guidon = o.getObjectByName('guidon')!; g.physics.world.createCollider(RAPIER.ColliderDesc.cuboid(0.55, 0.32, 1.5).setTranslation(0, 0.42, 0).setCollisionGroups(groups(G.STATIC, 0xffff)), this.body); this.gare();
  }
  private free(x: number, z: number, yaw: number) {
    let ok = true; this.g.physics.world.intersectionsWithShape({ x, y: Math.max(this.pos.y, this.eau - 0.3) + 0.95, z }, { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, this.box, (c) => { if (c.handle !== this.ile.solId && !this.ignore.has(c.handle)) ok = false; return ok; }, undefined, groups(0xffff, G.STATIC), undefined, this.body); return ok;
  }
  /** gaz : 1 accélère, -1 freine puis recule ; turn : 1 = gauche. */
  update(dt: number, gaz: number, turn: number, mine: boolean) {
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw), { x, z } = this.pos, hb = this.mer(x + S * 1.2, z + C * 1.2), hs = this.mer(x - S * 1.1, z - C * 1.1), hg = this.mer(x + C * 0.5, z - S * 0.5), hd = this.mer(x - C * 0.5, z + S * 0.5), moy = (this.eau = (hb + hs + hg + hd) / 4);
    let fwd = this.vel.x * S + this.vel.z * C, lat = this.vel.x * C - this.vel.z * S; const f = Math.abs(fwd), plane = sm(f, 3, 11); this.hitT -= dt;
    // Flottaison : l'eau pousse vers le haut mais ne retient pas, donc on décolle sur les vagues
    const but = moy - 0.27 + 0.12 * plane + this.trim * 0.7, vb = clamp((but - this.cible) / Math.max(dt, 1e-3), -5, 5), was = this.enlair; this.cible = but; this.enlair = this.pos.y > but + 0.1; this.vel.y += (this.enlair ? -8.6 : Math.max(-8.6, (but - this.pos.y) * 70 - (this.vel.y - vb) * 9)) * dt; if (was && !this.enlair && this.vel.y < -1.1) { this.plein = Math.min(1, -this.vel.y / 4); this.g.sound.plouf(this.plein * 0.7); if (mine) this.ile.engins!.secousse = Math.min(0.1, this.plein * 0.09); }
    this.pos.y += this.vel.y * dt;
    // Pousse, frein, dérive
    const prise = this.enlair ? 0.15 : 1; if (gaz > 0) fwd += (fwd < -0.5 ? 9 * gaz : 7.5 * (gaz - Math.max(0, fwd) / 26)) * dt * prise; else if (gaz < 0) fwd += (fwd > 0.4 ? 8 * gaz : fwd > 3 * gaz ? 2.4 * gaz : 0) * dt * prise; fwd -= (fwd * (gaz ? 0.05 : 0.42) + Math.sign(fwd) * (gaz ? 0 : Math.min(0.25, f))) * dt * prise; lat *= Math.exp(-dt * (this.enlair ? 0.1 : 2.1));
    // Quelqu'un dans l'eau devant : il ralentit tout seul
    let near = Infinity; const sg = Math.sign(fwd || gaz || 1); if (mine) for (const n of this.ile.gens.list) { if (n.hidden) continue; const [a, b] = this.local(n.pos), d = b * sg - 1.7; if (Math.abs(a) < 1.35 && d > -0.6 && d < near) near = d; } const calme = Math.sqrt(2 * 8 * Math.max(0, near - 1.2)); if (Math.abs(fwd) > calme) fwd = Math.sign(fwd) * Math.max(calme, Math.abs(fwd) - 14 * dt);
    this.steer += (turn - this.steer) * ease(dt, turn ? 5 : 7); const tour = this.steer * (0.12 + 1.15 * Math.min(1, f / 4.5)) * (1 - 0.35 * Math.min(1, f / 18)) * (gaz > 0 || f < 3 ? 1 : 0.7) * (fwd < -0.4 ? -1 : 1) * (this.enlair ? 0.35 : 1), yaw = this.yaw + tour * dt;
    // Trop loin : le courant ramène doucement vers l'île
    const R = Math.hypot(this.ix, this.iz), hors = sm(R, 850, 960); this.vel.x = S * fwd + C * lat; this.vel.z = C * fwd - S * lat; if (hors > 0) { const vr = (this.vel.x * this.ix + this.vel.z * this.iz) / R; if (vr > 0) { this.vel.x -= (this.ix / R) * vr * hors; this.vel.z -= (this.iz / R) * vr * hors; } if (mine) this.g.hud.hint('Au-delà, c’est le grand océan. Fais demi-tour !'); }
    // Haut-fond : la coque frotte le sable et s'arrête
    const nx = x + this.vel.x * dt, nz = z + this.vel.z * dt, av = 1.45 * Math.sign(fwd || 1), sable = (a: number, b: number) => sol(a - ILE.x, b - ILE.z), s1 = sable(nx + S * av, nz + C * av), s0 = sable(x + S * av, z + C * av), sec = sm(s1, -0.5, -0.2); let gx = nx, gz = nz; if (sec > 0 && s1 >= s0) { const k = Math.exp(-dt * 16 * sec); this.vel.x *= k; this.vel.z *= k; gx = x + this.vel.x * dt; gz = z + this.vel.z * dt; if (s1 > -0.14) { gx = x; gz = z; this.vel.x = this.vel.z = 0; } } this.pos.y = Math.max(this.pos.y, sable(x, z) + 0.03); if (this.pos.y <= sable(x, z) + 0.031) this.vel.y = Math.max(0, this.vel.y);
    if (mine && (f > 0.05 || Math.abs(tour) > 0.01)) {
      this.ignore.clear(); const rot = { x: 0, y: Math.sin(this.yaw / 2), z: 0, w: Math.cos(this.yaw / 2) }; this.g.physics.world.intersectionsWithShape({ x, y: Math.max(this.pos.y, this.eau - 0.3) + 0.95, z }, rot, this.coeur, (c) => { this.ignore.add(c.handle); return true; }, undefined, groups(0xffff, G.STATIC), undefined, this.body);
      if (this.free(gx, gz, yaw)) { this.pos.x = gx; this.pos.z = gz; this.yaw = yaw; } else {
        let ok = false; for (const [o, q] of [[0.05, 0.02], [0.12, 0.05]]) for (const s of [1, -1]) if (!ok) { const X = gx + C * o * s, Z = gz - S * o * s; if (this.free(X, Z, this.yaw + q * s)) { this.pos.x = X; this.pos.z = Z; this.yaw += q * s; ok = true; } } if (ok) this.vel.multiplyScalar(1 - Math.min(0.5, dt * 3)); else { if (f > 1.5 && this.hitT <= 0) { this.hitT = 0.6; this.g.sound.thud(3 + f); } this.vel.x *= -0.18; this.vel.z *= -0.18; }
      }
    } else { this.pos.x = gx; this.pos.z = gz; }
    if (!mine) { this.vel.x *= Math.exp(-dt); this.vel.z *= Math.exp(-dt); }
    // Assiette : pente de l'eau, nez qui se lève à l'accélération, penché dans les virages
    this.trim += ((gaz > 0 ? 0.1 * (1 - 0.5 * plane) : gaz < 0 && fwd > 1 ? -0.07 : 0.02) - this.trim) * ease(dt, 3); const p0 = this.enlair ? clamp(-this.vel.y * 0.035, -0.16, 0.12) : -Math.atan2(hb - hs, 2.3) - this.trim, r0 = (this.enlair ? 0 : Math.atan2(hg - hd, 1)) * 0.8 - clamp(tour * f * 0.032, -0.42, 0.42); this.pitch += (p0 - this.pitch) * ease(dt, this.enlair ? 2 : 9); this.roll += (r0 - this.roll) * ease(dt, 7);
    this.pose(this.pitch, this.roll); if (this.guidon) this.guidon.quaternion.setFromAxisAngle(new V(0, 0.86, -0.5), this.steer * 0.5); return { f, plane };
  }
  get braquage() { return this.steer; }
}

/** Petit sous-marin d'exploration : une grande bulle transparente entre deux flotteurs. Le centre de la bulle est l'origine. */
export class SousMarin extends Engin {
  label = 'le sous-marin'; port: [number, number, number]; phares = false; helices: THREE.Object3D[] = []; private pitch = 0; private roll = 0; private steer = 0; surface = true; private ctrl: RAPIER.KinematicCharacterController; private col: RAPIER.Collider; private lampes: THREE.MeshStandardMaterial; spot = new THREE.SpotLight('#cfeaf6', 0, 75, 0.72, 0.9, 1); private ecran!: THREE.CanvasTexture; private carte!: HTMLCanvasElement; private ecranT = 0; manette = new THREE.Group(); levier = new THREE.Group(); private hitT = 0; poussee = 0; protected override flot = 0.8;
  static R = 1.05;
  constructor(g: Game, ile: Island, port: [number, number, number]) {
    super(g, ile); this.port = port; const A = g.assets, R = SousMarin.R, jaune = new THREE.MeshPhysicalMaterial({ color: '#f0a516', roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.12 }), noir = A.plain('#1b1f23', 0.55), gris = A.plain('#aeb6bc', 0.28, 0.85), cuir = A.plain('#2b3036', 0.75), L = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const met = (m: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { geo.applyMatrix4(new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V(1, 1, 1))); for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k); (L.get(m) ?? L.set(m, []).get(m)!).push(geo.index ? geo.toNonIndexed() : geo); }, boite = (sx: number, sy: number, sz: number, r = 0.03) => arrondi(sx, sy, sz, r);
    for (const s of [-1, 1]) {
      met(jaune, new THREE.CapsuleGeometry(0.3, 2.5, 10, 28), s * 1.2, -0.98, -0.1, PI / 2); met(noir, new THREE.TorusGeometry(0.303, 0.018, 8, 36), s * 1.2, -0.98, 0.75); met(noir, new THREE.TorusGeometry(0.303, 0.018, 8, 36), s * 1.2, -0.98, -0.95); met(noir, boite(0.12, 0.09, 2.3), s * 1.2, -1.3, -0.1);
      for (const z of [0.42, -0.72]) met(gris, new THREE.CylinderGeometry(0.045, 0.045, 0.62, 12), s * 0.93, -0.84, z, 0, 0, PI / 2 + s * 0.12); // bras vers la bulle
      met(noir, new THREE.CylinderGeometry(0.075, 0.09, 0.16, 16), s * 1.2, -0.63, 1.02, PI / 2); met(gris, new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8), s * 1.2, -0.72, 0.98);
      const c = new THREE.Group(); c.position.set(s * 0.66, -0.5, -1.42); met(noir, tube(0.23, 0.19, 0.2), s * 0.66, -0.5, -1.42, PI / 2); met(gris, new THREE.CylinderGeometry(0.06, 0.035, 0.34, 12), s * 0.66, -0.5, -1.36, PI / 2); met(gris, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), s * 0.5, -0.5, -1.28, 0, 0, PI / 2); c.add(helice(gris, 0.18)); this.root.add(c); this.helices.push(c);
      const d = new THREE.Group(); d.position.set(s * 1.2, -0.62, -0.62); d.rotation.x = PI / 2; met(noir, tube(0.2, 0.165, 0.16), s * 1.2, -0.62, -0.62); d.add(helice(gris, 0.155)); this.root.add(d); this.helices.push(d);
      met(gris, new THREE.TorusGeometry(0.62, 0.022, 8, 24, PI), s * 0.98, -0.7, -0.15, 0, PI / 2); // arceaux
    }
    met(gris, new THREE.TorusGeometry(0.86, 0.045, 10, 72), 0, -0.63, 0, PI / 2); met(noir, new THREE.TorusGeometry(0.885, 0.02, 8, 72), 0, -0.585, 0, PI / 2); met(gris, new THREE.TorusGeometry(0.35, 0.032, 10, 48), 0, 0.99, 0, PI / 2); met(noir, new THREE.TorusGeometry(0.31, 0.014, 8, 48), 0, 1.03, 0, PI / 2); met(gris, new THREE.CapsuleGeometry(0.014, 0.2, 4, 8), 0, 1.15, 0, 0, 0, PI / 2); for (const s of [-1, 1]) met(gris, new THREE.CylinderGeometry(0.012, 0.012, 0.09, 8), s * 0.1, 1.11, 0);
    met(jaune, new THREE.CapsuleGeometry(0.36, 0.72, 10, 24), 0, -0.72, -1.25, 0, 0, PI / 2); met(jaune, boite(0.07, 0.62, 0.5, 0.03), 0, -0.2, -1.5, -0.25); met(noir, boite(1.3, 0.05, 0.06), 0, -0.95, 0.72); met(noir, boite(1.3, 0.05, 0.06), 0, -0.95, -0.72);
    // La cabine : siège, repose-pieds, accoudoirs. Le bas de la bulle reste ouvert à la vue.
    met(cuir, boite(0.5, 0.11, 0.48, 0.05), 0, -0.53, -0.16); met(cuir, boite(0.48, 0.62, 0.1, 0.045), 0, -0.18, -0.45, -0.16); met(cuir, boite(0.27, 0.17, 0.09, 0.04), 0, 0.22, -0.52, -0.16); met(gris, new THREE.CylinderGeometry(0.05, 0.08, 0.36, 12), 0, -0.74, -0.18); met(noir, boite(0.46, 0.025, 0.2, 0.01), 0, -0.89, 0.3); for (const s of [-1, 1]) { met(cuir, boite(0.075, 0.05, 0.36, 0.02), s * 0.31, -0.31, 0); met(gris, boite(0.03, 0.22, 0.05, 0.01), s * 0.31, -0.44, -0.08); met(gris, new THREE.CylinderGeometry(0.012, 0.012, 0.4, 8), s * 0.19, -0.76, 0.12, 0.8); }
    met(gris, new THREE.CylinderGeometry(0.014, 0.014, 0.5, 8), 0, -0.68, 0.52, -0.35); met(noir, boite(0.66, 0.24, 0.025, 0.012), 0, -0.43, 0.63, -0.72);
    for (const [m, l] of L) { const o = new THREE.Mesh(mergeGeometries(l)!, m); o.castShadow = o.receiveShadow = true; this.root.add(o); }
    for (const [grp, s] of [[this.manette, -1], [this.levier, 1]] as const) { grp.position.set(s * 0.31, -0.285, 0.13); const t = new THREE.Mesh(mergeGeometries([new THREE.CylinderGeometry(0.009, 0.012, 0.1, 10).translate(0, 0.05, 0), (s < 0 ? new THREE.CapsuleGeometry(0.019, 0.065, 6, 14) : new THREE.SphereGeometry(0.027, 16, 12)).translate(0, 0.125, 0)])!, noir); grp.add(t); this.root.add(grp); }
    this.lampes = new THREE.MeshStandardMaterial({ color: '#e8f2f6', emissive: '#e6f6ff', emissiveIntensity: 0, roughness: 0.2 }); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.066, 20), this.lampes); l.position.set(s * 1.2, -0.63, 1.103); this.root.add(l); const n = sign('LAGON 1', 0.9, 0.17, '#f0a516', '#14283a', 'system-ui, sans-serif'); n.position.set(s * 1.503, -0.98, -0.1); n.rotation.y = (s * PI) / 2; this.root.add(n); }
    this.spot.position.set(0, -0.35, 1.2); this.spot.target.position.set(0, -2.2, 14); this.root.add(this.spot, this.spot.target);
    // La bulle : presque invisible de l'intérieur, reflets sur les bords vue de dehors
    const s = g.sky.uniforms, verre = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { sunDir: s.sunDir, zenith: s.zenith, horizon: s.horizon, sunCol: s.sunCol, uSous: ile.uSous }, vertexShader: 'varying vec3 vN, vP; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vN, vP; uniform vec3 sunDir, zenith, horizon, sunCol; uniform float uSous; void main(){ vec3 W = normalize(cameraPosition - vP), N = normalize(vN); float dedans = step(dot(N, W), 0.); N *= 1. - 2.*dedans; float nv = max(dot(N, W), 0.), F = .02 + .98*pow(1.-nv, 5.); vec3 r = reflect(-W, N); vec3 c = mix(horizon, zenith, pow(max(r.y,0.), .45)) * mix(1., .55, step(r.y, 0.)); float sp = pow(max(dot(r, sunDir),0.), 260.) * 5.; float a = clamp((F*.85 + .035) * mix(1., .2, dedans) * mix(1., 1.6 - 1.3*dedans, uSous), 0., .9); gl_FragColor = vec4(c + sunCol*sp*(1.-dedans)*(1.-uSous*.8), clamp(a + sp*(1.-dedans)*.6*(1.-uSous), 0., 1.));\n#include <colorspace_fragment>\n}` });
    const bulle = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 40), verre); bulle.renderOrder = 8; this.root.add(bulle); this.ecrans();
    const W = g.physics.world; this.col = W.createCollider(RAPIER.ColliderDesc.ball(1.32).setCollisionGroups(groups(G.STATIC, 0xffff)), this.body); this.ctrl = W.createCharacterController(0.04); this.ctrl.setSlideEnabled(true); this.ctrl.setMaxSlopeClimbAngle(1.57); this.ctrl.setMinSlopeSlideAngle(1.57); this.gare();
  }
  /** Deux petits écrans sous le regard : profondeur, cap, vitesse, et la carte des fonds. */
  private ecrans() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 384; this.ecran = new THREE.CanvasTexture(c); this.ecran.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.2325), new THREE.MeshBasicMaterial({ map: this.ecran, fog: false })); m.position.set(0, -0.4195, 0.619); m.rotation.set(0.72, PI, 0, 'YXZ'); m.rotation.set(-0.72, PI, 0, 'YXZ'); this.root.add(m);
    const k = (this.carte = document.createElement('canvas')), n = 96; k.width = k.height = n; const x = k.getContext('2d')!, im = x.createImageData(n, n), R = 330; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = ((i + 0.5) / n) * 2 * R - R, Z = ((j + 0.5) / n) * 2 * R - R, d = rivage(X, Z), h = sol(X, Z, d), t = clamp(-h / 30, 0, 1); im.data.set(d > 0 ? [196, 178, 120, 255] : [lerp(70, 8, t), lerp(190, 40, t), lerp(200, 92, t), 255], (j * n + i) * 4); } x.putImageData(im, 0, 0);
  }
  private dessine() {
    const c = this.ecran.image as HTMLCanvasElement, x = c.getContext('2d')!, R = 330, px = (X: number) => 640 + ((X + R) / (2 * R)) * 384, pz = (Z: number) => ((Z + R) / (2 * R)) * 384; x.fillStyle = '#04141f'; x.fillRect(0, 0, 640, 384); x.imageSmoothingEnabled = true; x.drawImage(this.carte, 640, 0, 384, 384);
    x.fillStyle = '#7fe3ff'; x.font = '600 34px system-ui, sans-serif'; x.fillText('PROFONDEUR', 40, 62); x.fillText('SOUS LA COQUE', 40, 226); x.textAlign = 'right'; x.fillText('CAP', 600, 62); x.fillText('VITESSE', 600, 226); x.fillStyle = '#ffffff'; x.font = '700 92px system-ui, sans-serif'; x.fillText(`${['S', 'SE', 'E', 'NE', 'N', 'NO', 'O', 'SO'][((Math.round(this.yaw / (PI / 4)) % 8) + 8) % 8]}`, 600, 150); x.fillText(`${Math.round(Math.hypot(this.vel.x, this.vel.z) * 3.6)}`, 600, 314); x.textAlign = 'left'; x.fillText(`${Math.max(0, -this.pos.y).toFixed(0)} m`, 40, 150); x.fillText(`${Math.max(0, this.pos.y - 1.3 - sol(this.ix, this.iz)).toFixed(0)} m`, 40, 314);
    x.font = '600 25px system-ui, sans-serif'; x.textAlign = 'center'; for (const [k, l] of Object.entries(LIEUX)) { const p = auLarge(...l); x.fillStyle = '#ffd34d'; x.beginPath(); x.arc(px(p.x), pz(p.z), 6, 0, 7); x.fill(); x.fillText({ epave: 'Épave', avion: 'Avion', amphores: 'Trésor', arche: 'Arche', algues: 'Algues' }[k]!, px(p.x), pz(p.z) - 12); } x.textAlign = 'left';
    x.save(); x.translate(px(this.ix), pz(this.iz)); x.rotate(-this.yaw + PI); x.fillStyle = '#ff3b2f'; x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -20); x.lineTo(13, 15); x.lineTo(-13, 15); x.closePath(); x.fill(); x.stroke(); x.restore(); this.ecran.needsUpdate = true;
  }
  get plafond() { return this.mer(this.pos.x, this.pos.z) + 0.8; }
  /** gaz : avancer ou reculer ; turn : 1 = gauche ; haut : 1 monter, -1 descendre. */
  update(dt: number, gaz: number, turn: number, haut: number, mine: boolean) {
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw), { x, z } = this.pos; let fwd = this.vel.x * S + this.vel.z * C, lat = this.vel.x * C - this.vel.z * S; this.hitT -= dt; fwd += gaz * (gaz > 0 ? 3.5 : 2.4) * dt; fwd *= Math.exp(-dt * 0.48); lat *= Math.exp(-dt * 1.5); this.steer += (turn - this.steer) * ease(dt, 3.2); this.yaw += this.steer * 0.95 * dt; const top = this.plafond, enHaut = this.pos.y > top - 0.75;
    if (enHaut && haut >= 0) this.vel.y += ((top - this.pos.y) * 9 - this.vel.y * 4) * dt; else { this.vel.y += haut * 3.1 * dt; this.vel.y *= Math.exp(-dt * 1.05); if (this.pos.y > top) this.vel.y -= 4 * dt; } this.surface = enHaut;
    const n = this.yaw; this.vel.x = Math.sin(n) * fwd + Math.cos(n) * lat; this.vel.z = Math.cos(n) * fwd - Math.sin(n) * lat; const R = Math.hypot(this.ix, this.iz), hors = sm(R, 285, 305); if (hors > 0) { const vr = (this.vel.x * this.ix + this.vel.z * this.iz) / R; if (vr > 0) { this.vel.x -= (this.ix / R) * vr * hors; this.vel.z -= (this.iz / R) * vr * hors; } if (mine) this.g.hud.hint('Plus loin, l’eau devient trop profonde pour la bulle. Fais demi-tour.'); }
    if (mine) {
      const w = { x: this.vel.x * dt, y: this.vel.y * dt, z: this.vel.z * dt }; this.ctrl.computeColliderMovement(this.col, w, undefined, groups(0xffff, G.STATIC), (c) => c.handle !== this.ile.solId && c.parent()?.handle !== this.body.handle); const m = this.ctrl.computedMovement(), l = Math.hypot(w.x, w.y, w.z), perdu = Math.hypot(w.x - m.x, w.y - m.y, w.z - m.z); this.pos.x += m.x; this.pos.y += m.y; this.pos.z += m.z;
      if (l > 1e-5 && perdu > l * 0.35) { const v = this.vel.length(); if (v > 1 && this.hitT <= 0) { this.hitT = 0.8; this.g.sound.thud(2 + v * 1.5); } this.vel.set(m.x, m.y, m.z).divideScalar(Math.max(dt, 1e-3)).multiplyScalar(0.85); }
    } else { this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt; this.pos.z += this.vel.z * dt; this.vel.x *= 0.98; this.vel.z *= 0.98; }
    // Le fond : on glisse au-dessus, sans jamais s'y enfoncer
    let bas = -99; for (const [a, b] of [[0, 0], [0, 1.4], [0, -1.4], [1.2, 0.6], [-1.2, 0.6], [1.2, -0.9], [-1.2, -0.9]]) bas = Math.max(bas, sol(this.ix + C * a + S * b, this.iz - S * a + C * b)); bas += 1.42; if (this.pos.y < bas) { if (bas > top + 0.05) { this.pos.x = x; this.pos.z = z; this.vel.x *= -0.1; this.vel.z *= -0.1; } else { this.pos.y += (bas - this.pos.y) * ease(dt, 12); this.vel.y = Math.max(0, this.vel.y); } }
    const calme = this.surface && !mine ? 1 : 0.35, t = this.ile.sea.t; this.pitch += (clamp(-this.vel.y * 0.035 - (gaz * 0.045), -0.13, 0.13) + Math.sin(t * 0.9) * 0.012 * calme - this.pitch) * ease(dt, 2.2); this.roll += (-this.steer * Math.min(1, Math.abs(fwd) / 4) * 0.09 + Math.sin(t * 0.7 + 1) * 0.014 * calme - this.roll) * ease(dt, 2.2); this.pose(this.pitch, this.roll); this.poussee += (Math.min(1, Math.abs(gaz) + Math.abs(haut) * 0.7 + Math.abs(turn) * 0.3) - this.poussee) * ease(dt, 4);
    for (const [i, h] of this.helices.entries()) h.children[0].rotation.z += dt * (i % 2 ? 6 + haut * 22 : 4 + gaz * 26) * (mine ? 1 : 0); this.manette.rotation.set(gaz * 0.22, 0, turn * -0.24); this.levier.rotation.x = -haut * 0.3; this.lampes.emissiveIntensity = this.phares ? 9 : 0; this.spot.intensity += ((this.phares ? 130 : 0) - this.spot.intensity) * ease(dt, 8); if (mine && (this.ecranT -= dt) < 0) { this.ecranT = 0.2; this.dessine(); }
  }
}
const arrondi = (sx: number, sy: number, sz: number, r: number) => { const s = new THREE.Shape(), a = sx / 2 - r, b = sy / 2 - r; s.absarc(a, b, r, 0, PI / 2); s.absarc(-a, b, r, PI / 2, PI); s.absarc(-a, -b, r, PI, PI * 1.5); s.absarc(a, -b, r, PI * 1.5, PI * 2); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, sz - r * 0.8), bevelEnabled: true, bevelSize: r * 0.4, bevelThickness: r * 0.4, bevelOffset: -r * 0.4, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -(sz - r * 0.8) / 2); return g; };
const tube = (r1: number, r0: number, l: number) => new THREE.LatheGeometry([[r0, -l / 2], [r1 * 0.97, -l / 2], [r1, -l * 0.2], [r1, l * 0.2], [r1 * 0.95, l / 2], [r0, l / 2], [r0, -l / 2]].map(([a, b]) => new THREE.Vector2(a, b)), 28);
function helice(m: THREE.Material, r: number) { const l: THREE.BufferGeometry[] = [new THREE.SphereGeometry(r * 0.24, 12, 8)]; for (let i = 0; i < 4; i++) { const p = new THREE.SphereGeometry(r * 0.42, 10, 6); p.scale(0.52, 1, 0.07); p.translate(0, r * 0.56, 0); p.rotateY(0.6); p.rotateZ((i * PI) / 2); l.push(p); } return new THREE.Mesh(mergeGeometries(l)!, m); }

/** Taille d'une goutte : surtout des fines, et un peu de brume. */
const brume = () => (Math.random() < 0.84 ? 0.012 + Math.random() ** 2 * 0.04 : 0.11 + Math.random() * 0.07);

/** Tous les engins de l'île, et celui que conduit le joueur. */
export class Engins implements Pilote {
  jets: Jet[] = []; sub!: SousMarin; mien: Jet | SousMarin | null = null; secousse = 0; private gouttes!: Gouttes; private bulles!: Gouttes; private sillage!: Sillage; private reste = 9; private last = 0; private dedans = false; private dist = 5; private vue = 1; private loinT = 0; private emis = 0; private etait = false;
  constructor(private g: Game, private ile: Island, readonly ponton: { x: number; y: number; e: number }) {}
  async build() {
    const src = await this.g.assets.glb('models/mer/jetski.glb'), { x, e } = this.ponton, g = this.g, ile = this.ile; this.jets = [new Jet(g, ile, src, [x + 3.25, e - 3.2, PI / 2], false), new Jet(g, ile, src, [x + 3.25, e - 5.4, PI / 2], true)]; this.sub = new SousMarin(g, ile, [x + 0.6, e + 6.15, 0]);
    this.gouttes = new Gouttes(ile.group, 2600, false, ile.sea.u.uLum); this.bulles = new Gouttes(ile.group, 260, true, ile.sea.u.uLum); this.sillage = new Sillage(ile.group, ile.sea.noise, ile.sea.u.uLum, () => ile.sea.t);
    for (const [i, j] of this.jets.entries()) { const p = new V(); g.things.add({ id: 'engin-jet' + i, pos: p, reach: 2.7, sight: false, label: () => { p.copy(j.at(0, 0.75, -0.25)); return this.dispo ? (g.player.nage ? 'Monter sur le jet-ski' : 'Conduire le jet-ski') : null; }, use: () => this.enter(j) }); }
    { const p = new V(); g.things.add({ id: 'engin-sous-marin', pos: p, reach: 3.1, sight: false, label: () => { p.copy(this.sub.at(0, 0.4, 0)); return this.dispo && this.sub.surface ? 'Conduire le sous-marin' : null; }, use: () => this.enter(this.sub) }); }
  }
  private get dispo() { const p = this.g.player; return this.ile.on && p.free && !p.held; }
  /** Position de l'engin conduit, dans le repère de l'île. */ get ici() { const m = this.mien; return m ? new V(m.ix, m.pos.y, m.iz) : null; }
  get sousMarin() { return !!this.mien && this.mien === this.sub; }
  get touches(): [string, string][] { return this.mien === this.sub ? [['Z Q S D', 'Piloter'], ['Espace', 'Monter'], ['Maj', 'Descendre'], ['F', 'Phares'], ['Molette', this.dedans ? 'Vue extérieure' : 'Vue cabine'], ...(this.sub.surface ? [['E', 'Sortir'] as [string, string]] : [])] : [['Z Q S D', 'Piloter'], ['Molette', 'Zoom'], ['E', 'Descendre']]; }
  enter(m: Jet | SousMarin) {
    const p = this.g.player; this.mien = m; p.drive(this); p.camYaw = m.yaw + PI; p.camPitch = m === this.sub ? 0.06 : 0.2; this.last = m.yaw; this.reste = 9; this.g.sound.door(false); this.dedans = false; if (m === this.sub) { this.vue = p.zoom; p.zoom = 0.55; p.char.pedals = false; this.sub.phares = this.nuit; this.g.hud.toast('Maj pour descendre, Espace pour remonter. Regarde partout avec la souris.'); } else { p.char.pedals = false; p.char.selle = true; this.g.hud.toast('Z pour accélérer, Q et D pour tourner. Prends les vagues de face pour sauter !'); }
    p.exitTo(new V(ILE.x + this.ponton.x, this.ponton.y + 0.05, ILE.z + this.ponton.e + 2)); this.assis();
  }
  private get nuit() { const h = this.g.clock.hour; return h < 6.8 || h > 19; }
  /** On veut descendre en pleine vitesse : il ralentit d'abord. */ private sort = false;
  leave(force = false) {
    const m = this.mien, p = this.g.player; if (!m) return; if (m === this.sub && !this.sub.surface && !force) { this.g.hud.hint('Remonte à la surface pour sortir (Espace).'); return; } if (!force && m !== this.sub && Math.abs(m.v) > 4) { this.sort = true; return; }
    this.sort = false; this.mien = null; p.char.selle = false; this.g.sound.engine(0, 0); this.g.sound.sousMarin(0); this.g.sound.embruns(0); this.g.hud.dial(''); if (m === this.sub) p.zoom = Math.max(0.8, this.vue); const { x, y, e } = this.ponton, q = new V(ILE.x + x, y + 0.05, ILE.z + e + 2), lx = m.ix - x, lz = m.iz - e;
    // Au ponton : on remonte dessus ; sinon on se retrouve dans l'eau, ou debout si on a pied
    if (lx > -5 && lx < 6 && lz > -9 && lz < 9) { q.set(ILE.x + clamp(m.ix, x - 2.4, x + 2.4), y + 0.05, ILE.z + clamp(m.iz, e + 0.4, e + 3.5)); if (lz < 0) q.set(ILE.x + x + 0.6, y + 0.05, m.pos.z); p.alight(q); } else { const c = m === this.sub ? 2 : 1.05, a = m.at(c, 0, -0.2), f = sol(a.x - ILE.x, a.z - ILE.z), w = mer(a.x - ILE.x, a.z - ILE.z, this.ile.sea.t); a.y = Math.max(f + 0.04, w - 1.45); p.alight(a, true); this.g.sound.splash(); }
    p.camYaw = m.yaw + PI; m.vel.multiplyScalar(0.3);
  }
  /** Le pilote à sa place, mains sur les commandes. */
  private assis() {
    const m = this.mien!, p = this.g.player, R = p.char.reach; p.facing = m.yaw; p.ride = { pos: p.pos, quat: m.quat };
    const jet = m instanceof Jet, dir = (x: number, y: number, z: number) => new V(x, y, z).applyQuaternion(m.quat), O = p.char.prise, plis: [number, number, number, number, number] = [0.6, 0.75, 0.85, 0.9, 0.95]; for (const [k, e] of [['r', -1], ['l', 1]] as const) O[k] = jet ? { doigts: dir(-e * 0.12, -0.3, 1), paume: dir(0, -1, -0.3), plis } : { doigts: dir(-e * 0.25, -0.15, 1), paume: dir(-e, -0.25, -0.2), plis };
    if (m instanceof Jet) { p.pos.copy(m.at(0, 0.21, -0.36)); const a = m.braquage * 0.5, c = Math.cos(a), s = Math.sin(a); R.l = m.at(0.352 * c, 1.068 + s * 0.05, 0.262 - 0.35 * s); R.r = m.at(-0.352 * c, 1.068 - s * 0.05, 0.262 + 0.35 * s); } else { p.pos.copy(m.at(0, -0.4 - 0.47, -0.17)); R.r = m.at(-0.363 + this.sub.manette.rotation.z * -0.1, -0.15, 0.05 + this.sub.manette.rotation.x * 0.1); R.l = m.at(0.363, -0.15, 0.05 + this.sub.levier.rotation.x * 0.1); }
  }
  update(dt: number) {
    if (!this.sub) return; if (this.sort && this.mien && Math.abs(this.mien.v) < 3.5) this.leave(); const g = this.g, I = g.input, on = (...k: string[]) => (I.is(...k) ? 1 : 0), gaz = this.sort && this.mien ? -Math.sign(this.mien.v) : I.gaz, turn = I.volant, cam = g.view.camera, basse = g.view.quality === 'basse';
    for (const j of this.jets) { const mine = j === this.mien, d = j.pos.distanceTo(cam.position); j.root.visible = d < 420; if (!mine && d > 160) continue; const { f, plane } = j.update(dt, mine ? gaz : 0, mine ? turn : 0, mine); if (mine) this.jet(dt, j, f, plane, gaz); }
    const s = this.sub, moi = s === this.mien; if (moi || s.pos.distanceTo(cam.position) < 200) s.update(dt, moi ? gaz : 0, moi ? turn : 0, moi ? on('Space') - on('ShiftLeft', 'ShiftRight') : 0, moi); s.spot.visible = true; if (moi) this.plongee(dt, s, gaz); if (!moi && s.phares) s.phares = false;
    (this.ile.sea.u.uCoques.value as THREE.Vector4[]).forEach((c, i) => { const j = this.jets[i], bas = j.pos.y < j.eau - 0.19 && Math.abs(j.v) < 6; c.set(bas ? j.pos.x : 0, bas ? j.pos.z : 9999, Math.sin(j.yaw), Math.cos(j.yaw)); }); (this.ile.sea.u.uBulle.value as THREE.Vector4).set(s.pos.x, s.pos.y, s.pos.z, SousMarin.R - 0.005); if (!(this.mien instanceof Jet)) this.sillage.pose(0, 0, 0, 0, dt); if (this.mien) { this.assis(); g.needs.add('plaisir', dt * 0.35); }
    this.gouttes.update(dt, g.view.gl, cam); this.bulles.update(dt, g.view.gl, cam); void basse;
    // Laissé trop loin alors qu'on est rentré à terre : on le ramène à sa place, hors de vue
    if (!this.mien && (this.loinT += dt) > 3) { this.loinT = 0; const p = g.player; if (p.free && !p.nage) for (const m of [...this.jets, s]) if (m.loinDuPort > 25 && m.pos.distanceTo(p.pos) > 85 && rivage(p.pos.x - ILE.x, p.pos.z - ILE.z) > -2) m.gare(); }
  }
  private jet(dt: number, j: Jet, f: number, plane: number, gaz: number) {
    const snd = this.g.sound, k = Math.min(1, f / 18); snd.engine(0.35 + k * 0.75 + (j.enlair && gaz > 0 ? 0.3 : 0), 0.3 + (gaz > 0 ? 0.7 : 0)); snd.embruns(j.enlair ? 0 : k); this.g.hud.speed(Math.round(f * 3.6)); const e = j.enlair ? 0 : sm(f, 1.5, 9); this.sillage.pose(j.ix - Math.sin(j.yaw) * 1.5, j.iz - Math.cos(j.yaw) * 1.5, j.yaw, e, dt);
    // Gerbes de chaque côté de l'étrave, jet d'eau derrière la turbine
    const v = j.vel, jx = (p: THREE.Vector3) => [p.x - ILE.x, p.y, p.z - ILE.z] as const, R = Math.random; this.emis += dt * (e * 1300 + (gaz > 0 && !j.enlair ? 420 : 0)); while (this.emis > 1) {
      this.emis--; const u = R(); if (u < 0.55 && e > 0.1) { const s = R() < 0.5 ? 1 : -1, p = j.at(s * 0.58, 0.14, 0.75 - R() * 1.5), o = j.at(s * 0.58 + s, 0.14, 0).sub(j.at(s * 0.58, 0.14, 0)), w = (0.9 + R() * 2.3) * (0.4 + plane * 0.9) * (1 + Math.max(0, s * -j.braquage) * 0.5 + Math.max(0, -s * j.braquage) * 0.5); this.gouttes.jet(...jx(p), v.x * 0.55 + o.x * w, 0.7 + R() * 1.5 * (0.4 + plane), v.z * 0.55 + o.z * w, brume(), 0.4 + R() * 0.4); }
      else if (gaz > 0) { const p = j.at((R() - 0.5) * 0.24, 0.12, -1.62), b = 2.5 + R() * 3; this.gouttes.jet(...jx(p), v.x * 0.35 - Math.sin(j.yaw) * b + (R() - 0.5), 1.1 + R() * 2.4 * (0.4 + k), v.z * 0.35 - Math.cos(j.yaw) * b + (R() - 0.5), brume(), 0.45 + R() * 0.45); }
    }
    if (j.plein > 0) { for (let i = 0; i < 260 * j.plein; i++) { const a = R() * 6.28, s = 1.5 + R() * 3.5 * j.plein, p = j.at((R() - 0.5) * 0.9, 0.1, (R() - 0.4) * 2.4); this.gouttes.jet(...jx(p), v.x * 0.6 + Math.cos(a) * s, 1 + R() * 3.4 * j.plein, v.z * 0.6 + Math.sin(a) * s, brume(), 0.5 + R() * 0.5); } j.plein = 0; }
  }
  private plongee(dt: number, s: SousMarin, gaz: number) {
    const I = this.g.input, snd = this.g.sound; if (I.hit('KeyF')) { s.phares = !s.phares; snd.click(); } snd.sousMarin(0.25 + s.poussee * 0.75, !s.surface); this.g.hud.dial(s.surface ? 'Surface' : `${Math.max(1, Math.round(-s.pos.y))} m`); if (s.surface !== this.etait) { this.etait = s.surface; snd.plouf(0.5); if (!s.surface) for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, r = 1 + Math.random() * 0.5; this.bulles.jet(s.ix + Math.cos(a) * r, s.pos.y - Math.random() * 1.2, s.iz + Math.sin(a) * r, Math.cos(a) * 0.4, 0.3, Math.sin(a) * 0.4, 0.02 + Math.random() * 0.05, 1.5 + Math.random() * 1.5); } }
    if (!s.surface) { this.emis += dt * (2 + Math.abs(gaz) * 26 * s.poussee); while (this.emis > 1) { this.emis--; const e = Math.random() < 0.5 ? 1 : -1, p = s.at(e * 0.66 + (Math.random() - 0.5) * 0.2, -0.5, -1.55); this.bulles.jet(p.x - ILE.x, p.y, p.z - ILE.z, -Math.sin(s.yaw) * 1.4 * gaz, 0.2, -Math.cos(s.yaw) * 1.4 * gaz, 0.008 + Math.random() * 0.026, 1.5 + Math.random() * 2); } }
  }
  /** Dans la bulle on voit tout autour ; molette pour sortir la caméra. Sur le jet-ski, caméra derrière. */
  camera(dt: number, cam: THREE.PerspectiveCamera) {
    const m = this.mien!, p = this.g.player, I = this.g.input, sub = m === this.sub, v = Math.abs(m.v); this.reste = I.regarde ? 0 : this.reste + dt; const was = this.dedans; this.dedans = p.zoom < 0.62; this.secousse *= Math.exp(-dt * 8); p.camYaw += this.dedans || sub ? wrap(m.yaw - this.last) : 0; this.last = m.yaw; const C = p.char, moi = wrap(p.camYaw - m.yaw - PI);
    if (this.dedans) {
      if (!sub && this.reste > 1.5 && v > 2) { const k = ease(dt, 2); p.camYaw -= moi * k; p.camPitch += (0.12 - p.camPitch) * k; } cam.position.copy(sub ? m.at(0, 0.3 * C.look.height - 0.02, 0.02) : m.at(0, 0.8 + 0.68 * C.look.height, -0.06)); const pen = Math.abs(moi) < 1.2 ? 1 : 0.5; cam.rotation.set(-p.camPitch, p.camYaw, (sub ? -0.6 : -0.45) * pen * new THREE.Euler().setFromQuaternion(m.quat, 'YXZ').z * -Math.cos(moi), 'YXZ'); cam.position.y -= this.secousse; C.opacity(Math.abs(moi) < 1.05 ? 1 : 0);
    } else {
      if (!sub && this.reste > 1.1 && v > 1) { const k = ease(dt, 2.6); p.camYaw -= moi * k; p.camPitch += (0.17 - p.camPitch) * k; } const to = m.pos.clone(); to.y += sub ? 0.25 : 1.35; const d = p.camDir().negate(), want = (sub ? 5.6 : 4.3) * p.zoom + v * 0.05, free = this.g.physics.sweep(to, d, want, 0.18, G.STATIC, (h) => { const c = this.g.physics.world.getCollider(h)?.parent(); return !!c && c.handle === (m as unknown as { body: RAPIER.RigidBody }).body.handle; }); this.dist = was || free < this.dist ? free : this.dist + (free - this.dist) * ease(dt, 4); cam.position.copy(to).addScaledVector(d, this.dist);
      const x = cam.position.x - ILE.x, z = cam.position.z - ILE.z, w = mer(x, z, this.ile.sea.t), bas = sol(x, z) + 0.35; cam.position.y = Math.max(cam.position.y - this.secousse, bas); if (sub && !this.sub.surface) cam.position.y = Math.min(cam.position.y, w - 0.45); else cam.position.y = Math.max(cam.position.y, w + 0.35); cam.rotation.set(-p.camPitch, p.camYaw, 0, 'YXZ'); C.opacity(1);
    }
    const fov = sub ? 70 : 62 + Math.min(16, v * 0.85); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * ease(dt, 4); cam.updateProjectionMatrix(); }
  }
  /** Éclaboussure d'un dauphin. */
  gerbe(p: THREE.Vector3, f = 1) { for (let i = 0; i < 90 * f; i++) { const a = Math.random() * 6.28, s = 0.4 + Math.random() * 1.6; this.gouttes.jet(p.x, p.y + 0.6, p.z, Math.cos(a) * s, 1 + Math.random() * 2.4, Math.sin(a) * s, brume(), 0.5 + Math.random() * 0.4); } }
  /** De retour sur l'île : tout est à quai. */
  range() { if (!this.sub) return; for (const m of [...this.jets, this.sub]) m.gare(); }
  /** Nageur près d'un engin : il peut dépasser les bouées. */
  proche(x: number, z: number) { return [...this.jets, this.sub].some((m) => m && Math.hypot(m.ix - x, m.iz - z) < 30); }
}
export type { Fonds };
