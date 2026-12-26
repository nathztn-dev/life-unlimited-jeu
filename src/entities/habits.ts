// Les vêtements des deux personnages principaux : catalogue, chargement à la demande, matériaux.
import * as THREE from 'three';
import type { Assets } from '../core/assets';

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
  /** Maillot : l'enfiler met torse et pieds nus (un haut ou des chaussures remis ensuite se gardent avec). */
  bain?: boolean;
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
  { id: 'h_jogging', nom: 'Jogging gris', slot: 'bas', prix: 45, ourlet: 0.075 }, { id: 'h_short', nom: 'Short noir', slot: 'bas', prix: 29 }, { id: 'h_bain', nom: 'Short de bain', slot: 'bas', prix: 35, bain: true, rugosite: 0.72 },
  { id: 'h_torse', nom: 'Torse nu', slot: 'haut', prix: 0, peau: true, rugosite: 0.56 }, { id: 'h_pieds', nom: 'Pieds nus', slot: 'pieds', prix: 0, peau: true, rugosite: 0.56 },
  { id: 'h_baskets', nom: 'Baskets blanches', slot: 'pieds', prix: 110, rugosite: 0.5 },
  { id: 'f_tee_blanc', nom: 'T-shirt blanc', slot: 'haut', prix: 15, ourlet: 0.965 }, { id: 'f_hoodie_rose', nom: 'Sweat à capuche rose', slot: 'haut', prix: 45, ourlet: 0.93 },
  { id: 'f_hoodie_marine', nom: 'Sweat à capuche marine', slot: 'haut', prix: 45, ourlet: 0.93 }, { id: 'f_brassiere', nom: 'Brassière de sport', slot: 'haut', prix: 25, rugosite: 0.8 },
  { id: 'f_robe', nom: 'Robe longue', slot: 'haut', prix: 89, entier: true, rugosite: 0.7 },
  { id: 'f_jean', nom: 'Jean droit', slot: 'bas', prix: 49, ourlet: 0.085 }, { id: 'f_jogging', nom: 'Jogging noir', slot: 'bas', prix: 39, ourlet: 0.125 }, { id: 'f_jupe', nom: 'Mini-jupe noire', slot: 'bas', prix: 29 },
  { id: 'f_sandales', nom: 'Sandales', slot: 'pieds', prix: 35, leve: -0.012, rugosite: 0.6 }, { id: 'f_talons', nom: 'Talons', slot: 'pieds', prix: 59, leve: 0.029, rugosite: 0.65 }, { id: 'f_baskets', nom: 'Baskets noires', slot: 'pieds', prix: 75, rugosite: 0.75 },
];
export const habit = (id: string | null | undefined) => HABITS.find((h) => h.id === id);
/** Vêtements d'un personnage (h ou f). */
export const garde = (avatar: string) => (avatar === 'Male_Perso' ? HABITS.filter((h) => h.id[0] === 'h' && !h.peau) : avatar === 'Female_Perso' ? HABITS.filter((h) => h.id[0] === 'f') : []);
/** Première tenue proposée quand on quitte la tenue d'origine. */
export const depart = (avatar: string): Tenue => (avatar === 'Male_Perso' ? { haut: 'h_tee_blanc', bas: 'h_jogging', pieds: 'h_baskets', veste: null } : { haut: 'f_tee_blanc', bas: 'f_jean', pieds: 'f_baskets', veste: null });
/** Enfile une pièce : ce qu'elle remplace s'enlève (une veste déjà mise se retire). */
export function enfile(avatar: string, tenue: Tenue | null | undefined, h: Habit): Tenue {
  const t = { ...(tenue ?? depart(avatar)) }; if (h.slot === 'veste') t.veste = t.veste === h.id ? null : h.id; else { t[h.slot] = h.id; if (h.slot === 'haut') t.veste = null; if (h.bain) { t.haut = 'h_torse'; t.pieds = 'h_pieds'; t.veste = null; } else if (h.slot === 'bas') { const d = depart(avatar), k = habit(t.haut); if (k?.entier || k?.peau) t.haut = d.haut; if (habit(t.pieds)?.peau) t.pieds = d.pieds; } } return t;
}
/** Pièces réellement visibles : une veste fermée cache le haut, une robe remplace le bas. */
export function visibles(t: Tenue) { const robe = habit(t.haut)?.entier && !t.veste; return [t.veste ?? t.haut, ...(robe ? [] : [t.bas]), t.pieds].map(habit).filter((h): h is Habit => !!h); }
/** Une tenue sauvegardée doit correspondre au personnage et au catalogue. */
export function valide(avatar: string, t?: Tenue | null): Tenue | null {
  const g = garde(avatar); if (!t || !g.length) return null; const d = depart(avatar), nu = avatar === 'Male_Perso' && !!habit(t.bas)?.bain, ok = (id: string | null | undefined, s: Slot) => g.some((h) => h.id === id && h.slot === s) || (nu && !!habit(id)?.peau && habit(id)!.slot === s);
  return { haut: ok(t.haut, 'haut') ? t.haut : d.haut, bas: ok(t.bas, 'bas') ? t.bas : d.bas, pieds: ok(t.pieds, 'pieds') ? t.pieds : d.pieds, veste: ok(t.veste, 'veste') ? t.veste : null };
}

