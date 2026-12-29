// Éclairage des pièces : ambiance d'intérieur + lampes. Seules les lampes proches du joueur sont calculées.
import * as THREE from 'three';
import type { Assets } from '../core/assets';
import type { Sky } from './sky';
import type { Quality } from './renderer';
import { TACTILE } from '../core/mobile';
import { ambiance, eclaire } from './ambiance';

export type Lamp = { id: string; pos: THREE.Vector3; color: string; power: number; on: boolean; auto?: 'night'; glow: THREE.MeshStandardMaterial[]; kind: 'room' | 'street' | 'small'; /** Toujours éclairée en premier. */ force?: boolean };

export class Lighting {
  lamps: Lamp[] = [];
  private spots: THREE.SpotLight[] = [];
  private spotLamp: (Lamp | null)[] = [];
  private points: THREE.PointLight[] = [];
  private roomEnv: THREE.Texture;
  private turn = 0;
  exposure = 1;
  private lampMix = 0; private image = 0;

  constructor(private scene: THREE.Scene, private gl: THREE.WebGLRenderer, private assets: Assets, private sky: Sky) {
    this.roomEnv = this.bakeRoom();
    for (let i = 0; i < 4; i++) {
      const s = new THREE.SpotLight('#fff', 0, 11, 1.32, 1, 1.7);
      s.castShadow = true; s.shadow.mapSize.setScalar(TACTILE ? 512 : 1024); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03;
      s.shadow.camera.near = 0.12; s.shadow.autoUpdate = false; s.shadow.needsUpdate = true; s.shadow.radius = 5;
      s.position.set(0, -50, 0); s.target.position.set(0, -52, 0);
      this.spots.push(s); this.spotLamp.push(null); scene.add(s, s.target);
    }
    for (let i = 0; i < 3; i++) { const p = new THREE.PointLight('#ffb870', 0, 17, 1.6); p.position.y = -50; this.points.push(p); scene.add(p); }
    if (TACTILE) { scene.add(this.secours); this.verifie(); gl.domElement.addEventListener('webglcontextrestored', () => setTimeout(() => { this.verifie(); for (const s of this.spots) s.shadow.needsUpdate = true; }, 200)); }
  }
  /** Téléphone : si la lumière ambiante reste noire malgré tout, une lumière toute simple la remplace. */ private secours = Object.assign(new THREE.HemisphereLight('#fff6ea', '#b9a894', 0), { visible: false });
  get secouru() { return this.secours.visible; }
  private verifie() { this.secours.visible = !eclaire(this.gl, this.roomEnv); }

  get objets(): THREE.Object3D[] { return [...this.spots, ...this.spots.map((s) => s.target), ...this.points]; }
  setQuality(q: Quality) { this.spots.forEach((s, i) => { const on = q !== 'basse' || i < 2; s.visible = on; if (!on) this.spotLamp[i] = null; }); }

