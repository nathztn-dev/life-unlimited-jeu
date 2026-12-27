// Le chat écrit : ce que le joueur peut demander (mots reconnus) et ce que les habitants répondent.
// Le texte tapé est d'abord simplifié : minuscules, sans accents ni ponctuation, abréviations développées.
import type { Reg } from './paroles';

const SMS: [RegExp, string][] = [
  [/\bslt\b|\bsalu\b/g, 'salut'], [/\bbjr\b|\bbjr\b/g, 'bonjour'], [/\bbsr\b/g, 'bonsoir'], [/\b(cv|sava|sa va|ca vas)\b/g, 'ca va'], [/\btfq\b|\btu fk\b|\btfk\b/g, 'tu fais quoi'], [/\b(pk|pq|pkoi|prq)\b/g, 'pourquoi'], [/\b(stp|svp)\b/g, 's il te plait'], [/\b(mrc|mci|mercii)\b/g, 'merci'], [/\bdsl\b|\bdeso\b|\bdsole\b/g, 'desole'], [/\bjsp\b/g, 'je sais pas'],
  [/\bjtm\b|\bjtaime\b/g, 'je t aime'], [/\b(t|tu) (ki|qui)\b/g, 'tu es qui'], [/\bqqn\b/g, 'quelqu un'], [/\bqq\b/g, 'quelque'], [/\bds\b/g, 'dans'], [/\bpr\b/g, 'pour'], [/\bbcp\b/g, 'beaucoup'], [/\bkoi\b/g, 'quoi'], [/\boqp\b/g, 'occupe'], [/\bt (es|as)\b/g, 'tu $1'], [/\btes\b(?= (qui|ou|un|une|trop|vraiment|super|le|la)\b)/g, 'tu es'], [/\btas\b/g, 'tu as'], [/\bchui\b|\bjsuis\b|\bje sui\b/g, 'je suis'],
];
export function simplifie(t: string) {
  let s = ' ' + t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'\-_]/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/([a-z])\1{2,}/g, '$1$1').replace(/\s+/g, ' ').trim() + ' ';
  for (const [r, v] of SMS) s = s.replace(r, v);
  return s.replace(/\bt es\b/g, 'tu es').replace(/\s+/g, ' ');
}

export type Intent =
  | 'suivre' | 'attendre' | 'partir' | 'mener' | 'donner' | 'salut' | 'cava' | 'bien' | 'mal' | 'nom' | 'age' | 'metier' | 'activite' | 'habite' | 'lieu' | 'ou_qui' | 'heure' | 'jour' | 'meteo' | 'cours' | 'aide_cours' | 'note' | 'prix' | 'compliment' | 'insulte' | 'menace' | 'excuse' | 'merci' | 'bye' | 'blague' | 'histoire' | 'gouts' | 'avis' | 'ami' | 'invite' | 'argent' | 'travail' | 'drague' | 'couple' | 'police' | 'vacances' | 'aeroport_q' | 'oui' | 'non' | 'rire' | 'jeu' | 'sport' | 'musique' | 'famille' | 'nouveau' | 'aimes_moi' | 'bete';

