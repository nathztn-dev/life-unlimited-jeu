// Les vêtements des deux personnages principaux : catalogue, chargement à la demande, matériaux.
import * as THREE from 'three';
import type { Assets } from '../core/assets';
import { chair } from './chair';

export type Slot = 'haut' | 'veste' | 'bas' | 'pieds';
export type Habit = {
  id: string; nom: string; slot: Slot; prix: number;
  /** Hauteur de l'ourlet (haut) : ce que le bas a au-dessus est caché dessous. Pour un bas long : la chaussure est cachée au-dessus. */
  ourlet?: number;
  /** Robe : remplace aussi le bas. */
  entier?: boolean;
  /** Talon ou semelle : le personnage est relevé d'autant (mètres). */
  leve?: number;
  rugosite?: number;
  /** Maillot : l'enfiler met pieds nus (et torse nu pour un short de bain ; un haut ou des chaussures remis ensuite se gardent avec). */
  bain?: boolean;
  /** Rangé au rayon « Vêtements de plage » (armoire et boutique). */
  plage?: boolean;
  /** Fichiers d'une autre pièce à réutiliser (modèle 3D et masque du corps). */
  modele?: string;
  /** Deux-pièces assemblé : la brassière de sport et une culotte taillée dans un une-pièce, d'une seule couleur. */
  compose?: string;
  /** Deux-pièces : bande de hauteur (mètres) laissée libre au milieu. */
  ventre?: [number, number];
  /** Peau, pas un vêtement : ni vendu, ni proposé dans l'armoire. */
  peau?: boolean;
};
/** Tenue choisie : un identifiant par emplacement. null = la tenue d'origine du personnage. */
export type Tenue = { haut: string; bas: string; pieds: string; veste: string | null };

/** Mettre à false pour retirer toutes les marques d'un coup (elles sont posées à part sur le tissu). */
const MARQUES = true;

