// Les « choses » du monde : ce qui est interactif, les portes, les objets qu'on peut prendre.
import * as THREE from 'three';
import type { Assets } from '../core/assets';
import { boxesOf, G, groups, RAPIER, worldTriangles, type Box, type Physics } from '../core/physics';
import type { Sound } from '../core/audio';

export type Interactable = {
  id: string;
  /** Point visé (peut bouger). */
  pos: THREE.Vector3;
  /** Description de l'action ; null = rien à faire pour l'instant. */
  label: () => string | null;
  use: () => void;
  reach?: number;
  /** Meuble auquel cette action est liée (chaise → s'asseoir). Clic long = soulever le meuble. */
  on?: Item;
  /** false = on peut l'atteindre même s'il y a un obstacle entre les deux (ex. porte de placard). */
  sight?: boolean;
};

export class Door {
  pivot = new THREE.Group();
  angle = 0; target = 0; locked = false;
  private body: RAPIER.RigidBody; private col: RAPIER.Collider;
  handle = new THREE.Vector3();
  onOpen?: () => void;
  constructor(
    public id: string, phys: Physics, private sound: Sound, hinge: THREE.Vector3, private baseRot: number, private size: THREE.Vector3,
    leaf: THREE.Object3D, public maxAngle = 1.75, private fixedDir = 0, private thickAt = 0,
  ) {
    this.pivot.position.copy(hinge); this.pivot.rotation.y = baseRot; this.pivot.add(leaf);
    this.body = phys.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(hinge.x, hinge.y, hinge.z).setRotation(this.quat()));
    this.col = phys.world.createCollider(RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2).setTranslation(size.x / 2, size.y / 2, thickAt).setCollisionGroups(groups(G.DOOR, 0xffff)), this.body);
    this.moveHandle();
  }
  owns(h: number) { return this.col.handle === h; }
  private quat() { const a = this.baseRot + this.angle; return { x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }; }
  private moveHandle() { this.handle.set(this.size.x * 0.88, Math.min(1.05, this.size.y * 0.6), this.thickAt).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.baseRot + this.angle).add(this.pivot.position); }
  get open() { return Math.abs(this.target) > 0.1; }
  toggle(from?: THREE.Vector3) {
    if (this.open) this.target = 0;
    else {
      let s = this.fixedDir || 1;
      if (!this.fixedDir && from) {
        const d = from.clone().sub(this.pivot.position);
        s = d.x * -Math.sin(this.baseRot) + d.z * -Math.cos(this.baseRot) > 0 ? -1 : 1; // s'ouvre du côté opposé au joueur
      }
      this.target = this.maxAngle * s; this.onOpen?.();
    }
    this.sound.door(this.open);
  }
  update(dt: number) {
    const diff = this.target - this.angle, moving = Math.abs(diff) > 0.002;
    // Pendant qu'elle bouge, la porte ne pousse pas les personnages (sinon elle les coincerait dans un mur).
    this.col.setCollisionGroups(groups(G.DOOR, moving ? 0xffff & ~(G.PLAYER | G.ITEM) : 0xffff));
    if (!moving) return;
    this.angle += Math.sign(diff) * Math.min(Math.abs(diff), dt * (1.2 + Math.abs(diff) * 3));
    this.pivot.rotation.y = this.baseRot + this.angle;
    this.body.setNextKinematicRotation(this.quat());
    this.moveHandle();
  }
  set(angle: number) { this.target = this.angle = angle; this.pivot.rotation.y = this.baseRot + angle; this.body.setRotation(this.quat(), true); this.moveHandle(); }
}

export type ItemKind = {
  label: string; mass?: number; food?: number; drink?: boolean; round?: boolean; /** Se lance là où l'on vise, à cette vitesse (m/s). */ jet?: number; play?: 'ukulele' | 'duck'; owner?: string; price?: number;
  /** Récipient : seul le fond est solide, on peut mettre des choses dedans. */
  hollow?: boolean;
  /** Forme de disque (assiette, tasse) : s'empile sans trembler. */
  disc?: boolean;
  /** Se casse en cas de gros choc. */
  fragile?: boolean;
  /** Appelé quand l'objet se casse. */
  onBreak?: () => void;
  /** Objet long tenu en travers, posé sur les deux mains (gros poisson) : sa demi-épaisseur. */
  long?: number;
  /** Meuble : reste fixe tant que personne n'y touche. */
  heavy?: boolean;
};

