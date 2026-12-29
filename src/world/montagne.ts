// Val-Blanc, la station de ski : relief, pistes, forêt, village. Construite au premier voyage, très loin de la ville.
// Repère du lieu : x vers l'est, z vers le sud. Le village est en bas (z = 196 à 246), le sommet en haut (z = -416).
import * as THREE from 'three';
import type { Game } from '../game';
import { G, groups, RAPIER } from '../core/physics';
import { Ailleurs, type Mis, bruit, hasard, Relief, texBruit, Trace, type Sol, lisse } from './ailleurs';
import { Kit } from './kit';
import { Sapins, type Arbre } from '../render/sapins';
import { LIGNE, Telesiege } from './telesiege';
import { Glisse } from '../systems/glisse';
import { Village } from './village';
import { EcoleSki } from '../systems/ecoleski';
import { Skieurs } from '../entities/skieurs';

const sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
export const MONT = { x: 0, z: 3000 };
const ZONE = { x0: -170, z0: -440, x1: 170, z1: 270, pas: 2.5 }, BAS = 196;
/** Pente selon la distance au village. */
const PENTE: [number, number][] = [[-99, 0], [0, 0], [8, 0.085], [88, 0.1], [112, 0.255], [220, 0.27], [246, 0.09], [292, 0.075], [316, 0.33], [535, 0.35], [560, 0.17], [598, 0.12], [612, 0], [9999, 0]];
const PROFIL = (() => { const T = new Float32Array(620); let y = 0; for (let s = 0; s < 620; s++) { T[s] = y; let i = 1; while (PENTE[i][0] < s) i++; const [a, p] = PENTE[i - 1], [b, q] = PENTE[i]; y += p + ((q - p) * (s - a)) / (b - a); } return T; })();
const profil = (s: number) => { s = clamp(s, 0, 618); const i = Math.floor(s); return PROFIL[i] + (PROFIL[i + 1] - PROFIL[i]) * (s - i); };
export type Piste = { id: string; nom: string; teinte: string; larg: number; t: Trace };
/** Les pistes, du haut vers le bas. */
export const PISTES: Piste[] = [
  { id: 'bleue', nom: 'La Marmotte', teinte: '#2b6fd0', larg: 11, t: new Trace([[8, -404], [62, -368], [98, -310], [72, -255], [5, -228], [-52, -190], [-58, -135], [-8, -95], [52, -66], [76, -15], [45, 32], [-5, 62], [-22, 105], [-6, 150], [6, 194]]) },
  { id: 'rouge', nom: 'Le Choucas', teinte: '#d23b34', larg: 10, t: new Trace([[-8, -404], [-40, -345], [-42, -280], [-14, -235], [22, -185], [30, -130], [14, -85], [-12, -42], [-32, 8], [-60, 50], [-70, 100], [-50, 150], [-18, 192]]) },
  { id: 'verte', nom: 'Les Oursons', teinte: '#3d9a55', larg: 13, t: new Trace([[62, 102], [54, 130], [62, 160], [48, 194]]) },
  { id: 'parc', nom: 'Le snowpark', teinte: '#e08a1e', larg: 8, t: new Trace([[84, -72], [106, -46], [107, 0], [106, 90], [88, 118]]) },
];
/** Tremplins : z du bord, hauteur. */
/** Tremplins du snowpark : milieu, lèvre, hauteur, longueur de la rampe. */ const TREMPLINS: [number, number, number, number][] = [[107.5, -14, 1.1, 8], [108, 24, 1.65, 9.5], [109, 64, 2.2, 11]];
/** Emprise du plat du village, sans arbres ni bosses. */
const TAPIS = { x: 78, z0: 106, z1: 194 };

