// Ce qui arrive en ville sans prévenir : un vol, des clés perdues, une dispute, un musicien, et le marché du mercredi et du samedi.
import * as THREE from 'three';
import { Personne, type Allure } from '../entities/voyageur';
import type { Game } from '../game';

const V = THREE.Vector3, hasard = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export type Genre = 'voleur' | 'cles' | 'dispute' | 'musique';
/** La place du Marché : là où tout se passe. */
const PLACE = { x: 94, z: 44.5 };
const TOUR = [[84, 41], [104, 41], [104, 53], [84, 53]].map(([x, z]) => new V(x, 0, z));
const ETAL: [string, number, string][] = [['Pomme', 0.6, '#c0392b'], ['Croissant', 1.2, '#d9a23c'], ['Confiture', 3.5, '#6a2f6a']];

export class Evenements {
  genre: Genre | null = null; private t = 0; private prochain = 0; private etat = 0; private a!: Personne; private b!: Personne; private marchands: Personne[] = [];
  private cles!: THREE.Object3D; private sac!: THREE.Object3D; private guitare!: THREE.Object3D; private etals = new THREE.Group(); private ouvert = false; private note = 0; private parle = 0;
  constructor(private g: Game) {}

  init() {
    const g = this.g, P = g.view.scene, gens = (i: number, nom: string, a: Allure) => { const q = new Personne(g, i, nom, a, P, ['Belle journée, hein ?']); q.loin = 60; return q; };
    this.a = gens(301, 'Camille', ['Female_Adult_08', '#7a3b4a', '#2c3038', 1.1]); this.b = gens(302, 'Sam', ['Male_Adult_14', '#2a2c30', '#30343c', 1.0]);
    const mat = (c: string, r = 0.7) => g.assets.plain(c, r), box = (w: number, h: number, d: number, c: string) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.castShadow = true; return m; };
    // Les clés perdues : un anneau et deux clés, avec un éclat pour les repérer.
    this.cles = new THREE.Group(); const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.007, 8, 20), mat('#d8b64a', 0.3)); anneau.rotation.x = Math.PI / 2; const c1 = box(0.02, 0.008, 0.09, '#c9ccd0'), c2 = box(0.09, 0.008, 0.02, '#b08d3e'); c1.position.z = 0.07; c2.position.x = 0.07; this.cles.add(anneau, c1, c2);
    this.cles.visible = false; P.add(this.cles);
    this.sac = box(0.3, 0.24, 0.12, '#8a4b2a'); this.sac.visible = false; P.add(this.sac);
    this.guitare = new THREE.Group(); const rond = (r: number, e: number, c: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, e, 24), mat(c, 0.4)); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); return m; }, corps = rond(0.16, 0.09, '#b5793a', -0.04, -0.05, 0); const manche = box(0.05, 0.55, 0.03, '#4a2f1c'); manche.position.set(0.19, 0.27, 0); manche.rotation.z = -0.62; this.guitare.add(corps, rond(0.12, 0.09, '#b5793a', 0.08, 0.1, 0), rond(0.045, 0.092, '#2a1a10', 0.02, 0.02, 0.002), manche); this.guitare.visible = false; P.add(this.guitare);
    g.things.add({ id: 'evt-cles', pos: this.cles.position, reach: 2.2, sight: false, label: () => (this.cles.visible ? 'Ramasser les clés' : null), use: () => { this.cles.visible = false; this.etat = 1; g.sound.pick(); this.g.hud.toast('Tu as les clés. Rapporte-les à Camille.'); this.a.action = { label: 'Rendre les clés', use: () => { this.a.say('Mes clés ! Merci, tu me sauves. Tiens.'); this.recompense(10); this.finir(6); } }; } });
    // Le marché : trois étals au sud de la fontaine.
    ETAL.forEach(([art, prix, teinte], i) => {
      const x = PLACE.x - 6 + i * 6, z = 54.5, st = new THREE.Group(); st.position.set(x, 0, z);
      const table = box(2, 0.08, 0.9, '#8a6a48'); table.position.y = 0.85; st.add(table); for (const sx of [-0.95, 0.95]) for (const sz of [-0.4, 0.4]) { const p = box(0.06, sz > 0 ? 2.3 : 0.85, 0.06, '#5a4532'); p.position.set(sx, (sz > 0 ? 2.3 : 0.85) / 2, sz); st.add(p); }
      for (let k = 0; k < 6; k++) { const toit = box(0.36, 0.05, 1.3, k % 2 ? '#f1ece2' : teinte); toit.position.set(-0.9 + k * 0.36, 2.3, 0.1); toit.rotation.x = -0.12; st.add(toit); }
      for (let k = 0; k < 24; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), mat(teinte, 0.5)); f.position.set(-0.8 + (k % 8) * 0.23, 0.95, -0.25 + Math.floor(k / 8) * 0.22); st.add(f); } this.etals.add(st);
      const m = gens(310 + i, ['Gaston', 'Mireille', 'Paulo'][i], [['Male_Adult_16', 'Female_Adult_05', 'Male_Adult_09'][i], teinte, '#3a3d46', 1.0]); this.marchands.push(m);
    });
    this.etals.visible = false; P.add(this.etals);
    for (const o of [this.cles, this.sac, this.guitare, this.etals]) o.traverse((m) => (m.userData.libre = true)); // le tri ne doit pas les cacher
    this.prochain = g.clock.minutes + 40;
  }

  private recompense(e: number) { this.g.shops.pay(-e, 'Récompense'); this.g.needs.add('plaisir', 12); this.g.needs.add('social', 8); }
  private annonce(t: string) { this.g.hud.notif('En ville', t, '#c0763a'); }
  private finir(dans = 0) { this.t = dans; this.etat = 9; this.a.action = this.b.action = null; this.sac.visible = this.cles.visible = false; }
  private pose(q: Personne, x: number, z: number, face: number) { q.poste('rue', new V(x, this.g.physics.groundY(x, z, 1.5) ?? 0, z), face); }

  lance(genre: Genre) {
    this.arrete(); this.genre = genre; this.t = 0; this.etat = 0; const a = this.a, b = this.b; a.main = null; a.sol = b.sol = (x, z) => this.g.physics.groundY(x, z, 1.5) ?? 0; a.vite = b.vite = 1.25; a.anim = b.anim = 'idle_breathe_01';
    if (genre === 'voleur') {
      this.pose(a, 89, 39, 0); this.pose(b, 91, 39.5, 0); a.say('Au voleur ! Mon sac ! Arrêtez-le !'); b.vite = 3.3; this.sac.visible = true; b.va(TOUR, null, true); this.annonce('Un vol sur la place du Marché ! Rattrape le voleur.');
      b.action = { label: 'Rattraper le voleur', use: () => { b.chemin = []; b.etat = 'debout'; b.action = null; this.sac.visible = false; this.etat = 1; this.t = 0; b.say('C’est bon, c’est bon ! Tiens, reprends-le.'); this.g.sound.pick(); this.g.hud.toast('Tu as le sac. Rapporte-le à Camille.'); a.action = { label: 'Rendre le sac', use: () => { a.say('Oh merci ! Tout est là. Tiens, pour toi.'); this.recompense(20); this.finir(6); } }; } };
    } else if (genre === 'cles') {
      this.pose(a, 92, 49, Math.PI); const [x, z] = hasard([[86, 38], [102, 50], [88, 52], [99, 40]]); this.cles.position.set(x, (this.g.physics.groundY(x, z, 1.5) ?? 0) + 0.03, z); this.cles.visible = true; a.mots = ['J’ai perdu mes clés quelque part sur la place…']; a.say(a.mots[0]); this.annonce('Quelqu’un a perdu ses clés sur la place du Marché.');
    } else if (genre === 'dispute') {
      this.pose(a, 93.4, 39, Math.PI / 2); this.pose(b, 94.6, 39, -Math.PI / 2); a.ami = b; b.ami = a; this.parle = 0; this.annonce('Ça se dispute près de la fontaine.');
      const calme = { label: 'Calmer la dispute', use: () => { a.say('…T’as raison. On s’énerve pour rien.'); b.say('Ouais. Désolé.'); this.g.needs.add('social', 12); this.g.needs.add('plaisir', 8); this.finir(8); a.ami = b.ami = null; } }; a.action = b.action = calme;
    } else {
      this.pose(a, 99.5, 49.5, -2.4); a.say('Une petite chanson ?'); this.annonce('Un musicien joue sur la place du Marché.'); a.action = { label: 'Donner 1 €', use: () => { if (this.g.money < 1) return this.g.hud.toast('Il te manque 1 €.'); this.g.shops.pay(1, 'Musicien'); a.say('Merci ! Celle-là est pour toi.'); this.g.needs.add('plaisir', 15); } };
    }
  }
  arrete() { this.genre = null; this.a?.range(); this.b?.range(); if (this.a) this.a.mots = ['Belle journée, hein ?']; if (this.cles) this.cles.visible = this.sac.visible = this.guitare.visible = false; }

  private marche(oui: boolean) {
    this.ouvert = oui; this.etals.visible = oui;
    this.marchands.forEach((m, i) => { if (!oui) return m.range(); const [art, prix] = ETAL[i]; this.pose(m, PLACE.x - 6 + i * 6, 55.4, Math.PI); m.action = { label: `Acheter : ${art.toLowerCase()} (${prix.toFixed(2).replace('.', ',')} €)`, use: () => { const g = this.g; if (g.money < prix) return g.hud.toast('Il te manque de l’argent.'); if (g.player.held) return g.hud.toast('Tu as les mains prises.'); g.shops.pay(prix, 'Marché'); g.shops.offre(art, m.pos.y); m.say(hasard(['Et voilà ! Bonne journée.', 'Tout frais de ce matin.', 'Merci bien !'])); } }; });
    if (oui) this.annonce('C’est jour de marché sur la place.');
  }

  update(dt: number) {
    const g = this.g, c = g.clock, h = c.hour, jour = (c.day - 1) % 7, marche = (jour === 2 || jour === 5) && h >= 8 && h < 13;
    if (marche !== this.ouvert) this.marche(marche);
    if (!this.genre && c.minutes >= this.prochain) { if (h >= 9 && h < 19.5) this.lance(hasard<Genre>(['voleur', 'cles', 'dispute', 'musique'])); this.prochain = c.minutes + 150 + Math.random() * 150; }
    const cam = g.view.camera, F = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const q of [this.a, this.b, ...this.marchands]) q.update(dt, cam.position, F, 'rue');
    if (!this.genre) return; const a = this.a, b = this.b; this.t += this.etat === 9 ? -dt : dt;
    if (this.etat === 9) { if (this.t <= 0) this.arrete(); return; }
    if (this.genre === 'voleur') { if (this.sac.visible) this.sac.position.set(b.pos.x + Math.sin(b.facing + 1.4) * 0.3, b.pos.y + 0.75, b.pos.z + Math.cos(b.facing + 1.4) * 0.3); if (!this.etat && this.t > 90) { a.say('Il s’est enfui… Tant pis.'); b.range(); this.finir(5); } else if (this.etat && this.t > 6 && !b.hidden) b.range(); }
    if (this.genre === 'dispute') { this.parle -= dt; if (this.parle <= 0) { this.parle = 3.5; this.etat = this.etat ? 0 : 1; (this.etat ? a : b).say(hasard(['C’était MA place !', 'Tu m’écoutes jamais !', 'N’importe quoi !', 'T’as qu’à faire attention !', 'Oh ça va, hein !'])); } }
    if (this.genre === 'musique') { this.guitare.visible = a.char.root.visible; this.guitare.position.set(a.pos.x + Math.sin(a.facing) * 0.24, a.pos.y + 1.02, a.pos.z + Math.cos(a.facing) * 0.24); this.guitare.rotation.set(0, a.facing, -0.35); const s = Math.sin(a.facing), k = Math.cos(a.facing), main = (x: number, y: number) => new V(a.pos.x + k * x + s * 0.3, a.pos.y + y, a.pos.z - s * x + k * 0.3); a.main = main(-0.08, 0.98 + Math.sin(this.t * 9) * 0.04); const d = a.pos.distanceTo(g.player.pos); this.note -= dt; if (this.note <= 0 && d < 16) { this.note = hasard([0.28, 0.28, 0.56]); g.sound.tone(hasard([262, 330, 392, 440, 523]), 0.6, 0.09 * (1 - d / 16), 'triangle'); } }
    if (this.etat !== 1 && this.t > 180 && this.genre !== 'voleur') this.finir();
  }
}
