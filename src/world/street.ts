// L'extérieur : routes et trottoirs de toute la ville, ton jardin, le petit parc, la végétation. (Le centre est dans town.ts.)
import * as THREE from 'three';
import { Builder } from './builder';
import type { Things } from './things';
import type { Lighting } from '../render/lighting';
import type { Game } from '../game';
import { G } from '../core/physics';

/** Feuilles et herbe : même éclairage des deux côtés (la lumière les traverse). */
const FLAT = '#include <normal_fragment_begin>\n normal = normalize(vNormal);';
export const GROUND = -0.15, ROAD = -0.29;
/** Carte : routes (chaussée de 7,6 m). Le reste est du trottoir ou de l'herbe. [x0, z0, x1, z1] */
type Rect = [number, number, number, number];
const ROADS: Rect[] = [[-250, 22, 62.2, 29.6], [62.2, -25.8, 69.8, 80.8], [69.8, 22, 118.2, 29.6], [118.2, -25.8, 125.8, 80.8], [69.8, -25.8, 118.2, -18.2], [69.8, 73.2, 118.2, 80.8]];
/** Quartiers entourés de trottoirs, puis bords extérieurs. */
const LAND: Rect[] = [[-56, -34, 62.2, 22], [-56, 29.6, 62.2, 92], [69.8, -18.2, 118.2, 22], [69.8, 29.6, 118.2, 73.2], [62.2, -34, 140, -25.8], [125.8, -25.8, 140, 80.8], [62.2, 80.8, 140, 92]];
const WALKS: Rect[] = [[-250, 19.1, 62.2, 22], [59.3, -28.7, 62.2, 19.1], [-250, 29.6, 62.2, 32.5], [59.3, 32.5, 62.2, 83.7], [62.2, -28.7, 128.7, -25.8], [125.8, -25.8, 128.7, 80.8], [62.2, 80.8, 128.7, 83.7],
  [69.8, 19.1, 118.2, 22], [69.8, -18.2, 118.2, -15.3], [69.8, -15.3, 72.7, 19.1], [115.3, -15.3, 118.2, 19.1], [69.8, 29.6, 118.2, 32.5], [69.8, 58, 118.2, 73.2], [69.8, 32.5, 72.7, 58], [115.3, 32.5, 118.2, 58]];
const LAWNS: Rect[] = [[-250, -128, 59.3, -8.3], [-250, -8.3, -3.3, 19.1], [13.3, -8.3, 59.3, 19.1], [-3.3, 10.3, 13.3, 19.1], [-250, 32.5, 59.3, 160], [59.3, -128, 300, -28.7], [128.7, -28.7, 300, 160], [59.3, 83.7, 128.7, 160], [72.7, -15.3, 115.3, 19.1]];
/** Bordures : le long de x ou z, position, début, fin, sens vers la route. */
const CURBS: ['x' | 'z', number, number, number, 1 | -1][] = [['x', 22, -250, 62.2, 1], ['x', 22, 69.8, 118.2, 1], ['x', 29.6, -250, 62.2, -1], ['x', 29.6, 69.8, 118.2, -1], ['z', 62.2, -25.8, 22, 1], ['z', 62.2, 29.6, 80.8, 1], ['z', 69.8, -18.2, 22, -1], ['z', 69.8, 29.6, 73.2, -1], ['z', 118.2, -18.2, 22, 1], ['z', 118.2, 29.6, 73.2, 1], ['z', 125.8, -25.8, 80.8, -1], ['x', -18.2, 69.8, 118.2, -1], ['x', -25.8, 62.2, 125.8, 1], ['x', 73.2, 69.8, 118.2, 1], ['x', 80.8, 62.2, 125.8, -1]];
/** Passages piétons : milieu, et sens de la marche. */
const CROSS: [number, number, 'x' | 'z'][] = [[7.2, 25.8, 'z'], [60.7, 25.8, 'z'], [71.2, 25.8, 'z'], [116.7, 25.8, 'z'], [66, 20.5, 'x'], [66, 31, 'x'], [122, 20.5, 'x'], [122, 31, 'x']];

export class Street {
  benches: { pos: THREE.Vector3; face: number }[] = [];
  private wind = { value: 0 };
  /** Petites branches : inutiles de loin, sous les feuilles. */
  private twigs: THREE.InstancedMesh[] = [];
  private windowMats: THREE.MeshStandardMaterial[] = [];
  /** Vitres du décor : la plupart s'allument le soir. */
  lits = Array.from({ length: 7 }, (_, i) => this.litFor('*' + i));
  /** Herbe : un carré de pelouse par maillage, pour ne dessiner que celle qu'on voit de près. */ private grass: { im: THREE.InstancedMesh; n: number; x: number; z: number }[] = []; private dense = 0.6;

