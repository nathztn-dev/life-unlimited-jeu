// Les plans de toutes les maisons et de tous les appartements.
// Chaque logement a son repère : x de gauche à droite, z du fond (0) vers la rue (d), en mètres.
export type Side = 'N' | 'S' | 'O' | 'E'; // fond, rue, gauche, droite
export type Axis = 'x' | 'z';
/** À quoi sert la pièce perso de ceux qui vivent seuls. */
export type Extra = 'bibliotheque' | 'atelier' | 'studio' | 'cellier';
export type RoomPlan = { n: string; b: [number, number, number, number]; f: 'wood' | 'tile'; c: string; lamp?: [number, number]; power?: number; /** pièce où l'on s'enferme */ lock?: 'douche' | 'wc'; /** pas de plafonnier */ dark?: boolean };
/** Porte intérieure : mur le long de x ou z, à la position « at », début a. into = côté où elle s'ouvre (-1 ou 1). */
export type DoorPlan = [id: string, axis: Axis, at: number, a: number, into: 1 | -1];
/** Passage sans porte. top = hauteur (2.6 = jusqu'au plafond). */
export type OpenPlan = [axis: Axis, at: number, a: number, b: number, top: number];
export type WinPlan = [side: Side, a: number, b: number, y0: number, y1: number, curtains?: 0 | 1];
/** Coin meublé : point posé contre un mur, puis quarts de tour (0 = dos au fond, 1 = dos à gauche, 2 = dos à la rue, 3 = dos à droite). m = version miroir. */
export type Put = [what: string, x: number, z: number, r?: number, o?: { who?: string; m?: boolean; use?: Extra; deep?: number; model?: string; s?: number; y?: number }];
/** Escalier : emprise au sol et sens de la montée. */
export type StairPlan = { b: [number, number, number, number]; up: 'x+' | 'x-' | 'z+' | 'z-' };
export type LevelPlan = { rooms: RoomPlan[]; doors: DoorPlan[]; open?: OpenPlan[]; win: WinPlan[]; put: Put[]; stairs?: StairPlan };
export type Style = { wall: string; roof: 'grey_roof_tiles' | 'clay_roof_tiles_02' | 'plat'; door: string; shutter: string | null; kitchen: string; fridge: string; bed: Record<string, string>; rug: string; floor: string; sofa: 'cuir' | 'fauteuils' };
export type HomePlan = {
  id: string; /** préfixe des objets */ k: string; name: string; owner: string; who: string[];
  /** Coin fond-gauche dans le monde ; r = 2 pour les maisons d'en face ; y = hauteur du sol. */
  x: number; z: number; r: 0 | 2; y?: number; w: number; d: number; front: [Side, number]; levels: LevelPlan[]; style: Style; pets?: boolean;
  /** Appartement : la façade est faite par l'immeuble. */
  flat?: { building: string; level: number };
};
export const LEVEL = 2.9;
const T = 'tiles';

const MARTIN: LevelPlan = { // plain-pied : entrée centrale, chambres au fond
  rooms: [
    { n: 'Salon', b: [0, 3.6, 4.7, 8], f: 'wood', c: '#d9c9a3', power: 26 }, { n: 'Entrée', b: [4.7, 3.6, 7, 8], f: 'wood', c: '#f2ead8', power: 16 }, { n: 'Cuisine', b: [7, 3.6, 12, 8], f: 'tile', c: '#f2ead8', power: 26 },
    { n: 'Chambre', b: [0, 0, 3.7, 3.6], f: 'wood', c: '#d8b9b4', power: 18 }, { n: 'Salle de bain', b: [3.7, 0, 5.75, 3.6], f: 'tile', c: T, power: 16, lock: 'douche' }, { n: 'Toilettes', b: [5.75, 0, 7, 3.6], f: 'tile', c: '#f2ead8', power: 9, lock: 'wc' }, { n: 'Chambre d’Adam', b: [7, 0, 12, 3.6], f: 'wood', c: '#c7d0b4', power: 18 },
  ],
  doors: [['chambre', 'x', 3.6, 2.55, -1], ['sdb', 'x', 3.6, 4.75, -1], ['wc', 'x', 3.6, 5.95, -1], ['chambre2', 'x', 3.6, 7.25, -1]],
  open: [['z', 4.7, 4.7, 6.1, 2.25], ['z', 7, 4.7, 6.1, 2.25]],
  win: [['S', 1.2, 3.2, 0.75, 2.05, 1], ['S', 8.4, 10.4, 0.75, 2.05], ['N', 0.6, 1.8, 0.9, 2.05, 1], ['N', 8.6, 10.2, 0.9, 2.05, 1], ['O', 5.0, 6.6, 0.9, 2.05], ['N', 4.3, 5.0, 1.5, 2.1]],
  put: [
    ['salon', 0.3, 5.8, 1], ['biblio', 1.5, 3.66, 0, { s: 0.7 }], ['plante', 0.7, 7.5], ['cadre', 0.3, 4.3, 1, { model: 'fancy_picture_frame_01' }], ['chat', 4.2, 7.4],
    ['cuisine', 11.7, 5.72, 3], ['table', 8.9, 5.8], ['poubelle', 7.5, 7.4], ['horloge', 7.06, 6.9, 1],
    ['patere', 6.6, 7.4], ['libre', 5.85, 5.4], ['cadre', 9.6, 3.66, 0, { model: 'hanging_picture_frame_01' }],
    ['lit', 1.2, 0.3, 0, { who: 'monique' }], ['armoire', 3.64, 1.45, 3, { who: 'monique' }], ['bureau', 0.3, 2.9, 1, { who: 'monique', s: 1 }],
    ['douche', 4.3, 0.3], ['lavabo', 5.69, 2.0, 3], ['lave-linge', 3.76, 2.9, 1], ['toilettes', 6.38, 0.3],
    ['lit', 9.6, 0.3, 0, { who: 'adam', m: true }], ['armoire', 11.94, 2.4, 3, { who: 'adam' }], ['plante', 7.5, 0.7, 0, { model: 'potted_plant_02' }],
  ],
};

