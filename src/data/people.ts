// Les habitants du quartier. Pour en ajouter un : copie un bloc et change ses informations !
import type { Look } from '../entities/character';

/** place : 'maison' | 'travail' (voir « work ») | 'poste:xxx' (endroit précis d'un lieu public, voir places.ts) | 'balade' | 'bancN' | 'jardin' | 'parler' (retrouve un ami au parc) */
export type Slot = { from: number; place: string };
export type Person = { /** Simple promeneur. */ passant?: boolean; /** Un des deux personnages principaux : absent quand c'est toi. */ jumeau?: boolean; id: string; name: string; home: string; look: Look; pitch: number; mood: 'chaleureux' | 'timide' | 'bougon' | 'energique'; friends: string[]; bio: string; day: Slot[]; /** Vie à la maison (absente : n'habite pas dans la ville). */ life?: HomeLife; /** Lieu de travail (voir works dans town.ts). Vide = hors de la ville. */ work?: string };
const L = (avatar: string, height = 1): Look => ({ avatar, top: null, bottom: null, height });

/** Ce que l'on fait chez soi, heure par heure. */
export type Task = 'dormir' | 'douche' | 'petit-dej' | 'libre' | 'cuisine' | 'repas' | 'tele';
export type HomeLife = { plan: { from: number; do: Task }[]; /** Tenues de jour (haut, bas) : une différente chaque matin. */ days: [string, string][]; night: string; robe: string };
const KARIM: HomeLife = { plan: [{ from: 0, do: 'dormir' }, { from: 7, do: 'douche' }, { from: 7.6, do: 'petit-dej' }, { from: 8.6, do: 'libre' }, { from: 19, do: 'cuisine' }, { from: 20, do: 'repas' }, { from: 20.9, do: 'douche' }, { from: 21.6, do: 'tele' }, { from: 23, do: 'dormir' }], days: [['#35506b', '#5d7590'], ['#7a2f2a', '#2c3138'], ['#d8d2c2', '#3b4552'], ['#3f5a48', '#6a5a45']], night: '#4a5a78', robe: '#e2ddd0' };
const LENA: HomeLife = { plan: [{ from: 0, do: 'libre' }, { from: 9, do: 'dormir' }, { from: 12, do: 'cuisine' }, { from: 12.7, do: 'repas' }, { from: 13.5, do: 'libre' }], days: [['#1b1c1f', '#1b1c1f'], ['#8a3f52', '#1f2126'], ['#dcd6ca', '#3a4a5e'], ['#4d6b5c', '#26282c']], night: '#a88a9c', robe: '#d9b9bf' };

