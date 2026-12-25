// Les maisons des voisins : intérieur complet + « points d'activité » (où cuisiner, manger, dormir, se laver...).
import * as THREE from 'three';
import { Builder, type Hole } from './builder';
import { Door, type Item, type Things } from './things';
import { GUEST_ROOMS, type House, type Room } from './house';
import { G, groups, RAPIER } from '../core/physics';
import type { Lighting, Lamp } from '../render/lighting';
import type { Game } from '../game';
import { BACK } from './street';
import { Steam } from '../render/steam';

export type SpotKind = 'dormir' | 'cuisiner' | 'manger' | 'canape' | 'wc' | 'douche' | 'laver' | 'armoire' | 'frigo' | 'evier' | 'sport' | 'causer' | 'porte';
/** Point d'activité : où se tenir, où regarder, sur quel meuble, et à qui il est réservé. */
export type Spot = { id: string; kind: SpotKind; pos: THREE.Vector3; face: number; who?: string; on?: Item;
  /** Où se placer avant de s'installer (au bord du lit, devant la chaise). */
  near?: THREE.Vector3 };
export type PrivateRoom = { id: 'douche' | 'wc'; door: Door; room: Room; busy: string | null; /** Voyant du verrou : vert = libre, rouge = occupé. */ light: THREE.Mesh };

const H = 2.6, CELL = 0.2;
/** Pour l'instant on entre partout librement. Mets « false » pour qu'il faille toquer et être invité. */
export const FREE_ENTRY = true;
/** Se repérer dans la maison et trouver son chemin entre les meubles. */
class Grid {
  private nx = Math.ceil(12 / CELL); private nz = Math.ceil(9 / CELL); private open = new Uint8Array(this.nx * this.nz); private stamp = '?';
  /** (x, z) : coin de la maison dans le monde. */
  constructor(private t: Things, private x: number, private z: number) {}
  private id(x: number, z: number) { const i = Math.floor((x - this.x) / CELL), j = Math.floor((z - this.z) / CELL); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  private center(k: number) { return new THREE.Vector3(this.x + ((k % this.nx) + 0.5) * CELL, 0, this.z + (Math.floor(k / this.nx) + 0.5) * CELL); }
  /** Recalcule la carte si un meuble a bougé. */
  refresh() {
    let s = ''; for (const i of this.t.items) if (i.heavy && !i.fixed && !i.eaten && !i.held && i.aim.x > this.x && i.aim.x < this.x + 12 && i.aim.z > this.z && i.aim.z < this.z + 9) s += i.id + i.aim.x.toFixed(1) + i.aim.z.toFixed(1);
    if (s === this.stamp) return; this.stamp = s; const w = this.t.physics.world, cap = new RAPIER.Capsule(0.55, 0.19), q = { x: 0, y: 0, z: 0, w: 1 };
    for (let k = 0; k < this.open.length; k++) { const c = this.center(k); this.open[k] = w.intersectionWithShape({ x: c.x, y: 0.95, z: c.z }, q, cap, undefined, groups(0xffff, G.STATIC | G.ITEM), undefined, undefined, (col) => { const i = this.t.byCollider(col.handle); return !i || (i.heavy && !i.held); }) ? 0 : 1; }
  }
  private nearest(p: THREE.Vector3) { let b = -1, d = Infinity; for (let k = 0; k < this.open.length; k++) if (this.open[k]) { const c = this.center(k), e = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (e < d) { d = e; b = k; } } return b; }
  private clear(a: THREE.Vector3, b: THREE.Vector3, avoid: THREE.Vector3 | null) { const n = Math.ceil(a.distanceTo(b) / 0.08); for (let i = 0; i <= n; i++) { const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n, k = this.id(x, z); if (k < 0 || !this.open[k] || (avoid && Math.hypot(x - avoid.x, z - avoid.z) < 0.64)) return false; } return true; }
  /** Chemin le plus court (A*). null si c'est vraiment bouché. */
  route(from: THREE.Vector3, to: THREE.Vector3, avoid: THREE.Vector3 | null = null): THREE.Vector3[] | null {
    this.refresh(); const s = this.nearest(from), e = this.nearest(to); if (s < 0 || e < 0) return null; const end = this.center(e); if (end.distanceTo(new THREE.Vector3(to.x, 0, to.z)) > 0.9) return null;
    const g = new Map([[s, 0]]), prev = new Map<number, number>(), open = new Map([[s, 0]]), done = new Set<number>(), h = (k: number) => this.center(k).distanceTo(end);
    while (open.size) {
      let c = -1, best = Infinity; for (const [k, f] of open) if (f < best) { best = f; c = k; } if (c === e) break; open.delete(c); done.add(c); const cx = c % this.nx, cz = Math.floor(c / this.nx);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue; const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= this.nx || z >= this.nz) continue; const k = z * this.nx + x; if (!this.open[k] || done.has(k) || (dx && dz && (!this.open[cz * this.nx + x] || !this.open[z * this.nx + cx]))) continue;
        const p = this.center(k); if (avoid && k !== e && Math.hypot(p.x - avoid.x, p.z - avoid.z) < 0.64) continue;
        const d = g.get(c)! + Math.hypot(dx, dz) * CELL; if (d < (g.get(k) ?? Infinity)) { g.set(k, d); prev.set(k, c); open.set(k, d + h(k)); }
      }
    }
    if (e !== s && !prev.has(e)) return null; const r: THREE.Vector3[] = []; for (let c: number | undefined = e; c !== undefined; c = prev.get(c)) r.unshift(this.center(c));
    const out = [r[0]]; for (let i = 0; i < r.length - 1; ) { let j = r.length - 1; while (j > i + 1 && !this.clear(r[i], r[j], avoid)) j--; out.push(r[j]); i = j; } if (out.length > 1) out.shift(); return out;
  }
}

/** Style et habitants d'une maison. */
export type HomeStyle = {
  id: string; /** préfixe des objets */ k: string; name: string; x: number; z: number; /** tournée d'un demi-tour (côté parc) */ flip?: boolean;
  /** Chambre de gauche, puis de droite. who absent = pièce libre. */
  rooms: [{ who?: string; name: string; use?: Extra }, { who?: string; name: string; use?: Extra }];
  walls: [string, string, string, string]; kitchen: string; fridge: string; beds: [string, string]; rug: string; floor: string; sofa: 'cuir' | 'fauteuils'; pets?: boolean;
};
/** À quoi sert la deuxième pièce quand on vit seul. */
export type Extra = 'chambre' | 'bibliotheque' | 'musique' | 'atelier' | 'studio' | 'amis';
export const de = (n: string) => (/^[AEIOUYÉH]/i.test(n) ? 'd’' : 'de ') + n;

