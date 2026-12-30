// Chef d'orchestre : crée le monde, relie tous les systèmes et fait tourner la boucle du jeu.
import { Cachettes } from './systems/cachettes';
import { Partie } from './systems/partie';
import { Island } from './world/island';
import { Voyage } from './systems/voyage';
import { Montagne } from './world/montagne';
import { Jungle } from './world/jungle';
import type { Ailleurs, Sol } from './world/ailleurs';
import { DESTINATIONS, type Loin } from './data/destinations';
import { Flocons } from './render/neige';
import * as THREE from 'three';
import { Assets } from './core/assets';
import { Clock } from './core/clock';
import { Input } from './core/input';
import { G, groups, Physics, RAPIER } from './core/physics';
import { Save, type SaveData } from './core/save';
import { Sound } from './core/audio';
import { Lighting } from './render/lighting';
import { Sky } from './render/sky';
import { View } from './render/renderer';
import { Things, type Interactable, type Item } from './world/things';
import { GUEST_ROOMS, House, roomAt, type Room } from './world/house';
import { Street } from './world/street';
import { Homes } from './world/homes';
import { Town } from './world/town';
import { Player } from './entities/player';
import { Npcs } from './entities/npc';
import { Cars } from './entities/cars';
import { Needs } from './systems/needs';
import { School } from './systems/school';
import { type Climat, Meteo } from './systems/meteo';
import { Chat } from './systems/chat';
import { Pluie } from './render/pluie';
import { Shops } from './systems/shops';
import { Resto } from './systems/resto';
import { Jobs } from './systems/jobs';
import { Agenda } from './systems/agenda';
import type { Tenue } from './entities/habits';
import { Hud } from './ui/hud';
import { Carte } from './ui/carte';
import { Telephone } from './systems/telephone';
import { Trafic } from './entities/trafic';
import { Police } from './systems/police';
import { Mission } from './systems/mission';
import { Rencontre } from './systems/rencontre';
import { Couple } from './systems/couple';
import { Destins } from './systems/destins';
import { Besoins } from './systems/besoins';
import { Voix } from './systems/voix';
import { Defis } from './systems/defis';
import type { Causeur } from './systems/causeurs';
import { Radio } from './systems/radio';
import { Carriere } from './systems/carriere';
import { Docteur } from './systems/docteur';
import { Cuistot } from './systems/cuistot';
import { Artisan } from './systems/artisan';
import { Ordi } from './ui/ordi';
import { Agence } from './ui/agence';
import type { Ecran } from './ui/dom';
import { Figurants } from './systems/figurants';
import { Braquage } from './systems/braquage';
import { Evenements } from './systems/evenements';
import { Parole } from './entities/parole';
import { Finesses } from './render/leger';
import { paresseux, Tri } from './render/tri';
import { Manette, type Contexte } from './core/manette';
import { Flux } from './core/flux';
import { Journal } from './core/journal';
import { TACTILE } from './core/mobile';
import { Tactile } from './ui/tactile';
import { AVATARS, Menu, type Settings } from './ui/menu';
import { PEOPLE } from './data/people';
import type { Look } from './entities/character';

const PROPS = 'alarm_clock_01 bananas binder_notebook book_encyclopedia_set_01 boombox brass_pan_01 brass_pot_01 bush cardboard_box_01 carrot_cake ceramic_vase_02 ceramic_vase_04 classic_laptop concrete_cat_statue concrete_road_barrier covered_car croissant desk_lamp_arm_01 dining_chair_02 dining_table drawer_cabinet electric_stove exterior_aircon_unit fancy_picture_frame_01 fire_hydrant food_apple_01 food_avocado_01 football gamepad gaming_console garden_gnome hanging_picture_frame_01 hanging_picture_frame_02 jacaranda jug_01 lemon metal_trash_can mid_century_lounge_chair modern_arm_chair_01 modern_ceiling_lamp_01 modern_coffee_table_01 modern_wooden_cabinet multi_cleaner_bottle outdoor_table_chair_set_01 painted_wooden_chair_01 planter_box_01 planter_pot_clay plastic_thermos potted_plant_01 potted_plant_02 potted_plant_04 rubber_duck_toy side_table_01 small_wooden_table_01 sofa_02 standing_picture_frame_01 steel_frame_shelves_01 steel_frame_shelves_03 street_lamp_01 throw_pillows_01 trashbag utility_box_01 vintage_electric_kettle vintage_microwave wall_clock water_manhole_cover wicker_basket_01 wicker_basket_02 wooden_bowl_01 wooden_crate_01 wooden_cutting_board wooden_display_shelves_01 wooden_picnic_table wooden_stool_01 wooden_table_02 Ukulele_01 voiture_citadine voiture_fourgonnette voiture_berline'.split(' ');

/** Nom de l'endroit où l'on se trouve dehors. */
function placeName(x: number, z: number) {
  if (x > -7.5 && x < 17.5 && z < 19) return 'Ton jardin'; if (x > -8 && x < 15 && z > 33) return 'Le parc'; if (x > 72.7 && x < 115.3 && z > 32.5 && z < 59) return 'Place du Marché'; if (x > 125.8 && z > 9 && z < 43) return 'École des Tilleuls';
  if (z > 19 && z < 32.6) return 'Rue des Tilleuls'; if (x > 59 && x < 72.7) return 'Rue du Moulin'; if (x > 115.3) return 'Rue de l’École'; if (z < -15) return 'Rue du Nord'; if (z > 70) return 'Rue du Lavoir'; return x > 72 ? 'Cour des résidences' : 'Rue des Tilleuls';
}

export class Game {
  assets = new Assets(); clock = new Clock(); sound = new Sound(); hud = new Hud();
  view: View; input: Input; physics!: Physics; sky!: Sky; light!: Lighting; things!: Things; house!: House; street!: Street; homes!: Homes; town!: Town; player!: Player; npcs!: Npcs; cars!: Cars; menu!: Menu;
  readonly chat: Chat = new Chat(this); meteo = new Meteo(); private pluie!: Pluie; private eclair = 8; /** Pluie qui tombe en ce moment, de 0 à 1. */ mouille = 0;
  school!: School; shops!: Shops; resto!: Resto; jobs!: Jobs; agenda!: Agenda; /** Les cachettes secrètes. */ cachettes!: Cachettes; /** Jouer à plusieurs. */ partie!: Partie; /** Activité qui prend les commandes (cours, travail, carnet) ; null = jeu normal. */ focus: { controls(): void } | null = null;
  radio!: Radio;
  /** Ceux à qui parler en plus des habitants (s'inscrivent tout seuls). */ causeurs: Causeur[] = [];
  /** Mini-carte, grande carte et GPS. */ carte!: Carte; tel!: Telephone; trafic!: Trafic; police!: Police; evenements!: Evenements; braquage!: Braquage; mission!: Mission; rencontre = new Rencontre(this); couple = new Couple(this); figurants!: Figurants; besoins!: Besoins; voix!: Voix; defis!: Defis; /** Métier choisi, projets et clients. */ carriere!: Carriere; docteur!: Docteur; cuistot!: Cuistot; artisan!: Artisan; ordi!: Ordi; agence!: Agence; /** Écran posé par-dessus le jeu (ordinateur, agence…). */ ecran: Ecran | null = null; destins = new Destins(this); parole = new Parole(this); finesses = new Finesses(); private tri!: Tri;
  /** L'île des vacances, construite au premier voyage. */ ile!: Island; /** Aéroports et avion, construits au premier départ. */ vol!: Voyage;
  /** La montagne, construite au premier voyage. */ mont!: Montagne; /** La jungle, construite au premier voyage. */ jungle!: Jungle; private flocons!: Flocons;
  /** Destinations simples (montagne, jungle) : le nom sert aussi dans la sauvegarde. */ get autres(): Partial<Record<Loin, Ailleurs>> { return { mont: this.mont, jungle: this.jungle }; }
  /** Celle où l'on est, s'il y en a une. */ get la(): Ailleurs | null { return Object.values(this.autres).find((a) => a?.on) ?? null; }
  private get groupesLoin() { return [...this.ile.groupes, ...this.vol.groupes, ...Object.values(this.autres).flatMap((a) => a!.groupes), this.flocons.objet]; }
  needs = new Needs((t) => this.hud.toast(t));
  look: Look = { avatar: AVATARS[0], top: null, bottom: null, height: 1 };
  settings: Settings = { shower: 'automatique', quality: TACTILE ? 'basse' : 'moyenne', volume: 0.7, sens: 1 };
  money = 40; mode: 'title' | 'play' | 'pause' | 'wardrobe' | 'sleep' | 'carte' = 'title'; room: Room | null = null; frame = 0; target: Interactable | null = null;
  private last = 0; private saveT = 0; private foodDay = 1; private fun = 0; private inside = true; private slow = 0; private frames = 0; private yaw = 0; private pendingTheft: Item | null = null;