/** Formes de collision déjà calculées (ou imposées) par modèle. */
export const shapes = new Map<string, Box[]>();
export class Item {
  body: RAPIER.RigidBody; cols: RAPIER.Collider[];
  spawn: THREE.Vector3; spawnQ: THREE.Quaternion;
  held = false; eaten = false; broken = false; /** Article venant d'un magasin. */ vente?: import('../systems/shops').Vente;
  /** Effacé parce qu'il se trouve entre la caméra et le joueur : on ne le vise plus. */
  ghost = false;
  /** true = meuble pas encore déplacé : il ne coûte rien à la physique. */
  fixed = false;
  radius: number; half: THREE.Vector3; center: THREE.Vector3; aim = new THREE.Vector3();
  speed = 0;
  private lastV = 0; private quiet = 2; private calm = 0; private refP = new THREE.Vector3(); private refQ = new THREE.Quaternion();
  constructor(public id: string, public kind: ItemKind, public obj: THREE.Object3D, private things: Things, shapeKey = id) {
    this.spawn = obj.position.clone(); this.spawnQ = obj.quaternion.clone();
    // Forme de collision calculée dans le repère de l'objet.
    const holder = obj.clone(true); holder.position.set(0, 0, 0); holder.quaternion.identity(); holder.updateMatrixWorld(true);
    const tri = worldTriangles(holder), v = tri.vertices, box = new THREE.Box3().setFromArray(v), phys = things.physics; this.half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    this.center = box.getCenter(new THREE.Vector3()); this.radius = Math.max(this.half.x, this.half.z);
    if (kind.heavy) {
      let b = shapes.get(shapeKey); if (!b) shapes.set(shapeKey, (b = boxesOf(v, tri.indices)));
      const f = phys.furniture(b, this.spawn, this.spawnQ); this.body = f.body; this.cols = f.colliders; this.fixed = true; return;
    }
    const shape = kind.hollow ? new Float32Array([...v].map((n, i) => (i % 3 === 1 ? Math.min(n, box.min.y + this.half.y * 0.5) : n))) : v;
    const { body, collider } = phys.item(shape, this.half, this.center, this.spawn, this.spawnQ, kind.mass ?? 0.4, kind.round, kind.disc);
    this.body = body; this.cols = [collider]; this.solid(true);
  }
  get heavy() { return !!this.kind.heavy; }
  get mass() { return this.kind.mass ?? 0.4; }
  /** Encore debout ? (une chaise renversée ne sert plus à s'asseoir) */
  get upright() { return new THREE.Vector3(0, 1, 0).applyQuaternion(this.obj.quaternion).y > 0.88; }
  /** De combien le meuble a tourné sur lui-même depuis le début. */
  get turned() { const a = (q: THREE.Quaternion) => { const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q); return Math.atan2(f.x, f.z); }; return a(this.obj.quaternion) - a(this.spawnQ); }
  /** Boîte englobante dans le monde. */
  box() { const h = this.half, b = new THREE.Box3(this.center.clone().sub(h), this.center.clone().add(h)); return b.applyMatrix4(new THREE.Matrix4().compose(this.obj.position, this.obj.quaternion, new THREE.Vector3(1, 1, 1))); }

  /** Le meuble devient mobile ; ce qui était posé dessus aussi. */
  free() {
    if (!this.fixed) return; this.fixed = false;
    const h = this.half, m = this.mass, c = this.center, I = (a: number, b: number) => (m / 3) * (a * a + b * b) + 1e-3;
    this.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    this.body.setAdditionalMassProperties(m, { x: c.x, y: c.y - h.y * 0.35, z: c.z }, { x: I(h.y, h.z), y: I(h.x, h.z), z: I(h.x, h.y) }, { x: 0, y: 0, z: 0, w: 1 }, true);
    this.solid(true); this.quiet = 0.3; this.things.shake(this);
  }
  /** Pose définitive au chargement : l'objet dort ensuite, immobile, jusqu'à ce qu'on le touche. */
  rest() {
    if (this.fixed) { this.sync(); return; }
    const p = this.body.translation();
    if (this.spawn.distanceTo(new THREE.Vector3(p.x, p.y, p.z)) < 0.3) { this.spawn.set(p.x, p.y, p.z); this.spawnQ.copy(this.body.rotation() as THREE.Quaternion); }
    else this.place(this.spawn, this.spawnQ);
    this.sync();
  }
  setHeld(h: boolean) {
    this.free(); this.held = h; this.body.setGravityScale(h ? 0 : 1, true); this.body.setAngularDamping(h ? 12 : 0.8);
    this.solid(!h); this.quiet = 0.2; if (h) this.things.shake(this);
  }
  /** Pendant qu'il rejoint la main, l'objet ne heurte rien (sinon il se coince dans les meubles). */
  solid(on: boolean) { const g = groups(G.ITEM, !on ? 0 : (this.held ? 0xffff & ~(G.PLAYER | G.NPC | (this.heavy ? G.DOOR : 0)) : 0xffff) & (this.kind.hollow ? ~G.ITEM : 0xffff)); for (const c of this.cols) c.setCollisionGroups(g); }
  consume() { this.eaten = true; this.obj.visible = false; this.body.setEnabled(false); }
  place(p: THREE.Vector3, q: THREE.Quaternion) { this.body.setTranslation(p, true); this.body.setRotation(q, true); this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.lastV = 0; this.sync(); }
  /** Remis comme au premier jour. */
  restore() {
    this.eaten = this.broken = false; this.speed = 0; this.quiet = 0.5; this.obj.visible = true; this.body.setEnabled(true); this.place(this.spawn, this.spawnQ);
    if (this.heavy && !this.fixed) { this.fixed = true; this.body.setBodyType(RAPIER.RigidBodyType.Fixed, true); for (const c of this.cols) c.setCollisionGroups(groups(G.STATIC, 0xffff)); this.things.relink(this); }
  }
  sync() { this.obj.position.copy(this.body.translation() as THREE.Vector3); this.obj.quaternion.copy(this.body.rotation() as THREE.Quaternion); this.aim.copy(this.center).applyQuaternion(this.obj.quaternion).add(this.obj.position); }
  update(dt: number, ear: THREE.Vector3) {
    if (this.eaten || this.fixed) return;
    this.quiet -= dt;
    if (this.body.isSleeping()) { this.speed = 0; return; }
    this.sync();
    const l = this.body.linvel(), v = Math.hypot(l.x, l.y, l.z), shock = this.lastV - v; this.speed = v;
    if (this.quiet < 0 && shock > 1.4 && this.obj.position.distanceTo(ear) < 15) { this.things.sound.thud(this.lastV * (this.heavy ? 1.6 : 1)); if (this.heavy && shock > 3) this.things.onNoise?.(this.aim, this); }
    this.lastV = v;
    if (this.kind.fragile && !this.held && this.quiet < 0.1 && shock > 4.7) { this.things.shatter(this); return; }
    // Presque immobile depuis un moment : on l'endort, sinon il glisserait imperceptiblement.
    if (this.held) { this.calm = 0; return; }
    if (this.calm === 0) { this.refP.copy(this.obj.position); this.refQ.copy(this.obj.quaternion); }
    this.calm += dt; if (this.calm < 0.5) return; this.calm = 0;
    if (v < 0.3 && this.refP.distanceTo(this.obj.position) < 0.012 && this.refQ.angleTo(this.obj.quaternion) < 0.06) this.body.sleep();
    if (this.obj.position.y < -6) this.place(this.spawn, this.spawnQ);
  }
}

