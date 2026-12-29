// Les vacanciers : ils bronzent, nagent, se promènent au bord de l'eau et bavardent. Plus simples que les habitants de la ville.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Island } from '../world/island';
import { G, groups, RAPIER } from '../core/physics';
import { auSud, ILE, sol } from '../world/relief';
import { Character, wrap, type Look } from './character';
import { Causeur } from '../systems/causeurs';

/** Place où s'installer : transat ou serviette. */
export type Coin = { type: 'transat' | 'serviette'; id: string; p: THREE.Vector3; face: number; pris: boolean };
type Role = 'transat' | 'serviette' | 'debout' | 'marche' | 'nage' | 'poste' | 'table';
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** Allures d'été : personnage, prénom, haut, bas (short), voix. */
const GENS: [string, string, string | null, string, number][] = [
  // transats, puis serviettes
  ['Female_Adult_17', 'Léa', '#f3e3c2', '#e8e4da', 1.25], ['Male_Adult_16', 'Tom', '#e9eef0', '#2f5d8a', 0.92], ['Female_Adult_01', 'Camille', '#fff1ea', '#6fa7b8', 1.15], ['Male_Adult_09', 'Kenji', '#d9583b', '#2c3a4a', 0.95], ['Female_Adult_03', 'Mei', '#2f8f8a', '#efe9dc', 1.3], ['Male_Adult_08', 'Marc', '#f4f1e8', '#b79f74', 0.85], ['Male_Adult_14', 'Gérard', '#bcd8e2', '#8a7a5a', 0.78], ['Female_Adult_01', 'Clara', '#cfe3b4', '#f0e8d8', 1.2],
  // debout, puis promeneurs
  ['Female_Adult_17', 'Julie', '#9ad0cc', '#f1ece0', 1.18], ['Male_Adult_16', 'Hugo', '#f0c23c', '#30424f', 1], ['Female_Adult_03', 'Yuna', '#f4f0e6', '#4c7f9c', 1.28], ['Male_Adult_09', 'Paul', '#ffffff', '#3f7d6a', 0.9], ['Female_Adult_17', 'Zoé', '#e97f6b', '#efe6d4', 1.3], ['Male_Adult_08', 'Antoine', '#8fb7c9', '#e6dcc4', 0.88],
  // nageurs, maître-nageur, barman
  ['Female_Adult_08', 'Inès', '#f2b84b', '#e9e2d2', 1.2], ['Male_Adult_16', 'Lucas', '#3f8fae', '#e4dcc8', 0.96], ['Female_Adult_13', 'Sophie', '#f6d9d2', '#d9cfb8', 1.1], ['Male_Adult_14', 'Bernard', '#f3efe4', '#5a7488', 0.75], ['Male_Adult_16', 'Théo', '#d8322c', '#efd35a', 1.02], ['Male_Adult_09', 'Samuel', '#f2e2b8', '#7d4a3a', 0.9],
];
const MOTS: Record<Role, string[]> = {
  transat: ['J’bouge plus d’ici. Jamais.', 'Tu me passes la crème ? Trop tard, j’ai déjà brûlé.', 'Mon boss m’a appelé. J’ai fait semblant de pas capter.', 'Trois jours que je lis la même page.', 'Si tu vas à la paillote, prends-moi un truc frais. N’importe quoi.'], serviette: ['Chut… je dors.', 'Aïe aïe aïe, il est bouillant, le sable !', 'Encore cinq minutes et j’y vais. J’ai dit ça y a une heure.', 'J’ai du sable partout. PARTOUT.'],
  debout: ['Wesh, elle est trop bonne, vas-y !', 'Ce soir, paillote ? Ou t’en peux plus d’avoir rien fait ?', 'Tu viens d’arriver, ça se voit : t’as encore tes chaussettes.', 'Mec, la couleur de l’eau… on dirait un fond d’écran.', 'J’ai essayé le jet-ski. J’ai crié pendant dix minutes.'], marche: ['Je fais le tour de la plage. Pour compenser les desserts.', 'J’ai perdu ma tong. Si tu la vois…', 'On m’a dit « c’est une petite île ». Mes mollets sont pas d’accord.'],
  nage: ['Viens, elle est bonne ! Bon, au début elle est froide.', 'Dépasse pas les bouées, y a l’autre là-haut qui siffle !', 'Un poisson m’a touché le pied. On en parle pas.'], poste: ['Bienvenue sur l’île !'], table: ['Le saumon, frère… le saumon.', 'J’ai plus faim depuis l’entrée, mais j’continue.', 'On reprend un dessert ? C’est les vacances.', 'La tarte aux fruits rouges, je l’épouse.'],
};

