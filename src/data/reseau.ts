/** Adresse du serveur pour jouer à plusieurs (voir serveur-jeu/LISEZ-MOI.md). En local seulement, `?serveur=` permet d'en essayer un autre. */
const essai = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? new URLSearchParams(location.search).get('serveur') : null;
export const JEU_URL = essai ?? 'wss://life-unlimited-multi.nath-ztn.workers.dev';