export const HABITS: Habit[] = [
  { id: 'h_tee_blanc', nom: 'T-shirt blanc', slot: 'haut', prix: 19, ourlet: 0.914 }, { id: 'h_tee_noir', nom: 'T-shirt noir', slot: 'haut', prix: 19, ourlet: 0.914 },
  { id: 'h_sweat_gris', nom: 'Sweat gris', slot: 'haut', prix: 65, ourlet: 0.92 }, { id: 'h_sweat_blanc', nom: 'Sweat blanc', slot: 'haut', prix: 59, ourlet: 0.92 },
  { id: 'h_chemise', nom: 'Chemise blanche', slot: 'haut', prix: 39, ourlet: 0.905 }, { id: 'h_doudoune', nom: 'Doudoune noire', slot: 'veste', prix: 120, ourlet: 0.92, rugosite: 0.52 },
  { id: 'h_jogging', nom: 'Jogging gris', slot: 'bas', prix: 45, ourlet: 0.115 }, { id: 'h_short', nom: 'Short noir', slot: 'bas', prix: 29 }, { id: 'h_bain', nom: 'Short de bain', slot: 'bas', prix: 35, bain: true, plage: true, rugosite: 0.72 },
  { id: 'h_bain_palmiers', nom: 'Short de bain palmiers', slot: 'bas', prix: 39, bain: true, plage: true, rugosite: 0.72 }, { id: 'h_bain_fleurs', nom: 'Short de bain à fleurs', slot: 'bas', prix: 39, bain: true, plage: true, rugosite: 0.72 },
  { id: 'h_torse', nom: 'Torse nu', slot: 'haut', prix: 0, peau: true, rugosite: 0.68 }, { id: 'h_pieds', nom: 'Pieds nus', slot: 'pieds', prix: 0, peau: true, rugosite: 0.68 },
  { id: 'h_baskets', nom: 'Baskets blanches', slot: 'pieds', prix: 110, rugosite: 0.5 },
  { id: 'f_tee_blanc', nom: 'T-shirt blanc', slot: 'haut', prix: 15, ourlet: 0.965 }, { id: 'f_hoodie_rose', nom: 'Sweat à capuche rose', slot: 'haut', prix: 45, ourlet: 0.93 },
  { id: 'f_hoodie_marine', nom: 'Sweat à capuche marine', slot: 'haut', prix: 45, ourlet: 0.93 }, { id: 'f_brassiere', nom: 'Brassière de sport', slot: 'haut', prix: 25, rugosite: 0.8 },
  { id: 'f_robe', nom: 'Robe longue', slot: 'haut', prix: 89, entier: true, rugosite: 0.7 },
  { id: 'f_maillot_rouge', nom: 'Une-pièce rouge', slot: 'haut', prix: 39, entier: true, bain: true, plage: true, rugosite: 0.62 }, { id: 'f_maillot_anneau', nom: 'Une-pièce rouge à anneau', slot: 'haut', prix: 45, entier: true, bain: true, plage: true, rugosite: 0.62 },
  { id: 'f_maillot_noir', nom: 'Une-pièce noir', slot: 'haut', prix: 39, entier: true, bain: true, plage: true, rugosite: 0.62 }, { id: 'f_maillot_rayures', nom: 'Une-pièce à rayures', slot: 'haut', prix: 42, entier: true, bain: true, plage: true, rugosite: 0.62 },
  { id: 'f_maillot_leopard', nom: 'Une-pièce léopard', slot: 'haut', prix: 45, entier: true, bain: true, plage: true, rugosite: 0.62 }, 
  { id: 'f_deux_marine', nom: 'Deux-pièces marine', slot: 'haut', prix: 39, entier: true, bain: true, plage: true, rugosite: 0.7, compose: '#1d2750' },
  { id: 'f_deux_noir', nom: 'Deux-pièces sport noir', slot: 'haut', prix: 39, entier: true, bain: true, plage: true, rugosite: 0.62, modele: 'f_maillot_noir', ventre: [1.015, 1.15] }, { id: 'f_deux_rouge', nom: 'Deux-pièces sport rouge', slot: 'haut', prix: 39, entier: true, bain: true, plage: true, rugosite: 0.62, modele: 'f_maillot_rouge', ventre: [1.015, 1.15] },
  { id: 'f_deux_rayures', nom: 'Deux-pièces sport à rayures', slot: 'haut', prix: 42, entier: true, bain: true, plage: true, rugosite: 0.62, modele: 'f_maillot_rayures', ventre: [1.015, 1.15] },
  { id: 'f_pieds', nom: 'Pieds nus', slot: 'pieds', prix: 0, peau: true, leve: -0.017, rugosite: 0.68 },
  { id: 'f_jean', nom: 'Jean droit', slot: 'bas', prix: 49, ourlet: 0.105 }, { id: 'f_jogging', nom: 'Jogging noir', slot: 'bas', prix: 39, ourlet: 0.125 }, { id: 'f_jupe', nom: 'Mini-jupe noire', slot: 'bas', prix: 29 },
  { id: 'f_sandales', nom: 'Sandales', slot: 'pieds', prix: 35, leve: -0.012, rugosite: 0.6 }, { id: 'f_talons', nom: 'Talons', slot: 'pieds', prix: 59, leve: 0.029, rugosite: 0.65 }, { id: 'f_baskets', nom: 'Baskets noires', slot: 'pieds', prix: 75, rugosite: 0.75 },
];
export const habit = (id: string | null | undefined) => HABITS.find((h) => h.id === id);
/** Vêtements d'un personnage (h ou f). */
export const garde = (avatar: string) => (avatar === 'Male_Perso' ? HABITS.filter((h) => h.id[0] === 'h' && !h.peau) : avatar === 'Female_Perso' ? HABITS.filter((h) => h.id[0] === 'f' && !h.peau) : []);
/** Première tenue proposée quand on quitte la tenue d'origine. */
export const depart = (avatar: string): Tenue => (avatar === 'Male_Perso' ? { haut: 'h_tee_blanc', bas: 'h_jogging', pieds: 'h_baskets', veste: null } : { haut: 'f_tee_blanc', bas: 'f_jean', pieds: 'f_baskets', veste: null });
/** Enfile une pièce : ce qu'elle remplace s'enlève (une veste déjà mise se retire). */
export function enfile(avatar: string, tenue: Tenue | null | undefined, h: Habit): Tenue {
  const t = { ...(tenue ?? depart(avatar)) }; if (h.slot === 'veste') t.veste = t.veste === h.id ? null : h.id; else { t[h.slot] = h.id; if (h.slot === 'haut') t.veste = null; if (h.bain) { if (h.slot === 'bas') t.haut = 'h_torse'; t.pieds = h.id[0] + '_pieds'; t.veste = null; } else if (h.slot === 'haut' && h.id[0] === 'f' && habit(t.pieds)?.peau) t.pieds = depart(avatar).pieds; else if (h.slot === 'bas') { const d = depart(avatar), k = habit(t.haut); if (k?.entier || k?.peau) t.haut = d.haut; if (habit(t.pieds)?.peau) t.pieds = d.pieds; } } return t;
}
/** Pièces réellement visibles : une veste fermée cache le haut, une robe remplace le bas. */
export function visibles(t: Tenue) { const robe = habit(t.haut)?.entier && !t.veste; return [t.veste ?? t.haut, ...(robe ? [] : [t.bas]), t.pieds].map(habit).filter((h): h is Habit => !!h); }
/** Une tenue sauvegardée doit correspondre au personnage et au catalogue. */
export function valide(avatar: string, t?: Tenue | null): Tenue | null {
  const g = garde(avatar); if (!t || !g.length) return null; const d = depart(avatar), nu = !!habit(avatar === 'Male_Perso' ? t.bas : t.haut)?.bain, ok = (id: string | null | undefined, s: Slot) => g.some((h) => h.id === id && h.slot === s) || (nu && !!habit(id)?.peau && habit(id)!.slot === s);
  return { haut: ok(t.haut, 'haut') ? t.haut : d.haut, bas: ok(t.bas, 'bas') ? t.bas : d.bas, pieds: ok(t.pieds, 'pieds') ? t.pieds : d.pieds, veste: ok(t.veste, 'veste') ? t.veste : null };
}

