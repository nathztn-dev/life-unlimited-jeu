// L'IA qui écrit le code du site (mini-serveur Cloudflare, adresse « /site »). Sans elle, Pixel prend le relais.
import { IA_URL } from '../data/ia';
import type { Faits } from './clients';
import { prixTxt } from './clients';
import { MARQUE } from './modele';
import type { Fichiers } from './page';

export type Reponse = { f: Fichiers; dit: string } | 'absente' | 'panne';
const corps = (html: string) => (/<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html).replace(/<script[^>]*src[^>]*>\s*<\/script>/gi, '').trim();
/** Remet le contenu écrit par l'IA dans la page, sans rien qui sorte du cadre. */
function range(f: Fichiers, x: { html?: string; css?: string; js?: string }): Fichiers {
  const o = { ...f };
  if (x.html?.trim()) {
    const D = new DOMParser().parseFromString(corps(x.html), 'text/html'); D.querySelectorAll('script, link, iframe, object, embed, meta, base, style').forEach((e) => e.remove());
    const tete = /^[\s\S]*?<body[^>]*>/i.exec(f.html)?.[0] ?? '<!DOCTYPE html>\n<html lang="fr">\n<head>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>';
    o.html = `${tete}\n  ${D.body.innerHTML.trim()}\n  <script src="script.js"></script>\n</body>\n</html>\n`;
  }
  if (x.css?.trim()) o.css = `${f.css.split(MARQUE)[0].trimEnd()}\n\n${MARQUE}\n${x.css.trim()}\n`;
  if (x.js?.trim()) o.js = x.js.trim() + '\n';
  return o;
}
export async function iaSite(demande: string, f: Fichiers, F: Faits | null, liste: string[]): Promise<Reponse> {
  if (!IA_URL) return 'absente';
  const client = F ? `${F.nom}, ${F.type}. Contact : ${F.patron}. Slogan : « ${F.slogan} ». Horaires : ${F.horaires}. Adresse : ${F.adresse}. Téléphone : ${F.tel}. Prix : ${F.prix.map(([n, p]) => `${n} ${prixTxt(p)}`).join(', ')}. Photo à utiliser : photos/${F.photo}.jpg. Bouton principal : « ${F.appel} » (il affiche : ${F.merci}). Question fréquente : ${F.faq[0][0]} → ${F.faq[0][1]} Idées au hasard : ${F.hasard.slice(0, 4).join(', ')}. Goût : ${F.gout}\nCe que le client a demandé : ${liste.join(' | ')}` : 'Le site personnel du joueur (pas de client).';
  const stop = new AbortController(), T = setTimeout(() => stop.abort(), 90000);
  try {
    const r = await fetch(IA_URL.replace(/\/?$/, '/') + 'site', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: stop.signal, body: JSON.stringify({ demande: demande.slice(0, 500), client, html: corps(f.html).slice(0, 7000), css: (f.css.split(MARQUE)[1] ?? '').slice(0, 3000), js: f.js.slice(0, 3000) }) });
    if (r.status === 400 || r.status === 403 || r.status === 404 || r.status === 413) return 'absente';   // l'ancien mini-serveur ne connaît pas encore « /site »
    if (!r.ok) return 'panne';
    const x = await r.json(); if (!x.html && !x.css && !x.js) return 'panne';
    return { f: range(f, x), dit: String(x.mot || 'C’est fait.').slice(0, 160) };
  } catch { return 'panne'; } finally { clearTimeout(T); }
}