  constructor(private g: Game, private t: Things, private light: Lighting) {
    const b = new Builder(g.view.scene, t.assets, t.physics);
    this.ground(b); this.myGarden(b);
    this.park(b); this.furniture(); this.skyline(); b.flush();
    this.greenery();
  }

  /** Vitre opaque qui s'éclaire le soir quand quelqu'un est chez lui (« * » = décor). */
  litFor(home: string) {
    const was = this.windowMats.find((m) => m.userData.home === home); if (was) return was;
    const lit = new THREE.MeshStandardMaterial({ color: '#1b2126', roughness: 0.06, metalness: 0, emissive: '#ffc47a', emissiveIntensity: 0, envMapIntensity: 1.6 }); lit.userData.home = home; this.windowMats.push(lit); return lit;
  }

  private ground(b: Builder) {
    const A = this.t.assets, P = this.t.physics;
    const grass = A.mat('leafy_grass', { size: 3.4, color: '#9dbb6c', rough: 1 }), walk = A.mat('concrete_pavement', { size: 2.4, color: '#e8e4dc' }), road = A.mat('clean_asphalt', { size: 4, color: '#c9c9cc' }), curb = A.mat('brushed_concrete', { size: 1.5, color: '#e6e6e6' });
    const flat = (m: THREE.Material, y: number, [x0, z0, x1, z1]: Rect) => b.box(m, (x0 + x1) / 2, y - 0.05, (z0 + z1) / 2, x1 - x0, 0.1, z1 - z0, { shadow: false });
    for (const r of LAWNS) flat(grass, GROUND, r); for (const r of WALKS) flat(walk, GROUND + 0.001, r); for (const r of ROADS) flat(road, ROAD, r);
    // Sol en dalles moyennes : un seul bloc de 500 m rendrait les collisions imprécises (on s'enfonçait dans la route).
    const slab = (y: number, [x0, z0, x1, z1]: Rect) => { const cx = Math.max(x0, -56), nx = Math.max(1, Math.round((x1 - cx) / 10)), nz = Math.max(1, Math.round((z1 - z0) / 10)), sx = (x1 - cx) / nx, sz = (z1 - z0) / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) P.staticBox(cx + sx * (i + 0.5), y - 0.5, z0 + sz * (j + 0.5), sx, 1, sz); };
    for (const r of LAND) slab(GROUND, r); for (const r of ROADS) slab(ROAD, r);
    for (const [axis, at, a, c, dir] of CURBS) { // bordures en pente douce
      const X = axis === 'x', m = (a + c) / 2, l = c - a; b.box(curb, X ? m : at + dir * 0.05, GROUND - 0.09, X ? at + dir * 0.05 : m, X ? l : 0.16, 0.2, X ? 0.16 : l, { shadow: false });
      for (const [d, y] of [[0.55, ROAD + 0.047], [0.28, ROAD + 0.094]]) { const p = Math.min(at, at + dir * d), q = Math.max(at, at + dir * d); slab(y, X ? [a, p, c, q] : [p, a, q, c]); }
    }
    const paint = A.plain('#e9e9e4', 0.85); // marquages au sol
    const dash = (axis: 'x' | 'z', at: number, a: number, c: number) => { for (let u = a + 1.5; u < c - 1; u += 6) if (!CROSS.some(([x, z]) => Math.abs((axis === 'x' ? x : z) - u) < 3.4 && Math.abs((axis === 'x' ? z : x) - at) < 4)) axis === 'x' ? b.box(paint, u, ROAD, at, 2.6, 0.008, 0.12, { shadow: false }) : b.box(paint, at, ROAD, u, 0.12, 0.008, 2.6, { shadow: false }); };
    dash('x', 25.8, -120, 61); dash('x', 25.8, 71, 117); dash('x', -22, 71, 117); dash('x', 77, 71, 117); for (const x of [66, 122]) for (const [a, c] of [[-17, 20], [32, 72]]) dash('z', x, a, c);
    for (const [x, z, dir] of CROSS) for (let i = 0; i < 7; i++) { const o = -2.9 + i * 0.97; dir === 'z' ? b.box(paint, x, ROAD, z + o, 2.6, 0.009, 0.5, { shadow: false }) : b.box(paint, x + o, ROAD, z, 0.5, 0.009, 2.6, { shadow: false }); }
    // La rue continue plus tard vers l'ouest : barrière de chantier
    const red = A.plain('#c8321f', 0.5), wht = A.plain('#f1f1ec', 0.5), x = -46;
    for (const z of [23.6, 25.8, 28]) this.t.prop('concrete_road_barrier', x, ROAD, z, Math.PI / 2, { inside: false });
    for (let i = 0; i < 12; i++) b.box(i % 2 ? red : wht, x, 0.75, 19.6 + i * 1.08, 0.04, 0.22, 1.08); for (const z of [19.3, 22.4, 25.8, 29.2, 32]) b.box(wht, x, 0.35, z, 0.06, 1.1, 0.06);
    this.t.add({ id: 'limite' + x, pos: new THREE.Vector3(x, 0.8, 25.8), reach: 5, sight: false, label: () => 'Regarder le panneau', use: () => this.g.hud.toast('Travaux : la route est fermée de ce côté.') });
  }

  private fence(b: Builder, x0: number, z0: number, x1: number, z1: number, h = 1.7) {
    const m = this.t.assets.mat('wood_cabinet_worn_long', { size: 1.4, color: '#e6cdb0', rough: 1 }), alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), len = alongX ? x1 - x0 : z1 - z0, n = Math.round(len / 0.135);
    for (let i = 0; i < n; i++) { const u = (i + 0.5) * (len / n), hh = h + Math.sin(i * 12.9) * 0.012; b.box(m, alongX ? x0 + u : x0, GROUND + hh / 2, alongX ? z0 : z0 + u, alongX ? 0.122 : 0.022, hh, alongX ? 0.022 : 0.122); }
    for (const y of [0.35, h - 0.3]) b.box(m, (x0 + x1) / 2, GROUND + y, (z0 + z1) / 2, alongX ? len : 0.06, 0.08, alongX ? 0.06 : len);
    this.t.physics.staticBox((x0 + x1) / 2, GROUND + h / 2, (z0 + z1) / 2, alongX ? len : 0.1, h, alongX ? 0.1 : len);
  }

  private myGarden(b: Builder) {
    const A = this.t.assets, t = this.t, stone = A.mat('brushed_concrete', { size: 1.6, color: '#f0ece6' }), pav = A.mat('concrete_pavers_02', { size: 2, color: '#e8dfd6' });
    // Perron, allée, terrasse
    b.box(stone, 7.22, -0.085, 10.75, 1.9, 0.13, 0.95, { solid: true }); b.box(pav, 7.22, GROUND - 0.035, 15.15, 1.5, 0.1, 7.9, { shadow: false });
    b.box(stone, 13.8, -0.085, 5.62, 1.05, 0.13, 1.7, { solid: true }); b.box(pav, 15.4, GROUND - 0.035, 5.5, 2.3, 0.1, 6, { shadow: false }); b.box(pav, 8, GROUND - 0.035, -5.1, 9, 0.1, 3.6, { shadow: false });
    // Auvent d'entrée
    const w = A.plain('#e9e6df', 0.6); b.box(A.mat('grey_roof_tiles', { size: 1.6 }), 7.22, 2.62, 10.95, 2.2, 0.07, 1.35, { shadow: true }); for (const x of [6.3, 8.14]) b.box(w, x, 1.24, 11.45, 0.09, 2.75, 0.09, { solid: true });
    // Clôtures arrière et latérales
    this.fence(b, -7.5, -11.5, 17.5, -11.5); this.fence(b, -7.5, -11.5, -7.5, 10); this.fence(b, 17.5, -11.5, 17.5, 10); this.fence(b, -7.5, 10, -3.3, 10);
    // Muret sur rue avec passage
    const br = A.mat('brick_wall_006', { size: 2 });
    for (const [a, c] of [[-7.5, 6.3], [8.15, 17.5]]) { b.box(br, (a + c) / 2, GROUND + 0.35, 19, c - a, 0.7, 0.22, { solid: true }); b.box(stone, (a + c) / 2, GROUND + 0.73, 19, c - a + 0.06, 0.06, 0.32); }
    for (const x of [6.2, 8.25]) { b.box(br, x, GROUND + 0.55, 19, 0.36, 1.1, 0.36, { solid: true }); b.box(stone, x, GROUND + 1.13, 19, 0.46, 0.07, 0.46); }
    // Boîte aux lettres
    b.box(A.plain('#2f4a3c', 0.4, 0.5), 8.25, GROUND + 0.8, 19.22, 0.26, 0.34, 0.1);
    t.add({ id: 'courrier', pos: new THREE.Vector3(8.25, 0.65, 19.25), label: () => 'Regarder le courrier', use: () => (this.g.school.bulletin && !this.g.school.bulletin.lu && this.g.school.lisBulletin()) || this.g.hud.toast(['Une pub pour des pizzas.', 'Rien aujourd’hui.', 'Une carte postale : « Profite bien de ta nouvelle maison ! »'][this.g.clock.day % 3]) });
    // Mobilier de jardin
    for (const [id, only, l, m] of [['jardin-table', /set_01_table/, 'la table de jardin', 9], ['jardin-chaise1', /chair_01/, 'la chaise de jardin', 4], ['jardin-chaise2', /chair_02/, 'la chaise de jardin', 4]] as const) t.furniture(id, 'outdoor_table_chair_set_01', l, m, 6.2, GROUND + 0.025, -5.1, 0.3, { inside: false, only });
    t.prop('exterior_aircon_unit', 13.45, 1.0, 0.6, Math.PI / 2, { inside: false, scale: 0.6, only: /^(?!.*rusted)/ });
    for (const [i, x] of [4.9, 9.7].entries()) t.furniture('jardiniere' + i, 'planter_box_01', 'la jardinière', 18, x, GROUND, 11, 0, { inside: false });
    t.item('chat-pierre', 'concrete_cat_statue', { label: 'le chat en pierre', mass: 3 }, 8.35, -0.01, 10.62, -0.5, { inside: false });
    // Petite cabane
    const wood = A.mat('wood_cabinet_worn_long', { size: 1.6, color: '#d9c2a6' }); b.box(wood, 14.6, GROUND + 1, -9, 3.2, 2, 2.6, { solid: true }); b.gable(A.mat('grey_roof_tiles', { size: 2 }), wood, 13, 16.2, -10.3, -7.7, GROUND + 2, 0.8, 0.2);
    b.box(A.plain('#3d3a35', 0.6), 14.6, GROUND + 0.9, -7.69, 0.9, 1.75, 0.02);
    // Applique devant l'entrée
    const glow = A.plain('#fff3dd', 0.4, 0, false, { emissive: '#ffc887', emissiveIntensity: 0 }); b.box(A.plain('#22252a', 0.5, 0.6), 8.0, 2.02, 10.33, 0.1, 0.24, 0.1);
    const g = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), glow); g.position.set(8.0, 1.88, 10.42); t.scene.add(g);
    this.light.lamps.push({ id: 'perron', pos: new THREE.Vector3(8.0, 1.9, 10.75), color: '#ffc58a', power: 5, on: false, auto: 'night', glow: [glow], kind: 'street' });
  }

  private park(b: Builder) {
    const A = this.t.assets, t = this.t, gravel = A.mat('concrete_pavers_02', { size: 2.4, color: '#efe3cf' });
    b.box(gravel, 4.5, GROUND - 0.04, 36.7, 2, 0.1, 8.4, { shadow: false }); b.box(gravel, 4.5, GROUND - 0.041, 41.5, 11, 0.1, 2.2, { shadow: false });
    for (const [x, z, r] of [[1.2, 43.1, Math.PI], [7.8, 43.1, Math.PI], [2.6, 36.3, Math.PI / 2], [6.4, 38, -Math.PI / 2]]) this.bench(b, x, z, r);
    this.bench(b, -5.5, 32.0, Math.PI); this.bench(b, 30, 19.55, 0);
    t.furniture('table-parc', 'wooden_picnic_table', 'la table de pique-nique', 38, 11.3, GROUND, 38.5, 0.4, { inside: false });
    t.item('ballon-parc', 'football', { label: 'le ballon', mass: 0.43, round: true }, 9.4, GROUND + 0.02, 35.2, 0, { only: /_inflated/, inside: false });
    t.item('caisse', 'wooden_crate_01', { label: 'la caisse', mass: 4 }, 12.8, GROUND + 0.02, 34.4, 0.5, { inside: false });
    // Aire de jeux : bac à sable + balançoire
    const wood = A.mat('oak_veneer_01', { size: 1, color: '#c9a37c' }); b.box(A.mat('beige_wall_001', { size: 1, color: '#f3dcb0' }), -3.5, GROUND + 0.02, 38, 3, 0.1, 3, { shadow: false }); for (const [x, z, sx, sz] of [[-3.5, 36.5, 3.2, 0.16], [-3.5, 39.5, 3.2, 0.16], [-5, 38, 0.16, 3.2], [-2, 38, 0.16, 3.2]]) b.box(wood, x, GROUND + 0.1, z, sx, 0.26, sz, { solid: true });
  }

  bench(b: Builder, x: number, z: number, r: number) {
    const A = this.t.assets, wood = A.mat('wood_cabinet_worn_long', { size: 1, color: '#f0d3b0' }), iron = A.plain('#1f2624', 0.5, 0.7), c = Math.cos(r), s = Math.sin(r);
    const at = (lx: number, y: number, lz: number, sx: number, sy: number, sz: number, m: THREE.Material) => b.box(m, x + lx * c + lz * s, GROUND + y, z - lx * s + lz * c, sx, sy, sz, { rotY: r });
    for (let i = 0; i < 4; i++) at(0, 0.45, -0.16 + i * 0.115, 1.7, 0.035, 0.1, wood); for (let i = 0; i < 3; i++) at(0, 0.6 + i * 0.12, -0.24 - i * 0.025, 1.7, 0.1, 0.03, wood);
    for (const lx of [-0.7, 0.7]) { at(lx, 0.22, 0.17, 0.05, 0.44, 0.05, iron); at(lx, 0.43, -0.27, 0.05, 0.86, 0.05, iron); at(lx, 0.42, -0.04, 0.05, 0.05, 0.46, iron); at(lx, 0.65, 0, 0.05, 0.03, 0.42, iron); at(lx, 0.55, 0.18, 0.04, 0.22, 0.04, iron); }
    this.t.physics.staticBox(x, GROUND + 0.23, z, 1.7, 0.46, 0.46, r); this.t.physics.staticBox(x - 0.28 * s, GROUND + 0.6, z - 0.28 * c, 1.7, 0.6, 0.06, r);
    const idx = this.benches.length; this.benches.push({ pos: new THREE.Vector3(x, GROUND + 0.47, z), face: r });
    const seat = new THREE.Vector3(x - 0.42 * c, GROUND + 0.47, z + 0.42 * s); // place de gauche : l'autre est pour les habitants
    this.t.add({ id: 'banc' + idx, pos: seat.clone().setY(0.45), reach: 1.8, sight: false, label: () => (this.g.player.free ? "S'asseoir sur le banc" : null), use: () => this.g.player.sit(seat, r, 'banc' + idx) });
  }

  private glow?: THREE.MeshStandardMaterial;
  streetLamp(id: string, x: number, z: number) {
    const t = this.t, glow = (this.glow ??= t.assets.plain('#fff3dd', 0.4, 0, false, { emissive: '#ffbd70', emissiveIntensity: 0, transparent: true, opacity: 0.92 })); t.prop('street_lamp_01', x, GROUND, z, 0, { inside: false }); t.physics.staticBox(x, 1.5, z, 0.2, 3.4, 0.2);
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), glow); m.scale.y = 1.4; m.position.set(x, GROUND + 3.42, z); t.scene.add(m);
    this.light.lamps.push({ id, pos: new THREE.Vector3(x, 3.1, z), color: '#ffb469', power: 26, on: false, auto: 'night', glow: [glow], kind: 'street' });
  }

  private furniture() {
    const t = this.t, A = t.assets, out = { inside: false } as const;
    const lamps: [number, number][] = [[-36, 21.7], [-20, 29.95], [-4, 21.7], [13, 29.95], [28, 21.7], [45, 29.95], [4.5, 44], [57, 21.7], [61.8, 4], [70.2, -8], [61.8, 46], [70.2, 60], [76, 21.7], [94, 21.7], [112, 21.7], [86, 29.95], [102, 29.95], [117.8, 6], [126.2, 14], [126.2, 38], [117.8, 56], [94, -17.9], [80, 72.9], [108, 72.9]];
    for (const [i, [x, z]] of lamps.entries()) this.streetLamp('rue' + i, x, z);
    t.prop('covered_car', 26.5, ROAD, 28.2, Math.PI / 2, { ...out, solid: 'box' }); t.prop('covered_car', -9, ROAD, 23.4, -Math.PI / 2, { ...out, solid: 'box' });
    t.prop('fire_hydrant', 16, GROUND, 21.6, 0, { ...out, only: /^(?!.*aged)/ }); t.physics.staticBox(16, 0.2, 21.6, 0.4, 0.8, 0.3); t.prop('utility_box_01', -1.2, GROUND, 32.2, Math.PI, { ...out, solid: 'box' });
    for (const [i, [x, z]] of [[-3.3, 21.4], [5.8, 32.3], [33, 21.4]].entries()) t.furniture('poubelle-rue' + i, 'metal_trash_can', 'la poubelle', 7, x, GROUND, z, 0.3, { ...out, only: /^(?!.*rust)/ });
    t.item('sac', 'trashbag', { label: 'le sac-poubelle', mass: 1.5 }, -2.5, GROUND + 0.02, 21.3, 0, out);
    for (const x of [3, 34]) t.prop('water_manhole_cover', x, ROAD + 0.002, 26.6, 0, out);
    // Objets des voisins : à eux, pas à toi...
    t.item('nain', 'garden_gnome', { label: 'le nain de jardin de Monique', mass: 2, owner: 'monique', price: 15 }, -17.6, GROUND + 0.01, 17.6, 0.4, out);
    t.item('pot-karim', 'planter_pot_clay', { label: 'le pot de Karim', mass: 1.2, owner: 'karim', price: 8 }, 23.7, GROUND + 0.01, 12.2, 0, { ...out, scale: 1.3 });
  }

  /** Silhouette de la ville au loin (décor, futurs quartiers). */
  private skyline() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#8d9298'; x.fillRect(0, 0, 256, 256);
    const e = document.createElement('canvas'); e.width = e.height = 256; const y = e.getContext('2d')!; y.fillStyle = '#000'; y.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = '#4c5963'; x.fillRect(i * 32 + 8, j * 32 + 8, 17, 18); if (Math.random() < 0.4) { y.fillStyle = Math.random() < 0.8 ? '#ffca82' : '#cfe0ff'; y.fillRect(i * 32 + 8, j * 32 + 8, 17, 18); } }
    const map = new THREE.CanvasTexture(c), em = new THREE.CanvasTexture(e); for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; }
    const m = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: '#fff', emissiveIntensity: 0, roughness: 0.8 }); m.userData.home = '*ville'; this.windowMats.push(m);
    const geos: THREE.BufferGeometry[] = []; let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 150; i++) {
      const a = rnd() * Math.PI * 2, r = 170 + rnd() * 120, w = 14 + rnd() * 18, h = 8 + rnd() * rnd() * 16, px = 45 + Math.cos(a) * r, pz = 27 + Math.sin(a) * r; if (px < 0 && Math.abs(pz - 25.8) < 14 + w / 2) continue;
      const g = new THREE.BoxGeometry(w, h, w * 0.8), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * Math.round(w / 12), uv.getY(k) * Math.max(1, Math.round(h / 24))); g.translate(px, h / 2 - 0.2, pz); geos.push(g);
    }
    for (const g of geos) { const k = new THREE.Mesh(g, m); this.t.scene.add(k); }
  }

  private greenery() {
    const A = this.t.assets, scene = this.t.scene;
    const place = (name: string, list: [number, number, number, number][], trunk = 0, only?: RegExp) => { // [x, z, échelle, rotation]
      const src = A.prop(name, false, only); src.updateMatrixWorld(true); if (only) { const c = new THREE.Box3().setFromObject(src).getCenter(new THREE.Vector3()); src.position.set(-c.x, 0, -c.z); src.updateMatrixWorld(true); } const M = new THREE.Matrix4();
      src.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh) return; const mat = m.material as THREE.MeshStandardMaterial;
        if (mat.alphaTest > 0) { mat.color.set('#f2ffd2').multiplyScalar(1.5); mat.alphaTest = 0.2; mat.roughness = 1; mat.roughnessMap = mat.metalnessMap = mat.normalMap = null; mat.metalness = 0; mat.envMapIntensity = 0.9; this.sway(mat); }
        // Regroupées par tranches de rue de 18 m : ce qui est hors champ n'est pas dessiné.
        const cells = new Map<string, [number, number, number, number][]>(); for (const e of list) { const k = Math.floor(e[0] / 18) + '_' + Math.floor((e[1] - 7) / 18); cells.set(k, [...(cells.get(k) ?? []), e]); }
        for (const cell of cells.values()) {
        const im = new THREE.InstancedMesh(m.geometry, mat, cell.length); im.castShadow = im.receiveShadow = true;
        cell.forEach(([x, z, s, r], i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(x, GROUND - 0.05, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), new THREE.Vector3(s, s, s)).multiply(m.matrixWorld)));
        im.computeBoundingSphere(); scene.add(im); if (/branch/i.test(mat.name) || (name === 'bush' && !(mat.alphaTest > 0))) this.twigs.push(im);
        }
      });
      if (trunk) list.forEach(([x, z, s]) => this.t.physics.staticBox(x, 1, z, trunk * s, 2.4, trunk * s));
    };
    place('jacaranda', [[-0.8, 45.6, 0.5, 0.4], [-10.6, 14.6, 0.36, 2], [13.6, 44.5, 0.44, 3.6], [17.9, 14, 0.3, 1.1], [-22.6, 37.4, 0.45, 5], [32, 40, 0.4, 2.6], [-5.4, 15.6, 0.24, 0], [13.6, 15.2, 0.26, 2], [-4.6, -8, 0.33, 1], [9, -8.6, 0.29, 4], [10.6, 45.8, 0.33, 1], [-28.5, 21.2, 0.26, 3], [-12, 21.3, 0.25, 5], [20.5, 21.3, 0.26, 2], [38.5, 21.3, 0.28, 1], [-27, 30.3, 0.28, 2], [34, 30.2, 0.25, 0], [57, -4, 0.36, 1], [45.2, -5, 0.34, 3], [-30, -4, 0.38, 2], [24, -6, 0.33, 5], [49, 30.2, 0.25, 4], [61.4, 12, 0.26, 1], [61.4, 60, 0.27, 2], [80, 35.6, 0.31, 1], [87, 35.6, 0.29, 3], [101, 35.6, 0.3, 5], [108, 35.6, 0.31, 2], [80, 47.5, 0.33, 4], [108, 47.5, 0.32, 0], [94, 9.5, 0.4, 2], [90, -7, 0.36, 4], [99, -8, 0.38, 1], [79, -7, 0.32, 0], [110, -6, 0.34, 3], [70.6, 12, 0.25, 2], [117.4, 14, 0.26, 4], [117.4, 44, 0.26, 1], [131.6, 12, 0.33, 2], [131.6, 40, 0.32, 5], [84, -17.6, 0.26, 1], [104, -17.6, 0.27, 3]], 1.2);

        const bushes: [number, number, number, number][] = []; let k = 0; const hedge = (x0: number, x1: number, z: number) => { for (let x = x0; x < x1; x += 0.62) bushes.push([x + Math.sin(k) * 0.12, z + Math.cos(k * 3) * 0.08, 0.95 + Math.sin(k * 5) * 0.16, k++ * 2.4]); };
    hedge(-7, 5.6, 18.2); hedge(8.9, 17, 18.2); hedge(-7, 2.8, 33.3); hedge(6.2, 14, 33.3); hedge(-23, -21, 12); hedge(24, 28, 11.3); hedge(33.6, 37, 11.3); hedge(48.2, 51.4, 11.3); hedge(-19.4, -15.4, 39.7); hedge(35.2, 39.4, 39.7); hedge(49, 51.6, 39.7); hedge(88.6, 99.4, 18.6); hedge(-2.8, 4.2, 10.9); hedge(10.4, 13, 10.9);
    place('bush', bushes.map(([x, z, s, r]) => [x, z, s * 1.35, r]), 0, /_f_LOD0/);
    this.t.physics.staticBox(-0.7, 0.3, 18.4, 12.6, 0.9, 0.5); this.t.physics.staticBox(12.9, 0.3, 18.4, 8.2, 0.9, 0.5); this.t.physics.staticBox(-2.1, 0.3, 33.5, 9.6, 0.9, 0.5); this.t.physics.staticBox(10.1, 0.3, 33.5, 7.8, 0.9, 0.5);
    this.makeGrass();
  }

  /** Fait bouger les feuilles avec le vent. */
  private sway(m: THREE.MeshStandardMaterial, k = 0.035) {
    if (m.userData.sway) return; m.userData.sway = true;
    m.onBeforeCompile = (s) => { s.uniforms.uWind = this.wind; s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', FLAT); s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <project_vertex>', `
      #ifdef USE_INSTANCING
        vec4 wp = instanceMatrix * vec4(transformed,1.); float a = uWind*1.7 + wp.x*.6 + wp.z*.45;
        transformed.xz += vec2(sin(a)+sin(a*2.3)*.4, cos(a*.8)) * ${k.toFixed(3)} * smoothstep(-.1, 2., wp.y);
      #endif
      #include <project_vertex>`); };
  }

  private makeGrass() {
    // Brins d'herbe : 1 petit triangle courbé chacun, répété des dizaines de milliers de fois.
    const geo = new THREE.BufferGeometry(), v: number[] = [], n: number[] = [], c: number[] = [], id: number[] = [];
    for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.015 + i * 0.016, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 0.0045, h = 0.04 + (i % 3) * 0.017, lx = Math.cos(a) * 0.03, lz = Math.sin(a) * 0.03, dx = -Math.sin(a) * w, dz = Math.cos(a) * w, o = v.length / 3; v.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + lx, h, z + lz); for (let j = 0; j < 3; j++) { n.push(0, 1, 0); const k = j < 2 ? 0.6 : 1; c.push(k, k, k); } id.push(o, o + 1, o + 2); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.setIndex(id);
    const mat = new THREE.MeshStandardMaterial({ color: '#7f9a4a', roughness: 0.9, side: THREE.DoubleSide, vertexColors: true, envMapIntensity: 0.8 });
    mat.onBeforeCompile = (s) => { s.uniforms.uWind = this.wind; s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', FLAT); s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; { vec4 w = instanceMatrix * vec4(0.,0.,0.,1.); transformed.x += sin(uWind*2.+w.x*1.3+w.z)*position.y*.22; }`); };
    const zones: [number, number, number, number][] = [[-7.4, 10.9, 6.4, 18], [8.05, 10.9, 17.4, 18], [-7.4, -11.3, 17.4, -7], [-7.4, -7, 3.4, -3.4], [-7.4, -3.4, -3.4, 9.8], [-7, 33.8, 3.4, 40.3], [5.6, 33.8, 15, 40.3], [-8, 42.7, 15, 48]];
    const area = zones.reduce((s, [a, b, c2, d]) => s + (c2 - a) * (d - b), 0), N = 70000, CARRE = 7, carres = new Map<string, { M: THREE.Matrix4; c: THREE.Color }[]>(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color(); let i = 0;
    const cells: number[] = zones.map(([a, b, c2, d]) => Math.round((N * (c2 - a) * (d - b)) / area));
    const order: [number, number][] = []; zones.forEach(([a, b, c2, d], z) => { for (let k = 0; k < cells[z]; k++) order.push([a + Math.random() * (c2 - a), b + Math.random() * (d - b)]); });
    for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    for (const [x, z] of order) { if (i >= N) break; const s = 0.75 + Math.random() * 0.9; const cle = Math.floor(x / CARRE) + ',' + Math.floor(z / CARRE), L = carres.get(cle) ?? []; if (!L.length) carres.set(cle, L); L.push({ M: M.compose(new THREE.Vector3(x, GROUND, z), q.setFromAxisAngle(up, Math.random() * 6.3), new THREE.Vector3(s, s, s)).clone(), c: col.setHSL(0.2 + Math.random() * 0.07, 0.35 + Math.random() * 0.2, 0.6 + Math.random() * 0.22).clone() }); i++; }
    for (const L of carres.values()) { const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((b, k) => { im.setMatrixAt(k, b.M); im.setColorAt(k, b.c); }); im.receiveShadow = true; im.computeBoundingSphere(); im.userData.libre = true; this.t.scene.add(im); const c = im.boundingSphere!.center; this.grass.push({ im, n: L.length, x: c.x, z: c.z }); }
  }

  setQuality(q: string) { this.dense = q === 'haute' ? 1 : q === 'moyenne' ? 0.7 : 0.35; this.portee = q === 'haute' ? 1.45 : 1; }
  /** Qualité haute : herbe et brindilles visibles plus loin. */ private portee = 1;

  update(dt: number, hour: number) {
    this.wind.value += dt; const p = this.g.player.pos; for (const m of this.twigs) m.visible = m.boundingSphere!.center.distanceTo(p) < 48 * this.portee; const cam = this.g.view.camera.position; for (const h of this.grass) { const d = Math.hypot(h.x - cam.x, h.z - cam.z), k = Math.min(1, Math.max(0, (44 * this.portee - d) / (26 * this.portee))); h.im.visible = k > 0.02; h.im.count = Math.floor(h.n * this.dense * k); }
    const evening = hour > 18.7 && hour < 23.2 ? Math.min(1, (hour - 18.7) * 2) : hour > 5.8 && hour < 7.4 ? 0.7 : hour >= 23.2 || hour < 1 ? 0.12 : 0;
    this.windowMats.forEach((m, i) => { const h = m.userData.home as string, someone = this.g.npcs?.isHome(h) ?? false ? 1 : 0; m.emissiveIntensity = evening * (h[0] === '*' ? (h === '*2' || h === '*5' ? 0.03 : 0.75) : someone * (1.1 + (i % 3) * 0.2)); });
  }
}
