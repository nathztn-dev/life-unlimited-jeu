// Les habitants : emploi du temps, déplacements, discussions, mémoire et réactions.
import type { Tenue } from './habits';
import * as THREE from 'three';
import { Character, wrap } from './character';
import { G, groups, RAPIER } from '../core/physics';
import { PEOPLE, type Person } from '../data/people';
import type { Game } from '../game';
import type { Item } from '../world/things';
import { Life } from './life';
import type { Cat } from '../data/paroles';

export type Memory = { /** Ce qu'il porte, après t'avoir donné un habit. */ tenue?: Tenue; relation: number; talks: number; bumped: number; stole: string[]; lastTalk: number };
type Node = { p: THREE.Vector3; links: number[]; /** but de promenade possible */ walk: boolean };
/** Étape d'un trajet. way = ligne exacte à suivre (allée, hall, escalier, intérieur d'un commerce), du dedans vers la rue. */
type Step = THREE.Vector3 & { way?: THREE.Vector3[] };
/** Où les amis se retrouvent pour parler : x, z, qui. */
const MEET: [number, number, string[]][] = [[4.5, 40.2, ['henri', 'monique']], [9.5, 41.5, ['karim', 'jules', 'sofia']], [98.6, 38.6, ['linh', 'omar', 'nora', 'victor']], [89.2, 38.4, ['adam', 'chloe']]];

/** Réseau de chemins piétons (trottoirs, passage piéton, parc) + recherche du plus court chemin. */
export class Paths {
  nodes: Node[] = [];
  add(x: number, z: number, walk = true) { this.nodes.push({ p: new THREE.Vector3(x, 0, z), links: [], walk }); return this.nodes.length - 1; }
  link(a: number, b: number) { this.nodes[a].links.push(b); this.nodes[b].links.push(a); }
  /** Relie des points à la suite. */
  chain(...l: number[]) { l.forEach((n, i) => i && this.link(l[i - 1], n)); return l; }
  near(p: THREE.Vector3) { let b = 0, d = Infinity; this.nodes.forEach((n, i) => { const k = n.p.distanceToSquared(new THREE.Vector3(p.x, 0, p.z)); if (k < d) { d = k; b = i; } }); return b; }
  route(from: THREE.Vector3, to: THREE.Vector3) {
    const s = this.near(from), e = this.near(to), dist = new Map([[s, 0]]), prev = new Map<number, number>(), open = new Set([s]);
    while (open.size) { let c = -1, best = Infinity; for (const o of open) if (dist.get(o)! < best) { best = dist.get(o)!; c = o; } if (c === e) break; open.delete(c); for (const l of this.nodes[c].links) { const d = best + this.nodes[c].p.distanceTo(this.nodes[l].p); if (d < (dist.get(l) ?? Infinity)) { dist.set(l, d); prev.set(l, c); open.add(l); } } }
    const r: THREE.Vector3[] = []; for (let c: number | undefined = e; c !== undefined; c = prev.get(c)) r.unshift(this.nodes[c].p.clone()); r.push(to.clone()); 
    // Évite un demi-tour inutile au départ et avant l'arrivée
    if (r.length > 2 && r[0].distanceTo(r[1]) > new THREE.Vector3(from.x, 0, from.z).distanceTo(r[1])) r.shift();
    if (r.length > 2) { const k = r.length - 3; if (k >= 0 && r[k].distanceTo(r[k + 1]) > r[k].distanceTo(r[k + 2]) && Math.abs(r[k].z - r[k + 2].z) < 0.6) r.splice(k + 1, 1); }
    return r;
  }
}

