// Le carnet de photos : chaque animal bien cadré rapporte des étoiles, et Naïa les paie.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Jungle } from '../world/jungle';
import type { Cle } from '../entities/animaux';
import { CLES, ESPECES } from '../data/jungle';
import { G } from '../core/physics';

const PRIX = 15, PRIME = 200;
export class Carnet {
  data: { p: Partial<Record<Cle, { e: number; i: string }>>; paye: number; fini: boolean; vu: number } = { p: {}, paye: 0, fini: false, vu: 0 }; /** Le tableau du camp se redessine. */ change: () => void = () => {}; images = new Map<Cle, HTMLImageElement>();
  constructor(private g: Game, private m: Jungle) {}
  get nb() { return CLES.filter((c) => this.data.p[c]).length; } get etoiles() { return CLES.reduce((s, c) => s + (this.data.p[c]?.e ?? 0), 0); }
  /** Ce que Naïa te doit. */ get du() { return this.etoiles * PRIX - this.data.paye; }
  charge(d: Partial<Carnet['data']>) { Object.assign(this.data, d); this.images.clear(); for (const c of CLES) { const q = this.data.p[c]; if (q) this.image(c, q.i); } this.change(); }
  private image(c: Cle, src: string) { const i = new Image(); i.onload = () => { this.images.set(c, i); this.change(); }; i.src = src; }
  /** Un buisson entre l'appareil et l'animal ? */
  private feuilles(a: THREE.Vector3, b: THREE.Vector3) { const o = this.m.o, d = b.clone().sub(a), l = d.length(), q = new THREE.Vector3(); d.divideScalar(l); return this.m.touffes.some(([x, y, z, s]) => { q.set(o.x + x, y + 0.75 * s, o.z + z).sub(a); const t = q.dot(d); return t > 0 && t < l - 0.2 && q.lengthSq() - t * t < (0.85 * s) ** 2; }); }
  /** Note de 0 à 3 : assez gros, bien cadré, rien devant. */
  private note(cam: THREE.PerspectiveCamera, centre: THREE.Vector3, rayon: number) { const v = centre.clone().project(cam), d = cam.position.distanceTo(centre); if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 0.93 || Math.abs(v.y) > 0.93 || d < 0.05) return 0; const t = rayon / (d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))); if (t < 0.045) return 0; const dir = centre.clone().sub(cam.position).normalize(), mur = this.g.physics.sweep(cam.position, dir, d, 0.02, G.STATIC); if (mur < d - rayon * 1.3 - 0.1) return 0; if (this.feuilles(cam.position, centre)) return 0.1; const c = Math.max(Math.abs(v.x), Math.abs(v.y)); return t < 0.1 ? 0.5 : t > 0.42 && c < 0.6 ? 3 : t > 0.2 && c < 0.8 ? 2 : 1; }
  prend(cam: THREE.PerspectiveCamera, image: string) {
    cam.updateMatrixWorld(); const best = new Map<Cle, number>(); for (const s of this.m.animaux.sujets) if (s.la) { const n = this.note(cam, s.centre, s.rayon); if (n > (best.get(s.cle) ?? 0)) best.set(s.cle, n); } const L = [...best].sort((a, b) => b[1] - a[1]).slice(0, 2); if (!L.length) return; const g = this.g;
    for (const [c, n] of L) { const nom = ESPECES[c].nom, was = this.data.p[c]?.e ?? 0; if (n < 0.2) { if (L.length === 1) g.hud.toast(`${nom} : des feuilles le cachent. Change de place.`); continue; } if (n < 1) { g.hud.toast(`${nom} : trop petit sur la photo. Approche-toi ou zoome.`); continue; } const et = '★'.repeat(n) + '☆'.repeat(3 - n); if (n <= was) { if (L.length === 1) g.hud.toast(`${nom} ${et} · tu as déjà ${was === n ? 'aussi bien' : 'mieux'}.`); continue; }
      const k = document.createElement('canvas'); k.width = 256; k.height = 144; const im = new Image(); im.onload = () => { k.getContext('2d')!.drawImage(im, 0, 0, 256, 144); const i = k.toDataURL('image/jpeg', 0.62); this.data.p[c] = { e: n, i }; this.image(c, i); }; im.src = image; this.data.p[c] = { e: n, i: was ? this.data.p[c]!.i : '' }; g.hud.toast(was ? `${nom} ${et} · meilleure photo !` : `${nom} ${et} · nouvelle espèce ! ${this.nb} sur ${CLES.length}`); g.needs.add('plaisir', was ? 4 : 9); g.sound.bell(); if (!was && this.nb === CLES.length) setTimeout(() => g.hud.toast('Les dix espèces ! Va vite montrer ça à Naïa.'), 2600); }
  }
  /** Ce que dit Naïa quand on va la voir. */
  parle(): string {
    const g = this.g, d = this.data; d.vu++; if (d.vu === 1 && !this.nb) return 'Bienvenue à Ribeira ! Moi, c’est Naïa. Je compte les animaux de la réserve. Tu m’aides ? Prends-les en photo avec ton téléphone : 15 € par étoile.';
    if (this.du > 0) { const n = this.du; d.paye += n; let plus = 0; if (this.nb === CLES.length && !d.fini) { d.fini = true; plus = PRIME; } g.shops.pay(-(n + plus), 'Photos de la réserve'); g.needs.add('social', 6); if (plus) return `Les dix espèces ! Personne n’avait réussi avant toi. Voilà ${n} €, et ${plus} € de prime. Tu es chez toi ici.`; const c = CLES.filter((q) => d.p[q]); return `Oh, elles sont superbes ! Voilà ${n} €. ${ESPECES[c[Math.floor(Math.random() * c.length)]].mot}`; }
    const m = CLES.filter((c) => !d.p[c]), t = this.m.temple; if (d.vu % 3 === 0 && !t.ouvert) return t.indice(); if (m.length) return ESPECES[m[(d.vu * 7) % m.length]].ou; const f = CLES.filter((c) => d.p[c]!.e < 3); return f.length ? `Tu les as toutes ! Il manque des étoiles : ${ESPECES[f[d.vu % f.length]].nom}, par exemple. Plus près, bien au milieu.` : 'Trois étoiles partout. Je vais encadrer tout ça.';
  }
  /** Dessine le tableau du camp. */
  dessine(c: CanvasRenderingContext2D, W: number, H: number) {
    c.fillStyle = '#b08a5a'; c.fillRect(0, 0, W, H); for (let i = 0; i < 1400; i++) { c.fillStyle = i % 2 ? 'rgba(70,40,15,.16)' : 'rgba(255,230,190,.12)'; c.fillRect((i * 733) % W, (i * 397) % H, 5, 3); } c.textAlign = 'center'; c.fillStyle = '#fff6dd'; c.font = `700 ${H * 0.075}px Georgia, serif`; c.fillText(`Les animaux de Ribeira · ${this.nb} sur ${CLES.length}`, W / 2, H * 0.1);
    const w = W / 5, h = (H * 0.84) / 2; CLES.forEach((k, i) => { const x = (i % 5) * w + w / 2, y = H * 0.14 + Math.floor(i / 5) * h + h / 2, q = this.data.p[k], im = this.images.get(k); c.save(); c.translate(x, y); c.rotate((((i * 37) % 7) - 3) * 0.013); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 9; c.shadowOffsetY = 4; c.fillStyle = '#f7f2e6'; c.fillRect(-w * 0.45, -h * 0.43, w * 0.9, h * 0.86); c.shadowColor = 'transparent'; const pw = w * 0.82, ph = h * 0.56; if (q && im) c.drawImage(im, -pw / 2, -h * 0.39, pw, ph); else { c.fillStyle = '#d8cfba'; c.fillRect(-pw / 2, -h * 0.39, pw, ph); c.fillStyle = '#a3977d'; c.font = `700 ${h * 0.34}px Georgia, serif`; c.fillText('?', 0, -h * 0.39 + ph * 0.72); } c.fillStyle = '#3d3222'; c.font = `600 ${h * 0.085}px system-ui, sans-serif`; c.fillText(q ? ESPECES[k].nom : '· · ·', 0, h * 0.27); c.fillStyle = '#c98a14'; c.font = `${h * 0.11}px system-ui, sans-serif`; if (q) c.fillText('★'.repeat(q.e) + '☆'.repeat(3 - q.e), 0, h * 0.395); c.fillStyle = '#c23b2e'; c.beginPath(); c.arc(0, -h * 0.41, h * 0.022, 0, 7); c.fill(); c.restore(); });
  }
}