export const HOMES: HomeStyle[] = [
  { id: 'diallo', k: 'k-', name: 'Chez Karim et Léna', x: 18.6, z: 1.5, rooms: [{ who: 'karim', name: 'Karim' }, { who: 'lena', name: 'Léna' }], walls: ['#efe9dd', '#e3cdb0', '#b9c8cf', '#dcc3bb'], kitchen: '#c9b79a', fridge: '#a9b7b4', beds: ['#4d5d49', '#9a6a72'], rug: '#b98f73', floor: 'rectangular_parquet', sofa: 'cuir' },
  { id: 'martin', k: 'mo-', name: 'Chez Monique', x: -25.5, z: 1.5, rooms: [{ who: 'monique', name: 'Monique' }, { name: 'Monique', use: 'amis' }], walls: ['#f2ead8', '#d9c9a3', '#d8b9b4', '#c7d0b4'], kitchen: '#e6dcc4', fridge: '#e9e2cf', beds: ['#a4545c', '#7d8f6a'], rug: '#8e3f3c', floor: 'herringbone_parquet', sofa: 'fauteuils', pets: true },
  { id: 'petit', k: 'ju-', name: 'Chez Jules', x: 32, z: 1.5, rooms: [{ who: 'jules', name: 'Jules' }, { name: 'Jules', use: 'musique' }], walls: ['#e9ecec', '#c3cfd6', '#8fa3b5', '#b9a7c4'], kitchen: '#4a5a66', fridge: '#c6483c', beds: ['#d08a3a', '#555555'], rug: '#3d5a73', floor: 'laminate_floor_02', sofa: 'cuir' },
  { id: 'roche', k: 'cl-', name: 'Chez Claire', x: -20, z: 40.5, flip: true, rooms: [{ who: 'claire', name: 'Claire' }, { name: 'Claire', use: 'atelier' }], walls: ['#f4f2ee', '#e6e1d8', '#cbd5cf', '#eae6dd'], kitchen: '#f1efea', fridge: '#dfe3e4', beds: ['#c9b8a0', '#888888'], rug: '#d8cfc0', floor: 'laminate_floor_02', sofa: 'fauteuils' },
  { id: 'moreau', k: 'he-', name: 'Chez Henri', x: 17, z: 40.5, flip: true, rooms: [{ who: 'henri', name: 'Henri' }, { name: 'Henri', use: 'bibliotheque' }], walls: ['#e8dfcb', '#b8a98c', '#a9b39a', '#9c7f66'], kitchen: '#8a6a4a', fridge: '#d9d3c2', beds: ['#3b4f6b', '#777777'], rug: '#6b3a32', floor: 'herringbone_parquet', sofa: 'cuir' },
  { id: 'lopez', k: 'so-', name: 'Chez Sofia', x: 34.5, z: 40.5, flip: true, rooms: [{ who: 'sofia', name: 'Sofia' }, { name: 'Sofia', use: 'studio' }], walls: ['#fbf1e4', '#e8b48a', '#e9cf8e', '#d9dcdc'], kitchen: '#5f8f86', fridge: '#f0b23c', beds: ['#c8553d', '#999999'], rug: '#d98f4e', floor: 'rectangular_parquet', sofa: 'fauteuils' },
];

/** Toutes les maisons du quartier. */
export class Homes {
  list: Home[];
  constructor(private g: Game, t: Things, light: Lighting, private house: House) { this.list = HOMES.map((o) => new Home(g, t, light, house, o)); }
  of(id: string) { return this.list.find((h) => h.id === id)!; }
  inside(p: THREE.Vector3) { return this.list.some((h) => h.inside(p)); }
  welcome() { const h = this.list.find((k) => k.inside(this.g.player.pos)); if (h) h.invited = true; }
  update(dt: number) { let w = 0; for (const h of this.list) w = Math.max(w, h.update(dt)); this.house.hearWater(w); this.house.otherTv = this.list.some((h) => h.tv.on && h.near); }
}

export class Home {
  spots: Spot[] = []; taken = new Map<string, string>(); privates: PrivateRoom[] = []; doors: Door[] = []; lamps: { lamp: Lamp; room: string }[] = [];
  group = new THREE.Group(); grid: Grid; steam: Steam; pan: Steam; front!: Door; blankets = new Map<string, THREE.Mesh>(); tables: Record<string, THREE.Vector3> = {};
  tv = { on: false, mat: null as unknown as THREE.MeshStandardMaterial, item: null as unknown as Item, pos: new THREE.Vector3() }; private tvLamp!: Lamp;
  stoveMat!: THREE.MeshStandardMaterial; stove = new THREE.Vector3(); sinkWater!: { on: boolean; water: THREE.Mesh };
  /** Vrai quand un habitant t'a fait entrer. */
  invited = false; showerOn = false;
  near = true; private deco = new THREE.Group();
  get id() { return this.o.id; }
  /** Sens de la rue : +1 (z croissant) ou -1 (maisons d'en face). */
  get out() { return this.o.flip ? -1 : 1; }

  constructor(private g: Game, private t: Things, private light: Lighting, private house: House, public o: HomeStyle) {
    const scene = t.scene, first = t.items.length; t.scene = house.into = this.group; t.owner = o.rooms[0].who; scene.add(this.group);
    const b = new Builder(this.group, t.assets, t.physics);
    this.shell(b); this.living(); this.kitchen(b); this.bedrooms(); this.bath(b); house.org(); b.flush();
    // Les murs restent visibles de loin par les fenêtres ; les meubles seulement de près.
    for (const c of [...this.group.children]) if (t.items.some((i) => i.obj === c)) this.deco.add(c); this.group.add(this.deco);
    t.scene = house.into = scene; t.owner = undefined; void first;
    this.grid = new Grid(t, o.x, o.z); this.steam = new Steam(this.group, 26, 0.5); this.pan = new Steam(this.group, 8, 0.12);
    this.front = t.doors.find((d) => d.id === 'voisin-' + this.id)!;
    t.add({ id: o.id === 'diallo' ? 'porte-karim' : 'porte-' + o.id, pos: this.front.handle, reach: 1.8, label: () => (FREE_ENTRY || this.inside(g.player.pos) || this.welcome || this.front.open ? (this.front.open ? 'Fermer' : 'Ouvrir') + ' la porte' : null), use: () => this.front.toggle() });
  }
  /** Le joueur peut-il entrer librement ? */
  get welcome() { return FREE_ENTRY || this.invited; }
  /** Place le repère dans le coin de cette maison. */
  private org(dz = 0) { const o = this.o; if (o.flip) this.house.org(o.x + 12, o.z + 9 - dz, true); else this.house.org(o.x, o.z + dz); }
  /** Position par rapport à une porte intérieure : x le long du mur, z > 0 côté couloir (même sens dans les maisons retournées). */
  fromDoor(d: Door, p: THREE.Vector3) { const c = d.pivot.position, s = this.out; return { x: (p.x - c.x) * s - 0.43, z: (p.z - c.z) * s }; }
  /** Le joueur est-il dans l'ouverture ou juste devant ? */
  playerAt(d: Door, r = 1.2) { const q = this.fromDoor(d, this.g.player.pos); return Math.hypot(q.x, q.z) < r; }
  private world(x: number, z: number) { const o = this.o; return o.flip ? new THREE.Vector3(o.x + 12 - x, 0, o.z + 9 - z) : new THREE.Vector3(o.x + x, 0, o.z + z); }
  /** Endroit où l'habitant t'accueille. */
  get hall() { return this.world(6.9, 6.8); }
  inside(p: THREE.Vector3) { const q = this.world(0, 0), s = this.o.flip ? -1 : 1, x = (p.x - q.x) * s, z = (p.z - q.z) * s; return x > 0.1 && x < 11.9 && z > 0.1 && z < 8.85; }
  roomOf(p: THREE.Vector3) { return GUEST_ROOMS.find((r) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1) ?? null; }
  private spot(id: string, kind: SpotKind, x: number, z: number, face: number, o: { who?: string; on?: Item; y?: number; near?: [number, number] } = {}) { const s: Spot = { id, kind, pos: this.house.at(x, o.y ?? 0, z), face: face + this.t.physics.turn, who: o.who, on: o.on }; if (o.near) s.near = this.house.at(o.near[0], 0, o.near[1]); if (o.on) this.t.link(o.on, s.pos, ...(s.near ? [s.near] : [])); this.spots.push(s); return s; }
  usable(s: Spot) { return !s.on || (s.on.upright && !s.on.held && !s.on.eaten); }

