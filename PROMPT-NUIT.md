# Prompt de la nuit : la suite des vacances

**État : fait dans la nuit du 26 au 27 décembre 2026 (version 1.9.0, branche `ville`). Pas en ligne : la mise en ligne se décide après essai.**

## Rapport du matin

**Ce qui marche** (testé sans écran, à pied, en visant vraiment)
- Hôtel : accueil, chambre 2 (dormir, armoire, salle d'eau), piscine, restaurant en décor.
- Aller : navette en face du jardin, billet (290 €), enregistrement, valise, sécurité, passeport, embarquement, avec Salomé à chaque étape.
- Vol : 11 min 44 en entier, ou bouton « Passer le vol » (touche P). Ceinture, film, repas, toilettes, promenade dans l'allée.
- Arrivée : passeport, valise à attraper sur le tapis, douane, bateau jusqu'au ponton de la plage.
- Retour : bateau au bout du ponton, mêmes étapes, puis navette jusqu'au jardin. Le billet est alors utilisé.
- Sauvegarde et reprise en route, nuit, qualité « Basse », anciennes parties.

**Fluidité**
- La ville n'est pas plus lourde que la version en ligne (mêmes triangles, 6 dessins de plus sur 1 200, même temps de chargement).
- Aéroports, avion, île et hôtel demandent moins de triangles que la ville, en « Moyenne » et en « Basse ».
- La mémoire graphique ne grossit pas d'un voyage à l'autre ; après un voyage, elle reste plus haute qu'au début.

**Pas vérifié**
- Sur un vrai ordinateur : fluidité, sons (avion, annonces), durée des écrans noirs, Safari.
- Le repas mangé jusqu'au bout.
- Les 3 à 4 jours de travail pour le billet : calculés d'après les paies (101 € par jour au mieux, environ 75 € estimés), pas joués.

**Défauts connus**
- Visages immobiles, comme partout dans le jeu.
- Des bagages et quelques panneaux restent sombres la nuit à l'aéroport de l'île.

**Ce qui reste**
- Essayer la version, puis décider de la mise en ligne.
- Plus tard : jet-ski, sous-marin, animations du restaurant.

---

Le programme tel qu'il avait été validé :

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
