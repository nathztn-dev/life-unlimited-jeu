// Ta maison : 8 pièces, toutes meublées et explorables.
import * as THREE from 'three';
import { Builder, type Hole } from './builder';
import { Door, shapes, type Item, type Things } from './things';
import type { Box } from '../core/physics';
import type { Lighting, Lamp } from '../render/lighting';
import type { Game } from '../game';
import { Bath } from './bath';
import { Steam } from '../render/steam';
import { ShadowPlay } from '../render/shadowplay';
import { Wash } from '../entities/wash';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

export type Room = { name: string; x0: number; x1: number; z0: number; z1: number; floor: 'wood' | 'tile'; /** hauteur du sol (étages) */ y?: number };
export const ROOMS: Room[] = [
  { name: 'Ta chambre', x0: -3, x1: 2.6, z0: -3, z1: 2.4, floor: 'wood' }, { name: 'Bureau', x0: 2.6, x1: 7.2, z0: -3, z1: 2.4, floor: 'wood' },
  { name: 'Toilettes', x0: 7.2, x1: 9, z0: -3, z1: 2.4, floor: 'tile' }, { name: 'Salle de bain', x0: 9, x1: 13, z0: -3, z1: 2.4, floor: 'tile' },
  { name: 'Couloir', x0: -3, x1: 13, z0: 2.4, z1: 4.4, floor: 'wood' }, { name: 'Salon', x0: -3, x1: 4.9, z0: 4.4, z1: 10, floor: 'wood' },
  { name: 'Entrée', x0: 4.9, x1: 7.8, z0: 4.4, z1: 10, floor: 'tile' }, { name: 'Cuisine', x0: 7.8, x1: 13, z0: 4.4, z1: 10, floor: 'tile' },
];
type Curtain = { k: number; to: number; sides: { m: THREE.Mesh; pos: THREE.Vector3; axis: 'x' | 'z'; from: number; to: number; wide: number }[] };
/** Pièces des maisons voisines où l'on peut entrer. */
export const GUEST_ROOMS: Room[] = [];
export const inRoom = (r: Room, x: number, z: number, y = 0) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && y > (r.y ?? 0) - 0.5 && y < (r.y ?? 0) + 2.45;
export const roomAt = (x: number, z: number, y = 0) => ROOMS.find((r) => inRoom(r, x, z, y)) ?? GUEST_ROOMS.find((r) => inRoom(r, x, z, y)) ?? null;
const H = 2.6;

export class House {
  shower = { on: false, t: 0, k: 0, drops: null as unknown as THREE.Points, fog: null as unknown as THREE.MeshStandardMaterial, curtain: null as unknown as THREE.Mesh, steam: null as unknown as Steam, shade: null as unknown as ShadowPlay };
  bath!: Bath;
  get washing() { return this.shower.on && this.shower.t > 0.6; }
  tv = { on: false, canvas: document.createElement('canvas'), tex: null as unknown as THREE.CanvasTexture, mat: null as unknown as THREE.MeshStandardMaterial, t: 0 };
  music = { on: false, pos: new THREE.Vector3() };
  mirror!: Reflector; mirrorPlain!: THREE.Mesh;
  private clockHands: { h: THREE.Object3D; m: THREE.Object3D; s?: THREE.Object3D }[] = [];
  private stove!: THREE.MeshStandardMaterial;
  private stoveOn = false;

  constructor(private g: Game, private t: Things, private light: Lighting) {
    this.into = t.scene; const b = new Builder(g.view.scene, t.assets, t.physics), before = new Set(t.scene.children);
    this.shell(b); this.kitchen(b); this.bathroom(b); this.bedroom(b); this.living(b); this.office(b); this.entrance(b);
    this.org();
    // Tout ce qui est petit et loin des fenêtres va dans un groupe, caché quand on est loin de la maison
    const box = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3(); for (const o of [...t.scene.children]) { if (before.has(o)) continue; o.updateMatrixWorld(true); box.setFromObject(o).getCenter(c); box.getSize(s); if (Math.max(s.x, s.y, s.z) < 4 && c.x > -2.5 && c.x < 12.5 && c.z > -2.5 && c.z < 9.5) this.deco.add(o); }
    g.view.scene.add(this.deco); b.flush();
  }
  readonly deco = new THREE.Group();
  /** Cache l'intérieur quand le joueur est loin. */
  detail(p: THREE.Vector3) { const d = Math.hypot(p.x - 5, p.z - 3.5); this.deco.visible = d < (this.deco.visible ? 31 : 29); }
  /** Déplace le repère : tout ce qui est placé ensuite est décalé de (x, z). Sert à bouger un coin meublé d'un bloc. */
  org(x = 0, z = 0, r = 0, y = 0) { this.t.physics.o = { x, z, r, y }; }
  at(x: number, y: number, z: number) { const P = this.t.physics, [wx, wz] = P.pt(x, z); return new THREE.Vector3(wx, y + P.o.y, wz); }
  /** Meuble fabriqué ici (pas un modèle importé), que l'on peut soulever comme les autres. */
  kit(id: string, label: string, mass: number, x: number, y: number, z: number, rot: number, make: (b: Builder) => void, boxes?: Box[], o: { fragile?: boolean; onBreak?: () => void } = {}) {
    const g = new THREE.Group(), was = this.t.physics.o, k = new Builder(g, this.t.assets, this.t.physics); this.org(); this.into = g; make(k); k.flush(); this.into = this.t.scene; this.t.physics.o = was;
    if (boxes) shapes.set(id, boxes);
    return this.t.furniture(id, '', label, mass, x, y, z, rot, { obj: g, ...o });
  }
  into!: THREE.Object3D;
  bed!: { item: Item; head: THREE.Vector3; exit: THREE.Vector3; front: THREE.Vector3 };

