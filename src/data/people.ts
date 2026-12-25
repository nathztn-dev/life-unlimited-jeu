// Les habitants du quartier. Pour en ajouter un : copie un bloc et change ses informations !
import type { Look } from '../entities/character';

/** place : 'maison' | 'travail' (voir « work ») | 'balade' | 'bancN' | 'jardin' | 'parler' (retrouve un ami au parc) */
export type Slot = { from: number; place: string };
export type Person = { id: string; name: string; home: string; look: Look; pitch: number; mood: 'chaleureux' | 'timide' | 'bougon' | 'energique'; friends: string[]; bio: string; day: Slot[]; life: HomeLife; /** Lieu de travail (voir works dans town.ts). Vide = hors de la ville. */ work?: string };
const L = (avatar: string, height = 1): Look => ({ avatar, top: null, bottom: null, height });

/** Ce que l'on fait chez soi, heure par heure. */
export type Task = 'dormir' | 'douche' | 'petit-dej' | 'libre' | 'cuisine' | 'repas' | 'tele';
export type HomeLife = { plan: { from: number; do: Task }[]; /** Tenues de jour (haut, bas) : une différente chaque matin. */ days: [string, string][]; night: string; robe: string };
const KARIM: HomeLife = { plan: [{ from: 0, do: 'dormir' }, { from: 7, do: 'douche' }, { from: 7.6, do: 'petit-dej' }, { from: 8.6, do: 'libre' }, { from: 19, do: 'cuisine' }, { from: 20, do: 'repas' }, { from: 20.9, do: 'douche' }, { from: 21.6, do: 'tele' }, { from: 23, do: 'dormir' }], days: [['#35506b', '#5d7590'], ['#7a2f2a', '#2c3138'], ['#d8d2c2', '#3b4552'], ['#3f5a48', '#6a5a45']], night: '#4a5a78', robe: '#e2ddd0' };
const LENA: HomeLife = { plan: [{ from: 0, do: 'libre' }, { from: 9, do: 'dormir' }, { from: 12, do: 'cuisine' }, { from: 12.7, do: 'repas' }, { from: 13.5, do: 'libre' }], days: [['#1b1c1f', '#1b1c1f'], ['#8a3f52', '#1f2126'], ['#dcd6ca', '#3a4a5e'], ['#4d6b5c', '#26282c']], night: '#a88a9c', robe: '#d9b9bf' };

/** Journée type de quelqu'un qui vit seul (ce qu'il fait quand il est chez lui). */
const solo = (wake: number, bed: number, days: [string, string][], night: string, robe: string): HomeLife => ({ plan: [{ from: 0, do: 'dormir' }, { from: wake, do: 'douche' }, { from: wake + 0.5, do: 'petit-dej' }, { from: wake + 1.2, do: 'libre' }, { from: 12.4, do: 'cuisine' }, { from: 13, do: 'repas' }, { from: 13.7, do: 'libre' }, { from: 19.3, do: 'cuisine' }, { from: 20, do: 'repas' }, { from: 20.8, do: 'tele' }, { from: bed, do: 'dormir' }], days, night, robe });
const LIVES: Record<string, HomeLife> = {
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
  sofia: solo(6.1, 22.8, [['#d8743f', '#2f3b4c'], ['#e2b84a', '#3a3a44'], ['#3f7f78', '#d8d0c2']], '#e0c3a4', '#f0dcc2'),
};