const DIALLO: LevelPlan[] = [{ // colocation à étage : grande pièce ouverte en bas, chambres en haut
  rooms: [
    { n: 'Escalier', b: [0, 0, 6.6, 2.2], f: 'wood', c: '#efe9dd', lamp: [5.9, 1.3], power: 14 }, { n: 'Toilettes', b: [6.6, 0, 8.6, 2.2], f: 'tile', c: '#dfe4e2', power: 9, lock: 'wc' },
    { n: 'Salon', b: [0, 2.2, 5.0, 8], f: 'wood', c: '#e3cdb0', power: 28 }, { n: 'Cuisine', b: [5.0, 2.2, 8.6, 8], f: 'tile', c: '#efe9dd', power: 24 },
  ],
  doors: [['wc', 'x', 2.2, 7.3, -1]], open: [['x', 2.2, 0.3, 6.54, 2.6], ['z', 5.0, 2.26, 7.7, 2.6]],
  win: [['S', 2.7, 4.3, 0.75, 2.1, 1], ['S', 5.4, 7.2, 0.95, 2.1], ['O', 6.4, 7.4, 0.9, 2.1], ['N', 5.5, 6.3, 1.1, 2.1], ['N', 7.8, 8.2, 1.5, 2.1]],
  put: [
    ['salon', 0.3, 4.6, 1], ['plante', 0.7, 6.4], ['table', 6.15, 6.0], ['cuisine', 8.3, 5.65, 3], ['toilettes', 7.6, 0.3], ['libre', 3.4, 6.9], ['patere', 0.6, 7.4], ['poubelle', 5.3, 2.7],
    ['cadre', 7.0, 2.26, 0, { model: 'hanging_picture_frame_01' }], ['horloge', 0.3, 5.9, 1], ['plante', 0.6, 0.65, 0, { model: 'potted_plant_02', s: 0.7 }],
  ],
  stairs: { b: [1.3, 0.28, 5.2, 1.25], up: 'x+' },
}, {
  rooms: [
    { n: 'Palier', b: [0, 0, 6.4, 2.2], f: 'wood', c: '#efe9dd', lamp: [5.8, 1.3], power: 14 }, { n: 'Salle de bain', b: [6.4, 0, 8.6, 2.2], f: 'tile', c: T, power: 14, lock: 'douche' },
    { n: 'Chambre de Karim', b: [0, 2.2, 4.0, 8], f: 'wood', c: '#b9c8cf', power: 20 }, { n: 'Chambre de Léna', b: [4.0, 2.2, 8.6, 8], f: 'wood', c: '#dcc3bb', power: 20 },
  ],
  doors: [['sdb', 'z', 6.4, 1.2, 1], ['chambre', 'x', 2.2, 2.4, 1], ['chambre2', 'x', 2.2, 5.0, 1]],
  win: [['S', 1.3, 2.7, 0.9, 2.1, 1], ['S', 5.6, 7.2, 0.9, 2.1, 1], ['N', 2.4, 3.6, 0.9, 2.1], ['N', 7.0, 7.5, 1.4, 2.1], ['O', 6.0, 7.0, 0.9, 2.1]],
  put: [
    ['douche', 7.75, 0.3, 0, { m: true }], ['lavabo', 7.75, 2.14, 2],
    ['lit', 0.3, 4.3, 1, { who: 'karim' }], ['armoire', 3.94, 4.9, 3, { who: 'karim' }], ['bureau', 2.0, 7.7, 2, { who: 'karim' }], ['ballon', 0.7, 6.9],
    ['lit', 8.3, 4.0, 3, { who: 'lena' }], ['armoire', 4.06, 4.9, 1, { who: 'lena' }], ['bureau', 6.4, 7.7, 2, { who: 'lena' }], ['plante', 7.9, 7.2], ['cadre', 5.8, 1.25, 0, { model: 'fancy_picture_frame_01', y: -9 }],
  ],
}];

