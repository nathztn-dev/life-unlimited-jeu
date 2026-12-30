// Métier de médecin : la blouse, la salle d'attente, le patient qu'on appelle, et le bilan de la consultation. L'écran d'examen est dans ui/consultation.ts.
import * as THREE from 'three';
import type { Game } from '../game';
import { eur } from '../data/articles';
import { CAS, CONFOND, PATIENTS, SOINS, type Cas, type Constantes, type Diag, type Outil, type Question, type Soin, type Zone } from '../data/cas';
import { depart, habit } from '../entities/habits';
import { Personne } from '../entities/voyageur';
import { Consultation } from '../ui/consultation';

const V = THREE.Vector3, F = new THREE.Frustum(), M = new THREE.Matrix4(), melange = <T,>(l: T[]) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const NORMAL: Constantes = { t: 36.8, pouls: 72, ta: [12.2, 7.6], ox: 98, gl: 0.92, coeur: 'normal', pd: 'normal', pg: 'normal', gorge: 'normale', od: 'normal', og: 'normal', tdr: false, bouge: { bouche: 'Un beau sourire, bien droit.', bras: 'Les deux bras se lèvent et tiennent en l’air.' }, palpe: {}, radio: {}, sang: 'Tout est normal.' };
const SAIN: Partial<Record<Zone, string>> = { cou: 'Rien de gonflé.', ventre: 'Le ventre est souple, ça ne fait pas mal.', ventreD: 'Ça ne fait pas mal ici.', poignet: 'Tout est normal, ça bouge bien.', cheville: 'Tout est normal, ça bouge bien.' };

