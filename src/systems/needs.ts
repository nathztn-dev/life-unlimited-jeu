// Les besoins du personnage. Rien n'est obligatoire : ils influencent, ils n'imposent pas.
export type Need = 'energie' | 'faim' | 'hygiene' | 'vessie' | 'social' | 'plaisir';
export const NEEDS: [Need, string, number][] = [ // nom affiché, perte par heure de jeu
  ['energie', 'Énergie', 4.6], ['faim', 'Faim', 6], ['hygiene', 'Hygiène', 3.6], ['vessie', 'Vessie', 8], ['social', 'Social', 3], ['plaisir', 'Plaisir', 4],
];
/** Les barres descendent quatre fois moins vite que les pertes notées ci-dessus. */
const LENT = 4;
export class Needs {
  v: Record<Need, number> = { energie: 92, faim: 58, hygiene: 62, vessie: 45, social: 55, plaisir: 60 };
  private warned = new Set<Need>();
  constructor(private warn: (t: string) => void) {}
  get(n: Need) { return this.v[n]; }
  set(n: Need, x: number) { this.v[n] = Math.max(0, Math.min(100, x)); if (x > 30) this.warned.delete(n); }
  add(n: Need, x: number) {
    if (x > 0 && n === 'social') x *= 2; // parler remonte vite
    if (x > 0 && n === 'plaisir' && this.v.social <= 0) x *= 0.3; // seul au monde, rien ne fait vraiment plaisir
    this.set(n, this.v[n] + x);
  }
  update(minutes: number, k: Partial<Record<Need, number>> = {}) {
    for (const [n, , loss] of NEEDS) {
      this.set(n, this.v[n] - ((loss * minutes) / 60 / LENT) * (k[n] ?? 1));
      if (this.v[n] < 18 && !this.warned.has(n)) { this.warned.add(n); this.warn({ energie: 'Tu tombes de sommeil…', faim: 'Ton ventre gargouille.', hygiene: 'Une douche ne serait pas de trop.', vessie: 'Il faudrait trouver des toilettes…', social: 'Voir du monde te ferait du bien.', plaisir: "Tu t'ennuies un peu." }[n]); }
    }
  }
}
