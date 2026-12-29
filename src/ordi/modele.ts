// Le point de départ d'un site : un vrai modèle moderne et animé, aux couleurs que le client aime.
import { PALETTES, POLICES } from './besoins';
import type { Faits } from './clients';
import type { Fichiers } from './page';

/** Ce qui suit cette ligne dans style.css a été ajouté par l'IA. */
export const MARQUE = '/* ——— ajouts ——— */';
const racine = (p: string) => { const [fond, texte, bandeau, sur, accent] = PALETTES[p].c; return `:root {\n  --fond: ${fond};\n  --texte: ${texte};\n  --bandeau: ${bandeau};\n  --sur: ${sur};\n  --accent: ${accent};\n}`; };
/** Change les couleurs de toute la page. */
export const theme = (css: string, p: string) => (/:root\s*\{[^}]*\}/.test(css) ? css.replace(/:root\s*\{[^}]*\}/, racine(p)) : racine(p) + '\n\n' + css);

const STYLE = `* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body { margin: 0; font-family: POLICE; background: var(--fond); color: var(--texte); line-height: 1.6; }
header { position: relative; overflow: hidden; padding: 76px 24px 84px; text-align: center; color: var(--sur); background: linear-gradient(135deg, var(--bandeau) 35%, color-mix(in srgb, var(--bandeau) 62%, var(--accent))); }
header::before, header::after { content: ""; position: absolute; width: 280px; height: 280px; border-radius: 50%; background: var(--accent); opacity: 0.3; filter: blur(46px); animation: flotte 9s ease-in-out infinite alternate; }
header::before { left: -70px; top: -90px; }
header::after { right: -80px; bottom: -130px; animation-delay: -4s; }
header > * { position: relative; z-index: 1; animation: monte 0.8s both; }
h1 { margin: 0 0 10px; font-size: clamp(40px, 8vw, 70px); line-height: 1.05; letter-spacing: -0.025em; }
h2 { margin: 0 0 10px; font-size: 22px; color: var(--accent); }
.slogan { margin: 0 0 24px; font-size: 20px; opacity: 0.88; }
nav { position: sticky; top: 0; z-index: 5; display: flex; justify-content: center; gap: 26px; padding: 13px; font-weight: 600; background: color-mix(in srgb, var(--fond) 82%, transparent); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); }
nav a { text-decoration: none; }
a { color: inherit; }
main { max-width: 940px; margin: 0 auto; padding: 34px 20px 46px; display: grid; gap: 18px; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); align-items: start; }
main > * { margin: 0; min-width: 0; padding: 24px; border-radius: 22px; background: color-mix(in srgb, var(--texte) 5%, var(--fond)); box-shadow: 0 14px 34px rgba(0, 0, 0, 0.08); animation: monte 0.7s both; }
main > :nth-child(2) { animation-delay: 0.1s; }
main > :nth-child(3) { animation-delay: 0.2s; }
main > :nth-child(n + 4) { animation-delay: 0.3s; }
main > img { width: 100%; height: 100%; padding: 0; object-fit: cover; }
img { max-width: 100%; border-radius: 18px; }
ul { margin: 0; padding: 0; list-style: none; }
li { padding: 9px 0; border-bottom: 1px solid color-mix(in srgb, var(--texte) 13%, transparent); }
button { padding: 14px 28px; border: 0; border-radius: 999px; background: var(--accent); color: #ffffff; font: inherit; font-weight: 700; box-shadow: 0 8px 22px color-mix(in srgb, var(--accent) 38%, transparent); transition: transform 0.2s; }
button:hover, button:active { transform: translateY(-2px) scale(1.04); }
input { max-width: 100%; padding: 12px 14px; border: 1px solid color-mix(in srgb, var(--texte) 25%, transparent); border-radius: 12px; background: transparent; color: inherit; font: inherit; }
summary { cursor: pointer; font-weight: 600; }
footer { padding: 30px 20px; text-align: center; font-size: 14px; opacity: 0.75; }
@keyframes monte { from { opacity: 0; transform: translateY(26px); } to { opacity: 1; transform: none; } }
@keyframes flotte { to { transform: translate(60px, 40px) scale(1.25); } }
@media (max-height: 440px) { header { padding: 30px 24px 34px; } h1 { font-size: 44px; } .slogan { margin-bottom: 12px; font-size: 17px; } main { padding-top: 20px; } }`;

/** La page de départ. */
export function moderne(f: Faits): Fichiers {
  const p = f.aime[0] ?? 'sobre', police = p === 'chaud' || p === 'rose' ? 'ronde' : 'moderne';
  return {
    html: `<!DOCTYPE html>\n<html lang="fr">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width">\n  <title>${f.nom}</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <header id="accueil">\n    <h1>${f.nom}</h1>\n  </header>\n\n  <main>\n    <section class="bientot">\n      <h2>Bientôt en ligne</h2>\n      <p>La page est en préparation.</p>\n    </section>\n  </main>\n\n  <footer id="contact">\n    <p>${f.nom}</p>\n  </footer>\n  <script src="script.js"></script>\n</body>\n</html>\n`,
    css: `${racine(p)}\n\n${STYLE.replace('POLICE', POLICES[police].css)}\n`,
    js: '// Le JavaScript : ce qui bouge et ce qui réagit.\n',
  };
}
