// L'île des vacances : relief, plage, mer, ponton, transats, paillote. Créée seulement au premier voyage, très loin de la ville.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../game';
import { G, groups, RAPIER } from '../core/physics';
import type { Item } from './things';
import { Builder } from './builder';
import { Flore, type Plante } from './flora';
import { Sea } from '../render/sea';
import { auSud, bruit, ILE, LIMITE, mer, retard, rivage, sol, vague, ZONE } from './relief';
import { Vacanciers, type Coin } from '../entities/vacancier';
import { bateau } from './bagages';
import { Kit } from './kit';
import { Fonds, MARIN } from './fonds';
import { Abysse } from '../render/abysse';
import { Peche } from '../systems/peche';
import { Engins } from '../entities/engins';
import { Hotel, JARDIN, PARASOLS, PISCINE, TERRASSE, TRANSATS } from './hotel';

const sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
/** Terrain plat gardé libre derrière la plage (l'hôtel). [x0, z0, x1, z1] */
export const CLAIRIERE = [-22, -14, 26, 11];
const PONTON = { x: -30, l: 2.3, y: 0.62, n: 24 };
/** Un peu de hasard, mais toujours le même : l'île ne change pas d'une partie à l'autre. */
function hasard(s: number) { return () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646; }

export class Island {
  /** Le joueur est sur l'île. */
  on = false; private made: Promise<void> | null = null; group = new THREE.Group(); private monde = new THREE.Group(); sea!: Sea; private flore!: Flore; gens!: Vacanciers;
  private bouees!: THREE.InstancedMesh; private bouPos: [number, number, number, number][] = []; private uT = { value: 0 }; private trempe = 0; private remous = 0; private torches: THREE.Mesh[] = []; private ponZ = 0; private stepT = 0;
  coins: Coin[] = []; hotel: Hotel; /** Jet-skis et sous-marin. */ engins: Engins | null = null; /** Cannes, seau, poissons. */ peche: Peche | null = null; fonds!: Fonds; private abysse!: Abysse; /** Numéro de la collision du relief. */ solId = -1; /** 1 quand la caméra est sous l'eau. */ uSous = { value: 0 }; private terre: THREE.Object3D[] = [];
  constructor(private g: Game) { this.hotel = new Hotel(g, this); this.group.position.set(ILE.x, 0, ILE.z); this.group.visible = this.monde.visible = false; g.view.scene.add(this.group, this.monde); }
  get ready() { return !!this.sea; }
  get gensParent() { return this.monde; }
  get temps() { return this.uT.value; }

  // ---------- Coordonnées ----------
  /** Point de la plage sud : x, distance au bord de l'eau → monde. */
  private plage(x: number, d: number) { const z = auSud(x, d); return new THREE.Vector3(ILE.x + x, sol(x, z), ILE.z + z); }
  /** Là où le bateau de l'aéroport te dépose. */ get debarque() { return new THREE.Vector3(ILE.x + PONTON.x - 1.6, PONTON.y + 0.05, ILE.z + this.ponZ + PONTON.n + 1.2); }
  private bateau!: THREE.Group;
  get arrivee() { const p = this.plage(3, 23); p.y += 0.05; return p; }
  /** L'eau à cet endroit : surface (avec les vagues), niveau calme, fond. null = hors de l'île. */
  eau(x: number, z: number) { if (!this.on) return null; const lx = x - ILE.x, lz = z - ILE.z, bassin = this.hotel.eau(lx, lz); if (bassin) return bassin; const d = rivage(lx, lz); if (d > 4) return null; const fond = sol(lx, lz, d); return { y: mer(lx, lz, this.sea.t, d, fond), calme: 0, fond, d }; }
  /** Hauteur minimale de la caméra : ni dans le sable, ni sous l'eau. */
  plancher(x: number, z: number) { const w = this.eau(x, z); return Math.max(sol(x - ILE.x, z - ILE.z) + 0.2, w ? w.y + 0.18 : -99, this.hotel.sur(x - ILE.x, z - ILE.z) ? TERRASSE + 0.18 : -99); }
  surface(p: THREE.Vector3): 'wood' | 'sable' | 'grass' | 'tile' { const x = p.x - ILE.x, z = p.z - ILE.z; if (this.hotel.sur(x, z)) return x > -20.8 && x < -7.1 && z < -6.2 ? 'wood' : 'tile'; if (p.y > sol(x, z) + 0.12) return 'wood'; return this.herbe(x, z, rivage(x, z)) > 0.5 ? 'grass' : 'sable'; }
  /** Ligne des bouées : on ne nage pas plus loin. Renvoie de combien on dépasse. */
  dehors(x: number, z: number) { return this.engins?.proche(x - ILE.x, z - ILE.z) ? -1 : -LIMITE - rivage(x - ILE.x, z - ILE.z); }
  lieu(p: THREE.Vector3) {
    const x = p.x - ILE.x, z = p.z - ILE.z, d = rivage(x, z); if (Math.abs(x - PONTON.x) < 3 && z > this.ponZ - 1 && p.y > 0.4) return 'Le ponton'; if (d < -1) return this.enMer(x, p.y, z, d); const h = this.hotel.lieu(x, z); if (h) return h; if (d < 26) return 'La plage'; return z < -14 ? 'La jungle' : 'La palmeraie';
  }

  private enMer(x: number, y: number, z: number, d: number) {
    if (y < -1.4 && this.engins?.mien === this.engins?.sub) { const F = this.fonds, pres = (p: THREE.Vector3, r: number) => Math.hypot(p.x - x, p.z - z) < r; if (pres(F.epave, 34)) return 'L’épave du voilier'; if (pres(F.avion, 20)) return 'L’avion englouti'; if (pres(F.amphores, 18)) return 'Le trésor aux amphores'; if (pres(F.arche, 14)) return 'L’arche'; if (pres(F.algues, 30)) return 'La forêt d’algues'; return d > -48 ? 'Le lagon' : d > -90 ? 'Le jardin de corail' : d > -122 ? 'Le tombant' : 'Le grand bleu'; }
    return d < -60 ? 'Le large' : 'La mer';
  }