/** Dans l'ordre de priorité : la première trouvée l'emporte (un bonjour peut s'ajouter devant). */
export const MOTIFS: [Intent, RegExp][] = [
  ['menace', / (je vais te (tuer|frapper|taper|buter|defoncer|casser la gueule)|je te (tue|frappe|bute)|creve|va mourir) /],
  ['insulte', / (connard|connasse|con|conne|abruti|idiot|idiote|debile|imbecile|cretin|nul|nulle|moche|pue|degage|ta gueule|tg|ferme la|ferme ta|casse toi|fdp|ntm|pute|salope|enfoire|encule|bouffon|bouffonne|boloss|bolos|clown|tocard|merde|chiant|chiante|relou|lourd|je te deteste|je te hais|t es naze|naze|horrible|va te faire) /],
  ['excuse', / (pardon|desole|desolee|excuse moi|excuse|je m excuse|je regrette|pas fait expres) /],
  ['couple', / (sors avec moi|sortir avec moi|etre (ma|mon) (copine|copain|petite amie|petit ami|meuf|mec)|en couple avec moi|tu veux sortir|epouse moi|marie moi|on se marie|embrasse|bisou) /],
  ['drague', / (je t aime|tu me plais|je te kiffe|amoureux|amoureuse|celibataire|tu as (une copine|un copain|un mec|une meuf|quelqu un)|tu es (libre|seul|seule)|ton (num|numero|06)|tu es (mignon|mignonne|charmant|charmante|sexy)) /],
  ['partir', / (va t en|vas t en|laisse moi|arrete de me suivre|me suis plus|tu peux (y aller|partir|rentrer)|rentre chez toi|c est bon tu peux) /],
  ['suivre', / (suis moi|viens avec moi|viens avec nous|accompagne moi|suivez moi|venez avec moi)(?! (a|au|chez|jusqu)\b) /],
  ['attendre', / (attends? (moi )?(ici|la)|bouge pas|ne bouge pas|reste (ici|la)|attends moi|stop) /],
  ['mener', / (emmene|amene|conduis|accompagne|montre|guide) (moi|nous) .*(boulangerie|superette|supermarche|magasin|restaurant|resto|boutique|ecole|lycee|colis|consigne|parc|maison|chez moi|aeroport|navette|place|fontaine) |\b(suis|viens avec) moi (a|au|jusqu) /],
  ['ou_qui', / (ou est|ou se trouve|tu as vu|sais tu ou est|t as vu|elle est ou|il est ou) (karim|lena|monique|adam|chloe|jules|claire|henri|linh|paul|elise|omar|nora|victor|helene|marc|ines|theo|sofia)\b/],
  ['lieu', / (ou|cherche|chercher|aller|chemin|trouver|direction|c est ou|je vais) .*\b(boulangerie|boulanger|pain|superette|supermarche|courses|magasin|epicerie|restaurant|resto|manger|vetement|vetements|habits|boutique|fil|ecole|lycee|college|classe|colis|consigne|livraison|parc|maison|chez moi|aeroport|navette|avion|mairie|place|fontaine|toilettes|wc|hopital|police|commissariat|plage|mer|piscine)\b/],
  ['aide_cours', / (explique|aide moi (en|pour|a)|j ai pas compris|je comprends pas|comprends rien|devoirs|revision|reviser) .*(math|francais|histoire|geo|svt|ses|anglais|physique|chimie|cours|controle|lecon|exercice)|\b(aide moi pour (le|la|les|mon|ma|mes) (devoirs|controle|cours)) /],
  ['note', / (ma note|mes notes|ma moyenne|mon bulletin|j ai eu (combien|une bonne|une mauvaise)|j ai eu [0-9]+) /],
  ['cours', / (quel cours|prochain cours|on a quoi|a quelle heure (on a|c est le cours|commence)|emploi du temps|c est quand (le cours|le prochain)|on a (maths|francais|histoire|svt|ses|anglais)) /],
  ['prix', / (combien coute|c est combien|ca coute|le prix|combien (le|la|les|pour|un|une)|tu vends quoi|vous vendez quoi) /],
  ['heure', / (quelle heure|il est quelle|tu as l heure|l heure qu il est) /],
  ['jour', / (quel jour|on est quoi|on est quel) /],
  ['meteo', / (meteo|quel temps|il fait (chaud|froid|beau|moche)|pleut|pluie|pleuvoir|temperature|degres|soleil|orage|il fait combien) /],
  ['age', / (quel age|tu as combien d ans|ton age|ne quand|tu es ne|anniversaire) /],
  ['nom', / (comment tu t appelles|tu t appelles|ton nom|ton prenom|tu es qui|qui es tu|c est quoi ton (nom|prenom)|vous etes qui|comment vous vous appelez) /],
  ['habite', / (tu habites|ou tu vis|tu vis ou|ta maison|chez toi c est ou|ton adresse|vous habitez) /],
  ['metier', / (tu fais quoi (dans la vie|comme travail|comme metier|comme boulot)|ton (metier|travail|boulot|job)|tu travailles (ou|comme quoi)|tu bosses (ou|dans quoi)|vous faites quoi dans la vie) /],
  ['travail', / (je cherche (un|du) (travail|boulot|job)|tu as (un|du) (travail|boulot|job)|besoin (d aide|de moi|d un coup de main)|je peux (t aider|vous aider|bosser|travailler)|une mission|un truc a faire|comment gagner de l argent|gagner des sous) /],
  ['argent', / (prete moi|passe moi|donne moi|tu me (passes|pretes|donnes)|tu as) .*(argent|euros?|sous|thunes?|fric|balles|monnaie)|\b(je suis (pauvre|fauche)) /],
  ['donner', / (donne|donnes|passe|file|offre|prete|refile) (moi )?(ton|ta|tes|un|une|des|du|de la|le|la|quelque)\b|\b(donne|passe|file) moi |\bje (peux avoir|veux) (ton|ta|tes|un|une|des) |\btu me (donnes|passes|files|pretes) /],
  ['invite', / (tu viens|viens avec|on va|on se voit|on traine|on sort|ca te dit|tu veux venir|rendez vous|viens (au|a la|chez)|on mange ensemble|on fait un truc|on se capte) /],
  ['ami', / (on est (amis|potes)|tu veux etre (mon|ma) (ami|amie|pote)|mon pote|meilleur ami|tu m aimes bien|on peut etre amis) /],
  ['aimes_moi', / (tu penses quoi de moi|tu me trouves comment|tu m aimes) /],
  ['avis', / (tu penses quoi de|tu connais|c est qui|parle moi de) (karim|lena|monique|adam|chloe|jules|claire|henri|linh|paul|elise|omar|nora|victor|helene|marc|ines|theo|sofia)\b/],
  ['police', / (police|flic|flics|tu m as (vu|denonce)|voler|vole|voleur) /],
  ['aeroport_q', / (prendre l avion|billet|l ile|partir en vacances) /],
  ['vacances', / (vacances|voyage|voyager) /],
  ['jeu', / (jeux video|jeu video|tu joues|console|manette|fortnite|fifa|gta|minecraft|roblox) /],
  ['sport', / (sport|foot|football|basket|courir|muscu|salle de sport|om|psg|mbappe) /],
  ['musique', / (musique|chanson|rap|chanter|guitare|concert|ecoutes quoi) /],
  ['famille', / (ta famille|tes parents|ton pere|ta mere|ta daronne|ton daron|des freres|des soeurs|des enfants) /],
  ['gouts', / (tu aimes quoi|tu kiffes quoi|ta passion|tes passions|ton plat|ta couleur|ton film|ta serie|tu preferes|tu aimes (le|la|les)) /],
  ['blague', / (blague|fais moi rire|raconte (un|une) (truc|connerie)|quelque chose de drole) /],
  ['histoire', / (raconte|ta vie|quoi de neuf|des nouvelles|il s est passe|des potins|ragot|ragots) /],
  ['nouveau', / (je suis nouveau|je suis nouvelle|je viens d arriver|je m appelle|moi c est) /],
  ['activite', / (tu fais quoi|tu fais quoi de beau|qu est ce que tu fais|vous faites quoi|tu vas ou|tu attends quoi) /],
  ['cava', / (ca va|comment vas tu|comment tu vas|la forme|tu vas bien|quoi de beau|bien ou quoi|ca dit quoi|comment allez vous|vous allez bien) /],
  ['merci', / (merci|thanks|c est gentil) /],
  ['bye', / (au revoir|a plus|a\+|bye|ciao|a bientot|a demain|bonne (journee|soiree|nuit)|j y vais|je dois y aller|salut a plus|tchao) /],
  ['compliment', / ((tu es|vous etes) .*(sympa|gentil|gentille|cool|beau|belle|fort|forte|drole|intelligent|intelligente|genial|geniale|super|stylee?|le meilleur|la meilleure)|j aime (bien )?(ton|ta|tes)|trop (stylee?|beau|belle|fort|cool)|bravo|bien joue|je t adore) /],
  ['rire', / (mdr|ptdr|lol|haha|hihi|xd|trop drole) /],
  ['mal', / (ca va pas|pas bien|pas la forme|je suis (triste|fatigue|fatiguee|creve|mal|deprime|enerve|seul|seule)|j en ai marre|je m ennuie) /],
  ['bien', / (ca va bien|tranquille|la forme|super|nickel|je vais bien|bien et toi|moi ca va|bien merci) /],
  ['salut', / (salut|bonjour|bonsoir|coucou|hello|yo|wesh|hey|re|salam|shalom) /],
  ['oui', /^ (oui|ouais|ouai|yes|ok|d accord|grave|carrement|bien sur|vas y|avec plaisir) $/],
  ['non', /^ (non|nan|no|pas envie|jamais|bof) $/],
  ['bete', / (tu es (un robot|une ia|vrai|reel)|on est dans un jeu|tu es un pnj|pnj) /],
];

