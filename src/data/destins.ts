// ATTENTION, SURPRISE : ce fichier raconte toute l'histoire à deux et ses fins. Le joueur ne veut pas les connaître avant d'y jouer.
// {a|b} : a si le joueur est un homme, b si c'est une femme.
export type Cles = Record<string, string>;
/** Une réponse reconnue : sa clé, les mots qui la trahissent, ce qu'on te répond. */
export type Choix = [cle: string, mots: RegExp, dit: string[]];
/** Un moment de la scène : ce qui est dit, puis (si besoin) ce qu'on attend de toi. */
export type Pas = { si?: (c: Cles) => boolean; dit?: string[]; cle?: string; choix?: Choix[]; /** On n'a pas compris : on redemande une fois, puis on prend `defaut`. */ flou?: string; defaut?: string; /** Phrase libre, gardée mot pour mot sous cette clé. */ libre?: string };
export type Fin = 'silence' | 'mensonge' | 'rupture' | 'cage' | 'quai' | 'amis' | 'ponton' | 'retour' | 'rester' | 'deux' | 'voeu';
export type Histoire = {
  /** Messages qui donnent rendez-vous, un par chapitre. */ msg: string[]; lapins: string[]; part: string; chapitres: Pas[][];
  /** Chapitre 5, quand la confiance manque. */ froid: Pas[]; billets: Pas[]; mer: { avant: string[]; voix: [nom: string, texte: string][]; apres: string[]; demande: string; muet: string; suite: Record<string, string[]>; oui: string[] };
  loin: string[]; revient: string; retour: Pas[]; encore: string[]; dejaDit: string; fins: Record<Fin, [titre: string, ...recit: string[]]>;
};

export const OUI = / (oui|ouais|ouai|yes|ok|okay|d accord|grave|carrement|bien sur|promis|je te (le )?(promets|jure)|je (te )?jure|avec plaisir|evidemment|volontiers|toujours|quand tu veux|allez|allons y|on y va|je viens|j arrive|je garde|je (ne )?dirai rien|je dis rien|tu peux compter sur moi|t inquiete|ca marche|vas y|pourquoi pas) /;
export const NON = / (non|nan|no|pas envie|jamais|bof|pas maintenant|plus tard|une autre fois|je peux pas|je ne peux pas|pas possible|pas sur|je sais pas) /;
const VIENS = / (je (viens|pars|viendrai|partirai) avec toi|je (te suis|t accompagne|te suivrai)|(partir|venir|vivre|aller la bas) avec toi|on (y va|part|partira|ira) (ensemble|tous les deux|a deux)|ensemble|tous les deux|emmene moi) /;
const RESTE = / (reste|rester|restes|(pars|parte|partes) pas|t en va(s)? pas|veux pas que tu|refuse|dis (leur )?non|garde moi|me laisse pas|m abandonne pas|besoin de toi|sans toi|tu vas me manquer) /;
const TOI = / (toi qui (vois|decides|choisis)|a toi de|c est ta vie|ton choix|ta decision|comme tu (veux|le sens)|choisis|decide|tu decides|ce que tu veux|tu as envie|tu en as envie|tu veux quoi|tu veux faire quoi|tu en penses quoi|ecoute toi|ton coeur) /;
const PARS = / (pars|vas y|va y|fonce|accepte|dis (leur )?oui|dis oui|y aller|tu dois|ton reve|tes reves|une chance|ta chance|l occasion|prends le|bravo|felicitations|genial|super|trop bien|heureux pour toi|heureuse pour toi|fier de toi|fiere de toi|oui) /;
const HONTE = / (oui|ouais|c est moi|c etait moi|j avoue|pardon|desole|desolee|excuse|excuse moi|je m excuse|je regrette|j aurais pas du|je lui ai dit|j ai parle|j ai dit|il fallait|j avais peur|je m inquietais|pour (t aider|toi|ton bien)) /;
const NIE = /^ (non|nan|jamais|quoi) | (pas moi|rien dit|aucune idee|n importe quoi|pourquoi moi) /;
const JURE = / (je (ne )?dirai rien|je dis rien|promis|(je|te) jure|je le garde|je garde|t inquiete|compter sur moi) /;
const SECRET = / (promis|j ai (promis|jure)|un secret|secret|je peux pas|je ne peux pas|peux rien (te )?dire|demande (lui|leur)|parle lui|c est pas a moi|pas a moi de|c est a (elle|lui) de|regarde pas|ca te regarde) /;
const RIEN = / (non|nan|rien|je sais rien|je sais pas|aucune idee|pas du tout|non rien) /;

const tenu = (c: Cles) => c.temoin !== 'dit';
const offre = (l: { viens: string[]; reste: string[]; toi: string[]; pars: string[] }): Choix[] => [['viens', VIENS, l.viens], ['reste', RESTE, l.reste], ['toi', TOI, l.toi], ['pars', PARS, l.pars]];

