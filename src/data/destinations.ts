// Où l'on peut partir en voyage : noms, prix et phrases. L'île a son avion ; les autres se rejoignent en un fondu.
export type Loin = 'ile' | 'mont' | 'jungle';
export type Destination = { nom: string; sous: string; prix: number; route: string; accueil: string; teinte: string; loin: string };
export const DESTINATIONS: Partial<Record<Loin, Destination>> = {
  ile: { nom: 'L’île du Lagon', sous: 'Plage, hôtel, jet-ski et pêche', prix: 290, route: 'En route pour l’île…', accueil: 'Bienvenue sur l’île ! L’eau est juste devant toi.', teinte: '#1fa7b4', loin: 'sur l’île' },
  mont: { nom: 'Val-Blanc', sous: 'Ski, luge et chalet à la montagne', prix: 120, route: 'Le car monte vers la montagne…', accueil: 'Bienvenue à Val-Blanc ! Le chalet vert te prête skis, luge et veste chaude.', teinte: '#3f7fd6', loin: 'à la montagne' },
  jungle: { nom: 'Ribeira', sous: 'Cascade, tyrolienne, canoë et animaux sauvages', prix: 340, route: 'La pirogue remonte la rivière…', accueil: 'Bienvenue à Ribeira ! Naïa t’attend au camp, près du feu.', teinte: '#2f7d46', loin: 'dans la jungle' },
};
