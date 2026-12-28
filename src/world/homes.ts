// Les logements des voisins : murs, étages, escaliers et meubles d'après les plans (src/data/plans.ts),
// + « points d'activité » (où cuisiner, manger, dormir, se laver...).
import * as THREE from 'three';
import { Builder, type Hole } from './builder';
import { Door, type Item, type Things } from './things';
import { GUEST_ROOMS, inRoom, type House, type Room } from './house';
import { G, groups, RAPIER } from '../core/physics';
import type { Lighting, Lamp } from '../render/lighting';
import type { Game } from '../game';
import { Steam } from '../render/steam';
import { BLOCKS, HOMES, LEVEL, type Axis, type Extra, type HomePlan, type LevelPlan, type Put, type Side, type StairPlan } from '../data/plans';
import { exterior } from './facade';

export type SpotKind = 'dormir' | 'cuisiner' | 'manger' | 'canape' | 'wc' | 'douche' | 'laver' | 'armoire' | 'frigo' | 'evier' | 'sport' | 'causer' | 'porte';
/** Point d'activité : où se tenir, où regarder, sur quel meuble, et à qui il est réservé. */
export type Spot = { id: string; kind: SpotKind; pos: THREE.Vector3; face: number; who?: string; on?: Item;
  /** Où se placer avant de s'installer (au bord du lit, devant la chaise). */
  near?: THREE.Vector3 };
/** Porte et son repère : c = milieu, n = direction vers l'extérieur de la pièce. */
export type Opening = { door: Door; c: THREE.Vector3; n: THREE.Vector3 };
export type PrivateRoom = { id: 'douche' | 'wc'; door: Door; at: Opening; room: Room; busy: string | null; /** Voyant du verrou : vert = libre, rouge = occupé. */ light: THREE.Mesh };

const H = 2.6, CELL = 0.2;
/** Pour l'instant on entre partout librement. Mets « false » pour qu'il faille toquer et être invité. */
export const FREE_ENTRY = true;

/** Se repérer sur un niveau et trouver son chemin entre les meubles. */
class Grid {
  private nx: number; private nz: number; private open: Uint8Array; private stamp = '?';
  /** (x, z) : plus petit coin dans le monde, y = hauteur du sol. */
  constructor(private t: Things, private x: number, private z: number, private w: number, private d: number, readonly y: number) { this.nx = Math.ceil(w / CELL); this.nz = Math.ceil(d / CELL); this.open = new Uint8Array(this.nx * this.nz); }
  private id(x: number, z: number) { const i = Math.floor((x - this.x) / CELL), j = Math.floor((z - this.z) / CELL); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  private center(k: number) { return new THREE.Vector3(this.x + ((k % this.nx) + 0.5) * CELL, this.y, this.z + (Math.floor(k / this.nx) + 0.5) * CELL); }
  /** Recalcule la carte si un meuble a bougé. */
  refresh() {
    let s = ''; for (const i of this.t.items) if (i.heavy && !i.fixed && !i.eaten && !i.held && i.aim.x > this.x && i.aim.x < this.x + this.w && i.aim.z > this.z && i.aim.z < this.z + this.d && Math.abs(i.aim.y - this.y - 1) < 1.3) s += i.id + i.aim.x.toFixed(1) + i.aim.z.toFixed(1);
    if (s === this.stamp) return; this.stamp = s; const P = this.t.physics, cap = new RAPIER.Capsule(0.55, 0.19), q = { x: 0, y: 0, z: 0, w: 1 };
    for (let k = 0; k < this.open.length; k++) {
      const c = this.center(k), g = P.groundY(c.x, c.z, this.y + 0.3); if (g === null || Math.abs(g - this.y) > 0.12) { this.open[k] = 0; continue; } // vide de l'escalier
      this.open[k] = P.world.intersectionWithShape({ x: c.x, y: this.y + 0.95, z: c.z }, q, cap, undefined, groups(0xffff, G.STATIC | G.ITEM), undefined, undefined, (col) => { const i = this.t.byCollider(col.handle); return !i || (i.heavy && !i.held); }) ? 0 : 1;
    }
  }
  private nearest(p: THREE.Vector3) { let b = -1, d = Infinity; for (let k = 0; k < this.open.length; k++) if (this.open[k]) { const c = this.center(k), e = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (e < d) { d = e; b = k; } } return b; }
  private clear(a: THREE.Vector3, b: THREE.Vector3, avoid: THREE.Vector3 | null) { const n = Math.ceil(a.distanceTo(b) / 0.08); for (let i = 0; i <= n; i++) { const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n, k = this.id(x, z); if (k < 0 || !this.open[k] || (avoid && Math.hypot(x - avoid.x, z - avoid.z) < 0.64)) return false; } return true; }
  /** Endroit libre au hasard dans une pièce (loin des obstacles). */
  pick(r: Room): THREE.Vector3 | null {
    this.refresh(); for (let n = 0; n < 40; n++) { const k = this.id(r.x0 + 0.5 + Math.random() * (r.x1 - r.x0 - 1), r.z0 + 0.5 + Math.random() * (r.z1 - r.z0 - 1)); if (k < 0) continue; if ([0, 1, -1, this.nx, -this.nx].every((o) => this.open[k + o])) return this.center(k); }
    return null;
  }
  /** Chemin le plus court (A*). null si c'est vraiment bouché. */
  route(from: THREE.Vector3, to: THREE.Vector3, avoid: THREE.Vector3 | null = null): THREE.Vector3[] | null {
    this.refresh(); const s = this.nearest(from), e = this.nearest(to); if (s < 0 || e < 0) return null; const end = this.center(e); if (Math.hypot(end.x - to.x, end.z - to.z) > 0.9) return null;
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

export const de = (n: string) => (/^[AEIOUYÉH]/i.test(n) ? 'd’' : 'de ') + n;
const NAMES: Record<string, string> = { jeanne: 'Jeanne', david: 'David', aicha: 'Aïcha', louis: 'Louis', manon: 'Manon', thomas: 'Thomas', colette: 'Colette', hugo: 'Hugo', minh: 'Minh', julie: 'Julie', monique: 'Monique', karim: 'Karim', lena: 'Léna', jules: 'Jules', claire: 'Claire', henri: 'Henri', sofia: 'Sofia', linh: 'Linh', paul: 'Paul', elise: 'Élise', omar: 'Omar', victor: 'Victor', nora: 'Nora', helene: 'Hélène', marc: 'Marc', ines: 'Inès', theo: 'Théo', adam: 'Adam' };

/** Marches et garde-corps. Repère courant = celui du logement ou de l'immeuble, au niveau du bas. Renvoie le trajet à pied (du bas vers le haut). */
export function buildStairs(b: Builder, house: House, s: StairPlan, step: THREE.Material, side: THREE.Material, sides: { near: (axis: Axis, at: number) => boolean; /** Volée au-dessus d'une autre : dessous ouvert. */ over?: boolean; /** Une autre volée part juste au-dessus : pas de garde-corps à son départ. */ more?: boolean }) {
  const [x0, z0, x1, z1] = s.b, ax = s.up[0] as Axis, pos = s.up[1] === '+', L = ax === 'x' ? x1 - x0 : z1 - z0, W = ax === 'x' ? z1 - z0 : x1 - x0, n = 16, rise = LEVEL / n, run = L / (n - 1), A = b.assets;
  const at = (u: number, v: number): [number, number] => { const k = pos ? u : L - u; return ax === 'x' ? [x0 + k, z0 + v] : [x0 + v, z0 + k]; }, dim = (u: number, v: number): [number, number] => (ax === 'x' ? [u, v] : [v, u]);
  for (let i = 0; i < n - 1; i++) {
    const [x, z] = at((i + 0.5) * run, W / 2), y = (i + 1) * rise, [sx, sz] = dim(run, W), [tx, tz] = dim(run + 0.025, W);
    const low = sides.over ? y - 0.26 : 0; b.box(side, x, (low + y - 0.03) / 2, z, sx, y - 0.03 - low, sz); b.box(step, x, y - 0.018, z, tx, 0.036, tz); b.physics.staticBox(x, (low + y) / 2, z, sx, y - low, sz);
  }
  const iron = A.plain('#2a2c2f', 0.5, 0.6, true), oak = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.6 });
  // Garde-corps en haut, sauf du côté où l'on arrive et le long des murs
  const rail = (axis: Axis, line: number, a: number, c: number) => {
    if (sides.near(axis, line)) return; const m = (a + c) / 2, l = c - a, y = LEVEL, put = (mm: THREE.Material, u: number, yy: number, su: number, sy: number, t: number) => (axis === 'x' ? b.box(mm, u, yy, line, su, sy, t) : b.box(mm, line, yy, u, t, sy, su));
    put(oak, m, y + 0.95, l + 0.04, 0.045, 0.06); const k = Math.round(l / 0.12); for (let i = 0; i <= k; i++) put(iron, a + (l * i) / k, y + 0.47, 0.014, 0.94, 0.014); axis === 'x' ? b.physics.staticBox(m, y + 0.5, line, l, 1, 0.06) : b.physics.staticBox(line, y + 0.5, m, 0.06, 1, l);
  };
  const o = 0.04; if (ax === 'x') { rail('x', z0 - o, x0, x1); rail('x', z1 + o, x0, x1); if (!sides.more) rail('z', pos ? x0 - o : x1 + o, z0, z1); } else { rail('z', x0 - o, z0, z1); rail('z', x1 + o, z0, z1); if (!sides.more) rail('x', pos ? z0 - o : z1 + o, x0, x1); }
  // Main courante du côté ouvert, posée en biais
  for (const [v, line] of [[0.03, ax === 'x' ? z0 : x0], [W - 0.03, ax === 'x' ? z1 : x1]] as const) {
    if (sides.near(ax, line)) continue; const [ax0, az0] = at(0, v), [bx, bz] = at(L, v), p = house.at(ax0, rise + 0.92, az0), q = house.at(bx, LEVEL + 0.92, bz), m = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, p.distanceTo(q), 10), oak); m.position.copy(p).lerp(q, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()); m.castShadow = true; b.scene.add(m);
    for (let i = 0; i < n - 1; i += 1) { const [x, z] = at((i + 0.5) * run, v); b.box(iron, x, (i + 1) * rise + 0.44, z, 0.014, 0.9, 0.014); }
  }
  const P = (u: number, y: number) => { const [x, z] = at(u, W / 2); return house.at(x, y, z); }; return [P(-0.45, 0), P(0, 0), P(L, LEVEL), P(L + 0.4, LEVEL)];
}
/** Rectangle moins un trou → jusqu'à 4 rectangles. */
export function minus(r: [number, number, number, number], h?: [number, number, number, number]) {
  if (!h || h[0] >= r[2] || h[2] <= r[0] || h[1] >= r[3] || h[3] <= r[1]) return [r]; const a = Math.max(r[0], h[0]), c = Math.min(r[2], h[2]), z0 = Math.max(r[1], h[1]), z1 = Math.min(r[3], h[3]);
  return ([[r[0], r[1], r[2], z0], [r[0], z1, r[2], r[3]], [r[0], z0, a, z1], [c, z0, r[2], z1]] as [number, number, number, number][]).filter((q) => q[2] - q[0] > 0.005 && q[3] - q[1] > 0.005);
}