function base(x: number, z: number) {
  const a = Math.abs(x), s = BAS - z, haut = sm(-z, 385, 415); let y = profil(s) + (a > 118 ? ((a - 118) / 50) ** 2 * 22 : 0) * (1 - haut * 0.75);
  if (z > 246) y += ((z - 246) / 24) ** 2 * 6 * (a < 30 ? 1 : 1); const v = 1 - sm(z, 176, 196) * (1 - sm(a, 92, 116)), k = v * (1 - haut * 0.7);
  return y + ((bruit(x * 0.045 + 3, z * 0.045 + 7) - 0.5) * 3.4 + (bruit(x * 0.15, z * 0.15 + 5) - 0.5) * 0.6) * k;
}
function haut(x: number, z: number) {
  let y = base(x, z), W = 0, S = 0; for (const p of PISTES) { const r = p.t.pres(x, z, p.larg * 1.75); if (!r) continue; const w = 1 - sm(r.d, p.larg * 0.8, p.larg * 1.7); const e = 7, a = p.t.a(r.s - e), b = p.t.a(r.s + e), c = (profil(BAS - r.z) * 2 + profil(BAS - a.z) + profil(BAS - b.z)) / 4 + side(r.x); if (w > 0) { S += c * w * w; W += w * w; y = lerp(y, S / W, Math.max(w, 0)); } }
  return y;
}
const side = (x: number) => (Math.abs(x) > 118 ? ((Math.abs(x) - 118) / 50) ** 2 * 22 : 0);
/** Crêtes : plusieurs couches de bruit repliées, les petites plus fortes sur les hauteurs. */
const crete = (x: number, z: number) => { let f = 0.00115, a = 0.56, p = 1, h = 0; for (let i = 0; i < 5; i++) { let n = 1 - Math.abs(bruit(x * f + i * 7.3 + 4.2, z * f + i * 3.1 + 1.7) * 2 - 1); n *= n; h += n * a * p; p = Math.min(1, n * 1.5); f *= 2.13; a *= 0.5; } return h; };
/** Au-delà du terrain : la vallée au sud, de hautes montagnes partout. */
function autour(x: number, z: number) {
  const X = clamp(x, ZONE.x0, ZONE.x1), Z = clamp(z, ZONE.z0, ZONE.z1), y = haut(X, Z), e = Math.hypot(x - X, z - Z), sud = sm(z - ZONE.z1, -40, 260) * (1 - sm(Math.abs(x), 260, 900)), nord = sm(ZONE.z0 - z, 0, 260) * (1 - sm(Math.abs(x), 200, 800)); if (e < 0.1) return y;
  const c = crete(x, z), vallee = Math.max(sud * (1 - sm(e, 700, 1500)), nord * (1 - sm(e, 420, 1100))), base = lerp(y, sud > nord ? -70 : 60, sm(e, 20, 620)); return base + sm(e, 0, 760) * (1 - vallee * 0.9) * (90 + 560 * c) + sm(e, 900, 2300) * 260 * c + sm(e, 12, 80) * (bruit(x * 0.021, z * 0.021) - 0.5) * 16;
}

