// La carte : mini-carte en bas à gauche (elle tourne avec le regard), grande carte (M), repères des lieux, point à placer et trajet GPS.
import type { Loin } from '../data/destinations';
import * as THREE from 'three';
import type { Game } from '../game';
import { BLOCKS, HOMES } from '../data/plans';
import { longueur, NOEUDS, type P2, RUES, surRue, trajet } from '../data/routes';
import { BUREAUX, SHOPS } from '../world/town';
import { auSud, ILE, rivage } from '../world/relief';

export type Icone = 'maison' | 'ecole' | 'panier' | 'pain' | 'haut' | 'couverts' | 'avion' | 'voiture' | 'colis' | 'arbre' | 'lit' | 'verre' | 'poisson' | 'jet' | 'sousmarin' | 'gens' | 'point' | 'police' | 'piscine' | 'sac' | 'croix' | 'ski' | 'telesiege' | 'montagne' | 'pont' | 'temple' | 'tyro';
export type Repere = { id: string; nom: string; x: number; z: number; icone: Icone; teinte: string; /** Toujours montré au bord de la mini-carte. */ bord?: boolean };
type But = { x: number; z: number; nom: string; id?: string };
type Lieu = 'ville' | Loin;

const GPS = '#c58bff', JAUNE = '#ffd34d', CLAIR = '#f3f1ea';
/** Dessins des repères, dans une case de 24 × 24 : [plein, trait]. */
const DESSINS: Record<Icone, [string, string]> = {
  pont: ['', 'M3.6 5v14.400M20.400 5v14.400M3.600 7c5 7 11.800 7 16.800 0M3.600 15.600h16.800M8 11.200v4.400M12 12.400v3.200M16 11.200v4.400'], temple: ['M9.600 3.600h4.800v3.800h3v4.200h2.800v4.200H22v4.600H2v-4.600h1.800v-4.200h2.800V7.400h3zM10.800 12.600v7.800h2.400v-7.800z', ''], tyro: ['M12 10.400a2.300 2.300 0 1 0 .02 0zM8.800 21.400l1-5.600h4.400l1 5.600z', 'M2.400 4 21.600 8.800M12 6.600v4'],
  maison: ['M3 12.2 12 4l9 8.2-1.4 1.4L12 6.9l-7.6 6.7zM6 13.4 12 8.2l6 5.2V20h-4.4v-4.6h-3.2V20H6z', ''], ecole: ['M1.8 9.6 12 5l10.2 4.6L12 14.2zM6 13v3.8c3 2.5 9 2.5 12 0V13l-6 2.8z', 'M21 10v5.5'],
  panier: ['M6.3 7.6h14.4l-2 8H8.2zM9.6 17.4a1.7 1.7 0 1 0 .02 0zM16.8 17.4a1.7 1.7 0 1 0 .02 0z', 'M2.6 4.6h2.8l2.6 11'], pain: ['M4.3 19.7c-1.8-1.8-.8-4.6 1.4-6.8l7.2-7.2c2.2-2.2 5-3.2 6.8-1.4s.8 4.6-1.4 6.8l-7.2 7.2c-2.2 2.2-5 3.2-6.8 1.4z', ''],
  haut: ['M8.4 4.4 3.2 7.6l2 4.4 2-1V20h9.6v-9l2 1 2-4.4-5.2-3.2c-1 2.4-6.2 2.4-7.2 0z', ''], couverts: ['', 'M8 20.4V11M5.4 3.8v5.2a2.6 2.6 0 0 0 5.2 0V3.8M8 3.8v6M16.2 20.4V3.8c3.4 2 3.4 8 0 9.6'],
  avion: ['M12 2.4c.9 0 1.5 1 1.5 2.4v4.4l7.7 4.7v2l-7.7-2.4v4.6l2.4 1.8v1.5L12 20.3l-3.9 1.1v-1.5l2.4-1.8v-4.6l-7.7 2.4v-2l7.7-4.7V4.8c0-1.4.6-2.4 1.5-2.4z', ''], voiture: ['M4 11.6 5.8 7c.3-.8.9-1.2 1.7-1.2h9c.8 0 1.4.4 1.7 1.2l1.8 4.6c.6.4 1 1 1 1.8v4.4h-3v-1.6H6v1.6H3v-4.4c0-.8.4-1.4 1-1.8zm2.6-.8h10.8l-1.2-3H7.8z', ''],
  colis: ['M12 2.8 3.8 6.6 12 10.4l8.2-3.8zM3.2 8.2v8.6l8 4v-8.8zM20.8 8.2v8.6l-8 4v-8.8z', ''], arbre: ['M12 2.6 6.4 10H9l-4.6 6.4h6.4v4.8h2.4v-4.8h6.4L15 10h2.6z', ''], lit: ['M2.6 5h2v7.2h7V8.4h7.2c1.6 0 2.6 1 2.6 2.6v8h-2v-3H4.6v3h-2zM8 7.4a2 2 0 1 0 .02 0z', ''], verre: ['M4 4.4h16l-7 8v6h3.6v1.8H7.4v-1.8H11v-6z', ''],
  poisson: ['M2.6 12c3-4.6 9.6-6 14-1.6L21 6.8c-.8 3.4-.8 7 0 10.4l-4.4-3.6c-4.4 4.4-11 3-14-1.6zm4.6-1.4a1.2 1.2 0 1 0 .02 0z', ''], jet: ['M3 14.4 7.6 9h5l2.6 3.4L21.4 13c-1 2.6-2.8 3.8-5.6 3.8H6.4c-1.800 0-3-.8-3.400-2.4z', 'M10 9 8.600 5.600h3M3 20c2-1.600 4-1.600 6 0s4 1.600 6 0 4-1.600 6 0'], sousmarin: ['M3 14c0-3 3.400-4.600 9-4.600s9 1.600 9 4.600-3.400 4.600-9 4.600S3 17 3 14zM10 9V6h4v3z', 'M12 6V3.600h3'],
  sac: ['M3.400 8h17.200c.8 0 1.400.6 1.400 1.400v3.200l-8 1.800v-1.200h-4v1.200l-8-1.800V9.400C2 8.600 2.600 8 3.400 8zM2 14.400l8 1.800v1.200h4v-1.200l8-1.800v4.200c0 .8-.6 1.400-1.400 1.400H3.400c-.8 0-1.400-.6-1.400-1.400z', 'M8.600 7.400V5.200h6.800v2.200'], croix: ['M9 3.400h6V9h5.600v6H15v5.600H9V15H3.400V9H9z', ''],
  ski: ['M17.400 3.400a2 2 0 1 0 .02 0zM10.200 6.600l4.600 2.200c.8.4 1.100 1.300.7 2.100l-1.700 3.200 2.300 3.200-1.700 1.200-3-4.200 1.400-3-2.900-1.300-2.600 1.400-.9-1.700z', 'M3.400 15.800 19 21.400c1 .3 1.800 0 2.400-.8'], telesiege: ['M6.400 13.400h11.200v2.200H6.400zM6.400 9.600h2.200v5H6.400zM15.400 9.600h2.200v5h-2.200z', 'M2.600 5.600 21.400 3.400M12 4.600v9M8.600 18.800h6.800'], montagne: ['M2 19.400 9 6.600l3.600 6 2.200-3.400 7.200 10.200z', ''],
  gens: ['M12 3.600a4 4 0 1 0 .02 0zM4.600 20.400c0-4.600 3-7 7.400-7s7.400 2.400 7.400 7z', ''], point: ['M12 2.200a7 7 0 0 0-7 7c0 5 7 12.600 7 12.600s7-7.600 7-12.600a7 7 0 0 0-7-7zm0 4.400a2.700 2.700 0 1 1-.02 0z', ''], police: ['M12 2.400 4 5.400v6c0 5 3.400 8.600 8 10.200 4.600-1.600 8-5.200 8-10.200v-6z', ''], piscine: ['', 'M3 13c2-1.600 4-1.600 6 0s4 1.600 6 0 4-1.600 6 0M3 18c2-1.600 4-1.600 6 0s4 1.600 6 0 4-1.600 6 0M8 10V5.600c0-2 3-2 3 0M15 10V5.600c0-2 3-2 3 0'],
};
const chemins = new Map<Icone, [Path2D, Path2D]>();
/** Pastille de couleur avec son dessin. */
export function icone(c: CanvasRenderingContext2D, nom: Icone, x: number, y: number, r: number, teinte: string, seul = false) {
  let P = chemins.get(nom); if (!P) chemins.set(nom, (P = DESSINS[nom].map((d) => new Path2D(d)) as [Path2D, Path2D])); const k = (r * (seul ? 2 : 1.36)) / 24; c.save(); c.translate(x, y);
  if (!seul) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = teinte; c.fill(); c.lineWidth = Math.max(1, r * 0.16); c.strokeStyle = 'rgba(10,14,16,.85)'; c.stroke(); }
  c.scale(k, k); c.translate(-12, -12); if (seul) { c.strokeStyle = 'rgba(8,11,13,.9)'; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke(P[0]); c.stroke(P[1]); } c.fillStyle = c.strokeStyle = seul ? teinte : '#fff'; c.lineWidth = 2.2; c.lineCap = c.lineJoin = 'round'; c.fill(P[0], 'evenodd'); c.stroke(P[1]); c.restore();
}
const el = (cls: string, parent: HTMLElement, tag = 'div') => { const e = document.createElement(tag); e.className = cls; parent.append(e); return e; };
export const metres = (d: number) => (d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(5, Math.round(d / 5) * 5) + ' m');

