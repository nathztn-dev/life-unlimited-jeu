// Poste de travail : on se place devant, on regarde ses mains, le point central vise et le clic agit.
import * as THREE from 'three';
import type { Game } from '../game';

export class Poste {
  on = false; /** Vue bloquée : la souris fait bouger les mains. */ hold = false; hands: { r: THREE.Vector3 | null; l: THREE.Vector3 | null } = { r: null, l: null };
  private eye = new THREE.Vector3(); private y0 = 0; private p0 = 0; private keep = [0, 0];
  constructor(private g: Game) {}
  /** by : qui reçoit les commandes. feet : où l'on se tient. look : point regardé. span : débattement (gauche-droite, haut-bas). */
  open(by: { controls(): void }, feet: THREE.Vector3, look: THREE.Vector3, span: [number, number] = [0.7, 0.45], fov = 58) {
    const g = this.g, p = g.player, H = p.char.look.height, f = look.clone().sub(feet).setY(0).normalize(), face = Math.atan2(f.x, f.z); p.drop(); p.timed('idle_breathe_01', 1e9, () => {}); p.warp(feet.clone().setY(p.pos.y), face); this.on = true; this.hold = false; g.focus = by; p.char.armsOnly(true); this.eye.copy(p.pos).addScaledVector(f, 0.16); this.eye.y += 1.56 * H; const d = look.clone().sub(this.eye); this.y0 = Math.atan2(-f.x, -f.z); this.p0 = Math.atan2(-d.y, Math.hypot(d.x, d.z)); p.camYaw = this.y0; p.camPitch = this.p0; this.keep = [p.camYaw, p.camPitch];
    p.gestures = () => { p.char.reach.r = this.hands.r; p.char.reach.l = this.hands.l; };
    p.view = (dt, cam) => { if (this.hold) [p.camYaw, p.camPitch] = this.keep; const a = p.camYaw - this.y0; p.camYaw = this.y0 + THREE.MathUtils.clamp(Math.atan2(Math.sin(a), Math.cos(a)), -span[0], span[0]); p.camPitch = THREE.MathUtils.clamp(p.camPitch, this.p0 - span[1] * 1.7, Math.min(1.35, this.p0 + span[1])); this.keep = [p.camYaw, p.camPitch]; cam.position.copy(this.eye); cam.rotation.set(-p.camPitch, p.camYaw, 0, 'YXZ'); if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * (1 - Math.exp(-dt * 8)); cam.updateProjectionMatrix(); } };
  }
  close() { if (!this.on) return; const g = this.g, p = g.player; this.on = this.hold = false; this.hands = { r: null, l: null }; g.focus = null; p.view = null; p.gestures = null; p.char.reach.r = p.char.reach.l = null; p.char.armsOnly(false); p.stand(); g.hud.dial(''); }
  /** Où le regard touche un plan horizontal. */
  dot(y: number) { const c = this.g.view.camera, d = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion); if (d.y > -0.02) return null; return c.position.clone().addScaledVector(d, (y - c.position.y) / d.y); }
  /** Distance entre le regard et un point. */
  miss(p: THREE.Vector3) { const c = this.g.view.camera, d = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), v = p.clone().sub(c.position), t = v.dot(d); return t < 0 ? 9 : v.addScaledVector(d, -t).length(); }
}
