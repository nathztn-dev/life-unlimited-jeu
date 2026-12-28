// Le centre : routes, place du Marché, commerces, école et résidences.
import * as THREE from 'three';
import { Builder } from './builder';
import { Door, type Things } from './things';
import { GUEST_ROOMS, type House } from './house';
import { buildStairs, minus } from './homes';
import { decor, facadeMat, faces, sign } from './facade';
import { BLOCKS, HOMES, LEVEL } from '../data/plans';
import type { Lighting, Lamp } from '../render/lighting';
import type { Game } from '../game';
import { G } from '../core/physics';
import { Places } from './places';

const GROUND = -0.15, ROAD = -0.29;
/** Commerces de la place, de gauche à droite quand on les regarde. Leurs intérieurs sont dans places.ts. */
export const SHOPS = [
  { id: 'restaurant', name: 'Le Tilleul', kind: 'Restaurant', x: 78, w: 12, wall: '#e8d3b4', color: '#6b2f2a' }, { id: 'mode', name: 'Fil & Coton', kind: 'Vêtements', x: 89.5, w: 11, wall: '#cfd8d6', color: '#24434f' },
  { id: 'boulangerie', name: 'La Mie Dorée', kind: 'Boulangerie', x: 99.5, w: 9, wall: '#f0e0c0', color: '#8a5a22' }, { id: 'superette', name: 'Supérette du Marché', kind: 'Alimentation', x: 109.5, w: 11, wall: '#d9c0b2', color: '#2f6b45' },
] as const;
/** Bureaux de la rue des Tilleuls, à côté du parc : même façade, façade en z = 37. */
export const BUREAUX = [
  { id: 'emploi', name: 'Maison de l’emploi', x: -30, w: 8, wall: '#e3dccb', color: '#2f5d6b' }, { id: 'cabinet', name: 'Cabinet médical', x: -38, w: 8, wall: '#dfe4e2', color: '#2f7f72' },
] as const;

export class Town {
  /** Portes des lieux de travail : c'est là que les habitants entrent et sortent. */
  works: Record<string, THREE.Vector3> = { dehors: new THREE.Vector3(-44.4, 0, 31), consigne: new THREE.Vector3(94, 0, 33.5), /** Les élèves des villages voisins viennent en car. */ car: new THREE.Vector3(116.7, 0, -16.7) };
  private halls: { group: THREE.Group; c: THREE.Vector3; door: Door; at: THREE.Vector3 }[] = []; private jet!: THREE.Points; private t0 = 0; places: Places;
  constructor(private g: Game, private t: Things, private light: Lighting, private house: House) {
    this.places = new Places(g, t, light, house); this.square(); this.shops(); this.school(); this.around(); BLOCKS.forEach((_, i) => this.residence(i)); house.org();
  }
  private builder() { return new Builder(this.t.scene, this.t.assets, this.t.physics); }