export type Part = { id: string; nom: string; geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; names: string[]; inverses: THREE.Matrix4[]; y0: number; y1: number };
export type Piece = { parts: Part[]; corps: HTMLImageElement; culotte?: { teinte: string; /** Une pièce dont on connaît la hauteur en mètres. */ repere: Part } };
const cache = new Map<string, Promise<Piece>>(), peaux = new Map<string, Promise<THREE.Texture>>();
const image = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Image introuvable : ' + src)); i.src = src; });

export function piece(assets: Assets, id: string) {
  let p = cache.get(id);
  const teinte = habit(id)?.compose;
  if (!p && teinte) { p = assemble(assets, id, teinte); cache.set(id, p); p.catch(() => cache.delete(id)); }
  if (!p) {
    const src = habit(id)?.modele ?? id;
    p = Promise.all([assets.glb(`models/habits/${src}.glb`), image(`models/habits/${src}_corps.webp`)]).then(([g, corps]) => {
      const parts: Part[] = [];
      g.traverse((o) => {
        const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const mat = m.material as THREE.MeshStandardMaterial; if (mat.name === 'logo') { if (!MARQUES) return; mat.polygonOffset = true; mat.polygonOffsetFactor = mat.polygonOffsetUnits = -2; mat.transparent = true; mat.alphaTest = 0.02; mat.depthWrite = false; }
        mat.roughness = mat.name === 'peau' || habit(id)?.peau ? 0.68 : habit(id)?.rugosite ?? 0.92; if (mat.name !== 'logo') mat.side = THREE.DoubleSide; if (mat.map) mat.map.anisotropy = assets.anisotropy; if (mat.normalMap) mat.normalMap.anisotropy = assets.anisotropy; m.geometry.computeBoundingBox();
        parts.push({ id, nom: mat.name, geo: m.geometry, mat, names: m.skeleton.bones.map((b) => b.name), inverses: m.skeleton.boneInverses, y0: m.userData.y0 ?? 0, y1: m.userData.y1 ?? 1 });
      });
      return { parts, corps };
    });
    cache.set(id, p); p.catch(() => cache.delete(id));
  }
  return p;
}
/** La brassière passée dans la couleur voulue. La culotte, elle, est dessinée sur le corps (voir character.ts) : rien ne dépasse, et elle suit les jambes. */
async function assemble(assets: Assets, id: string, teinte: string): Promise<Piece> {
  const [haut, repere] = await Promise.all([piece(assets, 'f_brassiere'), piece(assets, 'f_maillot_noir')]);
  const parts = haut.parts.filter((q) => q.nom !== 'logo').map((q) => { const mat = q.mat.clone(); mat.map = null; mat.color.set(teinte); mat.roughness = habit(id)!.rugosite!; return { ...q, id, nom: 'maillot', mat }; });
  return { parts, corps: haut.corps, culotte: { teinte, repere: repere.parts[0] } };
}
/** Peau à la place de l'ancienne tenue (encolures, dos, bretelles). */
export function peau(sexe: string) {
  let p = peaux.get(sexe);
  if (!p) { p = new THREE.TextureLoader().loadAsync(`models/habits/${sexe}_peau.webp`).then((t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; return t; }); peaux.set(sexe, p); p.catch(() => peaux.delete(sexe)); }
  return p;
}

