// L'IA des habitants : envoie ce que tu écris au mini-serveur et rend une réponse, ou null (le jeu prend alors ses propres phrases).
import { IA_URL } from '../data/ia';
import { PEOPLE } from '../data/people';
import { reg } from '../data/paroles';
import type { Npc } from '../entities/npc';
import type { Game } from '../game';
import { NOMS } from './meteo';

export class Ia {
  url = IA_URL; private memoire = new Map<string, { moi: string; lui: string }[]>(); private repos = 0; private rates = 0;
  constructor(private g: Game) {}
  get active() { return !!this.url && performance.now() >= this.repos; }

  private moment(n: Npc) {
    const g = this.g, d = g.clock.day, h = g.clock.hour, fait = n.act === 'work' || n.place.startsWith('poste') ? 'tu travailles' : n.life?.inside ? 'tu es chez toi' : n.place.startsWith('banc') ? 'tu es assis sur un banc' : n.place === 'parler' ? 'tu discutes au parc' : 'tu te promènes';
    return `${g.clock.dayName}, ${Math.floor(h)} h, ${NOMS[g.meteo.maintenant(d, h)].toLowerCase()}, ${g.meteo.degres(d, h)} degrés, ${fait}.`;
  }
  /** Garde l'échange en tête, même quand c'est le jeu qui a répondu. */
  retient(n: Npc, moi: string, lui: string) { const L = this.memoire.get(n.p.id) ?? []; L.push({ moi, lui }); this.memoire.set(n.p.id, L.slice(-6)); }

  async demande(n: Npc, texte: string): Promise<string[] | null> {
    if (!this.active) return null;
    const r = n.mem.relation, p = n.p, stop = new AbortController(), fin = setTimeout(() => stop.abort(), 12000);
    try {
      const x = await fetch(this.url, { method: 'POST', signal: stop.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        texte, nom: p.name, bio: p.bio, humeur: p.mood, femme: p.look.avatar.startsWith('Female'), parler: reg(p.id), amis: p.friends.map((i) => PEOPLE.find((q) => q.id === i)?.name).filter(Boolean).join(', '), moment: this.moment(n), joueuse: this.g.parole.toi,
        lien: r < -5 ? 'tu t’en méfies un peu' : r < 12 ? 'tu la connais à peine' : r < 45 ? 'tu l’aimes bien' : 'c’est une très bonne amie ou un très bon ami', avant: this.memoire.get(p.id) ?? [] }) });
      if (!x.ok) throw new Error(String(x.status)); const L = decoupe(String((await x.json()).texte ?? ''), p.name); if (!L.length) throw new Error('vide'); this.rates = 0; return L;
    } catch { if (++this.rates >= 2) { this.rates = 0; this.repos = performance.now() + 300000; } return null; }   // quota vide ou pas d'internet : on réessaie dans 5 minutes
    finally { clearTimeout(fin); }
  }
}

/** Nettoie la réponse et la coupe en bulles lisibles (3 au plus). */
export function decoupe(t: string, nom: string): string[] {
  t = t.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/\*[^*]*\*/g, ' ').replace(/[*_#`]/g, '').replace(/\p{Extended_Pictographic}|\u200d|\ufe0f/gu, '').replace(/\s+/g, ' ').trim();
  if (t.startsWith(nom)) t = t.slice(nom.length).replace(/^\s*:\s*/, '§').replace(/^(?!§)/, nom).replace(/^§/, ''); t = t.replace(/^[«"“]\s*([^«»"“”]*?)\s*[»"”]$/, '$1').trim();
  const out: string[] = []; for (const f of t.match(/[^.!?…]+[.!?…]*/g) ?? []) { const s = f.trim(); if (!s) continue; const d = out.length - 1; if (d >= 0 && out[d].length + s.length < 90) out[d] += ' ' + s; else out.push(s); }
  return out.slice(0, 3).map((s) => (s.length > 180 ? s.slice(0, 177).replace(/\s\S*$/, '') + '…' : s));
}