const PETIT: LevelPlan = { // loft : une grande pièce à vivre, coin nuit à droite
  rooms: [
    { n: 'Loft', b: [0, 0, 6.2, 7.5], f: 'wood', c: '#c3cfd6', lamp: [3, 3.9], power: 32 }, { n: 'Dégagement', b: [6.2, 2.3, 10, 3.7], f: 'wood', c: '#e9ecec', power: 12 },
    { n: 'Toilettes', b: [6.2, 0, 7.6, 2.3], f: 'tile', c: '#e9ecec', power: 9, lock: 'wc' }, { n: 'Salle de bain', b: [7.6, 0, 10, 2.3], f: 'tile', c: T, power: 14, lock: 'douche' }, { n: 'Chambre', b: [6.2, 3.7, 10, 7.5], f: 'wood', c: '#8fa3b5', power: 18 },
  ],
  doors: [['wc', 'x', 2.3, 6.4, -1], ['sdb', 'x', 2.3, 8.55, -1], ['chambre', 'x', 3.7, 7.6, 1]], open: [['z', 6.2, 2.4, 3.6, 2.3]],
  win: [['S', 1.0, 3.4, 0.5, 2.2, 1], ['S', 7.2, 8.8, 0.9, 2.1, 1], ['O', 1.6, 3.2, 0.9, 2.1], ['N', 6.7, 7.1, 1.5, 2.1], ['E', 2.6, 3.4, 0.9, 2.1]],
  put: [
    ['cuisine', 2.35, 0.3, 0], ['table', 2.3, 3.0], ['salon', 0.3, 5.7, 1], ['musique', 5.35, 0.3, 0], ['libre', 5.0, 3.6], ['patere', 5.8, 7.0], ['plante', 0.7, 7.05, 0, { model: 'potted_plant_02' }], ['cadre', 6.14, 5.2, 3, { model: 'hanging_picture_frame_01' }],
    ['toilettes', 6.9, 0.3], ['douche', 9.15, 0.3, 0, { m: true }], ['lavabo', 7.66, 1.55, 1],
    ['lit', 9.7, 5.9, 3, { who: 'jules', m: true }], ['armoire', 6.26, 5.0, 1, { who: 'jules' }], ['bureau', 7.4, 7.2, 2, { who: 'jules' }],
  ],
};

const ROCHE: LevelPlan = { // maison d'architecte : toit plat, grandes baies, pièces de nuit à gauche
  rooms: [
    { n: 'Séjour', b: [5, 0, 12, 8], f: 'wood', c: '#f4f2ee', lamp: [8.6, 4.2], power: 36 }, { n: 'Chambre', b: [0, 4.2, 5, 8], f: 'wood', c: '#cbd5cf', power: 20 },
    { n: 'Atelier', b: [0, 0, 3.2, 4.2], f: 'wood', c: '#eae6dd', power: 18 }, { n: 'Salle de bain', b: [3.2, 0, 5, 2.6], f: 'tile', c: T, power: 14, lock: 'douche' }, { n: 'Toilettes', b: [3.2, 2.6, 5, 4.2], f: 'tile', c: '#f4f2ee', power: 9, lock: 'wc' },
  ],
  doors: [['chambre', 'z', 5, 4.9, -1], ['atelier', 'x', 4.2, 1.1, -1], ['sdb', 'z', 5, 1.5, -1], ['wc', 'z', 5, 2.95, -1]],
  win: [['S', 7.4, 11.4, 0.25, 2.35, 1], ['S', 0.9, 3.6, 0.6, 2.2, 1], ['N', 5.6, 7.0, 0.3, 2.3], ['O', 1.4, 3.0, 0.9, 2.2], ['O', 5.4, 7.0, 0.9, 2.2], ['N', 3.9, 4.4, 1.5, 2.1]],
  put: [
    ['salon', 11.7, 5.6, 3], ['cuisine', 9.6, 0.3, 0], ['table', 9.1, 2.95], ['libre', 6.6, 4.3], ['patere', 5.45, 7.4], ['plante', 11.2, 7.4], ['biblio', 5.06, 6.8, 1, { s: 0.7 }], ['horloge', 11.7, 3.4, 3],
    ['lit', 0.3, 6.2, 1, { who: 'claire', m: true }], ['armoire', 3.8, 4.26, 0, { who: 'claire' }], ['plante', 4.5, 7.4, 0, { model: 'potted_plant_02' }],
    ['piece', 0.3, 2.2, 1, { use: 'atelier', deep: 2.84 }], ['douche', 3.8, 0.3], ['lavabo', 3.26, 1.95, 1], ['toilettes', 3.26, 3.4, 1],
  ],
};

