// Les nouveaux visages : des habitants qui disent des phrases préparées. Ils ne passent pas par l'IA et ne sont pas dans `npcs` (on ne leur écrit pas).
// Tous adultes. Affichés et animés seulement près du joueur, pour ne pas alourdir le jeu.
import * as THREE from 'three';
import { Character } from '../entities/character';
import type { Game } from '../game';
import { Causeur } from './causeurs';

type Fiche = { id: string; nom: string; avatar: string; haut: string; bas: string; taille: number; heures: [number, number]; ou: (g: Game) => THREE.Vector3; face: number; phrases: string[]; /** Ce qui se passe après sa phrase (guichet). */ suite?: (g: Game) => void; mot?: string };
const chez = (id: string) => (g: Game) => g.homes.of(id).spots.find((s) => s.id === 'causer-a')!.pos;
const poste = (id: string, n: number) => (g: Game) => g.town.places.posts[id].way[n];
const lieu = (id: string) => (g: Game) => g.town.places.spots[id].clone(); /** La conseillère : elle regarde avec toi les métiers. */
const hall = (x: number, z: number) => () => new THREE.Vector3(x, 0, z);

const FICHES: Fiche[] = [
  { id: 'jeanne', nom: 'Jeanne', avatar: 'Female_Adult_04', haut: '#8d5a6a', bas: '#3a3d46', taille: 0.97, heures: [8, 23], ou: chez('a4'), face: Math.PI / 2, phrases: ['Entre, entre. Attention, je viens de passer la serpillière.', 'D’ici on voit toute la place. C’est pour ça que je monte trois étages.', 'Ma plante a soif, moi aussi. Une seule de nous deux sera arrosée.', 'La boulangère met trop de sel dans son pain. Ne lui dis pas que je l’ai dit.'] },
  { id: 'david', nom: 'David', avatar: 'Male_Adult_16', haut: '#3f5a70', bas: '#2b2e35', taille: 0.99, heures: [7, 23], ou: chez('a5'), face: Math.PI / 2, phrases: ['J’ai monté ce canapé tout seul. Mon dos s’en souvient encore.', 'Je cherche ma deuxième chaussette depuis mardi.', 'Le soir, on entend la fontaine d’ici. Ça m’endort.', 'Tu sais cuisiner ? Moi, je sais commander.'] },
  { id: 'aicha', nom: 'Aïcha', avatar: 'Female_Adult_15', haut: '#c07a48', bas: '#35383f', taille: 0.98, heures: [7, 23], ou: chez('b4'), face: Math.PI / 2, phrases: ['Salut voisin ! Tu tombes bien, j’allais faire du thé.', 'Je viens d’emménager. La moitié de mes cartons me regarde encore.', 'Le marché, c’est tôt le matin ou rien.', 'J’ai un entretien demain. Souhaite-moi bonne chance.'] },
  { id: 'louis', nom: 'Louis', avatar: 'Male_Adult_12', haut: '#4f6b45', bas: '#4a4640', taille: 0.98, heures: [9, 22], ou: chez('b5'), face: Math.PI / 2, phrases: ['Trois étages à pied. Voilà mon sport de l’année.', 'J’apprends la guitare. Les voisins apprennent la patience.', 'Si le facteur passe, dis-lui que je suis là.', 'Il fait bon chez moi, non ? Ne touche pas au radiateur.'] },
  { id: 'oceane', nom: 'Océane', avatar: 'Female_Adult_11', haut: '#2f6b45', bas: '#3a3d46', taille: 0.99, heures: [8, 20], ou: poste('rayon', 3), face: 0, phrases: ['J’étais venue pour du lait. J’ai un panier plein et pas de lait.', 'Les pommes sont belles aujourd’hui.', 'Passe devant, j’hésite entre deux paquets de pâtes depuis dix minutes.'] },
  { id: 'bernard', nom: 'Bernard', avatar: 'Male_Adult_03', haut: '#8a5a22', bas: '#2f3237', taille: 0.98, heures: [6, 19], ou: poste('boulangerie', 3), face: Math.PI / 2, phrases: ['Ça sent le pain chaud. Je reste cinq minutes de plus.', 'Une baguette, pas trop cuite. Tous les jours la même bataille.', 'Les tartelettes me font de l’œil. Je résiste. Mal.'] },
  { id: 'sami', nom: 'Sami', avatar: 'Male_Adult_04', haut: '#24434f', bas: '#3d5a80', taille: 0.98, heures: [10, 20], ou: poste('mode', 3), face: -Math.PI / 2, phrases: ['Tu crois que cette couleur me va ? Mens si tu veux.', 'Ici tout est joli, sauf l’étiquette du prix.', 'Je cherche une veste. J’en ai déjà six.'] },
  { id: 'agnes', nom: 'Agnès', avatar: 'Female_Adult_13', haut: '#6b2f2a', bas: '#2c2f36', taille: 0.98, heures: [11.5, 23], ou: (g) => g.town.places.spots['resto-salle'], face: -Math.PI / 2, phrases: ['J’attends une table. Et mon ami, qui a toujours du retard.', 'Prends le plat du jour, crois-moi.', 'La dernière fois, j’ai repris du dessert. Deux fois.'] },
  { id: 'julien', nom: 'Julien', avatar: 'Male_Adult_17', haut: '#2f5d8a', bas: '#33363d', taille: 0.99, heures: [8, 18], ou: poste('biblio', 4), face: -Math.PI / 2, phrases: ['J’ai repris les cours à vingt-huit ans. Les maths, elles, n’ont pas changé.', 'Chut, je révise. Enfin, j’essaie.', 'Si tu as compris les intervalles, explique-moi.'] },
  { id: 'rosa', nom: 'Rosa', avatar: 'Female_Adult_14', haut: '#b8485a', bas: '#3a3d46', taille: 0.96, heures: [8, 21], ou: hall(79.7, 14), face: 0, phrases: ['Le courrier n’est pas encore passé.', 'Monte doucement, les marches glissent.', 'On a des nouveaux au deuxième. Va dire bonjour !'] },
  { id: 'nathalie', nom: 'Nathalie', avatar: 'Female_Adult_05', haut: '#2f5d6b', bas: '#2b2e35', taille: 0.98, heures: [7, 21], ou: lieu('emploi-accueil'), face: Math.PI, mot: 'Voir les métiers avec Nathalie', suite: (g) => g.agence.ouvre(), phrases: ['Bonjour ! On regarde les métiers ensemble ?', 'Prends ton temps, rien n’est définitif.', 'Va voir les commerçants de la place : certains cherchent quelqu’un pour leur site.', 'Le premier mois, on rame tous. Après, ça vient.'] },
  { id: 'didier', nom: 'Didier', avatar: 'Male_Adult_10', haut: '#6b5a3f', bas: '#33363d', taille: 0.99, heures: [8, 19], ou: lieu('emploi-visiteur'), face: Math.PI / 2, phrases: ['J’étais facteur vingt ans. J’hésite avec la cuisine, maintenant.', 'Développeur… Il faut être bon en maths ? On me dit que non.', 'Un artisan bien organisé ne manque jamais de travail, à ce qu’il paraît.'] },
  { id: 'solange', nom: 'Solange', avatar: 'Female_Adult_17', haut: '#e6ecec', bas: '#2f7f72', taille: 0.97, heures: [7, 21], ou: lieu('cabinet-accueil'), face: Math.PI / 2, phrases: ['Bonjour. Le médecin a un peu de retard, comme d’habitude.', 'Si c’est grave, on n’attend pas : on appelle le 15.', 'Vous avez votre carte Vitale ?', 'Lavez-vous les mains en entrant. Et en sortant.'] },
  { id: 'gerard', nom: 'Gérard', avatar: 'Male_Adult_14', haut: '#7a4a4a', bas: '#3a3d46', taille: 0.97, heures: [8, 19], ou: lieu('cabinet-visiteur'), face: Math.PI, phrases: ['Je viens pour mon genou. Et pour discuter, un peu.', 'Les magazines ont dix ans. Moi aussi, j’ai l’impression.', 'J’ai regardé mes symptômes sur internet. Mauvaise idée.'] },
];

