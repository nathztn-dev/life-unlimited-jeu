# Le mini-serveur de l'IA

Il fait parler les habitants et, à l'adresse `/site`, il écrit le code des sites sur l'ordinateur du jeu (même quota : un site coûte bien plus qu'une réplique). Gratuit, sans carte bancaire : 10 000 « neurones » par jour, remis à zéro à minuit UTC. Une fois le quota vide, les habitants reprennent leurs phrases du jeu.

1. Sur dash.cloudflare.com, ouvre **Workers & Pages**, puis crée une application, un **Worker** de base (« Hello World »). Déploie-le.
2. Clique sur **Edit code**, efface tout, colle le contenu de `worker.js`, puis **Deploy**.
3. Dans la page du Worker, onglet **Bindings** (liaisons) : ajoute **Workers AI**, avec le nom `AI` en majuscules. Déploie.
4. Ouvre l'adresse du Worker (elle finit par `workers.dev`) : elle doit afficher « Tout marche ».
5. Mets cette adresse dans `src/data/ia.ts`, puis `npm run build`.

Il n'y a aucune clé à copier. Le texte tapé dans le chat part chez Cloudflare : ne pas y écrire de vraies infos personnelles.

**Mettre à jour** après un changement de `worker.js` : dash.cloudflare.com, ton Worker, **Edit code**, efface tout, colle le nouveau contenu, **Deploy**. La liaison `AI` reste.
