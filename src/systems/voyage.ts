// Le voyage en avion, étape par étape, avec Salomé : billet, enregistrement, valise, sécurité, passeport, embarquement.
// Tout se passe dans la même scène, loin de la ville et de l'île. Rien n'est construit avant le premier départ.
import { DESTINATIONS, type Loin } from '../data/destinations';
import * as THREE from 'three';
import type { Game } from '../game';
import { Clock } from '../core/clock';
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

const PI = Math.PI, V = THREE.Vector3, pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export type Cote = 'ville' | 'ile';
/** Étapes, dans l'ordre. */
const ETAPES = ['accueil', 'billet', 'enregistrement', 'valise', 'controle', 'bac', 'portique', 'reprendre', 'passeport', 'douane', 'salle', 'tarmac', 'bord', 'arrivee', 'bagages', 'sortie', 'fin'] as const;
type Etape = (typeof ETAPES)[number];
type Agent = keyof Aerogare['agents'];
export type VoyageData = { on: boolean; cote: Cote; etape: Etape; billet: boolean; fois: number; /** Où en est le vol. */ vol?: VolData };

export class Voyage {
  on = false; private made: Promise<void> | null = null; data: VoyageData = { on: false, cote: 'ville', etape: 'accueil', billet: false, fois: 0 };
  /** Aéroport de la ville et ses alentours ; le reste (avion, gens, valise) ne bouge jamais. */ L1 = new THREE.Group(); /** Aéroport de l'île et son lagon. */ L2 = new THREE.Group(); fixe = new THREE.Group(); vol: Vol; atoll!: Atoll; steward!: Personne; avion!: Avion; t1!: Aeroport; t2!: Escale; private campagne!: Campagne; kit!: Kit;
  guide!: Guide; agents = {} as Record<Agent, Personne>; figurants: Personne[] = []; foule: Personne[] = []; valise!: Valise; /** Où est la valise. */ private bagage: 'main' | 'balance' | 'tapis' | 'soute' = 'main'; private pese = 0; private route: THREE.Vector3[] = []; private bacT = -1; private papier: { o: THREE.Object3D; vers: THREE.Vector3; t: number; T: number } | null = null; private passeport!: THREE.Object3D; private carte!: THREE.Object3D; private incline = 0; private bip = 0; zone: Zone = 'rue';
  constructor(private g: Game) { this.vol = new Vol(g, this); for (const x of this.groupes) { x.visible = false; g.view.scene.add(x); } g.hud.onPasse = () => { if (g.la) g.la.saute(); else void this.vol.saute(); }; this.arretVille(); }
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
    // Les autres voyages : un panneau et un car par destination
    Object.entries(DESTINATIONS).filter(([id]) => id !== 'ile').forEach(([id, D], i) => { const q = new Kit(g, g.view.scene, { x: 14.4 + i * 2.3, y: -0.15, z: 21.55 }, 'arret-' + id); q.dans(() => { const m = g.assets.plain('#2c3a42', 0.4, 0.6); q.box(m, 0, 1.3, 0, 0.07, 2.6, 0.07, { solid: true }); q.box(m, 0, 0.03, 0, 0.34, 0.06, 0.34); for (const r of [0, PI]) { q.texte('Voyages', 0, 2.42, r ? -0.046 : 0.046, 0.74, 0.24, r, D.teinte, '#ffffff', false); q.dessin(0, 1.98, r ? -0.046 : 0.046, 0.62, 0.56, r, (c, W, H) => { c.fillStyle = '#f7f9fa'; c.fillRect(0, 0, W, H); c.fillStyle = D.teinte; c.textAlign = 'center'; c.font = `700 ${H * 0.2}px system-ui, sans-serif`; c.fillText(D.nom, W / 2, H * 0.4, W * 0.9); c.fillStyle = '#2c3a42'; c.font = `600 ${H * 0.15}px system-ui, sans-serif`; c.fillText(`${D.prix} €`, W / 2, H * 0.72); }); } }); g.things.add({ id: 'navette-' + id, pos: new V(14.4 + i * 2.3, 1.5, 21.55), reach: 1.9, sight: false, label: () => (!g.loin && g.player.free && !g.player.held ? `Partir : ${D.nom} (${D.prix} €)` : null), use: () => void g.pars(id as Loin) }); });
    g.things.add({ id: 'navette-ville', pos: new V(11.9, 1.5, 21.55), reach: 2.2, sight: false, label: () => (!g.loin && g.player.free && !g.player.held ? 'Prendre la navette pour l’aéroport' : null), use: () => this.part('ville') });
  }
  private gens() { let i = 1; const add = (nom: string, a: Allure, mots?: string[], agent = false) => new Personne(this.g, i++, nom, a, this.fixe, mots, agent); this.guide = new Guide(this.g, this.fixe); this.guide.sol = (x, z) => this.sol(x, z); for (const [id, nom, a, mots] of AGENTS) { const p = add(nom, a, mots, true); if (id in this.t1.agents) this.agents[id as Agent] = p; else if (id === 'steward') this.steward = p; else this.figurants.push(p); } for (const [nom, a] of FOULE) { const p = add(nom, a); p.rare = this.foule.length % 2 === 1; this.foule.push(p); } }

  // ---------- Aller et venir ----------
  /** Monte dans la navette : aéroport de la ville ou de l'île. */
  async part(cote: Cote) { const g = this.g; if (g.jobs.on || g.focus) { g.hud.toast('Termine ce que tu fais avant de partir.'); return; } await g.passe(cote === 'ville' ? 'En route pour l’aéroport…' : 'Traversée du lagon…', async () => { await this.prepare(); g.player.stand(); g.robe(false); this.data = { ...this.data, on: true, cote, etape: 'accueil', billet: this.data.billet || cote === 'ile', vol: undefined }; g.decor('aero'); this.installe(); }); }
  /** Quitte l'aéroport par la navette. */
  async rentre() { const g = this.g, ville = this.data.cote === 'ville'; await g.passe(ville ? 'Retour en ville…' : 'Traversée du lagon…', async () => { if (!ville) await g.ile.prepare(); this.ferme(); g.chez(ville ? 'ville' : 'ile'); if (!ville) { g.player.warp(g.ile.debarque, PI); g.player.camYaw = 0; } }, ville ? '' : 'Pour rentrer, reviens au bout du ponton quand tu veux.'); }
  /** Fin du voyage : tout se range. */
  ferme() { const g = this.g; g.hud.but(null); this.guide.coupe(); this.vol.range(); g.hud.sub(null); g.player.gestures = null; g.player.char.reach.r = g.player.char.reach.l = null; this.data.on = false; this.data.etape = 'accueil'; g.clock.speed = Clock.NORMAL; for (const t of [this.t1, this.t2]) { t.carrousel.marche = false; t.carrousel.prend(); } }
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
    // Des étapes sans rien à faire : on enchaîne tout de suite
    const chemin: Trajet = []; const vers = (n: Etape) => { chemin.push(...(this.ici.routes[e] ?? [])); e = n; }; const bonjour = e === 'accueil'; if (e === 'accueil') e = this.data.billet || this.data.cote === 'ile' ? 'enregistrement' : 'billet'; if (e === 'douane') vers('salle'); if (e === 'sortie') vers('fin');
    const A = this.ici, G = this.guide, ag = this.agents; this.data.etape = e; this.demande = false; this.pret = 0; for (const a of Object.values(ag)) a.action = null; G.coupe(); this.g.hud.sub(null);
    const R: Trajet = [...(e === 'arrivee' && this.guide.pos.y > 2.6 ? ([[5.2, 0], [5, 1.1], [5, 3]] as Trajet) : []), ...chemin, ...(A.routes[e] ?? [])]; if ((!sur || bonjour) && R.length) { G.zone = this.zone; G.mene(this.trajet(R), () => { if (e === 'fin') G.dit([pick(['Allez, bon voyage !', 'À bientôt !'])]); }); } if (bonjour) G.dit([this.data.fois > 0 ? 'Ah, te revoilà ! Suis-moi.' : 'Salut, moi c’est Salomé. Suis-moi !']);
    const donne = (a: Personne, quoi: 'passeport' | 'carte', label: string, f: () => void) => { a.action = { label, use: () => this.tend(quoi, a, f) }; };
    if (e === 'billet') ag.billets.action = { label: `Acheter le billet (${eur(BILLET)})`, use: () => this.achete() };
    if (e === 'enregistrement') donne(ag.guichet, 'passeport', 'Donner ton passeport', () => { ag.guichet.say('Merci. Votre valise sur la balance.'); this.passe('valise'); });
    if (e === 'controle') donne(ag.entree, 'carte', 'Montrer ta carte d’embarquement', () => { ag.entree.say('Merci, allez-y.'); this.g.sound.beep(); A.portillon.set(true); this.passe('bac'); });
    if (e === 'arrivee') donne(ag.arrivees, 'passeport', 'Donner ton passeport', () => { this.g.sound.thud(3); ag.arrivees.say(this.data.cote === 'ile' ? 'Merci. Bon séjour !' : 'Merci. Bon retour !'); this.passe('bagages'); });
    if (e === 'passeport') donne(ag.police, 'passeport', 'Donner ton passeport', () => { this.g.sound.thud(3); ag.police.say('Merci. Bon voyage.'); A.barriere?.set(true); this.passe('douane'); });
    if (e === 'salle') donne(ag.porte, 'carte', 'Montrer ta carte d’embarquement', () => { this.g.sound.beep(); ag.porte.say('Place 4A. Bon vol !'); A.ouvrePorte(true); this.cabine(); this.passe('tarmac'); });
  }
  /** L'agent a demandé le papier, et depuis combien de temps tu es devant lui. */ private demande = false; private pret = 0;
  /** Devant l'agent : il demande en trois mots, et prend le papier dès que tu t'arrêtes. */
  private guichets(dt: number) {
    const E = this.data.etape, p = this.g.player, ag = this.agents, Q: Partial<Record<Etape, [Personne, string, number]>> = { billet: [ag.billets, `L’île, aller-retour ? ${eur(BILLET)}.`, 5], enregistrement: [ag.guichet, 'Votre passeport, s’il vous plaît.', 5], controle: [ag.entree, 'Votre carte d’embarquement, s’il vous plaît.', 5], bac: [ag.portique, 'Videz vos poches dans le bac.', 7], portique: [ag.portique, 'Avancez.', 6], passeport: [ag.police, 'Passeport, s’il vous plaît.', 5], salle: [ag.porte, 'Votre carte, s’il vous plaît.', 5], arrivee: [ag.arrivees, 'Passeport, s’il vous plaît.', 5] }, q = Q[E]; if (!q) return;
    const [a, mot, loin] = q, d = Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z); if (!this.demande && d < loin && Math.abs(a.pos.y - p.pos.y) < 1.5) { this.demande = true; a.say(mot); } if (E === 'billet' || E === 'bac' || E === 'portique' || !this.demande || !a.action) return;
    this.pret = d < 2.7 && p.state === 'free' && !p.held && Math.hypot(p.vel.x, p.vel.z) < 0.35 ? this.pret + dt : 0; if (this.pret > 1.1) { this.pret = 0; a.action.use(); }
  }
  /** L'objectif affiché : quoi faire, et où. */
  private objectif() {
    const A = this.ici, E = this.data.etape, ag = this.agents, sur = (a: Personne) => a.pos.clone().setY(a.pos.y + 2.05), T = (t: string, p: THREE.Vector3 | null) => this.g.hud.but(t, p), bus = () => this.at(A.bus[0] - 1.36, A.bus[1] - 1.2, 2.3); if (E === 'bord' || this.vol.enCours) { this.vol.objectif(); return; } if (this.papier) return;
    switch (E) {
      case 'billet': return this.g.money < BILLET ? T(`Il te manque ${eur(BILLET - this.g.money)} pour le billet. Reprends la *navette*`, bus()) : T('Achète ton billet au *comptoir*', sur(ag.billets));
      case 'enregistrement': return T('Donne ton passeport à l’*enregistrement*', sur(ag.guichet));
      case 'valise': { const [x, y, z] = A.balance; return this.bagage === 'main' ? T('Pose ta valise sur la *balance*', this.at(x, z, y + 0.9)) : T('', null); }
      case 'controle': return T('Montre ta carte au *contrôle*', sur(ag.entree));
      case 'bac': return T('Vide tes poches dans le *bac*', A.bac.root.position.clone().setY(A.bac.root.position.y + 0.5));
      case 'portique': return T('Passe sous le *portique*', this.at(A.portique.x, A.portique.z, 2.3));
      case 'reprendre': { const [x, z] = A.tapisBac[1]; return T('Reprends tes *affaires*', this.at(x, z, 1.4)); }
      case 'passeport': return T('Donne ton passeport à la *police*', sur(ag.police));
      case 'salle': return T('Montre ta carte à la *porte 1*', sur(ag.porte));
      case 'tarmac': return T('Monte dans l’*avion*', this.at(5, 1.2, PLANCHER + 2));
      case 'arrivee': return this.g.player.state === 'sit' ? this.vol.objectif() : T('Descends et donne ton passeport à la *police*', this.zone === 'bord' ? this.at(5, 1.2, PLANCHER + 1.7) : sur(ag.arrivees));
      case 'bagages': return T('Attrape ta *valise rouge*', A.carrousel.ou.clone().setY(A.carrousel.ou.y + 0.9));
      default: return T(this.data.cote === 'ile' ? 'Prends le *bateau* pour la plage' : 'Rentre en ville avec la *navette*', bus());
    }
  }
  private achete() { const g = this.g, a = this.agents.billets; if (g.money < BILLET) { a.say(`Il vous manque ${eur(BILLET - g.money)}.`); return; } this.tend('passeport', a, () => { g.shops.pay(BILLET, 'Air Lagon, aller-retour'); this.data.billet = true; a.say('Voilà votre billet. Enregistrement, juste à côté.'); this.passe('enregistrement'); }); }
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
    const g = this.g, p = g.player, A = this.ici, E = this.data.etape, cam = g.view.camera; if (live) { this.objectif(); if (!this.vol.enCours) this.guichets(dt); } this.zone = this.zoneDe(p.pos); A.detail(this.zone); const [x, z] = this.local(p.pos), pres = Math.hypot(x - 5, z - 2) < 24; this.avion.cabine.visible = this.zone === 'bord' || (pres && z < 20); this.avion.dehors.visible = true; for (const f of this.suivis) f();
    const F = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), tous = [this.guide, this.steward, ...Object.values(this.agents), ...this.figurants, ...this.foule]; if (live) this.guide.zone = this.guide.pos.y > 2.6 ? 'bord' : A.zone(this.guide.pos.x - AERO.x, this.guide.pos.z - AERO.z);
    for (const q of tous) q.update(live ? dt : 0, cam.position, F, this.zone); const vole = this.vol.enCours; if (!vole) A.update(dt, [p.pos, this.guide.pos, ...this.foule.filter((q) => q.etat === 'marche').map((q) => q.pos)]); this.avion.update(dt, g.sky.day < 0.4); if (this.L1.visible) this.campagne.update(1 - g.sky.day); if (this.L2.visible) this.atoll.update(dt, 1 - g.sky.day, this.vol.face, cam); if (this.zone === 'bord' || vole) { if (live) this.vol.update(dt); else this.vol.maj(0); } else { g.hud.passer(null); p.borne = null; } if (!live || vole) return;
    g.hud.money(eur(g.money), E === 'billet'); this.bip -= dt;
    if (this.bagage === 'balance') { this.pese += dt; const t = Math.min(14.2, this.pese * 18), s = t.toFixed(1).replace('.', ',') + ' kg'; if (s !== A.affiche) { A.affiche = s; A.poids.redraw(); } if (this.pese > 1.9) { this.valise.etiquette(true); g.sound.pick(); this.bagage = 'tapis'; this.agents.guichet.say('14 kilos, c’est bon. Voilà votre carte : 4A, porte 1.'); this.passe('controle'); } }
    if (this.bagage === 'tapis') { const b = this.route[0], R = this.valise.root; if (!b) { this.bagage = 'soute'; R.visible = false; A.affiche = ''; A.poids.redraw(); } else { const d = b.clone().sub(R.position), l = d.length(), s = Math.min(l, dt * 0.75); if (l < 0.03) this.route.shift(); else R.position.addScaledVector(d.normalize(), s); } }
    if (this.bacT >= 0 && this.bacT < 1) { this.bacT = Math.min(1, this.bacT + dt / 4.5); this.poseBac(); }
    const Q = A.portique, passeQ = Math.abs(x - Q.x) < 1 && (z - Q.z) * Q.sens > 0.1 && (z - Q.z) * Q.sens < 1.2; if (passeQ && E === 'portique') { this.led('vert'); g.sound.tone(1320, 0.12, 0.05, 'sine', 1320); g.sound.tone(1760, 0.16, 0.05, 'sine', 1760, 0.12); this.agents.portique.say('C’est bon, merci.'); this.passe('reprendre'); } if (passeQ && E === 'bac' && this.bip < 0) { this.bip = 6; this.led('rouge'); g.sound.tone(880, 0.5, 0.07, 'square', 880); this.agents.portique.say('Vos poches. Dans le bac, s’il vous plaît.'); setTimeout(() => this.led('vert'), 1800); }
    if (!this.descendus && this.zone !== 'bord' && Math.hypot(x - 5, z) > 14) this.peuple();
    if (E === 'tarmac' && this.zone === 'bord') { this.data.etape = 'bord'; g.save(); }
  }
  /** L'avion est arrivé : on change de côté, la valise part sur le tapis, et Salomé te fait descendre. */
  arrive() {
    const g = this.g, d = this.data; d.cote = d.cote === 'ville' ? 'ile' : 'ville'; d.fois++; if (d.cote === 'ville') d.billet = false; d.etape = 'arrivee'; this.cotes(); const A = this.ici; this.bagage = 'soute'; this.valise.etiquette(true); A.carrousel.livre(this.valise); A.bac.plein.visible = false; this.bacT = -1; this.poseBac(); this.vol.porte(true); this.vol.escalier(true);
    for (const id of Object.keys(this.agents) as Agent[]) { const [x, z, f] = A.agents[id]; this.agents[id].poste(A.zone(x, z), this.at(x, z), f); } const F = this.foule; A.attente.forEach(([x, z, f], i) => F[i]?.poste(A.zone(x, z), this.at(x, z), f)); this.descendus = false; const G = this.guide; G.poste('bord', this.at(g.player.state === 'sit' ? 8.7 : 6.6, 0, PLANCHER), -PI / 2); this.lance('arrivee'); G.dit(['On y est. Suis-moi.']); g.save();
  }
  /** Les autres passagers sont encore à leur place dans l'avion (faux), ou déjà descendus. */ private descendus = true;
}

