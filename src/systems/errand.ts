// Petites courses d'un habitant à son poste : aller quelque part, faire un geste, revenir.
import * as THREE from 'three';
import type { Character } from '../entities/character';

/** Qui peut faire une course : habitant ou serveur de l'hôtel. */
export type Serveur = { act: string; cue: { p: THREE.Vector3; face: number; busy: boolean } | null; pos: THREE.Vector3; facing: number; char: Character };

export type Etape = { p: THREE.Vector3; /** Point regardé une fois arrivé. */ look?: THREE.Vector3; wait?: number; /** Main tendue vers ce point. */ hand?: THREE.Vector3; do?: () => void };
/** Suite d'étapes ; l'objet « carry » suit la main pendant le trajet. */
export class Errand {
  private t = 0; private there = false; private age = 0; carry: THREE.Object3D | null = null; done = false; private last = new THREE.Vector3();
  constructor(public n: Serveur, private steps: Etape[], private end?: () => void) {}
  /** Rend false quand c'est fini (ou interrompu). */
  update(dt: number) {
    const n = this.n, s = this.steps[0]; if (this.done) return false; if (n.act !== 'work' || !s) { this.stop(); return false; }
    const d = Math.hypot(s.p.x - n.pos.x, s.p.z - n.pos.z), stops = !!(s.wait || s.do || this.steps.length === 1), f = s.look ? Math.atan2(s.look.x - s.p.x, s.look.z - s.p.z) : n.facing; n.cue = { p: s.p, face: f, busy: true };
    this.age += dt; if (this.last.distanceTo(n.pos) > 0.05) { this.last.copy(n.pos); this.age = 0; } if (this.age > 5) { n.pos.x = s.p.x; n.pos.z = s.p.z; this.age = 0; }
    if (!this.there && d < (stops ? 0.12 : 0.45)) { this.there = true; this.t = s.wait ?? 0; } if (this.there) { n.char.reach.r = s.hand ?? (this.carry ? this.grip() : null); if ((this.t -= dt) <= 0) { s.do?.(); this.there = false; this.steps.shift(); if (!this.steps.length) { this.stop(); this.end?.(); return false; } } } else n.char.reach.r = this.carry ? this.grip() : null;
    if (this.carry) { const h = n.char.joint('Bip01_R_Hand'), k = new THREE.Vector3(Math.sin(n.facing), 0, Math.cos(n.facing)); this.carry.position.copy(h).addScaledVector(k, 0.07); this.carry.position.y -= 0.02; this.carry.rotation.set(0, n.facing, 0); } return true;
  }
  private grip() { const n = this.n; return n.pos.clone().add(new THREE.Vector3(Math.sin(n.facing) * 0.34 - Math.cos(n.facing) * 0.1, 1.06, Math.cos(n.facing) * 0.34 + Math.sin(n.facing) * 0.1)); }
  stop() { if (this.done) return; this.done = true; this.n.cue = null; this.n.char.reach.r = null; this.carry?.removeFromParent(); this.carry = null; }
}
