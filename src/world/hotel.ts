// L'hôtel de l'île : accueil, chambre où dormir, piscine où l'on nage, restaurant (décor).
// Repère : celui de l'île (x, z), hauteur 0 = terrasse. Construit avec l'île, au premier voyage.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Island } from './island';
import type { Lamp } from '../render/lighting';
import type { Vacancier } from '../entities/vacancier';
import { Repas } from '../systems/repas';
import { Cuisine } from './cuisine';
import { Builder, type Hole } from './builder';
import { Door } from './things';
import { GUEST_ROOMS } from './house';
import { sign } from './facade';
import { ILE } from './relief';

/** Hauteur de la terrasse, et bassin : bords, surface de l'eau, fond. */
export const TERRASSE = 1.66, PISCINE = { x0: -17, x1: -3, z0: -2.6, z1: 3.6, eau: 1.55, fond: 0.1 };
const T = TERRASSE, Q = PISCINE, GIRON = 0.32, MARCHE = (T - Q.fond) / 5, H = 2.85, PI = Math.PI, V = THREE.Vector3;
/** Transats de la terrasse : x, z, orientation. */
export const TRANSATS: [number, number, number][] = [[-15.6, -4.5, 0.05], [-13.6, -4.5, -0.04], [-10.6, -4.5, 0.03], [-8.6, -4.5, -0.05], [-15.2, 5.2, 0.04], [-13.2, 5.2, -0.03], [-8.2, 5.2, 0.05], [-6.2, 5.2, -0.04]];
export const PARASOLS: [number, number][] = [[-14.6, -4.75], [-9.6, -4.75], [-14.2, 4.95], [-7.2, 4.95]];
/** Plantes du jardin : espèce (voir flora.ts), x, z, taille. */
export const JARDIN: [number, number, number, number][] = [[5, 6.4, 7.7, 1.1], [6, 9.2, 7.2, 0.8], [4, 13.4, 2.6, 0.9], [5, 12.1, 3.6, 1.2], [6, 17.6, 4.4, 0.9], [5, 21.6, 2.2, 1.2], [4, 23.6, 4.6, 1], [2, 19.8, 7.4, 0.8], [0, 10.6, 5.6, 0.75], [5, 24.9, -2.2, 1.1], [6, -22.6, 2.4, 0.9], [5, -22.4, -3.4, 1.2], [4, -22.3, -8.6, 1], [5, -19, 7.7, 1], [6, -11.4, 7.9, 0.7], [5, -4.6, 7.6, 1.05]];

type Ajout = (role: Vacancier['role'], mots?: string[], profil?: [string, string, string | null, string | null, number]) => Vacancier;

export class Hotel {
  /** Restaurant et petit décor, puis intérieurs : cachés de loin. */ private pres = new THREE.Group(); private dedans = new THREE.Group(); portes: Door[] = []; private helices: THREE.Object3D[] = []; private vitres: THREE.MeshStandardMaterial[] = []; private bord = new V(0, -50, 0); private places = 0; private chaises: { p: THREE.Vector3; face: number; pris: boolean }[] = []; private b!: Builder; repas: Repas | null = null; private garcon: Vacancier | null = null; cuisine: Cuisine | null = null;
  constructor(private g: Game, private ile: Island) {}

  // ---------- Où est-on ? ----------
  private fondA(x: number) { const k = Math.floor((Q.x1 - x) / GIRON); return k < 4 ? T - (k + 1) * MARCHE : Q.fond; }
  /** L'eau du bassin (les marches comptent un peu en avance, pour poser le pied). */
  eau(x: number, z: number) { if (x <= Q.x0 || x >= Q.x1 || z <= Q.z0 || z >= Q.z1) return null; const t = this.ile.temps; return { y: Q.eau + Math.sin(t * 1.7 + x * 1.3) * 0.008 + Math.sin(t * 2.3 + z * 1.9) * 0.006, calme: Q.eau, fond: this.fondA(Math.min(Q.x1 - 0.01, x + 0.35)), d: -9 }; }
  /** Sur la terrasse, sous la galerie ou dans l'hôtel. */
  sur(x: number, z: number) { return (x > -21.4 && x < 4.6 && z > -13.4 && z < 6.6) || (x >= 4.6 && x < 24.4 && z > -13.4 && z < -3.9); }
  lieu(x: number, z: number) { if (x > -20.8 && x < -7.1 && z > -13.2 && z < -6.2) return 'Le restaurant de l’hôtel'; if (this.sur(x, z)) return x < 0 && z > -6.2 ? 'La piscine' : 'L’hôtel du Lagon'; return x > 4.6 && x < 25 && z > -4 && z < 8 ? 'Le jardin de l’hôtel' : null; }

