# Outils de développement

Ils ne font pas partie du jeu.

## Essayer le jeu sans écran

Il faut Playwright et Chromium (déjà là dans une session cloud ; `export NODE_PATH=$(npm root -g)`).

1. `npx vite --port 8233 --strictPort` (en arrière-plan)
2. `node outils/navigateur.cjs` (en arrière-plan, garde le navigateur ouvert)
3. `node outils/essai.cjs neuf outils/exemples/plage.cjs` : recharge une partie neuve (environ 20 s), puis lance le script. `suite` à la place de `neuf` : continue dans la partie ouverte.
4. `python3 outils/planche.py planche 3 n1 n2 n3` : réunit les images de `outils/sortie/`.

Un script exporte `async (p, shot) => { … }` : `p` est la page, `shot('nom')` enregistre une image. Dans la page : `jeu` (le jeu), `pas(n, dt)` (avance de n images), `vue(x, y, z, tx, ty, tz)` (caméra sur l'île). `ile.page.js` ajoute `D()` (aller sur l'île à 11 h), `gens(role, n)` et `pres(vacancier, …)`. `marche.page.js` : `va(x, z)` (marcher), `vise(id)`, `clic()`. `aero.page.js` : `A(cote, billet)` (aller à l'aéroport), `arrive(cote)`, `bord()` (attaché en 4A), `vol(t)` (aller à la seconde t du vol), `chemin([[x, z], …])`, `fais(/texte/)` (viser et cliquer), `ou()`.

Voyage complet, en morceaux d'environ une minute : `aeroport.cjs`, `avion.cjs`, `arrivee.cjs`, `retour.cjs`, `retour2.cjs`. Hôtel : `hotel.cjs`.

Jet-ski et sous-marin : `jetski.cjs`, `sousmarin.cjs`, `engins-ville.cjs` (sauvegarde au large, menu en conduisant, voitures). `engins.page.js` ajoute `ENG(0)` ou `ENG('sub')` (monter dessus), `tient(touches, secondes)`, `place(engin, x, y, z, cap)`, `img()` (image du joueur) et `oeil(…)` (caméra libre sous l'eau).

Restaurant : `repas.cjs` et `repas.page.js`. Pêche et cuisine : `peche.cjs` et `peche.page.js` (`quai(dx, dz, cap)`, `lancer`, `tenir`, `lacher`, `attends`).

Manette : `manette.cjs` (ville) et `manette_ile.cjs` (pêche, menus). `manette.page.js` ajoute une manette simulée : `btn(i, v)`, `tape(i)`, `sticks(gx, gz, dx, dy)`, `tourner(n, tours/s)`, `aide()` (aides affichées) et `pm(n)`, à utiliser à la place de `pas(n)`.

Ville (1.11.0) : `carte.cjs`, `telephone.cjs`, `trafic.cjs`, `police.cjs`, `police_fuite.cjs`, `police_voiture.cjs`, `paroles.cjs`. Aéroport simplifié, dans l'ordre et sans recharger (le premier en `neuf`, les autres en `suite`) : `aeroport_guichets.cjs`, `aeroport_porte.cjs`, `avion_annonces.cjs`, `arrivee_guichets.cjs`.

Fluidité : `cout.cjs` (ce qui coûte le plus dans 4 endroits), `vues_ville.cjs` (6 images pour comparer avant et après).

Deux essais en même temps : `GARDER=1`, l'un sur `http://localhost:8233/`, l'autre sur `http://127.0.0.1:8233/`.

Pour tester le site construit : servir `docs/` et donner son adresse en 3e argument de `essai.cjs`.

À savoir :
- La qualité haute en 1280 × 720 sature la mémoire et bloque le navigateur : la tester en 640 × 360. Après un blocage, relancer `navigateur.cjs`.
- La première image après un saut de caméra peut montrer une bande sombre. Elle n'apparaît ni à l'arrivée ni en marchant.
- Ne pas modifier `src/` pendant un essai : la page se recharge.
- `essai.cjs` coupe la capture de la souris : sans écran, elle fait tourner le navigateur en rond et remplit la mémoire.

## Préparer des modèles gratuits

Dans `outils/modeles/` (`npm install` la première fois) :
1. `python3 chercher.py 'airplane|suitcase'` : cherche dans Objaverse (modèles Sketchfab CC BY et CC0), résultat dans `obj.json` avec auteur et lien pour `CREDITS.md`.
2. `mkdir glb`, puis `python3 telecharger.py 26e787f2` : 8 premiers caractères de l'identifiant.
3. `node voir.cjs sortie.jpg /chemin/complet/modele.glb` : aperçu.
4. `node alleger.mjs ../../public/models/ile [nom]` : taille réelle, textures réduites, squelette figé. Ajouter le modèle dans la liste `L`.

`lister_hf.py` : textures Poly Haven (CC0) sur Hugging Face. `images_plantes.cjs` puis `images_plantes.py` : images des plantes vues de loin.

`node preparer.mjs <dossier des .glb> <sortie> <liste.json>` prépare une série de modèles d'un coup (taille, sens, allègement, textures). `mer.json` : la liste utilisée pour `public/models/mer/`.
