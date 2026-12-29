// Le joueur : déplacements, caméra, objets portés, assis / couché.
import * as THREE from 'three';
import { Character, wrap } from './character';
import { G, groups, RAPIER } from '../core/physics';
import type { Game } from '../game';
import type { Item } from '../world/things';
import { GROUND } from '../world/street';
import type { Pilote } from './engins';

type State = 'free' | 'sit' | 'lie' | 'busy' | 'drive';
export class Player {
  pos = new THREE.Vector3(); vel = new THREE.Vector3(); facing = 0; camYaw = Math.PI; camPitch = 0.12;
  state: State = 'free'; seatId = ''; held: Item | null = null; char: Character;
  private body: RAPIER.RigidBody; private col: RAPIER.Collider; private ctrl: RAPIER.KinematicCharacterController;
  grounded = true; private air = 0; private stepT = 0; zoom = 1; private camDist = 2; private pivot = new THREE.Vector3(); private exit = new THREE.Vector3();
  private busyT = 0; private busyDone: (() => void) | null = null; private idleT = 0; private pushT = 0; orbit = false; private y = 0; private shake = 0; private side = 0.4; private wait = 0; private near = false; private seen = 0; private slid = 1;
  private lieYaw = 0;
  /** Point de vue fixe (douche) : on regarde de l'extérieur, le personnage n'est pas dessiné (seulement son ombre). */
  eye: { from: THREE.Vector3; to: THREE.Vector3 } | null = null;
  /** Gestes joués pendant une attente. */
  gestures: ((dt: number) => void) | null = null;
  /** Vue à la première personne (douche à la main). */
  view: ((dt: number, cam: THREE.PerspectiveCamera) => void) | null = null;
  /** Dans une cachette ou sous le buisson : on ne le dessine pas. */ cache = false;
  hurry() { if (this.state === 'busy') this.busyT = 0; }
  /** Au volant : la voiture décide de la position. */
  ride: { pos: THREE.Vector3; quat: THREE.Quaternion } | null = null;
  /** Ce qu'on conduit. */ pilote: Pilote | null = null;
  /** En train de nager. */
  nage = false; private nk = 0; private go = 0; private nt = 0; private crie = 0;
  drive(quoi: Pilote) { this.vole = false; this.pilote = quoi; this.nage = false; this.drop(); this.exit.copy(this.pos); this.state = 'drive'; this.vel.set(0, 0, 0); this.col.setEnabled(false); this.char.play('sit_chair_idle_neutral_01', 0); this.char.pedals = true; }
  exitTo(p: THREE.Vector3) { this.exit.copy(p); }
  /** Descend du véhicule ; eau : dans la mer, à la hauteur donnée. */
  alight(p: THREE.Vector3, eau = false) { this.ride = this.pilote = null; this.char.pedals = false; this.char.reach.r = this.char.reach.l = this.char.prise.r = this.char.prise.l = null; this.char.opacity(1); if (eau) { this.col.setEnabled(true); this.state = 'free'; this.warp(p); this.char.play('idle_breathe_01', 0.12); } else this.leave(p); if (this.zoom < 0.62) this.zoom = 0.8; }
  /** Où l'on se retrouvera en se levant. */
  get safePos() { return this.free ? this.pos : this.state === 'busy' ? this.pos : this.exit; }
  get free() { return this.state === 'free'; }
  get running() { return this.speed > 2.6 && !this.vole; }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }

  constructor(private g: Game) {
    this.char = new Character(g.assets, g.look); g.view.scene.add(this.char.root);
    const w = g.physics.world; this.body = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.col = w.createCollider(RAPIER.ColliderDesc.capsule(0.65, 0.21).setCollisionGroups(groups(G.PLAYER, 0xffff)), this.body);
    this.ctrl = w.createCharacterController(0.02); this.ctrl.enableAutostep(0.24, 0.08, true); this.ctrl.enableSnapToGround(0.3); this.ctrl.setApplyImpulsesToDynamicBodies(true); this.ctrl.setCharacterMass(60); this.ctrl.setMaxSlopeClimbAngle(0.8);
  }

  /** La physique saute une image : la place du joueur, elle, reste exacte (murs). */ recale() { if (this.body.isEnabled()) this.col.setTranslation({ x: this.pos.x, y: this.pos.y + 0.88, z: this.pos.z }); }
  warp(p: THREE.Vector3, facing?: number) { this.pos.copy(p); this.y = p.y; this.vel.set(0, 0, 0); if (facing !== undefined) this.facing = facing; this.body.setTranslation({ x: p.x, y: p.y + 0.88, z: p.z }, true); this.body.setNextKinematicTranslation({ x: p.x, y: p.y + 0.88, z: p.z }); }

  sit(p: THREE.Vector3, face: number, id: string) {
    if (!this.free) return; this.vole = false; this.drop(); this.exit.copy(this.pos); this.state = 'sit'; this.seatId = id; this.warp(new THREE.Vector3(p.x, p.y - 0.47, p.z), face); this.col.setEnabled(false);
    this.char.play('sit_down_chair_01', 0.2, { once: true, speed: 1.5, done: () => { if (this.state === 'sit') this.char.play('sit_chair_idle_neutral_01', 0.3); } });
  }
  /** p = position de la tête sur le lit, yaw = orientation du lit. */
  lie(p: THREE.Vector3, yaw = 0, instant?: THREE.Vector3) {
    this.vole = false; this.drop(); this.exit.copy(instant ?? this.pos); this.state = 'lie'; this.lieYaw = yaw; this.warp(p, yaw); this.col.setEnabled(false); this.char.play('idle_breathe_01', instant ? 0 : 0.3, { speed: 0.6 });
  }
  /** Animation pendant laquelle on attend (douche, dents...). */
  timed(anim: string, secs: number, done: () => void) { this.vole = false; this.drop(); this.state = 'busy'; this.busyT = secs; this.busyDone = done; this.vel.set(0, 0, 0); this.char.play(anim, 0.3); }
  /** Garde la caméra dans un endroit étroit (cabine de l'avion). */ borne: ((c: THREE.Vector3) => void) | null = null;
  /** Ce qui empêche de se lever (ceinture attachée), ou null. */ retenu: string | null = null;
  getUp() {
    if (this.retenu && this.state === 'sit') { this.g.hud.hint(this.retenu); return; }
    if (this.state === 'sit') {
      const seat = this.pos.clone(), f = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)); this.state = 'busy'; this.busyT = 1.5;
      this.char.play('sit_stand_up_chair_01', 0.15, { once: true, speed: 1.6 });
      this.busyDone = () => { const out = seat.addScaledVector(f, 0.46); this.leave(this.fits(out) ? out : this.exit); };
      if (this.seatId === 'wc') { this.g.sound.flush(); }
    } else if (this.state === 'lie') this.leave(this.exit);
  }
  /** Remet le personnage debout tout de suite, quoi qu'il fasse. */
  /** Immobile, sans lâcher ce qu'on tient (lire l'agenda). */
  freeze(on: boolean) { if (on) { this.state = 'busy'; this.busyT = 1e9; this.busyDone = () => {}; this.vel.set(0, 0, 0); this.char.play('idle_breathe_01', 0.3); } else if (this.state === 'busy') { this.state = 'free'; this.busyT = 0; } }
  stand() { this.vole = false; if (this.state === 'drive') this.pilote?.leave(true); this.drop(); this.state = 'free'; this.busyT = 0; this.col.setEnabled(true); }
  private leave(p: THREE.Vector3) { const gy = this.g.physics.groundY(p.x, p.z, 0.6 + Math.max(0, p.y)) ?? 0; this.col.setEnabled(true); this.state = 'free'; this.warp(new THREE.Vector3(p.x, gy + 0.02, p.z)); this.char.play('idle_breathe_01', 0.12); }
  private fits(p: THREE.Vector3) {
    const f = this.exit.y, gy = this.g.physics.groundY(p.x, p.z, f + 0.45); if (gy === null || Math.abs(gy - f) > 0.2) return false;
    return !this.g.physics.world.intersectionWithShape({ x: p.x, y: gy + 0.95, z: p.z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.55, 0.22), undefined, groups(0xffff, G.STATIC | G.DOOR | G.ITEM));
  }

  // ---------- Objets ----------
  take(i: Item) { if (this.held || !this.free) return; this.held = i; this.grab = 0.5; this.turn = 0; i.setHeld(true); this.pose(i); this.g.sound.pick(); this.g.onTake(i); }
  private grab = 0; private turn = 0; private hold = new THREE.Quaternion(); private jam = 0;
  /** Choisit comment tenir le meuble : 0 = en long devant soi, 1 = en travers, 2 = basculé sur le côté (passe les portes). */
  private pose(i: Item) {
    const long = i.half.x > i.half.z ? Math.PI / 2 : 0, Y = new THREE.Vector3(0, 1, 0); this.hold.identity(); if (!i.heavy) return;
    this.hold.setFromAxisAngle(Y, long + (this.turn === 1 ? Math.PI / 2 : 0)); if (this.turn === 2) this.hold.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2));
  }
  /** Touche R : tourner ce qu'on porte. */
  rotateHeld() { const i = this.held; if (!i) return; this.turn = (this.turn + 1) % 3; if (i.heavy) this.pose(i); else this.hold.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (this.turn * Math.PI * 2) / 3); this.grab = 0.35; i.solid(false); }
  /** Ralentissement selon le poids porté (1 = normal). */
  get burden() { return this.held ? THREE.MathUtils.clamp(1.06 - this.held.mass * 0.011, 0.45, 1) : 1; }
  drop(throwIt = false) {
    const i = this.held; if (!i) return; const chest = this.pos.clone().setY(this.pos.y + 1.1), q = i.obj.quaternion, T = this.g.things;
    if (!T.fits(i, i.aim, q, chest)) { // coincé dans un mur : on le ramène du bon côté
      search: for (const r of [0, 0.25, 0.5, 0.75, 1, 1.3]) for (let k = 0; k < 12; k++) for (const up of [0, 0.25, -0.25]) { const a = this.facing + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.52, c = chest.clone().add(new THREE.Vector3(Math.sin(a) * r, up, Math.cos(a) * r)); if (T.fits(i, c, q, chest)) { i.place(c.sub(i.center.clone().applyQuaternion(q)), q.clone()); break search; } }
    }
    this.held = null; i.setHeld(false);
    const d = this.camDir(); if (throwIt) { const m = i.mass, p = m < 4 ? Math.min(9, 5 + 2.2 / m) : THREE.MathUtils.clamp(6.8 - m * 0.055, 3.6, 6.4); i.body.setLinvel({ x: d.x * p, y: d.y * p + (i.heavy ? 1.7 : 2), z: d.z * p }, true); const w = i.heavy ? THREE.MathUtils.clamp(4 - m * 0.05, 1.2, 4) : 5; i.body.setAngvel({ x: d.z * w, y: w * 0.2, z: -d.x * w }, true); if (i.kind.jet) { // boule de neige : elle part vers le point visé
        const cam = this.g.view.camera.position, ici = i.center.clone().applyQuaternion(q).add(i.obj.position), av = Math.max(0.5, d.dot(ici.clone().sub(cam)) + 0.6), but = cam.clone().addScaledVector(d, av), l = this.g.physics.ray(but, d, 40, G.STATIC | G.DOOR | G.ITEM) ?? 40; but.addScaledVector(d, l); const t = Math.min(1.6, but.distanceTo(ici) / i.kind.jet), v = but.sub(ici).divideScalar(t); v.y += 0.5 * 9.81 * t; i.body.setLinvel(v, true); } this.g.sound.whoosh(); this.g.onThrow(i); }
    else i.body.setLinvel({ x: this.vel.x * 0.5, y: 0, z: this.vel.z * 0.5 }, true);
  }
  camDir() { const c = Math.cos(this.camPitch); return new THREE.Vector3(-Math.sin(this.camYaw) * c, -Math.sin(this.camPitch), -Math.cos(this.camYaw) * c); }

  private bras = false;
  private carry(dt: number) {
    const i = this.held; if (this.bras && !i?.kind.long) { this.bras = false; this.char.prise.r = this.char.prise.l = null; } if (!i) { this.char.reach.r = this.char.reach.l = null; return; }
    const f = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)), r = new THREE.Vector3(-f.z, 0, f.x), big = i.radius > 0.13 || i.heavy, hgt = this.char.look.height;
    // Encombrement réel dans la position tenue : un meuble reste devant toi, sans te rentrer dedans
    const ext = (a: THREE.Vector3) => { const v = a.clone().applyQuaternion(this.hold.clone().invert()); return Math.abs(v.x) * i.half.x + Math.abs(v.y) * i.half.y + Math.abs(v.z) * i.half.z; }, deep = i.heavy ? ext(new THREE.Vector3(0, 0, 1)) : i.kind.long ? i.kind.long : Math.min(0.3, i.radius), tall = i.heavy ? ext(new THREE.Vector3(0, 1, 0)) : 0, wide = i.heavy ? ext(new THREE.Vector3(1, 0, 0)) : i.radius;
    const aim = THREE.MathUtils.clamp(-this.camPitch, -0.7, 0.7), want = this.pos.clone().addScaledVector(f, (i.heavy ? 0.36 : i.kind.long ? 0.3 : 0.42) + deep).addScaledVector(r, big ? 0 : 0.17); want.y += i.heavy ? Math.max(0.16 + tall, Math.min(1.05, 2.45 - tall)) + Math.max(0, aim) * 0.35 : 1.14 * hgt + aim * 0.45;
    // Près d'un mur, on rapproche l'objet de soi
    const chest = this.pos.clone().setY(this.pos.y + 1.1), oq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.facing).multiply(this.hold);
    if (big && !this.g.things.fits(i, want, oq, chest)) { const w = want.clone(); for (let k = 1; k <= 10; k++) { w.addScaledVector(f, -(0.3 + deep) / 10); if (this.g.things.fits(i, w, oq, chest)) { want.copy(w); break; } } }
    const cur = i.aim, d = want.clone().sub(cur), far = d.length();
    if (this.grab > 0) { this.grab -= dt; if (far < 0.12 || this.grab <= 0) { if (this.g.things.fits(i, cur, i.obj.quaternion, chest)) { this.grab = 0; i.solid(true); } else this.grab = 0.05; } }
    if (this.grab <= 0 && far > 0.55 + deep * 0.3) this.jam += dt; else this.jam = 0;
    if (far > 1.9 + deep || this.jam > 1.1) { this.jam = 0; this.drop(); this.g.hud.toast('Tu as lâché ' + i.kind.label + '.'); return; }
    d.multiplyScalar(Math.min(14, 1 / Math.max(dt, 0.016) * 0.5)); d.x += this.vel.x; d.z += this.vel.z; i.body.setLinvel(d, true);
    // L'objet garde la même orientation par rapport à toi
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.facing).multiply(this.hold), cq = i.obj.quaternion.clone(), e = q.multiply(cq.invert()); if (e.w < 0) e.set(-e.x, -e.y, -e.z, -e.w); const ang = 2 * Math.acos(Math.min(1, e.w)), s = Math.sqrt(1 - e.w * e.w) || 1; const k = (ang / s) * 8; i.body.setAngvel(ang > 0.01 ? { x: e.x * k, y: e.y * k, z: e.z * k } : { x: 0, y: 0, z: 0 }, true);
    const side = big ? Math.min(0.24, wide) : 0.03, p = cur.clone().addScaledVector(f, i.heavy ? 0.04 - deep : -0.05); if (i.heavy) p.y = THREE.MathUtils.clamp(cur.y, this.pos.y + 0.85, this.pos.y + 1.2);
    if (i.heavy && this.grab <= 0) this.g.things.nudge(i); this.char.reach.r = p.clone().addScaledVector(r, side); this.char.reach.l = big ? p.clone().addScaledVector(r, -side) : null; const L = i.kind.long; this.bras = !!L; if (L) for (const s of ['r', 'l'] as const) { const k = s === 'r' ? 1 : -1; this.char.reach[s] = cur.clone().addScaledVector(f, -0.09).addScaledVector(r, k * 0.2).setY(cur.y - L - 0.03); this.char.prise[s] = { doigts: f.clone().addScaledVector(r, -k * 0.35).normalize(), paume: new THREE.Vector3(0, 1, 0), plis: [0.15, 0.25, 0.25, 0.3, 0.35] }; } // posé sur les deux mains, paumes vers le haut
  }

  // ---------- Boucle ----------
  update(dt: number) {
    const I = this.g.input, sens = 0.0023 * I.sensitivity;
    if (!this.eye) { this.camYaw -= I.mouseX * sens; this.camPitch = THREE.MathUtils.clamp(this.camPitch + I.mouseY * sens, -1.1, 1.25); this.zoom = THREE.MathUtils.clamp(this.zoom + I.wheel * 0.12, 0.55, 1.9); }
    // Regarder derrière soi (tenu), et trois distances de caméra : normale, loin, au plus près
    const dos = I.is('KeyC') && !this.eye; if (dos !== this.dos) { this.dos = dos; this.camYaw += Math.PI; } if (I.hit('KeyV') && !this.eye && !this.g.focus) this.zoom = this.zoom < 0.62 ? 1 : this.zoom < 1.3 ? 1.6 : 0.55;
    if (this.state === 'busy') { this.busyT -= dt; if (this.busyT <= 0) { const d = this.busyDone; this.busyDone = null; this.state = 'free'; d?.(); this.col.setEnabled(true); if (this.state === 'free') this.char.play('idle_breathe_01', 0.25); } }
    const wantMove = I.marche.k > 0.5;
    if ((this.state === 'sit' && this.char.playing === 'sit_chair_idle_neutral_01' || this.state === 'lie') && wantMove && !this.g.focus) this.getUp();
    const W = this.state === 'free' ? this.g.eau(this.pos.x, this.pos.z) : null, H = this.char.look.height; // l'eau, s'il y en a ici
    if (this.vole) this.nage = false; else if (this.nage) { if (!W || W.calme - W.fond < 1.1 * H || this.pos.y > W.y + 0.1) this.nage = false; } else if (W && W.y - this.pos.y > 1.22 * H && W.calme - W.fond > 1.16 * H) { this.nage = true; if (this.held) this.drop(); if (this.vel.y < -2.2) this.g.eclabousse(-this.vel.y); }
    if (this.state !== 'free') this.vole = false;
    if (this.state === 'free') { if (this.vole) this.fly(dt, W); else if (this.nage && W) this.swim(dt, W); else this.walk(dt, W ? Math.max(0, W.y - this.pos.y) : 0); }
    // Position lissée en hauteur (marches)
    this.y += (this.pos.y - this.y) * (this.state === 'free' && this.grounded ? 1 - Math.exp(-dt * 16) : 1);
    const r = this.char.root; r.position.set(this.pos.x, this.y, this.pos.z); r.rotation.set(0, this.facing, 0, 'XYZ');
    if (this.state === 'lie') { const l = 1.68 * this.char.look.height - 0.12; r.rotation.set(-Math.PI / 2, this.lieYaw, 0, 'YXZ'); r.position.set(this.pos.x + Math.sin(this.lieYaw) * l, this.pos.y + 0.12, this.pos.z + Math.cos(this.lieYaw) * l); }
    if (this.state === 'sit' && this.seatId.startsWith('transat')) this.char.installe(new THREE.Vector3(this.pos.x, this.pos.y + 0.47, this.pos.z), this.facing, this.char.playing === 'sit_chair_idle_neutral_01' ? (this.rec = Math.min(1, this.rec + dt * 2.2)) : (this.rec = 0));
    this.nk += ((this.nage ? 1 : 0) - this.nk) * (1 - Math.exp(-dt * 6)); if (this.nk > 0.01) { this.nt += dt * (0.55 + 0.45 * Math.min(1.5, this.speed / 1.1)); const roll = Math.sin(this.nt * 4.1) * 0.3 * this.go; this.char.nage = { go: this.go, t: this.nt, k: this.nk }; if (W) this.char.flotte(this.pos.x, this.pos.z, W.y - this.sous, this.facing, this.go, this.nk, roll); } else this.char.nage = null;
    // En vol : le corps se couche dans le sens où l'on file, les deux poings devant
    this.penche += ((this.vole ? Math.min(1, this.speed / 9) : 0) - this.penche) * (1 - Math.exp(-dt * 5)); const k = this.penche, t = k * THREE.MathUtils.clamp(Math.PI / 2 - Math.atan2(this.vel.y, Math.max(0.1, this.speed)), 0.35, 2.5), sf = Math.sin(this.facing), cf = Math.cos(this.facing);
    if (k > 0.02 && this.state === 'free') { r.rotation.set(t, this.facing, 0, 'YXZ'); r.position.set(this.pos.x - sf * 0.9 * Math.sin(t), this.y + 0.9 * (1 - Math.cos(t)), this.pos.z - cf * 0.9 * Math.sin(t)); }
    if (this.ride) { r.position.copy(this.ride.pos); r.quaternion.copy(this.ride.quat); } else this.carry(dt);
    if (this.vole && k > 0.3) { const a = new THREE.Vector3(sf * Math.sin(t), Math.cos(t), cf * Math.sin(t)), c = new THREE.Vector3(this.pos.x, this.y + 0.9, this.pos.z).addScaledVector(a, 1.35), d = new THREE.Vector3(cf, 0, -sf).multiplyScalar(0.15); this.char.reach.r = c.clone().sub(d); this.char.reach.l = c.add(d); }
    this.gestures?.(dt); this.char.update(dt);
  }

  // ---------- Vol ----------
  /** Mode vol (réglages) : on file comme un super-héros. */ vole = false; private penche = 0; private toit = 0; /** On redescend doucement après avoir volé. */ private douce = false;
  /** Décolle, ou redescend. */
  envol(v = !this.vole) {
    if (v === this.vole) return;
    if (!v) { this.vole = false; this.douce = true; this.vel.x *= 0.3; this.vel.z *= 0.3; this.vel.y = Math.min(0, this.vel.y); this.g.sound.embruns(0); return; }
    if (this.state !== 'free') this.stand(); this.drop(); this.nage = false; this.col.setEnabled(true); this.vole = true; this.grounded = false; this.vel.y = 7; this.g.sound.whoosh();
  }
  /** On avance vers là où l'on regarde : lève la tête pour monter, baisse-la pour descendre. Bouton saut : tout droit vers le haut. */
  private fly(dt: number, W: { y: number } | null) {
    const I = this.g.input, { x, z, k: elan } = I.marche, moving = x !== 0 || z !== 0, vite = moving && I.is('ShiftLeft', 'ShiftRight') ? 42 : 6 + 13 * elan; let tx = 0, ty = I.is('Space') ? 11 : 0, tz = 0, cap = this.cap0 + Math.PI;
    if (moving) { const a = this.cap0 + Math.atan2(x, z), avant = -z / Math.hypot(x, z), p = this.camPitch - 0.12, pente = Math.sign(p) * Math.max(0, Math.abs(p) - 0.16) * -1.15, h = Math.cos(pente * Math.abs(avant)); tx = Math.sin(a) * vite * h; tz = Math.cos(a) * vite * h; ty += Math.sin(pente) * vite * avant; cap = a; }
    const k = 1 - Math.exp(-dt * 3); this.vel.x += (tx - this.vel.x) * k; this.vel.y += (ty - this.vel.y) * k; this.vel.z += (tz - this.vel.z) * k; this.facing += wrap(cap - this.facing) * (1 - Math.exp(-dt * (moving ? 9 : 3))); this.go = 0;
    // Sous un toit, en montant : on le traverse, comme dans les films
    if (this.vel.y > 1.5 && this.g.physics.ray(new THREE.Vector3(this.pos.x, this.pos.y + 1.2, this.pos.z), new THREE.Vector3(0, 1, 0), 3.5, G.STATIC) !== null) this.toit = 0.7; if (this.toit > 0) { this.toit -= dt; this.vel.y = Math.max(this.vel.y, 8); }
    this.ctrl.disableSnapToGround(); this.ctrl.computeColliderMovement(this.col, { x: this.vel.x * dt, y: this.vel.y * dt, z: this.vel.z * dt }, undefined, groups(0xffff, this.toit > 0 ? 0 : G.STATIC | G.DOOR)); const m = this.toit > 0 ? { x: this.vel.x * dt, y: this.vel.y * dt, z: this.vel.z * dt } : this.ctrl.computedMovement(), P = this.pos, ax = P.x, az = P.z; P.x += m.x; P.y += m.y; P.z += m.z;
    // En ville, pas au-dessus du vide : on ne pourrait pas y atterrir
    if (!this.g.loin && this.g.physics.groundY(P.x, P.z, 3) === null) { P.x = ax; P.z = az; this.vel.x = this.vel.z = 0; }
    // On reste au-dessus du sol et de l'eau, et dans le monde qui existe
    const la = this.g.la, sol = this.g.loin ? this.g.loin.plancher(P.x, P.z) : 0, bas = W ? Math.max(sol, W.y + 0.15) : sol; if (P.y < bas) { P.y = bas; this.vel.y = Math.max(0, this.vel.y); } if (P.y > bas + 140) { P.y = bas + 140; this.vel.y = Math.min(0, this.vel.y); }
    const b = la ? [la.o.x + la.cadre.x - la.cadre.w / 2, la.o.x + la.cadre.x + la.cadre.w / 2, la.o.z + la.cadre.z - la.cadre.h / 2, la.o.z + la.cadre.z + la.cadre.h / 2] : this.g.loin ? null : [-55, 146, -41, 95]; if (b) { P.x = THREE.MathUtils.clamp(P.x, b[0], b[1]); P.z = THREE.MathUtils.clamp(P.z, b[2], b[3]); }
    this.body.setNextKinematicTranslation({ x: P.x, y: P.y + 0.88, z: P.z }); this.grounded = false; this.air = 0; this.char.play('idle_breathe_01', 0.25); this.g.sound.embruns(Math.min(0.5, this.speed / 80));
  }

  /** Direction où rester tourné quand on ne marche pas (pêche). */ cap: number | null = null; /** Champ de vision imposé (degrés). */ focale: number | null = null; /** Décalage de la caméra vers la droite (m). */ cadre: number | null = null;
  private dos = false; /** Direction de la caméra pour marcher, même en regardant derrière. */ private get cap0() { return this.camYaw + (this.dos ? Math.PI : 0); }
  private rec = 0; private sous = 0;
  /** Nage : on flotte sur les vagues, on avance au crawl, et les bouées marquent la limite. */
  private swim(dt: number, W: { y: number; calme: number; fond: number }) {
    const I = this.g.input, { x, z, k: elan } = I.marche, moving = x !== 0 || z !== 0, fast = moving && I.is('ShiftLeft', 'ShiftRight') && this.g.needs.get('energie') >= 8, top = fast ? 2 : 1.25 * (0.4 + 0.6 * elan), H = this.char.look.height;
    const a = this.cap0 + Math.atan2(x, z), acc = 1 - Math.exp(-dt * 2.4); this.vel.x += ((moving ? Math.sin(a) * top : 0) - this.vel.x) * acc; this.vel.z += ((moving ? Math.cos(a) * top : 0) - this.vel.z) * acc; if (moving) this.facing += wrap(a - this.facing) * (1 - Math.exp(-dt * 4));
    this.go += (Math.min(1, this.speed / 0.75) * (moving ? 1 : 0.4) - this.go) * (1 - Math.exp(-dt * 2.6));
    // La poussée de l'eau : on remonte à la surface comme un bouchon, après un plongeon aussi
    const but = Math.max(W.y - 1.4 * H, W.fond + 0.03); this.vel.y += ((but - this.pos.y) * 16 - this.vel.y * 5) * dt; this.vel.y = THREE.MathUtils.clamp(this.vel.y, -9, 3); this.ctrl.disableSnapToGround();
    this.ctrl.computeColliderMovement(this.col, { x: this.vel.x * dt, y: this.vel.y * dt, z: this.vel.z * dt }, undefined, groups(0xffff, G.STATIC | G.NPC | G.PLAYER_WALL)); const m = this.ctrl.computedMovement(); this.pos.x += m.x; this.pos.y += m.y; this.pos.z += m.z; this.sous = Math.max(0, W.y - 1.4 * H - this.pos.y - 0.12);
    const loin = this.g.la ? -1 : this.g.ile.dehors(this.pos.x, this.pos.z); if (loin > 0 && this.g.ile.dehors(this.pos.x - this.vel.x * 0.2, this.pos.z - this.vel.z * 0.2) < loin) { this.pos.x -= this.vel.x * dt * Math.min(1, loin * 2); this.pos.z -= this.vel.z * dt * Math.min(1, loin * 2); this.vel.x *= 0.9; this.vel.z *= 0.9; this.g.hud.hint('Les bouées marquent la limite de baignade.'); }
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + 0.88, z: this.pos.z }); this.grounded = false; this.air = 0; this.char.play('idle_breathe_01', 0.3); this.crie -= dt * (0.4 + this.speed); if (this.crie < 0 && moving) { this.crie = 1; this.g.sound.splash(); }
  }

  private walk(dt: number, eau = 0) {
    const I = this.g.input, { x, z, k: elan } = I.marche;
    const moving = x !== 0 || z !== 0, tired = !this.g.besoins.peutCourir, porte = this.burden, load = porte < 1 && this.g.needs.get('faim') < 30 ? porte * 0.6 : porte, run = moving && I.is('ShiftLeft', 'ShiftRight') && !tired && load > 0.85, top = (run ? 4.5 : 1.95 * (0.3 + 0.7 * elan)) * load * this.g.besoins.vitesse * (1 - 0.62 * THREE.MathUtils.smoothstep(eau, 0.2, 1.1)); this.go = 0; // on avance moins vite dans l'eau
    if (tired && moving && I.is('ShiftLeft')) this.g.hud.hint('Tu ne peux pas courir : regarde tes barres.');
    const a = this.cap0 + Math.atan2(x, z), tx = moving ? Math.sin(a) * top : 0, tz = moving ? Math.cos(a) * top : 0, acc = 1 - Math.exp(-dt * (this.grounded ? (moving ? 9 : 12) : 2));
    this.vel.x += (tx - this.vel.x) * acc; this.vel.z += (tz - this.vel.z) * acc;
    if (moving) this.facing += wrap(a - this.facing) * (1 - Math.exp(-dt * 11));
    else if (this.held || this.cap !== null) this.facing += wrap((this.cap ?? this.cap0 + Math.PI) - this.facing) * (1 - Math.exp(-dt * 6));
    if (this.grounded && I.hit('Space')) { this.vel.y = 4.1 * Math.sqrt(load); this.grounded = false; this.air = 0.2; }
    this.vel.y -= 11.5 * dt; if (this.douce && this.vel.y < -9) this.vel.y = -9; if (this.vel.y < -20) this.vel.y = -20;
    const x0 = this.pos.x, z0 = this.pos.z, want = { x: this.vel.x * dt, y: this.vel.y * dt, z: this.vel.z * dt }; if (this.vel.y > 0) this.ctrl.disableSnapToGround(); else this.ctrl.enableSnapToGround(0.3);
    this.ctrl.computeColliderMovement(this.col, want, undefined, groups(0xffff, G.STATIC | G.DOOR | (this.traverse ? 0 : G.NPC) | G.PLAYER_WALL | G.ITEM), (c) => { const i = this.g.things.byCollider(c.handle); return !i || (i !== this.held && i.heavy && !(this.force > 1.1 && !i.fixed)); });
    const m = this.ctrl.computedMovement(), was = this.grounded; this.grounded = this.ctrl.computedGrounded() && this.vel.y <= 0.01; if (this.grounded) { this.douce = false; if (!was && this.vel.y < -3) { this.g.sound.step(this.surface(), true); this.shake = 0.03; } this.vel.y = -0.5; this.air = 0; } else this.air += dt;
    this.pos.x += m.x; this.pos.y += m.y; this.pos.z += m.z; this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + 0.88, z: this.pos.z });
    if (this.pos.y < -4) this.warp(this.g.loin ? this.g.loin.arrivee : new THREE.Vector3(6.4, 0.1, 8));
    if (moving && this.grounded && Math.hypot(m.x, m.z) < Math.hypot(want.x, want.z) * 0.6 && !this.climb()) this.slip(dt);
    this.degage(dt, moving, moving ? (this.pos.x - x0) * Math.sin(a) + (this.pos.z - z0) * Math.cos(a) : 0, top);
    const real = Math.hypot(m.x, m.z) / Math.max(dt, 1e-4); if (moving && real < this.speed * 0.5) { const k = Math.max(real, 0.7) / Math.max(this.speed, 0.01); if (k < 1) { this.vel.x *= k; this.vel.z *= k; } } // garde un peu d'élan pour monter les marches
    // Personnage bousculé ?
    this.pushT -= dt; for (let i = 0; i < this.ctrl.numComputedCollisions() && this.pushT < 0; i++) { const c = this.ctrl.computedCollision(i)?.collider; const n = c && this.g.npcs.byCollider(c.handle); if (n) { this.pushT = 2.5; n.bumped(run); } }
    // Animation selon la vitesse réelle
    this.seen += (Math.min(real, this.speed + 0.3) - this.seen) * (1 - Math.exp(-dt * 14)); const v = this.seen;
    if (this.air > 0.12) { this.char.play('run_neutral_01', 0.15); this.char.speed(0.12); }
    else if (v > 2.6) { this.char.play('run_neutral_01', 0.22); this.char.speed(v / this.char.natural / this.char.look.height * 0.92); }
    else if (v > 0.25) { this.char.play('walk_neutral_01', 0.22); this.char.speed(v / this.char.natural / this.char.look.height); }
    else { this.idleT += dt; if (this.idleT > 14 && !this.held) { this.idleT = -8; this.char.play('idle_look_around_01', 0.5, { once: true, done: () => { if (this.free && this.speed < 0.2) this.char.play('idle_breathe_01', 0.4); } }); } else if (!(this.char.playing === 'idle_look_around_01' && this.idleT < 0)) this.char.play('idle_breathe_01', 0.28); }
    if (v > 0.25) this.idleT = 0;
    if (this.grounded && v > 0.5) { this.stepT -= dt * v; if (this.stepT < 0) { this.stepT = v > 2.6 ? 1.25 : 0.72; if (eau < 0.05) this.g.sound.step(this.surface(), v > 2.6); } }
  }

  /** Depuis combien de temps on pousse sans avancer. */ private force = 0; /** On se faufile à travers quelqu'un qui bouche le passage. */ private traverse = false; private bon = new THREE.Vector3(0, -99, 0); private bonT = 0; private fait = new THREE.Vector3(); private faitT = 0;
  /** Jamais bloqué : on se faufile entre les gens, on pousse les meubles déplacés, et en dernier recours on revient là où on passait. */
  private degage(dt: number, moving: boolean, d: number, top: number) {
    const P = this.pos, W = this.g.physics.world, H = groups; if (!moving) { this.force = Math.max(0, this.force - dt * 3); this.fait.copy(P); this.faitT = 0; } else if (d < top * dt * 0.25) this.force += dt; else this.force = Math.max(0, this.force - dt * 2.5);
    // Quelqu'un dans le passage : après un court instant on passe à côté, jusqu'à l'avoir dépassé
    if (this.force > 0.35 && !this.traverse) this.traverse = this.touche(G.NPC, 0.42); else if (this.traverse && this.force < 0.05 && !this.touche(G.NPC, 0.24)) this.traverse = false;
    if (this.grounded && this.force < 0.05 && (this.bonT += dt) > 0.5 && !this.touche(G.STATIC | G.DOOR, 0.19, 0.6)) { this.bonT = 0; this.bon.copy(P); }
    // On pousse dans plusieurs sens sans sortir d'un petit coin : vraiment coincé
    if (!moving) return; if (Math.hypot(P.x - this.fait.x, P.z - this.fait.z) > 0.35) { this.fait.copy(P); this.faitT = 0; this.sens = 0; return; } this.faitT += dt; const a = Math.atan2(this.vel.x, this.vel.z), s = 1 << (Math.floor(((a + Math.PI) / 6.284) * 8) & 7); this.sens |= s; const n = [0, 1, 2, 3, 4, 5, 6, 7].filter((k) => this.sens & (1 << k)).length; if (this.faitT < 1.2 || n < 3 || this.force < 0.2) return;
    const libre = (x: number, y: number, z: number) => !W.intersectionWithShape({ x, y: y + 0.97, z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.6, 0.21), undefined, H(0xffff, G.STATIC | G.DOOR | G.PLAYER_WALL));
    for (let r = 0.3; r <= 1.2; r += 0.15) for (let k = 0; k < 12; k++) { const x = P.x + Math.cos(k * 0.524) * r, z = P.z + Math.sin(k * 0.524) * r, f = this.g.physics.floorAt(x, z, P.y + 0.6); if (!f || Math.abs(f.y - P.y) > 0.35 || !libre(x, f.y, z)) continue; const m = new THREE.Vector3(P.x - x, 0, P.z - z), l = m.length(), mur = this.g.physics.ray(new THREE.Vector3(x, f.y + 1.5, z), m.normalize(), l); if (mur !== null) continue; this.sors(new THREE.Vector3(x, f.y + 0.03, z)); return; }
    if (this.bon.y > -50 && this.bon.distanceTo(P) < 6) this.sors(this.bon.clone());
  }
  private sens = 0;
  private sors(p: THREE.Vector3) { const f = this.facing; this.warp(p, f); this.force = this.faitT = this.sens = 0; this.fait.copy(p); }
  /** Est-ce que je touche quelque chose de cette sorte ? */
  private touche(m: number, r: number, h = 0.62) { return !!this.g.physics.world.intersectionWithShape({ x: this.pos.x, y: this.pos.y + 0.97, z: this.pos.z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(h, r), undefined, groups(0xffff, m), this.col); }

  /** Une marche (jusqu'à 48 cm) juste devant : on monte dessus tout seul, sans sauter. */
  private climb(): boolean {
    const P = this.g.physics, sp = this.speed; if (sp < 0.2) return false; const dx = this.vel.x / sp, dz = this.vel.z / sp;
    for (const d of [0.3, 0.42]) {
      const x = this.pos.x + dx * d, z = this.pos.z + dz * d, fl = P.floorAt(x, z, this.pos.y + 0.9), gy = fl?.y ?? null, h = gy === null ? 0 : gy - this.pos.y; if (h < 0.03 || h > (this.g.things.byCollider(fl!.handle) ? 0.2 : 0.48)) continue; // on monte les marches, pas les meubles
      const free = (px: number, pz: number) => !P.world.intersectionWithShape({ x: px, y: gy! + 0.9, z: pz }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.63, 0.19), undefined, groups(0xffff, G.STATIC | G.DOOR | G.PLAYER_WALL));
      if (!free(this.pos.x, this.pos.z) || !free(x, z)) continue;
      this.pos.x += dx * 0.05; this.pos.z += dz * 0.05; this.pos.y = gy! + 0.02; this.body.setTranslation({ x: this.pos.x, y: this.pos.y + 0.88, z: this.pos.z }, true); this.col.setTranslation({ x: this.pos.x, y: this.pos.y + 0.88, z: this.pos.z }); this.vel.y = 0; return true;
    }
    return false;
  }

  /** On frôle un coin (montant de porte, meuble) : on se décale tout seul au lieu de rester accroché. */
  private slip(dt: number) {
    const P = this.g.physics, sp = this.speed; if (sp < 0.2) return; const dx = this.vel.x / sp, dz = this.vel.z / sp, y = this.pos.y + 0.95;
    const free = (px: number, pz: number) => !P.world.intersectionWithShape({ x: px, y, z: pz }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.6, 0.2), undefined, groups(0xffff, G.STATIC | G.DOOR | G.PLAYER_WALL));
    for (const o of [0.08, 0.16, 0.24, 0.34, 0.44]) for (const s of [this.slid, -this.slid]) {
      const sx = -dz * s, sz = dx * s; if (!free(this.pos.x + sx * o, this.pos.z + sz * o) || !free(this.pos.x + sx * o + dx * 0.3, this.pos.z + sz * o + dz * 0.3)) continue;
      this.slid = s; const k = Math.min(o, dt * 1.7); this.pos.x += sx * k; this.pos.z += sz * k; this.body.setTranslation({ x: this.pos.x, y: this.pos.y + 0.88, z: this.pos.z }, true); this.col.setTranslation({ x: this.pos.x, y: this.pos.y + 0.88, z: this.pos.z }); return;
    }
  }

  surface(): 'wood' | 'tile' | 'grass' | 'street' | 'sable' | 'neige' { const r = this.g.room; if (r) return r.floor; if (this.g.loin) return this.g.loin.surface(this.pos); if (this.pos.y < GROUND - 0.06 || (this.pos.z > 19 && this.pos.z < 32.6)) return 'street'; return Math.abs(this.pos.x - 7.2) < 0.8 && this.pos.z > 10 && this.pos.z < 19 ? 'street' : 'grass'; }

  /** Caméra 3e personne : derrière l'épaule, évite les murs, se rapproche dans les petites pièces. */
  updateCamera(dt: number) {
    if (this.ride) { this.pilote?.camera(dt, this.g.view.camera); this.pivot.set(0, -99, 0); return; }
    const cam = this.g.view.camera, lie = this.state === 'lie', sit = this.state === 'sit', inside = !!this.g.room, h = this.char.look.height;
    const head = new THREE.Vector3(this.pos.x + (lie ? Math.sin(this.lieYaw) * 0.5 : 0), lie ? this.pos.y + 0.45 : this.y + (sit ? 1.18 : 1.52) * h, lie ? this.pos.z + Math.cos(this.lieYaw) * 0.5 : this.pos.z);
    if (this.view) { this.view(dt, cam); this.pivot.set(0, -99, 0); this.char.opacity(this.cache ? 0 : 1); return; }
    if (this.eye) { cam.position.copy(this.eye.from); cam.lookAt(this.eye.to); this.pivot.set(0, -99, 0); this.char.opacity(0); this.ghosts(dt, cam.position); return; }
    if (this.nk > 0.01) head.y += 0.42 * this.nk;
    const jump = this.pivot.distanceTo(head) > 3, k = jump ? 1 : 1 - Math.exp(-dt * 18); this.pivot.lerp(head, k);
    const dir = this.camDir().negate(), right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw)), P = this.g.physics;
    // Seuls les murs arrêtent la caméra. Les meubles, eux, deviennent transparents s'ils gênent (voir ghosts).
    const T = this.g.things, skip = (h: number) => !!T.byCollider(h) || T.doors.some((d) => Math.abs(d.angle) > 0.25 && d.owns(h)), mask = G.STATIC | G.DOOR;
    const side = this.orbit ? 0 : this.cadre ?? (inside ? 0.44 : 0.42), room = Math.max(0, P.sweep(this.pivot, right, side + 0.1, 0.12, mask, skip) - 0.1); this.side += (Math.min(side, room) - this.side) * (jump ? 1 : 1 - Math.exp(-dt * 7));
    const start = this.pivot.clone().addScaledVector(right, Math.min(this.side, room + 0.08));
    const want = (this.orbit ? 2.6 : (inside ? 1.75 : 2.9) * (lie ? 1.1 : 1)) * this.zoom + (this.running ? 0.35 : 0);
    // On regarde aussi un peu à gauche et à droite : la caméra commence à avancer avant d'atteindre l'angle du mur.
    const at = (a: number) => P.sweep(start, dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a), want, 0.12, mask, skip), mid = at(0), free = Math.min(mid, at(0.16) * 1.12, at(-0.16) * 1.12);
    if (jump) this.camDist = mid; else if (free < this.camDist - 0.02) { this.wait = 0.35; this.camDist += (free - this.camDist) * (1 - Math.exp(-dt * 11)); } else if ((this.wait -= dt) < 0) this.camDist += (free - this.camDist) * (1 - Math.exp(-dt * 2.6));
    cam.position.copy(start).addScaledVector(dir, Math.min(this.camDist, mid + 0.1)); cam.position.y += 0.36 * (1 - THREE.MathUtils.smoothstep(this.camDist, 0.45, 1.15)) * (lie ? 0 : 1); /* dos au mur : on regarde par-dessus la tête */ this.shake *= Math.exp(-dt * 9); cam.position.y -= this.shake;
    const bas = this.g.loin ? this.g.loin.plancher(cam.position.x, cam.position.z) : GROUND + 0.12; if (cam.position.y < bas && !inside) cam.position.y = bas; this.borne?.(cam.position);
    cam.rotation.set(-this.camPitch, this.camYaw, 0, 'YXZ');
    const fov = this.running ? 67 : this.focale ?? 62; if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * (1 - Math.exp(-dt * 5)); cam.updateProjectionMatrix(); }
    this.near = this.near ? this.camDist < 0.3 : this.camDist < 0.16; this.char.opacity(this.near || this.cache ? 0 : 1);
    this.ghosts(dt, cam.position);
  }

  /** Meubles entre la caméra et toi : ils s'effacent en douceur au lieu de pousser la caméra. */
  private faded = new Map<Item, { v: number; hold: number; swap: [THREE.Mesh, THREE.Material | THREE.Material[], THREE.Material[]][] }>();
  private ghosts(dt: number, eye: THREE.Vector3) {
    const to = this.pivot.clone().setY(this.pivot.y - 0.25), dir = to.clone().sub(eye), len = dir.length(), ray = new THREE.Ray(eye, dir.normalize()), hit = new THREE.Vector3();
    for (const i of this.g.things.items) {
      if (!i.heavy || i.eaten) continue; const f = this.faded.get(i); if (!f && i.obj.position.distanceToSquared(eye) > 16) continue;
      const b = i.box(), block = i !== this.held && this.free && (b.distanceToPoint(eye) < 0.14 || (!!ray.intersectBox(b.expandByScalar(-0.04), hit) && hit.distanceTo(eye) < len - 0.15 && len > 0.3)); if (!f && !block) continue;
      const g = f ?? { v: 1, hold: 0, swap: [] };
      if (!f) { this.faded.set(i, g); i.obj.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const old = m.material, neu = (Array.isArray(old) ? old : [old]).map((x) => { const c = x.clone(); c.onBeforeCompile = x.onBeforeCompile; c.customProgramCacheKey = x.customProgramCacheKey; c.transparent = true; return c; }); g.swap.push([m, old, neu]); m.material = Array.isArray(old) ? neu : neu[0]; }); }
      if (block) g.hold = 0.3; else g.hold -= dt; i.ghost = g.hold > 0; g.v += ((i.ghost ? 0.12 : 1) - g.v) * (1 - Math.exp(-dt * 10));
      if (!i.ghost && g.v > 0.98) { for (const [m, old, neu] of g.swap) { m.material = old; neu.forEach((n) => n.dispose()); } this.faded.delete(i); continue; }
      for (const [, old, neu] of g.swap) neu.forEach((n, j) => { const o = (Array.isArray(old) ? old[j] : old); n.opacity = g.v * o.opacity; n.depthWrite = g.v > 0.6; if ('envMapIntensity' in o) (n as THREE.MeshStandardMaterial).envMapIntensity = (o as THREE.MeshStandardMaterial).envMapIntensity; });
    }
  }
}