type T3 = Record<Reg, string[]>;
/** Réponses communes à tous. {g} « gros », {p} « mon garçon », {e}/{s} accord avec toi, {n} prénom de celui qui parle. */
export const REP: Partial<Record<Intent | 'rien' | 'saoule' | 'fachee' | 'couple_jeune' | 'drague_jeune', T3>> = {
  salut: { jeune: ['Wesh !', 'Yo, ça dit quoi ?', 'Salut {g} !'], courant: ['Salut !', 'Hé, salut, ça va ?', 'Coucou !'], ancien: ['Bonjour, {p}.', 'Bonjour bonjour.'] },
  cava: { jeune: ['Tranquille, et toi ?', 'Ça va ça va, et toi {g} ?', 'Bof, j’ai la flemme de tout. Toi ?'], courant: ['Ça va bien, merci ! Et toi ?', 'On fait aller. Et toi ?', 'Plutôt bien aujourd’hui. Toi ?'], ancien: ['Comme une personne de mon âge. Et toi, {p} ?', 'Ça va, merci de demander. Et toi ?'] },
  bien: { jeune: ['Trop bien alors.', 'Nickel {g}.'], courant: ['Tant mieux !', 'Ça fait plaisir.'], ancien: ['À la bonne heure.', 'Profites-en, {p}.'] },
  mal: { jeune: ['Oh mince. Viens, on en parle si tu veux.', 'Ça va aller {g}, t’es pas tout{e} seul{e}.'], courant: ['Oh, qu’est-ce qui t’arrive ? Prends le temps de souffler.', 'Ça arrive à tout le monde. Une bonne nuit, ça aide.'], ancien: ['Allons, {p}. Demain sera meilleur.', 'Un bon repas et au lit, voilà mon remède.'] },
  age: { jeune: ['Ça se demande pas comme ça {g}.', 'Plus jeune que toi, je crois. Toi t’as redoublé combien de fois ?'], courant: ['Devine. Et sois gentil{e} dans ta réponse.', 'Assez pour payer des impôts.'], ancien: ['Assez pour avoir connu les francs.', 'On ne demande pas ça, voyons !'] },
  heure: { jeune: ['Il est {heure}. T’as pas un tel ?'], courant: ['Il est {heure}.', '{heure}, pourquoi, tu es en retard ?'], ancien: ['{heure}, {p}. À ma montre, en tout cas.'] },
  jour: { jeune: ['On est {jour}, frérot, réveille-toi.'], courant: ['On est {jour}.'], ancien: ['Nous sommes {jour}, {p}.'] },
  compliment: { jeune: ['Ooh, arrête, tu vas me faire rougir.', 'Merci {g}, toi aussi t’es validé{e}.', 'T’as bon goût, je dis rien.'], courant: ['Oh, c’est gentil, merci !', 'Ça fait plaisir à entendre.', 'Toi aussi, tu es adorable.'], ancien: ['Comme c’est aimable, {p}.', 'On ne m’avait pas dit ça depuis longtemps.'] },
  insulte: { jeune: ['Wesh, tu parles à qui comme ça ?', 'Redis un peu pour voir ?', 'C’est toi {le} plus gros boloss, {g}.', 'Ok, t’es vraiment pas net{te}.'], courant: ['Pardon ? Surveille ton langage.', 'Alors là, c’est pas très malin.', 'Si c’est pour être désagréable, va voir ailleurs.'], ancien: ['Quelle insolence !', 'De mon temps, on avait des manières.', 'Je vais le dire à ta mère, {p}.'] },
  saoule: { jeune: ['C’est bon, j’te parle plus.', 'Bloqué. Ciao.'], courant: ['Stop. J’ai fini de discuter avec toi.', 'Non, là, c’est terminé.'], ancien: ['Je ne t’écoute plus.', 'Au revoir.'] },
  menace: { jeune: ['T’es sérieux là ? J’appelle du monde.', 'Ça c’est pas drôle du tout.'], courant: ['Ça, je ne l’accepte pas. Éloigne-toi.', 'Encore une phrase comme ça et j’appelle la police.'], ancien: ['Au secours ! Éloigne-toi tout de suite !'] },
  excuse: { jeune: ['Ça va, j’oublie. Mais recommence pas.', 'T’inquiète {g}, c’est bon.'], courant: ['D’accord, on passe à autre chose.', 'Excuses acceptées.'], ancien: ['Bon. Faute avouée est à moitié pardonnée.'] },
  fachee: { jeune: ['Hmm. Tu crois qu’un « désolé » ça suffit ?'], courant: ['Il faudra plus qu’un mot. Commence par rendre ce que tu as pris.'], ancien: ['Les excuses sans réparation, ça ne vaut rien.'] },
  merci: { jeune: ['De rien {g}.', 'Tranquille.'], courant: ['Avec plaisir.', 'De rien !'], ancien: ['Il n’y a pas de quoi, {p}.'] },
  bye: { jeune: ['Vas-y, à plus !', 'Ciao {g} !'], courant: ['À bientôt !', 'Bonne journée !'], ancien: ['Au revoir, {p}. Sois prudent{e}.'] },
  blague: { jeune: ['Pourquoi les plongeurs plongent en arrière ? Sinon ils tombent dans le bateau.', 'Un squelette rentre au café : « Une bière et une serpillière. »', 'C’est quoi un chat tombé dans un pot de peinture à Noël ? Un chat-peint de Noël.'], courant: ['Que dit une imprimante dans l’eau ? « J’ai papier ! »', 'Qu’est-ce qu’un crocodile qui surveille la cour ? Un sac à dents.', 'Deux puces sortent du cinéma : « On rentre à pied ou on prend un chien ? »'], ancien: ['Monsieur et madame Térieur ont des jumeaux : Alain et Alex.', 'Quel est le comble pour un électricien ? Ne pas être au courant.'] },
  gouts: { jeune: ['Dormir, manger, et recommencer.', 'Les trucs tranquilles, le son, les potes.'], courant: ['Les balades, un bon repas, les gens agréables.', 'Le calme du matin, avec un café.'], ancien: ['Mon jardin, la radio et les mots croisés.'] },
  jeu: { jeune: ['Grave, j’ai pas dormi à cause d’une partie hier.', 'Passe à la maison, j’te mets une raclée.'], courant: ['Un peu, le soir. Je perds souvent.', 'Les enfants m’ont appris. Je suis nul{n2}.'], ancien: ['Je joue à la belote. Les écrans, très peu pour moi.'] },
  sport: { jeune: ['Je fais du foot quand j’ai pas la flemme. Donc jamais.', 'Allez l’équipe du quartier !'], courant: ['Je dis que je vais me remettre à courir. Depuis deux ans.'], ancien: ['La marche, {p}. Tous les jours.'] },
  musique: { jeune: ['Du rap, à fond, dans les écouteurs.', 'En ce moment j’écoute toujours le même son.'], courant: ['Un peu de tout. Surtout en cuisinant.'], ancien: ['La chanson française. La vraie.'] },
  famille: { jeune: ['Ma daronne me demande où je suis toutes les heures.', 'Ça va, à part pour les corvées.'], courant: ['Tout le monde va bien, merci de demander.'], ancien: ['Les petits-enfants passent le dimanche. Ils mangent tout.'] },
  ami: { jeune: ['Grave, on est potes.', 'T’es déjà dans la team {g}.'], courant: ['Bien sûr qu’on est amis !', 'Avec plaisir, oui.'], ancien: ['Un ami de plus, ça ne se refuse pas.'] },
  drague: { jeune: ['Holà, doucement, on se connaît à peine.', 'T’es direct{e}, toi ! Non.'], courant: ['C’est flatteur, mais non, merci.', 'Oh ! Tu me mets mal à l’aise, là.', 'On va rester bons voisins, d’accord ?'], ancien: ['À mon âge ? Tu te moques de moi, {p} !'] },
  drague_jeune: { jeune: ['Euh non, moi je cherche juste des potes.', 'Laisse tomber ça, on reste camarades.'], courant: ['On reste camarades, d’accord ?'], ancien: ['On reste bons amis.'] },
  couple: { jeune: ['Non {g}, on se connaît pas assez.', 'Pas pour le moment, désolé{n2}.'], courant: ['Non, désolé{n2}. Restons amis.', 'On se connaît trop peu pour ça.'], ancien: ['Allons, sois sérieux{se} !'] },
  police: { jeune: ['J’ai rien vu, j’ai rien dit.', 'Évite de prendre des trucs, les flics rigolent pas.'], courant: ['Paie ce que tu prends, et tu seras tranquille.', 'La police ne traîne pas, dans le quartier.'], ancien: ['L’honnêteté, {p}, il n’y a que ça.'] },
  vacances: { jeune: ['J’rêve d’une île, sable et rien à faire.', 'Vivement les vacances, sérieux.'], courant: ['Il paraît que l’île du Lagon est magnifique.', 'Des vacances, ça ne me ferait pas de mal.'], ancien: ['La mer… ça fait des années.'] },
  aeroport_q: { jeune: ['La navette en face de chez toi, puis l’avion. 290 €, faut bosser {g}.'], courant: ['Prends la navette à l’arrêt en face de ton jardin. L’aller-retour coûte 290 €.'], ancien: ['La navette s’arrête près de chez toi, {p}. Compte 290 € le billet.'] },
  travail: { jeune: ['Va voir la boulangerie, la supérette ou la consigne à colis. Une fois par jour chacun.'], courant: ['La boulangère, la supérette et la consigne à colis cherchent du monde. Mets le tablier et c’est parti.'], ancien: ['Le travail ne manque pas : boulangerie, supérette, colis. Sur la place.'] },
  argent: { jeune: ['Frère, je suis à découvert.', 'T’as cru j’étais une banque ?'], courant: ['Désolé{n2}, je ne prête pas. Essaie un petit boulot sur la place.', 'J’ai tout juste de quoi faire les courses.'], ancien: ['Gagne-le, {p}, il aura meilleur goût.'] },
  rire: { jeune: ['Mdr, t’es trop.', 'Haha, grave.'], courant: ['Ha ha !', 'Content{n2} de te faire rire.'], ancien: ['Eh bien, on s’amuse.'] },
  oui: { jeune: ['Voilà, on est d’accord.', 'Trop bien.'], courant: ['Parfait !', 'Entendu.'], ancien: ['Bien.'] },
  non: { jeune: ['Comme tu veux.', 'Ok, tant pis.'], courant: ['Comme tu voudras.', 'D’accord.'], ancien: ['Soit.'] },
  nouveau: { jeune: ['Ah, bienvenue dans le coin !'], courant: ['Enchanté{n2} ! Bienvenue dans le quartier.'], ancien: ['Bienvenue, {p}. Ici, tout se sait.'] },
  bete: { jeune: ['Un robot ? Parle pour toi.', 'T’as trop dormi ou pas assez, toi ?'], courant: ['Drôle de question. Je me sens bien réel{le2}.'], ancien: ['Un quoi ? Je ne comprends rien à vos mots.'] },
  rien: { jeune: ['Hein ? J’ai pas capté.', 'Wesh, reformule, j’suis pas sûr{n2} d’avoir compris.', 'Euh… de quoi tu parles ?', 'Demande-moi autre chose {g}.'], courant: ['Pardon, je n’ai pas compris.', 'Tu peux le dire autrement ?', 'Là, tu m’as perdu{n2}.', 'Hmm, aucune idée. Autre chose ?'], ancien: ['Comment ? Parle plus simplement, {p}.', 'Je n’entends rien à ce que tu racontes.'] },
};