  // ---------- Place du Marché ----------
  private square() {
    const b = this.builder(), t = this.t, A = t.assets, P = t.physics, stone = A.mat('brushed_concrete', { size: 1.6, color: '#efe9df' }), pav = A.mat('brick_pavement_02', { size: 2.6, color: '#e9ddd0' }), cx = 94, cz = 44.5;
    b.box(pav, 94, GROUND - 0.045, 45.25, 42.6, 0.1, 25.5, { shadow: false }); for (const [x, z, sx, sz] of [[94, 44.5, 42.6, 0.5], [94, 45.25, 0.5, 25.5]]) b.box(stone, x, GROUND - 0.043, z, sx, 0.1, sz, { shadow: false });
    // Fontaine
    const cyl = (r0: number, r1: number, h: number, y: number, m: THREE.Material, open = false) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 48, 1, open), m); k.position.set(cx, y, cz); k.castShadow = k.receiveShadow = true; t.scene.add(k); return k; };
    const ring = new THREE.Mesh(new THREE.LatheGeometry([[2.35, 0], [2.75, 0], [2.75, 0.42], [2.85, 0.46], [2.85, 0.54], [2.28, 0.54], [2.28, 0.46], [2.35, 0.42], [2.35, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 64), stone); ring.position.set(cx, GROUND, cz); ring.castShadow = ring.receiveShadow = true; t.scene.add(ring);
    cyl(2.36, 2.36, 0.06, GROUND + 0.34, A.plain('#6fa3b0', 0.05, 0, false, { transparent: true, opacity: 0.82 })); cyl(0.2, 0.32, 1.3, GROUND + 0.65, stone); cyl(0.95, 0.3, 0.26, GROUND + 1.36, stone); cyl(0.86, 0.86, 0.03, GROUND + 1.485, A.plain('#7fb2be', 0.05)); cyl(0.09, 0.14, 0.5, GROUND + 1.7, stone);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; P.staticBox(cx + Math.sin(a) * 2.5, GROUND + 0.27, cz + Math.cos(a) * 2.5, 2.2, 0.54, 0.56, a); } P.staticBox(cx, 0.6, cz, 1, 1.8, 1);
    const n = 420, pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.jet = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#e4f2f7', size: 0.035, transparent: true, opacity: 0.65, depthWrite: false })); this.jet.position.set(cx, GROUND, cz); this.jet.frustumCulled = false; t.scene.add(this.jet);
    // Bancs autour de la fontaine et sous les arbres
    for (const [x, z, r] of [[94, 39.6, 0], [94, 49.4, Math.PI], [87.6, 44.5, Math.PI / 2], [100.4, 44.5, -Math.PI / 2], [78.5, 38, Math.PI / 2], [109.5, 38, -Math.PI / 2]]) this.g.street.bench(b, x, z, r);
    // Bacs, pieds d'arbres, terrasse du restaurant
    for (const [x, z] of [[80, 35.6], [87, 35.6], [101, 35.6], [108, 35.6], [80, 47.5], [108, 47.5]]) { for (const [ox, oz, sx, sz] of [[0, -0.9, 2, 0.2], [0, 0.9, 2, 0.2], [-0.9, 0, 0.2, 2], [0.9, 0, 0.2, 2]]) b.box(stone, x + ox, GROUND + 0.16, z + oz, sx, 0.36, sz, { solid: true }); b.box(A.mat('leafy_grass', { size: 3.4, color: '#7d8a55', rough: 1 }), x, GROUND + 0.1, z, 1.7, 0.1, 1.7, { shadow: false }); }
    for (const [i, x] of [90.5, 97.5].entries()) t.furniture('jardiniere-place' + i, 'planter_box_01', 'la jardinière', 18, x, GROUND, 34.2, 0, { inside: false });
    for (const [i, [x, z]] of [[74.8, 54.4], [82, 54.4]].entries()) for (const [id, only, l, m] of [['table', /set_01_table/, 'la table de terrasse', 9], ['chaise1', /chair_01/, 'la chaise de terrasse', 4], ['chaise2', /chair_02/, 'la chaise de terrasse', 4]] as const) t.furniture(`terrasse${i}-${id}`, 'outdoor_table_chair_set_01', l, m, x, GROUND + 0.012, z, 0.3 + i, { inside: false, only });
    this.lamps([[85, 40.5], [103, 40.5], [85, 50.5], [103, 50.5], [76, 45], [112, 45]]); for (const [i, [x, z]] of [[83.6, 50.6], [104.5, 36.2]].entries()) t.furniture('poubelle-place' + i, 'metal_trash_can', 'la poubelle', 7, x, GROUND, z, 0.3, { inside: false, only: /^(?!.*rust)/ });
    b.flush();
  }
  private lampN = 0;
  private lamps(list: number[][]) { for (const [x, z] of list) this.g.street.streetLamp('ville' + this.lampN++, x, z); }

  // ---------- Commerces ----------
  private shops() {
    const b = this.builder(), t = this.t, A = t.assets, trim = A.plain('#ecebe5', 0.5), glass = A.plain('#1a2126', 0.05, 0, false, { envMapIntensity: 1.8 }), P = t.physics, lits = this.g.street.lits;
    [...SHOPS.map((s) => ({ ...s, fond: 70 })), ...BUREAUX.map((s) => ({ ...s, fond: 49 }))].forEach((s, i) => {
      this.house.org(s.x + s.w / 2, s.fond, 2); const { w } = s, d = 12, floors = 2 + (i % 2), H = 3.5 + floors * 2.9, wall = facadeMat(A, s.wall), wood = A.plain(s.color, 0.45), dx = w / 2;
      for (const [x, z, sx, sz] of [[0.1, d / 2 - 0.2, 0.2, d - 0.4], [w - 0.1, d / 2 - 0.2, 0.2, d - 0.4], [dx, 0.1, w, 0.2]]) { b.box(wall, x, 1.65, z, sx, 3.7, sz); P.staticBox(x, 1.65, z, sx, 3.7, sz); } b.box(wall, w / 2, 3.5 + (H - 3.5) / 2, d / 2, w - 0.02, H - 3.5, d, { solid: true });
      // Devanture en bois, vitrines, porte
      for (const x of [0.2, dx - 0.85, dx + 0.85, w - 0.2]) b.box(wood, x, 1.6, d - 0.15, 0.36, 3.5, 0.6, { solid: true }); for (const [a, c] of [[0, dx - 0.67], [dx + 0.67, w]]) b.box(wood, (a + c) / 2, 0.15, d - 0.2, c - a, 0.6, 0.5, { solid: true }); b.box(wood, w / 2, 3.12, d - 0.05, w, 0.8, 0.7); b.box(trim, w / 2, 3.55, d + 0.02, w + 0.1, 0.1, 0.9);
      this.places.shop(s, glass);
      // Store
      const cloth = A.plain(s.color, 0.9, 0, false, { side: THREE.DoubleSide }), light = A.plain('#f3eee2', 0.9, 0, false, { side: THREE.DoubleSide }), n = Math.round(w / 0.6); for (let k = 0; k < n; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w / n, 1.5), k % 2 ? cloth : light); m.position.copy(this.house.at((w / n) * (k + 0.5), 2.5, d + 0.95)); m.rotation.set(-Math.PI / 2 + 0.42, 0, 0); m.quaternion.premultiply(new THREE.Quaternion(0, 1, 0, 0)); m.castShadow = true; t.scene.add(m); }
      const p = sign(s.name, Math.min(6, w - 2.5), 0.56, s.color, '#f6ecd6'); p.position.copy(this.house.at(dx, 3.13, d + 0.31)); p.rotation.y = Math.PI; t.scene.add(p);
      const m = Math.floor(w / 2.7); for (let f = 0; f < floors; f++) for (let k = 0; k < m; k++) { const x = (w / m) * (k + 0.5), y = 5.0 + f * 2.9; b.box(lits[(f * 5 + k + i) % lits.length], x, y, d + 0.01, 1.05, 1.7, 0.03, { shadow: false }); for (const q of [-1, 1]) { b.box(trim, x + q * 0.55, y, d + 0.03, 0.07, 1.8, 0.09); b.box(trim, x, y + q * 0.88, d + 0.03, 1.2, 0.08, 0.12); b.box(A.plain(s.color, 0.6), x + q * 0.84, y, d + 0.03, 0.46, 1.76, 0.04); } b.box(trim, x, y, d + 0.03, 0.05, 1.7, 0.05); }
      this.house.org(); b.gable(A.mat('grey_roof_tiles', { size: 3, normal: 1.4 }), wall, s.x - w / 2, s.x + w / 2, s.fond - 12, s.fond, H, 2.6, 0.25);
    });
    // Allée pavée devant les bureaux
    b.box(A.mat('concrete_pavers_02', { size: 2, color: '#e8dfd6' }), -34, GROUND - 0.045, 34.75, 16.4, 0.1, 4.5, { shadow: false }); for (const [i, x] of [-26.4, -34, -41.6].entries()) t.furniture('jardiniere-bureaux' + i, 'planter_box_01', 'la jardinière', 18, x, GROUND, 35.9, 0, { inside: false });
    b.flush();
  }

  // ---------- École ----------
  private school() {
    const b = this.builder(), t = this.t, A = t.assets, P = t.physics, lits = this.g.street.lits; this.house.org(141, 26, 3); decor(b, 34, 13, 2, '#eadfca', lits, 'stone', true); const n = 13, wins = Array.from({ length: n }, (_, i) => -17 + (34 / n) * (i + 0.5)).filter((x) => Math.abs(x) > 0.1); this.places.school(lits[0], facadeMat(A, 'stone'), wins);
    const s = sign('École des Tilleuls', 7, 0.8, '#f4efe2', '#2d3b46'); s.position.copy(this.house.at(0, 3.55, 6.6)); s.rotation.y = -Math.PI / 2; t.scene.add(s); b.box(A.mat('brushed_concrete', { size: 1.6 }), 0, GROUND + 0.05, 7.2, 4, 0.12, 1.5, { solid: true });
    b.box(A.plain('#d9dcdc', 0.4, 0.7), 5, 3.4, 7.6, 0.07, 7, 0.07); for (const [i, c] of ['#1f3f8f', '#f2f2f0', '#c8262c'].entries()) b.box(A.plain(c, 0.8, 0, false), 5.28 + i * 0.42, 6.4, 7.6, 0.42, 0.8, 0.015); this.house.org();
    // Cour, grille
    b.box(A.mat('asphalt_02', { size: 3 }), 131.6, GROUND - 0.045, 26, 5.8, 0.1, 34, { shadow: false }); const iron = A.plain('#26443a', 0.5, 0.6); for (const [z0, z1] of [[9, 23.5], [28.5, 43]]) { for (let z = z0; z <= z1; z += 0.14) b.box(iron, 128.9, GROUND + 0.7, z, 0.018, 1.4, 0.018); for (const y of [0.15, 1.3]) b.box(iron, 128.9, GROUND + y, (z0 + z1) / 2, 0.04, 0.04, z1 - z0); P.staticBox(128.9, 0.6, (z0 + z1) / 2, 0.1, 1.6, z1 - z0); }
    b.flush();
  }

  /** Immeubles qui ferment la vue tout autour, et limites de la carte. */
  private around() {
    const lits = this.g.street.lits, P = this.t.physics, list: [number, number, number, number, number, string, string][] = [ // x, z, quarts de tour, largeur, étages, couleur, bas
      [72, -35.5, 0, 16, 4, '#d8c7b0', 'brick'], [90, -36, 0, 18, 3, '#cdd0cc', 'stone'], [108, -35.5, 0, 16, 5, '#c9b7a8', 'brick'], [125, -36, 0, 15, 4, '#dccfb8', 'stone'],
      [136, -14, 3, 18, 4, '#c8cfd2', 'stone'], [136, 55, 3, 18, 4, '#d6c2ac', 'brick'], [136, 73, 3, 16, 3, '#cfd2c4', 'stone'],
      [72, 90, 2, 16, 4, '#cbbfb2', 'stone'], [90, 90.4, 2, 18, 5, '#ddd0ba', 'brick'], [108, 90, 2, 16, 3, '#c4cbd0', 'stone'], [125, 90, 2, 15, 4, '#d8c4b4', 'brick'],
      [52, -20.5, 1, 14, 4, '#d3c6b4', 'brick'], [52, 60, 1, 16, 4, '#c9d0cf', 'stone'], [52, 76, 1, 14, 3, '#dbc8b2', 'brick'], [-38, 4, 0, 14, 4, '#cdd0cc', 'brick'],
    ];
    for (const [x, z, r, w, f, c, base] of list) { const b = this.builder(); this.house.org(x, z, r); decor(b, w, 12, f, c, lits, base); this.house.org(); b.flush(); }
    const wall = (x0: number, z0: number, x1: number, z1: number) => P.staticBox((x0 + x1) / 2, 3, (z0 + z1) / 2, Math.max(0.4, x1 - x0), 8, Math.max(0.4, z1 - z0), 0, G.PLAYER_WALL);
    wall(-46.2, -12.4, -45.8, 51.6); wall(-46, -12.4, 58.6, -12); wall(58.2, -30, 58.6, -12); wall(58.2, -29.8, 130, -29.4); wall(129.6, -30, 130, 9); wall(129.6, 43, 130, 84); wall(134.4, 9, 134.6, 24.6); wall(134.4, 27.4, 134.6, 43); wall(129.6, 8.6, 134.6, 9); wall(129.6, 43, 134.6, 43.4); wall(58.2, 83.8, 130, 84.2); wall(58.2, 51.4, 58.6, 84); wall(-46, 51.2, 58.6, 51.6);
  }

  // ---------- Résidences ----------
  private residence(n: number) {
    const B = BLOCKS[n], t = this.t, A = t.assets, P = t.physics, h = this.house, scene = t.scene, group = new THREE.Group(); scene.add(group);
    const out = this.builder(), b = new Builder(group, A, P), far = new Builder(new THREE.Group(), A, P), trim = A.plain('#ecebe5', 0.5), stone = A.mat('brushed_concrete', { size: 1.6, color: '#f0ece6' }), lit = this.g.street.litFor('*' + B.id), plan = HOMES.find((o) => o.flat)!.levels[0];
    const paint = A.mat('painted_plaster_wall', { size: 2.2, flat: true, color: n ? '#e3e7e6' : '#efe6d6', inside: true, normal: 0.35, rough: 0.95 }), white = A.plain('#f6f4ef', 0.95, 0, true), trimIn = A.plain('#f4f2ec', 0.5, 0, true), tile = A.mat('floor_tiles_08', { size: 2.4, inside: true, rough: 0.5 }), org = (l: number) => h.org(B.x, B.z, 0, l * LEVEL), X0 = 5.4, X1 = 8.6, st: [number, number, number, number] = [7.35, 1.4, 8.45, 5.3]; let climb: THREE.Vector3[] = [];
    t.scene = h.into = group;
    for (let l = 0; l < 3; l++) {
      org(l); const wall = facadeMat(A, l ? B.wall : B.base), y0 = l ? 0 : GROUND;
      // Sol et plafond du palier
      for (const [a, z0, c, z1] of minus([X0, 0.26, X1, 11.74], l ? st : undefined)) { b.box(tile, (a + c) / 2, -0.01, (z0 + z1) / 2, c - a, 0.02, z1 - z0, { shadow: false }); b.box(white, (a + c) / 2, -0.16, (z0 + z1) / 2, c - a, 0.27, z1 - z0); P.staticBox((a + c) / 2, -0.15, (z0 + z1) / 2, c - a + 0.01, 0.3, z1 - z0 + 0.01); }
      for (const [a, z0, c, z1] of minus([X0, 0.26, X1, 11.74], l < 2 ? st : undefined)) b.box(white, (a + c) / 2, 2.63, (z0 + z1) / 2, c - a, 0.06, z1 - z0);
      // Murs : façades avant et arrière du hall, côtés avec les portes des appartements
      const gate = { a: 6.4, b: 7.6, y0, y1: 2.25 }, fw = { a: 6.4, b: 7.6, y0: 0.9, y1: 2.2 };
      out.wall('x', X0, X1, y0, LEVEL, [l ? fw : gate], [{ mat: wall, at: 11.87, t: 0.26 }], 11.87, 0.26); out.wall('x', X0, X1, y0, LEVEL, [fw], [{ mat: wall, at: 0.13, t: 0.26 }], 0.13, 0.26); b.wall('x', X0, X1, 0, 2.6, [l ? fw : { ...gate, y0: 0 }], [{ mat: paint, at: 11.72, t: 0.04 }]); b.wall('x', X0, X1, 0, 2.6, [fw], [{ mat: paint, at: 0.28, t: 0.04 }]);
      const Y = l * LEVEL, zs = B.z + 11.74, zn = B.z + 0.26; h.org(0, 0, 0, Y); if (l) h.window(b, 'x', zs, 1, B.x + 6.4, B.x + 7.6, 0.9, 2.2, false, 2, false); h.window(b, 'x', zn, -1, B.x + 6.4, B.x + 7.6, 0.9, 2.2, false, 2, false); org(l);
      for (const right of [false, true]) {
        const home = HOMES.find((o) => o.flat?.building === B.id && o.flat.level === l && (o.r === 2) === right), x = right ? X1 - 0.02 : X0 + 0.02, s = right ? -1 : 1; b.wall('z', 0.26, 11.74, 0, 2.6, [{ a: 5.5, b: 6.5, y0: 0, y1: 2.1 }], [{ mat: paint, at: x, t: 0.04 }]);
        for (const [z, y, sz, sy] of [[5.45, 1.06, 0.1, 2.2], [6.55, 1.06, 0.1, 2.2], [6, 2.15, 1.2, 0.1]]) b.box(trimIn, x + s * 0.03, y, z, 0.04, sy, sz);
        if (home) continue; // appartement fermé : on voit seulement sa porte et ses fenêtres
        const door = h.leaf(1, 2.1, n ? '#39424a' : '#5a3c2c', false, false); door.position.copy(h.at(right ? X1 + 0.04 : X0 - 0.04, 0, 5.5)); door.rotation.y = -Math.PI / 2; group.add(door); P.staticBox(right ? 11.3 : 2.7, 1.3, 6, 5.4, 3.2, 12);
        t.add({ id: `palier-${B.id}${l}${right ? 'd' : 'g'}`, pos: h.at(right ? X1 : X0, 1.1, 6), reach: 1.8, sight: false, label: () => 'Toquer', use: () => { t.sound.knock(); setTimeout(() => this.g.hud.toast('Personne ne répond.'), 900); } });
        h.org(B.x + (right ? 14 : 0), B.z + (right ? 12 : 0), right ? 2 : 0, Y); faces(out, far, 5.4, 12, plan.win, y0, LEVEL, lit, { mat: wall, shutter: l ? B.shutter : null, rail: l > 0, closed: true }, ['N', 'S', 'O']); org(l);
      }
      if (l < 2) { const c = buildStairs(b, h, { b: st, up: 'z-' }, A.mat('marble_01', { size: 1.4, inside: true, rough: 0.4 }), paint, { near: (ax, at) => ax === 'z' && at > 8.3, over: l > 0, more: !l }); if (!l) climb = c; }
      const lamp: Lamp = { id: `hall-${B.id}${l}`, pos: h.at(6.4, 2.1, 7.5), color: '#ffe0b8', power: 16, on: true, glow: [], kind: 'room' }; this.light.lamps.push(lamp); t.prop('modern_ceiling_lamp_01', 6.4, 2.6 - 1.17 * 0.55, 7.5, 0, { scale: 0.55 });
      const p = h.at(X0, 0, 0.1), q = h.at(X1, 0, 11.9); GUEST_ROOMS.push({ name: l ? `Palier, étage ${l}` : B.name, x0: p.x, x1: q.x, z0: p.z, z1: q.z, y: Y, floor: 'tile' });
    }
    org(0); P.staticBox(7, 3 * LEVEL + 0.1, 6, 14, 0.4, 12); for (const y of [LEVEL, 3 * LEVEL]) for (const [x, z, sx, sz] of [[7, 0, 14.2, 0.14], [7, 12, 14.2, 0.14], [0, 6, 0.14, 12.2], [14, 6, 0.14, 12.2]]) out.box(trim, x, y - 0.05, z, sx, 0.16, sz); // corniches
    // Entrée : porte vitrée, auvent, nom, boîtes aux lettres
    const leaf = new THREE.Group(), iron = A.plain(n ? '#39424a' : '#4a3a2e', 0.45, 0.4), add = (x: number, y: number, w: number, hh: number, m: THREE.Material, d = 0.05) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); k.position.set(x, y, 0); k.castShadow = m === iron; leaf.add(k); };
    for (const x of [0.05, 1.11]) add(x, 1.1, 0.1, 2.2, iron); for (const y of [0.12, 2.15]) add(0.58, y, 1.0, y < 1 ? 0.24 : 0.1, iron); add(0.58, 1.15, 0.98, 1.9, h.glass(), 0.012); add(1.02, 1.05, 0.03, 0.5, A.plain('#c9b27a', 0.25, 1), 0.12);
    const door = t.door(new Door('hall-' + B.id, P, t.sound, h.at(6.42, 0.01, 11.84), 0, new THREE.Vector3(1.16, 2.2, 0.05), leaf, 1.5, 1)); t.add({ id: 'porte-hall-' + B.id, pos: door.handle, reach: 1.9, label: () => (door.open ? 'Fermer' : 'Ouvrir') + ' la porte', use: () => door.toggle() });
    for (const [x, sx] of [[6.35, 0.12], [7.65, 0.12]]) out.box(trim, x, 1.1, 12.03, sx, 2.4, 0.1); out.box(trim, 7, 2.55, 12.5, 2.6, 0.12, 1.1); out.box(stone, 7, GROUND + 0.03, 12.5, 2.2, 0.09, 1, { solid: true }); out.box(A.mat('concrete_pavers_02', { size: 2, color: '#e8dfd6' }), 7, GROUND - 0.035, 12.6, 14, 0.1, 1.2, { shadow: false });
    const s = sign(B.name, 2.5, 0.28, '#f1ece0', '#33383c'); s.position.copy(h.at(7, 2.78, 12.04)); scene.add(s); for (let i = 0; i < 6; i++) { const y = 1.05 + (i % 2) * 0.36, z = 9.4 + Math.floor(i / 2) * 0.42; b.box(A.plain('#8d9498', 0.35, 0.8, true), X0 + 0.1, y, z, 0.14, 0.33, 0.39); b.box(A.plain('#2a2c2f', 0.5, 0, true), X0 + 0.172, y + 0.08, z, 0.005, 0.025, 0.24); }
    t.furniture('plante-hall-' + B.id, 'potted_plant_01', 'la plante', 9, 8.15, 0, 11.2, 1); const c0 = h.at(7, 0, 6), at = h.at(7, 0, 12), walk = [h.at(7, 0, 10.6), h.at(7, 0, 13.2), new THREE.Vector3(at.x, 0, 20.5)], up = h.at(6.35, LEVEL, 6), back = h.at(6.35, LEVEL, 0.9), low = h.at(7.9, 0, 6), mid = h.at(6.7, 0, 8);
    out.flush(); b.flush(); h.org(); const roof = new Builder(scene, A, P); roof.gable(A.mat('grey_roof_tiles', { size: 3, normal: 1.4 }), facadeMat(A, B.wall), B.x, B.x + 14, B.z, B.z + 12, 3 * LEVEL, 3.2, 0.35); for (const x of [3, 11]) roof.box(A.mat('brick_wall_006', { size: 2 }), B.x + x, 3 * LEVEL + 2.7, B.z + 6.9, 0.8, 1.8, 0.6); roof.flush();
    t.scene = h.into = scene;
    for (const H of this.g.homes.list) if (H.o.flat?.building === B.id) { const g = H.gate; H.way = [g.c.clone().addScaledVector(g.n, -0.95), g.c.clone().addScaledVector(g.n, 0.85), ...(H.o.flat.level ? [up, back, ...[...climb].reverse(), low] : []), mid, ...walk].map((v) => v.clone()); }
    this.halls.push({ group, c: c0, door, at });
  }

  update(dt: number) {
    const p = this.g.player.pos;
    for (const k of this.halls) { k.group.visible = Math.hypot(p.x - k.c.x, p.z - k.c.z) < 48; const near = this.g.npcs.list.some((n) => !n.hidden && !n.life?.inside && n.pos.distanceTo(k.at) < 1.7); if (near && !k.door.open) k.door.toggle(); else if (!near && k.door.open && p.distanceTo(k.at) > 2.8) k.door.toggle(); }
    this.places.update();
    // Jet d'eau
    const far = Math.hypot(p.x - 94, p.z - 44.5) > 60; this.jet.visible = !far; if (far) return; this.t0 += dt; const a = this.jet.geometry.attributes.position as THREE.BufferAttribute, n = a.count; for (let i = 0; i < n; i++) { const an = i * 2.399, u = (this.t0 * 0.9 + i * 0.618) % 1, outer = i % 3 > 0, r = outer ? 0.9 + u * 0.75 : u * 0.45, y = outer ? 1.5 - u * u * 1.12 : 1.95 + u * 1.5 - u * u * 1.9; a.setXYZ(i, Math.cos(an) * r, y, Math.sin(an) * r); } a.needsUpdate = true;
  }
}
