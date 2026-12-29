// Fait tourner le code du joueur dans un cadre isolé : il ne peut toucher ni au jeu, ni à la sauvegarde.
import apercu from './apercu.page.js?raw';
import banc from './banc.page.js?raw';
import { photo } from './clients';
import type { Regle } from './besoins';

export type Fichiers = { html: string; css: string; js: string };
export type Allure = { contraste: number; bord: number; titre: number; police: string; fond: string; entete: string; images: number; mots: number };
export type Bilan = { res: Record<string, boolean>; allure: Allure | null };

/** Saute une chaîne ou un commentaire à partir de i ; renvoie la position d'après (ou i s'il n'y en a pas). */
function saute(s: string, i: number) {
  const c = s[i]; if (c === '/' && s[i + 1] === '/') { const n = s.indexOf('\n', i); return n < 0 ? s.length : n; } if (c === '/' && s[i + 1] === '*') { const n = s.indexOf('*/', i + 2); return n < 0 ? s.length : n + 2; }
  if (c !== '"' && c !== "'" && c !== '`') return i; for (let k = i + 1; k < s.length; k++) { if (s[k] === '\\') k++; else if (s[k] === c) return k + 1; else if (s[k] === '\n' && c !== '`') return k; } return s.length;
}
/** Parenthèse fermante qui répond à celle de i. */
function ferme(s: string, i: number) { let n = 0; for (let k = i; k < s.length; k++) { const q = saute(s, k); if (q > k) { k = q - 1; continue; } if (s[k] === '(') n++; else if (s[k] === ')' && --n === 0) return k; } return -1; }
/** Ajoute un frein dans chaque boucle : une boucle sans fin s'arrête au lieu de bloquer l'ordinateur. */
export function freine(js: string) {
  let o = ''; for (let i = 0; i < js.length; ) {
    const q = saute(js, i); if (q > i) { o += js.slice(i, q); i = q; continue; } const m = /^(while|for)\s*\(/.exec(js.slice(i, i + 12)); if (!m || /[\w$.]/.test(js[i - 1] ?? ' ')) { o += js[i++]; continue; }
    const a = i + m[0].length - 1, z = ferme(js, a); if (z < 0) { o += js.slice(i); break; } const d = js.slice(a + 1, z);
    if (m[1] === 'while') o += `while (__tourne() && (${freine(d)}))`; else { const P: number[] = []; let n = 0; for (let k = 0; k < d.length; k++) { const r = saute(d, k); if (r > k) { k = r - 1; continue; } if ('([{'.includes(d[k])) n++; else if (')]}'.includes(d[k])) n--; else if (d[k] === ';' && !n) P.push(k); } o += P.length === 2 ? `for (${d.slice(0, P[0])}; __tourne() && (${d.slice(P[0] + 1, P[1]).trim() || 'true'}); ${d.slice(P[1] + 1)})` : `for (${d})`; } i = z + 1;
  } return o;
}
const photos = (s: string) => s.replace(/src\s*=\s*(["']?)photos\/([\w-]+)\.\w+\1/gi, (_, _q, n) => `src="${photo(n)}" data-photo="${n}"`);
/** La page complète. ligne : où commence le JavaScript, pour retrouver la ligne d'une erreur. */
export function assemble(f: Fichiers, essai = false) {
  // La page du joueur ne va rien chercher sur internet : images et code viennent d'ici
  const tete = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:"><script>${apercu}</script>`; let h = photos(f.html).replace(/<link[^>]*href\s*=\s*["']?style\.css["']?[^>]*>/i, () => `<style>${f.css.replace(/<\/style/gi, '').replace(/url\((["']?)photos\/([\w-]+)\.\w+\1\)/g, (_, _q, n) => `url("${photo(n)}")`)}</style>`);
  h = /<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, (m) => m + tete) : tete + h; let ligne = 0;
  h = h.replace(/<script[^>]*src\s*=\s*["']?script\.js["']?[^>]*>\s*<\/script>/i, (_m, at: number, s: string) => { ligne = s.slice(0, at).split('\n').length; return `<script>\n${freine(f.js).replace(/<\/script/gi, '<\\/script')}\n</script>`; });
  // À l'essai, tout est en place tout de suite : une apparition en fondu, hors écran, resterait invisible
  return { doc: h + (essai ? `<style>*,*::before,*::after{animation:none!important;transition:none!important}</style><script>${banc}</script>` : ''), ligne };
}
let jeton = 0;
/** Essaie la page sur un écran de téléphone, hors de la vue, et renvoie ce qui marche. */
export function essaie(f: Fichiers, regles: Record<string, Regle>): Promise<Bilan> {
  return new Promise((fini) => {
    const n = ++jeton, c = document.createElement('iframe'); c.setAttribute('sandbox', 'allow-scripts'); c.style.cssText = 'position:fixed;left:-3000px;top:0;width:390px;height:780px;border:0;visibility:visible'; c.srcdoc = assemble(f, true).doc;
    const fin = (b: Bilan) => { removeEventListener('message', ecoute); clearTimeout(T); c.remove(); fini(b); }, T = setTimeout(() => fin({ res: {}, allure: null }), 12000);
    const ecoute = (e: MessageEvent) => { if (e.source !== c.contentWindow || !e.data) return; if (e.data.pret) setTimeout(() => c.contentWindow?.postMessage({ essai: n, regles: Object.entries(regles).map(([id, r]) => ({ id, ...r })) }, '*'), 120); else if (e.data.essai === n) fin({ res: e.data.res ?? {}, allure: e.data.allure ?? null }); };
    addEventListener('message', ecoute); document.body.append(c);
  });
}
/** Une erreur du navigateur, dite simplement. */
export function traduis(m: string) {
  let r: RegExpMatchArray | null; if (m.includes('BOUCLE')) return 'Ta boucle ne s’arrête jamais : sa condition reste toujours vraie. Je l’ai coupée.';
  if ((r = m.match(/(\S+) is not defined/) ?? m.match(/find variable: (\S+)/))) return `« ${r[1]} » n’existe pas. Vérifie le nom, lettre par lettre (les majuscules comptent), et que la fonction est bien écrite dans script.js.`;
  if (/null|undefined/.test(m) && /(textContent|value|classList|style|innerHTML|append|addEventListener|properties|property)/.test(m)) return 'Le code cherche un élément qui n’est pas dans la page. L’id dans getElementById("…") doit être le même que dans le HTML.';
  if ((r = m.match(/(\S+) is not a function/))) return `« ${r[1]} » n’est pas une fonction. Une faute de frappe, sans doute.`;
  if (/Assignment to constant|readonly property/.test(m)) return 'Tu changes la valeur d’une constante. Écris let au lieu de const pour une valeur qui change.';
  if (/Unexpected end|end of input|end of script/i.test(m)) return 'Il manque une fermeture : une accolade } ou une parenthèse ).';
  if (/Invalid or unexpected token|Unexpected EOF|unterminated|string literal/i.test(m)) return 'Il manque un guillemet, ou il y a un caractère en trop.';
  if ((r = m.match(/Unexpected (?:token|identifier|string|number)\s*'?([^']*)'?/i))) return `Quelque chose cloche près de « ${r[1] || '?'} » : souvent une virgule, une parenthèse ou un guillemet oublié juste avant.`;
  return m;
}
/** Le JavaScript se lit-il ? Sinon, l'erreur. */
export function lisible(js: string) { try { new Function(js); return null; } catch (e) { return traduis((e as Error).message); } }
