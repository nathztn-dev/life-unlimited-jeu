// ATTENTION, SURPRISE : la suite de l'histoire à deux (Léna ou Noah), jusqu'à ses fins. Ne rien en révéler au joueur.
// Cinq rendez-vous, un par jour au plus. Ce que tu écris (reconnu ici, sans l'IA), ce que tu répètes ou non et les rendez-vous manqués décident de la suite.
import * as THREE from 'three';
import type { Npc } from '../entities/npc';
import type { Game } from '../game';
import { DESTINS, recit, type Cles, type Fin, type Pas } from '../data/destins';
import { MOTIFS } from '../data/dialogue';
import { ILE } from '../world/relief';

const V = THREE.Vector3;
/** Une histoire avec quelqu'un. */
export type Vie = { chap: number; /** Jour du dernier chapitre. */ jour: number; debut: number; lapins: number; conf: number; c: Cles; fin: Fin | null; /** L'histoire est allée au bout. */ clos: boolean; /** Parti·e jusqu'à ce jour. */ loin: number; lettres: number; recit: string[] };
export type Donnees = { vies: Record<string, Vie> };
/** Ce que chaque réponse change à la confiance. */
const POIDS: Record<string, number> = { 'promesse:oui': 2, 'temoin:garde': 3, 'temoin:menti': 1, 'temoin:absent': -1, 'aveu:nie': -4, 'pourquoi:oui': 1, 'mer:oui': 1, 'mer:non': -1 };
const SEUIL = 2, HEURES: [number, number][] = [[17, 22], [12, 19], [18.5, 23.6], [16, 22], [19, 23.7]], LIEUX: [number, number][] = [[4.5, 41.5], [86.4, 51.6]];
const MARIAGE = / (epouse moi|epouser|epouse|marie moi|marions nous|on se marie|marier|veux tu etre (ma femme|mon mari)) /, REFUSE = / (veux pas|pas envie|jamais|surtout pas) /;
const EXCUSE = MOTIFS.find(([k]) => k === 'excuse')![1];
/** Ce qui vient d'être tapé, avec ses accents (le chat répond aux excuses avant de nous passer le texte). */
const tape = (s: string) => [...document.querySelectorAll('.chat .fil p.moi')].at(-1)?.lastChild?.textContent ?? s.trim();
type Scene = { n: Npc; id: string; pas: Pas[]; i: number; etat: 'vient' | 'attend' | 'parle' | 'fini'; t: number; rate: number; h1: number; suite: () => void; manque: () => void };

export class Destins {
  data: Donnees = { vies: {} };
  private sc: Scene | null = null; private tic = 0; private essai = 0; private prec: string | null = null; private texte = ''; private ou = new V(); private film: ((dt: number) => void) | null = null; private ecoute: ((t: string) => string[]) | null = null; private ecran: HTMLElement | null = null; /** Une fin est en train de se jouer. */ private occupe = false;
  constructor(private g: Game) {}
  /** Un rendez-vous ou une fin se joue. */ get enCours() { return !!this.sc || this.occupe; }

  // ---------- Ce que le reste du jeu demande ----------
  absente(id: string) { const v = this.data.vies[id]; return !!v && v.loin > this.g.clock.day; }
  /** Ce qu'il ou elle dit quand tu redemandes après une séparation. */
  encore(id: string) { const v = this.data.vies[id]; return v?.fin ? this.mots(DESTINS[id].encore) : null; }
  /** Le récit, pour le relire sur le téléphone. */
  souvenir(id: string) { const v = this.data.vies[id]; return v?.fin && !this.occupe ? () => void this.montre(DESTINS[id].fins[v.fin!][0], v.recit) : null; }

