# Prompt de la nuit : la suite des vacances

**État : relu et complété à l'oral, pas encore lancé. Ne rien coder avant un « vas-y » clair.**

Pour le lancer, dans une nouvelle conversation :
> Lis CLAUDE.md et PROMPT-NUIT.md dans life-unlimited-jeu, puis vas-y.

## Ce qu'il faut faire, dans cet ordre

1. **Hôtel sur l'île** : une chambre où dormir, une piscine où l'on nage, un restaurant en décor seulement.
2. **Aéroport en ville**, avec un guide qui accompagne et apprend chaque vraie étape : enregistrement, dépôt de la valise, sécurité, douane, embarquement.
3. **Avion** : on s'attache, on peut se lever, aller aux toilettes, faire ce qu'on veut. Vol de 10 à 15 minutes maximum, avec un bouton en bas à droite pour le passer.
4. **Arrivée** : aéroport de l'île, bagages à récupérer avec le guide, puis la plage.
5. **Retour** : vol retour quand on veut, séjour de durée libre.
6. **Billet** : 3 à 4 jours de travail. Garder le bouton d'essai +500 € et le voyage par le menu Échap, pour les tests.
7. **Fluidité** : le jeu reste léger, vérifié aussi en qualité « Basse ».
8. **Rapport du matin** : ce qui marche, ce qui bugue, ce qui reste.

**Pas cette nuit** : jet-ski, sous-marin, animations du restaurant.

## Règles

- Tester chaque étape avant de passer à la suivante, pour que ce qui est fini marche même si tout n'est pas terminé.
- Enregistrer et envoyer sur la branche `ville` après chaque étape.
- Ne pas changer le site en ligne (`docs/` sur `main`) : la mise en ligne se décide après le rapport.
- Esprit : comme dans la vraie vie, pour apprendre à prendre l'avion, mais sans contrariété. On est là pour s'amuser : pas de refus, pas d'attente pénible, pas de vol raté.
- Un guide, plutôt qu'un employé à expliquer à chaque étape. Beaucoup de monde, sauf en qualité « Basse ».
- Modèles gratuits acceptés s'ils sont réalistes (CC BY ou CC0), à créditer dans `CREDITS.md`.
- L'île doit rester petite, avec peu d'arbres. L'aéroport et l'avion ne doivent pas ralentir la ville : les créer au premier usage et les cacher ensuite, comme l'île.

## Pistes techniques

- L'hôtel va dans `CLAIRIERE` (`src/world/island.ts`) : x de -22 à 26, z de -14 à 11, terrain déjà plat et sans plantes.
- Piscine : `Player` nage dès que `ile.eau(x, z)` renvoie `{ y, calme, fond, d }`. Il suffit d'y ajouter le bassin.
- `voyage()` dans `src/game.ts` fait déjà l'aller et le retour (écran noir, sauvegarde, école en congé).
- Paies pour calculer le prix du billet : `gain` dans `src/systems/baker.ts`, `cashier.ts` et `courier.ts`.
- Dormir : `player.lie()` puis `game.sleep()`, déjà testé sur une serviette.
- Mesures de référence (qualité moyenne, sans écran) : ville 213 appels et 808 000 triangles ; île 172 appels et 723 000 triangles au pire. Rester dans ces ordres de grandeur.
- Outils d'essai et de préparation des modèles : `outils/LISEZ-MOI.md`.
