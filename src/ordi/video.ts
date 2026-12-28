// Le montage vidéo : les rushs envoyés par le client, son brief, et ce qu'en pensent les spectateurs seconde par seconde.
import { des, type Faits } from './clients';

export type Defaut = 'doigt' | 'flou' | 'tremble' | 'sombre';
/** Un rush : une prise brute. m : le moment fort. x : les passages ratés. */
export type Rush = { s: string; nom: string; d: number; m: [number, number]; x: [Defaut, number, number][]; g: number };
export type Style = 'punchy' | 'douce' | 'chill' | 'epique';
export type Brief = { sujet: string; min: number; max: number; format: 'vertical' | 'large'; titre: string; musique: Style; garde: number; fin: string | null; sans: number | null };
export type Plan = { r: number; a: number; b: number };
export type Texte = { a: number; b: number; t: string };
export type Montage = { brief: Brief; rushs: Rush[]; plans: Plan[]; textes: Texte[]; musique: Style | null; filtre: string; format: 'vertical' | 'large' };
export const STYLES: Record<Style, { nom: string; bpm: number; mot: string }> = { punchy: { nom: 'Énergie', bpm: 120, mot: 'qui bouge' }, douce: { nom: 'Douceur', bpm: 80, mot: 'douce' }, chill: { nom: 'Tranquille', bpm: 96, mot: 'tranquille' }, epique: { nom: 'Épique', bpm: 100, mot: 'épique, comme au cinéma' } };
export const FILTRES: Record<string, { nom: string; c: string | null; a: number }> = { aucun: { nom: 'Aucun', c: null, a: 0 }, chaud: { nom: 'Chaud', c: '#ff9a3c', a: 0.16 }, froid: { nom: 'Froid', c: '#3c8cff', a: 0.16 }, cine: { nom: 'Cinéma', c: '#0b2a2e', a: 0.2 }, retro: { nom: 'Rétro', c: '#c8a15a', a: 0.26 } };
export const DEFAUTS: Record<Defaut, string> = { doigt: 'un doigt devant l’objectif', flou: 'c’est flou', tremble: 'ça tremble', sombre: 'on ne voit rien' };