/** Places prises dans l'avion : rangée, colonne. */
const PASSAGERS: [number, number][] = [[1, 2], [2, 3], [4, 4], [2, 5], [5, 2], [4, 1], [6, 3], [7, 0], [8, 5], [9, 2], [10, 4]];
/** Agents : rôle, prénom, allure, ce qu'ils racontent. */
const AGENTS: [string, string, Allure, string[]][] = [
  ['billets', 'Nadia', ['Female_Adult_13', '#12405a', '#1b2830', 1.1], ['Le retour, c’est quand vous voulez.', 'Y a de la place, aujourd’hui.']], ['guichet', 'Bruno', ['Male_Adult_08', '#e9eef0', '#12405a', 0.88], ['Vingt-trois kilos max, sinon c’est supplément.', 'Hier, quelqu’un voulait embarquer un vélo. En cabine.']],
  ['entree', 'Karine', ['Female_Adult_08', '#2b3339', '#1b2024', 1.05], ['Par ici.', 'La carte, toujours à la main. Merci.']], ['portique', 'David', ['Male_Adult_14', '#2b3339', '#1b2024', 0.8], ['Les clés. C’est toujours les clés.', 'Avancez, avancez.']],
  ['police', 'l’agent de police', ['Male_Adult_16', '#1b2f4d', '#141d2b', 0.9], ['Avancez, s’il vous plaît.', 'Belle photo. Enfin, pour un passeport.']], ['porte', 'Maïa', ['Female_Adult_17', '#12405a', '#1b2830', 1.2], ['On embarque.', 'Dernière porte, tout droit.']],
  ['douane', 'l’agent des douanes', ['Male_Adult_09', '#27343d', '#1b2024', 0.95], ['Rien à déclarer ? Circulez.', 'Hier, j’ai trouvé un poulpe. Vivant.']], ['arrivees', 'l’agent aux arrivées', ['Female_Adult_03', '#1b2f4d', '#141d2b', 1.2], ['Bienvenue.', 'Les bagages, juste derrière.']],
  ['rayons', 'Olivier', ['Male_Adult_08', '#2b3339', '#1b2024', 0.85], ['Je regarde des sacs toute la journée. J’en rêve la nuit.', 'Quelqu’un a oublié un sandwich. Il est à moi, maintenant.']], ['cafe', 'Lina', ['Female_Adult_01', '#7a4b32', '#2b2320', 1.2], ['Un café ? Vous avez une tête à prendre un café.', 'Le croissant est à trois euros. Je sais. Je sais.']], ['steward', 'Théo', ['Male_Adult_16', '#12405a', '#1b2830', 0.98], ['Un souci ? Je suis dans le coin.', 'Regardez dehors, ça vaut le coup.']], ['info', 'Pierre', ['Male_Adult_14', '#12405a', '#1b2830', 0.82], ['Les toilettes ? Là-bas. Oui, tout le monde me demande ça.', 'Le tableau, c’est là-haut.']],
];
const FOULE: [string, Allure][] = [
  ['Jeanne', ['Female_Adult_17', '#d98a6a', '#3c4a57', 1.1]], ['Adam', ['Male_Adult_16', '#4d6b57', '#2d3138', 0.95]], ['Lou', ['Female_Adult_01', '#e8dcc6', '#5a6b7c', 1.25]], ['Yann', ['Male_Adult_09', '#8a3f3a', '#2b3440', 0.9]], ['Aiko', ['Female_Adult_03', '#5d7f9e', '#e4ddcd', 1.3]], ['Rémi', ['Male_Adult_08', '#c9b48a', '#39434d', 0.85]], ['Nora', ['Female_Adult_08', '#7a5a86', '#2f3640', 1.15]], ['Joseph', ['Male_Adult_14', '#dfe4e6', '#4a4238', 0.76]],
  ['Eva', ['Female_Adult_13', '#2f6f6a', '#d9d2c4', 1.18]], ['Malo', ['Male_Adult_16', '#d9a441', '#36506b', 1]], ['Iris', ['Female_Adult_17', '#f0ece2', '#7c3f45', 1.22]], ['Omar', ['Male_Adult_09', '#3d4f73', '#c4b697', 0.88]], ['Flora', ['Female_Adult_01', '#c4566b', '#333c46', 1.28]], ['Denis', ['Male_Adult_08', '#73848c', '#24292f', 0.8]], ['Sana', ['Female_Adult_08', '#e3b7a0', '#4b5f6b', 1.2]], ['Luc', ['Male_Adult_14', '#51624a', '#b0a58d', 0.78]],
];
