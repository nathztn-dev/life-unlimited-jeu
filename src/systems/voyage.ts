// Le voyage en avion, étape par étape, avec Salomé : billet, enregistrement, valise, sécurité, passeport, embarquement.
// Tout se passe dans la même scène, loin de la ville et de l'île. Rien n'est construit avant le premier départ.
import * as THREE from 'three';
import type { Game } from '../game';
import { eur, BILLET } from '../data/articles';
import { Guide, Personne, type Allure, type Zone } from '../entities/voyageur';
import type { Aerogare, Place, Trajet } from '../world/aerogare';
import { Aeroport } from '../world/aeroport';
import { Escale } from '../world/escale';
import type { Lamp } from '../render/lighting';
import type { Collider } from '@dimforge/rapier3d-compat';
import { Avion, PLANCHER } from '../world/avion';
import { Valise } from '../world/bagages';
import { AERO, Kit } from '../world/kit';
import { Campagne, toile } from '../world/paysage';
import { Atoll } from '../world/atoll';
import { Vol, type VolData } from './vol';

const PI = Math.PI, V = THREE.Vector3;
export type Cote = 'ville' | 'ile';
/** Étapes, dans l'ordre. */
const ETAPES = ['accueil', 'billet', 'enregistrement', 'valise', 'controle', 'bac', 'portique', 'reprendre', 'passeport', 'douane', 'salle', 'tarmac', 'bord', 'arrivee', 'bagages', 'sortie', 'fin'] as const;
type Etape = (typeof ETAPES)[number];
type Agent = keyof Aerogare['agents'];
export type VoyageData = { on: boolean; cote: Cote; etape: Etape; billet: boolean; fois: number; /** Où en est le vol. */ vol?: VolData };

export class Voyage {
  on = false; private made: Promise<void> | null = null; data: VoyageData = { on: false, cote: 'ville', etape: 'accueil', billet: false, fois: 0 };
  /** Aéroport de la ville et ses alentours ; le reste (avion, gens, valise) ne bouge jamais. */ L1 = new THREE.Group(); /** Aéroport de l'île et son lagon. */ L2 = new THREE.Group(); fixe = new THREE.Group(); vol: Vol; atoll!: Atoll; steward!: Personne; avion!: Avion; t1!: Aeroport; t2!: Escale; private campagne!: Campagne; kit!: Kit;
  guide!: Guide; agents = {} as Record<Agent, Personne>; figurants: Personne[] = []; foule: Personne[] = []; valise!: Valise; /** Où est la valise. */ private bagage: 'main' | 'balance' | 'tapis' | 'soute' = 'main'; private pese = 0; private route: THREE.Vector3[] = []; private bacT = -1; private papier: { o: THREE.Object3D; vers: THREE.Vector3; t: number; T: number } | null = null; private passeport!: THREE.Object3D; private carte!: THREE.Object3D; private incline = 0; private sage = 0; private bip = 0; zone: Zone = 'rue';
  constructor(private g: Game) { this.vol = new Vol(g, this); for (const x of this.groupes) { x.visible = false; g.view.scene.add(x); } g.hud.onPasse = () => void this.vol.saute(); this.arretVille(); }
  get groupes() { return [this.L1, this.L2, this.fixe, this.vol.alt.group]; }
  montre(v: boolean) { this.on = v; for (const x of this.groupes) x.visible = false; this.fixe.visible = v; if (v) this.paysage(this.data.cote).visible = true; }
  /** Le décor autour de l'avion, d'un côté ou de l'autre du voyage. */ paysage(c: Cote) { return c === 'ville' ? this.L1 : this.L2; }
  /** L'aéroport où l'on est. */ get ici(): Aerogare { return this.data.cote === 'ville' ? this.t1 : this.t2; }
  private murs = { ville: [] as Collider[], ile: [] as Collider[] }; private forces = new Map<Lamp, number>();
  /** Un seul aéroport existe à la fois : murs et lampes de l'autre sont coupés. Portes fermées des deux côtés. */
  private cotes() { for (const [c, t] of [['ville', this.t1], ['ile', this.t2]] as const) { const v = this.data.cote === c; for (const m of this.murs[c]) m.setEnabled(v); for (const l of [...t.k.lampes, ...t.m.lampes]) { if (!this.forces.has(l)) this.forces.set(l, l.power); l.power = v ? this.forces.get(l)! : 0; } if (v) { t.portillon.set(false, true); t.barriere.set(false, true); t.ouvrePorte(false); } t.carrousel.marche = false; t.carrousel.prend(); } }

  // ---------- Pour le reste du jeu ----------
  private local(p: THREE.Vector3) { return [p.x - AERO.x, p.z - AERO.z] as const; }
  at(x: number, z: number, y = 0) { return new V(AERO.x + x, y, AERO.z + z); }
  get arrivee() { if (this.vol.enCours) return this.at(8, 0, PLANCHER + 0.05); const [x, z] = this.ici.arret; return this.at(x, z, 0.05); }
  /** Hauteur du sol : tarmac, escalier de l'avion ou cabine. */
  sol(X: number, Z: number) { const x = X - AERO.x, z = Z - AERO.z; if (Math.abs(z) < 1.98 && x > 3.7 && x < 20) return PLANCHER; if (Math.abs(x - 5) < 0.85 && z < 7.6 && z > 0) return z < 3.1 ? PLANCHER : PLANCHER * (1 - (z - 3.1) / 4.8); return 0; }
  plancher(x: number, z: number) { return this.sol(x, z) + 0.12; }
  surface(p: THREE.Vector3): 'tile' | 'street' { return p.y > 2.5 ? 'tile' : 'street'; }
  lieu(p: THREE.Vector3) { if (this.vol.enCours) return 'À bord'; const [x, z] = this.local(p); return p.y > 0.6 && z < 8 ? 'La passerelle de l’avion' : this.ici.lieu(x, z); }
  private zoneDe(p: THREE.Vector3): Zone { if (this.avion.dedans(p)) return 'bord'; const [x, z] = this.local(p); return this.ici.zone(x, z); }

