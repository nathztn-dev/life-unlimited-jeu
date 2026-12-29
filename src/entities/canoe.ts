// Le canoë : on pagaie d'un côté puis de l'autre, le courant pousse doucement, et la berge arrête la coque.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Pilote } from './engins';
import type { Jungle } from '../world/jungle';
import { BASSIN, CHUTE, RIV, rive } from '../world/jungle';
import { bloc, colle } from '../world/kit';
import { wrap } from './character';

const V = THREE.Vector3, PI = Math.PI, L = 4.5, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep, ease = (dt: number, k: number) => 1 - Math.exp(-dt * k);
export class Canoe implements Pilote {
  /** Repère du lieu. */ x = 19.4; z = 76.4; yaw = PI; private v = 0; private lat = 0; private tour = 0; private phase = 0; private cote = 1; private roll = 0; private root = new THREE.Group(); private pagaie = new THREE.Group(); private quat = new THREE.Quaternion(); mien = false; private aim = new V(); private hit = 0; private reste = 9; private rochers: [number, number, number][] = []; private coupT = 0;
  touches: [string, string][] = [['Z Q S D', 'Pagayer'], ['Maj', 'Pagayer fort'], ['E', 'Descendre']];
  constructor(private g: Game, private m: Jungle) {
    // Coque : des sections en U qui se resserrent aux deux bouts
    const n = 22, k = 12, P: number[] = [], U: number[] = [], I: number[] = [], larg = (t: number) => 0.44 * Math.sin(Math.min(1, Math.max(0, t)) * PI) ** 0.62 + 0.012, pose = (e: number) => { const o = P.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, w = Math.max(0.008, larg(t) - e), haut = 0.34 + Math.abs(t * 2 - 1) ** 3 * 0.24, fond = -0.12 + Math.abs(t * 2 - 1) ** 5 * 0.2 + e; for (let j = 0; j <= k; j++) { const a = (j / k) * PI; P.push(Math.cos(a) * w, haut - Math.sin(a) ** 0.62 * (haut - fond), (t - 0.5) * L); U.push(j / k, t * 3); if (i < n && j < k) { const q = o + i * (k + 1) + j; e ? I.push(q, q + 1, q + k + 1, q + 1, q + k + 2, q + k + 1) : I.push(q, q + k + 1, q + 1, q + 1, q + k + 1, q + k + 2); } } } }; pose(0); pose(0.025);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals(); const A = g.assets, rouge = new THREE.MeshStandardMaterial({ color: '#b8432a', roughness: 0.42, side: THREE.DoubleSide }), bois = A.mat('weathered_planks', { size: 0.8, color: new THREE.Color(1.5, 1.1, 0.75) }); rouge.onBeforeCompile = (s) => { s.vertexShader = 'varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = position;'); s.fragmentShader = 'varying vec3 vL;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { float h = .34 + pow(abs(vL.z*2./4.5),3.)*.24 - vL.y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78,.70,.54), smoothstep(.11,.10,h)*smoothstep(.05,.06,h)); if (!gl_FrontFacing) diffuseColor.rgb *= .8; }'); };
    const c = new THREE.Mesh(geo, rouge); c.castShadow = c.receiveShadow = true; this.root.add(c); const b = new THREE.Mesh(colle([bloc(0.8, 0.035, 0.26, 0, 0.17, -0.55), bloc(0.7, 0.035, 0.24, 0, 0.17, 0.95), bloc(0.84, 0.04, 0.06, 0, 0.3, 0.2), bloc(0.5, 0.03, 0.05, 0, 0.34, 1.6), bloc(0.5, 0.03, 0.05, 0, 0.34, -1.6)]), bois); b.castShadow = b.receiveShadow = true; this.root.add(b);
    // Dedans, pas d'eau : on la cache
    const cache = new THREE.Mesh(new THREE.CircleGeometry(1, 26), new THREE.MeshBasicMaterial({ colorWrite: false })); cache.scale.set(0.42, L * 0.45, 1); cache.rotation.x = -PI / 2; cache.position.y = 0.16; cache.renderOrder = 3; this.root.add(cache);
    const pa = new THREE.Mesh(colle([bloc(0.032, 1.32, 0.032, 0, -0.62, 0), bloc(0.1, 0.035, 0.035, 0, 0.05, 0), bloc(0.17, 0.44, 0.02, 0, -1.4, 0)]), bois); pa.castShadow = true; this.pagaie.add(pa); this.root.add(this.pagaie); m.group.add(this.root); this.repos();
    g.things.add({ id: 'assise-canoe', pos: this.aim, reach: 3.1, sight: false, label: () => (m.on && !this.mien && g.player.free && !g.player.held ? 'Monter dans le canoë' : null), use: () => this.monte() });
  }
  /** Rochers au bord de l'eau, contre lesquels on bute. */ obstacle(x: number, z: number, r: number) { this.rochers.push([x, z, r]); }
  get data() { return [this.x, this.z, this.yaw]; } set data(d: number[]) { [this.x, this.z, this.yaw] = d; this.pose(0); }
  private repos() { this.pagaie.position.set(0.12, 0.24, 0.1); this.pagaie.rotation.set(PI / 2 - 0.06, 0.1, 0); this.pose(0); }
  private at(x: number, y: number, z: number) { return new V(x, y, z).applyQuaternion(this.quat).add(this.root.position).add(new V(this.m.o.x, 0, this.m.o.z)); }
  private pose(t: number) { this.quat.setFromEuler(new THREE.Euler(Math.sin(t * 1.1) * 0.012 - this.v * 0.006, this.yaw, this.roll + Math.sin(t * 0.9) * 0.014, 'YXZ')); this.root.position.set(this.x, 0.0 + Math.sin(t * 1.3) * 0.014, this.z); this.root.quaternion.copy(this.quat); this.aim.copy(this.at(0, 0.45, 0)); }
  monte() { const g = this.g, p = g.player; this.mien = true; this.reste = 9; this.v = 0; p.drive(this); p.char.pedals = false; p.camYaw = this.yaw + PI; p.camPitch = 0.16; g.sound.plouf(0.4); g.hud.hint('Remonte la rivière jusqu’à la cascade, ou laisse-toi porter.'); }
  /** On descend sur la berge la plus proche, sinon on se retrouve dans l'eau. */
  leave() {
    if (!this.mien) return; const m = this.m, p = this.g.player; let b: THREE.Vector3 | null = null, d0 = 1e9; for (let i = 0; i < 24; i++) for (const r of [1.6, 2.4, 3.3, 4.3, 5.2]) { const a = (i / 24) * 2 * PI, x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r, y = m.relief.y(x, z); if (y < 0.12 || y > 2.4 || r >= d0 || Math.abs(m.relief.y(x + 0.4, z) - y) > 0.5) continue; const sol = this.g.physics.groundY(m.o.x + x, m.o.z + z, 3.4); if (sol === null || sol > y + 1.1) continue; d0 = r; b = new V(m.o.x + x, Math.max(y, sol) + 0.05, m.o.z + z); }
    this.mien = false; p.focale = null; p.alight(b ?? this.at(0.9, -0.9, 0), !b); if (b) p.camYaw = this.yaw + PI; this.repos(); (this.m.riviere.u.uCanoe.value as THREE.Vector4).w = 0; this.g.hud.speed(null);
  }
  camera(dt: number, cam: THREE.PerspectiveCamera) {
    const p = this.g.player, moi = wrap(p.camYaw - this.yaw - PI); this.reste = this.g.input.regarde ? 0 : this.reste + dt; if (this.reste > 1.4 && Math.abs(this.v) > 0.5) { const k = ease(dt, 1.8); p.camYaw -= moi * k; p.camPitch += (0.18 - p.camPitch) * k; }
    if (p.zoom < 0.62) { cam.position.copy(this.at(0, 0.2 + 0.66 * p.char.look.height, -0.42)); cam.rotation.set(-p.camPitch, p.camYaw, -this.roll * 0.5, 'YXZ'); p.char.opacity(Math.abs(moi) < 1.1 ? 1 : 0); } else { p.char.opacity(1); const to = this.at(0, 1.05, -0.2), d = p.camDir().negate(); cam.position.copy(to).addScaledVector(d, 3.7 * p.zoom + 0.4); cam.position.y = Math.max(cam.position.y, 0.35, this.m.plancher(cam.position.x, cam.position.z) + 0.2); cam.lookAt(to); }
    if (Math.abs(cam.fov - 62) > 0.05) { cam.fov += (62 - cam.fov) * ease(dt, 4); cam.updateProjectionMatrix(); }
  }
  update(dt: number) {
    const g = this.g, I = g.input, t = performance.now() / 1000, u = this.m.riviere.u; this.hit -= dt; let gaz = 0, turn = 0, fort = false; if (this.mien) { gaz = I.gaz; turn = I.volant; fort = I.is('ShiftLeft', 'ShiftRight') && g.needs.get('energie') > 8; }
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw), actif = gaz !== 0 || Math.abs(turn) > 0.15; if (actif) this.phase += dt * (fort ? 1.35 : 0.95) * (0.7 + 0.3 * Math.abs(gaz || turn)); else if (this.phase % 1 > 0.02) this.phase = Math.ceil(this.phase) - 0.0001 > this.phase + dt ? this.phase + dt : Math.ceil(this.phase);
    const ph = this.phase % 1, tire = actif && ph < 0.5 ? Math.sin(ph * 2 * PI) : 0; if (Math.floor(this.phase) !== this.coupT) { this.coupT = Math.floor(this.phase); this.cote = Math.abs(turn) > 0.35 ? -Math.sign(turn) : -this.cote; } this.v += (gaz * tire * (fort ? 4.6 : 3.1) - this.v * (0.42 + Math.abs(this.v) * 0.13)) * dt; this.lat *= Math.exp(-dt * 2.4); this.tour += (turn * (0.5 + 0.35 * Math.min(1, Math.abs(this.v) / 2)) * (0.45 + tire * 0.9) - this.tour) * ease(dt, 3); if (this.mien) this.yaw += this.tour * dt;
    if (this.mien && actif && ph < 0.06 && ph + dt * 2 > 0.03) { g.sound.splash(); g.needs.add('energie', -0.05); }
    // Le courant, et le remous sous la cascade
    let vx = S * this.v + C * this.lat, vz = C * this.v - S * this.lat; const r = RIV.pres(this.x, this.z, 14); if (r && this.mien) { const a = RIV.a(r.s), f = 0.32 * (1 - Math.min(1, r.d / 9)); vx += Math.sin(a.cap) * f; vz += Math.cos(a.cap) * f; } const dc = Math.hypot(this.x - CHUTE.x, this.z - CHUTE.z - CHUTE.jet), pousse = 1 - sm(dc, 2.5, 9); if (pousse > 0) { vx += ((this.x - CHUTE.x) / dc) * pousse * 3; vz += Math.max(0.2, (this.z - CHUTE.z) / dc) * pousse * 3; if (this.mien && dc < 7) g.hud.hint('La cascade te repousse. Descends pour passer derrière à pied.'); }
    if (this.mien || Math.abs(this.v) > 0.05) {
      let x = this.x + vx * dt, z = this.z + vz * dt, choc = 0; for (const e of [1.75, 0.8, -0.8, -1.75]) { const px = x + S * e, pz = z + C * e, d = rive(px, pz) + 0.55; if (d > 0) { const h = 0.4, gx = rive(px + h, pz) - rive(px - h, pz), gz = rive(px, pz + h) - rive(px, pz - h), l = Math.hypot(gx, gz) || 1, k = Math.min(d, 0.25); x -= (gx / l) * k; z -= (gz / l) * k; this.yaw += clamp(((gx * C - gz * S) / l) * -Math.sign(e) * d * 0.9, -0.03, 0.03); choc = Math.max(choc, d); } for (const [a, b, q] of this.rochers) { const dx = px - a, dz = pz - b, l = Math.hypot(dx, dz), m = q + 0.38 - l; if (m > 0 && l > 0.01) { x += (dx / l) * m; z += (dz / l) * m; choc = Math.max(choc, 0.2); } } }
      if (z > 156) { z = 156; this.v = Math.min(0, this.v * C) * C; if (this.mien) g.hud.hint('Ici s’arrête la réserve. Fais demi-tour !'); } if (choc > 0) { if (Math.abs(this.v) > 1.2 && this.hit < 0) { this.hit = 0.8; g.sound.thud(1.5 + Math.abs(this.v)); g.input.vibre(0.2, 0.3, 90); } this.v *= Math.exp(-dt * 3.5); } this.x = x; this.z = z;
    }
    this.roll += (clamp(this.tour * -0.05 + this.cote * tire * 0.03, -0.12, 0.12) - this.roll) * ease(dt, 4); this.pose(t); const c = u.uCanoe.value as THREE.Vector4; c.set(this.x + S * 1.6, this.z + C * 1.6, this.yaw, Math.min(1, Math.abs(this.v) / 2.2)); void BASSIN; if (!this.mien) return;
    // Le personnage : assis, la pagaie passe d'un côté à l'autre
    const p = g.player, ch = p.char, H = ch.look.height, s = this.cote, k = actif ? ph : 0.75, dansLeau = k < 0.5, z0 = dansLeau ? 0.42 - k * 2 * 0.9 : -0.48 + (k - 0.5) * 2 * 0.9, y0 = dansLeau ? -0.24 : -0.24 + Math.sin((k - 0.5) * 2 * PI) * 0.42 + (actif ? 0 : 0.2); p.pos.copy(this.at(0, 0.19 - 0.47 * H, -0.55)); p.facing = this.yaw; p.ride = { pos: p.pos, quat: this.quat };
    const pale = new V(s * 0.66, y0, z0), main = new V(s * 0.1, 0.8 * H, z0 * 0.22 - 0.2), d = pale.clone().sub(main).normalize(); this.pagaie.position.copy(main); this.pagaie.quaternion.setFromUnitVectors(new V(0, -1, 0), d); const bas = main.clone().addScaledVector(d, 0.42), haut = this.at(main.x, main.y, main.z), b = this.at(bas.x, bas.y, bas.z); ch.reach.l = s > 0 ? b : haut; ch.reach.r = s > 0 ? haut : b;
    g.needs.add('plaisir', dt * 0.3); g.hud.speed(Math.round(Math.abs(this.v) * 3.6));
  }
}