/** Trame du tissu vue de près : relief (rouge, vert) et teinte (bleu) d'un petit carreau répété. Pas = largeur d'un fil en mètres. */
type Trame = 'jersey' | 'molleton' | 'toile' | 'denim';
const TRAMES: Record<Trame, { pas: number; relief: number; teinte: number }> = { jersey: { pas: 0.0016, relief: 0.09, teinte: 0.03 }, molleton: { pas: 0.0022, relief: 0.34, teinte: 0.14 }, toile: { pas: 0.0013, relief: 0.26, teinte: 0.07 }, denim: { pas: 0.0016, relief: 0.42, teinte: 0.3 } };
const trameDe = (id: string): Trame | null => (/tee/.test(id) ? 'jersey' : /sweat|hoodie|jogging/.test(id) ? 'molleton' : /jean/.test(id) ? 'denim' : /chemise|bain|short|jupe|robe|brassiere|maillot/.test(id) ? 'toile' : null);
const trames = new Map<Trame, THREE.Texture>();
const N_FILS = 16;
function trame(t: Trame) {
  let x = trames.get(t); if (x) return x;
  const S = 256, h = new Float32Array(S * S), d = new Uint8Array(S * S * 4), f = S / N_FILS; let g = 7; const hasard = () => ((g = (g * 16807) % 2147483647) / 2147483647), fil = Array.from({ length: N_FILS * N_FILS }, hasard);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = i / f, v = j / f, a = Math.floor(u), b = Math.floor(v), r = fil[(b % N_FILS) * N_FILS + (a % N_FILS)]; let q: number;
    if (t === 'jersey' || t === 'molleton') { const c = Math.abs((u % 1) * 2 - 1); q = (1 - Math.abs(c - 0.5) * 2) * 0.8 + 0.2 * Math.sin((v * 1.0 + c * 0.5) * Math.PI * 2); if (t === 'molleton') q = q * 0.6 + (hasard() - 0.5) * 0.7; } else if (t === 'toile') q = (a + b) % 2 ? Math.sin((u % 1) * Math.PI) : Math.sin((v % 1) * Math.PI); else { const k = (u + v * 0.5) % 1; q = Math.sin(k * Math.PI) ** 0.7; }
    h[j * S + i] = q + (r - 0.5) * 0.35;
  }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const e = (a: number, b: number) => h[((b + S) % S) * S + ((a + S) % S)], k = (j * S + i) * 4; d[k] = 128 - Math.max(-1, Math.min(1, (e(i + 1, j) - e(i - 1, j)) * 1.6)) * 127; d[k + 1] = 128 - Math.max(-1, Math.min(1, (e(i, j + 1) - e(i, j - 1)) * 1.6)) * 127; d[k + 2] = Math.max(0, Math.min(255, e(i, j) * 200)); d[k + 3] = 255; }
  x = new THREE.DataTexture(d, S, S); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.anisotropy = 4; x.needsUpdate = true; trames.set(t, x); return x;
}
/** Nombre de mètres couverts par la texture entière (pour que les fils gardent leur vraie taille). */
function etendue(geo: THREE.BufferGeometry, ech: number) {
  const p = geo.attributes.position, u = geo.attributes.uv, ix = geo.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let A = 0, B = 0; const n = Math.max(3, Math.floor(ix.count / 1500) * 3);
  for (let k = 0; k + 2 < ix.count; k += n) { const [i, j, l] = [ix.getX(k), ix.getX(k + 1), ix.getX(k + 2)]; a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, j).sub(a); c.fromBufferAttribute(p, l).sub(a); A += b.cross(c).length(); B += Math.abs((u.getX(j) - u.getX(i)) * (u.getY(l) - u.getY(i)) - (u.getX(l) - u.getX(i)) * (u.getY(j) - u.getY(i))); }
  return Math.sqrt(A / Math.max(B, 1e-9)) / ech;
}

