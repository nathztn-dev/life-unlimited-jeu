# Life Unlimited (V1.4)

## Jouer tout de suite
https://nathztn-dev.github.io/life-unlimited-jeu/

## Lancer le jeu sur ton ordinateur
1. Installe **Node.js** (version LTS) : https://nodejs.org
2. Décompresse le dossier entier.
3. Windows : double-clique sur `lancer.bat`.
   Mac : laisse le dossier dans Téléchargements, ouvre le Terminal et colle :
   `cd ~/Downloads/life-unlimited-jeu && npm install && npm run dev`
4. Le jeu s'ouvre à l'adresse http://localhost:5173 (Chrome ou Edge conseillé).

Si ça rame : Échap, puis qualité graphique « Basse ».

## Commandes
| Touche | Action |
|---|---|
| ZQSD | se déplacer |
| Souris / molette | caméra / zoom |
| Maj / Espace | courir / sauter |
| Clic | utiliser ou prendre ce que vise le point, poser l'objet tenu |
| Clic long | soulever un meuble (chaise, table, canapé, télé, lit...) |
| Clic droit | lancer ce que tu tiens |
| R | tourner ce que tu tiens (basculé, un gros meuble passe les portes) |
| F | manger, dormir |
| Échap | pause et réglages |

## Nouveau dans la V1.4
- Les 6 maisons des voisins ont un intérieur complet : entre où tu veux, sans restriction.
- Tous les habitants vivent chez eux : repas, douche, ménage, télé, sommeil.
- Caméra et pieds corrigés près des meubles.

L'armoire de la chambre permet de changer de personnage et de tenue.
Tout est renversé ou cassé ? Échap, puis « Tout ranger et réparer ».
La partie est sauvegardée dans ton navigateur.

## Où se trouve quoi
- `src/world/` : la maison et la rue
- `src/entities/` : le joueur et les habitants
- `src/entities/life.ts` : la vie des habitants chez eux
- `src/world/homes.ts` : les maisons des voisins (`FREE_ENTRY` : entrée libre ou sur invitation)
- `src/data/people.ts` : les habitants et leurs répliques
- `src/systems/` : les besoins
- `src/render/` : la lumière, le ciel, les effets
- `src/core/` : la physique, les commandes, l'heure, le son, la sauvegarde
- `src/ui/` : l'affichage et les menus