  private shell(b: Builder) {
    const A = this.t.assets, h = this.house, P = this.t.physics; this.org();
    const paint = (c: string) => A.mat('painted_plaster_wall', { size: 2.2, flat: true, color: c, inside: true, normal: 0.35, rough: 0.95 }), [white, warm, blue, rose] = this.o.walls.map(paint), tiles = A.mat('long_white_tiles', { size: 1.6, inside: true, rough: 0.5 });
    const wood = A.mat(this.o.floor, { size: 2, inside: true, rough: 0.7 }), til = A.mat('interior_tiles', { size: 1.8, inside: true, rough: 0.55 });
    const R = (name: string, x0: number, x1: number, z0: number, z1: number, floor: 'wood' | 'tile') => { const p = this.world(x0, z0), q = this.world(x1, z1), r: Room = { name, x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), z0: Math.min(p.z, q.z), z1: Math.max(p.z, q.z), floor }; GUEST_ROOMS.push(r); return r; };
    const [r1, r2] = this.o.rooms, own = de(r1.name), title = (r: { who?: string; name: string; use?: Extra }) => (r.who ? 'Chambre ' + de(r.name) : { chambre: 'Chambre', bibliotheque: 'Bibliothèque ', musique: 'Salle de musique ', atelier: 'Atelier ', studio: 'Studio photo ', amis: 'Chambre d’amis ' }[r.use!] + de(r.name));
    R(this.o.name, 0.1, 11.9, 4.5, 8.85, 'wood'); R(title(r1), 0.1, 4.36, 0.1, 4.5, 'wood'); const bath = R('Salle de bain ' + own, 4.36, 6.76, 0.1, 4.5, 'tile'), wc = R('Toilettes ' + own, 6.76, 8.06, 0.1, 4.5, 'tile'); R(title(r2), 8.06, 11.9, 0.1, 4.5, 'wood');
    const fl = (m: THREE.Material, x0: number, x1: number, z0: number, z1: number) => b.box(m, (x0 + x1) / 2, -0.05, (z0 + z1) / 2, x1 - x0, 0.1, z1 - z0, { shadow: false });
    fl(wood, 0.26, 7.4, 4.5, 8.74); fl(til, 7.4, 11.74, 4.5, 8.74); fl(wood, 0.26, 4.36, 0.26, 4.5); fl(til, 4.36, 8.06, 0.26, 4.5); fl(wood, 8.06, 11.74, 0.26, 4.5); fl(A.mat('brushed_concrete', { size: 1.6 }), 5.5, 6.5, 8.74, 9);
    P.staticBox(6, -0.25, 4.5, 12, 0.5, 9); b.box(paint('#f6f4ef'), 6, H + 0.05, 4.5, 11.5, 0.1, 8.5);
    // Faces intérieures des murs extérieurs
    const inner = (axis: 'x' | 'z', at: number, a: number, c: number, m: THREE.Material, holes: Hole[] = []) => { axis === 'x' ? this.wallAt(b, 'x', a, c, holes, m, at) : this.wallAt(b, 'z', a, c, holes, m, at); };
    const back = BACK.map((w) => ({ a: w[0], b: w[1], y0: w[2], y1: w[3] }));
    inner('x', 8.72, 0.26, 7.4, warm, [{ a: 1.1, b: 3.0, y0: 0.75, y1: 2.05 }, { a: 5.5, b: 6.5, y0: 0, y1: 2.1 }]); inner('x', 8.72, 7.4, 11.74, white, [{ a: 8.8, b: 10.9, y0: 0.75, y1: 2.05 }]);
    inner('x', 0.28, 0.26, 4.36, blue, [back[0]]); inner('x', 0.28, 4.36, 6.76, tiles); inner('x', 0.28, 6.76, 8.06, white); inner('x', 0.28, 8.06, 11.74, rose, [back[1]]);
    inner('z', 0.28, 0.26, 4.5, blue); inner('z', 0.28, 4.5, 8.74, warm); inner('z', 11.72, 0.26, 4.5, rose); inner('z', 11.72, 4.5, 8.74, white);
    // Cloisons
    const part = (axis: 'x' | 'z', at: number, a: number, c: number, neg: THREE.Material, pos: THREE.Material, holes: Hole[] = []) => { this.wallAt(b, axis, a, c, holes, neg, at - 0.03, 0.06); this.wallAt(b, axis, a, c, holes, pos, at + 0.03, 0.06); let cur = a; for (const o of holes) { this.solidWall(axis, cur, o.a, at, 0, H); this.solidWall(axis, o.a, o.b, at, o.y1, H); cur = o.b; } this.solidWall(axis, cur, c, at, 0, H); };
    const D = (a: number): Hole => ({ a, b: a + 0.95, y0: 0, y1: 2.08 }); // ouvertures vers la grande pièce
    part('x', 4.5, 0.26, 4.36, blue, warm, [D(3.2)]); part('x', 4.5, 4.36, 6.76, tiles, warm, [D(5.1)]); part('x', 4.5, 6.76, 8.06, white, white, [D(6.92)]); part('x', 4.5, 8.06, 11.74, rose, white, [D(8.35)]);
    part('z', 4.36, 0.26, 4.5, blue, tiles); part('z', 6.76, 0.26, 4.5, tiles, white); part('z', 8.06, 0.26, 4.5, white, rose); part('x', 2.3, 6.76, 8.06, white, white);
    // Portes
    const frame = A.plain('#f4f2ec', 0.5, 0, true);
    for (const [id, a, name, pr] of [['chambre', 3.2, 'porte', null], ['sdb', 5.1, 'porte', bath], ['wc', 6.92, 'porte', wc], ['chambre2', 8.35, 'porte', null]] as const) {
      const did = this.o.id === 'diallo' && id === 'chambre2' ? 'l-chambre' : this.o.k + id;
      for (const [u, w, y, hh] of [[a + 0.022, 0.044, 1.04, 2.08], [a + 0.928, 0.044, 1.04, 2.08], [a + 0.475, 0.95, 2.06, 0.044]]) b.box(frame, u, y, 4.5, w, hh, 0.14);
      for (const s of [-1, 1]) for (const [u, w, y, hh] of [[a - 0.03, 0.07, 1.07, 2.14], [a + 0.98, 0.07, 1.07, 2.14], [a + 0.475, 1.08, 2.115, 0.07]]) b.box(frame, u, y, 4.5 + s * 0.076, w, hh, 0.02);
      const lw = 0.854, d = this.t.door(new Door(did, P, this.t.sound, h.at(a + 0.048, 0.01, 4.5), P.turn, new THREE.Vector3(lw, 2.02, 0.045), h.leaf(lw, 2.02, '#efece4', false, false), 1.5, 1)); this.doors.push(d);
      const p: PrivateRoom | null = pr ? { id: id === 'sdb' ? 'douche' : 'wc', door: d, room: pr, busy: null, light: this.latch(d) } : null; if (p) this.privates.push(p);
      this.t.add({ id: 'porte-' + did, pos: d.handle, reach: 1.7, label: () => (p?.busy ? 'Toquer (occupé)' : (d.open ? 'Fermer la ' : 'Ouvrir la ') + name), use: () => { if (p?.busy) { this.t.sound.knock(); const n = this.g.npcs.list.find((k) => k.p.id === p.busy); setTimeout(() => n && this.g.hud.toast(`${n.p.name} : « ${p.id === 'wc' ? 'Occupé !' : 'Je suis sous la douche, deux minutes !'} »`), 700); } else d.toggle(this.g.player.pos); } });
    }
    // Fenêtres (en coordonnées du monde)
    const win = (z: number, dir: number, a: number, c: number, y0: number, y1: number, cur: boolean) => { const p = this.world(a, z), q = this.world(c, z); h.org(); h.window(b, 'x', p.z, this.o.flip ? -dir : dir, Math.min(p.x, q.x), Math.max(p.x, q.x), y0, y1, cur, 2, false); };
    win(8.74, 1, 1.1, 3.0, 0.75, 2.05, true); win(8.74, 1, 8.8, 10.9, 0.75, 2.05, false); for (const w of BACK) win(0.26, -1, w[0], w[1], w[2], w[3], true); this.org();
    // Plafonniers + interrupteurs
    const base = GUEST_ROOMS.length - 5;
    for (const [key, x, z, sx, sz, pw, room] of [['salon', 2.4, 6.7, 5.2, 8.69, 30, 0], ['cuisine', 8.8, 6.6, 6.8, 8.69, 26, 0], ['chambre', 2.2, 2.6, 3.0, 4.43, 20, 1], ['sdb', 5.6, 2.4, 4.95, 4.43, 18, 2], ['wc', 7.4, 3.3, 6.83, 4.0, 10, 3], ['chambre2', 10, 2.6, 9.5, 4.43, 20, 4]] as const) {
      const id = this.o.id === 'diallo' && key === 'chambre2' ? 'l-chambre' : this.o.k + key;
      this.t.prop('modern_ceiling_lamp_01', x, H - 1.17 * 0.55, z, 0, { scale: 0.55 }); const glow = A.plain('#fff6e6', 0.4, 0, true, { emissive: '#ffe2b8', emissiveIntensity: 0, name: id } as never); h.mesh(new THREE.SphereGeometry(0.105, 24, 16), glow, x, H - 1.17 * 0.55 + 0.23, z).castShadow = false;
      const lamp: Lamp = { id, pos: h.at(x, H - 0.66, z), color: '#ffd9a8', power: pw, on: false, glow: [glow], kind: 'room' }; this.light.lamps.push(lamp); this.lamps.push({ lamp, room: GUEST_ROOMS[base + room].name });
      const side = key === 'wc'; b.box(A.plain('#fbfaf6', 0.35, 0, true), sx, 1.12, sz, side ? 0.014 : 0.08, 0.08, side ? 0.08 : 0.014, { shadow: false }); this.t.add({ id: 'lampe-' + id, pos: h.at(sx, 1.12, sz), reach: 1.5, label: () => (lamp.on ? 'Éteindre' : 'Allumer') + ' la lumière', use: () => { lamp.on = !lamp.on; this.t.sound.click(); } });
    }
  }
  private wallAt(b: Builder, axis: 'x' | 'z', a: number, c: number, holes: Hole[], m: THREE.Material, at: number, t = 0.04) { b.wall(axis, a, c, 0, H, holes, [{ mat: m, at, t }]); }
  private solidWall(axis: 'x' | 'z', a: number, c: number, at: number, y0: number, y1: number) { if (c - a < 0.01) return; axis === 'x' ? this.t.physics.staticBox((a + c) / 2, (y0 + y1) / 2, at, c - a, y1 - y0, 0.12) : this.t.physics.staticBox(at, (y0 + y1) / 2, (a + c) / 2, 0.12, y1 - y0, c - a); }

  // ---------- Salon ----------
  private living() {
    const W = -Math.PI / 2, k = this.o.k, h = this.house, t = this.t, A = t.assets; this.org();
    h.rug(2.3, 6.7, 2.6, 2.8, this.o.rug);
    t.furniture(k + 'meuble-tele', 'modern_wooden_cabinet', 'le meuble télé', 28, 0.62, 0, 6.7, Math.PI / 2);
    this.tv.mat = new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.12, emissive: '#fff', emissiveMap: h.tv.tex, emissiveIntensity: 0 }); A.insideMats.add(this.tv.mat); const black = A.plain('#0c0c0d', 0.35, 0.3, true);
    const tv = (this.tv.item = h.kit(k + 'tele', 'la télé', 12, 0.54, 0.685, 6.7, 0, (q) => { q.box(black, 0, 0.515, 0, 0.035, 0.76, 1.3); q.box(black, 0, 0.075, 0, 0.03, 0.14, 0.12); q.box(black, 0.03, 0.0075, 0, 0.2, 0.015, 0.5); h.mesh(new THREE.PlaneGeometry(1.26, 0.71), this.tv.mat, 0.0185, 0.52, 0, Math.PI / 2); }, [[-0.02, 0.13, -0.65, 0.02, 0.9, 0.65], [-0.07, 0, -0.25, 0.13, 0.13, 0.25]], { fragile: true, onBreak: () => this.setTv(false) }));
    this.tv.pos.copy(h.at(0.6, 1.2, 6.7)); this.tvLamp = { id: k + 'tv', pos: h.at(0.85, 1.5, 6.7), color: '#9cc0ff', power: 3, on: false, glow: [], kind: 'small' }; this.light.lamps.push(this.tvLamp); t.link(tv, this.tv.pos, this.tvLamp.pos);
    t.add({ id: k + 'tv', pos: this.tv.pos, reach: 4, on: tv, label: () => (tv.eaten || tv.held ? null : (this.tv.on ? 'Éteindre' : 'Allumer') + ' la télé'), use: () => { this.setTv(!this.tv.on); t.sound.click(); } });
    const [r1, r2] = this.o.rooms, W1 = r1.who!, places: [string | undefined, number][] = [[W1, 6.2], [r2.who, 7.2]];
    if (this.o.sofa === 'cuir') {
      const sofa = t.furniture(k + 'canape', 'sofa_02', 'le canapé', 42, 4.0, 0, 6.7, -Math.PI / 2, { scale: 1.12 });
      for (const [i, z] of [6.2, 6.7, 7.2].entries()) h.seat(k + 'canape' + i, sofa, 3.87, 0.44, z, -Math.PI / 2);
      for (const [who, z] of places) if (who) this.spot('canape-' + who, 'canape', 3.87, z, -Math.PI / 2, { who, on: sofa, y: 0.44, near: [3.2, z] });
    } else for (const [i, z] of [5.95, 7.35].entries()) {
      const m = i ? 'mid_century_lounge_chair' : 'modern_arm_chair_01', c = t.furniture(k + 'fauteuil' + i, m, 'le fauteuil', 14, 3.95, 0, z, -Math.PI / 2), who = places[i][0];
      h.seat(k + 'fauteuil' + i, c, 3.87, 0.42, z, -Math.PI / 2); if (who) this.spot('canape-' + who, 'canape', 3.87, z, -Math.PI / 2, { who, on: c, y: 0.42, near: [3.15, z] });
    }
    t.furniture(k + 'table-basse', 'modern_coffee_table_01', 'la table basse', 11, 2.3, 0.018, 6.7); t.item(k + 'magazine', 'binder_notebook', { label: 'le carnet', mass: 0.4 }, 2.3, 0.43, 6.5, 0.4, { only: /closed/ }); t.item(k + 'vase', this.o.sofa === 'cuir' ? 'ceramic_vase_04' : 'ceramic_vase_02', { label: 'le vase', mass: 0.8, fragile: true }, 2.3, 0.42, 7.05);
    t.furniture(k + 'biblio', 'wooden_display_shelves_01', 'la bibliothèque', 24, 1.5, 0, 4.75, W); this.books('livres', 1.37, 0.791, 4.77, 0); if (this.o.id === 'moreau') this.books('livres2', 1.72, 1.166, 4.77, 0, 1);
    t.furniture(k + 'plante', 'potted_plant_01', 'la grande plante', 9, 0.75, 0, 8.25, 0.6); t.furniture(k + 'plante2', 'potted_plant_02', 'la plante', 7, 4.75, 0, 8.3, 1.4, { scale: 0.85 });
    h.frame('fancy_picture_frame_01', 0.312, 1.95, 5.35, Math.PI / 2, 1.1); h.frame('hanging_picture_frame_01', 2.7, 1.6, 4.572, 0, 1); h.wallClock(k + 'horloge', 6.4, 1.95, 4.575, 0); if (this.o.pets) { t.item(k + 'chat', 'concrete_cat_statue', { label: 'le chat en pierre', mass: 3 }, 0.75, 0.02, 5.2, 1.2); t.item(k + 'coussin', 'throw_pillows_01', { label: 'le coussin', mass: 0.35 }, 3.8, 0.52, 7.3, -1.4, { only: /pillow01/, scale: 0.85 }); }
    const oak = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.7 }), metal = A.plain('#26272a', 0.45, 0.8, true); // patère de l'entrée
    h.kit(k + 'patere', 'le portemanteau', 6, 7.15, 0, 8.35, 0, (q) => { q.box(metal, 0, 0.02, 0, 0.36, 0.04, 0.36); q.box(oak, 0, 0.9, 0, 0.045, 1.75, 0.045); for (const [a, c] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) q.box(oak, a, 1.62, c, a ? 0.2 : 0.03, 0.03, c ? 0.2 : 0.03); });
    this.spot('sport', 'sport', 5.6, 5.7, Math.PI); this.spot('causer-a', 'causer', 5.5, 6.6, Math.PI / 2); this.spot('causer-b', 'causer', 6.6, 6.6, -Math.PI / 2); this.spot('porte', 'porte', 6.3, 7.75, 0);
  }
  setTv(on: boolean) { if (on && (this.tv.item.eaten || this.tv.item.held)) return; this.tv.on = this.tvLamp.on = on; }

  // ---------- Cuisine ----------
  private kitchen(b: Builder) {
    const k = this.o.k, h = this.house, t = this.t, A = t.assets, P = t.physics; this.org();
    const face = A.plain(this.o.kitchen, 0.45, 0, true), top = A.mat('marble_01', { size: 1.4, inside: true, rough: 0.35 }), steel = A.plain('#c4c6c8', 0.25, 1, true), dark = A.plain('#22211f', 0.8, 0, true), wall = A.mat('rounded_square_tiled_wall', { size: 1.1, inside: true, rough: 0.5, color: '#e8efe9' });
    const unit = (z0: number, z1: number) => { const w = z1 - z0, z = (z0 + z1) / 2, x = 11.43; b.box(dark, x + 0.02, 0.05, z, 0.5, 0.1, w); b.box(face, x, 0.48, z, 0.58, 0.76, w); const n = Math.max(1, Math.round(w / 0.5)); for (let i = 0; i < n; i++) { const u = z0 + (w / n) * (i + 0.5); b.box(face, x - 0.3, 0.39, u, 0.022, 0.56, w / n - 0.012); b.box(face, x - 0.3, 0.76, u, 0.022, 0.15, w / n - 0.012); b.box(steel, x - 0.32, 0.79, u, 0.016, 0.012, 0.16); b.box(steel, x - 0.32, 0.55, u + (w / n / 2 - 0.06), 0.016, 0.16, 0.012); } P.staticBox(x, 0.45, z, 0.64, 0.9, w); };
    unit(5.45, 6.6); unit(7.1, 8.7); b.box(top, 11.41, 0.88, 7.9, 0.66, 0.04, 1.6);
    b.box(top, 11.41, 0.88, 5.58, 0.66, 0.04, 0.26); b.box(top, 11.41, 0.88, 6.44, 0.66, 0.04, 0.32); b.box(top, 11.15, 0.88, 6.0, 0.14, 0.04, 0.58); b.box(top, 11.68, 0.88, 6.0, 0.12, 0.04, 0.58); b.box(steel, 11.42, 0.866, 6.0, 0.42, 0.012, 0.58); // évier
    this.sinkWater = h.tap(k + 'evier', 11.67, 0.9, 6.0, -Math.PI / 2, 0.87, () => { this.g.needs.add('hygiene', 8); this.g.hud.toast('Mains propres.'); }); b.box(wall, 11.695, 1.15, 7.08, 0.016, 0.5, 3.25, { shadow: false });
    t.prop('electric_stove', 11.42, 0, 6.85, -Math.PI / 2, { solid: 'box' }); this.stoveMat = new THREE.MeshStandardMaterial({ color: '#1a1515', emissive: '#ff3a10', emissiveIntensity: 0, roughness: 0.6 }); A.insideMats.add(this.stoveMat); h.mesh(new THREE.TorusGeometry(0.06, 0.007, 8, 28), this.stoveMat, 11.29, 0.875, 6.73, 0, Math.PI / 2);
    this.stove.copy(h.at(11.29, 0.9, 6.73)); b.box(steel, 11.5, 1.66, 6.85, 0.44, 0.06, 0.52); b.box(steel, 11.6, 2.13, 6.85, 0.24, 0.9, 0.24);
    for (const [z0, z1] of [[5.45, 6.55], [7.2, 8.6]]) { b.box(face, 11.55, 1.95, (z0 + z1) / 2, 0.34, 0.7, z1 - z0, { solid: true }); const n = Math.round((z1 - z0) / 0.5); for (let i = 0; i < n; i++) { const w = (z1 - z0) / n, u = z0 + w * (i + 0.5); b.box(face, 11.37, 1.95, u, 0.02, 0.68, w - 0.012); b.box(steel, 11.355, 1.72, u + w / 2 - 0.05, 0.014, 0.14, 0.012); } }
    // Frigo avec une vraie porte
    const enamel = A.plain(this.o.fridge, 0.3, 0.1, true), in_ = A.plain('#f7f9fa', 0.4, 0, true), fx = 11.4, fz = 5.07, S = { solid: true };
    b.box(enamel, fx, 0.95, fz - 0.33, 0.62, 1.86, 0.04, S); b.box(enamel, fx, 0.95, fz + 0.33, 0.62, 1.86, 0.04, S); b.box(enamel, fx + 0.29, 0.95, fz, 0.04, 1.86, 0.66, S); b.box(enamel, fx, 1.86, fz, 0.62, 0.05, 0.7, S); b.box(enamel, fx, 0.05, fz, 0.62, 0.1, 0.7, S); for (const y of [0.55, 0.95, 1.35]) b.box(in_, fx, y, fz, 0.54, 0.014, 0.62, { solid: true, shadow: false });
    const fd = new THREE.Group(), dm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.84, 0.055), enamel); dm.position.set(0.35, 0.92, 0); dm.castShadow = true; const hd = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.03), steel); hd.position.set(0.64, 1.05, 0.045); fd.add(dm, hd);
    this.fridge = t.door(new Door(k + 'frigo', P, t.sound, h.at(fx - 0.345, 0.04, fz - 0.35), P.turn - Math.PI / 2, new THREE.Vector3(0.7, 1.84, 0.055), fd, 1.7, -1)); t.add({ id: k + 'frigo', pos: this.fridge.handle, reach: 1.8, label: () => (this.fridge.open ? 'Fermer' : 'Ouvrir') + ' le frigo', use: () => this.fridge.toggle() });
    t.item(k + 'citron', 'lemon', { label: 'le citron', food: 5, mass: 0.2 }, fx, 0.98, fz - 0.1); t.item(k + 'gateau', 'carrot_cake', { label: 'le gâteau', food: 38, mass: 0.4 }, fx, 1.37, fz);
    // Table à manger
    t.furniture(k + 'table', 'dining_table', 'la table', 24, 8.9, 0, 6.7, 0, { scale: 0.8 }); const ty = P.groundYAny(8.9, 6.7);
    for (const [i, [x, z, r, who]] of ([[8.45, 5.92, 0, this.o.rooms[0].who], [9.35, 5.92, 0, this.o.rooms[1].who], [8.45, 7.48, Math.PI, undefined], [9.35, 7.48, Math.PI, undefined]] as [number, number, number, string | undefined][]).entries()) { const c = t.furniture(k + 'chaise' + i, 'dining_chair_02', 'la chaise', 5, x, 0, z, r); h.seat(k + 'table' + i, c, x, 0.47, z, r); if (who) { this.spot('table-' + who, 'manger', x, z, r, { who, on: c, y: 0.47, near: [i ? x + 0.65 : x - 0.65, z] }); this.tables[who] = h.at(x, ty + 0.005, z + 0.5); } }
    t.item(k + 'bol', 'wooden_bowl_01', { label: 'le bol', mass: 0.4, hollow: true }, 8.9, ty + 0.01, 6.85); t.item(k + 'pomme', 'food_apple_01', { label: 'la pomme', food: 12, mass: 0.2 }, 8.9, ty + 0.09, 6.85);
    t.item(k + 'micro', 'vintage_microwave', { label: 'le micro-ondes', mass: 9 }, 11.45, 0.905, 8.3, -Math.PI / 2, { scale: 0.55 }); t.item(k + 'bouilloire', 'vintage_electric_kettle', { label: 'la bouilloire', mass: 0.9 }, 11.45, 0.905, 7.75, 0.6, { scale: 0.85 }); t.item(k + 'poele', 'brass_pan_01', { label: 'la poêle', mass: 0.8 }, 11.29, 0.89, 6.73, 2.6); t.item(k + 'planche', 'wooden_cutting_board', { label: 'la planche à découper', mass: 0.5 }, 11.4, 0.905, 7.35, Math.PI / 2);
    t.furniture(k + 'poubelle', 'metal_trash_can', 'la poubelle', 3, 7.7, 0, 4.95, 0, { scale: 0.6, only: /^(?!.*rust)/i });
    const E = Math.PI / 2; this.spot('cuisiniere', 'cuisiner', 10.78, 6.75, E); this.spot('evier', 'evier', 10.78, 6.0, E); this.spot('frigo', 'frigo', 10.25, 5.25, E);
  }
  fridge!: Door;

  // ---------- Chambres ----------
  private bedrooms() {
    this.org(); this.o.rooms.forEach((r, i) => (r.who || r.use === 'amis' ? this.bedroom(i, r.who, r.name) : this.den(r.use!)));
  }
  /** Rangée de livres posée sur une tablette (12 volumes, on peut la soulever d'un bloc). */
  private books(id: string, x: number, y: number, z: number, rot: number, n = 0) { this.t.furniture(this.o.k + id, 'book_encyclopedia_set_01', 'les livres', 5, x, y, z, rot, { only: [/book(0[1-9]|1[0-2])/, /book0[1-9]/, /book0[1-7]/][n % 3] }); }
  private bedroom(i: number, who: string | undefined, name: string) {
    const h = this.house, t = this.t, left = !i, s = left ? 1 : -1, bx = left ? 1.15 : 10.86, wx = left ? 3.96 : 8.46, color = this.o.beds[i], id = who ?? this.o.k + 'amis';
    const bed = h.makeBed(id + '-lit', 'le lit', bx, 1.36, color), W = h.makeWardrobe(id + '-armoire', 'l’armoire ' + de(name), wx, 1.75, left ? 0 : Math.PI);
    if (who) { this.spot('lit-' + who, 'dormir', bx, 0.62, 0, { who, on: bed, y: 0.5, near: [bx + s * 1.15, 1.9] }); this.spot('armoire-' + who, 'armoire', wx - s * 0.78, 1.75, s * Math.PI / 2, { who, on: W }); }
    const g = new THREE.Group(), m = new THREE.Mesh(h.soft(0.62, 0.16, 0.42, 0.75, 1), h.sheet()); m.castShadow = m.receiveShadow = true; m.position.y = 0.08; g.add(m); t.item(id + '-oreiller', '', { label: "l'oreiller", mass: 0.5 }, bx, 0.51, 0.6, 0, { obj: g });
    if (who) { const bl = h.mesh(h.soft(1.62, 0.46, 1.75, 0.8, 4, 3), t.assets.mat('rough_linen', { size: 0.4, flat: true, color, inside: true, normal: 0.6 }), bx, 0.65, 1.86); bl.visible = false; t.link(bed, bl.position); this.blankets.set(who, bl); }
    t.furniture(id + '-chevet', 'side_table_01', 'la table de chevet', 9, bx + s * 1.1, 0, 0.55); t.item(id + '-reveil', 'alarm_clock_01', { label: 'le réveil', mass: 0.3 }, bx + s * 1.1, 0.56, 0.55, 0.2);
    const dx = left ? 0.72 : 11.28; t.furniture(id + '-bureau', 'wooden_table_02', 'le bureau', 16, dx, 0, 3.35, s * Math.PI / 2); h.seat(id + '-chaise', t.furniture(id + '-chaise', 'painted_wooden_chair_01', 'la chaise', 4, dx + s * 0.72, 0, 3.35, -s * Math.PI / 2), dx + s * 0.7, 0.45, 3.35, -s * Math.PI / 2);
    h.rug(bx + s * 1.35, 2.9, 1.3, 1.6, this.o.id === 'diallo' ? (left ? '#8f9aa0' : '#e3c9bf') : this.o.rug); h.frame('hanging_picture_frame_02', left ? 0.312 : 11.688, 1.6, 2.2, s * Math.PI / 2);
    const top = left ? 0.68 : 11.3;
    if (who === 'karim' || who === 'claire' || who === 'sofia') t.furniture(who + '-ordi', 'classic_laptop', "l'ordinateur", 2.2, top, 0.8, 3.35, s * Math.PI / 2, { scale: 0.6, hide: /stand/, fragile: true });
    if (who === 'karim') t.item('karim-ballon', 'football', { label: 'le ballon de Karim', mass: 0.43, round: true }, 0.6, 0.02, 4.2, 0, { only: /_inflated/, hide: /deflated/ });
    if (who === 'lena') { t.item('lena-poste', 'boombox', { label: 'le poste radio', mass: 2.5 }, 11.3, 0.82, 3.1, -Math.PI / 2, { scale: 0.7 }); t.item('lena-cadre', 'standing_picture_frame_01', { label: 'le cadre photo', mass: 0.3, fragile: true }, 11.35, 0.82, 3.65, -Math.PI / 2); }
    if (who === 'monique' || who === 'henri') { t.item(who + '-lampe', 'desk_lamp_arm_01', { label: 'la lampe', mass: 1.4, fragile: true }, top, 0.82, 3.0, 0.4); t.item(who + '-photo', 'standing_picture_frame_01', { label: 'le cadre photo', mass: 0.3, fragile: true }, top, 0.82, 3.6, s * Math.PI / 2); }
    if (who === 'jules') { t.furniture('jules-console', 'gaming_console', 'la console', 2, top, 0.8, 3.1, s * Math.PI / 2, { fragile: true }); t.item('jules-manette', 'gamepad', { label: 'la manette', mass: 0.3 }, top + 0.12, 0.82, 3.6, 0.5); }
  }
  /** La pièce perso de ceux qui vivent seuls (à droite, au fond). */
  private den(use: Extra) {
    const h = this.house, t = this.t, A = t.assets, k = this.o.k, W = -Math.PI / 2; h.rug(9.9, 2.4, 2.2, 1.9, this.o.rug);
    const shelf = (id: string, x: number, z: number, r: number) => t.furniture(k + id, 'wooden_display_shelves_01', 'la bibliothèque', 24, x, 0, z, r);
    const desk = (model: string) => { t.furniture(k + 'plan', model, 'la table', 18, 11.2, 0, 2.2, W); h.seat(k + 'tabouret', t.furniture(k + 'tabouret', 'wooden_stool_01', 'le tabouret', 3, 10.45, 0, 2.2, Math.PI / 2), 10.45, 0.46, 2.2, Math.PI / 2); return this.t.physics.groundYAny(11.2, 2.2); };
    if (use === 'bibliotheque') {
      for (const [i, z] of [0.95, 2.15, 3.35].entries()) { shelf('etagere' + i, 11.5, z, Math.PI);
      for (const [j, [row, y]] of [[-1, 0.791], [0, 0.791], [1, 0.791], [0, 1.166], [i - 1, 0.415]].entries()) this.books('tome' + i + j, 11.48, y, z - 0.13 + row * 0.352, W, j + i); }
      h.seat(k + 'lecture', t.furniture(k + 'lecture', 'modern_arm_chair_01', 'le fauteuil', 14, 9.5, 0, 1.6, 0.9), 9.55, 0.42, 1.65, 0.9); t.furniture(k + 'gueridon', 'side_table_01', 'le guéridon', 9, 8.75, 0, 0.75); t.item(k + 'liseuse', 'desk_lamp_arm_01', { label: 'la lampe', mass: 1.4, fragile: true }, 8.75, 0.56, 0.75, 0.6);
    } else if (use === 'musique') {
      const y = desk('small_wooden_table_01'); t.item(k + 'ukulele', 'Ukulele_01', { label: 'le ukulélé', mass: 0.6, play: 'ukulele' }, 11.1, y + 0.03, 2.2, 0.3); t.item(k + 'enceinte', 'boombox', { label: 'le poste radio', mass: 2.5 }, 11.3, 0.02, 3.6, W); t.item(k + 'enceinte2', 'boombox', { label: 'le poste radio', mass: 2.5 }, 11.3, 0.02, 0.8, W);
      h.seat(k + 'repet', t.furniture(k + 'repet', 'mid_century_lounge_chair', 'le fauteuil', 14, 9.4, 0, 1.4, 0.6), 9.45, 0.42, 1.45, 0.6); shelf('disques', 8.7, 0.5, W);
    } else if (use === 'atelier') {
      desk('wooden_table_02'); t.item(k + 'croquis', 'binder_notebook', { label: 'le carnet de croquis', mass: 0.4 }, 11.15, 0.82, 2.0, 1.2, { only: /closed/ }); t.item(k + 'architecte', 'desk_lamp_arm_01', { label: "la lampe d'architecte", mass: 1.4, fragile: true }, 11.3, 0.82, 2.35, 2.4);
      t.furniture(k + 'plans', 'drawer_cabinet', 'le meuble à plans', 20, 11.35, 0, 3.8, W); t.furniture(k + 'maquettes', 'steel_frame_shelves_01', "l'étagère", 18, 8.34, 0, 1.6, Math.PI / 2, { scale: 0.094 }); t.furniture(k + 'verdure', 'potted_plant_02', 'la plante', 7, 11.2, 0, 0.75, 0.4, { scale: 0.85 });
    } else if (use === 'studio') {
      const cloth = A.plain('#f3f1ec', 0.95, 0, true), leg = A.plain('#222426', 0.5, 0.6, true);
      h.kit(k + 'fond', 'le fond photo', 8, 11.35, 0, 2.2, 0, (q) => { q.box(cloth, 0.06, 1.15, 0, 0.02, 2.2, 1.9); for (const z of [-1, 1]) q.box(leg, 0, 1.1, z, 0.035, 2.2, 0.035); q.box(leg, 0, 2.2, 0, 0.035, 0.035, 2.05); for (const z of [-1, 1]) q.box(leg, 0, 0.02, z, 0.5, 0.03, 0.035); });
      h.kit(k + 'appareil', "l'appareil photo", 3, 9.5, 0, 2.2, 0, (q) => { for (const [a, c] of [[0.3, 0], [-0.17, 0.27], [-0.17, -0.27]]) h.mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.27, 8), leg, a / 2, 0.62, c / 2, 0, -Math.atan2(c, 1.24), Math.atan2(a, 1.24)); q.box(leg, 0, 1.28, 0, 0.09, 0.1, 0.14); q.box(leg, 0.09, 1.28, 0, 0.11, 0.07, 0.07); });
      h.seat(k + 'modele', t.furniture(k + 'modele', 'wooden_stool_01', 'le tabouret', 3, 10.6, 0, 2.2, W), 10.6, 0.46, 2.2, W); t.furniture(k + 'tirages', 'steel_frame_shelves_03', "l'étagère", 18, 8.36, 0, 1.6, Math.PI / 2); h.frame('hanging_picture_frame_01', 11.688, 1.6, 3.7, W, 0.8);
    }
  }

  // ---------- Salle de bain, toilettes ----------
  private bath(b: Builder) {
    const k = this.o.k, h = this.house, t = this.t, A = t.assets, P = t.physics, cer = A.plain('#f7f8f8', 0.12, 0, true), oak = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.65 }), chrome = A.plain('#d5d7d9', 0.12, 1, true), frost = A.plain('#e9f0f2', 0.55, 0, true); this.org();
    // Douche aux parois dépolies : on ne voit rien au travers
    b.box(cer, 4.94, 0.04, 0.8, 1.04, 0.08, 1.04, { solid: true }); b.box(frost, 5.46, 1.06, 0.8, 0.03, 1.95, 1.04, { solid: true }); b.box(chrome, 5.46, 2.045, 0.8, 0.04, 0.03, 1.06); b.box(chrome, 4.5, 2.06, 0.6, 0.02, 0.02, 0.4); h.mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.014, 32), chrome, 4.8, 2.04, 0.65);
    b.box(oak, 6.49, 0.55, 2.1, 0.42, 0.5, 0.9, { solid: true }); b.box(cer, 6.48, 0.825, 2.1, 0.46, 0.05, 0.94);
    h.mesh(new THREE.LatheGeometry([[0, 0.02], [0.12, 0.025], [0.17, 0.07], [0.2, 0.12], [0.212, 0.12], [0.2, 0.05], [0.14, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 40), A.plain('#f7f8f8', 0.12, 0, true, { side: THREE.DoubleSide }), 6.46, 0.85, 2.1); this.basin = h.tap(k + 'lavabo', 6.67, 0.85, 2.1, -Math.PI / 2, 0.87);
    b.box(A.plain('#2e2c2a', 0.4, 0.7, true), 6.69, 1.6, 2.1, 0.02, 0.95, 0.85); h.mesh(new THREE.PlaneGeometry(0.8, 0.9), A.plain('#c9d2d4', 0.03, 1, true), 6.678, 1.6, 2.1, -Math.PI / 2);
    b.box(cer, 6.42, 0.43, 3.25, 0.58, 0.86, 0.6, { solid: true }); h.mesh(new THREE.TorusGeometry(0.17, 0.03, 12, 36), chrome, 6.125, 0.45, 3.25, Math.PI / 2); h.mesh(new THREE.CircleGeometry(0.16, 32), A.plain('#20262b', 0.1, 0.2, true), 6.124, 0.45, 3.25, -Math.PI / 2);
    for (const [z, c] of [[1.7, '#b0695a'], [2.25, '#5d7f8c']] as const) b.box(A.mat('terry_cloth', { size: 0.4, flat: true, color: c, inside: true }), 4.44, 1.3, z, 0.03, 0.8, 0.42);
    h.rug(5.9, 1.0, 0.7, 0.5, '#e9edf0');
    this.org(2.36); const seat = h.toilet(b, 7.42), turn = P.turn; t.add({ id: k + 'toilettes', pos: h.at(7.42, 0.5, 0.45), reach: 1.8, sight: false, label: () => (this.g.player.free ? 'Utiliser les toilettes' : null), use: () => { this.g.player.sit(seat.clone(), turn, 'wc'); this.g.needs.set('vessie', 100); } }); this.org(); void P;
    this.spot('wc', 'wc', 7.4, 3.75, Math.PI); this.spot('douche', 'douche', 5.75, 1.6, Math.PI); this.spot('lavabo', 'laver', 5.95, 2.1, Math.PI / 2);
  }
  basin!: { on: boolean; water: THREE.Mesh };

  // ---------- Vie de la maison ----------
  /** On toque : quelqu'un de réveillé vient ouvrir. */
  knock() {
    const here = this.g.npcs.list.filter((n) => n.p.home === this.id && n.life?.inside), up = here.filter((n) => !n.life!.asleep).sort((a, b) => +a.life!.hidden - +b.life!.hidden)[0];
    if (!up) { this.g.hud.toast(here.length ? 'Personne ne répond… ça dort, là-dedans.' : 'Personne ne répond.'); return; }
    up.life!.door = 60; this.g.hud.toast(`${up.mem.talks ? up.p.name : 'Une voix'} : « ${up.life!.hidden ? 'Une minute, j’arrive !' : 'J’arrive !'} »`);
  }
  /** Petit voyant rond au-dessus de la poignée, visible des deux côtés. */
  private latch(d: Door) {
    const A = this.t.assets, g = new THREE.CylinderGeometry(0.017, 0.017, 0.056, 20), ring = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.05, 24), A.plain('#b9b6ae', 0.28, 1, true)), m = new THREE.Mesh(g, this.free);
    for (const k of [ring, m]) { k.rotation.x = Math.PI / 2; k.position.set(0.8, 1.2, 0); d.pivot.add(k); } void this.engaged; return m;
  }
  private get free() { return this.t.assets.plain('#2f9e57', 0.4, 0, true, { emissive: '#1f8a48', emissiveIntensity: 0.5 }); }
  private get engaged() { return this.t.assets.plain('#cf2e2e', 0.4, 0, true, { emissive: '#c01f1f', emissiveIntensity: 0.6 }); }
  private away = 0;
  /** Renvoie le volume des bruits d'eau entendus par le joueur. */
  update(dt: number) {
    const p = this.g.player.pos, c = this.world(6, 4.5), d = Math.hypot(p.x - c.x, p.z - c.z), here = this.inside(p); this.near = d < 32; this.group.visible = this.near; if (!this.near) return 0;
    const show = here || d < (this.deco.visible ? 17.5 : 16.5); this.deco.visible = show;
    for (const r of this.privates) r.light.material = r.busy ? this.engaged : this.free;
    this.tv.mat.emissiveIntensity = this.tv.on ? 1.5 : 0; this.steam.update(dt); this.pan.update(dt);
    const D = this.front.pivot.position, far = Math.hypot(p.x - D.x, p.z - D.z), busy = this.g.npcs.list.some((n) => n.p.home === this.id && (n.life?.doing === 'sort' || (!n.life?.inside && n.pos.distanceTo(D) < 4)));
    // La porte se referme derrière toi, à l'aller comme au retour
    if (here && this.front.open && far > 2.4 && !busy) this.front.toggle();
    if (!here && far > 3.5) { this.away += dt; if (this.away > 1) { this.invited = false; if (this.front.open && !busy && !this.g.npcs.list.some((n) => n.pos.distanceTo(D) < 2)) this.front.toggle(); } } else this.away = 0;
    return Math.max(this.showerOn ? this.heard(this.world(5.5, 1.5)) : 0, ...[this.sinkWater, this.basin].map((w) => (w.on ? this.heard(w.water.getWorldPosition(new THREE.Vector3())) * 0.6 : 0)));
  }
  /** Volume (0 à 1) d'un bruit fait ici, selon la distance du joueur. */
  heard(at: THREE.Vector3) { const p = this.g.player.pos, d = Math.hypot(p.x - at.x, p.z - at.z); return THREE.MathUtils.clamp(1 - d / 9, 0, 1) * (this.inside(p) ? 1 : 0.25); }

}
