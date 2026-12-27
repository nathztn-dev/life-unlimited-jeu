// La grande mission : « La caisse de la fête ». Des indices, une filature de nuit, une fouille, une poursuite, l'île, le fond de l'eau, et la fête.
import * as THREE from 'three';
import { Auto } from '../entities/trafic';
import { Personne } from '../entities/voyageur';
import type { Npc } from '../entities/npc';
import { NOEUDS, type P2, RUES, surRue, voisins, distances } from '../data/routes';
import { ILE, sol } from '../world/relief';
import type { Game } from '../game';

const V = THREE.Vector3;
export type Donnees = { etape: number; indices: string[]; caisse: number };
const INDICES: Record<string, string> = {
  omar: 'La caisse ? J’ai vu un type en veste verte rôder près de la table, juste avant.', linh: 'Un homme en veste verte m’a pris un pain à 5 h du matin. Il avait un gros sac.', victor: 'Veste verte ? C’est Dario. Il passe sur la place la nuit, je l’entends.', henri: 'Dario ? Il traîne du côté d’une cabane, au parc. Il n’y va que la nuit.', monique: 'Ce n’est pas toi, je le sais. Cherche Dario : depuis hier il ne dit plus bonjour.',
};
const AFFICHE = new V(90.5, 0, 39), CABANE = new V(-1, 0, 35.5);
const BUTS = ['', 'Demande des *indices* aux voisins', 'Place, après *21 h* : suis *Dario*', 'Fouille la *cabane* du parc', 'En voiture : *suis Dario*', 'Prends l’avion pour *l’île*', 'Fouille le fond en *sous-marin*', 'Rapporte la *caisse* à l’affiche'];

/** La voiture de Dario : elle file vers un coin de la ville, puis un autre. */
class Fuyard extends Auto {
  private D: number[] = []; private cible: [number, number] = [0, 1];
  vers(p: P2) { const [r] = surRue(p); this.D = distances(p); this.cible = RUES[r]; }
  protected choix(de: number, a: number): number { const L = voisins(a).filter((n) => n !== de); if (!L.length) return de; if (!this.D.length || this.cible.includes(a)) this.vers(NOEUDS[Math.floor(Math.random() * NOEUDS.length)]); return L.reduce((m, n) => ((this.D[n] ?? 1e9) < (this.D[m] ?? 1e9) ? n : m), L[0]); }
}

export class Mission {
  data: Donnees = { etape: 0, indices: [], caisse: 0 };
  private dario!: Personne; private auto: Fuyard | null = null; private danseurs: Personne[] = []; private coffre: THREE.Object3D | null = null; private confettis!: THREE.Points; private fete = 0;
  private suivi = 0; private perdu = 0; private pause = 0; private texte = ''; private ou = new V(); private caisses: THREE.Vector3[] = []; private billet = 0;
  constructor(private g: Game) {}