export const DESTINS: Record<string, Histoire> = {
  lena: {
    msg: ['T’es libre ? J’ai un truc un peu nul à te demander. Rien de grave. Enfin, je crois.', 'Salut, c’est Karim. Faut que je te parle de Léna. Je bouge pas, passe me voir.', 'Faut qu’on parle. Ce soir, si tu peux.', 'Il s’est passé un truc aujourd’hui. Un vrai truc. Viens, je veux pas l’écrire.', 'Ce soir. Pose pas de question, viens comme tu es.'],
    part: 'Tu pars ? Ah. Ok.',
    lapins: ['Je t’ai attendu{|e}. C’est pas grave. Demain, peut-être.', 'Encore raté. J’ai fini par parler à un pigeon. Il écoutait bien.', 'J’attends plus trop, tu sais. Je voulais juste que tu le saches.'],
    chapitres: [
      [
        { dit: ['T’es venu{|e}. Bon. Je t’avais dit que je dormais mal ?', 'C’est pas à cause des séries. Les séries, c’est pour pas entendre le silence.', 'Avant que je t’explique, à toi. C’est quoi, un truc que tu voudrais voir au moins une fois dans ta vie ?'], libre: 'mots' },
        { dit: ['Je le garde. Je suis douée pour garder les choses. Un peu trop, même.', 'Ma grand-mère, Odette, m’a laissé un message vocal. La veille de sa mort. Quarante-sept secondes.', 'Je l’ai jamais écouté. Tant que je l’écoute pas, il lui reste un truc à me dire. Tu comprends ?', 'Karim sait pas. Personne sait. Tu gardes ça pour toi ?'], cle: 'promesse', flou: 'Dis-moi juste : tu le gardes pour toi, ou pas ?', defaut: 'non',
          choix: [['oui', JURE, ['Merci. Je te crois.']], ['non', / (non|nan|je peux pas|pas promettre|promets pas|promets rien|devrais (lui )?(en )?parler|faut (lui |que tu )?(en )?parle|dis lui) /, ['Au moins, t’es franc{|he}. Je préfère ça à un faux oui.']], ['oui', OUI, ['Merci. Je respire un peu mieux, là.']]] },
      ],
      [
        { dit: ['Ah, te voilà. Je vais pas tourner autour du pot.', 'Hier, à quatre heures du matin, j’ai trouvé Léna assise par terre dans la cuisine. Le téléphone dans les mains, l’écran éteint.', 'Elle me dit que ça va. Elle ment très mal. Toi, tu sais quelque chose. C’est quoi ?'], cle: 'temoin', flou: 'Réponds-moi franchement. Tu sais ce qu’elle a ?', defaut: 'garde',
          choix: [['garde', SECRET, ['Un secret, donc. D’accord. Je respecte.', 'Alors reste près d’elle. C’est tout ce que je te demande.']], ['dit', / (grand mere|mamie|odette|message|vocal|repondeur|deuil|est morte|sa mort|quarante|47) /, ['Sa grand-mère… Elle m’a même pas dit qu’elle était partie.', 'Merci. T’as bien fait. Enfin, j’espère. Je vais faire attention à elle.']], ['menti', RIEN, ['Rien. D’accord. Si tu le dis.', 'Si jamais ça te revient, tu sais où j’habite.']], ['', / (oui|ouais|je sais|elle m a dit|elle m en a parle) /, ['Alors dis-moi. Je veux juste l’aider.']]] },
      ],
      [
        { si: (c) => !tenu(c), dit: ['Karim m’a fait un chocolat chaud ce matin. Il m’a dit : « Je suis désolé pour ta grand-mère. »', 'J’en avais parlé à une seule personne au monde.', 'C’est toi ?'], cle: 'aveu', flou: 'C’est une question simple. C’est toi qui lui as dit ?', defaut: 'nie',
          choix: [['nie', NIE, ['…D’accord.', 'Il m’avait déjà dit que c’était toi. Je voulais juste te laisser la chance de le dire.']], ['oui', HONTE, ['Merci de pas mentir. Je suis en colère, hein. Mais merci.', 'Et le chocolat était bon. Je déteste que le chocolat ait été bon.']]] },
        { si: (c) => c.aveu === 'nie', dit: ['Pourquoi t’as menti ?'], cle: 'pourquoi', flou: 'J’attends pas une excuse parfaite. Juste une vraie.', defaut: 'non', choix: [['oui', / (pardon|desole|desolee|excuse|excuse moi|je m excuse|je regrette|peur|honte|j ai panique|te perdre|te blesser|te faire (du )?mal|j aurais pas du|j aurais du) /, ['La peur. Ça, je connais.', 'Ça répare pas. Mais je t’entends.']], ['non', NON, ['Ok. Je crois que j’ai ma réponse.']]] },
        { si: (c) => c.temoin === 'garde', dit: ['Karim m’a tout raconté. Il t’a cuisiné{|e}, et t’as rien lâché.', 'Tu sais que personne avait jamais fait ça pour moi ?'] },
        { si: (c) => c.temoin === 'menti', dit: ['Karim m’a dit que tu savais rien. T’as menti pour moi.', 'C’est mal. Et ça m’a touchée. Les deux en même temps, c’est pénible.'] },
        { si: (c) => c.temoin === 'absent', dit: ['Karim t’a attendu{|e}, il paraît. Il s’inquiète pour moi. J’ai dit que j’allais bien.', 'Je mens très mal, tout le monde me le dit.'] },
        { si: (c) => c.pourquoi !== 'non', dit: ['Je vais l’écouter, ce message. Un jour. Mais pas seule. Et pas ici.', 'Quand j’étais petite, elle me réveillait pour voir la mer la nuit. Elle disait qu’à cette heure-là, la mer arrête de faire semblant.', 'Tu m’y emmènerais ?'], cle: 'mer', flou: 'C’est un oui, ou c’est un non ?', defaut: 'oui', choix: [['non', NON, ['T’as le droit. C’est mon histoire, après tout.']], ['oui', OUI, ['Fais attention, je vais te prendre au mot.']]] },
      ],
      [
        { dit: ['On m’a appelée. Une radio, sur la côte. Une toute petite, avec trois personnes et un chat.', 'Ils cherchent une voix pour la nuit. Pour parler à ceux qui dorment pas.', 'C’est tellement pour moi que c’en est ridicule.', 'Mais c’est loin d’ici. Loin de toi. Je dois répondre demain. Dis-moi quelque chose.'], cle: 'offre', flou: 'Non, vraiment. Tu veux que je fasse quoi ?', defaut: 'toi',
          choix: offre({ viens: ['Toi, tu lâcherais tout ? Comme ça ?', 'Dis pas des trucs pareils, je vais y croire. Laisse-moi la nuit.'], reste: ['T’as dit ça vite. J’aime bien que tu l’aies dit vite.', 'Et ça me fait peur, aussi. Laisse-moi la nuit.'], toi: ['C’est la réponse la plus gentille. Et la plus énervante.', 'Laisse-moi la nuit. De toute façon, je dors pas.'], pars: ['Tu me pousses vers la porte et tu souris. T’as les yeux qui brillent, je te signale.', 'Laisse-moi la nuit.'] }) },
      ],
      [],
    ],
    froid: [
      { si: (c) => c.offre === 'reste', dit: ['J’ai dit non à la radio. Pour toi.', 'Et ce matin, je t’en ai voulu. T’avais rien fait. Tu dormais, et je t’en voulais.', 'Si je reste comme ça, je vais finir par te détester. J’ai pas envie de te détester.', 'Alors on s’arrête là, tant qu’on s’aime bien. D’accord ?'], cle: 'adieu', flou: 'Dis juste quelque chose. N’importe quoi.', defaut: 'non', choix: [['non', NON, ['Je sais. Moi non plus, je veux pas.']], ['oui', OUI, ['Merci. T’as été doux{|ce}, tu sais. À ta façon.']]] },
      { si: (c) => c.offre === 'viens', dit: ['J’ai réfléchi à ce que t’as dit. Que tu partirais avec moi.', 'Je crois que tu cherches pas à me suivre. Je crois que tu cherches à partir. C’est pas pareil.', 'On n’est pas encore assez solides pour ça. Et je veux pas te perdre en route.', 'On peut redevenir ce qu’on était avant ? Deux personnes qui marchent sans savoir où ?'], cle: 'adieu', flou: 'Des amis, quoi. Des vrais. Tu veux bien ?', defaut: 'oui', choix: [['non', NON, ['Prends ton temps. Je serai sur le banc, comme d’habitude.']], ['oui', OUI, ['Alors c’est dit. Et je garde le droit de t’appeler à quatre heures du mat’.']]] },
      { dit: ['J’ai dit oui à la radio. Je pars demain, à la première heure.', 'J’ai attendu que tu dises un truc qui me donne envie de revenir. Je l’ai pas entendu.', 'C’est peut-être moi. J’écoute mal, tu sais bien. J’ai un message en retard.', 'Je vais pas te demander de m’attendre.'], cle: 'adieu', flou: 'Dis-moi au moins au revoir.', defaut: 'oui', choix: [['oui', / [a-z]/, ['Au revoir, toi.']]] },
    ],
    billets: [
      { si: (c) => c.mer === 'non', dit: ['Je sais, t’avais dit non pour la mer. J’ai quand même pris deux billets. Je suis comme ça.'] },
      { si: (c) => c.mer !== 'non', dit: ['Deux billets. Dernier avion. J’ai mis toutes mes économies, donc t’as intérêt à dire oui.'] },
      { dit: ['Je veux l’écouter ce soir. Avec toi. Au bord de l’eau.', 'Tu viens ?'], cle: 'billets', flou: 'L’avion attend pas. Tu viens ?', defaut: 'oui', choix: [['non', NON, ['…D’accord. Je vais y aller quand même, je crois.', 'Il faut que j’y aille.']], ['oui', OUI, ['Alors donne-moi la main, et cours.']]] },
    ],
    mer: {
      avant: ['Elle avait raison. La nuit, elle fait plus semblant.', 'Bon. Quarante-sept secondes. Tu restes là, hein ?'],
      voix: [['Odette', '« Allô ? Allô, ma puce, c’est mamie. »'], ['Odette', '« Je t’appelle pour rien. J’ai ouvert la fenêtre, et je regardais la mer. »'], ['Odette', '« Elle est toute noire, ce soir. Elle est belle. »'], ['Odette', '« Bon… comment on raccroche, déjà ? C’est lequel, le bouton ? »'], ['', '(Elle chantonne. Elle a oublié de raccrocher.)'], ['Odette', '« Dors, ma grande. Dors. Moi, je veille. »']],
      apres: ['…Elle avait rien à me dire.', 'Deux ans que j’ai peur d’un message où elle cherche le bouton pour raccrocher.', '« Moi, je veille. » T’as entendu ? C’est ça, une voix, la nuit. C’est juste ça.'],
      demande: 'Dis-moi une phrase, toi aussi. Une seule. Que je garde.', muet: 'Rien ? C’est bien aussi. Je garde le silence, alors. Celui-là, il est beau.',
      suite: {
        pars: ['Celle-là, je l’écouterai pas dans deux ans. Je l’ai déjà apprise.', 'Je vais dire oui à la radio. Et toi, tu vas rester ici, et tu vas laisser la fenêtre ouverte.', 'Je pars pas de toi. Je pars d’ici. C’est pas pareil, et je reviens.'],
        reste: ['Je la garde. Quarante-huitième seconde.', 'Je vais leur dire non, à la radio. Attends, fais pas cette tête. Je le fais pas pour toi.', 'Je voulais une voix dans le noir. J’en ai une à deux rues de chez moi.'],
        viens: ['Je la garde. Quarante-huitième seconde.', 'J’ai déjà appelé la radio, tu sais. J’ai dit : on est deux, ou c’est non.', 'Ils m’ont répondu qu’un micro, ça se branche partout. Même dans la chambre d’à côté.'],
      },
      oui: ['…Quoi ?', 'Répète pas. Répète pas, je l’ai entendu.', 'Oui. Sans robe, sans gâteau, sans tonton qui danse. Juste ça, là, maintenant. Oui.', 'La mer est témoin. Elle fait pas semblant.'],
    },
    loin: ['Première nuit d’antenne. Ma voix tremblait. J’ai dit : « Bonsoir, moi, je veille. » Et j’ai pensé à toi.', 'Un routier a appelé cette nuit. Il savait plus quoi se dire à lui-même. On a parlé une heure. Je crois que c’est ça, mon métier.{mots}', 'Il y a un silence entre deux chansons. Trois secondes. Je te le dédie tous les soirs, personne le sait.'],
    revient: 'Dis, elle est ouverte, ta fenêtre ? Parce que je suis en bas. Enfin, pas loin. Viens.',
    retour: [{ dit: ['Salut, toi.', 'Ils m’ont donné trois nuits par semaine. Les autres, je suis ici. J’ai négocié comme une lionne.', 'Et tu sais quoi ? Dans le train, j’ai dormi. Quatre heures. J’ai bavé sur un monsieur.', 'T’as laissé la fenêtre ouverte ?'], cle: 'fenetre', flou: 'La fenêtre. Ouverte ou pas ?', defaut: 'oui', choix: [['non', NON, ['Menteu{r|se}. Je l’ai vue d’ici.']], ['oui', / [a-z]/, ['Je le savais.']]] }],
    encore: ['On recommence ? …D’accord. Mais doucement. Et pour de vrai, cette fois.'], dejaDit: 'On se l’est déjà dit, au bord de l’eau. Tu veux que la mer se répète ?',
    fins: {
      silence: ['Trois secondes de blanc', 'Il n’y a pas eu de dispute. Pas de porte claquée.', 'Seulement des rendez-vous où elle était seule, et des soirs où tu avais autre chose.', 'À la radio, un silence de trois secondes, ça s’appelle un blanc. Au bout d’un moment, les gens changent de station.'],
      mensonge: ['Quarante-sept secondes', 'Elle ne t’en voulait pas d’avoir parlé.', 'Elle t’avait tendu une porte, toute petite, et tu as préféré le mur.', 'Le message est toujours dans son téléphone. Elle ne te dira jamais si elle l’a écouté.'],
      rupture: ['Raccrocher', 'Tu as trouvé le bouton, toi. Du premier coup.', 'Elle a hoché la tête, elle a remis sa capuche, et elle est rentrée à pied.', 'Cette nuit-là, la lumière est restée allumée chez Karim. Il a fait un chocolat chaud.'],
      cage: ['Pour toi', 'Tu lui as demandé de rester, et elle est restée.', 'Personne ne t’avait dit que ça pouvait être ça, perdre quelqu’un.', 'Sur la côte, une autre voix a pris la nuit. Léna l’écoute, parfois. Elle dit qu’elle est bien.'],
      quai: ['Première heure', 'Elle est partie avec un sac et un message jamais écouté.', 'Karim a trouvé sa clé sur la table, posée sur un paquet de chocolat.', 'Un soir, en cherchant une chanson, tu es tombé{|e} sur sa voix. Elle parlait à quelqu’un qui ne dormait pas.'],
      amis: ['Le banc', 'Ce n’est pas la fin que tu voulais. C’est peut-être la plus solide.', 'Elle t’appelle à quatre heures du matin, comme promis, pour te raconter la fin d’une série.', 'Vous marchez toujours sans savoir où. Vous arrivez toujours quelque part.'],
      ponton: ['La place d’à côté', 'Il y avait deux billets. Un seul a servi.', 'Elle a écouté le message au bout d’un ponton, à côté d’une place vide.', 'Elle ne t’a jamais raconté ce qu’il disait. Seulement que ça durait quarante-sept secondes, et que ce n’était pas triste.'],
      retour: ['Moi, je veille', 'Tu l’as laissée partir. C’est pour ça qu’elle est revenue.', 'Trois nuits par semaine, elle parle à ceux qui ne dorment pas.', 'Les autres nuits, elle dort. La fenêtre reste ouverte.'],
      rester: ['La quarante-huitième seconde', 'Elle est restée, et ce n’était pas pour te faire plaisir.', 'Elle a rangé le message d’Odette avec les photos, plus avec les peurs.', 'Le soir, elle lance encore une série. Elle s’endort avant le générique.'],
      deux: ['Un micro, ça se branche partout', 'Tu avais dit que tu partirais avec elle. Il a suffi que ce soit vrai.', 'La radio émet maintenant depuis une chambre de la rue des Tilleuls, avec des couvertures aux murs.', 'Si on écoute bien, entre deux chansons, on entend quelqu’un qui apporte le thé.'],
      voeu: ['La mer est témoin', 'Il n’y a pas eu d’invités, pas de papiers, pas de photo de groupe.', 'Il y a eu une phrase, un ponton, et quelqu’un qui a dit oui avant la fin de la vague.', 'Quelque part, Odette n’a toujours pas trouvé le bouton pour raccrocher.'],
    },
  },
  noah: {
    msg: ['T’as deux minutes ? J’ai un truc à te montrer. C’est mal dessiné, je te préviens.', 'Salut, c’est Karim. J’ai eu un drôle d’appel au garage, à propos de Noah. Passe me voir, je bouge pas.', 'On peut se voir ce soir ? Faut que je te demande quelque chose en face.', 'J’ai eu des nouvelles. De chez moi. Tu peux venir ?', 'Ce soir, tu fais rien. Enfin si, tu viens.'],
    part: 'Ah. Tu dois y aller. Pas de souci.',
    lapins: ['Je t’ai attendu{|e} un peu. J’ai peut-être mal expliqué le chemin. Ça m’arrive.', 'J’étais au bon endroit, cette fois. J’ai vérifié trois fois. Une autre fois, alors.', 'Je connais bien ce coin, maintenant. À force d’y attendre.'],
    chapitres: [
      [
        { dit: ['Voilà. C’est une carte de la ville. Je la dessine depuis que je suis arrivé, pour arrêter de me perdre.', 'Il me manque les coins importants. Les tiens.', 'Alors dis-moi : c’est quoi, un endroit ou un truc que tu voudrais voir au moins une fois dans ta vie ?'], libre: 'mots' },
        { dit: ['Je le note dans la marge. C’est pas en ville, mais une carte, ça peut déborder.', 'J’ai quelque chose dans la marge, moi aussi. Avant, avec mon frère Élias, on construisait des bateaux en bois. Un petit atelier, au bord de l’eau.', 'Un soir, j’ai oublié d’éteindre le poêle. Tout a brûlé. Personne n’a rien eu. Mais tout a brûlé.', 'Élias croit que c’est lui. Je suis parti sans lui dire que c’était moi. T’es la première personne à qui je le raconte. Tu le gardes pour toi ?'], cle: 'promesse', flou: 'Dis-moi juste : ça reste entre nous, ou pas ?', defaut: 'non',
          choix: [['oui', JURE, ['Merci. Je te crois.']], ['non', / (non|nan|je peux pas|pas promettre|promets pas|promets rien|devrais (lui )?(en )?parler|faut (lui |que tu )?(en )?(dire|dises|parle)|dis lui) /, ['Tu dis pas oui pour me faire plaisir. C’est rare. Merci.']], ['oui', OUI, ['Merci. Ça pèse moins lourd à deux, c’est idiot.']]] },
      ],
      [
        { dit: ['Ah, te voilà. Un type a appelé le garage ce matin. Élias, il s’appelle.', 'Il fait tous les garages et tous les cafés de la région. Il cherche son frère. Il avait la voix de quelqu’un qui dort pas.', 'Je lui ai dit que je rappellerais. Noah, il a un frère ? Tu sais ce qui s’est passé ?'], cle: 'temoin', flou: 'Réponds-moi franchement. Tu sais quelque chose ?', defaut: 'garde',
          choix: [['garde', SECRET, ['Donc il y a quelque chose. D’accord. C’est pas à toi de le dire, je comprends.', 'Je rappellerai Élias pour lui dire que son frère va bien. Rien de plus.']], ['dit', / (feu|brule|incendie|poele|atelier|bateau|bateaux|a cause de lui|c est lui qui|c est sa faute|c est noah qui) /, ['Le poêle… Et l’autre qui croit que c’est sa faute, depuis tout ce temps.', 'Je vais le rappeler. Il a le droit de savoir. Merci de me l’avoir dit.']], ['menti', RIEN, ['Rien. D’accord. Je lui dirai que je sais pas, alors.', 'Mais il rappellera. Les gens comme ça, ils rappellent.']], ['', / (oui|ouais|je sais|il m a dit|il m en a parle|il a un frere) /, ['Alors dis-moi ce qui s’est passé. Ce type me fait de la peine.']]] },
      ],
      [
        { si: (c) => !tenu(c), dit: ['Élias m’a laissé un message. Il avait mon numéro. Il savait pour le poêle.', 'J’en avais parlé à une seule personne au monde.', 'C’est toi ?'], cle: 'aveu', flou: 'Je veux juste savoir. C’est toi qui l’as dit ?', defaut: 'nie',
          choix: [['nie', NIE, ['…D’accord.', 'Karim m’avait déjà dit que ça venait de toi. J’espérais juste l’entendre de ta bouche.']], ['oui', HONTE, ['Merci. De pas m’avoir fait ça en plus.', 'Je t’en veux. Et ce soir, pour la première fois depuis des mois, j’ai entendu la voix de mon frère. Débrouille-toi avec ça. Moi, j’essaie.']]] },
        { si: (c) => c.aveu === 'nie', dit: ['Pourquoi tu mens ? Je l’ai fait pendant des mois. Je sais à quoi ça ressemble.'], cle: 'pourquoi', flou: 'J’attends pas une belle phrase. Juste une vraie.', defaut: 'non', choix: [['oui', / (pardon|desole|desolee|excuse|excuse moi|je m excuse|je regrette|peur|honte|j ai panique|te perdre|te blesser|te faire (du )?mal|j aurais pas du|j aurais du) /, ['La peur. Oui. Je suis parti à cause d’elle, moi.', 'Ça efface rien. Mais je t’entends.']], ['non', NON, ['Alors on est deux à être partis. Toi sans bouger.']]] },
        { si: (c) => c.temoin === 'garde', dit: ['Karim m’a raconté. Il t’a posé la question en face, et t’as rien dit.', 'J’ai passé des mois à croire que personne pouvait porter ça avec moi.'] },
        { si: (c) => c.temoin === 'menti', dit: ['Karim m’a dit que tu savais rien. T’as menti pour moi.', 'J’aurais préféré que t’aies pas à le faire. C’est ma faute, ça aussi.'] },
        { si: (c) => c.temoin === 'absent', dit: ['Karim t’a attendu{|e}. Élias a appelé son garage. Il me cherche.', 'Tout le monde attend quelqu’un, en ce moment.'] },
        { si: (c) => c.pourquoi !== 'non', dit: ['J’ai une lettre d’Élias. Elle est arrivée avant que je parte. Je l’ai jamais ouverte.', 'Nos bateaux, on les essayait la nuit. Sur l’eau noire, on entend tout de suite si le bois va tenir.', 'Je voudrais l’ouvrir là. Au bord de la mer, la nuit. Tu viendrais avec moi ?'], cle: 'mer', flou: 'C’est un oui, ou c’est un non ?', defaut: 'oui', choix: [['non', NON, ['Je comprends. C’est ma lettre, après tout.']], ['oui', OUI, ['Je note ça sur la carte. Au crayon. Pour l’instant.']]] },
      ],
      [
        { dit: ['Élias reconstruit l’atelier. Au même endroit. Il a déjà monté les murs.', 'Il cherche quelqu’un pour les coques. Il a écrit : « Je prends que les gens qui savent où est le poêle. »', 'C’est tout ce que je sais faire de bien. Et c’est loin d’ici. Loin de toi.', 'Il attend ma réponse demain. Dis-moi quelque chose.'], cle: 'offre', flou: 'Non, vraiment. Tu veux que je fasse quoi ?', defaut: 'toi',
          choix: offre({ viens: ['Tu quitterais tout ? En deux semaines, comme moi ?', 'Dis pas ça trop fort, je serais capable de te croire. Laisse-moi la nuit.'], reste: ['Personne m’avait jamais demandé de rester. Nulle part.', 'Je sais pas quoi faire de ça. Laisse-moi la nuit.'], toi: ['J’ai l’habitude de me tromper de rue, tu sais. Et là, tu me laisses le plan.', 'Laisse-moi la nuit.'], pars: ['T’as dit ça sans trembler. Ta main, elle, elle tremble un peu.', 'Laisse-moi la nuit.'] }) },
      ],
      [],
    ],
    froid: [
      { si: (c) => c.offre === 'reste', dit: ['J’ai dit non à Élias. Parce que tu me l’as demandé.', 'Et depuis, je regarde ma carte, et je vois que des murs.', 'J’ai fui un endroit parce que j’avais honte. Je veux pas rester dans un autre parce que j’ai peur de te faire du mal.', 'Je crois qu’il faut qu’on s’arrête. Tu comprends ?'], cle: 'adieu', flou: 'Dis juste quelque chose. N’importe quoi.', defaut: 'non', choix: [['non', NON, ['Moi non plus, je comprends pas tout. Mais je le sens.']], ['oui', OUI, ['Merci. Tu m’as appris les rues d’ici. Ça, je l’oublierai pas.']]] },
      { si: (c) => c.offre === 'viens', dit: ['J’ai repensé à ce que t’as dit. Que tu partirais avec moi.', 'Je suis parti en deux semaines, une fois. Je sais ce que c’est, suivre une envie pour pas regarder le reste.', 'On n’est pas prêts. Et toi, tu mérites mieux qu’une fuite à deux.', 'On peut redevenir amis ? Des bons ?'], cle: 'adieu', flou: 'Des amis. Des vrais. Tu veux bien ?', defaut: 'oui', choix: [['non', NON, ['Prends ton temps. Je serai près de la fontaine, tu connais le chemin.']], ['oui', OUI, ['Alors c’est dit. Et tu restes sur la carte. À l’encre.']]] },
      { dit: ['J’ai dit oui à Élias. Je pars demain matin.', 'J’ai cherché, sur ma carte, la rue qui me ferait revenir ici. Je l’ai pas trouvée.', 'C’est peut-être moi. Je lis mal les cartes, tu sais bien.', 'Je te demande pas de m’attendre.'], cle: 'adieu', flou: 'Dis-moi au moins au revoir.', defaut: 'oui', choix: [['oui', / [a-z]/, ['Au revoir, toi.']]] },
    ],
    billets: [
      { si: (c) => c.mer === 'non', dit: ['Je sais, t’avais dit non pour la mer. J’ai pris deux billets quand même. Au cas où je me serais trompé de réponse.'] },
      { si: (c) => c.mer !== 'non', dit: ['Deux billets. Dernier avion. Et j’ai même repéré la porte d’embarquement.'] },
      { dit: ['J’ai la lettre dans la poche. Je veux l’ouvrir ce soir, avec toi. Au bord de l’eau.', 'Tu viens ?'], cle: 'billets', flou: 'Il part dans pas longtemps, l’avion. Tu viens ?', defaut: 'oui', choix: [['non', NON, ['…D’accord. Je vais y aller quand même, je crois.', 'Il faut que j’arrête de reporter.']], ['oui', OUI, ['Alors on court. Et pour une fois, c’est moi qui connais le chemin.']]] },
    ],
    mer: {
      avant: ['Écoute. On entend le bois du ponton travailler. Il tient bien, celui-là.', 'Bon. La lettre. Reste à côté, s’il te plaît.'],
      voix: [['Élias', '« Noah. J’écris mal, tu le sais, alors je fais court. »'], ['Élias', '« Le poêle, c’était toi. Je l’ai su le lendemain. J’ai retrouvé ta tasse, posée dessus. »'], ['Élias', '« J’ai rien dit. J’attendais que tu me le dises, et j’attendais trop fort. »'], ['', '(Il s’arrête de lire. Il reprend.)'], ['Élias', '« Des murs, ça se remonte. Un frère, je sais pas faire. »'], ['Élias', '« Reviens quand tu veux. Ou reviens pas, mais écris. J’ai gardé la tasse. »']],
      apres: ['…Il savait. Depuis le premier jour, il savait.', 'J’ai traversé le pays pour fuir quelqu’un qui m’en voulait même pas.', 'Et tu veux que je t’avoue un dernier truc ? Le jour où on s’est parlé, je m’étais pas trompé de rue. J’étais passé trois fois, exprès. Je savais pas quoi te dire.'],
      demande: 'Dis-moi une phrase. Une seule. Je l’écris sur la carte, à l’encre.', muet: 'Rien ? Alors je dessine juste une croix. Ici. Je saurai ce que ça veut dire.',
      suite: {
        pars: ['Je l’écris tout de suite. Juste à côté de la mer.', 'Je vais aller remonter ces murs avec lui. Et toi, tu gardes la carte.', 'Comme ça, je suis obligé de revenir. Sans elle, je me perds.'],
        reste: ['Je l’écris tout de suite. Juste à côté de la mer.', 'Je vais appeler Élias. Pour lui parler, enfin. Et pour lui dire que je reste ici.', 'C’est pas toi qui me retiens. C’est la première fois que je suis quelque part exprès.'],
        viens: ['Je l’écris tout de suite. Juste à côté de la mer.', 'J’ai déjà appelé Élias, cet après-midi. J’ai dit : on est deux, ou c’est non.', 'Il a rigolé. Il a dit qu’une coque, ça se dessine de n’importe où, et qu’il enverrait le bois.'],
      },
      oui: ['…Attends. Tu viens de dire ça pour de vrai ?', 'J’ai plus de place sur la carte, moi. Je vais devoir l’écrire en travers de tout.', 'Oui. Sans costume, sans discours, sans rien. Juste ici, maintenant. Oui.', 'Et cette fois, je suis dans la bonne rue.'],
    },
    loin: ['Bien arrivé. Élias m’a pas dit bonjour, il m’a tendu un marteau. C’est comme ça qu’il pleure.', 'Première planche posée aujourd’hui. Droite, en plus.{mots}', 'On a un poêle neuf. On est deux à vérifier qu’il est éteint. Trois avec toi : je te le dis tous les soirs dans ma tête.'],
    revient: 'Question bête : j’ai retrouvé le chemin sans la carte. Tu viens vérifier que je suis au bon endroit ?',
    retour: [{ dit: ['Salut, toi.', 'Le premier bateau flotte. Élias a pleuré, il dit que c’est la sciure.', 'Je descendrai l’aider quand il aura besoin. Mais j’habite ici. Je l’ai dit à voix haute, dans le train. Ça sonnait juste.', 'T’as gardé la carte ?'], cle: 'fenetre', flou: 'La carte. Tu l’as gardée ?', defaut: 'oui', choix: [['non', NON, ['Menteu{r|se}. Elle dépasse de ta poche.']], ['oui', / [a-z]/, ['Alors rajoute une croix. Ici.']]] }],
    encore: ['On recommence ? …D’accord. Mais au crayon, d’abord. On repassera à l’encre.'], dejaDit: 'C’est déjà écrit en travers de toute la carte. Mais tu peux le redire.',
    fins: {
      silence: ['La rue d’à côté', 'Personne n’a crié. Personne n’est vraiment parti.', 'Il t’attendait à un endroit, et tu étais toujours dans la rue d’à côté.', 'Un jour, il a gommé une croix sur sa carte. Très doucement, pour ne pas trouer le papier.'],
      mensonge: ['Le poêle', 'Il avait fui un mensonge. Il en a reconnu un autre.', 'Il ne t’en voulait pas d’avoir parlé. Il t’en voulait de l’avoir laissé seul avec la vérité.', 'La lettre est toujours fermée, dans sa poche.'],
      rupture: ['Hors de la carte', 'Tu l’as dit simplement, et il a hoché la tête.', 'Il est reparti vers la fontaine. Il ne s’est pas trompé de rue.', 'C’est à ça que tu as compris qu’il connaissait la ville, maintenant. C’est toi qui la lui avais apprise.'],
      cage: ['Que des murs', 'Tu lui as demandé de rester, et il est resté.', 'Il avait déjà quitté un endroit par honte. Il a refusé de rester dans un autre par peur.', 'Sur le banc de la place, il écoute encore la fontaine. Tu passes par une autre rue.'],
      quai: ['Première planche', 'Il est parti avec un sac et une lettre fermée.', 'Il a laissé la carte à Karim, au garage. Ta maison est entourée deux fois.', 'Il paraît qu’un bateau porte un drôle de nom, là-bas. Personne ne sait d’où il vient. Toi, si.'],
      amis: ['À l’encre', 'Ce n’est pas la fin que tu voulais. C’est peut-être la plus solide.', 'Il t’envoie encore des photos de rues, avec un point d’interrogation.', 'Tu réponds toujours « à gauche ». C’est toujours à droite. Ça vous fait toujours rire.'],
      ponton: ['La place d’à côté', 'Il y avait deux billets. Un seul a servi.', 'Il a lu la lettre au bout d’un ponton, à côté d’une place vide.', 'Il a appelé son frère juste après. Il t’en a parlé, plus tard, comme on parle d’un pays où l’autre n’est jamais allé.'],
      retour: ['Sans la carte', 'Tu l’as laissé partir. C’est pour ça qu’il est revenu.', 'Là-bas, un bateau flotte, et deux frères se disputent pour savoir qui éteint le poêle.', 'Ici, il ne se perd plus. Il fait semblant, parfois, pour que tu lui prennes la main.'],
      rester: ['Quelque part, exprès', 'Il est resté, et ce n’était pas pour te faire plaisir.', 'Il appelle Élias tous les dimanches. Ils ne savent pas quoi se dire, alors ils parlent de bois.', 'La carte est finie. Il en commence une autre, avec moins de rues et plus de croix.'],
      deux: ['On est deux, ou c’est non', 'Tu avais dit que tu partirais avec lui. Il a suffi que ce soit vrai.', 'Le bois arrive par camion, avec des mots d’Élias écrits dessus au crayon.', 'Dans la rue des Tilleuls, ça sent la sciure. Les voisins ont arrêté de demander pourquoi.'],
      voeu: ['En travers de tout', 'Il n’y a pas eu d’invités, pas de papiers, pas de photo de groupe.', 'Il y a eu une phrase, un ponton, et quelqu’un qui a dit oui sans se tromper de rue.', 'Sur la carte, on ne lit plus les noms. On lit seulement ce que vous vous êtes dit.'],
    },
  },
};

