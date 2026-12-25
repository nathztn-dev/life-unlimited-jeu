// La maison de Karim et Léna : intérieur complet + « points d'activité » (où cuisiner, manger, dormir, se laver...).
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
export type PrivateRoom = { id: 'douche' | 'wc'; door: Door; room: Room; busy: string | null };

const X = 18.6, Z = 1.5, H = 2.6, CELL = 0.2;
/** Se repérer dans la maison et trouver son chemin entre les meubles. */
class Grid {
  private nx = Math.ceil(12 / CELL); private nz = Math.ceil(9 / CELL); private open = new Uint8Array(this.nx * this.nz); private stamp = '?';
  constructor(private t: Things) {}
  private id(x: number, z: number) { const i = Math.floor((x - X) / CELL), j = Math.floor((z - Z) / CELL); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  private center(k: number) { return new THREE.Vector3(X + ((k % this.nx) + 0.5) * CELL, 0, Z + (Math.floor(k / this.nx) + 0.5) * CELL); }
  /** Recalcule la carte si un meuble a bougé. */
  refresh() {
    let s = ''; for (const i of this.t.items) if (i.heavy && !i.fixed && !i.eaten && !i.held && i.aim.x > X && i.aim.x < X + 12 && i.aim.z > Z && i.aim.z < Z + 9) s += i.id + i.aim.x.toFixed(1) + i.aim.z.toFixed(1);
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

export class Homes {
  spots: Spot[] = []; taken = new Map<string, string>(); privates: PrivateRoom[] = []; doors: Door[] = []; lamps: { lamp: Lamp; room: string }[] = [];
  group = new THREE.Group(); grid: Grid; steam: Steam; pan: Steam; front!: Door; blankets = new Map<string, THREE.Mesh>(); tables: Record<string, THREE.Vector3> = {};
  tv = { on: false, mat: null as unknown as THREE.MeshStandardMaterial, item: null as unknown as Item, pos: new THREE.Vector3() }; private tvLamp!: Lamp;
  stoveMat!: THREE.MeshStandardMaterial; stove = new THREE.Vector3(); sinkWater!: { on: boolean; water: THREE.Mesh };
  /** Vrai quand un habitant t'a fait entrer. */
  invited = false; showerOn = false;
  readonly id = 'diallo';

  constructor(private g: Game, private t: Things, private light: Lighting, private house: House) {
    const scene = t.scene, first = t.items.length; t.scene = house.into = this.group; t.owner = 'karim'; scene.add(this.group);
    const b = new Builder(this.group, t.assets, t.physics);
    this.shell(b); this.living(); this.kitchen(b); this.bedrooms(); this.bath(b); house.org(); b.flush();
    t.scene = house.into = scene; t.owner = undefined; void first;
    this.grid = new Grid(t); this.steam = new Steam(this.group, 26, 0.5); this.pan = new Steam(this.group, 8, 0.12);
    this.front = t.doors.find((d) => d.id === 'voisin-' + this.id)!;
    t.add({ id: 'porte-karim', pos: this.front.handle, reach: 1.8, label: () => (this.inside(g.player.pos) || this.welcome || this.front.open ? (this.front.open ? 'Fermer' : 'Ouvrir') + ' la porte' : null), use: () => this.front.toggle() });
  }
  /** Le joueur peut-il entrer librement ? */
  get welcome() { return this.invited; }
  inside(p: THREE.Vector3) { return p.x > X + 0.1 && p.x < X + 11.9 && p.z > Z + 0.1 && p.z < Z + 8.85; }
  roomOf(p: THREE.Vector3) { return GUEST_ROOMS.find((r) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1) ?? null; }
  private spot(id: string, kind: SpotKind, x: number, z: number, face: number, o: { who?: string; on?: Item; y?: number; near?: [number, number] } = {}) { const s: Spot = { id, kind, pos: this.house.at(x, o.y ?? 0, z), face, who: o.who, on: o.on }; if (o.near) s.near = this.house.at(o.near[0], 0, o.near[1]); if (o.on) this.t.link(o.on, s.pos, ...(s.near ? [s.near] : [])); this.spots.push(s); return s; }
  usable(s: Spot) { return !s.on || (s.on.upright && !s.on.held && !s.on.eaten); }

  private shell(b: Builder) {
    const A = this.t.assets, h = this.house, P = this.t.physics; h.org(X, Z);
    const paint = (c: string) => A.mat('painted_plaster_wall', { size: 2.2, flat: true, color: c, inside: true, normal: 0.35, rough: 0.95 }), white = paint('#efe9dd'), warm = paint('#e3cdb0'), blue = paint('#b9c8cf'), rose = paint('#dcc3bb'), tiles = A.mat('long_white_tiles', { size: 1.6, inside: true, rough: 0.5 });
    const wood = A.mat('rectangular_parquet', { size: 2, inside: true, rough: 0.7 }), til = A.mat('interior_tiles', { size: 1.8, inside: true, rough: 0.55 });
    const R = (name: string, x0: number, x1: number, z0: number, z1: number, floor: 'wood' | 'tile') => { const r: Room = { name, x0: X + x0, x1: X + x1, z0: Z + z0, z1: Z + z1, floor }; GUEST_ROOMS.push(r); return r; };
    R('Chez Karim et Léna', 0.1, 11.9, 4.5, 8.85, 'wood'); R('Chambre de Karim', 0.1, 4.36, 0.1, 4.5, 'wood'); const bath = R('Salle de bain de Karim', 4.36, 6.76, 0.1, 4.5, 'tile'), wc = R('Toilettes de Karim', 6.76, 8.06, 0.1, 4.5, 'tile'); R('Chambre de Léna', 8.06, 11.9, 0.1, 4.5, 'wood');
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
    for (const [id, a, name, pr] of [['k-chambre', 3.2, 'porte', null], ['k-sdb', 5.1, 'porte', bath], ['k-wc', 6.92, 'porte', wc], ['l-chambre', 8.35, 'porte', null]] as const) {
      for (const [u, w, y, hh] of [[a + 0.022, 0.044, 1.04, 2.08], [a + 0.928, 0.044, 1.04, 2.08], [a + 0.475, 0.95, 2.06, 0.044]]) b.box(frame, u, y, 4.5, w, hh, 0.14);
      for (const s of [-1, 1]) for (const [u, w, y, hh] of [[a - 0.03, 0.07, 1.07, 2.14], [a + 0.98, 0.07, 1.07, 2.14], [a + 0.475, 1.08, 2.115, 0.07]]) b.box(frame, u, y, 4.5 + s * 0.076, w, hh, 0.02);
      const lw = 0.854, d = this.t.door(new Door(id, P, this.t.sound, h.at(a + 0.048, 0.01, 4.5), 0, new THREE.Vector3(lw, 2.02, 0.045), h.leaf(lw, 2.02, '#efece4', false, false), 1.5, 1)); this.doors.push(d);
      const p: PrivateRoom | null = pr ? { id: id === 'k-sdb' ? 'douche' : 'wc', door: d, room: pr, busy: null } : null; if (p) this.privates.push(p);
      this.t.add({ id: 'porte-' + id, pos: d.handle, reach: 1.7, label: () => (p?.busy ? 'Toquer (occupé)' : (d.open ? 'Fermer la ' : 'Ouvrir la ') + name), use: () => { if (p?.busy) { this.t.sound.knock(); const n = this.g.npcs.list.find((k) => k.p.id === p.busy); setTimeout(() => n && this.g.hud.toast(`${n.p.name} : « ${p.id === 'wc' ? 'Occupé !' : 'Je suis sous la douche, deux minutes !'} »`), 700); } else d.toggle(this.g.player.pos); } });
    }
    // Fenêtres (en coordonnées du monde)
    h.org(); h.window(b, 'x', Z + 8.74, 1, X + 1.1, X + 3.0, 0.75, 2.05, true, 2, false); h.window(b, 'x', Z + 8.74, 1, X + 8.8, X + 10.9, 0.75, 2.05, false, 2, false);
    for (const w of BACK) h.window(b, 'x', Z + 0.26, -1, X + w[0], X + w[1], w[2], w[3], true, 2, false); h.org(X, Z);
    // Plafonniers + interrupteurs
    for (const [id, x, z, sx, sz, pw, room] of [['k-salon', 2.4, 6.7, 5.2, 8.69, 30, 0], ['k-cuisine', 8.8, 6.6, 6.8, 8.69, 26, 0], ['k-chambre', 2.2, 2.6, 3.0, 4.43, 20, 1], ['k-sdb', 5.6, 2.4, 4.95, 4.43, 18, 2], ['k-wc', 7.4, 3.3, 6.83, 4.0, 10, 3], ['l-chambre', 10, 2.6, 9.5, 4.43, 20, 4]] as const) {
      this.t.prop('modern_ceiling_lamp_01', x, H - 1.17 * 0.55, z, 0, { scale: 0.55 }); const glow = A.plain('#fff6e6', 0.4, 0, true, { emissive: '#ffe2b8', emissiveIntensity: 0, name: id } as never); h.mesh(new THREE.SphereGeometry(0.105, 24, 16), glow, x, H - 1.17 * 0.55 + 0.23, z).castShadow = false;
      const lamp: Lamp = { id, pos: h.at(x, H - 0.66, z), color: '#ffd9a8', power: pw, on: false, glow: [glow], kind: 'room' }; this.light.lamps.push(lamp); this.lamps.push({ lamp, room: GUEST_ROOMS[room].name });
      const side = id === 'k-wc'; b.box(A.plain('#fbfaf6', 0.35, 0, true), sx, 1.12, sz, side ? 0.014 : 0.08, 0.08, side ? 0.08 : 0.014, { shadow: false }); this.t.add({ id: 'lampe-' + id, pos: h.at(sx, 1.12, sz), reach: 1.5, label: () => (lamp.on ? 'Éteindre' : 'Allumer') + ' la lumière', use: () => { lamp.on = !lamp.on; this.t.sound.click(); } });
    }
  }
  private wallAt(b: Builder, axis: 'x' | 'z', a: number, c: number, holes: Hole[], m: THREE.Material, at: number, t = 0.04) { b.wall(axis, a, c, 0, H, holes, [{ mat: m, at, t }]); }
  private solidWall(axis: 'x' | 'z', a: number, c: number, at: number, y0: number, y1: number) { if (c - a < 0.01) return; axis === 'x' ? this.t.physics.staticBox((a + c) / 2, (y0 + y1) / 2, at, c - a, y1 - y0, 0.12) : this.t.physics.staticBox(at, (y0 + y1) / 2, (a + c) / 2, 0.12, y1 - y0, c - a); }

  // ---------- Salon ----------
  private living() {
    const h = this.house, t = this.t, A = t.assets; h.org(X, Z);
    h.rug(2.3, 6.7, 2.6, 2.8, '#b98f73');
    t.furniture('k-meuble-tele', 'modern_wooden_cabinet', 'le meuble télé', 28, 0.62, 0, 6.7, Math.PI / 2);
    this.tv.mat = new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.12, emissive: '#fff', emissiveMap: h.tv.tex, emissiveIntensity: 0 }); A.insideMats.add(this.tv.mat); const black = A.plain('#0c0c0d', 0.35, 0.3, true);
    const tv = (this.tv.item = h.kit('k-tele', 'la télé', 12, 0.54, 0.685, 6.7, 0, (k) => { k.box(black, 0, 0.515, 0, 0.035, 0.76, 1.3); k.box(black, 0, 0.075, 0, 0.03, 0.14, 0.12); k.box(black, 0.03, 0.0075, 0, 0.2, 0.015, 0.5); h.mesh(new THREE.PlaneGeometry(1.26, 0.71), this.tv.mat, 0.0185, 0.52, 0, Math.PI / 2); }, [[-0.02, 0.13, -0.65, 0.02, 0.9, 0.65], [-0.07, 0, -0.25, 0.13, 0.13, 0.25]], { fragile: true, onBreak: () => this.setTv(false) }));
    this.tv.pos.copy(h.at(0.6, 1.2, 6.7)); this.tvLamp = { id: 'k-tv', pos: h.at(0.85, 1.5, 6.7), color: '#9cc0ff', power: 3, on: false, glow: [], kind: 'small' }; this.light.lamps.push(this.tvLamp); t.link(tv, this.tv.pos, this.tvLamp.pos);
    t.add({ id: 'k-tv', pos: this.tv.pos, reach: 4, on: tv, label: () => (tv.eaten || tv.held ? null : (this.tv.on ? 'Éteindre' : 'Allumer') + ' la télé'), use: () => { this.setTv(!this.tv.on); t.sound.click(); } });
    const sofa = t.furniture('k-canape', 'sofa_02', 'le canapé', 42, 4.0, 0, 6.7, -Math.PI / 2, { scale: 1.12 });
    for (const [i, z] of [6.2, 6.7, 7.2].entries()) h.seat('k-canape' + i, sofa, 3.87, 0.44, z, -Math.PI / 2);
    this.spot('canape-karim', 'canape', 3.87, 6.2, -Math.PI / 2, { who: 'karim', on: sofa, y: 0.44, near: [3.2, 6.2] }); this.spot('canape-lena', 'canape', 3.87, 7.2, -Math.PI / 2, { who: 'lena', on: sofa, y: 0.44, near: [3.2, 7.2] });
    t.furniture('k-table-basse', 'modern_coffee_table_01', 'la table basse', 11, 2.3, 0.018, 6.7); t.item('k-magazine', 'binder_notebook', { label: 'le carnet', mass: 0.4 }, 2.3, 0.43, 6.5, 0.4, { only: /closed/ }); t.item('k-vase', 'ceramic_vase_04', { label: 'la cruche', mass: 0.8, fragile: true }, 2.3, 0.42, 7.05);
    t.furniture('k-biblio', 'wooden_display_shelves_01', 'la bibliothèque', 24, 1.5, 0, 4.86, 0); for (let i = 0; i < 6; i++) t.item('k-livre' + i, 'book_encyclopedia_set_01', { label: 'le livre', mass: 0.6 }, 1.36 + i * 0.05, 0.812, 4.84, -Math.PI / 2, { only: new RegExp(`book0${i + 1}`) });
    t.furniture('k-plante', 'potted_plant_01', 'la grande plante', 9, 0.75, 0, 8.25, 0.6); t.furniture('k-plante2', 'potted_plant_02', 'la plante', 7, 4.75, 0, 8.3, 1.4, { scale: 0.85 });
    h.frame('fancy_picture_frame_01', 0.312, 1.95, 5.35, Math.PI / 2, 1.1); h.frame('hanging_picture_frame_01', 2.7, 1.6, 4.572, 0, 1); h.wallClock('k-horloge', 6.4, 1.95, 4.575, 0);
    const oak = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.7 }), metal = A.plain('#26272a', 0.45, 0.8, true); // patère de l'entrée
    h.kit('k-patere', 'le portemanteau', 6, 7.15, 0, 8.35, 0, (k) => { k.box(metal, 0, 0.02, 0, 0.36, 0.04, 0.36); k.box(oak, 0, 0.9, 0, 0.045, 1.75, 0.045); for (const [a, c] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]]) k.box(oak, a, 1.62, c, a ? 0.2 : 0.03, 0.03, c ? 0.2 : 0.03); });
    this.spot('sport', 'sport', 5.6, 5.7, Math.PI); this.spot('causer-a', 'causer', 5.5, 6.6, Math.PI / 2); this.spot('causer-b', 'causer', 6.6, 6.6, -Math.PI / 2); this.spot('porte', 'porte', 6.3, 7.75, 0);
  }
  setTv(on: boolean) { if (on && (this.tv.item.eaten || this.tv.item.held)) return; this.tv.on = this.house.otherTv = this.tvLamp.on = on; }

  // ---------- Cuisine ----------
  private kitchen(b: Builder) {
    const h = this.house, t = this.t, A = t.assets, P = t.physics; h.org(X, Z);
    const face = A.plain('#c9b79a', 0.45, 0, true), top = A.mat('marble_01', { size: 1.4, inside: true, rough: 0.35 }), steel = A.plain('#c4c6c8', 0.25, 1, true), dark = A.plain('#22211f', 0.8, 0, true), wall = A.mat('rounded_square_tiled_wall', { size: 1.1, inside: true, rough: 0.5, color: '#e8efe9' });
    const unit = (z0: number, z1: number) => { const w = z1 - z0, z = (z0 + z1) / 2, x = 11.43; b.box(dark, x + 0.02, 0.05, z, 0.5, 0.1, w); b.box(face, x, 0.48, z, 0.58, 0.76, w); const n = Math.max(1, Math.round(w / 0.5)); for (let i = 0; i < n; i++) { const u = z0 + (w / n) * (i + 0.5); b.box(face, x - 0.3, 0.39, u, 0.022, 0.56, w / n - 0.012); b.box(face, x - 0.3, 0.76, u, 0.022, 0.15, w / n - 0.012); b.box(steel, x - 0.32, 0.79, u, 0.016, 0.012, 0.16); b.box(steel, x - 0.32, 0.55, u + (w / n / 2 - 0.06), 0.016, 0.16, 0.012); } P.staticBox(x, 0.45, z, 0.64, 0.9, w); };
    unit(5.45, 6.6); unit(7.1, 8.7); b.box(top, 11.41, 0.88, 7.9, 0.66, 0.04, 1.6);
    b.box(top, 11.41, 0.88, 5.58, 0.66, 0.04, 0.26); b.box(top, 11.41, 0.88, 6.44, 0.66, 0.04, 0.32); b.box(top, 11.15, 0.88, 6.0, 0.14, 0.04, 0.58); b.box(top, 11.68, 0.88, 6.0, 0.12, 0.04, 0.58); b.box(steel, 11.42, 0.866, 6.0, 0.42, 0.012, 0.58); // évier
    this.sinkWater = h.tap('k-evier', 11.67, 0.9, 6.0, -Math.PI / 2, 0.87, () => { this.g.needs.add('hygiene', 8); this.g.hud.toast('Mains propres.'); }); b.box(wall, 11.695, 1.15, 7.08, 0.016, 0.5, 3.25, { shadow: false });
    t.prop('electric_stove', 11.42, 0, 6.85, -Math.PI / 2, { solid: 'box' }); this.stoveMat = new THREE.MeshStandardMaterial({ color: '#1a1515', emissive: '#ff3a10', emissiveIntensity: 0, roughness: 0.6 }); A.insideMats.add(this.stoveMat); h.mesh(new THREE.TorusGeometry(0.06, 0.007, 8, 28), this.stoveMat, 11.29, 0.875, 6.73, 0, Math.PI / 2);
    this.stove.copy(h.at(11.29, 0.9, 6.73)); b.box(steel, 11.5, 1.66, 6.85, 0.44, 0.06, 0.52); b.box(steel, 11.6, 2.13, 6.85, 0.24, 0.9, 0.24);
    for (const [z0, z1] of [[5.45, 6.55], [7.2, 8.6]]) { b.box(face, 11.55, 1.95, (z0 + z1) / 2, 0.34, 0.7, z1 - z0, { solid: true }); const n = Math.round((z1 - z0) / 0.5); for (let i = 0; i < n; i++) { const w = (z1 - z0) / n, u = z0 + w * (i + 0.5); b.box(face, 11.37, 1.95, u, 0.02, 0.68, w - 0.012); b.box(steel, 11.355, 1.72, u + w / 2 - 0.05, 0.014, 0.14, 0.012); } }
    // Frigo avec une vraie porte
    const enamel = A.plain('#a9b7b4', 0.3, 0.1, true), in_ = A.plain('#f7f9fa', 0.4, 0, true), fx = 11.4, fz = 5.07, S = { solid: true };
    b.box(enamel, fx, 0.95, fz - 0.33, 0.62, 1.86, 0.04, S); b.box(enamel, fx, 0.95, fz + 0.33, 0.62, 1.86, 0.04, S); b.box(enamel, fx + 0.29, 0.95, fz, 0.04, 1.86, 0.66, S); b.box(enamel, fx, 1.86, fz, 0.62, 0.05, 0.7, S); b.box(enamel, fx, 0.05, fz, 0.62, 0.1, 0.7, S); for (const y of [0.55, 0.95, 1.35]) b.box(in_, fx, y, fz, 0.54, 0.014, 0.62, { solid: true, shadow: false });
    const fd = new THREE.Group(), dm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.84, 0.055), enamel); dm.position.set(0.35, 0.92, 0); dm.castShadow = true; const hd = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.03), steel); hd.position.set(0.64, 1.05, 0.045); fd.add(dm, hd);
    this.fridge = t.door(new Door('k-frigo', P, t.sound, h.at(fx - 0.345, 0.04, fz - 0.35), -Math.PI / 2, new THREE.Vector3(0.7, 1.84, 0.055), fd, 1.7, -1)); t.add({ id: 'k-frigo', pos: this.fridge.handle, reach: 1.8, label: () => (this.fridge.open ? 'Fermer' : 'Ouvrir') + ' le frigo', use: () => this.fridge.toggle() });
    t.item('k-citron', 'lemon', { label: 'le citron', food: 5, mass: 0.2 }, fx, 0.98, fz - 0.1); t.item('k-gateau', 'carrot_cake', { label: 'le gâteau', food: 38, mass: 0.4 }, fx, 1.37, fz);
    // Table à manger
    t.furniture('k-table', 'dining_table', 'la table', 24, 8.9, 0, 6.7, 0, { scale: 0.8 }); const ty = P.groundYAny(8.9, 6.7);
    for (const [i, [x, z, r, who]] of ([[8.45, 5.92, 0, 'karim'], [9.35, 5.92, 0, 'lena'], [8.45, 7.48, Math.PI, ''], [9.35, 7.48, Math.PI, '']] as const).entries()) { const c = t.furniture('k-chaise' + i, 'dining_chair_02', 'la chaise', 5, x, 0, z, r); h.seat('k-table' + i, c, x, 0.47, z, r); if (who) { this.spot('table-' + who, 'manger', x, z, r, { who, on: c, y: 0.47, near: [who === 'karim' ? x - 0.65 : x + 0.65, z] }); this.tables[who] = h.at(x, ty + 0.005, z + 0.5); } }
    t.item('k-bol', 'wooden_bowl_01', { label: 'le bol', mass: 0.4, hollow: true }, 8.9, ty + 0.01, 6.85); t.item('k-pomme', 'food_apple_01', { label: 'la pomme', food: 12, mass: 0.2 }, 8.9, ty + 0.09, 6.85);
    t.item('k-micro', 'vintage_microwave', { label: 'le micro-ondes', mass: 9 }, 11.45, 0.905, 8.3, -Math.PI / 2, { scale: 0.55 }); t.item('k-bouilloire', 'vintage_electric_kettle', { label: 'la bouilloire', mass: 0.9 }, 11.45, 0.905, 7.75, 0.6, { scale: 0.85 }); t.item('k-poele', 'brass_pan_01', { label: 'la poêle', mass: 0.8 }, 11.29, 0.89, 6.73, 2.6); t.item('k-planche', 'wooden_cutting_board', { label: 'la planche à découper', mass: 0.5 }, 11.4, 0.905, 7.35, Math.PI / 2);
    t.furniture('k-poubelle', 'metal_trash_can', 'la poubelle', 3, 7.7, 0, 4.95, 0, { scale: 0.6, only: /^(?!.*rust)/i });
    const E = Math.PI / 2; this.spot('cuisiniere', 'cuisiner', 10.78, 6.75, E); this.spot('evier', 'evier', 10.78, 6.0, E); this.spot('frigo', 'frigo', 10.25, 5.25, E);
  }
  fridge!: Door;

  // ---------- Chambres ----------
  private bedrooms() {
    const h = this.house, t = this.t, A = t.assets; h.org(X, Z);
    for (const [who, bx, wx, rot, color, il] of [['karim', 1.15, 3.96, 0, '#4d5d49', "l'armoire de Karim"], ['lena', 10.86, 8.46, Math.PI, '#9a6a72', "l'armoire de Léna"]] as const) {
      const bed = h.makeBed(who + '-lit', 'le lit', bx, 1.36, color), s = who === 'karim' ? 1 : -1, W = h.makeWardrobe(who + '-armoire', il, wx, 1.75, rot);
      this.spot('lit-' + who, 'dormir', bx, 0.62, 0, { who, on: bed, y: 0.5, near: [bx + s * 1.15, 1.9] }); this.spot('armoire-' + who, 'armoire', wx - s * 0.78, 1.75, s * Math.PI / 2, { who, on: W });
      const g = new THREE.Group(), m = new THREE.Mesh(h.soft(0.62, 0.16, 0.42, 0.75, 1), h.sheet()); m.castShadow = m.receiveShadow = true; m.position.y = 0.08; g.add(m); t.item(who + '-oreiller', '', { label: "l'oreiller", mass: 0.5 }, bx, 0.51, 0.6, 0, { obj: g });
      const bl = h.mesh(h.soft(1.62, 0.46, 1.75, 0.8, 4, 3), A.mat('rough_linen', { size: 0.4, flat: true, color, inside: true, normal: 0.6 }), bx, 0.65, 1.86); bl.visible = false; t.link(bed, bl.position); this.blankets.set(who, bl);
      t.furniture(who + '-chevet', 'side_table_01', 'la table de chevet', 9, bx + s * 1.1, 0, 0.55); t.item(who + '-reveil', 'alarm_clock_01', { label: 'le réveil', mass: 0.3 }, bx + s * 1.1, 0.56, 0.55, 0.2);
      const dx = who === 'karim' ? 0.72 : 11.28; t.furniture(who + '-bureau', 'wooden_table_02', 'le bureau', 16, dx, 0, 3.35, s * Math.PI / 2); h.seat(who + '-chaise', t.furniture(who + '-chaise', 'painted_wooden_chair_01', 'la chaise', 4, dx + s * 0.72, 0, 3.35, -s * Math.PI / 2), dx + s * 0.7, 0.45, 3.35, -s * Math.PI / 2);
      h.rug(bx + s * 1.35, 2.9, 1.3, 1.6, who === 'karim' ? '#8f9aa0' : '#e3c9bf');
    }
    t.furniture('karim-ordi', 'classic_laptop', "l'ordinateur", 2.2, 0.68, 0.8, 3.35, Math.PI / 2, { scale: 0.6, hide: /stand/, fragile: true }); t.item('lena-poste', 'boombox', { label: 'le poste radio', mass: 2.5 }, 11.3, 0.82, 3.1, -Math.PI / 2, { scale: 0.7 }); t.item('lena-cadre', 'standing_picture_frame_01', { label: 'le cadre photo', mass: 0.3, fragile: true }, 11.35, 0.82, 3.65, -Math.PI / 2);
    t.item('karim-ballon', 'football', { label: 'le ballon de Karim', mass: 0.43, round: true }, 0.6, 0.02, 4.2, 0, { only: /_inflated/, hide: /deflated/ }); h.frame('hanging_picture_frame_02', 0.312, 1.6, 2.2, Math.PI / 2); h.frame('hanging_picture_frame_02', 11.688, 1.6, 2.2, -Math.PI / 2);
  }

  // ---------- Salle de bain, toilettes ----------
  private bath(b: Builder) {
    const h = this.house, t = this.t, A = t.assets, P = t.physics, cer = A.plain('#f7f8f8', 0.12, 0, true), oak = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.65 }), chrome = A.plain('#d5d7d9', 0.12, 1, true), frost = A.plain('#e9f0f2', 0.55, 0, true); h.org(X, Z);
    // Douche aux parois dépolies : on ne voit rien au travers
    b.box(cer, 4.94, 0.04, 0.8, 1.04, 0.08, 1.04, { solid: true }); b.box(frost, 5.46, 1.06, 0.8, 0.03, 1.95, 1.04, { solid: true }); b.box(chrome, 5.46, 2.045, 0.8, 0.04, 0.03, 1.06); b.box(chrome, 4.5, 2.06, 0.6, 0.02, 0.02, 0.4); h.mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.014, 32), chrome, 4.8, 2.04, 0.65);
    b.box(oak, 6.49, 0.55, 2.1, 0.42, 0.5, 0.9, { solid: true }); b.box(cer, 6.48, 0.825, 2.1, 0.46, 0.05, 0.94);
    h.mesh(new THREE.LatheGeometry([[0, 0.02], [0.12, 0.025], [0.17, 0.07], [0.2, 0.12], [0.212, 0.12], [0.2, 0.05], [0.14, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 40), A.plain('#f7f8f8', 0.12, 0, true, { side: THREE.DoubleSide }), 6.46, 0.85, 2.1); this.basin = h.tap('k-lavabo', 6.67, 0.85, 2.1, -Math.PI / 2, 0.87);
    b.box(A.plain('#2e2c2a', 0.4, 0.7, true), 6.69, 1.6, 2.1, 0.02, 0.95, 0.85); h.mesh(new THREE.PlaneGeometry(0.8, 0.9), A.plain('#c9d2d4', 0.03, 1, true), 6.678, 1.6, 2.1, -Math.PI / 2);
    b.box(cer, 6.42, 0.43, 3.25, 0.58, 0.86, 0.6, { solid: true }); h.mesh(new THREE.TorusGeometry(0.17, 0.03, 12, 36), chrome, 6.125, 0.45, 3.25, Math.PI / 2); h.mesh(new THREE.CircleGeometry(0.16, 32), A.plain('#20262b', 0.1, 0.2, true), 6.124, 0.45, 3.25, -Math.PI / 2);
    for (const [z, c] of [[1.7, '#b0695a'], [2.25, '#5d7f8c']] as const) b.box(A.mat('terry_cloth', { size: 0.4, flat: true, color: c, inside: true }), 4.44, 1.3, z, 0.03, 0.8, 0.42);
    h.rug(5.9, 1.0, 0.7, 0.5, '#e9edf0');
    h.org(X, Z + 2.36); const seat = h.toilet(b, 7.42); t.add({ id: 'k-toilettes', pos: h.at(7.42, 0.5, 0.45), reach: 1.8, sight: false, label: () => (this.g.player.free ? 'Utiliser les toilettes' : null), use: () => { this.g.player.sit(seat.clone(), 0, 'wc'); this.g.needs.set('vessie', 100); } }); h.org(X, Z); void P;
    this.spot('wc', 'wc', 7.4, 3.75, Math.PI); this.spot('douche', 'douche', 5.75, 1.6, Math.PI); this.spot('lavabo', 'laver', 5.95, 2.1, Math.PI / 2);
  }
  basin!: { on: boolean; water: THREE.Mesh };

  // ---------- Vie de la maison ----------
  /** On toque : quelqu'un de réveillé vient ouvrir. */
  knock() {
    const here = this.g.npcs.list.filter((n) => n.life?.inside), up = here.filter((n) => !n.life!.asleep).sort((a, b) => +a.life!.hidden - +b.life!.hidden)[0];
    if (!up) { this.g.hud.toast(here.length ? 'Personne ne répond… ça dort, là-dedans.' : 'Personne ne répond.'); return; }
    up.life!.door = 60; this.g.hud.toast(`${up.mem.talks ? up.p.name : 'Une voix'} : « ${up.life!.hidden ? 'Une minute, j’arrive !' : 'J’arrive !'} »`);
  }
  private away = 0;
  update(dt: number) {
    const p = this.g.player.pos, d = Math.hypot(p.x - (X + 6), p.z - (Z + 4.5)), close = d < 30; if (this.group.visible !== close) this.group.visible = close; if (!close) { this.house.hearWater(0); return; }
    this.tv.mat.emissiveIntensity = this.tv.on ? 1.5 : 0; this.steam.update(dt); this.pan.update(dt);
    const W = [this.showerOn ? this.heard(new THREE.Vector3(X + 5.5, 0, Z + 1.5)) : 0, ...[this.sinkWater, this.basin].map((w) => (w.on ? this.heard(w.water.getWorldPosition(new THREE.Vector3())) * 0.6 : 0))]; this.house.hearWater(Math.max(...W));
    // On entre : la porte se referme derrière toi
    if (this.inside(p) && this.front.open && Math.hypot(p.x - this.front.pivot.position.x, p.z - this.front.pivot.position.z) > 2.4 && !this.g.npcs.list.some((n) => n.life?.doing === 'sort' || (!n.life?.inside && n.p.home === this.id && n.pos.distanceTo(this.front.pivot.position) < 4))) this.front.toggle();
    // Le joueur est ressorti : la visite est finie, on referme derrière lui
    const D = this.front.pivot.position, far = Math.hypot(p.x - D.x, p.z - D.z); if (!this.inside(p) && far > 3.5) { this.away += dt; if (this.away > 1) { if (this.invited) this.invited = false; if (this.front.open && !this.g.npcs.list.some((n) => n.pos.distanceTo(D) < 2)) this.front.toggle(); } } else this.away = 0;
  }
  /** Volume (0 à 1) d'un bruit fait ici, selon la distance du joueur. */
  heard(at: THREE.Vector3) { const p = this.g.player.pos, d = Math.hypot(p.x - at.x, p.z - at.z); return THREE.MathUtils.clamp(1 - d / 9, 0, 1) * (this.inside(p) ? 1 : 0.25); }

}
