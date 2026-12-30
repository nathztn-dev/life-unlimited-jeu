/** Un autre joueur, tel qu'on le voit : son personnage, son pseudo au-dessus de la tête, et le buisson s'il en porte un. */
import * as THREE from 'three';
import type { Game } from '../game';
import { Character, type Look } from './character';
import { roomAt } from '../world/house';

/** Où il est et ce qu'il fait (envoyé quelques fois par seconde). */
export type Place = { z: string; p: number[]; q: number[]; a: string; v: number; /** Cachette où il est. */ c: string | null; /** Buisson qu'il porte. */ b: string | null; n: boolean };

export class Autre {
  char: Character | null = null; place: Place | null = null; private but = new THREE.Vector3(); private quat = new THREE.Quaternion(); private dedans = false; private neuf = true;
  private etiquette: HTMLDivElement; private bulle = ''; private bulleT = 0; private t = 0; buisson: string | null = null; private dernier = new THREE.Vector3();

  constructor(private g: Game, readonly id: number, public nom: string, dans: HTMLElement) {
    this.etiquette = document.createElement('div'); this.etiquette.className = 'joueur'; this.etiquette.hidden = true; dans.append(this.etiquette);
  }

  habille(look: Look) {
    if (!this.char) { this.char = new Character(this.g.assets, look); this.char.root.visible = false; this.g.view.scene.add(this.char.root); this.char.onWear = () => this.g.eclaire(this.char!.mats, this.dedans); this.char.play('idle_breathe_01', 0); }
    else this.char.setLook(look);
    this.g.eclaire(this.char.mats, this.dedans);
  }
  recoit(p: Place) {
    const avant = this.place; this.place = p; this.but.fromArray(p.p); this.quat.fromArray(p.q);
    if (!avant || avant.z !== p.z || (this.char && this.char.root.position.distanceTo(this.but) > 4)) this.neuf = true;
  }
  dit(texte: string) { this.bulle = texte; this.bulleT = 3.5; }

  /** Position de la poitrine, ou null s'il n'est pas visible ici. */
  get pos(): THREE.Vector3 | null { return this.char?.root.visible ? this.dernier : null; }

  /** `ici` : le lieu où je suis ; `noms` : ai-je le droit de voir les pseudos ? */
  update(dt: number, ici: string, noms: boolean) {
    const C = this.char, p = this.place; this.t += dt; this.bulleT -= dt;
    if (!C || !p) { this.etiquette.hidden = true; return; }
    const la = p.z === ici, visible = la && !p.c && !p.b;
    if (this.neuf) { C.root.position.copy(this.but); C.root.quaternion.copy(this.quat); this.neuf = false; }
    else { const k = 1 - Math.exp(-dt * 12); C.root.position.lerp(this.but, k); C.root.quaternion.slerp(this.quat, k); }
    this.dernier.copy(C.root.position);
    // Le buisson qu'il porte se promène à sa place
    if (this.buisson && this.buisson !== p.b) { this.g.cachettes.pose(this.buisson, la ? this.but : null); this.buisson = null; }
    if (p.b && la) { this.buisson = p.b; this.g.cachettes.porte_par(p.b, C.root.position); }
    C.root.visible = visible;
    if (visible) {
      if (p.a && C.playing !== p.a) C.play(p.a, 0.2);
      if (/walk|run/.test(p.a) && p.v > 0.1) C.speed(THREE.MathUtils.clamp(p.v / C.natural, 0.5, 1.8));
      C.nage = p.n ? { go: Math.min(1, p.v), t: this.t * 0.8, k: 1 } : null;
      C.update(dt);
      const dedans = p.z === 'ville' && !!roomAt(this.but.x, this.but.z, this.but.y); if (dedans !== this.dedans) { this.dedans = dedans; this.g.eclaire(C.mats, dedans); }
    }
    this.ecrit(visible && noms);
  }
  private ecrit(montre: boolean) {
    const E = this.etiquette, cam = this.g.view.camera;
    if (montre) { const v = this.dernier.clone().setY(this.dernier.y + 1.95); const loin = v.distanceTo(cam.position); v.project(cam); montre = v.z < 1 && loin < 35 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05; if (montre) E.style.transform = `translate(-50%, -100%) translate(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px)`; }
    E.hidden = !montre; const t = this.bulleT > 0 ? `${this.nom} : ${this.bulle}` : this.nom; if (montre && E.textContent !== t) { E.textContent = t; E.classList.toggle('parle', this.bulleT > 0); }
  }
  retire() { if (this.char) { this.char.root.removeFromParent(); this.char = null; } if (this.buisson) { this.g.cachettes.pose(this.buisson, null); this.buisson = null; } this.etiquette.remove(); }
}
