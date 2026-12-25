// L'agenda posé sur le bureau : on le prend, on l'ouvre (F), on tourne les pages. Semaine, notes, argent.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Item } from '../world/things';
import { eur } from '../data/articles';
import { DUREE, heure, HORAIRES, JOURS, LECONS, MATIERES, type Matiere } from '../data/lessons';
import { HAND, layout, PEN, Surface, wrapText, write } from '../ui/surface';
import { METIERS, type Metier } from './jobs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), INK = '#26324a', GREY = '#6d6757', RED = '#c0392f', P = 1000, M = 78;
const ONGLETS = ['Semaine', 'Notes', 'Argent'] as const, TEINTES = ['#5b8a72', '#c9803c', '#5a75a8'];
const DETTES: Record<string, string> = { superette: 'à la supérette', boulangerie: 'à la boulangerie', mode: 'au magasin de vêtements', restaurant: 'au restaurant' };
const jour = (d: number) => JOURS[(d - 1) % 7];

export class Agenda {
  open = false; page = 0; private book = new THREE.Group(); private s: Surface; private item: Item | null = null; private eye = V(); private sitting = false; private flip = 0; private leaf: THREE.Mesh; private shown = '';
  constructor(private g: Game) {
    this.s = new Surface(0.46, 0.3, P * 2, 0.92); const A = g.assets, cover = A.plain('#3b2a22', 0.62, 0, true), paper = A.plain('#e9e2d0', 0.95, 0, true), add = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); this.book.add(b); };
    add(cover, 0.488, 0.322, 0.005, 0, 0, -0.0095); add(paper, 0.456, 0.297, 0.007, 0, 0, -0.0036); for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0013, 8, 22), A.plain('#c4c6c4', 0.25, 1, true)); r.rotation.y = 0.0; r.rotation.x = Math.PI / 2; r.position.set(0, 0.118 - i * 0.047, 0.001); this.book.add(r); }
    ONGLETS.forEach((_, i) => add(A.plain(TEINTES[i], 0.8, 0, true), 0.02, 0.0492, 0.0015, 0.236, 0.0909 - i * 0.0552, -0.001)); this.leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.228, 0.297).translate(0.114, 0, 0), new THREE.MeshStandardMaterial({ color: '#efe8d6', roughness: 0.95, side: THREE.DoubleSide })); this.leaf.visible = false; this.leaf.position.z = 0.0022; this.book.add(this.s.mesh, this.leaf); this.book.visible = false; g.view.scene.add(this.book);
    for (const m of [this.s.mesh.material, this.leaf.material as THREE.MeshStandardMaterial]) g.light.bindInside(m, true); this.s.mesh.material.emissive.set('#ffffff'); this.s.mesh.material.emissiveMap = this.s.tex; this.s.mesh.material.emissiveIntensity = 0.16; (this.leaf.material as THREE.MeshStandardMaterial).emissive.set('#2a2824');
  }
  /** F avec l'agenda en main. */
  use(i: Item) { if (i.id !== 'classeur') return false; this.show(i); return true; }

  private show(i: Item) {
    const g = this.g, p = g.player; if (this.open || g.focus || (p.state !== 'free' && p.state !== 'sit')) return; this.open = true; this.item = i; this.sitting = p.state === 'sit'; if (!this.sitting) p.freeze(true); i.obj.visible = false; g.focus = this; p.char.armsOnly(true); this.shown = ''; this.draw(); this.book.visible = true; g.sound.pick();
    const f = V(Math.sin(p.facing), 0, Math.cos(p.facing)), r = f.clone().cross(V(0, 1, 0)), H = p.char.look.height; this.eye.copy(p.pos).addScaledVector(f, this.sitting ? 0.12 : 0.1); this.eye.y += (this.sitting ? 1.2 : 1.58) * H; const c = this.eye.clone().addScaledVector(f, 0.33).add(V(0, -0.24, 0)), n = this.eye.clone().sub(c).normalize(), u = n.clone().cross(r).normalize(); this.book.position.copy(c); this.book.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, n));
    const y0 = Math.atan2(-f.x, -f.z), p0 = Math.atan2(0.24, 0.33); p.camYaw = y0; p.camPitch = p0; p.gestures = () => { p.char.reach.r = c.clone().addScaledVector(r, 0.225).addScaledVector(u, -0.15).addScaledVector(n, -0.045); p.char.reach.l = c.clone().addScaledVector(r, -0.225).addScaledVector(u, -0.15).addScaledVector(n, -0.045); };
    p.view = (dt, cam) => { const d = p.camYaw - y0; p.camYaw = y0 + THREE.MathUtils.clamp(Math.atan2(Math.sin(d), Math.cos(d)), -0.75, 0.75); p.camPitch = THREE.MathUtils.clamp(p.camPitch, p0 - 0.6, p0 + 0.42); cam.position.copy(this.eye); cam.rotation.set(-p.camPitch, p.camYaw, 0, 'YXZ'); if (Math.abs(cam.fov - 56) > 0.05) { cam.fov += (56 - cam.fov) * (1 - Math.exp(-dt * 8)); cam.updateProjectionMatrix(); } };
  }
  close() { if (!this.open) return; const g = this.g, p = g.player; this.open = false; g.focus = null; p.view = null; p.gestures = null; p.char.reach.r = p.char.reach.l = null; p.char.armsOnly(false); if (!this.sitting) p.freeze(false); this.s.leave(); this.book.visible = this.leaf.visible = false; this.flip = 0; if (this.item) this.item.obj.visible = !this.item.eaten; this.item = null; g.sound.click(); }
  private turn(to: number) { if (to === this.page || to < 0 || to >= ONGLETS.length || this.flip) return; this.flip = to > this.page ? 1 : -1; this.leaf.rotation.y = to > this.page ? 0 : -Math.PI; this.page = to; this.leaf.visible = true; this.g.sound.brush(1.3); }

  controls() {
    const g = this.g, I = g.input, z = this.s.aim(g.view.camera); g.hud.setAim(!!z); g.hud.setKeys([['Clic', z ? (z.label ?? 'Ouvrir la page') : 'Viser un onglet'], ['F', 'Fermer l’agenda']]); if (I.hit('KeyF') || I.hit('KeyE') || I.hit('Mouse2')) { this.close(); return; }
    if (I.hit('Mouse0') && z) this.turn(z.id === '+' ? this.page + 1 : z.id === '-' ? this.page - 1 : +z.id);
  }
  update(dt: number) {
    if (!this.open) return; if (this.g.player.held !== this.item) { this.close(); return; }
    if (this.flip) { const l = this.leaf.rotation, e = this.flip > 0 ? -Math.PI : 0, was = l.y; l.y += Math.sign(e - l.y) * dt * (3 + 5 * Math.sin(Math.min(Math.PI, Math.abs(l.y)))); if ((was + Math.PI / 2) * (l.y + Math.PI / 2) <= 0) { this.shown = ''; } if (this.flip > 0 ? l.y <= e : l.y >= e) { this.flip = 0; this.leaf.visible = false; this.shown = ''; } if (Math.abs(l.y + Math.PI / 2) > 1.2 && this.flip) return; }
    this.draw();
  }

  // ---------- Les pages ----------
  private draw() {
    const g = this.g, key = [this.page, g.clock.day, Math.floor(g.clock.hour * 4), g.money, g.school.data.notes.length, g.jobs.data.paies.length, g.jobs.on, Object.keys(g.shops.data.ardoise).length].join(); if (key === this.shown) return; this.shown = key; const s = this.s, x = s.ctx, W = s.W, H = s.H;
    x.fillStyle = '#fbf7ea'; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(110,140,180,.2)'; x.lineWidth = 2; for (let y = 200; y < H - 40; y += 58) { x.beginPath(); x.moveTo(34, y); x.lineTo(P - 40, y); x.moveTo(P + 40, y); x.lineTo(W - 34, y); x.stroke(); } const k = x.createLinearGradient(P - 90, 0, P + 90, 0); k.addColorStop(0, 'rgba(70,55,35,0)'); k.addColorStop(0.5, 'rgba(70,55,35,.34)'); k.addColorStop(1, 'rgba(70,55,35,0)'); x.fillStyle = k; x.fillRect(P - 90, 0, 180, H); s.zones = [];
    [() => this.semaine(), () => this.notes(), () => this.argent()][this.page]();
    ONGLETS.forEach((t, i) => { const y = 150 + i * 240; x.save(); x.fillStyle = i === this.page ? TEINTES[i] : '#ded6c2'; x.fillRect(W - 58, y, 58, 214); x.translate(W - 17, y + 107); x.rotate(-Math.PI / 2); const w = layout(x, t, 42, HAND).width; write(x, t, -w / 2, 0, 42, HAND, i === this.page ? '#fff' : '#5d5646'); x.restore(); s.zones.push({ x: W - 74, y, w: 74, h: 214, id: String(i), label: t }); });
    if (this.page < 2) { write(x, '›', W - 130, H - 34, 90, HAND, GREY); s.zones.push({ x: W - 210, y: H - 120, w: 150, h: 120, id: '+', label: 'Page suivante' }); } if (this.page) { write(x, '‹', 60, H - 34, 90, HAND, GREY); s.zones.push({ x: 0, y: H - 120, w: 160, h: 120, id: '-', label: 'Page précédente' }); } s.dirty();
  }
  private title(t: string, x0: number, sub = '') { const c = this.s.ctx, w = write(c, t, x0, 124, 96, PEN, INK); c.strokeStyle = TEINTES[this.page]; c.lineWidth = 6; c.beginPath(); c.moveTo(x0, 146); c.quadraticCurveTo(x0 + w / 2, 156, x0 + w, 143); c.stroke(); if (sub) write(c, sub, x0 + w + 28, 120, 40, HAND, GREY); }
  private right(t: string, xr: number, y: number, z: number, f: string, c: string) { const x = this.s.ctx; write(x, t, xr - layout(x, t, z, f).width, y, z, f, c); }
  /** Texte raccourci pour tenir sur la ligne. */
  private fit(t: string, z: number, f: string, max: number) { const x = this.s.ctx; if (layout(x, t, z, f).width <= max) return t; let k = t; while (k.length > 3 && layout(x, k + '…', z, f).width > max) k = k.slice(0, -1); return k.trimEnd() + '…'; }

  private semaine() {
    const g = this.g, x = this.s.ctx, H = this.s.H, d = g.clock.day, today = (d - 1) % 7, h = g.clock.hour, L = [...new Set(HORAIRES.map((k) => k[0]))].sort(), t0 = 8, t1 = Math.max(...HORAIRES.map((k) => k[1])) + DUREE + 0.2, X0 = 118, top = 236, bot = H - 110, cw = (P - 62 - X0) / 5, Y = (t: number) => top + ((t - t0) / (t1 - t0)) * (bot - top); this.title('Ma semaine', M);
    for (let t = Math.ceil(t0); t < t1; t += 1) { write(x, `${t} h`, 40, Y(t) + 12, 34, HAND, GREY); x.fillStyle = 'rgba(120,110,90,.22)'; x.fillRect(X0, Y(t), cw * 5, 2); }
    for (let i = 0; i < 5; i++) { const a = X0 + i * cw; if (i === today) { x.fillStyle = 'rgba(242,200,90,.28)'; x.fillRect(a + 2, 180, cw - 4, bot - 172); } const n = this.fit(JOURS[i], 40, HAND, cw - 8), w = layout(x, n, 40, HAND).width; write(x, n, a + (cw - w) / 2, 218, 40, HAND, i === today ? RED : INK); }
    for (const [j, t, m] of HORAIRES) { if (j > 4) continue; const a = X0 + j * cw + 5, y = Y(t), hh = Y(t + DUREE) - y, M0 = MATIERES[m]; x.fillStyle = M0.couleur; x.globalAlpha = 0.24; x.fillRect(a, y, cw - 10, hh); x.globalAlpha = 1; x.fillRect(a, y, 7, hh); const l = wrapText(x, M0.nom, 38, HAND, cw - 34); l.slice(0, 2).forEach((q, i) => write(x, this.fit(q, 38, HAND, cw - 30), a + 18, y + 42 + i * 38, 38, HAND, INK)); write(x, heure(t), a + 18, y + hh - 14, 30, HAND, GREY); }
    void L; if (today < 5 && h > t0 && h < t1) { x.fillStyle = RED; x.fillRect(X0 + today * cw, Y(h) - 2, cw, 4); x.beginPath(); x.arc(X0 + today * cw, Y(h), 9, 0, 7); x.fill(); }
    this.title(jour(d), P + M, `jour ${d}`); let y = 232; const li = (t: string, c = INK, f = HAND, z = 46) => { for (const l of wrapText(x, t, z, f, P - M - 130)) { write(x, l, P + M, y, z, f, c); y += 58; } }, n = g.school.next;
    if (g.school.repos) li('Pas cours aujourd’hui.'); if (n) { li(`Prochain cours : ${n.matiere}, ${n.jour === 0 ? 'aujourd’hui' : n.jour === 1 ? 'demain' : n.nom.toLowerCase()} à ${n.heure}, ${n.salle === 'sciences' ? 'en salle de sciences' : 'en salle de cours'}.`); } y += 58; li('Petits boulots du jour', TEINTES[0], PEN, 66);
    const J: [Metier, string][] = [['boulanger', 'le tablier est derrière le comptoir'], ['caisse', 'le tablier est derrière la caisse'], ['livreur', 'sur la place, de 8 h à 18 h 30']]; for (const [m, where] of J) { const done = g.jobs.fait(m); x.strokeStyle = INK; x.lineWidth = 3; x.strokeRect(P + M, y - 34, 34, 34); if (done) write(x, '✓', P + M + 2, y - 2, 50, HAND, RED); write(x, METIERS[m].nom, P + M + 54, y, 46, HAND, INK); y += 50; write(x, done ? 'fait' : where, P + M + 54, y, 36, HAND, GREY); y += 66; }
    const due = Object.keys(g.shops.data.ardoise); if (due.length) li('Ne pas oublier : payer ce que je dois !', RED, PEN, 60);
  }
  private notes() {
    const g = this.g, x = this.s.ctx, N = g.school.data.notes; this.title('Mes notes', M); this.title('Bilan', P + M); if (!N.length) { write(x, 'Pas encore de note.', M, 252, 50, HAND, GREY); write(x, 'Va en cours : le contrôle est à la fin.', M, 312, 42, HAND, GREY); }
    let y = 246; for (const k of [...N].reverse().slice(0, 8)) { const c = MATIERES[k.m]; x.fillStyle = c.couleur; x.fillRect(M - 26, y - 36, 9, 88); write(x, this.fit(`${c.nom} : ${LECONS.find((q) => q.id === k.l)?.titre ?? ''}`, 42, HAND, P - M - 270), M, y, 42, HAND, INK); write(x, this.fit(`${jour(k.jour)}, jour ${k.jour}. ${k.r}`, 36, HAND, P - M - 270), M, y + 43, 36, HAND, GREY); this.right(k.abs ? 'abs.' : `${String(k.n).replace('.', ',')}/20`, P - 74, y + 22, 68, PEN, k.n < 10 ? RED : INK); y += 116; }
    const moy = g.school.moyenne; y = 252; write(x, 'Moyenne générale', P + M, y, 48, HAND, INK); this.right(moy === null ? '–' : String(moy).replace('.', ','), 2 * P - 130, y + 14, 110, PEN, moy !== null && moy < 10 ? RED : TEINTES[0]); y += 110;
    for (const m of Object.keys(MATIERES) as Matiere[]) { const l = N.filter((k) => k.m === m), a = l.length ? l.reduce((s, k) => s + k.n, 0) / l.length : null; write(x, MATIERES[m].nom, P + M, y, 42, HAND, INK); x.fillStyle = 'rgba(120,110,90,.18)'; x.fillRect(P + M, y + 16, 680, 16); if (a !== null) { x.fillStyle = MATIERES[m].couleur; x.fillRect(P + M, y + 16, 34 * a, 16); } this.right(a === null ? '–' : String(Math.round(a * 10) / 10).replace('.', ','), 2 * P - 130, y + 28, 50, HAND, a !== null && a < 10 ? RED : INK); y += 96; }
    const last = N[N.length - 1]; if (last && y < this.s.H - 190) { y += 30; for (const l of wrapText(x, `« ${last.r} »`, 54, PEN, P - M - 150).slice(0, 2)) { write(x, l, P + M, y, 54, PEN, RED); y += 58; } }
  }
  private argent() {
    const g = this.g, x = this.s.ctx, L = g.jobs.data.paies; this.title('Mes paies', M); this.title('Mon argent', P + M); if (!L.length) { write(x, 'Rien pour l’instant.', M, 252, 50, HAND, GREY); write(x, 'Mets un tablier ou prends une tournée !', M, 312, 42, HAND, GREY); }
    let y = 246; for (const k of [...L].reverse().slice(0, 8)) { write(x, `${METIERS[k.m].nom}`, M, y, 44, HAND, INK); write(x, this.fit(`${jour(k.jour)}, jour ${k.jour}. ${k.mot}`, 36, HAND, P - M - 290), M, y + 43, 36, HAND, GREY); this.right('+ ' + eur(k.e), P - 74, y + 16, 58, PEN, TEINTES[0]); y += 116; }
    y = 262; write(x, 'Dans ma poche', P + M, y, 48, HAND, INK); this.right(eur(Math.round(g.money * 100) / 100), 2 * P - 130, y + 10, 92, PEN, INK); y += 104; write(x, 'Gagné en travaillant', P + M, y, 44, HAND, INK); this.right(eur(Math.round(L.reduce((a, k) => a + k.e, 0) * 100) / 100), 2 * P - 130, y + 4, 60, PEN, TEINTES[0]); y += 130;
    write(x, 'Ce que je dois', P + M, y, 66, PEN, TEINTES[2]); y += 76; const D = Object.entries(g.shops.data.ardoise); if (!D.length) write(x, 'Rien, tout est payé.', P + M, y, 44, HAND, GREY); for (const [s, v] of D) { write(x, DETTES[s] ?? s, P + M, y, 44, HAND, INK); this.right(eur(Math.round(v * 100) / 100), 2 * P - 130, y + 4, 60, PEN, RED); y += 72; }
  }
}