const MOREAU: LevelPlan[] = [{ // maison de brique à étage : escalier contre le mur, bibliothèque en haut
  rooms: [
    { n: 'Salon', b: [0, 0, 4.9, 8], f: 'wood', c: '#b8a98c', lamp: [3.2, 3.6], power: 30 }, { n: 'Cuisine', b: [4.9, 3, 9, 8], f: 'tile', c: '#e8dfcb', power: 24 },
    { n: 'Cellier', b: [4.9, 0, 7.6, 3], f: 'tile', c: '#e8dfcb', power: 12 }, { n: 'Toilettes', b: [7.6, 0, 9, 3], f: 'tile', c: '#e8dfcb', power: 9, lock: 'wc' },
  ],
  doors: [['cellier', 'x', 3, 5.2, -1], ['wc', 'x', 3, 7.8, -1]], open: [['z', 4.9, 6.4, 7.7, 2.25]],
  win: [['S', 3.1, 4.4, 0.8, 2.1, 1], ['S', 5.8, 7.6, 0.95, 2.1], ['N', 2.4, 4.0, 0.9, 2.1, 1], ['N', 5.8, 6.6, 1.3, 2.1], ['N', 8.1, 8.5, 1.5, 2.1]],
  put: [
    ['salon', 3.15, 0.3, 0], ['libre', 3.5, 6.1], ['patere', 0.6, 7.4], ['horloge', 4.84, 5.6, 3], ['cadre', 4.84, 4.6, 3, { model: 'fancy_picture_frame_01' }],
    ['cuisine', 8.7, 5.7, 3], ['table', 6.52, 4.95], ['piece', 4.96, 1.4, 1, { use: 'cellier', deep: 2.5 }], ['toilettes', 8.3, 0.3], ['poubelle', 7.0, 3.32],
  ],
  stairs: { b: [0.28, 1.7, 1.25, 5.6], up: 'z-' },
}, {
  rooms: [
    { n: 'Palier', b: [0, 0, 2.5, 8], f: 'wood', c: '#b8a98c', lamp: [1.8, 1.2], power: 14 }, { n: 'Chambre', b: [2.5, 3.4, 9, 8], f: 'wood', c: '#a9b39a', power: 22 },
    { n: 'Salle de bain', b: [2.5, 0, 5.2, 3.4], f: 'tile', c: T, power: 16, lock: 'douche' }, { n: 'Bibliothèque', b: [5.2, 0, 9, 3.4], f: 'wood', c: '#9c7f66', power: 20 },
  ],
  doors: [['sdb', 'z', 2.5, 0.6, 1], ['chambre', 'z', 2.5, 4.4, 1], ['biblio', 'x', 3.4, 5.9, -1]],
  win: [['S', 3.4, 4.8, 0.9, 2.1, 1], ['S', 6.4, 7.8, 0.9, 2.1, 1], ['N', 6.2, 7.6, 0.9, 2.1, 1], ['N', 3.2, 3.8, 1.4, 2.1], ['S', 0.8, 1.8, 0.9, 2.1]],
  put: [
    ['lit', 8.7, 5.8, 3, { who: 'henri', m: true }], ['armoire', 3.9, 7.7, 2, { who: 'henri' }], ['bureau', 4.4, 3.46, 0, { who: 'henri' }], ['plante', 8.3, 7.3],
    ['douche', 4.6, 0.3, 0, { m: true }], ['lavabo', 5.14, 2.3, 3], ['lave-linge', 3.2, 3.34, 2], ['piece', 8.7, 1.75, 3, { use: 'bibliotheque', deep: 3.3 }],
  ],
}];

const LOPEZ: LevelPlan = { // maison large : studio photo côté rue, cuisine ouverte au fond
  rooms: [
    { n: 'Séjour', b: [4.6, 3.6, 11.8, 8.5], f: 'wood', c: '#e8b48a', power: 32 }, { n: 'Cuisine', b: [7.2, 0, 11.8, 3.6], f: 'tile', c: '#fbf1e4', power: 24 }, { n: 'Couloir', b: [3.9, 2.4, 7.2, 3.6], f: 'wood', c: '#fbf1e4', power: 12 },
    { n: 'Chambre', b: [0, 0, 3.9, 4.3], f: 'wood', c: '#e9cf8e', power: 20 }, { n: 'Salle de bain', b: [3.9, 0, 6, 2.4], f: 'tile', c: T, power: 14, lock: 'douche' }, { n: 'Toilettes', b: [6, 0, 7.2, 2.4], f: 'tile', c: '#fbf1e4', power: 9, lock: 'wc' }, { n: 'Studio photo', b: [0, 4.3, 4.6, 8.5], f: 'wood', c: '#d9dcdc', power: 22 },
  ],
  doors: [['chambre', 'z', 3.9, 2.55, -1], ['sdb', 'x', 2.4, 4.95, -1], ['wc', 'x', 2.4, 6.12, -1], ['studio', 'z', 4.6, 4.7, -1]],
  open: [['x', 3.6, 7.26, 11.5, 2.6], ['x', 3.6, 4.7, 7.1, 2.3], ['z', 7.2, 2.5, 3.54, 2.6]],
  win: [['S', 7.2, 10.4, 0.6, 2.2, 1], ['S', 1.4, 3.2, 0.9, 2.1, 1], ['N', 1.9, 3.3, 0.9, 2.1, 1], ['N', 4.6, 5.2, 1.5, 2.1], ['E', 4.0, 4.6, 0.9, 2.1], ['O', 1.0, 2.2, 0.9, 2.1]],
  put: [
    ['salon', 11.5, 6.1, 3], ['libre', 6.0, 5.3], ['patere', 6.7, 8.0], ['plante', 11.0, 8.0], ['cuisine', 9.4, 0.3, 0], ['table', 9.3, 2.95], ['horloge', 4.66, 6.6, 1],
    ['lit', 1.2, 0.3, 0, { who: 'sofia' }], ['armoire', 1.4, 4.24, 2, { who: 'sofia' }], ['commode', 3.84, 1.6, 3], ['douche', 4.55, 0.3], ['lavabo', 3.96, 1.85, 1], ['toilettes', 6.6, 0.3],
    ['piece', 0.3, 6.4, 1, { use: 'studio', deep: 4.24 }],
  ],
};

