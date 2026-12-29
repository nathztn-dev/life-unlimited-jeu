// Le temps qu'il fait : chaque jour a ses températures et son ciel, tirés au hasard (mais fixes pour une partie donnée).
export type Temps = 'soleil' | 'nuages' | 'couvert' | 'pluie' | 'orage';
export type Jour = { temps: Temps; tmin: number; tmax: number; ciel: number; de: number; a: number };
/** Où il fait ce temps : la ville (false), l'île (true), la montagne ou la jungle. */ export type Climat = boolean | 'mont' | 'jungle';
export const NOMS: Record<Temps, string> = { soleil: 'Ciel dégagé', nuages: 'Éclaircies', couvert: 'Couvert', pluie: 'Pluie', orage: 'Orage' };

export class Meteo {
  data = { graine: 1 + Math.floor(Math.random() * 1e9) };
  private cache = new Map<string, Jour>();
  jour(d: number, ile: Climat = false): Jour {
    const cle = this.data.graine + ':' + d + ':' + (ile === true ? 1 : ile || 0); let j = this.cache.get(cle); if (j) return j;
    let s = (this.data.graine ^ Math.imul(d + 1, 2654435761) ^ (ile === 'mont' ? 0x2c1b3c6d : ile === 'jungle' ? 0x297a2d39 : ile ? 0x5bd1e995 : 0)) >>> 0; const R = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // La première journée d'une partie est toujours belle.
    const x = d === 1 ? 0 : R(), temps: Temps = ile === 'mont' ? (x < 0.42 ? 'soleil' : x < 0.62 ? 'nuages' : x < 0.7 ? 'couvert' : 'pluie') : ile === 'jungle' ? (x < 0.3 ? 'soleil' : x < 0.62 ? 'nuages' : x < 0.7 ? 'couvert' : x < 0.93 ? 'pluie' : 'orage') : ile ? (x < 0.62 ? 'soleil' : x < 0.86 ? 'nuages' : x < 0.93 ? 'couvert' : x < 0.98 ? 'pluie' : 'orage') : x < 0.36 ? 'soleil' : x < 0.6 ? 'nuages' : x < 0.75 ? 'couvert' : x < 0.93 ? 'pluie' : 'orage';
    const base = ile === 'mont' ? -5 + R() * 7 : ile === 'jungle' ? 28 + R() * 5 : ile ? 25 + R() * 6 : 10 + R() * 16, frais = temps === 'pluie' || temps === 'orage' ? 3 : temps === 'couvert' ? 2 : 0, tmax = Math.round(base - frais + (temps === 'soleil' ? 2 : 0)), tmin = Math.round(tmax - 5 - R() * (ile === 'jungle' ? 2 : 6));
    const de = Math.floor(6 + R() * 11), a = Math.min(23, de + (temps === 'orage' ? 2 : 3 + Math.floor(R() * 8)));
    const ciel = { soleil: 0.14, nuages: 0.42, couvert: 0.66, pluie: 0.78, orage: 0.92 }[temps];
    this.cache.set(cle, (j = { temps, tmin, tmax, ciel, de, a })); return j;
  }
  /** Nom du temps : à la montagne, il neige. */ nom(t: Temps, ile: Climat = false) { return ile === 'mont' && t === 'pluie' ? 'Neige' : ile === 'jungle' && t === 'pluie' ? 'Averse' : NOMS[t]; }
  /** Température à une heure donnée : la plus fraîche vers 5 h, la plus chaude vers 15 h. */
  degres(d: number, h: number, ile: Climat = false) { const j = this.jour(d, ile), up = h >= 5 && h <= 15 ? (1 - Math.cos(((h - 5) / 10) * Math.PI)) / 2 : (1 + Math.cos((((h - 15 + 24) % 24) / 14) * Math.PI)) / 2; return Math.round(j.tmin + (j.tmax - j.tmin) * up); }
  /** Force de la pluie, de 0 à 1, avec un début et une fin progressifs. */
  pluie(d: number, h: number, ile: Climat = false) { const j = this.jour(d, ile); if (j.temps !== 'pluie' && j.temps !== 'orage') return 0; return Math.max(0, Math.min(1, (h - j.de) * 3, (j.a - h) * 3)); }
  /** Couverture nuageuse : elle change doucement d'un jour au suivant et se charge quand il pleut. */
  ciel(d: number, h: number, ile: Climat = false) { const j = this.jour(d, ile), veille = d > 1 ? this.jour(d - 1, ile).ciel : j.ciel, k = Math.min(1, h / 3); let c = veille + (j.ciel - veille) * k + Math.sin((d * 24 + h) * 1.7) * 0.05; if ((j.temps === 'pluie' || j.temps === 'orage') && this.pluie(d, h, ile) === 0) c -= 0.22; return Math.max(0.05, Math.min(0.95, c)); }
  /** Temps qu'il fait à cette heure (une journée pluvieuse a aussi des moments secs). */
  maintenant(d: number, h: number, ile: Climat = false): Temps { const t = this.jour(d, ile).temps; return (t === 'pluie' || t === 'orage') && this.pluie(d, h, ile) === 0 ? 'couvert' : t; }
}