export type Part = { nom: string; geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; names: string[]; inverses: THREE.Matrix4[]; y0: number; y1: number };
export type Piece = { parts: Part[]; corps: HTMLImageElement };
const cache = new Map<string, Promise<Piece>>(), peaux = new Map<string, Promise<THREE.Texture>>();
const image = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Image introuvable : ' + src)); i.src = src; });

export function piece(assets: Assets, id: string) {
  let p = cache.get(id);
  if (!p) {
    p = Promise.all([assets.glb(`models/habits/${id}.glb`), image(`models/habits/${id}_corps.webp`)]).then(([g, corps]) => {
      const parts: Part[] = [];
      g.traverse((o) => {
        const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const mat = m.material as THREE.MeshStandardMaterial; if (mat.name === 'logo') { if (!MARQUES) return; mat.polygonOffset = true; mat.polygonOffsetFactor = mat.polygonOffsetUnits = -2; mat.transparent = true; mat.alphaTest = 0.02; mat.depthWrite = false; }
        mat.roughness = mat.name === 'peau' ? 0.56 : habit(id)?.rugosite ?? 0.92; if (mat.name !== 'logo') mat.side = THREE.DoubleSide; if (mat.map) mat.map.anisotropy = assets.anisotropy; if (mat.normalMap) mat.normalMap.anisotropy = assets.anisotropy; m.geometry.computeBoundingBox();
        parts.push({ nom: mat.name, geo: m.geometry, mat, names: m.skeleton.bones.map((b) => b.name), inverses: m.skeleton.boneInverses, y0: m.userData.y0 ?? 0, y1: m.userData.y1 ?? 1 });
      });
      return { parts, corps };
    });
    cache.set(id, p); p.catch(() => cache.delete(id));
  }
  return p;
}
/** Peau à la place de l'ancienne tenue (encolures, dos, bretelles). */
export function peau(sexe: string) {
  let p = peaux.get(sexe);
  if (!p) { p = new THREE.TextureLoader().loadAsync(`models/habits/${sexe}_peau.webp`).then((t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; return t; }); peaux.set(sexe, p); p.catch(() => peaux.delete(sexe)); }
  return p;
}

/** Copie du matériau pour un personnage. cut : hauteur au-dessus de laquelle la pièce est cachée ; serre : rentre le tissu sous le haut. */
export function coupe(part: Part, cut: number, serre: boolean) {
  const mat = part.mat.clone(), b = part.geo.boundingBox!, ech = (b.max.y - b.min.y) / Math.max(1e-6, part.y1 - part.y0), toY = (y: number) => b.min.y + (y - part.y0) * ech;
  const u = { uCut: { value: toY(cut) }, uSerre: { value: serre ? 0.02 * ech : 0 }, uDoux: { value: 0.05 * ech } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying float vHaut; uniform float uCut, uSerre, uDoux;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHaut = position.y; transformed -= normalize(objectNormal) * uSerre * smoothstep(uCut - uDoux * 1.6, uCut - uDoux * .6, position.y);');
    s.fragmentShader = 'varying float vHaut; uniform float uCut;\n' + s.fragmentShader.replace('#include <map_fragment>', 'if (vHaut > uCut) discard;\n#include <map_fragment>');
  };
  mat.customProgramCacheKey = () => 'habit'; return mat;
}