const NGUYEN: LevelPlan = { // couloir central de la rue au jardin
  rooms: [
    { n: 'Couloir', b: [4.3, 0, 5.6, 8.4], f: 'wood', c: '#f1ede2', lamp: [4.95, 4.2], power: 18 }, { n: 'Salon', b: [0, 3.3, 4.3, 8.4], f: 'wood', c: '#c9d6c8', power: 26 }, { n: 'Chambre', b: [0, 0, 4.3, 3.3], f: 'wood', c: '#d5c6d8', power: 18 },
    { n: 'Cuisine', b: [5.6, 3.9, 10, 8.4], f: 'tile', c: '#f1ede2', power: 24 }, { n: 'Toilettes', b: [5.6, 0, 7.1, 1.7], f: 'tile', c: '#f1ede2', power: 9, lock: 'wc' }, { n: 'Salle de bain', b: [5.6, 1.7, 10, 3.9], f: 'tile', c: T, power: 18, lock: 'douche' }, { n: 'Buanderie', b: [7.1, 0, 10, 1.7], f: 'tile', c: '#f1ede2', power: 10 },
  ],
  doors: [['chambre', 'z', 4.3, 2.25, -1], ['wc', 'z', 5.6, 0.45, 1], ['sdb', 'z', 5.6, 2.3, 1], ['buanderie', 'x', 1.7, 7.4, -1]],
  open: [['z', 4.3, 4.6, 5.9, 2.25], ['z', 5.6, 4.0, 5.0, 2.25]],
  win: [['S', 1.2, 3.2, 0.75, 2.1, 1], ['S', 6.6, 8.6, 0.95, 2.1], ['N', 1.6, 3.0, 0.9, 2.1, 1], ['N', 4.5, 5.4, 0.9, 2.1], ['N', 8.2, 9.0, 1.4, 2.1], ['O', 5.2, 6.6, 0.9, 2.1]],
  put: [
    ['salon', 2.2, 3.36, 0], ['plante', 0.7, 7.9], ['biblio', 0.3, 4.6, 1, { s: 0.6 }], ['libre', 4.95, 6.0], ['cuisine', 9.7, 6.1, 3], ['table', 7.15, 6.55, 1], ['horloge', 5.66, 7.6, 1],
    ['lit', 0.3, 1.55, 1, { who: 'linh', m: true }], ['armoire', 4.24, 1.25, 3, { who: 'linh' }], ['toilettes', 7.04, 0.9, 3], ['douche', 9.15, 1.76, 0, { m: true }], ['lavabo', 7.6, 3.84, 2], ['lave-linge', 9.2, 0.3, 0], ['cadre', 4.95, 0.3, 0, { y: -9 }],
  ],
};

const BERNARD: LevelPlan = { // séjour sur toute la façade, pièces au fond
  rooms: [
    { n: 'Séjour', b: [0, 4.2, 6.2, 8.4], f: 'wood', c: '#dcd3c0', power: 30 }, { n: 'Cuisine', b: [6.2, 4.2, 10, 8.4], f: 'tile', c: '#eef0ec', power: 24 }, { n: 'Chambre', b: [0, 0, 4, 4.2], f: 'wood', c: '#aebfcb', power: 18 },
    { n: 'Salle de bain', b: [4, 0, 6.4, 2.5], f: 'tile', c: T, power: 14, lock: 'douche' }, { n: 'Dégagement', b: [4, 2.5, 6.4, 4.2], f: 'wood', c: '#eef0ec', power: 12 }, { n: 'Toilettes', b: [6.4, 2.6, 8, 4.2], f: 'tile', c: '#eef0ec', power: 9, lock: 'wc' }, { n: 'Bureau', b: [6.4, 0, 10, 2.6], f: 'wood', c: '#c7b99f', power: 16 }, { n: 'Passage', b: [8, 2.6, 10, 4.2], f: 'wood', c: '#eef0ec', power: 10 },
  ],
  doors: [['chambre', 'z', 4, 2.9, -1], ['sdb', 'x', 2.5, 5.1, -1], ['wc', 'z', 6.4, 2.95, 1], ['bureau', 'x', 2.6, 8.4, -1]],
  open: [['x', 4.2, 4.3, 6.1, 2.3], ['z', 6.2, 4.3, 8.1, 2.6], ['x', 4.2, 8.1, 9.0, 2.3]],
  win: [['S', 1.0, 3.6, 0.7, 2.15, 1], ['S', 7.2, 8.8, 0.95, 2.1], ['N', 1.4, 2.8, 0.9, 2.1, 1], ['N', 4.8, 5.4, 1.5, 2.1], ['N', 7.4, 8.8, 0.9, 2.1], ['O', 4.6, 5.0, 0.9, 2.1]],
  put: [
    ['salon', 0.3, 6.4, 1], ['plante', 0.7, 4.7, 0, { model: 'potted_plant_02' }], ['libre', 5.2, 5.4], ['cuisine', 9.7, 6.1, 3], ['table', 7.35, 6.35, 1], ['patere', 4.7, 7.9],
    ['lit', 1.3, 0.3, 0, { who: 'paul' }], ['armoire', 1.4, 4.14, 2, { who: 'paul' }], ['commode', 3.94, 1.5, 3], ['douche', 4.65, 0.3], ['lavabo', 4.06, 1.9, 1], ['toilettes', 7.94, 3.4, 3],
    ['bureau', 9.7, 1.2, 3, { who: 'paul' }], ['biblio', 6.46, 1.4, 1, { s: 0.6 }], ['horloge', 5.9, 2.56, 0],
  ],
};