/** Journée type de quelqu'un qui vit seul (ce qu'il fait quand il est chez lui). */
const solo = (wake: number, bed: number, days: [string, string][], night: string, robe: string): HomeLife => ({ plan: [{ from: 0, do: 'dormir' }, { from: wake, do: 'douche' }, { from: wake + 0.5, do: 'petit-dej' }, { from: wake + 1.2, do: 'libre' }, { from: 12.4, do: 'cuisine' }, { from: 13, do: 'repas' }, { from: 13.7, do: 'libre' }, { from: 19.3, do: 'cuisine' }, { from: 20, do: 'repas' }, { from: 20.8, do: 'tele' }, { from: bed, do: 'dormir' }], days, night, robe });
const LIVES: Record<string, HomeLife> = {
  manon: solo(7.6, 23.2, [['#3f8a7a', '#2f3440'], ['#c95d63', '#2c2f36'], ['#e2d7c1', '#41506a']], '#8aa0b8', '#d9e2ea'),
  thomas: solo(6.8, 23, [['#2d4a6e', '#34363c'], ['#7a6a4f', '#2b2e33'], ['#9aa3ad', '#25272c']], '#56606e', '#b9c2cc'),
  colette: solo(6.8, 21.6, [['#a86a7a', '#4a4550'], ['#6a7f9a', '#3d3a44'], ['#c7a86a', '#4d463c']], '#d2c0cf', '#e4d6dc'),
  hugo: solo(8.2, 23.7, [['#d1622f', '#2a2d34'], ['#2f7d4f', '#33353b'], ['#35363c', '#4a5b78']], '#4f5866', '#c9ced6'),
  minh: solo(5.6, 22, [['#40586a', '#2f2f34'], ['#8c3f3a', '#35383f'], ['#cfc8b8', '#3a4250']], '#6a7482', '#c2c8d0'),
  julie: solo(7, 22.9, [['#5a8f6a', '#3a3d46'], ['#d89a4a', '#2f3b4c'], ['#7a5a9a', '#33343a']], '#cbb0c4', '#eadbe4'),
  monique: solo(6.3, 22, [['#8a5a6a', '#4a4450'], ['#5f7a6c', '#3a3d45'], ['#b98a4e', '#4c4038']], '#c9b6c4', '#d8c6cf'),
  jules: solo(6.6, 23.6, [['#2f6f7a', '#2a2e36'], ['#c9632f', '#2f3a4a'], ['#6a6f78', '#22252b']], '#5a6472', '#cfd6dc'),
  claire: solo(6.2, 22.6, [['#e4dfd3', '#3c4450'], ['#7f9488', '#2e3036'], ['#31404f', '#8b8173']], '#c6cfd2', '#eceae4'),
  henri: solo(6.0, 21.8, [['#6b5b45', '#3b3a38'], ['#4a5a6d', '#4a4035'], ['#7c3f3a', '#35373c']], '#7a8594', '#b9ab93'),
  linh: solo(4.8, 21.6, [['#d9c7a2', '#4b4f58'], ['#a4566a', '#33363d'], ['#6f8a78', '#40434a']], '#c7b8d6', '#dcd3e6'),
  paul: solo(6.3, 22.9, [['#3f5870', '#4a4640'], ['#7d8c6a', '#33363c'], ['#8a3f3a', '#3b4452']], '#6b7787', '#c4ccd2'),
  elise: solo(8, 23.8, [['#1f2023', '#26282c'], ['#b5576b', '#2f3540'], ['#e3ddd0', '#3d4654']], '#d3a9b3', '#ecd5d8'),
  omar: solo(6.4, 23, [['#2f6b45', '#2b2e35'], ['#c9a14a', '#3a3d46'], ['#5b6f86', '#2e3138']], '#5f6f62', '#d6d0bf'),
  nora: solo(7.2, 23.4, [['#c4693f', '#2d3038'], ['#24434f', '#c9bfae'], ['#e6d5b0', '#4a3b34']], '#d9b48a', '#efdcc0'),
  victor: solo(7, 22.2, [['#4c5c6c', '#5a544a'], ['#8b7a5c', '#3a3d42'], ['#6c7f8c', '#44474c']], '#7f8c99', '#c0c6ca'),
  helene: solo(6.2, 22.8, [['#7a4a63', '#33363d'], ['#e6dccb', '#3d4a58'], ['#5d7a6c', '#2f3238']], '#cdb6c6', '#e6d8dd'),
  marc: solo(6.1, 23, [['#6b4f38', '#3a3c40'], ['#4a5f73', '#4c4438'], ['#8c7a5a', '#2f3237']], '#7f8894', '#c9bda9'),
  ines: solo(6.0, 22.7, [['#d08a5a', '#2f4a4a'], ['#e9e2d2', '#5a6b52'], ['#3f6f63', '#34363c']], '#e3c7a8', '#f0e0c8'),
  theo: solo(6.6, 23.7, [['#3c4a6b', '#26282d'], ['#b9402f', '#3a3f48'], ['#d9d4c6', '#33475c']], '#56617a', '#cdd3dc'),
  adam: solo(5.7, 22.4, [['#2f5f73', '#2b2e35'], ['#c25a3c', '#39414d'], ['#8b939c', '#23262b']], '#4f5f72', '#d3d8da'),
  sofia: solo(6.1, 22.8, [['#d8743f', '#2f3b4c'], ['#e2b84a', '#3a3a44'], ['#3f7f78', '#d8d0c2']], '#e0c3a4', '#f0dcc2'),
};