export class Vacancier {
  char: Character; pos = new THREE.Vector3(); facing = 0; aim = new THREE.Vector3(); hidden = false; mem = { talks: 0 }; p: { name: string }; private body: RAPIER.RigidBody | null = null; private greet = 0; private gest = 0; private wait = 0; private late = 0; private dir = 1; private a = Math.random() * 6.28; private mots: string[];
  /** Groupe de discussion, ligne de marche ou parcours de nage. */
  ami: Vacancier | null = null; ligne = 4; bornes = [-26, 42]; tour: { x: number; z: number; r: number; k: number; /** niveau de l'eau */ y?: number } | null = null; /** Assise d'une chaise. */ assis: THREE.Vector3 | null = null; /** Au-delà, on ne le dessine plus. */ loin = 1e9; seat: Coin | null = null; anim = 'idle_breathe_01'; mene = false; /** Heures de présence sur la plage. */ heures: [number, number] = [8, 20];
  /** Quelque chose à lui donner ? Vrai si c'est fait : il ne parle pas d'autre chose. */ recoit: (() => boolean) | null = null;
  /** Une course à faire (servir à table) : où aller, où regarder. */ cue: { p: THREE.Vector3; face: number; busy: boolean } | null = null; get act() { return this.hidden ? 'parti' : 'work'; }
  constructor(private g: Game, private ile: Island, private i: number, public role: Role, private pitch: number, look: Look, name: string, parent: THREE.Object3D, mots?: string[]) {
    this.p = { name }; this.mots = mots ?? MOTS[role]; this.char = new Character(g.assets, look); parent.add(this.char.root);
    if (role !== 'transat' && role !== 'serviette' && role !== 'table') { this.body = g.physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -80, 0)); g.physics.world.createCollider(RAPIER.ColliderDesc.capsule(0.62, 0.23).setCollisionGroups(groups(G.NPC, 0xffff)), this.body); }
    g.things.add({ id: 'npc-ile-' + i, pos: this.aim, reach: 2.4, sight: false, label: () => (!this.ile.on || this.hidden || g.player.state === 'lie' ? null : role === 'poste' ? (this.p.name.startsWith('le ') ? 'Parler au ' + this.p.name.slice(3) : 'Parler à ' + this.p.name) : 'Parler à ' + (this.mem.talks ? this.p.name : 'ce vacancier')), use: () => { if (!this.recoit?.()) this.talk(); } });
    new Causeur(g, { id: 'ile-' + i, nom: () => this.p.name, avatar: look.avatar, pitch, pos: () => this.pos, aim: this.aim, char: this.char, mots: this.mots,
      visible: () => this.ile.on && !this.hidden && this.char.root.visible, role: () => (role === 'poste' ? 'Tu travailles sur l’île du Lagon, au bord de la mer.' : 'Tu es en vacances sur l’île du Lagon.'),
      salue: (s) => { this.greet = Math.max(this.greet, s); this.wait = Math.max(this.wait, Math.min(s, 4)); }, geste: (s) => (this.gest = s) });
  }
  place(x: number, z: number, face: number, y?: number) { this.pos.set(ILE.x + x, y ?? sol(x, z), ILE.z + z); this.facing = face; }
  private talk() { this.mem.talks++; this.greet = 5; this.gest = 3; this.g.voix.avec('ile-' + this.i); const h = this.g.clock.hour; this.say(this.mem.talks === 1 && this.role !== 'poste' ? `Salut, moi c’est ${this.p.name}. ` + pick(this.mots) : h > 19.5 || h < 6 ? pick(['T’as vu ces étoiles ? En ville, on voit que les lampadaires.', 'On devrait dormir ici, direct sur la plage.', ...this.mots]) : pick(this.mots)); this.g.needs.add('social', 5); }
  /** On sonne à l'accueil. */
  bonjour() { this.greet = 5; this.gest = 2.5; this.say('Bonjour ! Chambre 2, première porte du couloir.'); }
  say(t: string) { this.g.hud.bubble(this, t); const d = this.pos.distanceTo(this.g.player.pos); this.g.voix.parle({ id: 'ile-' + this.i, pitch: this.pitch, femme: this.pitch > 160 }, t, d); if (d < 14) this.g.sound.voice(this.pitch, Math.min(9, Math.ceil(t.length / 6))); }

  update(dt: number, cam: THREE.Vector3, F: THREE.Frustum) {
    const pl = this.g.player.pos, dc = cam.distanceTo(this.pos), d = Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z), C = this.char, r = C.root; this.greet -= dt; this.gest -= dt; let v = 0; const vu = F.intersectsSphere(new THREE.Sphere(new THREE.Vector3(this.pos.x, this.pos.y + 0.8, this.pos.z), 1.5));
    // Le soir ils rentrent, le matin ils reviennent (jamais sous tes yeux)
    const H = this.g.clock.hour, la = H >= this.heures[0] && H < this.heures[1] && (this.g.view.quality !== 'basse' || this.i % 2 === 0 || this.role === 'poste'); /* qualité basse : deux fois moins de monde */ if (la === this.hidden && (!vu || dc > 90 || this.g.mode === 'sleep')) { this.hidden = !la; if (this.seat) this.seat.pris = la; } if (this.hidden) { r.visible = false; this.body?.setNextKinematicTranslation({ x: this.pos.x, y: -80, z: this.pos.z }); return; }
    if (this.role === 'marche') {
      if (this.wait > 0) this.wait -= dt; else {
        const x = this.pos.x - ILE.x, nx = x + this.dir * 1.2, tz = auSud(nx, this.ligne) + ILE.z, h = Math.atan2(this.dir * 1.2, tz - this.pos.z), front = Math.abs(wrap(Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z) - h)); this.facing += wrap(h - this.facing) * (1 - Math.exp(-dt * 4)); v = (1.05 + (this.i % 4) * 0.07) * (Math.abs(wrap(h - this.facing)) > 1 ? 0.25 : 1); if (d < 0.85 && front < 1) v = 0;
        this.pos.x += Math.sin(this.facing) * v * dt; this.pos.z += Math.cos(this.facing) * v * dt; if ((x > this.bornes[1] && this.dir > 0) || (x < this.bornes[0] && this.dir < 0)) { this.dir *= -1; this.wait = 3 + Math.random() * 6; } else if (Math.random() < dt * 0.012) this.wait = 3 + Math.random() * 7;
      } this.pos.y = sol(this.pos.x - ILE.x, this.pos.z - ILE.z);
    } else if (this.role === 'nage' && this.tour) {
      const t = this.tour, x = this.pos.x, z = this.pos.z; if (t.r > 1) { this.a += (dt * 0.85 * t.k) / t.r; this.pos.set(ILE.x + t.x + Math.cos(this.a) * t.r * 1.5, t.y ?? 0, ILE.z + t.z + Math.sin(this.a) * t.r * 0.6); const h = Math.atan2(this.pos.x - x, this.pos.z - z); if (dt > 0) this.facing += wrap(h - this.facing) * (1 - Math.exp(-dt * 3)); v = 0.9; } else { this.pos.set(ILE.x + t.x, t.y ?? 0, ILE.z + t.z); }
    }
    if (this.cue) { const q = this.cue, dx = q.p.x - this.pos.x, dz = q.p.z - this.pos.z, l = Math.hypot(dx, dz); let h = q.face; if (l > 0.06) { h = l > 0.3 ? Math.atan2(dx, dz) : this.facing; v = Math.min(1.35, l * 3 + 0.15); this.pos.x += (dx / l) * Math.min(l, v * dt); this.pos.z += (dz / l) * Math.min(l, v * dt); } this.facing += wrap(h - this.facing) * (1 - Math.exp(-dt * 7)); }
    const near = d < (this.greet > 0 ? 8 : 3.2), still = this.cue ? false : this.role === 'debout' || this.role === 'poste' || (this.role === 'marche' && v === 0) || (this.role === 'nage' && v === 0); if (still && this.greet > 0) this.facing += wrap(Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z) - this.facing) * (1 - Math.exp(-dt * 4)); else if (this.ami) this.facing += wrap(Math.atan2(this.ami.pos.x - this.pos.x, this.ami.pos.z - this.pos.z) - this.facing) * (1 - Math.exp(-dt * 3));
    this.body?.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + (this.role === 'nage' ? -0.55 : 0.86), z: this.pos.z });
    // Hors champ : on ne dessine rien (sauf tout près, pour l'ombre). Loin : gestes moins souvent.
    r.visible = (vu || dc < 14) && dc < this.loin; this.late += dt; const every = !r.visible ? 8 : dc < 28 ? 1 : dc < 60 ? 2 : 4; if ((this.g.frame + this.i) % every) return; const step = this.late; this.late = 0;
    C.lookAt = near ? this.g.player.char.headPos() : this.ami ? this.ami.char.headPos() : null;
    if (this.role === 'transat' && this.seat) { C.play('sit_chair_idle_neutral_01', 0); C.installe(this.seat.p, this.seat.face); this.aim.copy(this.pos).setY(this.pos.y + 0.75); }
    else if (this.role === 'table' && this.assis) { C.play('sit_table_idle_neutral_01', 0.3); r.position.copy(this.pos); r.rotation.set(0, this.facing, 0, 'XYZ'); this.aim.copy(this.assis).setY(this.assis.y + 0.72); }
    else if (this.role === 'serviette' && this.seat) { C.play('idle_breathe_01', 0); C.lookAt = null; C.couche(this.seat.p, this.seat.face); this.aim.copy(this.pos).setY(this.pos.y + 0.3); }
    else if (this.role === 'nage') { const w = this.ile.eau(this.pos.x, this.pos.z)?.y ?? 0; C.play('idle_breathe_01', 0); C.nage = { go: v > 0 ? 1 : 0, t: this.ile.sea.t * (v > 0 ? 1 : 0.8) + this.i * 1.7, k: 1 }; C.flotte(this.pos.x, this.pos.z, w, this.facing, v > 0 ? 1 : 0.06); this.aim.set(this.pos.x, w + 0.15, this.pos.z); }
    else {
      const turn = Math.floor(this.ile.sea.t / 7 + this.i * 0.01) % 2, parle = this.ami && (turn === 0) === this.mene; if (this.gest > 0 && !this.cue) C.play('gestic_talk_neutral_01', 0.3); else if (v > 0.1) { C.play('walk_neutral_01', 0.25); C.speed(v / C.natural / C.look.height); } else C.play(this.ami ? (parle ? (this.i % 2 ? 'gestic_talk_relaxed_01' : 'gestic_talk_neutral_02') : 'idle_breathe_01') : this.role === 'marche' ? 'idle_look_around_01' : this.anim, 0.5);
      if (parle && dc < 11 && Math.random() < step * 0.07) this.say(pick(MOTS.debout)); r.position.copy(this.pos); r.rotation.set(0, this.facing, 0, 'XYZ'); this.aim.set(this.pos.x, this.pos.y + 1.4, this.pos.z);
    }
    C.update(step);
  }
}