/** Pour chaque sorte de client : les scènes qu'il a filmées. */
const PRISES: Record<string, { sujet: string; musique: Style[]; s: [string, string][] }> = {
  ciseaux: { sujet: 'un avant / après', musique: ['punchy', 'chill'], s: [['avantapres', 'La coupe terminée'], ['ciseaux', 'Les ciseaux'], ['face', 'Le client parle'], ['miroir', 'Il se découvre'], ['enseigne', 'La devanture']] },
  voiture: { sujet: 'la sortie du garage', musique: ['epique', 'punchy'], s: [['derapage', 'Le dérapage'], ['moteur', 'Le moteur démarre'], ['face', 'Le mécano explique'], ['roue', 'La roue qui tourne'], ['enseigne', 'La façade']] },
  fleurs: { sujet: 'un bouquet qui naît', musique: ['douce', 'chill'], s: [['eclosion', 'La fleur s’ouvre'], ['bouquet', 'Le bouquet'], ['face', 'La fleuriste parle'], ['eau', 'L’arrosage'], ['enseigne', 'La boutique']] },
  guitare: { sujet: 'le clip du concert', musique: ['epique', 'punchy'], s: [['scene', 'Le refrain, sur scène'], ['solo', 'Le solo de guitare'], ['foule', 'Le public'], ['batterie', 'La batterie'], ['face', 'Le chanteur parle']] },
  halteres: { sujet: 'une séance en dix secondes', musique: ['punchy'], s: [['charge', 'La barre passe'], ['course', 'Le sprint'], ['corde', 'La corde à sauter'], ['face', 'Le coach parle'], ['enseigne', 'L’entrée de la salle']] },
  livres: { sujet: 'le coup de cœur de la semaine', musique: ['chill', 'douce'], s: [['pages', 'Les pages s’envolent'], ['pile', 'La pile de livres'], ['face', 'La libraire raconte'], ['lecture', 'Le fauteuil'], ['enseigne', 'La vitrine']] },
  burger: { sujet: 'le burger qui fait saliver', musique: ['punchy', 'chill'], s: [['burger', 'Le burger se monte'], ['grill', 'Le grill'], ['fromage', 'Le fromage coule'], ['face', 'Un client goûte'], ['enseigne', 'Le camion']] },
  appareil: { sujet: 'les coulisses d’une séance photo', musique: ['chill', 'douce'], s: [['flash', 'Le flash part'], ['pose', 'La pose'], ['coucher', 'Le coucher de soleil'], ['face', 'La photographe parle'], ['enseigne', 'Le studio']] },
  chien: { sujet: 'un chien à adopter', musique: ['douce', 'chill'], s: [['chien', 'Il attrape la balle'], ['calin', 'Le câlin'], ['gamelle', 'La gamelle'], ['face', 'La soigneuse parle'], ['enseigne', 'Le refuge']] },
  piano: { sujet: 'le petit concert des élèves', musique: ['douce', 'epique'], s: [['piano', 'Le passage difficile'], ['notes', 'Les mains'], ['foule', 'Les parents'], ['face', 'La prof parle'], ['enseigne', 'L’école']] },
  ramen: { sujet: 'le bol de ramen', musique: ['chill', 'epique'], s: [['bouillon', 'Le bouillon versé'], ['nouilles', 'Les nouilles'], ['vapeur', 'La vapeur'], ['face', 'Le chef explique'], ['enseigne', 'L’enseigne, la nuit']] },
  ballon: { sujet: 'le but du dimanche', musique: ['epique', 'punchy'], s: [['but', 'Le but'], ['course', 'La course'], ['foule', 'Les supporters'], ['face', 'L’entraîneur parle'], ['enseigne', 'Le stade']] },
  pain: { sujet: 'la fournée du matin', musique: ['douce', 'chill'], s: [['four', 'Le pain sort du four'], ['farine', 'La farine vole'], ['bouquet', 'Les viennoiseries'], ['face', 'Linh explique'], ['enseigne', 'La boulangerie']] },
  assiette: { sujet: 'le plat du jour', musique: ['chill', 'epique'], s: [['flambe', 'La poêle flambe'], ['dressage', 'Le dressage'], ['vapeur', 'La vapeur'], ['face', 'Élise parle'], ['enseigne', 'La terrasse']] },
  habits: { sujet: 'la nouvelle collection', musique: ['punchy', 'chill'], s: [['tenue', 'Le changement de tenue'], ['pose', 'La pose'], ['miroir', 'Devant le miroir'], ['face', 'Nora présente'], ['enseigne', 'La vitrine']] },
  panier: { sujet: 'les arrivages du jour', musique: ['chill', 'punchy'], s: [['fruits', 'Les fruits tombent dans le panier'], ['bouquet', 'Le rayon'], ['caisse', 'La caisse'], ['face', 'Omar raconte'], ['enseigne', 'La devanture']] },
};
export function brief(f: Faits, niv: number, graine: number): Montage {
  const D = des(graine + 101); D.r(); D.r(); const P = PRISES[f.photo] ?? PRISES.burger, n = Math.min(P.s.length, niv === 1 ? 4 : 5), F: Defaut[] = ['doigt', 'flou', 'tremble', 'sombre'];
  const rushs: Rush[] = P.s.slice(0, n).map(([s, nom], i) => { const d = 6 + D.n(5), fort = i < 3 || D.r() < 0.4, l = 1.6 + D.r() * 1.2, a = Math.round((1.4 + D.r() * (d - l - 2.2)) * 10) / 10, m: [number, number] = fort ? [a, Math.round((a + l) * 10) / 10] : [d + 1, d + 1], x: Rush['x'] = [];
    for (let k = 0; k < (niv > 1 ? 2 : 1); k++) { const z = D.un(F), libre: [number, number][] = [[0, fort ? a - 0.3 : d * 0.4], [fort ? m[1] + 0.3 : d * 0.6, d]], [u, v] = libre[k % 2]; if (v - u > 0.9) x.push([z, Math.round(u * 10) / 10, Math.round((u + Math.min(v - u, 1 + D.r() * 1.4)) * 10) / 10]); } return { s, nom, d, m, x, g: D.n(9999) }; });
  const min = niv === 1 ? 8 : niv === 2 ? 10 : 15, ordre = rushs.map((_, i) => i).sort(() => D.r() - 0.5);
  return { brief: { sujet: P.sujet, min, max: min + (niv > 2 ? 10 : 7), format: D.r() < 0.6 ? 'vertical' : 'large', titre: D.r() < 0.5 ? f.nom : f.slogan, musique: D.un(P.musique), garde: 0, fin: niv > 1 ? f.nom : null, sans: null }, rushs: ordre.map((i) => rushs[i]).map((r) => r), plans: [], textes: [], musique: null, filtre: 'aucun', format: 'large' };
}
/** Replace l'indice du plan obligatoire après le mélange des rushs. */
export function range(m: Montage, scene: string) { m.brief.garde = Math.max(0, m.rushs.findIndex((r) => r.s === scene)); return m; }
export const premiere = (f: Faits) => (PRISES[f.photo] ?? PRISES.burger).s[0][0];
export const duree = (m: Montage) => m.plans.reduce((a, p) => a + p.b - p.a, 0);
const dans = (t: number, a: number, b: number) => t >= a && t < b;
/** Le plan affiché à l'instant t : son numéro, et l'instant dans le rush. */
export function ou(m: Montage, t: number): { i: number; r: Rush; t: number; debut: number } | null { let u = 0; for (let i = 0; i < m.plans.length; i++) { const p = m.plans[i], d = p.b - p.a; if (t < u + d) return { i, r: m.rushs[p.r], t: p.a + t - u, debut: u }; u += d; } return null; }

