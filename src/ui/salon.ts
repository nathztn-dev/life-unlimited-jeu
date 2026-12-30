/** Les écrans pour jouer à plusieurs : rejoindre avec un code, voir qui est là, lancer une manche, le compteur et les réactions. */
import type { Game } from '../game';
import { CARTES, MOTS, type Carte, type Partie } from '../systems/partie';

const REFUS = { absente: 'Aucune partie avec ce code.', pleine: 'Cette partie est déjà pleine (4 joueurs).', pris: 'Ce code est pris, réessaie.', injoignable: 'Impossible de joindre le serveur à plusieurs. Vérifie ta connexion (ou le serveur n’est pas encore installé).' };
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, classe: string, dans?: HTMLElement, texte = '') => { const e = document.createElement(tag); if (classe) e.className = classe; if (texte) e.textContent = texte; dans?.append(e); return e; };
const lettres = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');

export class Salon {
  private panneau = el('div', 'sheet salon'); private page = el('div', 'page', this.panneau);
  private barre = el('div', 'multi'); private badge = el('button', 'manche', this.barre); private bulleB = el('button', 'mot', this.barre, '💬'); private mots = el('div', 'mots', this.barre);
  private voile = el('div', 'compte'); private chiffre: HTMLElement; private qui: HTMLElement;
  private ouvert = false; private message = ''; private occupe = false; private code = ''; private vu = '';
  private ecran = { ferme: () => this.ferme() };

  constructor(private g: Game, private P: Partie) {
    this.panneau.setAttribute('data-ecran', ''); this.panneau.setAttribute('role', 'dialog'); this.panneau.setAttribute('aria-label', 'Jouer à plusieurs');
    this.qui = el('p', '', this.voile); this.chiffre = el('strong', '', this.voile); const q = el('button', '', this.voile, 'Quitter la partie'); q.onclick = () => P.quitte();
    this.badge.onclick = () => this.ouvre(); this.bulleB.onclick = () => this.mots.classList.toggle('on');
    MOTS.forEach((m, i) => { el('button', '', this.mots, m).onclick = () => { this.mots.classList.remove('on'); P.dire(i); }; });
    this.barre.hidden = true; this.voile.hidden = true; document.body.append(this.barre, this.panneau, this.voile);
  }

  ouvre() {
    const g = this.g; if (g.mode === 'title' || g.mode === 'pause') g.play(); if (g.mode === 'carte') g.fermeCarte(); g.chat.ferme(); g.tel.ferme();
    this.ouvert = true; this.panneau.classList.add('on'); if (g.ecran !== this.ecran) { g.ecran?.ferme(); g.montre(this.ecran); } this.vu = ''; this.dessine();
  }
  ferme() { if (!this.ouvert) return; this.ouvert = false; this.panneau.classList.remove('on'); (document.activeElement as HTMLElement | null)?.blur(); if (this.g.ecran === this.ecran) this.g.montre(null); }

  private bouton(dans: HTMLElement, texte: string, fait: () => void, classe = '') { const b = el('button', classe, dans, texte); b.onclick = fait; return b; }

  private async entre(code: string, pseudo: string, creer: boolean) {
    if (!this.P.on && (this.g.jobs.on || this.g.focus || this.g.house.bath.on)) { this.message = 'Termine d’abord ce que tu fais.'; return this.dessine(); }
    pseudo = pseudo.trim().slice(0, 14); if (!pseudo) { this.message = 'Choisis d’abord un pseudo.'; return this.dessine(); }
    if (!creer && !/^[A-Z]{4}$/.test(code)) { this.message = 'Le code fait 4 lettres.'; return this.dessine(); }
    try { localStorage.setItem('lu-pseudo', pseudo); } catch { /* sans mémoire */ }
    this.occupe = true; this.message = 'Connexion…'; this.vu = ''; this.dessine();
    let r = await this.P.rejoins(creer ? lettres() : code, pseudo, creer); if (r === 'pris') r = await this.P.rejoins(lettres(), pseudo, true);
    this.occupe = false; this.message = r ? REFUS[r] : ''; this.vu = ''; this.dessine();
  }

