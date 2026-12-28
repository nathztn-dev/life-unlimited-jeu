// Métier de boulanger : façonner les baguettes à la main, les inciser, surveiller la cuisson, remplir les paniers.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Npc } from '../entities/npc';
import type { Item } from '../world/things';
import { baguette, lame, mie, plaque, Repere } from '../world/workshop';
import { Surface } from '../ui/surface';
import { Poste } from './poste';

type Pain = { o: THREE.Group; pate: THREE.Mesh; mat: THREE.MeshStandardMaterial; len: number; cuts: THREE.Mesh[]; bake: number };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PRIX = 3, MAX = 16, S = THREE.MathUtils, BIEN = 0.56;

export class Baker {
  private poste: Poste; private R!: Repere; private boss: Npc | null = null; private works = false; private phase: '' | 'roule' | 'lame' = ''; private tray: THREE.Group | null = null; private pains: Pain[] = []; private dough: Pain | null = null; private z = 0; private p0: THREE.Vector3 | null = null; private blade: THREE.Group; private rest = 0;
  inOven: Item | null = null; private item: Item | null = null; private last = 0; private door: THREE.Group; private open = 0; private want = 0; private screen: Surface; private shown = ''; gain = 0; private made = 0; private good = 0;
  constructor(private g: Game) {
    const P = g.town.places, sp = P.spots; this.poste = new Poste(g); this.R = new Repere(sp.plan.clone(), sp['plan-vers'].clone().sub(sp.plan)); this.blade = lame(g.assets); this.blade.visible = false; g.view.scene.add(this.blade); this.door = P.oven!; this.screen = new Surface(0.24, 0.07, 480, 0.4); const m = this.screen.mesh; m.position.copy(sp['four-ecran']); m.rotation.y = Math.atan2(-this.R.f.x, -this.R.f.z); m.material.emissive.set('#ffffff'); m.material.emissiveMap = this.screen.tex; m.material.emissiveIntensity = 0.8; P.near('La Mie Dorée')!.add(m); this.display('240°');
    g.things.add({ id: 'plan-travail', pos: this.R.at(0, 0.05, -0.05), reach: 1.6, sight: false, label: () => this.benchLabel(), use: () => this.bench() });
    g.things.add({ id: 'four-pain', pos: sp.four, reach: 1.7, sight: false, label: () => this.ovenLabel(), use: () => this.oven() });
    g.things.add({ id: 'paniers-pain', pos: sp.pains, reach: 1.7, sight: false, label: () => (this.works && this.item && g.player.held === this.item && this.pains.some((p) => p.bake > 0) ? 'Ranger les baguettes' : null), use: () => this.shelve() });
  }
  private geo: THREE.BufferGeometry | null = null;
  private get stock() { return this.g.town.places.stock.filter((s) => s.shop === 'boulangerie' && s.art === 'Baguette'); }
  start(n: Npc) {
    this.works = true; this.boss = n; this.gain = this.made = this.good = 0; const full = this.stock.filter((s) => !s.gone), holes = this.stock.length - full.length; full.slice(full.length - Math.max(0, MAX - holes)).forEach((s) => s.show(false)); this.reset(); n.say('Parfait, il me manque des baguettes ! La pâte est prête sur le plan de travail, au fond.'); this.g.hud.toast('Va au plan de travail, à côté du four.');
  }
  private reset() { this.poste.close(); if (this.item) { if (this.g.player.held === this.item) this.g.player.drop(); this.g.things.remove(this.item); this.item = this.inOven = null; } this.tray?.removeFromParent(); this.dough?.o.removeFromParent(); this.dough = null; this.pains = []; this.phase = ''; this.blade.visible = false; this.want = 0; if (this.works) { this.tray = plaque(this.g.assets); this.tray.position.copy(this.R.at(0.42, 0.002, -0.02)); this.tray.rotation.y = this.R.yaw; this.g.view.scene.add(this.tray); } else this.tray = null; }
  stop() { const mot = !this.made ? '' : this.good / this.made > 0.85 ? `${this.made} baguettes, superbes !` : this.good / this.made > 0.55 ? `${this.made} baguettes, du bon travail.` : `${this.made} baguettes… ça viendra avec l’habitude.`; this.works = false; this.reset(); this.boss = null; return mot; }

