// Prendre la voiture de quelqu'un : une voiture de la circulation arrêtée. Le conducteur est mis dehors (sans mal), appelle la police, et la voiture devient la tienne.
import * as THREE from 'three';
import { Car } from '../entities/cars';
import { Personne } from '../entities/voyageur';
import type { Auto } from '../entities/trafic';
import type { Game } from '../game';

const V = THREE.Vector3, pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const AVATARS = ['Male_Adult_12', 'Female_Adult_05', 'Male_Adult_16', 'Female_Adult_17'];

export class Braquage {
  private pris = new Map<Auto, { c: Car; q: Personne; t: number; jour: number }>(); private cars = new Map<number, Car>(); private gens = new Map<number, Personne>(); private portes: THREE.Vector3[] = []; private pret = false;
  constructor(private g: Game) {}

  private init() {
    const g = this.g, A = g.trafic.autos; this.pret = true;
    A.forEach((a, i) => { const p = (this.portes[i] = new V(0, -80, 0)); g.things.add({ id: 'braque-' + i, pos: p, reach: 2.2, sight: false, label: () => (a.on && a.v < 0.8 && g.player.free && !g.player.held && !g.cars.mine ? 'Voler la voiture' : null), use: () => this.prend(a, i) }); });
  }

  private voiture(a: Auto, i: number) {
    const deja = this.cars.get(i); if (deja) return deja; const g = this.g, c = new Car(g, { ...a.m.spec, id: 'prise' + i, label: 'la voiture volée', home: [-5000, -5000, 0] });
    // Même peinture que celle qui roulait.
    const peinte = a.m.pres.find(([m]) => /^(paint|Material_1407)$/.test(m.name))?.[0] as THREE.MeshStandardMaterial | undefined;
    if (peinte) c.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && /^(paint|Material_1407)$/.test((m.material as THREE.Material).name)) m.material = peinte; });
    g.cars.ajoute(c); this.cars.set(i, c); return c;
  }

  prend(a: Auto, i: number) {
    const g = this.g, c = this.voiture(a, i), cote = c.s.seat[0] >= 0 ? 1 : -1;
    const x = a.pos.x, z = a.pos.z, yaw = a.yaw; a.vole = true; a.montre(false); c.park([x, z, yaw]); c.update(1, false, false);
    let q = this.gens.get(i); if (!q) { q = new Personne(g, 330 + i, a.m.nom, [AVATARS[i % AVATARS.length], null, null, 1.0], g.view.scene, ['Ma voiture… Rends-la !']); q.loin = 60; this.gens.set(i, q); }
    const dehors = c.at(cote * (c.w / 2 + 0.7), 0, 0.1), sol = (px: number, pz: number) => g.physics.groundY(px, pz, 1.5) ?? 0; q.sol = sol; dehors.y = sol(dehors.x, dehors.z); q.poste('rue', dehors, yaw); q.vite = 2.8; q.say(pick(['Hé ! Qu’est-ce que tu fais ?! Ma voiture !', 'Non mais ça va pas ?! Rends-moi ça !', 'Au secours, on me pique ma voiture !']));
    q.va([c.at(cote * (c.w / 2 + 4), 0, -3)]);
    this.pris.set(a, { c, q, t: 0, jour: g.clock.day }); g.cars.enter(c); g.sound.thud(3); g.police.volVoiture(q);
  }

  /** La police reprend les voitures volées (ou elles sont retrouvées le lendemain). */
  rend() {
    const g = this.g; for (const [a, v] of this.pris) { if (g.cars.mine === v.c) g.cars.leave(true); v.c.park([-5000, -5000, 0]); v.q.range(); a.vole = false; g.trafic.replace(a); a.montre(true); } this.pris.clear();
  }

  update(dt: number) {
    const g = this.g; if (!this.pret) { if (g.trafic.autos.length) this.init(); return; }
    g.trafic.autos.forEach((a, i) => { if (!a.on) return void this.portes[i].set(0, -80, 0); const s = a.local(g.player.pos)[0] >= 0 ? 1 : -1; this.portes[i].set(a.pos.x + Math.cos(a.yaw) * s * (a.w / 2), a.pos.y + a.h * 0.55, a.pos.z - Math.sin(a.yaw) * s * (a.w / 2)); });
    if (!this.gens.size) return; const cam = g.view.camera, F = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const q of this.gens.values()) q.update(dt, cam.position, F, 'rue');
    for (const v of this.pris.values()) { v.t += dt; if (v.t > 25 && !v.q.hidden) v.q.range(); }
    if (this.pris.size && !g.police.actif && !g.cars.mine && [...this.pris.values()].some((v) => v.jour !== g.clock.day)) this.rend();
  }
}