  // ---------- Aller et venir ----------
  prepare() { return (this.made ??= this.build().catch((e) => { this.made = null; throw e; })); }
  /** Montre ou cache l'île (voir decor() dans game.ts). */
  montre(v: boolean) { if (!v) this.peche?.quitte(); this.on = v; this.group.visible = this.monde.visible = v; this.g.sound.mer(0, 0, 0); if (v) this.engins?.range(); }
  get groupes() { return [this.group, this.monde]; }

  // ---------- Construction ----------
  private async build() {
    const g = this.g, P = g.physics, was = P.o; this.sea = undefined!; P.o = { x: ILE.x, z: ILE.z, r: 0, y: 0 }; const b = new Builder(this.monde, g.assets, P); let sea: Sea;
    try { sea = new Sea(this.group, g.sky); this.terrain(sea); this.ponton(b); this.paillote(b); this.rochers(); b.flush(); this.hotel.build(this.monde, this.chaume, sea.noise, this.uT); } finally { P.o = was; }
    const plantes = this.plantes(); this.flore = new Flore(this.group, g.assets, plantes, this.group.position); 
    const [transat, parasol, cabane, barque, surf, ballon] = await Promise.all([...['transat_toile', 'parasol', 'cabane_sauveteur', 'barque', 'planche_surf', 'ballon_plage'].map((n) => g.assets.glb(`models/ile/${n}.glb`)), this.flore.load()]) as THREE.Group[];
    this.mobilier(transat, parasol); this.decor(cabane, barque, surf, ballon); this.balises(); this.lampes();
    P.step(1 / 60); this.gens = new Vacanciers(g, this, this.coins); this.terre = this.group.children.filter((c) => c !== this.terrainMesh && c !== this.bouees && c !== this.bateau); this.fonds = new Fonds(g); this.group.add(this.fonds.group, this.fonds.dehors); const engins = new Engins(g, this, { x: PONTON.x, y: PONTON.y, e: this.ponZ + PONTON.n }); const peche = new Peche(g, this, { x: PONTON.x, y: PONTON.y, e: this.ponZ + PONTON.n }); this.sea = sea; await Promise.all([this.gens.load(), this.fonds.build(sea.noise, this.uT), engins.build(), peche.build()]); this.peche = peche; this.sea = undefined!; this.abysse = new Abysse(this.group, g.sky, sea.noise); this.engins = engins; await g.assets.ready(); this.sea = sea; P.step(1 / 60);
  }