export const PEOPLE: Person[] = [
  { id: 'monique', life: LIVES.monique, name: 'Monique', home: 'martin', look: L('Female_Adult_09', 0.98), pitch: 210, mood: 'bougon', friends: ['henri'], bio: 'Retraitée, adore son nain de jardin.',
    day: [{ from: 0, place: 'maison' }, { from: 7.6, place: 'jardin' }, { from: 9.5, place: 'balade' }, { from: 11, place: 'banc0' }, { from: 12.2, place: 'maison' }, { from: 15, place: 'parler' }, { from: 17.5, place: 'jardin' }, { from: 19.5, place: 'maison' }] },
  { id: 'karim', name: 'Karim', home: 'diallo', look: L('Male_Adult_12', 1.02), pitch: 120, mood: 'chaleureux', friends: ['jules', 'claire', 'lena'], life: KARIM, bio: 'Mécanicien, toujours partant pour discuter.',
    day: [{ from: 0, place: 'maison' }, { from: 9.6, place: 'travail' }, { from: 12, place: 'banc2' }, { from: 13.5, place: 'travail' }, { from: 16.2, place: 'parler' }, { from: 17.3, place: 'maison' }] },
  { id: 'lena', name: 'Léna', home: 'diallo', look: L('Female_Perso', 1), pitch: 235, mood: 'energique', friends: ['karim'], life: LENA, bio: 'Colocataire de Karim, vit la nuit et ne sort jamais.',
    day: [{ from: 0, place: 'maison' }] },
  { id: 'jules', life: LIVES.jules, name: 'Jules', home: 'petit', look: L('Male_Adult_04', 1), pitch: 135, mood: 'energique', friends: ['karim', 'sofia'], bio: 'Étudiant en musique.',
    day: [{ from: 0, place: 'maison' }, { from: 7.8, place: 'balade' }, { from: 9.5, place: 'travail' }, { from: 14, place: 'banc3' }, { from: 16, place: 'balade' }, { from: 17, place: 'parler' }, { from: 19.5, place: 'banc1' }, { from: 22, place: 'maison' }] },
  { id: 'claire', life: LIVES.claire, name: 'Claire', home: 'roche', look: L('Female_Adult_14', 1), pitch: 225, mood: 'timide', friends: ['sofia', 'karim'], bio: 'Architecte, dessine au parc le midi.',
    day: [{ from: 0, place: 'maison' }, { from: 7.5, place: 'banc4' }, { from: 8.4, place: 'travail' }, { from: 12, place: 'banc1' }, { from: 13.2, place: 'travail' }, { from: 18, place: 'balade' }, { from: 19.7, place: 'maison' }] },
  { id: 'henri', life: LIVES.henri, name: 'Henri', home: 'moreau', look: L('Male_Adult_03', 0.99), pitch: 100, mood: 'bougon', friends: ['monique'], bio: 'Ancien prof de maths.',
    day: [{ from: 0, place: 'maison' }, { from: 7.3, place: 'balade' }, { from: 10, place: 'banc3' }, { from: 12.3, place: 'maison' }, { from: 15, place: 'parler' }, { from: 17.3, place: 'banc5' }, { from: 18.6, place: 'maison' }] },
  { id: 'sofia', life: LIVES.sofia, name: 'Sofia', home: 'lopez', look: L('Female_Adult_04', 1), pitch: 240, mood: 'energique', friends: ['jules', 'claire'], bio: 'Photographe, connaît tout le monde.',
    day: [{ from: 0, place: 'maison' }, { from: 7.4, place: 'balade' }, { from: 9, place: 'jardin' }, { from: 10.5, place: 'balade' }, { from: 12.5, place: 'maison' }, { from: 14.5, place: 'balade' }, { from: 17, place: 'parler' }, { from: 19, place: 'balade' }, { from: 21, place: 'maison' }] },
  { id: 'linh', life: LIVES.linh, work: 'boulangerie', name: 'Linh', home: 'nguyen', look: L('Female_Adult_05', 0.97), pitch: 230, mood: 'chaleureux', friends: ['nora', 'omar'], bio: 'Boulangère, debout avant tout le monde.',
    day: [{ from: 0, place: 'maison' }, { from: 6, place: 'travail' }, { from: 13.2, place: 'banc7' }, { from: 14, place: 'maison' }, { from: 17, place: 'parler' }, { from: 18.4, place: 'balade' }, { from: 19.3, place: 'maison' }] },
  { id: 'paul', life: LIVES.paul, work: 'ecole', name: 'Paul', home: 'bernard', look: L('Male_Adult_14', 1.01), pitch: 115, mood: 'timide', friends: ['henri', 'claire'], bio: 'Prof de maths à l’École des Tilleuls.',
    day: [{ from: 0, place: 'maison' }, { from: 7.6, place: 'travail' }, { from: 12.1, place: 'banc8' }, { from: 13.2, place: 'travail' }, { from: 17, place: 'balade' }, { from: 18.2, place: 'maison' }] },
  { id: 'elise', life: LIVES.elise, work: 'restaurant', name: 'Élise', home: 'a0', look: L('Female_Adult_17', 1), pitch: 220, mood: 'energique', friends: ['nora'], bio: 'Tient le restaurant de la place.',
    day: [{ from: 0, place: 'maison' }, { from: 10, place: 'travail' }, { from: 15, place: 'banc6' }, { from: 16, place: 'balade' }, { from: 17.5, place: 'travail' }, { from: 23, place: 'maison' }] },
  { id: 'omar', life: LIVES.omar, work: 'superette', name: 'Omar', home: 'a1', look: L('Male_Adult_16', 1.01), pitch: 112, mood: 'chaleureux', friends: ['linh', 'victor'], bio: 'Tient la supérette, connaît tous les prix par cœur.',
    day: [{ from: 0, place: 'maison' }, { from: 8, place: 'travail' }, { from: 12.6, place: 'maison' }, { from: 14.2, place: 'travail' }, { from: 17.2, place: 'parler' }, { from: 18, place: 'travail' }, { from: 20, place: 'maison' }] },
  { id: 'nora', life: LIVES.nora, work: 'mode', name: 'Nora', home: 'b1', look: L('Female_Adult_01', 1), pitch: 232, mood: 'energique', friends: ['elise', 'linh'], bio: 'Couturière, a ouvert sa boutique sur la place.',
    day: [{ from: 0, place: 'maison' }, { from: 9.2, place: 'travail' }, { from: 12.5, place: 'banc9' }, { from: 13.6, place: 'travail' }, { from: 17.1, place: 'parler' }, { from: 18.6, place: 'balade' }, { from: 19.6, place: 'maison' }] },
  { id: 'victor', life: LIVES.victor, name: 'Victor', home: 'b0', look: L('Male_Adult_10', 1), pitch: 104, mood: 'bougon', friends: ['omar', 'monique'], bio: 'Retraité, passe ses journées sur la place.',
    day: [{ from: 0, place: 'maison' }, { from: 8.6, place: 'balade' }, { from: 10, place: 'banc6' }, { from: 12, place: 'maison' }, { from: 14.6, place: 'banc10' }, { from: 16.8, place: 'parler' }, { from: 18.5, place: 'maison' }] },
];