  /** Petite pièce virtuelle qui sert de lumière ambiante réaliste pour les intérieurs. */
  private bakeRoom() {
    if (TACTILE) { // la même pièce, calculée sans la carte graphique
      const F = (['#fff3e4', '#fff3e4', '#fffaf2', '#c9b8a4', '#fff3e4', '#fff3e4'] as const).map((c, i) => new THREE.Color(c).multiplyScalar([0.62, 0.55, 0.78, 0.62, 0.5, 0.66][i])), jour = new THREE.Color('#dcebff').multiplyScalar(5);
      return ambiance((d, o) => { const x = Math.abs(d.x) / 3, y = Math.abs(d.y) / 1.5, z = Math.abs(d.z) / 3, m = Math.max(x, y, z), c = m === x ? F[d.x > 0 ? 0 : 1] : m === y ? F[d.y > 0 ? 2 : 3] : F[d.z > 0 ? 4 : 5]; let k = 0; if (d.x < 0 && m === x) { const w = -2.98 / d.x, b = (v: number, l: number) => THREE.MathUtils.clamp((l - Math.abs(v)) / 0.3 + 0.5, 0, 1); k = b(d.z * w, 0.9) * b(d.y * w - 0.2, 0.75); } o[0] = c.r + (jour.r - c.r) * k; o[1] = c.g + (jour.g - c.g) * k; o[2] = c.b + (jour.b - c.b) * k; });
    }
    const s = new THREE.Scene();
    const face = (c: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.BackSide });
    s.add(new THREE.Mesh(new THREE.BoxGeometry(6, 3, 6), [face('#fff3e4', 0.62), face('#fff3e4', 0.55), face('#fffaf2', 0.78), face('#c9b8a4', 0.62), face('#fff3e4', 0.5), face('#fff3e4', 0.66)]));
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.5), new THREE.MeshBasicMaterial({ color: new THREE.Color('#dcebff').multiplyScalar(5), side: THREE.DoubleSide }));
    win.position.set(-2.98, 0.2, 0); win.rotation.y = Math.PI / 2; s.add(win);
    const p = new THREE.PMREMGenerator(this.gl), t = p.fromScene(s, 0.03).texture; p.dispose();
    return t;
  }

  /** À appeler quand tous les matériaux existent. */
  bind() { this.assets.insideMats.forEach((m) => { m.envMap = this.roomEnv; m.needsUpdate = true; }); }
  bindInside(m: THREE.MeshStandardMaterial, inside: boolean) {
    const want = inside ? this.roomEnv : null;
    if (m.envMap === want) return;
    m.envMap = want; m.needsUpdate = true;
    if (inside) this.assets.insideMats.add(m); else this.assets.insideMats.delete(m);
  }

  update(dt: number, player: THREE.Vector3, inside: boolean, hour: number) {
    const night = hour < 6.6 || hour > 19.3;
    for (const l of this.lamps) if (l.auto === 'night') l.on = night;
    const k = 1 - Math.exp(-dt * 6), near = (l: Lamp) => l.pos.distanceToSquared(player);
    const rooms = this.lamps.filter((l) => l.on && l.kind !== 'street' && near(l) < 170).sort((a, b) => +!!b.force - +!!a.force || near(a) - near(b));
    const max = this.spots.filter((s) => s.visible).length, want = rooms.slice(0, max);
    this.spots.forEach((s, i) => { // libère les lampes qui ne servent plus
      const cur = this.spotLamp[i];
      if (cur && !want.includes(cur)) { this.spotLamp[i] = null; s.intensity = 0; }
    });
    for (const l of want) {
      if (this.spotLamp.includes(l)) continue;
      const i = this.spotLamp.findIndex((x, j) => !x && this.spots[j].visible);
      if (i < 0) continue;
      const s = this.spots[i]; this.spotLamp[i] = l;
      s.position.copy(l.pos); s.target.position.copy(l.pos).y -= 2; s.color.set(l.color); s.intensity = 0; s.shadow.needsUpdate = true;
    }
    this.spots.forEach((s, i) => { const l = this.spotLamp[i]; if (l) { s.intensity += (l.power - s.intensity) * k; if (s.position.distanceToSquared(l.pos) > 1e-6) { s.position.copy(l.pos); s.target.position.copy(l.pos).y -= 2; } } });
    // Une seule ombre de lampe recalculée par image : fluide même avec plusieurs lampes allumées.
    this.image++; if (!TACTILE || this.image % 3 === 0) this.turn = (this.turn + 1) % (TACTILE ? max : this.spots.length);
    if ((!TACTILE || this.image % 3 === 0) && this.spotLamp[this.turn]) this.spots[this.turn].shadow.needsUpdate = true;

    const st = this.lamps.filter((l) => l.on && l.kind === 'street').sort((a, b) => near(a) - near(b));
    this.points.forEach((p, i) => { const l = st[i]; if (l) { p.position.copy(l.pos); p.color.set(l.color); p.intensity = l.power; } else p.intensity = 0; });
    for (const l of this.lamps) for (const g of l.glow) g.emissiveIntensity = l.on ? (l.kind === 'street' ? 7 : 4) : 0;

    const lit = Math.min(1, rooms.filter((l) => l.kind === 'room' && near(l) < 30).length);
    this.lampMix += (lit - this.lampMix) * k;
    const amb = 0.035 + this.sky.day * 0.66 + this.lampMix * 0.3;
    this.assets.insideMats.forEach((m) => { m.envMapIntensity = amb; if (!m.envMap) { m.envMap = this.roomEnv; m.needsUpdate = true; } }); // les objets créés en cours de partie aussi
    if (this.secours.visible) this.secours.intensity = inside ? amb * 2 : 0.1 + this.sky.day * 1.7;
    // L'œil s'habitue : un peu plus clair à l'intérieur et la nuit.
    const target = (inside ? 1.7 : 1.05) + (1 - this.sky.day) * (inside ? 0.3 : 0.9);
    this.exposure += (target - this.exposure) * (1 - Math.exp(-dt * 1.6));
    this.gl.toneMappingExposure = this.exposure;
  }
}