const ROLES: Record<string, string> = { nathalie: 'Tu es conseillère à la Maison de l’emploi des Tilleuls : tu aides à choisir un métier.', didier: 'Tu cherches un nouveau métier à la Maison de l’emploi.', solange: 'Tu es secrétaire au cabinet médical.', gerard: 'Tu attends ton tour au cabinet médical.', bernard: 'Tu es un habitué de la boulangerie.', oceane: 'Tu fais tes courses à la supérette.', sami: 'Tu regardes les vêtements à la boutique.', agnes: 'Tu attends une table au restaurant Le Tilleul.', julien: 'Tu reprends tes études et tu révises à la bibliothèque.' };

export class Figurants {
  private L: { f: Fiche; c: Character; n: number; who: { char: Character; hidden: boolean; p: { name: string }; mem: { talks: number } } }[] = [];
  constructor(private g: Game) {
    for (const f of FICHES) {
      const c = new Character(g.assets, { avatar: f.avatar, top: f.haut, bottom: f.bas, height: f.taille }); const p = f.ou(g); c.root.position.copy(p); c.root.rotation.y = f.face; c.root.visible = false; c.update(0); g.view.scene.add(c.root);
      const e = { f, c, n: 0, who: { char: c, hidden: true, p: { name: f.nom }, mem: { talks: 1 } } }; this.L.push(e);
      const aim = p.clone().setY(p.y + 1.2); new Causeur(g, { id: 'fig-' + f.id, nom: () => f.nom, avatar: f.avatar, pitch: f.avatar.startsWith('Female') ? 210 : 125, pos: () => c.root.position, aim, char: c, visible: () => !e.who.hidden, mots: f.phrases, role: () => (ROLES[f.id] ?? 'Tu habites la ville des Tilleuls.') });
      g.things.add({ id: 'voisin-bonjour-' + f.id, pos: aim, reach: 2, sight: false, label: () => (e.who.hidden || !g.player.free ? null : f.mot ?? 'Parler à ' + f.nom), use: () => { if (f.suite) setTimeout(() => { if (g.mode === 'play' && g.player.free) f.suite!(g); }, 1300); c.visage.parle = 1.6; g.needs.add('social', 12); g.defis.parle(f.id); g.voix.tais(); g.voix.avec(f.id); const t = f.phrases[e.n++ % f.phrases.length]; g.hud.bubble(e.who, t); g.voix.parle({ id: f.id, pitch: f.avatar.startsWith('Female') ? 225 : 125, femme: f.avatar.startsWith('Female') }, t, 0); } });
    }
  }
  update(dt: number) {
    const P = this.g.player.pos, h = this.g.clock.hour;
    for (const e of this.L) {
      const r = e.c.root, q = r.position, dx = P.x - q.x, dz = P.z - q.z, d = Math.hypot(dx, dz), v = h >= e.f.heures[0] && h < e.f.heures[1] && d < 18 && Math.abs(P.y - q.y) < 2.6;
      r.visible = v; e.who.hidden = !v; if (!v) continue;
      const but = d < 3 ? Math.atan2(dx, dz) : e.f.face, ecart = Math.atan2(Math.sin(but - r.rotation.y), Math.cos(but - r.rotation.y)); r.rotation.y += ecart * Math.min(1, dt * 4); e.c.update(dt);
    }
  }
}
