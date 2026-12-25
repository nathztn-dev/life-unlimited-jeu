// Gestes de la douche : les mains suivent des trajectoires autour de la tête, des bras et des épaules.
import * as THREE from 'three';
import type { Character } from './character';

type Hands = { r?: THREE.Vector3; l?: THREE.Vector3; look?: THREE.Vector3 };
type Move = { secs: number; turn: number; splash: number; at: (t: number, b: Body) => Hands };
/** Repère du corps : +x = main gauche, +y = haut, +z = devant. */
type Body = { head: THREE.Vector3; joint: (n: string) => THREE.Vector3 };
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), { sin, cos, PI } = Math;

const arm = (S: 'L' | 'R'): Move => { // une main savonne l'autre bras, du poignet à l'épaule
  const s = S === 'L' ? 1 : -1;
  return { secs: 4.6, turn: S === 'L' ? 0.45 : -1.15, splash: 1.1, at: (t, b) => {
    const u = b.joint(`Bip01_${S}_UpperArm`), hand = u.clone().add(v(-s * 0.06, 0.03 + sin(t * 1.3) * 0.03, 0.24)), k = 0.5 - 0.5 * cos(t * 2.7), rub = hand.clone().lerp(u.clone().add(v(0, -0.02, 0.1)), 0.18 + k * 0.72).add(v(-s * 0.05, 0.05, 0.03));
    return S === 'L' ? { l: hand, r: rub, look: hand } : { r: hand, l: rub, look: hand };
  } };
};
const MOVES: Move[] = [
  { secs: 5.4, turn: 0, splash: 0.7, at: (t, b) => { const a = t * 7; return { r: b.head.clone().add(v(-0.12 + cos(a) * 0.03, 0.17 + sin(a) * 0.02, 0.02 + sin(a) * 0.05)), l: b.head.clone().add(v(0.12 + cos(a + 2) * 0.03, 0.17 + sin(a + 2) * 0.02, 0.02 + sin(a + 2) * 0.05)), look: b.head.clone().add(v(0, -0.35, 1)) }; } }, // shampoing
  { secs: 4, turn: 0.2, splash: 0.9, at: (t, b) => { const y = 0.02 + sin(t * 5) * 0.055; return { r: b.head.clone().add(v(-0.07, y, 0.17)), l: b.head.clone().add(v(0.07, y, 0.17)), look: b.head.clone().add(v(0, 0.35, 1)) }; } }, // visage
  arm('L'), arm('R'),
  { secs: 5, turn: PI * 0.9, splash: 1, at: (t, b) => { const right = t < 2.5, S = right ? 'L' : 'R', s = right ? 1 : -1, h = b.joint(`Bip01_${S}_UpperArm`).add(v(-s * (0.05 + 0.05 * sin(t * 4)), 0.08, 0.06 - 0.05 * sin(t * 4))); return right ? { r: h } : { l: h }; } }, // épaules et nuque
];
const RINSE: Move = { secs: 4.6, turn: 0.1, splash: 0.6, at: (t, b) => { const k = (t * 0.75) % 1, z = 0.1 - k * 0.2, y = 0.1 + sin(k * PI) * 0.12; return { r: b.head.clone().add(v(-0.08, y, z)), l: b.head.clone().add(v(0.08, y, z)), look: b.head.clone().add(v(0, 0.55, 1)) }; } }; // cheveux en arrière, visage sous l'eau

export class Wash {
  private list: Move[]; private i = 0; private t = 0; private drip = 0; private at: { r: THREE.Vector3 | null; l: THREE.Vector3 | null } = { r: null, l: null }; readonly secs: number;
  constructor(private c: Character, private base: number, private splash: () => void) {
    const mid = [...MOVES]; for (let i = mid.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [mid[i], mid[j]] = [mid[j], mid[i]]; }
    this.list = [RINSE, ...mid, RINSE]; this.secs = this.list.reduce((a, m) => a + m.secs, 0);
  }
  get step() { return this.i; }
  /** Place les mains pour cette image ; renvoie l'orientation du corps. */
  update(dt: number, facing: number) {
    this.t += dt; if (this.t >= this.list[this.i].secs && this.i < this.list.length - 1) { this.t = 0; this.i++; }
    const m = this.list[this.i], C = this.c, inv = C.root.matrixWorld.clone().invert(), local = (p: THREE.Vector3) => p.applyMatrix4(inv), out = (p?: THREE.Vector3) => (p ? p.applyMatrix4(C.root.matrixWorld) : null);
    const h = m.at(this.t, { head: local(C.headPos()), joint: (n) => local(C.joint(n)) });
    for (const s of ['r', 'l'] as const) { const g = h[s]; this.at[s] = g ? (this.at[s] ? this.at[s]!.lerp(g, 1 - Math.exp(-dt * 11)) : g.clone()) : null; } // d'un geste à l'autre, la main glisse au lieu de sauter
    C.reach.r = out(this.at.r?.clone()); C.reach.l = out(this.at.l?.clone()); C.lookAt = out(h.look);
    if ((this.drip -= dt) < 0) { this.drip = m.splash * (0.6 + Math.random() * 0.8); this.splash(); }
    const d = Math.atan2(Math.sin(this.base + m.turn - facing), Math.cos(this.base + m.turn - facing)); return facing + THREE.MathUtils.clamp(d, -dt * 1.5, dt * 1.5) * Math.min(1, Math.abs(d) * 4);
  }
  stop() { this.c.reach.r = this.c.reach.l = this.c.lookAt = null; }
}