/** Tous les logements de la ville. */
export class Homes {
  list: Home[];
  constructor(private g: Game, t: Things, light: Lighting, private house: House) { this.list = HOMES.map((o) => new Home(g, t, light, house, o)); }
  of(id: string) { return this.list.find((h) => h.id === id)!; }
  inside(p: THREE.Vector3) { return this.list.some((h) => h.inside(p)); }
  welcome() { const h = this.list.find((k) => k.inside(this.g.player.pos)); if (h) h.invited = true; }
  update(dt: number) { let w = 0; for (const h of this.list) w = Math.max(w, h.update(dt)); this.house.hearWater(w); this.house.otherTv = this.list.some((h) => h.tv.on && h.near); }
}

export class Home {
  spots: Spot[] = []; taken = new Map<string, string>(); privates: PrivateRoom[] = []; doors: Opening[] = []; lamps: { lamp: Lamp; room: string }[] = [];
  group = new THREE.Group(); grids: Grid[] = []; steam: Steam; pan: Steam; front!: Door; blankets = new Map<string, THREE.Mesh>(); tables: Record<string, THREE.Vector3> = {};
  /** Porte d'entrée : milieu du seuil et direction vers la rue. */
  gate!: Opening;
  /** Trajet de la porte jusqu'au trottoir (rempli par la rue ou l'immeuble). */
  way: THREE.Vector3[] = [];
  rooms: Room[] = []; private climbs: THREE.Vector3[][] = [];
  tv = { on: false, mat: null as unknown as THREE.MeshStandardMaterial, item: null as unknown as Item, pos: new THREE.Vector3() }; private tvLamp!: Lamp;
  stoveMat!: THREE.MeshStandardMaterial; stove = new THREE.Vector3(); sinkWater!: { on: boolean; water: THREE.Mesh }; basin!: { on: boolean; water: THREE.Mesh }; fridge!: Door;
  /** Vrai quand un habitant t'a fait entrer. */
  invited = false; showerOn = false; near = true;
  readonly deco = new THREE.Group(); /** Vitres opaques, vues de loin. */ private far = new THREE.Group(); private n = 0; private mid: THREE.Vector3;
  get id() { return this.o.id; }
  get y() { return this.o.y ?? 0; }

  constructor(private g: Game, private t: Things, private light: Lighting, private house: House, public o: HomePlan) {
    const scene = t.scene; t.scene = house.into = this.group; t.owner = o.owner; scene.add(this.group, this.far); this.tv.mat = new THREE.MeshStandardMaterial();
    const b = new Builder(this.group, t.assets, t.physics); this.steam = new Steam(this.group, 26, 0.5); this.pan = new Steam(this.group, 8, 0.12);
    this.level(0); this.entry(b); o.levels.forEach((l, i) => this.shell(b, l, i));
    b.flush(); t.physics.world.step(); // les murs comptent quand on pose les objets
    o.levels.forEach((l, i) => { for (const p of l.put) this.put(b, p, i); });
    house.org(); b.flush();
    // Les murs restent visibles de loin par les fenêtres ; les meubles seulement de près.
    const box = new THREE.Box3(), size = new THREE.Vector3(), items = new Set(t.items.map((i) => i.obj)), doors = new Set(t.doors.map((k) => k.pivot as THREE.Object3D));
    for (const c of [...this.group.children]) { if (!items.has(c)) { c.updateMatrixWorld(true); box.setFromObject(c).getSize(size); if (doors.has(c) || !(Math.max(size.x, size.y, size.z) < 1.05) || c.userData.window) continue; } this.deco.add(c); } this.group.add(this.deco);
    t.scene = house.into = scene; t.owner = undefined;
    const p = this.corner(0, 0), q = this.corner(o.w, o.d), x = Math.min(p.x, q.x), z = Math.min(p.z, q.z); this.mid = p.clone().add(q).multiplyScalar(0.5);
    this.grids = o.levels.map((_, i) => new Grid(t, x, z, o.w, o.d, this.y + i * LEVEL));
    this.level(0); exterior(o, scene, this.far, t.assets, t.physics, g.street.litFor(o.id), BLOCKS.find((k) => k.id === o.flat?.building)); house.org();
    if (!o.flat) { const { c, n } = this.gate; this.way = [c.clone().addScaledVector(n, -0.95), c.clone().addScaledVector(n, 1), new THREE.Vector3(c.x, 0, o.r ? 31 : 20.5)]; }
    t.add({ id: o.id === 'diallo' ? 'porte-karim' : 'porte-' + o.id, pos: this.front.handle, reach: 1.8, label: () => (FREE_ENTRY || this.inside(g.player.pos) || this.welcome || this.front.open ? (this.front.open ? 'Fermer' : 'Ouvrir') + ' la porte' : null), use: () => this.front.toggle() });
  }
  /** Le joueur peut-il entrer librement ? */
  get welcome() { return FREE_ENTRY || this.invited; }
  /** Place le repère au coin de ce logement, au niveau i. */
  private level(i: number) { this.house.org(this.o.x, this.o.z, this.o.r, this.y + i * LEVEL); }
  /** Place le repère d'un meuble : le point (ox, oz) de ses propres coordonnées arrive en (x, z) du logement, après r quarts de tour. */
  private frame(i: number, x: number, z: number, r: number, ox: number, oz: number, y = 0) {
    this.level(i); const w = this.house.at(x, 0, z), P = this.t.physics; P.o = { x: 0, z: 0, r: (this.o.r + r + 4) % 4, y: 0 }; const [dx, dz] = P.pt(ox, oz); P.o = { x: w.x - dx, z: w.z - dz, r: P.o.r, y: w.y + y };
  }
  private corner(x: number, z: number) { this.level(0); const p = this.house.at(x, 0, z); this.house.org(); return p; }
  private dir(x: number, z: number) { return this.o.r ? new THREE.Vector3(-x, 0, -z) : new THREE.Vector3(x, 0, z); }
  /** Position par rapport à une porte : x le long du mur, z > 0 à l'extérieur de la pièce. */
  fromDoor(d: Opening, p: THREE.Vector3) { const dx = p.x - d.c.x, dz = p.z - d.c.z; return Math.abs(p.y - d.c.y) > 1.2 ? { x: 99, z: 99 } : { x: dx * d.n.z - dz * d.n.x, z: dx * d.n.x + dz * d.n.z }; }
  /** Le joueur est-il dans l'ouverture ou juste devant ? */
  playerAt(d: Opening, r = 1.2) { const q = this.fromDoor(d, this.g.player.pos); return Math.hypot(q.x, q.z) < r; }
  /** Endroit où l'habitant t'accueille. */
  hall = new THREE.Vector3();
  inside(p: THREE.Vector3) { return this.rooms.some((r) => inRoom(r, p.x, p.z, p.y)); }
  roomOf(p: THREE.Vector3) { return this.rooms.find((r) => inRoom(r, p.x, p.z, p.y)) ?? null; }
  levelOf(y: number) { return THREE.MathUtils.clamp(Math.floor((y - this.y + 0.6) / LEVEL), 0, this.grids.length - 1); }
  /** Chemin à pied, escalier compris. */
  route(from: THREE.Vector3, to: THREE.Vector3, avoid: THREE.Vector3 | null = null): THREE.Vector3[] | null {
    let a = this.levelOf(from.y); const b = this.levelOf(to.y), out: THREE.Vector3[] = []; let p = from;
    while (a !== b) { const up = b > a, c = this.climbs[up ? a : a - 1]; if (!c) return null; const s = up ? c : [...c].reverse(), r = this.grids[a].route(p, s[0]); if (!r) return null; out.push(...r, ...s.map((v) => v.clone())); p = s[3]; a += up ? 1 : -1; }
    const r = this.grids[a].route(p, to, avoid); return r ? [...out, ...r] : null;
  }
  /** Endroit libre au hasard dans une pièce à vivre. */
  roam() { const l = this.rooms.filter((r) => !this.privates.some((p) => p.room === r) && !/^Chambre|Escalier|Palier|Atelier|Cellier|Buanderie|Bibli/.test(r.name)), r = l[Math.floor(Math.random() * l.length)]; return this.grids[this.levelOf(r.y ?? 0)].pick(r) ?? this.spots.find((s) => s.id === 'sport')!.pos.clone(); }
  private spot(id: string, kind: SpotKind, x: number, z: number, face: number, o: { who?: string; on?: Item; y?: number; near?: [number, number] } = {}) { if (this.spots.some((s) => s.id === id)) return null; const s: Spot = { id, kind, pos: this.house.at(x, o.y ?? 0, z), face: face + this.t.physics.turn, who: o.who, on: o.on }; if (o.near) s.near = this.house.at(o.near[0], 0, o.near[1]); if (o.on) this.t.link(o.on, s.pos, ...(s.near ? [s.near] : [])); this.spots.push(s); return s; }
  usable(s: Spot) { return !s.on || (s.on.upright && !s.on.held && !s.on.eaten); }

