// Moteur physique (Rapier) : collisions, objets qui tombent, déplacement des personnages.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

// Catégories de collision : chaque objet appartient à une catégorie et choisit avec qui il se cogne.
export const G = { STATIC: 1, ITEM: 2, DOOR: 4, PLAYER: 8, NPC: 16, PLAYER_WALL: 32 };
export const groups = (member: number, filter: number) => ((member << 16) | filter) >>> 0;
const ALL = 0xffff;

/** Repère de construction : décalage (x, z), quarts de tour (r) et hauteur du sol (y). */
export type Frame = { x: number; z: number; r: number; y: number };

export class Physics {
  world!: RAPIER.World;
  /** Décalage appliqué à tout ce qu'on construit (« repère local ») : pratique pour déplacer un coin meublé d'un bloc. */
  o: Frame = { x: 0, z: 0, r: 0, y: 0 };
  /** Angle du repère (r = nombre de quarts de tour). */
  get turn() { return (this.o.r * Math.PI) / 2; }
  /** Point du repère local → monde. */
  pt(x: number, z: number): [number, number] { const { r } = this.o, c = [1, 0, -1, 0][r], s = [0, 1, 0, -1][r]; return [this.o.x + x * c + z * s, this.o.z - x * s + z * c]; }
  static async create() {
    await RAPIER.init();
    const p = new Physics();
    p.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    return p;
  }

  step(dt: number, calme = false) {
    const n = Math.max(1, Math.ceil(dt / (calme ? 1 / 25 : 1 / 50)));
    this.world.timestep = dt / n;
    for (let i = 0; i < n; i++) this.world.step();
  }

  /** Pendant une construction : retient les boîtes créées, pour pouvoir les couper ensemble. */ liste: RAPIER.Collider[] | null = null;
  /** Boîte fixe (mur, sol, meuble). */
  staticBox(x: number, y: number, z: number, sx: number, sy: number, sz: number, rotY = 0, member = G.STATIC) {
    const [wx, wz] = this.pt(x, z); if (this.o.r % 2) { if (rotY) rotY += this.turn; else [sx, sz] = [sz, sx]; }
    const d = RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2).setTranslation(wx, y + this.o.y, wz).setCollisionGroups(groups(member, ALL)).setFriction(0.8);
    if (rotY) d.setRotation({ x: 0, y: Math.sin(rotY / 2), z: 0, w: Math.cos(rotY / 2) });
    const c = this.world.createCollider(d); this.liste?.push(c); return c;
  }

  /** Collision exacte à partir de la forme 3D (étagères, tables...). */
  staticMesh(obj: THREE.Object3D) {
    const { vertices, indices } = worldTriangles(obj);
    return this.world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices).setCollisionGroups(groups(G.STATIC, ALL)).setFriction(0.8));
  }

  /** Objet que l'on peut prendre, pousser, lancer. */
  item(local: Float32Array, half: THREE.Vector3, center: THREE.Vector3, pos: THREE.Vector3, quat: THREE.Quaternion, mass: number, round = false, disc = false) {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(quat)
        .setLinearDamping(round ? 0.25 : 0.1).setAngularDamping(round ? 0.6 : 0.8).setCcdEnabled(true),
    );
    let desc: RAPIER.ColliderDesc | null;
    if (round) desc = RAPIER.ColliderDesc.ball(half.y).setTranslation(center.x, center.y, center.z);
    else if (disc) desc = RAPIER.ColliderDesc.cylinder(half.y, half.x).setTranslation(center.x, center.y, center.z);
    else {
      // Base parfaitement plate, sinon l'objet tremble sur les meubles.
      const flat = local.slice(), y0 = center.y - half.y; for (let i = 1; i < flat.length; i += 3) if (flat[i] < y0 + half.y * 0.08) flat[i] = y0;
      desc = RAPIER.ColliderDesc.convexHull(flat);
    }
    desc ??= RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z).setTranslation(center.x, center.y, center.z);
    // Centre de gravité bas : les objets restent debout.
    const I = (a: number, b: number) => (mass / 3) * (a * a + b * b) + 1e-4;
    if (round) desc.setMass(mass);
    else desc.setMassProperties(mass, { x: center.x, y: center.y - half.y * 0.5, z: center.z }, { x: I(half.y, half.z), y: I(half.x, half.z), z: I(half.x, half.y) }, { x: 0, y: 0, z: 0, w: 1 });
    desc.setFriction(0.7).setRestitution(round ? 0.65 : 0.1).setCollisionGroups(groups(G.ITEM, ALL));
    return { body, collider: this.world.createCollider(desc, body) };
  }

  /** Meuble : immobile (fixe) au départ, il devient un vrai objet physique dès qu'on le soulève ou le percute. */
  furniture(boxes: Box[], pos: THREE.Vector3, quat: THREE.Quaternion) {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(pos.x, pos.y, pos.z).setRotation(quat).setLinearDamping(0.15).setAngularDamping(0.9).setCcdEnabled(true));
    const colliders = boxes.map(([a, b, c, d, e, f]) => this.world.createCollider(RAPIER.ColliderDesc.cuboid((d - a) / 2, (e - b) / 2, (f - c) / 2).setTranslation((a + d) / 2, (b + e) / 2, (c + f) / 2).setDensity(0).setFriction(0.7).setRestitution(0.05).setCollisionGroups(groups(G.STATIC, ALL)), body));
    return { body, colliders };
  }

  /** Premier objet touché par une ligne droite (sert à savoir ce que vise le point). */
  pick(from: THREE.Vector3, dir: THREE.Vector3, max: number, skip?: (handle: number) => boolean) {
    const h = this.world.castRay(new RAPIER.Ray(from, dir), max, true, undefined, groups(ALL, G.STATIC | G.DOOR | G.ITEM), undefined, undefined, (c) => !skip?.(c.handle));
    return h ? { handle: h.collider.handle, d: h.timeOfImpact } : null;
  }

  ray(from: THREE.Vector3, dir: THREE.Vector3, max: number, mask = G.STATIC | G.DOOR) {
    const hit = this.world.castRay(new RAPIER.Ray(from, dir), max, true, undefined, groups(ALL, mask));
    return hit ? hit.timeOfImpact : null;
  }

  /** Hauteur de la première surface sous un point (utilisé pour poser les objets sur les meubles à la construction). */
  groundYAny(x: number, z: number, from = 2) {
    this.world.timestep = 1e-4; this.world.step();
    const [wx, wz] = this.pt(x, z), t = this.ray(new THREE.Vector3(wx, from + this.o.y, wz), new THREE.Vector3(0, -1, 0), 6, G.STATIC);
    return t === null ? 0 : from - t;
  }

  private ball = new Map<number, RAPIER.Ball>();
  /** Lance une boule invisible : sert à la caméra pour ne jamais traverser un mur. */
  sweep(from: THREE.Vector3, dir: THREE.Vector3, max: number, radius: number, mask = G.STATIC | G.DOOR, skip?: (handle: number) => boolean) {
    let b = this.ball.get(radius);
    if (!b) this.ball.set(radius, (b = new RAPIER.Ball(radius)));
    const hit = this.world.castShape(from, { x: 0, y: 0, z: 0, w: 1 }, dir, b, 0, max, true, undefined, groups(ALL, mask), undefined, undefined, skip && ((c) => !skip(c.handle)));
    return hit ? hit.time_of_impact : max;
  }

  /** Comme groundY, avec le numéro de ce qu'on a trouvé (sol, marche ou meuble). */
  floorAt(x: number, z: number, from: number) {
    const h = this.world.castRay(new RAPIER.Ray({ x, y: from, z }, { x: 0, y: -1, z: 0 }), 6, true, undefined, groups(ALL, G.STATIC));
    return h ? { y: from - h.timeOfImpact, handle: h.collider.handle } : null;
  }

  groundY(x: number, z: number, from = 1.5) {
    const t = this.ray(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0), 6, G.STATIC);
    return t === null ? null : from - t;
  }
}

