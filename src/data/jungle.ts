// La jungle : ce que Naïa sait des animaux, et les signes gravés des anciens.
import type { Cle } from '../entities/animaux';
/** Nom, où le trouver, ce qu'en dit Naïa. */
export const ESPECES: Record<Cle, { nom: string; ou: string; mot: string }> = {
  capybara: { nom: 'Capybara', ou: 'Les capybaras broutent sur l’autre berge, en face du ponton. Il y en a même un tout près du canoë.', mot: 'Le plus gros rongeur du monde, et le plus gentil.' },
  caiman: { nom: 'Caïman', ou: 'Un caïman se chauffe au bord de l’eau, juste sous le pont suspendu. Regarde d’en haut.', mot: 'Il peut rester une heure sous l’eau.' },
  singe: { nom: 'Singe capucin', ou: 'Deux capucins traînent autour du camp. Sors un fruit, tu vas les voir arriver…', mot: 'Il reconnaît les gens qui lui ont déjà donné à manger.' },
  paresseux: { nom: 'Paresseux', ou: 'Le paresseux dort sur une branche, à la hauteur du pont suspendu. Avance doucement et ouvre l’œil.', mot: 'Il ne descend de son arbre qu’une fois par semaine.' },
  jaguar: { nom: 'Jaguar', ou: 'Le jaguar sort à la tombée de la nuit, autour du temple. Ne cours pas, et prépare ton zoom.', mot: 'Il n’y en a qu’un seul par ici. Tu as eu de la chance.' },
  grenouille: { nom: 'Grenouille bleue', ou: 'Une toute petite grenouille bleue vit derrière la cascade. Zoome bien, elle tient dans la main.', mot: 'Si belle, et si toxique. On regarde, on ne touche pas.' },
  ara: { nom: 'Ara rouge', ou: 'Les aras se posent sur les rambardes du pont et des plateformes.', mot: 'Il garde le même amoureux toute sa vie.' },
  toucan: { nom: 'Toucan', ou: 'Le toucan aime les vieux troncs secs, le long du sentier du pont.', mot: 'Son bec énorme est presque vide. Il ne pèse rien.' },
  boa: { nom: 'Boa émeraude', ou: 'Sur le sentier du temple, regarde bien les branches basses. Celle qui est trop verte, c’est un boa.', mot: 'Il attend sans bouger pendant des jours.' },
  morpho: { nom: 'Papillon morpho', ou: 'Les grands papillons bleus tournent au-dessus du bassin de la cascade.', mot: 'Ses ailes ne sont pas bleues : c’est la lumière qui joue.' },
};
export const CLES = Object.keys(ESPECES) as Cle[];
export type Signe = 'jaguar' | 'ara' | 'serpent' | 'grenouille' | 'soleil' | 'eau';
export const SIGNES: [Signe, string][] = [['jaguar', 'le jaguar'], ['ara', 'l’ara'], ['serpent', 'le serpent'], ['grenouille', 'la grenouille'], ['soleil', 'le soleil'], ['eau', 'l’eau']];
/** Dessine un signe gravé, centré en (x, y), dans un carré de côté s. */
export function signe(c: CanvasRenderingContext2D, id: Signe, x: number, y: number, s: number, encre: string, cadre = true) {
  c.save(); c.translate(x, y); c.scale(s / 100, s / 100); c.strokeStyle = c.fillStyle = encre; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round'; const L = (P: number[], f = false) => { c.beginPath(); c.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) c.lineTo(P[i], P[i + 1]); f ? c.fill() : c.stroke(); }, R = (a: number, b: number, r: number, f = false) => { c.beginPath(); c.arc(a, b, r, 0, 7); f ? c.fill() : c.stroke(); };
  if (cadre) { c.lineWidth = 5; c.beginPath(); c.roundRect(-47, -47, 94, 94, 20); c.stroke(); c.lineWidth = 6; }
  if (id === 'soleil') { R(0, 0, 17); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, u = Math.cos(a), v = Math.sin(a); L([u * 24 - v * 6, v * 24 + u * 6, u * 36, v * 36, u * 24 + v * 6, v * 24 - u * 6], true); } R(-6, -3, 2.6, true); R(6, -3, 2.6, true); L([-6, 6, 6, 6]); }
  else if (id === 'eau') { for (const y0 of [2, 16, 30]) { c.beginPath(); for (let i = 0; i <= 24; i++) { const u = -33 + i * 2.75, v = y0 + Math.sin(i * 0.785) * 4.5; i ? c.lineTo(u, v) : c.moveTo(u, v); } c.stroke(); } c.beginPath(); c.moveTo(0, -36); c.quadraticCurveTo(15, -16, 0, -10); c.quadraticCurveTo(-15, -16, 0, -36); c.fill(); }
  else if (id === 'serpent') { c.lineWidth = 9; c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i * 0.17, r = 31 - i * 0.42; const u = Math.cos(a) * r, v = Math.sin(a) * r + 2; i ? c.lineTo(u, v) : c.moveTo(u, v); } c.stroke(); R(31, -8, 9, true); c.lineWidth = 3.5; L([34, -16, 36, -28]); L([36, -28, 31, -34]); L([36, -28, 41, -33]); }
  else if (id === 'ara') { c.beginPath(); c.arc(-4, -4, 25, 2.4, 6.1); c.stroke(); L([-23, 13, -27, 36]); L([19, -11, 36, -6, 34, 12, 26, 20, 24, 6, 10, 2]); R(3, -9, 4.5, true); L([-10, -29, -20, -38]); L([-18, -23, -32, -28]); L([6, 6, 8, 20, 18, 36]); L([-12, 12, -8, 34]); }
  else if (id === 'grenouille') { c.beginPath(); c.ellipse(0, 4, 14, 21, 0, 0, 7); c.stroke(); R(-9, -20, 5, true); R(9, -20, 5, true); for (const k of [1, -1]) { L([13 * k, -6, 28 * k, -14, 32 * k, -28]); L([12 * k, 16, 32 * k, 10, 26 * k, 34, 36 * k, 36]); } R(0, 0, 3, true); R(-4, 11, 3, true); R(5, 13, 3, true); }
  else { R(0, 4, 28); R(-22, -24, 8); R(22, -24, 8); L([-17, -4, -6, 0, -16, 3], true); L([17, -4, 6, 0, 16, 3], true); L([-6, 9, 6, 9, 0, 16], true); L([-13, 22, -8, 18, 0, 20, 8, 18, 13, 22]); L([-7, 20, -5, 27, -3, 20], true); L([7, 20, 5, 27, 3, 20], true); R(0, -15, 3, true); R(-9, -13, 2.5, true); R(9, -13, 2.5, true); }
  c.restore();
}
/** Des points gravés : 1, 2, 3 ou 4. */
export function points(c: CanvasRenderingContext2D, n: number, x: number, y: number, r: number, encre: string) { c.fillStyle = encre; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(x + (i - (n - 1) / 2) * r * 3, y, r, 0, 7); c.fill(); } }