/** Ce que chacun aime, pour « tu aimes quoi ? ». */
export const GOUTS: Record<string, string> = {
  monique: 'Mon nain de jardin, mes rosiers et mon petit Adam.', karim: 'Les moteurs, le foot et discuter des heures.', lena: 'La nuit, les séries et qu’on me laisse dormir.', jules: 'La musique. Je joue jusqu’à ce que les voisins tapent au mur.', claire: 'Dessiner les vieux immeubles, au parc, le midi.', henri: 'Les nombres premiers et la pétanque.', linh: 'La photo. Tout le monde y passe, fais gaffe.',
  elise: 'L’odeur du pain à cinq heures du matin.', paul: 'Les maths, évidemment. Et les frites, mais chut.', omar: 'Bien nourrir les gens. Et les clients qui finissent leur assiette.', nora: 'Les rayons bien rangés et les prix ronds.', victor: 'Les beaux tissus et une couture bien droite.', helene: 'Les romans, et les élèves qui les lisent jusqu’au bout.', marc: 'L’histoire. Demande-moi une date, n’importe laquelle.',
  ines: 'Mes phasmes. Ils sont très calmes, eux.', adam: 'Les jeux vidéo et les gâteaux de mamie.', chloe: 'Mes écouteurs et le silence dans le car.', sofia: 'Danser et commérer un peu.', theo: 'Le foot et la pause de midi.',
};