export type Bilan = { note: number; juste: boolean; cas: Cas; oublis: string[]; bien: string[]; paie: number; xp: number };
/** Un patient dans la salle : sa maladie, ses mesures, et ce que le médecin a déjà fait. */
export class Dossier {
  c: Constantes; posees: Question[] = []; faits: string[] = []; notes: { t: string; faux?: string }[] = []; minutes = 0; allergique: boolean; vu = false;
  constructor(public cas: Cas, public qui: (typeof PATIENTS)[number]) {
    const e = cas.ex ?? {}, j = (n: number, d: number) => Math.round((n + (Math.random() - 0.5) * d) * 10) / 10;
    this.c = { ...NORMAL, t: j(36.8, 0.4), pouls: Math.round(j(72, 10)), ...e, bouge: { ...NORMAL.bouge, ...e.bouge }, palpe: { ...SAIN, ...e.palpe }, radio: e.radio ?? {} } as Constantes; this.allergique = cas.faut.includes('amox') && Math.random() < 0.4;
  }
  reponse(q: Question) { const r = this.cas.rep[q]; if (q === 'allergies') return this.allergique ? 'Oui, à la pénicilline ! J’avais eu des plaques partout.' : r ?? 'Non, à rien du tout.'; return r ?? { debut: 'Je ne sais plus trop.', mal: 'Nulle part en particulier.', fievre: 'Je n’ai pas pris ma température.', autres: 'Non, c’est tout.', avant: 'Rien de spécial.', vie: 'Ça va, plutôt tranquille.', medic: 'Non, rien.' }[q as 'debut']; }
  /** Les réponses proposées : la bonne, celles qu'on confond, et une autre. */
  choix(): Diag[] { const k = CONFOND[this.cas.id], autres = CAS.map((c) => c.id).filter((d) => d !== this.cas.id && !k.includes(d)); return melange([this.cas.id, ...k, melange(autres)[0]]); }
  /** Les soins proposés sur l'ordonnance. */
  soins(): Soin[] { const c = this.cas, base = new Set<Soin>([...c.faut, ...(c.bien ?? []).slice(0, 3), ...(c.non ?? []).slice(0, 3), 'amox', 'macro', 'para', 'repos', 'urgences']); for (const s of melange(Object.keys(SOINS) as Soin[])) if (base.size < 12) base.add(s); return melange([...base]); }
  /** Il faut agir vite : à partir de ce temps passé, le patient s'effondre. */
  get limite() { return this.cas.samu ? 14 : Infinity; }
  bilan(d: Diag | null, soins: Soin[], appel: { fait: boolean; phrase: boolean }, malaise = false): Bilan {
    const c = this.cas, oublis: string[] = [], bien: string[] = [], juste = d === c.id; let n = 0;
    const cle = c.cle.filter(([o, z]) => this.faits.includes(o + ':' + z)).length / Math.max(1, c.cle.length); n += 22 * cle; if (cle === 1) bien.push('Les bons examens, au bon endroit.'); else oublis.push('Un examen important manquait : ' + c.cle.filter(([o, z]) => !this.faits.includes(o + ':' + z)).map(([o, z]) => NOMS[o] + ' ' + LIEU[z]).join(', ') + '.');
    const faux = this.notes.filter((x) => x.faux); n -= faux.length * 6; for (const x of faux) oublis.push(x.faux!);
    if (c.samu) { if (malaise) oublis.push('Le patient a fait un malaise avant que tu appelles. Solange a composé le 15.'); else if (appel.fait) { n += 58; bien.push('Tu as appelé le 15 à temps.'); if (appel.phrase) { n += 20; bien.push('Un appel clair : qui, quoi, depuis quand.'); } else oublis.push('Au 15, on dit tout de suite qui, quoi, et depuis quand.'); } else oublis.push('C’était une urgence vitale : il fallait appeler le 15.'); if (malaise) n = Math.min(n, 25); }
    else {
      if (juste) { n += 42; bien.push('Tu as trouvé ce que c’était.'); } if (appel.fait) { n -= 15; oublis.push('Le 15 est réservé aux urgences vitales : il fallait soigner ici.'); }
      const faut = c.faut.map((s) => (s === 'amox' && this.allergique ? 'macro' : s)), ok = faut.filter((s) => soins.includes(s)).length / Math.max(1, faut.length); n += 30 * ok; if (ok === 1) bien.push('Le bon traitement.'); else oublis.push('Il fallait aussi : ' + faut.filter((s) => !soins.includes(s)).map((s) => SOINS[s].toLowerCase()).join(', ') + '.');
      n += Math.min(6, 3 * (c.bien ?? []).filter((s) => soins.includes(s)).length); if (this.allergique && soins.includes('amox')) { n -= 45; oublis.push(this.posees.includes('allergies') ? 'Allergie à la pénicilline : c’était dans sa réponse, et tu lui en as donné quand même !' : 'Allergie à la pénicilline ! Il faut toujours poser la question avant un antibiotique.'); }
      if (this.allergique && this.posees.includes('allergies') && soins.includes('macro')) bien.push('Tu as pensé à son allergie.'); if (soins.includes('amox') && soins.includes('macro')) { n -= 10; oublis.push('Deux antibiotiques à la fois, c’est un de trop.'); }
      for (const s of c.non ?? []) if (soins.includes(s)) { if (s === 'macro' && this.allergique) continue; n -= 14; oublis.push(s === 'amox' || s === 'macro' ? 'Un antibiotique ne sert à rien ici.' : `« ${SOINS[s]} » : inutile, ou même mauvais dans ce cas.`); } if (!c.faut.includes('urgences') && soins.includes('urgences') && !c.non?.includes('urgences')) { n -= 6; oublis.push('L’hôpital n’était pas nécessaire.'); }
    }
    if (this.posees.length >= 3) { n += 6; } else oublis.push('Pose plus de questions : la réponse est souvent dedans.'); return { note: Math.round(Math.max(0, Math.min(100, n))), juste, cas: c, oublis, bien, paie: 0, xp: 0 };
  }
}
const NOMS: Record<Outil, string> = { thermo: 'thermomètre', steto: 'stéthoscope', tension: 'tensiomètre', oxy: 'oxymètre', lampe: 'lampe', main: 'palper', glyc: 'sucre dans le sang', tdr: 'test angine', gestes: 'faire bouger', radio: 'radio', sang: 'prise de sang' };
const LIEU: Record<Zone, string> = { front: 'sur le front', bouche: '(bouche)', oreilleD: '(oreille droite)', oreilleG: '(oreille gauche)', cou: '(cou)', coeur: 'sur le cœur', poumonD: 'sur le poumon droit', poumonG: 'sur le poumon gauche', poitrine: 'de la poitrine', ventre: 'le ventre', ventreD: 'le ventre en bas à droite', bras: '(bras)', doigt: '(doigt)', poignet: '(poignet)', cheville: '(cheville)' };

