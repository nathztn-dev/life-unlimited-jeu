/** Les cachettes secrètes : on les pose sur chaque carte, on y entre, on regarde par la fente, et personne ne nous voit. */
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import type { Game } from '../game';
import { G, groups } from '../core/physics';
import type { Interactable } from '../world/things';
import { FICHES, modele, type Fente, type Genre } from '../world/cachettes';

type Zone = 'ville' | 'aero' | 'ile' | 'mont' | 'jungle';
const ORIGINE: Record<Zone, [number, number]> = { ville: [0, 0], aero: [-3000, 0], ile: [3000, 0], mont: [0, 3000], jungle: [0, -3000] };
/** genre, x, z voulus (repère du lieu) ; la place exacte est trouvée à côté, sur un sol libre. */
const PLAN: Record<Zone, [Genre, number, number, number?][]> = {
  ville: [['lit', -0.3, -0.85, 0], ['placard', 1.5, 5], ['tableau', 7, 4], ['placard', 35, 5], ['tableau', 22.5, 7.5], ['trappe', 8, 42], ['miroir', 89, 66], ['porte', 99, 67], ['benne', 118, 52], ['toilettes', 62, 36], ['buisson', 3, 36], ['feuilles', 12, 45], ['foin', -44, 46], ['tuyau', 134, 42]],
  aero: [['valise', 31, 38], ['porte', 30, 24], ['chariot', 6, 37]],
  ile: [['trappe', 16, 26], ['rochers', 44, 18], ['epave', -48, 20], ['foin', 24, -30], ['porte', 8, -9]],
  mont: [['igloo', -18, 208], ['neige-trappe', 12, 230], ['casier', 34, 224], ['sapin', -44, 214], ['neige', 16, 202]],
  jungle: [['dalle', -86, -56], ['tronc', 48, 56], ['lianes', -76, -52], ['feuilles', 24, 68], ['trappe', 4, 20]],
};

type Une = { id: string; genre: Genre; zone: Zone; pos: THREE.Vector3; yaw: number; root: THREE.Group; ouvre: (k: number) => void; k: number; vers: number; maison: THREE.Vector3; yaw0: number; /** Secondes pendant lesquelles on la fouille. */ fouille?: number; /** Buisson porté par un autre joueur. */ pris?: boolean };

const FENTES: Record<Fente, string> = {
  fente: 'M22 38h156a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6V44a6 6 0 0 1 6-6Z',
  porte: 'M82 4h36a4 4 0 0 1 4 4v84a4 4 0 0 1-4 4H82a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z',
  yeux: 'M70 46a22 14 0 1 0 0.1 0ZM130 46a22 14 0 1 0 0.1 0Z',
  rond: 'M100 12a38 38 0 1 0 0.1 0Z',
  feuillage: 'M40 40Q55 22 78 34Q96 18 118 32Q142 22 160 42Q178 55 156 66Q144 84 118 72Q96 86 76 70Q50 80 42 62Q22 52 40 40Z',
};

export class Cachettes {
  private zones = new Map<Zone, Une[]>(); private attente = 0; private voile: HTMLDivElement;
  private dans: Une | null = null; private t = 0; private porte: Une | null = null; private yaw = 0; private avant = new THREE.Vector3(); private zoom = 1;
  private sortieBouton: Interactable = { id: 'cachette-sortie', pos: new THREE.Vector3(), label: () => (this.porte ? 'Enlever le buisson' : this.dans ? 'Sortir' : null), use: () => this.sors() };

  constructor(private g: Game) {
    this.voile = document.createElement('div'); this.voile.className = 'cachette'; document.querySelector('canvas#game')!.after(this.voile);
  }

  /** Caché à l'intérieur de quelque chose. */ get dedans() { return !!this.dans; }
  /** Personne ne te voit : dedans, ou immobile sous le buisson. */
  get invisible() { return !!this.dans || (!!this.porte && this.g.player.speed < 0.3); }
  /** Le bouton à proposer : sortir, ou enlever le buisson quand il n'y a rien d'autre à faire. */
  bouton(vise: Interactable | null) { if (this.dans) return this.sortieBouton; if (!this.porte || vise) return vise; this.sortieBouton.pos.copy(this.g.player.pos); return this.sortieBouton; }