/** Appartement deux pièces : entrée à droite (cage d'escalier), séjour côté z = 12. */
const flat = (who: string, c: [string, string, string]): LevelPlan => ({
  rooms: [
    { n: 'Séjour', b: [0, 5.2, 5.4, 12], f: 'wood', c: c[0], power: 30 }, { n: 'Couloir', b: [4.1, 3.2, 5.4, 5.2], f: 'wood', c: c[1], power: 10 }, { n: 'Chambre', b: [0, 0, 5.4, 3.2], f: 'wood', c: c[2], power: 20 },
    { n: 'Salle de bain', b: [0, 3.2, 2.6, 5.2], f: 'tile', c: T, power: 14, lock: 'douche' }, { n: 'Toilettes', b: [2.6, 3.2, 4.1, 5.2], f: 'tile', c: c[1], power: 9, lock: 'wc' },
  ],
  doors: [['chambre', 'x', 3.2, 4.3, -1], ['sdb', 'x', 3.2, 1.6, 1], ['wc', 'z', 4.1, 3.95, -1]], open: [['x', 5.2, 4.2, 5.2, 2.3]],
  win: [['S', 0.8, 2.4, 0.75, 2.15, 1], ['S', 3.0, 4.6, 0.75, 2.15, 1], ['N', 1.6, 3.2, 0.85, 2.15, 1]],
  put: [
    ['cuisine', 2.12, 5.26, 0], ['table', 1.9, 7.65], ['salon', 0.3, 10.1, 1], ['libre', 4.2, 8.0], ['plante', 4.8, 11.3], ['horloge', 5.1, 9.2, 3], ['patere', 4.95, 7.1],
    ['lit', 0.3, 1.5, 1, { who, m: true }], ['armoire', 3.9, 0.3, 0, { who }], ['cadre', 5.1, 1.5, 3, { model: 'hanging_picture_frame_01' }],
    ['douche', 0.84, 3.26], ['lavabo', 2.54, 4.65, 3], ['toilettes', 3.3, 3.26],
  ],
});

/** Les immeubles : coin fond-gauche, 14 m de large, 12 de profondeur, 3 niveaux. */
export const BLOCKS = [
  { id: 'A', name: 'Résidence des Tilleuls', x: 73, z: 6, wall: '#e6d6bd', base: 'brick', shutter: '#5e7384' },
  { id: 'B', name: 'Résidence du Marché', x: 101, z: 6, wall: '#d9c2b4', base: 'stone', shutter: '#6d7a5e' },
] as const;
const inBlock = (i: 0 | 1, right: boolean, level: number) => ({ x: BLOCKS[i].x + (right ? 14 : 0), z: BLOCKS[i].z + (right ? 12 : 0), r: (right ? 2 : 0) as 0 | 2, y: level * LEVEL, w: 5.4, d: 12, front: ['E', 5.5] as [Side, number], flat: { building: BLOCKS[i].id, level } });