type Shard = { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; floor: number; owner: Item };
/** Registre du monde : tout ce qui est interactif s'inscrit ici. Pour ajouter un nouvel objet, il suffit de l'ajouter à ce registre. */
export class Things {
  list: Interactable[] = []; doors: Door[] = []; items: Item[] = [];
  constructor(public scene: THREE.Object3D, public assets: Assets, public physics: Physics, public sound: Sound) {}

  add(i: Interactable) { this.list.push(i); return i; }
  /** Attache un point (assise, lampe, bouton) à un meuble : il le suit partout. */
  link(i: Item, ...points: THREE.Vector3[]) { for (const v of points) this.links.push({ i, v, home: v.clone(), l: v.clone().sub(i.obj.position).applyQuaternion(i.obj.quaternion.clone().invert()) }); }
  private links: { i: Item; v: THREE.Vector3; home: THREE.Vector3; l: THREE.Vector3 }[] = [];
  relink(i: Item) { for (const k of this.links) if (k.i === i) k.v.copy(k.home); }
  private handles = new Map<number, Item>();
  byCollider(h: number) { return this.handles.get(h) ?? null; }

  /** Un meuble bouge : ce qui était posé dessus ou dedans doit pouvoir tomber. */
  shake(m: Item) {
    const b = m.box(), low = b.min.y + 0.08; b.max.y += 0.12;
    for (const i of this.items) { if (i === m || i.eaten || i.held) continue; if (i.aim.x < b.min.x || i.aim.x > b.max.x || i.aim.z < b.min.z || i.aim.z > b.max.z || i.aim.y > b.max.y + i.half.y || i.aim.y - i.half.y < low) continue; if (i.fixed) i.free(); else i.body.wakeUp(); }
  }

