// Les gens de l'aéroport et de l'avion : agents à leur poste, voyageurs, et la guide qui montre le chemin.
import * as THREE from 'three';
import type { Game } from '../game';
import { G, groups, RAPIER } from '../core/physics';
import { Character, wrap } from './character';
import { Causeur } from '../systems/causeurs';

const V = THREE.Vector3, pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export type Zone = 'rue' | 'hall' | 'surete' | 'police' | 'salle' | 'piste' | 'bagages' | 'bord' | 'halle' | 'route';
/** D'une zone, on voit aussi ses voisines. */
const VOISINES: Record<Zone, Zone[]> = { rue: ['hall'], hall: ['rue', 'surete'], surete: ['hall', 'police'], police: ['surete', 'salle'], salle: ['police', 'piste'], piste: ['salle', 'bagages', 'halle', 'bord'], bagages: ['hall', 'piste'], bord: ['piste'], halle: ['piste', 'route'], route: ['halle'] };
/** Allure : personnage, haut, bas, voix. */
export type Allure = [string, string | null, string | null, number];
const MOTS = ['Tu vas sur l’île, toi aussi ? J’ai trop hâte.', 'J’ai peur en avion. Voilà, c’est dit.', 'J’ai vérifié mon passeport trois fois. Attends, je revérifie.', 'Ma valise faisait 22 kilos 9. J’ai transpiré.', 'Debout à quatre heures du mat’. J’en peux plus.', 'J’ai mis de la crème solaire dans l’avion, au cas où.', 'Tu crois qu’on mange bien, à bord ?', 'Y a pas de réseau ici ou c’est moi ?'];

