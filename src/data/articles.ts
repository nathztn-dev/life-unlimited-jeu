// Ce qui se vend dans les commerces de la place : prix, et ce que ça apporte quand on le mange ou le boit.
export type Article = { /** « le paquet de pâtes » */ le: string; prix: number; food?: number; drink?: boolean; mass?: number };
const A = (le: string, prix: number, food?: number, drink?: boolean, mass = 0.4): Article => ({ le, prix, food, drink, mass });

export const ARTICLES: Record<string, Article> = {
  // Supérette
  'Pâtes': A('le paquet de pâtes', 1.4), 'Riz long': A('le paquet de riz', 1.9), 'Café': A('le café', 3.9), 'Thé vert': A('le thé vert', 2.6), 'Céréales': A('les céréales', 3.2, 18), 'Biscuits': A('les biscuits', 1.8, 16), 'Chocolat': A('la tablette de chocolat', 2.1, 18, false, 0.2),
  'Sucre': A('le sucre', 1.6), 'Farine': A('la farine', 1.2, undefined, false, 1), 'Sel fin': A('le sel', 0.8), 'Tomates': A('les tomates', 1.1, 10), 'Petits pois': A('les petits pois', 1.2, 10), 'Maïs doux': A('le maïs', 1.3, 12), 'Haricots': A('les haricots', 1.2, 10), 'Thon': A('la boîte de thon', 2.2, 18), 'Sardines': A('les sardines', 1.9, 16), 'Soupe': A('la soupe', 2.4, 20),
  'Confiture': A('la confiture', 2.7, 8), 'Miel': A('le miel', 4.9, 8), 'Lait': A('le lait', 1.2, 8, true, 1), 'Jus d’orange': A('le jus d’orange', 2.3, 8, true, 1), 'Jus de pomme': A('le jus de pomme', 2.1, 8, true, 1), 'Limonade': A('la limonade', 1.7, 6, true, 1), 'Eau': A('la bouteille d’eau', 0.6, 3, true, 1), 'Yaourt': A('le yaourt', 0.9, 10, false, 0.15), 'Beurre': A('le beurre', 2.4, 4, false, 0.25), 'Fromage': A('le fromage', 3.6, 16, false, 0.25), 'Compote': A('la compote', 1.5, 10, false, 0.2),
  'Lessive': A('la lessive', 6.9, undefined, false, 1.5), 'Savon': A('le savon', 1.9), 'Mouchoirs': A('les mouchoirs', 1.4, undefined, false, 0.1), 'Croquettes': A('les croquettes', 4.5, undefined, false, 1), 'Moutarde': A('la moutarde', 1.8), 'Huile': A('l’huile', 4.2, undefined, false, 1), 'Vinaigre': A('le vinaigre', 1.5, undefined, false, 1), 'Glace': A('la glace', 3.9, 18),
  'Pomme': A('la pomme', 0.4, 12, false, 0.18), 'Citron': A('le citron', 0.5, 4, false, 0.12), 'Avocat': A('l’avocat', 1.2, 14, false, 0.2), 'Bananes': A('les bananes', 1.6, 18, false, 0.6),
  // Boulangerie
  'Baguette': A('la baguette', 1.1, 22, false, 0.25), 'Pain de campagne': A('le pain de campagne', 3.2, 30, false, 0.6), 'Croissant': A('le croissant', 1.2, 16, false, 0.08), 'Tartelette': A('la tartelette', 3.5, 20, false, 0.12), 'Gâteau': A('le gâteau aux carottes', 14, 45, false, 0.8),
};
/** Billet d'avion aller-retour pour l'île : 3 à 4 jours de travail. Une journée avec les trois métiers rapporte 101 € au mieux (pains 48, caisse 25, colis 28), plutôt 75 € en vrai. */
export const BILLET = 290;
export const eur = (n: number) => (Math.abs(n - Math.round(n)) < 0.005 ? String(Math.round(n)) : n.toFixed(2).replace('.', ',')) + ' €';

/** Carte du restaurant. plats : ce qu'on apporte, dans l'ordre. */
export type Plat = 'soupe' | 'poulet' | 'tarte' | 'jus';
export const PLATS: Record<Plat, { le: string; food: number; drink?: boolean }> = { soupe: { le: 'la soupe de légumes', food: 20 }, poulet: { le: 'le poulet rôti', food: 42 }, tarte: { le: 'la tarte aux pommes', food: 20 }, jus: { le: 'le jus de pomme', food: 6, drink: true } };
export const CARTE: { nom: string; detail?: string; prix: number; plats: Plat[] }[] = [
  { nom: 'Menu du jour', detail: 'soupe, poulet rôti et tarte', prix: 14, plats: ['soupe', 'poulet', 'tarte'] }, { nom: 'Soupe de légumes', detail: 'carottes, poireaux, pain grillé', prix: 5, plats: ['soupe'] }, { nom: 'Poulet rôti', detail: 'pommes de terre dorées', prix: 9, plats: ['poulet'] }, { nom: 'Tarte aux pommes', detail: 'faite ce matin', prix: 4, plats: ['tarte'] }, { nom: 'Jus de pomme', prix: 2.5, plats: ['jus'] },
];