export const HOMES: HomePlan[] = [
  { id: 'martin', k: 'mo-', name: 'Chez Monique', owner: 'monique', who: ['monique', 'adam'], x: -25.5, z: 2.5, r: 0, w: 12, d: 8, front: ['S', 5.3], levels: [MARTIN], pets: true, style: { wall: 'brick', roof: 'grey_roof_tiles', door: '#7a2f2a', shutter: '#e9e2d2', kitchen: '#e6dcc4', fridge: '#e9e2cf', bed: { monique: '#a4545c', adam: '#3f6f7d' }, rug: '#8e3f3c', floor: 'herringbone_parquet', sofa: 'fauteuils' } },
  { id: 'diallo', k: 'k-', name: 'Chez Karim et Léna', owner: 'karim', who: ['karim', 'lena'], x: 20.3, z: 2.5, r: 0, w: 8.6, d: 8, front: ['S', 1.2], levels: DIALLO, style: { wall: '#e9c9a0', roof: 'clay_roof_tiles_02', door: '#2f4a66', shutter: '#4f6f8c', kitchen: '#c9b79a', fridge: '#a9b7b4', bed: { karim: '#4d5d49', lena: '#9a6a72' }, rug: '#b98f73', floor: 'rectangular_parquet', sofa: 'cuir' } },
  { id: 'petit', k: 'ju-', name: 'Chez Jules', owner: 'jules', who: ['jules', 'manon'], x: 33, z: 3, r: 0, w: 10, d: 7.5, front: ['S', 4.7], levels: [PETIT], style: { wall: '#dfe3e0', roof: 'grey_roof_tiles', door: '#c98a2e', shutter: '#3f5a48', kitchen: '#4a5a66', fridge: '#c6483c', bed: { jules: '#d08a3a' }, rug: '#3d5a73', floor: 'laminate_floor_02', sofa: 'cuir' } },
  { id: 'nguyen', k: 'li-', name: 'Chez Linh', owner: 'linh', who: ['linh', 'minh'], x: 47.6, z: 2.1, r: 0, w: 10, d: 8.4, front: ['S', 4.45], levels: [NGUYEN], style: { wall: '#d5dccb', roof: 'clay_roof_tiles_02', door: '#6b3f52', shutter: '#6b3f52', kitchen: '#8fa58b', fridge: '#eceae2', bed: { linh: '#7f6a93' }, rug: '#9aa885', floor: 'rectangular_parquet', sofa: 'fauteuils' } },
  { id: 'roche', k: 'cl-', name: 'Chez Claire', owner: 'claire', who: ['claire', 'thomas'], x: -8, z: 48.5, r: 2, w: 12, d: 8, front: ['S', 5.7], levels: [ROCHE], style: { wall: '#f2efe8', roof: 'plat', door: '#5b4a37', shutter: null, kitchen: '#f1efea', fridge: '#dfe3e4', bed: { claire: '#c9b8a0' }, rug: '#d8cfc0', floor: 'laminate_floor_02', sofa: 'fauteuils' } },
  { id: 'moreau', k: 'he-', name: 'Chez Henri', owner: 'henri', who: ['henri', 'colette'], x: 27.5, z: 48.5, r: 2, w: 9, d: 8, front: ['S', 1.75], levels: MOREAU, style: { wall: 'brick', roof: 'grey_roof_tiles', door: '#28384a', shutter: '#dcd6c8', kitchen: '#8a6a4a', fridge: '#d9d3c2', bed: { henri: '#3b4f6b' }, rug: '#6b3a32', floor: 'herringbone_parquet', sofa: 'cuir' } },
  { id: 'lopez', k: 'so-', name: 'Chez Sofia', owner: 'sofia', who: ['sofia', 'hugo'], x: 46.4, z: 49, r: 2, w: 11.8, d: 8.5, front: ['S', 5.3], levels: [LOPEZ], style: { wall: '#e2a98a', roof: 'clay_roof_tiles_02', door: '#2f6f6a', shutter: '#2f6f6a', kitchen: '#5f8f86', fridge: '#f0b23c', bed: { sofia: '#c8553d' }, rug: '#d98f4e', floor: 'rectangular_parquet', sofa: 'fauteuils' } },
  { id: 'bernard', k: 'pa-', name: 'Chez Paul', owner: 'paul', who: ['paul', 'julie'], x: 58.4, z: 48.9, r: 2, w: 10, d: 8.4, front: ['S', 5.2], levels: [BERNARD], style: { wall: '#cfd6da', roof: 'grey_roof_tiles', door: '#8a2f2f', shutter: '#53636e', kitchen: '#3f4a52', fridge: '#cfd3d4', bed: { paul: '#5a6d78' }, rug: '#7d8a8f', floor: 'laminate_floor_02', sofa: 'cuir' } },
  { id: 'a0', k: 'el-', name: 'Chez Élise', owner: 'elise', who: ['elise'], ...inBlock(0, false, 0), levels: [flat('elise', ['#ead9cf', '#f3efe8', '#c9b6bd'])], style: { wall: '', roof: 'plat', door: '#5a3c2c', shutter: null, kitchen: '#d9a79a', fridge: '#f0ece4', bed: { elise: '#b56f7a' }, rug: '#c99a8e', floor: 'herringbone_parquet', sofa: 'fauteuils' } },
  { id: 'a1', k: 'om-', name: 'Chez Omar', owner: 'omar', who: ['omar'], ...inBlock(0, true, 1), levels: [flat('omar', ['#cdd5d0', '#eceeea', '#a9b7a6'])], style: { wall: '', roof: 'plat', door: '#5a3c2c', shutter: null, kitchen: '#5b6b5e', fridge: '#c9ccc8', bed: { omar: '#8a5a34' }, rug: '#a4703f', floor: 'rectangular_parquet', sofa: 'cuir' } },
  { id: 'b0', k: 'vi-', name: 'Chez Victor', owner: 'victor', who: ['victor'], ...inBlock(1, true, 0), levels: [flat('victor', ['#d6d9df', '#f0f1f2', '#9fb0c0'])], style: { wall: '', roof: 'plat', door: '#39424a', shutter: null, kitchen: '#e4e6e6', fridge: '#5d7f8c', bed: { victor: '#41586b' }, rug: '#6f7f8c', floor: 'laminate_floor_02', sofa: 'cuir' } },
  { id: 'b1', k: 'no-', name: 'Chez Nora', owner: 'nora', who: ['nora'], ...inBlock(1, false, 1), levels: [flat('nora', ['#efe0b9', '#f6f1e4', '#e0b9a2'])], style: { wall: '', roof: 'plat', door: '#39424a', shutter: null, kitchen: '#b9574a', fridge: '#efe2c4', bed: { nora: '#d39a3a' }, rug: '#c4693f', floor: 'herringbone_parquet', sofa: 'fauteuils' } },
  { id: 'a2', k: 'he-', name: 'Chez Hélène', owner: 'helene', who: ['helene'], ...inBlock(0, true, 0), levels: [flat('helene', ['#e6dfd2', '#f4f1ea', '#b9c4b8'])], style: { wall: '', roof: 'plat', door: '#5a3c2c', shutter: null, kitchen: '#7d8f7a', fridge: '#eeece4', bed: { helene: '#7a4a63' }, rug: '#8f5f74', floor: 'herringbone_parquet', sofa: 'fauteuils' } },
  { id: 'a3', k: 'ma-', name: 'Chez Marc', owner: 'marc', who: ['marc'], ...inBlock(0, false, 1), levels: [flat('marc', ['#d9cfbd', '#eeeae0', '#a8927a'])], style: { wall: '', roof: 'plat', door: '#5a3c2c', shutter: null, kitchen: '#4a3f38', fridge: '#cfccc4', bed: { marc: '#7c5a3a' }, rug: '#6e4a35', floor: 'rectangular_parquet', sofa: 'cuir' } },
  { id: 'b2', k: 'in-', name: 'Chez Inès', owner: 'ines', who: ['ines'], ...inBlock(1, false, 0), levels: [flat('ines', ['#cfe0d8', '#f2f6f3', '#e3c9a6'])], style: { wall: '', roof: 'plat', door: '#39424a', shutter: null, kitchen: '#3f7a6a', fridge: '#f0ede2', bed: { ines: '#d08a5a' }, rug: '#5f8f7f', floor: 'laminate_floor_02', sofa: 'fauteuils' } },
  { id: 'b3', k: 'th-', name: 'Chez Théo', owner: 'theo', who: ['theo'], ...inBlock(1, true, 1), levels: [flat('theo', ['#c9d2dc', '#eef0f2', '#8f9db0'])], style: { wall: '', roof: 'plat', door: '#39424a', shutter: null, kitchen: '#d8b04a', fridge: '#b9402f', bed: { theo: '#3c4a6b' }, rug: '#4a5a78', floor: 'laminate_floor_02', sofa: 'cuir' } },
  { id: 'a4', k: 'ja-', name: 'Chez Jeanne', owner: 'jeanne', who: ['jeanne'], ...inBlock(0, false, 2), levels: [flat('jeanne', ['#e8e0cf', '#f4f1ea', '#cbb8a0'])], style: { wall: '', roof: 'plat', door: '#5a3c2c', shutter: null, kitchen: '#8c9a7a', fridge: '#f1ece0', bed: { jeanne: '#8d5a6a' }, rug: '#a88a6a', floor: 'herringbone_parquet', sofa: 'fauteuils' } },
  { id: 'a5', k: 'da-', name: 'Chez David', owner: 'david', who: ['david'], ...inBlock(0, true, 2), levels: [flat('david', ['#d2dbe0', '#eef0f2', '#9aabb8'])], style: { wall: '', roof: 'plat', door: '#5a3c2c', shutter: null, kitchen: '#46545e', fridge: '#d9dcdd', bed: { david: '#3f5a70' }, rug: '#5f7280', floor: 'laminate_floor_02', sofa: 'cuir' } },
  { id: 'b4', k: 'ai-', name: 'Chez Aïcha', owner: 'aicha', who: ['aicha'], ...inBlock(1, false, 2), levels: [flat('aicha', ['#eedcc4', '#f7f2e6', '#d9a98a'])], style: { wall: '', roof: 'plat', door: '#39424a', shutter: null, kitchen: '#c07a48', fridge: '#f0e8d6', bed: { aicha: '#b85c3c' }, rug: '#c8884f', floor: 'rectangular_parquet', sofa: 'fauteuils' } },
  { id: 'b5', k: 'lo-', name: 'Chez Louis', owner: 'louis', who: ['louis'], ...inBlock(1, true, 2), levels: [flat('louis', ['#dbe2d4', '#f0f2ec', '#a9b89c'])], style: { wall: '', roof: 'plat', door: '#39424a', shutter: null, kitchen: '#6f8262', fridge: '#e6e8e0', bed: { louis: '#4f6b45' }, rug: '#7a8a5a', floor: 'herringbone_parquet', sofa: 'cuir' } },
];
