// Le serveur pour jouer à plusieurs : il ne fait que passer les messages entre les joueurs d'une même partie (4 au plus).
// Séparé du serveur de l'IA (dossier serveur/), qu'il ne touche pas.
const MAX = 4;
const AUTORISE = /^(https:\/\/nathztn-dev\.github\.io|https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;

export default {
  async fetch(req, env) {
    const salle = new URL(req.url).pathname.match(/^\/salle\/([A-Z]{4})$/);
    if (!salle) return new Response('Tout marche : le serveur à plusieurs de Life Unlimited est prêt.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket attendu', { status: 426 });
    const origine = req.headers.get('Origin');
    if (origine && !AUTORISE.test(origine)) return new Response('interdit', { status: 403 });
    return env.SALLES.get(env.SALLES.idFromName(salle[1])).fetch(req);
  },
};

/** Une partie : ses joueurs sont les connexions ouvertes. Vide, son code reste valable dix minutes (un téléphone coupe la liaison quand on change d'application). */
export class Salle {
  constructor(ctx) { this.ctx = ctx; this.debit = new Map(); }

  joueurs(sauf) {
    return this.ctx.getWebSockets().filter((w) => w !== sauf && w.readyState === 1).map((w) => ({ w, j: w.deserializeAttachment() })).filter((x) => x.j);
  }
  dire(message, sauf) {
    const texte = JSON.stringify(message);
    for (const { w } of this.joueurs(sauf)) { try { w.send(texte); } catch { /* parti */ } }
  }

  async fetch(req) {
    const url = new URL(req.url), creer = url.searchParams.get('creer') === '1';
    const nom = (url.searchParams.get('nom') || 'Joueur').replace(/[<>]/g, '').slice(0, 14);
    const [client, serveur] = Object.values(new WebSocketPair());
    const la = this.joueurs();
    const recente = !la.length && Date.now() - ((await this.ctx.storage.get('vide')) ?? 0) < 600000;
    const refus = creer && (la.length || recente) ? 'pris' : !creer && !la.length && !recente ? 'absente' : la.length >= MAX ? 'pleine' : null;
    if (refus) {
      serveur.accept(); serveur.send(JSON.stringify({ t: 'refus', raison: refus })); serveur.close(4000, refus);
      return new Response(null, { status: 101, webSocket: client });
    }
    this.ctx.acceptWebSocket(serveur);
    const id = 1 + Math.max(0, ...la.map((x) => x.j.id));
    serveur.serializeAttachment({ id, nom });
    const tous = [...la.map((x) => x.j), { id, nom }];
    serveur.send(JSON.stringify({ t: 'bienvenue', id, hote: Math.min(...tous.map((j) => j.id)), joueurs: tous }));
    this.dire({ t: 'entre', id, nom }, serveur);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, texte) {
    const j = ws.deserializeAttachment();
    if (!j || typeof texte !== 'string' || texte.length > 4000) return;
    // Pas plus de 30 messages par seconde et par joueur
    const s = Math.floor(Date.now() / 1000), d = this.debit.get(j.id);
    if (d && d.s === s) { if (++d.n > 30) return; } else this.debit.set(j.id, { s, n: 1 });
    let m;
    try { m = JSON.parse(texte); } catch { return; }
    if (!m || typeof m !== 'object') return;
    this.dire({ ...m, de: j.id }, ws);
  }

  webSocketClose(ws) { return this.parti(ws); }
  webSocketError(ws) { return this.parti(ws); }
  async parti(ws) {
    const j = ws.deserializeAttachment();
    try { ws.close(); } catch { /* déjà fermé */ }
    if (!j) return;
    ws.serializeAttachment(null);
    const reste = this.joueurs(ws);
    if (reste.length) this.dire({ t: 'part', id: j.id, hote: Math.min(...reste.map((x) => x.j.id)) }, ws);
    else await this.ctx.storage.put('vide', Date.now());
  }
}