/** Copie du matériau pour un personnage. cut : hauteur au-dessus de laquelle la pièce est cachée ; serre : rentre le tissu sous le haut. */
export function coupe(part: Part, cut: number, serre: boolean) {
  const mat = part.mat.clone(), b = part.geo.boundingBox!, ech = (b.max.y - b.min.y) / Math.max(1e-6, part.y1 - part.y0), toY = (y: number) => b.min.y + (y - part.y0) * ech;
  const v = habit(part.id)?.ventre, u = { uVentre: { value: new THREE.Vector2(v ? toY(v[0]) : 1e6, v ? toY(v[1]) : 1e6) }, uCut: { value: toY(cut) }, uSerre: { value: serre ? 0.02 * ech : 0 }, uDoux: { value: 0.05 * ech } };
  const nu = part.nom === 'peau' || !!habit(part.id)?.peau || /sandales|talons/.test(part.id);   // peau visible : même lumière que le corps
  const t = part.nom === 'habit' ? trameDe(part.id) : null, k = t && TRAMES[t], f = t && k ? { uFil: { value: trame(t) }, uPas: { value: etendue(part.geo, ech) / (k.pas * N_FILS) }, uGrain: { value: new THREE.Vector2(k.relief, k.teinte) } } : null;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, f ?? {});
    s.vertexShader = 'varying float vHaut; uniform float uCut, uSerre, uDoux;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHaut = position.y; transformed -= normalize(objectNormal) * uSerre * smoothstep(uCut - uDoux * 1.6, uCut - uDoux * .6, position.y);');
    s.fragmentShader = 'varying float vHaut; uniform float uCut; uniform vec2 uVentre;\n' + s.fragmentShader.replace('#include <map_fragment>', 'if (vHaut > uCut || (vHaut > uVentre.x && vHaut < uVentre.y)) discard;\n#include <map_fragment>');
    if (nu) chair(s);
    if (f) s.fragmentShader = 'uniform sampler2D uFil; uniform float uPas; uniform vec2 uGrain; vec3 fil = vec3(.5);\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfil = texture2D(uFil, vMapUv * uPas).rgb; diffuseColor.rgb *= 1. + (fil.b - .5) * uGrain.y;').replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy = mapN.xy * normalScale + (fil.rg * 2. - 1.) * uGrain.x;'));
  };
  mat.customProgramCacheKey = () => (f ? 'habit-tissu' : nu ? 'habit-peau' : 'habit'); return mat;
}