  /** Le sol : sable sec, sable mouillé, herbe et roche mélangés, avec les reflets du soleil au fond de l'eau. */
  private terrain(sea: Sea) {
    const { x0, x1, z0, z1, pas } = ZONE, nx = Math.round((x1 - x0) / pas), nz = Math.round((z1 - z0) / pas), n = (nx + 1) * (nz + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), w = new Float32Array(n * 2), D = new Float32Array(n), I: number[] = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i, x = x0 + i * pas, z = z0 + j * pas, d = (D[k] = rivage(x, z)); pos[k * 3] = x; pos[k * 3 + 1] = sol(x, z, d); pos[k * 3 + 2] = z; uv[k * 2] = x / 2.6; uv[k * 2 + 1] = -z / 2.6; w[k * 2] = this.herbe(x, z, d); w[k * 2 + 1] = d; }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i, X = x0 + i * pas, Z = z0 + j * pas; if (X + pas > PISCINE.x0 - 0.3 && X < PISCINE.x1 + 0.3 && Z + pas > PISCINE.z0 - 0.3 && Z < PISCINE.z1 + 0.3) continue; /* le bassin de l'hôtel */ if (Math.max(D[k], D[k + 1], D[k + nx + 1], D[k + nx + 2]) < -LIMITE - 14) continue; const a = k, b = k + 1, c = k + nx + 2, d = k + nx + 1; (i + j) % 2 ? I.push(a, d, c, a, c, b) : I.push(a, d, b, b, d, c); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aSol', new THREE.BufferAttribute(w, 2)); geo.setIndex(I); geo.computeVertexNormals();
    const A = this.g.assets, sable = A.mat('dense_sand', { size: 1 }), T = (f: string) => A.mat(f, { size: 1 }).map!, mat = new THREE.MeshStandardMaterial({ map: sable.map, normalMap: sable.normalMap, roughness: 1, normalScale: new THREE.Vector2(0.95, 0.95) });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uHumide: { value: T('damp_beach_sand') }, uHerbe: { value: T('leafy_grass') }, uRoche: { value: T('rock_face_03') }, uBruit: { value: sea.noise }, uT: this.uT, uSous: this.uSous });
      s.vertexShader = 'attribute vec2 aSol; varying vec2 vSol; varying vec3 vIle; varying float vPlat;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSol = aSol; vIle = position; vPlat = normal.y;');
      s.fragmentShader = 'uniform sampler2D uHumide, uHerbe, uRoche, uBruit; uniform float uT, uSous; varying vec2 vSol; varying vec3 vIle; varying float vPlat; float mouille = 0., gazon = 0.;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        vec2 p = vIle.xz; vec4 br = texture2D(uBruit, p*.021), bf = texture2D(uBruit, p*.13); float tache = br.w*.6 + bf.w*.4;
        vec3 sec = mix(texture2D(map, vMapUv).rgb, texture2D(map, vMapUv.yx*.31 + .37).rgb, .45) / vec3(.295,.218,.126) * vec3(.6,.485,.325) * (.8 + .4*tache);
        vec3 hum = texture2D(uHumide, vMapUv*.8).rgb / vec3(.151,.119,.075) * vec3(.33,.255,.165);
        mouille = smoothstep(.42, .1, vIle.y + (tache-.5)*.22); vec3 col = mix(sec, hum, mouille); col = mix(col, vec3(.5,.45,.34)*(.8+.4*tache), smoothstep(-.3,-2.6, vIle.y)*.7);
        gazon = smoothstep(.35, .62, vSol.x + (tache-.5)*.55); vec3 h1 = texture2D(uHerbe, vMapUv*.8).rgb, h2 = texture2D(uHerbe, vMapUv.yx*.27).rgb; vec3 her = mix(h1, h2, .4) / vec3(.32,.236,.106) * vec3(.115,.155,.045) * (.7 + .6*tache); col = mix(col, her, gazon);
        float pente = smoothstep(.86, .74, vPlat); col = mix(col, texture2D(uRoche, vMapUv*.5).rgb*1.15, pente); gazon = max(gazon, pente);
        if (vIle.y < .05) { float k1 = texture2D(uBruit, p*.23 + uT*vec2(.021,.013)).b, k2 = texture2D(uBruit, p*.26 - uT*vec2(.017,.019)).b; float ca = min(k1,k2); col *= .92 + 1.7 * ca*ca*sqrt(ca) * smoothstep(.05,-.35, vIle.y) * mix(smoothstep(-5.5,-1.2, vIle.y), 1., uSous); }
        diffuseColor.rgb *= col;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(1., .42, mouille*(1.-gazon));')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, nonPerturbedNormal, max(mouille*.55, gazon*.7)));');
    };
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = false; this.terrainMesh = m; this.group.add(m); m.updateMatrixWorld(true); this.group.updateMatrixWorld(true); this.solId = this.g.physics.staticMesh(m).handle;
  }
  private terrainMesh!: THREE.Mesh;
  /** Où pousse l'herbe : derrière la plage, sauf sur l'allée de sable. */
  private herbe(x: number, z: number, d: number) { const sud = z > 0 ? sm(d, 23, 31) : sm(d, 7, 14), al = Math.abs(x - 3 - Math.sin(z * 0.09) * 1.6); return sud * (z > 4 ? sm(al, 1.5, 2.8) : 1); }

  private libre(x: number, z: number, r: number) { const [a, b, c, d] = CLAIRIERE; return !(x > a - r && x < c + r && z > b - r && z < d + r) && Math.abs(x - 3) > 2.8 + r * 0.4; }
  private plantes() {
    const L: Plante[] = [], R = hasard(4242), near = (x: number, z: number, r: number, big: boolean) => L.some((p) => (big ? p.k < 4 : true) && Math.hypot(p.x - x, p.z - z) < r), put = (k: number, x: number, z: number, s: number, r = R() * 6.3) => L.push({ k, x, z, y: sol(x, z) - (k < 4 ? 0.06 : 0.03), s, r });
    // Quelques palmiers penchés vers la mer, au bord de la plage
    for (const [x, d, k, s, r] of [[-43, 12, 1, 0.95, 2.6], [-48, 15, 1, 0.8, 3.4], [-21, 24, 0, 1, 0.6], [30, 23, 1, 0.9, 2.9], [43, 12, 1, 1, 3.3], [47, 16, 0, 0.95, 4], [39, 20, 3, 0.95, 1], [-38, 19, 3, 1, 5], [19, 25, 0, 0.9, 2]]) put(k, x, auSud(x, d), s, r);
    // Palmeraie derrière le sable, puis jungle sur les collines
    for (let i = 0; i < 900 && L.length < 26; i++) { const x = -60 + R() * 120, d = 23 + R() ** 1.5 * 14, z = auSud(x, d); if (rivage(x, z) < 16 || Math.abs(x + 14) < 6.5 || !this.libre(x, z, 1.5) || near(x, z, 5.5, true)) continue; put([0, 2, 3, 0, 2, 1][Math.floor(R() * 6)], x, z, 0.8 + R() * 0.35); }
    for (let i = 0; i < 1500 && L.length < 62; i++) { const x = -68 + R() * 136, z = -52 + R() * 50, d = rivage(x, z); if (d < 7 || !this.libre(x, z, 3) || near(x, z, 5, true)) continue; put([2, 0, 3, 2, 4, 2][Math.floor(R() * 6)], x, z, 0.85 + R() * 0.4); }
    for (let i = 0; i < 2500 && L.length < 130; i++) { const x = -68 + R() * 136, z = -52 + R() * 90, d = rivage(x, z); if (d < (z > 0 ? 27 : 8) || (Math.abs(x + 14) < 6 && d < 36) || !this.libre(x, z, 0.4) || near(x, z, 2, false)) continue; const j = z < -12; const k = R() < 0.2 ? 4 : R() < 0.5 ? 5 : 6; put(k, x, z, k === 4 ? 0.8 + R() * 0.5 : j ? 1.1 + R() * 1.1 : 0.75 + R() * 0.6); }
    for (const [k, x, z, s] of JARDIN) put(k, x, z, s);
    const T = [0.2, 0.2, 0.18, 0.2, 0.09]; for (const p of L) if (T[p.k]) this.g.physics.world.createCollider(RAPIER.ColliderDesc.cylinder(1.6, T[p.k] * p.s).setTranslation(ILE.x + p.x, p.y + 1.6, ILE.z + p.z).setCollisionGroups(groups(G.STATIC, 0xffff)));
    return L;
  }

  /** Ponton de bois qui avance dans la mer, avec son échelle. */
  private ponton(b: Builder) {
    const A = this.g.assets, bois = [0, 1, 2].map((i) => A.mat('weathered_planks', { size: 1.7, color: new THREE.Color().setScalar([3.1, 3.7, 2.6][i]) })), pieu = A.mat('weathered_planks', { size: 1.1, color: new THREE.Color().setScalar(1.9) }), { x, l, y, n } = PONTON, z0 = (this.ponZ = auSud(x, 6)), R = hasard(9);
    const planche = (cx: number, z: number, long: number) => b.box(bois[Math.floor(R() * 3)], cx + (R() - 0.5) * 0.05, y - 0.03 + (R() - 0.5) * 0.012, z, long, 0.055, 0.178);
    for (let z = z0; z < z0 + n; z += 0.195) planche(x, z, l); const e = z0 + n; for (let z = e; z < e + 4; z += 0.195) planche(x, z, 6);
    for (const s of [-1, 1]) for (let z = z0; z < e + 3; z += 3.4) { const px = x + s * (z > e - 1 ? 2.8 : l / 2 - 0.08), f = sol(px, z); b.box(pieu, px, (y + 0.35 + f - 0.6) / 2, z + 0.2, 0.19, y + 0.35 - f + 0.6, 0.19, { solid: true }); }
    for (const s of [-1, 1]) { b.box(pieu, x + s * 0.8, y - 0.15, z0 + n / 2, 0.12, 0.18, n); b.box(pieu, x + s * 2.2, y - 0.15, e + 2, 0.12, 0.18, 4); }
    const P = this.g.physics; for (let z = z0; z < e; z += 4) P.staticBox(x, y - 0.1, Math.min(z + 2, e - 0.01), l, 0.2, 4.02); P.staticBox(x, y - 0.1, e + 2, 6, 0.2, 4); P.staticBox(x, y - 0.3, z0 - 0.25, l, 0.4, 0.6);
    for (const s of [-1, 1]) b.box(pieu, x + 3.02, y - 0.55, e + 2 + s * 0.27, 0.06, 2.6, 0.06); for (let k = 0; k < 6; k++) b.box(bois[1], x + 3.04, y - 0.12 - k * 0.3, e + 2, 0.05, 0.05, 0.54);
    const pied = new THREE.Vector3(ILE.x + x + 3.1, 0.15, ILE.z + e + 2); this.g.things.add({ id: 'assise-echelle', pos: pied, reach: 2.4, sight: false, label: () => (this.on && this.g.player.nage ? 'Monter sur le ponton' : null), use: () => { this.g.sound.splash(); this.g.player.warp(new THREE.Vector3(ILE.x + x + 2.2, y + 0.03, ILE.z + e + 2), -Math.PI / 2); } });
    // Navette pour l'aéroport, amarrée au bout du ponton
    const k = new Kit(this.g, this.group, { x: 0, y: 0, z: 0 }, 'ponton'), bx = x - 4.25, bz = e + 2; this.bateau = bateau(k, bx, 0, bz, Math.PI / 2, 'Air Lagon · Navette'); P.staticBox(bx, 0.5, bz, 2.3, 1.2, 8); for (const s of [-1, 1]) b.box(pieu, x - 2.85, y + 0.55, e + 2 + s * 1.7, 0.16, 1.5, 0.16); b.box(pieu, x - 2.6, y + 1.15, e + 0.25, 0.1, 2.3, 0.1); for (const r of [0, Math.PI]) { k.texte('Navette bateau', x - 2.6, y + 2.1, e + 0.25 + (r ? -0.07 : 0.07), 1.5, 0.3, r, '#1fa7b4', '#ffffff', false); k.texte('Aéroport', x - 2.6, y + 1.8, e + 0.25 + (r ? -0.07 : 0.07), 1.5, 0.24, r, '#f3ead6', '#12405a', false); } b.box(pieu, x - 1.55, y + 0.95, z0 + 0.5, 0.09, 1.9, 0.09); k.texte('Bateau pour l’aéroport', x - 1.55, y + 1.72, z0 + 0.43, 1.7, 0.28, Math.PI, '#f3ead6', '#12405a', false);
    this.g.things.add({ id: 'navette-bateau', pos: new THREE.Vector3(ILE.x + x - 3.1, y + 0.9, ILE.z + e + 2), reach: 2.4, sight: false, label: () => (this.on && this.g.player.free && !this.g.player.nage && !this.g.player.held ? 'Prendre le bateau pour l’aéroport' : null), use: () => void this.g.vol.part('ile') });
  }

  /** Bar de plage : poteaux, comptoir et grand toit de paille. */
  private paillote(b: Builder) {
    const A = this.g.assets, bois = A.mat('weathered_planks', { size: 1.2, color: new THREE.Color().setScalar(3.4) }), clair = A.mat('weathered_planks', { size: 1.4, color: new THREE.Color(5.2, 4.7, 4) }), x = -14, z = auSud(-14, 30), y = sol(x, z);
    b.box(bois, x, y - 0.12, z, 6.6, 0.5, 5.2, { solid: true }); const s = y + 0.13; for (const i of [-1, 1]) for (const j of [-1, 1]) b.box(bois, x + i * 2.9, s + 1.2, z + j * 2.2, 0.17, 2.6, 0.17, { solid: true });
    b.box(clair, x, s + 0.52, z + 1.7, 5.2, 1.04, 0.1, { solid: true }); b.box(bois, x, s + 1.07, z + 1.72, 5.5, 0.06, 0.62, { solid: true }); for (const i of [-1, 1]) b.box(clair, x + i * 2.55, s + 0.52, z + 0.75, 0.1, 1.04, 1.85, { solid: true });
    b.box(clair, x, s + 1.05, z - 2.1, 5.2, 2.1, 0.08, { solid: true }); for (const h of [1.2, 1.62]) b.box(bois, x, s + h, z - 1.93, 4.4, 0.04, 0.3); const verre = ['#c8672c', '#3f8f6a', '#e0b23a', '#8f2f3a', '#5c89b8', '#e8e2d0'].map((c) => A.plain(c, 0.18)), R = hasard(77);
    for (const h of [1.22, 1.64]) for (let i = -2; i < 2; i += 0.17 + R() * 0.12) { const t = 0.2 + R() * 0.1; b.box(verre[Math.floor(R() * 6)], x + i, s + h + t / 2, z - 1.93, 0.07, t, 0.07); }
    for (let i = -2; i <= 2; i++) { const sx = x + i * 1.05, sz = z + 2.72; b.box(bois, sx, s + 0.72, sz, 0.36, 0.05, 0.36, { solid: true }); for (const a of [-1, 1]) for (const c of [-1, 1]) b.box(bois, sx + a * 0.14, s + 0.35, sz + c * 0.14, 0.04, 0.7, 0.04); b.box(bois, sx, s + 0.3, sz, 0.3, 0.03, 0.3); }
    const toit = this.paille(4.6, 1.9, 4, 1.35); toit.rotateY(Math.PI / 4); toit.scale(1, 1, 0.84); const m = new THREE.Mesh(toit, this.chaume); m.position.set(x, s + 2.35, z); m.castShadow = m.receiveShadow = true; this.group.add(m); this.bar = new THREE.Vector3(x, s, z);
  }
  bar = new THREE.Vector3(); private get chaume() { return this.g.assets.mat('reed_roof_03', { size: 1.5, side: THREE.DoubleSide, color: new THREE.Color(1.75, 1.6, 1.35) }); }
  /** Toit de paille : cône ou pyramide, au bord irrégulier. */
  private paille(r: number, h: number, seg: number, k = 1) {
    const P: number[] = [], U: number[] = [], I: number[] = [], per = seg === 4 ? 14 : 1, R = hasard(seg * 31 + 5), pt = (a: number, i: number, rr: number) => { if (seg !== 4) return [Math.cos(a) * rr, Math.sin(a) * rr]; const c = Math.floor(i / per) % 4, f = (i % per) / per, A = (c * Math.PI) / 2, B = A + Math.PI / 2; return [lerp(Math.cos(A), Math.cos(B), f) * rr, lerp(Math.sin(A), Math.sin(B), f) * rr]; };
    const N = seg === 4 ? per * 4 : seg * 3, layers: [number, number, number][] = [[0.02, h, 0.62], [0.42, h * 0.53, 1]]; // deux couches qui se recouvrent
    for (const [top, y, bas] of layers) { const o = P.length / 3; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, [x0, z0] = pt(a, i % N, r * top), jag = 1 + (R() - 0.5) * 0.035, [x1, z1] = pt(a, i % N, r * bas * jag), y1 = h * (1 - bas) - 0.02 - R() * 0.09 * k, u = (i / N) * r * 5; P.push(x0, y + 0.03, z0, x1, y1, z1); const len = Math.hypot(r * (bas - top), y - y1); U.push(u, len, u, 0); } for (let i = 0; i < N; i++) I.push(o + i * 2, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }

  private rochers() {
    const R = hasard(515), A = this.g.assets, mat = A.mat('rock_face_03', { size: 2.2, color: new THREE.Color(0.95, 1.2, 1.55) }), all: THREE.BufferGeometry[] = [];
    const L: [number, number, number][] = [[-54, 2, 2.9], [-57, -4, 2.2], [-51, -6, 1.4], [-59, 4, 2], [-49, 3, 1], [-62, -8, 2.5], [53, 1, 2.6], [56, -4, 3], [50, -4, 1.3], [59, 3, 1.9], [61, -9, 2.3], [48, 2, 0.8], [36, -24, 1.7], [39, -27, 1.2]];
    for (const [x, d, r] of L) {
      const z = auSud(x, d), g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, s = R() * 90, k = [0.85 + R() * 0.5, 0.62 + R() * 0.3, 0.85 + R() * 0.4], v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = bruit(v.x * 1.6 + s, v.y * 1.6 + v.z * 1.9) * 0.5 + bruit(v.x * 3.7 - v.y * 2 + s, v.z * 3.9) * 0.26 + bruit(v.x * 8 + v.y * 7, v.z * 8 - s) * 0.1; v.multiplyScalar(r * (0.66 + n)); p.setXYZ(i, v.x * k[0], v.y * k[1], v.z * k[2]); }
      g.rotateY(R() * 6); g.translate(x, sol(x, z) + r * 0.12, z); all.push(g);
    }
    const g = mergeGeometries(all)!; g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i += 3) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); for (let j = i; j < i + 3; j++) ay > ax && ay > az ? uv.setXY(j, p.getX(j), p.getZ(j)) : ax > az ? uv.setXY(j, p.getZ(j), p.getY(j)) : uv.setXY(j, p.getX(j), p.getY(j)); }
    // Normales adoucies : on regroupe les sommets confondus
    const acc = new Map<string, THREE.Vector3>(), key = (i: number) => `${Math.round(p.getX(i) * 400)},${Math.round(p.getY(i) * 400)},${Math.round(p.getZ(i) * 400)}`; for (let i = 0; i < p.count; i++) { const k = key(i), v = acc.get(k) ?? new THREE.Vector3(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); acc.set(k, v); } for (let i = 0; i < p.count; i++) { const v = acc.get(key(i))!.clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; this.group.add(m); this.group.updateMatrixWorld(true); this.g.physics.staticMesh(m);
  }

  /** Transats, parasols de paille, parasols de toile et serviettes. */
  private mobilier(transat: THREE.Group, parasol: THREE.Group) {
    const g = this.g, A = g.assets, R = hasard(2025), P = g.physics, V = THREE.Vector3, Y = new V(0, 1, 0), chairs: THREE.Matrix4[] = [], straw: THREE.Vector3[] = [], toile: [THREE.Vector3, number][] = [];
    const chaise = (x: number, z: number, face: number, y = sol(x, z) - 0.02) => { const p = new V(x, y, z); chairs.push(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(Y, face), new V(1, 1, 1))); const w = p.clone().add(this.group.position), i = chairs.length; this.coins.push({ type: 'transat', id: 'transat-' + i, p: w.clone().add(new V(Math.sin(face) * 0.24, 0.42, Math.cos(face) * 0.24)), face, pris: false }); P.staticBox(w.x, w.y + 0.2, w.z, 0.62, 0.4, 0.95, face); };
    for (const [d, dec] of [[12.5, 0], [18.5, 3.4]]) for (let x = -20.8 + dec; x < 25; x += 6.8) { if (Math.abs(x - 3) < 2.6) continue; const px = x + (R() - 0.5) * 0.9, z = auSud(px, d + (R() - 0.5) * 1.2); straw.push(new V(px, sol(px, z), z)); for (const s of [-1, 1]) if (R() < 0.93) chaise(px + s * 0.95, z + 0.25 + R() * 0.25, (R() - 0.5) * 0.3 - s * 0.06); }
    for (const [x, z] of PARASOLS) straw.push(new V(x, TERRASSE, z)); this.auBassin = this.coins.length; for (const [x, z, f] of TRANSATS) chaise(x, z, f, TERRASSE);
    const im = (geo: THREE.BufferGeometry, mat: THREE.Material, M: THREE.Matrix4[]) => { const m = new THREE.InstancedMesh(geo, mat, M.length); M.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.group.add(m); return m; };
    transat.updateMatrixWorld(true); transat.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const i = im(m.geometry, m.material as THREE.Material, chairs.map((c) => c.clone().multiply(m.matrixWorld))); chairs.forEach((_, k) => i.setColorAt(k, new THREE.Color(['#ffffff', '#fff1dc', '#f2fbff'][k % 3]))); } });
    const cone = this.paille(1.55, 0.85, 16), mats = straw.map((p) => new THREE.Matrix4().compose(p.clone().setY(p.y + 1.98), new THREE.Quaternion().setFromAxisAngle(Y, R() * 6), new V(1, 1, 1))); im(cone, this.chaume, mats);
    const mat = new THREE.CylinderGeometry(0.045, 0.06, 2.75, 9); mat.translate(0, 1.375, 0); im(mat, A.mat('weathered_planks', { size: 0.6, color: new THREE.Color().setScalar(3.6) }), straw.map((p) => new THREE.Matrix4().makeTranslation(p.x, p.y - 0.1, p.z))); for (const p of straw) P.staticBox(ILE.x + p.x, p.y + 1, ILE.z + p.z, 0.12, 2, 0.12);
    // Serviettes sous des parasols de couleur, plus près de l'eau et sur les côtés
    const themes = [['#d8402f', '#f4efe4'], ['#e9b430', '#f4efe4'], ['#1f8f9d', '#f4efe4'], ['#33548f', '#f1e9d8']], drap: { p: number[]; c: number[]; i: number[] } = { p: [], c: [], i: [] };
    const serviette = (x: number, z: number, a: number, t: number) => {
      const c = [new THREE.Color(themes[t][0]), new THREE.Color(themes[t][1])], W = 0.46, H = 0.95, n = 14; for (let i = 0; i < n; i++) { const o = drap.p.length / 3, k = c[i < 2 || i > 11 ? 1 : (i >> 1) % 2]; for (const [u, v] of [[-W, i], [W, i], [W, i + 1], [-W, i + 1]]) { const lz = -H + (v / n) * 2 * H, px = x + u * Math.cos(a) + lz * Math.sin(a), pz = z - u * Math.sin(a) + lz * Math.cos(a); drap.p.push(px, sol(px, pz) + 0.022, pz); drap.c.push(k.r, k.g, k.b); } drap.i.push(o, o + 2, o + 1, o, o + 3, o + 2); }
      const tete = new V(ILE.x + x - Math.sin(a) * 0.72, 0, ILE.z + z - Math.cos(a) * 0.72); tete.y = sol(tete.x - ILE.x, tete.z - ILE.z) + 0.04; this.coins.push({ type: 'serviette', id: 'serviette-' + this.coins.length, p: tete, face: a, pris: false });
    };
    ([[-24.5, 10], [-17, 8], [-8, 7.8], [9, 8.2], [16.5, 7.6], [24, 8.8], [30, 11]] as [number, number][]).forEach(([x, d], i) => { const z = auSud(x, d), t = i % 4; toile.push([new V(x, sol(x, z), z), t]); const a = (R() - 0.5) * 0.7; serviette(x - 0.95, z + 0.35, a, t); if (i % 3) serviette(x + 0.85, z + 0.2, a + 0.15, (t + 1) % 4); });
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(drap.p, 3)); dg.setAttribute('color', new THREE.Float32BufferAttribute(drap.c, 3)); dg.setIndex(drap.i); dg.computeVertexNormals(); const dm = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); dm.receiveShadow = true; this.group.add(dm);
    parasol.updateMatrixWorld(true); themes.forEach((t, k) => {
      const parts: THREE.BufferGeometry[] = []; parasol.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, n = src.attributes.position.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 3), v = new V(), N = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), name = (m.material as THREE.Material).name, col = new THREE.Color(/shade[135]/.test(name) ? t[0] : /shade/.test(name) ? t[1] : '#e9e7e1'); for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(m.matrixWorld).toArray(p, i * 3); v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(N).normalize().toArray(q, i * 3); col.toArray(c, i * 3); } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(p, 3)); e.setAttribute('normal', new THREE.BufferAttribute(q, 3)); e.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(e); });
      const mine = toile.filter(([, i]) => i === k).map(([p]) => new THREE.Matrix4().compose(p.clone().setY(p.y - 0.08), new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 0.12, R() * 6, (R() - 0.5) * 0.12)), new V(1, 1, 1))); if (mine.length) im(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), mine);
    });
    for (const [p] of toile) P.staticBox(ILE.x + p.x, p.y + 1, ILE.z + p.z, 0.09, 2, 0.09);
    for (const c of this.coins) { const tr = c.type === 'transat'; g.things.add({ id: `assise-${c.id}`, pos: c.p.clone().add(new V(0, tr ? 0.1 : 0.06, 0)), reach: 1.9, sight: false, label: () => (!this.on || c.pris || !g.player.free || g.player.held || g.player.nage ? null : tr ? 'S’installer sur le transat' : 'S’allonger sur la serviette'), use: () => (tr ? g.player.sit(c.p, c.face, c.id) : g.player.lie(c.p.clone(), c.face)) }); }
  }

  private decor(cabane: THREE.Group, barque: THREE.Group, surf: THREE.Group, ballon: THREE.Group) {
    const g = this.g, pose = (o: THREE.Group, x: number, d: number, face: number, dy = 0, solid = true) => { const z = auSud(x, d); o.position.set(x, sol(x, z) + dy, z); o.rotation.y = face; o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = m.receiveShadow = true; const k = (m as THREE.Mesh).material as THREE.MeshStandardMaterial; k.transparent = false; k.metalness = 0; } }); this.group.add(o); o.updateMatrixWorld(true); if (solid) g.physics.staticMesh(o); return o; };
    const mats = (o: THREE.Group, f: (m: THREE.MeshStandardMaterial) => void) => o.traverse((m) => { if ((m as THREE.Mesh).isMesh) f((m as THREE.Mesh).material as THREE.MeshStandardMaterial); });
    mats(cabane, (m) => { m.side = THREE.DoubleSide; }); mats(barque, (m) => { m.color.setRGB(4.6, 3.7, 2.8); m.aoMap = null; }); pose(cabane, 37, 14, 0, -0.12); pose(barque, -38, 4.5, 2.3, -0.12); const a = pose(surf, -9.6, 27.5, 0.3, -0.18), c = surf.clone(true); this.group.add(a, c); a.rotation.z = 0.07; a.rotation.x = -0.1; pose(c, -8.8, 27.7, 0.1, -0.2); c.rotation.z = -0.09; c.rotation.x = -0.08; c.traverse((m) => { const k = m as THREE.Mesh; if (k.isMesh) { k.material = (k.material as THREE.MeshStandardMaterial).clone(); (k.material as THREE.MeshStandardMaterial).color.set('#7fc4d8'); } });
    this.sauveteur = this.plage(37, 14); { const c = this.sauveteur, a = Math.atan2(1.4, 1.65) / 2; g.physics.world.createCollider(RAPIER.ColliderDesc.cuboid(0.52, 0.03, 1.09).setTranslation(c.x, c.y + 0.68, c.z + 2.32).setRotation({ x: Math.sin(a), y: 0, z: 0, w: Math.cos(a) }).setCollisionGroups(groups(G.STATIC, 0xffff))); } /* rampe invisible sur l'escalier */ const p = this.plage(20, 5), was = g.physics.o; ballon.traverse((m) => { if ((m as THREE.Mesh).isMesh) m.castShadow = m.receiveShadow = true; }); g.physics.o = { x: 0, z: 0, r: 0, y: 0 }; const i = g.things.item('ballon-plage', '', { label: 'le ballon', mass: 0.25, round: true }, p.x, p.y + 0.02, p.z, 0, { obj: ballon }); g.physics.o = was; g.prise(i); i.rest(); this.ballon = i;
  }
  /** Premier transat de la piscine dans « coins ». */ auBassin = 0; sauveteur = new THREE.Vector3(); private ballon: Item | null = null;

  /** Bouées : la limite de baignade, autour de la baie. */
  private balises() {
    for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; let r = 40, s = 160; for (let i = 0; i < 24; i++) { const x = Math.cos(a) * r, z = Math.sin(a) * r; r += rivage(x, z) > -LIMITE ? s : -s; s /= 2; } const x = Math.cos(a) * r, z = Math.sin(a) * r, d = rivage(x, z); this.bouPos.push([x, z, d, sol(x, z, d)]); }
    const s = new THREE.SphereGeometry(0.34, 16, 12); s.scale(1, 0.85, 1); this.bouees = new THREE.InstancedMesh(s, new THREE.MeshStandardMaterial({ color: '#ff5a1c', roughness: 0.35 }), 40); this.bouees.frustumCulled = false; this.bouees.castShadow = true; this.group.add(this.bouees);
  }

  /** Torches le long de l'allée et guirlande de la paillote, le soir. */
  private lampes() {
    const g = this.g, A = g.assets, bois = A.mat('weathered_planks', { size: 0.5, color: new THREE.Color().setScalar(2.4) }), pied = new THREE.CylinderGeometry(0.03, 0.035, 1.7, 7), coupe = new THREE.CylinderGeometry(0.085, 0.05, 0.17, 9), feu = new THREE.SphereGeometry(0.075, 8, 8); feu.scale(1, 1.7, 1);
    const at = (x: number, z: number, i: number) => { const y = sol(x, z), glow = new THREE.MeshStandardMaterial({ color: '#50240a', emissive: '#ff8a2c', emissiveIntensity: 0, roughness: 1 }), T = new THREE.Group(); const p = new THREE.Mesh(pied, bois), c = new THREE.Mesh(coupe, bois), f = new THREE.Mesh(feu, glow); p.position.y = 0.8; c.position.y = 1.7; f.position.y = 1.86; p.castShadow = c.castShadow = true; T.add(p, c, f); T.position.set(x, y, z); this.group.add(T); this.torches.push(f); g.light.lamps.push({ id: 'torche-' + i, pos: new THREE.Vector3(ILE.x + x, y + 2.05, ILE.z + z), color: '#ff9a4a', power: 13, on: false, auto: 'night', glow: [glow], kind: 'street' }); };
    let i = 0; for (const d of [23, 32]) for (const s of [-1, 1]) { const z = auSud(3, d), x = 3 + Math.sin(z * 0.09) * 1.6 + s * 2.3; at(x, z, i++); } for (const [x, d] of [[-19, 20], [13, 21], [-28, 7], [-32, 7]]) at(x, auSud(x, d), i++);
    const b = this.bar, glow = new THREE.MeshStandardMaterial({ color: '#4a2c12', emissive: '#ffb15c', emissiveIntensity: 0 }), L: THREE.Matrix4[] = []; for (const [x0, z0, x1, z1] of [[-2.9, 2.2, 2.9, 2.2], [-2.9, -2.2, -2.9, 2.2], [2.9, -2.2, 2.9, 2.2]]) for (let k = 0; k <= 12; k++) { const f = k / 12; L.push(new THREE.Matrix4().makeTranslation(b.x + lerp(x0, x1, f), b.y + 2.35 - Math.sin(f * Math.PI) * 0.22, b.z + lerp(z0, z1, f))); }
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), glow, L.length); L.forEach((x, k) => m.setMatrixAt(k, x)); this.group.add(m); g.light.lamps.push({ id: 'guirlande', pos: new THREE.Vector3(ILE.x + b.x, b.y + 2.1, ILE.z + b.z + 1), color: '#ffb670', power: 16, on: false, auto: 'night', glow: [glow], kind: 'street' });
  }

  // ---------- Chaque image ----------
  update(dt: number, live: boolean) {
    { const t = performance.now() / 1000; this.bateau.position.y = 0.02 + 0.05 * Math.sin(t * 0.9); this.bateau.rotation.set(0.018 * Math.sin(t * 0.8), Math.PI / 2, 0.012 * Math.sin(t * 0.63 + 1)); }
    const g = this.g, p = g.player, S = this.sea, u = S.u.uNage.value as THREE.Vector4, lx = p.pos.x - ILE.x, lz = p.pos.z - ILE.z; S.update(dt, g.sky, g.view.scene.fog as THREE.FogExp2); this.flore.quality = g.view.quality === 'basse' ? 0.55 : 1; this.uT.value = S.t; this.flore.update(dt, g.view.camera);
    const M = new THREE.Matrix4(); this.bouPos.forEach(([x, z, d, f], i) => this.bouees.setMatrixAt(i, M.makeRotationZ(Math.sin(S.t * 1.1 + i) * 0.16).setPosition(x, vague(x, z, S.t, d, f, retard(x, z)) + 0.06, z))); this.bouees.instanceMatrix.needsUpdate = true;
    for (const [i, f] of this.torches.entries()) f.scale.set(1 + Math.sin(S.t * 9 + i) * 0.1, 1 + Math.sin(S.t * 13 + i * 2) * 0.18, 1);
    const w = this.eau(p.pos.x, p.pos.z), im = w ? Math.max(0, w.y - p.pos.y) : 0, want = p.view || p.ride ? 0 : sm(im, 0.12, 0.9) * (0.3 + 0.7 * Math.min(1, p.speed / 1.1)); this.remous += (want - this.remous) * (1 - Math.exp(-dt * 4)); this.plouf = Math.max(0, this.plouf - dt * 0.8); u.set(lx, lz, Math.min(1.2, this.remous + this.plouf), Math.min(1, p.speed / 1.6) + this.plouf);
    const d = rivage(g.view.camera.position.x - ILE.x, g.view.camera.position.z - ILE.z), near = 1 - sm(Math.abs(d), 6, 70), ph = Math.sin(S.t * 0.85 + 1.2) * 0.5 + 0.5; this.sousLEau(dt); g.sound.mer(this.abysse.on ? 0 : 0.05 + near * 0.95, ph, dt);
    this.hotel.update(dt); this.peche?.update(dt, live); if (!live) return; for (const p of this.hotel.portes) p.update(dt); g.house.rideaux(dt); this.gens.update(dt);
    const B = this.ballon; if (B && !B.held) { const o = B.obj.position, e = this.eau(o.x, o.z), k = e ? THREE.MathUtils.clamp((e.y - o.y) / 0.2, 0, 1) : 0; if (k > 0) { const l = B.body.linvel(), f = 1 - dt * 2.2; B.body.setLinvel({ x: l.x * f, y: (l.y + k * 26 * dt) * (1 - dt * 3), z: l.z * f }, true); } } // il flotte
    if (p.nage) { g.needs.add('plaisir', dt * 0.35); g.needs.add('energie', -dt * 0.05); g.needs.add('hygiene', dt * 0.1); this.trempe = 1; } else if (p.state === 'sit' || p.state === 'lie') g.needs.add('plaisir', dt * 0.4); else if (d < 34) g.needs.add('plaisir', dt * 0.12);
    if (im > 0.05 && !p.nage && p.speed > 0.4 && (this.stepT -= dt * p.speed) < 0) { this.stepT = 0.75; g.sound.splash(); }
  }
  /** Position gardée dans la sauvegarde : laissé au large, le joueur reprend au bout du ponton. */
  repli(p: THREE.Vector3) { const q = this.engins?.ponton; return q && rivage(p.x - ILE.x, p.z - ILE.z) < -44 ? new THREE.Vector3(ILE.x + q.x, q.y + 0.05, ILE.z + q.e + 2) : p; }
  /** Passe d'un monde à l'autre quand la caméra traverse la surface. */
  private sousLEau(dt: number) {
    const g = this.g, cam = g.view.camera, x = cam.position.x - ILE.x, z = cam.position.z - ILE.z, S = this.sea, E = this.engins!, sub = E.mien === E.sub, prof = sub ? mer(x, z, S.t) - cam.position.y : -1, basse = g.view.quality === 'basse', was = this.abysse.on, on = this.abysse.update(cam, prof, S.t, S.u.uLum.value as THREE.Color, g.view.scene, g.view.gl, basse, Math.min(0, g.player.pos.y)); this.uSous.value = MARIN.uCau.value = on ? 1 : 0; if (on) MARIN.uCau.value = 1.7 * sm(g.sky.sunDir.y, 0, 0.3);
    if (on !== was) { S.mesh.visible = !on; for (const o of this.terre) { if (o === S.mesh) continue; if (on) { o.userData.vu = o.visible; o.visible = false; } else o.visible = o.userData.vu ?? true; } (g.view.scene.fog as THREE.FogExp2).density = 0.00105; } S.suis(x, z); if (on) S.cache(); this.monde.visible = !on || Math.hypot(x - PONTON.x, z - this.ponZ - PONTON.n) < 75;
    this.fonds.update(dt, new THREE.Vector3(x, cam.position.y, z), on, E.ici, E.mien?.v ?? 0, E.mien?.yaw ?? 0, basse, (a, b) => mer(a, b, S.t)); this.fonds.plouf.forEach((v, i) => { const p = this.fonds.dauphin(i); if (v && Math.hypot(p.x - x, p.z - z) < 90 && !on) { E.gerbe(p); if (Math.hypot(p.x - x, p.z - z) < 35) g.sound.splash(); } });
  }
  private plouf = 0;
  /** Entrée dans l'eau après un saut. */
  eclabousse(v: number) { this.plouf = Math.min(1, v / 5); this.g.sound.plouf(Math.min(1, v / 6)); }
}
