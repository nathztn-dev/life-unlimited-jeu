/** La liaison avec le serveur à plusieurs : on entre dans une partie, on envoie et on reçoit des petits messages. */
import { JEU_URL } from '../data/reseau';

export type Message = { t: string; de?: number; [k: string]: unknown };
export type Refus = 'absente' | 'pleine' | 'pris' | 'injoignable';

export class Reseau {
  private ws: WebSocket | null = null;
  id = 0; hote = 0; code = '';
  readonly joueurs = new Map<number, string>();
  recoit: (m: Message) => void = () => {};
  /** La liaison est tombée toute seule. */ coupe: () => void = () => {};

  get ouvert() { return !!this.ws && this.id > 0; }
  get suisHote() { return this.ouvert && this.id === this.hote; }

  /** Entre dans la partie `code` (ou la crée). Échoue avec la raison du refus. */
  rejoins(code: string, nom: string, creer: boolean) {
    this.ferme();
    return new Promise<void>((bon, mauvais) => {
      let ws: WebSocket, fini = false;
      const rate = (r: Refus) => { if (fini) return; fini = true; clearTimeout(t); this.ferme(); mauvais(r); };
      const t = setTimeout(() => rate('injoignable'), 9000);
      try { ws = new WebSocket(`${JEU_URL}/salle/${code}?nom=${encodeURIComponent(nom)}${creer ? '&creer=1' : ''}`); } catch { rate('injoignable'); return; }
      this.ws = ws;
      ws.onmessage = (e) => {
        if (ws !== this.ws) return;
        let m: Message; try { m = JSON.parse(e.data as string) as Message; } catch { return; }
        if (m.t === 'refus') return rate(m.raison as Refus);
        if (m.t === 'bienvenue') { this.id = m.id as number; this.hote = m.hote as number; this.code = code; this.joueurs.clear(); for (const j of m.joueurs as { id: number; nom: string }[]) this.joueurs.set(j.id, j.nom); fini = true; clearTimeout(t); bon(); }
        else if (m.t === 'entre') this.joueurs.set(m.id as number, m.nom as string);
        else if (m.t === 'part') { this.joueurs.delete(m.id as number); this.hote = m.hote as number; }
        this.recoit(m);
      };
      ws.onclose = () => { if (ws !== this.ws) return; if (!fini) return rate('injoignable'); this.ws = null; this.id = 0; this.joueurs.clear(); this.coupe(); };
      ws.onerror = () => { /* la fermeture suit */ };
    });
  }
  envoie(m: Message) { if (this.ouvert && this.ws!.readyState === 1) this.ws!.send(JSON.stringify(m)); }
  ferme() { const w = this.ws; this.ws = null; this.id = 0; this.joueurs.clear(); if (w) { w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch { /* déjà fermé */ } } }
}
