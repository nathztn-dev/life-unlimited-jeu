# Le serveur pour jouer à plusieurs

Il passe les messages entre les joueurs d'une même partie (4 au plus). Il ne garde rien de ce que disent les joueurs, seulement l'heure où une partie s'est vidée (son code reste valable dix minutes). Il est séparé du serveur de l'IA (`../serveur`), qui ne change pas.

Offre gratuite de Cloudflare (sans carte bancaire), avec des limites par jour : largement assez pour quelques parties.

## L'installer (une seule fois)

1. Ouvre ce lien et connecte-toi à ton compte Cloudflare (le même que pour l'IA) :
   https://deploy.workers.cloudflare.com/?url=https://github.com/nathztn-dev/life-unlimited-jeu/tree/main/serveur-jeu
2. Cloudflare demande à se connecter à GitHub : accepte (il y crée une copie de ce petit dossier).
3. **Garde le nom `life-unlimited-multi`**, puis **Deploy**.
4. Ouvre https://life-unlimited-multi.nath-ztn.workers.dev : il doit afficher « Tout marche ».

Le jeu connaît déjà cette adresse (`src/data/reseau.ts`) : il n'y a rien d'autre à faire. Si l'adresse obtenue est différente, la mettre dans ce fichier puis `npm run build`.

## Essayer sur un ordinateur

`npm install` puis `npx wrangler dev` dans ce dossier, et ouvrir le jeu avec `?serveur=ws://127.0.0.1:8787` (accepté seulement en local).
