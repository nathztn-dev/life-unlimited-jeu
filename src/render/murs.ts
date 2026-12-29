// Derrière les murs : ce qu'un bâtiment cache entièrement n'a pas besoin d'être dessiné.
import * as THREE from 'three';
import { BLOCKS, HOMES } from '../data/plans';

/** Bâtiments pleins : x0, z0, x1, z1, hauteur. Un peu rognés, pour ne jamais cacher quelque chose qui dépasse. */
const PLEINS: number[][] = []; const RAS = 0.45;
{ const add = (a: number, b: number, c: number, d: number, h: number) => PLEINS.push([Math.min(a, c) + RAS, Math.min(b, d) + RAS, Math.max(a, c) - RAS, Math.max(b, d) - RAS, h]); for (const h of HOMES) if (!h.flat) { const s = h.r === 2 ? -1 : 1; add(h.x, h.z, h.x + h.w * s, h.z + h.d * s, 2.75 * h.levels.length); } add(-3.4, -3.4, 13.3, 10.3, 2.75); for (const b of BLOCKS) add(b.x, b.z, b.x + 14, b.z + 12, 8.2); }

export class Murs {
  private O: number[][] = []; private P = new THREE.Vector3();
  /** De près, on voit à travers les fenêtres : ce bâtiment-là ne cache plus rien. */
  regarde(cam: THREE.Vector3) { this.P.copy(cam); this.O = PLEINS.filter((o) => cam.x < o[0] - 10 || cam.x > o[2] + 10 || cam.z < o[1] - 10 || cam.z > o[3] + 10); }
  /** La ligne de l'œil à ce point traverse-t-elle ce bâtiment, bien avant le point ? */
  private coupe(o: number[], x: number, y: number, z: number) {
    const p = this.P; let a = 0, b = 1; for (let k = 0; k < 3; k++) { const s = k === 0 ? p.x : k === 1 ? p.y : p.z, d = (k === 0 ? x : k === 1 ? y : z) - s, lo = k === 0 ? o[0] : k === 1 ? -1 : o[1], hi = k === 0 ? o[2] : k === 1 ? o[4] : o[3]; if (Math.abs(d) < 1e-6) { if (s < lo || s > hi) return false; continue; } let u = (lo - s) / d, v = (hi - s) / d; if (u > v) [u, v] = [v, u]; if (u > a) a = u; if (v < b) b = v; if (a > b) return false; } return true;
  }
  /** Une boule est-elle entièrement cachée par un seul bâtiment ? (Un bâtiment est une boîte : si les huit coins sont cachés, tout l'est.) */
  cache(c: THREE.Vector3, r: number) { for (const o of this.O) { if (!this.coupe(o, c.x, c.y, c.z)) continue; let ok = true; for (let i = 0; i < 8 && ok; i++) ok = this.coupe(o, c.x + (i & 1 ? r : -r), c.y + (i & 2 ? r : -r), c.z + (i & 4 ? r : -r)); if (ok) return true; } return false; }
}