export class Npc {
  char: Character; pos = new THREE.Vector3(); facing = 0; mem: Memory = { relation: 0, talks: 0, bumped: 0, stole: [], lastTalk: -999 };
  place = ''; hidden = false; path: Step[] = []; act: 'walk' | 'stand' | 'sit' | 'chat' | 'home' | 'work' = 'stand';
  private body: RAPIER.RigidBody; col: RAPIER.Collider; private want: THREE.Vector3 | null = null; private wantFace: number | null = null; pause = 0; anger = 0; life: Life | null = null; private speed: number; private lane: number; private stuck = 0; gestT = 0; private yaw0 = 0; private leaving = 0; greet = 0;
  /** Hauteur des pieds. */ private get y() { return this.pos.y; } private set y(v: number) { this.pos.y = v; }
  aim = new THREE.Vector3(); partner: Npc | null = null;
  /** Ce que tu lui as demandé : te suivre, attendre, t'emmener quelque part. */
  /** Scène en cours (câlin) : quelqu'un d'autre le déplace, à cette vitesse. */ scene: number | null = null;
  order: { t: 'suit' | 'attend' | 'mene' | 'main'; fin: number; fil: THREE.Vector3[] } | null = null;
  commande(t: 'suit' | 'attend' | 'mene' | 'main', x = 0, z = 0) {
    if (this.life?.inside) { this.life.stop(); this.life.inside = false; } this.leaveSeat(); this.cue = this.gest = null; this.rail = this.desk = null; this.path = []; this.act = 'stand'; this.pause = 0; this.anger = 0; this.show();
    if (this.order?.t !== t && this.act === 'stand') this.snapSol();
    const fil = t === 'mene' ? this.paths.route(this.pos, new THREE.Vector3(x, 0, z)).map((v) => v.clone()) : [];
    this.order = { t, fin: this.g.clock.minutes + (t === 'attend' ? 150 : 360), fil };
  }
  /** Main dans la main : à côté de toi (vrai) ou derrière. */ cote = false; private vue = 0;
  libere() { if (!this.order) return; this.order = null; this.place = ''; this.act = 'stand'; this.pause = 1; }
  private snapSol() { const y = this.g.physics.groundY(this.pos.x, this.pos.z, this.y + 1.2); if (y !== null) this.y = y; }
  /** Avance selon la demande en cours. Renvoie sa vitesse. */
  private obeis(dt: number, d: number): number {
    const O = this.order!, g = this.g, p = g.player; if (g.clock.minutes > O.fin || g.loin || this.mem.relation < -25) { this.say(this.g.parole.dit(this, 'tchao')); this.libere(); return 0; }
    if (O.t === 'attend') return 0;
    if (O.t === 'main') { // à ta droite, main dans la main ; derrière toi si ça ne passe pas
      if (p.ride || d > 7 || Math.abs(p.pos.y - this.pos.y) > 1.2) { O.t = 'suit'; O.fil = []; return 0; }
      const s = Math.sin(p.facing), c = Math.cos(p.facing), mur = g.physics.ray(p.pos.clone().setY(p.pos.y + 1), new THREE.Vector3(-c, 0, s), 0.8), cote = mur === null; this.cote = cote; const dx = p.pos.x + (cote ? -c * 0.52 : -s * 0.8) - this.pos.x, dz = p.pos.z + (cote ? s * 0.52 : -c * 0.8) - this.pos.z, l = Math.hypot(dx, dz), pas = Math.min(l, Math.min(l * 9, 5) * dt), v = pas / Math.max(dt, 0.001);
      if (l > 0.02) { this.pos.x += (dx / l) * pas; this.pos.z += (dz / l) * pas; } this.facing += wrap((l > 0.7 ? Math.atan2(dx, dz) : p.facing) - this.facing) * (1 - Math.exp(-dt * 9)); this.vue += (v - this.vue) * (1 - Math.exp(-dt * 10)); return this.vue > 0.2 ? this.vue : 0;
    }
    if (O.t === 'suit') {
      // Il marche dans tes pas : un point tous les 60 cm, pour passer les portes et les escaliers comme toi.
      const fin = O.fil[O.fil.length - 1] ?? this.pos; if (fin.distanceTo(p.pos) > 0.6) O.fil.push(p.pos.clone()); if (O.fil.length > 200) O.fil.shift();
      if (d > 40 || p.ride) { if (p.ride) return 0; this.pos.copy(p.pos); this.pos.x -= Math.sin(p.facing) * 1.5; this.pos.z -= Math.cos(p.facing) * 1.5; this.snapSol(); O.fil = []; return 0; }
      if (d < 1.7) return 0;
    } else if (d > 8) { this.greet = 2; return 0; } // il t'attend
    let c = O.fil[0]; while (c && O.fil.length > 1 && Math.hypot(c.x - this.pos.x, c.z - this.pos.z) < 0.45) { O.fil.shift(); c = O.fil[0]; }
    if (!c) return 0; const dx = c.x - this.pos.x, dz = c.z - this.pos.z, l = Math.hypot(dx, dz);
    if (l < 0.45) { O.fil.shift(); if (O.t === 'mene' && !O.fil.length) { this.say('Voilà, on y est !'); O.fin = g.clock.minutes + 20; O.t = 'attend'; } return 0; }
    const v = Math.min(O.t === 'suit' && d > 4.5 ? 3.3 : this.speed * 1.15, l / Math.max(dt, 0.001)); this.pos.x += (dx / l) * v * dt; this.pos.z += (dz / l) * v * dt; this.facing += wrap(Math.atan2(dx, dz) - this.facing) * (1 - Math.exp(-dt * 8)); return v;
  }
  constructor(private g: Game, public p: Person, private paths: Paths, i: number) {
    this.char = new Character(g.assets, p.look); g.view.scene.add(this.char.root); this.speed = { chaleureux: 1.2, timide: 1.15, bougon: 0.95, energique: 1.45 }[p.mood]; this.lane = ((i * 0.37) % 1) * 1.3 - 0.65;
    this.body = g.physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()); this.col = g.physics.world.createCollider(RAPIER.ColliderDesc.capsule(0.6, 0.24).setCollisionGroups(groups(G.NPC, 0xffff)), this.body);
    g.things.add({ id: 'npc-' + p.id, pos: this.aim, reach: 2.3, label: () => (this.hidden || this.life?.asleep ? null : this.g.jobs.courier.label2(this) ?? 'Parler à ' + (this.mem.talks ? p.name : "l'inconnu·e")), use: () => this.talk() });
  }
  private side = new THREE.Vector3(); private sideT = 0; private detour = 0;
  /** Une voiture arrive : il s'écarte. */
  dodge(x: number, z: number) { if (this.act === 'sit' || this.act === 'work' || this.hidden) return; this.side.set(x, 0, z); this.sideT = 0.45; }
  anger0(dt: number) { this.anger = Math.max(0, this.anger - dt); this.gestT -= dt; this.greet -= dt; const p = this.g.player.pos; this.enchaine(dt, Math.hypot(p.x - this.pos.x, p.z - this.pos.z) + (Math.abs(p.y - this.pos.y) > 1.6 ? 6 : 0)); }
  moveBody(y: number) { this.body.setNextKinematicTranslation({ x: this.pos.x, y: y + 0.86, z: this.pos.z }); }
  /** Vient de franchir sa porte vers la rue. */
  outside(place: string) { this.life!.stop(); this.hidden = false; this.char.root.visible = true; this.leaving = 1.6; this.rail = this.home.way; this.go(place); }
  private leaveSeat() { if (this.seat) this.g.town.places.taken.delete(this.seat); this.seat = null; }
  /** Consigne pendant un cours : où se tenir, où regarder, quel geste faire. */ cue: { p: THREE.Vector3; face: number; busy: boolean } | null = null; gest: string | null = null; private seat: string | null = null;
  slot() { if ((this.p.jumeau && this.g.look.avatar === this.p.look.avatar) || this.g.destins.absente(this.p.id)) return 'travail'; const j = this.g.jobs?.slot(this.p.id); if (j) return j; const o = this.g.school.slot(this.p, this.g.clock.hour); if (o) return o; const h = this.g.clock.hour; let s = this.p.day[0]; for (const d of this.p.day) if (h >= d.from) s = d; return this.p.work === 'ecole' && s.place.startsWith('poste') && this.g.school.repos ? 'balade' : s.place; }
  private get home() { return this.g.homes.of(this.p.home); /* sans logement en ville : undefined, jamais utilisé */ } private post(place: string) { return this.g.town.places.posts[place === 'travail' ? this.p.work ?? '' : place.startsWith('poste:') ? place.slice(6) : '']; }
  /** Ligne exacte qu'il est en train de suivre (chez lui ou à son travail), sinon null. */
  private rail: THREE.Vector3[] | null = null; private desk: THREE.Vector3[] | null = null;

  /** Va vers son activité. teleport = true quand le temps a sauté (sommeil, chargement). */
  go(place: string, teleport = false) {
    if (this.life?.inside) this.life.stop(); this.leaveSeat(); this.cue = this.gest = null; const from = this.place; this.place = place; const h = this.home, W = h?.way, s = this.g.street, spot = (x: number, z: number) => new THREE.Vector3(x, 0, z); let dest: THREE.Vector3; this.wantFace = null; this.partner = null;
    if (place === 'maison') dest = W[0].clone(); else if (place === 'travail' || place.startsWith('poste:')) { const post = this.post(place); this.desk = post ? [...post.way].reverse() : null; if (post) { dest = this.desk![0].clone(); this.wantFace = post.face; } else { dest = this.g.town.works[this.p.life ? 'dehors' : 'car'].clone(); dest.x += this.lane * 0.4; } }
    else if (place === 'jardin') { const n = h.gate.n; dest = h.gate.c.clone().addScaledVector(n, 4.6); dest.x += 2.4 * n.z; }
    else if (place.startsWith('banc')) { const b = s.benches[+place.slice(4)], c = Math.cos(b.face), sn = Math.sin(b.face); dest = b.pos.clone().add(new THREE.Vector3(0.42 * c, 0, -0.42 * sn)); this.wantFace = b.face; }
    else if (place === 'parler') { const [cx, cz, who] = MEET.find((m) => m[2].includes(this.p.id))!, k = (who.indexOf(this.p.id) / who.length) * Math.PI * 2; dest = spot(cx + Math.sin(k) * 0.62, cz + Math.cos(k) * 0.62); this.wantFace = k + Math.PI; }
    else { const n = this.paths.nodes.filter((k) => k.walk && Math.abs(k.p.x - this.pos.x) < 75); dest = pick(n).p.clone(); dest.z += this.lane * 0.6; }
    this.want = dest;
    if (teleport) { this.show(); this.path = []; this.rail = this.desk && this.post(place) ? this.desk : null; this.pos.copy(dest); if (place !== 'maison') this.snapY(); this.jump = true; this.arrive(); this.jump = false; return; }
    this.show(); this.act = 'walk'; const R = this.rail, to = place === 'maison' ? W : this.post(place) ? this.desk : null, way = (l: THREE.Vector3[], r: THREE.Vector3[]) => l.map((v) => { const k = v.clone() as Step; k.way = r; return k; }), end = (r: THREE.Vector3[]) => r[r.length - 1];
    if (R) { // encore dans l'allée, le hall, l'escalier ou le commerce : on suit le chemin prévu
      let i = 0, d = Infinity; R.forEach((v, k) => { const e = Math.hypot(v.x - this.pos.x, v.z - this.pos.z) + Math.abs(v.y - this.pos.y) * 3; if (e < d) { d = e; i = k; } });
      let same = 0; if (to && to !== R && R !== W) while (same < R.length && same < to.length && R[R.length - 1 - same].distanceTo(to[to.length - 1 - same]) < 0.05) same++; // les deux postes partagent l'entrée : on ne ressort pas dans la rue
      if (same) { const a = Math.max(0, R.length - same), k = Math.max(i, a), b = to!.length - (R.length - k); this.path = [...way(R.slice(i, k + 1), R), ...way(to!.slice(0, b).reverse(), to!)]; } else
      this.path = to === R ? way(R.slice(0, i + 1).reverse(), R) : place === 'jardin' && R === W ? [...way([W[1]], W), dest] : [...way(R.slice(i || 1), R), ...this.paths.route(end(R), to ? end(to) : dest), ...(to ? way([...to].reverse(), to) : [])];
    } else if (to) this.path = from === 'jardin' && to === W && !h.o.flat ? way([W[1], W[0]], W) : [...this.paths.route(this.pos, end(to)), ...way([...to].reverse(), to)];
    else this.path = this.paths.route(this.pos, dest);
  }
  private jump = false;
  private show() { this.hidden = false; this.char.root.visible = true; this.col.setEnabled(true); }
  private hide() { this.rail = null; this.hidden = true; this.char.root.visible = false; this.col.setEnabled(false); this.act = 'home'; }

  private arrive() {
    if (this.place === 'maison') { this.rail = null; this.show(); this.life!.enter(this.jump); return; }
    const post = this.post(this.place); if (this.place === 'travail' && !post) return this.hide(); if (post?.sit !== undefined) { this.act = 'sit'; this.facing = post.face; this.pos.copy(this.want!); this.y = this.want!.y + post.sit - 0.47; this.seat = post.seat ?? null; if (this.seat) this.g.town.places.taken.add(this.seat); this.char.play(this.place.includes('eleve') || this.place.includes('labo') ? 'sit_table_idle_neutral_01' : 'sit_chair_idle_neutral_01', 0.4); this.col.setEnabled(false); return; } if (post) { this.act = 'work'; this.char.play('idle_breathe_01', 0.4); return; }
    if (this.wantFace !== null) this.facing = this.wantFace;
    if (this.place.startsWith('banc')) { this.act = 'sit'; this.pos.x = this.want!.x; this.pos.z = this.want!.z; this.y = this.want!.y - 0.47; this.char.play('sit_chair_idle_neutral_01', 0.4); this.col.setEnabled(false); }
    else if (this.place === 'parler') this.act = 'chat';
    else { this.act = 'stand'; this.pause = 3 + Math.random() * 6; }
  }

  feel(n: number) { this.mem.relation = THREE.MathUtils.clamp(this.mem.relation + n, -100, 100); }
  /** L'air qu'il a : selon ce qu'il pense de toi et ce qui se passe. */
  private mine(d: number) { if (this.scene !== null) return; const r = this.mem.relation, C = this.g.couple, V = this.char.visage; V.yeux = 0; V.humeur = C.peine(this.p.id) ? 'triste' : this.anger > 0 || (d < 6 && (r < -25 || this.mem.stole.length)) ? 'fache' : C.est(this.p.id) && d < 9 ? 'sourire' : d < 4 && r > 20 ? 'sourire' : d < 4 && r >= -5 && this.greet > 0 ? 'doux' : this.act === 'chat' ? 'doux' : 'neutre'; }
  say(t: string) { this.char.visage.parle = 0.4 + t.length * 0.05; if (this.life?.inside && !this.g.homes.of(this.p.home).inside(this.g.player.pos) && this.life.doing !== 'ouvre') return; this.g.hud.bubble(this, t); const d = this.pos.distanceTo(this.g.player.pos); if (!this.g.voix.parle({ id: this.p.id, pitch: this.p.pitch, femme: this.g.parole.qui(this).femme }, t, d) && d < 14) this.g.sound.voice(this.p.pitch, Math.min(9, Math.ceil(t.length / 6))); }

  /** Phrases qui restent à dire, et temps avant la suivante. */ private file: string[] = []; private fileT = 0; /** Parle en ce moment à un ami. */ parle = 0;
  get enCours() { return this.file.length > 0; }
  /** Tu lui coupes la parole : le reste ne sera pas dit. */ tais() { this.file = []; }
  private mot(c: Cat, objet = '') { return this.g.parole.dit(this, c, objet); }
  /** Dit plusieurs phrases, l'une après l'autre, tant que tu restes près de lui. */
  dis(L: string[], regarde: number) { const [t, ...r] = L; this.file = r; this.fileT = 1.3 + t.length * 0.05; this.greet = Math.max(regarde, r.length ? this.fileT + 1 : 0); this.say(t); }
  private enchaine(dt: number, d: number) { if (!this.file.length || (this.fileT -= dt) > 0) return; if (this.anger > 0) { this.file = []; return; } if (d > 4.6) { this.file = []; if (d < 9 && Math.random() < 0.5) this.say(this.mot('tchao')); return; } const t = this.file.shift()!; this.say(t); this.fileT = 1.3 + t.length * 0.05; this.greet = this.fileT + 1.2; if (this.act !== 'sit') { this.pause = Math.max(this.pause, this.fileT + 0.8); this.gestT = this.fileT * 0.8; } }
  talk() {
    if (this.g.jobs.give(this)) return;
    const c = this.g.school.reply(this); if (c) { this.say(c); this.greet = 3; return; }
    const i = this.g.mission.indice(this); if (i) { this.dis([i], 7); this.greet = 4; this.pause = 6; return; }
    this.g.voix.avec(this.p.id); const m = this.mem; this.dis(this.g.parole.reponse(this), 5); if (this.act !== 'sit') { this.pause = Math.max(this.pause, 5); this.gestT = 3.5; }
    if (this.g.clock.minutes - m.lastTalk > 45) { m.lastTalk = this.g.clock.minutes; if (!m.stole.length) this.feel(m.relation < -25 ? 2 : 7); this.g.needs.add('social', 14); } m.talks++; m.bumped = Math.max(0, m.bumped - 1);
  }
  bumped(hard: boolean) { this.mem.bumped++; this.feel(hard ? -6 : -2); this.pause = 2.5; this.greet = 4; if (hard) this.anger = 2.5; this.file = []; this.say(this.mot(hard ? 'bousculeFort' : 'bouscule')); }
  /** A vu ou entendu quelque chose d'étrange. */
  startled(i: Item, thrown: boolean) {
    if (this.anger > 0) return; if (this.act !== 'sit') this.pause = Math.max(this.pause, 3); this.greet = 4; this.feel(i.heavy ? -3 : -1);
    this.file = []; this.say(this.mot(i.broken ? 'casse' : i.heavy ? 'lourd' : thrown ? 'lance' : 'bruit', i.kind.label));
  }
  hitBy(i: Item) { this.mem.bumped++; this.feel(i.heavy ? -25 : -9); this.anger = 4; this.pause = 4; this.greet = 5; this.file = []; this.say(this.mot('touche')); }
  /** Témoin d'un vol : il s'en souviendra. */
  witness(i: Item) {
    const mine = i.kind.owner === this.p.id; if (!mine && !this.p.friends.includes(i.kind.owner!)) return false; if (!this.mem.stole.includes(i.id)) { this.mem.stole.push(i.id); this.feel(mine ? -30 : -12); }
    this.anger = 6; this.pause = 7; this.greet = 8; this.file = []; this.say(this.mot(mine ? 'temoinMien' : 'temoinAutre')); return true;
  }
  sees(p: THREE.Vector3, max = 16) {
    if (this.hidden || this.g.cachettes.invisible) return false; const e = this.pos.clone().setY(this.y + 1.5), d = p.clone().sub(e), l = d.length(); if (l > max) return false; d.normalize();
    if (l > 4 && Math.sin(this.facing) * d.x + Math.cos(this.facing) * d.z < 0.1) return false; const t = this.g.physics.ray(e, d, l); return t === null || t > l - 0.4;
  }

  update(dt: number) {
    if (this.life?.inside && !this.order) { this.life.update(dt); return; }
    if (this.leaving > 0 && (this.leaving -= dt) <= 0) { const d = this.home.front; if (d.open && this.pos.distanceTo(this.home.gate.c) > 1.2) d.toggle(); }
    if (!this.order && this.scene === null) { const s = this.slot(); if (s !== this.place && (this.pause <= 0 || (this.act !== 'walk' && this.greet <= 0 && this.anger <= 0))) { this.pause = 0; this.go(s); } }
    if (this.hidden) return;
    const pl = this.g.player.pos, d = Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z) + (Math.abs(pl.y - this.pos.y) > 1.6 ? 6 : 0); this.anger = Math.max(0, this.anger - dt); this.gestT -= dt; this.greet -= dt; this.parle -= dt; this.enchaine(dt, d);
    let v = 0; if (this.pause > 0) this.pause -= dt; this.mine(d);
    if (this.scene !== null) v = this.scene; else if (this.sideT > 0) { // un pas de côté rapide, sauf contre un mur
      this.sideT -= dt; const wall = this.g.physics.ray(this.pos.clone().setY(this.y + 0.7), this.side, 0.5); if (wall === null) { v = 2.4; this.pos.addScaledVector(this.side, v * dt); this.facing += wrap(Math.atan2(this.side.x, this.side.z) - this.facing) * (1 - Math.exp(-dt * 9)); } if (this.sideT <= 0 && this.act === 'chat') this.go(this.place);
    } else if (this.order) v = this.pause > 0 ? 0 : this.obeis(dt, d);
    else if (this.act === 'walk' && this.pause <= 0) {
      const t = this.path[0]; if (!t) this.arrive(); else {
        this.rail = t.way ?? null; const last = this.path.length === 1, lane = last || t.way || this.path[1]?.way ? 0 : this.lane * 0.7, dx = t.x - this.pos.x, dz = t.z + (Math.abs(dx) > 2 ? lane : 0) - this.pos.z, l = Math.hypot(dx, dz);
        if (l < (last ? 0.12 : t.way ? 0.22 : 0.6)) { this.path.shift(); if (!this.path.length) this.arrive(); }
        else {
          const h = Math.atan2(dx, dz); let steer = h;
          for (const o of [...this.g.npcs.list.filter((n) => n !== this && !n.hidden && n.act !== 'sit').map((n) => n.pos), pl]) { // évite les autres piétons
            const ox = o.x - this.pos.x, oz = o.z - this.pos.z, od = Math.hypot(ox, oz); if (od > 1.7 || l < 1.2 || t.way || Math.abs(o.y - this.pos.y) > 1.6) continue; const a = wrap(Math.atan2(ox, oz) - h); if (Math.abs(a) < 0.9) steer += (a > 0 ? -1 : 1) * (1.7 - od) * 0.75;
          }
          if (this.detour >= 0) { const a = this.g.cars.around(this.pos, h, l); if (a !== null) { steer = a; this.detour += dt; if (this.detour > 14) this.detour = -5; } else this.detour = Math.max(0, this.detour - dt * 0.5); } else this.detour = Math.min(0, this.detour + dt); // contourne les voitures garées
          this.facing += wrap(steer - this.facing) * (1 - Math.exp(-dt * (t.way ? 11 : 6))); v = this.speed * (t.way && Math.abs(wrap(h - this.facing)) > 0.7 ? 0.3 : 1) * (last ? Math.min(1, 0.35 + l) : 1);
          if (this.stuck < 0) this.stuck = Math.min(0, this.stuck + dt); else if (d < 0.62 && Math.abs(wrap(Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z) - this.facing)) < 1) { v = 0; this.stuck += dt; if (this.stuck > 2) { this.stuck = -4; this.say(this.mot('passer')); } }
          if (this.g.trafic.attend(this.pos, h)) v = 0; const dir = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)); this.pos.addScaledVector(dir, v * dt);
          if (this.place === 'maison' && t.way === this.home.way && this.pos.distanceTo(this.home.gate.c) < 1.7) { const door = this.home.front; if (!door.open) door.toggle(); if (Math.abs(door.angle) < 1 && this.path.length <= 1) { this.pos.addScaledVector(dir, -v * dt); v = 0; } }
        }
      }
    } else if (this.act === 'work' && this.cue) {
      const q = this.cue, dx = q.p.x - this.pos.x, dz = q.p.z - this.pos.z, l = Math.hypot(dx, dz); if (l > 0.07) { const h = Math.atan2(dx, dz); v = Math.min(this.speed * 0.9, l * 3.5 + 0.12); this.pos.x += (dx / l) * Math.min(l, v * dt); this.pos.z += (dz / l) * Math.min(l, v * dt); if (l > 0.35) this.facing += wrap(h - this.facing) * (1 - Math.exp(-dt * 7)); } else { v = 0; } if (l <= 0.35) this.facing += wrap(q.face - this.facing) * (1 - Math.exp(-dt * 6)); if (l < 0.25) v = 0;
    } else if (this.act === 'stand' && this.pause <= 0) { if (this.place === 'balade') this.go('balade'); else { this.pause = 5 + Math.random() * 6; if (this.char.playing !== 'cell_phone_textmessage') this.yaw0 = Math.random() * 6; } }
    // Hauteur du sol
    if (this.act !== 'sit') { const gy = this.g.physics.groundY(this.pos.x, this.pos.z, this.y + 1.2); if (gy !== null) this.y += (gy - this.y) * (1 - Math.exp(-dt * 12)); }
    // Se tourne vers toi quand il te parle
    const facingYou = this.scene === null && this.order?.t !== 'main' && (this.act !== 'sit' && this.act !== 'walk' && !this.cue && (this.greet > 0 || this.anger > 0) || (this.act === 'walk' && this.pause > 0 && this.greet > 0)); if (facingYou) this.facing += wrap(Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z) - this.facing) * (1 - Math.exp(-dt * 5)); else if ((this.act === 'chat' || (this.act === 'work' && !this.cue)) && this.wantFace !== null) this.facing += wrap(this.wantFace - this.facing) * (1 - Math.exp(-dt * 4));
    const C = this.char, friends = this.act === 'chat' ? this.g.npcs.list.filter((n) => n !== this && n.act === 'chat' && n.pos.distanceTo(this.pos) < 2.5) : [];
    C.lookAt = d < (this.greet > 0 ? 8 : 3.4) ? this.g.player.char.headPos() : friends.length ? friends[Math.floor(this.g.clock.minutes / 7) % friends.length].char.headPos() : null;
    if (this.act !== 'sit') {
      if (this.anger > 0) C.play('gestic_talk_angry_02', 0.3); else if (this.gestT > 0) C.play('gestic_talk_neutral_01', 0.3);
      else if (v > 0.1) { C.play(v > 2.6 ? 'run_neutral_01' : 'walk_neutral_01', 0.25); C.speed(v / C.natural / C.look.height); }
      else if (this.act === 'chat' && friends.length) { const loin = d > 14, turn = loin ? Math.floor(this.g.clock.minutes / 9) % (friends.length + 1) : -1, me = this.parle > 0 ? -1 : [this, ...friends].map((n) => n.p.id).sort().indexOf(this.p.id); C.play(turn === me ? (this.p.id.length % 2 ? 'gestic_talk_relaxed_01' : 'gestic_talk_neutral_02') : 'idle_breathe_01', 0.5); }
      else if (this.gest) C.play(this.gest, 0.4);
      else C.play(this.place === 'jardin' || this.place === 'balade' ? (Math.floor(this.yaw0) % 2 ? 'cell_phone_textmessage' : 'idle_breathe_01') : 'idle_breathe_01', 0.4);
    }
    const r = C.root; r.position.set(this.pos.x, this.y, this.pos.z); r.rotation.set(0, this.facing, 0, 'XYZ'); r.visible = d < 95; this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.y + 0.86, z: this.pos.z }); this.aim.set(this.pos.x, this.y + (this.act === 'sit' ? 1.1 : 1.4), this.pos.z);
    if (d < 45 || (d < 95 && this.g.frame % 4 === 0)) C.update(d < 45 ? dt : dt * 4);
  }
  snapY() { this.y = this.g.physics.groundY(this.pos.x, this.pos.z, 1.2) ?? -0.15; }
}
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export class Npcs {
  list: Npc[] = []; paths = new Paths();
  constructor(private g: Game) {
    const P = this.paths, xs = [-43, -30, -16, -3, 7.2, 22, 38, 52.5, 60.7], row = (z: number, l: number[]) => P.chain(...l.map((x) => P.add(x, z)));
    // Trottoirs de la rue des Tilleuls, puis du centre
    const n = row(20.5, xs), s = row(31, xs), N = row(20.5, [71.2, 80, 94, 108, 116.7]), S = row(31, [71.2, 80, 94, 108, 116.7]), E = [P.add(127.2, 20.5), P.add(127.2, 26), P.add(127.2, 31)]; P.chain(...E); P.link(n[4], s[4]); P.link(n[8], s[8]); P.link(n[8], N[0]); P.link(s[8], S[0]); P.link(N[0], S[0]); P.link(N[4], S[4]); P.link(N[4], E[0]); P.link(S[4], E[2]); P.link(E[1], P.add(131, 26, false));
    P.chain(N[0], P.add(71.2, 2), P.add(71.2, -16.7), P.add(94, -16.7), P.add(116.7, -16.7), P.add(116.7, 2), N[4]); P.chain(S[0], P.add(71.2, 52), P.add(71.2, 71.7), P.add(94, 71.7), P.add(116.7, 71.7), P.add(116.7, 52), S[4]);
    // Parc
    const a = P.add(4.5, 31), a2 = P.add(4.5, 36), a3 = P.add(4.5, 41.5), l = P.add(0.5, 41.6), r = P.add(8.2, 41.6); P.link(a, s[4]); P.link(a, s[3]); P.link(a, a2); P.link(a2, a3); P.link(a3, l); P.link(a3, r);
    // Place du Marché : tour de la fontaine et devantures
    const top = P.add(94, 37), ring = P.chain(top, P.add(86.4, 37.4), P.add(86.4, 51.6), P.add(94, 52), P.add(101.6, 51.6), P.add(101.6, 37.4), top), shop = row(56, [78, 89.5, 99.5, 109.5]); P.link(S[2], top); P.link(ring[2], shop[1]); P.link(ring[4], shop[2]); P.link(ring[2], shop[0]); P.link(ring[4], shop[3]);
    P.chain(ring[1], P.add(80.6, 39.2, false)); P.chain(ring[5], P.add(107.4, 39.2, false));
    for (const h of g.homes.list) if (!h.o.flat) { const w = h.way[h.way.length - 1], g1 = P.add(w.x, w.z, false), side = w.z < 25 ? n : s; let k = 0; while (k < xs.length - 2 && xs[k + 1] < w.x) k++; P.link(g1, side[k]); P.link(g1, side[k + 1]); const o = h.gate.c.clone().addScaledVector(h.gate.n, 2.2); P.link(g1, P.add(o.x, o.z, false)); }
    PEOPLE.forEach((p, i) => { const n = new Npc(g, p, P, i); if (p.life) n.life = new Life(g, n, g.homes.of(p.home), p.life); this.list.push(n); });
  }
  get(id: string) { return this.list.find((n) => n.p.id === id); }
  byCollider(h: number) { return this.list.find((n) => n.col.handle === h) ?? null; }
  isHome(homeId: string) { return this.list.some((n) => n.p.home === homeId && n.place === 'maison' && !!n.life?.inside && !n.life.asleep); }
  sync() { this.list.forEach((n) => n.go(n.slot(), true)); }
  private quietT = 0;
  /** Bruit ou lancer : ceux qui sont près et qui te voient réagissent. */
  noise(at: THREE.Vector3, i: Item, thrown = false) {
    const now = performance.now(); if (now < this.quietT) return; const n = this.list.filter((k) => !k.hidden && k.pos.distanceTo(at) < 9 && k.sees(this.g.player.pos.clone().setY(this.g.player.pos.y + 1.2), 12)).sort((a, b) => a.pos.distanceTo(at) - b.pos.distanceTo(at))[0]; if (!n) return;
    this.quietT = now + 7000; n.startled(i, thrown);
  }
  update(dt: number) {
    this.list.forEach((n) => n.update(dt)); this.g.parole.update(dt);
    for (const i of this.g.things.items) { // un objet lancé touche quelqu'un ?
      if (i.held || i.eaten || i.body.isSleeping()) continue; const v = i.body.linvel(); if (Math.hypot(v.x, v.y, v.z) < 3) continue;
      for (const n of this.list) if (!n.hidden && Math.hypot(n.pos.x - i.aim.x, n.pos.z - i.aim.z) < (i.heavy ? Math.min(1, i.radius + 0.25) : 0.5) && Math.abs(i.aim.y - n.pos.y - 1) < 1.2 && !n.cool) { n.cool = true; setTimeout(() => (n.cool = false), 2000); n.hitBy(i); }
    }
  }
}
export interface Npc { cool?: boolean }