  /** Refait le panneau quand quelque chose a changé. */
  dessine() {
    if (!this.ouvert) return; const P = this.P, E = P.E, dedans = P.on && P.net.ouvert;
    const cle = JSON.stringify([dedans, P.net.hote, [...P.net.joueurs], E.phase, E.carte, E.trouves, E.scores, this.message, this.occupe]); if (cle === this.vu) return; this.vu = cle;
    const garde = [...this.page.querySelectorAll('input')].map((i) => i.value); this.page.textContent = '';
    const tete = el('header', '', this.page); el('h2', 'script', tete, 'Cache-cache'); this.bouton(tete, dedans ? 'Se balader' : 'Retour', () => this.ferme());
    if (!dedans) {
      let memo = ''; try { memo = localStorage.getItem('lu-pseudo') ?? ''; } catch { /* sans mémoire */ }
      const champs = el('div', 'entrer', this.page);
      const nom = el('input', '', champs); nom.type = 'text'; nom.placeholder = 'Ton pseudo'; nom.maxLength = 14; nom.autocomplete = 'off'; nom.value = garde[0] ?? memo;
      this.bouton(champs, 'Créer une partie', () => void this.entre('', nom.value, true), 'fort').disabled = this.occupe;
      const code = el('input', 'code', champs); code.type = 'text'; code.placeholder = 'CODE'; code.maxLength = 4; code.autocapitalize = 'characters'; code.autocomplete = 'off'; code.value = garde[1] ?? this.code; code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z]/g, ''); this.code = code.value; };
      this.bouton(champs, 'Rejoindre', () => void this.entre(code.value, nom.value, false), 'fort').disabled = this.occupe;
      el('p', 'note', this.page, this.message || 'De 2 à 4 joueurs. Donne ton code seulement à des gens que tu connais.');
      if (P.on) this.bouton(el('div', 'pied', this.page), 'Retour à ma partie solo', () => P.quitte());
      return;
    }
    const haut = el('div', 'haut', this.page); el('strong', 'le-code', haut, P.net.code); el('span', 'note', haut, P.net.joueurs.size < 2 ? 'Donne ce code à tes amis.' : `${P.net.joueurs.size} joueurs`);
    const liste = el('ul', 'qui', this.page);
    for (const [id, n] of [...P.net.joueurs].sort((a, b) => (E.scores[b[0]] ?? 0) - (E.scores[a[0]] ?? 0) || a[0] - b[0])) {
      const li = el('li', '', liste); el('span', '', li, (id === P.net.hote ? '★ ' : '') + n + (id === P.net.id ? ' (toi)' : '') + (E.phase !== 'salon' && id === E.chercheur ? ' · cherche' : E.trouves.includes(id) ? ' · trouvé' : ''));
      el('b', '', li, `${E.scores[id] ?? 0} pt`);
    }
    const bas = el('div', 'pied', this.page);
    if (E.phase === 'fin') el('p', 'note', bas, E.joueurs.filter((j) => j !== E.chercheur && !E.trouves.includes(j)).length ? 'Fin de la manche : ceux qui n’ont pas été trouvés gagnent 2 points.' : 'Fin de la manche : tout le monde a été trouvé !');
    if (E.phase === 'salon' || E.phase === 'fin') {
      if (P.net.suisHote) {
        const cartes = el('div', 'cartes', bas); for (const [c, n] of Object.entries(CARTES)) this.bouton(cartes, n, () => P.choisis(c as Carte), c === E.carte ? 'sel' : '');
        this.bouton(bas, P.net.joueurs.size < 2 ? 'Il faut au moins 2 joueurs' : E.manche ? 'Manche suivante' : 'Lancer le cache-cache', () => P.lance(E.carte), 'fort lancer').disabled = P.net.joueurs.size < 2;
      } else el('p', 'note', bas, `${P.nom(P.net.hote)} lance la manche (${CARTES[E.carte]}).`);
    } else el('p', 'note', bas, E.joueurs.includes(P.net.id) ? 'Manche en cours.' : 'Une manche est en cours : tu joueras à la prochaine.');
    this.bouton(bas, 'Quitter la partie', () => P.quitte(), 'quitter');
  }

  /** Le compteur en haut de l'écran, et le voile noir de celui qui compte. */
  update() {
    const P = this.P, E = P.E, g = this.g, joue = P.net.ouvert && g.mode !== 'title';
    this.barre.hidden = !P.on || !joue || this.ouvert || g.mode !== 'play';
    const t = P.reste, temps = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, caches = E.joueurs.length - 1;
    const b = !P.enManche ? `👥 ${P.net.code} · ${P.net.joueurs.size}` : E.phase === 'depart' ? 'On se prépare…' : E.phase === 'cache' ? `🙈 Cache-toi ! ${temps}` : `🔎 ${temps} · ${E.trouves.length}/${caches}`;
    if (this.badge.textContent !== b) this.badge.textContent = b;
    const compte = P.enManche && P.chercheur && E.phase === 'cache' && g.mode !== 'sleep'; this.voile.hidden = !compte;
    if (compte) { this.qui.textContent = 'Ferme les yeux, tu comptes…'; const s = String(t); if (this.chiffre.textContent !== s) this.chiffre.textContent = s; }
    if (this.ouvert) this.dessine();
  }
}
