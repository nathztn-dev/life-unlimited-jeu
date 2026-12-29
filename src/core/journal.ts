// Journal de plantage : note sur ce téléphone (nulle part ailleurs) où on était quand la page s'est fermée toute seule, et les erreurs du jeu.
const VIE = 'life-unlimited-vie', LISTE = 'life-unlimited-journal';
export type Etat = { lieu: string; ou: string; minutes: number; images: number; qualite: string; quoi: string };
type Vie = Etat & { t: number; bien: boolean };
type Ligne = { t: number; genre: 'plantage' | 'erreur'; texte: string };
const lit = <T,>(k: string, d: T): T => { try { return (JSON.parse(localStorage.getItem(k) ?? 'null') as T) ?? d; } catch { return d; } }, ecrit = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* pas de mémoire ici */ } };

export class Journal {
  private liste = lit<Ligne[]>(LISTE, []); private debut = Date.now(); private vie: Vie | null = null; private t = 0;
  /** La dernière partie s'est-elle arrêtée toute seule, il y a peu ? */ readonly plante: boolean; /** Plantages des dernières 24 h. */ readonly recents: number;
  constructor() {
    const v = lit<Vie | null>(VIE, null); this.plante = !!v && !v.bien && Date.now() - v.t < 6 * 3600e3; if (this.plante && v) this.note('plantage', `${v.lieu}, ${v.ou || 'dehors'} (${v.quoi}), après ${v.minutes} min, ${v.images} Mo d’images, qualité ${v.qualite}`, v.t); try { localStorage.removeItem(VIE); } catch { /* rien */ }
    this.recents = this.liste.filter((l) => l.genre === 'plantage' && Date.now() - l.t < 24 * 3600e3).length;
    addEventListener('error', (e) => { if (e.message) this.note('erreur', `${e.message} (${(e.filename ?? '').split('/').pop()}:${e.lineno})`); }); addEventListener('unhandledrejection', (e) => this.note('erreur', String((e.reason as Error)?.message ?? e.reason)));
    // Fermer la page ou changer d'application n'est pas un plantage
    const fin = () => { if (this.vie) { this.vie.bien = true; ecrit(VIE, this.vie); } }; addEventListener('pagehide', fin); addEventListener('beforeunload', fin); document.addEventListener('visibilitychange', () => { if (document.hidden) fin(); else if (this.vie) { this.vie.bien = false; ecrit(VIE, this.vie); } });
  }
  note(genre: Ligne['genre'], texte: string, t = Date.now()) { const d = this.liste[this.liste.length - 1]; if (d && d.texte === texte && t - d.t < 60e3) return; this.liste.push({ t, genre, texte: texte.slice(0, 220) }); this.liste = this.liste.slice(-15); ecrit(LISTE, this.liste); }
  /** Pendant qu'on joue : un petit signe de vie toutes les 3 secondes. */
  vit(dt: number, f: () => Omit<Etat, 'minutes'>) { if ((this.t -= dt) > 0 || document.hidden) return; this.t = 3; this.vie = { ...f(), minutes: Math.round((Date.now() - this.debut) / 60e3), t: Date.now(), bien: false }; ecrit(VIE, this.vie); }
  /** On recharge la page exprès. */ calme() { if (this.vie) { this.vie.bien = true; ecrit(VIE, this.vie); } }
  get vide() { return !this.liste.length; }
  get texte() { const d = (t: number) => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); return this.liste.length ? [...this.liste].reverse().map((l) => `${d(l.t)} · ${l.genre} : ${l.texte}`).join('\n') : 'Rien à signaler : aucun plantage noté.'; }
}
