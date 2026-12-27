# La suite : une vie à deux

Plan choisi par le joueur (« j'aime un peu tout »). Pas commencé : coder seulement après « vas-y ». La première version, à base de gags (pigeon, nain disparu, mariage catastrophe), a été refusée : ne pas la reproposer.

**L'idée** : le couple n'est pas une histoire à finir, c'est une vie qui avance. L'autre a ses journées, se souvient et change avec toi.

## Règles décidées
- On ne drague que **Léna et Noah** (les deux personnages modélisés), adultes. Le joueur peut être homme ou femme et choisir l'un ou l'autre. Jamais les élèves de seconde.
- Très ouverts : si on demande gentiment, c'est oui. Refus seulement si on est méchant ou lourd ; on peut s'excuser et redemander.
- Le personnage joué n'est pas en ville (`jumeau` dans `people.ts`) : pour un couple de même sexe, il faut y laisser le double, avec d'autres cheveux et d'autres habits.
- On écrit librement dans le chat, l'IA répond. En couple, on parle de tout : peurs, rêves, disputes, jalousie, argent, famille, sujets gênants. Tendresse : mots doux, câlin, bisou.
- **Rien de sexuel, en couple aussi** : refus en une phrase drôle, puis la conversation continue. Demandé plusieurs fois, réponse définitive : non. Pas d'aide non plus pour une chose dangereuse ou illégale en vrai.

## Étapes
1. **L'autre a sa propre vie** : métier, amis, envies, fatigue. Lumière allumée ou mot sur le frigo quand on rentre. *(à faire en premier)*
2. **La mémoire** : l'IA retient tes phrases et en fait des moments, parfois des semaines plus tard (« voir la mer la nuit »). *(à faire en premier)*
3. **La maison raconte votre histoire** : chaque souvenir laisse un objet (photo, billet d'avion, tasse recollée).
4. **Les saisons** : la ville change, et vos habitudes avec.
5. **Les choix qui pèsent** : travail au loin, ouvrir un commerce ; pas de bonne réponse.
6. **Les moments calmes** : cuisiner, balcon sous la pluie, parler dans le noir ; aucun objectif.
7. **Des années plus tard** : un enfant si on le veut, un chien, des voisins qui changent, et l'album qui écrit le récit de la partie.

Idées gardées en plus : fleurs, échange de numéros et messages au téléphone, selfie, rendez-vous (resto, plage, pêche, voiture), repas à la maison, courses, ménage, mariage.

La drague actuelle (`drague` et `couple` dans `src/systems/chat.ts`) utilise encore les anciennes phrases : la rencontre avec Léna ou Noah est codée (pas publiée), elle finit en amitié avec échange de numéros. Avant de coder le couple, décider l'âge du personnage joué : il suit les cours de seconde, alors que Léna et Noah sont adultes. Pas de couple tant que ce n'est pas réglé (il doit être clairement adulte). Le double pour un couple de même sexe n'est pas fait.

## En attente du joueur
- Recoller `serveur/worker.js` (ton « plus cash », réponses franches) dans Cloudflare, Worker `flat-silence-f683`, « Modifier le code », puis « Déployer ». La liaison `AI` est déjà faite. Quand il dit « c'est collé », tester avec la vraie IA.
- Retours de test sur la 1.18.0.

## Plus tard
La voix au micro, des besoins plus forts, les étoiles de police, les pouvoirs (invisibilité d'abord), les trous dans le corps (3 propositions dans `CLAUDE.md`), le relief du tissu des anciens vêtements.