  // ---------- À plusieurs ----------
  /** La cachette où je suis, et le buisson que je porte. */ get occupee() { return this.dans?.id ?? null; } get portee() { return this.porte?.id ?? null; }
  private une(id: string) { for (const L of this.zones.values()) for (const c of L) if (c.id === id) return c; return null; }
  /** Quelqu'un fouille cette cachette : elle s'ouvre un instant et remue. */ secoue(id: string) { const c = this.une(id); if (c && c !== this.dans && c !== this.porte) c.fouille = 0.8; }
  /** Le buisson d'un autre joueur se promène avec lui. */
  porte_par(id: string, p: THREE.Vector3) { const c = this.une(id); if (!c || c === this.porte) return; c.pris = true; c.root.position.copy(p); }
  /** Il l'enlève là (ou il retourne à sa place). */
  pose(id: string, p: THREE.Vector3 | null) { const c = this.une(id); if (!c || c === this.porte) return; c.pris = false; c.pos.copy(p ?? c.maison); c.root.position.copy(c.pos); this.devant(c); }

  private zone(): Zone | null { const g = this.g; if (g.vol.on) return g.vol.data.cote === 'ville' || g.vol.data.cote === 'ile' ? 'aero' : null; return g.ile.on ? 'ile' : g.autres.mont?.on ? 'mont' : g.autres.jungle?.on ? 'jungle' : 'ville'; }

  update(dt: number) {
    const g = this.g, p = g.player, z = this.zone();
    for (const [n, L] of this.zones) for (const c of L) c.root.visible = n === z && c !== this.dans;
    if (z && !this.zones.has(z) && g.mode === 'play' && ++this.attente > 20) { this.attente = 0; this.construit(z); }
    for (const c of z ? (this.zones.get(z) ?? []) : []) {
      if (c.fouille !== undefined) { c.fouille -= dt; c.vers = c.fouille > 0.3 ? 1 : 0; c.root.rotation.z = c.fouille > 0 ? Math.sin(c.fouille * 34) * 0.05 : 0; if (c.fouille <= 0) delete c.fouille; }
      if (c.k !== c.vers) { c.k = c.vers > c.k ? Math.min(c.vers, c.k + dt * 2.6) : Math.max(c.vers, c.k - dt * 2.6); c.ouvre(c.k); }
    }
    const c = this.dans;
    if (c) {
      // Parti ailleurs (voyage, carte, arrestation) : on range tout
      if (p.state !== 'busy' || p.pos.distanceTo(this.avant) > 0.6) this.sors(false);
      else if (this.t > 0 && (this.t -= dt) <= 0) this.enferme(c);
    }
    const b = this.porte;
    if (b) {
      if (p.state !== 'free' || p.vole || p.nage || z !== b.zone) this.retire(false);
      else { b.root.position.set(p.pos.x, p.pos.y, p.pos.z); b.root.visible = true; if (p.speed > 0.3) b.root.position.y += Math.abs(Math.sin(performance.now() / 110)) * 0.07; }
    }
  }

  // ---------- Entrer, sortir ----------
  private entre(c: Une) {
    const g = this.g, p = g.player; if (!p.free || this.dans || this.porte) return; if (g.jobs.on || g.focus) { g.hud.toast('Termine ce que tu fais d’abord.'); return; }
    p.drop(); p.vole = false; g.sound.whoosh();
    if (c.genre === 'buisson') { this.porte = c; p.cache = true; return; }
    this.dans = c; this.avant.copy(p.pos); p.freeze(true); p.facing = Math.atan2(c.pos.x - p.pos.x, c.pos.z - p.pos.z); c.vers = 1; this.t = 0.45;
  }
  private enferme(c: Une) {
    const p = this.g.player, F = FICHES[c.genre]; c.vers = 0; this.zoom = p.zoom; this.yaw = c.yaw + Math.PI; p.camYaw = this.yaw; p.camPitch = 0.05; p.cache = true; c.root.visible = false;
    const avance = F.mur ? 0.22 : c.genre === 'lit' ? 0.1 : F.d / 2 - 0.1, oeil = new THREE.Vector3(c.pos.x + Math.sin(c.yaw) * avance, c.pos.y + F.oeil, c.pos.z + Math.cos(c.yaw) * avance);
    p.view = (_dt, cam) => {
      p.camYaw = this.yaw + THREE.MathUtils.clamp(Math.atan2(Math.sin(p.camYaw - this.yaw), Math.cos(p.camYaw - this.yaw)), -1.25, 1.25); p.camPitch = THREE.MathUtils.clamp(p.camPitch, -0.35, 0.55);
      cam.position.copy(oeil); cam.rotation.set(-p.camPitch, p.camYaw, 0, 'YXZ'); if (Math.abs(cam.fov - 62) > 0.1) { cam.fov = 62; cam.updateProjectionMatrix(); }
    };
    this.voile.innerHTML = `<svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice"><path fill="#0d0906" fill-opacity="0.96" fill-rule="evenodd" d="M-60-60H260V160H-60Z${FENTES[F.fente]}"/></svg>`; this.voile.classList.add('on');
  }
  /** Ressortir (ou tout annuler si l'on a été emmené ailleurs). */
  sors(chezSoi = true) {
    const g = this.g, p = g.player; if (this.porte) { this.retire(chezSoi); return; }
    const c = this.dans; if (!c) return; const ferme = this.t <= 0; this.dans = null; this.t = 0; this.voile.classList.remove('on'); p.cache = false; p.char.root.visible = true; c.root.visible = true;
    if (ferme) { p.view = null; c.k = 1; c.vers = 0; p.zoom = this.zoom; } else c.vers = 0;
    p.freeze(false); if (chezSoi) { g.sound.whoosh(); p.camYaw = c.yaw; p.facing = c.yaw; }
  }
  /** Le buisson reste là où on l'enlève (ou retourne à sa place si l'on est parti). */
  private retire(ici: boolean) {
    const b = this.porte!, p = this.g.player; this.porte = null; p.cache = false; p.char.root.visible = true;
    if (ici) { b.pos.copy(p.pos); this.g.sound.whoosh(); } else b.pos.copy(b.maison);
    b.root.position.copy(b.pos); this.devant(b);
  }