  /** Peut-on tenir cet objet à cet endroit ? Non s'il est dans un mur, ou de l'autre côté. (Les autres meubles ne comptent pas : ils se poussent.) */
  fits(i: Item, at: THREE.Vector3, q: THREE.Quaternion, from: THREE.Vector3) {
    const wall = (c: RAPIER.Collider) => !this.handles.has(c.handle), w = this.physics.world, mask = groups(0xffff, G.STATIC), d = at.clone().sub(from), l = d.length();
    if (l > 0.01 && w.castRay(new RAPIER.Ray(from, d.divideScalar(l)), l, true, undefined, mask, undefined, undefined, wall)) return false;
    return !w.intersectionWithShape(at, q, new RAPIER.Cuboid(Math.max(0.01, i.half.x - 0.03), Math.max(0.01, i.half.y - 0.03), Math.max(0.01, i.half.z - 0.03)), undefined, mask, undefined, undefined, wall);
  }

  /** Un meuble qu'on porte pousse les autres au lieu de rester bloqué contre eux. */
  nudge(m: Item) { let b: THREE.Box3 | null = null; for (const f of this.items) if (f.fixed && f.mass < m.mass * 2.5 && f.obj.position.distanceToSquared(m.aim) < 9 && (b ??= m.box()).intersectsBox(f.box())) f.free(); }