  // ---------- Murs, sols, fenêtres, portes ----------
  private shell(b: Builder) {
    const A = this.t.assets, paint = (c: string) => A.mat('painted_plaster_wall', { size: 2.2, flat: true, color: c, inside: true, normal: 0.35, rough: 0.95 });
    const oak = A.mat('laminate_floor_02', { size: 2, inside: true, rough: 0.75, color: '#f3dfc8' }), par = A.mat('herringbone_parquet', { size: 1.7, inside: true, rough: 0.7 });
    const tile = A.mat('floor_tiles_08', { size: 2.2, inside: true, rough: 0.55 }), bathT = A.mat('concrete_tiles_02', { size: 1.8, inside: true, rough: 0.6, color: '#dfe6ea' });
    const floors = [par, par, bathT, bathT, oak, oak, tile, tile];
    ROOMS.forEach((r, i) => b.box(floors[i], (r.x0 + r.x1) / 2, -0.05, (r.z0 + r.z1) / 2, r.x1 - r.x0, 0.1, r.z1 - r.z0, { shadow: false }));
    b.physics.staticBox(5, -0.25, 3.5, 16.6, 0.5, 13.6);
    const conc = A.mat('brushed_concrete', { size: 2 });
    b.box(conc, 5, -0.27, 3.5, 16.62, 0.34, 13.62);
    b.box(paint('#f6f4ef'), 5, H + 0.05, 3.5, 16.5, 0.1, 13.5, { solid: true });

    const white = '#f1ede4', C = { ch: paint('#c9d3d6'), bu: paint('#cfc6b4'), wc: paint('#d9d4c8'), co: paint(white), sa: paint('#e8e0d0'), en: paint(white), cu: paint('#e9e4d6') };
    const sdb = A.mat('long_white_tiles', { size: 1.6, inside: true, rough: 0.5 });
    const render = A.mat('painted_plaster_wall', { size: 3, color: '#fff3dd', normal: 0.8 });
    const ext = (at: number, dir: number, inner: THREE.Material) => [{ mat: inner, at: at + dir * 0.04, t: 0.08 }, { mat: render as THREE.Material, at: at + dir * 0.18, t: 0.2 }];
    const base = -0.02, top = H + 0.02;
    const seg = (axis: 'x' | 'z', at: number, dir: number, parts: [number, number, THREE.Material, Hole[]][]) => {
      for (const [a, c, m, holes] of parts) b.wall(axis, a, c, base, top, holes, [ext(at, dir, m)[0]]);
      const all = parts.flatMap((p) => p[3]), from = parts[0][0], to = parts[parts.length - 1][1], e = axis === 'x' ? 0.28 : 0.08;
      b.wall(axis, from - e, to + e, -0.3, top + 0.2, all, [ext(at, dir, C.ch)[1]], at + dir * 0.14, 0.28);
    };
    const win = (a: number, c: number, y0 = 0.9, y1 = 2.15): Hole => ({ a, b: c, y0, y1 });
    const dr = (a: number, w = 0.9): Hole => ({ a, b: a + w, y0: -0.3, y1: 2.08 });
    // Façades : nord (jardin), sud (rue), ouest, est
    seg('x', -3, -1, [[-3, 2.6, C.ch, []], [2.6, 7.2, C.bu, [win(3.8, 6)]], [7.2, 9, C.wc, [win(7.85, 8.35, 1.5, 2.1)]], [9, 13, sdb, [win(10.2, 11.3, 1.45, 2.15)]]]);
    seg('x', 10, 1, [[-3, 4.9, C.sa, [win(-1.2, 2.8, 0.45, 2.2)]], [4.9, 7.8, C.en, [dr(6.55, 1.05)]], [7.8, 13, C.cu, [win(9.7, 11.9, 1.12, 2.15)]]]);
    seg('z', -3, -1, [[-3, 2.4, C.ch, [win(-2, -0.4)]], [2.4, 4.4, C.co, [win(2.95, 3.85)]], [4.4, 10, C.sa, []]]);
    seg('z', 13, 1, [[-3, 2.4, sdb, []], [2.4, 4.4, C.co, [win(2.95, 3.85)]], [4.4, 10, C.cu, [dr(5.1, 1.05)]]]);
    // Cloisons
    const part = (axis: 'x' | 'z', at: number, a: number, c: number, neg: THREE.Material, pos: THREE.Material, holes: Hole[] = []) =>
      b.wall(axis, a, c, 0, H, holes, [{ mat: neg, at: at - 0.03, t: 0.06 }, { mat: pos, at: at + 0.03, t: 0.06 }], at, 0.12);
    const id = (a: number, w = 1.1): Hole => ({ a, b: a + w, y0: 0, y1: 2.08 });
    part('x', 2.4, -3, 2.6, C.ch, C.co, [id(1.2)]); part('x', 2.4, 2.6, 7.2, C.bu, C.co, [id(4.4)]); part('x', 2.4, 7.2, 9, C.wc, C.co, [id(7.6)]); part('x', 2.4, 9, 13, sdb, C.co, [id(9.5)]);
    part('x', 4.4, -3, 4.9, C.co, C.sa, [id(1.6)]); part('x', 4.4, 4.9, 7.8, C.co, C.en, [{ a: 5.5, b: 7.2, y0: 0, y1: 2.25 }]); part('x', 4.4, 7.8, 13, C.co, C.cu);
    part('z', 2.6, -3, 2.4, C.ch, C.bu); part('z', 7.2, -3, 2.4, C.bu, C.wc); part('z', 9, -3, 2.4, C.wc, sdb);
    part('z', 4.9, 4.4, 10, C.sa, C.en, [{ a: 5.6, b: 7.8, y0: 0, y1: 2.25 }]); part('z', 7.8, 4.4, 10, C.en, C.cu, [id(5.2)]);

    // Plinthes
    const skirt = A.plain('#f4f2ec', 0.5, 0, true);
    const sk = (axis: 'x' | 'z', at: number, ...runs: [number, number][]) => { for (const [a, c] of runs) axis === 'x' ? b.box(skirt, (a + c) / 2, 0.045, at, c - a, 0.09, 0.015, { shadow: false }) : b.box(skirt, at, 0.045, (a + c) / 2, 0.015, 0.09, c - a, { shadow: false }); };
    sk('x', -2.992, [-3, 7.14]); sk('z', -2.992, [-3, 10]); sk('z', 2.532, [-3, 2.34]); sk('z', 2.668, [-3, 2.34]); sk('z', 7.132, [-3, 2.34]); sk('x', 2.332, [-3, 1.2], [2.3, 4.4], [5.5, 7.14]);
    sk('x', 2.468, [-3, 1.2], [2.3, 4.4], [5.5, 7.6], [8.7, 9.5], [10.6, 13]); sk('x', 4.332, [-3, 1.6], [2.7, 5.5], [7.2, 13]); sk('x', 4.468, [-3, 1.6], [2.7, 4.9]); sk('x', 9.992, [-3, 4.9]); sk('z', 4.832, [4.46, 5.6], [7.8, 10]);

    // Toit
    b.gable(A.mat('clay_roof_tiles_02', { size: 3, normal: 1.4 }), render, -3.28, 13.28, -3.28, 10.28, H + 0.2, 3.1, 0.55);
    b.box(A.mat('brick_wall_006', { size: 2 }), 9.6, 5.5, 2, 0.7, 2.4, 0.55);

    // Fenêtres
    this.window(b, 'x', -3, -1, 3.8, 6, 0.9, 2.15); this.window(b, 'x', -3, -1, 7.85, 8.35, 1.5, 2.1, false); this.window(b, 'x', -3, -1, 10.2, 11.3, 1.45, 2.15, false);
    this.window(b, 'x', 10, 1, -1.2, 2.8, 0.45, 2.2, true, 3); this.window(b, 'x', 10, 1, 9.7, 11.9, 1.12, 2.15, false);
    this.window(b, 'z', -3, -1, -2, -0.4, 0.9, 2.15); this.window(b, 'z', -3, -1, 2.95, 3.85, 0.9, 2.15, false); this.window(b, 'z', 13, 1, 2.95, 3.85, 0.9, 2.15, false);

    // Portes
    const doors: [string, 'x' | 'z', number, number, number, string][] = [
      ['chambre', 'x', 2.4, 1.2, 1.1, 'porte'], ['bureau', 'x', 2.4, 4.4, 1.1, 'porte'], ['wc', 'x', 2.4, 7.6, 1.1, 'porte'], ['sdb', 'x', 2.4, 9.5, 1.1, 'porte'],
      ['salon', 'x', 4.4, 1.6, 1.1, 'porte'], ['cuisine', 'z', 7.8, 5.2, 1.1, 'porte'], ['entree', 'x', 10.1, 6.55, 1.05, "porte d'entrée"], ['jardin', 'z', 13.1, 5.1, 1.05, 'porte du jardin'],
    ];
    for (const [idn, axis, at, a, w, name] of doors) {
      const outer = idn === 'entree' || idn === 'jardin', f = 0.045, casing = skirt, dep = outer ? 0.3 : 0.14, mid = outer ? at + 0.02 : at;
      for (const [u, uw, y, h] of [[a + f / 2, f, 1.04, 2.08], [a + w - f / 2, f, 1.04, 2.08], [a + w / 2, w, 2.06, f]] as const)
        axis === 'x' ? b.box(casing, u, y, mid, uw, h, dep) : b.box(casing, mid, y, u, dep, h, uw);
      for (const s of [-1, 1]) for (const [u, uw, y, h] of [[a - 0.03, 0.07, 1.07, 2.14], [a + w + 0.03, 0.07, 1.07, 2.14], [a + w / 2, w + 0.13, 2.115, 0.07]] as const) { // chambranles
        const o = mid + s * (dep / 2 + 0.006);
        axis === 'x' ? b.box(casing, u, y, o, uw, h, 0.02) : b.box(casing, o, y, u, 0.02, h, uw);
      }
      const lw = w - f * 2 - 0.008, leaf = this.leaf(lw, 2.02, outer ? '#3d5348' : '#efece4', outer, idn === 'jardin');
      const d = this.t.door(new Door(idn, this.t.physics, this.t.sound, axis === 'x' ? new THREE.Vector3(a + f + 0.004, 0.01, at) : new THREE.Vector3(at, 0.01, a + f + 0.004), axis === 'x' ? 0 : -Math.PI / 2, new THREE.Vector3(lw, 2.02, 0.045), leaf, 1.6));
      this.t.add({ id: 'porte-' + idn, pos: d.handle, reach: 1.7, label: () => (d.open ? 'Fermer la ' : 'Ouvrir la ') + name, use: () => d.toggle(this.g.player.pos) });
    }
    // Interrupteurs + plafonniers
    const lamps: [number, number, number, number, string, number, string][] = [ // x, z du plafonnier, interrupteur x, z, id, puissance, axe
      [-0.2, -0.3, 1.0, 2.33, 'chambre', 24, 'S'], [4.9, -0.3, 5.7, 2.33, 'bureau', 22, 'S'], [8.1, -0.3, 7.42, 2.33, 'wc', 12, 'S'], [11, -0.3, 10.8, 2.33, 'sdb', 22, 'S'],
      [4.9, 3.4, 2.5, 2.47, 'couloir', 16, 'N'], [0.9, 7.2, 2.9, 4.47, 'salon', 34, 'N'], [6.35, 7.2, 6.4, 9.99, 'entree', 18, 'S'], [10.4, 6.8, 7.87, 6.5, 'cuisine', 28, 'O'],
    ];
    for (const [x, z, sx, sz, idn, power, side] of lamps) {
      this.t.prop('modern_ceiling_lamp_01', x, H - 1.17 * 0.62, z, 0, { scale: 0.62 });
      const glow = A.plain('#fff6e6', 0.4, 0, true, { emissive: '#ffe2b8', emissiveIntensity: 0, name: idn } as never);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 16), glow); ball.position.set(x, H - 1.17 * 0.62 + 0.262, z); this.t.scene.add(ball);
      const lamp: Lamp = { id: idn, pos: new THREE.Vector3(x, H - 0.72, z), color: '#ffd9a8', power, on: false, glow: [glow], kind: 'room' };
      this.light.lamps.push(lamp);
      const pl = A.plain('#fbfaf6', 0.35, 0, true), wx = side === 'O';
      b.box(pl, sx, 1.12, sz, wx ? 0.012 : 0.08, 0.08, wx ? 0.08 : 0.012, { shadow: false }); b.box(pl, sx, 1.12, sz, wx ? 0.024 : 0.035, 0.05, wx ? 0.035 : 0.024, { shadow: false });
      this.t.add({ id: 'lampe-' + idn, pos: new THREE.Vector3(sx, 1.12, sz), reach: 1.5, label: () => (lamp.on ? 'Éteindre' : 'Allumer') + ' la lumière', use: () => { lamp.on = !lamp.on; this.t.sound.click(); } });
    }
  }

  leaf(w: number, h: number, color: string, outer: boolean, glass: boolean) {
    const A = this.t.assets, g = new THREE.Group(), m = A.plain(color, 0.45, 0, !outer), brass = A.plain('#b9b6ae', 0.28, 1, true);
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => { const k = new THREE.Mesh(geo, mat); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; g.add(k); return k; };
    const T = 0.042, r = 0.11;
    // Montants + traverses + panneaux en retrait : une vraie menuiserie
    add(new THREE.BoxGeometry(r, h, T), m, r / 2, h / 2, 0); add(new THREE.BoxGeometry(r, h, T), m, w - r / 2, h / 2, 0);
    for (const y of [0.1, 0.92, h - 0.06]) add(new THREE.BoxGeometry(w - r * 2, y === 0.1 ? 0.2 : 0.12, T), m, w / 2, y, 0);
    const pane = glass ? this.glass() : m;
    add(new THREE.BoxGeometry(w - r * 2, 0.7, 0.018), m, w / 2, 0.53, 0); add(new THREE.BoxGeometry(w - r * 2, h - 1.08, glass ? 0.008 : 0.018), pane, w / 2, 0.98 + (h - 1.1) / 2, 0).castShadow = !glass;
    if (!glass) for (const [y, hh] of [[0.53, 0.56], [0.98 + (h - 1.1) / 2, h - 1.24]]) add(new THREE.BoxGeometry(w - r * 2 - 0.12, hh, 0.03), m, w / 2, y, 0);
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.036, 0.2, 0.006), brass, w - 0.055, 1.02, s * 0.024);
      const st = add(new THREE.CylinderGeometry(0.009, 0.009, 0.045, 10), brass, w - 0.055, 1.05, s * 0.043); st.rotation.x = Math.PI / 2;
      const bar = add(new THREE.CapsuleGeometry(0.0095, 0.1, 4, 10), brass, w - 0.105, 1.05, s * 0.064); bar.rotation.z = Math.PI / 2;
    }
    return g;
  }

  glass() { return this.t.assets.plain('#dfeef2', 0.03, 0, false, { transparent: true, opacity: 0.13, depthWrite: false, envMapIntensity: 1.4 }); }

  window(b: Builder, axis: 'x' | 'z', at: number, dir: number, a: number, c: number, y0: number, y1: number, curtains = true, panes = 2, shutters = true) {
    const A = this.t.assets, fr = A.plain('#f3f3f0', 0.4, 0, true), z = at + dir * 0.12, f = 0.055;
    const B = (m: THREE.Material, u: number, y: number, d: number, su: number, sy: number, sd: number, sh = true) => axis === 'x' ? b.box(m, u, y, d, su, sy, sd, { shadow: sh }) : b.box(m, d, y, u, sd, sy, su, { shadow: sh });
    const Y = this.t.physics.o.y, w = c - a, h = y1 - y0, um = (a + c) / 2, ym = (y0 + y1) / 2;
    B(fr, um, y0 + f / 2, z, w, f, 0.07); B(fr, um, y1 - f / 2, z, w, f, 0.07); B(fr, a + f / 2, ym, z, f, h, 0.07); B(fr, c - f / 2, ym, z, f, h, 0.07);
    for (let i = 1; i < panes; i++) B(fr, a + (w * i) / panes, ym, z, 0.075, h, 0.06);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? w : 0.01, h, axis === 'x' ? 0.01 : w), this.glass());
    gl.position.set(axis === 'x' ? um : z, ym + Y, axis === 'x' ? z : um); this.t.scene.add(gl);
    axis === 'x' ? b.physics.staticBox(um, ym, z, w, h, 0.06) : b.physics.staticBox(z, ym, um, 0.06, h, w);
    B(A.plain('#f4f2ec', 0.5, 0, true), um, y0 - 0.012, at - dir * 0.05, w + 0.12, 0.028, 0.26);  // tablette
    B(A.mat('brushed_concrete', { size: 1 }), um, y0 - 0.02, at + dir * 0.3, w + 0.1, 0.05, 0.14); // appui extérieur
    if (shutters) if (dir !== -1 || axis === 'z' || y0 < 1) for (const s of [a - 0.24, c + 0.24]) if (h > 1) B(A.plain('#5f7a6c', 0.6), s, ym, at + dir * 0.3, 0.42, h + 0.08, 0.035); // volets
    if (!curtains) return;
    const cloth = A.mat('rough_linen', { size: 0.5, flat: true, color: '#f0eadd', inside: true, side: THREE.DoubleSide });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, w + 0.9, 10), A.plain('#3a3632', 0.4, 0.8, true));
    const inZ = at - dir * 0.13; rod.rotation.z = Math.PI / 2; const R = new THREE.Group(); R.add(rod); R.position.set(axis === 'x' ? um : inZ, y1 + 0.13 + Y, axis === 'x' ? inZ : um); if (axis === 'z') R.rotation.y = Math.PI / 2; this.t.scene.add(R);
    const set: Curtain = { k: 0, to: 0, sides: [] }; this.curtains.push(set);
    for (const s of [-1, 1]) {
      const cw = 0.42, ch = y1 + 0.12 - 0.03, geo = new THREE.PlaneGeometry(cw, ch, 48, 6), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const v = (ch / 2 - p.getY(i)) / ch; p.setZ(i, Math.sin((p.getX(i) / cw) * Math.PI * 13 + v * 0.7) * (0.022 + v * 0.014)); p.setX(i, p.getX(i) * (1 + v * 0.12)); }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, cloth), u = s < 0 ? a - 0.12 : c + 0.12; m.castShadow = m.receiveShadow = true;
      m.position.set(axis === 'x' ? u : inZ, 0.03 + ch / 2 + Y, axis === 'x' ? inZ : u); if (axis === 'z') m.rotation.y = Math.PI / 2; this.t.scene.add(m);
      const pos = new THREE.Vector3(axis === 'x' ? u : inZ, 1.25 + Y, axis === 'x' ? inZ : u); set.sides.push({ m, pos, axis, from: u, to: um + (s * (w + 0.5)) / 4, wide: (w / 2 + 0.3) / cw });
      this.t.add({ id: `rideau-${this.curtains.length}-${s < 0 ? 'g' : 'd'}`, pos, reach: 1.7, label: () => (set.to ? 'Ouvrir' : 'Fermer') + ' les rideaux', use: () => { set.to = set.to ? 0 : 1; this.t.sound.whoosh(); } });
    }
  }

  private curtains: Curtain[] = [];
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) {
    const m = new THREE.Mesh(geo, mat); m.position.copy(this.at(x, y, z)); m.rotation.set(rx, ry, rz); if (this.t.physics.o.r) m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.t.physics.turn)); m.castShadow = m.receiveShadow = true; this.into.add(m); return m;
  }
  /** Forme molle (matelas, couette, coussin). */
  soft(sx: number, sy: number, sz: number, puff: number, seed = 0, folds = 1) {
    const g = new THREE.BoxGeometry(sx, sy, sz, 40, 6, 40), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / sx * 2, y = p.getY(i) / sy * 2, z = p.getZ(i) / sz * 2, e = (1 - Math.abs(x) ** 6) * (1 - Math.abs(z) ** 6);
      const wr = Math.sin(x * 5 + z * 3 + seed) * Math.sin(z * 7 - x * 2 + seed) * 0.35 + Math.sin(x * 13 + seed * 2) * Math.cos(z * 11) * 0.14;
      p.setY(i, (y * sy) / 2 * (1 - puff + puff * e) + (y > 0 ? wr * puff * 0.035 * e * folds : 0));
      const r = 1 - 0.05 * puff * y * y; p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r);
    }
    g.computeVertexNormals(); return g;
  }
  rug(x: number, z: number, w: number, d: number, color: string) {
    this.mesh(new THREE.BoxGeometry(w, 0.018, d), this.t.assets.mat('curly_teddy_natural', { size: 0.6, inside: true, color }), x, 0.009, z).castShadow = false;
  }
  /** Place assise attachée à un meuble : si tu déplaces la chaise, tu peux t'asseoir là où elle est. */
  seat(id: string, on: Item, x: number, y: number, z: number, face: number) {
    const p = this.at(x, y, z), aim = this.at(x, y + 0.12, z), turned = face + this.t.physics.turn, base = this.t.physics.o.y; this.t.link(on, p, aim);
    this.t.add({ id: 'assise-' + id, pos: aim, on, label: () => (this.g.player.free && on.upright && !on.held && p.y < base + 1.1 && !this.g.town?.places.taken.has(id) ? "S'asseoir" : null), use: () => this.g.player.sit(p.clone(), turned + on.turned, id), reach: 1.7, sight: false });
  }

  sheet() { return this.t.assets.mat('rough_linen', { size: 0.5, flat: true, color: '#f4f1ea', inside: true }); }
  makeBed(id: string, label: string, x: number, z: number, color: string) {
    const A = this.t.assets, oak = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.7 }), sheet = this.sheet(), cover = A.mat('rough_linen', { size: 0.4, flat: true, color, inside: true, normal: 0.6 });
    return this.kit(id, label, 45, x, 0, z, 0, (k) => {
      k.box(oak, 0, 0.2, 0, 1.52, 0.2, 2.1); k.box(oak, 0, 0.55, -1.03, 1.6, 1.1, 0.06); for (const s of [-1, 1]) for (const z of [-0.9, 0.9]) k.box(oak, s * 0.68, 0.05, z, 0.07, 0.1, 0.07);
      this.mesh(this.soft(1.44, 0.2, 2.0, 0.25), sheet, 0, 0.39, 0); this.mesh(this.soft(1.62, 0.17, 1.42, 0.62, 2, 3), cover, 0, 0.5, 0.32); this.mesh(this.soft(1.56, 0.1, 0.3, 0.6, 5), sheet, 0, 0.545, -0.32);
    }, [[-0.75, 0, -1.05, 0.75, 0.5, 1.05], [-0.8, 0, -1.06, 0.8, 1.1, -1]]);
  }
  makeWardrobe(id: string, label: string, x: number, z: number, rot: number) {
    const A = this.t.assets, oak = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.7 }), W = A.plain('#eeebe3', 0.5, 0, true);
    return this.kit(id, label, 60, x, 0, z, rot, (k) => {
      k.box(W, 0.29, 1.05, 0, 0.03, 2.1, 1.8); for (const z of [-0.88, 0.88]) k.box(oak, 0, 1.05, z, 0.62, 2.1, 0.04); k.box(oak, 0, 2.08, 0, 0.62, 0.04, 1.8); k.box(oak, 0, 0.04, 0, 0.62, 0.08, 1.8);
      for (let i = 0; i < 4; i++) { k.box(W, -0.305, 1.08, -0.66 + i * 0.44, 0.022, 1.96, 0.43); k.box(A.plain('#2e2c2a', 0.4, 0.7, true), -0.325, 1.1, -0.66 + i * 0.44 + (i % 2 ? -0.17 : 0.17), 0.02, 0.22, 0.014); }
    }, [[-0.31, 0, -0.9, 0.31, 2.1, 0.9]]);
  }

  // ---------- Chambre ----------
  private bedroom(b: Builder) {
    const A = this.t.assets, t = this.t;
    // Lit 140×200
    this.org(-2.4, -3); const bx = 2.15, bz = 1.1;
    const bed = this.makeBed('lit', 'le lit', bx, bz, '#54728b'), sheet = this.sheet();
    for (const s of [-1, 1]) { const g = new THREE.Group(), m = new THREE.Mesh(this.soft(0.62, 0.16, 0.42, 0.75, s), sheet); m.castShadow = m.receiveShadow = true; m.position.y = 0.08; g.add(m); t.item('oreiller' + (s + 1) / 2, '', { label: "l'oreiller", mass: 0.5 }, bx + s * 0.35, 0.51, 0.34, s * 0.05, { obj: g }); }
    this.bed = { item: bed, head: this.at(bx, 0.5, 0.36), exit: this.at(3.3, 0, 1.6), front: new THREE.Vector3() }; const mid = this.at(bx, 0.6, 1.2); t.link(bed, this.bed.head, this.bed.exit, mid);
    t.add({ id: 'lit', pos: mid, reach: 1.9, sight: false, on: bed, label: () => (this.g.player.free && bed.upright && !bed.held ? 'Se coucher' : null), use: () => this.g.player.lie(this.bed.head.clone(), bed.turned) });

    t.furniture('chevet-table', 'side_table_01', 'la table de chevet', 9, 3.25, 0, 0.32);
    const glow = A.plain('#fff', 0.5, 0, true, { emissive: '#ffcf90', emissiveIntensity: 0 });
    const chevet: Lamp = { id: 'chevet', pos: this.at(3.3, 1.0, 0.45), color: '#ffc58a', power: 5, on: false, glow: [glow], kind: 'small' };
    const lampe = t.furniture('lampe-chevet', 'desk_lamp_arm_01', 'la lampe de chevet', 1.4, 3.42, 0.58, 0.24, 2.4, { scale: 0.55, fragile: true, onBreak: () => (chevet.on = false) }), lp = this.at(3.4, 0.85, 0.28);
    this.light.lamps.push(chevet); t.link(lampe, chevet.pos, lp);
    t.add({ id: 'chevet', pos: lp, on: lampe, label: () => (lampe.held || lampe.eaten ? null : (chevet.on ? 'Éteindre' : 'Allumer') + ' la lampe de chevet'), use: () => { chevet.on = !chevet.on; t.sound.click(); } });
    t.item('reveil', 'alarm_clock_01', { label: 'le réveil', mass: 0.3 }, 3.08, 0.56, 0.4, 0.2);
    this.frame('hanging_picture_frame_02', bx, 1.62, 0.012, 0);

    // Bureau d'écolier près de la fenêtre
    this.org(-3, -1.95);
    t.furniture('bureau-ecole', 'wooden_table_02', 'le bureau', 16, 0.42, 0, 3.05, Math.PI / 2);
    this.seat('chaise-chambre', t.furniture('chaise-chambre', 'painted_wooden_chair_01', 'la chaise', 4, 1.12, 0, 3.05, -Math.PI / 2), 1.1, 0.45, 3.05, -Math.PI / 2);
    t.item('manette', 'gamepad', { label: 'la manette', mass: 0.2 }, 0.4, 0.82, 3.42, 1);
    t.item('classeur', 'binder_notebook', { label: 'l’agenda', mass: 0.5 }, 0.42, 0.82, 2.95, 1.5, { only: /closed/ });
    // Étagère à cases
    this.org(-3.1, -1.6);
    t.furniture('etagere', 'wooden_display_shelves_01', "l'étagère", 22, 2.35, 0, 3.72, Math.PI / 2);
    t.item('console', 'gaming_console', { label: 'la console', mass: 1.2 }, 2.35, 1.58, 3.72, Math.PI);
    t.item('cadre', 'standing_picture_frame_01', { label: 'le cadre photo', mass: 0.3, fragile: true }, 1.95, 1.58, 3.72, Math.PI / 2);
    for (let i = 0; i < 5; i++) t.item('livre-ch' + i, 'book_encyclopedia_set_01', { label: 'le livre', mass: 0.6 }, 2.22 + i * 0.048, 0.812, 3.72, Math.PI, { only: new RegExp(`book0${i + 1}`) });
    this.wallClock('horloge-chambre', 2.35, 2.12, 3.935, Math.PI);
    // Armoire
    this.org(-1.8, -2.7); const wx = 4.02, arm = this.makeWardrobe('armoire', "l'armoire", wx, 1.3, 0), ap = this.at(wx - 0.32, 1.15, 1.3); t.link(arm, ap);
    this.bed.front.copy(this.at(3.05, 0.01, 2.3));
    t.add({ id: 'armoire', pos: ap, on: arm, label: () => (arm.held || !arm.upright ? null : 'Changer de tenue'), use: () => this.g.openWardrobe(), reach: 1.8 });
    this.frame('hanging_picture_frame_01', 4.33, 1.5, 3.2, -Math.PI / 2);
    this.org(); this.rug(-0.4, 0.5, 2.4, 1.5, '#d9cbb8');
    t.item('ballon', 'football', { label: 'le ballon', mass: 0.43, round: true }, -1.9, 0.02, -0.7, 0, { only: /_inflated/, hide: /deflated/ });
    t.furniture('plante-chambre', 'potted_plant_04', 'la plante', 1, -2.87, 0.905, -1.6, 0.4, { scale: 0.8, fragile: true });
  }
  private frames = 0;
  frame(n: string, x: number, y: number, z: number, r: number, s = 1) { this.t.furniture('tableau' + this.frames++, n, 'le tableau', 1.5, x, y, z, r, { scale: s, fragile: true }); }
  wallClock(id: string, x: number, y: number, z: number, r: number) {
    const w = this.t.furniture(id, 'wall_clock', "l'horloge", 0.8, x, y, z, r, { fragile: true }).obj, find = (re: RegExp) => { let f: THREE.Object3D | undefined; w.traverse((o) => { if (re.test(o.name) && !f) f = o; }); return f; };
    const h = find(/hour/), m = find(/minute/), s = find(/second/); if (h && m) this.clockHands.push({ h, m, s });
  }

  // ---------- Salon ----------
  private living(b: Builder) {
    const A = this.t.assets, t = this.t;
    this.org(-3, -0.5);
    t.furniture('meuble-tele', 'modern_wooden_cabinet', 'le meuble télé', 28, 0.32, 0, 7.7, Math.PI / 2);
    // Télévision
    const black = A.plain('#0c0c0d', 0.35, 0.3, true);
    const c = this.tv.canvas; c.width = 512; c.height = 288; this.tv.tex = new THREE.CanvasTexture(c); this.tv.tex.colorSpace = THREE.SRGBColorSpace;
    this.tv.mat = new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.12, emissive: '#fff', emissiveMap: this.tv.tex, emissiveIntensity: 0 }); A.insideMats.add(this.tv.mat);
    const tele = this.kit('tele', 'la télé', 12, 0.24, 0.685, 7.7, 0, (k) => { k.box(black, 0, 0.515, 0, 0.035, 0.76, 1.3); k.box(black, 0, 0.075, 0, 0.03, 0.14, 0.12); k.box(black, 0.03, 0.0075, 0, 0.2, 0.015, 0.5); this.mesh(new THREE.PlaneGeometry(1.26, 0.71), this.tv.mat, 0.0185, 0.52, 0, Math.PI / 2); },
      [[-0.02, 0.13, -0.65, 0.02, 0.9, 0.65], [-0.07, 0, -0.25, 0.13, 0.13, 0.25]], { fragile: true, onBreak: () => (this.tv.on = tvLamp.on = false) }), tp = this.at(0.3, 1.2, 7.7);
    const tvLamp: Lamp = { id: 'tv', pos: this.at(0.5, 1.5, 7.7), color: '#9cc0ff', power: 3, on: false, glow: [], kind: 'small' }; this.light.lamps.push(tvLamp); t.link(tele, tp, tvLamp.pos);
    t.add({ id: 'tv', pos: tp, reach: 4, on: tele, label: () => tele.eaten || tele.held ? null : (this.tv.on ? 'Éteindre' : 'Allumer') + ' la télé', use: () => { this.tv.on = tvLamp.on = !this.tv.on; t.sound.click(); } });
    // Canapé, fauteuil, table basse
    this.org(-2.3, -0.5); const sofa = t.furniture('canape', 'sofa_02', 'le canapé', 42, 3.75, 0, 7.7, -Math.PI / 2, { scale: 1.12 });
    for (const [i, z] of [7.2, 7.7, 8.2].entries()) this.seat('canape' + i, sofa, 3.62, 0.44, z, -Math.PI / 2);
    t.item('coussin1', 'throw_pillows_01', { label: 'le coussin', mass: 0.35 }, 3.78, 0.5, 7.08, -1.2, { only: /pillow01/, scale: 0.85 });
    t.item('coussin2', 'throw_pillows_01', { label: 'le coussin', mass: 0.35 }, 3.78, 0.5, 8.3, -1.9, { only: /pillow02/, scale: 0.85 });
    this.org(-2.65, -0.05); this.seat('fauteuil', t.furniture('fauteuil', 'mid_century_lounge_chair', 'le fauteuil', 14, 1.75, 0, 9.05, Math.PI * 0.86, { scale: 0.9 }), 1.75, 0.42, 9.0, Math.PI * 0.86);
    this.org(-2.75, -0.5);
    this.rug(2.35, 7.7, 2.8, 3.2, '#e6dccb');
    t.furniture('table-basse', 'modern_coffee_table_01', 'la table basse', 11, 2.25, 0.018, 7.7);
    t.item('vase', 'ceramic_vase_02', { label: 'le vase', mass: 0.9, fragile: true }, 2.25, 0.42, 8.05);
    t.item('livre-salon', 'book_encyclopedia_set_01', { label: 'le livre', mass: 0.6 }, 2.2, 0.42, 7.4, 0.5, { only: /book07/ });
    // Bibliothèque
    this.org(-0.6, -1); t.furniture('bibliotheque', 'steel_frame_shelves_03', 'la bibliothèque', 35, 4.35, 0, 5.84);
    const on = (x: number, from: number) => t.physics.groundYAny(x, 5.8, from) + 0.005; // pose sur l'étagère juste en dessous
    t.furniture('encyclopedie', 'book_encyclopedia_set_01', "l'encyclopédie", 5, 4.0, on(4.2, 1.25), 5.8);
    t.furniture('plante-etagere', 'potted_plant_04', 'la plante', 1.2, 5.3, on(5.3, 1.75), 5.8, 1, { fragile: true }); t.furniture('statue', 'concrete_cat_statue', 'la statue de chat', 2.5, 5.0, on(5.0, 1.25), 5.8, 0.4, { scale: 0.8 });
    t.item('cadre2', 'standing_picture_frame_01', { label: 'le cadre photo', mass: 0.3, fragile: true }, 4.75, on(4.75, 1.75), 5.8, -Math.PI / 2); t.item('elephant', 'ceramic_vase_04', { label: 'la cruche blanche', mass: 0.8, fragile: true }, 4.1, on(4.1, 1.75), 5.8);
    this.org(); t.furniture('plante-salon1', 'potted_plant_01', 'la grande plante', 9, 4.4, 0, 9.4, 0.6); t.furniture('plante-salon2', 'potted_plant_02', 'la plante', 7, -2.45, 0, 9.4, 1.2, { scale: 0.95 });
    this.frame('fancy_picture_frame_01', -2.988, 1.75, 5.4, Math.PI / 2, 1.5); this.frame('hanging_picture_frame_02', 4.825, 1.6, 8.8, -Math.PI / 2, 1.1);
  }

  // ---------- Bureau ----------
  private office(b: Builder) {
    const t = this.t, A = t.assets, oak = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.7, color: '#c9a37c' }), metal = A.plain('#26272a', 0.45, 0.8, true);
    this.org(-1.4, -3);
    this.kit('bureau-meuble', 'le bureau', 24, 6.3, 0, 0.42, 0, (k) => { k.box(oak, 0, 0.735, 0, 1.8, 0.035, 0.72); for (const x of [-0.85, 0.85]) { for (const z of [-0.3, 0.3]) k.box(metal, x, 0.36, z, 0.04, 0.72, 0.04); k.box(metal, x, 0.7, 0, 0.04, 0.04, 0.6); } });
    const pc = t.furniture('ordinateur', 'classic_laptop', "l'ordinateur", 2.2, 6.3, 0.753, 0.4, 0, { scale: 0.62, hide: /stand/, fragile: true }), pp = this.at(6.3, 0.95, 0.4);
    const ch = t.furniture('fauteuil-bureau', 'modern_arm_chair_01', 'le fauteuil', 10, 6.3, 0, 1.25, Math.PI, { scale: 0.92 }), sp = this.at(6.3, 0.46, 1.12); t.link(pc, pp); t.link(ch, sp); this.seat('bureau', ch, 6.3, 0.46, 1.12, Math.PI);
    t.add({ id: 'ordi', pos: pp, on: pc, label: () => ((this.g.player.free || (this.g.player.state === 'sit' && this.g.player.seatId === 'bureau')) && !pc.eaten && !pc.held && pc.upright && ch.upright && !ch.held && Math.hypot(sp.x - pp.x, sp.z - pp.z) < 1.1 ? 'Utiliser l’ordinateur' : null), use: () => { const p = this.g.player; if (p.state === 'sit') p.seatId = 'ordi'; else p.sit(sp.clone(), Math.atan2(pp.x - sp.x, pp.z - sp.z), 'ordi'); } });
    t.item('cahier', 'binder_notebook', { label: 'le cahier', mass: 0.4 }, 5.75, 0.76, 0.42, 1.4, { only: /closed/ });
    this.org(-1.8, -2.6); t.furniture('commode', 'drawer_cabinet', 'la commode', 30, 4.76, 0, 1.6, Math.PI / 2);
    t.item('poste', 'boombox', { label: 'le poste radio', mass: 2.5 }, 4.76, 1.9, 1.5, Math.PI / 2, { scale: 0.8 });
    this.music.pos.copy(this.at(4.8, 2.0, 1.5));
    t.add({ id: 'radio', pos: this.music.pos, label: () => (this.music.on ? 'Couper' : 'Mettre') + ' la musique', use: () => { this.music.on = !this.music.on; t.sound.click(); }, reach: 2.1 });
    this.org(-1, -2.6); t.furniture('etagere-bureau', 'steel_frame_shelves_01', "l'étagère", 26, 7.95, 0, 1.7, -Math.PI / 2, { scale: 0.094 });
    this.org(-1, -2.1); t.item('ukulele', 'Ukulele_01', { label: 'le ukulélé', mass: 0.6, play: 'ukulele' }, 7.7, 0.06, 2.75, -1.4);
    this.org(); this.rug(4.9, -0.3, 2.4, 1.8, '#b9a68e');
    this.frame('hanging_picture_frame_01', 2.668, 1.6, 0.9, Math.PI / 2); this.frame('hanging_picture_frame_02', 6.4, 1.6, 2.33, Math.PI, 0.9);
    t.item('carton', 'cardboard_box_01', { label: 'le carton', mass: 1.5 }, 3.15, 0.02, -2.5, 0.3);
  }

  // ---------- Entrée + couloir ----------
  private entrance(b: Builder) {
    const t = this.t, A = t.assets, oak = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.7 }), metal = A.plain('#26272a', 0.45, 0.8, true);
    this.org(-0.6, 0); t.furniture('console-entree', 'small_wooden_table_01', 'la console', 13, 8.1, 0, 8.6, -Math.PI / 2, { scale: 1.25 });
    t.item('vase2', 'ceramic_vase_04', { label: 'la cruche', mass: 0.8, fragile: true }, 8.12, 0.68, 8.95);
    t.item('panier', 'wicker_basket_01', { label: 'le panier', mass: 0.5 }, 8.12, 0.68, 8.4, 1.5, { scale: 0.8 });
    b.box(oak, 8.33, 1.72, 7.42, 0.025, 0.12, 0.9); for (let i = 0; i < 4; i++) b.box(metal, 8.29, 1.69, 7.12 + i * 0.2, 0.07, 0.02, 0.02);
    this.org(); b.box(A.mat('dirty_carpet', { size: 1, inside: true }), 7.075, 0.008, 9.55, 0.95, 0.016, 0.6, { shadow: false });
    b.box(A.mat('dirty_carpet', { size: 1 }), 7.075, -0.09, 10.72, 0.95, 0.02, 0.55, { shadow: false });
    this.frame('fancy_picture_frame_01', 11.9, 1.6, 2.468, 0, 1.1); this.frame('hanging_picture_frame_02', 3.8, 1.6, 4.332, Math.PI); this.frame('hanging_picture_frame_01', 9.5, 1.55, 4.332, Math.PI, 0.9); this.frame('fancy_picture_frame_01', -0.6, 1.6, 2.468, 0, 1.1);
    t.furniture('plante-couloir', 'potted_plant_02', 'la plante', 6, 12.5, 0, 3.95, 2, { scale: 0.75 }); t.furniture('plante-couloir2', 'potted_plant_01', 'la grande plante', 8, -2.55, 0, 2.95, 1, { scale: 0.85 });
  }

  // ---------- Cuisine ----------
  private kitchen(b: Builder) {
    const t = this.t, A = t.assets, face = A.plain('#50665c', 0.42, 0, true), top = A.mat('oak_veneer_01', { size: 1.2, inside: true, rough: 0.6, color: '#d8b48c' }), steel = A.plain('#c4c6c8', 0.25, 1, true), dark = A.plain('#22211f', 0.8, 0, true), wall = A.mat('rounded_square_tiled_wall', { size: 1.1, inside: true, rough: 0.5, color: '#ffffff' });
    const Z = 9.68;
    // Meubles bas (façade côté pièce : z = 9.38)
    const unit = (x0: number, x1: number) => {
      const w = x1 - x0, x = (x0 + x1) / 2; b.box(dark, x, 0.05, Z + 0.03, w, 0.1, 0.5); b.box(face, x, 0.48, Z + 0.01, w, 0.76, 0.58);
      const n = Math.max(1, Math.round(w / 0.55)); for (let i = 0; i < n; i++) { const ux = x0 + (w / n) * (i + 0.5); b.box(face, ux, 0.39, Z - 0.29, w / n - 0.012, 0.56, 0.022); b.box(face, ux, 0.76, Z - 0.29, w / n - 0.012, 0.15, 0.022); b.box(steel, ux, 0.79, Z - 0.312, 0.16, 0.012, 0.016); b.box(steel, ux + (i % 2 ? -1 : 1) * (w / n / 2 - 0.06), 0.52, Z - 0.312, 0.012, 0.16, 0.016); }
    };
    unit(9.2, 12.0); unit(12.5, 13);
    // Plan de travail avec un vrai trou pour l'évier
    const sx0 = 10.5, sx1 = 11.1, z0 = 9.36, z1 = 10, sz0 = 9.48, sz1 = 9.88;
    b.box(top, (9.2 + sx0) / 2, 0.88, (z0 + z1) / 2, sx0 - 9.2, 0.04, z1 - z0); b.box(top, (sx1 + 12) / 2, 0.88, (z0 + z1) / 2, 12 - sx1, 0.04, z1 - z0); b.box(top, 12.75, 0.88, 9.68, 0.5, 0.04, 0.64);
    b.box(top, 10.8, 0.88, (z0 + sz0) / 2, 0.6, 0.04, sz0 - z0); b.box(top, 10.8, 0.88, (sz1 + z1) / 2, 0.6, 0.04, z1 - sz1);
    b.box(steel, 10.8, 0.865, 9.68, 0.6, 0.012, 0.4); 
    b.box(steel, 10.8, 0.89, 9.475, 0.62, 0.03, 0.015); b.box(steel, 10.8, 0.89, 9.885, 0.62, 0.03, 0.015); b.box(steel, 10.495, 0.89, 9.68, 0.015, 0.03, 0.42); b.box(steel, 11.105, 0.89, 9.68, 0.015, 0.03, 0.42);
    t.physics.staticBox(10.6, 0.45, 9.68, 2.8, 0.9, 0.64); t.physics.staticBox(12.75, 0.45, 9.68, 0.5, 0.9, 0.64);
    this.tap('evier', 10.8, 0.9, 9.93, Math.PI, 0.87, () => { this.g.needs.add('hygiene', 8); this.g.hud.toast('Mains propres.'); });
    b.box(wall, 11.1, 1.0, 9.992, 3.8, 0.24, 0.016, { shadow: false }); b.box(wall, 12.45, 1.5, 9.992, 1.1, 0.8, 0.016, { shadow: false }); b.box(wall, 9.42, 1.5, 9.992, 0.5, 0.8, 0.016, { shadow: false });
    // Meubles hauts + hotte
    this.cupboard(b, 'placard-d', 12.74, face, steel); this.cupboard(b, 'placard-g', 9.41, face, steel); b.box(steel, 12.25, 1.62, 9.76, 0.5, 0.06, 0.46); b.box(steel, 12.25, 2.1, 9.86, 0.24, 0.95, 0.26);
    // Cuisinière
    t.prop('electric_stove', 12.25, 0, 9.68, Math.PI, { solid: 'box' });
    this.stove = new THREE.MeshStandardMaterial({ color: '#1a1515', emissive: '#ff3a10', emissiveIntensity: 0, roughness: 0.6 }); A.insideMats.add(this.stove);
    this.mesh(new THREE.TorusGeometry(0.06, 0.007, 8, 28), this.stove, 12.13, 0.875, 9.55, 0, Math.PI / 2);
    t.add({ id: 'plaque', pos: new THREE.Vector3(12.25, 0.85, 9.45), label: () => (this.stoveOn ? 'Éteindre' : 'Allumer') + ' la plaque', use: () => { this.stoveOn = !this.stoveOn; this.stove.emissiveIntensity = this.stoveOn ? 3 : 0; t.sound.click(); } });
    // Réfrigérateur : une vraie porte, avec de vrais aliments dedans
    const fx = 8.82, fw = 0.68, fz = 9.66, enamel = A.plain('#e9eaea', 0.28, 0.1, true), inner = A.plain('#f7f9fa', 0.4, 0, true);
    b.box(enamel, fx - fw / 2 + 0.02, 0.95, fz, 0.04, 1.86, 0.62); b.box(enamel, fx + fw / 2 - 0.02, 0.95, fz, 0.04, 1.86, 0.62); b.box(enamel, fx, 0.95, fz + 0.29, fw, 1.86, 0.04); b.box(enamel, fx, 1.86, fz, fw, 0.05, 0.62); b.box(enamel, fx, 0.05, fz, fw, 0.1, 0.62);
    const P = t.physics; P.staticBox(fx - fw / 2 + 0.02, 0.95, fz, 0.04, 1.86, 0.62); P.staticBox(fx + fw / 2 - 0.02, 0.95, fz, 0.04, 1.86, 0.62); P.staticBox(fx, 0.95, fz + 0.29, fw, 1.86, 0.04); P.staticBox(fx, 1.86, fz, fw, 0.05, 0.62);
    for (const y of [0.1, 0.55, 0.95, 1.35]) b.box(inner, fx, y, fz + 0.01, fw - 0.08, 0.014, 0.52, { solid: true, shadow: false });
    const fd = new THREE.Group(), dm = new THREE.Mesh(new THREE.BoxGeometry(fw, 1.84, 0.055), enamel); dm.position.set(fw / 2, 0.92, 0); dm.castShadow = true; fd.add(dm);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.03), steel); hd.position.set(fw - 0.06, 1.05, 0.045); fd.add(hd);
    const frig = t.door(new Door('frigo', P, t.sound, new THREE.Vector3(fx + fw / 2, 0.04, fz - 0.345), Math.PI, new THREE.Vector3(fw, 1.84, 0.055), fd, 1.9, -1));
    const fl: Lamp = { id: 'frigo', pos: new THREE.Vector3(fx, 1.78, fz - 0.1), color: '#eaf4ff', power: 2.2, on: false, glow: [], kind: 'small' }; this.light.lamps.push(fl);
    t.add({ id: 'frigo', pos: frig.handle, reach: 1.8, label: () => (frig.open ? 'Manger' : 'Ouvrir le frigo'), use: () => { if (frig.open) { this.g.needs.set('faim', 100); this.g.sound.eat(); this.g.hud.toast('Tu n’as plus faim.'); } frig.toggle(); fl.on = frig.open; } });
    const food = (idn: string, m: string, l: string, f: number, x: number, y: number, z: number, o = {}) => t.item(idn, m, { label: l, food: f, mass: 0.2 }, x, y, z, Math.random() * 3, o);
    food('avocat', 'food_avocado_01', "l'avocat", 14, fx - 0.18, 0.97, fz - 0.05); food('citron', 'lemon', 'le citron', 5, fx + 0.12, 1.02, fz - 0.08); food('gateau', 'carrot_cake', 'le gâteau', 38, fx, 1.37, fz - 0.05);
    food('pomme-f', 'food_apple_01', 'la pomme', 12, fx + 0.16, 0.57, fz - 0.05); t.item('thermos', 'plastic_thermos', { label: 'la gourde', food: 8, drink: true, mass: 0.6 }, fx - 0.15, 0.57, fz);
    // Table à manger
    this.org(-0.4, -0.45);
    t.furniture('table', 'dining_table', 'la table', 24, 10.8, 0, 7.25, 0, { scale: 0.86 });
    const ty = this.top(10.8, 7.25);
    for (const [i, [x, z, r]] of ([[10.3, 6.42, 0], [11.3, 6.42, 0], [10.3, 8.1, Math.PI], [11.3, 8.1, Math.PI]] as const).entries()) this.seat('table' + i, t.furniture('chaise' + i, 'dining_chair_02', 'la chaise', 5, x, 0, z, r), x, 0.47, z, r);
    t.item('bol', 'wooden_bowl_01', { label: 'le bol', mass: 0.4, hollow: true }, 10.8, ty + 0.01, 7.25);
    food('pomme1', 'food_apple_01', 'la pomme', 12, 10.755, ty + 0.09, 7.21); food('pomme2', 'food_apple_01', 'la pomme', 12, 10.865, ty + 0.09, 7.29);
    food('croissant', 'croissant', 'le croissant', 20, 11.2, ty + 0.02, 7.0); food('banane', 'bananas', 'la banane', 14, 11.3, ty + 0.02, 7.5, { only: /_a$|_a\|/ });
    const pichet = [11.05, ty + 0.02, 7.55] as const; t.item('pichet', 'jug_01', { label: 'le pichet', mass: 0.7, food: 6, drink: true, fragile: true }, ...pichet);
    this.org();
    t.item('micro', 'vintage_microwave', { label: 'le micro-ondes', mass: 9 }, 11.65, 0.905, 9.72, Math.PI, { scale: 0.55 });
    t.item('bouilloire', 'vintage_electric_kettle', { label: 'la bouilloire', mass: 0.9 }, 9.5, 0.905, 9.68, 0.6, { scale: 0.85 }); t.item('planche', 'wooden_cutting_board', { label: 'la planche à découper', mass: 0.5 }, 10.18, 0.905, 9.65);
    t.item('poele', 'brass_pan_01', { label: 'la poêle', mass: 0.8 }, 12.38, 0.89, 9.7, 2.4); t.item('casserole', 'brass_pot_01', { label: 'la marmite', mass: 1.1 }, 12.76, 0.905, 9.72, 0, { scale: 0.75 });
    this.wallClock('horloge-cuisine', 12.985, 1.9, 7.9, -Math.PI / 2);
    t.furniture('poubelle', 'metal_trash_can', 'la poubelle', 3, 8.32, 0, 9.05, Math.PI / 2, { scale: 0.62, only: /^(?!.*rust)/i });
  }
  private top(x: number, z: number) { return this.t.physics.groundYAny(x, z); }
  /** Placard mural avec une vraie porte, garni de vaisselle... qui casse. */
  private cupboard(b: Builder, id: string, x: number, face: THREE.Material, steel: THREE.Material) {
    const t = this.t, A = t.assets, w = 0.5, z = 9.82, d = 0.35, S = { solid: true };
    for (const s of [-1, 1]) b.box(face, x + s * (w / 2 - 0.01), 1.92, z, 0.02, 0.7, d, S); for (const y of [1.58, 1.92, 2.26]) { b.box(face, x, y, z, w, 0.02, d); t.physics.staticBox(x, y - 0.03, z, w, 0.08, d); } b.box(face, x, 1.92, z + d / 2 - 0.01, w, 0.7, 0.02, S);
    const leaf = new THREE.Group(), p = new THREE.Mesh(new THREE.BoxGeometry(w - 0.006, 0.7, 0.02), face); p.position.set(w / 2, 0.35, 0); p.castShadow = true; const h = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.016), steel); h.position.set(w - 0.05, 0.14, 0.02); leaf.add(p, h);
    const door = t.door(new Door(id, t.physics, t.sound, this.at(x + w / 2, 1.57, z - d / 2 - 0.012), Math.PI, new THREE.Vector3(w, 0.7, 0.02), leaf, 1.9, -1));
    t.add({ id, pos: door.handle, reach: 1.7, label: () => (door.open ? 'Fermer' : 'Ouvrir') + ' le placard', use: () => door.toggle() });
    const china = A.plain('#f3f1ec', 0.2, 0, true, { side: THREE.DoubleSide }), blue = A.plain('#7d9bb0', 0.25, 0, true, { side: THREE.DoubleSide }), lathe = (pts: [number, number][], m: THREE.Material) => { const g = new THREE.Group(), k = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([a, c]) => new THREE.Vector2(a, c)), 36), m); k.castShadow = k.receiveShadow = true; g.add(k); return g; };
    for (let i = 0; i < 3; i++) t.item(`${id}-assiette${i}`, '', { label: "l'assiette", mass: 0.45, fragile: true, disc: true }, x - 0.1, 1.595 + i * 0.052, z, 0, { obj: lathe([[0, 0], [0.06, 0], [0.085, 0.018], [0.118, 0.043], [0.118, 0.047], [0.08, 0.022], [0, 0.008]], i % 2 ? blue : china) });
    for (let i = 0; i < 2; i++) t.item(`${id}-tasse${i}`, '', { label: 'la tasse', mass: 0.3, fragile: true, disc: true }, x - 0.1 + i * 0.16, 1.932, z, 0, { obj: lathe([[0, 0], [0.032, 0], [0.038, 0.01], [0.042, 0.095], [0.039, 0.095], [0.034, 0.012], [0, 0.008]], i ? blue : china) });
  }

  private taps: { on: boolean; water: THREE.Mesh; far: boolean }[] = [];
  /** Robinet qui coule vraiment. drain = hauteur où l'eau s'arrête. */
  tap(id: string, x: number, y: number, z: number, r: number, drain: number, onOpen?: () => void) {
    const m = this.t.assets.plain('#d5d7d9', 0.12, 1, true), g = new THREE.Group();
    const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.2, 0], [0, 0.27, 0.05], [0, 0.26, 0.13], [0, 0.2, 0.15]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(c, 24, 0.012, 10), m), lever = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.07, 4, 8), m); lever.position.set(0.05, 0.07, 0); lever.rotation.z = -1.1; g.add(pipe, lever); g.traverse((o) => (o.castShadow = true));
    const top = y + 0.2, len = top - drain, water = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, len, 10), this.t.assets.plain('#dff1fb', 0.05, 0, true, { transparent: true, opacity: 0.55, depthWrite: false })); water.position.set(0, 0.2 - len / 2, 0.15); water.visible = false; g.add(water);
    r += this.t.physics.turn; g.position.copy(this.at(x, y, z)); g.rotation.y = r; this.t.scene.add(g); const T = { on: false, water, far: !!this.t.owner }; this.taps.push(T);
    this.t.add({ id: 'robinet-' + id, pos: g.position.clone().add(new THREE.Vector3(Math.sin(r) * 0.07, 0.17, Math.cos(r) * 0.07)), label: () => (T.on ? 'Fermer' : 'Ouvrir') + ' le robinet', use: () => { T.on = water.visible = !T.on; lever.rotation.z = T.on ? -0.3 : -1.1; this.waterSound(); if (T.on) onOpen?.(); } });
    return T;
  }
  private waterSound() { this.t.sound.setShower(Math.max(this.neighbourWater, this.shower.on || this.taps.some((k) => k.on && !k.far) ? 1 : this.bath?.on ? this.bath.flow : 0)); }
  waterChanged() { this.waterSound(); }
  private neighbourWater = 0;
  /** Eau qui coule chez les voisins : volume selon la distance. */
  hearWater(v: number) { if (Math.abs(v - this.neighbourWater) > 0.03 || (!v && this.neighbourWater)) { this.neighbourWater = v; this.waterSound(); } }

  // ---------- Salle de bain + toilettes ----------
  private bathroom(b: Builder) {
    const t = this.t, A = t.assets, cer = A.plain('#f7f8f8', 0.12, 0, true), oak = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.65 }), chrome = A.plain('#d5d7d9', 0.12, 1, true);
    // Meuble vasque (contre le mur ouest, x = 9.66)
    this.org(-0.6, -2.6); const vz = 1.7; b.box(oak, 9.9, 0.55, vz, 0.46, 0.5, 1.1, { solid: true }); b.box(cer, 9.9, 0.825, vz, 0.5, 0.05, 1.14);
    for (const s of [-1, 1]) b.box(A.plain('#2e2c2a', 0.4, 0.7, true), 10.136, 0.62, vz + s * 0.1, 0.012, 0.012, 0.14);
    const bowl = new THREE.LatheGeometry([[0, 0.02], [0.12, 0.025], [0.17, 0.07], [0.2, 0.12], [0.212, 0.12], [0.2, 0.05], [0.14, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
    this.mesh(bowl, A.plain('#f7f8f8', 0.12, 0, true, { side: THREE.DoubleSide }), 9.92, 0.85, vz); this.tap('lavabo', 9.7, 0.85, vz, Math.PI / 2, 0.87);
    t.add({ id: 'lavabo', pos: this.at(10.02, 0.92, vz), label: () => 'Se brosser les dents', use: () => this.g.player.timed('drink_idle', 4, () => { this.g.needs.add('hygiene', 18); this.g.hud.toast('Dents propres. Haleine fraîche !'); }) });
    // Miroir : vrai reflet
    this.mirror = new Reflector(new THREE.PlaneGeometry(1.0, 0.95), { textureWidth: 768, textureHeight: 730, clipBias: 0.003, color: 0xb4baba, multisample: 2 });
    this.mirror.position.copy(this.at(9.688, 1.6, vz)); this.mirror.rotation.y = Math.PI / 2; t.scene.add(this.mirror);
    this.mirrorPlain = this.mesh(new THREE.PlaneGeometry(1.0, 0.95), A.plain('#c9d2d4', 0.03, 1, true), 9.687, 1.6, vz, Math.PI / 2);
    b.box(A.plain('#2e2c2a', 0.4, 0.7, true), 9.67, 1.6, vz, 0.025, 1.0, 1.05);
    t.item('nettoyant', 'multi_cleaner_bottle', { label: 'le produit ménager', mass: 0.5 }, 9.85, 0.86, 2.13);
    // Douche (angle nord-est)
    this.org(0, -3);
    const gl = (this.shower.fog = new THREE.MeshStandardMaterial({ color: '#dfeef2', roughness: 0.2, transparent: true, opacity: 0.13, depthWrite: false })); A.insideMats.add(gl); this.shower.steam = new Steam(t.scene, 34, 0.5); this.shower.steam.pos.set(12.3, 2.12, -2.5);
    const cg = new THREE.PlaneGeometry(1, 1.92, 60, 4), cp = cg.attributes.position; for (let i = 0; i < cp.count; i++) { cp.setZ(i, Math.sin(cp.getX(i) * 62) * 0.025); cp.setX(i, cp.getX(i) - 0.5); } cg.computeVertexNormals(); // rideau de douche, accroché au mur
    this.shower.curtain = this.mesh(cg, A.mat('rough_linen', { size: 0.5, flat: true, color: '#e6edf0', inside: true, side: THREE.DoubleSide }), 12.98, 1.07, 1.0); this.shower.curtain.scale.x = 0.16; b.box(chrome, 12.5, 2.04, 1.0, 1.0, 0.02, 0.02);
    b.box(cer, 12.5, 0.04, 0.5, 1.0, 0.08, 1.0, { solid: true });
    const pane = (x: number, z: number, sx: number, sz: number) => { this.mesh(new THREE.BoxGeometry(sx, 1.95, sz), gl, x, 1.06, z).castShadow = false; t.physics.staticBox(x, 1.06, z, sx + 0.02, 1.95, sz + 0.02); };
    pane(12.0, 0.5, 0.01, 1.0); b.box(chrome, 12.0, 2.04, 0.5, 0.02, 0.02, 1.0); b.box(chrome, 12.0, 1.06, 1.0, 0.02, 1.96, 0.02);
    b.box(chrome, 12.96, 1.3, 0.5, 0.02, 1.5, 0.02); b.box(chrome, 12.8, 2.06, 0.5, 0.34, 0.02, 0.02); this.mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.014, 32), chrome, 12.62, 2.04, 0.5);
    t.add({ id: 'douche', pos: this.at(12.6, 1.2, 0.55), reach: 2, sight: false, label: () => (this.g.player.free ? 'Prendre une douche' : null), use: () => this.takeShower() });
    const n = 700, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = 12.62 + (Math.random() - 0.5) * 0.3; pos[i * 3 + 1] = Math.random() * 2; pos[i * 3 + 2] = -2.5 + (Math.random() - 0.5) * 0.3; }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.shower.drops = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#cfe6f2', size: 0.012, transparent: true, opacity: 0.6, depthWrite: false })); this.shower.drops.visible = false; t.scene.add(this.shower.drops);
    this.shower.shade = new ShadowPlay(0.98, 1.94); this.shower.shade.place(new THREE.Vector3(11.99, 1.06, -2.5), new THREE.Vector3(-1, 0, 0)); t.scene.add(this.shower.shade.mesh);
    this.org(); this.bath = new Bath(this.g, t, this); this.bath.build(b);
    // Baignoire (contre le mur est)
    this.org(0, -2.2);
    const s = new THREE.Shape(); const rr = (sh: THREE.Shape | THREE.Path, w: number, h: number, r: number) => { sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); sh.lineTo(w / 2, h / 2 - r); sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); sh.lineTo(-w / 2 + r, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); sh.lineTo(-w / 2, -h / 2 + r); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); };
    rr(s, 0.74, 1.7, 0.12); const hole = new THREE.Path(); rr(hole, 0.58, 1.5, 0.2); s.holes.push(hole);
    this.mesh(new THREE.ExtrudeGeometry(s, { depth: 0.54, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, curveSegments: 14 }), cer, 12.6, 0.01, 2.55, 0, -Math.PI / 2); b.box(cer, 12.6, 0.12, 2.55, 0.6, 0.04, 1.52); t.physics.staticBox(12.6, 0.07, 2.55, 0.74, 0.14, 1.7);
    for (const [x, z, sx, sz] of [[12.26, 2.55, 0.07, 1.7], [12.94, 2.55, 0.07, 1.7], [12.6, 1.74, 0.74, 0.08], [12.6, 3.36, 0.74, 0.08]]) t.physics.staticBox(x, 0.28, z, sx, 0.56, sz);
    this.tub.tap = this.tap('baignoire', 12.92, 0.56, 2.55, -Math.PI / 2, 0.16);
    const wm = A.plain('#a9d6e6', 0.04, 0, true, { transparent: true, opacity: 0.6, depthWrite: false }); this.tub.water = this.mesh(new THREE.PlaneGeometry(0.62, 1.54), wm, 12.6, 0.15, 2.55, 0, -Math.PI / 2); this.tub.water.castShadow = false; this.tub.water.visible = false; this.tub.c.copy(this.at(12.6, 0, 2.55));
    t.add({ id: 'bonde', pos: this.at(12.6, 0.3, 2.2), label: () => (this.tub.level > 0.02 && !this.tub.drain ? 'Vider la baignoire' : null), use: () => { this.tub.drain = true; t.sound.flush(); } });
    t.item('canard', 'rubber_duck_toy', { label: 'le canard en plastique', mass: 0.15, play: 'duck' }, 12.6, 0.16, 2.9, -1, { scale: 0.7 });
    this.org(-0.5, -3); t.furniture('panier-linge', 'wicker_basket_02', 'le panier à linge', 2, 11.6, 0, 0.3, 0, { scale: 1.7, only: /base/ });
    this.org(); this.rug(11.5, -1.3, 0.8, 0.55, '#e9edf0');
    b.box(A.mat('terry_cloth', { size: 0.4, flat: true, color: '#b7c6cc', inside: true }), 12.985, 1.35, 1.8, 0.03, 0.8, 0.45);
    // Toilettes
    this.org(-0.8, -3); const tx = 8.9; const seat = this.toilet(b, tx);
    t.add({ id: 'toilettes', pos: this.at(tx, 0.5, 0.45), reach: 1.8, sight: false, label: () => (this.g.player.free ? 'Utiliser les toilettes' : null), use: () => { this.g.player.sit(seat.clone(), 0, 'wc'); this.g.needs.set('vessie', 100); } });
    this.mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 24), A.mat('rough_linen', { size: 0.5, flat: true, color: '#fff', inside: true }), 8.13, 0.75, 0.7, 0, Math.PI / 2);
    t.add({ id: 'chasse', pos: this.at(tx, 0.86, 0.13), label: () => 'Tirer la chasse', use: () => t.sound.flush() });
  }

  /** Cuvette + réservoir contre le mur du fond (z = 0 dans le repère courant). */
  toilet(b: Builder, tx: number) {
    const t = this.t, A = t.assets, cer = A.plain('#f7f8f8', 0.12, 0, true), chrome = A.plain('#d5d7d9', 0.12, 1, true);
    b.box(cer, tx, 0.62, 0.13, 0.4, 0.38, 0.17); b.box(cer, tx, 0.82, 0.13, 0.42, 0.025, 0.19); this.mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 20), chrome, tx, 0.84, 0.13);
    const cup = new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.12, 0.12], [0.15, 0.24], [0.2, 0.34], [0.205, 0.39], [0.16, 0.39], [0.12, 0.28], [0, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
    const seat = this.at(tx, 0.42, 0.42), cu = this.mesh(cup, cer, tx, 0, 0.47); cu.scale.set(0.92, 1, 1.28); b.box(cer, tx, 0.2, 0.17, 0.24, 0.4, 0.22);
    const lid = this.mesh(new THREE.TorusGeometry(0.165, 0.028, 12, 40), cer, tx, 0.4, 0.47, 0, Math.PI / 2); lid.scale.set(0.95, 1.28, 0.5);
    const up = this.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.018, 40), cer, tx, 0.64, 0.245, 0, Math.PI / 2 - 0.1); up.scale.set(0.9, 1, 1.15);
    t.physics.staticBox(tx, 0.2, 0.42, 0.36, 0.4, 0.6); t.physics.staticBox(tx, 0.6, 0.13, 0.42, 0.5, 0.2);
    return seat;
  }

  private takeShower() {
    const p = this.g.player, S = this.shower; if (!p.free) return; if (this.g.settings.shower !== 'automatique') { this.bath.start(); return; } p.drop(); this.g.robe(false); S.drops.geometry.setDrawRange(0, Infinity); S.on = true; S.t = 0; this.waterSound(); this.t.sound.whoosh();
    p.warp(new THREE.Vector3(12.5, 0.09, -2.5), 0.35); p.eye = { from: new THREE.Vector3(10.05, 1.4, -2.3), to: new THREE.Vector3(12, 1.16, -2.47) };
    const w = new Wash(p.char, 0.35, () => this.t.sound.splash()); p.gestures = (dt) => { p.facing = w.update(dt, p.facing); };
    p.timed('idle_breathe_01', w.secs, () => { w.stop(); this.endShower(); this.g.needs.set('hygiene', 100); this.g.robe(true); p.warp(new THREE.Vector3(11.4, 0.02, -1.5), 0.4); this.g.hud.toast('Une bonne douche, ça réveille. Ton armoire est dans ta chambre pour te rhabiller.'); });
  }
  private endShower() { const p = this.g.player; this.shower.on = this.shower.drops.visible = false; p.eye = p.gestures = p.char.lookAt = null; this.waterSound(); }

  /** Une télé chez les voisins affiche le même programme. */
  otherTv = false;
  tub = { tap: null as unknown as { on: boolean }, water: null as unknown as THREE.Mesh, level: 0, drain: false, c: new THREE.Vector3() };
  /** Rideaux qui coulissent (à la maison, chez les voisins et à l'hôtel). */
  rideaux(dt: number) {
    for (const c of this.curtains) if (c.k !== c.to) { // rideaux qui coulissent
      c.k += Math.sign(c.to - c.k) * Math.min(Math.abs(c.to - c.k), dt * 1.4); const e = c.k * c.k * (3 - 2 * c.k);
      for (const s of c.sides) { const u = s.from + (s.to - s.from) * e; s.m.scale.x = 1 + (s.wide - 1) * e; if (s.axis === 'x') s.m.position.x = s.pos.x = u; else s.m.position.z = s.pos.z = u; }
    }
  }
  update(dt: number) {
    this.rideaux(dt);
    // Baignoire : elle se remplit, se vide, et les objets légers flottent
    const T = this.tub; if (T.tap.on && !T.drain) T.level = Math.min(0.32, T.level + dt * 0.018); if (T.drain) { T.level = Math.max(0, T.level - dt * 0.05); if (T.level === 0) T.drain = false; }
    T.water.visible = T.level > 0.005; T.water.position.y = 0.145 + T.level;
    if (T.water.visible) for (const i of this.t.items) if (!i.held && !i.eaten && !i.fixed && i.mass < 2 && Math.abs(i.aim.x - T.c.x) < 0.32 && Math.abs(i.aim.z - T.c.z) < 0.78 && i.aim.y - i.half.y * 0.6 < T.water.position.y) { const l = i.body.linvel(); i.body.setLinvel({ x: l.x * 0.96, y: THREE.MathUtils.clamp((T.water.position.y - i.aim.y + i.half.y * 0.6) * 5, -0.4, 0.8), z: l.z * 0.96 }, true); }
    const m = this.g.clock.minutes, a = ((m / 720) % 1) * Math.PI * 2, mm = ((m / 60) % 1) * Math.PI * 2;
    for (const c of this.clockHands) { c.h.rotation.z = -a; c.m.rotation.z = -mm; if (c.s) c.s.rotation.z = -(((m * 60) / 60) % 1) * Math.PI * 2; }
    const S = this.shower; S.k += ((S.on || this.bath.on ? 1 : 0) - S.k) * (1 - Math.exp(-dt * 5)); S.shade.update(this.g.view.gl, this.g.player.char, S.on ? S.k : 0, 1.25 / this.g.light.exposure, dt); S.curtain.scale.x = 0.16 + S.k * 0.82; S.steam.on = S.on && S.t > 1.5; this.bath.update(dt); S.steam.update(dt);
    if (S.on) { S.t += dt; this.g.needs.add('hygiene', dt * 14); if (this.g.player.state !== 'busy') this.endShower(); }
    if (this.shower.on) { this.shower.drops.visible = true; const p = this.shower.drops.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * 5; if (y < 0.09) y += 1.94; p.setY(i, y); } p.needsUpdate = true; }
    this.tv.mat.emissiveIntensity = this.tv.on ? 1.5 : 0;
    if ((this.tv.on || this.otherTv) && (this.tv.t += dt) > 0.08) { this.tv.t = 0; this.drawTv(); }
    const near = this.g.view.quality !== 'basse' && !this.bath.on && this.g.room?.name === 'Salle de bain'; // le reflet coûte cher : actif seulement dans la pièce
    this.mirror.visible = near; this.mirrorPlain.visible = !near;
    const radio = this.t.items.find((i) => i.id === 'poste'); if (radio) this.music.pos.copy(radio.aim).add(new THREE.Vector3(0, 0.12, 0));
  }

  private drawTv() {
    const c = this.tv.canvas.getContext('2d')!, s = performance.now() / 1000, scene = Math.floor(s / 9) % 3;
    if (scene === 0) { // match de foot
      c.fillStyle = '#2f7d3b'; c.fillRect(0, 0, 512, 288); for (let i = 0; i < 8; i += 2) { c.fillStyle = '#35893f'; c.fillRect(i * 64, 0, 64, 288); }
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(20, 20, 472, 248); c.beginPath(); c.moveTo(256, 20); c.lineTo(256, 268); c.arc(256, 144, 40, -Math.PI / 2, Math.PI * 1.5); c.stroke();
      for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#e33' : '#24f'; c.beginPath(); c.arc(256 + Math.sin(s * 0.5 + i * 2.1) * 190, 144 + Math.cos(s * 0.7 + i * 1.3) * 100, 6, 0, 7); c.fill(); }
      c.fillStyle = '#fff'; c.beginPath(); c.arc(256 + Math.sin(s * 1.1) * 180, 144 + Math.sin(s * 1.7) * 90, 4, 0, 7); c.fill();
    } else if (scene === 1) { // journal
      const g = c.createLinearGradient(0, 0, 512, 288); g.addColorStop(0, '#0b2b5c'); g.addColorStop(1, '#4a7fc4'); c.fillStyle = g; c.fillRect(0, 0, 512, 288);
      c.fillStyle = '#d9a07c'; c.beginPath(); c.arc(256, 110 + Math.sin(s * 5) * 2, 34, 0, 7); c.fill(); c.fillStyle = '#20242c'; c.fillRect(206, 142, 100, 90); c.fillStyle = '#b3162b'; c.fillRect(0, 226, 512, 40); c.fillStyle = '#fff'; c.font = 'bold 22px sans-serif'; c.fillText('INFO  ' + this.g.clock.label + '  —  Beau temps sur la ville', 16 - ((s * 30) % 40), 253);
    } else { // dessin animé abstrait
      for (let i = 0; i < 9; i++) { c.fillStyle = `hsl(${(s * 40 + i * 40) % 360} 75% 55%)`; c.fillRect(i * 57, 0, 58, 288); }
      c.fillStyle = '#ffd23c'; c.beginPath(); c.arc(256, 160 - Math.abs(Math.sin(s * 4)) * 60, 50, 0, 7); c.fill(); c.fillStyle = '#222'; c.fillRect(236, 140 - Math.abs(Math.sin(s * 4)) * 60, 8, 14); c.fillRect(268, 140 - Math.abs(Math.sin(s * 4)) * 60, 8, 14);
    }
    this.tv.tex.needsUpdate = true;
  }
}