  // ---------- Construire ----------
  private inter = new Map<Une, Interactable>();
  private devant(c: Une) {
    const F = FICHES[c.genre], i = this.inter.get(c)!, a = c.genre === 'lit' ? 0.25 : F.d / 2 + 0.12;
    i.pos.set(c.pos.x + Math.sin(c.yaw) * a, c.pos.y + (c.genre === 'lit' ? 0.3 : F.h < 0.5 ? 0.25 : 0.95), c.pos.z + Math.cos(c.yaw) * a);
  }

  private sol(x: number, z: number, depuis: number) { return this.g.physics.groundY(x, z, depuis); }
  private boite(x: number, y: number, z: number, yaw: number, w: number, h: number, d: number) {
    const q = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
    return !this.g.physics.world.intersectionWithShape({ x, y, z }, q, new RAPIER.Cuboid(w / 2, h / 2, d / 2), undefined, groups(0xffff, G.STATIC | G.DOOR | G.ITEM));
  }
  /** Loin des portes et des autres cachettes. */
  private degage(x: number, y: number, z: number, marge: number, L: Une[]) {
    return !this.g.things.doors.some((d) => Math.hypot(d.handle.x - x, d.handle.z - z) < marge + 0.8 && Math.abs(d.handle.y - y - 1) < 1.5) && !L.some((c) => Math.hypot(c.pos.x - x, c.pos.z - z) < marge + FICHES[c.genre].w / 2 + 0.4);
  }
  /** Une place au sol, dehors ou non, près du point voulu. */
  private libre(genre: Genre, x0: number, z0: number, ref: number, depuis: number, L: Une[]) {
    const F = FICHES[genre], P = this.g.physics, haut = new THREE.Vector3(0, 1, 0);
    for (let r = 0; r <= 12; r += 0.6) for (let i = 0, n = r ? Math.ceil(r * 7) : 1; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r, y = this.sol(x, z, depuis); if (y === null || Math.abs(y - ref) > 4) continue;
      const bords = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => this.sol(x + (u * F.w) / 2, z + (v * F.d) / 2, depuis)); if (bords.some((b) => b === null || Math.abs(b - y) > 0.22)) continue;
      if (P.ray(new THREE.Vector3(x, y + 0.3, z), haut, 7, G.STATIC) !== null) continue;
      for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const fx = x + Math.sin(yaw) * (F.d / 2 + 0.7), fz = z + Math.cos(yaw) * (F.d / 2 + 0.7), fy = this.sol(fx, fz, depuis); if (fy === null || Math.abs(fy - y) > 0.25) continue;
        if (!this.boite(x, y + 1, z, yaw, F.w + 0.2, 1.4, F.d + 0.2) || !this.boite(fx, fy + 1.05, fz, yaw, 0.6, 1.3, 0.8) || !this.degage(x, y, z, F.w / 2, L)) continue;
        if (P.ray(new THREE.Vector3(x + Math.sin(yaw) * (F.d / 2 + 0.1), y + Math.max(0.25, F.oeil), z + Math.cos(yaw) * (F.d / 2 + 0.1)), new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), 3, G.STATIC) !== null) continue; // pas le nez contre un mur
        return { x, y, z, yaw };
      }
    }
    return null;
  }
  /** Un pan de mur assez large près du point voulu, avec de la place devant. */
  private mur(genre: Genre, x0: number, z0: number, depuis: number, L: Une[], ref: number) {
    const sansToit = x0 < -2000; // l'aéroport est un grand hall sans plafond solide
    const F = FICHES[genre], P = this.g.physics; let best: { x: number; y: number; z: number; yaw: number; s: number } | null = null;
    for (let r = 0; r <= 4 && !best; r += 1) for (let i = 0, n = r ? 8 : 1; i < n; i++) {
      const ox = x0 + Math.sin((i / n) * 6.283) * r, oz = z0 + Math.cos((i / n) * 6.283) * r, y = this.sol(ox, oz, depuis); if (y === null || Math.abs(y - ref) > 0.3) continue; // au sol, pas sur un meuble
      if (!sansToit && P.ray(new THREE.Vector3(ox, y + 1.8, oz), new THREE.Vector3(0, 1, 0), 9, G.STATIC) === null) continue; // seulement à l'intérieur
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2, dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), cote = new THREE.Vector3(dir.z, 0, -dir.x);
        const t = [-1, -0.5, 0, 0.5, 1].flatMap((u) => [0.45, 1.3, 2].map((h) => P.ray(new THREE.Vector3(ox, y + h, oz).addScaledVector(cote, u * (F.w / 2 + 0.06)), dir, 7, G.STATIC)));
        if (t.some((v) => v === null) || Math.max(...(t as number[])) - Math.min(...(t as number[])) > 0.06) continue;
        const d = Math.min(...(t as number[])), x = ox + dir.x * (d - F.d / 2 - 0.015), z = oz + dir.z * (d - F.d / 2 - 0.015), yaw = a + Math.PI;
        if (d < F.d + 0.4 || !this.boite(x - dir.x * 0.03, y + 1.15, z - dir.z * 0.03, yaw, F.w, 1.7, F.d - 0.04) || !this.boite(x - dir.x * (F.d / 2 + 0.45), y + 1.1, z - dir.z * (F.d / 2 + 0.45), yaw, 0.7, 1.4, 0.7) || !this.degage(x, y, z, F.w / 2, L)) continue;
        const s = Math.hypot(x - x0, z - z0); if (!best || s < best.s) best = { x, y, z, yaw, s };
      }
    }
    return best;
  }

  private construit(zone: Zone) {
    const g = this.g, [ox, oz] = ORIGINE[zone], L: Une[] = [], P = g.physics, o = P.o; this.zones.set(zone, L); P.o = { x: 0, z: 0, r: 0, y: 0 };
    PLAN[zone].forEach(([genre, lx, lz, cap], n) => {
      const F = FICHES[genre], x0 = ox + lx, z0 = oz + lz, la = zone === 'ile' ? g.ile : zone === 'mont' || zone === 'jungle' ? g.autres[zone] : null;
      const ref = la ? la.plancher(x0, z0) - 0.2 : 0, depuis = F.mur ? ref + 1.6 : ref + (la ? 4 : 1.6);
      const s = genre === 'lit' ? { x: x0, y: 0, z: z0, yaw: cap ?? 0 } : F.mur ? this.mur(genre, x0, z0, depuis, L, ref) : this.libre(genre, x0, z0, ref, depuis, L);
      if (!s) { console.warn('cachette sans place', zone, genre); return; }
      const { root, ouvre } = modele(genre, n + 1), pos = new THREE.Vector3(s.x, s.y, s.z); root.position.copy(pos); root.rotation.y = s.yaw; g.view.scene.add(root); root.traverse((m) => m.layers.enable(0));
      const c: Une = { id: `cachette-${zone}-${n}`, genre, zone, pos, yaw: s.yaw, root, ouvre, k: 0, vers: 0, maison: pos.clone(), yaw0: s.yaw }; L.push(c);
      if (F.dur) P.staticBox(s.x, s.y + Math.min(F.h, 2) / 2, s.z, F.w * 0.92, Math.min(F.h, 2), F.d * 0.92, s.yaw);
      const i: Interactable = { id: c.id, pos: new THREE.Vector3(), reach: F.w > 2 ? 2.2 : 1.8, sight: false, label: () => (c.zone !== this.zone() || !g.player.free || this.porte || c.pris ? null : g.partie.cherche ? 'Fouiller' : g.partie.peutSeCacher ? F.entrer : null), use: () => (g.partie.cherche ? g.partie.fouille(c.id) : this.entre(c)) }; this.inter.set(c, i); this.devant(c); g.things.add(i);
    });
    P.o = o;
  }
}