  constructor(canvas: HTMLCanvasElement) { this.view = new View(canvas); this.input = new Input(canvas);
    const H = this.hud, M = (this.manette = new Manette(this.input, { contexte: () => this.contexte, vise: () => H.vise, menu: () => (this.mode === 'sleep' || this.mode === 'play' || this.mode === 'carte' ? null : this.menu?.ouvert ?? (this.mode === 'title' ? { racine: document.getElementById('home')!, retour: () => {}, reprendre: () => {} } : null)), perdue: () => { if (this.mode === 'play') { this.pause(); H.toast('La manette est débranchée.'); } }, change: () => { H.change(); this.rappel(); } }));
    this.tactile = new Tactile(this); H.touche = (t) => (TACTILE && !M.marque ? '' : M.touche(t)); H.mots = (t) => (TACTILE && !M.marque ? this.tactile.mots(t) : M.mots(t));
  }
  /** Rappel des boutons dans les réglages. */ private rappel() { this.menu?.manette((i) => this.manette.bouton(i, this.manette.marque ?? 'ps')); }
  manette: Manette; /** Boutons et gestes au doigt. */ tactile: Tactile;
  /** Ce que fait le joueur, pour savoir à quoi sert chaque bouton de la manette. */
  get contexte(): Contexte {
    if (this.mode !== 'play') return this.mode === 'sleep' ? 'rien' : this.mode === 'carte' ? 'carte' : 'menu'; const p = this.player, P = this.ile.peche; if (this.house.bath.on) return 'douche';
    if (this.focus) return this.focus !== P || !P ? 'devant' : P.etat === 'montre' ? 'prise' : P.etat === 'attend' || P.etat === 'touche' || P.etat === 'lutte' ? 'ligne' : 'peche';
    if (this.tel.ouvert) return p.ride ? 'telvolant' : 'telephone'; if (p.ride) return p.pilote === this.cars ? 'volant' : this.la ? this.la.contexte : this.ile.engins?.sousMarin ? 'sousmarin' : 'jet'; if (this.cachettes.dedans) return 'assis'; return p.held ? 'porte' : p.state === 'sit' || p.state === 'lie' || this.house.washing || this.hud.passable ? 'assis' : 'pied';
  }