  init() {
    const g = this.g, A = g.assets, P = g.view.scene, box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, dur = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), A.plain(c, 0.8)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.userData.libre = true; P.add(m); if (dur) g.physics.staticBox(x, y, z, w, h, d); return m; };
    // L'affiche de la fête, sur la place.
    for (const s of [-0.55, 0.55]) box(0.08, 1.5, 0.08, '#5a4532', AFFICHE.x + s, 0.75, AFFICHE.z); box(1.3, 0.9, 0.06, '#f1e6c8', AFFICHE.x, 1.5, AFFICHE.z, true); box(1.0, 0.16, 0.07, '#b8323a', AFFICHE.x, 1.75, AFFICHE.z); box(0.8, 0.07, 0.07, '#33404a', AFFICHE.x, 1.5, AFFICHE.z); box(0.9, 0.07, 0.07, '#33404a', AFFICHE.x, 1.33, AFFICHE.z);
    g.things.add({ id: 'mission-affiche', pos: new V(AFFICHE.x, 1.4, AFFICHE.z), reach: 2.4, sight: false, label: () => (this.data.etape === 0 ? 'Lire l’affiche de la fête' : this.data.etape === 7 ? 'Rendre la caisse de la fête' : null), use: () => (this.data.etape === 0 ? this.commence() : this.rend()) });
    // La cabane : trois murs, un toit, ouverte vers l'est.
    const { x, z } = CABANE; box(0.12, 2.2, 3, '#7a5b3c', x - 1.5, 1.1, z, true); box(3, 2.2, 0.12, '#6d5035', x, 1.1, z - 1.5, true); box(3, 2.2, 0.12, '#6d5035', x, 1.1, z + 1.5, true); box(3.4, 0.14, 3.4, '#3f4a52', x, 2.27, z);
    for (const [i, dz] of [-0.9, 0, 0.9].entries()) { box(0.6, 0.5, 0.6, '#a2804f', x - 1.0, 0.25, z + dz, true); const p = new V(x - 0.65, 0.6, z + dz); this.caisses.push(p); g.things.add({ id: 'mission-caisse' + i, pos: p, reach: 1.9, sight: false, label: () => (this.data.etape === 3 ? 'Fouiller la caisse' : null), use: () => this.fouille(i) }); }
    this.dario = new Personne(g, 320, 'Dario', ['Male_Adult_17', '#3f6b3a', '#2d2f34', 0.98], P, ['J’ai rien à te dire.']); this.dario.loin = 70;
    const conf = new Float32Array(600 * 3), col = new Float32Array(600 * 3), geo = new THREE.BufferGeometry(), C = new THREE.Color(); for (let i = 0; i < 600; i++) { C.setHSL(Math.random(), 0.8, 0.6); col.set([C.r, C.g, C.b], i * 3); conf.set([(Math.random() - 0.5) * 14, Math.random() * 6, (Math.random() - 0.5) * 14], i * 3); }
    geo.setAttribute('position', new THREE.BufferAttribute(conf, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.confettis = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, vertexColors: true })); this.confettis.position.set(94, 0, 44.5); this.confettis.visible = false; this.confettis.userData.libre = true; this.confettis.frustumCulled = false; P.add(this.confettis);
  }

  private dit(qui: string, t: string) { this.g.hud.notif(qui, t, '#2f7a5a'); }
  private passe(etape: number) { this.data.etape = etape; this.suivi = this.perdu = this.pause = 0; this.g.sound.bell(); if (!BUTS[etape]) this.but(''); }
  private but(t: string, p?: THREE.Vector3) { if (t === this.texte && (!p || p.distanceTo(this.ou) < 0.3)) return; this.texte = t; if (p) this.ou.copy(p); this.g.hud.but(t || null, t && p ? this.ou.clone() : null); }

  commence() { this.data.indices = []; this.passe(1); this.dit('Monique', 'La caisse de la fête a disparu et on dit que c’est toi ! Interroge Omar, Linh, Victor, Henri ou moi.'); }
  /** Un habitant qu'on interroge pendant l'enquête. */
  indice(n: Npc): string | null {
    if (this.data.etape !== 1) return null; const id = n.p.id, t = INDICES[id]; if (!t || this.data.indices.includes(id)) return null; this.data.indices.push(id); this.g.sound.pick();
    if (this.data.indices.length >= 3) { this.passe(2); this.dit('Enquête', 'Trois témoins parlent d’une veste verte : Dario. Surveille la place cette nuit.'); } else this.g.hud.toast(`Indice ${this.data.indices.length} sur 3`); return t;
  }

  private fouille(i: number) {
    this.g.sound.pick(); if (i !== this.billet) return this.g.hud.toast('Des vieux journaux, rien d’autre.');
    this.passe(4); this.dit('Indice', 'Un billet pour l’île, au nom de Dario… Dehors, un moteur démarre !'); this.billet = Math.floor(Math.random() * 3);
  }

  private rate(t: string) { this.g.hud.toast(t); this.dario.range(); this.pause = 12; this.suivi = this.perdu = 0; }
  private filature(dt: number) {
    const g = this.g, D = this.dario, h = g.clock.hour, P = g.player.pos;
    if (D.hidden) { if (this.pause <= 0 && (h >= 21 || h < 5) && P.distanceTo(new V(96, P.y, 48)) < 45) { const de = new V(98, 0, 50); D.poste('rue', de, -1.6); D.sol = (x, z) => g.physics.groundY(x, z, 1.5) ?? 0; D.vite = 1.15; const L = g.npcs.paths.route(de, new V(CABANE.x + 4, 0, CABANE.z)); D.va([...L, new V(CABANE.x + 0.4, 0, CABANE.z)], () => { D.range(); this.passe(3); this.dit('Filature', 'Il est entré dans la cabane et il est reparti. Va fouiller.'); }); g.hud.toast('Le voilà : veste verte. Reste à bonne distance.'); } return; }
    const d = D.pos.distanceTo(P); this.suivi += dt; if (this.suivi > 3 && d < 4) { D.say('Qu’est-ce que tu me veux, toi ?!'); return this.rate('Repéré ! Il s’est sauvé. Reviens sur la place dans un moment.'); }
    this.perdu = d > 30 ? this.perdu + dt : 0; if (this.perdu > 8) this.rate('Tu l’as perdu. Reviens sur la place dans un moment.');
  }

  private poursuite(dt: number) {
    const g = this.g, P = g.player.pos, T = g.trafic;
    if (!this.auto) { if (this.pause > 0) return; const m = T.modele(g.cars.list.find((c) => c.s.id === 'berline')!.s, '#2f5d3a', 'Male_Adult_17'); m.nom = 'Dario'; const a = new Fuyard(g, m, T, [1, 0], 0.55); a.vers(NOEUDS[6]); this.auto = a; this.suivi = this.perdu = 0; }
    const a = this.auto, d = Math.hypot(a.pos.x - P.x, a.pos.z - P.z), part = this.suivi > 0 || (!!g.cars.mine && d < 45);
    if (!part) return; a.update(dt, g.clock.hour < 7 || g.clock.hour > 18.8); this.suivi += dt; this.perdu = d > 85 ? this.perdu + dt : 0;
    if (this.perdu > 10) { this.retire(); this.pause = 8; g.hud.toast('Il t’a semé… Il va repasser : reste en voiture.'); return; }
    if (this.suivi > 75 && d < 60) { this.retire(); this.passe(5); g.shops.pay(-300, 'Mairie : billet d’avion'); this.dit('Monique', 'Il a filé à l’aéroport, direction l’île ! La mairie te paie le billet.'); }
  }
  private retire() { const a = this.auto; if (!a) return; a.montre(false); this.g.view.scene.remove(a.root); this.auto = null; }

  private fond(dt: number) {
    const g = this.g, e = g.ile.engins; if (!g.ile.on || !e) return;
    if (!this.coffre) {
      // La caisse, posée au fond, à quelques longueurs du sous-marin.
      const [px, pz] = e.sub.port; let at = [px, pz + 25]; for (let r = 18; r < 60; r += 4) { const q = [px + r * 0.5, pz + r]; if (sol(q[0], q[1]) < -4.5) { at = q; break; } }
      const c = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.6), g.assets.plain('#8a5a22', 0.5, 0.3)), f = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.09, 0.64), g.assets.plain('#e0b84a', 0.25, 0.8)), l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffe680' })); f.position.y = 0.3; l.position.y = 1.3; c.add(b, f, l); c.userData.libre = true;
      c.position.set(ILE.x + at[0], sol(at[0], at[1]) + 0.3, at[1]); g.ile.gensParent.add(c); this.coffre = c;
    }
    const c = this.coffre; c.visible = true; c.rotation.y += dt * 0.4; if (e.sousMarin && Math.hypot(c.position.x - g.player.pos.x, c.position.z - g.player.pos.z) < 6) { c.visible = false; this.data.caisse = 1; this.passe(7); this.dit('Sous-marin', 'La caisse ! Le bras l’a remontée. Retour en ville.'); }
  }

  private rend() {
    const g = this.g; this.passe(8); g.shops.pay(-500, 'Récompense de la fête'); g.needs.add('plaisir', 60); g.needs.add('social', 40); this.dit('Monique', 'La caisse est là, au complet. Pardon d’avoir douté. Que la fête commence !'); this.fete = 90; this.confettis.visible = true;
    ['Female_Adult_01', 'Male_Adult_03', 'Female_Adult_14', 'Male_Adult_08', 'Female_Adult_13', 'Male_Adult_06'].forEach((av, i) => { const q = (this.danseurs[i] ??= new Personne(g, 321 + i, ['Zoé', 'Léo', 'Inaya', 'Tom', 'Maya', 'Noé'][i], [av, null, null, 1.1], g.view.scene, ['Quelle fête ! Merci pour la caisse.', 'On danse ?'])), k = (i / 6) * Math.PI * 2, x = 94 + Math.sin(k) * 4.2, z = 44.5 + Math.cos(k) * 4.2; q.poste('rue', new V(x, g.physics.groundY(x, z, 1.5) ?? 0, z), k + Math.PI); q.anim = 'gestic_talk_neutral_01'; });
  }

  update(dt: number) {
    const g = this.g, E = this.data.etape, cam = g.view.camera; this.pause -= dt;
    if (this.dario && !g.loin) { const F = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const q of [this.dario, ...this.danseurs]) q.update(dt, cam.position, F, 'rue'); }
    if (this.fete > 0) { this.fete -= dt; const a = this.confettis.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 0.9; if (y < 0) y += 6; a.setY(i, y); } a.needsUpdate = true; if (Math.random() < dt * 4) g.sound.tone([392, 440, 523, 659][Math.floor(Math.random() * 4)], 0.4, 0.04, 'triangle'); if (this.fete <= 0) { this.confettis.visible = false; this.danseurs.forEach((q) => q.range()); } }
    if (!E || E >= 8 || g.loin === g.vol && !g.ile.on) return;
    if (E !== 2 && !this.dario.hidden) this.dario.range(); if (E !== 4) this.retire();
    if (E >= 5 && this.data.caisse && E < 7) this.data.etape = 7;
    if (E === 5 && g.ile.on) this.passe(6);
    if (g.loin && g.loin !== g.ile) return;
    if (E === 2 && !g.loin) this.filature(dt); if (E === 4 && !g.loin) this.poursuite(dt); if (E === 6) this.fond(dt);
    const e = this.data.etape; if (!BUTS[e]) return;
    const p = e === 2 ? (this.dario.hidden ? new V(96, 2, 48) : this.dario.pos.clone().setY(2.1)) : e === 3 ? new V(CABANE.x, 2.6, CABANE.z) : e === 4 ? this.auto?.pos.clone().setY(2.4) : e === 6 ? this.coffre?.position.clone().setY(1) : e === 7 && !g.loin ? new V(AFFICHE.x, 2.3, AFFICHE.z) : undefined;
    if (!g.loin || e === 6 || e === 7) this.but(e === 1 ? `${BUTS[1]} (${this.data.indices.length}/3)` : BUTS[e], p);
  }
}