  private mots(L: string[]) { const f = this.g.parole.toi; return L.map((t) => t.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, a, b) => (f ? b : a))); }
  private vie(id: string): Vie { return (this.data.vies[id] ??= { chap: 0, jour: this.g.clock.day, debut: this.g.clock.day, lapins: 0, conf: 1, c: {}, fin: null, clos: false, loin: 0, lettres: 0, recit: [] }); }
  private but(t: string, p?: THREE.Vector3) { if (t === this.texte && (!p || p.distanceTo(this.ou) < 0.3)) return; this.texte = t; if (p) this.ou.copy(p); this.g.hud.but(t || null, t && p ? this.ou.clone() : null); }

  // ---------- Les rendez-vous ----------
  /** Rien d'autre en cours. */
  private get libre() { const g = this.g, e = g.mission.data.etape; return g.mode === 'play' && !g.loin && !g.vol.on && !g.jobs.on && !g.focus && !g.police.actif && (e === 0 || e === 8) && !g.rencontre.etape && !g.couple.enScene && !g.tel.ouvert && !g.chat.ouvert && g.player.state !== 'lie' && g.player.state !== 'busy'; }
  /** Fait venir quelqu'un au rendez-vous. Faux si on le verrait apparaître. */
  private installe(n: Npc, pas: Pas[], h1: number, msg: string, suite: () => void, manque: () => void): boolean {
    const g = this.g, P = g.player.pos, d = n.hidden || n.life?.inside ? 99 : n.pos.distanceTo(P), S = { n, id: n.p.id, pas, i: -1, t: 0, rate: 0, h1: Math.floor(g.clock.minutes / 1440) * 1440 + h1 * 60, suite, manque };
    if (d < 14 && !g.player.ride) { n.commande('suit'); this.sc = { ...S, etat: 'vient' }; return true; }
    const l = LIEUX.map(([x, z]) => new V(x, P.y, z)).sort((a, b) => a.distanceTo(P) - b.distanceTo(P)).find((q) => q.distanceTo(P) > 24); if (d < 24 || !l) return false;
    n.commande('attend'); n.pos.set(l.x, g.physics.groundY(l.x, l.z, 1.5) ?? 0, l.z); g.tel.recoit(n.p.id, this.mots([msg])[0], 'ami-' + n.p.id); g.carte.amis.add(n.p.id); this.sc = { ...S, etat: 'attend' }; return true;
  }
  private debute(S: Scene) { S.etat = 'parle'; S.t = 0; S.n.commande('attend'); const L = this.avance(S); S.n.dis(L, 8); }
  /** Passe au moment suivant : tout ce qui se dit jusqu'à la prochaine question. */
  private avance(S: Scene): string[] {
    const c = this.vie(this.qui(S)).c, L: string[] = []; S.rate = 0;
    for (S.i++; S.i < S.pas.length; S.i++) { const p = S.pas[S.i]; if (p.si && !p.si(c)) continue; L.push(...(p.dit ?? [])); if (p.choix || p.libre) return this.mots(L); }
    S.etat = 'fini'; S.t = 0; return this.mots(L);
  }
  /** De qui parle la scène (Karim parle de l'autre). */
  private qui(S: Scene) { return S.id === 'karim' ? this.g.couple.data.avec ?? this.prec ?? 'lena' : S.id; }

  /** Ta réponse, déjà simplifiée. null : la conversation continue comme d'habitude. */
  repond(n: Npc, s: string): string[] | null {
    const S = this.sc, v = this.data.vies[n.p.id];
    if (!S || S.n !== n || S.etat !== 'parle' || this.ecoute) {
      if (this.ecoute && EXCUSE.test(s)) return this.brut(n, tape(s), s); return v?.fin === 'voeu' && MARIAGE.test(s) && this.g.couple.est(n.p.id) ? this.mots([DESTINS[n.p.id].dejaDit]) : null;
    }
    const p = S.pas[S.i]; if (p?.libre && EXCUSE.test(s)) return this.brut(n, tape(s), s); if (!p?.choix || MOTIFS.some(([k, r]) => (k === 'insulte' || k === 'menace') && r.test(s))) return null; S.t = 0;
    let q = p.choix.find(([, r]) => r.test(s)); if (q && !q[0]) { if (S.rate++ < 2) return this.mots(q[2]); q = undefined; }
    if (!q) { if (S.rate++ < 1) return this.mots([p.flou!]); q = p.choix.find(([k]) => k === p.defaut)!; }
    const x = this.vie(this.qui(S)); x.c[p.cle!] = q[0]; x.conf += POIDS[`${p.cle}:${q[0]}`] ?? 0; if (p.cle === 'aveu') x.conf -= x.c.promesse === 'oui' ? 2 : 1;
    return [...this.mots(q[2]), ...this.avance(S)];
  }
  /** Les phrases libres, gardées mot pour mot. */
  brut(n: Npc, texte: string, s: string): string[] | null {
    if (this.ecoute) { const f = this.ecoute; this.ecoute = null; return f(texte); }
    const S = this.sc, p = S?.pas[S.i]; if (!S || S.n !== n || S.etat !== 'parle' || !p?.libre) return null; S.t = 0;
    if (/^ (quoi|hein|comment ca|pourquoi|et toi|toi|euh|je sais pas|aucune idee|rien|je comprends pas) $/.test(s) || s.trim().length < 2) { if (S.rate++ < 1) return ['Cherche un peu. Y a pas de mauvaise réponse.']; return ['T’as le droit de pas savoir. Tu me le diras un autre jour.', ...this.avance(S)]; }
    this.vie(S.id).c[p.libre] = texte.trim().replace(/^(je (voudrais|veux|voudrai|veut|aimerais( bien)?) )?voir /i, '').replace(/[.\s]+$/, '').slice(0, 90); return this.avance(S);
  }

  private scene(dt: number) {
    const S = this.sc!, g = this.g, n = S.n, P = g.player.pos, d = n.pos.distanceTo(P); S.t += dt; if (n.order) n.order.fin = g.clock.minutes + 60;
    if (g.loin || g.police.actif || n.mem.relation < -25) { this.stop(); return; } if (!n.order) n.commande('attend');
    if (S.etat === 'vient') { this.but(''); if (d < 2.4 && !g.player.ride && !g.chat.ouvert && !g.tel.ouvert) this.debute(S); else if (S.t > 40) this.stop(); return; }
    if (S.etat === 'attend') {
      if (g.clock.minutes > S.h1) { this.stop(); S.manque(); return; } if (d < 3.4 && !g.player.ride && !g.tel.ouvert) { this.debute(S); return; }
      this.but(`Rejoins *${n.p.name}*`, n.aim); return;
    }
    n.greet = Math.max(n.greet, 1);
    if (S.etat === 'fini') { this.but(''); if (S.t > 2.5 && !n.enCours) { this.stop(); if (g.chat.ouvert === n) g.chat.ferme(); S.suite(); } return; }
    if (d > 13 || S.t > 240) { g.tel.recoit(n.p.id, n.p.id === 'karim' ? 'Bon. On en reparlera.' : DESTINS[n.p.id].part); this.stop(); S.manque(); return; }
    this.but(g.chat.ouvert || n.enCours ? '' : `Réponds à *${n.p.name}* (Entrée)`, n.aim);
  }
  private stop() { const S = this.sc; this.sc = null; this.but(''); if (S) { this.g.carte.amis.delete(S.id); if (S.n.order) S.n.libere(); } }

  /** Rendez-vous manqué, ou plus de nouvelles. */
  private lapin(id: string) {
    const v = this.vie(id), g = this.g; v.lapins++; v.conf--; v.jour = g.clock.day; g.tel.recoit(id, this.mots([DESTINS[id].lapins[Math.min(2, v.lapins - 1)]])[0]); if (v.lapins >= 3) this.apres(7, () => this.termine(id, 'silence')); g.save();
  }
  private apres(s: number, f: () => void) { this.occupe = true; let t = s; this.film = (dt) => { if ((t -= dt) < 0 && !this.g.loin && this.g.mode === 'play') { this.film = null; f(); } }; }

  private chapitre(id: string, v: Vie) {
    const g = this.g, H = DESTINS[id], k = v.chap, n = g.npcs.get(k === 1 ? 'karim' : id)!, [h0, h1] = HEURES[k], h = g.clock.hour; if (g.clock.day <= v.jour || h < h0 || h > h1 - 1.4 || g.clock.minutes < this.essai) return; this.essai = g.clock.minutes + 8;
    const suivant = () => { v.chap++; v.jour = g.clock.day; g.save(); }, rate = () => this.lapin(id);
    if (k === 1) { this.installe(n, H.chapitres[1], h1, H.msg[1], suivant, () => { v.c.temoin = 'absent'; v.conf += POIDS['temoin:absent']; suivant(); }); return; }
    if (k === 2) { this.installe(n, H.chapitres[2], h1, H.msg[2], () => { if (v.c.pourquoi === 'non') void this.termine(id, 'mensonge'); else suivant(); }, rate); return; }
    if (k < 4) { this.installe(n, H.chapitres[k], h1, H.msg[k], suivant, rate); return; }
    if (v.conf >= SEUIL) this.installe(n, H.billets, h1, H.msg[4], () => { if (v.c.billets === 'non') void this.termine(id, 'ponton'); else void this.mer(id); }, () => void this.termine(id, 'ponton'));
    else { const o = v.c.offre, i = o === 'reste' ? 0 : o === 'viens' ? 1 : 2; this.installe(n, [H.froid[i]], h1, H.msg[4], () => void this.termine(id, (['cage', 'amis', 'quai'] as Fin[])[i]), rate); }
  }

  // ---------- Au bout du ponton ----------
  private async mer(id: string) {
    const g = this.g, H = DESTINS[id], M = H.mer, v = this.vie(id), n = g.npcs.get(id)!, p = g.player, C = n.char; if (p.held) p.drop(); this.occupe = true; g.tel.ferme(); g.chat.ferme();
    await g.passe('Le dernier avion…', async () => { await g.ile.prepare(); g.chez('ile'); g.focus = { controls: () => {} }; const h = g.clock.hour; if (h > 6 && h < 23) g.clock.minutes += (23 - h) * 60; p.camPitch = 0; this.assis(n); });
    if (!g.ile.on) { g.focus = null; g.hud.fade(false); v.c.phrase = ''; await this.apresMer(id, n); return; }
    const base = this.bord, dire = (qui: string, t: string) => { g.hud.sub(qui || ' ', t); if (qui === n.p.name) { C.visage.parle = 0.4 + t.length * 0.05; g.voix.avec(n.p.id); if (!g.voix.parle({ id: n.p.id, pitch: n.p.pitch, femme: g.parole.qui(n).femme }, t, 0)) g.sound.voice(n.p.pitch, Math.min(9, Math.ceil(t.length / 6))); } else if (qui) g.sound.voice(id === 'lena' ? 185 : 112, Math.min(7, Math.ceil(t.length / 8))); else if (id === 'lena') [392, 440, 494, 440, 392, 330].forEach((f, i) => g.sound.tone(f, 0.85, 0.035, 'sine', f * 1.01, 0.2 + i * 0.75)); };
    // Trois plans : de dos face à la mer, tout près des visages, puis de loin.
    let plan = 0, t = 0, cible: THREE.Vector3 | null = null; const cam = (dt: number, c: THREE.PerspectiveCamera) => { t += dt; const k = 1 - Math.exp(-t / 14), a = [new V(0.9, 1.9, -5.2 + k * 2.4), new V(1.75 - k * 0.35, 1.18, 1.75 - k * 0.3), new V(-3.2 + k * 0.8, 1.7, -3.4)][plan], b = [new V(0, 0.95, 6), new V(-0.05, 0.86, 0), new V(0.3, 0.7, 1)][plan]; c.position.copy(base).add(a); c.lookAt(base.clone().add(b)); };
    p.view = cam;
    // Une lanterne posée à côté de vous ; le sous-marin amarré là s'efface le temps de la scène.
    const lueur = new THREE.MeshStandardMaterial({ color: '#5a3416', emissive: '#ffb060', emissiveIntensity: 4 }), lanterne = new THREE.Group(), noir = g.assets.plain('#22262a', 0.5, 0.6); for (const [w, h, y, m] of [[0.15, 0.03, 0.015, noir], [0.1, 0.16, 0.11, lueur], [0.15, 0.03, 0.205, noir], [0.05, 0.05, 0.245, noir]] as const) { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), m); q.position.y = y; lanterne.add(q); }
    lanterne.position.copy(base).add(new V(0.72, 0, -0.22)); g.ile.gensParent.add(lanterne); const lampe = { id: 'lanterne', pos: base.clone().add(new V(0.75, 1.05, 1.0)), color: '#ffb46a', power: 5, on: true, auto: 'night' as const, glow: [lueur], kind: 'street' as const }; g.light.lamps.push(lampe);
    this.range = () => { lanterne.removeFromParent(); const i = g.light.lamps.indexOf(lampe); if (i >= 0) g.light.lamps.splice(i, 1); if (g.ile.engins) g.ile.engins.sub.root.visible = true; };
    g.hud.root.classList.add('film'); const coupe = (i: number) => { plan = i; t = 0; };
    const film = (dt: number) => { this.assis(n); if (g.ile.engins) g.ile.engins.sub.root.visible = false; const D = p.char; C.lookAt = cible ? D.headPos() : base.clone().add(new V(-1, 1.2, 9)); D.lookAt = plan === 1 && cible ? C.headPos() : base.clone().add(new V(1, 1.1, 9)); C.visage.humeur = cible ? 'sourire' : plan === 1 ? 'triste' : 'doux'; D.visage.humeur = 'doux'; C.update(dt); };
    this.film = film; const L = async (qui: string, T: string[]) => { for (const x of this.mots(T)) { dire(qui, x); await this.dort(2.2 + x.length * 0.062); } }, moi = n.p.name;
    await this.dort(3); this.accord(0); await L(moi, M.avant); g.hud.sub(null); await this.dort(1.5); coupe(1); g.sound.tone(880, 0.12, 0.03, 'sine');
    for (const [q, x] of M.voix) { dire(q, x); await this.dort(q ? 2.6 + x.length * 0.066 : 5.6); }
    g.hud.sub(null); await this.dort(2.5); this.accord(1); await L(moi, M.apres); cible = base; coupe(1); await L(moi, [M.demande]);
    const dit = await this.phrase(n); g.hud.sub(null); coupe(2); this.accord(2); const s = ' ' + dit.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ', oui = MARIAGE.test(s) && !REFUSE.test(s);
    v.c.phrase = dit; if (!dit) await L(moi, [M.muet]); const o = v.c.offre === 'toi' ? 'pars' : v.c.offre; await L(moi, oui ? M.oui : dit ? M.suite[o] : M.suite[o].slice(1)); g.hud.sub(null); await this.dort(1.5);
    g.tel.garde(); await this.dort(1.6); await this.apresMer(id, n, oui);
  }
  private async apresMer(id: string, n: Npc, oui = false) {
    const g = this.g, v = this.vie(id), o = v.c.offre, part = !oui && (o === 'pars' || o === 'toi'), ile = !!g.ile.on;
    const rentre = async () => { this.film = null; this.range?.(); this.range = null; g.player.view = null; g.hud.root.classList.remove('film'); if (!this.ecran) g.focus = null; g.hud.sub(null); for (const c of [n.char, g.player.char]) c.lookAt = null; n.char.visage.humeur = 'neutre'; if (part) { v.loin = 1e9; v.lettres = 0; } if (ile) g.chez('ville'); g.skip(((33.5 - g.clock.hour) % 24) * 60, true); };
    if (part) { v.chap = 5; await g.passe('Le lendemain matin…', rentre, `${n.p.name} est dans le train.`); v.jour = g.clock.day; v.loin = v.jour + 4; this.occupe = false; g.save(); return; }
    await this.termine(id, oui ? 'voeu' : o === 'viens' ? 'deux' : 'rester', rentre);
  }
  /** Place au bord du ponton, les pieds au-dessus de l'eau. */
  private get bord() { const d = this.g.ile.debarque; return new V(ILE.x - 30, 0.62, d.z + 2.72); }
  private assis(n: Npc) {
    const b = this.bord, p = this.g.player, C = n.char, e = 0.27; if (n.life?.inside) { n.life.stop(); n.life.inside = false; } n.hidden = false; n.pos.set(b.x + e, b.y - 0.47, b.z); n.facing = 0; C.root.visible = true; C.root.position.copy(n.pos); C.root.rotation.set(0, 0, 0); C.play('sit_chair_idle_neutral_01', 0.2);
    if (p.state === 'free') p.sit(new V(b.x - e, b.y, b.z), 0, 'ponton');
  }
  private accord(k: number) { const A = [[220, 330, 415, 494], [196, 294, 392, 494], [262, 392, 494, 659]][k]; for (let r = 0; r < 2; r++) A.forEach((f, i) => this.g.sound.tone(f, 3.2, 0.03, 'triangle', f, r * 4.2 + i * 0.55)); }
  /** Attend, au rythme du jeu (rien n'avance en pause). */
  private dort(s: number) { return new Promise<void>((ok) => { this.reste = s; this.reveil = ok; }); }
  private reste = 0; private reveil: (() => void) | null = null;
  /** Une phrase écrite librement ; vide si tu te tais. */
  private phrase(n: Npc) {
    return new Promise<string>((ok) => {
      const g = this.g; let fini = false; const rend = (t: string) => { if (fini) return; fini = true; this.ecoute = null; this.garde = null; g.chat.ferme(); ok(t); };
      this.ecoute = (t) => { setTimeout(() => rend(t.trim().slice(0, 110)), 500); return ['…']; }; g.chat.ouvre(n); let t = 0; this.garde = (dt) => { t += dt; if (t > 75 || (t > 0.5 && !g.chat.ouvert)) rend(''); };
    });
  }
  private range: (() => void) | null = null; private garde: ((dt: number) => void) | null = null;

  // ---------- Les fins ----------
  /** Une fin : la vie change, puis le récit s'affiche. `pendant` : ce qui se passe derrière l'écran noir. */
  private async termine(id: string, fin: Fin, pendant?: () => Promise<void> | void) {
    const g = this.g, v = this.vie(id), H = DESTINS[id], n = g.npcs.get(id)!; this.occupe = true; g.tel.ferme(); g.chat.ferme(); this.but('');
    const part = fin === 'silence' || fin === 'mensonge' || fin === 'rupture' || fin === 'cage' || fin === 'quai' || fin === 'amis' || fin === 'ponton', jours = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
    v.fin = fin; v.c.fille = g.parole.toi ? '1' : ''; const [titre, ...R] = this.mots([...H.fins[fin]]); v.recit = recit(n.p.name, n.p.look.avatar.startsWith('Female'), v.c, v.lapins, jours[(v.debut - 1) % 7], R, !!v.c.phrase);
    // Après une rupture en route, l'histoire peut reprendre là où elle s'est arrêtée ; les autres fins sont définitives.
    v.clos = !(fin === 'silence' || fin === 'mensonge' || fin === 'rupture'); v.jour = g.clock.day; if (!v.clos) { v.chap = Math.max(v.chap, fin === 'mensonge' ? 3 : 0); v.lapins = 0; v.conf = SEUIL; }
    if (part) { if (g.couple.est(id)) { n.libere(); g.couple.data = { avec: null, depuis: 0 }; } this.prec = null; if (fin === 'quai') v.loin = g.clock.day + 8; }
    await this.montre(titre, v.recit, async () => { if (pendant) await g.passe('', pendant); else if (part) g.skip(45); }); this.occupe = false; g.save();
  }
  /** Le récit, ligne après ligne, sur fond noir. Un clic ou une touche accélère. */
  private montre(titre: string, L: string[], pendant?: () => Promise<void>) {
    const g = this.g; if (this.ecran) return Promise.resolve(); return new Promise<void>((ok) => {
      const e = document.createElement('div'); e.className = 'destin'; const T = [...L.map((t) => ['p', t]), ['h2', titre]]; for (const [tag, t] of T) { const x = document.createElement(tag); x.textContent = t; e.append(x); } document.body.append(e); this.ecran = e; g.focus = { controls: () => {} }; g.sound.calme(1); void e.offsetWidth; e.classList.add('on');
      let i = 0, pret = !pendant, minuteur = 0, clic = 0; const K = [...e.children] as HTMLElement[]; if (pendant) setTimeout(() => void pendant().finally(() => { pret = true; }), 1300);
      const passe = () => { clearTimeout(minuteur); if (i < K.length) { const x = K[i++]; x.classList.add('vu'); if (x.tagName === 'H2') this.accord(2); minuteur = window.setTimeout(passe, x.tagName === 'H2' ? 7000 : 1500 + x.textContent!.length * 48); return; } if (!pret) { minuteur = window.setTimeout(passe, 400); return; } fin(); };
      const vite = (k: Event) => { if (performance.now() - clic < 350 || !e.classList.contains('on')) return; k.stopPropagation(); clic = performance.now(); passe(); }, fin = () => { removeEventListener('mousedown', vite, true); removeEventListener('keydown', vite, true); e.classList.remove('on'); g.focus = null; g.sound.calme(0); g.input.down.clear(); setTimeout(() => { e.remove(); this.ecran = null; ok(); }, 1200); };
      addEventListener('mousedown', vite, true); addEventListener('keydown', vite, true); minuteur = window.setTimeout(passe, 1700);
    });
  }

  // ---------- À chaque image ----------
  update(dt: number) {
    const g = this.g; if (this.garde) this.garde(dt); if (this.film) this.film(dt); if (this.reveil && (this.reste -= dt) <= 0) { const f = this.reveil; this.reveil = null; f(); }
    if (this.sc) { this.scene(dt); return; } if (this.occupe || (this.tic -= dt) > 0) return; this.tic = 1; const a = g.couple.data.avec;
    if (this.prec && this.prec !== a) { const id = this.prec, v = this.data.vies[id]; this.prec = a; if (v && !v.clos && !a && v.chap >= 2) { this.apres(6, () => this.termine(id, 'rupture')); return; } }
    if (a && a !== this.prec) { this.prec = a; const neuve = !this.data.vies[a], v = this.vie(a); if (neuve) v.debut = v.jour = g.couple.data.depuis; }
    if (!a || !DESTINS[a] || !this.libre) return; const v = this.vie(a), n = g.npcs.get(a)!, H = DESTINS[a], j = g.clock.day, h = g.clock.hour; if (v.clos || g.look.avatar === n.p.look.avatar) return;
    if (v.chap === 5) { // loin d'ici, puis le retour
      if (this.absente(a)) { if (v.lettres < 3 && j > v.jour && h > 10 && g.tel.une('loin-' + a)) g.tel.recoit(a, this.mots([H.loin[v.lettres++]])[0].replace('{mots}', v.c.mots ? ` Et j’ai repensé à ce que tu voudrais voir un jour : « ${v.c.mots} ». J’ai pas oublié.` : '')); return; }
      if (h > 14 && h < 22 && g.clock.minutes >= this.essai) { this.essai = g.clock.minutes + 8; this.installe(n, H.retour, 23.8, H.revient, () => void this.termine(a, 'retour'), () => {}); } return;
    }
    const nouvelles = g.clock.minutes - Math.max(n.mem.lastTalk, v.jour * 1440); if (nouvelles > 4 * 1440 && h > 12 && h < 21) { n.mem.lastTalk = g.clock.minutes; this.lapin(a); return; }
    this.chapitre(a, v);
  }
}