type Ctx = { hour: number; relation: number; talks: number; bumped: number; stole: boolean; mood: Person['mood']; name: string; place: string; you: string };
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export function reply(c: Ctx): string {
  if (c.stole) return pick(["J'ai vu ce que tu as pris. Ça ne se fait pas.", 'Rends-moi ce que tu as pris, et on en reparle.', "Je n'ai rien à te dire tant que ce n'est pas remis à sa place."]);
  if (c.relation < -25) return pick(['Laisse-moi tranquille.', 'Encore toi ? Je passe mon chemin.', 'Non merci.']);
  if (c.bumped > 1) return pick(['Tu pourrais regarder où tu vas !', "C'est toi qui bouscules les gens ?"]);
  if (c.talks === 0) return { chaleureux: `Salut ! Moi c'est ${c.name}. Bienvenue dans le quartier !`, timide: `Oh… bonjour. Je m'appelle ${c.name}.`, bougon: `Hmm. ${c.name}. Tu viens d'emménager, c'est ça ?`, energique: `Hé, un nouveau visage ! Moi c'est ${c.name} !` }[c.mood];
  if (c.hour > 21.5 || c.hour < 6) return pick(['Il est tard, tu devrais dormir !', 'Belle nuit, non ?', 'Je rentre bientôt, bonne nuit.']);
  if (c.relation > 45 && Math.random() < 0.5) return pick(['Ça me fait toujours plaisir de te voir !', "Toi, t'es quelqu'un de bien.", 'Passe quand tu veux !']);
  if (c.place === 'maison') return pick(['Fais comme chez toi.', 'Tu veux boire quelque chose ? Sers-toi.', 'C’est petit, mais on y est bien.', 'Assieds-toi, si tu veux.', 'Fais attention au bazar !', c.relation > 30 ? 'Tu peux passer quand tu veux, tu sais.' : 'Alors, le quartier te plaît ?']);
  if (c.place === 'parler') return pick(['On discutait justement du quartier.', 'Tu te joins à nous ?', 'Attends, je finis mon histoire !']);
  if (c.place.startsWith('banc')) return pick(["On est bien ici, à l'ombre.", 'Assieds-toi, il y a de la place.', 'Je regarde les gens passer.']);
  const job = { 'travail-superette': ['Les pommes viennent d’arriver, regarde-moi ça.', 'Rayon boissons au fond à droite !', 'Tu cherches quelque chose ?'], 'travail-boulangerie': ['Ça sent bon, hein ? La fournée sort du four.', 'Les croissants partent vite, le matin.', 'La tarte aux fraises, c’est ma recette.'], 'travail-mode': ['Regarde, touche, c’est du lin.', 'Les cabines sont au fond.', 'Je couds presque tout moi-même.'], 'travail-restaurant': ['Installe-toi où tu veux.', 'Aujourd’hui, c’est poulet rôti.', 'Le soir, c’est plein à craquer !'], 'travail-ecole': ['Entre, on parle des fonctions affines.', 'Assieds-toi, il reste des places.', 'Tu as fait les exercices 12 et 14 ?'] }[c.place];
  if (job && Math.random() < 0.75) return pick(job);
  const time = c.hour < 11 ? ['Bien dormi ?', 'Bonjour ! Belle matinée.', "J'ai pas encore pris mon café…"] : c.hour < 14 ? ['Tu as mangé ?', 'Bientôt la sieste !', 'Il fait bon, non ?'] : c.hour < 19 ? ['Quelle journée !', 'Tu fais quoi de beau ?', 'Le quartier est calme, j’aime bien.'] : ['Bonsoir !', 'La lumière est belle à cette heure-ci.', 'Je profite de la soirée.'];
  const own = { chaleureux: ['Si tu as besoin d’un coup de main, je suis là.', 'On devrait organiser un barbecue !'], timide: ['Je… je dois y aller.', 'J’aime bien quand c’est calme.'], bougon: ['Touche pas à mes affaires et on s’entendra.', 'De mon temps, la rue était plus propre.'], energique: ['Faut que je te raconte un truc, un jour !', 'Je file, j’ai mille choses à faire !'] }[c.mood];
  return pick([...time, ...own]);
}