  // ---------- Murs, sols, portes ----------
  private entry(b: Builder) {
    const [side, a] = this.o.front, A = this.t.assets, { w, d } = this.o, h = this.house, color = this.o.style.door, m = A.plain(color, 0.4), leaf = new THREE.Group();
    const add = (g: THREE.BufferGeometry, mm: THREE.Material, x: number, y: number, z: number) => { const k = new THREE.Mesh(g, mm); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; leaf.add(k); };
    add(new THREE.BoxGeometry(0.97, 2.08, 0.05), m, 0.485, 1.04, 0); for (const y of [0.55, 1.5]) add(new THREE.BoxGeometry(0.62, 0.7, 0.07), m, 0.485, y, 0); for (const z of [-0.06, 0.06]) add(new THREE.SphereGeometry(0.032, 16, 12), A.plain('#c9b27a', 0.25, 1), 0.88, 1.02, z);
    const at = side === 'S' ? [a + 0.015, d - 0.16, 0] : [w - 0.16, a + 0.985, Math.PI / 2], P = this.t.physics; // charnière ; la porte s'ouvre vers l'intérieur
    this.front = this.t.door(new Door('voisin-' + this.id, P, this.t.sound, h.at(at[0], 0.01, at[1]), at[2] + P.turn, new THREE.Vector3(0.97, 2.08, 0.05), leaf, 1.5, 1));
    const c = side === 'S' ? h.at(a + 0.5, 0, d) : h.at(w, 0, a + 0.5), n = side === 'S' ? this.dir(0, 1) : this.dir(1, 0); this.gate = { door: this.front, c, n };
    const back = (k: number, s = 0) => c.clone().addScaledVector(n, -k).add(new THREE.Vector3(n.z * s, 0, -n.x * s)), face = Math.atan2(n.x, n.z);
    this.spots.push({ id: 'porte', kind: 'porte', pos: back(0.95, 0.35), face }); this.hall.copy(back(2, 0.7));
    this.t.add({ id: 'toquer-' + this.id, pos: c.clone().setY(this.y + 1.1).addScaledVector(n, 0.02), reach: 2, label: () => (this.front.open || this.welcome ? null : 'Toquer à la porte'), use: () => this.g.knock(this.id) });
    b.box(A.mat('brushed_concrete', { size: 1.6 }), side === 'S' ? a + 0.5 : w - 0.13, -0.05, side === 'S' ? d - 0.13 : a + 0.5, side === 'S' ? 1 : 0.26, 0.1, side === 'S' ? 0.26 : 1, { shadow: false });
  }
  private shell(b: Builder, l: LevelPlan, i: number) {
    this.level(i); const A = this.t.assets, h = this.house, P = this.t.physics, { w, d, style: S } = this.o, E = 0.26, below = this.o.levels[i - 1]?.stairs?.b, above = l.stairs?.b;
    const paint = (c: string) => (c === 'tiles' ? A.mat('long_white_tiles', { size: 1.6, inside: true, rough: 0.5 }) : A.mat('painted_plaster_wall', { size: 2.2, flat: true, color: c, inside: true, normal: 0.35, rough: 0.95 })), white = paint('#f6f4ef');
    const wood = A.mat(S.floor, { size: 2, inside: true, rough: 0.7 }), tile = A.mat('interior_tiles', { size: 1.8, inside: true, rough: 0.55 }), skirt = A.plain('#f4f2ec', 0.5, 0, true);
    // Dalle, plafond (percés pour l'escalier)
    if (!i && !this.o.flat) P.staticBox(w / 2, -0.25, d / 2, w, 0.5, d);
    else for (const [x0, z0, x1, z1] of minus([0, 0, w, d], below)) { P.staticBox((x0 + x1) / 2, -0.15, (z0 + z1) / 2, x1 - x0 + 0.01, 0.3, z1 - z0 + 0.01); /* 1 cm de recouvrement : pas de fente entre deux dalles */ if (!this.o.flat) b.box(white, (x0 + x1) / 2, -0.16, (z0 + z1) / 2, x1 - x0, 0.27, z1 - z0); }
    for (const [x0, z0, x1, z1] of minus([E, E, w - E, d - E], above)) b.box(white, (x0 + x1) / 2, H + 0.03, (z0 + z1) / 2, x1 - x0, 0.06, z1 - z0);
    if (i === this.o.levels.length - 1 && !this.o.flat) P.staticBox(w / 2, H + 0.15, d / 2, w, 0.3, d);
    for (const [si, at0] of [['N', 0], ['S', d], ['O', 0], ['E', w]] as [Side, number][]) for (const [ws, a, c, y0, y1, cur] of l.win) if (ws === si) { // fenêtres
      this.level(i); const ns = si === 'N' || si === 'S', dir = si === 'S' || si === 'E' ? 1 : -1, z = at0 - dir * E, p = ns ? h.at(a, 0, z) : h.at(z, 0, a), q = ns ? h.at(c, 0, z) : h.at(z, 0, c), dw = this.o.r ? -dir : dir; h.org(0, 0, 0, this.y + i * LEVEL);
      ns ? h.window(b, 'x', p.z, dw, Math.min(p.x, q.x), Math.max(p.x, q.x), y0, y1, !!cur, c - a > 2.4 ? 3 : 2, false) : h.window(b, 'z', p.x, dw, Math.min(p.z, q.z), Math.max(p.z, q.z), y0, y1, !!cur, 2, false); this.level(i);
    }
    // Pièces : sol, et la moitié de chaque mur qui donne dans la pièce
    const made: Room[] = l.rooms.map((r) => {
      const [x0, z0, x1, z1] = r.b, in0 = (v: number, max: number) => THREE.MathUtils.clamp(v, E, max - E), p = h.at(in0(x0, w) - 0.1, 0, in0(z0, d) - 0.1), q = h.at(in0(x1, w) + 0.1, 0, in0(z1, d) + 0.1), room: Room = { name: r.lock || /^(Chambre$|Salon$|Séjour$|Cuisine$)/.test(r.n) ? `${r.n} ${de(NAMES[this.o.owner])}` : r.n, x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), z0: Math.min(p.z, q.z), z1: Math.max(p.z, q.z), floor: r.f, y: this.y + i * LEVEL };
      // Limites exactes entre deux pièces voisines
      const e = [x0 <= 0 ? 0.1 : x0, z0 <= 0 ? 0.1 : z0, x1 >= w ? w - 0.1 : x1, z1 >= d ? d - 0.1 : z1], u = h.at(e[0], 0, e[1]), v = h.at(e[2], 0, e[3]); Object.assign(room, { x0: Math.min(u.x, v.x), x1: Math.max(u.x, v.x), z0: Math.min(u.z, v.z), z1: Math.max(u.z, v.z) });
      GUEST_ROOMS.push(room); this.rooms.push(room); const m = paint(r.c), fx0 = in0(x0, w), fx1 = in0(x1, w), fz0 = in0(z0, d), fz1 = in0(z1, d);
      for (const [a, z, c, e2] of minus([fx0, fz0, fx1, fz1], below)) b.box(r.f === 'wood' ? wood : tile, (a + c) / 2, -0.01, (z + e2) / 2, c - a, 0.02, e2 - z, { shadow: false }); if (!i) b.box(A.mat('brushed_concrete', { size: 1.6 }), (fx0 + fx1) / 2, -0.06, (fz0 + fz1) / 2, fx1 - fx0, 0.08, fz1 - fz0, { shadow: false });
      for (const [axis, at, dir, a, c, max] of [['x', z0, 1, fx0, fx1, d], ['x', z1, -1, fx0, fx1, d], ['z', x0, 1, fz0, fz1, w], ['z', x1, -1, fz0, fz1, w]] as [Axis, number, number, number, number, number][]) {
        const ext = at <= 0 || at >= max, side: Side = axis === 'x' ? (at <= 0 ? 'N' : 'S') : at <= 0 ? 'O' : 'E', holes: Hole[] = [], add = (p: number, q: number, y0: number, y1: number) => { const s = Math.max(p, a), t = Math.min(q, c); if (t - s > 0.01) holes.push({ a: s, b: t, y0, y1 }); };
        if (ext) { for (const f of l.win) if (f[0] === side) add(f[1], f[2], f[3], f[4]); if (!i && this.o.front[0] === side) add(this.o.front[1], this.o.front[1] + 1, 0, 2.1); } else { for (const [, ax, dat, da] of l.doors) if (ax === axis && dat === at) add(da, da + 0.95, 0, 2.08); for (const [ax, oa, p, q, top] of l.open ?? []) if (ax === axis && oa === at) add(p, q, 0, top); }
        const line = ext ? at + dir * 0.28 : at + dir * 0.03, t = ext ? 0.04 : 0.06; b.wall(axis, a, c, 0, H, holes, [{ mat: m, at: line, t }], ext ? undefined : line, 0.06);
        const low = holes.filter((k) => k.y0 < 0.05).map((k) => ({ ...k, y1: 0.08 })); if (r.c !== 'tiles') b.wall(axis, a, c, 0, 0.08, low, [{ mat: skirt, at: line + dir * (t / 2 + 0.006), t: 0.012 }]);
      }
      return room;
    });
    // Murs extérieurs : ce qui arrête le joueur (les vitres s'ajoutent aux fenêtres)
    for (const [side, axis, at, len] of [['N', 'x', 0.13, w], ['S', 'x', d - 0.13, w], ['O', 'z', 0.13, d], ['E', 'z', w - 0.13, d]] as [Side, Axis, number, number][]) { const holes: Hole[] = l.win.filter((f) => f[0] === side).map((f) => ({ a: f[1], b: f[2], y0: f[3], y1: f[4] })); if (!i && this.o.front[0] === side) holes.push({ a: this.o.front[1], b: this.o.front[1] + 1, y0: -0.2, y1: 2.1 }); b.wall(axis, 0, len, -0.2, LEVEL, holes, [], at, E); }
    if (above) this.climbs[i] = buildStairs(b, h, l.stairs!, A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.6 }), white, { near: (axis, at) => l.rooms.some((r) => (axis === 'x' ? [r.b[1], r.b[3]] : [r.b[0], r.b[2]]).some((v) => Math.abs(v - at) < 0.36)) });
    // Portes intérieures
    const casing = A.plain('#f4f2ec', 0.5, 0, true);
    for (const [id, axis, at, a, into] of l.doors) {
      const B = (u: number, y: number, o: number, su: number, sy: number, so: number) => (axis === 'x' ? b.box(casing, u, y, at + o, su, sy, so) : b.box(casing, at + o, y, u, so, sy, su));
      for (const [u, uw, y, hh] of [[a + 0.022, 0.044, 1.04, 2.08], [a + 0.928, 0.044, 1.04, 2.08], [a + 0.475, 0.95, 2.06, 0.044]]) B(u, y, 0, uw, hh, 0.14);
      for (const s of [-1, 1]) for (const [u, uw, y, hh] of [[a - 0.03, 0.07, 1.07, 2.14], [a + 0.98, 0.07, 1.07, 2.14], [a + 0.475, 1.08, 2.115, 0.07]]) B(u, y, s * 0.076, uw, hh, 0.02);
      const did = this.o.id === 'diallo' && id === 'chambre2' ? 'l-chambre' : this.o.k + id, lw = 0.854, X = axis === 'x', door = this.t.door(new Door(did, P, this.t.sound, X ? h.at(a + 0.048, 0.01, at) : h.at(at, 0.01, a + 0.048), P.turn - (X ? 0 : Math.PI / 2), new THREE.Vector3(lw, 2.02, 0.045), h.leaf(lw, 2.02, '#efece4', false, false), 1.5, X ? -into : into));
      const op: Opening = { door, c: X ? h.at(a + 0.475, 0, at) : h.at(at, 0, a + 0.475), n: X ? this.dir(0, -into) : this.dir(-into, 0) }; this.doors.push(op);
      const ri = l.rooms.findIndex((r) => (X ? (into < 0 ? r.b[3] === at : r.b[1] === at) && a + 0.4 > r.b[0] && a + 0.4 < r.b[2] : (into < 0 ? r.b[2] === at : r.b[0] === at) && a + 0.4 > r.b[1] && a + 0.4 < r.b[3])), lock = l.rooms[ri]?.lock;
      const p: PrivateRoom | null = lock ? { id: lock, door, at: op, room: made[ri], busy: null, light: this.latch(door) } : null; if (p) this.privates.push(p);
      this.t.add({ id: 'porte-' + did, pos: door.handle, reach: 1.7, label: () => (p?.busy ? 'Toquer (occupé)' : (door.open ? 'Fermer la ' : 'Ouvrir la ') + 'porte'), use: () => { if (p?.busy) { this.t.sound.knock(); const n = this.g.npcs.list.find((k) => k.p.id === p.busy); setTimeout(() => n && this.g.hud.toast(`${n.p.name} : « ${p.id === 'wc' ? 'Occupé !' : 'Je suis sous la douche, deux minutes !'} »`), 700); } else door.toggle(this.g.player.pos); } });
    }
    this.privates.sort((p) => (p.id === 'douche' ? -1 : 1));
    // Plafonniers + interrupteurs (à côté de la première porte ou du premier passage)
    l.rooms.forEach((r, ri) => {
      const [x0, z0, x1, z1] = r.b, [x, z] = r.lamp ?? [(x0 + x1) / 2, (z0 + z1) / 2], id = this.o.k + 'l' + i + '-' + ri, Y = H - 1.17 * 0.55;
      this.t.prop('modern_ceiling_lamp_01', x, Y, z, 0, { scale: 0.55 }); const glow = A.plain('#fff6e6', 0.4, 0, true, { emissive: '#ffe2b8', emissiveIntensity: 0, name: id } as never); h.mesh(new THREE.SphereGeometry(0.105, 24, 16), glow, x, Y + 0.23, z).castShadow = false;
      const lamp: Lamp = { id, pos: h.at(x, H - 0.66, z), color: '#ffd9a8', power: r.power ?? 20, on: false, glow: [glow], kind: 'room' }; this.light.lamps.push(lamp); this.lamps.push({ lamp, room: made[ri].name });
      const gaps: [Axis, number, number, number][] = [...l.doors.map((q) => [q[1], q[2], q[3], q[3] + 0.95] as [Axis, number, number, number]), ...(l.open ?? []).map((q) => [q[0], q[1], q[2], q[3]] as [Axis, number, number, number]), ...(!i ? [[this.o.front[0] === 'S' ? 'x' : 'z', this.o.front[0] === 'S' ? d : w, this.o.front[1], this.o.front[1] + 1] as [Axis, number, number, number]] : [])];
      for (const [ax, at, a, c] of gaps) {
        const lo = ax === 'x' ? x0 : z0, hi = ax === 'x' ? x1 : z1, e0 = ax === 'x' ? z0 : x0, e1 = ax === 'x' ? z1 : x1; if ((at !== e0 && at !== e1) || c < lo + 0.1 || a > hi - 0.1) continue; const u = c + 0.28 < hi - 0.3 ? c + 0.22 : a - 0.28 > lo + 0.3 ? a - 0.22 : null; if (u === null) continue;
        const ext = at <= 0 || at >= (ax === 'x' ? d : w), v = at + (at === e0 ? 1 : -1) * (ext ? 0.305 : 0.065), [sx, sz] = ax === 'x' ? [u, v] : [v, u]; b.box(A.plain('#fbfaf6', 0.35, 0, true), sx, 1.12, sz, ax === 'x' ? 0.08 : 0.014, 0.08, ax === 'x' ? 0.014 : 0.08, { shadow: false });
        this.t.add({ id: 'lampe-' + id, pos: h.at(sx, 1.12, sz), reach: 1.5, label: () => (lamp.on ? 'Éteindre' : 'Allumer') + ' la lumière', use: () => { lamp.on = !lamp.on; this.t.sound.click(); } }); break;
      }
    });
  }

  // ---------- Meubles ----------
  /** Installe un coin meublé du plan. Chaque bloc garde ses propres coordonnées ; frame() le met à sa place. */
  private put(b: Builder, [what, x, z, r = 0, o = {}]: Put, i: number) {
    const k = this.o.k, S = this.o.style, h = this.house, t = this.t, A = t.assets, P = t.physics, W = -Math.PI / 2, id = k + what + this.n++, F = (ox: number, oz: number, base = 0) => this.frame(i, x, z, r + base, ox, oz);
    switch (what) {
      case 'salon': F(0.3, 6.7, 3); return this.living(k, S);
      case 'cuisine': F(11.7, 6.71, 1); return this.kitchen(b);
      case 'table': F(8.9, 6.7); return this.dining(k);
      case 'lit': F(1.15, 0.26); return this.bed(o.who, o.m ? -1 : 1);
      case 'armoire': { F(4.27, 1.75, 1); const w = h.makeWardrobe((o.who ?? id) + '-armoire', 'l’armoire' + (o.who ? ' ' + de(NAMES[o.who]) : ''), 3.96, 1.75, 0); if (o.who) this.spot('armoire-' + o.who, 'armoire', 3.18, 1.75, Math.PI / 2, { who: o.who, on: w }); return; }
      case 'bureau': F(0.28, 3.35, 3); return this.desk(o.who!, !!o.s);
      case 'biblio': { F(1.5, 4.57); t.furniture(id, 'wooden_display_shelves_01', 'la bibliothèque', 24, 1.5, 0, 4.57 + 0.18, W); this.books('livres' + this.n, 1.37, 0.791, 4.77, 0); return; }
      case 'commode': F(0, 0); t.furniture(id, 'drawer_cabinet', 'la commode', 20, 0, 0, 0.36, 0); return;
      case 'plante': F(0, 0); t.furniture(id, o.model ?? 'potted_plant_01', 'la plante', 8, 0, 0, 0, this.n, { scale: o.s ?? 0.85 }); return;
      case 'cadre': if (o.y === -9) return; F(0, 0); h.frame(o.model ?? 'hanging_picture_frame_01', 0, 1.65, 0.012, 0, 0.95); return;
      case 'horloge': F(0, 0); h.wallClock(id, 0, 1.95, 0.015, 0); return;
      case 'chat': F(0, 0); t.item(k + 'chat', 'concrete_cat_statue', { label: 'le chat en pierre', mass: 3 }, 0, 0.02, 0, 1.2); return;
      case 'ballon': F(0, 0); t.item('karim-ballon', 'football', { label: 'le ballon de Karim', mass: 0.43, round: true }, 0, 0.02, 0, 0, { only: /_inflated/, hide: /deflated/ }); return;
      case 'poubelle': F(0, 0); t.furniture(id, 'metal_trash_can', 'la poubelle', 3, 0, 0, 0, 0, { scale: 0.6, only: /^(?!.*rust)/i }); return;
      case 'patere': { F(0, 0); const oak = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.7 }), metal = A.plain('#26272a', 0.45, 0.8, true); h.kit(id, 'le portemanteau', 6, 0, 0, 0, 0, (q) => { q.box(metal, 0, 0.02, 0, 0.36, 0.04, 0.36); q.box(oak, 0, 0.9, 0, 0.045, 1.75, 0.045); for (const [a, c] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) q.box(oak, a, 1.62, c, a ? 0.2 : 0.03, 0.03, c ? 0.2 : 0.03); }); return; }
      case 'libre': F(0, 0); this.spot('sport', 'sport', 0, 0, Math.PI); this.spot('causer-a', 'causer', -0.55, 0, Math.PI / 2); this.spot('causer-b', 'causer', 0.55, 0, W); return;
      case 'musique': F(0, 0); t.item(k + 'ukulele', 'Ukulele_01', { label: 'le ukulélé', mass: 0.6, play: 'ukulele' }, 0, t.furniture(id, 'small_wooden_table_01', 'la petite table', 9, 0, 0, 0.46, 0) && P.groundYAny(0, 0.46) + 0.03, 0.46, 0.3); t.item(k + 'enceinte', 'boombox', { label: 'le poste radio', mass: 2.5 }, -0.74, 0.02, 0.34, 0); return;
      case 'piece': F(0, 0); return this.den(o.use!, o.deep!);
      case 'douche': return this.shower(b, i, x, z, r, o.m ? -1 : 1);
      case 'lavabo': F(6.7, 2.1, 1); return this.vanity(b);
      case 'lave-linge': { F(6.71, 3.25, 1); const cer = A.plain('#f7f8f8', 0.12, 0, true), chrome = A.plain('#d5d7d9', 0.12, 1, true); b.box(cer, 6.42, 0.43, 3.25, 0.58, 0.86, 0.6, { solid: true }); h.mesh(new THREE.TorusGeometry(0.17, 0.03, 12, 36), chrome, 6.125, 0.45, 3.25, Math.PI / 2); h.mesh(new THREE.CircleGeometry(0.16, 32), A.plain('#20262b', 0.1, 0.2, true), 6.124, 0.45, 3.25, W); return; }
      case 'toilettes': { F(7.42, 0); const seat = h.toilet(b, 7.42), turn = P.turn; t.add({ id: k + 'toilettes', pos: h.at(7.42, 0.5, 0.45), reach: 1.8, sight: false, label: () => (this.g.player.free ? 'Utiliser les toilettes' : null), use: () => { this.g.player.sit(seat.clone(), turn, 'wc'); this.g.needs.set('vessie', 100); } }); this.spot('wc', 'wc', 7.42, 1.02, Math.PI); return; }
    }
    throw new Error('Meuble inconnu dans un plan : ' + what);
  }
  setTv(on: boolean) { if (on && (this.tv.item.eaten || this.tv.item.held)) return; this.tv.on = this.tvLamp.on = on; }
  private living(k: string, S: HomePlan['style']) {
    const h = this.house, t = this.t, A = t.assets, W = -Math.PI / 2, [w1, w2] = this.o.who; h.rug(2.3, 6.7, 2.6, 2.6, S.rug);
    t.furniture(k + 'meuble-tele', 'modern_wooden_cabinet', 'le meuble télé', 28, 0.62, 0, 6.7, Math.PI / 2);
    this.tv.mat = new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.12, emissive: '#fff', emissiveMap: h.tv.tex, emissiveIntensity: 0 }); A.insideMats.add(this.tv.mat); const black = A.plain('#0c0c0d', 0.35, 0.3, true);
    const tv = (this.tv.item = h.kit(k + 'tele', 'la télé', 12, 0.54, 0.685, 6.7, 0, (q) => { q.box(black, 0, 0.515, 0, 0.035, 0.76, 1.3); q.box(black, 0, 0.075, 0, 0.03, 0.14, 0.12); q.box(black, 0.03, 0.0075, 0, 0.2, 0.015, 0.5); h.mesh(new THREE.PlaneGeometry(1.26, 0.71), this.tv.mat, 0.0185, 0.52, 0, Math.PI / 2); }, [[-0.02, 0.13, -0.65, 0.02, 0.9, 0.65], [-0.07, 0, -0.25, 0.13, 0.13, 0.25]], { fragile: true, onBreak: () => this.setTv(false) }));
    this.tv.pos.copy(h.at(0.6, 1.2, 6.7)); this.tvLamp = { id: k + 'tv', pos: h.at(0.85, 1.5, 6.7), color: '#9cc0ff', power: 3, on: false, glow: [], kind: 'small' }; this.light.lamps.push(this.tvLamp); t.link(tv, this.tv.pos, this.tvLamp.pos);
    t.add({ id: k + 'tv', pos: this.tv.pos, reach: 4, on: tv, label: () => (tv.eaten || tv.held ? null : (this.tv.on ? 'Éteindre' : 'Allumer') + ' la télé'), use: () => { this.setTv(!this.tv.on); t.sound.click(); } });
    if (S.sofa === 'cuir') {
      const sofa = t.furniture(k + 'canape', 'sofa_02', 'le canapé', 42, 4.0, 0, 6.7, W, { scale: 1.12 }); for (const [i, z] of [6.2, 6.7, 7.2].entries()) h.seat(k + 'canape' + i, sofa, 3.87, 0.44, z, W);
      for (const [who, z] of [[w1, 6.2], [w2, 7.2]] as [string | undefined, number][]) if (who) this.spot('canape-' + who, 'canape', 3.87, z, W, { who, on: sofa, y: 0.44, near: [3.2, z] });
    } else for (const [i, z] of [5.95, 7.35].entries()) {
      const c = t.furniture(k + 'fauteuil' + i, i ? 'mid_century_lounge_chair' : 'modern_arm_chair_01', 'le fauteuil', 14, 3.95, 0, z, W), who = [w1, w2][i]; h.seat(k + 'fauteuil' + i, c, 3.87, 0.42, z, W); if (who) this.spot('canape-' + who, 'canape', 3.87, z, W, { who, on: c, y: 0.42, near: [3.15, z] });
    }
    t.furniture(k + 'table-basse', 'modern_coffee_table_01', 'la table basse', 11, 2.3, 0.018, 6.7); t.item(k + 'magazine', 'binder_notebook', { label: 'le carnet', mass: 0.4 }, 2.3, 0.43, 6.5, 0.4, { only: /closed/ }); t.item(k + 'vase', S.sofa === 'cuir' ? 'ceramic_vase_04' : 'ceramic_vase_02', { label: 'le vase', mass: 0.8, fragile: true }, 2.3, 0.42, 7.05);
  }

  private kitchen(b: Builder) {
    const k = this.o.k, h = this.house, t = this.t, A = t.assets, P = t.physics;
    const face = A.plain(this.o.style.kitchen, 0.45, 0, true), top = A.mat('marble_01', { size: 1.4, inside: true, rough: 0.35 }), steel = A.plain('#c4c6c8', 0.25, 1, true), dark = A.plain('#22211f', 0.8, 0, true), wall = A.mat('rounded_square_tiled_wall', { size: 1.1, inside: true, rough: 0.5, color: '#e8efe9' });
    const unit = (z0: number, z1: number) => { const w = z1 - z0, z = (z0 + z1) / 2, x = 11.43; b.box(dark, x + 0.02, 0.05, z, 0.5, 0.1, w); b.box(face, x, 0.48, z, 0.58, 0.76, w); const n = Math.max(1, Math.round(w / 0.5)); for (let i = 0; i < n; i++) { const u = z0 + (w / n) * (i + 0.5); b.box(face, x - 0.3, 0.39, u, 0.022, 0.56, w / n - 0.012); b.box(face, x - 0.3, 0.76, u, 0.022, 0.15, w / n - 0.012); b.box(steel, x - 0.32, 0.79, u, 0.016, 0.012, 0.16); b.box(steel, x - 0.32, 0.55, u + (w / n / 2 - 0.06), 0.016, 0.16, 0.012); } P.staticBox(x, 0.45, z, 0.64, 0.9, w); };
    unit(5.45, 6.6); unit(7.1, 8.7); b.box(top, 11.41, 0.88, 7.9, 0.66, 0.04, 1.6);
    b.box(top, 11.41, 0.88, 5.58, 0.66, 0.04, 0.26); b.box(top, 11.41, 0.88, 6.44, 0.66, 0.04, 0.32); b.box(top, 11.15, 0.88, 6.0, 0.14, 0.04, 0.58); b.box(top, 11.68, 0.88, 6.0, 0.12, 0.04, 0.58); b.box(steel, 11.42, 0.866, 6.0, 0.42, 0.012, 0.58); // évier
    this.sinkWater = h.tap(k + 'evier', 11.67, 0.9, 6.0, -Math.PI / 2, 0.87, () => { this.g.needs.add('hygiene', 8); this.g.hud.toast('Mains propres.'); }); b.box(wall, 11.695, 1.15, 7.08, 0.016, 0.5, 3.25, { shadow: false });
    t.prop('electric_stove', 11.42, 0, 6.85, -Math.PI / 2, { solid: 'box' }); this.stoveMat = new THREE.MeshStandardMaterial({ color: '#1a1515', emissive: '#ff3a10', emissiveIntensity: 0, roughness: 0.6 }); A.insideMats.add(this.stoveMat); h.mesh(new THREE.TorusGeometry(0.06, 0.007, 8, 28), this.stoveMat, 11.29, 0.875, 6.73, 0, Math.PI / 2);
    this.stove.copy(h.at(11.29, 0.9, 6.73)); b.box(steel, 11.5, 1.66, 6.85, 0.44, 0.06, 0.52); b.box(steel, 11.6, 2.13, 6.85, 0.24, 0.9, 0.24);
    for (const [z0, z1] of [[5.45, 6.55], [7.2, 8.6]]) { b.box(face, 11.55, 1.95, (z0 + z1) / 2, 0.34, 0.7, z1 - z0, { solid: true }); const n = Math.round((z1 - z0) / 0.5); for (let i = 0; i < n; i++) { const w = (z1 - z0) / n, u = z0 + w * (i + 0.5); b.box(face, 11.37, 1.95, u, 0.02, 0.68, w - 0.012); b.box(steel, 11.355, 1.72, u + w / 2 - 0.05, 0.014, 0.14, 0.012); } }
    // Frigo avec une vraie porte
    const enamel = A.plain(this.o.style.fridge, 0.3, 0.1, true), in_ = A.plain('#f7f9fa', 0.4, 0, true), fx = 11.4, fz = 5.07, S = { solid: true };
    b.box(enamel, fx, 0.95, fz - 0.33, 0.62, 1.86, 0.04, S); b.box(enamel, fx, 0.95, fz + 0.33, 0.62, 1.86, 0.04, S); b.box(enamel, fx + 0.29, 0.95, fz, 0.04, 1.86, 0.66, S); b.box(enamel, fx, 1.86, fz, 0.62, 0.05, 0.7, S); b.box(enamel, fx, 0.05, fz, 0.62, 0.1, 0.7, S); for (const y of [0.55, 0.95, 1.35]) b.box(in_, fx, y, fz, 0.54, 0.014, 0.62, { solid: true, shadow: false });
    const fd = new THREE.Group(), dm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.84, 0.055), enamel); dm.position.set(0.35, 0.92, 0); dm.castShadow = true; const hd = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.03), steel); hd.position.set(0.64, 1.05, 0.045); fd.add(dm, hd);
    this.fridge = t.door(new Door(k + 'frigo', P, t.sound, h.at(fx - 0.345, 0.04, fz - 0.35), P.turn - Math.PI / 2, new THREE.Vector3(0.7, 1.84, 0.055), fd, 1.7, -1)); t.add({ id: k + 'frigo', pos: this.fridge.handle, reach: 1.8, label: () => (this.fridge.open ? 'Fermer' : 'Ouvrir') + ' le frigo', use: () => this.fridge.toggle() });
    t.item(k + 'citron', 'lemon', { label: 'le citron', food: 5, mass: 0.2 }, fx, 0.98, fz - 0.1); t.item(k + 'gateau', 'carrot_cake', { label: 'le gâteau', food: 38, mass: 0.4 }, fx, 1.37, fz);
    t.item(k + 'micro', 'vintage_microwave', { label: 'le micro-ondes', mass: 9 }, 11.45, 0.905, 8.3, -Math.PI / 2, { scale: 0.55 }); t.item(k + 'bouilloire', 'vintage_electric_kettle', { label: 'la bouilloire', mass: 0.9 }, 11.45, 0.905, 7.75, 0.6, { scale: 0.85 }); t.item(k + 'poele', 'brass_pan_01', { label: 'la poêle', mass: 0.8 }, 11.29, 0.89, 6.73, 2.6); t.item(k + 'planche', 'wooden_cutting_board', { label: 'la planche à découper', mass: 0.5 }, 11.4, 0.905, 7.35, Math.PI / 2);
    const E = Math.PI / 2; this.spot('cuisiniere', 'cuisiner', 10.78, 6.75, E); this.spot('evier', 'evier', 10.78, 6.0, E); this.spot('frigo', 'frigo', 10.25, 5.25, E);
  }
  private dining(k: string) {
    const h = this.house, t = this.t, [w1, w2] = this.o.who; t.furniture(k + 'table', 'dining_table', 'la table', 24, 8.9, 0, 6.7, 0, { scale: 0.8 }); const ty = t.physics.groundYAny(8.9, 6.7);
    for (const [i, [x, z, r, who]] of ([[8.45, 5.92, 0, w1], [9.35, 5.92, 0, w2], [8.45, 7.48, Math.PI, undefined], [9.35, 7.48, Math.PI, undefined]] as [number, number, number, string | undefined][]).entries()) { const c = t.furniture(k + 'chaise' + i, 'dining_chair_02', 'la chaise', 5, x, 0, z, r); h.seat(k + 'table' + i, c, x, 0.47, z, r); if (who) { this.spot('table-' + who, 'manger', x, z, r, { who, on: c, y: 0.47, near: [i ? x + 0.65 : x - 0.65, z] }); this.tables[who] = h.at(x, ty + 0.005, z + 0.5); } }
    t.item(k + 'bol', 'wooden_bowl_01', { label: 'le bol', mass: 0.4, hollow: true }, 8.9, ty + 0.01, 6.85); t.item(k + 'pomme', 'food_apple_01', { label: 'la pomme', food: 12, mass: 0.2 }, 8.9, ty + 0.09, 6.85);
  }
  /** Rangée de livres posée sur une tablette (12 volumes, on peut la soulever d'un bloc). */
  private books(id: string, x: number, y: number, z: number, rot: number, n = 0) { this.t.furniture(this.o.k + id, 'book_encyclopedia_set_01', 'les livres', 5, x, y, z, rot, { only: [/book(0[1-9]|1[0-2])/, /book0[1-9]/, /book0[1-7]/][n % 3] }); }
  private bed(who: string | undefined, s: number) {
    const h = this.house, t = this.t, bx = 1.15, color = this.o.style.bed[who ?? ''] ?? '#888888', id = who ?? this.o.k + 'amis', bed = h.makeBed(id + '-lit', 'le lit', bx, 1.36, color);
    if (who) {
      this.spot('lit-' + who, 'dormir', bx, 0.62, 0, { who, on: bed, y: 0.5, near: [bx + s * 1.15, 1.9] }); this.spot('bord-' + who, 'dormir', bx + s * 0.667, 1.9, (s * Math.PI) / 2, { who, on: bed, y: 0.5, near: [bx + s * 1.15, 1.9] });
      const bl = h.mesh(h.soft(1.62, 0.46, 1.75, 0.8, 4, 3), t.assets.mat('rough_linen', { size: 0.4, flat: true, color, inside: true, normal: 0.6 }), bx, 0.65, 1.86, 0); bl.rotation.set(0, t.physics.turn, 0); bl.userData.turn = t.physics.turn; bl.visible = false; t.link(bed, bl.position); this.blankets.set(who, bl);
    }
    const g = new THREE.Group(), m = new THREE.Mesh(h.soft(0.62, 0.16, 0.42, 0.75, 1), h.sheet()); m.castShadow = m.receiveShadow = true; m.position.y = 0.08; g.add(m); t.item(id + '-oreiller', '', { label: "l'oreiller", mass: 0.5 }, bx, 0.51, 0.6, 0, { obj: g });
    t.furniture(id + '-chevet', 'side_table_01', 'la table de chevet', 9, bx + s * 1.1, 0, 0.55); t.item(id + '-reveil', 'alarm_clock_01', { label: 'le réveil', mass: 0.3 }, bx + s * 1.1, 0.56, 0.55, 0.2);
    h.mesh(new THREE.BoxGeometry(0.85, 0.018, 1.3), t.assets.mat('curly_teddy_natural', { size: 0.6, inside: true, color: this.o.style.rug }), bx + s * 1.3, 0.009, 1.75).castShadow = false;
  }
  private desk(who: string, small: boolean) {
    const h = this.house, t = this.t; if (small) { t.furniture(who + '-bureau', 'small_wooden_table_01', 'la petite table', 9, 0.58, 0, 3.35, Math.PI / 2); t.item(who + '-photo', 'standing_picture_frame_01', { label: 'le cadre photo', mass: 0.3, fragile: true }, 0.55, t.physics.groundYAny(0.58, 3.35) + 0.02, 3.35, Math.PI / 2); return; }
    t.furniture(who + '-bureau', 'wooden_table_02', 'le bureau', 16, 0.72, 0, 3.35, Math.PI / 2); h.seat(who + '-chaise', t.furniture(who + '-chaise', 'painted_wooden_chair_01', 'la chaise', 4, 1.44, 0, 3.35, -Math.PI / 2), 1.42, 0.45, 3.35, -Math.PI / 2); const top = 0.68;
    if (who === 'karim' || who === 'paul') t.furniture(who + '-ordi', 'classic_laptop', "l'ordinateur", 2.2, top, 0.8, 3.35, Math.PI / 2, { scale: 0.6, hide: /stand/, fragile: true });
    if (who === 'lena') { t.item('lena-poste', 'boombox', { label: 'le poste radio', mass: 2.5 }, top, 0.82, 3.1, Math.PI / 2, { scale: 0.7 }); t.item('lena-cadre', 'standing_picture_frame_01', { label: 'le cadre photo', mass: 0.3, fragile: true }, top, 0.82, 3.65, Math.PI / 2); }
    if (who === 'henri') { t.item('henri-lampe', 'desk_lamp_arm_01', { label: 'la lampe', mass: 1.4, fragile: true }, top, 0.82, 3.0, 0.4); t.item('henri-photo', 'standing_picture_frame_01', { label: 'le cadre photo', mass: 0.3, fragile: true }, top, 0.82, 3.6, Math.PI / 2); }
    if (who === 'jules') { t.furniture('jules-console', 'gaming_console', 'la console', 2, top, 0.8, 3.1, Math.PI / 2, { fragile: true }); t.item('jules-manette', 'gamepad', { label: 'la manette', mass: 0.3 }, top + 0.12, 0.82, 3.6, 0.5); }
  }
  /** Pièce perso. Mur principal en z = 0, milieu en x = 0 ; deep = distance jusqu'au mur d'en face. */
  private den(use: Extra, deep: number) {
    const h = this.house, t = this.t, A = t.assets, P = t.physics, k = this.o.k, W = -Math.PI / 2, PI = Math.PI;
    const shelf = (id: string, x: number, z: number, r: number) => t.furniture(k + id, 'wooden_display_shelves_01', 'la bibliothèque', 24, x, 0, z, r);
    if (use === 'bibliotheque') {
      h.rug(0, 1.9, 2.0, 1.6, this.o.style.rug); for (const [i, x] of [-1.12, 0.08].entries()) { shelf('etagere' + i, x, 0.19, W); for (const [j, [row, y]] of [[-1, 0.791], [0, 0.791], [1, 0.791], [0, 1.166], [i - 1, 0.415]].entries()) this.books('tome' + i + j, x - 0.13 + row * 0.352, y, 0.2, 0, j + i); }
      h.seat(k + 'lecture', t.furniture(k + 'lecture', 'modern_arm_chair_01', 'le fauteuil', 14, 0.3, 0, deep - 0.75, PI * 0.9), 0.3, 0.42, deep - 0.8, PI * 0.9); t.furniture(k + 'gueridon', 'side_table_01', 'le guéridon', 9, 1.15, 0, deep - 0.55); t.item(k + 'liseuse', 'desk_lamp_arm_01', { label: 'la lampe', mass: 1.4, fragile: true }, 1.15, 0.56, deep - 0.55, 0.6);
    } else if (use === 'cellier') {
      t.furniture(k + 'reserve', 'steel_frame_shelves_03', "l'étagère", 18, -0.3, 0, 0.26, 0); t.item(k + 'carton', 'cardboard_box_01', { label: 'le carton', mass: 1.5 }, -0.85, 0.02, 1.2, 0.3); t.item(k + 'panier', 'wicker_basket_01', { label: 'le panier', mass: 0.5 }, -0.8, 0.02, 1.9, 1.5);
    } else if (use === 'atelier') {
      h.rug(0, 1.5, 1.8, 1.3, this.o.style.rug); t.furniture(k + 'plan', 'wooden_table_02', 'la table à dessin', 18, 0, 0, 0.45, 0); h.seat(k + 'tabouret', t.furniture(k + 'tabouret', 'wooden_stool_01', 'le tabouret', 3, 0, 0, 1.2, PI), 0, 0.46, 1.2, PI); const y = P.groundYAny(0, 0.45) + 0.02;
      t.item(k + 'croquis', 'binder_notebook', { label: 'le carnet de croquis', mass: 0.4 }, -0.2, y, 0.45, 1.2, { only: /closed/ }); t.item(k + 'architecte', 'desk_lamp_arm_01', { label: "la lampe d'architecte", mass: 1.4, fragile: true }, 0.35, y, 0.35, 2.4); t.furniture(k + 'plans', 'drawer_cabinet', 'le meuble à plans', 20, 1.45, 0, 0.36, 0); t.furniture(k + 'maquettes', 'steel_frame_shelves_01', "l'étagère", 18, 0.6, 0, deep - 0.28, PI, { scale: 0.094 });
    } else {
      const cloth = A.plain('#f3f1ec', 0.95, 0, true), leg = A.plain('#222426', 0.5, 0.6, true);
      h.kit(k + 'fond', 'le fond photo', 8, 0, 0, 0.35, 0, (q) => { q.box(cloth, 0, 1.15, -0.06, 1.9, 2.2, 0.02); for (const x of [-1, 1]) { q.box(leg, x, 1.1, 0, 0.035, 2.2, 0.035); q.box(leg, x, 0.02, 0, 0.035, 0.03, 0.5); } q.box(leg, 0, 2.2, 0, 2.05, 0.035, 0.035); });
      h.kit(k + 'appareil', "l'appareil photo", 3, 0, 0, 2.6, 0, (q) => { for (const [c, a] of [[0, 0.3], [0.27, -0.17], [-0.27, -0.17]]) h.mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.27, 8), leg, c / 2, 0.62, a / 2, 0, -Math.atan2(a, 1.24), Math.atan2(c, 1.24)); q.box(leg, 0, 1.28, 0, 0.14, 0.1, 0.09); q.box(leg, 0, 1.28, -0.09, 0.07, 0.07, 0.11); });
      h.seat(k + 'modele', t.furniture(k + 'modele', 'wooden_stool_01', 'le tabouret', 3, 0, 0, 1.1, 0), 0, 0.46, 1.1, 0); t.furniture(k + 'tirages', 'steel_frame_shelves_03', "l'étagère", 18, -1.2, 0, deep - 0.3, PI);
    }
  }
  /** Douche d'angle aux parois dépolies : on ne voit rien au travers. (x, z) = milieu, contre le mur du fond ; s = côté de la paroi. */
  private shower(b: Builder, i: number, x: number, z: number, r: number, s: number) {
    this.frame(i, x, z, r, 0, 0); const h = this.house, A = this.t.assets, cer = A.plain('#f7f8f8', 0.12, 0, true), chrome = A.plain('#d5d7d9', 0.12, 1, true), frost = A.plain('#e9f0f2', 0.55, 0, true);
    b.box(cer, 0, 0.04, 0.5, 1.02, 0.08, 1.0, { solid: true }); b.box(frost, s * 0.5, 1.06, 0.5, 0.03, 1.95, 1.0, { solid: true }); b.box(chrome, s * 0.5, 2.045, 0.5, 0.04, 0.03, 1.02); b.box(chrome, 0, 2.06, 0.2, 0.02, 0.02, 0.4); h.mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.014, 32), chrome, 0, 2.04, 0.4);
    this.spot('douche', 'douche', 0, 1.36, Math.PI);
  }
  private vanity(b: Builder) {
    const h = this.house, A = this.t.assets, k = this.o.k, cer = A.plain('#f7f8f8', 0.12, 0, true), oak = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.65 }), W = -Math.PI / 2;
    b.box(oak, 6.49, 0.55, 2.1, 0.42, 0.5, 0.9, { solid: true }); b.box(cer, 6.48, 0.825, 2.1, 0.46, 0.05, 0.94);
    h.mesh(new THREE.LatheGeometry([[0, 0.02], [0.12, 0.025], [0.17, 0.07], [0.2, 0.12], [0.212, 0.12], [0.2, 0.05], [0.14, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 40), A.plain('#f7f8f8', 0.12, 0, true, { side: THREE.DoubleSide }), 6.46, 0.85, 2.1); this.basin = h.tap(k + 'lavabo', 6.67, 0.85, 2.1, W, 0.87);
    b.box(A.plain('#2e2c2a', 0.4, 0.7, true), 6.69, 1.6, 2.1, 0.02, 0.95, 0.85); h.mesh(new THREE.PlaneGeometry(0.8, 0.9), A.plain('#c9d2d4', 0.03, 1, true), 6.678, 1.6, 2.1, W); this.spot('lavabo', 'laver', 5.95, 2.1, Math.PI / 2);
  }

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
    const p = this.g.player.pos, d = Math.hypot(p.x - this.mid.x, p.z - this.mid.z), here = this.inside(p); const D0 = this.o.flat ? 16 : 21; this.near = here || d < (this.near ? D0 + 2 : D0); this.group.visible = this.near; this.far.visible = !this.near; if (!this.near) return 0;
    const show = here || (d < (this.deco.visible ? 14.5 : 13.5) && Math.abs(p.y - this.y) < 4); this.deco.visible = show;
    for (const r of this.privates) r.light.material = r.busy ? this.engaged : this.free;
    this.tv.mat.emissiveIntensity = this.tv.on ? 1.5 : 0; this.steam.update(dt); this.pan.update(dt);
    const D = this.gate.c, far = Math.hypot(p.x - D.x, p.z - D.z) + Math.abs(p.y - D.y), busy = this.g.npcs.list.some((n) => n.p.home === this.id && (n.life?.doing === 'sort' || (!n.life?.inside && n.pos.distanceTo(D) < 4)));
    // La porte se referme derrière toi, à l'aller comme au retour
    if (here && this.front.open && far > 2.4 && !busy) this.front.toggle();
    if (!here && far > 3.5) { this.away += dt; if (this.away > 1) { this.invited = false; if (this.front.open && !busy && !this.g.npcs.list.some((n) => n.pos.distanceTo(D) < 2)) this.front.toggle(); } } else this.away = 0;
    return Math.max(this.showerOn ? this.heard(this.privates[0].at.c) : 0, ...[this.sinkWater, this.basin].map((w) => (w.on ? this.heard(w.water.getWorldPosition(new THREE.Vector3())) * 0.6 : 0)));
  }
  /** Volume (0 à 1) d'un bruit fait ici, selon la distance du joueur. */
  heard(at: THREE.Vector3) { const p = this.g.player.pos, d = Math.hypot(p.x - at.x, p.z - at.z) + Math.abs(p.y - at.y) * 1.2; return THREE.MathUtils.clamp(1 - d / 9, 0, 1) * (this.inside(p) ? 1 : 0.25); }
}
