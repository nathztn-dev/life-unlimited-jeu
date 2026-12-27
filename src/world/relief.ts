// Forme de l'île : où est le rivage, à quelle hauteur est le sol, et comment bougent les vagues.
// Repère de l'île : x vers l'est, z vers le sud (la grande plage est au sud). Le niveau de la mer est à 0.
import * as THREE from 'three';

/** Position de l'île dans le monde : très loin de la ville, on ne voit jamais les deux en même temps. */
export const ILE = { x: 3000, z: 0 };
/** Zone couverte par le relief (mètres, repère de l'île). */
export const ZONE = { x0: -140, x1: 140, z0: -125, z1: 145, pas: 1.6 };
/** Distance du rivage (en mer) au-delà de laquelle on ne peut plus nager. */
export const LIMITE = 45;

const sm = THREE.MathUtils.smoothstep;
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Bruit doux entre 0 et 1. */
export function bruit(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Positif sur l'île, négatif en mer. La baie est creusée au milieu de la côte sud. */
function forme(x: number, z: number) {
  const zz = z + 10 * Math.exp(-((x / 34) ** 2)) * sm(z, 0, 30), n = (bruit(x * 0.034 + 7, z * 0.034 + 3) - 0.5) * 0.17 + (bruit(x * 0.09, z * 0.09 + 9) - 0.5) * 0.035;
  return 1 + n - Math.hypot(x / 78, zz / 58);
}
/** Distance au rivage en mètres : positive sur la terre, négative dans l'eau. */
export function rivage(x: number, z: number) {
  const f = forme(x, z), e = 0.6, gx = (forme(x + e, z) - f) / e, gz = (forme(x, z + e) - f) / e; return f / Math.max(0.006, Math.hypot(gx, gz));
}
/** Au-delà des bouées : un plateau de corail, un tombant, puis une plaine de sable à trente mètres (hauteur ajoutée à -8 m). */
function large(x: number, z: number, e: number) {
  const k = e + (bruit(x * 0.021 + 3, z * 0.021 + 8) - 0.5) * 24 * sm(e, 48, 80);
  return -4.5 * sm(k, 47, 72) - 13 * sm(k, 88, 118) - 5 * sm(k, 125, 240) + (bruit(x * 0.055, z * 0.055 + 5) - 0.5) * 3 * sm(e, 50, 66) * (1 - sm(k, 86, 98)) + (bruit(x * 0.17 + 2, z * 0.17) - 0.5) * 0.7 * sm(e, 48, 60) + (bruit(x * 0.03 + 9, z * 0.03) - 0.5) * 3 * sm(k, 112, 130);
}
/** Hauteur du sol (fond de l'eau compris). */
export function sol(x: number, z: number, d = rivage(x, z)) {
  if (d < -44) return -8 + large(x, z, -d);
  if (d <= 0) return Math.max(-8, -(1.75 * (1 - Math.exp(d / 13)) - 0.05 * d + 0.004 * Math.max(0, -d - 14) ** 2) + (bruit(x * 0.12, z * 0.12) - 0.5) * 0.22 * sm(-d, 2, 12));
  const nord = sm(-z, 14, 36), y = 1.55 * (1 - Math.exp(-d / 15)) + (bruit(x * 0.11, z * 0.11) - 0.5) * 0.34 * sm(d, 5, 20) * (1 - sm(d, 26, 36));
  return y + nord * (sm(d, 1.5, 9) * 1.3 + sm(d, 8, 28) * (1.4 + bruit(x * 0.045 + 4, z * 0.045) * 6));
}
/** z de la côte sud à une distance donnée du rivage (cherche depuis le large). */
export function auSud(x: number, d: number) { let a = 0, b = 160; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (rivage(x, m) > d) a = m; else b = m; } return (a + b) / 2; }

// ---------- Vagues : la même formule ici (pour flotter) et dans le shader de la mer (pour la voir) ----------
/** Décalage le long de la côte : les vagues n'arrivent pas partout en même temps. */
export const retard = (x: number, z: number) => bruit(x * 0.045 + 20, z * 0.045 + 11) * 7;
/** Hauteur de l'eau. d = distance au rivage, fond = hauteur du sol, r = retard. */
export function vague(x: number, z: number, t: number, d: number, fond: number, r: number) {
  const k = sm(-fond, 0.35, 3), houle = 0.1 * Math.sin(x * 0.09 + z * 0.21 + t * 0.95) + 0.06 * Math.sin(x * -0.23 + z * 0.17 + t * 1.3) + 0.035 * Math.sin(x * 0.41 + z * 0.33 + t * 1.9);
  const e = -d, ph = Math.sin(e * 0.5 + t * 0.85 + r), c = (ph * 0.5 + 0.5) ** 4;
  return houle * k + 0.3 * c * sm(e, 1, 7) * (1 - sm(e, 16, 44)) + 0.085 * ph * (1 - sm(e, 0, 8));
}
/** Distance (m) à partir de laquelle la mer finement dessinée autour de l'île laisse la place à la houle du large. */
export const horsZone = (x: number, z: number) => Math.max(Math.abs(x) - ZONE.x1, Math.abs(z - (ZONE.z0 + ZONE.z1) / 2) - (ZONE.z1 - ZONE.z0) / 2);
/** Houle du large : même formule dans sea.ts (HOULE_GLSL). */
export const houle = (x: number, z: number, t: number) => 0.34 * Math.sin(x * 0.055 + z * 0.085 + t * 0.75) + 0.24 * Math.sin(x * -0.12 + z * 0.1 + t * 1.05) + 0.17 * Math.sin(x * 0.25 + z * 0.21 + t * 1.7) + 0.05 * Math.sin(x * -0.31 + z * 0.42 + t * 2.3);
export const HOULE_GLSL = /* glsl */ `
float houle(vec2 p, float t){ return .34*sin(p.x*.055+p.y*.085+t*.75) + .24*sin(p.x*-.12+p.y*.1+t*1.05) + .17*sin(p.x*.25+p.y*.21+t*1.7) + .05*sin(p.x*-.31+p.y*.42+t*2.3); }`;
/** Hauteur de la mer n'importe où : vagues de l'île, puis houle du large. */
export function mer(x: number, z: number, t: number, d = rivage(x, z), fond = sol(x, z, d)) {
  const h = horsZone(x, z); if (h > 0) return houle(x, z, t) * sm(h, 2, 38); const m = Math.max(Math.abs(x), Math.abs(z - 10)); return vague(x, z, t, d, fond, retard(x, z)) * (1 - sm(m, 118, 134));
}
export const VAGUE_GLSL = /* glsl */ `
float vague(vec2 p, float t, float d, float fond, float r){
  float k = smoothstep(.35, 3., -fond), h = .1*sin(p.x*.09+p.y*.21+t*.95) + .06*sin(p.x*-.23+p.y*.17+t*1.3) + .035*sin(p.x*.41+p.y*.33+t*1.9);
  float e = -d, ph = sin(e*.5+t*.85+r), c = pow(ph*.5+.5, 4.);
  return h*k + .3*c*smoothstep(1.,7.,e)*(1.-smoothstep(16.,44.,e)) + .085*ph*(1.-smoothstep(0.,8.,e));
}`;