export type Audience = { /** Part des gens encore là, à chaque quart de seconde. */ courbe: number[]; /** Où ça décroche, et pourquoi. */ chutes: { t: number; txt: string }[]; bons: string[]; garde: number };
/** Combien de spectateurs restent, instant par instant. */
export function audience(m: Montage): Audience {
  const D = duree(m), pas = 0.25, C = [100], causes = new Map<string, { t: number; k: number; txt: string }>(), dit = (id: string, t: number, k: number, txt: string) => { const c = causes.get(id); if (c) c.k += k; else causes.set(id, { t, k, txt }); };
  let v = 100, fort = 0; const temps = STYLES[m.musique ?? 'chill'].bpm, coupes: number[] = []; { let u = 0; for (const p of m.plans.slice(0, -1)) coupes.push((u += p.b - p.a)); }
  const cale = m.musique ? coupes.filter((c) => { const b = (c * temps) / 60, e = Math.abs(b - Math.round(b)); return (e * 60) / temps < 0.12; }).length / Math.max(1, coupes.length) : 0;
  for (let t = 0; t < D - 0.01; t += pas) {
    const o = ou(m, t); if (!o) break; let p = 0.5; const { r } = o, x = r.x.find((k) => dans(o.t, k[1], k[2])), moment = dans(o.t, r.m[0] - 0.4, r.m[1] + 0.3), dure = t - o.debut, txt = m.textes.find((k) => dans(t, k.a, k.b));
    if (x) { p += 2.6; dit('x' + o.i, t, 2.6, `« ${r.nom} » : ${DEFAUTS[x[0]]}.`); }
    if (moment) { p *= 0.25; fort++; } else if (dure > 3.2) { p += 1.1; dit('long' + o.i, t, 1.1, `« ${r.nom} » dure trop longtemps sans rien de fort.`); } else if (t < 3 && !txt) { p += 1.9; dit('debut', t, 1.9, 'Les trois premières secondes n’accrochent pas : ni moment fort, ni texte.'); }
    if (!m.musique) { p += 0.7; dit('son', t, 0.7, 'Il n’y a pas de musique.'); } if (txt && txt.t.length / Math.max(0.2, txt.b - txt.a) > 22 && t > txt.b - 0.6) { p += 1.2; dit('txt', t, 1.2, `Le texte « ${txt.t.slice(0, 24)} » disparaît avant qu’on ait fini de lire.`); }
    if (t > 18) p += 0.5; v *= 1 - (p * (1 - cale * 0.3)) / 100; C.push(Math.round(v * 10) / 10);
  }
  const bons: string[] = []; if (cale > 0.6 && coupes.length > 1) bons.push('Tes coupes tombent sur la musique : ça se sent, même sans savoir pourquoi.'); if (fort * pas > D * 0.45) bons.push('Presque que des moments forts. On n’a pas le temps de s’ennuyer.'); if (ou(m, 0.5) && (m.textes.some((k) => k.a < 1) || dans(ou(m, 0.5)!.t, ou(m, 0.5)!.r.m[0] - 0.4, ou(m, 0.5)!.r.m[1]))) bons.push('Le début accroche tout de suite.');
  return { courbe: C, chutes: [...causes.values()].filter((c) => c.k > 3).sort((a, b) => b.k - a.k).slice(0, 3).sort((a, b) => a.t - b.t), bons, garde: Math.round(C[C.length - 1] ?? 0) };
}
/** Ce que le client reproche au montage. */
export function critique(m: Montage): string[] {
  const B = m.brief, d = duree(m), L: string[] = [], n = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").trim(); if (!m.plans.length) return ['La vidéo est vide. Il n’y a… rien.'];
  if (!m.plans.some((p) => p.r === B.garde && p.a < m.rushs[B.garde].m[1] - 0.3 && p.b > m.rushs[B.garde].m[0] + 0.5)) L.push(`On ne voit pas « ${m.rushs[B.garde].nom} ». C’est LE moment que je voulais !`);
  if (B.sans !== null && m.plans.some((p) => p.r === B.sans)) L.push(`« ${m.rushs[B.sans].nom} » est encore dedans. Je t’ai demandé de l’enlever.`);
  if (d < B.min - 0.3) L.push(`C’est trop court : ${d.toFixed(0)} secondes. J’avais demandé au moins ${B.min}.`); if (d > B.max + 0.3) L.push(`C’est trop long : ${d.toFixed(0)} secondes. Il ne faut pas dépasser ${B.max}.`);
  if (!m.textes.some((t) => n(t.t).includes(n(B.titre)) && t.b - t.a >= 0.8)) L.push(`Il manque le texte « ${B.titre} », bien lisible.`); if (m.format !== B.format) L.push(B.format === 'vertical' ? 'C’est à l’horizontale. Mes clients regardent sur leur téléphone, il me la faut en vertical.' : 'C’est en vertical. Je la passe sur un écran, il me la faut à l’horizontale.');
  if (!m.musique) L.push('Il n’y a pas de musique ! On dirait une caméra de surveillance.'); else if (m.musique !== B.musique) L.push(`La musique ne va pas. J’avais dit : ${STYLES[B.musique].mot}.`); if (B.fin && !m.textes.some((t) => n(t.t).includes(n(B.fin!)) && t.b > d - 1.2 && t.b - t.a >= 0.8)) L.push(`À la fin, on doit lire « ${B.fin} ». Sinon les gens ne savent pas qui a fait ça.`);
  { let u = 0; for (const p of m.plans) { const r = m.rushs[p.r], x = r.x.find((k) => Math.min(p.b, k[2]) - Math.max(p.a, k[1]) > 0.35); if (x) { L.push(`Vers ${Math.round(u)} s, ${DEFAUTS[x[0]]}. Tu peux couper ce bout ?`); break; } u += p.b - p.a; } }
  return L;
}