export class Personne {
  char: Character; pos = new V(0, -80, 0); facing = 0; aim = new V(); hidden = true; mem = { talks: 0 }; p: { name: string }; zone: Zone = 'hall'; etat: 'debout' | 'assis' | 'marche' = 'debout'; anim = 'idle_breathe_01'; /** Au-delà, on ne le dessine plus. */ loin = 34;
  /** Ce qu'on peut faire avec cette personne en ce moment (sinon : lui parler). */ action: { label: string; use: () => void } | null = null; mots: string[]; /** Trajet : fait une fois, ou en boucle. */ chemin: THREE.Vector3[] = []; boucle = false; vite = 1.25; private arrive: (() => void) | null = null; regarde: THREE.Vector3 | null = null; /** Point que ses yeux suivent, quoi qu'il arrive. */ oeil: THREE.Vector3 | null = null; ami: Personne | null = null;
  protected body: RAPIER.RigidBody; protected greet = 0; protected gest = 0; protected wait = 0; private late = 0; private k = 0; /** Hauteur du sol sous ses pieds. */ sol: ((x: number, z: number) => number) | null = null; protected v = 0; /** Une main tendue vers ce point. */ main: THREE.Vector3 | null = null; rare = false;
  /** Comment on l'appelle tant qu'on ne lui a pas parlé. */ inconnu = 'ce passager';
  constructor(protected g: Game, protected i: number, name: string, public allure: Allure, parent: THREE.Object3D, mots?: string[], public agent = false) {
    const [avatar, top, bottom] = allure; this.p = { name }; this.mots = mots ?? MOTS; this.char = new Character(g.assets, { avatar, top, bottom, height: 0.97 + (i % 5) * 0.013 }); parent.add(this.char.root); this.char.root.visible = false; this.char.mats.forEach((m) => g.light.bindInside(m, true)); // éclairés comme en intérieur : visibles la nuit
    this.body = g.physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -80, 0)); g.physics.world.createCollider(RAPIER.ColliderDesc.capsule(0.62, 0.22).setCollisionGroups(groups(G.NPC, 0xffff)), this.body);
    g.things.add({ id: 'npc-vol-' + i, pos: this.aim, reach: agent ? 3.4 : 2.3, sight: false, label: () => (this.hidden || !this.char.root.visible || g.player.state === 'lie' || g.player.state === 'busy' ? null : this.action ? this.action.label : g.player.state === 'sit' && !agent && this.etat !== 'assis' ? null : 'Parler à ' + (agent || this.mem.talks ? this.p.name : this.inconnu)), use: () => (this.action ? this.action.use() : this.parle()) });
    new Causeur(g, { id: 'vol-' + i, nom: () => (agent || this.mem.talks ? this.p.name : name), avatar, pitch: allure[3] * (avatar.startsWith('Female') ? 190 : 128), pos: () => this.pos, aim: this.aim, char: this.char, mots: this.mots,
      visible: () => !this.hidden && this.char.root.visible, libre: () => !this.action, role: () => `${agent ? 'Tu travailles ici.' : 'Tu es là en voyage.'} Tu es ${g.ou}.`,
      salue: (s) => { this.greet = Math.max(this.greet, s); this.wait = Math.max(this.wait, Math.min(s, 4)); }, geste: (s) => (this.gest = s) });
  }
  parle() { this.mem.talks++; this.greet = 5; this.gest = 3; this.g.voix.avec('vol-' + this.i); this.say((this.mem.talks === 1 && !this.agent ? `Salut, moi c’est ${this.p.name}. ` : '') + pick(this.mots)); this.g.needs.add('social', 4); }
  say(t: string) {
    this.greet = Math.max(this.greet, 4); this.g.hud.bubble(this, t); const d = this.pos.distanceTo(this.g.player.pos), femme = this.allure[0].startsWith('Female'), q = { id: 'vol-' + this.i, pitch: this.allure[3] * (femme ? 190 : 128), femme };
    // Les agents se font entendre ; les passagers seulement si c'est toi qui leur parles
    if (this.agent && d < 7) { if (!this.g.voix.annonce(q, t)) this.g.sound.voice(q.pitch, Math.min(9, Math.ceil(t.length / 6))); } else { this.g.voix.parle(q, t, d); if (d < 14) this.g.sound.voice(q.pitch, Math.min(9, Math.ceil(t.length / 6))); }
  }
  /** Installe la personne quelque part. */
  poste(zone: Zone, p: THREE.Vector3, face: number, etat: 'debout' | 'assis' = 'debout') { this.zone = zone; this.pos.copy(p); this.facing = face; this.k = face; this.etat = etat; this.hidden = false; this.chemin = []; this.boucle = false; this.ami = null; this.action = null; this.arrive = null; if (etat === 'assis') this.pos.y -= 0.47; this.corps(); }
  range() { this.hidden = true; this.action = null; this.char.root.visible = false; this.body.setTranslation({ x: 0, y: -80, z: 0 }, true); this.body.setNextKinematicTranslation({ x: 0, y: -80, z: 0 }); }
  va(L: THREE.Vector3[], fini: (() => void) | null = null, boucle = false) { this.chemin = L.map((p) => p.clone()); this.arrive = fini; this.boucle = boucle; this.etat = 'marche'; }
  /** Un promeneur qui te croise s'arrête, puis s'efface : jamais de bouchon. */ private bouche = 0;
  protected corps() { const pl = this.g.player.pos, d = Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z), absent = this.etat === 'assis' || (this.boucle && d < 1.1); this.body.setNextKinematicTranslation({ x: this.pos.x, y: absent ? -80 : this.pos.y + 0.86, z: this.pos.z }); }
  /** Avance vers le prochain point du trajet. */
  protected pas(dt: number) {
    const c = this.chemin[0], pl = this.g.player.pos; this.v = 0; if (!c) { this.etat = 'debout'; const f = this.arrive; this.arrive = null; f?.(); return; } if (this.wait > 0) { this.wait -= dt; return; }
    const dx = c.x - this.pos.x, dz = c.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.18) { const k = this.chemin.shift()!; if (this.boucle) { this.chemin.push(k); if (Math.random() < 0.6) this.wait = 2 + Math.random() * 7; } return; } const h = Math.atan2(dx, dz), e = wrap(h - this.facing); this.facing += e * (1 - Math.exp(-dt * 6)); this.v = Math.min(this.vite, 0.3 + d * 2.2) * (Math.abs(e) > 1 ? 0.2 : 1);
    if (this.boucle) { const px = pl.x - this.pos.x, pz = pl.z - this.pos.z; if (Math.hypot(px, pz) < 0.9 && Math.abs(wrap(Math.atan2(px, pz) - h)) < 1 && (this.bouche += dt) < 1.6) { this.v = 0; return; } if (Math.hypot(px, pz) > 1.6) this.bouche = 0; } const pas = Math.min(d, this.v * dt); this.pos.x += Math.sin(this.facing) * pas; this.pos.z += Math.cos(this.facing) * pas; if (this.sol) this.pos.y += (this.sol(this.pos.x, this.pos.z) - this.pos.y) * (1 - Math.exp(-dt * 14));
  }
  update(dt: number, cam: THREE.Vector3, F: THREE.Frustum, zone: Zone) {
    if (this.hidden) return; const pl = this.g.player.pos, C = this.char, r = C.root, dc = cam.distanceTo(this.pos), d = Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z); this.greet -= dt; this.gest -= dt; if (this.etat === 'marche') this.pas(dt); else this.v = 0;
    const tourne = this.etat === 'debout' || (this.etat === 'marche' && this.v === 0); if (tourne) { const but = (this.greet > 0 || this.action) && d < 7 ? Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z) : this.regarde ? Math.atan2(this.regarde.x - this.pos.x, this.regarde.z - this.pos.z) : this.ami ? Math.atan2(this.ami.pos.x - this.pos.x, this.ami.pos.z - this.pos.z) : this.agent ? this.k : null; if (but !== null) { let e = wrap(but - this.facing); if (this.agent && but !== this.k) e = THREE.MathUtils.clamp(wrap(but - this.k), -0.9, 0.9) + wrap(this.k - this.facing); this.facing += e * (1 - Math.exp(-dt * 4)); } } this.corps();
    // Loin, hors champ ou derrière un mur : on ne dessine rien.
    const vu = F.intersectsSphere(new THREE.Sphere(new V(this.pos.x, this.pos.y + 0.85, this.pos.z), 1.3)), pres = this.zone === zone || VOISINES[zone].includes(this.zone); r.visible = pres && (vu || dc < 7) && dc < this.loin && !(this.rare && this.g.view.quality === 'basse'); this.late += dt; if (!r.visible) return; const every = dc < 14 ? 1 : dc < 24 ? 2 : 3; if ((this.g.frame + this.i) % every) return; const step = this.late; this.late = 0;
    C.lookAt = this.oeil ? this.oeil : d < (this.greet > 0 || this.action ? 8 : 2.6) ? this.g.player.char.headPos() : this.ami ? this.ami.char.headPos() : null; C.reach.r = this.main; this.pose(step); r.position.copy(this.pos); r.rotation.set(0, this.facing, 0, 'XYZ'); this.aim.set(this.pos.x, this.pos.y + (this.etat === 'assis' ? 1.2 : 1.4), this.pos.z); C.update(step);
  }
  protected pose(step: number) {
    const C = this.char; if (this.etat === 'assis') { C.play('sit_chair_idle_neutral_01', 0.3); return; } if (this.gest > 0 && !this.main) C.play('gestic_talk_neutral_01', 0.3); else if (this.v > 0.1) { C.play(this.v > 2.5 ? 'run_neutral_01' : 'walk_neutral_01', 0.25); C.speed(this.v / C.natural / C.look.height); } else { const parle = this.ami && Math.floor(performance.now() / 6000 + this.i * 0.5) % 2 === 0; C.play(this.ami ? (parle ? 'gestic_talk_relaxed_01' : 'idle_breathe_01') : this.anim, 0.5); } void step;
  }
}

