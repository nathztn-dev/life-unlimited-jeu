// Les magasins : prendre un article en rayon, passer en caisse, payer, repartir avec son sac ; essayer et acheter des vêtements.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { Game } from '../game';
import type { Item } from '../world/things';
import type { Forme, Stock } from '../world/goods';
import type { Tenue } from '../entities/habits';
import { depart, enfile, garde, habit, visibles } from '../entities/habits';
import { ARTICLES, eur } from '../data/articles';
import { article, cintre, panier, sac } from '../world/wares';
import { Errand } from './errand';

export type Contenu = { art: string; f: Forme; du: boolean };
/** Ce qu'un objet vendu sait de lui-même. du = magasin où il faut encore le payer. */
export type Vente = { art: string; f?: Forme; du: string | null; stock?: Stock; sac?: Contenu[]; panier?: boolean; habit?: string; vus?: THREE.Object3D[]; /** Volé dans ce magasin. */ vol?: string };
type Shop = 'superette' | 'boulangerie' | 'mode' | 'restaurant';
export const NOMS: Record<Shop, string> = { superette: 'Supérette du Marché', boulangerie: 'La Mie Dorée', mode: 'Fil & Coton', restaurant: 'Le Tilleul' };
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)], cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export class Shops {
  data = { n: 0, achats: [] as { id: string; art: string; f?: Forme; sac?: Contenu[] }[], /** Ce qu'on doit à chaque magasin (parti sans payer). */ ardoise: {} as Record<string, number>, /** Vêtements achetés. */ habits: [] as string[], /** Vêtements pris sans payer : magasin, vêtement. */ voles: [] as [string, string][] };
  shop: Shop | null = null; private aim: Stock | null = null; private aimPos = new THREE.Vector3(0, -50, 0); private out = 0; private since = 0; private told = false; errands: Errand[] = []; private basket!: Item;
  private scan: { shop: Shop; list: number[]; sum: number; t: number; done: boolean; total: number } | null = null;
  /** Vêtements portés mais pas payés, et tenue d'avant. */ private worn: string[] = []; private before: { t: Tenue | null | undefined } | null = null; private racks = new Map<string, { o: THREE.Object3D; gone: boolean }>(); private hung = false; private mirror: Reflector | null = null; private flashT = 0;

  constructor(private g: Game) {
    const P = g.town.places, S = P.spots, T = g.things;
    T.add({ id: 'rayon', pos: this.aimPos, reach: 4.7, sight: false, label: () => this.shelfLabel(), use: () => this.shelf() });
    for (const s of ['superette', 'boulangerie', 'mode', 'restaurant'] as const) T.add({ id: 'caisse-' + s, pos: S[s].clone().setY(S[s].y + 0.1), reach: 2.1, sight: false, label: () => this.tillLabel(s), use: () => this.till(s) });
    this.basket = T.item('panier-superette', '', { label: 'le panier', mass: 0.5, hollow: true }, S.panier.x, 0.42, S.panier.z, 0, { obj: panier(g.assets) }); this.basket.vente = { art: 'panier', du: null, sac: [], panier: true, vus: [] };
    for (const h of P.hooks) T.add({ id: 'crochet-' + h.id, pos: h.pos.clone().setY(h.pos.y + (habit(h.id)!.slot === 'pieds' ? 0.07 : -0.32)), reach: 1.7, sight: false, label: () => this.hookLabel(h.id), use: () => this.hook(h.id) });
    T.add({ id: 'cabine', pos: S.cabine, reach: 1.45, sight: false, label: () => { const v = g.player.held?.vente; return v?.habit ? 'Essayer ' + habit(v.habit)!.nom.toLowerCase() : null; }, use: () => this.essayer() });
    T.add({ id: 'cabine-banc', pos: S['banc-cabine'], reach: 1.45, sight: false, label: () => (this.worn.length ? 'Remettre tes vêtements' : null), use: () => this.rhabille() });
  }

  /** Vendeur à son poste. */
  seller(s: Shop) { return this.g.npcs.list.find((n) => n.p.work === s && n.act === 'work' && n.place === 'travail') ?? null; }
  private back(s: Shop) { const n = this.g.npcs.list.filter((k) => k.p.work === s), h = this.g.clock.hour, l = n.flatMap((k) => k.p.day.filter((d) => d.place === 'travail').map((d) => ({ n: k.p.name, from: d.from }))).sort((a, b) => a.from - b.from), x = l.find((d) => d.from > h) ?? l[0], H = Math.floor(x.from), m = Math.round((x.from - H) * 60); return `${x.n} ${x.from > h ? 'revient' : 'ouvre demain'} vers ${H} h${m ? ' ' + String(m).padStart(2, '0') : ''}.`; }
  private price(art: string) { return habit(art)?.prix ?? ARTICLES[art]?.prix ?? 0; }
  private spot(k: string) { return this.g.town.places.spots[k]; }
  owns = (id: string) => this.data.habits.includes(id);

  // ---------- Objets ----------
  /** Crée un article dans le monde. */
  private spawn(v: Vente, at: THREE.Vector3, rot = 0, id = 'achat' + this.data.n++) {
    const g = this.g, a = ARTICLES[v.art], obj = v.sac ? sac(g.assets) : v.habit ? this.racks.get(v.habit)!.o.clone() : article(g.assets, g.town.places, v.art, v.f!); if (v.habit) { obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); obj.visible = true; }
    const kind = v.sac ? { label: 'le sac', mass: 0.8 } : v.habit ? { label: habit(v.habit)!.nom.toLowerCase(), mass: 0.4 } : { label: a.le, mass: a.mass, food: a.food, drink: a.drink }, i = g.things.item(id, '', kind, at.x, at.y, at.z, rot, { obj }); i.vente = v; obj.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && !g.assets.insideMats.has(m)) g.light.bindInside(m, true); }); g.prise(i); return i;
  }
  /** Cadeau d'un habitant : l'article arrive dans tes mains. */
  offre(art: string, y: number) {
    const p = this.g.player, f = new THREE.Vector3(Math.sin(p.facing), 0, Math.cos(p.facing)), a = ARTICLES[art]; if (!a) return; const forme = this.g.town.places.stock.find((k) => k.art === art)?.f; if (!forme) return;
    const i = this.spawn({ art, f: forme, du: null }, p.pos.clone().addScaledVector(f, 0.45).setY(Math.max(p.pos.y, y) + 1.1), p.facing); p.take(i);
  }
  private mine(f: (v: Vente) => boolean) { return this.g.things.items.filter((i) => i.vente && !i.eaten && f(i.vente)); }
  private kill(i: Item) { if (this.g.player.held === i) this.g.player.drop(); this.g.things.remove(i); }
  /** Range un article dans un panier ou un sac. */
  private put(into: Item, c: Contenu) {
    const v = into.vente!; v.sac!.push(c); if (!v.panier) return; const o = article(this.g.assets, this.g.town.places, c.art, c.f), n = v.vus!.length, b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()); o.position.set(((n % 4) - 1.5) * 0.095, 0.02 + Math.floor(n / 8) * 0.07 + (s.y > 0.2 ? 0 : 0), (Math.floor(n / 4) % 2 ? 0.065 : -0.065)); o.rotation.y = (n * 1.3) % 0.5; if (Math.max(s.x, s.z) > 0.2) o.scale.setScalar(0.85); into.obj.add(o); v.vus!.push(o);
  }
  private empty(i: Item) { const v = i.vente!; v.sac = []; v.vus?.forEach((o) => o.removeFromParent()); v.vus = []; }

  /** F avec un article ou un sac en main. true = c'est traité ici. */
  use(i: Item): boolean {
    const v = i.vente, g = this.g, p = g.player; if (!v) return false;
    if (v.sac) {
      const c = v.sac.pop(); if (!c) { if (v.panier) return true; this.kill(i); g.hud.toast('Le sac est vide, tu le plies.'); return true; } v.vus?.pop()?.removeFromParent(); p.drop(); if (!v.panier && !v.sac.length) this.kill(i); // le dernier article sort : plus de sac
      const f = new THREE.Vector3(Math.sin(p.facing), 0, Math.cos(p.facing)), n = this.spawn({ art: c.art, f: c.f, du: c.du ? this.shop : null }, p.pos.clone().addScaledVector(f, 0.45).add(new THREE.Vector3(0, 1.1, 0)), p.facing); p.take(n); return true;
    }
    const k = i.kind; if (!k.food) return true; if (v.du) { this.data.ardoise[v.du] = (this.data.ardoise[v.du] ?? 0) + this.price(v.art); this.eaten += this.price(v.art); this.seller(v.du as Shop)?.say('Bon appétit… mais ça, il faudra le payer !'); }
    this.kill(i); g.needs.add('faim', k.food); if (k.drink) g.needs.add('vessie', -14); g.sound.eat(); g.hud.toast(k.drink ? 'Ça désaltère.' : 'Miam !'); return true;
  }

  // ---------- Rayons ----------
  /** Article exactement visé. */
  private look() {
    this.aim = null; this.aimPos.set(0, -50, 0); const g = this.g, p = g.player, s = this.shop; if (s !== 'superette' && s !== 'boulangerie') return; const cam = g.view.camera.position, d = p.camDir(), far = s === 'boulangerie' && this.front ? 4.5 : 1.75, held = p.held?.vente; let best = 1e9;
    for (const k of g.town.places.stock) { if (k.shop !== s) continue; const hx = k.pos.x - p.pos.x, hz = k.pos.z - p.pos.z; if (hx * hx + hz * hz > far * far) continue; if (k.gone && !(held && held.stock === k)) continue; const x = k.pos.x - cam.x, y = k.pos.y - cam.y, z = k.pos.z - cam.z, t = x * d.x + y * d.y + z * d.z; if (t < 0.2 || (k.n && k.n.x * d.x + k.n.z * d.z > 0.1)) continue; const off = Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t), at = t + off * 5; if (off < 0.05 + t * 0.012 && at < best) { best = at; this.aim = k; }/* le premier sous le point, pas celui de derrière */ }
    if (this.aim) this.aimPos.copy(this.aim.pos);
  }
  /** Devant le comptoir de la boulangerie (côté client) ? */
  private get front() { const a = this.spot('boulangerie'), b = this.spot('derriere'), p = this.g.player.pos; return (p.z - a.z) * (b.z - a.z) < 0; }
  private shelfLabel() {
    const k = this.aim, g = this.g, h = g.player.held, v = h?.vente; if (!k) return null; const a = ARTICLES[k.art]; if (!a) return null;
    if (this.shop === 'boulangerie' && this.front) return h || !this.seller('boulangerie') || this.errands.length ? null : `Demander ${a.le}, ${eur(a.prix)}`;
    if (v?.panier) return v.sac!.length >= 16 ? 'Le panier est plein' : `Mettre au panier : ${a.le.replace(/^(le|la|les) |^l’/, '')}, ${eur(a.prix)}`; if (v && v.stock === k) return 'Reposer ' + a.le; if (h || !g.player.free) return null; return `Prendre ${a.le}, ${eur(a.prix)}`;
  }
  private shelf() {
    const k = this.aim, g = this.g, h = g.player.held, v = h?.vente; if (!k) return; if (this.shop === 'boulangerie' && this.front) { this.order(k); return; }
    if (v?.panier) { if (v.sac!.length >= 16) { g.hud.toast('Ton panier est plein.'); return; } k.show(false); this.put(h!, { art: k.art, f: k.f, du: true }); g.sound.pick(); return; }
    if (v && v.stock === k) { this.kill(h!); k.show(true); g.sound.pick(); return; } if (h) return;
    k.show(false); const i = this.spawn({ art: k.art, f: k.f, du: this.shop, stock: k }, k.pos.clone(), k.n ? Math.atan2(k.n.x, k.n.z) : 0); g.player.take(i);
  }
  /** Boulangerie : la vendeuse va chercher ce qu'on lui montre et le pose sur le comptoir. */
  private order(k: Stock) {
    const n = this.seller('boulangerie'), g = this.g; if (!n || this.errands.length) return; const D = this.spot('derriere'), post = g.town.places.posts.boulangerie.way.at(-1)!, dz = k.pos.z - D.z, at = new THREE.Vector3(k.pos.x, n.pos.y, D.z + Math.sign(dz) * Math.max(0, Math.abs(dz) - 0.75)), C = this.spot('boulangerie'), a = ARTICLES[k.art];
    n.say(pick(['Tout de suite !', 'Bien sûr, je te donne ça.', 'Bon choix !'])); n.greet = 2; const e = new Errand(n, [{ p: at, look: k.pos, wait: 0.9, hand: k.pos, do: () => { k.show(false); e.carry = article(g.assets, g.town.places, k.art, k.f); g.view.scene.add(e.carry); g.sound.pick(); } }, { p: new THREE.Vector3(C.x, n.pos.y, post.z), look: C, wait: 0.5, hand: C.clone().setY(C.y + 0.1), do: () => { e.carry?.removeFromParent(); e.carry = null; this.serve({ art: k.art, f: k.f, du: true }); const t = this.due('boulangerie').total; n.say(`Et voilà ${a.le}. Ça fait ${eur(t)}${t > a.prix + 0.01 ? ' en tout' : ''} !`); } }, { p: post, look: C }]); this.errands.push(e);
  }
  /** Pose sur le comptoir ; dès le deuxième article, tout va dans un sac. */
  private serve(c: Contenu) {
    const C = this.spot('boulangerie'), near = (i: Item) => i.obj.position.distanceTo(C) < 0.9 && !i.held, bag = this.mine((v) => v.du === 'boulangerie' && !!v.sac).find(near), one = this.mine((v) => v.du === 'boulangerie' && !v.sac).find(near);
    if (bag) this.put(bag, c); else if (one) { const o = one.vente!; this.kill(one); this.spawn({ art: 'sac', du: 'boulangerie', sac: [{ art: o.art, f: o.f!, du: true }, c] }, C.clone(), 0.3); } else this.spawn({ art: c.art, f: c.f, du: 'boulangerie' }, C.clone().setY(C.y + 0.02), 0.2);
  }

  // ---------- Caisse ----------
  /** Tout ce qui reste à payer ici. */
  private due(s: Shop) {
    const held = this.g.player.held, C = this.spot(s), items = this.mine((v) => (v.du === s && (!v.sac || !v.panier)) || (!!v.panier && v.sac!.some((c) => c.du) && this.shop === s)).filter((i) => i === held || (i.aim.y > 0.6 && Math.hypot(i.obj.position.x - C.x, i.obj.position.z - C.z) < 1.7)), prices: number[] = [];
    for (const i of items) { const v = i.vente!; if (v.sac) prices.push(...v.sac.filter((c) => c.du).map((c) => this.price(c.art))); else prices.push(this.price(v.art)); } if (s === 'mode') prices.push(...this.worn.map((h) => this.price(h))); const debt = this.data.ardoise[s] ?? 0; if (debt > 0) prices.push(debt); return { items, prices, total: Math.round(prices.reduce((a, b) => a + b, 0) * 100) / 100 };
  }
  /** Posé sur le comptoir en attendant d'être payé : on vise la caisse, pas l'objet. */
  counting(i: Item) { const non = this.g.besoins.refusCommerce; if (non && this.shop && i.vente?.du === this.shop) { this.g.hud.hint(non); return false; } const v = i.vente, s = this.shop; if (!v || !s || !(v.du === s || (v.panier && v.sac!.length)) || !(this.scan || s === 'boulangerie')) return false; const C = this.spot(s); return i.aim.y > 0.6 && Math.hypot(i.aim.x - C.x, i.aim.z - C.z) < 1; }
  private tillLabel(s: Shop) { if (this.shop !== s) return null; const { total } = this.due(s); if (!total) return null; const S = this.scan; if (S && !S.done) return null; if (s === 'superette' && this.seller(s) && !(S?.done && S.total === total)) return 'Passer en caisse'; return `Payer ${eur(total)}`; }
  private till(s: Shop) {
    const g = this.g, D = this.due(s), n = this.seller(s); if (!D.total) return;
    if (s === 'superette' && n && !(this.scan?.done && this.scan.total === D.total)) { const h = g.player.held; if (h) { g.player.drop(); h.place(this.spot('superette').clone().add(new THREE.Vector3(0, 0.02, 0)), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)); } this.scan = { shop: s, list: [...D.prices], sum: 0, t: 0.5, done: false, total: D.total }; n.greet = 2; n.say(pick(['Bonjour ! Tu as trouvé ce que tu voulais ?', 'Bonjour, bonjour. Voyons ça.'])); return; }
    if (g.money + 0.001 < D.total) { const miss = eur(D.total - g.money); g.hud.toast(`Il te manque ${miss}. Repose quelque chose, ou reviens plus tard.`); n?.say(`Ah, il te manque ${miss}…`); this.flashT = 6; return; }
    this.pay(D.total); this.scan = null; g.hud.dial(''); const list: Contenu[] = [], got: string[] = []; let solo: Item | null = null;
    for (const i of D.items) { const v = i.vente!; if (v.habit) { this.data.habits.push(v.habit); got.push(habit(v.habit)!.nom.toLowerCase()); this.kill(i); } else if (v.sac) { list.push(...v.sac.map((c) => ({ ...c, du: false }))); if (v.panier) { this.empty(i); if (g.player.held === i) g.player.drop(); i.restore(); } else { solo = i; } } else { list.push({ art: v.art, f: v.f!, du: false }); solo = i; } }
    if (list.length === 1 && solo) { solo.vente!.du = null; solo.vente!.sac?.forEach((c) => (c.du = false)); } else if (list.length) { for (const i of D.items) if (!i.vente!.panier && !i.vente!.habit) this.kill(i); this.spawn({ art: 'sac', du: null, sac: list }, this.spot(s + '-sac').clone(), s === 'superette' ? 1.4 : 0.2); }
    if (s === 'mode' && this.worn.length) { for (const h of this.worn) { this.data.habits.push(h); got.push(habit(h)!.nom.toLowerCase()); } this.worn = []; this.before = null; g.look.tenue = g.player.char.look.tenue; }
    if (got.length) g.hud.toast(`${cap(got.join(', '))} : ${got.length > 1 ? 'rangés' : 'rangé'} dans ton armoire.`); this.eaten = 0; if (this.data.ardoise[s]) { const theft = !!n?.mem.stole.includes('ardoise-' + s); this.regle(s); n?.say(theft ? 'Merci d’être revenu payer. On n’en parle plus.' : 'Merci, bonne journée !'); } else if (n) { n.feel(2); n.say(pick(['Merci, bonne journée !', 'Merci ! À bientôt.', 'Et voilà. Passe une bonne journée !'])); } if (n) { n.greet = 3; n.gestT = 1.6; } g.save();
  }
  /** Efface ce qu'on doit à un magasin, une fois payé. */
  regle(s: string) { this.data.voles = this.data.voles.filter((k) => k[0] !== s); for (const i of this.g.things.items) if (i.vente?.vol === s) i.vente.vol = undefined; delete this.data.ardoise[s]; for (const k of this.g.npcs.list) { const j = k.mem.stole.indexOf('ardoise-' + s); if (j >= 0) { k.mem.stole.splice(j, 1); k.feel(14); } } }
  /** La police reprend ce qui a été volé dans ces magasins. */
  saisit(L: string[]) {
    for (const i of [...this.g.things.items]) if (i.vente?.vol && L.includes(i.vente.vol)) this.kill(i); const V = this.data.voles.filter((k) => L.includes(k[0])).map((k) => k[1]); if (!V.length) return; this.data.habits = this.data.habits.filter((h) => !V.includes(h)); const t = this.g.look.tenue; if (t && Object.values(t).some((h) => h && V.includes(h))) this.g.dress(depart(this.g.look.avatar));
  }
  /** Dépense (ou gagne si négatif) de l'argent. */
  pay(n: number, txt?: string) { if (n > 0 && this.shop) this.g.defis?.note('achat'); this.g.tel?.note(txt ?? (n < 0 ? 'Argent reçu' : this.shop ? NOMS[this.shop] : 'Achat'), -n); this.g.money = Math.max(0, Math.round((this.g.money - n) * 100) / 100); this.flashT = 6; this.g.sound.coins(); }

  // ---------- Vêtements ----------
  private async hang() { this.hung = true; const g = this.g, P = g.town.places; for (const h of P.hooks) { try { const o = await cintre(g.assets, h.id, (m) => g.light.bindInside(m, true)); o.position.copy(h.pos); o.rotation.y = h.face; P.near(NOMS.mode)!.add(o); this.racks.set(h.id, { o, gone: false }); } catch (e) { console.warn(e); } } }
  private showRack(id: string, on: boolean) { const r = this.racks.get(id); if (r) { r.gone = !on; r.o.visible = on; } }
  private hookLabel(id: string) { const r = this.racks.get(id), h = habit(id)!, v = this.g.player.held?.vente; if (!r || !this.shop) return null; if (v?.habit === id) return 'Raccrocher'; if (r.gone || (this.g.player.held && !v?.habit) || !this.g.player.free) return null; return `Prendre ${h.nom.toLowerCase()}, ${eur(h.prix)}`; }
  private hook(id: string) { const p = this.g.player, v = p.held?.vente; if (v?.habit) { const h = p.held!, was = v.habit; this.kill(h); this.showRack(was, true); this.g.sound.pick(); if (was === id) return; } const k = this.g.town.places.hooks.find((x) => x.id === id)!, i = this.spawn({ art: id, habit: id, du: 'mode' }, k.pos.clone(), k.face); this.showRack(id, false); p.take(i); }
  private essayer() {
    const g = this.g, p = g.player, i = p.held, id = i?.vente?.habit; if (!i || !id) return; if (!garde(g.look.avatar).some((h) => h.id === id)) { g.hud.toast(garde(g.look.avatar).length ? 'Ce n’est pas ta taille.' : 'Rien ici n’est à ta taille.'); return; }
    this.kill(i); g.hud.fade(true); g.sound.pick(); setTimeout(() => { this.before ??= { t: g.look.tenue }; const t = enfile(g.look.avatar, p.char.look.tenue, habit(id)!); if (habit(id)!.slot === 'veste') t.veste = id; if (!this.owns(id)) this.worn.push(id); else this.showRack(id, true); g.dress(t); const vis = visibles(t).map((h) => h.id); this.worn = this.worn.filter((w) => { const on = vis.includes(w) || Object.values(t).includes(w); if (!on) this.showRack(w, true); return on; }); g.hud.fade(false); g.hud.toast('Regarde-toi dans le miroir. Si ça te plaît, garde-le sur toi et passe en caisse.'); }, 450);
  }
  private rhabille() { if (!this.before) return; const t = this.before.t; this.before = null; for (const w of this.worn) this.showRack(w, true); this.worn = []; this.g.hud.fade(true); setTimeout(() => { this.g.dress(t ?? null); this.g.hud.fade(false); }, 450); }
  /** Tenue à sauvegarder : pas celle qu'on est en train d'essayer. */
  get saved() { return this.before ? { ...this.g.look, tenue: this.before.t } : this.g.look; }
  private glass() { const m = new Reflector(new THREE.PlaneGeometry(0.7, 1.7), { textureWidth: 640, textureHeight: 1552, clipBias: 0.002, color: '#dfe4e4', multisample: 4 }), s = this.spot('cabine'); m.position.set(s.x, 1.15, s.z); m.position.z += (this.spot('banc-cabine').z - s.z) * 0.06; m.rotation.y = this.spot('banc-cabine').z > s.z ? 0 : Math.PI; this.g.view.scene.add(m); return m; }

  // ---------- Sortir sans payer ----------
  private leave(s: Shop) {
    const g = this.g, held = g.player.held; let sum = s === 'restaurant' ? g.resto.quit() : 0; for (const i of this.mine((v) => v.du === s || !!v.panier)) { const v = i.vente!; if (i === held) { if (v.sac) { sum += v.sac.filter((c) => c.du).reduce((a, c) => a + this.price(c.art), 0); v.sac.forEach((c) => (c.du = false)); } else if (v.du) sum += this.price(v.art); v.du = null; v.vol = s; if (v.habit) { this.data.habits.push(v.habit); this.data.voles.push([s, v.habit]); } } else if (v.panier) { for (const c of v.sac!) this.shelve(c.art, s); this.empty(i); i.restore(); } else if (v.habit) { this.showRack(v.habit, true); this.kill(i); } else { if (v.stock) v.stock.show(true); else if (v.sac) for (const c of v.sac) this.shelve(c.art, s); else this.shelve(v.art, s); this.kill(i); } }
    if (s === 'mode' && this.worn.length) { for (const w of this.worn) { sum += this.price(w); this.data.habits.push(w); this.data.voles.push([s, w]); } this.worn = []; this.before = null; g.look.tenue = g.player.char.look.tenue; } this.scan = null; g.hud.dial(''); const debt = this.eaten; this.eaten = 0; sum += debt; if (sum <= 0) return; const old = (this.data.ardoise[s] ?? 0) - debt; this.data.ardoise[s] = Math.round((old + sum) * 100) / 100;
    const n = this.seller(s); if (n) { if (!n.mem.stole.includes('ardoise-' + s)) n.mem.stole.push('ardoise-' + s); n.feel(-22); n.anger = 5; n.say(pick(['Hé ! T’as pas payé, là !', 'Oh ! Reviens ici, t’as rien payé !', 'Eh oh ! Et mon argent ?!'])); g.police.alerte(n, sum, s); } else g.hud.toast(`Tu es parti sans payer ${eur(sum)}. Personne ne t’a vu… cette fois.`);
  }
  /** Mangé sur place et pas encore payé (déjà compté dans l'ardoise). */ private eaten = 0;
  private shelve(art: string, s: string) { this.g.town.places.stock.find((k) => k.gone && k.art === art && k.shop === s)?.show(true); }
  /** Chaque matin, les rayons sont pleins. */
  restock() { for (const k of this.g.town.places.stock) if (k.gone && !this.mine((v) => v.stock === k && !!v.du).length) k.show(true); if (this.shop !== 'mode') for (const [id, r] of this.racks) if (r.gone) this.showRack(id, true); if (!this.basket.held && !this.basket.vente!.sac!.length) this.basket.restore(); }

  update(dt: number) {
    const g = this.g, room = g.room?.name, now = (Object.keys(NOMS) as Shop[]).find((k) => NOMS[k] === room) ?? null; for (let i = this.errands.length - 1; i >= 0; i--) if (!this.errands[i].update(dt)) this.errands.splice(i, 1);
    if (now !== this.shop) { if (this.shop && !now && (this.out += dt) < 0.35) { /* sur le seuil */ } else { const was = this.shop; this.shop = now; this.out = 0; this.since = 0; this.told = false; if (was) this.leave(was); } } else this.out = 0;
    const s = this.shop; if (s) { this.since += dt; if (!this.told && this.since > 1.2) { this.told = true; if (!this.seller(s) && s !== 'restaurant') g.hud.toast(this.back(s) + (s === 'boulangerie' ? '' : ' Tu peux laisser l’argent au comptoir.')); } }
    if (this.scan && Math.hypot(g.player.pos.x - this.spot(this.scan.shop).x, g.player.pos.z - this.spot(this.scan.shop).z) > 2.6) { this.scan = null; g.hud.dial(''); } // il s'éloigne : on recomptera
    this.look(); const S = this.scan; if (S && !S.done && (S.t -= dt) <= 0) { const p = S.list.shift(); if (p === undefined) { S.done = true; this.seller(S.shop)?.say(`Ça fera ${eur(S.total)}, s’il te plaît.`); } else { S.sum += p; S.t = 0.42; g.sound.beep(); g.hud.dial(eur(S.sum)); const n = this.seller(S.shop); if (n) n.char.reach.r = this.spot('superette').clone().add(new THREE.Vector3(0, 0.12, S.list.length % 2 ? 0.12 : -0.1)); } } if (S?.done || !S) { const n = this.seller('superette'); if (n && !n.cue && n.char.reach.r && !this.errands.length) n.char.reach.r = null; }
    const m = this.spot('mode'), md = Math.hypot(g.player.pos.x - m.x, g.player.pos.z - m.z); if (!this.hung && md < 45) this.hang(); const c = this.spot('cabine'), near = s === 'mode' && Math.hypot(g.player.pos.x - c.x, g.player.pos.z - c.z) < 3.4; if (near) this.mirror ??= this.glass(); if (this.mirror) this.mirror.visible = near;
    this.flashT -= dt; g.hud.money(eur(g.money), !!s || this.flashT > 0 || !!g.player.held?.vente?.du);
  }

  // ---------- Sauvegarde ----------
  save() { this.data.achats = this.mine((v) => !v.du && !v.panier && !v.habit).slice(-60).map((i) => ({ id: i.id, art: i.vente!.art, f: i.vente!.f, sac: i.vente!.sac })); return this.data; }
  load(d: Partial<Shops['data']> | undefined) {
    if (d) { Object.assign(this.data, d); for (const a of this.data.achats) try { this.spawn({ art: a.art, f: a.f, sac: a.sac, du: null }, this.g.player.pos.clone().setY(1), 0, a.id); } catch (e) { console.warn(e); } }
    this.own(this.g.look.tenue);
  }
  /** Le minimum que chacun possède : une première tenue, et ce qu'il porte déjà. */
  own(t?: Tenue | null) { for (const id of [...Object.values(depart('Male_Perso')), ...Object.values(depart('Female_Perso')), ...(t ? Object.values(t) : [])]) if (id && !habit(id)?.peau && !this.data.habits.includes(id)) this.data.habits.push(id); }
}