  /** Morceaux d'un objet cassé. */
  /** Gros bruit : les habitants proches réagissent. */
  onNoise?: (p: THREE.Vector3, i: Item) => void;
  private shards: Shard[] = [];
  shatter(i: Item) {
    let mat: THREE.Material | null = null; i.obj.traverse((o) => { if (!mat && (o as THREE.Mesh).isMesh) mat = (o as THREE.Mesh).material as THREE.Material; });
    const floor = this.physics.groundY(i.aim.x, i.aim.z, i.aim.y + 0.1) ?? 0, size = THREE.MathUtils.clamp(i.half.length() * 0.35, 0.03, 0.12);
    for (let k = 0; k < 16; k++) {
      const s = size * (0.5 + Math.random()), m = new THREE.Mesh(new THREE.TetrahedronGeometry(s), mat!); m.scale.set(1, 0.35, 1); m.castShadow = m.receiveShadow = true;
      m.position.copy(i.aim).add(new THREE.Vector3((Math.random() - 0.5) * i.half.x, (Math.random() - 0.5) * i.half.y, (Math.random() - 0.5) * i.half.z)); this.scene.add(m);
      this.shards.push({ m, owner: i, floor: floor + s * 0.14, v: new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3), w: new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, 0) });
    }
    i.broken = true; i.consume(); i.kind.onBreak?.(); this.sound.smash(); this.onNoise?.(i.aim, i);
  }

  /** Range : tout revient à sa place, comme neuf (sauf ce qui appartient aux voisins). */
  tidy() { for (const i of this.items) if (!i.kind.owner && !i.vente && !i.held && (!i.fixed || i.eaten)) i.restore(); for (const s of this.shards) s.m.removeFromParent(); this.shards = []; }
  mend(i: Item) { i.restore(); this.shards = this.shards.filter((s) => { if (s.owner === i) s.m.removeFromParent(); return s.owner !== i; }); }

  update(dt: number, ear: THREE.Vector3) {
    for (const i of this.items) i.update(dt, ear);
    // Un objet lancé fort bouscule les meubles qu'il touche.
    for (const i of this.items) if (i.speed > 2.2 && !i.held && !i.eaten) for (const f of this.items) if (f.fixed && f.mass < i.mass * 12 && f.obj.position.distanceToSquared(i.aim) < 9 && f.box().distanceToPoint(i.aim) < Math.min(i.half.x, i.half.y, i.half.z) + 0.1) { f.free(); const l = i.body.linvel(), k = Math.min(1, i.mass / f.mass) * 0.5; f.body.setLinvel({ x: l.x * k, y: 0.3, z: l.z * k }, true); }
    for (const k of this.links) if (!k.i.fixed) k.v.copy(k.l).applyQuaternion(k.i.obj.quaternion).add(k.i.obj.position);
    for (const s of this.shards) { if (s.v.lengthSq() < 1e-4) continue; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.w.x * dt; s.m.rotation.z += s.w.y * dt; if (s.m.position.y < s.floor) { s.m.position.y = s.floor; s.m.rotation.set(0, s.m.rotation.y, 0); s.v.set(0, 0, 0); } }
  }

  /** Propriétaire donné d'office à tout ce qu'on place (maison d'un voisin). */
  owner: string | undefined;
  door(d: Door) { this.scene.add(d.pivot); this.doors.push(d); return d; }

  /** Meuble ou décor fixe. solid : 'box' = collision simple, 'mesh' = collision exacte. */
  prop(name: string, x: number, y: number, z: number, rot = 0, o: { scale?: number; solid?: 'box' | 'mesh'; noItems?: boolean; inside?: boolean; only?: RegExp; hide?: RegExp } = {}) {
    const obj = this.assets.prop(name, o.inside ?? true, o.only, o.hide);
    const w = new THREE.Group(); w.add(obj); const P = this.physics; rot += P.turn; const [wx, wz] = P.pt(x, z); w.position.set(wx, y + P.o.y, wz); w.rotation.y = rot; w.scale.setScalar(o.scale ?? 1);
    this.scene.add(w); w.updateMatrixWorld(true);
    if (o.solid === 'mesh') { const c = this.physics.staticMesh(w); if (o.noItems) c.setCollisionGroups(groups(G.STATIC, 0xffff & ~G.ITEM)); }
    if (o.solid === 'box') {
      w.rotation.y = 0; w.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(w), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()).sub(w.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot).add(w.position);
      w.rotation.y = rot; w.updateMatrixWorld(true);
      const was = P.o; P.o = { x: 0, z: 0, r: 0, y: 0 }; P.staticBox(c.x, c.y, c.z, s.x, s.y, s.z, rot); P.o = was;
    }
    return w;
  }

  item(id: string, model: string, kind: ItemKind, x: number, y: number, z: number, rot = 0, o: { scale?: number; only?: RegExp; hide?: RegExp; inside?: boolean; obj?: THREE.Object3D; whole?: boolean } = {}) {
    let inner: THREE.Object3D;
    if (o.obj) inner = o.obj;
    else {
      inner = this.assets.prop(model, o.inside ?? true, o.only, o.hide);
      if (o.only && !o.whole) { // pièce isolée d'un lot : on la recentre
        inner.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(inner), c = b.getCenter(new THREE.Vector3());
        inner.position.sub(new THREE.Vector3(c.x, b.min.y, c.z));
      }
    }
    const g = new THREE.Group(); const s = new THREE.Group(); s.scale.setScalar(o.scale ?? 1); s.add(inner); g.add(s);
    const P = this.physics, [wx, wz] = P.pt(x, z); g.position.set(wx, y + P.o.y, wz); g.rotation.y = rot + P.turn; this.scene.add(g);
    if (this.owner) kind = { owner: this.owner, ...kind };
    const it = new Item(id, kind, g, this, o.obj ? id : [model, o.scale, o.only, o.hide].join()); it.sync();
    this.items.push(it); for (const c of it.cols) this.handles.set(c.handle, it);
    return it;
  }
  /** Retire un objet du monde pour de bon. */
  remove(i: Item) { i.obj.removeFromParent(); for (const c of i.cols) this.handles.delete(c.handle); this.physics.world.removeRigidBody(i.body); this.items = this.items.filter((k) => k !== i); this.list = this.list.filter((k) => k.id !== 'objet-' + i.id); i.eaten = true; }
  /** Meuble que l'on peut soulever, déplacer et lancer. */
  furniture(id: string, model: string, label: string, mass: number, x: number, y: number, z: number, rot = 0, o: { scale?: number; only?: RegExp; hide?: RegExp; inside?: boolean; obj?: THREE.Object3D; fragile?: boolean; onBreak?: () => void; owner?: string } = {}) {
    return this.item(id, model, { label, mass, heavy: true, owner: o.owner ?? this.owner, fragile: o.fragile, onBreak: o.onBreak }, x, y, z, rot, { ...o, whole: true });
  }
}
