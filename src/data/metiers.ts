// Les cinq métiers que l'on choisit à la Maison de l'emploi : ce qu'on y fait, où, et comment on progresse.
export type Metier5 = 'web' | 'video' | 'medecin' | 'cuisinier' | 'artisan';
export type Fiche5 = { nom: string; icone: string; couleur: string; resume: string; fait: string[]; lieu: string; /** Repère de la carte où aller pour commencer. */ gps: string; niveaux: string[]; conseil: string; debut: string };

export const FICHES5: Record<Metier5, Fiche5> = {
  web: {
    nom: 'Développeur web', icone: '💻', couleur: '#3f7ef0', lieu: 'Sur ton ordinateur', gps: 'maison',
    resume: 'Tu trouves des clients, tu écris leur site avec du vrai code, et tu gères les surprises.',
    fait: ['Chercher des clients et proposer ton prix', 'Choisir le style avec le client, puis coder la page', 'Livrer à temps, réparer les bugs, relancer ceux qui ne paient pas'],
    niveaux: ['Débutant', 'Développeur junior', 'Développeur confirmé', 'Freelance reconnu', 'Patron de ton agence web'],
    conseil: 'Tout se passe sur un ordinateur : celui de ton bureau, à la maison, ou celui d’ici.', debut: 'Assieds-toi à ton ordinateur et ouvre « Trouve-Client ». Ton premier client est peut-être déjà là.',
  },
  video: {
    nom: 'Monteur vidéo', icone: '🎬', couleur: '#a04fe0', lieu: 'Sur ton ordinateur', gps: 'maison',
    resume: 'On t’envoie des images brutes. Tu coupes, tu mets la musique et tu en fais une vidéo qu’on regarde jusqu’au bout.',
    fait: ['Regarder les rushs et garder les bons moments', 'Couper sur la musique, ajouter les titres', 'Publier, puis voir où les gens décrochent'],
    niveaux: ['Débutant', 'Monteur junior', 'Monteur confirmé', 'Monteur recherché', 'Réalisateur'],
    conseil: 'Même ordinateur, autre logiciel : « Montage ». Les trois premières secondes font tout.', debut: 'Assieds-toi à ton ordinateur et ouvre « Trouve-Client » : des gens cherchent un monteur.',
  },
  medecin: {
    nom: 'Médecin', icone: '🩺', couleur: '#2f9f8f', lieu: 'Cabinet médical, juste à côté', gps: 'cabinet',
    resume: 'Des patients arrivent. Tu les écoutes, tu les examines, et tu trouves ce qu’ils ont.',
    fait: ['Poser les bonnes questions', 'Examiner avec de vrais instruments', 'Donner le bon traitement, ou appeler le 15'],
    niveaux: ['Interne', 'Médecin remplaçant', 'Médecin généraliste', 'Médecin réputé', 'Chef du cabinet'],
    conseil: 'Au cabinet, juste à côté d’ici. Ne te précipite pas : un détail change tout.', debut: 'Va au cabinet médical et enfile la blouse pour ouvrir les consultations.',
  },
  cuisinier: {
    nom: 'Cuisinier', icone: '👨‍🍳', couleur: '#d2632f', lieu: 'Le Tilleul, sur la place', gps: 'restaurant',
    resume: 'Les commandes tombent. Tu coupes, tu cuis, tu dresses, et ça doit partir chaud.',
    fait: ['Lire les tickets et préparer', 'Surveiller les cuissons à l’œil et à l’oreille', 'Dresser et envoyer avant que ça refroidisse'],
    niveaux: ['Commis', 'Cuisinier', 'Chef de partie', 'Second de cuisine', 'Chef'],
    conseil: 'Au Tilleul, sur la place du Marché. Élise t’attend en cuisine.', debut: 'Va au Tilleul et mets la veste de cuisine pour prendre ton service.',
  },
  artisan: {
    nom: 'Artisan dépanneur', icone: '🔧', couleur: '#c79a1f', lieu: 'Chez les habitants', gps: 'emploi',
    resume: 'Une fuite, une panne de courant : on t’appelle, tu vas chez les gens et tu répares.',
    fait: ['Répondre aux appels et aller sur place', 'Trouver la panne et la réparer dans le bon ordre', 'Couper l’eau ou le courant avant de toucher à quoi que ce soit'],
    niveaux: ['Apprenti', 'Compagnon', 'Artisan', 'Artisan réputé', 'Patron de ton entreprise'],
    conseil: 'Prends la caisse à outils ici. Les appels arrivent sur ton téléphone.', debut: 'Prends la caisse à outils à l’entrée de la Maison de l’emploi : le premier appel arrive.',
  },
};
/** Métiers déjà jouables ; les autres s'affichent « bientôt ». */
export const PRETS: Metier5[] = ['web', 'video', 'medecin', 'cuisinier', 'artisan'];
/** Expérience à atteindre pour chaque niveau. */
export const SEUILS = [0, 40, 140, 340, 700];
