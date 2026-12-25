# Life Unlimited : où on en est

Simulateur de vie 3D réaliste en monde ouvert, dans le navigateur. Three.js, Rapier, TypeScript, Vite.
Dépôt **public** : ne jamais y mettre d'infos personnelles ni les planches d'origine des personnages.

## État (25 décembre 2026)

| Version | Contenu | Où |
|---|---|---|
| 1.5.0 | 2 personnages refaits d'après les planches, peignoir, 6 maisons ouvertes, pieds et caméra corrigés | **en ligne** (`main`, commit f4a0f23) |
| 1.6.0 | Douche en ombre chinoise, gestes automatiques, bruit d'eau, vapeur, toilettes et portes corrigées | **pas en ligne**, branche `douche-ombre` |

La 1.6 est construite et testée ici. Aperçu envoyé, mise en ligne repoussée : attendre l'accord avant de toucher à `main`.

Corrigé en dernier (toilettes et salles de bain des voisins) :
- maisons retournées (Claire, Henri, Sofia) : le joueur s'assoit dans le bon sens, et la porte ne claque plus en boucle quand l'habitant sort (il restait coincé) ;
- la porte ne se ferme plus au nez du joueur : l'habitant prévient, attend qu'il recule, et renonce s'il reste dans l'ouverture ;
- voyant sur la porte : vert = libre, rouge = occupé. Occupé, on ne peut pas entrer, seulement toquer.

## À faire

**Mettre la 1.6 en ligne** quand c'est accepté : fusionner `douche-ombre` dans `main`, pousser, vérifier le déploiement.

**Grand chantier.** Demandé : avancer par blocs, peu nombreux. Le découpage en 3 est une proposition : **pas encore validé, rien de codé, attendre « vas-y »** (pour le bloc 1 seul ou pour les 3 à la suite).

1. **La ville** : 6 maisons aux plans vraiment différents (dont 2 avec étage), 4 nouveaux bâtiments habités, carte agrandie, école, magasins et restaurant où l'on entre, 2 ou 3 voitures à conduire, douche manuelle. Afficher en détail seulement ce qui est proche, pour la fluidité.
2. **La vie** : cours de maths et contrôles, planning à prendre en main sur le bureau, métiers, argent, vêtements à essayer et acheter, plus d'habitants.
3. **Les vacances** : aéroport en ville, avion, petite île avec plage et hôtel de luxe. Des modèles 3D seront fournis pour la plage.

Plus tard : besoins renforcés (faim, etc.), pouvoirs (l'invisibilité d'abord), relations, restrictions d'entrée dans les maisons (`FREE_ENTRY` dans `src/world/homes.ts`).

**Douche manuelle**, proposition à confirmer : première personne, seulement les mains et les avant-bras ; robinet chaud ou froid (chaud = vapeur, froid = frissons), savon, shampoing, rinçage, hygiène selon ce qui est lavé, sortie en peignoir. De l'extérieur, toujours l'ombre floue. La version automatique reste en option.

Pas vérifié : fluidité et son sur un vrai Mac, Safari.
Défauts connus : oreilles et ombres sur les joues vues de très près, visages immobiles, même plan pour les 6 maisons, pas d'étage. Un seul objet volé est suivi à la fois (vu dans le code, non testé). `money` est sauvegardé mais ne sert à rien. Un ancien test n'arrivait pas à viser la bonde de la baignoire (l'action, elle, se propose bien).

## Décisions prises

- Contrôle direct : point central + clic. Pas de gros boutons ni de menus à choix.
- Liberté maximale, pas de restrictions artificielles. On débute humain normal, les pouvoirs viennent peu à peu.
- Graphismes réalistes.
- Homme = personnage de départ ; femme = Léna, colocataire de Karim. Les deux sont jouables via l'armoire.
- Douche : personnage jamais nu ni dévêtu. Ombre noire et floue, serviette sur la silhouette de Léna, sortie en peignoir.
- La plage n'est pas en ville : on y va en avion depuis l'aéroport. Une petite île suffit.
- 2 ou 3 voitures suffisent.
- Tenues de bain sobres, uniquement à la plage, jamais sous la douche.
- Les autres habitants s'enferment pour se doucher : on entend l'eau, on ne voit pas d'ombre.

## Façon de travailler

- Français, tutoiement, réponses courtes.
- Sur une nouvelle idée : discuter d'abord, coder après « vas-y ».
- Ne dire qu'une chose marche que si elle a été vérifiée.
- Pas de pull request : pousser directement sur `main` est autorisé.

## Commandes et mise en ligne

- `npm install`, puis `npm run dev` : jeu en local.
- `npx tsc --noEmit` : vérification du code. Pas de tests automatiques dans le dépôt.
- `npm run build` : écrit le site dans `docs/`, à commiter. GitHub Pages sert `main` / `docs`.
- Adresse : https://nathztn-dev.github.io/life-unlimited-jeu/ (recharger avec Cmd + Maj + R).
- Version à changer dans `src/ui/menu.ts`, `package.json`, `package-lock.json` et `LISEZ-MOI.md`.

## Repères dans le code

- `src/game.ts` : boucle, commandes, sauvegarde. Le jeu est accessible par `window.jeu` pour les tests.
- `src/entities/player.ts` : déplacements, caméra, vue fixe (`eye`), gestes (`gestures`), `hurry()` pour écourter.
- `src/entities/character.ts` : modèle, animations, mains guidées (`reach`), regard (`lookAt`), peignoir.
- `src/entities/wash.ts` : gestes de la douche. `src/render/shadowplay.ts` : ombre sur la vitre. `src/world/house.ts` : `takeShower()`.
- `src/world/homes.ts` : les 6 maisons. `src/entities/life.ts` : vie des habitants. `src/data/people.ts` : habitants et horaires.
- Maisons d'en face retournées d'un demi-tour (`flip`) : ne jamais comparer directement les x et z du monde. Utiliser `world()`, `fromDoor()`, `out` (dans `homes.ts`) ou `physics.turn`.
- Personnages : `public/models/avatars/Male_Perso.glb` et `Female_Perso.glb`, faits avec TripoSG et des scripts locaux (pas Blender). Ces scripts ne sont pas dans le dépôt.