export class Montagne extends Ailleurs {
  k!: Kit; neige!: THREE.MeshStandardMaterial; roche!: THREE.MeshStandardMaterial; tele!: Telesiege; glisse!: Glisse; village!: Village; ecole!: EcoleSki; skieurs!: Skieurs; private sapins!: Sapins; private dam!: Float32Array; private tapis!: { m: THREE.MeshStandardMaterial; dents: THREE.Texture }; /** Le joueur monte sur le tapis. */ private surTapis = false;
  /** Hauteur du paysage, même hors du terrain. */ fond = autour;
  constructor(g: Game) { super(g, MONT); this.glisse = new Glisse(g, this); }
  get contexte(): 'glisse' { return 'glisse'; }
  avant(dt: number) { this.tele.update(dt); this.glisse.update(dt); }
  saute() { this.tele.saute(); }
  get aides() { return this.glisse.aide; } touche() { return this.glisse.chausse(); }
  montre(v: boolean) { if (!v && this.on) { this.glisse.range(); this.glisse.loueMat(null); this.g.hud.but(null); this.g.hud.passer(null); } super.montre(v); if (v) this.glisse.habit(); }
  donnees() { return { ski: this.glisse.data, ecole: this.ecole.data, village: this.village.data() }; }
  charge(d: unknown) { const s = d as ReturnType<Montagne['donnees']>; if (s.ski) Object.assign(this.glisse.data, s.ski); if (s.ecole) Object.assign(this.ecole.data, s.ecole); if (s.village) this.village.fait(s.village.bonhomme ?? 0); this.glisse.loue = this.glisse.data.loue; if (this.on) this.glisse.habit(); }
  readonly cadre = { x: 0, z: -90, w: 300, h: 740 };
  reperes(put: Mis) { const o = this.o, P = (id: string, n: string, x: number, z: number, i: Parameters<Mis>[4], t: string, b = false) => put(id, n, o.x + x, o.z + z, i, t, b); P('vb-chalet', 'Ton chalet', -3, 224, 'lit', '#a63a32', true); P('vb-refuge', 'Le Refuge', -26, 223, 'couverts', '#b8504a'); P('vb-skis', 'Location de skis', 34, 219, 'ski', '#2d6a5a', true); P('vb-tele', 'Télésiège', LIGNE.x, LIGNE.bas - 4, 'telesiege', '#2d6a5a', true); P('vb-tapis', 'Tapis des débutants', TAPIS.x, TAPIS.z1, 'telesiege', '#3d9a55'); P('vb-ecole', 'Bastien, école de ski', 60, 203, 'gens', '#c8322b'); const d = this.ecole?.depart; if (d) put('vb-slalom', 'Départ du slalom', d.x, d.z, 'point', '#2b62c8'); P('vb-parc', 'Snowpark', 106, -40, 'ski', '#e08a1e'); P('vb-haut', 'Le Grand Bec, départ des pistes', -2, -406, 'montagne', '#59666c'); }
  plan() {
    const R = this.relief ?? new Relief(ZONE.x0, ZONE.z0, ZONE.x1, ZONE.z1, ZONE.pas, haut), k = 2, w = ZONE.x1 - ZONE.x0, h = ZONE.z1 - ZONE.z0, img = document.createElement('canvas'), c = img.getContext('2d')!, p = document.createElement('canvas'), pc = p.getContext('2d')!, nx = R.nx, nz = R.nz, im = pc.createImageData(nx, nz), n = new THREE.Vector3(); p.width = nx; p.height = nz; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { R.n(ZONE.x0 + (i + 0.5) * R.pas, ZONE.z0 + (j + 0.5) * R.pas, n, 3); const l = clamp(0.62 + n.x * -0.55 + (n.y - 0.9) * 0.9, 0.25, 1); im.data.set([150 * l + 62, 162 * l + 68, 168 * l + 82, 255], (j * nx + i) * 4); } pc.putImageData(im, 0, 0);
    img.width = w * k; img.height = h * k; c.imageSmoothingQuality = 'high'; c.drawImage(p, 0, 0, img.width, img.height); c.scale(k, k); c.translate(-ZONE.x0, -ZONE.z0); c.lineCap = c.lineJoin = 'round'; const trait = (t: Trace, l: number, s: string) => { c.beginPath(); t.pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.lineWidth = l; c.strokeStyle = s; c.stroke(); }; for (const q of PISTES) trait(q.t, q.larg * 1.9, 'rgba(255,255,255,.92)'); for (const q of PISTES) trait(q.t, 4.2, q.teinte);
    c.fillStyle = 'rgba(40,84,66,.75)'; for (const a of this.arbres) { c.beginPath(); c.arc(a.x, a.z, 1.7 * a.s, 0, 7); c.fill(); } c.strokeStyle = '#1f2a30'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(LIGNE.x, LIGNE.bas); c.lineTo(LIGNE.x, LIGNE.haut); c.stroke(); c.fillStyle = '#1f2a30'; for (let z = LIGNE.bas; z >= LIGNE.haut; z -= 55) c.fillRect(LIGNE.x - 2.4, z - 1, 4.8, 2); c.fillStyle = '#e0a018'; c.fillRect(TAPIS.x - 1, TAPIS.z0, 2, TAPIS.z1 - TAPIS.z0); c.fillStyle = '#7a4a30'; for (const [x, z, a, b] of [[-26, 225, 15, 11], [-3, 226, 8, 8.6], [34, 222, 9, 7.4]]) c.fillRect(x - a / 2, z - b / 2, a, b);
    return { img, x0: this.o.x + ZONE.x0, z0: this.o.z + ZONE.z0, k, fond: '#8d9db3' };
  }
  private arbres: Arbre[] = [];
  get arrivee() { return this.at(-58, 214, 0.05); } cap = 2.2;
  /** 1 au milieu d'une piste, 0 dans la poudreuse. */
  dame(x: number, z: number) { const R = this.relief, i = Math.round(clamp((x - R.x0) / R.pas, 0, R.nx)), j = Math.round(clamp((z - R.z0) / R.pas, 0, R.nz)); return this.dam[j * (R.nx + 1) + i]; }
  surface(p: THREE.Vector3): Sol { return this.village?.surface(p) ?? (p.y > this.sol(p.x, p.z) + 0.2 ? 'wood' : 'neige'); }
  abri(p: THREE.Vector3) { return !!this.village?.dedans(p); }
  lieu(p: THREE.Vector3) { const x = p.x - this.o.x, z = p.z - this.o.z, v = this.village?.lieu(p); if (v) return v; if (this.tele?.mien !== undefined && this.tele.mien >= 0) return 'Télésiège du Grand Bec'; if (z < -396) return 'Le Grand Bec · 2 154 m'; let n = ''; let d = 1e9; for (const q of PISTES) { const r = q.t.pres(x, z, q.larg * 1.3); if (r && r.d < d) { d = r.d; n = q.nom + (q.id === 'parc' ? '' : `, piste ${q.id}`); } } if (n && z < 190) return n; return z > 186 ? 'Val-Blanc, le village' : 'Hors-piste'; }
  cyl(h: number, r: number) { return RAPIER.ColliderDesc.cylinder(h / 2, r).setCollisionGroups(groups(G.STATIC, 0xffff)); }

