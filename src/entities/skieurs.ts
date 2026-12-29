// Les autres skieurs : ils descendent les pistes en virages, attendent en bas et remontent. Vrais personnages de près, silhouettes au loin.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Montagne } from '../world/montagne';
import { PISTES } from '../world/montagne';
import { Character, wrap } from './character';
import { baton, casque, ski } from '../systems/glisse';
import { bloc, colle } from '../world/kit';
import { mergeCouleur } from '../world/telesiege';

const V = THREE.Vector3, Y = new V(0, 1, 0), GR = 9.81, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const GENS: [string, string, string, string][] = [['Male_Adult_08', '#c8472f', '#23272c', '#f0f0ee'], ['Female_Adult_03', '#2f6f8f', '#1b2230', '#e0762a'], ['Male_Adult_16', '#d9a514', '#2a2f36', '#23282d'], ['Female_Adult_08', '#7d4f9c', '#20242b', '#dfe6ea'], ['Male_Adult_14', '#3d8a5a', '#2b3038', '#c8322b']];
const MAX = 3, CRIS = ['Attention, je passe !', 'Wouhouuu !', 'Pardon, à gauche !', 'Elle est belle, la neige !', 'Salut !'];
type S = { p: number; s: number; v: number; ph: number; amp: number; lo: number; pos: THREE.Vector3; cap: number; pen: number; t: number; i: number; dit: number };
export class Skieurs {
  liste: S[] = []; private corps: { c: Character; skis: THREE.Mesh[]; b: THREE.Mesh[]; k: THREE.Mesh; s: S | null; teinte: number }[] = []; private sil!: THREE.InstancedMesh; private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  constructor(private g: Game, private m: Montagne) {
    for (let i = 0; i < 13; i++) { const p = i % 3 === 2 ? 0 : i % 3 === 1 ? 1 : i % 2 ? 0 : 2; this.liste.push({ p, s: Math.random() * PISTES[p].t.long, v: 5 + Math.random() * 3, ph: Math.random() * 6, amp: 0.45 + Math.random() * 0.3, lo: [9, 8, 6][p] * (0.8 + Math.random() * 0.5), pos: new V(), cap: 0, pen: 0, t: 0, i, dit: 0 }); }
    const g1 = mergeCouleur([[colle([bloc(0.36, 0.5, 0.26, 0, 1.12, 0.12, 0.3), bloc(0.1, 0.42, 0.12, 0.25, 1.05, 0.3, 0.9), bloc(0.1, 0.42, 0.12, -0.25, 1.05, 0.3, 0.9)]), '#ffffff'], [colle([bloc(0.14, 0.44, 0.16, 0.11, 0.7, 0.14, -0.5), bloc(0.14, 0.44, 0.16, -0.11, 0.7, 0.14, -0.5), bloc(0.13, 0.46, 0.14, 0.12, 0.3, 0.1, 0.35), bloc(0.13, 0.46, 0.14, -0.12, 0.3, 0.1, 0.35)]), '#2a2f36'], [(() => { const s = new THREE.SphereGeometry(0.14, 12, 9); s.translate(0, 1.52, 0.24); return s; })(), '#dfe6ea'], [colle([bloc(0.09, 0.03, 1.66, 0.13, 0.015, 0), bloc(0.09, 0.03, 1.66, -0.13, 0.015, 0)]), '#30363c']]);
    this.sil = new THREE.InstancedMesh(g1, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), this.liste.length); this.sil.frustumCulled = false; this.sil.castShadow = true; const c = new THREE.Color(); this.liste.forEach((s, i) => this.sil.setColorAt(i, c.set(GENS[s.i % GENS.length][1]))); m.monde.add(this.sil);
  }
  async charge() {
    const A = this.g.assets; await Promise.all(GENS.slice(0, MAX + 1).map(async ([a]) => { if (!A.avatars.has(a)) A.avatars.set(a, await A.glb(`models/avatars/${a}.glb`)); })); const add = (g: THREE.BufferGeometry) => { const o = new THREE.Mesh(g, this.mat); o.castShadow = o.receiveShadow = true; o.visible = false; this.m.monde.add(o); return o; }, b = baton();
    for (let i = 0; i < MAX; i++) { const [a, haut, bas, t] = GENS[i], c = new Character(A, { avatar: a, top: haut, bottom: bas, height: 0.98 + i * 0.02 }); c.root.visible = false; this.m.monde.add(c.root); c.mats.forEach((k) => this.g.light.bindInside(k, true)); const s = ski(t); this.corps.push({ c, skis: [add(s), add(s)], b: [add(b), add(b)], k: add(casque(t)), s: null, teinte: i }); }
  }
  update(dt: number) {
    const m = this.m, o = m.o, cam = this.g.view.camera.position, moi = this.g.player.pos;
    for (const s of this.liste) {
      const P = PISTES[s.p]; if (s.t > 0) { s.t -= dt; if (s.t <= 0) { s.s = 4; s.v = 3; s.lo *= 1; } else continue; }
      s.ph += (dt * s.v) / s.lo; const but = (s.p === 2 ? 5 : s.p === 1 ? 11.5 : 9) * (0.85 + 0.3 * Math.sin(s.i * 3.1)); s.v += (but - s.v) * dt * 0.4; s.s += s.v * Math.cos(s.amp * 0.8) * dt; if (s.s > P.t.long - 3) { s.t = 9 + Math.random() * 14; continue; }
      const a = P.t.a(s.s), d = Math.sin(s.ph) * P.larg * 0.55, cx = Math.cos(a.cap), sx = Math.sin(a.cap), x = a.x + cx * d, z = a.z - sx * d, pente = (Math.cos(s.ph) * P.larg * 0.55) / s.lo; s.pos.set(o.x + x, m.relief.y(x, z), o.z + z); const cap = a.cap + Math.atan(pente); let tour = wrap(cap - s.cap) / Math.max(dt, 1e-3); if (Math.abs(tour) > 4) tour = 0; s.cap = cap; s.pen += (-clamp(Math.atan((s.v * tour) / GR), -0.6, 0.6) - s.pen) * (1 - Math.exp(-dt * 6));
      const dj = s.pos.distanceTo(moi); if ((s.dit -= dt) < 0 && dj < 7 && this.g.player.pos.y > -50) { s.dit = 40; const k = this.corps.find((q) => q.s === s); if (k) this.g.hud.bubble({ char: k.c, hidden: false, p: { name: 'Un skieur' }, mem: { talks: 1 } }, CRIS[s.i % CRIS.length]); }
    }
    // Les plus proches deviennent de vrais personnages
    const L = this.liste.filter((s) => s.t <= 0).map((s) => ({ s, d: s.pos.distanceTo(cam) - (this.corps.some((k) => k.s === s) ? 8 : 0) })).filter((k) => k.d < 55).sort((a, b) => a.d - b.d).slice(0, this.g.view.quality === 'basse' ? 1 : MAX).map((k) => k.s); for (const k of this.corps) if (k.s && !L.includes(k.s)) this.montre(k, null); for (const s of L) if (!this.corps.some((k) => k.s === s)) { const k = this.corps.find((q) => !q.s); if (k) this.montre(k, s); }
    const M = new THREE.Matrix4(), n = new V(); this.liste.forEach((s, i) => { const vrai = s.t > 0 || this.corps.some((k) => k.s === s) || s.pos.distanceTo(cam) > 420; if (vrai) M.makeScale(0, 0, 0); else M.compose(s.pos, this.base(s, n).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), s.pen)), UN); this.sil.setMatrixAt(i, M); }); this.sil.instanceMatrix.needsUpdate = true;
    for (const k of this.corps) if (k.s) this.pose(k, k.s, dt);
  }
  private montre(k: (typeof this.corps)[number], s: S | null) { k.s = s; k.c.root.visible = !!s; for (const o of [...k.skis, ...k.b, k.k]) o.visible = !!s; }
  private base(s: S, n: THREE.Vector3) { const o = this.m.o; this.m.relief.n(s.pos.x - o.x, s.pos.z - o.z, n); const f = new V(Math.sin(s.cap), 0, Math.cos(s.cap)); f.addScaledVector(n, -f.dot(n)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(n.clone().cross(f), n, f)); }
  private pose(k: (typeof this.corps)[number], s: S, dt: number) {
    const n = new V(), Qs = this.base(s, n), up = Y.clone().lerp(n, 0.62).normalize(), h = new V(Math.sin(s.cap), 0, Math.cos(s.cap)); h.addScaledVector(up, -h.dot(up)).normalize(); const roul = (a: number) => new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), a), Qb = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(h), up, h)).multiply(roul(s.pen)), C = k.c, H = C.look.height, flex = 0.14 + Math.abs(s.pen) * 0.14, dirS = new V(0, 0, 1).applyQuaternion(Qs), upS = new V(0, 1, 0).applyQuaternion(Qs);
    const base = s.pos.clone().addScaledVector(new V(0, 1, 0).applyQuaternion(Qb), 0.035 - flex).addScaledVector(h, -flex * 0.42), D = (x: number, y: number, z: number) => new V(x, y, z).applyQuaternion(Qb), P: THREE.Vector3[] = []; [1, -1].forEach((e, i) => { const c = new V(e * 0.14, 0, 0).applyQuaternion(Qs).add(s.pos); k.skis[i].position.copy(c); k.skis[i].quaternion.copy(Qs).multiply(roul(s.pen * 0.8)); P.push(c.clone().addScaledVector(upS, 0.125).addScaledVector(dirS, -0.045)); });
    C.ski = { l: P[0], r: P[1], dl: dirS, dr: dirS, up: upS, buste: 0.32, tete: -0.2 }; C.reach.l = D(0.33 * H, 0.98 * H, 0.4).add(base); C.reach.r = D(-0.33 * H, 0.98 * H, 0.4).add(base); C.play('idle_breathe_01', 0); C.root.position.copy(base); C.root.quaternion.copy(Qb); C.update(dt);
    k.k.position.copy(C.headPos()).add(D(0, 0.1, 0.03)); k.k.quaternion.copy(Qb); (['L', 'R'] as const).forEach((q, i) => { const e = i ? -1 : 1; k.b[i].position.copy(C.joint(`Bip01_${q}_Hand`)).add(D(e * -0.02, -0.02, 0.07)); k.b[i].quaternion.setFromUnitVectors(new V(0, -1, 0), D(e * 0.12, -0.62, -0.85).normalize()); }); void lerp;
  }
}
const UN = new V(1, 1, 1);