type Patient = { q: Personne; d: Dossier; siege: number; etat: 'attend' | 'entre' | 'pret' | 'sort' };
export class Docteur {
  on = false; salle: Patient[] = []; ecran: Consultation; private pool = new Map<string, Personne>(); private hier: string[] = []; private mots: { t: number; de: string; m: string }[] = []; private steto: THREE.Object3D | null = null; private S: Record<string, THREE.Vector3>; private blouse!: THREE.Object3D; private o: THREE.Vector3;
  constructor(readonly g: Game) {
    this.S = g.town.places.spots; this.ecran = new Consultation(this); const b = this.S.blouse; this.o = this.S['examen-patient'].clone().add(new V(1.6, -0.72, 2.7)); // coin du cabinet : le repère local est tourné d'un demi-tour
    this.pend(b); g.things.add({ id: 'blouse', pos: b, reach: 1.9, sight: false, label: () => (!g.player.free ? null : this.on ? 'Rendre la blouse' : g.carriere.data.m === 'medecin' ? 'Enfiler la blouse' : 'La blouse du médecin'), use: () => (this.on ? this.stop() : this.start()) });
  }
  /** Un point du cabinet, en mètres depuis son coin. */
  at(x: number, z: number, y = 0) { return new V(this.o.x - x, this.o.y + y, this.o.z - z); }
  private pend(p: THREE.Vector3) {
    const A = this.g.assets, o = new THREE.Group(), m = A.plain('#f7f9fa', 0.9, 0, true, { side: THREE.DoubleSide }), s = new THREE.Shape(); s.moveTo(-0.07, 0); s.lineTo(-0.2, -0.06); s.lineTo(-0.27, -0.55); s.lineTo(-0.2, -0.57); s.lineTo(-0.17, -0.2); s.lineTo(-0.2, -0.95); s.lineTo(0.2, -0.95); s.lineTo(0.17, -0.2); s.lineTo(0.2, -0.57); s.lineTo(0.27, -0.55); s.lineTo(0.2, -0.06); s.lineTo(0.07, 0); s.quadraticCurveTo(0, -0.05, -0.07, 0);
    const c = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 3 }), m); c.castShadow = c.receiveShadow = true; const l = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.72, 0.004), A.plain('#cfd6d9', 0.9, 0, true)); l.position.set(0, -0.48, 0.068); o.add(c, l); for (const x of [-0.11, 0.11]) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.004), A.plain('#eceff1', 0.9, 0, true)); k.position.set(x, -0.6, 0.066); o.add(k); }
    o.position.copy(p).add(new V(-0.1, 0.28, 0)); o.rotation.y = Math.PI / 2; this.g.town.places.near('Cabinet médical')?.add(o); this.blouse = o;
  }
  /** Sous la blouse : tee-shirt blanc, et le bas qu'on portait. */
  private dessous() { const l = this.g.look, d = depart(l.avatar), b = habit(l.tenue?.bas); return { ...d, bas: b && !b.bain && l.tenue ? l.tenue.bas : d.bas }; }
  get niveau() { return this.g.carriere.niveau('medecin'); }
  start() {
    if (this.g.partie.on) { this.g.hud.toast('Pas de travail ni de cours quand on joue à plusieurs.'); return; }
    const g = this.g; if (g.carriere.data.m !== 'medecin') { g.hud.toast('Choisis d’abord le métier de médecin à la Maison de l’emploi, juste à côté.'); return; } const non = g.besoins.refusTravail; if (non) { g.hud.toast(non); return; } if (g.jobs.on || g.focus || g.cuistot.on || g.artisan.on) { g.hud.toast('Termine d’abord ce que tu fais.'); return; } if (g.clock.hour < 7 || g.clock.hour >= 21) { g.hud.toast('Le cabinet est ouvert de 7 h à 21 h.'); return; }
    this.on = true; this.blouse.visible = false; g.player.char.setLook({ ...g.look, tenue: this.dessous(), blouse: '#f4f7f8' }); this.collier(true); g.sound.pick(); while (this.salle.length < 3) this.arrive(); g.hud.toast(g.carriere.xp('medecin') ? 'Trois personnes attendent. Appelle la suivante dans la salle d’attente.' : 'Va dans la salle d’attente et appelle un patient. Écoute-le bien : tout ce qu’il dit compte.');
  }
  stop(mot = true) {
    if (!this.on) return; const g = this.g; this.on = false; this.ecran.ferme(); this.blouse.visible = true; g.player.char.setLook({ ...g.look }); this.collier(false); for (const p of this.salle) p.q.range(); this.salle = []; const n = g.carriere.data.suivi.medJour ?? 0; if (mot) g.hud.toast(n ? `Fin des consultations : ${n} patient${n > 1 ? 's' : ''} aujourd’hui.` : 'Tu ranges la blouse.'); g.save();
  }
  /** Le stéthoscope autour du cou. */
  private collier(on: boolean) {
    this.steto?.removeFromParent(); this.steto = null; const B = this.g.player.char.bones['Bip01_Neck']; if (!on || !B) return; const A = this.g.assets, o = new THREE.Group(), k = A.plain('#2f7f72', 0.5, 0, true), s = A.plain('#c9d0d3', 0.25, 0.9, true), r = this.g.player.char.root; r.updateMatrixWorld(true); const c = r.worldToLocal(new V().setFromMatrixPosition(B.matrixWorld)), P = [[-0.045, -0.3, 0.135], [-0.085, -0.13, 0.125], [-0.095, 0.02, 0.03], [-0.05, 0.06, -0.06], [0.05, 0.06, -0.06], [0.095, 0.02, 0.03], [0.085, -0.13, 0.125], [0.05, -0.34, 0.14]].map(([x, y, z]) => new V(c.x + x, c.y + y, c.z + z));
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 48, 0.0065, 8), k), d = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.012, 20), s); d.position.copy(P[7]); d.rotation.x = Math.PI / 2; t.castShadow = true; o.add(t, d); r.add(o); o.updateMatrixWorld(true); B.attach(o); this.steto = o;
  }
  // ---------- Salle d'attente ----------
  private libre() { return [0, 1, 2, 3].find((i) => !this.salle.some((p) => p.siege === i)) ?? 0; }
  private tire(): Cas { const n = this.niveau, L = CAS.filter((c) => c.niv <= n && !this.hier.includes(c.id) && !this.salle.some((p) => p.d.cas.id === c.id)), neufs = L.filter((c) => c.niv === n), l = (neufs.length && Math.random() < 0.5 ? neufs : L.length ? L : CAS.filter((c) => c.niv <= n)); return l[Math.floor(Math.random() * l.length)]; }
  private arrive() {
    const g = this.g, cas = this.tire(), pris = new Set(this.salle.map((p) => p.d.qui.nom)), L = PATIENTS.filter((p) => !pris.has(p.nom) && g.assets.avatars.has(p.avatar) && (cas.pour === 'f' ? p.femme : cas.pour === 'm' ? !p.femme : cas.pour === 'vieux' ? p.age > 50 : true)), qui = L[Math.floor(Math.random() * L.length)] ?? PATIENTS.find((p) => !pris.has(p.nom) && g.assets.avatars.has(p.avatar))!; let q = this.pool.get(qui.nom);
    if (!q) { q = new Personne(g, 900 + this.pool.size, qui.nom, [qui.avatar, qui.haut, qui.bas, qui.femme ? 1.05 : 0.95], g.view.scene, ['J’attends mon tour.', 'Il y a du monde, aujourd’hui.', 'J’espère que ce n’est rien de grave.'], true); this.pool.set(qui.nom, q); } const siege = this.libre(), p: Patient = { q, d: new Dossier(cas, qui), siege, etat: 'attend' }; this.assied(p); this.salle.push(p); this.hier.push(cas.id); if (this.hier.length > 4) this.hier.shift(); return p;
  }
  private assied(p: Patient) { p.q.poste('hall', this.S['attente' + p.siege], -Math.PI / 2, 'assis'); p.q.char.visage.humeur = p.d.cas.air === 'triste' ? 'triste' : 'neutre'; p.q.action = { label: 'Appeler ' + p.d.qui.nom, use: () => this.appelle(p) }; }
  get enCours() { return this.salle.find((p) => p.etat === 'entre' || p.etat === 'pret') ?? null; }
  private appelle(p: Patient) {
    const g = this.g, deja = this.enCours; if (deja) { g.hud.toast(`${deja.d.qui.nom} est déjà en salle d’examen.`); return; } p.etat = 'entre'; p.q.say(['Oui, c’est moi.', 'Ah, enfin !', 'J’arrive.'][Math.floor(Math.random() * 3)]); p.q.action = null; const z = this.S['attente' + p.siege], porte = g.things.doors.find((d) => d.id === 'lieu-examen'); p.q.pos.set(z.x - 0.5, this.o.y, z.z);
    if (porte && !porte.open) porte.toggle(this.at(4, 7)); p.q.va([this.at(1.5, 6.95), this.at(4, 6.95), this.at(4, 5.2), this.at(2.7, 3.9), this.at(2.35, 2.75)], () => this.table(p)); g.hud.toast('Suis-le dans la salle d’examen.');
  }
  private table(p: Patient) { p.etat = 'pret'; p.q.poste('hall', this.S['examen-patient'].clone().add(new V(0, 0.02, 0)), -Math.PI / 2, 'assis'); p.q.char.visage.humeur = p.d.cas.air === 'triste' ? 'triste' : 'neutre'; p.q.action = { label: 'Examiner ' + p.d.qui.nom, use: () => this.ecran.ouvre(p.q, p.d) }; }
  /** Directement au suivant, sans repasser par la salle d'attente. */
  suivant() { const p = this.salle.find((x) => x.etat === 'attend') ?? this.arrive(); void this.g.passe(`Au suivant : ${p.d.qui.nom}`, () => { this.table(p); }).then(() => { if (this.on) this.ecran.ouvre(p.q, p.d); }); }
  /** Fin d'une consultation : argent, expérience, nouvelles du patient plus tard. */
  fini(d: Dossier, b: Bilan) {
    const g = this.g, n = this.niveau, p = this.salle.find((x) => x.d === d); b.paie = Math.round(30 * [0.6, 0.75, 1, 1.15, 1.35][n] * g.besoins.paie * (b.note < 40 ? 0.5 : 1) * 10) / 10; b.xp = Math.round(6 + (b.note / 100) * 18 + d.cas.niv * 2); const s = g.carriere.data.suivi, j = g.clock.day; if (s.medDate !== j) { s.medDate = j; s.medJour = 0; } s.medJour = (s.medJour ?? 0) + 1; s.medecin = (s.medecin ?? 0) + 1; if (b.note >= 80) s.medecinOk = (s.medecinOk ?? 0) + 1;
    g.carriere.gagne('medecin', b.paie, b.xp, `Consultation de ${d.qui.nom}`); g.needs.add('social', 5); if (b.note >= 80) g.needs.add('plaisir', 8);
    this.mots.push({ t: g.clock.minutes + 90 + Math.random() * 120, de: d.qui.nom, m: d.cas.samu ? (b.note > 50 ? 'Je suis à l’hôpital, mais je suis là. Merci d’avoir fait vite.' : 'Je me repose à l’hôpital. J’ai eu chaud.') : b.note >= 80 ? ['Ça va déjà mieux. Merci docteur !', 'Je me sens revivre. Merci de m’avoir écouté.', 'Vous aviez raison. Je vais mieux !'][Math.floor(Math.random() * 3)] : b.note >= 50 ? 'Ça va un peu mieux, mais ce n’est pas encore ça.' : 'Ça n’allait pas mieux, j’ai revu quelqu’un. Ce n’était pas tout à fait ça…' });
    if (p) { this.salle.splice(this.salle.indexOf(p), 1); p.q.action = null; if (d.cas.samu) p.q.range(); else { p.q.poste('hall', this.at(2.4, 3.1), -Math.PI / 2); p.q.va([this.at(3.6, 4.6), this.at(4, 5.2), this.at(4, 6.95), this.at(3.9, 11), this.at(4, 13.5)], () => p.q.range()); } } while (this.salle.length < 3) this.arrive();
  }
  aide() { return eur(30 * [0.6, 0.75, 1, 1.15, 1.35][this.niveau]); }
  update(dt: number) {
    const g = this.g; if (this.mots.length && g.clock.minutes > this.mots[0].t && g.mode === 'play' && !g.ecran) { const m = this.mots.shift()!; g.tel.recoit(m.de, m.m); }
    if (this.on && !this.ecran.ouvert && (g.loin || g.player.pos.distanceTo(this.at(4, 6)) > 22)) { this.stop(false); g.hud.toast('Tu as quitté le cabinet : la blouse est rendue.'); }
    const cam = g.view.camera; F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const q of this.pool.values()) if (!q.hidden) q.update(dt, cam.position, F, 'hall');
  }
}