  // ---------- Construction ----------
  prepare() { return (this.made ??= this.build().catch((e) => { this.made = null; throw e; })); }
  private async build() {
    const g = this.g, A = g.assets; await A.load(['shrub_04'], []); this.kit = new Kit(g, this.fixe, { ...AERO, y: 0 }, 'voyage'); this.t1 = new Aeroport(g, () => this.on && this.data.cote === 'ville'); this.campagne = new Campagne(g); this.avion = new Avion(g); this.atoll = new Atoll(g); this.atoll.group.visible = true; this.L2.add(this.atoll.group); this.L1.add(this.t1.groupe, this.campagne.group); this.t1.groupe.visible = true; this.t2 = new Escale(g, () => this.on && this.data.cote === 'ile'); this.L2.add(this.t2.groupe); for (const [c, t] of [['ville', this.t1], ['ile', this.t2]] as const) { g.physics.liste = this.murs[c]; t.build(); } g.physics.liste = null; this.campagne.build(); this.avion.build(this.fixe); await this.atoll.build(); this.vol.build(this.fixe);
    this.objets(); const noms = [...new Set([...AGENTS.map((a) => a[2][0]), ...FOULE.map((a) => a[1][0]), 'Female_Adult_09'])].filter((n) => !A.avatars.has(n)); await Promise.all(noms.map(async (n) => A.avatars.set(n, await A.glb(`models/avatars/${n}.glb`)))); this.gens(); await A.ready(); g.light.bind(); g.physics.step(1 / 60);
  }
  private objets() {
    const g = this.g, A = g.assets, k = this.kit, T = g.things; this.valise = new Valise(k, '#c2452d'); this.fixe.add(this.valise.root); const livre = new THREE.Group(), c = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.126, 0.007), A.plain('#5d1420', 0.6, 0, true)), o = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.126), new THREE.MeshStandardMaterial({ roughness: 0.6, map: toile(180, 252, (q) => { q.fillStyle = '#5d1420'; q.fillRect(0, 0, 180, 252); q.fillStyle = q.strokeStyle = '#d9b65c'; q.textAlign = 'center'; q.font = '600 17px serif'; q.fillText('PASSEPORT', 90, 214); q.lineWidth = 4; q.beginPath(); q.arc(90, 116, 34, 0, 7); q.stroke(); q.beginPath(); q.arc(90, 116, 12, 0, 7); q.fill(); }) })); o.position.z = 0.004; A.insideMats.add(o.material as THREE.MeshStandardMaterial); livre.add(c, o); const carte = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.082), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, map: toile(400, 164, (q) => { q.fillStyle = '#fbfcfc'; q.fillRect(0, 0, 400, 164); q.fillStyle = '#12405a'; q.fillRect(0, 0, 400, 34); q.fillStyle = '#fff'; q.font = '700 20px system-ui, sans-serif'; q.fillText('AIR LAGON', 14, 25); q.fillStyle = '#1d2a31'; q.font = '600 17px system-ui, sans-serif'; q.fillText('Vol AL 204', 14, 64); q.fillText('Porte 1', 150, 64); q.font = '800 40px system-ui, sans-serif'; q.fillText('4A', 14, 118); for (let i = 0; i < 46; i++) if ((i * 7) % 5 < 3) q.fillRect(270 + i * 2.6, 50, 1.7, 96); }) })); A.insideMats.add(carte.material as THREE.MeshStandardMaterial); this.passeport = livre; this.carte = carte; for (const x of [livre, carte]) { x.visible = false; this.fixe.add(x); }
    const pos = (id: string, reach: number, p: () => THREE.Vector3, label: () => string | null, use: () => void) => { const t = { id, pos: new V(0, -80, 0), reach, sight: false, label: () => (this.on && g.player.free ? label() : null), use }; T.add(t); this.suivis.push(() => t.pos.copy(p())); }; const E = () => this.data.etape;
    pos('vol-valise', 2.2, () => { const [x, y, z] = this.ici.balance; return this.at(x, z, y + 0.25); }, () => (E() === 'valise' && this.bagage === 'main' ? 'Poser ta valise sur la balance' : null), () => this.pose());
    pos('vol-bac', 2, () => this.ici.bac.root.position.clone().setY(this.ici.bac.root.position.y + 0.08), () => (this.bacT >= 0 ? null : E() === 'bac' ? 'Vider tes poches dans le bac' : null), () => { this.ici.bac.plein.visible = true; g.sound.pick(); this.bacT = 0; this.passe('portique'); });
    pos('vol-reprendre', 2, () => { const [, [x, z]] = this.ici.tapisBac; return this.at(x, z, 0.95); }, () => (E() === 'reprendre' && this.bacT >= 1 ? 'Reprendre tes affaires' : null), () => { this.ici.bac.plein.visible = false; g.sound.pick(); this.passe('passeport'); });
    pos('vol-bagage', 2.4, () => (this.data.cote ? this.ici.carrousel.ou : this.at(0, 0, -80)), () => (E() === 'bagages' ? 'Attraper ta valise' : null), () => this.attrape());
    pos('vol-navette', 3.3, () => this.at(this.ici.bus[0] - 1.36, this.ici.bus[1] - 1.2, 1.35), () => (this.data.cote === 'ville' ? 'Rentrer en ville en navette' : 'Prendre le bateau pour la plage'), () => this.rentre());
  }
  private suivis: (() => void)[] = [];
  private attrape() { const g = this.g, v = this.ici.carrousel.prend(); if (!v) return; const d = v.root.position.clone().sub(g.player.pos); g.player.facing = Math.atan2(d.x, d.z); g.player.char.reach.r = v.root.position.clone(); g.sound.pick(); g.player.timed('idle_breathe_01', 0.7, () => { g.player.char.reach.r = null; v.poignee(true); this.bagage = 'main'; g.sound.thud(2); this.passe('sortie'); }); }
  /** Arrêt de la navette, dans ta rue. */
  private arretVille() {
    const g = this.g, k = new Kit(g, g.view.scene, { x: 11.9, y: -0.15, z: 21.55 }, 'arret'); k.dans(() => { const A = g.assets, m = A.plain('#2c3a42', 0.4, 0.6); k.box(m, 0, 1.3, 0, 0.07, 2.6, 0.07, { solid: true }); k.box(m, 0, 0.03, 0, 0.34, 0.06, 0.34); for (const r of [0, PI]) { k.texte('Navette', 0, 2.42, r ? -0.046 : 0.046, 0.74, 0.24, r, '#1fa7b4', '#ffffff', false); k.dessin(0, 1.98, r ? -0.046 : 0.046, 0.62, 0.56, r, (q, W, H) => { q.fillStyle = '#f7f9fa'; q.fillRect(0, 0, W, H); q.fillStyle = '#12405a'; q.textAlign = 'center'; q.font = `700 ${H * 0.17}px system-ui, sans-serif`; q.fillText('Aéroport', W / 2, H * 0.26); q.save(); q.translate(W / 2, H * 0.58); q.rotate(0.5); q.beginPath(); q.moveTo(0, -H * 0.2); q.lineTo(H * 0.035, -H * 0.08); q.lineTo(H * 0.22, H * 0.06); q.lineTo(H * 0.22, H * 0.1); q.lineTo(H * 0.035, H * 0.05); q.lineTo(H * 0.025, H * 0.15); q.lineTo(H * 0.08, H * 0.2); q.lineTo(-H * 0.08, H * 0.2); q.lineTo(-H * 0.025, H * 0.15); q.lineTo(-H * 0.035, H * 0.05); q.lineTo(-H * 0.22, H * 0.1); q.lineTo(-H * 0.22, H * 0.06); q.lineTo(-H * 0.035, -H * 0.08); q.fill(); q.restore(); q.font = `500 ${H * 0.1}px system-ui, sans-serif`; q.fillText('Départ quand tu veux', W / 2, H * 0.93); }, { px: 256 }); } k.box(m, 0, 2.2, 0, 0.8, 1.06, 0.08); });
    g.things.add({ id: 'navette-ville', pos: new V(11.9, 1.5, 21.55), reach: 2.2, sight: false, label: () => (!g.loin && g.player.free && !g.player.held ? 'Prendre la navette pour l’aéroport' : null), use: () => this.part('ville') });
  }
  private gens() { let i = 1; const add = (nom: string, a: Allure, mots?: string[], agent = false) => new Personne(this.g, i++, nom, a, this.fixe, mots, agent); this.guide = new Guide(this.g, this.fixe); this.guide.sol = (x, z) => this.sol(x, z); for (const [id, nom, a, mots] of AGENTS) { const p = add(nom, a, mots, true); if (id in this.t1.agents) this.agents[id as Agent] = p; else if (id === 'steward') this.steward = p; else this.figurants.push(p); } for (const [nom, a] of FOULE) { const p = add(nom, a); p.rare = this.foule.length % 2 === 1; this.foule.push(p); } }

  // ---------- Aller et venir ----------
  /** Monte dans la navette : aéroport de la ville ou de l'île. */
  async part(cote: Cote) { const g = this.g; if (g.jobs.on || g.focus) { g.hud.toast('Termine ce que tu fais avant de partir.'); return; } await g.passe(cote === 'ville' ? 'En route pour l’aéroport…' : 'Traversée du lagon…', async () => { await this.prepare(); g.player.stand(); g.robe(false); this.data = { ...this.data, on: true, cote, etape: 'accueil', billet: this.data.billet || cote === 'ile', vol: undefined }; g.decor('aero'); this.installe(); }); }
  /** Quitte l'aéroport par la navette. */
  async rentre() { const g = this.g, ville = this.data.cote === 'ville'; await g.passe(ville ? 'Retour en ville…' : 'Traversée du lagon…', async () => { if (!ville) await g.ile.prepare(); this.ferme(); g.chez(ville ? 'ville' : 'ile'); if (!ville) { g.player.warp(g.ile.debarque, PI); g.player.camYaw = 0; } }, ville ? '' : 'Pour rentrer, reviens au bout du ponton quand tu veux.'); }
  /** Fin du voyage : tout se range. */
  ferme() { const g = this.g; this.guide.coupe(); this.vol.range(); g.hud.sub(null); g.player.gestures = null; g.player.char.reach.r = g.player.char.reach.l = null; this.data.on = false; this.data.etape = 'accueil'; g.clock.speed = 1; for (const t of [this.t1, this.t2]) { t.carrousel.marche = false; t.carrousel.prend(); } }
  /** Place tout pour l'étape en cours (arrivée ou partie rechargée). */
  installe(pos = true) {
    this.cotes(); const g = this.g, p = g.player, A = this.ici, E = this.data.etape, n = ETAPES.indexOf(E), retour = n > ETAPES.indexOf('bord'), apres = (e: Etape) => n > ETAPES.indexOf(e); g.clock.speed = 0.25; if (pos) { const [x, z, f] = A.arret; p.warp(this.at(x, z, 0.03), f); p.camYaw = f + PI; p.camPitch = 0.08; p.zoom = 1; } p.char.play('idle_breathe_01', 0); p.gestures = (dt) => this.mains(dt);
    this.bagage = apres('valise') && !apres('bagages') ? 'soute' : 'main'; this.valise.root.visible = this.bagage === 'main'; this.valise.etiquette(false); this.valise.poignee(true); this.incline = 0; this.bacT = E === 'reprendre' || E === 'portique' ? 1 : -1; A.bac.plein.visible = this.bacT > 0; this.poseBac(); A.portillon.set(apres('controle') && !retour, true); A.barriere?.set(apres('passeport') && !retour, true); A.ouvrePorte(apres('salle') && !retour); if (E === 'arrivee' || E === 'bagages') A.carrousel.livre(this.valise); this.avion.porte.set(true, true); this.avion.seuil.setEnabled(false); this.avion.escale(true); A.affiche = ''; A.poids.redraw(); this.led('vert'); this.steward.poste('bord', this.at(4.45, -0.72, PLANCHER), 0);
    for (const id of Object.keys(this.agents) as Agent[]) { const [x, z, f] = A.agents[id]; this.agents[id].poste(A.zone(x, z), this.at(x, z), f); } this.agents.douane.anim = 'idle_look_around_01'; this.peuple(); const R = A.routes[E]?.length ? A.routes[E] : A.routes.bac, [gx, gz] = E === 'accueil' ? A.routes.accueil[0] : R[R.length - 1]; this.guide.poste(A.zone(gx, gz), this.at(gx, gz, this.sol(AERO.x + gx, AERO.z + gz)), 0); if (E === 'bord') { const v = this.data.vol; this.data.vol = undefined; if (v && v.t >= 0) this.vol.reprend(v); else { this.vol.prepare(); if (!pos) this.guide.poste('bord', this.at(5, 1.1, PLANCHER), 0); } } else this.vol.prepare(retour ? { t: Vol.FIN } : undefined); this.data.vol = this.vol.data; if (E !== 'bord') this.lance(E, true);
  }
  /** Passagers installés dans l'avion. */ private assis = new Set<string>();
  occupe(r: number, c: number) { return this.assis.has(r + '-' + c) || (r === 3 && c === 3); }
  private cabine() { this.assis.clear(); PASSAGERS.forEach(([r, c], i) => { const q = this.foule[this.foule.length - 1 - i]; q.poste('bord', this.avion.place(r, c), -PI / 2, 'assis'); this.assis.add(r + '-' + c); }); }
  private peuple() {
    const n = ETAPES.indexOf(this.data.etape), A = this.ici, F = this.foule; let i = 0; this.assis.clear(); for (const q of F) q.range(); this.descendus = true; const S = A.sieges, prend = [1, 6, 9, 17, 20, 24, 27, 34]; for (const k of prend) if (S[k] && F[i]) { const s = S[k]; F[i++].poste(A.zone(s.p.x - AERO.x, s.p.z - AERO.z), s.p, s.face, 'assis'); } for (const L of A.promenades) if (F[i]) { const q = F[i++], P = L.map(([x, z]) => this.at(x, z)); q.poste(A.zone(...L[0]), P[0], 0); q.vite = 1.05 + (i % 3) * 0.12; q.va([...P.slice(1), P[0]], null, true); } let av: Personne | null = null; for (const [x, z, f] of n > ETAPES.indexOf('bord') ? A.attente : A.files) if (F[i]) { const q = F[i++]; q.poste(A.zone(x, z), this.at(x, z), f); q.regarde = this.at(x + Math.sin(f) * 3, z + Math.cos(f) * 3); av = q; } void av;
    const [ray, cafe, info] = this.figurants; if (n >= ETAPES.indexOf('tarmac') && n <= ETAPES.indexOf('bord')) this.cabine(); if (this.data.cote === 'ville') { ray.poste('surete', this.at(9.5, 33.7), PI / 2); cafe.poste('hall', this.at(36.1, 47.6), -PI / 2); info.poste('hall', this.at(20.4, 41.2), 0); } else { ray.poste('halle', this.at(-42.3, 21), PI / 2); cafe.poste('halle', this.at(-33.8, 25.85), PI); info.range(); }
  }

  // ---------- Déroulé ----------
  private passe(e: Etape) { this.g.needs.add('plaisir', 1); this.lance(e); this.g.save(); }
  trajet(L: Trajet) { return L.map(([x, z]) => this.at(x, z, this.sol(AERO.x + x, AERO.z + z))); }
  private lance(e: Etape, sur = false) {
    const A = this.ici, G = this.guide, ag = this.agents; this.data.etape = e; this.sage = 0; for (const a of Object.values(ag)) a.action = null; G.coupe(); this.g.hud.sub(null);
    const parle = () => { const t = this.data.cote === 'ile' ? this.texteIle(e) : this.texte(e); if (t.length) G.dit(t, e === 'accueil' ? () => this.lance(this.data.billet ? 'enregistrement' : 'billet') : e === 'douane' ? () => this.lance('salle') : e === 'sortie' ? () => this.passe('fin') : null); }, R: Trajet = [...(e === 'arrivee' && this.guide.pos.y > 2.6 ? ([[5.2, 0], [5, 1.1], [5, 3]] as Trajet) : []), ...(A.routes[e] ?? [])]; if (sur || !R.length) parle(); else { if (e === 'douane') { /* elle explique en marchant */ } G.zone = this.zone; G.mene(this.trajet(R), parle); }
    if (e === 'billet') ag.billets.action = { label: `Acheter le billet (${eur(BILLET)})`, use: () => this.achete() };
    if (e === 'enregistrement') ag.guichet.action = { label: 'Donner ton passeport', use: () => this.tend('passeport', ag.guichet, () => { ag.guichet.say('Merci ! Tout est en ordre. Pose ta valise sur la balance, juste à côté.'); this.passe('valise'); }) };
    if (e === 'controle') ag.entree.action = { label: 'Montrer ta carte d’embarquement', use: () => this.tend('carte', ag.entree, () => { ag.entree.say('C’est bon, tu peux passer.'); this.g.sound.beep(); A.portillon.set(true); this.passe('bac'); }) };
    if (e === 'arrivee') ag.arrivees.action = { label: 'Donner ton passeport', use: () => this.tend('passeport', ag.arrivees, () => { this.g.sound.thud(3); ag.arrivees.say(this.data.cote === 'ile' ? 'Bienvenue sur l’île !' : 'Merci, bon retour !'); this.passe('bagages'); }) };
    if (e === 'passeport') ag.police.action = { label: 'Donner ton passeport', use: () => this.tend('passeport', ag.police, () => { this.g.sound.thud(3); ag.police.say('Merci. Bon voyage !'); A.barriere?.set(true); this.passe('douane'); }) };
    if (e === 'salle' || e === 'douane') ag.porte.action = { label: 'Montrer ta carte et ton passeport', use: () => this.tend('carte', ag.porte, () => { this.g.sound.beep(); ag.porte.say('Place 4A, côté hublot. Bon vol !'); A.ouvrePorte(true); this.cabine(); this.passe('tarmac'); }) };
  }
  /** Sur l'île : au retour, on connaît déjà les étapes. */
  private texteIle(e: Etape): string[] {
    switch (e) {
      case 'accueil': return ['Déjà prêt à rentrer ? Ton billet retour est valable. On refait les mêmes étapes, tu vas voir, tu les connais.'];
      case 'enregistrement': return ['On commence pareil : l’enregistrement, avec ton passeport.'];
      case 'valise': return ['Ta valise sur la balance. Au retour, elle est souvent plus lourde : les souvenirs !'];
      case 'controle': return ['Et maintenant, la sécurité. Montre ta carte d’embarquement.'];
      case 'bac': return ['Tes poches dans le bac, comme à l’aller. Le sable et les coquillages restent sur l’île : souvent, c’est interdit de les emporter.'];
      case 'portique': return ['Passe sous le portique, tranquillement.'];
      case 'reprendre': return ['Impeccable. Reprends tes affaires au bout du tapis.'];
      case 'passeport': return ['On quitte l’île : la police regarde ton passeport.'];
      case 'douane': return ['Rien à déclarer, on continue !'];
      case 'salle': return ['Porte 1, place 4A. Quand tu es prêt, montre ta carte à l’agent.'];
      case 'arrivee': return ['D’abord la police : elle vérifie ton passeport, parce que tu entres dans un autre pays.', 'Donne-le à l’agent. Dans certains pays, il faut aussi un visa : on se renseigne avant de partir.'];
      case 'bagages': return ['Voilà les bagages. L’écran dit sur quel tapis arrive ton vol.', 'Ta valise est la rouge, avec une étiquette. Beaucoup se ressemblent, alors on vérifie. Quand elle passe devant toi, attrape-la !'];
      case 'sortie': return ['Dernière étape, la douane. Passage vert : rien à déclarer. Passage rouge : tu as quelque chose à montrer.', 'Toi, c’est vert !'];
      case 'fin': return ['Et voilà, tu sais prendre l’avion ! Le bateau t’emmène à la plage et à l’hôtel. Profite bien.', 'Tu restes autant que tu veux. Pour rentrer, reviens au bout du ponton : je serai là.'];
      default: return [];
    }
  }
  private texte(e: Etape): string[] {
    const d = this.data, connu = d.fois > 0; switch (e) {
      case 'accueil': return connu ? ['Te revoilà ! On refait les étapes ensemble ?'] : ['Bonjour ! Moi, c’est Salomé, de la compagnie Air Lagon. Je t’accompagne du début à la fin.', 'Dans la vraie vie, on arrive deux heures avant le départ, pour tout faire sans courir. Ici, l’avion t’attend. Suis-moi !'];
      case 'billet': return [`D’abord, le billet. Souvent on l’achète sur Internet, mais il y a aussi ce comptoir. L’aller-retour pour l’île coûte ${eur(BILLET)}.`, ...(this.g.money < BILLET ? [`Il te manque ${eur(BILLET - this.g.money)}. Pas grave : travaille un peu en ville et reviens, la navette est juste dehors.`] : ['Parle à l’agent pour le prendre.'])];
      case 'enregistrement': return ['Voilà l’enregistrement. On montre son passeport, et on reçoit sa place dans l’avion.', ...(connu ? [] : ['Le nom sur le billet doit être exactement le même que sur le passeport.'])];
      case 'valise': return ['La grosse valise voyage dans la soute, sous nos pieds. On la pèse : souvent, c’est 23 kilos maximum.'];
      case 'controle': return ['L’étiquette collée sur ta valise l’emmène au bon avion. Garde le petit reçu : il sert si elle se perd.', 'Maintenant, la sécurité. Montre ta carte d’embarquement : seuls les passagers vont plus loin.'];
      case 'bac': return ['Vide tes poches dans le bac : téléphone, clés, pièces… tout ce qui est en métal ou électronique.', ...(connu ? [] : ['Pour les liquides, c’est 100 millilitres maximum par flacon. Une bouteille d’eau pleine, on la laisse ici.'])];
      case 'portique': return ['Pendant que tes affaires passent aux rayons X, avance sous le portique, tranquillement.'];
      case 'reprendre': return ['Parfait ! Si ça sonne, ce n’est pas grave : un agent vérifie, et voilà. Reprends tes affaires au bout du tapis.'];
      case 'passeport': return ['Ici, la police aux frontières vérifie ton passeport, parce qu’on change de pays.', 'Donne-le à l’agent, dans la cabine. On enlève casquette et lunettes de soleil.'];
      case 'douane': return ['La douane, c’est autre chose : elle s’occupe de ce que tu transportes.', 'Les grosses sommes d’argent et certains objets, il faut les déclarer. Toi, tu n’as rien à déclarer : on passe !'];
      case 'salle': return ['Voici la salle d’embarquement, et notre avion ! Ta carte dit : porte 1, place 4A.', 'Promène-toi si tu veux. Quand tu es prêt, montre ta carte à l’agent de la porte.'];
      case 'arrivee': return ['Nous revoilà ! La police vérifie ton passeport, même quand on rentre chez soi.'];
      case 'bagages': return ['Ta valise arrive sur le tapis 1. La rouge, avec l’étiquette : attrape-la quand elle passe.', ...(d.fois > 2 ? [] : ['Si une valise n’arrive pas, on montre le petit reçu au comptoir : on la retrouve presque toujours.'])];
      case 'sortie': return ['La douane, passage vert. Rien à déclarer, on sort !'];
      case 'fin': return ['Voyage terminé, bravo ! La navette pour la ville est juste dehors. À bientôt !'];
      case 'tarmac': return [];
      default: return [];
    }
  }
  private achete() { const g = this.g, a = this.agents.billets; if (g.money < BILLET) { a.say(`Il te manque ${eur(BILLET - g.money)}. Le billet t’attend, reviens quand tu veux !`); return; } this.tend('passeport', a, () => { g.shops.pay(BILLET, 'Air Lagon, aller-retour'); this.data.billet = true; a.say('Voilà ton billet, aller et retour. Le retour est ouvert : tu rentres quand tu veux.'); this.passe('enregistrement'); }); }
  /** Pose la valise : pesée, étiquette, puis départ sur le tapis. */
  private pose() { const [x, y, z] = this.ici.balance, v = this.valise; this.bagage = 'balance'; this.pese = 0; v.poignee(false); v.root.position.copy(this.at(x, z, y)); v.root.rotation.set(0, PI / 2, 0); this.g.sound.thud(3); this.route = this.ici.soute.map(([a, b]) => this.at(a, b, y)); }
  /** Tend un papier à un agent, qui le regarde et le rend. */
  private tend(quoi: 'passeport' | 'carte', a: Personne, fini: () => void) { const p = this.g.player, o = quoi === 'carte' ? this.carte : this.passeport, d = a.pos.clone().sub(p.pos).setY(0), l = d.length(); p.facing = Math.atan2(d.x, d.z); a.action = null; this.papier = { o, vers: p.pos.clone().addScaledVector(d.normalize(), Math.min(0.62, l * 0.5)).setY(p.pos.y + 1.16), t: 0, T: 1.7 }; o.visible = true; p.timed('idle_breathe_01', 1.7, () => { o.visible = false; a.main = null; this.papier = null; fini(); }); this.aide = a; }
  private aide: Personne | null = null;
  private led(c: 'vert' | 'rouge') { this.ici.led.emissive.set(c === 'vert' ? '#2dff7a' : '#ff2a1a'); this.ici.led.emissiveIntensity = c === 'vert' ? 0.6 : 2.4; }
  private poseBac() { const A = this.ici, [[x0, z0], [x1, z1]] = A.tapisBac, k = Math.max(0, this.bacT); A.bac.root.position.copy(this.at(x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, 0.83)); }

  // ---------- Mains : valise à roulettes et papiers ----------
  private mains(dt: number) {
    this.vol.mains(dt);
    const p = this.g.player, C = p.char, H = C.look.height, f = new V(Math.sin(p.facing), 0, Math.cos(p.facing)), r = new V(-f.z, 0, f.x), P = this.papier; if (P) { P.t += dt; const k = Math.min(1, P.t / 0.45) * Math.min(1, (P.T - P.t) / 0.35), main = p.pos.clone().addScaledVector(r, 0.2).addScaledVector(f, 0.16).setY(p.pos.y + 0.98 * H).lerp(P.vers, Math.max(0, k)); C.reach.r = main; P.o.position.copy(main).addScaledVector(f, 0.07).setY(main.y + 0.03); P.o.rotation.set(-0.9, p.facing + PI, 0, 'YXZ'); if (this.aide) this.aide.main = P.t > 0.4 && P.t < P.T - 0.4 ? P.vers.clone().addScaledVector(f, 0.1) : null; }
    if (this.bagage !== 'main') return; const v = Math.hypot(p.vel.x, p.vel.z), but = p.state === 'free' ? THREE.MathUtils.clamp(v / 1.4, 0, 1) : 0; this.incline += (but - this.incline) * (1 - Math.exp(-dt * 7)); if (p.state === 'sit') { C.reach.l = null; return; } const a = 0.1 + this.incline * 0.66, R = this.valise.root; if (p.state !== 'free' && !P) { C.reach.l = null; return; } R.position.copy(p.pos).addScaledVector(r, -0.31).addScaledVector(f, -0.02 - Math.sin(a) * 1.05); R.position.y = p.pos.y + 0.015; R.rotation.set(a, p.facing, 0, 'YXZ'); C.reach.l = this.valise.prise();
  }

  // ---------- Chaque image ----------
  update(dt: number, live: boolean) {
    const g = this.g, p = g.player, A = this.ici, E = this.data.etape, cam = g.view.camera; this.zone = this.zoneDe(p.pos); A.detail(this.zone); const [x, z] = this.local(p.pos), pres = Math.hypot(x - 5, z - 2) < 24; this.avion.cabine.visible = this.zone === 'bord' || (pres && z < 20); this.avion.dehors.visible = true; for (const f of this.suivis) f();
    const F = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), tous = [this.guide, this.steward, ...Object.values(this.agents), ...this.figurants, ...this.foule]; if (live) this.guide.zone = this.guide.pos.y > 2.6 ? 'bord' : A.zone(this.guide.pos.x - AERO.x, this.guide.pos.z - AERO.z);
    for (const q of tous) q.update(live ? dt : 0, cam.position, F, this.zone); const vole = this.vol.enCours; if (!vole) A.update(dt, [p.pos, this.guide.pos, ...this.foule.filter((q) => q.etat === 'marche').map((q) => q.pos)]); this.avion.update(dt, g.sky.day < 0.4); if (this.L1.visible) this.campagne.update(1 - g.sky.day); if (this.L2.visible) this.atoll.update(dt, 1 - g.sky.day, this.vol.face, cam); if (this.zone === 'bord' || vole) { if (live) this.vol.update(dt); else this.vol.maj(0); } else { g.hud.passer(null); p.borne = null; } if (!live || vole) return;
    g.hud.money(eur(g.money), E === 'billet'); this.bip -= dt;
    if (this.bagage === 'balance') { this.pese += dt; const t = Math.min(14.2, this.pese * 18), s = t.toFixed(1).replace('.', ',') + ' kg'; if (s !== A.affiche) { A.affiche = s; A.poids.redraw(); } if (this.pese > 1.9) { this.valise.etiquette(true); g.sound.pick(); this.bagage = 'tapis'; this.agents.guichet.say('14,2 kilos, parfait. Voici ta carte d’embarquement : place 4A, porte 1.'); this.passe('controle'); } }
    if (this.bagage === 'tapis') { const b = this.route[0], R = this.valise.root; if (!b) { this.bagage = 'soute'; R.visible = false; A.affiche = ''; A.poids.redraw(); } else { const d = b.clone().sub(R.position), l = d.length(), s = Math.min(l, dt * 0.75); if (l < 0.03) this.route.shift(); else R.position.addScaledVector(d.normalize(), s); } }
    if (this.bacT >= 0 && this.bacT < 1) { this.bacT = Math.min(1, this.bacT + dt / 4.5); this.poseBac(); }
    const Q = A.portique, passeQ = Math.abs(x - Q.x) < 1 && (z - Q.z) * Q.sens > 0.1 && (z - Q.z) * Q.sens < 1.2; if (passeQ && E === 'portique') { this.led('vert'); g.sound.tone(1320, 0.12, 0.05, 'sine', 1320); g.sound.tone(1760, 0.16, 0.05, 'sine', 1760, 0.12); this.agents.portique.say('Rien à signaler, merci !'); this.passe('reprendre'); } if (passeQ && E === 'bac' && this.bip < 0) { this.bip = 6; this.led('rouge'); g.sound.tone(880, 0.5, 0.07, 'square', 880); this.agents.portique.say('Oups, ça sonne ! Tu as gardé tes clés ? Retourne vider tes poches dans le bac.'); setTimeout(() => this.led('vert'), 1800); }
    // Sans nouvelles de toi depuis un moment : un petit rappel, jamais plus.
    if (!this.guide.parlote && this.guide.etat === 'debout' && E !== 'bord') { this.sage += dt; if (this.sage > 40) { this.sage = 0; const d = this.guide.pos.distanceTo(p.pos); if (d > 9) g.hud.toast('Salomé t’attend : ' + ({ billet: 'comptoir des billets.', enregistrement: 'comptoir d’enregistrement.', valise: 'comptoir d’enregistrement.', controle: 'entrée du contrôle de sécurité.', bac: 'contrôle de sécurité.', portique: 'juste après le portique.', reprendre: 'au bout du tapis.', passeport: 'contrôle des passeports.', salle: 'porte 1.', arrivee: 'contrôle des passeports.', bagages: 'tapis à bagages.', sortie: 'à la douane.', fin: this.data.cote === 'ile' ? 'au bateau, sur le quai.' : 'à la navette, dehors.', tarmac: 'en haut de l’escalier de l’avion.' } as Record<string, string>)[E]); } }
    if (!this.descendus && this.zone !== 'bord' && Math.hypot(x - 5, z) > 14) this.peuple();
    if (E === 'tarmac' && this.zone === 'bord') { this.data.etape = 'bord'; this.sage = 0; g.save(); }
  }
  /** L'avion est arrivé : on change de côté, la valise part sur le tapis, et Salomé te fait descendre. */
  arrive() {
    const g = this.g, d = this.data; d.cote = d.cote === 'ville' ? 'ile' : 'ville'; d.fois++; if (d.cote === 'ville') d.billet = false; d.etape = 'arrivee'; this.cotes(); const A = this.ici; this.bagage = 'soute'; this.valise.etiquette(true); A.carrousel.livre(this.valise); A.bac.plein.visible = false; this.bacT = -1; this.poseBac(); this.vol.porte(true); this.vol.escalier(true);
    for (const id of Object.keys(this.agents) as Agent[]) { const [x, z, f] = A.agents[id]; this.agents[id].poste(A.zone(x, z), this.at(x, z), f); } const F = this.foule; A.attente.forEach(([x, z, f], i) => F[i]?.poste(A.zone(x, z), this.at(x, z), f)); this.descendus = false; const G = this.guide; G.poste('bord', this.at(g.player.state === 'sit' ? 8.7 : 6.6, 0, PLANCHER), -PI / 2); this.lance('arrivee'); G.dit([d.cote === 'ile' ? 'On est arrivés sur l’île ! Le signal est éteint : détache-toi et suis-moi, on descend.' : 'On est arrivés ! Détache-toi et suis-moi, on descend.']); g.save();
  }
  /** Les autres passagers sont encore à leur place dans l'avion (faux), ou déjà descendus. */ private descendus = true;
}