export class Carte {
  /** Destination choisie. */ but: But | null = null; ouverte = false; private boite: HTMLElement; private mini: HTMLCanvasElement; private c: CanvasRenderingContext2D; private info: HTMLElement; private infoT = '';
  private fonds: Partial<Record<Lieu, { img: HTMLCanvasElement; x0: number; z0: number; k: number }>> = {}; private route: P2[] = []; private routeT = 0; private zoom = 2.3; private n = 0; private balise: THREE.Mesh; private L: Repere[] = []; private listeT = 0;
  // Grande carte
  private plein: HTMLElement; private grand: HTMLCanvasElement; private G: CanvasRenderingContext2D; private legende: HTMLElement; private viseur: HTMLElement; private vue = { x: 40, z: 25, k: 6 }; private cur = { x: 0, y: 0 }; private sale = true; private survol: HTMLElement | null = null; private aide: HTMLElement;

  constructor(private g: Game) {
    this.boite = el('radar', g.hud.root); this.mini = el('', this.boite, 'canvas') as HTMLCanvasElement; this.c = this.mini.getContext('2d')!; this.info = el('guide', g.hud.root);
    this.plein = el('grandecarte', document.body); this.grand = el('', this.plein, 'canvas') as HTMLCanvasElement; this.G = this.grand.getContext('2d')!; const cote = el('cote', this.plein); el('script', cote, 'h2').textContent = 'Carte'; this.legende = el('legende', cote); this.aide = el('keys', this.plein); this.viseur = el('viseur', this.plein);
    this.plein.addEventListener('mousemove', (e) => { if (!g.input.locked) { this.cur.x = e.clientX; this.cur.y = e.clientY; if (e.buttons & 1) this.glisse(-e.movementX, -e.movementY); } }); this.plein.addEventListener('wheel', (e) => { e.preventDefault(); this.zoome(-Math.sign(e.deltaY)); }, { passive: false }); let bas = [0, 0]; this.plein.addEventListener('mousedown', (e) => { bas = [e.clientX, e.clientY]; }); this.plein.addEventListener('contextmenu', (e) => e.preventDefault());
    this.plein.addEventListener('mouseup', (e) => { if (g.input.locked) return; if (e.button === 2) this.efface(); else if (Math.hypot(e.clientX - bas[0], e.clientY - bas[1]) < 5) this.clic(); }); addEventListener('resize', () => { this.taille = 0; this.sale = true; });
    const geo = new THREE.CylinderGeometry(0.85, 0.85, 3.2, 28, 1, true), a = new Float32Array(geo.attributes.position.count * 3), P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const k = P.getY(i) > 0 ? 0 : 1; a.set([k, k, k], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.translate(0, 1.6, 0);
    this.balise = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: GPS, vertexColors: true, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.balise.visible = false; this.balise.name = 'balise-gps';
  }
  get objets(): THREE.Object3D[] { return [this.balise]; }
  /** Où l'on est, si une carte existe : pas dans l'aéroport ni dans l'avion. */
  get lieu(): Lieu | null { return this.g.vol?.on ? null : this.g.ile?.on ? 'ile' : ((Object.entries(this.g.autres).find(([, a]) => a?.on)?.[0] as Loin | undefined) ?? 'ville'); }

  // ---------- Repères ----------
  reperes(): Repere[] {
    const g = this.g, W = this.lieu; if (!W) return []; const la = g.la, R: Repere[] = [], put = (id: string, nom: string, x: number, z: number, i: Icone, teinte: string, bord = false) => R.push({ id, nom, x, z, icone: i, teinte, bord });
    if (la) { la.reperes(put); return R; }
    if (W === 'ville') {
      put('maison', 'Chez toi', 7.2, 9.4, 'maison', '#3f8fd0', true); put('aeroport', 'Aéroport (arrêt de la navette)', 11.9, 21.6, 'avion', '#2f9fb5', true); put('ecole', 'École des Tilleuls', 129.6, 26, 'ecole', '#6f63c9');
      put('boulangerie', 'La Mie Dorée, boulangerie', 99.5, 57, 'pain', '#c98a2e'); put('superette', 'Supérette du Marché', 109.5, 57, 'panier', '#3b9460'); put('mode', 'Fil & Coton, vêtements', 89.5, 57, 'haut', '#c25d86'); put('restaurant', 'Le Tilleul, restaurant', 78, 57, 'couverts', '#b8504a');
      put('consigne', 'Consigne à colis (livraisons)', 94, 33.6, 'colis', '#a5743f'); put('emploi', 'Maison de l’emploi', -30, 35.6, 'sac', '#2f7d93'); put('cabinet', 'Cabinet médical', -38, 35.6, 'croix', '#2f9f8f'); put('parc', 'Le parc', 4.5, 38, 'arbre', '#5a9a45'); for (const c of g.cars.list) if (c !== g.cars.mine) put('voiture-' + c.s.id, c.s.label[0].toUpperCase() + c.s.label.slice(1), c.pos.x, c.pos.z, 'voiture', '#59666c');
      for (const c of g.jobs.courier.cibles) put('livraison-' + c.id, 'Livraison : ' + c.nom, c.x, c.z, 'colis', '#d9a514', true);
      for (const n of this.amis) { const k = g.npcs.get(n); if (k && !k.hidden) put('ami-' + n, k.p.name, k.pos.x, k.pos.z, 'gens', '#4a90c2', true); }
    } else {
      const e = g.ile.engins, X = ILE.x, Z = ILE.z, pz = this.ponz; put('hotel', 'Hôtel du Lagon', X + 8, Z - 5, 'lit', '#6f63c9', true); put('resto-ile', 'Restaurant de l’hôtel', X - 14, Z - 9.5, 'couverts', '#b8504a'); put('piscine', 'Piscine', X - 10, Z + 0.5, 'piscine', '#2f9fb5'); put('paillote', 'La paillote', X - 14, Z + this.pailz, 'verre', '#c98a2e');
      put('ponton', 'Pêche, au bout du ponton', X - 30, Z + pz + 22, 'poisson', '#3b9460'); put('bateau', 'Aéroport (bateau navette)', X - 32, Z + pz + 25.5, 'avion', '#2f9fb5', true);
      if (e) { e.jets.forEach((j, i) => { if (e.mien !== j) put('jet' + i, 'Jet-ski', j.pos.x, j.pos.z, 'jet', '#d0662f'); }); if (e.sub && e.mien !== e.sub) put('sousmarin', 'Sous-marin', e.sub.pos.x, e.sub.pos.z, 'sousmarin', '#d9a514'); }
    }
    return R;
  }
  /** Amis appelés au téléphone : on voit où ils sont. */ amis = new Set<string>();
  private get ponz() { return (this.pz ??= auSud(-30, 6)); } private pz?: number; private get pailz() { return (this.pa ??= auSud(-14, 30)); } private pa?: number;

  /** Choisit une destination (null = efface). */
  vers(b: But | null, dit = true) { this.but = b; this.routeT = 0; this.sale = true; this.liste(true); if (b && dit) this.g.sound.tone(880, 0.09, 0.05, 'sine', 1180); }
  private efface() { if (this.but) { this.vers(null); this.g.sound.click(); } }
  /** Destination suivie : le point placé, sinon la livraison en cours. */
  get suivi(): (But & { teinte: string }) | null { if (this.but) return { ...this.but, teinte: GPS }; const c = this.lieu === 'ville' ? this.g.jobs.courier.cible : null; return c ? { x: c.x, z: c.z, nom: c.nom, teinte: JAUNE } : null; }

  update(dt: number) {
    const g = this.g, W = this.lieu, on = !!W; this.boite.classList.toggle('off', !on); g.hud.root.classList.toggle('sanscarte', !on); this.n++; const B = this.suivi, p = g.player.pos; this.balise.visible = false; if (!W) { this.dit(''); return; }
    if (B) {
      const d = Math.hypot(B.x - p.x, B.z - p.z), but = this.but; if (but?.id) { const r = this.L.find((k) => k.id === but.id); if (r) { but.x = r.x; but.z = r.z; } } if (but && d < (g.player.ride ? 9 : 3.4)) { g.hud.toast(but.nom === 'Point' ? 'Tu es arrivé.' : `Tu es arrivé : ${but.nom}.`); g.sound.tone(1180, 0.12, 0.05, 'sine', 1560); this.vers(null, false); this.dit(''); return; }
      this.balise.visible = this.but !== null && d < 140; if (this.balise.visible) { this.balise.position.set(B.x, (W === 'ville' ? -0.15 : Math.max(0, p.y - 0.4)), B.z); (this.balise.material as THREE.MeshBasicMaterial).opacity = 0.62 + Math.sin(performance.now() / 380) * 0.13; }
      if ((this.routeT -= dt) <= 0) { this.routeT = 0.4; this.route = this.chemin([p.x, p.z], [B.x, B.z]); this.dit(this.virage(B)); }
    } else { if (this.route.length) this.route = []; this.dit(''); }
    if (this.n % 40 === 1) this.L = this.reperes(); if (this.n % 2 === 0) this.dessine(W);
  }
  /** Trajet par les rues en ville, tout droit sur l'île. */
  private chemin(a: P2, b: P2): P2[] { const direct = Math.hypot(a[0] - b[0], a[1] - b[1]); if (this.lieu !== 'ville') return [a, b]; const T = trajet(a, b), par = longueur(T) + surRue(a)[2] + surRue(b)[2]; return direct < 28 || direct < par * 0.45 ? [a, b] : [a, ...T, b]; }
  private dit(t: string) { if (t !== this.infoT) { this.infoT = t; this.info.innerHTML = t; } }
  /** « ↱ 40 m » : prochain virage, puis la distance totale. */
  private virage(B: But & { teinte: string }) {
    const R = this.route, D = longueur(R); let s = 0, dir = '↑'; for (let i = 1; i < R.length - 1; i++) { s += Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]); const a = Math.atan2(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]), b = Math.atan2(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1]), t = Math.atan2(Math.sin(b - a), Math.cos(b - a)); if (Math.abs(t) > 0.6 && s > 4) { dir = t > 0 ? '↰' : '↱'; break; } }
    if (dir === '↑') s = D; const nom = document.createElement('span'); nom.textContent = B.nom === 'Point' ? '' : B.nom; return `<b style="color:${B.teinte}">${dir}</b> ${metres(s)}${nom.textContent ? `<i>${nom.innerHTML}${s < D - 6 ? ', ' + metres(D) : ''}</i>` : ''}`;
  }

  // ---------- Fond de carte ----------
  /** Dessine le décor, une seule fois. k = pixels par mètre. */
  private ville(c: CanvasRenderingContext2D, detail: boolean) {
    const R = (x0: number, z0: number, x1: number, z1: number) => c.fillRect(x0, z0, x1 - x0, z1 - z0); c.fillStyle = '#2c3b31'; R(-400, -300, 500, 400); c.fillStyle = '#39423f'; for (const r of [[-46, 19.1, 128.7, 32.5], [59.3, -28.7, 128.7, 83.7]]) R(r[0], r[1], r[2], r[3]); c.fillStyle = '#2f4035'; R(72.7, -15.3, 115.3, 19.1); c.fillStyle = '#4a4f4c'; R(72.7, 32.5, 115.3, 58); R(128.7, 9, 134.5, 43); c.fillStyle = '#39423f'; R(69.8, 58, 118.2, 73.2);
    c.fillStyle = '#35503a'; R(-8, 33, 15, 48); R(-7.5, -11.5, 17.5, 19); c.strokeStyle = '#5a6a5c'; c.lineWidth = 0.5; c.strokeRect(-7.5, -11.5, 25, 30.5);
    c.lineCap = 'round'; c.lineJoin = 'round'; for (const [w, t] of [[8.6, '#20272a'], [7.4, '#87918f']] as [number, string][]) { c.strokeStyle = t; c.lineWidth = w; c.beginPath(); for (const [a, b] of RUES) { c.moveTo(NOEUDS[a][0] - (a ? 0 : 3.5), NOEUDS[a][1]); c.lineTo(...NOEUDS[b]); } c.stroke(); }
    if (detail) { c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 0.16; c.setLineDash([2.6, 3.4]); c.beginPath(); for (const [a, b] of RUES) { c.moveTo(...NOEUDS[a]); c.lineTo(...NOEUDS[b]); } c.stroke(); c.setLineDash([]); }
    const bat = (x0: number, z0: number, x1: number, z1: number, t = '#59625f') => { c.fillStyle = 'rgba(0,0,0,.28)'; R(x0 + 0.7, z0 + 0.7, x1 + 0.7, z1 + 0.7); c.fillStyle = t; R(x0, z0, x1, z1); c.strokeStyle = 'rgba(12,16,17,.7)'; c.lineWidth = 0.35; c.strokeRect(x0, z0, x1 - x0, z1 - z0); };
    for (const h of HOMES) if (!h.flat) h.r === 2 ? bat(h.x - h.w, h.z - h.d, h.x, h.z) : bat(h.x, h.z, h.x + h.w, h.z + h.d); bat(-3.4, -3.4, 13.3, 10.3, '#4d7fa6'); for (const b of BLOCKS) bat(b.x, b.z, b.x + 14, b.z + 12); for (const s of SHOPS) bat(s.x - s.w / 2, 58, s.x + s.w / 2, 70, '#7a6d58'); for (const s of BUREAUX) bat(s.x - s.w / 2, 37, s.x + s.w / 2, 49, '#5b7a80'); bat(134.6, 9, 146, 43, '#6a6590');
    for (const [x, z, r, w] of [[72, -35.5, 0, 16], [90, -36, 0, 18], [108, -35.5, 0, 16], [125, -36, 0, 15], [136, -14, 1, 18], [136, 55, 1, 18], [136, 73, 1, 16], [72, 90, 0, 16], [90, 90.4, 0, 18], [108, 90, 0, 16], [125, 90, 0, 15], [52, -20.5, 1, 14], [52, 60, 1, 16], [52, 76, 1, 14], [-38, 4, 0, 14]]) r ? bat(x - 6, z - w / 2, x + 6, z + w / 2, '#454d4b') : bat(x - w / 2, z - 6, x + w / 2, z + 6, '#454d4b');
    c.fillStyle = '#4f8fa8'; c.beginPath(); c.arc(94, 44.5, 2.6, 0, 7); c.fill(); c.fillStyle = 'rgba(96,140,84,.9)'; for (const [x, z, r] of [[-0.8, 45.6, 2.6], [-10.6, 14.6, 2.2], [13.6, 44.5, 2.4], [17.9, 14, 2], [-22.6, 37.4, 2.4], [32, 40, 2.2], [80, 35.6, 1.8], [87, 35.6, 1.8], [101, 35.6, 1.8], [108, 35.6, 1.8], [80, 47.5, 2], [108, 47.5, 2], [94, 9.5, 2.6], [90, -7, 2.4], [99, -8, 2.4], [110, -6, 2.2], [57, -4, 2.2], [45.2, -5, 2.2], [-30, -4, 2.4], [24, -6, 2.2]]) { c.beginPath(); c.arc(x, z, r, 0, 7); c.fill(); }
    if (detail) { c.fillStyle = 'rgba(16,20,22,.92)'; c.textAlign = 'center'; c.textBaseline = 'middle'; const T = (t: string, x: number, z: number, r = 0, s = 2.7) => { c.save(); c.translate(x, z); c.rotate(r); c.font = `600 ${s}px system-ui, sans-serif`; c.fillText(t, 0, 0.1); c.restore(); }; T('Rue des Tilleuls', 34, 25.9); T('Rue du Moulin', 66.1, 0, -Math.PI / 2); T('Rue de l’École', 122.1, 2, -Math.PI / 2); T('Rue du Nord', 94, -21.9); T('Rue du Lavoir', 94, 77.1); }
  }
  private autour = '#2c3b31';
  private fond(W: Lieu) {
    const deja = this.fonds[W]; if (deja) return deja; const img = document.createElement('canvas'), c = img.getContext('2d')!;
    if (W === 'ville') { const k = 5, x0 = -72, z0 = -52; img.width = 226 * k; img.height = 158 * k; c.scale(k, k); c.translate(-x0, -z0); this.ville(c, false); return (this.fonds.ville = { img, x0, z0, k }); }
    if (W !== 'ile') { const { img, x0, z0, k, fond } = this.g.la!.plan(); this.autour = fond; return (this.fonds[W] = { img, x0, z0, k }); }
    const N = 400, pas = 1, im = c.createImageData(N, N), x0 = -200, z0 = -190; img.width = img.height = N; const col = (d: number): [number, number, number] => (d > 26 ? [58, 92, 58] : d > 1.5 ? [196, 172, 124] : d > 0 ? [168, 148, 108] : d > -9 ? [74, 146, 158] : d > -30 ? [44, 112, 132] : d > -62 ? [30, 84, 108] : [22, 62, 86]);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = x0 + i * pas, z = z0 + j * pas, d = rivage(x, z), [r, g, b] = col(z < -14 && d > 12 ? 40 : d); im.data.set([r, g, b, 255], (j * N + i) * 4); } c.putImageData(im, 0, 0); c.translate(-x0, -z0); const pz = this.ponz; c.fillStyle = '#a9855a'; c.fillRect(-31.2, pz, 2.4, 24); c.fillStyle = '#ddd2bd'; c.fillRect(-21.4, -13.4, 26, 20); c.fillRect(4.6, -13.4, 19.8, 9.5); c.fillStyle = '#7d6a58'; c.fillRect(-20.8, -13.2, 13.7, 7); c.fillRect(1, -13.2, 23.4, 7); c.fillStyle = '#4fb3cf'; c.fillRect(-17, -2.6, 14, 6.2); c.fillStyle = '#9a7a4e'; c.fillRect(-17.3, this.pailz - 2.6, 6.6, 5.2);
    return (this.fonds.ile = { img, x0: x0 + ILE.x, z0: z0 + ILE.z, k: 1 / pas });
  }

  // ---------- Mini-carte ----------
  private taille = 0;
  private dessine(W: Lieu) {
    const g = this.g, c = this.c, q = Math.min(1.5, devicePixelRatio || 1); if (!this.taille || this.mini.width !== Math.round(this.taille * q)) { this.taille = this.boite.clientWidth || 236; this.mini.width = Math.round(this.taille * q); this.mini.height = Math.round((this.boite.clientHeight || 150) * q); }
    const w = this.mini.width / q, h = this.mini.height / q, p = g.player, f = this.fond(W), v = g.cars.mine ? Math.abs(g.cars.mine.v) : W === 'ile' && g.ile.engins?.mien ? 14 : 0, but = v > 1 ? 1.75 - Math.min(0.55, v * 0.035) : g.room ? 3.1 : 2.35; this.zoom += (but - this.zoom) * 0.05; const k = this.zoom, cx = w / 2, cy = h * 0.6, a = p.camYaw, co = Math.cos(a), si = Math.sin(a), X = p.pos.x, Z = p.pos.z;
    const at = (x: number, z: number): P2 => { const rx = (x - X) * k, rz = (z - Z) * k; return [cx + rx * co - rz * si, cy + rx * si + rz * co]; };
    c.setTransform(q, 0, 0, q, 0, 0); c.fillStyle = W === 'ile' ? 'rgb(22,62,86)' : W === 'ville' ? '#2c3b31' : this.autour; c.fillRect(0, 0, w, h); c.save(); c.translate(cx, cy); c.rotate(a); c.scale(k, k); c.translate(-X, -Z); c.imageSmoothingEnabled = true; c.drawImage(f.img, f.x0, f.z0, f.img.width / f.k, f.img.height / f.k);
    const S = this.suivi; if (S && this.route.length > 1) this.trace(c, this.route, S.teinte, 5 / k); c.restore();
    const r = 8.5, m = r + 3, bord = (x: number, y: number): P2 => { if (x > m && x < w - m && y > m && y < h - m) return [x, y]; const dx = x - cx, dy = y - cy, t = Math.min(dx > 0 ? (w - m - cx) / dx : dx < 0 ? (m - cx) / dx : 9, dy > 0 ? (h - m - cy) / dy : dy < 0 ? (m - cy) / dy : 9); return [cx + dx * t, cy + dy * t]; };
    for (const R of this.L) { const [x, y] = at(R.x, R.z), dedans = x > -r && x < w + r && y > -r && y < h + r; if (!dedans && !R.bord) continue; const [u, b] = R.bord ? bord(x, y) : [x, y]; c.globalAlpha = dedans ? 1 : 0.8; icone(c, R.icone, u, b, R.icone === 'voiture' ? 6.5 : dedans ? r : r - 1.5, R.teinte); } c.globalAlpha = 1;
    for (const s of this.signaux) { const [x, y] = bord(...at(s.x, s.z)); c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fillStyle = s.teinte; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#fff'; c.stroke(); }
    if (S) { const [x, y] = bord(...at(S.x, S.z)); icone(c, 'point', x, y - 7, 10, S.teinte, true); }
    const [nx, ny] = bord(cx + 900 * si, cy - 900 * co); c.font = '700 11px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = 'rgba(10,14,16,.85)'; c.strokeText('N', nx, ny); c.fillStyle = CLAIR; c.fillText('N', nx, ny);
    this.fleche(c, cx, cy, a + Math.PI - p.facing, 8.5); if (this.alerte) { c.strokeStyle = this.alerte; c.lineWidth = 5; c.strokeRect(0, 0, w, h); }
  }
  /** Voitures de police sur la mini-carte, et couleur du cadre qui clignote. */ signaux: { x: number; z: number; teinte: string }[] = []; alerte = '';
  private fleche(c: CanvasRenderingContext2D, x: number, y: number, a: number, r: number) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.72, r * 0.82); c.lineTo(0, r * 0.42); c.lineTo(-r * 0.72, r * 0.82); c.closePath(); c.fillStyle = '#fff'; c.strokeStyle = '#12181b'; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke(); c.fill(); c.restore(); }
  private trace(c: CanvasRenderingContext2D, R: P2[], teinte: string, w: number) { c.lineCap = c.lineJoin = 'round'; for (const [e, t] of [[w * 1.5, 'rgba(12,10,20,.6)'], [w, teinte]] as [number, string][]) { c.lineWidth = e; c.strokeStyle = t; c.beginPath(); R.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.stroke(); } }

  // ---------- Grande carte ----------
  /** Milieu de la partie visible, à gauche de la liste. */ private get mx() { return (innerWidth - Math.min(300, innerWidth * 0.36)) / 2; }
  ouvre() { if (!this.lieu) { this.g.hud.toast('Pas de carte ici : suis la flèche jaune.'); return false; } this.ouverte = true; const p = this.g.player.pos, la = this.g.la, C = la?.cadre, ile = this.lieu === 'ile' || !!la; this.L = this.reperes(); this.vue = la && C ? { x: la.o.x + C.x, z: la.o.z + C.z, k: Math.min((this.mx * 2) / C.w, innerHeight / C.h) } : ile ? { x: ILE.x, z: ILE.z + 12, k: Math.min(this.mx / 150, innerHeight / 210) } : { x: 44, z: 28, k: Math.min(this.mx / 96, innerHeight / 118) }; this.mini0 = Math.min(1.6, this.vue.k * 0.95); this.cur = { x: this.mx, y: innerHeight / 2 }; if (!ile || la) { this.cur.x += (p.x - this.vue.x) * this.vue.k; this.cur.y += (p.z - this.vue.z) * this.vue.k; } this.plein.classList.add('on'); this.liste(true); this.sale = true; this.g.sound.brush(1.8); return true; }
  ferme() { this.ouverte = false; this.plein.classList.remove('on'); this.g.sound.click(); }
  private mini0 = 1.6;
  glisse(dx: number, dy: number) { this.vue.x += dx / this.vue.k; this.vue.z += dy / this.vue.k; const la = this.g.la; if (la) { const C = la.cadre; this.vue.x = THREE.MathUtils.clamp(this.vue.x, la.o.x + C.x - C.w / 2, la.o.x + C.x + C.w / 2); this.vue.z = THREE.MathUtils.clamp(this.vue.z, la.o.z + C.z - C.h / 2, la.o.z + C.z + C.h / 2); this.sale = true; return; } const ile = this.lieu === 'ile'; this.vue.x = THREE.MathUtils.clamp(this.vue.x, ile ? ILE.x - 190 : -45, ile ? ILE.x + 190 : 140); this.vue.z = THREE.MathUtils.clamp(this.vue.z, ile ? -180 : -35, ile ? 200 : 92); this.sale = true; }
  zoome(s: number, x0 = this.cur.x, y0 = this.cur.y) { this.cur.x = x0; this.cur.y = y0; const v = this.vue, k = THREE.MathUtils.clamp(v.k * 1.18 ** s, this.mini0, 22), x = v.x + (this.cur.x - this.mx) / v.k, z = v.z + (this.cur.y - innerHeight / 2) / v.k; v.x = x - (this.cur.x - this.mx) / k; v.z = z - (this.cur.y - innerHeight / 2) / k; v.k = k; this.glisse(0, 0); }
  /** Clic : sur un repère, sur un nom de la liste, ou n'importe où. */
  private clic() {
    const e = document.elementFromPoint(this.cur.x, this.cur.y)?.closest<HTMLElement>('[data-r]'); let r = e ? this.L.find((k) => k.id === e.dataset.r) : this.sous; if (e?.dataset.r === '-') { this.efface(); return; }
    if (r) { if (this.but?.id === r.id) this.efface(); else this.vers({ x: r.x, z: r.z, nom: r.nom, id: r.id }); return; } if (e) return; const x = this.vue.x + (this.cur.x - this.mx) / this.vue.k, z = this.vue.z + (this.cur.y - innerHeight / 2) / this.vue.k; if (this.but && Math.hypot(this.but.x - x, this.but.z - z) * this.vue.k < 14) this.efface(); else this.vers({ x, z, nom: 'Point' }); r = undefined;
  }
  private get sous() { let b: Repere | undefined, d = 17; for (const r of this.L) { const k = Math.hypot(this.mx + (r.x - this.vue.x) * this.vue.k - this.cur.x, innerHeight / 2 + (r.z - this.vue.z) * this.vue.k - this.cur.y); if (k < d) { d = k; b = r; } } return b; }
  private cle = '';
  private liste(force = false) {
    if (!this.ouverte) return; const p = this.g.player.pos, cle = this.L.map((r) => r.id).join() + (this.but?.id ?? (this.but ? '+' : '')); if (!force && cle === this.cle) return; this.cle = cle; this.legende.replaceChildren(); const vus = new Set<string>();
    for (const r of this.L) { if (vus.has(r.nom)) continue; vus.add(r.nom); const b = el('', this.legende, 'button'); b.dataset.r = r.id; const i = el('', b, 'canvas') as HTMLCanvasElement; i.width = i.height = 44; icone(i.getContext('2d')!, r.icone, 22, 22, 19, r.teinte); el('', b, 'span').textContent = r.nom; el('', b, 'i').textContent = metres(Math.hypot(r.x - p.x, r.z - p.z)); b.classList.toggle('sel', this.but?.id === r.id); }
    if (this.but) { const b = el('oter', this.legende, 'button'); b.dataset.r = '-'; b.textContent = 'Effacer la destination'; }
  }
  /** À chaque image quand la grande carte est ouverte. */
  controls(dt: number) {
    const g = this.g, I = g.input, W = innerWidth, H = innerHeight; if (I.hit('KeyM') || I.hit('Escape') || I.hit('KeyE')) { g.fermeCarte(); return; }
    const mx = I.mouseX, my = I.mouseY; if (mx || my) { const nx = this.cur.x + mx, ny = this.cur.y + my; this.cur.x = THREE.MathUtils.clamp(nx, 6, W - 6); this.cur.y = THREE.MathUtils.clamp(ny, 6, H - 6); if (nx !== this.cur.x || ny !== this.cur.y) this.glisse(nx - this.cur.x, ny - this.cur.y); }
    const M = I.marche; if (M.k) this.glisse(M.x * 620 * dt, M.z * 620 * dt); if (I.wheel) this.zoome(-I.wheel); if (I.hit('Mouse0')) this.clic(); if (I.hit('Mouse2')) this.efface();
    const e = document.elementFromPoint(this.cur.x, this.cur.y)?.closest<HTMLElement>('[data-r]') ?? null, r = e ? null : this.sous, sur = e ?? (r ? this.legende.querySelector<HTMLElement>(`[data-r="${r.id}"]`) : null); if (sur !== this.survol) { this.survol?.classList.remove('vu'); sur?.classList.add('vu'); this.survol = sur; this.sale = true; }
    this.viseur.style.transform = `translate(${this.cur.x}px, ${this.cur.y}px)`; this.plein.classList.toggle('libre', !I.locked && !g.manette.marque); const k = [['Clic', this.but ? 'Changer de destination' : 'Aller là'], ['Clic droit', 'Effacer'], ['Molette', 'Zoom'], ['M', 'Fermer']].map(([a, b]) => `<span>${g.hud.touche(a)}${b}</span>`).join(''); if (this.aide.dataset.k !== k) { this.aide.innerHTML = k; this.aide.dataset.k = k; }
    if ((this.listeT -= dt) <= 0) { this.listeT = 0.5; if (this.suivi) this.route = this.chemin([g.player.pos.x, g.player.pos.z], [this.suivi.x, this.suivi.z]); else this.route = []; this.sale = true; } if (this.sale) this.peint(r);
  }
  private peint(vu: Repere | null | undefined) {
    this.sale = false; const q = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, c = this.G, v = this.vue, W0 = this.lieu, ile = W0 === 'ile', la = this.g.la; if (la) this.fond(W0!); if (this.grand.width !== Math.round(W * q) || this.grand.height !== Math.round(H * q)) { this.grand.width = Math.round(W * q); this.grand.height = Math.round(H * q); } c.setTransform(q, 0, 0, q, 0, 0); c.fillStyle = ile ? 'rgb(22,62,86)' : la ? this.autour : '#2c3b31'; c.fillRect(0, 0, W, H);
    c.save(); c.translate(this.mx, H / 2); c.scale(v.k, v.k); c.translate(-v.x, -v.z); if (ile || la) { const f = this.fond(W0!); c.drawImage(f.img, f.x0, f.z0, f.img.width / f.k, f.img.height / f.k); } else this.ville(c, true); const S = this.suivi; if (S && this.route.length < 2) this.route = this.chemin([this.g.player.pos.x, this.g.player.pos.z], [S.x, S.z]); if (S) this.trace(c, this.route, S.teinte, 6 / v.k); c.restore();
    const at = (x: number, z: number): P2 => [this.mx + (x - v.x) * v.k, H / 2 + (z - v.z) * v.k]; for (const r of this.L) { const [x, y] = at(r.x, r.z); icone(c, r.icone, x, y, r === vu ? 16 : r.icone === 'voiture' ? 10 : 13, r.teinte); } if (S) { const [x, y] = at(S.x, S.z); icone(c, 'point', x, y - 13, 17, S.teinte, true); } const p = this.g.player; this.fleche(c, ...at(p.pos.x, p.pos.z), Math.PI - p.facing, 13);
    const nom = vu?.nom; if (nom && vu) { const [x, y] = at(vu.x, vu.z); c.font = '600 14px system-ui, sans-serif'; const l = c.measureText(nom).width; c.fillStyle = 'rgba(14,19,21,.9)'; c.beginPath(); c.roundRect(x - l / 2 - 10, y - 47, l + 20, 26, 6); c.fill(); c.fillStyle = CLAIR; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(nom, x, y - 34); }
  }
}