  async start() {
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem('life-unlimited-reglages') ?? '{}')); } catch { /* réglages par défaut */ }
    try { if (!localStorage.getItem('life-unlimited-douche-auto')) { localStorage.setItem('life-unlimited-douche-auto', '1'); this.settings.shower = 'automatique'; localStorage.setItem('life-unlimited-reglages', JSON.stringify(this.settings)); } } catch { /* pas de mémoire ici */ }
    let save = Save.read(); if (!save?.look?.avatar || !save.items) save = null; if (save) { const now: Record<string, string> = { Male_Adult_01: 'Male_Perso', Female_Adult_12: 'Female_Perso' }; this.look = save.look; this.look.avatar = now[this.look.avatar] ?? this.look.avatar; if (!AVATARS.includes(this.look.avatar)) this.look.avatar = AVATARS[0]; }
    this.menu = new Menu({ cache: () => { this.tactile.plein(); this.play(); this.partie.ui.ouvre(); }, quitte: () => this.partie.quitte(), play: () => { this.tactile.plein(); this.play(); }, tidy: () => { this.police.annule(); this.player.stand(); this.things.tidy(); this.braquage.rend(); this.cars.tidy(); this.hud.toast('Tout est rangé et réparé.'); this.play(); }, reset: () => { this.noSave = true; Save.clear(); Telephone.oublie(); location.reload(); }, settings: (s) => this.applySettings(s), journal: () => this.journal.texte, look: (l) => { this.look = { ...l }; this.player.char.setLook(this.look); this.bindChar(this.player.char.mats, this.inside); }, closeWardrobe: () => this.closeWardrobe(), carte: () => { this.play(); this.ouvreCarte(); }, voyage: (ou) => void this.voyage(ou), argent: () => { this.shops.pay(-500, 'Cadeau (essai)'); this.hud.toast('500 € de plus, pour essayer le jeu.'); this.play(); }, owns: (id) => this.shops?.owns(id) ?? true }, this.settings, { ...this.look });
    this.rappel(); this.assets.onProgress = (d, t) => this.menu.progress('La ville se réveille…', d / t);
    this.assets.anisotropy = Math.min(8, this.view.gl.capabilities.getMaxAnisotropy());
    const [phys] = await Promise.all([Physics.create(), this.assets.load(PROPS, [...new Set([...AVATARS, ...PEOPLE.map((p) => p.look.avatar)])])]);
    this.physics = phys; const scene = this.view.scene;
    this.sky = new Sky(scene, this.view.gl); this.light = new Lighting(scene, this.view.gl, this.assets, this.sky); this.things = new Things(scene, this.assets, phys, this.sound);
    this.house = new House(this, this.things, this.light); this.street = new Street(this, this.things, this.light); this.homes = new Homes(this, this.things, this.light, this.house); this.town = new Town(this, this.things, this.light, this.house); phys.step(1 / 60);
    this.pluie = new Pluie(scene); this.ile = new Island(this); this.player = new Player(this); this.cachettes = new Cachettes(this); this.partie = new Partie(this); this.school = new School(this); this.npcs = new Npcs(this); this.figurants = new Figurants(this); this.besoins = new Besoins(this); this.voix = new Voix(this); this.radio = new Radio(this); this.defis = new Defis(this); this.carriere = new Carriere(this); this.ordi = new Ordi(this); this.agence = new Agence(this); this.docteur = new Docteur(this); this.cuistot = new Cuistot(this); this.artisan = new Artisan(this); this.cars = new Cars(this); this.trafic = new Trafic(this); this.police = new Police(this); this.evenements = new Evenements(this); this.braquage = new Braquage(this); this.mission = new Mission(this); this.shops = new Shops(this); this.resto = new Resto(this); this.jobs = new Jobs(this); this.agenda = new Agenda(this); this.vol = new Voyage(this); this.mont = new Montagne(this); this.jungle = new Jungle(this); this.flocons = new Flocons(scene); this.carte = new Carte(this); scene.add(...this.carte.objets); this.tel = new Telephone(this);
    const far = new THREE.Vector3(0, 999, 0); // loin : pas de bruit de chute pendant la mise en place
    for (let k = 0; k < 220; k++) { phys.step(1 / 50); this.things.update(1 / 50, far); }
    for (const i of this.things.items) i.rest();
    this.things.onNoise = (p, i) => this.npcs?.noise(p, i);
    for (const i of this.things.items) if (!i.heavy) this.prise(i);
    await Promise.all([this.assets.ready(), ...['50px "Patrick Hand"', '50px Caveat'].map((f) => document.fonts.load(f).catch(() => null))]); this.light.bind(); this.bindChar(this.player.char.mats, true); this.player.char.onWear = () => { this.assets.insideMats.forEach((m) => { if (m.userData.fini) this.assets.insideMats.delete(m); }); this.bindChar(this.player.char.mats, this.inside); for (const m of this.player.char.mats) m.needsUpdate = true; };
    this.applySettings(this.settings);
    if (save?.ile) { this.menu.progress('L’île se prépare…', 1); try { await this.ile.prepare(); this.decor('ile'); } catch (e) { console.warn('Île indisponible', e); save.pos = null; } }
    const la = save?.ailleurs && this.autres[save.ailleurs]; if (la) { this.menu.progress('Ton voyage se prépare…', 1); try { await la.prepare(); this.decor(save!.ailleurs!); } catch (e) { console.warn('Destination indisponible', e); save!.pos = null; } }
    if (save?.voyage) { this.vol.data = { ...this.vol.data, ...save.voyage }; if (save.voyage.on) { this.menu.progress('L’aéroport se prépare…', 1); try { await this.vol.prepare(); this.decor('aero'); } catch (e) { console.warn('Aéroport indisponible', e); save.pos = null; this.vol.data.on = false; } } }
    if (save) this.load(save); else { this.shops.own(); this.wakeInBed(); } if (this.vol.on) this.vol.installe(false);
    { const sauf = new Set<THREE.Object3D>(this.groupesLoin); await this.finesses.ajoute(scene.children.filter((c) => !sauf.has(c))); } this.trafic.init(); this.police.init(); this.evenements.init(); this.mission.init(); this.tri = new Tri(scene, this.assets, () => [...this.groupesLoin, ...this.carte.objets, ...this.tel.objets]); for (const c of scene.children) { let n = 0; c.traverse(() => n++); if (n > 60 && c !== this.player.char.root) paresseux(c); } for (const h of this.homes.list) paresseux(h.deco); paresseux(this.house.deco); this.npcs.sync(); this.tick(0.016, true); this.view.render(0.016);
    if (TACTILE) { const F = (this.flux = new Flux(this.view)); F.prudence = this.journal.recents ? 0.65 : 1; F.qualite(this.settings.quality); for (let k = 0, n = 0; k < 90 && n < 3; k++) { F.update(0.05, this.player.pos, true); await new Promise((r) => setTimeout(r, 30)); if (F.attente) n = 0; else n++; if (k % 8 === 7) this.view.render(0.016); } }
    this.menu.ready(!!save, this.view.gpuName + (TACTILE ? (this.light.secouru ? ' · lumière B' : ' · lumière A') : ''), this.when); this.last = performance.now(); this.view.gl.setAnimationLoop((t) => this.loop(t));
    // La carte graphique a lâché : on sauvegarde, et on relance la page si l'image ne revient pas toute seule
    this.view.canvas.addEventListener('webglcontextlost', () => { this.save(); this.journal.note('plantage', `Image perdue (${this.lieu}, ${this.hud.lieu})`); this.hud.toast('Petit souci d’affichage, ta partie est sauvegardée…'); const t = setTimeout(() => { this.save(); this.journal.calme(); location.reload(); }, 5000); this.view.canvas.addEventListener('webglcontextrestored', () => clearTimeout(t), { once: true }); });
    if (this.journal.plante) setTimeout(() => this.hud.toast('Le jeu s’était fermé tout seul. Ta partie est là, et il est réglé plus léger.'), 1500);
    addEventListener('beforeunload', () => this.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.save(); if (this.mode === 'play') this.pause(); } });
    this.input.onLockLost = () => { if (this.ecran) return; if (this.chat.ouvert) this.chat.ferme(); else if (this.mode === 'carte') this.fermeCarte(); else if (this.mode === 'play') this.pause(); };
  }
  /** Rend un objet saisissable. */
  prise(i: Item) { this.things.add({ id: 'objet-' + i.id, pos: i.aim, reach: 1.75, label: () => (i.eaten || i.held || !this.player.free || this.player.held || this.shops.counting(i) || this.jobs?.locked(i) ? null : 'Prendre ' + i.kind.label), use: () => this.player.take(i) }); }
  /** Change les vêtements portés. */
  dress(t: Tenue | null) { this.look.tenue = t; this.player.char.setLook({ ...this.player.char.look, tenue: t }); }
  /** Plus rien n'est enregistré (nouvelle vie, ou partie à plusieurs). */ noSave = false;
  private inRobe = false;
  /** Peignoir (après la douche) ou vêtements normaux. */
  robe(on: boolean) { this.inRobe = on; this.player.char.setLook({ ...this.player.char.look, robe: on ? '#dfe3e2' : null }); }
  private bindChar(mats: THREE.MeshStandardMaterial[], inside: boolean) { mats.forEach((m) => this.light.bindInside(m, inside)); }
  /** Éclairage d'un autre personnage joueur (dedans ou dehors). */ eclaire(mats: THREE.MeshStandardMaterial[], dedans: boolean) { this.bindChar(mats, dedans); }
  /** Joue-t-on à plusieurs ? La vie (heures, besoins, histoires, police) est alors en pause. */ private get aPlusieurs() { return !!this.partie?.on; }
  private wakeInBed() { this.player.lie(this.house.bed.head.clone(), 0, this.house.bed.exit); this.player.camYaw = -0.62; this.player.camPitch = 0.3; }

  /** La brume de l'endroit ; en qualité haute on voit un peu plus loin. */
  private brume() { const f = this.view.scene.fog as THREE.FogExp2 | null; if (f) f.density = { ville: 0.0036, ile: 0.00105, aero: 0.00042, mont: 0.00042, jungle: 0.0042 }[this.lieu] * (this.settings.quality === 'haute' ? 0.8 : 1); if (this.tri) this.tri.fin = this.settings.quality === 'haute'; }
  applySettings(s: Settings) {
    queueMicrotask(() => this.brume());
    if (s.superman !== 'oui') this.player?.envol(false);
    this.settings = s; this.flux?.qualite(s.quality); this.sound.setVolume(s.volume); this.input.sensitivity = s.sens;
    if (this.sky && this.view.quality + '!' !== this.applied) { this.applied = s.quality + '!'; this.view.setQuality(s.quality); this.sky.setQuality(s.quality); this.light.setQuality(s.quality); this.street.setQuality(s.quality); this.cars.setQuality(s.quality === 'basse'); this.trafic.setQuality(s.quality === 'basse'); }
    if (this.sky && s.quality !== this.view.quality) { this.view.setQuality(s.quality); this.sky.setQuality(s.quality); this.light.setQuality(s.quality); this.street.setQuality(s.quality); this.cars.setQuality(s.quality === 'basse'); this.trafic.setQuality(s.quality === 'basse'); }
    try { localStorage.setItem('life-unlimited-reglages', JSON.stringify(s)); } catch { /* rien */ }
  }
  private applied = '';

  // ---------- États du jeu ----------
  /** « Mardi, 21:00 » */
  get when() { const m = Math.floor(this.clock.minutes); return `${this.clock.dayName}, ${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
  play() { const first = this.mode === 'title'; this.mode = 'play'; this.menu.show(false); this.hud.show(true); this.sound.start(); this.input.enabled = true; if (!this.manette.marque) this.input.lock(); else setTimeout(() => { if (this.sound.muet) this.hud.toast('Clique une fois dans la page pour avoir le son.'); }, 1500); this.view.canvas.focus(); if (first && this.player.state === 'lie') this.hud.toast('Bonjour ! Avance pour sortir du lit.'); }
  pause() { this.mode = 'pause'; this.silence(); this.input.enabled = false; this.input.down.clear(); this.input.unlock(); this.menu.surIle(!!this.loin); this.menu.aPlusieurs(this.partie.on); this.menu.show(true, true, this.when); this.hud.show(false); this.save(); }
  /** La grande carte : le jeu attend pendant qu'on la regarde. */
  ouvreCarte() { if (this.partie.enManche) { this.hud.toast('Pas pendant la manche.'); return; } if (this.mode !== 'play' || !this.carte.ouvre()) return; this.mode = 'carte'; this.silence(); this.hud.show(false); this.input.stick.gaz = 0; }
  fermeCarte() { if (this.mode !== 'carte') return; this.carte.ferme(); this.mode = 'play'; this.hud.show(true); }
  /** Pose un écran par-dessus le jeu (ou l'enlève) : le monde continue, mais n'écoute plus le clavier. */
  montre(e: Ecran | null) { this.ecran = e; const I = this.input; document.body.classList.toggle('ecran-plein', !!e); if (e) { this.silence(); I.enabled = false; I.down.clear(); I.unlock(); this.press = null; } else if (this.mode === 'play') { I.enabled = true; if (!this.manette.marque) I.lock(); } }
  private silence() { this.sound.engine(0, 0); this.sound.skid(0); this.sound.embruns(0); this.sound.sousMarin(0); }
  /** at, face, cam : où l'on se tient, où l'on regarde, côté de la caméra (par défaut : ta chambre). */
  openWardrobe(at = this.house.bed.front, face = -Math.PI / 2 - 0.35, cam = -Math.PI / 2 - 0.2) { this.robe(false); this.mode = 'wardrobe'; this.player.stand(); this.input.enabled = false; this.input.unlock(); this.player.orbit = true; this.player.vel.set(0, 0, 0); this.player.warp(at, face); this.player.camYaw = cam; this.player.camPitch = 0.1; this.player.char.play('idle_breathe_01'); this.menu.wardrobe(true, this.look); this.hud.show(false); }
  closeWardrobe() { this.menu.wardrobe(false); this.player.orbit = false; this.save(); this.mode = 'title'; this.play(); }

  sleep() {
    if (this.mode !== 'play') return; this.mode = 'sleep'; this.input.enabled = false; const h = this.clock.hour, night = h > 19 || h < 6, mins = night ? (((7 + 24 - h) % 24) || 24) * 60 : 120;
    this.hud.fade(true, night ? 'Tu dors…' : 'Petite sieste…');
    setTimeout(() => { this.skip(mins, true); this.needs.set('energie', 100); for (const n of ['faim', 'vessie'] as const) this.needs.set(n, Math.max(15, this.needs.get(n))); this.save(); this.hud.fade(false); this.mode = 'play'; this.input.enabled = true; this.hud.toast(night ? 'Bien dormi ! On est ' + this.clock.dayName.toLowerCase() + '.' : 'Ça fait du bien.'); }, 1700);
  }
  skip(mins: number, asleep = false) { if (mins > 30) this.police?.annule(); this.clock.minutes += mins; this.needs.update(mins, asleep ? { energie: 0, plaisir: 0, social: 0.3, faim: 0.6, vessie: 0.6, ...(this.loin ? { faim: 0, vessie: 0, hygiene: 0 } : {}) } : {}); if (asleep) this.needs.add('energie', mins * 0.22); this.npcs.sync(); this.restock(); }
  /** Chaque matin, la nourriture revient. */
  private restock() { if (this.clock.day !== this.foodDay && this.clock.hour >= 5) { this.foodDay = this.clock.day; for (const i of this.things.items) if (i.kind.food && i.eaten && !i.broken) i.restore(); this.shops.restock(); } }

  /** Hors de la ville : l'île, ou la zone de l'aéroport et de l'avion. */
  /** Où l'on est, pour l'IA. */ get ou() { return this.vol?.on ? 'dans l’avion' : this.ile.on ? 'sur l’île du Lagon' : this.autres.mont?.on ? 'à la station de ski de Val-Blanc' : this.autres.jungle?.on ? 'à Ribeira, dans la jungle' : 'en ville, aux Tilleuls'; }
  get loin(): { update(dt: number, live: boolean): void; lieu(p: THREE.Vector3): string; surface(p: THREE.Vector3): Sol; plancher(x: number, z: number): number; arrivee: THREE.Vector3 } | null { return this.vol?.on ? this.vol : this.ile.on ? this.ile : this.la; }
  /** L'eau sous un point, là où l'on est. */ eau(x: number, z: number) { return this.la ? this.la.eau(x, z) : this.ile.eau(x, z); } eclabousse(v: number) { if (this.la) this.la.eclabousse(v); else this.ile.eclabousse(v); }
  private lieu: 'ville' | 'aero' | Loin = 'ville'; private caches: THREE.Object3D[] = [];
  /** Montre un seul endroit : la ville, l'île, ou l'aéroport et l'avion. */
  decor(z: 'ville' | 'aero' | Loin) { if (z !== 'ville') { this.police?.annule(); this.evenements?.arrete(); }
    const S = this.view.scene, L = this.light; if (z === this.lieu) return; if (this.lieu === 'ville') { const garde = new Set<THREE.Object3D>([...this.groupesLoin, ...this.carte.objets, ...this.tel.objets, this.player.char.root, ...this.sky.objets, ...L.objets]); this.caches = S.children.filter((c) => c.visible && !garde.has(c)); this.caches.forEach((c) => (c.visible = false)); } if (z === 'ville') { this.caches.forEach((c) => (c.visible = true)); this.caches = []; }
    this.lieu = z; this.ile.montre(z === 'ile'); this.vol.montre(z === 'aero'); for (const [n, a] of Object.entries(this.autres)) a!.montre(z === n); this.brume(); this.view.camera.far = { ville: 420, ile: 1900, aero: 7000, mont: 3600, jungle: 900 }[z]; this.view.camera.updateProjectionMatrix(); this.allege(z);
  }
  /** Plantages et erreurs, notés sur cet appareil. */ journal = new Journal();
  /** Téléphone : images chargées à l'approche et vidées en partant. */ flux: Flux | null = null;
  /** Attend que les images d'ici soient nettes (4 s au plus). */
  private async nettes(max = 4000) { const F = this.flux; if (!F) return; const t0 = performance.now(); let n = 0; while (performance.now() - t0 < max) { await new Promise((r) => setTimeout(r, 60)); if (F.attente) n = 0; else if (++n > 3) break; } F.purge(); }
  /** Prépare l'affichage pendant l'écran noir, seulement pour ce qui est montré : sinon chaque trajet préparerait aussi les autres endroits, pour rien. */
  private precompile() { const S = this.view.scene, tout = S.children; S.children = tout.filter((c) => c.visible); let p: Promise<unknown>; try { p = this.view.gl.compileAsync(S, this.view.camera); } finally { S.children = tout; } return p.catch(() => null); }
  /** Rend à la carte graphique les images de l'île ou de l'aéroport qu'on vient de quitter ; elles reviennent toutes seules au prochain voyage. */
  private allege(z: 'ville' | 'aero' | Loin) { if (this.flux) return; // au téléphone, c'est le travail de core/flux.ts
    const partis = new Set<THREE.Object3D>([...(z === 'ile' ? [] : this.ile.groupes), ...(z === 'aero' ? [] : this.vol.groupes), ...Object.entries(this.autres).flatMap(([n, a]) => (n === z ? [] : a!.groupes))]), lis = (L: THREE.Object3D[]) => { const T = new Set<THREE.Texture>(); for (const o of L) o.traverse((m) => { const M = (m as THREE.Mesh).material; if (M) for (const x of Array.isArray(M) ? M : [M]) for (const v of Object.values(x)) if ((v as THREE.Texture)?.isTexture && !(v as THREE.Texture).isRenderTargetTexture) T.add(v as THREE.Texture); }); return T; };
    const garde = lis(this.view.scene.children.filter((c) => !partis.has(c))); for (const t of lis([...partis])) if (!garde.has(t)) t.dispose();
  }
  /** Fondu au noir pendant qu'on change d'endroit. */
  async passe(texte: string, f: () => Promise<void> | void, mot = '') {
    this.mode = 'sleep'; this.input.enabled = false; this.input.down.clear(); this.hud.fade(true, texte); const t0 = performance.now(); await new Promise((r) => setTimeout(r, 500));
    try { await f(); this.tick(0.016); await this.precompile(); await this.nettes(); } catch (e) { console.warn(e); mot = ''; this.hud.toast('Le voyage n’a pas marché. Vérifie ta connexion et réessaie.'); }
    await new Promise((r) => setTimeout(r, Math.max(0, 1600 - (performance.now() - t0)))); this.mode = 'play'; this.input.enabled = true; this.save(); this.hud.fade(false); if (mot) this.hud.toast(mot);
  }
  /** Arrive à la maison ou sur la plage. */
  chez(z: 'ville' | Loin) { const p = this.player; p.stand(); this.robe(false); this.decor(z); if (z === 'ville') { this.parole.retour = this.clock.minutes; p.warp(new THREE.Vector3(7.2, 0.05, 13), 0); this.school.conge(); this.npcs.sync(); this.restock(); } else p.warp((this.autres[z] ?? this.ile).arrivee, this.la?.cap ?? 0); p.camYaw = (this.la?.cap ?? 0) + Math.PI; p.camPitch = 0.08; p.zoom = 1; p.char.play('idle_breathe_01', 0); }
  /** Ce qui empêche de partir maintenant, ou null. */ private retenu() { return this.jobs.on ? 'Termine ton service avant de partir.' : this.focus ? 'Termine ce que tu fais avant de partir.' : null; }
  /** Départ payé, depuis l'arrêt de bus ou le téléphone. */
  async pars(ou: Loin) { const D = DESTINATIONS[ou]!, non = this.loin ? 'Rentre d’abord en ville.' : this.partie.enManche ? 'Pas pendant la manche.' : this.retenu(); if (non) { this.hud.toast(non); return; } if (this.money < D.prix) { this.hud.toast(`Il te manque ${D.prix - Math.floor(this.money)} €.`); return; } if (this.cars.mine) this.cars.leave(true); await this.passe(D.route, async () => { await (this.autres[ou] ?? this.ile).prepare(); this.shops.pay(D.prix, 'Voyage : ' + D.nom); this.skip(90); this.chez(ou); }, D.accueil); }
  /** Raccourci du menu pause, pour les essais : une destination tout de suite, ou la maison. */
  async voyage(ou: Loin = 'ile') { const D = DESTINATIONS[ou]!;
    const dehors = !!this.loin; this.play(); if (this.partie.enManche) { this.hud.toast('Pas pendant la manche.'); return; } if (this.jobs.on || this.focus) { this.hud.toast(this.jobs.on ? 'Termine ton service avant de partir.' : 'Termine ce que tu fais avant de partir.'); return; }
    await this.passe(dehors ? 'Retour à la maison…' : D.route, async () => { if (!dehors) await (this.autres[ou] ?? this.ile).prepare(); if (dehors && (this.ile.on || this.vol.data.cote === 'ile')) this.vol.data.billet = false; if (this.vol.on) this.vol.ferme(); this.chez(dehors ? 'ville' : ou); }, dehors ? '' : D.accueil);
  }

  /** Depuis la grande carte : on y est tout de suite (gratuit, pour se balader et essayer). */
  async aller(z: 'ville' | Loin, x: number, z2: number, nom: string) {
    if (this.partie.enManche) { this.hud.toast('Pas pendant la manche.'); return; }
    if (this.jobs.on || this.focus) { this.hud.toast(this.jobs.on ? 'Termine ton service avant de partir.' : 'Termine ce que tu fais avant de partir.'); return; }
    this.fermeCarte(); this.chat.ferme(); this.tel.ferme(); const p = this.player, vole = p.vole, ici = this.vol.on ? null : this.ile.on ? 'ile' : ((Object.entries(this.autres).find(([, a]) => a!.on)?.[0] as Loin | undefined) ?? 'ville');
    p.stand(); if (this.cars.mine) this.cars.leave(true);
    if (ici !== z) await this.passe(z === 'ville' ? 'Retour en ville…' : DESTINATIONS[z]!.route, async () => { if (z !== 'ville') await (this.autres[z] ?? this.ile).prepare(); if (this.ile.on || this.vol.data.cote === 'ile') this.vol.data.billet = false; if (this.vol.on) this.vol.ferme(); this.chez(z); this.arrive(x, z2); });
    else { this.arrive(x, z2); await this.nettes(2500); }
    p.envol(vole); if (nom !== 'Point choisi') this.hud.toast(nom);
  }
  /** La place libre la plus proche du point choisi, les pieds par terre. */
  private arrive(x: number, z: number) {
    const P = this.physics, L = this.loin; P.step(1 / 60);
    for (let r = 0; r < 12; r += 0.6) for (let k = 0; k < (r ? 12 : 1); k++) {
      const px = x + Math.cos(k * 0.524) * r, pz = z + Math.sin(k * 0.524) * r, sol = L ? L.plancher(px, pz) : 0, y = P.groundY(px, pz, sol + 2.4) ?? sol;
      if (y > sol + 2.5 || P.world.intersectionWithShape({ x: px, y: y + 1, z: pz }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.6, 0.3), undefined, groups(0xffff, G.STATIC | G.DOOR | G.PLAYER_WALL))) continue;
      this.player.warp(new THREE.Vector3(px, y + 0.05, pz)); return;
    }
    this.player.warp(new THREE.Vector3(x, (L ? L.plancher(x, z) : 0) + 1.5, z));
  }

  knock(homeId: string) { this.sound.knock(); setTimeout(() => this.homes.of(homeId).knock(), 1100); }

  onTake(i: Item) { if (i.kind.owner) { this.pendingTheft = i; if (!this.npcs.list.some((n) => n.sees(i.aim.clone().setY(1), 18) && n.witness(i))) this.hud.toast("Ce n'est pas à toi… personne ne t'a vu, pour l'instant."); } }
  /** Lancer quelque chose devant des habitants ne passe pas inaperçu. */
  onThrow(i: Item) { this.npcs.noise(i.aim, i, true); }
  /** Un objet volé remis à sa place est pardonné (en partie). */
  private checkReturn() {
    const i = this.pendingTheft; if (!i || i.held) return; if (i.obj.position.distanceTo(i.spawn) < 1.6 && Math.abs(i.body.linvel().y) < 0.1) { this.pendingTheft = null; let k = false; for (const n of this.npcs.list) { const j = n.mem.stole.indexOf(i.id); if (j >= 0) { n.mem.stole.splice(j, 1); n.feel(12); k = true; } } this.hud.toast(k ? 'Tu as rendu ' + i.kind.label + '. On te pardonne à moitié.' : 'Remis à sa place. Ni vu ni connu.'); }
  }

  useHeld() {
    const i = this.player.held; if (!i || this.shops.use(i) || this.jobs.useHeld(i) || this.agenda.use(i)) return; const k = i.kind;
    if (k.food) { this.player.drop(); i.consume(); this.needs.add('faim', k.food); if (k.drink) this.needs.add('vessie', -14); this.sound.eat(); this.hud.toast(k.drink ? 'Ça désaltère.' : 'Miam !'); if (k.drink) setTimeout(() => i.restore(), 60000); }
    else if (k.play === 'ukulele') { this.sound.pluck(Math.floor(Math.random() * 6)); this.needs.add('plaisir', 20); } else if (k.play === 'duck') { this.sound.tone(900, 0.18, 0.12, 'square', 1500); this.needs.add('plaisir', 0.5); }
  }

  // ---------- Boucle ----------
  private loop(t: number) {
    const raw = (t - this.last) / 1000; this.last = t; const dt = Math.min(0.05, Math.max(0.0001, raw)); this.watchSpeed(raw); this.manette.lit(dt); this.tactile.lit(); this.voix.update(); if (TACTILE) this.view.decale(this.mode === 'wardrobe' ? 0.29 : this.chat.ouvert ? 0.2 : 0);
    if (this.mode !== 'title') this.journal.vit(raw, () => ({ lieu: { ville: 'La ville', ile: 'L’île', aero: 'L’aéroport', mont: 'La montagne', jungle: 'La jungle' }[this.lieu], ou: this.hud.lieu, images: this.flux?.etat.mo ?? 0, qualite: this.view.quality, quoi: this.mode === 'sleep' ? 'trajet' : this.ecran ? 'écran ouvert' : this.player.ride ? 'au volant' : this.mode === 'play' ? 'à pied' : this.mode }));
    this.partie?.update(dt);
    if (this.mode === 'title') return; // l'accueil couvre tout : on laisse la carte graphique tranquille
    if (this.mode === 'carte') { this.carte.controls(dt); this.input.endFrame(); return; } // la grande carte cache tout : rien d'autre à dessiner
    this.tick(dt); this.ecran?.maj?.(dt); if (!this.ecran?.opaque) { this.view.render(dt); this.flux?.update(dt, this.player.pos, this.mode === 'sleep'); } this.input.endFrame();
  }
  /** Si l'ordinateur peine, on propose de baisser la qualité (sans l'imposer). */
  private retard = 0;
  /** Physique : une image sur deux quand rien ne bouge près de toi. Renvoie vrai si elle a avancé. */
  private calme(dt: number) {
    this.retard += dt; const p = this.player, vif = !!p.held || !!p.ride || p.running || this.loin || this.things.items.some((i) => !i.fixed && !i.held && !i.body.isSleeping() && i.aim.distanceTo(p.pos) < 14); if (!vif && this.retard < 0.024) { p.recale(); return false; } this.physics.step(Math.min(0.1, this.retard), !vif); this.retard = 0; return true;
  }
  private watchSpeed(raw: number) { if (this.mode !== 'play') return; this.view.mesure(raw); this.frames++; if (raw > 0.045) this.slow++; if (this.frames >= 300) { if (this.slow > 180 && this.view.quality !== 'basse') this.hud.toast('Le jeu rame ? Baisse la qualité graphique dans le menu (Échap).'); this.frames = this.slow = 0; if (performance.now() > 60000) this.frames = -5000; } }

  tick(dt: number, force = false) {
    this.frame++; const live = this.mode === 'play' || force, p = this.player;
    if (live) { if (!this.aPlusieurs) { this.clock.update(dt); this.needs.update(dt * this.clock.speed, { ...(p.running ? { energie: 3 } : {}), ...(this.loin ? { faim: 0, vessie: 0, hygiene: 0 } : {}) }); this.restock(); } if (this.loin) { this.school.conge(); if (this.ile.on || this.la) this.hud.money('', false); } else { this.school.update(dt); this.shops.update(dt); this.resto.update(dt); this.jobs.update(dt); this.agenda.update(dt); } this.controls(); }
    if (this.mode === 'title') { this.yaw += dt; }
    if (live || this.mode === 'wardrobe') { const ville = live && !this.loin, seul = !this.aPlusieurs; if (ville) { this.cars.update(dt); this.figurants.update(dt); this.docteur.update(dt); this.cuistot.update(dt); this.artisan.update(dt); this.trafic.update(dt); if (seul) { this.police.update(dt); this.evenements.update(dt); this.braquage.update(dt); } } else if (live && this.ile.on) this.ile.engins?.update(dt); else if (live) this.la?.avant(dt); p.update(dt); if (ville) { this.jobs.drape(); this.cuistot.drape(); for (const d of this.things.doors) d.update(dt); this.npcs.update(dt); } if (this.calme(dt)) this.things.update(dt, p.pos); if (live && seul) { this.mission.update(dt); this.rencontre.update(dt); this.couple.update(dt); this.destins.update(dt); } }
    this.cachettes.update(dt); p.updateCamera(dt); this.room = roomAt(p.pos.x, p.pos.z, this.house.bath.on ? 0.09 : p.pos.y);
    if (this.inRobe && !this.room) { this.robe(false); this.hud.toast('Tu te rhabilles avant de sortir.'); }
    if (this.tri && !this.loin) { this.tri.update(dt, this.view.camera, !this.room); this.finesses.update(this.view.camera.position); }
    const inside = !!this.room; if (inside !== this.inside) { this.inside = inside; this.bindChar(p.char.mats, inside); }
    this.temps(dt, inside); this.sky.dedans = inside; this.sky.update(this.clock.hour, this.clock.minutes, dt, p.pos); this.light.update(dt, this.view.camera.position, inside, this.clock.hour); if (this.loin) this.loin.update(dt, live); else { this.house.update(dt); this.house.detail(p.pos); this.homes.update(dt); this.town.update(dt); this.street.update(dt, this.clock.hour); }
    if (this.house.music.on && inside) this.needs.add('plaisir', dt * 10); if (p.state === 'sit' && ((this.house.tv.on && this.room?.name === 'Salon'))) this.needs.add('plaisir', dt * 10); if (p.state === 'sit' || p.state === 'lie') this.needs.add('energie', dt * 3);
    const md = p.pos.distanceTo(this.house.music.pos); this.radio.update(dt); if (this.input.hit('KeyB') && this.cars.mine) this.radio.bascule(); this.sound.update(dt, this.clock.hour, inside, Math.max(this.radio.musique, this.house.music.on ? Math.max(0, 1 - md / 11) : 0), this.sky.cloud);
    if (!this.aPlusieurs) { this.besoins.update(dt); this.defis.update(dt); if (live) this.carriere.update(); } if (live) this.ordi.update(dt); if (this.input.hit('KeyJ')) this.tel.missions(); this.hud.setPlace(this.room?.name ?? this.loin?.lieu(p.pos) ?? placeName(p.pos.x, p.pos.z)); this.hud.update(dt, this.clock, this.needs, this.view.camera, p.pos); if (live) { this.carte.update(dt); this.tel.update(dt); }
    if (live && (this.saveT += dt) > (this.journal.recents ? 8 : 20)) { this.saveT = 0; this.save(); }
    if (this.frame % 30 === 0) this.checkReturn();
  }

  private temps(dt: number, inside: boolean) {
    const d = this.clock.day, h = this.clock.hour, ile: Climat = this.mont.on ? 'mont' : this.jungle.on ? 'jungle' : !!this.loin, M = this.meteo, avion = this.loin === this.vol; this.mouille = avion ? 0 : M.pluie(d, h, ile); this.sky.temps = avion ? null : M.ciel(d, h, ile);
    this.hud.temps = avion ? '' : `${M.degres(d, h, ile)} °C  ·  ${M.nom(M.maintenant(d, h, ile), ile)}`; const neige = this.mont.on; this.pluie.update(dt, this.view.camera.position, neige || inside || this.ile.engins?.sousMarin ? 0 : this.mouille); this.flocons.update(dt, this.view.camera, this.view.gl.domElement.height, neige && !inside ? this.mouille : 0, 0.18 + Math.min(1, this.sky.sun.intensity / 3) * 0.75); if (neige) (this.view.scene.fog as THREE.FogExp2).density = 0.00042 + this.mouille * 0.0026; this.sound.pluie(neige ? 0 : this.mouille * (inside ? 0.3 : 1));
    if (this.mouille > 0.5 && M.jour(d, ile).temps === 'orage' && (this.eclair -= dt) < 0) { this.eclair = 9 + Math.random() * 18; this.sound.tonnerre(inside ? 0.35 : 0.9); }
  }

  private controls() {
    const I = this.input, p = this.player; if (this.ecran) { this.target = null; this.press = null; return; } if (this.house.bath.on) { this.target = null; this.press = null; this.house.bath.controls(); if (I.hitRaw('Escape') && this.mode === 'play') this.pause(); return; }
    this.hud.root.classList.toggle('calme', !!this.focus); if (this.focus) { this.target = null; this.press = null; this.focus.controls(); if (I.hitRaw('Escape') && this.mode === 'play') this.pause(); return; }
    if (this.chat.ouvert) { this.target = null; this.press = null; this.chat.controls(); return; }
    // Celui qui compte attend, les yeux fermés
    if (this.partie.chercheur && this.partie.E.phase === 'cache') { this.target = null; this.press = null; this.hud.setAim(false); this.hud.setKeys([]); if (I.hitRaw('Escape') && this.mode === 'play') this.pause(); return; }
    // Caché : un seul geste, sortir
    if (this.cachettes.dedans) { this.target = this.cachettes.bouton(null); this.press = null; this.hud.setAim(false); this.hud.setKeys(this.tactile.on ? [] : [['E', 'Sortir']]); if (I.hit('Mouse0') || I.hit('KeyE')) this.cachettes.sors(); if (I.hitRaw('Escape') && this.mode === 'play') this.pause(); return; }
    if (I.hit('Enter') || I.hit('NumpadEnter')) { const n = this.chat.proche; if (n && !this.tel.ouvert && !p.ride) { this.chat.ouvre(n); return; } }
    if (I.hit('KeyM') && !this.tel.vise) { this.tel.ferme(); this.ouvreCarte(); return; }
    if (this.tel.ouvert) { this.target = null; this.press = null; this.hud.setAim(false); this.hud.setKeys([]); this.tel.controls(); if (I.hitRaw('Escape') && this.mode === 'play') this.pause(); return; } if (I.hit('KeyT')) { this.tel.ouvre(); return; }
    this.target = p.ride ? null : this.partie.bouton(this.cachettes.bouton(this.findTarget()));
    const heavy = p.held || !p.free ? null : this.aimFurniture(); this.hud.setAim(!!this.target || !!heavy);
    if (!this.tipped && p.free && (heavy || this.target?.on)) { this.tipped = true; this.hud.toast('Garde le clic appuyé sur un meuble pour le soulever.'); }
    // Clic : on agit sur ce que vise le point. Objet en main : clic = poser, clic droit = lancer. E reste possible.
    // Meuble : clic = le soulever. S'il a déjà une action (s'asseoir, allumer...), clic court = l'action, clic long = le soulever.
    if (this.press) {
      this.press.t += 1; const P = this.press, long = (P.mouse ? I.clickMs : performance.now() - P.at) > 380;
      if (long) { this.press = null; p.take(P.lift); } else if (!I.is('Mouse0', 'KeyE')) { this.press = null; P.tap.use(); }
    }
    else if (this.house.washing && (I.hit('Mouse0') || I.hit('KeyE'))) p.hurry();
    else if (p.ride) { if (I.hit('KeyE')) p.pilote?.leave(); }
    else if (I.hit('Mouse2') && p.held) p.drop(true);
    else if ((I.hit('Mouse0') || I.hit('KeyE')) && !p.held && this.target?.on && p.free && !this.target.on.held && !this.target.on.eaten) this.press = { mouse: I.hit('Mouse0'), at: performance.now(), t: 0, tap: this.target, lift: this.target.on };
    else if ((I.hit('Mouse0') || I.hit('KeyE')) && !this.target && heavy) p.take(heavy);
    else if (I.hit('Mouse0') || I.hit('KeyE')) { if (p.held) { if (this.target && !this.target.id.startsWith('objet-')) this.target.use(); else p.drop(); } else if (this.target) this.target.use(); else if (I.hit('KeyE') && (p.state === 'sit' || p.state === 'lie')) p.getUp(); }
    if (I.hit('KeyR')) p.rotateHeld();
    if (I.hit('KeyG') && this.settings.superman === 'oui' && !this.jobs.on && !this.partie.enManche) p.envol();
    if (I.hit('KeyF')) { if (p.state === 'lie') this.sleep(); else if (p.held || !this.la?.touche()) this.useHeld(); }
    if (I.hitRaw('Escape') && this.mode === 'play') this.pause();
    const k: [string, string][] = []; const h = p.held;
    if (this.settings.superman === 'oui' && !this.tactile.on && !this.partie.enManche) k.push(['G', p.vole ? 'Atterrir' : 'Voler']);
    if (p.state === 'lie') k.push(['F', 'Dormir'], ['E', 'Se lever']); else if (p.state === 'sit') { if (!p.retenu) k.push(['E', 'Se lever']); } else if (p.ride) k.push(...(p.pilote?.touches ?? []));
    else if (this.house.washing) k.push(['E', 'Sortir de la douche']);
    else if (!h && this.la?.aides.length) k.push(...this.la.aides);
    else if (h) { k.push(['Clic', 'Poser'], ['Clic droit', 'Lancer'], ['R', 'Tourner']); if (h.vente?.sac?.length) k.push(['F', 'Sortir un article']); if (h.id === 'classeur') k.push(['F', 'Ouvrir l’agenda']); if (h.id.startsWith('colis-')) k.push(['F', 'Lire l’étiquette']); if (h.kind.food) k.push(['F', h.kind.drink ? 'Boire' : 'Manger']); if (h.kind.play) k.push(['F', 'Jouer']); } const voisin = this.chat.proche; if (voisin && !p.ride) k.push(['Entrée', `Écrire à ${voisin.mem.talks ? voisin.p.name : 'cette personne'}`]); this.hud.setKeys(k);
  }

  /** Progrès des destinations pas encore construites. */ sejours: Partial<Record<Loin, unknown>> = {};
  /** Pêche gardée tant que l'île n'est pas chargée. */ private ancienne: SaveData['peche'];
  private tipped = false;
  private press: { mouse: boolean; at: number; t: number; tap: Interactable; lift: Item } | null = null;
  /** Le meuble exactement sous le point, à portée de bras. */
  private aimFurniture(): Item | null {
    const p = this.player, cam = this.view.camera.position, h = this.physics.pick(cam, p.camDir(), 5, (c) => !!this.things.byCollider(c)?.ghost); if (!h) return null;
    const i = this.things.byCollider(h.handle); if (!i || !i.heavy || i.eaten) return null; const at = cam.clone().addScaledVector(p.camDir(), h.d); return Math.hypot(at.x - p.pos.x, at.z - p.pos.z) < 1.5 && at.y < p.pos.y + 2.4 ? i : null;
  }

  /** Taille (en mètres) de la zone à viser autour de chaque chose. */
  private aimSize(t: Interactable) {
    const id = t.id; if (id.startsWith('objet-')) return Math.max(0.09, this.things.items.find((i) => 'objet-' + i.id === id)?.radius ?? 0.1);
    if (/^(lampe-|robinet-|chasse)/.test(id)) return 0.1; if (id.startsWith('rideau')) return 0.25; if (/^(lit|armoire)/.test(id)) return 0.8; if (id === 'rayon') return 0.12; if (/^caisse-/.test(id)) return 0.3; if (id !== 'vol-bagage' && /^(porte-|palier-|frigo|toquer-|npc-|voisin-bonjour-|tv|douche|banc|limite|navette-|vol-|assise-serviette|assise-echelle|assise-bord)/.test(id)) return 0.5; if (id === 'vol-bagage') return 0.42; if (id === 'cannes' || id === 'cuisine-hotel' || id.startsWith('fiche-')) return 0.55; if (/^(demarche-|outils-|blouse)/.test(id)) return 0.35; if (id === 'coffre') return 0.7; if (/^(plan-travail|four-pain|paniers-pain|poste-caisse|tablier-)/.test(id)) return 0.35; if (id.startsWith('livrer-')) return 0.6; if (id.startsWith('voiture-') || id.startsWith('engin-')) return 0.75; if (id.startsWith('assise-') || id.startsWith('toilettes')) return 0.35;
    return 0.22;
  }

  /** Choisit la chose que tu regardes, à portée de main, sans mur entre les deux. */
  findTarget() {
    const p = this.player, cam = this.view.camera, look = p.camDir(), chest = p.pos.clone(); chest.y += p.state === 'lie' ? 0.6 : 1.15; let best: Interactable | null = null, score = Infinity;
    const found: [number, Interactable][] = []; for (const t of this.things.list) { const d = Math.hypot(t.pos.x - chest.x, t.pos.z - chest.z), dy = Math.abs(t.pos.y - chest.y), reach = t.reach ?? 1.7; if (d > reach || dy > 1.35) continue; if (d > 0.45 && (t.pos.x - chest.x) * look.x + (t.pos.z - chest.z) * look.z < -0.1) continue; /* derrière toi */ const to = t.pos.clone().sub(cam.position), l = to.length(), a = Math.acos(THREE.MathUtils.clamp(to.dot(look) / l, -1, 1)); const size = this.aimSize(t) * (this.manette.marque ? 1.4 : TACTILE ? 1.8 : 1), max = Math.atan2(size, l) + 0.035; if (a > max) continue; const s = a / max + size * 1.5; // à égalité, le plus petit gagne
      if (s < score && t.label()) found.push([s, t]); }
    found.sort((a, b) => a[0] - b[0]);
    for (const [s, t] of found) { if (t.sight !== false) { const d = t.pos.clone().sub(chest), l = d.length(), r = this.physics.ray(chest, d.normalize(), l, 1); if (r !== null && r < l - 0.38) continue; } best = t; score = s; break; }
    return best;
  }

  // ---------- Sauvegarde ----------
  save() {
    if (this.noSave || this.mode === 'title') return; const p = this.player, out = this.ile.on ? this.ile.repli(p.safePos) : p.safePos;
    Save.write({ v: 3, carriere: this.carriere.data, defis: this.defis.data, ile: this.ile.on || undefined, ailleurs: (Object.entries(this.autres).find(([, a]) => a!.on)?.[0] as Loin | undefined), sejours: { ...this.sejours, ...Object.fromEntries(Object.entries(this.autres).filter(([, a]) => a!.pret).map(([n, a]) => [n, a!.donnees()])) }, voyage: this.vol.data, peche: this.ile.peche ? { seau: this.ile.peche.data, plats: this.ile.hotel.cuisine?.data ?? [] } : this.ancienne, minutes: this.clock.minutes, money: this.money, look: this.shops.saved, magasin: this.shops.save(), needs: this.needs.v, pos: [out.x, out.y, out.z], facing: p.facing, foodDay: this.foodDay, ecole: this.school.data, metiers: this.jobs.data, telephone: this.tel.data, mission: this.mission.data, rencontre: this.rencontre.data, couple: this.couple.data, destins: this.destins.data, meteo: this.meteo.data.graine, cars: this.cars.save(), lamps: Object.fromEntries(this.light.lamps.filter((l) => !l.auto).map((l) => [l.id, l.on])), doors: Object.fromEntries(this.things.doors.filter((d) => !d.locked).map((d) => [d.id, d.target])), items: Object.fromEntries(this.things.items.filter((i) => !i.fixed).map((i) => [i.id, { p: i.obj.position.toArray(), q: i.obj.quaternion.toArray(), eaten: i.eaten, broken: i.broken }])), people: Object.fromEntries(this.npcs.list.map((n) => [n.p.id, n.mem])) });
  }
  private load(s: SaveData) {
    const at = s.pos && roomAt(s.pos[0], s.pos[2], s.pos[1]); if (s.old && !(at && at.name !== '' && !GUEST_ROOMS.includes(at))) s.pos = null;
    this.clock.minutes = s.minutes; this.money = s.money; this.foodDay = s.foodDay; if (s.ecole) Object.assign(this.school.data, s.ecole); if (s.metiers) Object.assign(this.jobs.data, s.metiers); this.tel.load(s.telephone); this.defis.load(s.defis); this.carriere.load(s.carriere); if (s.mission) Object.assign(this.mission.data, s.mission); if (s.rencontre) Object.assign(this.rencontre.data, s.rencontre); if (s.couple) this.couple.data = s.couple; if (s.destins) this.destins.data = s.destins; if (s.meteo) this.meteo.data.graine = s.meteo; Object.assign(this.needs.v, s.needs); if (s.pos) { this.player.warp(new THREE.Vector3(...s.pos).add(new THREE.Vector3(0, 0.03, 0)), s.facing); this.player.camYaw = s.facing + Math.PI; this.player.char.play('idle_breathe_01', 0); } else this.wakeInBed();
    for (const l of this.light.lamps) if (l.id in s.lamps) l.on = s.lamps[l.id]; this.house.tv.on = !!s.lamps.tv; for (const d of this.things.doors) if (d.id in s.doors && !s.old) d.set(s.doors[d.id]);
    this.shops.load(s.magasin); for (const i of this.things.items) { const k = s.items[i.id]; if (!k || (s.old && (i.kind.owner || this.homes.inside(new THREE.Vector3(...(k.p as [number, number, number])))))) continue; if (i.fixed) i.free(); i.place(new THREE.Vector3(...(k.p as [number, number, number])), new THREE.Quaternion(...(k.q as [number, number, number, number]))); if (k.eaten) { i.broken = !!k.broken; if (i.broken) i.kind.onBreak?.(); i.consume(); } } for (const n of this.npcs.list) if (s.people[n.p.id]) { n.mem = s.people[n.p.id]; if (n.mem.tenue) this.chat.demandes.vetir(n, n.mem.tenue); }
    this.cars.load(s.cars); this.homes.welcome(); this.sejours = s.sejours ?? {}; for (const [n, a] of Object.entries(this.autres)) if (a!.pret && this.sejours[n as Loin]) a!.charge(this.sejours[n as Loin]); this.ancienne = s.peche; if (s.peche && this.ile.peche) { this.ile.peche.load(s.peche.seau); this.ile.hotel.cuisine?.load(s.peche.plats); }
    this.pendingTheft = this.things.items.find((i) => i.kind.owner && i.obj.position.distanceTo(i.spawn) > 1.6) ?? null;
  }
}