/** Places prises dans l'avion : rangée, colonne. */
const PASSAGERS: [number, number][] = [[1, 2], [2, 3], [4, 4], [2, 5], [5, 2], [4, 1], [6, 3], [7, 0], [8, 5], [9, 2], [10, 4]];
/** Agents : rôle, prénom, allure, ce qu'ils racontent. */
const AGENTS: [string, string, Allure, string[]][] = [
  ['billets', 'Nadia', ['Female_Adult_13', '#12405a', '#1b2830', 1.1], ['L’aller-retour est valable aussi longtemps que tu veux.', 'Le vol pour l’île part toute la journée.']], ['guichet', 'Bruno', ['Male_Adult_08', '#e9eef0', '#12405a', 0.88], ['Une valise de plus de 23 kilos paie souvent un supplément.', 'Ton passeport doit encore être valable à ton retour.']],
  ['entree', 'Karine', ['Female_Adult_08', '#2b3339', '#1b2024', 1.05], ['Garde ta carte à la main, c’est plus simple.', 'On contrôle tout le monde, même les pilotes.']], ['portique', 'David', ['Male_Adult_14', '#2b3339', '#1b2024', 0.8], ['Avance doucement, sans toucher les côtés.', 'Une ceinture en métal, et hop, ça sonne.']],
  ['police', 'l’agent de police', ['Male_Adult_16', '#1b2f4d', '#141d2b', 0.9], ['Regarde bien la date de fin de ton passeport avant de voyager.', 'Bon séjour.']], ['porte', 'Maïa', ['Female_Adult_17', '#12405a', '#1b2830', 1.2], ['On appelle d’abord les familles, puis tout le monde.', 'Une fois la porte fermée, l’avion ne revient pas. Toi, je t’attends !']],
  ['douane', 'l’agent des douanes', ['Male_Adult_09', '#27343d', '#1b2024', 0.95], ['Vert : rien à déclarer. Rouge : on a quelque chose à dire.', 'Une plante ou un fruit, il faut demander avant : ça peut porter des maladies.']], ['arrivees', 'l’agent aux arrivées', ['Female_Adult_03', '#1b2f4d', '#141d2b', 1.2], ['Bienvenue !', 'Les bagages sont juste derrière.']],
  ['rayons', 'Olivier', ['Male_Adult_08', '#2b3339', '#1b2024', 0.85], ['À l’écran, le métal est bleu et ce qui se mange est orange.', 'Je regarde des milliers de sacs par jour.']], ['cafe', 'Lina', ['Female_Adult_01', '#7a4b32', '#2b2320', 1.2], ['Un chocolat chaud avant de partir ? La maison ferme jamais.', 'Les croissants sortent du four.']], ['steward', 'Théo', ['Male_Adult_16', '#12405a', '#1b2830', 0.98], ['Besoin de quelque chose ? Je passe avec le chariot pendant le vol.', 'Mon conseil : regarde par le hublot juste après les nuages.', 'En vol, l’eau bout à 90 degrés : le thé est moins bon qu’à la maison !']], ['info', 'Pierre', ['Male_Adult_14', '#12405a', '#1b2830', 0.82], ['Perdu ? Suis Salomé, elle connaît l’aéroport par cœur.', 'Les départs sont écrits sur le grand tableau.']],
];
const FOULE: [string, Allure][] = [
  ['Jeanne', ['Female_Adult_17', '#d98a6a', '#3c4a57', 1.1]], ['Adam', ['Male_Adult_16', '#4d6b57', '#2d3138', 0.95]], ['Lou', ['Female_Adult_01', '#e8dcc6', '#5a6b7c', 1.25]], ['Yann', ['Male_Adult_09', '#8a3f3a', '#2b3440', 0.9]], ['Aiko', ['Female_Adult_03', '#5d7f9e', '#e4ddcd', 1.3]], ['Rémi', ['Male_Adult_08', '#c9b48a', '#39434d', 0.85]], ['Nora', ['Female_Adult_08', '#7a5a86', '#2f3640', 1.15]], ['Joseph', ['Male_Adult_14', '#dfe4e6', '#4a4238', 0.76]],
  ['Eva', ['Female_Adult_13', '#2f6f6a', '#d9d2c4', 1.18]], ['Malo', ['Male_Adult_16', '#d9a441', '#36506b', 1]], ['Iris', ['Female_Adult_17', '#f0ece2', '#7c3f45', 1.22]], ['Omar', ['Male_Adult_09', '#3d4f73', '#c4b697', 0.88]], ['Flora', ['Female_Adult_01', '#c4566b', '#333c46', 1.28]], ['Denis', ['Male_Adult_08', '#73848c', '#24292f', 0.8]], ['Sana', ['Female_Adult_08', '#e3b7a0', '#4b5f6b', 1.2]], ['Luc', ['Male_Adult_14', '#51624a', '#b0a58d', 0.78]],
];