export const PEOPLE: Person[] = [
  { id: 'monique', life: LIVES.monique, name: 'Monique', home: 'martin', look: L('Female_Adult_09', 0.98), pitch: 210, mood: 'bougon', friends: ['henri', 'adam'], bio: 'Retraitée, adore son nain de jardin. Son petit-fils Adam vit chez elle.',
    day: [{ from: 0, place: 'maison' }, { from: 7.6, place: 'jardin' }, { from: 9.5, place: 'balade' }, { from: 11, place: 'banc0' }, { from: 12.2, place: 'maison' }, { from: 15, place: 'parler' }, { from: 17.5, place: 'jardin' }, { from: 19.5, place: 'maison' }] },
  { id: 'karim', name: 'Karim', home: 'diallo', look: L('Male_Adult_12', 1.02), pitch: 120, mood: 'chaleureux', friends: ['jules', 'claire', 'lena'], life: KARIM, bio: 'Mécanicien, toujours partant pour discuter.',
    day: [{ from: 0, place: 'maison' }, { from: 9.6, place: 'travail' }, { from: 12, place: 'banc2' }, { from: 13.5, place: 'travail' }, { from: 16.2, place: 'parler' }, { from: 17.3, place: 'maison' }] },
  { id: 'lena', name: 'Léna', jumeau: true, home: 'diallo', look: { ...L('Female_Perso', 1), tenue: { haut: 'f_hoodie_rose', bas: 'f_jean', pieds: 'f_baskets', veste: null } }, pitch: 235, mood: 'energique', friends: ['karim'], life: LENA, bio: '20 ans, colocataire de Karim. Se couche tard, sort l’après-midi.',
    day: [{ from: 0, place: 'maison' }, { from: 13.8, place: 'balade' }, { from: 15.5, place: 'banc2' }, { from: 16.5, place: 'balade' }, { from: 19, place: 'maison' }] },
  { id: 'noah', name: 'Noah', jumeau: true, home: '', look: { ...L('Male_Perso', 1), tenue: { haut: 'h_sweat_gris', bas: 'h_jogging', pieds: 'h_baskets', veste: 'h_doudoune' } }, pitch: 128, mood: 'chaleureux', friends: ['karim', 'lena'], bio: '20 ans, nouveau en ville, traîne du côté du parc et de la place.',
    day: [{ from: 0, place: 'travail' }, { from: 8, place: 'balade' }, { from: 11.5, place: 'banc1' }, { from: 13, place: 'balade' }, { from: 17, place: 'banc6' }, { from: 18.5, place: 'balade' }, { from: 22.5, place: 'travail' }] },
  { id: 'jules', life: LIVES.jules, name: 'Jules', home: 'petit', look: L('Male_Adult_04', 1), pitch: 135, mood: 'energique', friends: ['karim', 'sofia'], bio: 'Étudiant en musique.',
    day: [{ from: 0, place: 'maison' }, { from: 7.8, place: 'balade' }, { from: 9.5, place: 'travail' }, { from: 14, place: 'banc3' }, { from: 16, place: 'balade' }, { from: 17, place: 'parler' }, { from: 19.5, place: 'banc1' }, { from: 22, place: 'maison' }] },
  { id: 'claire', life: LIVES.claire, name: 'Claire', home: 'roche', look: L('Female_Adult_14', 1), pitch: 225, mood: 'timide', friends: ['sofia', 'karim'], bio: 'Architecte, dessine au parc le midi.',
    day: [{ from: 0, place: 'maison' }, { from: 7.5, place: 'banc4' }, { from: 8.4, place: 'travail' }, { from: 12, place: 'banc1' }, { from: 13.2, place: 'travail' }, { from: 18, place: 'balade' }, { from: 19.7, place: 'maison' }] },
  { id: 'henri', life: LIVES.henri, name: 'Henri', home: 'moreau', look: L('Male_Adult_03', 0.99), pitch: 100, mood: 'bougon', friends: ['monique'], bio: 'Ancien prof de maths.',
    day: [{ from: 0, place: 'maison' }, { from: 7.3, place: 'balade' }, { from: 10, place: 'banc3' }, { from: 12.3, place: 'maison' }, { from: 15, place: 'parler' }, { from: 17.3, place: 'banc5' }, { from: 18.6, place: 'maison' }] },
  { id: 'sofia', life: LIVES.sofia, name: 'Sofia', home: 'lopez', look: L('Female_Adult_04', 1), pitch: 240, mood: 'energique', friends: ['jules', 'claire'], bio: 'Photographe, connaît tout le monde.',
    day: [{ from: 0, place: 'maison' }, { from: 7.4, place: 'balade' }, { from: 9, place: 'jardin' }, { from: 10.5, place: 'balade' }, { from: 12.5, place: 'maison' }, { from: 14.5, place: 'balade' }, { from: 17, place: 'parler' }, { from: 19, place: 'balade' }, { from: 21, place: 'maison' }] },
  { id: 'linh', life: LIVES.linh, work: 'boulangerie', name: 'Linh', home: 'nguyen', look: L('Female_Adult_05', 0.97), pitch: 230, mood: 'chaleureux', friends: ['nora', 'omar'], bio: 'Boulangère, debout avant tout le monde.',
    day: [{ from: 0, place: 'maison' }, { from: 6, place: 'travail' }, { from: 13.2, place: 'banc7' }, { from: 14, place: 'maison' }, { from: 15.4, place: 'travail' }, { from: 17, place: 'parler' }, { from: 17.8, place: 'travail' }, { from: 19.6, place: 'maison' }] },
  { id: 'paul', life: LIVES.paul, work: 'ecole', name: 'Paul', home: 'bernard', look: L('Male_Adult_14', 1.01), pitch: 115, mood: 'timide', friends: ['henri', 'claire'], bio: 'Prof de maths à l’École des Tilleuls.',
    day: [{ from: 0, place: 'maison' }, { from: 7.3, place: 'poste:cantine0' }, { from: 12.1, place: 'banc8' }, { from: 13.2, place: 'poste:cantine0' }, { from: 17, place: 'balade' }, { from: 18.2, place: 'maison' }] },
  { id: 'elise', life: LIVES.elise, work: 'restaurant', name: 'Élise', home: 'a0', look: L('Female_Adult_17', 1), pitch: 220, mood: 'energique', friends: ['nora'], bio: 'Tient le restaurant de la place.',
    day: [{ from: 0, place: 'maison' }, { from: 10, place: 'travail' }, { from: 15, place: 'banc6' }, { from: 16, place: 'balade' }, { from: 17.5, place: 'travail' }, { from: 23, place: 'maison' }] },
  { id: 'omar', life: LIVES.omar, work: 'superette', name: 'Omar', home: 'a1', look: L('Male_Adult_16', 1.01), pitch: 112, mood: 'chaleureux', friends: ['linh', 'victor'], bio: 'Tient la supérette, connaît tous les prix par cœur.',
    day: [{ from: 0, place: 'maison' }, { from: 8, place: 'travail' }, { from: 12.6, place: 'maison' }, { from: 14.2, place: 'travail' }, { from: 17.2, place: 'parler' }, { from: 18, place: 'travail' }, { from: 20, place: 'maison' }] },
  { id: 'nora', life: LIVES.nora, work: 'mode', name: 'Nora', home: 'b1', look: L('Female_Adult_01', 1), pitch: 232, mood: 'energique', friends: ['elise', 'linh'], bio: 'Couturière, a ouvert sa boutique sur la place.',
    day: [{ from: 0, place: 'maison' }, { from: 9.2, place: 'travail' }, { from: 12.5, place: 'banc9' }, { from: 13.6, place: 'travail' }, { from: 17.1, place: 'parler' }, { from: 18.6, place: 'balade' }, { from: 19.6, place: 'maison' }] },
  { id: 'victor', life: LIVES.victor, name: 'Victor', home: 'b0', look: L('Male_Adult_10', 1), pitch: 104, mood: 'bougon', friends: ['omar', 'monique'], bio: 'Retraité, passe ses journées sur la place.',
    day: [{ from: 0, place: 'maison' }, { from: 8.6, place: 'balade' }, { from: 10, place: 'banc6' }, { from: 12, place: 'maison' }, { from: 14.6, place: 'banc10' }, { from: 16.8, place: 'parler' }, { from: 18.5, place: 'maison' }] },
  { id: 'manon', life: LIVES.manon, name: 'Manon', home: 'petit', look: L('Female_Adult_13', 0.98), pitch: 226, mood: 'energique', friends: ['jules', 'sofia'], bio: 'Infirmière, partage la maison de Jules.',
    day: [{ from: 0, place: 'maison' }, { from: 9, place: 'balade' }, { from: 12, place: 'maison' }, { from: 16.5, place: 'balade' }, { from: 19, place: 'maison' }] },
  { id: 'thomas', life: LIVES.thomas, name: 'Thomas', home: 'roche', look: L('Male_Adult_06', 1.0), pitch: 118, mood: 'chaleureux', friends: ['claire', 'karim'], bio: 'Informaticien, vit avec Claire. Travaille de chez lui.',
    day: [{ from: 0, place: 'maison' }, { from: 11, place: 'balade' }, { from: 12.5, place: 'maison' }, { from: 17.5, place: 'balade' }, { from: 18.8, place: 'maison' }] },
  { id: 'colette', life: LIVES.colette, name: 'Colette', home: 'moreau', look: L('Female_Adult_09', 1.01), pitch: 200, mood: 'chaleureux', friends: ['henri', 'monique'], bio: 'La femme d’Henri. Fait les meilleurs gâteaux de la rue.',
    day: [{ from: 0, place: 'maison' }, { from: 10, place: 'balade' }, { from: 11.2, place: 'maison' }, { from: 15.5, place: 'banc4' }, { from: 16.8, place: 'maison' }] },
  { id: 'hugo', life: LIVES.hugo, name: 'Hugo', home: 'lopez', look: L('Male_Adult_08', 1.02), pitch: 122, mood: 'energique', friends: ['sofia', 'adam'], bio: 'Livreur à vélo, colocataire de Sofia.',
    day: [{ from: 0, place: 'maison' }, { from: 11.3, place: 'balade' }, { from: 14, place: 'maison' }, { from: 18, place: 'balade' }, { from: 21, place: 'maison' }] },
  { id: 'minh', life: LIVES.minh, name: 'Minh', home: 'nguyen', look: L('Male_Adult_18', 0.99), pitch: 112, mood: 'timide', friends: ['linh', 'paul'], bio: 'Comptable, le mari de Linh.',
    day: [{ from: 0, place: 'maison' }, { from: 8.5, place: 'balade' }, { from: 9.3, place: 'maison' }, { from: 17, place: 'balade' }, { from: 18.5, place: 'maison' }] },
  { id: 'julie', life: LIVES.julie, name: 'Julie', home: 'bernard', look: L('Female_Adult_01', 0.99), pitch: 222, mood: 'energique', friends: ['paul', 'claire'], bio: 'Vétérinaire, vit avec Paul.',
    day: [{ from: 0, place: 'maison' }, { from: 8, place: 'balade' }, { from: 9, place: 'banc8' }, { from: 10, place: 'maison' }, { from: 17.2, place: 'balade' }, { from: 18.4, place: 'maison' }] },
  { id: 'alex', name: 'Alex', passant: true, home: '', look: { avatar: 'Male_Adult_03', top: '#3a5f8a', bottom: '#2b2e35', height: 0.97 }, pitch: 125, mood: 'chaleureux', friends: [], bio: 'Habite le village voisin, vient se promener en ville.', day: [{ from: 0, place: 'travail' }, { from: 8, place: 'balade' }, { from: 19, place: 'travail' }] },
  { id: 'ines2', name: 'Sarah', passant: true, home: '', look: { avatar: 'Female_Adult_14', top: '#b8485a', bottom: '#33363d', height: 0.97 }, pitch: 231, mood: 'chaleureux', friends: [], bio: 'Habite le village voisin, vient se promener en ville.', day: [{ from: 0, place: 'travail' }, { from: 9, place: 'balade' }, { from: 20, place: 'travail' }] },
  { id: 'bruno', name: 'Bruno', passant: true, home: '', look: { avatar: 'Male_Adult_16', top: '#566b3f', bottom: '#4a4640', height: 0.98 }, pitch: 100, mood: 'chaleureux', friends: [], bio: 'Habite le village voisin, vient se promener en ville.', day: [{ from: 0, place: 'travail' }, { from: 7, place: 'balade' }, { from: 18, place: 'travail' }] },
  { id: 'nadia', name: 'Nadia', passant: true, home: '', look: { avatar: 'Female_Adult_04', top: '#2f7a7a', bottom: '#2c2f36', height: 0.98 }, pitch: 224, mood: 'chaleureux', friends: [], bio: 'Habite le village voisin, vient se promener en ville.', day: [{ from: 0, place: 'travail' }, { from: 10, place: 'balade' }, { from: 21, place: 'travail' }] },
  { id: 'yanis', name: 'Yanis', passant: true, home: '', look: { avatar: 'Male_Adult_04', top: '#2b2d33', bottom: '#3d5a80', height: 0.97 }, pitch: 138, mood: 'chaleureux', friends: [], bio: 'Habite le village voisin, vient se promener en ville.', day: [{ from: 0, place: 'travail' }, { from: 11, place: 'balade' }, { from: 22, place: 'travail' }] },
  { id: 'emma', name: 'Emma', passant: true, home: '', look: { avatar: 'Female_Adult_11', top: '#d9a23c', bottom: '#35383f', height: 1.0 }, pitch: 234, mood: 'chaleureux', friends: [], bio: 'Habite le village voisin, vient se promener en ville.', day: [{ from: 0, place: 'travail' }, { from: 7.5, place: 'balade' }, { from: 17, place: 'travail' }] },
  { id: 'rachid', name: 'Rachid', passant: true, home: '', look: { avatar: 'Male_Adult_12', top: '#8a3f3a', bottom: '#2f3237', height: 0.98 }, pitch: 108, mood: 'chaleureux', friends: [], bio: 'Habite le village voisin, vient se promener en ville.', day: [{ from: 0, place: 'travail' }, { from: 9, place: 'balade' }, { from: 19, place: 'travail' }] },
  { id: 'lucie', name: 'Lucie', passant: true, home: '', look: { avatar: 'Female_Adult_15', top: '#6a5a9a', bottom: '#3a3d46', height: 0.96 }, pitch: 228, mood: 'chaleureux', friends: [], bio: 'Habite le village voisin, vient se promener en ville.', day: [{ from: 0, place: 'travail' }, { from: 8.5, place: 'balade' }, { from: 20, place: 'travail' }] },
  // L'école
  { id: 'helene', life: LIVES.helene, work: 'ecole', name: 'Hélène', home: 'a2', look: L('Female_Adult_15', 1), pitch: 218, mood: 'chaleureux', friends: ['paul', 'ines'], bio: 'Prof de français et d’anglais, tient la bibliothèque.',
    day: [{ from: 0, place: 'maison' }, { from: 7.4, place: 'poste:biblio' }, { from: 12.2, place: 'maison' }, { from: 13, place: 'poste:biblio' }, { from: 17, place: 'balade' }, { from: 18.6, place: 'maison' }] },
  { id: 'marc', life: LIVES.marc, work: 'ecole', name: 'Marc', home: 'a3', look: L('Male_Adult_13', 1.01), pitch: 98, mood: 'bougon', friends: ['paul', 'henri'], bio: 'Prof d’histoire et de SES. Incollable sur les dates.',
    day: [{ from: 0, place: 'maison' }, { from: 7.5, place: 'poste:cantine1' }, { from: 16.6, place: 'banc7' }, { from: 18, place: 'maison' }] },
  { id: 'ines', life: LIVES.ines, work: 'ecole', name: 'Inès', home: 'b2', look: L('Female_Adult_11', 0.99), pitch: 236, mood: 'energique', friends: ['helene', 'sofia'], bio: 'Prof de SVT, élève des phasmes en classe.',
    day: [{ from: 0, place: 'maison' }, { from: 7.5, place: 'poste:sciences' }, { from: 12.1, place: 'maison' }, { from: 13.1, place: 'poste:sciences' }, { from: 16.8, place: 'balade' }, { from: 18.8, place: 'maison' }] },
  { id: 'adam', life: LIVES.adam, name: 'Adam', home: 'martin', look: L('Male_Adult_17', 0.99), pitch: 140, mood: 'energique', friends: ['chloe', 'monique'], bio: '19 ans, vit chez sa grand-mère Monique. A raté sa seconde et la refait au cours pour adultes.',
    day: [{ from: 0, place: 'maison' }, { from: 9.4, place: 'balade' }, { from: 12.4, place: 'maison' }, { from: 15.2, place: 'parler' }, { from: 18.2, place: 'maison' }] },
  { id: 'chloe', name: 'Chloé', home: '', look: L('Female_Adult_08', 0.98), pitch: 238, mood: 'timide', friends: ['adam'], bio: '19 ans, vient en car du village voisin. Refait sa seconde au cours pour adultes.',
    day: [{ from: 0, place: 'travail' }, { from: 15.2, place: 'parler' }, { from: 18, place: 'travail' }] },
  // Le reste de la classe : en ville seulement pendant les heures de cours
  { id: 'fig1', name: 'Lou', home: '', look: L('Female_Adult_03', 0.98), pitch: 229, mood: 'chaleureux', friends: [], bio: '19 ans, refait sa seconde au cours pour adultes.', day: [{ from: 0, place: 'travail' }] },
  { id: 'fig2', name: 'Rayan', home: '', look: L('Male_Adult_06', 1), pitch: 128, mood: 'energique', friends: [], bio: '19 ans, refait sa seconde au cours pour adultes.', day: [{ from: 0, place: 'travail' }] },
  { id: 'fig3', name: 'Maya', home: '', look: L('Female_Adult_13', 0.99), pitch: 233, mood: 'timide', friends: [], bio: '19 ans, refait sa seconde au cours pour adultes.', day: [{ from: 0, place: 'travail' }] },
  { id: 'fig4', name: 'Enzo', home: '', look: L('Male_Adult_18', 1), pitch: 122, mood: 'timide', friends: [], bio: '19 ans, refait sa seconde au cours pour adultes.', day: [{ from: 0, place: 'travail' }] },
  { id: 'fig5', name: 'Tom', home: '', look: L('Male_Adult_09', 1), pitch: 131, mood: 'bougon', friends: [], bio: '19 ans, refait sa seconde au cours pour adultes.', day: [{ from: 0, place: 'travail' }] },
  // Les commerces
  { id: 'theo', life: LIVES.theo, work: 'superette', name: 'Théo', home: 'b3', look: L('Male_Adult_08', 1), pitch: 126, mood: 'chaleureux', friends: ['omar', 'nora'], bio: 'Vendeur à la supérette, remplit les rayons et tient la caisse quand Omar est en pause.',
    day: [{ from: 0, place: 'maison' }, { from: 7.4, place: 'poste:rayon' }, { from: 12.5, place: 'travail' }, { from: 14.4, place: 'maison' }, { from: 15.6, place: 'poste:rayon' }, { from: 17.2, place: 'travail' }, { from: 18.1, place: 'poste:rayon' }, { from: 19.9, place: 'travail' }, { from: 21, place: 'maison' }] },
];
