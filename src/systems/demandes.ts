// Ce qu'on peut demander aux habitants par écrit, et qu'ils font vraiment : donner (argent, objets, habits), suivre, attendre, partir, emmener.
import { habit, type Tenue } from '../entities/habits';
import type { Npc } from '../entities/npc';
import type { Game } from '../game';

/** Ce que chacun a sur lui ou chez lui (noms du catalogue des magasins). */
const POCHES: Record<string, string[]> = {
  linh: ['Croissant', 'Baguette', 'Tartelette'], omar: ['Chocolat', 'Pomme', 'Limonade'], elise: ['Tartelette', 'Jus d’orange'], monique: ['Biscuits', 'Confiture', 'Miel'], henri: ['Pomme', 'Biscuits'], victor: ['Sardines', 'Pomme'], karim: ['Eau', 'Bananes'], ines: ['Pomme', 'Avocat'],
  adam: ['Chocolat', 'Biscuits'], chloe: ['Mouchoirs', 'Compote'], jules: ['Chocolat', 'Limonade'], sofia: ['Pomme', 'Jus de pomme'], claire: ['Thé vert', 'Biscuits'], paul: ['Café', 'Chocolat'], nora: ['Mouchoirs', 'Biscuits'], lena: ['Café', 'Yaourt'], noah: ['Eau', 'Bananes'],
};
const OBJETS: [RegExp, string][] = [[/croissant/, 'Croissant'], [/baguette|pain/, 'Baguette'], [/pomme/, 'Pomme'], [/chocolat/, 'Chocolat'], [/biscuit|gateau/, 'Biscuits'], [/eau|boire|soif/, 'Eau'], [/manger|faim|bouffe|gouter|bonbon/, ''], [/quelque chose|un truc|cadeau|un objet/, '']];
/** Mots qui désignent un habit → emplacement, et pièce du catalogue (homme, femme). */
const HABITS_MOTS: [RegExp, keyof Tenue, string, string][] = [
  [/doudoune|veste|blouson|manteau/, 'veste', 'h_doudoune', 'f_hoodie_marine'], [/pull|sweat|hoodie|capuche/, 'haut', 'h_sweat_gris', 'f_hoodie_rose'], [/chemise/, 'haut', 'h_chemise', 'f_tee_blanc'], [/t shirt|tee shirt|tshirt|maillot|haut/, 'haut', 'h_tee_noir', 'f_tee_blanc'], [/robe/, 'haut', 'h_chemise', 'f_robe'],
  [/jupe/, 'bas', 'h_short', 'f_jupe'], [/short/, 'bas', 'h_short', 'f_jupe'], [/jean/, 'bas', 'h_jogging', 'f_jean'], [/pantalon|jogging/, 'bas', 'h_jogging', 'f_jogging'], [/chaussure|basket|sandale|talon|sneaker/, 'pieds', 'h_baskets', 'f_baskets'], [/habit|vetement|fringue|sape|tenue/, 'haut', 'h_sweat_blanc', 'f_hoodie_rose'],
];
/** Ce qu'un des deux personnages remet quand il donne une pièce (il n'est jamais en sous-vêtements). */
const RECHANGE: Record<string, string[]> = { 'h:haut': ['h_tee_blanc', 'h_tee_noir'], 'h:bas': ['h_jogging', 'h_short'], 'h:pieds': ['h_pieds'], 'f:haut': ['f_tee_blanc', 'f_brassiere'], 'f:bas': ['f_jean', 'f_jogging'], 'f:pieds': ['f_pieds'] };

export class Demandes {
  private fois = new Map<string, number>();
  constructor(private g: Game) {}
  private compte(cle: string) { const k = this.g.clock.day + ':' + cle, n = this.fois.get(k) ?? 0; this.fois.set(k, n + 1); return n; }
  private tu(n: Npc, a: string, b: string) { return ['adam', 'chloe', 'jules', 'theo', 'lena', 'noah', 'sofia'].includes(n.p.id) || n.p.id.startsWith('fig') ? a : b; }
  private occupe(n: Npc) { return n.act === 'work' || n.place.startsWith('poste') || (n.place === 'travail' && !n.hidden); }

  argent(n: Npc): string[] {
    const r = n.mem.relation; if (r < 12) return [this.tu(n, 'De l’argent ? On se connaît à peine !', 'Je ne donne pas d’argent à quelqu’un que je connais si peu.'), 'Sois sympa avec moi quelque temps, et on verra.'];
    if (this.compte(n.p.id + 'argent')) return [this.tu(n, 'Encore ? J’t’ai déjà dépanné aujourd’hui.', 'Je t’en ai déjà donné aujourd’hui.')];
    const e = r > 60 ? 30 : r > 30 ? 15 : 5; this.g.shops.pay(-e, 'Cadeau de ' + n.p.name); n.feel(-2); return [this.tu(n, `Tiens, ${e} balles. Tu me revaudras ça.`, `Voilà ${e} euros. Fais-en bon usage.`)];
  }