/** x0, y0, z0, x1, y1, z1 */
export type Box = [number, number, number, number, number, number];
/** Découpe une forme 3D en un petit nombre de boîtes : assez précis pour une chaise ou une étagère, et solide pour la physique. */
export function boxesOf(v: Float32Array, idx: Uint32Array, cell = 0.07, tol = 0.014): Box[] {
  const cells = new Map<number, Box>(), K = (n: number) => Math.floor(n / cell) + 512;
  const hit = (x: number, y: number, z: number) => {
    const k = K(x) * 1048576 + K(y) * 1024 + K(z), b = cells.get(k);
    if (!b) cells.set(k, [x, y, z, x, y, z]); else { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (z < b[2]) b[2] = z; if (x > b[3]) b[3] = x; if (y > b[4]) b[4] = y; if (z > b[5]) b[5] = z; }
  };
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
    const n = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(wx, wy, wz)) / (cell * 0.6)));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) hit(v[a] + (ux * i + wx * j) / n, v[a + 1] + (uy * i + wy * j) / n, v[a + 2] + (uz * i + wz * j) / n);
  }
  // Bouche les fentes entre deux cases voisines, sinon les petits objets s'y enfoncent.
  for (const [k, b] of cells) for (const [ax, step] of [[0, 1048576], [1, 1024], [2, 1]]) {
    const n = cells.get(k + step); if (n && n[ax] > b[ax + 3]) { const m = (n[ax] + b[ax + 3]) / 2; b[ax + 3] = n[ax] = m; }
  }
  let list = [...cells.values()];
  // Regroupe les boîtes voisines qui ont la même section, le long de chaque axe.
  for (const ax of [0, 2, 1]) {
    const o = [0, 1, 2].filter((k) => k !== ax), done: Box[] = []; list.sort((p, q) => p[ax] - q[ax]);
    for (const b of list) {
      const m = done.find((d) => b[ax] - d[ax + 3] < cell * 0.95 && b[ax] - d[ax + 3] > -cell * 0.5 && o.every((k) => Math.abs(b[k] - d[k]) < (k === 1 ? tol : tol * 2) && Math.abs(b[k + 3] - d[k + 3]) < (k === 1 ? tol : tol * 2)));
      if (m) { for (let k = 0; k < 3; k++) { m[k] = Math.min(m[k], b[k]); m[k + 3] = Math.max(m[k + 3], b[k + 3]); } } else done.push([...b] as Box);
    }
    list = done;
  }
  if (list.length > 70 && cell < 0.3) return boxesOf(v, idx, cell * 1.35, tol * 1.4);
  for (const b of list) for (let k = 0; k < 3; k++) { const miss = 0.03 - (b[k + 3] - b[k]); if (miss > 0) { if (k === 1) b[1] -= miss; else { b[k] -= miss / 2; b[k + 3] += miss / 2; } } }
  return list;
}

export function worldTriangles(obj: THREE.Object3D) {
  obj.updateWorldMatrix(true, true);
  const v: number[] = [], idx: number[] = [];
  const p = new THREE.Vector3();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const a = m.geometry.attributes.position, base = v.length / 3;
    for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); v.push(p.x, p.y, p.z); }
    const ix = m.geometry.index;
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i));
    else for (let i = 0; i < a.count; i++) idx.push(base + i);
  });
  return { vertices: new Float32Array(v), indices: new Uint32Array(idx) };
}
export { RAPIER };
