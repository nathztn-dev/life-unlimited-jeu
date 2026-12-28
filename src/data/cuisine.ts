// La carte du chef au Tilleul : ce qu'il y a dans chaque plat et comment on le prépare. Temps en secondes réelles.
export type Ou = 'poele' | 'casserole';
export type Cuisson = { ou: Ou; /** Temps d'une face, au bon feu. */ t: number; faces: 1 | 2; /** Il faut un feu vif. */ vif?: boolean; /** Marge autour de la cuisson parfaite. */ marge?: number; retourne?: string };
export type Ingredient = { nom: string; icone: string; /** Nombre de coups de couteau. */ coupe?: number; /** Œufs à casser, puis à battre. */ oeufs?: number; bat?: boolean; feu?: Cuisson };
export const ING = {
  salade: { nom: 'Salade', icone: '🥬' }, huile: { nom: 'Huile d’olive', icone: '🫒' }, fromage: { nom: 'Cheddar', icone: '🧀' }, rape: { nom: 'Parmesan', icone: '🧀' }, chocolat: { nom: 'Chocolat fondu', icone: '🍫' },
  tomate: { nom: 'Tomate', icone: '🍅', coupe: 4 }, mozza: { nom: 'Mozzarella', icone: '⚪', coupe: 4 }, citron: { nom: 'Citron', icone: '🍋', coupe: 3 },
  patate: { nom: 'Pommes de terre', icone: '🥔', coupe: 5, feu: { ou: 'poele', t: 17, faces: 1, marge: 0.28 } }, carotte: { nom: 'Carotte', icone: '🥕', coupe: 6, feu: { ou: 'casserole', t: 15, faces: 1, marge: 0.35 } }, poireau: { nom: 'Poireau', icone: '🌿', coupe: 6, feu: { ou: 'casserole', t: 15, faces: 1, marge: 0.35 } },
  oeufs: { nom: 'Œufs', icone: '🥚', oeufs: 3, bat: true, feu: { ou: 'poele', t: 13, faces: 1, marge: 0.2 } }, oeuf: { nom: 'Œuf', icone: '🥚', oeufs: 1 },
  steak: { nom: 'Steak', icone: '🥩', feu: { ou: 'poele', t: 9, faces: 2, vif: true, marge: 0.17 } }, hache: { nom: 'Steak haché', icone: '🍖', feu: { ou: 'poele', t: 8, faces: 2, vif: true, marge: 0.22 } }, pain: { nom: 'Pain rond', icone: '🍞', feu: { ou: 'poele', t: 7, faces: 1, marge: 0.22 } },
  saumon: { nom: 'Pavé de saumon', icone: '🐟', feu: { ou: 'poele', t: 10, faces: 2, marge: 0.17 } }, haricots: { nom: 'Haricots verts', icone: '🫛', feu: { ou: 'casserole', t: 14, faces: 1, marge: 0.22 } },
  pate: { nom: 'Pâte à crêpe', icone: '🥣', feu: { ou: 'poele', t: 6, faces: 2, marge: 0.2, retourne: 'Faire sauter' } }, spaghetti: { nom: 'Spaghetti', icone: '🍝', feu: { ou: 'casserole', t: 18, faces: 1, marge: 0.13 } }, lardons: { nom: 'Lardons', icone: '🥓', feu: { ou: 'poele', t: 10, faces: 1, vif: true, marge: 0.24 } },
} satisfies Record<string, Ingredient>;
export type Ing = keyof typeof ING;
export const ing = (i: Ing): Ingredient => ING[i];

export type Recette = { id: string; nom: string; icone: string; niv: number; /** Ce que la table attend, en secondes. */ patience: number; ing: Ing[]; astuce: string; /** Dans un bol creux. */ bol?: boolean; /** Tout s'empile. */ pile?: boolean };
export const RECETTES: Recette[] = [
  { id: 'caprese', nom: 'Tomates mozzarella', icone: '🍅', niv: 0, patience: 75, ing: ['tomate', 'mozza', 'huile'], astuce: 'Des tranches de la même épaisseur : c’est joli, et ça se mange mieux.' },
  { id: 'omelette', nom: 'Omelette salade', icone: '🍳', niv: 0, patience: 85, ing: ['oeufs', 'salade'], astuce: 'Feu doux : une omelette ne doit pas brunir.' },
  { id: 'steak', nom: 'Steak, pommes sautées', icone: '🥩', niv: 0, patience: 105, ing: ['steak', 'patate'], astuce: 'Lance les pommes de terre d’abord : elles sont plus longues que la viande.' },
  { id: 'crepe', nom: 'Crêpe au chocolat', icone: '🥞', niv: 1, patience: 60, ing: ['pate', 'chocolat'], astuce: 'Fais-la sauter dès que les bords dorent.' },
  { id: 'soupe', nom: 'Soupe de légumes', icone: '🥣', niv: 1, patience: 110, bol: true, ing: ['carotte', 'poireau'], astuce: 'Des morceaux de même taille cuisent en même temps.' },
  { id: 'burger', nom: 'Burger maison', icone: '🍔', niv: 1, patience: 110, pile: true, ing: ['pain', 'hache', 'fromage', 'tomate', 'salade'], astuce: 'Le fromage fond tout seul si le steak sort de la poêle.' },
  { id: 'saumon', nom: 'Saumon, haricots, citron', icone: '🐟', niv: 2, patience: 110, ing: ['saumon', 'haricots', 'citron'], astuce: 'Le saumon n’aime pas le feu vif : il sèche.' },
  { id: 'carbonara', nom: 'Spaghetti carbonara', icone: '🍝', niv: 3, patience: 115, bol: true, ing: ['spaghetti', 'lardons', 'oeuf', 'rape'], astuce: 'L’œuf cru se met hors du feu : la chaleur des pâtes suffit. Jamais de crème !' },
];
/** Cuisson demandée par la table pour la viande rouge. */
export const VIANDE = { saignant: 0.62, 'à point': 1, 'bien cuit': 1.36 } as const; export type Viande = keyof typeof VIANDE;
