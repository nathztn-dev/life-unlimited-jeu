// L'extérieur : ta rue, les maisons voisines, le petit parc, l'immeuble et la végétation.
import * as THREE from 'three';
import { Builder, type Hole } from './builder';
import { Door, type Things } from './things';
import type { Lighting } from '../render/lighting';
import type { Game } from '../game';
import { G } from '../core/physics';

/** Feuilles et herbe : même éclairage des deux côtés (la lumière les traverse). */
const FLAT = '#include <normal_fragment_begin>\n normal = normalize(vNormal);';
export const GROUND = -0.15, ROAD = -0.29;
/** Limites de la V1. La ville s'étendra au-delà. */
export const LIMIT = { x0: -46, x1: 60, z0: -12, z1: 49 };

/** Fenêtres à l'arrière d'une maison ouverte : début, fin, bas, haut (depuis son coin gauche). */
export const BACK: [number, number, number, number][] = [[2.4, 3.8, 0.9, 2.05], [8.95, 9.95, 0.9, 2.05]];
export type Home = { id: string; owner: string; door: THREE.Vector3; path: THREE.Vector3; hinge?: Door; facing: number };

export class Street {
  homes = new Map<string, Home>();
  benches: { pos: THREE.Vector3; face: number }[] = [];
  private wind = { value: 0 };
  private windowMats: THREE.MeshStandardMaterial[] = [];
  private grass?: THREE.InstancedMesh; private grassMax = 0;

  constructor(private g: Game, private t: Things, private light: Lighting) {
    const b = new Builder(g.view.scene, t.assets, t.physics);
    this.ground(b); this.myGarden(b);
    this.neighbour(b, { id: 'martin', owner: 'monique', x: -19.5, w: 12, side: 'N', wall: 'brick', roof: 'grey_roof_tiles', door: '#7a2f2a', open: true });
    this.neighbour(b, { id: 'diallo', owner: 'karim', x: 24.6, w: 12, side: 'N', wall: '#e9c9a0', roof: 'clay_roof_tiles_02', door: '#2f4a66', open: true });
    this.neighbour(b, { id: 'petit', owner: 'jules', x: 38, w: 12, side: 'N', wall: '#dfe3e0', roof: 'grey_roof_tiles', door: '#3f5a48', open: true });
    this.neighbour(b, { id: 'roche', owner: 'claire', x: -14, w: 12, side: 'S', wall: '#f2e6d3', roof: 'clay_roof_tiles_02', door: '#5b4a37', open: true });
    this.neighbour(b, { id: 'moreau', owner: 'henri', x: 23, w: 12, side: 'S', wall: 'brick', roof: 'grey_roof_tiles', door: '#28384a', open: true });
    this.neighbour(b, { id: 'lopez', owner: 'sofia', x: 40.5, w: 12, side: 'S', wall: '#d9b8a0', roof: 'clay_roof_tiles_02', door: '#6d5a2f', open: true });
    this.park(b); this.furniture(b); this.skyline(); b.flush();
    this.greenery();
  }

