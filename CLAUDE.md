# Life Unlimited : où on en est

Simulateur de vie 3D réaliste en monde ouvert, dans le navigateur. Three.js, Rapier, TypeScript, Vite.
Dépôt **public** : ne jamais y mettre d'infos personnelles ni les planches d'origine des personnages.

## État (25 décembre 2026)

| Version | Contenu | Où |
|---|---|---|
| 1.5.0 | 2 personnages refaits d'après les planches, peignoir, 6 maisons ouvertes, pieds et caméra corrigés | **en ligne** (`main`, commit f4a0f23) |
| 1.6.0 | Douche en ombre chinoise, gestes automatiques, bruit d'eau, vapeur | **pas en ligne**, branche `douche-ombre` (commit df4cc5c) |

La 1.6 est construite et testée ici. L'image d'aperçu a été envoyée, mais la mise en ligne n'a pas encore reçu de réponse.

## À faire

1. **Mettre la 1.6 en ligne** si l'aperçu convient : fusionner `douche-ombre` dans `main`, pousser, vérifier le déploiement.
2. **Douche manuelle** : idée demandée, plan proposé, pas encore validé, rien de codé. Toujours en ombre derrière la vitre :
   - ouvrir et fermer l'eau soi-même, régler chaud ou froid (plus chaud = plus de vapeur) ;
   - prendre savon ou shampoing, la souris guide la main (cheveux, visage, bras, épaules) ;
   - l'hygiène monte selon ce qui a été lavé ;
   - entrer et sortir librement ; la version automatique reste disponible.
3. **Plus tard, à discuter avant de coder** : pouvoirs (l'invisibilité d'abord), école, travail, argent, magasins, relations, grande ville, restrictions d'entrée dans les maisons (`FREE_ENTRY` dans `src/world/homes.ts`).

Pas vérifié : fluidité et son sur un vrai Mac, Safari.
Défauts connus : oreilles et ombres sur les joues vues de très près, visages immobiles, même plan pour les 6 maisons, pas d'étage. Le test des objets ne parvient pas à viser la bonde de la baignoire (à examiner).

## Décisions prises

- Contrôle direct : point central + clic. Pas de gros boutons ni de menus à choix.
- Liberté maximale, pas de restrictions artificielles. On débute humain normal, les pouvoirs viennent peu à peu.
- Graphismes réalistes.
- Homme = personnage de départ ; femme = Léna, colocataire de Karim. Les deux sont jouables via l'armoire.
- Douche : personnage jamais nu ni dévêtu. Ombre noire et floue, serviette sur la silhouette de Léna, sortie en peignoir.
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
- Personnages : `public/models/avatars/Male_Perso.glb` et `Female_Perso.glb`, faits avec TripoSG et des scripts locaux (pas Blender). Ces scripts ne sont pas dans le dépôt.