  // ---------- Outils ----------
  private lin(c: string) { return this.g.assets.mat('painted_plaster_wall', { size: 2.2, flat: true, color: c, inside: true, normal: 0.35, rough: 0.95 }); }
  private solide(x: number, y: number, z: number, sx: number, sy: number, sz: number) { this.g.physics.staticBox(x, y, z, sx, sy, sz); }
  /** Beaucoup d'exemplaires d'une même forme : un seul dessin. */
  private im(geo: THREE.BufferGeometry, mat: THREE.Material, L: THREE.Matrix4[], pres = true) { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((k, i) => m.setMatrixAt(i, k)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); (pres ? this.pres : this.ile.gensParent).add(m); return m; }
  private mat4(x: number, y: number, z: number, r = 0, sx = 1, sy = 1, sz = 1) { return new THREE.Matrix4().compose(this.g.house.at(x, y, z), new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), r), new V(sx, sy, sz)); }
  private lampe(id: string, x: number, y: number, z: number, power: number, o: Partial<Lamp> = {}) { const l: Lamp = { id: 'hotel-' + id, pos: this.g.house.at(x, y, z), color: '#ffdcae', power, on: false, glow: [], kind: 'room', ...o }; this.g.light.lamps.push(l); return l; }
  private assise(x: number, y: number, z: number, face: number) { const g = this.g, p = g.house.at(x, y, z), id = 'hotel' + this.places++; g.things.add({ id: 'assise-' + id, pos: g.house.at(x, y + 0.12, z), reach: 1.6, sight: false, label: () => (this.ile.on && g.player.free && !g.player.held ? 'S’asseoir' : null), use: () => g.player.sit(p.clone(), face, id) }); }
  /** bout : gonds de l'autre côté, pour que la porte ouverte longe un mur. */
  private porte(id: string, axis: 'x' | 'z', at: number, a: number, w: number, color: string, glass: boolean, nom: string, bout = false) {
    const g = this.g, h = g.house, f = 0.045, lw = w - f * 2 - 0.008, B = this.b, bois = g.assets.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.65, color: '#8a6a4c' }), u = bout ? a + w - f - 0.004 : a + f + 0.004, d = g.things.door(new Door('hotel-' + id, g.physics, g.sound, axis === 'x' ? h.at(u, 0.01, at) : h.at(at, 0.01, u), (axis === 'x' ? 0 : -PI / 2) + (bout ? PI : 0), new V(lw, 2.06, 0.045), h.leaf(lw, 2.06, color, false, glass), 1.55));
    for (const [c, cw, y, ch] of [[a + f / 2, f, 1.06, 2.12], [a + w - f / 2, f, 1.06, 2.12], [a + w / 2, w, 2.1, f]] as const) axis === 'x' ? B.box(bois, c, y, at, cw, ch, 0.16) : B.box(bois, at, y, c, 0.16, ch, cw);
    this.portes.push(d); g.things.add({ id: 'porte-hotel-' + id, pos: d.handle, reach: 1.8, label: () => (d.open ? 'Fermer ' : 'Ouvrir ') + nom, use: () => d.toggle(g.player.pos) });
  }
  private helice(x: number, y: number, z: number) {
    const A = this.g.assets, bois = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.6, color: '#7a5a3e' }), fer = A.plain('#3a342e', 0.4, 0.7, true), G = new THREE.Group(), axe = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 8), fer), nez = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.12, 16), fer), R = new THREE.Group(); axe.position.y = 0.2; for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.012, 0.13), bois), k = new THREE.Group(); p.position.x = 0.42; p.rotation.x = 0.16; k.rotation.y = (i * PI) / 2; k.add(p); R.add(k); } G.add(axe, nez, R); G.position.copy(this.g.house.at(x, y, z)); this.dedans.add(G); this.helices.push(R);
  }

  // ---------- Construction ----------
  build(monde: THREE.Object3D, chaume: THREE.Material, bruit: THREE.Texture, uT: { value: number }) {
    const g = this.g, P = g.physics, t = g.things, h = g.house, was = P.o, scene = t.scene, into = h.into; monde.add(this.pres, this.dedans);
    P.o = { x: ILE.x, z: ILE.z, r: 0, y: T }; t.scene = h.into = this.dedans; const b = (this.b = new Builder(monde, g.assets, P)), d = new Builder(this.dedans, g.assets, P), e = new Builder(this.pres, g.assets, P);
    try { this.bassin(b, bruit, uT); this.murs(b); this.etage(b); this.accueil(d); this.chambre(d); t.scene = h.into = this.pres; this.restaurant(b, e, chaume); this.exterieur(b); b.flush(); d.flush(); e.flush(); } finally { P.o = was; t.scene = scene; h.into = into; }
  }

  private bassin(b: Builder, bruit: THREE.Texture, uT: { value: number }) {
    const A = this.g.assets, S = { solid: true }, dalle = A.mat('concrete_pavers_02', { size: 2.4, color: new THREE.Color(1.42, 1.56, 1.6) }), marge = A.mat('brushed_concrete', { size: 1.4, color: '#fbf5ea' }), { x0, x1, z0, z1 } = Q, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = x1 - x0, W = z1 - z0, e = 0.35;
    // Terrasse autour du bassin, puis galerie devant les chambres
    for (const [a, c, p, q] of [[-21.4, 4.6, -6.2, z0 - e], [-21.4, 4.6, z1 + e, 6.6], [-21.4, x0 - e, z0 - e, z1 + e], [x1 + e, 4.6, z0 - e, z1 + e], [4.6, 24.4, -6.2, -3.9]]) b.box(dalle, (a + c) / 2, -0.25, (p + q) / 2, c - a, 0.5, q - p, S);
    for (const [x, z, sx, sz] of [[cx, z0 - e / 2, L + e * 2, e], [cx, z1 + e / 2, L + e * 2, e], [x0 - e / 2, cz, e, W], [x1 + e / 2, cz, e, W]]) b.box(marge, x, -0.02, z, sx + (sx > sz ? 0.04 : 0.05), 0.06, sz + 0.05, S);
    // Carrelage, avec la lumière qui danse au fond
    const carreau = A.mat('rounded_square_tiled_wall', { size: 0.9, color: '#a9e4ea' }).clone(); carreau.emissive.set('#07323a'); carreau.emissiveIntensity = 0;
    carreau.onBeforeCompile = (s) => { s.uniforms.uT = uT; s.uniforms.uBruit = { value: bruit }; s.vertexShader = 'varying vec3 vBas;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBas = position;'); s.fragmentShader = 'uniform sampler2D uBruit; uniform float uT; varying vec3 vBas;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n { vec2 p = vBas.xz + vBas.y*.6; float k1 = texture2D(uBruit, p*.27 + uT*vec2(.023,.015)).b, k2 = texture2D(uBruit, p*.3 - uT*vec2(.019,.021)).b, ca = min(k1,k2); diffuseColor.rgb *= .86 + 1.5*ca*ca*sqrt(ca)*smoothstep(${Q.eau.toFixed(2)}, ${(Q.eau - 0.3).toFixed(2)}, vBas.y); }`); };
    const bas = Q.fond - T; b.box(carreau, cx, bas - 0.1, cz, L + e * 2, 0.2, W + e * 2, { solid: true, shadow: false }); for (const [x, z, sx, sz] of [[cx, z0 - e / 2, L + e * 2, e], [cx, z1 + e / 2, L + e * 2, e], [x0 - e / 2, cz, e, W], [x1 + e / 2, cz, e, W]]) b.box(carreau, x, bas / 2 - 0.02, z, sx, -bas - 0.06, sz, { solid: true, shadow: false });
    for (let k = 0; k < 4; k++) { const top = -(k + 1) * MARCHE; b.box(carreau, x1 - (k + 0.5) * GIRON, (top + bas) / 2, cz, GIRON, top - bas, W, { solid: true, shadow: false }); b.box(marge, x1 - (k + 1) * GIRON + 0.025, top + 0.002, cz, 0.05, 0.008, W, { shadow: false }); }
    // L'eau : transparente vue d'en haut, elle reflète le ciel vue de côté
    const eau = new THREE.MeshStandardMaterial({ color: '#25aebf', roughness: 0.05, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.1 });
    eau.onBeforeCompile = (s) => { s.uniforms.uT = uT; s.vertexShader = 'varying vec3 vEau;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vEau = position;'); s.fragmentShader = 'uniform float uT; varying vec3 vEau;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `vec2 q = vEau.xz, gr = vec2(0.); for (int i = 0; i < 5; i++) { float a = float(i)*1.9 + .4, f = 1.5 + float(i)*1.35; vec2 di = vec2(cos(a), sin(a)); gr += di * cos(dot(q, di)*f + uT*(1.1 + float(i)*.45) + sin(q.x*.7 + q.y*.9 + float(i))*1.4) * .021; } normal = normalize((viewMatrix * vec4(normalize(vec3(-gr.x, 1., -gr.y)), 0.)).xyz); { float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); diffuseColor.a = mix(.3, .94, fr); }`); };
    const geo = new THREE.PlaneGeometry(L, W); geo.rotateX(-PI / 2); const m = new THREE.Mesh(geo, eau); m.position.copy(this.g.house.at(cx, Q.eau - T, cz)); m.receiveShadow = true; m.renderOrder = 2; this.ile.gensParent.add(m);
    // Échelles et éclairage sous l'eau
    const inox = A.plain('#d7dbde', 0.16, 1); for (const [x, z, s] of [[-14.6, z0, 1], [-7, z1, -1]]) for (const k of [-0.24, 0.24]) { const c = new THREE.CatmullRomCurve3([[0, 0, -0.42], [0, 0.55, -0.36], [0, 0.72, -0.12], [0, 0.55, 0.1], [0, 0, 0.13], [0, -1.05, 0.13]].map(([, y, w]) => this.g.house.at(x + k, y, z + w * s))); const r = new THREE.Mesh(new THREE.TubeGeometry(c, 26, 0.02, 7), inox); r.castShadow = true; this.pres.add(r); if (k > 0) for (let i = 0; i < 3; i++) b.box(inox, x, -0.32 - i * 0.28, z + 0.13 * s, 0.48, 0.03, 0.06); }
    this.lampe('piscine', -10, 0.5, 0.5, 9, { color: '#7fe3f5', auto: 'night', kind: 'street', glow: [carreau] });
    const g = this.g; g.things.add({ id: 'assise-bord', pos: this.bord, reach: 1.5, sight: false, label: () => (this.ile.on && g.player.nage && this.bord.y > 0 ? 'Sortir de l’eau' : null), use: () => { const p = this.bord.clone(), q = g.player.pos, dx = p.x - q.x, dz = p.z - q.z, l = Math.hypot(dx, dz) || 1; g.sound.splash(); g.player.warp(new V(p.x + (dx / l) * 0.3, T + 0.04, p.z + (dz / l) * 0.3), Math.atan2(dx, dz)); } });
  }

  /** Rez-de-chaussée : murs, sols, plafonds, portes et fenêtres. */
  private murs(b: Builder) {
    const A = this.g.assets, h = this.g.house, blanc = this.lin('#f4efe5'), sable = this.lin('#e9dcc6'), eauC = this.lin('#cfe0dc'), bain = A.mat('long_white_tiles', { size: 1.6, inside: true, rough: 0.5 }), crepi = A.mat('painted_plaster_wall', { size: 3, color: new THREE.Color(2.25, 2.05, 1.72), normal: 0.8 }), N = -13.2, S = -6.4, O = -6.8, E = 23.8;
    const dehors = (axis: 'x' | 'z', at: number, dir: number, a: number, c: number, holes: Hole[]) => b.wall(axis, a, c, -0.1, H + 0.2, holes, [{ mat: crepi, at: at + dir * 0.18, t: 0.2 }], at + dir * 0.14, 0.28), dedans = (axis: 'x' | 'z', at: number, dir: number, a: number, c: number, m: THREE.Material, holes: Hole[] = []) => b.wall(axis, a, c, 0, H, holes, [{ mat: m, at: at + dir * 0.04, t: 0.08 }]);
    const entree: Hole = { a: -4.6, b: 1.4, y0: -0.1, y1: 2.5 }, baie: Hole = { a: 7.2, b: 10.2, y0: -0.1, y1: 2.25 }, f3: Hole = { a: 13, b: 15.6, y0: -0.1, y1: 2.25 }, f4: Hole = { a: 19.4, b: 22, y0: -0.1, y1: 2.25 }, resto: Hole = { a: -9, b: -7.1, y0: -0.1, y1: 2.35 }, jours: Hole[] = [8, 14, 20].map((a) => ({ a, b: a + 1.3, y0: 1, y1: 2.2 })), bout: Hole = { a: -12.8, b: -11.8, y0: 0.9, y1: 2.2 };
    dehors('x', S, 1, O - 0.28, E + 0.28, [entree, baie, f3, f4]); dehors('x', N, -1, O - 0.28, E + 0.28, jours); dehors('z', O, -1, N, S, [resto]); dehors('z', E, 1, N, S, [bout]);
    dedans('x', S, 1, O, 3.7, blanc, [entree]); dedans('x', S, 1, 3.7, 11.05, eauC, [baie]); dedans('x', N, -1, O, 3.7, sable); dedans('x', N, -1, 3.7, E, blanc, jours); dedans('z', O, -1, N, S, blanc, [resto]); dedans('z', E, 1, N, -11.3, blanc, [bout]);
    const cloison = (axis: 'x' | 'z', at: number, a: number, c: number, neg: THREE.Material, pos: THREE.Material, holes: Hole[] = []) => b.wall(axis, a, c, 0, H, holes, [{ mat: neg, at: at - 0.03, t: 0.06 }, { mat: pos, at: at + 0.03, t: 0.06 }], at, 0.12);
    cloison('z', 3.7, N, S, blanc, blanc, [{ a: -13.05, b: -11.5, y0: 0, y1: 2.3 }]); cloison('x', -11.3, 3.7, 6.25, blanc, bain); cloison('x', -11.3, 6.25, 11.05, blanc, eauC, [{ a: 6.6, b: 7.6, y0: 0, y1: 2.12 }]); cloison('x', -11.3, 11.05, E, blanc, blanc); cloison('z', 11.05, -11.3, S, eauC, blanc);
    cloison('z', 6.25, -11.3, -8.35, bain, eauC, [{ a: -9.55, b: -8.6, y0: 0, y1: 2.12 }]); cloison('x', -8.35, 3.76, 6.31, bain, eauC); b.box(eauC, 6.27, H / 2, -8.33, 0.09, H, 0.11);
    // Sols, plafonds, soubassement
    const marbre = A.mat('floor_tiles_08', { size: 2.4, inside: true, rough: 0.45, color: '#fff2de' }), parquet = A.mat('herringbone_parquet', { size: 1.7, inside: true, rough: 0.6 }), carre = A.mat('concrete_tiles_02', { size: 1.8, inside: true, rough: 0.6, color: '#dfe6ea' }), sol = (m: THREE.Material, x0: number, x1: number, z0: number, z1: number) => b.box(m, (x0 + x1) / 2, -0.05, (z0 + z1) / 2, x1 - x0, 0.1, z1 - z0, { shadow: false });
    sol(marbre, O - 0.28, 3.7, N, -6.2); sol(marbre, 3.7, E, N, -11.3); sol(carre, 3.7, 6.25, -11.3, -8.35); sol(parquet, 6.25, 11.05, -11.3, -6.2); sol(parquet, 3.7, 6.25, -8.35, -6.2); sol(carre, 11.05, E, -11.3, -6.2); this.solide(8.5, -0.3, -9.8, 31.2, 0.598, 7.3); b.box(A.mat('brushed_concrete', { size: 2 }), 8.5, -0.36, -9.8, 31.24, 0.5, 7.3);
    b.box(this.lin('#fbf8f1'), 8.5, H + 0.05, -9.8, 31, 0.1, 7.2, { solid: true, shadow: true }); for (let x = -6; x < 3.5; x += 1.15) b.box(A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.7, color: '#8a6a4c' }), x, H - 0.07, -9.8, 0.13, 0.15, 6.8, { shadow: false }); // poutres de l'accueil
    // Baies : une porte vitrée à toi, des rideaux tirés chez les voisins
    h.window(b, 'x', S, 1, 8.2, 10.2, 0.05, 2.25, true, 2, false); b.box(A.plain('#f3f3f0', 0.4, 0, true), 7.7, 2.2, S + 0.12, 1, 0.1, 0.16); this.porte('terrasse', 'x', S + 0.12, 7.2, 1, '#f3f3f0', true, 'la porte de la terrasse'); this.porte('chambre', 'x', -11.3, 6.6, 1, '#6d5139', false, 'la chambre 2'); this.porte('eau', 'z', 6.25, -9.55, 0.95, '#efece4', false, 'la salle d’eau', true);
    const voile = A.mat('rough_linen', { size: 0.5, flat: true, color: '#efe6d4' }); for (const f of [f3, f4]) { h.window(b, 'x', S, 1, f.a, f.b, 0.05, 2.25, false, 3, false); b.box(voile, (f.a + f.b) / 2, 1.15, S - 0.02, f.b - f.a, 2.3, 0.02); }
    for (const j of jours) h.window(b, 'x', N, -1, j.a, j.b, j.y0, j.y1, false, 2, false); h.window(b, 'z', E, 1, bout.a, bout.b, bout.y0, bout.y1, false, 1, false);
    const cadre = A.mat('oak_veneer_01', { size: 1, rough: 0.7, color: '#6d5139' }); for (const x of [-4.6, 1.4]) b.box(cadre, x, 1.25, S + 0.14, 0.14, 2.5, 0.34); b.box(cadre, -1.6, 2.5, S + 0.14, 6.14, 0.14, 0.34);
    // Portes des autres chambres
    for (const [x, n] of [[12.2, 3], [18.6, 4]] as const) { const l = h.leaf(0.9, 2.06, '#6d5139', false, false); l.position.copy(h.at(x, 0.01, -11.385)); this.dedans.add(l); this.solide(x + 0.45, 1, -11.36, 0.95, 2.1, 0.06); this.numero(n, x + 0.45); } this.numero(2, 7.95);
    const R = (name: string, x0: number, x1: number, z0: number, z1: number, floor: 'wood' | 'tile') => GUEST_ROOMS.push({ name, x0: ILE.x + x0, x1: ILE.x + x1, z0: ILE.z + z0, z1: ILE.z + z1, y: T, floor });
    R('L’hôtel du Lagon', O, 3.7, N, S, 'tile'); R('Couloir des chambres', 3.7, E, N, -11.3, 'tile'); R('Ta salle d’eau', 3.7, 6.25, -11.3, -8.35, 'tile'); R('Ta chambre d’hôtel', 3.7, 11.05, -11.3, S, 'wood');
  }
  private numero(n: number, x: number) { const m = sign(String(n), 0.16, 0.16, '#6d5139', '#f3dfb4'); m.position.copy(this.g.house.at(x, 1.72, -11.372)); m.rotation.y = PI; this.g.assets.insideMats.add(m.material as THREE.MeshStandardMaterial); this.dedans.add(m); }

  /** Étage de chambres (décor), balcons et grand toit de tuiles. */
  private etage(b: Builder) {
    const A = this.g.assets, h = this.g.house, crepi = A.mat('painted_plaster_wall', { size: 3, color: new THREE.Color(2.25, 2.05, 1.72), normal: 0.8 }), bois = A.mat('weathered_planks', { size: 1.6, color: new THREE.Color().setScalar(2.7) }), cadre = A.plain('#f3f1ea', 0.5), y0 = H + 0.1, y1 = 5.95, S = -6.1;
    b.box(crepi, 8.5, (y0 + y1) / 2, -9.8, 31.16, y1 - y0, 7.36, { solid: true });
    const vitre = new THREE.MeshStandardMaterial({ color: '#2b3a40', roughness: 0.08, metalness: 0.2, emissive: '#ffc987', emissiveIntensity: 0 }), sombre = vitre.clone(); sombre.emissive.set('#000'); this.vitres.push(vitre);
    [-4.4, 0.7, 5.9, 11.1, 16.3, 21.4].forEach((x, i) => { const m = i % 3 === 1 ? sombre : vitre; b.box(m, x, y0 + 1.2, S, 2, 2.1, 0.03, { shadow: false }); for (const u of [-1, 0, 1]) b.box(cadre, x + u, y0 + 1.2, S + 0.02, 0.07, 2.16, 0.07); b.box(cadre, x, y0 + 2.25, S + 0.02, 2.1, 0.07, 0.07); for (const s of [-1, 1]) { b.box(bois, x + s * 1.38, y0 + 1.2, S + 0.03, 0.66, 2.2, 0.05); for (let k = 0; k < 9; k++) b.box(bois, x + s * 1.38, y0 + 0.28 + k * 0.23, S + 0.065, 0.54, 0.05, 0.03, { shadow: false }); } });
    for (const x of [-3, 4, 11, 18, 22]) { b.box(sombre, x, y0 + 1.5, -13.49, 1, 1.1, 0.03, { shadow: false }); b.box(cadre, x, y0 + 0.93, -13.5, 1.14, 0.07, 0.12); b.box(cadre, x, y0 + 2.07, -13.5, 1.14, 0.07, 0.09); }
    // Galerie et balcon sur poteaux
    b.box(bois, 8.5, H + 0.09, -5.3, 31.4, 0.14, 1.7, { solid: true }); b.box(bois, 8.5, H - 0.04, -4.52, 31.4, 0.2, 0.14); const X = Array.from({ length: 7 }, (_, i) => -7 + i * 5.167); for (const x of X) b.box(bois, x, y1 / 2, -4.52, 0.17, y1, 0.17, { solid: true }); b.box(bois, 8.5, y1 - 0.1, -4.52, 31.4, 0.2, 0.17);
    b.box(bois, 8.5, H + 1.1, -4.52, 31, 0.07, 0.1); b.box(bois, 8.5, H + 0.26, -4.52, 31, 0.05, 0.06); const L: THREE.Matrix4[] = []; for (let x = -6.8; x < 23.9; x += 0.155) L.push(this.mat4(x, H + 0.67, -4.52)); this.im(new THREE.BoxGeometry(0.035, 0.8, 0.035), bois, L, false); for (const x of X) b.box(crepi, x, H + 1.1, -5.35, 0.08, 1.9, 1.5);
    // Toit (coordonnées du monde)
    const P = this.g.physics, was = P.o; P.o = { x: 0, z: 0, r: 0, y: 0 }; b.gable(A.mat('clay_roof_tiles_02', { size: 3, normal: 1.4 }), crepi, ILE.x - 7.08, ILE.x + 24.08, ILE.z - 13.48, ILE.z - 4.45, T + y1, 2.5, 0.6); P.o = was;
    const nom = sign('HÔTEL DU LAGON', 4.4, 0.56, '#54402d', '#f6e3bb'); nom.position.copy(h.at(-1.6, H + 0.68, -4.4)); nom.castShadow = true; this.ile.gensParent.add(nom); b.box(A.plain('#54402d', 0.6), -1.6, H + 0.68, -4.43, 4.5, 0.66, 0.05);
  }

  private accueil(b: Builder) {
    const A = this.g.assets, h = this.g.house, t = this.g.things, S = { solid: true }, bois = A.mat('oak_veneer_01', { size: 1, inside: true, rough: 0.6, color: '#a5805c' }), fonce = A.mat('oak_veneer_01', { size: 1.2, inside: true, rough: 0.55, color: '#6b4a33' }), marbre = A.mat('marble_01', { size: 1.2, inside: true, rough: 0.3 }), laiton = A.plain('#c9a96a', 0.28, 1, true);
    // Comptoir, tableau des clés, enseigne
    b.box(fonce, -3.6, 0.52, -11.35, 4.2, 1.04, 0.55, S); b.box(marbre, -3.6, 1.07, -11.3, 4.4, 0.05, 0.75, S); for (let x = -5.6; x <= -1.6; x += 0.2) b.box(bois, x, 0.52, -11.06, 0.09, 0.98, 0.03, { shadow: false }); b.box(fonce, -5.62, 0.52, -12.4, 0.16, 1.04, 1.6, S);
    b.box(fonce, -3.6, 1.7, -13.15, 3, 1.1, 0.08); for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) { b.box(bois, -4.9 + c * 0.37, 1.36 + r * 0.34, -13.09, 0.3, 0.28, 0.05, { shadow: false }); if ((r * 8 + c) % 3) { b.box(laiton, -4.9 + c * 0.37, 1.38 + r * 0.34, -13.045, 0.03, 0.09, 0.012, { shadow: false }); } }
    const n = sign('Hôtel du Lagon', 2.6, 0.4, '#e9dcc6', '#6d5139'); n.position.copy(h.at(-3.6, 2.52, -13.14)); A.insideMats.add(n.material as THREE.MeshStandardMaterial); this.dedans.add(n); const sonnette = h.mesh(new THREE.SphereGeometry(0.045, 16, 10, 0, PI * 2, 0, PI / 2), laiton, -2.2, 1.1, -11.1); t.add({ id: 'lampe-sonnette', pos: sonnette.position, reach: 1.7, label: () => 'Sonner à l’accueil', use: () => { t.sound.bell(); this.reception?.bonjour(); } });
    // Salon : canapé, fauteuils, table basse
    t.prop('sofa_02', 2.95, 0, -8.6, -PI / 2, { scale: 1.12, solid: 'box', inside: true }); for (const z of [-9.1, -8.6, -8.1]) this.assise(2.82, 0.44, z, -PI / 2); for (const [x, z, r] of [[0.6, -9.9, 0.35], [2, -10.4, 0]]) { t.prop('modern_arm_chair_01', x, 0, z, r, { scale: 0.92, solid: 'box', inside: true }); this.assise(x, 0.45, z + 0.12, r); }
    t.prop('modern_coffee_table_01', 1.5, 0.018, -8.7, 0, { solid: 'box', inside: true }); h.rug(1.6, -8.9, 3, 2.9, '#dccbb0'); t.prop('potted_plant_02', -6.1, 0, -6.95, 0.6, { scale: 1.05, solid: 'box', inside: true }); t.prop('potted_plant_04', 2.9, 0, -12.6, 1.2, { scale: 1.7, solid: 'box', inside: true });
    this.helice(-1.6, 2.34, -9.4); const glow = A.plain('#fff', 0.5, 0, true, { emissive: '#ffd9a0', emissiveIntensity: 0 }); for (const [x, z, id] of [[-3.6, -11.3, 'comptoir'], [1.4, -9, 'salon']] as const) { h.mesh(new THREE.SphereGeometry(0.15, 20, 14), glow, x, 2.3, z); b.box(laiton, x, 2.6, z, 0.015, 0.4, 0.015); this.lampe(id, x, 2.1, z, 20, { auto: 'night', glow: [glow] }); } for (const x of [8, 16.5]) { b.box(glow, x, H - 0.02, -12.25, 0.9, 0.03, 0.14, { shadow: false }); this.lampe('couloir' + x, x, H - 0.1, -12.25, 13, { auto: 'night', glow: [glow] }); }
    for (const [x, c] of [[5.2, '#3f8d97'], [10.4, '#d9a04e'], [16.8, '#7f9c6a']] as const) this.tableau(x, 1.55, -11.372, PI, c); // couloir
  }
  /** Petite toile peinte : mer, soleil, palmier. */
  private tableau(x: number, y: number, z: number, r: number, c: string, w = 0.8) {
    const k = document.createElement('canvas'); k.width = 256; k.height = 176; const q = k.getContext('2d')!, d = q.createLinearGradient(0, 0, 0, 176); d.addColorStop(0, '#f6e7c9'); d.addColorStop(0.55, '#f3c98f'); d.addColorStop(0.56, c); d.addColorStop(1, '#1f4a57'); q.fillStyle = d; q.fillRect(0, 0, 256, 176); q.fillStyle = '#fff3d6'; q.beginPath(); q.arc(170, 74, 19, 0, 7); q.fill(); q.strokeStyle = '#3a2f26'; q.lineWidth = 5; q.beginPath(); q.moveTo(50, 176); q.quadraticCurveTo(52, 110, 74, 62); q.stroke(); q.lineWidth = 4; for (let i = 0; i < 7; i++) { const a = -2.9 + i * 0.48; q.beginPath(); q.moveTo(74, 62); q.quadraticCurveTo(74 + Math.cos(a) * 28, 40 + Math.sin(a) * 16, 74 + Math.cos(a) * 48, 66 + Math.sin(a) * 8); q.stroke(); }
    const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }); this.g.assets.insideMats.add(m); const h = this.g.house, s = Math.sin(r), o = Math.cos(r); h.mesh(new THREE.PlaneGeometry(w, w * 0.69), m, x + s * 0.03, y, z + o * 0.03, r); h.mesh(new THREE.BoxGeometry(w + 0.07, w * 0.69 + 0.07, 0.035), this.g.assets.plain('#4a3a2c', 0.5, 0, true), x + s * 0.008, y, z + o * 0.008, r);
  }

  private chambre(b: Builder) {
    const g = this.g, A = g.assets, h = g.house, t = g.things, S = { solid: true }, bois = A.mat('oak_veneer_01', { size: 1.2, inside: true, rough: 0.55, color: '#7d5a40' }), W = A.plain('#f6f3ec', 0.4, 0, true), bx = 9.6, bz = -10.15, sheet = h.sheet();
    const lit = h.makeBed('lit-hotel', 'le lit', bx, bz, '#3f8d97'), tete = h.at(bx, 0.5, bz - 0.74), mid = h.at(bx, 0.6, bz + 0.1); t.link(lit, tete, mid);
    for (const s of [-1, 1]) { const o = new THREE.Group(), m = new THREE.Mesh(h.soft(0.62, 0.16, 0.42, 0.75, s), sheet); m.castShadow = m.receiveShadow = true; m.position.y = 0.08; o.add(m); const i = t.item('oreiller-hotel' + (s + 1) / 2, '', { label: "l'oreiller", mass: 0.5 }, bx + s * 0.35, 0.51, bz - 0.76, s * 0.05, { obj: o }); g.prise(i); i.rest(); }
    t.add({ id: 'lit-hotel', pos: mid, reach: 2, sight: false, on: lit, label: () => (this.ile.on && g.player.free && lit.upright && !lit.held ? 'Se coucher' : null), use: () => g.player.lie(tete.clone(), lit.turned) });
    // Chevets et lampe
    const glow = A.plain('#fff6e6', 0.6, 0, true, { emissive: '#ffcf90', emissiveIntensity: 0 }), terre = A.plain('#c98f5e', 0.5, 0, true), l = this.lampe('chevet', 8.5, 1.05, -10.75, 8, { kind: 'small', color: '#ffc58a', glow: [glow] });
    for (const x of [8.5, 10.7]) { b.box(bois, x, 0.27, -10.98, 0.42, 0.5, 0.4, S); b.box(W, x, 0.535, -10.98, 0.44, 0.03, 0.42, S); b.box(terre, x + 0.12, 0.3, -10.775, 0.09, 0.02, 0.02, { shadow: false }); h.mesh(new THREE.SphereGeometry(0.075, 18, 12), terre, x, 0.62, -11); h.mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.2, 20, 1, true), glow, x, 0.82, -11); }
    for (const x of [8.5, 10.7]) t.add({ id: 'lampe-hotel' + x, pos: h.at(x, 0.8, -11), reach: 1.8, sight: false, label: () => (l.on ? 'Éteindre' : 'Allumer') + ' la lampe de chevet', use: () => { l.on = !l.on; t.sound.click(); } });
    // Plafonnier et interrupteur
    const pl = A.plain('#fbfaf5', 0.5, 0, true, { emissive: '#ffe2b8', emissiveIntensity: 0 }), p = this.lampe('chambre', 8.6, 2.4, -8.6, 22, { glow: [pl] }); h.mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.09, 24), pl, 8.6, 2.25, -8.6); this.helice(8.6, 2.36, -8.6); b.box(W, 7.75, 1.12, -11.225, 0.08, 0.08, 0.014, { shadow: false }); b.box(W, 7.75, 1.12, -11.215, 0.035, 0.05, 0.02, { shadow: false }); t.add({ id: 'lampe-hotel-inter', pos: h.at(7.75, 1.12, -11.2), reach: 1.6, label: () => (p.on ? 'Éteindre' : 'Allumer') + ' la lumière', use: () => { p.on = !p.on; t.sound.click(); } });
    // Armoire : se changer avant d'aller à l'eau
    const arm = h.makeWardrobe('armoire-hotel', "l'armoire", 4.09, -7.36, PI), ap = h.at(4.42, 1.15, -7.36); t.link(arm, ap); t.add({ id: 'armoire-hotel', pos: ap, on: arm, reach: 1.8, label: () => (arm.held || !arm.upright ? null : 'Changer de tenue'), use: () => g.openWardrobe(new V(ILE.x + 5.7, T + 0.02, ILE.z - 7.3), PI / 2 - 0.35, PI / 2 - 0.2) });
    // Bureau, chaise, tableau, tapis
    b.box(bois, 10.72, 0.74, -7.6, 0.55, 0.04, 1.1, S); for (const z of [-8.1, -7.1]) b.box(bois, 10.72, 0.36, z, 0.5, 0.72, 0.04, S); t.prop('painted_wooden_chair_01', 10.15, 0, -7.6, PI / 2, { solid: 'box', inside: true }); this.assise(10.15, 0.45, -7.6, PI / 2); this.tableau(bx, 1.72, -11.235, 0, '#3f8d97', 1.25); this.tableau(11, 1.5, -7.6, -PI / 2, '#d9804e', 0.7); h.rug(8, -8.3, 2.1, 1.5, '#dccbb0');
    const carte = document.createElement('canvas'); carte.width = 512; carte.height = 360; const q = carte.getContext('2d')!; q.fillStyle = '#fbf6ea'; q.fillRect(0, 0, 512, 360); q.fillStyle = '#6d5139'; q.textAlign = 'center'; q.font = '600 40px Georgia'; q.fillText('Bienvenue !', 256, 66); q.font = '26px Georgia'; ['Piscine : devant ta porte', 'Restaurant : après l’accueil', 'Plage : tout droit, 2 minutes', 'Reste aussi longtemps que tu veux.'].forEach((s, i) => q.fillText(s, 256, 134 + i * 48)); const ct = new THREE.CanvasTexture(carte); ct.colorSpace = THREE.SRGBColorSpace; const cm = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.8 }); A.insideMats.add(cm); h.mesh(new THREE.PlaneGeometry(0.34, 0.24), cm, 10.72, 0.763, -7.6, -PI / 2, 0).rotation.set(-PI / 2, 0, PI / 2);
    // Salle d'eau
    const P = g.physics, was = P.o; P.o = { ...was, z: was.z - 11.24 }; const seat = h.toilet(b, 4.4); t.add({ id: 'toilettes-hotel', pos: h.at(4.4, 0.5, 0.45), reach: 1.8, sight: false, label: () => (this.ile.on && g.player.free ? 'Utiliser les toilettes' : null), use: () => { g.player.sit(seat.clone(), 0, 'wc'); g.needs.set('vessie', 100); } });
    b.box(bois, 5.55, 0.55, 0.24, 1.1, 0.5, 0.46, S); b.box(W, 5.55, 0.825, 0.25, 1.14, 0.05, 0.5); h.mesh(new THREE.LatheGeometry([[0, 0.02], [0.12, 0.025], [0.17, 0.07], [0.2, 0.12], [0.212, 0.12], [0.2, 0.05], [0.14, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 36), A.plain('#f7f8f8', 0.12, 0, true, { side: THREE.DoubleSide }), 5.55, 0.85, 0.28); h.tap('hotel', 5.55, 0.85, 0.06, 0, 0.87); b.box(A.plain('#2e2c2a', 0.4, 0.7, true), 5.55, 1.6, 0.015, 0.95, 1, 0.025); h.mesh(new THREE.PlaneGeometry(0.9, 0.95), A.plain('#c9d2d4', 0.03, 1, true), 5.55, 1.6, 0.03);
    t.add({ id: 'lavabo-hotel', pos: h.at(5.55, 0.92, 0.36), label: () => (g.player.free ? 'Se brosser les dents' : null), use: () => g.player.timed('drink_idle', 4, () => { g.needs.add('hygiene', 18); g.hud.toast('Dents propres. Haleine fraîche !'); }) }); P.o = was;
    b.box(A.mat('terry_cloth', { size: 0.4, flat: true, color: '#f3efe6', inside: true }), 3.785, 1.3, -9.2, 0.03, 0.8, 0.5); const br = A.plain('#fbfaf5', 0.5, 0, true, { emissive: '#fff0da', emissiveIntensity: 0 }), bl = this.lampe('eau', 5, 2.5, -9.8, 13, { glow: [br] }); b.box(br, 5, H - 0.02, -9.8, 0.4, 0.03, 0.4, { shadow: false }); b.box(W, 6.205, 1.12, -9.74, 0.014, 0.08, 0.08, { shadow: false }); t.add({ id: 'lampe-hotel-eau', pos: h.at(6.19, 1.12, -9.74), reach: 1.6, label: () => (bl.on ? 'Éteindre' : 'Allumer') + ' la lumière', use: () => { bl.on = !bl.on; t.sound.click(); } });
  }

  /** Grande paillote ouverte sur la piscine : tables dressées, buffet. Décor, mais on peut s'y asseoir. */
  private restaurant(b: Builder, d: Builder, chaume: THREE.Material) {
    const A = this.g.assets, h = this.g.house, t = this.g.things, S = { solid: true }, bois = A.mat('weathered_planks', { size: 1.6, color: new THREE.Color().setScalar(2.9) }), clair = A.mat('weathered_planks', { size: 1.5, color: new THREE.Color(4.6, 4.1, 3.4) }), Y = 2.7;
    b.box(clair, -13.85, -0.2, -9.7, 13.5, 0.4, 7.05, S); for (const x of [-20.2, -16.2, -12.2, -8.2]) for (const z of [-6.6, -12.9]) b.box(bois, x, Y / 2, z, 0.2, Y, 0.2, S); for (const z of [-6.6, -12.9]) b.box(bois, -14.2, Y, z, 12.4, 0.2, 0.2); for (const x of [-20.2, -16.2, -12.2, -8.2]) b.box(bois, x, Y, -9.75, 0.16, 0.18, 6.4);
    b.box(clair, -14.2, 1.3, -12.95, 12, 2.6, 0.1, S); b.box(bois, -20.2, 0.92, -9.75, 0.1, 0.08, 6.2, S); b.box(clair, -20.2, 0.45, -9.75, 0.06, 0.8, 6.2, S);
    const P = this.g.physics, was = P.o; P.o = { x: 0, z: 0, r: 0, y: 0 }; b.gable(chaume, clair, ILE.x - 20.4, ILE.x - 7.95, ILE.z - 13, ILE.z - 6.5, T + Y + 0.08, 2.5, 0.72); P.o = was;
    // Buffet : fruits, gâteaux, pichets
    d.box(bois, -15, 0.44, -12.15, 7.4, 0.88, 0.7, S); d.box(A.mat('rough_linen', { size: 0.5, flat: true, color: '#f6f1e6' }), -15, 0.9, -12.15, 7.6, 0.04, 0.86, S); const plat = new THREE.CylinderGeometry(0.2, 0.15, 0.025, 22), blanc = A.plain('#f7f4ec', 0.25), L: THREE.Matrix4[] = [];
    ([['bananas', -18], ['carrot_cake', -16.9], ['croissant', -15.9], ['jug_01', -12.2]] as [string, number][]).forEach(([n, x], i) => { L.push(this.mat4(x, 0.935, -12.1)); t.prop(n, x, 0.95, -12.1, i); });
    const rond = new THREE.SphereGeometry(0.045, 12, 9); for (const [x, c] of [[-14.9, '#c8402f'], [-14.2, '#f2a23a'], [-13.5, '#e8d23f']] as const) { L.push(this.mat4(x, 0.935, -12.1)); this.im(rond, A.plain(c, 0.35), Array.from({ length: 9 }, (_, j) => (j < 6 ? this.mat4(x + Math.cos(j * 1.05) * 0.1, 0.99, -12.1 + Math.sin(j * 1.05) * 0.1) : this.mat4(x + Math.cos(j * 2.1) * 0.045, 1.05, -12.1 + Math.sin(j * 2.1) * 0.045)))); }
    // Tables rondes nappées, couverts, chaises
    const nappe = A.mat('rough_linen', { size: 0.5, flat: true, color: '#fbf7ee', side: THREE.DoubleSide }), tables: [number, number][] = []; for (const x of [-18.2, -14.2, -10.2]) for (const z of [-8, -10.4]) tables.push([x, z]); const M = (y: number, dx = 0, dz = 0) => tables.map(([x, z]) => this.mat4(x + dx, y, z + dz));
    this.im(new THREE.CylinderGeometry(0.46, 0.46, 0.03, 30), nappe, M(0.745)); this.im(new THREE.CylinderGeometry(0.46, 0.5, 0.24, 30, 1, true), nappe, M(0.62)); this.im(new THREE.CylinderGeometry(0.04, 0.05, 0.6, 10), bois, M(0.3)); this.im(new THREE.CylinderGeometry(0.26, 0.3, 0.04, 20), bois, M(0.02));
    const assiettes = this.im(plat, blanc, [...L, ...M(0.775, 0.25), ...M(0.775, -0.25)]); const verre = new THREE.LatheGeometry([[0, 0], [0.03, 0], [0.005, 0.008], [0.005, 0.08], [0.034, 0.11], [0.036, 0.17]].map(([x, y]) => new THREE.Vector2(x, y)), 14), cristal = A.plain('#e4f1f3', 0.05, 0, false, { transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }); const verres = this.im(verre, cristal, [...M(0.76, 0.16, 0.24), ...M(0.76, -0.16, -0.24)]); verres.castShadow = false;
    const feu = new THREE.MeshStandardMaterial({ color: new THREE.Color(1.7, 1.55, 1.2), emissive: '#ffb35c', emissiveIntensity: 0, roughness: 0.5 }), bougie = new THREE.CylinderGeometry(0.035, 0.03, 0.09, 12); this.im(bougie, feu, M(0.805));
    const src = A.prop('painted_wooden_chair_01', false); src.updateMatrixWorld(true); const C = tables.flatMap(([x, z]) => [[x - 0.74, z, PI / 2], [x + 0.74, z, -PI / 2]] as const), k = new THREE.Matrix4(); src.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) this.im(m.geometry, m.material as THREE.Material, C.map(([x, z, r]) => this.mat4(x, 0, z, r).multiply(k.copy(m.matrixWorld)).clone())); });
    for (const [x, z] of tables) this.solide(x, 0.38, z, 0.62, 0.76, 0.62); C.forEach(([x, z, r], i) => { this.solide(x, 0.22, z, 0.4, 0.44, 0.4); const c = { p: h.at(x, 0.46, z), face: r, pris: [0, 1, 5, 6, 7].includes(i) }; this.chaises.push(c); if (!c.pris) this.assise(x, 0.46, z, r); });
    // On y mange pour de vrai : le couvert du décor laisse la place au tien
    const n0 = L.length, nt = tables.length, zero = new THREE.Matrix4().makeScale(0, 0, 0), change = (m: THREE.InstancedMesh, i: number, on: boolean, k: THREE.Matrix4) => { m.setMatrixAt(i, on ? k : zero); m.instanceMatrix.needsUpdate = true; }, MA = [...M(0.775, 0.25), ...M(0.775, -0.25)], MV = [...M(0.76, 0.16, 0.24), ...M(0.76, -0.16, -0.24)];
    this.cuisine = new Cuisine(this.g, this.ile, this.pres, T); this.cuisine.build(b, d);
    this.repas = new Repas(this.g, { cuisine: this.cuisine, chaises: this.chaises, serveur: () => (this.garcon && !this.garcon.hidden ? this.garcon : null), ouvert: () => this.g.clock.hour >= 7 && this.g.clock.hour < 23, couvert: (i, on) => { const j = (i >> 1) + (i % 2 ? 0 : nt); change(assiettes, n0 + j, on, MA[j]); change(verres, j, on, MV[j]); }, poste: h.at(-12.2, 0, -7.3), allee: ILE.z - 9.2, passe: ILE.x - 12.2, buffet: h.at(-12.85, 0, -11.35), plats: h.at(-12.85, 0.98, -12.05), parent: this.pres });
    // Suspensions
    const rotin = A.mat('weathered_planks', { size: 0.3, color: new THREE.Color(3.4, 2.7, 1.8) }), S1 = M(2.02), S2 = M(1.94); this.im(new THREE.SphereGeometry(0.2, 18, 9, 0, PI * 2, 0, PI * 0.55), rotin, S1); this.im(new THREE.SphereGeometry(0.07, 12, 8), feu, S2); this.im(new THREE.CylinderGeometry(0.006, 0.006, 0.6, 5), bois, M(2.45)); for (const x of [-18.2, -14.2, -10.2]) this.lampe('table' + x, x, 1.9, -9.2, 13, { auto: 'night', glow: [feu], color: '#ffbf78' });
    const e = sign('Restaurant', 1.9, 0.34, '#54402d', '#f6e3bb'); e.position.copy(h.at(-14.2, 2.42, -6.44)); this.pres.add(e); d.box(A.plain('#54402d', 0.6), -14.2, 2.42, -6.47, 1.98, 0.42, 0.04);
  }

  /** Lampes de la terrasse, douche de rinçage fermée, serviettes. */
  private exterieur(b: Builder) {
    const A = this.g.assets, h = this.g.house, fer = A.plain('#2c2a28', 0.45, 0.6), glow = new THREE.MeshStandardMaterial({ color: '#f5ead2', emissive: '#ffc98a', emissiveIntensity: 0, roughness: 0.4 });
    [[-20.9, 0.4], [-2, 5.9], [4, -3.4], [15.8, -3.7]].forEach(([x, z], i) => { b.box(fer, x, 0.45, z, 0.09, 0.9, 0.09, { solid: true }); b.box(glow, x, 0.98, z, 0.13, 0.17, 0.13); b.box(fer, x, 1.08, z, 0.17, 0.03, 0.17); this.lampe('borne' + i, x, 1.4, z, 7, { auto: 'night', kind: 'street', color: '#ffc58a', glow: [glow] }); });
    const n = sign('Piscine · 1,45 m', 1, 0.26, '#2f7f8b', '#ffffff', 'system-ui, sans-serif'); n.position.copy(h.at(-1.6, 0.93, -2.95)); n.rotation.x = -0.35; this.pres.add(n); for (const s of [-1, 1]) b.box(fer, -1.6 + s * 0.42, 0.42, -3, 0.04, 0.84, 0.04); b.box(A.plain('#2f7f8b', 0.5), -1.6, 0.92, -2.97, 1.02, 0.2, 0.02);
    // Serviettes roulées sur une petite étagère
    const bois = A.mat('weathered_planks', { size: 1.2, color: new THREE.Color().setScalar(2.9) }), eponge = A.mat('terry_cloth', { size: 0.4, flat: true, color: '#f4f0e6' }), L: THREE.Matrix4[] = []; b.box(bois, -18.8, 0.5, -5.6, 1.1, 1, 0.42, { solid: true }); for (let r = 0; r < 2; r++) for (let i = 0; i < 6 - r; i++) L.push(this.mat4(-19.22 + i * 0.165 + r * 0.08, 1.08 + r * 0.14, -5.6)); const rl = new THREE.CylinderGeometry(0.078, 0.078, 0.38, 14); rl.rotateX(PI / 2); this.im(rl, eponge, L);
  }

  // ---------- Du monde ----------
  reception: Vacancier | null = null;
  peuple(add: Ajout) {
    const poste = (v: Vacancier, x: number, z: number, face: number) => { v.place(x, z, face, T); v.loin = 24; return v; };
    this.reception = poste(add('poste', ['Bienvenue à l’hôtel du Lagon ! Ta chambre est la numéro 2 : le couloir à droite, première porte.', 'La piscine est ouverte jour et nuit, profite !', 'Reste autant que tu veux, la chambre est à toi.', 'Le restaurant est juste à côté, sous la grande paillote.'], ['Female_Adult_15', 'la réceptionniste', null, null, 1.12]), -3.6, -12.15, 0); this.reception.heures = [0, 24];
    const s = poste(add('poste', ['Une table avec vue ? Elles ont toutes la vue !', 'Aujourd’hui : saumon grillé, poulet épicé et tarte aux fruits rouges.', 'Installe-toi où tu veux, la carte est sur la table.'], ['Male_Adult_14', 'le serveur', '#f7f4ec', '#23262b', 0.95]), -12.2, -7.3, 0.5); s.heures = [7, 23.3]; this.garcon = s;
    const c = poste(add('poste', ['Tu pêches ? Apporte ta prise, je te la grille, c’est cadeau.', 'Il y a des cannes au bout du ponton.', 'Les gros poissons, il faut les laisser se fatiguer. Quand ça tire, tu relâches !'], ['Male_Adult_12', 'le cuisinier', '#f4f3ee', '#2b2d33', 0.86]), -9.55, -11.62, 0.15); c.heures = [7, 23.3]; this.cuisine?.embauche(c);
    const qui: [string, string, string | null, string | null, number][] = [['Female_Adult_13', 'Nadia', '#e8c27a', '#efe6d6', 1.16], ['Male_Adult_08', 'Philippe', '#a9cfd6', '#d8c9a8', 0.84], ['Female_Adult_08', 'Manon', '#ef9a86', '#f2ebdc', 1.24], ['Male_Adult_09', 'Rémi', '#f3efe2', '#3f6a7c', 0.94], ['Female_Adult_03', 'Alice', '#8fc7b0', '#f0e7d6', 1.3]];
    this.chaises.filter((c) => c.pris).forEach((c, i) => { const v = add('table', undefined, qui[i]); v.assis = c.p; v.pos.copy(c.p).y -= 0.47; v.facing = c.face; v.loin = 26; v.heures = [[7.4, 22.4], [7.4, 22.4], [8.1, 21.8], [11.6, 23], [11.6, 23]][i] as [number, number]; });
    for (const [x, z, r, k, p] of [[-11.4, 0.6, 2.5, 1, ['Female_Adult_17', 'Emma', '#e9c04f', '#e4dcc8', 1.22]], [-6.2, 2.4, 0, 1, ['Male_Adult_16', 'Nassim', '#4c8f7e', '#e9e2d2', 0.98]]] as [number, number, number, number, [string, string, string, string, number]][]) { const v = add('nage', ['On est mieux ici qu’en mer, il n’y a pas de vagues !', 'Je fais mes longueurs tous les matins.', 'Viens, elle est chaude !'], p); v.tour = { x, z, r, k, y: Q.eau }; v.pos.set(ILE.x + x, Q.eau, ILE.z + z); v.facing = -PI / 2; v.loin = 38; }
    const u = add('debout', ['Tu as vu la vue depuis la piscine ?', 'On ne veut plus rentrer !'], ['Female_Adult_01', 'Lucie', '#f2efe6', '#5f8fa3', 1.18]), w = add('debout', ['On ne veut plus rentrer !'], ['Male_Adult_14', 'Denis', '#d9b36a', '#4a5a64', 0.8]); u.place(1.5, -2.1, 0, T); w.place(2.5, -1.7, 0, T); u.ami = w; w.ami = u; u.mene = true; u.loin = w.loin = 34;
  }

  // ---------- Chaque image ----------
  update(dt: number) {
    this.repas?.update(dt); this.cuisine?.update(dt); const g = this.g, c = g.view.camera.position, x = c.x - ILE.x, z = c.z - ILE.z, dx = Math.max(-21 - x, 0, x - 24), dz = Math.max(-13 - z, 0, z - 6); this.pres.visible = Math.hypot(dx, dz) < (this.pres.visible ? 27 : 25); const ix = Math.max(-7 - x, 0, x - 24), iz = Math.max(-13.5 - z, 0, z + 6.2); this.dedans.visible = Math.hypot(ix, iz) < (this.dedans.visible ? 17 : 15);
    if (this.dedans.visible) for (const h of this.helices) h.rotation.y += dt * 2.6; const nuit = g.clock.hour < 6.4 || g.clock.hour > 19.4; for (const v of this.vitres) v.emissiveIntensity = nuit ? 0.75 : 0;
    // Bord le plus proche quand on est dans le bassin
    const p = g.player.pos, px = p.x - ILE.x, pz = p.z - ILE.z; this.bord.y = -50; if (g.player.nage && px > Q.x0 && px < Q.x1 && pz > Q.z0 && pz < Q.z1) { const E: [number, number, number][] = [[px - Q.x0, Q.x0 - 0.12, pz], [pz - Q.z0, px, Q.z0 - 0.12], [Q.z1 - pz, px, Q.z1 + 0.12]]; E.sort((a, b) => a[0] - b[0]); if (E[0][0] < 0.95) this.bord.set(ILE.x + E[0][1], T + 0.05, ILE.z + E[0][2]); }
  }
}