  // ---------- Pâte ----------
  private make(len: number): Pain { const o = new THREE.Group(), mat = mie(this.g.town.places.baked!.crust), pate = new THREE.Mesh((this.geo ??= baguette()), mat); pate.rotation.z = Math.PI / 2; pate.castShadow = pate.receiveShadow = true; o.add(pate); this.g.light.bindInside(mat, true); const p = { o, pate, mat, len, cuts: [], bake: 0 }; this.shape(p); return p; }
  private radius(p: Pain) { return Math.min(0.062, Math.sqrt(0.00125 / (Math.PI * p.len))) * (1 + 0.22 * S.smoothstep(p.bake, 1, 11)); }
  private shape(p: Pain) { const r = this.radius(p); p.pate.scale.set(r, p.len, r); p.pate.position.y = r * 0.96; const open = 1 + 1.6 * S.smoothstep(p.bake, 1, 11), key = r.toFixed(3) + open.toFixed(1); for (const c of p.cuts) if (c.userData.key !== key) { c.userData.key = key; c.geometry.dispose(); c.geometry = this.gash(p, r, c.userData.x, c.userData.a, c.userData.n, open); } }
  /** Entaille : une bande qui épouse le dos rond de la baguette, plus large au milieu. */
  private gash(p: Pain, r: number, x: number, a: number, n: number, open: number) { const pos: number[] = [], idx: number[] = [], N = 14, M = 4, C = Math.cos(a), Z = Math.sin(a); for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const s = (i / N - 0.5) * n, w = (j / M - 0.5) * 0.008 * open * Math.sqrt(Math.max(0, 1 - (2 * i / N - 1) ** 2)), px = x + s * C - w * Z, pz = S.clamp(s * Z + w * C, -r * 0.93, r * 0.93), t = Math.min(1, Math.abs(2 * px / p.len)), R = r * (1 - t ** 3.4) ** 0.62; pos.push(px, r * 0.96 + Math.sqrt(Math.max(0, R * R - pz * pz)) + 0.0009, pz); if (i < N && j < M) { const k = i * (M + 1) + j; idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
  private benchLabel() { const h = this.g.player.held; if (!this.works || !this.g.player.free) return null; if (this.item) return h === this.item && !this.pains.length ? 'Reposer la plaque' : null; if (h) return null; return this.holes ? (this.pains.length ? 'Reprendre le façonnage' : 'Façonner des baguettes') : null; }
  private get holes() { return this.stock.filter((s) => s.gone).length; }
  quit() { this.poste.close(); this.phase = ''; this.blade.visible = false; }
  private bench() { if (this.item && this.g.player.held === this.item) { this.reset(); if (!this.holes) { this.boss?.say('Les paniers sont pleins, tu as fini. Bravo !'); return; } } const s = this.g.town.places.spots; this.poste.open(this, s['plan-debout'], this.R.at(0.08, 0, 0), [1.0, 0.45], 56); this.phase = this.pains.length >= 4 ? 'lame' : 'roule'; if (this.phase === 'roule') this.next(); this.g.hud.toast(this.phase === 'roule' ? 'Garde le clic et fais rouler la pâte d’avant en arrière. Elle doit aller d’un repère à l’autre.' : 'Garde le clic et passe la lame en travers : trois coups par baguette.'); }
  private next() { if (this.dough) return; this.dough = this.make(0.17); this.z = 0; this.g.view.scene.add(this.dough.o); this.g.sound.thud(1.2); this.put(); }
  private put() { const d = this.dough!; d.o.position.copy(this.R.at(-0.33, 0.002, -0.08 + this.z)); d.o.rotation.y = this.R.yaw; d.pate.rotation.x = -this.z / this.radius(d); }
  private slot(i: number) { return V(0, 0.004, (i - 1.5) * 0.095); }

  controls() {
    const g = this.g, I = g.input, at = this.poste.dot(this.R.o.y + 0.03), q = at && this.R.to(at), down = I.is('Mouse0'), hit = I.hit('Mouse0'); if (I.hit('KeyE')) { this.poste.close(); this.blade.visible = false; return; }
    if (this.phase === 'roule') {
      const d = this.dough; if (!d) { if ((this.rest -= 1) <= 0) { if (this.pains.length < 4) this.next(); else { this.phase = 'lame'; g.hud.toast('Garde le clic et passe la lame en travers : trois coups par baguette.'); } } return; }
      const onTray = !!q && q.x > 0.08; g.hud.setAim(!!q && (onTray || Math.abs(q.z + 0.08) < 0.16)); g.hud.setKeys([['Clic maintenu', 'Rouler la pâte'], ['Clic sur la plaque', 'Déposer'], ['E', 'Faire une pause']]);
      if (hit && onTray && !this.poste.hold) { if (d.len < 0.36) { g.hud.hint('Elle est encore trop courte.'); return; } d.o.removeFromParent(); this.tray!.add(d.o); d.o.position.copy(this.slot(this.pains.length)); d.o.rotation.y = 0; this.pains.push(d); this.dough = null; this.rest = 14; g.sound.thud(1); this.poste.hands = { r: null, l: null }; return; }
      if (down && !onTray) this.poste.hold = true; if (!down) this.poste.hold = false;
      if (this.poste.hold) { const was = this.z; this.z = S.clamp(this.z - I.mouseY * 0.0011, -0.085, 0.085); const m = Math.abs(this.z - was); d.len = Math.min(0.72, d.len + m * 0.21 * (1.25 - d.len)); if (m > 0.012 && Math.random() < 0.25) g.sound.brush(0.8); this.shape(d); } this.put();
      const w = Math.min(0.2, d.len * 0.33), y = this.radius(d) * 2 + 0.035; this.poste.hands = { r: this.R.at(-0.33 + w, y + 0.015, -0.1 + this.z), l: this.R.at(-0.33 - w, y + 0.015, -0.1 + this.z) };
    } else if (this.phase === 'lame') {
      const T = V(0.42, 0, -0.02), l = q ? q.clone().sub(T) : null, i = l ? this.pains.findIndex((_, k) => Math.abs(l.z + this.slot(k).z) < 0.05 && Math.abs(l.x) < this.pains[k].len / 2) : -1; g.hud.setAim(i >= 0); g.hud.setKeys([['Clic maintenu', 'Inciser en biais'], ['E', 'Faire une pause']]); this.blade.visible = true; if (at) { this.blade.position.copy(at).setY(this.R.o.y + (down ? 0.055 : 0.1)); this.blade.rotation.y = this.R.yaw + Math.PI - 0.5; this.poste.hands = { r: at.clone().addScaledVector(this.R.f, -0.13).addScaledVector(this.R.r, 0.05).setY(this.R.o.y + (down ? 0.1 : 0.14)), l: this.R.at(0.0, 0.05, -0.14) }; }
      if (hit && l) this.p0 = l; if (!down && this.p0 && l) { const a = this.p0, k = this.pains.findIndex((_, n) => Math.abs((a.z + l.z) / 2 + this.slot(n).z) < 0.055), p = this.pains[k], dx = l.x - a.x, dz = l.z - a.z; this.p0 = null; if (!p || Math.hypot(dx, dz) < 0.025) return; if (p.cuts.length >= 5) { g.hud.hint('Elle a assez d’entailles.'); return; } const c = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#c9b48c', roughness: 0.95, side: THREE.DoubleSide })), n = Math.min(0.1, Math.max(0.045, Math.hypot(dx, dz))); g.light.bindInside(c.material as THREE.MeshStandardMaterial, true); c.userData = { own: true, x: S.clamp((a.x + l.x) / 2, -p.len / 2 + 0.05, p.len / 2 - 0.05), a: S.clamp(Math.atan2(dz * Math.sign(dx || 1), Math.abs(dx)), -0.9, 0.9), n }; p.o.add(c); p.cuts.push(c); this.shape(p); g.sound.scratch(); if (this.pains.every((x) => x.cuts.length >= 3)) this.ready(); }
    }
  }
  /** Plaque prête : on la prend à pleines mains. */
  private ready() { const g = this.g, o = this.tray!, at = o.position.clone(), rot = o.rotation.y; this.poste.close(); this.blade.visible = false; this.phase = ''; o.removeFromParent(); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); this.item = g.things.item('plaque-pain', '', { label: 'la plaque', mass: 1.4 }, at.x, at.y + 0.01, at.z, rot, { obj: o }); g.prise(this.item); this.tray = null; g.hud.toast('Prends la plaque et enfourne-la.'); }

  // ---------- Four ----------
  private ovenLabel() { if (!this.works) return null; const h = this.g.player.held; if (this.inOven) return h ? null : `Sortir la plaque (${Math.floor(this.pains[0]?.bake ?? 0)} min)`; return h && h === this.item && this.pains.length ? (this.pains[0].bake > 1 ? 'Remettre au four' : 'Enfourner') : null; }
  private oven() {
    const g = this.g, i = this.item; if (!i) return; this.want = 1; this.rest = 0; g.sound.door(true); const s = g.town.places.spots.four, q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.R.yaw);
    if (!this.inOven) { g.player.drop(); this.inOven = i; i.place(s.clone().addScaledVector(this.R.f, 0.42).setY(s.y - 0.12), q); i.body.setEnabled(false); this.last = g.clock.minutes; setTimeout(() => { this.want = 0; g.sound.door(false); }, 900); g.hud.toast('Une dizaine de minutes. Fie-toi à la couleur, pas seulement à l’heure.'); }
    else { this.inOven = null; i.body.setEnabled(true); i.place(s.clone().addScaledVector(this.R.f, -0.25), q); g.player.take(i); setTimeout(() => { this.want = 0; g.sound.door(false); }, 900); }
  }
  private display(t: string) { if (t === this.shown) return; this.shown = t; const s = this.screen, x = s.ctx; x.fillStyle = '#0b0d0e'; x.fillRect(0, 0, s.W, s.H); x.fillStyle = '#ff9a3d'; x.font = '700 88px ui-monospace, Menlo, Consolas, monospace'; x.textAlign = 'center'; x.fillText(t, s.W / 2, 100); s.dirty(); }
  /** Note de cuisson. */
  private cooked(b: number) { return b < 12 ? 0 : b < 17 ? 0.6 : b <= 25 ? 1 : b <= 30 ? 0.65 : 0; }
  private shelve() {
    const g = this.g, i = this.item!; let ok = 0, sum = 0; const free = this.stock.filter((s) => s.gone), b = this.pains[0]?.bake ?? 0, c = this.cooked(b); for (const p of this.pains) { this.made++; const q = c * (0.45 + 0.3 * S.clamp(1 - Math.max(0, Math.abs(p.len - BIEN) - 0.035) / 0.14, 0, 1) + 0.25 * Math.min(1, p.cuts.length / 3)); if (c > 0 && free.length) { free.shift()!.show(true); ok++; } sum += q; p.o.removeFromParent(); } const n = this.pains.length; this.pains = []; this.good += sum; this.gain += sum * PRIX; const m = sum / Math.max(1, n); g.sound.pick(); void i;
    this.boss?.say(!ok ? (b < 12 ? 'Elles sont encore crues ! On ne peut pas vendre ça…' : 'Aïe, brûlées… Tant pis, on recommence.') : m > 0.9 ? 'Magnifiques ! Dorées juste comme il faut.' : m > 0.65 ? 'Très bien, ça se vendra sans problème.' : b < 17 ? 'Un peu pâles, laisse-les plus longtemps la prochaine fois.' : b > 25 ? 'Bien cuites… un peu trop. Surveille la couleur.' : 'Elles sont un peu biscornues, mais bonnes !');
    g.hud.toast(this.holes ? 'Repose la plaque sur le plan de travail pour la fournée suivante, ou rends le tablier.' : 'Les paniers sont pleins ! Tu peux rendre le tablier.');
  }
  update(dt: number) {
    if (this.works || this.open > 0) { this.open += (this.want - this.open) * (1 - Math.exp(-dt * 7)); this.door.rotation.x = this.open * 1.45; }
    if (this.inOven) { const now = this.g.clock.minutes, d = (now - this.last) * 2; /* le four va plus vite que l’horloge */ this.last = now; for (const p of this.pains) { p.bake += d; const b = p.bake; p.mat.userData.k.value = S.smoothstep(b, 3, 21); p.mat.color.set('#ffffff').lerp(new THREE.Color('#1d130c'), S.smoothstep(b, 24, 42) * 0.93); for (const c of p.cuts) { const m = c.material as THREE.MeshStandardMaterial; if (!c.userData.own) { c.userData.own = true; c.material = m.clone(); this.g.light.bindInside(c.material as THREE.MeshStandardMaterial, true); } (c.material as THREE.MeshStandardMaterial).color.set('#c9b48c').lerp(new THREE.Color('#c98c45'), S.smoothstep(b, 8, 24)).lerp(new THREE.Color('#20140c'), S.smoothstep(b, 25, 42)); } this.shape(p); } } this.display(this.inOven ? `240° ${String(Math.floor(this.pains[0]?.bake ?? 0)).padStart(2, '0')} min` : '240°');
  }
}