  protected async build() {
    const g = this.g, A = g.assets; this.relief = new Relief(ZONE.x0, ZONE.z0, ZONE.x1, ZONE.z1, ZONE.pas, haut);
    const T = (f: string) => A.mat(f, { size: 1 }).normalMap!; this.neige = new THREE.MeshStandardMaterial({ color: '#bfcbdd', roughness: 0.92, normalMap: T('dense_sand'), normalScale: new THREE.Vector2(0.5, 0.5) }); this.roche = A.mat('rock_face_03', { size: 1 }) as THREE.MeshStandardMaterial; this.roche = this.enneige(this.roche.clone()); this.roche.color.setRGB(0.62, 0.68, 0.78);
    this.k = new Kit(g, this.group, { x: 0, y: 0, z: 0 }, 'mont'); this.terrain(); const L = (this.arbres = this.foret()); this.sapins = new Sapins(this.group, L, this.o); this.rochers(); this.tele = new Telesiege(g, this); this.jalons(); this.tapisRoulant(); this.village = new Village(g, this); this.ecole = new EcoleSki(g, this); this.skieurs = new Skieurs(g, this); this.glisse.build();
    await Promise.all([this.village.build(), this.tele.charge(), this.ecole.build(), this.skieurs.charge()]); await A.ready(); g.light.bind(); g.physics.step(1 / 60);
  }
  /** De la neige se pose sur ce qui est tourné vers le ciel. */
  enneige(m: THREE.MeshStandardMaterial, k = 0.62) { m.onBeforeCompile = (s) => { s.vertexShader = 'varying vec3 vHaut;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 hN = objectNormal;\n#ifdef USE_INSTANCING\n hN = mat3(instanceMatrix) * hN;\n#endif\n vHaut = normalize(mat3(modelMatrix) * hN);'); s.fragmentShader = 'varying vec3 vHaut;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n float nei = smoothstep(${(k - 0.12).toFixed(2)}, ${(k + 0.1).toFixed(2)}, vHaut.y + (diffuseColor.g - .3) * .25); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.56,.62,.73), nei);`); }; m.customProgramCacheKey = () => 'enneige' + k; return m; }

  private terrain() {
    const R = this.relief; this.dam = new Float32Array((R.nx + 1) * (R.nz + 1)); let i = 0; const geo = R.geo({ nom: 'aPiste', n: 3, f: (x, z, _y, o) => { let w = 0, c = 0, vert = 0; for (const p of PISTES) { const r = p.t.pres(x, z, p.larg * 1.7); if (r) { const q = 1 - sm(r.d, p.larg * 0.86, p.larg * 1.22); if (q > w) { w = q; c = r.d * r.c; } } } if (z > 184 && z < 246 && Math.abs(x) < 116) { const v = sm(z, 186, 200) * (1 - sm(z, 240, 246)) * (1 - sm(Math.abs(x), 104, 114)); if (v > w) { w = v; vert = 1; } } if (z < -396 && z > -430) w = Math.max(w, 0.8 * (1 - sm(Math.abs(x), 60, 80))); this.dam[i++] = w; o[0] = w; o[1] = c; o[2] = vert; } });
    const sable = this.g.assets.mat('dense_sand', { size: 1 }), mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, normalMap: sable.normalMap, normalScale: new THREE.Vector2(0.55, 0.55) }), rocher = this.g.assets.mat('rock_face_03', { size: 1 }).map!;
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uBruit: { value: texBruit() }, uRoche: { value: rocher } }); s.vertexShader = 'attribute vec3 aPiste; varying vec3 vPiste; varying vec3 vSol; varying float vPlat;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPiste = aPiste; vSol = position; vPlat = normal.y;');
      s.fragmentShader = 'uniform sampler2D uBruit, uRoche; varying vec3 vPiste; varying vec3 vSol; varying float vPlat; float dame = 0., rainure = 0., pierre = 0.;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        vec2 p = vSol.xz; float b1 = texture2D(uBruit, p*.012).r, b2 = texture2D(uBruit, p*.07).g, b3 = texture2D(uBruit, p*.9).b; float loin = length(vViewPosition);
        dame = smoothstep(.35, .65, vPiste.x + (b2-.5)*.35); float w = 1. - smoothstep(4., 26., loin); rainure = sin(vPiste.y * 46.) * dame * (1.-vPiste.z) * w * .5;
        vec3 poud = mix(vec3(.50,.575,.70), vec3(.60,.665,.77), b1*.6 + b2*.4), pis = mix(vec3(.60,.65,.735), vec3(.67,.71,.78), b2); vec3 col = mix(poud, pis, dame) * (1. + rainure*.12); col *= mix(1., .9 + b2*.14, vPiste.z);
        pierre = smoothstep(.735, .66, vPlat + (b2-.5)*.16) * step(vPiste.x, 1.5); col = mix(col, vec3(dot(texture2D(uRoche, p*.16).rgb, vec3(.3,.5,.2)))*vec3(.62,.66,.74), pierre); float grain = step(.985, b3) * (1.-pierre) * (1. - smoothstep(2., 14., loin)); diffuseColor.rgb *= col + grain*.5;`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, nonPerturbedNormal, max(dame*.72, smoothstep(12., 60., length(vViewPosition))))); ')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.93, .74, dame);');
    };
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.name = 'sol'; this.group.add(m); this.group.updateMatrixWorld(true); this.solId = this.g.physics.staticMesh(m).handle;
    // Tremplins : grilles fines, lèvre franche, bord tracé en bleu
    const fins: Relief[] = []; for (const [cx, zl, h, l] of TREMPLINS) { const w = 3, T = new Relief(cx - w, zl - l, cx + w, zl + 1, 0.5, (x, z) => { const d = zl - z, y0 = R.y(x, z), c = 1 - sm(Math.abs(x - cx), 2, 2.95); return y0 + (d < -0.01 ? 0 : h * Math.max(0, 1 - d / l) ** 2 * c); }); fins.push(T); const t = new THREE.Mesh(T.geo({ nom: 'aPiste', n: 3, f: (x, _z, _y, o) => { o[0] = 2; o[1] = x - cx; o[2] = 0; } }), mat); t.receiveShadow = t.castShadow = true; t.position.y = 0.012; this.group.add(t); t.updateMatrixWorld(true); this.solIds.add(this.g.physics.staticMesh(t).handle);
      const P: number[] = [], I: number[] = []; for (let i = 0; i <= 8; i++) { const x = cx - 2 + i * 0.5, y = T.y(x, zl - 0.03), y2 = T.y(x, zl - 0.33); P.push(x, y + 0.03, zl - 0.03, x, y2 + 0.03, zl - 0.33); if (i < 8) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); lg.setIndex(I); lg.computeVertexNormals(); const ligne = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: '#1f6fd0', roughness: 0.8, side: THREE.DoubleSide })); ligne.receiveShadow = true; this.group.add(ligne); }
    R.fins = fins;
    const nc = new THREE.Color('#a9b7cd'), fc = new THREE.Color('#2c4038'), loinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    loinMat.onBeforeCompile = (s) => { s.uniforms.uBruit = { value: texBruit() }; s.vertexShader = 'varying vec3 vP; varying vec3 vNo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vNo = normal;'); s.fragmentShader = 'uniform sampler2D uBruit; varying vec3 vP; varying vec3 vNo; vec3 bosse = vec3(0.);\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 n = normalize(vNo); vec2 q = abs(n.x) > abs(n.z) ? vec2(vP.z, vP.y) : vec2(vP.x, vP.y); vec3 a = texture2D(uBruit, vP.xz*.0031).rgb, b = texture2D(uBruit, q*vec2(.0113,.0037) + vP.xz*.0007).rgb, c = texture2D(uBruit, q*vec2(.037,.0151) + vP.zx*.0019).rgb; float roc = smoothstep(.80, .66, n.y + (b.g-.5)*.34 + (c.g-.5)*.26 + (a.r-.5)*.12); vec3 d = texture2D(uBruit, q.yx*vec2(.0061,.0023) + .37).rgb; vec3 pierre = mix(vec3(.045,.052,.070), vec3(.13,.135,.15), clamp(c.g*.5 + b.r*.35 + d.g*.35 - .1, 0., 1.)); float fo = clamp((.397 - diffuseColor.r)/.372, 0., 1.); vec3 ar = texture2D(uBruit, vP.xz*.052).rgb, ab = texture2D(uBruit, vP.xz*.013 + .4).rgb; float foret = smoothstep(.44, .52, fo*.78 + (ar.g-.5)*.75 + (ab.r-.5)*.8); vec3 neige = vec3(.397,.473,.610)*(.9 + a.g*.2), bois = mix(vec3(.022,.042,.034), vec3(.20,.25,.29), smoothstep(.45,.8,ar.r)*.75);
        diffuseColor.rgb = mix(mix(neige, pierre, roc), bois, foret*(1.-roc*.7)); bosse = vec3(b.g-.5, 0., c.g-.5) * (.35 + roc*.9); }`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(bosse,0.)).xyz);'); };
    this.horizon(R, autour, (x, z, y, ny, c) => { const e = Math.max(Math.abs(x) - ZONE.x1, z - ZONE.z1, ZONE.z0 - z), f = (1 - sm(y + bruit(x * 0.01, z * 0.01) * 70, 90, 170)) * sm(e, 0, 40) * sm(bruit(x * 0.006 + 3, z * 0.006), 0.24, 0.5) * sm(ny, 0.6, 0.75); c.copy(nc).lerp(fc, f); }, loinMat);
    // Bord du monde : la neige est trop profonde, on ne passe pas
    const P = this.g.physics, o = this.o; for (const [x, z, a, b] of [[-168, -85, 2, 720], [168, -85, 2, 720], [0, -438, 340, 2], [0, 266, 340, 2]]) P.staticBox(o.x + x, 90, o.z + z, a, 260, b);
  }

  private foret() {
    const R = hasard(515), L: Arbre[] = [], libre = (x: number, z: number, r: number) => { if (Math.abs(x - LIGNE.x) < 7.5 && z < 214 && z > -420) return false; for (const p of PISTES) if (p.t.pres(x, z, p.larg * 1.25 + r)) return false; if (Math.abs(x - TAPIS.x) < 5 && z > 96) return false; if (z > 184 && z < 250 && Math.abs(x) < 96) return false; return z > -396 || Math.abs(x) > 90; };
    for (let i = 0; i < 9000 && L.length < 640; i++) { const x = -165 + R() * 330, z = -425 + R() * 690, dens = bruit(x * 0.022 + 11, z * 0.022 + 4), alt = sm(-z, 230, 400); if (R() > (dens * 1.35 - 0.1) * (1 - alt * 0.82) || !libre(x, z, 1.6)) continue; const s = (0.75 + R() * 0.75) * (1 - alt * 0.35); if (L.some((a) => Math.hypot(a.x - x, a.z - z) < 2.6 * s)) continue; L.push({ x, z, y: this.relief.y(x, z) - 0.25, s, r: R() * 6.3 }); }
    for (const [x, z, s] of [[-84, 238, 1.1], [-79, 243, 0.9], [-12, 243, 1.2], [2, 246, 1], [52, 240, 1.15], [58, 245, 0.95], [70, 232, 0.85], [94, 214, 1.2], [90, 226, 1], [-48, 244, 1.05], [-92, 220, 1], [12, 214, 0.6], [44, 214, 0.55]] as const) L.push({ x, z, y: this.relief.y(x, z) - 0.2, s, r: x });
    const W = this.g.physics.world, o = this.o; for (const a of L) W.createCollider(this.cyl(4, 0.24 * a.s).setTranslation(o.x + a.x, a.y + 2, o.z + a.z)); return L;
  }
  private rochers() {
    const R = hasard(99), geos = [1, 2, 3].map((g) => { const k = lisse(new THREE.IcosahedronGeometry(1, 5)), P = k.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = 0.72 + bruit(v.x * 1.7 + g * 9, v.y * 1.7 + v.z * 2.3) * 0.55 + (bruit(v.x * 5 + g, v.z * 5 + v.y * 4) - 0.5) * 0.2 + (bruit(v.x * 11 + g, v.z * 11 + v.y * 9) - 0.5) * 0.07; v.multiplyScalar(n); P.setXYZ(i, v.x, v.y * 0.75, v.z); } k.computeVertexNormals(); const u = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) u.set([P.getX(i) * 0.9 + P.getZ(i) * 0.35, P.getY(i) * 0.9 + P.getZ(i) * 0.5], i * 2); k.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return k; }), M: THREE.Matrix4[][] = [[], [], []], W = this.g.physics.world, o = this.o;
    for (let i = 0; i < 900 && M[0].length + M[1].length + M[2].length < 70; i++) { const x = -160 + R() * 320, z = -430 + R() * 600; if (Math.abs(x - LIGNE.x) < 6 || PISTES.some((p) => p.t.pres(x, z, p.larg * 1.5 + 2)) || (z < 0 ? false : R() < 0.6)) continue; const s = 0.6 + R() ** 2 * 2.6, y = this.relief.y(x, z); M[i % 3].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y + s * 0.1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 0.5, R() * 6, R() * 0.5)), new THREE.Vector3(s, s, s))); W.createCollider(RAPIER.ColliderDesc.ball(s * 0.72).setTranslation(o.x + x, y, o.z + z).setCollisionGroups(groups(G.STATIC, 0xffff))); }
    geos.forEach((g, i) => { const m = new THREE.InstancedMesh(g, this.roche, M[i].length); M[i].forEach((k, j) => m.setMatrixAt(j, k)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.group.add(m); });
  }
  /** Piquets de couleur au bord des pistes, panneaux, filets. */
  private jalons() {
    const k = this.k, A = this.g.assets, L = new Map<string, THREE.Matrix4[]>(); for (const p of PISTES) { const M: THREE.Matrix4[] = []; for (let s = 14; s < p.t.long - 6; s += 17) { const a = p.t.a(s); for (const c of [-1, 1]) { const x = a.x + Math.cos(a.cap) * c * p.larg * 1.05, z = a.z - Math.sin(a.cap) * c * p.larg * 1.05; if (PISTES.some((q) => q !== p && q.t.pres(x, z, q.larg * 0.95)) || z > 190) continue; M.push(new THREE.Matrix4().makeTranslation(x, this.relief.y(x, z) + 0.75, z)); } } L.set(p.teinte, M); }
    const g = new THREE.CylinderGeometry(0.035, 0.035, 1.9, 7); for (const [t, M] of L) k.im(g, A.plain(t, 0.6), M); const bois = A.mat('weathered_planks', { size: 1, color: new THREE.Color(1.5, 1.3, 1.1) });
    const pan = (x: number, z: number, r: number, lignes: [string, string][]) => { const y = this.relief.y(x, z); k.mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.9, 8), bois, x, y + 1.35, z); lignes.forEach(([t, c], i) => { const q = k.texte(t, x + Math.sin(r) * 0.09, y + 2.55 - i * 0.42, z + Math.cos(r) * 0.09, 2.1, 0.36, r, c, '#ffffff', false); q.castShadow = true; const d = k.mesh(new THREE.BoxGeometry(2.14, 0.4, 0.05), bois, x + Math.sin(r) * 0.055, y + 2.55 - i * 0.42, z + Math.cos(r) * 0.055, r); d.castShadow = true; }); };
    pan(0, -411, Math.PI, []); pan(16, -409, -Math.PI / 2 - 0.4, [['La Marmotte · bleue ▸', '#2b6fd0'], ['◂ Le Choucas · rouge', '#d23b34']]); pan(66, -72, -0.6, [['◂ Snowpark', '#e08a1e'], ['La Marmotte ▸', '#2b6fd0']]); pan(90, 198, Math.PI, [['Tapis des débutants', '#3d9a55']]); pan(-90, 208, Math.PI * 0.8, [['Télésiège', '#2d6a5a'], ['Village ▸', '#7a5a3e']]);
    // Croix du sommet et table d'orientation
    { const y = this.relief.y(-30, -424); k.mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.4, 10), bois, -30, y + 2.1, -424); k.mesh(new THREE.BoxGeometry(1.8, 0.17, 0.17), bois, -30, y + 3.4, -424); const t = this.relief.y(-20, -424); k.mesh(new THREE.CylinderGeometry(0.6, 0.45, 1, 20), this.roche, -20, t + 0.45, -424); }
  }
  private tapisRoulant() {
    const g = this.g, k = this.k, A = g.assets, R = this.relief, { x, z0, z1 } = TAPIS, n = 22, P: number[] = [], U: number[] = [], I: number[] = []; for (let i = 0; i <= n; i++) { const z = z0 + ((z1 - z0) * i) / n, y = Math.max(R.y(x - 0.6, z), R.y(x + 0.6, z)) + 0.09; for (const s of [-0.55, 0.55]) { P.push(x + s, y, z); U.push(s > 0 ? 1 : 0, (z - z0) / 1.1); } if (i < n) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const c = document.createElement('canvas'); c.width = 16; c.height = 64; const q = c.getContext('2d')!; q.fillStyle = '#2a2f33'; q.fillRect(0, 0, 16, 64); q.fillStyle = '#4a5157'; for (let i = 0; i < 8; i++) q.fillRect(0, i * 8, 16, 3); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), b = new THREE.Mesh(geo, m); b.receiveShadow = true; this.group.add(b); this.tapis = { m, dents: t };
    const bord = A.plain('#d9a514', 0.5, 0.2); for (const s of [-0.68, 0.68]) for (let i = 0; i < n; i += 2) { const z = z0 + ((z1 - z0) * (i + 1)) / n, h = (z1 - z0) / n, a = R.y(x + s, z - h), d = R.y(x + s, z + h); const o = k.mesh(new THREE.BoxGeometry(0.16, 0.14, 2 * h + 0.05), bord, x + s, (a + d) / 2 + 0.1, z, 0, Math.atan2(a - d, 2 * h)); o.castShadow = false; }
    g.things.add({ id: 'assise-tapis', pos: this.at(x, z1 - 0.6, 1), reach: 2.6, sight: false, label: () => (this.on && !this.surTapis && g.player.free && !g.player.held ? 'Monter sur le tapis' : null), use: () => this.monteTapis() });
  }
  /** Remontée toute proche, à prendre skis aux pieds. */
  remontee(p: THREE.Vector3): { mot: string; go: () => void } | null { const x = p.x - this.o.x, z = p.z - this.o.z; return Math.hypot(x - LIGNE.x - 2, z - LIGNE.bas + 5) < 8 ? { mot: 'Prendre le télésiège', go: () => this.tele.monte() } : Math.hypot(x - TAPIS.x, z - TAPIS.z1 + 1) < 5.5 ? { mot: 'Prendre le tapis', go: () => this.monteTapis() } : null; }
  private monteTapis() { const p = this.g.player, { x, z0, z1 } = TAPIS; if (this.surTapis) return; this.surTapis = true; let z = z1 - 0.8; p.facing = Math.PI; p.camYaw = 0; p.timed('idle_breathe_01', 1e9, () => {}); this.g.sound.click(); p.gestures = (dt) => { z -= dt * 2.6; p.warp(this.at(x, z, 0.12), Math.PI); if (z < z0 + 1) { p.gestures = null; this.surTapis = false; p.stand(); p.warp(this.at(x - 2, z0 + 1, 0.06), -Math.PI / 2); if (this.glisse.loue) this.glisse.chausse(); } }; }

  update(dt: number, live: boolean) {
    if (!this.pret) return; this.sapins.update(dt, this.g.view.camera.position, this.g.view.quality === 'basse' ? 0.6 : 1); this.tapis.dents.offset.y = (this.tapis.dents.offset.y + dt * 2.6 / 1.1) % 1; this.village.update(dt); this.ecole.update(dt, live); this.skieurs.update(dt); this.glisse.apres(dt);
  }
}
