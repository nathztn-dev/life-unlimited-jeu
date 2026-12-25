// Métier de caissier : passer les articles au-dessus du scanner, encaisser, rendre la monnaie pièce par pièce.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Npc } from '../entities/npc';
import { ARTICLES, eur } from '../data/articles';
import { article, sac } from '../world/wares';
import { monnaie, Repere, terminal, tiroir } from '../world/workshop';
import { Surface } from '../ui/surface';
import { Errand, type Etape } from './errand';
import { Poste } from './poste';

type Achat = { o: THREE.Object3D; prix: number; r: number; h: number; home: THREE.Vector3; ok: boolean; to: THREE.Vector3 | null };
type Client = { n: Npc; k: number; sent: number; there: boolean; near?: boolean };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)], cent = (n: number) => Math.round(n * 100) / 100;
const TOTAL = 5, PAR = 5, SCAN = V(0.15, 0, -0.05);

export class Cashier {
  private poste: Poste; private R: Repere; private works = false; private boss: Npc | null = null; private run: Errand | null = null; private queue: Client[] = []; private phase: '' | 'pose' | 'scan' | 'paie' | 'monnaie' | 'carte' | 'fin' = ''; private goods: Achat[] = []; private grab: Achat | null = null; private was = 0; private t = 0; private total = 0; private given = 0; private bill: THREE.Object3D | null = null; private pile: { v: number; o: THREE.Object3D }[] = []; private served = 0; private errors = 0; private lost = 0; private bags: { n: Npc; o: THREE.Object3D; t: number }[] = [];
  private drawer: ReturnType<typeof tiroir>; private slide = 0; private open = false; private pad: THREE.Group; private screen: Surface; private shown = ''; private call = 0;
  constructor(private g: Game) {
    const P = g.town.places, S = P.spots, near = P.near('Supérette du Marché')!; this.poste = new Poste(g); this.R = new Repere(S.caisse.clone(), S['caisse-vers'].clone().sub(S.caisse)); this.drawer = tiroir(g.assets); this.drawer.o.rotation.y = this.R.yaw; this.drawer.o.visible = false; this.pad = terminal(g.assets); this.pad.position.copy(this.R.at(0.36, -0.004, 0.24)); this.pad.rotation.y = this.R.yaw; near.add(this.drawer.o, this.pad);
    this.screen = new Surface(0.26, 0.17, 520, 0.35); const m = this.screen.mesh; m.position.copy(this.R.at(0.86, 0.38, 0.12)); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(this.R.r, V(0, 0.94, 0).addScaledVector(this.R.f, 0.34).normalize(), this.R.r.clone().cross(V(0, 0.94, 0).addScaledVector(this.R.f, 0.34).normalize()))); m.rotateY(-0.35); m.material.emissive.set('#ffffff'); m.material.emissiveMap = this.screen.tex; m.material.emissiveIntensity = 0.7; near.add(m); const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.19, 0.018), g.assets.plain('#1c2023', 0.5, 0, true)); foot.position.z = -0.012; const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 14), g.assets.plain('#1c2023', 0.5, 0, true)); stem.position.set(0, -0.22, -0.04); m.add(foot, stem); this.show(['Supérette du Marché', 'Caisse fermée', '']);
    g.things.add({ id: 'poste-caisse', pos: this.R.at(0.1, 0.05, -0.2), reach: 1.35, sight: false, label: () => (this.works && g.player.free && !g.player.held && this.R.to(g.player.pos).z < -0.4 ? 'Tenir la caisse' : null), use: () => this.sit() });
  }
  get gain() { return this.served * PAR - this.errors - this.lost; }
  start(n: Npc) {
    this.works = true; this.boss = n; this.served = this.errors = this.lost = 0; this.call = 2; this.phase = ''; n.say('Ah, un coup de main ! Je te laisse la caisse, je m’occupe des rayons.'); this.aside(n); this.show(['Caisse ouverte', 'Bonjour !', '']); this.g.hud.toast('Passe derrière le comptoir et prends la caisse.');
  }
  /** Le vendeur laisse la caisse et va s'occuper des rayons. */
  private aside(n: Npc) { this.boss = n; this.run?.stop(); const w = [...this.g.town.places.posts.superette.way].reverse(), y = n.pos.y, steps: Etape[] = w.slice(1, 4).map((p) => ({ p: p.clone().setY(y) })), r = this.g.town.places.spots['rayon-attente']; steps.push({ p: r.clone().setY(y), look: r.clone().add(V(-1, 0, 0)), wait: 0.3 }); this.run = new Errand(n, steps); }
  stop() {
    const n = this.boss, mot = !this.served ? '' : this.errors + this.lost < 0.01 ? `${this.served} personne${this.served > 1 ? "s" : ""} servie${this.served > 1 ? "s" : ""}, aucune erreur de caisse !` : `${this.served} personne${this.served > 1 ? "s" : ""} servie${this.served > 1 ? "s" : ""}, ${eur(this.errors + this.lost)} d’erreurs.`; this.poste.close(); this.works = false; for (const c of this.queue) this.dismiss(c.n); this.queue = []; this.clear(); this.phase = ''; this.open = false; this.show(['Supérette du Marché', 'Caisse fermée', '']);
    if (n && n.act === 'work') { const w = this.g.town.places.posts.superette.way, y = n.pos.y; this.run?.stop(); this.run = new Errand(n, w.slice(-4).map((p, i, a) => ({ p: p.clone().setY(y), look: i === a.length - 1 ? this.R.o : undefined }))); } this.boss = null; return mot;
  }
  quit() { this.poste.close(); this.grab = null; }
  private sit() { const s = this.g.town.places.spots; this.poste.open(this, s['caisse-debout'], this.R.at(0.12, 0, -0.1), [1.6, 0.75], 62); }
  private show(l: [string, string, string]) { const k = l.join('|'); if (k === this.shown) return; this.shown = k; const s = this.screen, x = s.ctx, c = ['#8fc7b2', '#f4f7f5', '#f2c65a']; x.fillStyle = '#0e1a18'; x.fillRect(0, 0, s.W, s.H); l.forEach((t, i) => { x.fillStyle = c[i]; x.font = `${i ? 700 : 500} ${i ? 58 : 40}px system-ui, sans-serif`; x.fillText(t, 34, 78 + i * 98); }); s.dirty(); }

  // ---------- La file ----------
  /** Un habitant libre décide de passer faire ses courses. */
  private invite() {
    const g = this.g, J = g.jobs, D = this.R.o, far = (n: Npc) => n.pos.distanceTo(D), l = g.npcs.list.filter((n) => n.p.life && !J.guests.has(n.p.id) && !n.hidden && !n.life?.inside && ['stand', 'walk', 'sit', 'chat'].includes(n.act) && /^(balade|banc|jardin|parler)/.test(n.place) && !n.mem.stole.length && n.pause <= 0).sort((a, b) => far(a) - far(b)); const n = l[Math.floor(Math.random() * Math.min(3, l.length))]; if (!n) return false;
    const k = this.queue.length ? 1 : 0; J.guests.set(n.p.id, 'poste:client' + k); const eye = g.player.pos; if (far(n) > 26 && n.pos.distanceTo(eye) > 22) this.closer(n); n.go('poste:client' + k); this.queue.push({ n, k, sent: g.clock.minutes, there: false }); return true;
  }
  /** Encore loin et hors de vue : l'habitant arrive par le trottoir d'à côté, pour ne pas faire attendre. */
  private closer(n: Npc) { const w = this.g.town.places.posts.client0.way[0], s = Math.random() < 0.5 ? -1 : 1; n.go('balade', true); n.pos.set(w.x + s * (11 + Math.random() * 4), n.pos.y, w.z - 3.4); }
  private dismiss(n: Npc) { this.g.jobs.guests.delete(n.p.id); n.char.reach.r = null; n.cue = null; n.gest = null; if (n.place.startsWith('poste:client')) n.go(n.slot()); }

  // ---------- Un client ----------
  private lay(c: Client) {
    const g = this.g, all = g.town.places.stock.filter((s) => s.shop === 'superette' && ARTICLES[s.art]), n = 2 + Math.floor(Math.random() * 3) + (this.served > 1 ? 1 : 0); this.phase = 'pose'; this.t = 0.5; this.total = 0; this.goods = []; const seen = new Set<string>(); let x = -0.6, z = 0.1;
    for (let i = 0; i < n; i++) { let s = pick(all); for (let k = 0; k < 8 && seen.has(s.art); k++) s = pick(all); seen.add(s.art); const o = article(g.assets, g.town.places, s.art, s.f), b = new THREE.Box3().setFromObject(o), q = b.getSize(V()), w = new THREE.Group(); o.position.y -= b.min.y; w.add(o); w.visible = false; w.rotation.y = this.R.yaw + 0.3 - i * 0.2; const r = Math.max(q.x, q.z) / 2; if (x + r > 0.02) { x = -0.6; z -= 0.17; } x += r + 0.01; const at = this.R.at(x, 0, z); x += r + 0.02; w.position.copy(at); g.view.scene.add(w); o.traverse((k) => { const m = (k as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m) g.light.bindInside(m, true); }); this.goods.push({ o: w, prix: ARTICLES[s.art].prix, r: Math.max(0.055, r), h: q.y, home: at, ok: false, to: null }); }
    c.n.say(pick(['Bonjour ! Juste ça, s’il te plaît.', 'Salut ! Tiens, tu travailles ici ?', 'Bonjour ! J’ai fait vite, aujourd’hui.', 'Bonjour. Pas trop de monde ?'])); this.show(['Bonjour !', '0 €', '']);
  }
  private pay(c: Client) {
    this.total = cent(this.goods.reduce((a, k) => a + k.prix, 0)); const card = Math.random() < 0.3 && this.served > 0; this.phase = card ? 'carte' : 'paie'; this.t = 0; this.show([card ? 'Paiement par carte' : 'Total', eur(this.total), card ? 'Touche le terminal' : '']); if (card) { c.n.say(`${eur(this.total)} ? Par carte, s’il te plaît.`); return; }
    const up = [5, 10, 20, 50].filter((v) => v >= this.total); this.given = up.length ? (Math.random() < 0.3 && up[1] ? up[1] : up[0]) : Math.ceil(this.total / 50) * 50; c.n.say(`Voilà ${eur(this.given)}.`); const v = Math.min(50, this.given); this.bill = monnaie(this.g.assets, v); this.bill.position.copy(this.R.at(0.12, 0.006, 0.1)); this.bill.rotation.y = this.R.yaw + 0.3; this.bill.visible = false; this.g.view.scene.add(this.bill); this.t = 0.8;
  }
  private finish(c: Client, line: string) { this.phase = 'fin'; this.t = 1.3; this.served++; c.n.say(line); c.n.gestT = 1.4; c.n.feel(2); this.open = false; this.g.needs.add('social', 3); this.show(['Merci, à bientôt !', eur(this.total), '']); }
  private leave(c: Client) { const o = sac(this.g.assets); this.g.view.scene.add(o); this.bags.push({ n: c.n, o, t: 45 }); this.clear(); this.queue.shift(); this.dismiss(c.n); this.phase = ''; this.call = 3; const q = this.queue[0]; if (q) { q.k = 0; } if (this.served >= TOTAL) { this.boss?.say('C’est calme maintenant. Tu peux rendre le tablier, je reprends la caisse !'); this.g.hud.toast('Service terminé. Rends ton tablier pour être payé.'); this.poste.close(); this.show(['Merci !', 'Service terminé', '']); } }
  private clear() { for (const a of this.goods) a.o.removeFromParent(); for (const p of this.pile) p.o.removeFromParent(); this.bill?.removeFromParent(); this.bill = null; this.goods = []; this.pile = []; this.grab = null; }
  private get due() { return cent(this.given - this.total); } private get hand() { return cent(this.pile.reduce((a, p) => a + p.v, 0)); }

  controls() {
    const g = this.g, I = g.input, hit = I.hit('Mouse0'), down = I.is('Mouse0'), P = this.poste, c = this.queue[0], keys: [string, string][] = []; let aim = false; if (I.hit('KeyE')) { P.close(); if (this.grab) { this.grab.to = this.grab.ok ? this.grab.to : this.grab.home; this.grab = null; } return; } P.hands = { r: null, l: null };
    if (this.phase === 'scan') {
      if (this.grab) {
        const a = this.grab, p = P.dot(this.R.o.y + 0.05 + a.h * 0.4); if (p) { const q = this.R.to(p); q.x = THREE.MathUtils.clamp(q.x, -0.75, 0.8); q.z = THREE.MathUtils.clamp(q.z, -0.27, 0.3); const at = this.R.at(q.x, 0.05, q.z); a.o.position.copy(at); if (!a.ok) { if ((this.was - SCAN.x) * (q.x - SCAN.x) <= 0 || Math.abs(q.x - SCAN.x) < 0.045) { if (Math.abs(q.z - SCAN.z) < 0.14) { a.ok = true; this.total = cent(this.total + a.prix); g.sound.beep(); this.show(['Total', eur(this.total), '+ ' + eur(a.prix)]); } else if ((this.was - SCAN.x) * (q.x - SCAN.x) < 0) g.hud.hint('Passe l’article au-dessus de la vitre noire.'); } this.was = q.x; } P.hands.r = at.clone().add(V(0, a.h * 0.55, 0)).addScaledVector(this.R.f, -0.09); P.hands.l = null; }
        if (!down) { const n = this.goods.filter((k) => k.to && k.ok).length; a.to = a.ok ? this.R.at(0.5 + (n % 3) * 0.13, 0, 0.12 - Math.floor(n / 3) * 0.17) : a.home; this.grab = null; } aim = true; keys.push(['Relâche', this.grab?.ok ? 'Déposer' : 'Reposer']);
      } else { let b: Achat | null = null, s = 1; for (const a of this.goods) { if (a.ok) continue; const m = P.miss(a.o.position.clone().add(V(0, a.h / 2, 0))) / Math.max(a.r, a.h / 2); if (m < s) { s = m; b = a; } } aim = !!b; keys.push(['Clic maintenu', 'Passer l’article au scanner']); if (b && hit) { this.grab = b; b.to = null; this.was = this.R.to(b.o.position).x; g.sound.pick(); } }
    } else if (this.phase === 'paie' && this.bill?.visible) { aim = P.miss(this.bill.position) < 0.09; keys.push(['Clic', `Prendre les ${eur(this.given)}`]); if (aim && hit) { this.bill.removeFromParent(); this.bill = null; this.open = true; g.sound.bell(); g.sound.pick(); this.show([`Reçu ${eur(this.given)}`, eur(this.total), this.due ? `À rendre ${eur(this.due)}` : 'Compte juste']); if (this.due < 0.01) this.finish(c, 'Le compte est bon. Merci !'); else this.phase = 'monnaie'; } }
    else if (this.phase === 'monnaie') {
      keys.push(['Clic', 'Prendre dans le tiroir'], ['Clic droit', 'Reposer'], ['Clic sur ' + c.n.p.name, 'Rendre la monnaie']); let v = 0, s = 0.052; for (const [k, p] of this.drawer.cases) { const m = P.miss(this.drawer.o.localToWorld(p.clone())); if (m < s * (k >= 5 ? 1.5 : 1)) { s = m; v = k; } } const who = c.n.char.headPos(), palm = this.R.at(0.12, 0.16, 0.42), give = !v && (P.miss(palm) < 0.13 || P.miss(who) < 0.2 || P.miss(who.clone().add(V(0, -0.35, 0))) < 0.24); aim = !!v || give; g.hud.dial(eur(this.hand));
      if (v && hit && this.pile.length < 24) { const o = monnaie(g.assets, v), i = this.pile.filter((p) => (p.v >= 5) === v >= 5).length; o.rotation.y = this.R.yaw + (v >= 5 ? 0.2 : i); o.position.copy(v >= 5 ? this.R.at(0.02 + i * 0.012, 0.006 + i * 0.002, 0.06 - i * 0.012) : this.R.at(0.17 + (i % 5) * 0.032, 0.004 + Math.floor(i / 15) * 0.003, 0.12 - (Math.floor(i / 5) % 3) * 0.034)); g.view.scene.add(o); this.pile.push({ v, o }); if (v >= 5) g.sound.brush(1); else g.sound.tone(3300 + Math.random() * 900, 0.1, 0.03, 'triangle', 3000); }
      else if (I.hit('Mouse2')) { const p = this.pile.pop(); if (p) { p.o.removeFromParent(); g.sound.click(); } }
      else if (give && hit) { const d = cent(this.hand - this.due); if (!this.pile.length) return; if (d < -0.001) { this.errors++; c.n.say(`Euh… il manque ${eur(-d)}, non ?`); } else { for (const p of this.pile) p.o.removeFromParent(); this.pile = []; g.sound.coins(); g.hud.dial(''); if (d > 0.001) { this.lost = cent(this.lost + d); this.finish(c, d > 1 ? 'Oh… merci beaucoup !' : 'Merci !'); g.hud.toast(`Tu as rendu ${eur(d)} de trop.`); } else this.finish(c, pick(['Parfait, merci. Bonne journée !', 'Merci, le compte est bon !', 'Merci, à bientôt !'])); } }
    } else if (this.phase === 'carte') { aim = this.t <= 0 && P.miss(this.pad.position) < 0.09; keys.push(['Clic', 'Envoyer le montant au terminal']); if (aim && hit) { this.t = 2; g.sound.click(); this.show(['Carte', eur(this.total), 'En attente…']); } } else keys.push(['', this.served >= TOTAL ? 'Service terminé' : 'En attente d’un client']);
    if (!P.hands.r && down && aim) { const p = P.dot(this.R.o.y + 0.05); if (p && this.R.to(p).z < 0.35) P.hands.r = p.addScaledVector(this.R.f, -0.08).add(V(0, 0.06, 0)); }
    g.hud.setAim(aim); g.hud.setKeys([...keys, ['E', 'Quitter la caisse']]);
  }

  update(dt: number) {
    const g = this.g; if (this.run && !this.run.update(dt)) this.run = null;
    for (let i = this.bags.length - 1; i >= 0; i--) { const b = this.bags[i], h = b.n.char.joint('Bip01_L_Hand'); b.t -= dt; if (b.t < 0 || b.n.hidden || b.n.act === 'sit' || b.n.pos.distanceTo(g.player.pos) > 45) { b.o.removeFromParent(); this.bags.splice(i, 1); continue; } b.o.position.copy(h).add(V(0, -0.4, 0)); b.o.rotation.y = b.n.facing; }
    if (this.slide > 0.001 || this.open) { this.slide += ((this.open ? 1 : 0) - this.slide) * (1 - Math.exp(-dt * 8)); this.drawer.o.visible = this.slide > 0.02; this.drawer.o.position.copy(this.R.at(0.98, 0.004, -0.02 - this.slide * 0.3)); }
    for (const a of this.goods) if (a.to) { a.o.position.lerp(a.to, 1 - Math.exp(-dt * 12)); }
    if (!this.works) return; const c = this.queue[0], s = this.g.jobs.patron('caisse'); if (c) c.k = 0; if (s && s !== this.boss) this.aside(s); /* relève de midi */
    if (this.served < TOTAL && this.queue.length < 2 && this.served + this.queue.length < TOTAL && (this.call -= dt) <= 0) this.call = this.invite() ? 9 : 4;
    for (const q of [...this.queue]) { const n = q.n; if (!g.jobs.guests.has(n.p.id)) continue; if (n.act === 'work' && n.place.startsWith('poste:client')) { q.there = true; const p = g.town.places.posts['client' + q.k]; n.cue = { p: p.way[p.way.length - 1].clone().setY(n.pos.y), face: p.face, busy: true }; } else if (!q.there && !q.near && g.clock.minutes - q.sent > 15) { q.near = true; if (n.pos.distanceTo(this.R.o) > 17) { this.closer(n); n.go('poste:client' + q.k); } } else if (!q.there && g.clock.minutes - q.sent > 60) { this.dismiss(n); this.queue.splice(this.queue.indexOf(q), 1); } }
    if (!c?.there) return; const front = c.n.cue && Math.hypot(c.n.cue.p.x - c.n.pos.x, c.n.cue.p.z - c.n.pos.z) < 0.15 && c.k === 0; this.t -= dt;
    if (!this.phase) { if (front && this.poste.on) this.lay(c); else if (front && this.t < -9) { this.t = 0; c.n.say(pick(['Il y a quelqu’un à la caisse ?', 'Euh… bonjour ?'])); } return; }
    const n = c.n; if (this.phase === 'pose') { const i = this.goods.findIndex((a) => !a.o.visible); n.char.reach.r = i >= 0 ? this.goods[i].home.clone().add(V(0, 0.1, 0)) : null; if (this.t <= 0) { if (i < 0) { this.phase = 'scan'; n.char.reach.r = null; } else { this.goods[i].o.visible = true; g.sound.thud(0.7); this.t = 0.42; } } }
    else if (this.phase === 'scan') { if (this.goods.length && this.goods.every((a) => a.ok && a.to) && !this.grab) { this.total = 0; this.pay(c); } }
    else if (this.phase === 'paie') { if (this.bill && !this.bill.visible) { n.char.reach.r = this.bill.position.clone().add(V(0, 0.05, 0)); if (this.t <= 0) { this.bill.visible = true; n.char.reach.r = null; } } }
    else if (this.phase === 'monnaie') n.char.reach.r = this.R.at(0.12, 0.14, 0.4);
    else if (this.phase === 'carte') { if (this.t > 0) { n.char.reach.r = this.pad.position.clone().add(V(0, 0.09, 0)); if (this.t < 0.5) { this.t = 0; g.sound.beep(); n.char.reach.r = null; this.show(['Paiement accepté', eur(this.total), '']); this.finish(c, 'Merci, bonne journée !'); } } }
    else if (this.phase === 'fin') { n.char.reach.r = null; if (this.t <= 0) this.leave(c); }
  }
}