export class Vacanciers {
  list: Vacancier[] = [];
  constructor(private g: Game, private ile: Island, private coins: Coin[]) {}
  async load() { const A = this.g.assets, miss = [...new Set([...GENS.map((x) => x[0]), 'Female_Adult_15'])].filter((n) => !A.avatars.has(n)); await Promise.all(miss.map(async (n) => A.avatars.set(n, await A.glb(`models/avatars/${n}.glb`)))); this.peuple(); }
  private peuple() {
    let i = 0; const parent = this.ile.gensParent, add = (role: Role, mots?: string[], profil?: [string, string, string | null, string | null, number]) => { const [avatar, name, top, bottom, pitch] = profil ?? GENS[i % GENS.length]; const v = new Vacancier(this.g, this.ile, i, role, pitch * (avatar.startsWith('Female') ? 190 : 128), { avatar, top, bottom, height: 0.97 + (i % 5) * 0.015, court: !!bottom && bottom !== '#23262b' }, name, parent, mots); v.heures = { transat: [8.5 + (i % 3) * 0.4, 19.6 + (i % 4) * 0.2], serviette: [9.5, 18.8 + (i % 3) * 0.3], debout: [8, 23.5], marche: [6.5 + (i % 3) * 0.5, 21.5], nage: [8.2 + (i % 4) * 0.3, 19.3 + (i % 3) * 0.2], poste: [8, 24], table: [8, 22] }[role] as [number, number]; this.list.push(v); i++; return v; };
    const T = this.coins.filter((c, k) => c.type === 'transat' && k < this.ile.auBassin), S = this.coins.filter((c) => c.type === 'serviette'), assoir = (role: 'transat' | 'serviette', c: Coin) => { const v = add(role); c.pris = true; v.seat = c; v.pos.copy(c.p); v.facing = c.face; };
    for (const k of [1, 4, 8, 13, 16]) if (T[k]) assoir('transat', T[k]); for (const k of [2, 5, 8]) if (S[k]) assoir('serviette', S[k]);
    const duo = (x: number, d: number, a = 0) => { const p = add('debout'), q = add('debout'), z = auSud(x, d); p.place(x + Math.cos(a) * 0.55, z + Math.sin(a) * 0.55, 0); q.place(x - Math.cos(a) * 0.55, z - Math.sin(a) * 0.55, 0); p.ami = q; q.ami = p; p.mene = true; }; duo(13, 3.4, 0.3); duo(-13, 4.2, 1.2);
    for (const [x, l, a, b] of [[-16, 3, -26, 42], [28, 4.8, -24, 40]]) { const v = add('marche'); v.ligne = l; v.bornes = [a, b]; v.place(x, auSud(x, l), 0); }
    for (const [x, d, r, k] of [[-6, -12, 6, 1], [20, -15, 7, -1], [12, -7.5, 0, 1], [13.4, -7.9, 0, 1]]) { const v = add('nage'); v.tour = { x, z: auSud(x, d), r, k }; v.pos.set(ILE.x + x, 0, ILE.z + v.tour.z); v.facing = Math.PI; } const N = this.list.slice(-2); N[0].ami = N[1]; N[1].ami = N[0];
    // Le maître-nageur sur son poste et le barman derrière son comptoir
    const poste = (v: Vacancier, name: string, x: number, y: number, z: number, face: number) => { v.p.name = name; v.pos.set(x, y, z); v.facing = face; };
    const s = this.ile.sauveteur, b = this.ile.bar, P = this.g.physics, dz = 0.7, gy = P.groundY(s.x + 0.6, s.z + dz, s.y + 1.9) ?? s.y; poste(add('poste', ['Jusqu’aux bouées, pas plus loin. Je te vois.', 'Mets de la crème, le soleil tape fort !', 'Un souci dans l’eau ? Lève le bras, j’arrive.']), 'le maître-nageur', s.x + 0.6, gy, s.z + dz, 0);
    poste(add('poste', ['Bienvenue à la paillote ! Installe-toi.', 'Ici, tout est frais du matin.', 'Le soir, y a les guirlandes. Reviens, c’est stylé.']), 'le barman', ILE.x + b.x + 0.6, b.y, ILE.z + b.z + 0.7, 0);
    for (const k of [1, 2, 6]) if (this.coins[this.ile.auBassin + k]) { assoir('transat', this.coins[this.ile.auBassin + k]); this.list[this.list.length - 1].loin = 38; } this.ile.hotel.peuple(add);
  }
  update(dt: number) { const cam = this.g.view.camera, F = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const v of this.list) v.update(dt, cam.position, F); }
}
