// L'école : emploi du temps, cours en direct au tableau, question à la classe, contrôle sur la table et notes.
import * as THREE from 'three';
import { DUREE, heure, HORAIRES, JOURS, LECONS, MATIERES, remarque, type Lecon, type Matiere } from '../data/lessons';
import type { Person } from '../data/people';
import type { Npc } from '../entities/npc';
import type { Game } from '../game';
import { Clock } from '../core/clock';
import type { Board } from '../world/board';
import { HAND, layout, PEN, Surface, wrapText, write } from '../ui/surface';

/** Bulletin de la semaine, envoyé le vendredi. */
export type Bulletin = { semaine: number; jour: number; lignes: { m: Matiere; moy: number; notes: number; abs: number; mot: string }[]; moyenne: number; mot: string; lu: boolean };
export type Note = { l: string; m: Matiere; /** Sur 20. */ n: number; jour: number; r: string; abs?: boolean };
type Cours = { cle: string; debut: number; matiere: Matiere; salle: 'ecole' | 'sciences'; lecon: Lecon };
type Copie = { choix: string[][]; juste: number[]; rep: (number | null)[]; note: number | null };
const ELEVES = ['adam', 'chloe', 'fig1', 'fig2', 'fig3', 'fig4', 'fig5'], PROFS = ['paul', 'helene', 'marc', 'ines'];
const mix = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export class School {
  data: { notes: Note[]; suite: Partial<Record<Matiere, number>>; inscrit: boolean; fait: string; bulletins?: Bulletin[] } = { notes: [], suite: {}, inscrit: false, fait: '' };
  phase: 'libre' | 'cours' | 'copie' | 'rendu' = 'libre'; cours: Cours | null = null;
  private step = -1; private t = 0; private told = false; private wait = 0; private asked = 0; private answer: string[] = []; private tickN = 0; private shown = ''; private late = false; private bonus = 0;
  private paper: Surface | null = null; private pen: THREE.Group | null = null; private copie: Copie | null = null; private cur = { x: 0, y: 0 }; private blend = 0; private left = 600; private warned = false; private seat = { p: new THREE.Vector3(), f: 0 }; private fov = 40; private stroll = 0; private last = -1; private slowed = false;
  constructor(private g: Game) {}

  // ---------- Emploi du temps ----------
  private get jour() { return (this.g.clock.day - 1) % 7; }
  private at(day: number, h: number): Cours | null { const s = HORAIRES.find((k) => k[0] === (day - 1) % 7 && h >= k[1] - 0.12 && h < k[1] + DUREE); return s ? this.make(day, s[1], s[2]) : null; }
  private make(day: number, debut: number, matiere: Matiere): Cours { const l = LECONS.filter((k) => k.matiere === matiere); return { cle: day + '-' + debut, debut, matiere, salle: MATIERES[matiere].salle, lecon: l[(this.data.suite[matiere] ?? 0) % l.length] }; }
  get repos() { return !HORAIRES.some((k) => k[0] === this.jour); }
  /** Où doivent être les profs et les élèves ? null = leur journée habituelle. */
  slot(p: Person, h: number): string | null {
    const prof = PROFS.includes(p.id), el = ELEVES.indexOf(p.id); if (!prof && el < 0) return null; const d = this.jour, today = HORAIRES.filter((k) => k[0] === d); if (!today.length) return null;
    if (prof) { const c = today.find((k) => MATIERES[k[2]].prof === p.id && h >= k[1] - 0.4 && h < k[1] + DUREE); return c ? 'poste:' + (MATIERES[c[2]].salle === 'ecole' ? 'maths' : 'sciences') : null; }
    const first = today[0][1], last = today[today.length - 1][1] + DUREE; if (h < first - (el < 1 ? 2.2 : 1.1) || h >= last) return null;
    if (h >= 10.25 + DUREE && h < 13.6) return 'poste:cantine' + (2 + el); const next = today.find((k) => h < k[1] + DUREE); if (!next) return null; const lab = MATIERES[next[2]].salle === 'sciences'; if (lab && el > 3) return 'poste:cantine' + (2 + el); return (lab ? 'poste:labo' : 'poste:eleve') + el;
  }
  /** Prochain cours : « Maths à 8 h 30, en salle de cours ». */
  get next() { const d = this.g.clock.day, h = this.g.clock.hour; for (let k = 0; k < 7; k++) for (const [j, t, m] of HORAIRES) if (j === (d - 1 + k) % 7 && (k || h < t + 0.7) && this.data.fait !== d + k + '-' + t) return { jour: k, nom: JOURS[j], heure: heure(t), matiere: MATIERES[m].nom, salle: MATIERES[m].salle }; return null; }
  get moyenne() { const n = this.data.notes; return n.length ? Math.round((n.reduce((a, k) => a + k.n, 0) / n.length) * 10) / 10 : null; }

  get bulletin() { return this.data.bulletins?.at(-1) ?? null; }
  /** Le vendredi à partir de 16 h (ou après), le bulletin de la semaine arrive. */
  private envoie() {
    const C = this.g.clock, semaine = Math.floor((C.day - 1) / 7), due = this.jour > 4 || (this.jour === 4 && C.hour >= 16) ? semaine : semaine - 1; if (due < 0 || (this.data.bulletins?.at(-1)?.semaine ?? -1) >= due || this.phase !== 'libre') return;
    const N = this.data.notes.filter((n) => Math.floor((n.jour - 1) / 7) === due); if (!N.length) return;
    const moy = (L: Note[]) => Math.round((L.reduce((a, k) => a + k.n, 0) / L.length) * 10) / 10;
    const juge = (x: number) => (x >= 16 ? 'Excellent trimestre en vue.' : x >= 14 ? 'Très bon travail, continue.' : x >= 12 ? 'Bon ensemble, encore un effort.' : x >= 10 ? 'Juste la moyenne : peut mieux faire.' : x >= 7 ? 'Résultats fragiles, il faut travailler.' : 'Semaine très insuffisante.');
    const lignes = (Object.keys(MATIERES) as Matiere[]).map((m) => ({ m, L: N.filter((n) => n.m === m) })).filter((k) => k.L.length).map(({ m, L }) => ({ m, moy: moy(L), notes: L.length, abs: L.filter((n) => n.abs).length, mot: L.every((n) => n.abs) ? 'Absent{e} à tous les cours.' : juge(moy(L)) }));
    const moyenne = moy(N), abs = N.filter((n) => n.abs).length;
    (this.data.bulletins ??= []).push({ semaine: due, jour: C.day, lignes, moyenne, mot: juge(moyenne) + (abs ? ` ${abs} absence${abs > 1 ? 's' : ''} non justifiée${abs > 1 ? 's' : ''}.` : ''), lu: false }); if (this.data.bulletins.length > 12) this.data.bulletins.shift();
    this.g.tel.recoit('École des Tilleuls', 'Ton bulletin de la semaine est arrivé. Il est dans ta boîte aux lettres, et dans l’Agenda du téléphone.', 'maison'); this.g.save();
  }
  /** Ouvre le dernier bulletin à l'écran. */
  lisBulletin() {
    const b = this.bulletin, G = this.g; if (!b || G.focus) return false; b.lu = true; const f = !G.look.avatar.startsWith('Female') ? '' : 'e', nb = (x: number) => String(x).replace('.', ',');
    const d = document.createElement('div'); d.className = 'bulletin'; d.innerHTML = `<div><h3>Bulletin · semaine ${b.semaine + 1}</h3><table><tr><th>Matière</th><th>Moyenne</th><th>Appréciation</th></tr>${b.lignes.map((l) => `<tr><td><i style="background:${MATIERES[l.m].couleur}"></i>${MATIERES[l.m].nom}</td><td><b>${nb(l.moy)}</b>/20</td><td>${l.mot.replace('{e}', f)}</td></tr>`).join('')}</table><p>Moyenne de la semaine : <b>${nb(b.moyenne)}/20</b></p><p>Moyenne générale : <b>${nb(this.moyenne ?? b.moyenne)}/20</b></p><p class="avis">${b.mot}</p><small>E ou clic pour fermer</small></div>`; G.hud.root.append(d);
    let t = performance.now(); G.focus = { controls: () => { const I = G.input; G.hud.setAim(false); G.hud.setKeys([['E', 'Fermer le bulletin']]); if (performance.now() - t > 400 && (I.hit('KeyE') || I.hit('Mouse0'))) { d.remove(); G.focus = null; G.save(); } } }; G.sound.pick(); return true;
  }

  private get places() { return this.g.town.places; }
  private board(c: Cours): Board { return this.places.boards[c.salle]; }
  private prof(c: Cours) { return this.g.npcs.get(MATIERES[c.matiere].prof)!; }
  private inRoom(c: Cours) { return this.g.room?.name === (c.salle === 'ecole' ? 'Salle de cours' : 'Salle de sciences'); }
  /** Phrase d'un prof pendant l'heure de cours (null = conversation normale). */
  reply(n: Npc) { const c = this.cours; if (!c || (PROFS.includes(n.p.id) && n !== this.prof(c)) || !n.place.startsWith('poste')) return null; if (n === this.prof(c)) return this.data.fait === c.cle ? 'C’est bon pour toi, tu peux y aller. À la prochaine !' : pick(['Installe-toi, on est en plein cours.', 'Prends une place, on t’attendait.']); return ELEVES.includes(n.p.id) && n.place.startsWith('poste:cantine') ? null : pick(['Chut, on va se faire repérer !', 'Tu as compris, toi ?', 'Je peux copier sur toi ? Je plaisante.']); }

  /** En vacances : les cours passés ne comptent pas comme des absences. */
  conge() { this.last = this.g.clock.minutes; }

  /** Appelé à chaque image. */
  update(dt: number) {
    const G = this.g, day = G.clock.day, h = G.clock.hour, now = G.clock.minutes; if (this.last < 0) this.last = now; this.envoie();
    // Cours manqués depuis la dernière fois (même en dormant)
    if (now - this.last > 0) { for (let d = Math.floor(this.last / 1440); d <= Math.floor(now / 1440); d++) for (const [j, t, m] of HORAIRES) { const end = d * 1440 + (t + DUREE) * 60; if (j === d % 7 && end > this.last && end <= now && this.phase === 'libre') this.missed(this.make(d + 1, t, m)); } this.last = now; }
    const c = this.phase === 'libre' ? this.at(day, h) : this.cours; if (c?.cle !== this.cours?.cle) { this.release(); this.cours = c; this.step = -1; this.t = 2; this.asked = 0; this.told = false; this.wait = 0; if (c) { this.board(c).reset(); } }
    for (const b of Object.values(this.places.boards)) if (b !== (c && this.board(c)) || !c) { b.update(dt); } this.poster(c);
    if (!c) return; const b = this.board(c), n = this.prof(c), near = G.player.pos.distanceTo(n.pos) < 14, live = this.phase !== 'libre';
    if (b.busy && near) { b.update(dt); if (b.tick - this.tickN > 5) { this.tickN = b.tick; G.sound.chalk(); } } else b.update(dt);
    const here = n.act === 'work' && n.place.startsWith('poste'); if (!here) { this.wait += dt; if (this.wait > 14 && !live && (G.player.state === 'sit' && this.seated(c))) { n.go(n.slot(), true); } if (!live) return; }
    if (!live && !this.g.partie.on && this.seated(c) && this.data.fait !== c.cle && h >= c.debut - 0.12) this.begin(c);
    if (this.phase === 'copie' || this.phase === 'rendu') { if (this.phase === 'copie') { this.left -= dt; G.hud.dial(`${Math.floor(Math.max(0, this.left) / 60)}:${String(Math.floor(Math.max(0, this.left) % 60)).padStart(2, '0')}`); if (this.left <= 0) { G.hud.toast('C’est l’heure ! La copie est ramassée.'); this.mark(); } } this.walk(c, n, dt); return; }
    this.lesson(c, n, dt);
  }
  private seated(c: Cours) { const p = this.g.player; return p.state === 'sit' && !!this.places.pupils[c.salle]?.some((s) => s.id === p.seatId); }

  /** Affiche du jour sur les tableaux quand il n'y a pas cours. */
  private poster(c: Cours | null) { const key = this.g.clock.day + (c ? c.salle : ''); if (key === this.shown) return; this.shown = key; const d = this.jour, l = HORAIRES.filter((k) => k[0] === d); for (const [id, b] of Object.entries(this.places.boards)) { if (c?.salle === id) continue; b.reset(); b.add(`# ${JOURS[d]}|` + (l.length ? l.map((k) => `${heure(k[1])} : ${MATIERES[k[2]].nom}${MATIERES[k[2]].salle === 'sciences' ? ' (salle de sciences)' : ''}`).join('|') : 'Pas de cours aujourd’hui|Bon repos !')); b.flush(); } }

  private missed(c: Cours) { if (!this.data.inscrit || this.data.fait === c.cle) return; this.data.notes.push({ l: c.lecon.id, m: c.matiere, n: 0, jour: Math.floor(+c.cle.split('-')[0]), r: 'Absence non justifiée.', abs: true }); this.data.fait = c.cle; this.g.hud.toast(`Tu as manqué le cours de ${MATIERES[c.matiere].nom.toLowerCase()}.`); }

  // ---------- Le cours ----------
  private begin(c: Cours) {
    const G = this.g, p = G.player, s = this.places.pupils[c.salle].find((k) => k.id === p.seatId)!; this.phase = 'cours'; this.late = G.clock.hour > c.debut + 0.25; this.data.inscrit = true; this.bonus = 0; this.seat = { p: s.p.clone(), f: s.f }; if (this.step > 2 || this.step < 0) { this.step = -1; this.board(c).reset(); } this.t = 1.6; this.told = false; this.asked = 0;
    G.focus = this; this.hands = null; p.gestures = () => { p.char.reach.r = this.hands?.r ?? null; p.char.reach.l = this.hands?.l ?? null; }; p.view = (dt, cam) => this.look(dt, cam); this.blend = 0; const b = this.board(c).s.world(1024, 291), e = this.eye(); p.camYaw = Math.atan2(e.x - b.x, e.z - b.z); p.camPitch = Math.atan2(e.y - b.y, Math.hypot(e.x - b.x, e.z - b.z)); this.fov = THREE.MathUtils.clamp((Math.atan2(2.75 / Math.min(1.78, G.view.camera.aspect), Math.hypot(e.x - b.x, e.z - b.z)) * 2 * 180) / Math.PI, 18, 60);
    const total = c.lecon.etapes.reduce((a, k) => a + this.length(k[0]), 0) + 25; G.clock.speed = THREE.MathUtils.clamp(((Math.max(c.debut + 0.75, G.clock.hour + 0.2) - G.clock.hour) * 60) / total, 0.03, 0.35); this.slowed = true;
    if (this.late) this.speak(this.prof(c), pick(['Tu es en retard ! Assieds-toi vite, on reprend.', 'Ah, te voilà. On t’attendait.'])); else if (this.data.notes.length && this.data.notes[this.data.notes.length - 1].abs) this.speak(this.prof(c), 'Tu étais absent la dernière fois. Un contrôle réussi effacera ça.'); if (this.told || this.late) this.t = 4;
  }
  private length(s: string) { return 1.8 + s.length * 0.082; }
  private speak(n: Npc, s: string) { this.g.hud.sub(n.p.name, s); this.g.voix.avec(n.p.id); if (!this.g.voix.parle({ id: n.p.id, pitch: n.p.pitch, femme: this.g.parole.qui(n).femme }, s, 0)) this.g.sound.voice(n.p.pitch, Math.min(12, Math.ceil(s.length / 9))); }

  private lesson(c: Cours, n: Npc, dt: number) {
    const b = this.board(c), E = c.lecon.etapes, live = this.phase === 'cours', near = live || this.inRoom(c);
    this.teach(c, n, dt); this.t -= dt; if (this.t > 0 || (b.busy && this.asked !== 1)) return;
    if (live && this.step === Math.min(8, E.length - 2) && this.asked === 0) { // question à la classe
      const [q, ok, ...ko] = c.lecon.oral; this.answer = mix([ok, ...ko]); this.asked = 1; b.ask(q, this.answer); this.speak(n, 'Une question pour vous. ' + q.replace(/[{}]/g, '')); this.t = 28; this.g.hud.toast('Vise ta réponse au tableau et clique.'); return;
    }
    if (this.asked === 1) { this.solve(c, null); return; }
    if (this.asked === 2) { this.asked = 3; b.turn(); }
    if (++this.step >= E.length) { if (live) this.exam(c, n); else { this.step = E.length; this.t = 1e9; } return; }
    const [dit, ecrit, art] = E[this.step]; b.add(ecrit, art); this.t = this.length(dit); if (live) this.speak(n, dit); else if (near) { n.say(dit); this.g.voix.annonce({ id: n.p.id, pitch: n.p.pitch, femme: this.g.parole.qui(n).femme }, dit); this.t = Math.max(this.t, 3); }
  }
  /** Réponse à la question du prof (null = personne ne répond : un élève s'en charge). */
  private solve(c: Cours, i: number | null) {
    const b = this.board(c), ok = c.lecon.oral[1], j = this.answer.indexOf(ok), n = this.prof(c); this.asked = 2; b.ring(j); this.t = 5.5;
    if (i === null) { const a = this.g.npcs.get(pick(['adam', 'chloe'])); this.speak(n, `Personne ? ${a?.p.name ?? 'Au fond'}… oui, c’est la réponse ${'ABC'[j]}.`); } else if (i === j) { this.bonus = 1; this.g.sound.tone(660, 0.12, 0.05, 'sine', 990); this.speak(n, pick(['Exactement ! Un point de participation pour toi.', 'Bravo, c’est ça. Un point en plus sur ta copie.'])); } else this.speak(n, `Pas tout à fait. La bonne réponse, c’est ${'ABC'[j]}. On continue, c’est en se trompant qu’on apprend.`);
  }
  /** Le prof écrit, se tourne vers la classe, montre le tableau. */
  private teach(c: Cours, n: Npc, dt: number) {
    if (n.act !== 'work') return; const s = this.board(c).s, h = this.board(c).hand, ch = n.char; void dt;
    const wall = s.world(0, 291, 1).sub(s.world(0, 291, 0)), out = Math.atan2(wall.x, wall.z), spot = (x: number, o: number) => s.world(x, 291, o).setY(n.pos.y);
    if (h) { const w = s.world(h.x, h.y, 0.03), q = s.world(h.x - 150, h.y, 0.55); n.cue = { p: q.setY(n.pos.y), face: out + Math.PI, busy: true }; const d = Math.hypot(w.x - n.pos.x, w.z - n.pos.z); ch.reach.r = d < 0.85 ? w : null; return; }
    ch.reach.r = null; const a = spot(-130, 0.62), z = spot(s.W + 70, 0.62), side = n.pos.distanceTo(a) < n.pos.distanceTo(z) ? a : z; n.cue = { p: side, face: out + (side === a ? 0.25 : -0.25), busy: false }; n.gest = this.t > 0.6 && this.phase === 'cours' ? (Math.floor(this.step / 2) % 2 ? 'gestic_talk_neutral_01' : side === a ? 'gestic_presentation_left_01' : 'gestic_presentation_right_01') : null;
  }
  private walk(c: Cours, n: Npc, dt: number) { // pendant le contrôle, le prof passe dans les rangs
    this.stroll -= dt; n.char.reach.r = null; n.gest = null; if (this.stroll > 0) return; this.stroll = 9 + Math.random() * 6; const r = this.places.rounds[c.salle]; if (r) { const p = pick(r); n.cue = { p: p.clone().setY(n.pos.y), face: n.facing, busy: false }; }
  }

  // ---------- Le contrôle ----------
  private exam(c: Cours, n: Npc) {
    const p = this.g.player, D = this.places; this.phase = 'copie'; this.left = 600; this.warned = false; this.blend = 0; this.stroll = 4; this.g.clock.speed = 0.035; this.speak(n, 'Voici ta copie. Dix minutes, prends ton temps. Et chacun la sienne !');
    this.copie = { choix: [], juste: [], rep: c.lecon.test.map(() => null), note: null }; for (const [, ...a] of c.lecon.test) { const m = mix(a); this.copie.choix.push(m); this.copie.juste.push(m.indexOf(a[0])); }
    if (!this.paper) { this.paper = new Surface(0.42, 0.297, 2048, 0.95); this.g.view.scene.add(this.paper.mesh); this.g.light.bindInside(this.paper.mesh.material, true); this.paper.mesh.material.color.set('#b9b7b1'); }
    const f = new THREE.Vector3(Math.sin(this.seat.f), 0, Math.cos(this.seat.f)), up = new THREE.Vector3(0, 1, 0), r = f.clone().cross(up), m = this.paper.mesh; m.visible = true; m.position.copy(this.seat.p).addScaledVector(f, D.reachOf[c.salle]).setY(D.tableY(c.salle) + 0.004); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, f, up)); m.castShadow = false;
    if (!this.pen) { this.pen = new THREE.Group(); const A = this.g.assets, add = (r1: number, r2: number, l: number, y: number, col: string) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, 14), A.plain(col, 0.35, 0, true)); k.position.y = y; k.castShadow = true; this.pen!.add(k); }; add(0.0042, 0.0008, 0.014, 0.007, '#d8dadd'); add(0.0046, 0.0044, 0.09, 0.059, '#2456b8'); add(0.0048, 0.0048, 0.034, 0.121, '#1b3f8c'); this.g.view.scene.add(this.pen); }
    this.pen.visible = true; this.cur = { x: 60, y: 200 }; p.char.armsOnly(true); this.paint(c); this.g.hud.toast('Vise une case et clique pour cocher.');
  }
  private paint(c: Cours) {
    const s = this.paper!, k = this.copie!, x = s.ctx, W = s.W, H = s.H, ink = '#1d2430', red = '#cf2b26', half = W / 2; s.zones = []; x.fillStyle = '#fdfcf7'; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(90,130,190,.16)'; x.lineWidth = 1; for (let y = 60; y < H; y += 30) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); } x.strokeStyle = 'rgba(200,70,70,.35)'; for (const m of [62, half + 62]) { x.beginPath(); x.moveTo(m, 0); x.lineTo(m, H); x.stroke(); }
    const g = x.createLinearGradient(half - 40, 0, half + 40, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.13)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(half - 40, 0, 80, H);
    write(x, `Contrôle de ${MATIERES[c.matiere].nom === 'SVT' || MATIERES[c.matiere].nom === 'SES' ? MATIERES[c.matiere].nom : MATIERES[c.matiere].nom.toLowerCase()}`, 80, 62, 46, HAND, ink); write(x, c.lecon.titre, 80, 104, 32, HAND, '#4b5666'); write(x, `${this.g.clock.dayName}, seconde B`, 80, 140, 26, HAND, '#7a8494');
    // Taille d'écriture : la plus grande qui tient sur les deux pages
    const max = half - 130, plan = (z: number) => { const q = 31 * z, r = 28 * z, lh = q * 1.17, rh = r * 1.36; let y = 184, col = 0; const at = c.lecon.test.map(([t], i) => { const L = wrapText(x, `${i + 1}. ${t}`, q, HAND, max), two = k.choix[i].every((u) => layout(x, u, r, HAND).width < max / 2 - r * 1.9), tall = L.length * lh + (two ? 2 : 4) * rh + 22 * z; if (y + tall > H - 96 && col === 0) { col = 1; y = 56; } const o = { L, two, x: col * half + 80, y }; y += tall; return o; }); return { at, end: y, col, q, r, lh, rh, ok: col === 0 || y < H - 96 }; };
    let P = plan(1); for (let z = 1.5; z > 1; z -= 0.04) { const t = plan(z); if (t.ok) { P = t; break; } } if (!P.ok) console.warn('copie trop longue', c.lecon.id); const { q, r, lh, rh } = P, sq = r * 0.9;
    P.at.forEach(({ L, two, x: x0, y }, i) => {
      L.forEach((l, j) => write(x, l, x0, y + q + j * lh, q, HAND, ink)); const top = y + L.length * lh + 8;
      k.choix[i].forEach((t, j) => {
        const cx = x0 + (two && j % 2 ? max / 2 : 0) + 8, cy = top + (two ? Math.floor(j / 2) : j) * rh, tw = layout(x, t, r, HAND).width; x.strokeStyle = '#59626f'; x.lineWidth = 2.4; x.strokeRect(cx, cy + 4, sq, sq); write(x, t, cx + r * 1.5, cy + r, r, HAND, ink);
        if (k.rep[i] === j) { x.strokeStyle = '#2456b8'; x.lineWidth = 4.5; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx + 3, cy + 6); x.lineTo(cx + sq + 2, cy + sq + 5); x.moveTo(cx + sq + 1, cy + 3); x.lineTo(cx + 1, cy + sq + 6); x.stroke(); }
        if (k.note === null) s.zones.push({ x: cx - 10, y: cy - 1, w: (two ? max / 2 : max) - 6, h: rh - 1, id: i + '-' + j }); else if (j === k.juste[i] && k.rep[i] !== j) { x.strokeStyle = red; x.lineWidth = 3.4; x.beginPath(); x.ellipse(cx + (r * 1.5 + tw) / 2, cy + r * 0.66, (r * 1.5 + tw) / 2 + 16, r * 0.76, -0.01, 0.4, 6.9); x.stroke(); }
      });
      if (k.note !== null) { const good = k.rep[i] === k.juste[i], mx = x0 - 52, my = y + 26; x.strokeStyle = red; x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; x.beginPath(); if (good) { x.moveTo(mx, my - 6); x.lineTo(mx + 10, my + 6); x.lineTo(mx + 32, my - 24); } else { x.moveTo(mx + 4, my - 20); x.lineTo(mx + 28, my + 4); x.moveTo(mx + 28, my - 20); x.lineTo(mx + 4, my + 4); } x.stroke(); }
    });
    if (k.note !== null) { const n = this.data.notes[this.data.notes.length - 1]; x.save(); x.translate(half - 250, 86); x.rotate(-0.06); write(x, `${k.note}/20`, -20, 24, 88, PEN, red); x.strokeStyle = red; x.lineWidth = 4; x.beginPath(); x.ellipse(70, -2, 128, 56, 0, 0.2, 6.7); x.stroke(); x.restore(); write(x, n.r + (this.bonus ? ' (+1 participation)' : ''), half + 84, H - 34, 52, PEN, red); }
    s.dirty();
  }
  private mark() {
    const c = this.cours!, k = this.copie!, G = this.g, n = this.prof(c); this.phase = 'rendu'; G.hud.dial(''); this.pen!.visible = false; this.paper!.leave(); G.hud.fade(true, `${n.p.name} corrige les copies…`); const good = k.rep.filter((r, i) => r === k.juste[i]).length; k.note = Math.min(20, Math.round((good / k.rep.length) * 20) + this.bonus);
    const abs = this.data.notes.map((o) => o.m === c.matiere && !!o.abs).lastIndexOf(true); if (abs >= 0) this.data.notes.splice(abs, 1); this.data.notes.push({ l: c.lecon.id, m: c.matiere, n: k.note, jour: G.clock.day, r: remarque(k.note, c.lecon.titre) }); if (this.data.notes.length > 60) this.data.notes.shift(); this.data.suite[c.matiere] = (this.data.suite[c.matiere] ?? 0) + 1; this.data.fait = c.cle;
    const peu = G.needs.get('plaisir') < 30 ? 0.5 : 1; G.needs.add('plaisir', k.note >= 14 ? 14 * peu : k.note >= 10 ? 5 * peu : -6); G.needs.add('social', 12 * peu); setTimeout(() => { if (this.phase !== 'rendu') return; this.paint(c); G.hud.fade(false); G.sound.pick(); this.speak(n, k.note! >= 14 ? 'Très beau travail. Regarde ta copie, puis tu peux y aller.' : k.note! >= 10 ? 'C’est correct. Relis tes erreurs avant de partir.' : 'On va retravailler ça ensemble. Regarde bien la correction.'); G.save(); }, 1500);
  }

  // ---------- Commandes et vue ----------
  controls() {
    const G = this.g, I = G.input, c = this.cours!, click = I.hit('Mouse0');
    if (this.phase === 'cours') {
      const z = this.asked === 1 ? this.board(c).s.aim(G.view.camera) : null; G.hud.setAim(!!z); if (z && click) this.solve(c, +z.id); else if (I.hit('Space') && !this.board(c).busy && this.asked !== 1) this.t = 0; if (I.hit('KeyE')) { this.speak(this.prof(c), 'Tu nous quittes déjà ? Ça comptera comme une absence.'); this.quit(); return; }
      this.fov = THREE.MathUtils.clamp(this.fov + I.wheel * 3, 16, 62); G.hud.setKeys([['Espace', 'Phrase suivante'], ['Molette', 'Zoom'], ['E', 'Partir']]);
    } else if (this.phase === 'copie') {
      const k = this.copie!, z = this.paper!.aim(G.view.camera); G.hud.setAim(!!z); if (z && click) { const [i, j] = z.id.split('-').map(Number); k.rep[i] = k.rep[i] === j ? null : j; G.sound.scratch(); this.paint(c); }
      if (I.hit('KeyE')) { const miss = k.rep.filter((r) => r === null).length; if (miss && !this.warned) { this.warned = true; G.hud.toast(`Il te reste ${miss} question${miss > 1 ? 's' : ''}. Appuie encore sur E pour rendre quand même.`); } else { this.mark(); return; } } G.hud.setKeys([['Clic', 'Cocher'], ['Molette', 'Zoom'], ['E', 'Rendre la copie']]);
    } else if (this.phase === 'rendu') { G.hud.setAim(false); G.hud.setKeys([['Molette', 'Zoom'], ['E', 'Ranger la copie']]); if (this.copie?.note !== null && I.hit('KeyE')) { const n = this.data.notes[this.data.notes.length - 1]; this.quit(); G.hud.toast(`${MATIERES[n.m].nom} : ${n.n}/20. Moyenne : ${String(this.moyenne).replace('.', ',')}.`); } }
  }
  /** Fin ou départ : on rend la main au joueur. */
  private quit() { const p = this.g.player; this.release(); if (p.state === 'sit') p.getUp(); }
  private release() {
    const G = this.g, p = G.player; if (this.cours) { const n = this.prof(this.cours); n.cue = n.gest = null; n.char.reach.r = null; } if (this.slowed) { G.clock.speed = Clock.NORMAL; this.slowed = false; } if (this.phase === 'libre') return;
    this.phase = 'libre'; G.focus = null; p.view = null; p.gestures = null; p.char.reach.l = p.char.reach.r = null; p.char.armsOnly(false); G.hud.dial(''); G.hud.sub(null); G.hud.fade(false); this.board(this.cours!).s.leave(); this.board(this.cours!).s.zones = []; if (this.paper) this.paper.mesh.visible = false; if (this.pen) this.pen.visible = false; this.step = 99; this.t = 1e9;
  }
  /** Hauteur de la copie posée devant toi (null : pas de copie). */ get feuille() { return this.phase === 'copie' && this.paper ? this.paper.world(0, 0).y : null; }
  private eye() { return this.seat.p.clone().add(new THREE.Vector3(Math.sin(this.seat.f) * 0.12, 0.74 * this.g.player.char.look.height, Math.cos(this.seat.f) * 0.12)); }
  private look(dt: number, cam: THREE.PerspectiveCamera) {
    const G = this.g, p = G.player, e = this.eye(), paper = this.phase === 'copie' || this.phase === 'rendu'; this.blend += ((paper ? 1 : 0) - this.blend) * (1 - Math.exp(-dt * 4)); cam.up.set(0, 1, 0);
    const slow = 1 - cam.fov / 75; if (!paper) { p.camYaw += G.input.mouseX * 0.0023 * G.input.sensitivity * slow; p.camPitch -= G.input.mouseY * 0.0023 * G.input.sensitivity * slow; } // plus on zoome, plus le regard est fin
    cam.position.copy(e); cam.rotation.set(-p.camPitch, p.camYaw, 0, 'YXZ'); let fov = this.fov;
    if (paper && this.paper) {
      const s = this.paper, f = new THREE.Vector3(Math.sin(this.seat.f), 0, Math.cos(this.seat.f)); this.cur.x = THREE.MathUtils.clamp(this.cur.x + G.input.mouseX * 1.15 * G.input.sensitivity, 0, s.W); this.cur.y = THREE.MathUtils.clamp(this.cur.y + G.input.mouseY * 1.15 * G.input.sensitivity, 0, s.H); this.sheet = THREE.MathUtils.clamp(this.sheet + G.input.wheel * 0.03, 0.2, 0.62);
      const at = s.world(this.cur.x, this.cur.y), mid = s.world(s.W * 0.5, s.H * 0.5), to = mid.clone().lerp(at, 0.75).addScaledVector(f, -this.sheet * 0.42); to.y += this.sheet; const q0 = cam.quaternion.clone(); cam.position.lerp(to, this.blend); const look = new THREE.PerspectiveCamera(); look.position.copy(cam.position); look.up.copy(f); look.lookAt(at); cam.quaternion.copy(q0).slerp(look.quaternion, Math.min(1, this.blend * 1.15)); fov = 48;
      if (this.phase === 'copie') { const grip = at.clone().addScaledVector(f, -0.075).add(new THREE.Vector3(0, 0.075, 0)).addScaledVector(f.clone().cross(new THREE.Vector3(0, 1, 0)), 0.045); this.pen!.position.copy(at).y += 0.003; this.pen!.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), grip.clone().sub(at).normalize()); this.hands = { r: at.clone().addScaledVector(f, -0.2).add(new THREE.Vector3(0, 0.02, 0)).addScaledVector(f.clone().cross(new THREE.Vector3(0, 1, 0)), 0.085), l: s.world(-90, s.H, 0.015).addScaledVector(f, -0.1) }; } else this.hands = null;
    }
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * (1 - Math.exp(-dt * 6)); cam.updateProjectionMatrix(); }
  }
  private sheet = 0.36; private hands: { r: THREE.Vector3; l: THREE.Vector3 } | null = null;
}
