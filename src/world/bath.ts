// La douche à la main : vue à la première personne, on ne voit que les mains et les avant-bras.
// Régler l'eau, prendre le savon ou le shampoing, frotter chaque partie, rincer.
import * as THREE from 'three';
import type { Builder } from './builder';
import type { House } from './house';
import type { Things } from './things';
import type { Game } from '../game';

type Zone = 'cheveux' | 'visage' | 'epaules' | 'gauche' | 'droit' | 'pieds';
const ZONES: { id: Zone; name: string; de: string; /** Zone visée : gauche, haut, avant par rapport aux yeux. */ at: [number, number, number]; size: number }[] = [
  { id: 'cheveux', name: 'les cheveux', de: 'tes cheveux', at: [0, 0.6, 0.35], size: 0.3 }, { id: 'visage', name: 'le visage', de: 'ton visage', at: [0, 0.06, 0.5], size: 0.13 },
  { id: 'epaules', name: 'le cou et les épaules', de: 'tes épaules', at: [-0.42, -0.12, 0.26], size: 0.2 }, { id: 'gauche', name: 'le bras gauche', de: 'ton bras gauche', at: [0.17, -0.42, 0.34], size: 0.13 },
  { id: 'droit', name: 'le bras droit', de: 'ton bras droit', at: [-0.17, -0.42, 0.34], size: 0.13 }, { id: 'pieds', name: 'les pieds', de: 'tes pieds', at: [0, -1.45, 0.16], size: 0.55 },
];
type Aim = { size: number; pos: THREE.Vector3; label: string; use?: () => void; zone?: (typeof ZONES)[number] };
const X = 12.4, Z = -2.5, LEVEL = [0, 0.5, 1];

export class Bath {
  on = false; hot = 0; cold = 0; private tool: 'savon' | 'shampoing' | null = null; private foam!: Record<Zone, number>; private clean!: Record<Zone, number>; private wet = 0; private t = 0; private crouch = 0; private rub: Aim['zone'] | null = null; private aim: Aim | null = null; private base = 0; private told = ''; private sound = 0; private heat = 0;
  private knobs: THREE.Object3D[] = []; private soap!: THREE.Object3D; private bottle!: THREE.Object3D; private soapAt = new THREE.Vector3(12.62, 1.27, -2.93); private bottleAt = new THREE.Vector3(12.78, 1.255, -2.93); private suds!: THREE.Mesh; private dab!: THREE.Mesh; private rain!: THREE.LineSegments; private fall: { a: number; r: number; y: number; v: number; l: number }[] = []; private rest = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  constructor(private g: Game, private t0: Things, private house: House) {}
  get flow() { return Math.min(1, this.hot + this.cold); }
  /** 0 = glacée, 1 = brûlante. */
  get temp() { return this.flow ? this.hot / (this.hot + this.cold) : 0.5; }