  /** « donne-moi … » : un habit, un objet, ou rien de connu. */
  donne(n: Npc, s: string): string[] {
    const h = HABITS_MOTS.find(([r]) => r.test(s)); if (h) return this.habit(n, h);
    if (/echarpe|casquette|chapeau|lunettes|montre|bague|collier|sac\b/.test(s)) return [this.tu(n, 'J’en ai pas, désolé. Demande-moi un habit ou un truc à manger.', 'Je n’en ai pas sur moi. Un vêtement ou un petit quelque chose à manger, si tu veux.')];
    if (/telephone|portable|voiture|maison|cle/.test(s)) return [this.tu(n, 'Alors ça, jamais de la vie.', 'Ça, je le garde.')];
    const o = OBJETS.find(([r]) => r.test(s)); return this.objet(n, o?.[1] || undefined);
  }
  private objet(n: Npc, art?: string): string[] {
    const g = this.g, p = g.player; if (p.held) return [this.tu(n, 'T’as les mains prises, pose d’abord.', 'Tu as les mains prises.')];
    if (this.compte(n.p.id + 'objet') >= 3) return [this.tu(n, 'J’ai plus rien, tu m’as tout pris.', 'Je n’ai plus rien à te donner aujourd’hui.')];
    const L = POCHES[n.p.id] ?? ['Pomme', 'Biscuits', 'Mouchoirs'], a = art ?? L[Math.floor(Math.random() * L.length)]; g.shops.offre(a, n.pos.y); return [this.tu(n, 'Tiens, cadeau.', 'Tiens, c’est pour toi.')];
  }
  private habit(n: Npc, [, slot, hid, fid]: [RegExp, keyof Tenue, string, string]): string[] {
    const g = this.g, mien = g.look.avatar, sexe = mien === 'Male_Perso' ? 'h' : mien === 'Female_Perso' ? 'f' : null, t = n.p.look.tenue;
    if (t) { // l'un des deux personnages principaux : il enlève vraiment la pièce
      const x = n.p.look.avatar === 'Male_Perso' ? 'h' : 'f', nouv = { ...t }; let id: string | null;
      if (slot === 'veste') { id = t.veste; nouv.veste = null; if (!id) return [this.tu(n, 'J’ai pas de veste, là.', 'Je ne porte pas de veste.')]; }
      else { id = t[slot] as string; const autre = RECHANGE[x + ':' + slot].find((k) => k !== id); if (!autre || (slot === 'pieds' && habit(id)?.peau)) return [this.tu(n, 'Ça, c’est bon, je le garde.', 'Je garde celui-là.')]; if (slot === 'haut' && RECHANGE[x + ':haut'].includes(id!) && this.compte(n.p.id + 'haut') > 0) return [this.tu(n, 'J’vais pas tout te filer !', 'Je ne vais pas tout te donner !')]; nouv[slot] = autre; }
      this.vetir(n, nouv); if (id && !g.shops.owns(id)) g.shops.data.habits.push(id);
      const nom = habit(id)!.nom.toLowerCase(); return [this.tu(n, `Vas-y, prends : ${nom}.`, `Voilà : ${nom}.`), id![0] === sexe ? 'C’est dans ton armoire.' : `C’est dans ton armoire, pour ${id![0] === 'h' ? 'ton personnage garçon' : 'ton personnage fille'}.`];
    }
    if (!sexe) return [this.tu(n, 'Ça t’irait pas avec ton style.', 'Cela ne t’irait pas.')];
    const id = sexe === 'h' ? hid : fid; if (g.shops.owns(id)) return [this.tu(n, 'Mais t’as déjà le même dans ton armoire !', 'Tu as déjà le même dans ton armoire.')];
    g.shops.data.habits.push(id); g.sound.pick(); return [this.tu(n, `J’en ai un chez moi, il est à toi : ${habit(id)!.nom.toLowerCase()}.`, `J’ai ça en double, je te le donne : ${habit(id)!.nom.toLowerCase()}.`), 'Je l’ai mis dans ton armoire.'];
  }
  /** Change ce que porte un habitant, et le retient dans la sauvegarde. */
  vetir(n: Npc, t: Tenue) { n.mem.tenue = t; n.p.look = { ...n.p.look, tenue: t }; n.char.setLook({ ...n.char.look, tenue: t }); this.g.sound.pick(); }

  ordre(n: Npc, t: 'suit' | 'attend' | 'part'): string[] {
    if (t === 'part') { const avait = !!n.order; n.libere(); return [avait ? this.tu(n, 'Ok, j’te laisse. À plus !', 'D’accord, je te laisse.') : this.tu(n, 'J’te suivais même pas…', 'Je ne te suivais pas, tu sais.')]; }
    if (t === 'attend') { n.commande('attend'); return [this.tu(n, 'Ok, je bouge pas.', 'Très bien, j’attends ici.')]; }
    if (this.occupe(n)) return [this.tu(n, 'Là j’peux pas, je bosse.', 'Pas maintenant, je travaille.')];
    if (n.mem.relation < -10) return [this.tu(n, 'Te suivre ? Rêve.', 'Certainement pas.')];
    n.commande('suit'); return [this.tu(n, 'Vas-y, je te suis.', 'D’accord, je te suis.')];
  }
  emmene(n: Npc, x: number, z: number, nom: string): string[] {
    if (this.occupe(n)) return [this.tu(n, 'J’peux pas quitter mon poste.', 'Je ne peux pas quitter mon poste.'), 'Regarde, je te le mets sur ta carte.'];
    n.commande('mene', x, z); return [this.tu(n, `Suis-moi, c’est par là : ${nom}.`, `Suis-moi, je t’emmène. ${nom}, par ici.`)];
  }
}