  private ground(b: Builder) {
    const A = this.t.assets, P = this.t.physics;
    const grass = A.mat('leafy_grass', { size: 3.4, color: '#9dbb6c', rough: 1 }), walk = A.mat('concrete_pavement', { size: 2.4, color: '#e8e4dc' }), road = A.mat('clean_asphalt', { size: 4, color: '#c9c9cc' }), curb = A.mat('brushed_concrete', { size: 1.5, color: '#e6e6e6' });
    const plane = (m: THREE.Material, x: number, y: number, z: number, sx: number, sz: number) => b.box(m, x, y - 0.05, z, sx, 0.1, sz, { shadow: false });
    // Pelouses autour de la maison (pas dessous)
    plane(grass, 6, GROUND, -68.3, 500, 120); plane(grass, -128.3, GROUND, 5.4, 250, 27.4); plane(grass, 134.3, GROUND, 5.4, 242, 27.4); plane(grass, 5, GROUND, 14.7, 16.62, 8.8); plane(grass, 6, GROUND, 92.6, 500, 120);
    for (const z of [20.55, 31.05]) plane(walk, 6, GROUND + 0.001, z, 500, 2.9);
    plane(road, 6, ROAD, 25.8, 500, 7.6);
    for (const z of [22.05, 29.55]) b.box(curb, 6, GROUND - 0.09, z, 500, 0.2, 0.16, { shadow: false });
    // Sol en dalles moyennes : un seul bloc de 500 m rendrait les collisions imprécises (on s'enfonçait dans la route).
    const slab = (y: number, z0: number, z1: number) => { const n = Math.max(1, Math.round((z1 - z0) / 10)), d = (z1 - z0) / n; for (let x = -55; x < 70; x += 10) for (let i = 0; i < n; i++) P.staticBox(x + 5, y - 0.5, z0 + d * (i + 0.5), 10, 1, d); };
    slab(GROUND, -22, 22.1); slab(GROUND, 29.5, 60); slab(ROAD, 21.8, 29.8);
    for (const [d, y] of [[0.55, ROAD + 0.047], [0.28, ROAD + 0.094]]) { slab(y, 22.1, 22.1 + d); slab(y, 29.5 - d, 29.5); } // bordures en pente douce
    const paint = A.plain('#e9e9e4', 0.85); // marquages au sol
    for (let x = -120; x < 140; x += 6) if (Math.abs(x - 7) > 4) b.box(paint, x, ROAD, 25.8, 2.6, 0.008, 0.12, { shadow: false });
    for (let i = 0; i < 7; i++) b.box(paint, 7.2, ROAD, 22.9 + i * 0.97, 3, 0.009, 0.5, { shadow: false });
    // Limites de la V1 : barrières de chantier aux deux bouts de la rue
    const red = A.plain('#c8321f', 0.5), wht = A.plain('#f1f1ec', 0.5);
    for (const x of [LIMIT.x0, LIMIT.x1]) {
      for (const z of [23.6, 25.8, 28]) this.t.prop('concrete_road_barrier', x, ROAD, z, Math.PI / 2, { inside: false });
      for (let i = 0; i < 12; i++) b.box(i % 2 ? red : wht, x, 0.75, 19.6 + i * 1.08, 0.04, 0.22, 1.08); for (const z of [19.3, 22.4, 25.8, 29.2, 32]) b.box(wht, x, 0.35, z, 0.06, 1.1, 0.06);
      P.staticBox(x, 3, 20, 0.4, 8, 90, 0, G.PLAYER_WALL);
      this.t.add({ id: 'limite' + x, pos: new THREE.Vector3(x, 0.8, 25.8), reach: 5, sight: false, label: () => 'Regarder le panneau', use: () => this.g.hud.toast('Travaux : la suite de la ville arrive dans une prochaine version.') });
    }
    P.staticBox(7, 3, LIMIT.z0 - 0.2, 110, 8, 0.4, 0, G.PLAYER_WALL); P.staticBox(7, 3, LIMIT.z1 + 0.2, 110, 8, 0.4, 0, G.PLAYER_WALL);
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
    t.add({ id: 'courrier', pos: new THREE.Vector3(8.25, 0.65, 19.25), label: () => 'Regarder le courrier', use: () => this.g.hud.toast(['Une pub pour des pizzas.', 'Rien aujourd’hui.', 'Une carte postale : « Profite bien de ta nouvelle maison ! »'][this.g.clock.day % 3]) });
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

  private neighbour(b: Builder, o: { id: string; owner: string; x: number; w: number; side: 'N' | 'S'; wall: string; roof: string; door: string; open?: boolean }) {
    const A = this.t.assets, P = this.t.physics, N = o.side === 'N', d = 9, front = N ? 10.5 : 40.5, dir = N ? 1 : -1, z0 = N ? front - d : front, z1 = N ? front : front + d;
    const wall = o.wall === 'brick' ? A.mat('brick_wall_006', { size: 2.4, color: '#e9ddd6' }) : A.mat('painted_plaster_wall', { size: 3, color: o.wall, normal: 0.8 });
    const x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, H = 5.3, trim = A.plain('#ecebe5', 0.5), base = GROUND - 0.02, dx = o.x - 0.5, stone = A.mat('brushed_concrete', { size: 1.6, color: '#f0ece6' });
    const lit = new THREE.MeshStandardMaterial({ color: '#1b2126', roughness: 0.06, metalness: 0, emissive: '#ffc47a', emissiveIntensity: 0, envMapIntensity: 1.6 }); lit.userData.home = o.id; this.windowMats.push(lit);
    const turn = (a: number, c: number) => (N ? { a: x0 + a, b: x0 + c } : { a: x1 - c, b: x1 - a }), order = (l: Hole[]) => l.sort((p, r) => p.a - r.a);
    const wins: Hole[] = [...order([{ ...turn(1.1, 3.0), y0: 0.75, y1: 2.05 }, { ...turn(8.8, 10.9), y0: 0.75, y1: 2.05 }]), { a: x0 + 1.3, b: x0 + 2.8, y0: 3.4, y1: 4.6 }, { a: o.x - 0.7, b: o.x + 0.7, y0: 3.4, y1: 4.6 }, { a: x1 - 2.9, b: x1 - 1.4, y0: 3.4, y1: 4.6 }];
    const rear = N ? z0 + 0.13 : z1 - 0.13;
    // Façade avec retraits réels pour les fenêtres et la porte
    const low = [...wins.slice(0, 2), { a: dx, b: dx + 1, y0: base, y1: 2.1 }], t = 0.26, fz = front - dir * t / 2;
    b.wall('x', x0, x1, base, 2.7, low, [{ mat: wall, at: fz, t }]); b.wall('x', x0, x1, 2.7, H, wins.slice(2), [{ mat: wall, at: fz, t }]);
    b.box(wall, x0 + t / 2, (base + H) / 2, (z0 + z1) / 2, t, H - base, d - 0.01); b.box(wall, x1 - t / 2, (base + H) / 2, (z0 + z1) / 2, t, H - base, d - 0.01);
    if (o.open) { b.wall('x', x0, x1, base, 2.7, order(BACK.map((w) => ({ ...turn(w[0], w[1]), y0: w[2], y1: w[3] }))), [{ mat: wall, at: rear, t }]); b.box(wall, o.x, (2.7 + H) / 2, rear, o.w, H - 2.7, t); }
    else b.box(wall, o.x, (base + H) / 2, (N ? z0 : z1) + dir * t / 2, o.w, H - base, t);
    b.box(stone, o.x, GROUND + 0.16, front + dir * 0.02, o.w + 0.08, 0.36, 0.06); // soubassement
    if (o.open) { // on peut entrer : murs fins, et seul l'étage est plein
      P.staticBox(o.x, 2.6 + (H + 0.3 - 2.6) / 2, (z0 + z1) / 2, o.w, H + 0.3 - 2.6, d); for (const x of [x0 + t / 2, x1 - t / 2]) P.staticBox(x, 1.2, (z0 + z1) / 2, t, 2.9, d); P.staticBox(o.x, 1.2, rear, o.w, 2.9, t);
      P.staticBox((x0 + dx) / 2, 1.2, fz, dx - x0, 2.9, t); P.staticBox((dx + 1 + x1) / 2, 1.2, fz, x1 - dx - 1, 2.9, t); P.staticBox(dx + 0.5, 2.38, fz, 1, 0.5, t);
    } else {
      P.staticBox(o.x, H / 2, (z0 + z1) / 2 - dir * 0.75, o.w, H + 0.6, d - 1.5); P.staticBox((x0 + dx) / 2, H / 2, front - dir * 0.75, dx - x0, H + 0.6, 1.5); P.staticBox((dx + 1 + x1) / 2, H / 2, front - dir * 0.75, x1 - dx - 1, H + 0.6, 1.5);
    }
    for (const w of o.open ? wins.slice(2) : wins) {
      const cx = (w.a + w.b) / 2, cy = (w.y0 + w.y1) / 2, ww = w.b - w.a, h = w.y1 - w.y0, zz = front - dir * 0.16;
      b.box(lit, cx, cy, zz - dir * 0.02, ww, h, 0.02, { shadow: false }); for (const [px, py, sx, sy] of [[cx, w.y0 + 0.03, ww, 0.06], [cx, w.y1 - 0.03, ww, 0.06], [w.a + 0.03, cy, 0.06, h], [w.b - 0.03, cy, 0.06, h], [cx, cy, 0.07, h], [cx, cy + h * 0.18, ww, 0.035]]) b.box(trim, px, py, zz, sx, sy, 0.05);
      b.box(stone, cx, w.y0 - 0.03, front + dir * 0.04, ww + 0.14, 0.06, 0.2); const sh = A.plain(o.door, 0.6); for (const s of [w.a - 0.25, w.b + 0.25]) b.box(sh, s, cy, front + dir * 0.02, 0.44, h + 0.06, 0.035);
    }
    // Entrée : porte qui s'ouvre vraiment quand l'habitant sort (l'intérieur viendra dans une prochaine version)
    const dark = A.plain('#4a4038', 0.95), hz = front - dir * 0.95; if (!o.open) { b.box(dark, dx + 0.5, 1.05, front - dir * 1.55, 1.2, 2.3, 0.05); b.box(dark, dx - 0.03, 1.05, hz, 0.05, 2.3, 1.25); b.box(dark, dx + 1.03, 1.05, hz, 0.05, 2.3, 1.25); b.box(dark, dx + 0.5, 2.14, hz, 1.1, 0.05, 1.25); b.box(stone, dx + 0.5, GROUND + 0.03, hz, 1.1, 0.08, 1.4); }
    const leaf = new THREE.Group(), dm = new THREE.Mesh(new THREE.BoxGeometry(0.97, 2.14, 0.05), A.plain(o.door, 0.4)); dm.position.set(0.485, 1.07, 0); leaf.add(dm);
    for (const y of [0.55, 1.5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.7, 0.07), A.plain(o.door, 0.4)); p.position.set(0.485, y, 0); leaf.add(p); }
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), A.plain('#c9b27a', 0.25, 1)); kn.position.set(0.88, 1.02, 0.06); const kn2 = kn.clone(); kn2.position.z = -0.06; leaf.add(kn, kn2); leaf.traverse((c) => { c.castShadow = c.receiveShadow = true; });
    const door = this.t.door(new Door('voisin-' + o.id, P, this.t.sound, new THREE.Vector3(N ? dx + 0.015 : dx + 0.985, o.open ? -0.05 : GROUND + 0.075, front - dir * 0.16), N ? 0 : Math.PI, new THREE.Vector3(0.97, 2.14, 0.05), leaf, 1.5, 1)); door.locked = true;
    b.box(stone, dx + 0.5, GROUND + 0.03, front + dir * 0.4, 1.7, 0.09, 0.8, { solid: true }); if (!o.open) P.staticBox(dx + 0.5, 1, front - dir * 0.25, 1, 2.4, 0.1, 0, G.PLAYER_WALL);
    this.t.add({ id: 'toquer-' + o.id, pos: new THREE.Vector3(dx + 0.5, 1.1, front), reach: 2, label: () => (door.open || (o.open && this.g.homes?.of(o.id).welcome) ? null : 'Toquer à la porte'), use: () => this.g.knock(o.id) });
    b.gable(A.mat(o.roof, { size: 3, normal: 1.4 }), wall, x0, x1, z0, z1, H, 2.6, 0.5); b.box(A.mat('brick_wall_006', { size: 2 }), o.x + 2.5, 7.6, (z0 + z1) / 2 + 1, 0.7, 2, 0.6);
    // Allée, muret, gouttière
    const swz = N ? 19.1 : 32.5; b.box(A.mat('concrete_pavers_02', { size: 2, color: '#e8dfd6' }), dx + 0.5, GROUND - 0.035, (front + swz) / 2, 1.3, 0.1, Math.abs(front - swz), { shadow: false });
    const lw = o.wall === 'brick' ? wall : stone; for (const [a, c] of [[x0 - 1, dx - 0.4], [dx + 1.4, x1 + 1]]) { b.box(lw, (a + c) / 2, GROUND + 0.3, N ? 18.95 : 32.65, c - a, 0.6, 0.2, { solid: true }); }
    for (const x of [x0 + 0.1, x1 - 0.1]) b.box(trim, x, H / 2, front + dir * 0.05, 0.08, H, 0.08);
    const home: Home = { id: o.id, owner: o.owner, door: new THREE.Vector3(dx + 0.5, 0, front - dir * 0.8), path: new THREE.Vector3(dx + 0.5, 0, N ? 20.5 : 31), hinge: door, facing: N ? 0 : Math.PI };
    this.homes.set(o.id, home);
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

  private bench(b: Builder, x: number, z: number, r: number) {
    const A = this.t.assets, wood = A.mat('wood_cabinet_worn_long', { size: 1, color: '#f0d3b0' }), iron = A.plain('#1f2624', 0.5, 0.7), c = Math.cos(r), s = Math.sin(r);
    const at = (lx: number, y: number, lz: number, sx: number, sy: number, sz: number, m: THREE.Material) => b.box(m, x + lx * c + lz * s, GROUND + y, z - lx * s + lz * c, sx, sy, sz, { rotY: r });
    for (let i = 0; i < 4; i++) at(0, 0.45, -0.16 + i * 0.115, 1.7, 0.035, 0.1, wood); for (let i = 0; i < 3; i++) at(0, 0.6 + i * 0.12, -0.24 - i * 0.025, 1.7, 0.1, 0.03, wood);
    for (const lx of [-0.7, 0.7]) { at(lx, 0.22, 0.17, 0.05, 0.44, 0.05, iron); at(lx, 0.43, -0.27, 0.05, 0.86, 0.05, iron); at(lx, 0.42, -0.04, 0.05, 0.05, 0.46, iron); at(lx, 0.65, 0, 0.05, 0.03, 0.42, iron); at(lx, 0.55, 0.18, 0.04, 0.22, 0.04, iron); }
    this.t.physics.staticBox(x, GROUND + 0.23, z, 1.7, 0.46, 0.46, r); this.t.physics.staticBox(x - 0.28 * s, GROUND + 0.6, z - 0.28 * c, 1.7, 0.6, 0.06, r);
    const idx = this.benches.length; this.benches.push({ pos: new THREE.Vector3(x, GROUND + 0.47, z), face: r });
    const seat = new THREE.Vector3(x - 0.42 * c, GROUND + 0.47, z + 0.42 * s); // place de gauche : l'autre est pour les habitants
    this.t.add({ id: 'banc' + idx, pos: seat.clone().setY(0.45), reach: 1.8, sight: false, label: () => (this.g.player.free ? "S'asseoir sur le banc" : null), use: () => this.g.player.sit(seat, r, 'banc' + idx) });
  }

  private furniture(b: Builder) {
    const t = this.t, A = t.assets, out = { inside: false } as const, glow = A.plain('#fff3dd', 0.4, 0, false, { emissive: '#ffbd70', emissiveIntensity: 0, transparent: true, opacity: 0.92 });
    const lamps: [number, number][] = [[-36, 21.7], [-20, 29.95], [-4, 21.7], [13, 29.95], [28, 21.7], [45, 29.95], [4.5, 44]];
    for (const [i, [x, z]] of lamps.entries()) {
      t.prop('street_lamp_01', x, GROUND, z, 0, out); t.physics.staticBox(x, 1.5, z, 0.2, 3.4, 0.2);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), glow); m.scale.y = 1.4; m.position.set(x, GROUND + 3.42, z); t.scene.add(m);
      this.light.lamps.push({ id: 'rue' + i, pos: new THREE.Vector3(x, 3.1, z), color: '#ffb469', power: 26, on: false, auto: 'night', glow: [glow], kind: 'street' });
    }
    t.prop('covered_car', 26.5, ROAD, 28.2, Math.PI / 2, { ...out, solid: 'box' }); t.prop('covered_car', -9, ROAD, 23.4, -Math.PI / 2, { ...out, solid: 'box' });
    t.prop('fire_hydrant', 16, GROUND, 21.6, 0, { ...out, only: /^(?!.*aged)/ }); t.physics.staticBox(16, 0.2, 21.6, 0.4, 0.8, 0.3); t.prop('utility_box_01', -1.2, GROUND, 32.2, Math.PI, { ...out, solid: 'box' });
    for (const [i, [x, z]] of [[-3.3, 21.4], [5.8, 32.3], [33, 21.4]].entries()) t.furniture('poubelle-rue' + i, 'metal_trash_can', 'la poubelle', 7, x, GROUND, z, 0.3, { ...out, only: /^(?!.*rust)/ });
    t.item('sac', 'trashbag', { label: 'le sac-poubelle', mass: 1.5 }, -2.5, GROUND + 0.02, 21.3, 0, out);
    for (const x of [3, 34]) t.prop('water_manhole_cover', x, ROAD + 0.002, 26.6, 0, out);
    // Objets des voisins : à eux, pas à toi...
    t.item('nain', 'garden_gnome', { label: 'le nain de jardin de Monique', mass: 2, owner: 'monique', price: 15 }, -17.6, GROUND + 0.01, 17.6, 0.4, out);
    t.item('pot-karim', 'planter_pot_clay', { label: 'le pot de Karim', mass: 1.2, owner: 'karim', price: 8 }, 22.4, GROUND + 0.01, 12.2, 0, { ...out, scale: 1.3 });
    // Immeuble au fond
    this.block(b, -34, 43, 16, 12, 5, '#d8c7b0'); this.block(b, 56, 42, 14, 12, 4, '#c9b7a8'); this.block(b, -38, 6, 14, 11, 4, '#cdd0cc');
  }

  private block(b: Builder, x: number, z: number, w: number, d: number, floors: number, color: string) {
    const A = this.t.assets, wall = A.mat('painted_plaster_wall', { size: 3, color, normal: 0.8 }), brick = A.mat('large_red_bricks', { size: 1.6, color: '#d8c4bb' }), H = floors * 2.9 + 1, dir = z > 26 ? -1 : 1, front = z + (dir * d) / 2, trim = A.plain('#ecebe5', 0.5);
    b.box(brick, x, 1.4, z, w, 3.1, d, { solid: true }); b.box(wall, x, 2.95 + (H - 3) / 2, z, w - 0.06, H - 3, d - 0.06, { solid: true }); b.box(trim, x, 2.95, z, w + 0.12, 0.14, d + 0.12); b.box(trim, x, H, z, w + 0.3, 0.22, d + 0.3);
    const n = Math.floor(w / 2.6);
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
      const lit = this.windowMats[(f * 7 + i * 3) % Math.max(1, this.windowMats.length)], wx = x - w / 2 + (w / n) * (i + 0.5), y = f * 2.9 + 1.55, zz = front + dir * 0.02;
      if (f === 0 && i === Math.floor(n / 2)) { b.box(A.plain('#2b3a44', 0.4), wx, 1.0, zz, 1.3, 2.3, 0.06); continue; }
      b.box(lit, wx, y, zz, 1.25, 1.45, 0.03, { shadow: false }); for (const s of [-1, 1]) b.box(trim, wx + s * 0.64, y, zz + dir * 0.02, 0.06, 1.55, 0.09); for (const s of [-1, 1]) b.box(trim, wx, y + s * 0.75, zz + dir * 0.02, 1.34, 0.07, 0.12); b.box(trim, wx, y, zz + dir * 0.02, 0.05, 1.45, 0.05);
      if (f > 0 && i % 2) { b.box(trim, wx, y - 0.85, front + dir * 0.45, 1.9, 0.1, 0.9); for (let k = 0; k <= 9; k++) b.box(A.plain('#23272b', 0.5, 0.6), wx - 0.92 + k * 0.204, y - 0.38, front + dir * 0.87, 0.02, 0.86, 0.02); b.box(A.plain('#23272b', 0.5, 0.6), wx, y + 0.06, front + dir * 0.87, 1.9, 0.04, 0.05); }
    }
  }

  /** Silhouette de la ville au loin (décor, futurs quartiers). */
  private skyline() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#8d9298'; x.fillRect(0, 0, 256, 256);
    const e = document.createElement('canvas'); e.width = e.height = 256; const y = e.getContext('2d')!; y.fillStyle = '#000'; y.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = '#4c5963'; x.fillRect(i * 32 + 8, j * 32 + 8, 17, 18); if (Math.random() < 0.4) { y.fillStyle = Math.random() < 0.8 ? '#ffca82' : '#cfe0ff'; y.fillRect(i * 32 + 8, j * 32 + 8, 17, 18); } }
    const map = new THREE.CanvasTexture(c), em = new THREE.CanvasTexture(e); for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; }
    const m = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: '#fff', emissiveIntensity: 0, roughness: 0.8 }); m.userData.home = '*'; this.windowMats.push(m);
    const geos: THREE.BufferGeometry[] = []; let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2, r = 105 + rnd() * 130, w = 12 + rnd() * 14, h = 10 + rnd() * rnd() * 52, px = 7 + Math.cos(a) * r, pz = 25 + Math.sin(a) * r; if (Math.abs(pz - 25.8) < 14 + w / 2) continue;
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
        const cells = new Map<string, [number, number, number, number][]>(); for (const e of list) { const k = Math.floor(e[0] / 18) + '_' + (e[1] > 25 ? 1 : 0); cells.set(k, [...(cells.get(k) ?? []), e]); }
        for (const cell of cells.values()) {
        const im = new THREE.InstancedMesh(m.geometry, mat, cell.length); im.castShadow = im.receiveShadow = true;
        cell.forEach(([x, z, s, r], i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(x, GROUND - 0.05, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), new THREE.Vector3(s, s, s)).multiply(m.matrixWorld)));
        im.computeBoundingSphere(); scene.add(im);
        }
      });
      if (trunk) list.forEach(([x, z, s]) => this.t.physics.staticBox(x, 1, z, trunk * s, 2.4, trunk * s));
    };
    place('jacaranda', [[-0.8, 45.6, 0.5, 0.4], [-10.6, 14.6, 0.36, 2], [13.6, 44.5, 0.44, 3.6], [17.9, 14, 0.3, 1.1], [-26.6, 37, 0.45, 5], [32, 40, 0.4, 2.6], [-5.4, 15.6, 0.24, 0], [13.6, 15.2, 0.26, 2], [-4.6, -8, 0.33, 1], [9, -8.6, 0.29, 4], [10.6, 45.8, 0.33, 1], [-28.5, 21.2, 0.26, 3], [-12, 21.3, 0.25, 5], [20.5, 21.3, 0.26, 2], [38.5, 21.3, 0.28, 1], [-27, 30.3, 0.28, 2], [34, 30.2, 0.25, 0]], 1.2);
        const bushes: [number, number, number, number][] = []; let k = 0; const hedge = (x0: number, x1: number, z: number) => { for (let x = x0; x < x1; x += 0.62) bushes.push([x + Math.sin(k) * 0.12, z + Math.cos(k * 3) * 0.08, 0.95 + Math.sin(k * 5) * 0.16, k++ * 2.4]); };
    hedge(-7, 5.6, 18.2); hedge(8.9, 17, 18.2); hedge(-7, 2.8, 33.3); hedge(6.2, 14, 33.3); hedge(-23, -21, 12); hedge(27, 29.6, 12); hedge(-2.8, 4.2, 10.9); hedge(10.4, 13, 10.9);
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
    const area = zones.reduce((s, [a, b, c2, d]) => s + (c2 - a) * (d - b), 0), N = 70000, im = new THREE.InstancedMesh(geo, mat, N), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color(); let i = 0;
    const cells: number[] = zones.map(([a, b, c2, d]) => Math.round((N * (c2 - a) * (d - b)) / area));
    const order: [number, number][] = []; zones.forEach(([a, b, c2, d], z) => { for (let k = 0; k < cells[z]; k++) order.push([a + Math.random() * (c2 - a), b + Math.random() * (d - b)]); });
    for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    for (const [x, z] of order) { if (i >= N) break; const s = 0.75 + Math.random() * 0.9; im.setMatrixAt(i, M.compose(new THREE.Vector3(x, GROUND, z), q.setFromAxisAngle(up, Math.random() * 6.3), new THREE.Vector3(s, s, s))); im.setColorAt(i, col.setHSL(0.2 + Math.random() * 0.07, 0.35 + Math.random() * 0.2, 0.6 + Math.random() * 0.22)); i++; }
    im.count = this.grassMax = i; im.receiveShadow = true; im.frustumCulled = false; this.t.scene.add(im); this.grass = im;
  }

  setQuality(q: string) { if (this.grass) this.grass.count = Math.floor(this.grassMax * (q === 'haute' ? 1 : q === 'moyenne' ? 0.6 : 0.2)); }

  update(dt: number, hour: number) {
    this.wind.value += dt;
    const evening = hour > 18.7 && hour < 23.2 ? Math.min(1, (hour - 18.7) * 2) : hour > 5.8 && hour < 7.4 ? 0.7 : hour >= 23.2 || hour < 1 ? 0.12 : 0;
    this.windowMats.forEach((m, i) => { const h = m.userData.home as string, someone = h === '*' ? 0.7 : this.g.npcs?.isHome(h) ?? false ? 1 : 0; m.emissiveIntensity = evening * (h === '*' ? 0.7 : someone * (1.1 + (i % 3) * 0.2)); });
  }
}