  /** Robinets, savon et shampoing (toujours visibles dans la cabine). */
  build(b: Builder) {
    const A = this.t0.assets, h = this.house, chrome = A.plain('#d5d7d9', 0.12, 1, true); this.reset();
    b.box(chrome, 12.96, 1.16, Z, 0.035, 0.05, 0.36); for (const [i, c] of ['#c9372c', '#2f6fc2'].entries()) { const k = new THREE.Group(), z = Z + (i ? 0.13 : -0.13), add = (g: THREE.BufferGeometry, m: THREE.Material, x: number) => { g.rotateZ(Math.PI / 2); const n = new THREE.Mesh(g, m); n.position.x = x; n.castShadow = true; k.add(n); }; add(new THREE.CylinderGeometry(0.03, 0.034, 0.05, 20), chrome, -0.02); add(new THREE.CylinderGeometry(0.013, 0.013, 0.004, 16), A.plain(c, 0.4, 0, true), -0.047); for (const r of [0, Math.PI / 2]) { const n = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.1, 0.016), chrome); n.rotation.x = r; n.position.x = -0.026; k.add(n); } k.position.set(12.945, 1.16, z); this.t0.scene.add(k); this.knobs.push(k); }
    b.box(A.plain('#dfe8ea', 0.1, 0, true), 12.7, 1.24, -2.93, 0.36, 0.014, 0.11); for (const x of [12.55, 12.85]) b.box(chrome, x, 1.228, -2.95, 0.012, 0.03, 0.08);
    const s = new THREE.CapsuleGeometry(0.024, 0.036, 6, 16); s.rotateZ(Math.PI / 2); s.scale(1, 0.62, 1.15); this.soap = h.mesh(s, A.plain('#f1e4c3', 0.35, 0, true), 0, 0, 0); this.soap.position.copy(this.soapAt);
    this.bottle = new THREE.Group(); for (const [r, l, y, c] of [[0.03, 0.14, 0.07, '#3f8a72'], [0.0305, 0.06, 0.075, '#f3efe2'], [0.014, 0.03, 0.155, '#f3efe2']] as const) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 22), A.plain(c, 0.35, 0, true)); m.position.y = y; m.castShadow = true; this.bottle.add(m); } this.bottle.position.copy(this.bottleAt); this.t0.scene.add(this.bottle);
    this.dab = h.mesh(new THREE.SphereGeometry(0.022, 14, 10), A.plain('#e9f6ee', 0.3, 0, true), 0, 0, 0); this.dab.visible = false;
    // Filets d'eau, vus de près
    for (let i = 0; i < 420; i++) this.fall.push({ a: Math.random() * 6.283, r: 0.02 + Math.sqrt(Math.random()) * 0.085, y: Math.random() * 1.95, v: 4.2 + Math.random() * 1.6, l: 0.05 + Math.random() * 0.09 }); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(420 * 6), 3)); this.rain = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#e6f3f8', transparent: true, opacity: 0.5, depthWrite: false })); this.rain.frustumCulled = false; this.rain.visible = false; this.t0.scene.add(this.rain);
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; for (let i = 0; i < 700; i++) { const a = Math.random() * 7, r = Math.sqrt(Math.random()) * 112 * (0.75 + 0.25 * Math.sin(a * 3)), q = 2 + Math.random() * 9; x.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.5})`; x.beginPath(); x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, q, 0, 7); x.fill(); } const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, roughness: 0.5 }); A.insideMats.add(m); this.suds = h.mesh(new THREE.PlaneGeometry(0.8, 0.8), m, 12.5, 0.086, Z, 0, -Math.PI / 2); this.suds.castShadow = false; this.suds.visible = false;
  }
  private reset() { this.foam = { cheveux: 0, visage: 0, epaules: 0, gauche: 0, droit: 0, pieds: 0 }; this.clean = { ...this.foam }; this.hot = this.cold = this.wet = this.t = this.crouch = 0; this.tool = this.rub = this.aim = null; this.told = ''; }

  start() {
    const p = this.g.player; if (!p.free) return; p.drop(); this.reset(); this.on = true; this.base = this.g.needs.get('hygiene'); this.g.robe(false); this.t0.sound.whoosh();
    p.warp(new THREE.Vector3(X - 0.04, 0.09, Z), Math.PI / 2); p.timed('idle_breathe_01', 1e9, () => {}); p.char.armsOnly(true); p.camYaw = -Math.PI / 2; p.camPitch = 0.42; this.rest.l.copy(this.at(0.2, -0.5, 0.3)); this.rest.r.copy(this.at(-0.2, -0.5, 0.3)); p.gestures = (dt) => this.move(dt); p.view = (dt, cam) => this.look(dt, cam); this.g.hud.toast('Ouvre l’eau : robinet rouge pour le chaud, bleu pour le froid.');
  }
  /** Range tout. nice = sortie normale, en peignoir. */
  stop(nice = true) {
    if (!this.on) return; this.on = false; const p = this.g.player, dirty = ZONES.some((z) => this.foam[z.id] > 0.15), n = ZONES.filter((z) => this.clean[z.id] >= 1).length; this.hot = this.cold = 0; this.house.waterChanged(); this.knobs.forEach((k) => (k.rotation.x = 0)); this.soap.visible = true; this.soap.position.copy(this.soapAt); this.soap.rotation.set(0, 0, 0); this.bottle.position.copy(this.bottleAt); this.bottle.rotation.set(0, 0, 0); this.dab.visible = this.suds.visible = false; this.rain.visible = false; this.house.shower.steam.on = false;
    p.gestures = p.view = p.char.lookAt = null; p.char.reach.l = p.char.reach.r = null; p.char.armsOnly(false); this.g.hud.dial(''); if (!nice) return;
    p.stand(); this.g.robe(true); p.warp(new THREE.Vector3(11.4, 0.02, -1.5), 0.4); p.camYaw = 0.4 + Math.PI; p.camPitch = 0.15; this.t0.sound.whoosh();
    this.g.hud.toast(dirty ? 'Tu as encore de la mousse, tant pis pour la serviette.' : n === 6 ? 'Propre de la tête aux pieds ! Ton armoire est dans ta chambre pour te rhabiller.' : n ? 'Ça fait du bien. Ton armoire est dans ta chambre pour te rhabiller.' : 'Une douche sans savon, ça mouille.');
  }

  private get eyes() { return 0.09 + 1.58 * this.g.player.char.look.height; }
  /** Point repéré depuis les yeux : gauche, haut, avant (face au mur du robinet). */
  private at(l: number, u: number, f: number) { return new THREE.Vector3(X + f, this.eyes + u, Z - l); }
  private turnTap(hot: boolean) { const k = hot ? 'hot' : 'cold'; this[k] = LEVEL[(LEVEL.indexOf(this[k]) + 1) % 3]; this.t0.sound.click(); this.house.waterChanged(); this.told = ''; }
  private tapLabel(hot: boolean) { const v = hot ? this.hot : this.cold; return `Eau ${hot ? 'chaude' : 'froide'} : ${v === 0 ? 'ouvrir' : v === 0.5 ? 'à fond' : 'fermer'}`; }
  private targets(): Aim[] {
    const take = (k: 'savon' | 'shampoing', n: string): Aim => ({ size: 0.05, pos: (k === 'savon' ? this.soapAt : this.bottleAt).clone().add(new THREE.Vector3(0, k === 'savon' ? 0 : 0.08, 0)), label: (this.tool === k ? 'Reposer ' : 'Prendre ') + n, use: () => { this.tool = this.tool === k ? null : k; this.t0.sound.pick(); } });
    return [{ size: 0.07, pos: this.knobs[0].position, label: this.tapLabel(true), use: () => this.turnTap(true) }, { size: 0.07, pos: this.knobs[1].position, label: this.tapLabel(false), use: () => this.turnTap(false) }, take('savon', 'le savon'), take('shampoing', 'du shampoing'),
      ...ZONES.map((z) => ({ size: z.size, pos: this.at(...z.at), zone: z, label: this.todo(z) }))];
  }
  private right(z: Aim['zone']) { return z!.id === 'cheveux' ? this.tool === 'shampoing' : this.tool === 'savon'; }
  private todo(z: NonNullable<Aim['zone']>) { const f = this.foam[z.id], d = this.clean[z.id] >= 1; return this.right(z) && f < 1 ? (z.id === 'cheveux' ? 'Shampouiner ' : 'Savonner ') + z.name : f > 0.02 ? 'Rincer ' + z.name : d ? z.name[0].toUpperCase() + z.name.slice(1) + ' : propre' : 'Mouiller ' + z.name; }

  /** Souris et clavier pendant la douche. */
  controls() {
    const I = this.g.input, p = this.g.player, d = p.camDir(), eye = this.g.view.camera.position; let best: Aim | null = null, score = 1;
    if (!this.rub) { for (const t of this.targets()) { const to = t.pos.clone().sub(eye), l = to.length(), a = Math.acos(THREE.MathUtils.clamp(to.dot(d) / l, -1, 1)) / (Math.atan2(t.size, l) + 0.03); if (a < score) { score = a; best = t; } } this.aim = best; }
    const a = this.aim, held = I.is('Mouse0', 'KeyE'); this.g.hud.setAim(!!a);
    if ((I.hit('Mouse0') || I.hit('KeyE')) && a?.use) a.use(); else if (held && a?.zone) { if (!this.rub) this.advise(a.zone); this.rub = a.zone; } else this.rub = null;
    if (I.hit('KeyF') || I.hit('Mouse2')) { if (I.hit('KeyF')) { this.stop(); return; } this.tool = null; }
    const k: [string, string][] = []; if (a) k.push([a.use ? 'Clic' : 'Clic maintenu', a.zone ? this.todo(a.zone) : a.label]); k.push(['F', 'Sortir']); this.g.hud.setKeys(k); const n = ZONES.filter((z) => this.clean[z.id] >= 1).length; this.g.hud.dial(n + ' / 6 propres');
  }
  private advise(z: NonNullable<Aim['zone']>) { const H = this.g.hud; if (!this.flow && this.wet < 0.3) H.hint('Ouvre l’eau d’abord.'); else if (!this.right(z) && this.foam[z.id] < 0.02 && this.clean[z.id] < 1) H.hint(z.id === 'cheveux' ? 'Il faut du shampoing : il est sur l’étagère, à gauche.' : 'Il faut du savon : il est sur l’étagère, à gauche.'); }

  /** Mains, mousse, rinçage. Appelé avant l'animation du personnage. */
  private move(dt: number) {
    const p = this.g.player, C = p.char, t = (this.t += dt), S = this.t0.sound, z = this.rub; this.crouch += ((z?.id === 'pieds' ? 1 : 0) - this.crouch) * (1 - Math.exp(-dt * 5)); p.pos.y = 0.09 - this.crouch * 0.62;
    const flow = this.flow, T = this.temp; this.wet = THREE.MathUtils.clamp(this.wet + dt * (flow ? flow * 0.9 : -0.02), 0, 1); const cold = flow && T < 0.3 ? 1 : 0, burn = flow && T > 0.85 ? 1 : 0;
    if (t > 1 && flow && this.wet > 0.35) { const s = cold ? 'froid' : burn ? 'chaud' : 'bon'; if (s !== this.told) { this.told = s; this.g.hud.toast(cold ? 'Brrr, elle est glacée !' : burn ? 'Aïe, c’est brûlant ! Ajoute de l’eau froide.' : 'Mmh, elle est parfaite.'); } this.g.needs.add('plaisir', dt * (cold || burn ? -0.5 : 0.5)); }
    // Frotter : fait mousser si on a le bon produit, sinon rince
    if (z) { const f = this.foam, i = z.id; if (this.right(z)) { if (this.wet > 0.3 && f[i] < 1) f[i] = Math.min(1, f[i] + dt * 0.55); } else if (flow) this.rinse(i, dt * 0.75); if ((this.sound -= dt) < 0) { this.sound = 0.34; if (flow) S.splash(); else S.brush(0.6); } }
    if (flow) for (const k of ZONES) if (k !== z) this.rinse(k.id, dt * 0.05 * flow); if (this.tool === 'shampoing' && this.foam.cheveux >= 1) this.tool = null;
    // Position des mains : au repos devant soi, ou en train de frotter
    const w = Math.sin(t * 7.5), v = Math.cos(t * 7.5), shiver = cold ? Math.sin(t * 61) * 0.006 : 0, off = THREE.MathUtils.clamp(-(p.camYaw + Math.PI / 2), -0.7, 0.7), turn = (l: number, u: number, f: number) => { const c = Math.cos(off), s = Math.sin(off); return this.at(l * c - f * s, u, f * c + l * s); };
    let L = turn(0.2, -0.47 + Math.sin(t * 1.3) * 0.006, 0.31), R = turn(-0.2, -0.47 + Math.sin(t * 1.3 + 1) * 0.006, 0.31); const el = C.joint('Bip01_L_Forearm'), hl = C.joint('Bip01_L_Hand'), er = C.joint('Bip01_R_Forearm'), hr = C.joint('Bip01_R_Hand');
    if (z?.id === 'cheveux') { L = this.at(0.1 + v * 0.03, 0.13 + w * 0.025, 0.1 + v * 0.04); R = this.at(-0.1 + w * 0.03, 0.13 + v * 0.025, 0.1 - v * 0.04); } else if (z?.id === 'visage') { L = this.at(0.09 + v * 0.015, -0.16 + w * 0.045, 0.2); R = this.at(-0.09 - v * 0.015, -0.16 + w * 0.045, 0.2); }
    else if (z?.id === 'epaules') { L = this.at(-0.14 + v * 0.05, -0.2 + w * 0.04, 0.2); R = turn(-0.24, -0.5, 0.26); } else if (z?.id === 'gauche') { L = this.at(0.1, -0.36, 0.38); R = el.clone().lerp(hl, 0.55 + w * 0.35).add(new THREE.Vector3(-0.06, 0.06, 0.13)); } else if (z?.id === 'droit') { R = this.at(-0.1, -0.36, 0.38); L = er.clone().lerp(hr, 0.55 + w * 0.35).add(new THREE.Vector3(-0.06, 0.06, -0.13)); }
    else if (z?.id === 'pieds') { L = this.at(0.13, -1.12 + w * 0.05, 0.3 + v * 0.05); R = this.at(-0.13, -1.12 - w * 0.05, 0.3 - v * 0.05); } else if (this.aim?.use && this.aim.pos.x > 12.9) { const q = this.aim.pos.clone().add(new THREE.Vector3(-0.17, -0.03, 0)); if (this.aim.pos.z < Z) L = q; else R = q; }
    const k = 1 - Math.exp(-dt * 11); this.rest.l.lerp(L, k); this.rest.r.lerp(R, k); C.reach.l = this.rest.l.clone().add(new THREE.Vector3(0, shiver, shiver)); C.reach.r = this.rest.r.clone().add(new THREE.Vector3(0, -shiver, shiver));
    C.armsFade(z ? 0 : THREE.MathUtils.clamp((p.camPitch - 0.92) / 0.2, 0, 1)); C.foam(Math.max(this.foam.gauche, z && this.right(z) ? 0.25 : 0), Math.max(this.foam.droit, z && this.right(z) ? 0.25 : 0));
    // Savon dans la main qui frotte, noisette de shampoing dans la paume
    const s = z?.id === 'droit' || z?.id === 'epaules' ? 'L' : 'R', palm = C.joint(`Bip01_${s}_Hand`).lerp(C.joint(`Bip01_${s}_Finger2`), 0.9); if (this.tool === 'savon') { this.soap.position.copy(palm).add(new THREE.Vector3(0.015, -0.012, 0)); this.soap.rotation.y = 0.6; } else { this.soap.position.lerp(this.soapAt, k); this.soap.rotation.set(0, 0, 0); }
    this.soap.visible = this.tool !== 'savon' || !!z || p.camPitch < 1.02; this.dab.visible = this.tool === 'shampoing' && (!!z || p.camPitch < 1.02); if (this.dab.visible) { this.dab.position.copy(palm).add(new THREE.Vector3(0, 0.012, 0)); this.dab.scale.set(1, 0.55, 1).multiplyScalar(1 - this.foam.cheveux * 0.6); }
  }
  private rinse(i: Zone, d: number) { const f = this.foam; if (f[i] <= 0) return; const was = f[i]; f[i] = Math.max(0, was - d); if (was > 0.02 && f[i] <= 0.02 && this.clean[i] < 1) { this.clean[i] = 1; f[i] = 0; const n = ZONES.filter((z) => this.clean[z.id] >= 1).length; this.g.needs.set('hygiene', Math.max(this.g.needs.get('hygiene'), this.base + ((100 - this.base) * n) / 6)); this.t0.sound.pluck(n); } }

  private look(dt: number, cam: THREE.PerspectiveCamera) {
    const p = this.g.player, T = this.temp, cold = this.flow && T < 0.3 ? 1 : 0; p.camYaw = THREE.MathUtils.clamp(p.camYaw, -Math.PI / 2 - 2.3, -Math.PI / 2 + 2.3); p.camPitch = THREE.MathUtils.clamp(p.camPitch, -1.2, 1.4);
    cam.position.copy(this.at(0, -this.crouch * 0.55, 0)); cam.rotation.set(-p.camPitch + (cold ? Math.sin(this.t * 53) * 0.0035 : 0), p.camYaw + (cold ? Math.sin(this.t * 47) * 0.003 : 0), 0, 'YXZ'); if (Math.abs(cam.fov - 66) > 0.05) { cam.fov += (66 - cam.fov) * (1 - Math.exp(-dt * 5)); cam.updateProjectionMatrix(); }
  }
  private pour(dt: number) {
    this.rain.visible = this.flow > 0; if (!this.flow) return; const p = this.rain.geometry.attributes.position as THREE.BufferAttribute, n = Math.round(420 * this.flow);
    for (let i = 0; i < n; i++) { const d = this.fall[i]; d.y -= d.v * dt; if (d.y < 0) { d.y = 1.95; d.a = Math.random() * 6.283; } const w = 1 + (1.95 - d.y) * 0.75, x = 12.62 + Math.cos(d.a) * d.r * w, z = Z + Math.sin(d.a) * d.r * w, y = 0.09 + d.y; p.setXYZ(i * 2, x, y, z); p.setXYZ(i * 2 + 1, x - Math.cos(d.a) * d.r * 0.03, Math.min(2.03, y + d.l), z - Math.sin(d.a) * d.r * 0.03); } this.rain.geometry.setDrawRange(0, n * 2); p.needsUpdate = true;
  }
  /** Eau, vapeur, buée, mousse au sol. */
  update(dt: number) {
    const S = this.house.shower; if (this.on && this.g.player.state !== 'busy') { this.stop(false); this.g.player.warp(new THREE.Vector3(11.4, 0.02, -1.5), 0.4); }
    const hot = this.on && this.flow ? Math.max(0, this.temp - 0.35) * 1.55 * this.flow : 0; this.heat += (hot - this.heat) * (1 - Math.exp(-dt * (hot > this.heat ? 0.35 : 0.12))); S.fog.opacity = 0.13 + this.heat * 0.5; if (!this.on) return;
    S.steam.on = hot > 0.2; this.pour(dt); this.knobs[0].rotation.x += (this.hot * 2.2 - this.knobs[0].rotation.x) * Math.min(1, dt * 9); this.knobs[1].rotation.x += (this.cold * 2.2 - this.knobs[1].rotation.x) * Math.min(1, dt * 9);
    const sum = ZONES.reduce((a, z) => a + this.foam[z.id], 0), m = this.suds.material as THREE.MeshStandardMaterial; m.opacity += (Math.min(0.9, sum * 0.35) - m.opacity) * (1 - Math.exp(-dt * 0.9)); this.suds.visible = m.opacity > 0.02; this.suds.rotation.z += dt * 0.12 * this.flow;
  }
}
