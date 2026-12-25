# Life Unlimited : où on en est

Simulateur de vie 3D réaliste en monde ouvert, dans le navigateur. Three.js, Rapier, TypeScript, Vite.
Dépôt **public** : ne jamais y mettre d'infos personnelles ni les planches d'origine des personnages.

## État (25 décembre 2026)

| Version | Contenu | Où |
|---|---|---|
| 1.6.0 | 2 personnages refaits, 6 maisons ouvertes, douche en ombre chinoise, toilettes et portes corrigées | **en ligne** (`main`, commit 2aa9ffc) |
| 1.7.0 | Ville agrandie, 8 maisons aux plans différents (2 avec étage), 2 immeubles, place, 4 commerces et école à visiter, 6 nouveaux habitants, 3 voitures, douche manuelle, nouvel accueil, 20 vêtements 3D | **pas en ligne**, branche `ville` |

La ville reste sur la branche `ville` : attendre l'accord avant de toucher à `main`.

Testé sur la 1.7 (navigateur sans écran) : chaque coin de chaque logement est accessible ; une journée entière des 13 habitants sans blocage, étages, travail et voitures garées compris ; le joueur monte et descend tous les escaliers, entre et sort de chaque commerce et des 4 salles de l'école ; trajet en ville avec chaque voiture, arrêt devant un piéton, murs, objets poussés ; douche manuelle complète et douche automatique ; reprise d'une ancienne sauvegarde.

## À faire

**Grand chantier**, par blocs. Bloc 1 codé, à faire tester avant la mise en ligne. Blocs 2 et 3 : pas encore validés.

1. **La ville**
   - fait : carte, maisons, immeubles, place ; intérieurs de l'école, des 3 commerces et du restaurant (visite seulement) ; 3 voitures (conduite réaliste et simple, pas de dégâts visibles, les habitants s'écartent) ; douche manuelle ;
   - fait aussi : écran d'accueil, pause et réglages ; 20 vêtements 3D dans l'armoire (homme et femme) ;
   - reste : les retours de test, puis la mise en ligne.
2. **La vie** : cours de maths et contrôles, planning à prendre en main sur le bureau, métiers, argent, vêtements à essayer et acheter, plus d'habitants.
3. **Les vacances** : aéroport en ville, avion, petite île avec plage et hôtel de luxe. Des modèles 3D seront fournis pour la plage.

À caser quand on en reparlera : refaire les personnages.

Plus tard : besoins renforcés (faim, etc.), pouvoirs (l'invisibilité d'abord), relations, restrictions d'entrée dans les maisons (`FREE_ENTRY` dans `src/world/homes.ts`).

**Douche manuelle** (faite, réglage dans Échap) : première personne, seulement les mains et les avant-bras ; robinet chaud ou froid (chaud = vapeur, froid = frissons), savon, shampoing, rinçage, hygiène selon ce qui est lavé, sortie en peignoir. De l'extérieur, toujours l'ombre floue. La version automatique reste en option.

Pas vérifié : fluidité et son sur un vrai Mac, Safari.
Défauts connus : oreilles et ombres sur les joues vues de très près, visages immobiles. Un seul objet volé est suivi à la fois (vu dans le code, non testé). `money` est sauvegardé mais ne sert à rien. Un ancien test n'arrivait pas à viser la bonde de la baignoire (l'action, elle, se propose bien).

## Décisions prises

- Contrôle direct : point central + clic. Pas de gros boutons ni de menus à choix.
- Liberté maximale, pas de restrictions artificielles. On débute humain normal, les pouvoirs viennent peu à peu.
- Graphismes réalistes.
- Homme = personnage de départ ; femme = Léna, colocataire de Karim. Les deux sont jouables via l'armoire.
- Douche : personnage jamais nu ni dévêtu. Ombre noire et floue, serviette sur la silhouette de Léna, sortie en peignoir.
- La plage n'est pas en ville : on y va en avion depuis l'aéroport. Une petite île suffit.
- 2 ou 3 voitures suffisent.
- Style de la ville : petite ville française.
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
- `src/entities/habits.ts` : catalogue des vêtements (`HABITS`), chargés à la demande depuis `public/models/habits/` : `<id>.glb`, `<id>_corps.webp` (peau à cacher dessous), `<id>.webp` (photo de l'armoire). `h_peau` et `f_peau` : peau à la place de l'ancienne tenue. `character.ts` les enfile (`wear()`) ; `look.tenue` vide = tenue d'origine. Les logos sont voulus : ne pas les enlever ni les changer sans demande (`MARQUES`). Scripts de fabrication hors du dépôt.
- `src/world/bath.ts` : douche manuelle, à la première personne (`p.view`). Le corps n'est jamais dessiné : `armsOnly()` dans `character.ts`.
- `src/entities/cars.ts` : voitures. Réglages dans `SPECS`. Modèles CC BY : garder les crédits dans `CREDITS.md`.
- `src/world/places.ts` : intérieurs des commerces et de l'école, postes de travail (`posts`). `src/world/goods.ts` : articles des rayons.
- `src/entities/wash.ts` : gestes de la douche automatique. `src/render/shadowplay.ts` : ombre sur la vitre. `src/world/house.ts` : `takeShower()`.
- `src/data/plans.ts` : plans de tous les logements (pièces, portes, fenêtres, meubles, escaliers). C'est là qu'on ajoute ou modifie une maison.
- `src/world/homes.ts` : construit les logements d'après les plans, et trouve les chemins à pied. `src/world/facade.ts` : extérieurs. `src/world/town.ts` : place, commerces, école, immeubles. `src/world/street.ts` : routes, ton jardin, parc.
- `src/entities/npc.ts` : trottoirs et trajets dehors. `src/entities/life.ts` : vie des habitants. `src/data/people.ts` : habitants et horaires.
- Repère de construction `physics.o` = { x, z, r (quarts de tour), y (hauteur) } : `house.org()` le place, `house.at()` donne la position dans le monde. Pour une porte, utiliser `fromDoor()` et `gate`, jamais x et z du monde directement.
- Un étage fait 2,9 m. Toujours passer la hauteur à `roomAt` et `inRoom`.
- Au loin, seuls les murs restent affichés (`near`, `deco`, `far` dans `homes.ts`).
- Personnages : `public/models/avatars/Male_Perso.glb` et `Female_Perso.glb`, faits avec TripoSG et des scripts locaux (pas Blender). Ces scripts ne sont pas dans le dépôt.
