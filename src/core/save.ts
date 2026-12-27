// Sauvegarde automatique dans le navigateur.
import type { Look } from '../entities/character';
import type { Memory } from '../entities/npc';
import type { Need } from '../systems/needs';
export type SaveData = { v: 3; couple?: import('../systems/couple').Histoire; rencontre?: import('../systems/rencontre').Faits; mission?: import('../systems/mission').Donnees; minutes: number; money: number; look: Look; needs: Record<Need, number>; pos: [number, number, number] | null; facing: number; lamps: Record<string, boolean>; doors: Record<string, number>; items: Record<string, { p: number[]; q: number[]; eaten: boolean; broken?: boolean }>; people: Record<string, Memory>; foodDay: number; cars?: Record<string, [number, number, number]>; /** Graine du temps qu'il fait. */ meteo?: number; /** Téléphone : messages et opérations. */ telephone?: import('../systems/telephone').Telephone['data']; /** Pêche : poissons du seau et plats en cuisine. */ peche?: { seau: import('../systems/peche').NomPoisson[]; plats: import('../systems/peche').NomPoisson[] }; /** Notes et avancement à l'école. */ ecole?: import('../systems/school').School['data']; /** Achats, dettes et vêtements possédés. */ magasin?: import('../systems/shops').Shops['data']; /** Paies touchées. */ metiers?: import('../systems/jobs').Jobs['data']; /** Partie enregistrée pendant les vacances sur l'île. */ ile?: boolean; /** Voyage en avion : billet, étape. */ voyage?: import('../systems/voyage').VoyageData; /** Vient d'une version où les voisins habitaient ailleurs. */ old?: boolean };
const KEY = 'life-unlimited-save';
export const Save = {
  read(): SaveData | null { try { const d = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (d?.v === 1) { d.v = 2; d.pos = null; d.items = {}; d.doors = {}; } /* la maison a changé : on garde ta vie, pas les positions */ if (d?.v === 2) { d.v = 3; d.old = true; } /* la ville a changé : les maisons des voisins aussi */ return d?.v === 3 ? d : null; } catch { return null; } },
  write(d: SaveData) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } },
  clear() { try { localStorage.removeItem(KEY); } catch { /* rien */ } },
};