/** Salomé montre le chemin : elle marche devant, et s'arrête si tu traînes. Elle parle peu. */
export class Guide extends Personne {
  private file: string[] = []; private t = 0; private fini: (() => void) | null = null; /** En train de parler. */ get parlote() { return this.t > 0 || this.file.length > 0; } private attend = false; muet = false;
  constructor(g: Game, parent: THREE.Object3D) { super(g, 0, 'Salomé', ['Female_Adult_09', '#12405a', '#1b2830', 1.15], parent, ['Prends ton temps.', 'T’inquiète, l’avion t’attend.', 'Par ici.'], true); this.vite = 1.75; this.loin = 60; }
  /** Dit plusieurs phrases à la suite, en sous-titre. « § » au début : c'est le commandant, dans le haut-parleur. */
  dit(L: string[], fini: (() => void) | null = null) { this.file = [...L]; this.fini = fini; this.t = 0; this.suivante(); }
  private suivante() { const s = this.file.shift(); if (!s) { const f = this.fini; this.fini = null; f?.(); return; } this.t = 1.6 + s.length * 0.052; if (s.startsWith('§')) { const t = s.slice(1); this.g.hud.sub('Commandant', t); if (!this.g.voix.annonce({ id: 'commandant', pitch: 112, femme: false }, t)) this.g.sound.voice(112, Math.min(12, Math.ceil(s.length / 7))); return; } this.gest = 2.6; this.greet = 5; this.g.hud.sub('Salomé', s); if (!this.g.voix.annonce({ id: 'salome', pitch: 215, femme: true }, s)) this.g.sound.voice(215, Math.min(10, Math.ceil(s.length / 7))); }
  coupe() { this.file = []; this.t = 0; this.fini = null; }
  /** Marche jusqu'au bout du trajet en t'attendant, puis fait la suite. */
  mene(L: THREE.Vector3[], fini: () => void) { this.va(L, fini); }
  protected pas(dt: number) {
    const pl = this.g.player.pos, d = Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z), n = this.chemin.length; if (n) { const c = this.chemin[n - 1], reste = this.reste(this.pos, true), lui = this.reste(pl, false), devant = lui < reste; this.attend = !devant && (this.attend ? d > 3.6 : d > 6.5); if (this.attend) { this.v = 0; this.greet = 1; return; }
      this.vite = devant ? (d > 3 ? 3.4 : 2.1) : d > 4.5 ? 1.3 : this.g.player.running ? 2.6 : 1.85; if (devant && d > 9 && !this.char.root.visible) { this.pos.copy(c); this.chemin = []; } /* tu as pris de l'avance : elle te rattrape, hors de ta vue */ } super.pas(dt);
  }
  /** Ce qu'il reste à marcher jusqu'au bout du trajet, en suivant le chemin (et pas à vol d'oiseau). */
  private reste(p: THREE.Vector3, moi: boolean) { const L = this.chemin; let s = 0, m = Infinity; for (let i = L.length - 1; i >= 0; i--) { if (i < L.length - 1) s += Math.hypot(L[i + 1].x - L[i].x, L[i + 1].z - L[i].z); if (!moi || i === 0) m = Math.min(m, s + Math.hypot(L[i].x - p.x, L[i].z - p.z)); } return m; }
  /** En marche, on peut passer à travers elle : elle ne bloque jamais le passage. */
  protected corps() { const pl = this.g.player.pos, gene = this.etat !== 'debout' || Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z) < 0.6; this.body.setNextKinematicTranslation({ x: this.pos.x, y: gene ? -80 : this.pos.y + 0.86, z: this.pos.z }); }
  update(dt: number, cam: THREE.Vector3, F: THREE.Frustum, zone: Zone) { if (this.t > 0 && (this.t -= dt) <= 0) this.suivante(); super.update(dt, cam, F, zone); }
}