/** Le récit de fin : ce que TU as fait, puis la fin. */
export function recit(nom: string, elle: boolean, c: Cles, lapins: number, jour: string, fin: string[], phrase: boolean): string[] {
  const Il = elle ? 'Elle' : 'Il', L = [`${nom} et toi, ça a commencé un ${jour.toLowerCase()}.`];
  if (c.mots) L.push(`Un soir, tu lui as dit ce que tu voulais voir un jour : « ${c.mots} ».`);
  if (c.temoin === 'garde') L.push(`Quand on t’a demandé son secret, tu n’as rien dit. ${Il} l’a su.`); else if (c.temoin === 'dit') L.push(c.pourquoi === 'non' ? 'Tu as confié son secret, et tu l’as nié jusqu’au bout.' : c.aveu === 'nie' ? 'Tu as confié son secret, et tu ne l’as pas avoué tout de suite.' : c.aveu ? 'Tu as confié son secret, et tu l’as reconnu en face.' : 'Tu as confié son secret.'); else if (c.temoin === 'menti') L.push(`Tu as menti pour ${elle ? 'la' : 'le'} protéger.`);
  if (c.offre) L.push({ reste: `Tu lui as demandé de rester.`, pars: `Tu lui as dit de partir.`, toi: `Tu l’as laissé${elle ? 'e' : ''} choisir.`, viens: `Tu lui as dit que tu partirais aussi.` }[c.offre]!);
  if (lapins === 1) L.push(`${Il} t’a attendu${c.fille ? 'e' : ''} une fois, pour rien.`); else if (lapins > 1 && lapins < 3) L.push(`Tu n’es pas venu${c.fille ? 'e' : ''}, deux fois.`);
  if (phrase && c.phrase) L.push(`Au bout du ponton, tu as dit : « ${c.phrase.replace(/[.\s]+$/, '')} ». ${Il} l’a gardée.`);
  return [...L, ...fin];
}
