// La parole des habitants : ce qu'ils te disent selon la situation, leurs réactions quand tu passes, et leurs discussions entre eux.
import type { Game } from '../game';
import { accorde, ALLO, BOULOT, type Cat, CAUSERIES, dire, HISTOIRES, PERSO, type Qui, reg, tire } from '../data/paroles';
import { HABITS } from './habits';
import type { Npc } from './npc';

const chance = (p: number) => Math.random() < p;
export class Parole {
  /** Dernière fois que la police t'a attrapé, et dernier retour de vacances (minutes du jeu). */ pris = -1e9; retour = -1e9;
  private calme = 6; private vus = new Map<string, number>(); private dites = new Set<string>(); private c: { a: Npc; b: Npc; L: [0 | 1, string][]; i: number; t: number } | null = null; private repos = 3; private derniers: string[] = [];
  constructor(private g: Game) {}
  qui(n: Npc): Qui { return { id: n.p.id, nom: n.p.name, femme: n.p.look.avatar.startsWith('Female') }; }
  get toi() { return this.g.look.avatar.startsWith('Female'); }
  dit(n: Npc, c: Cat, objet = '') { return dire(c, this.qui(n), this.toi, objet); }
  private une(n: Npc, L: string[]) { return accorde(tire(L), this.qui(n), this.toi); }
  /** Une chose dont on ne parle qu'une fois avec la même personne. */
  private neuf(n: Npc, cle: string) { const k = n.p.id + ' ' + cle; if (this.dites.has(k)) return false; this.dites.add(k); return true; }
  private get maillot() { const t = this.g.look.tenue; return !!t && Object.values(t).some((h) => h && HABITS.find((x) => x.id === h)?.plage); }

  /** Ce que cette personne te répond : une ou plusieurs phrases, l'une après l'autre. */
  reponse(n: Npc): string[] {
    const g = this.g, m = n.mem, id = n.p.id, R = reg(id), h = g.clock.hour, now = g.clock.minutes, D = (c: Cat, o = '') => this.dit(n, c, o); if (m.stole.length) return [D('vole')]; if (m.relation < -25) return [D('froid')]; if (m.bumped > 1) return [D('pousse')]; if (m.talks === 0) return [D('salut')];
    const boulot = !!n.p.work && (n.act === 'work' || n.place.startsWith('poste')), dedans = !!n.life?.inside, held = g.player.held, cree = (L: string[]) => this.une(n, L), out: string[] = [];
    // D'abord ce qui saute aux yeux
    const S: Cat[] = []; if (g.needs.get('hygiene') < 22) S.push('sale'); if (g.needs.get('energie') < 16) S.push('creve'); if (g.needs.get('faim') < 14) S.push('affame'); if (this.maillot && !dedans) S.push('plage'); if (now - this.pris < 2880 && this.neuf(n, 'police' + Math.round(this.pris))) S.unshift('attrape'); if (now - this.retour < 2880 && this.neuf(n, 'ile' + Math.round(this.retour))) S.unshift('vacances');
    const T = g.meteo.degres(g.clock.day, h); if (!dedans && !g.loin) { if (g.mouille > 0.4 && chance(0.7)) S.push('pluie'); else if (T >= 28 && chance(0.35)) S.push('chaud'); else if (T <= 9 && chance(0.35)) S.push('froid2'); }
    const N = g.school.data.notes.at(-1); if (N && !N.abs && g.clock.day - N.jour < 3 && (N.n >= 15 || N.n < 8) && chance(0.6) && this.neuf(n, 'note' + N.jour + N.l)) S.push(N.n >= 15 ? 'bonneNote' : 'mauvaiseNote');
    if (S.length && chance(0.75)) out.push(D(S[0])); else if (held && !boulot && !held.vente && chance(0.45)) out.push(D('tient', held.kind.label));
    if (!out.length) {
      const H = (HISTOIRES[id] ?? []).filter((_, i) => !this.dites.has(`${id} histoire${i}`)); if (H.length && !boulot && m.talks > 1 && chance(0.35)) { const i = HISTOIRES[id].indexOf(H[0]); this.dites.add(`${id} histoire${i}`); return H[0].map((t) => accorde(t, this.qui(n), this.toi)); }
      if (boulot && BOULOT[id] && chance(0.75)) out.push(cree(BOULOT[id])); else if (m.relation > 45 && chance(0.3)) out.push(D('pote')); else if (dedans && chance(0.5)) out.push(D('maison')); else if (n.place === 'parler' && chance(0.5)) out.push(D('groupe')); else if (n.place.startsWith('banc') && chance(0.4)) out.push(D('banc'));
      else if (chance(0.4)) out.push(D(h > 21.5 || h < 5.5 ? 'nuit' : h < 11 ? 'matin' : h < 14 ? 'midi' : h < 18.5 ? 'aprem' : 'soir')); else out.push(PERSO[id] && chance(0.5) ? cree(PERSO[id]) : D('banal'));
    }
    // Souvent, il enchaîne
    if (chance(boulot ? 0.2 : R === 'ancien' ? 0.55 : 0.45)) out.push(PERSO[id] && chance(0.5) ? cree(PERSO[id]) : D('banal'));
    return [...new Set(out)];
  }

  /** Réactions spontanées, une à la fois : on n'est pas noyé sous les bulles. */
  update(dt: number) {
    this.calme -= dt; const g = this.g, P = g.player, now = performance.now(), Po = g.police; this.cause(dt);
    if (this.calme > 0 || g.mode !== 'play' || P.state === 'busy' && !Po.prend) return; this.calme = 0.4; const h = g.clock.hour, course = Po.actif && Po.phase !== 'appel';
    for (const n of g.npcs.list) {
      if (n.hidden || n.greet > 0 || n.anger > 0 || n.enCours || (n.life?.inside && !g.homes.of(n.p.home).inside(P.pos)) || n.life?.asleep || (g.school.cours && n.place.startsWith('poste'))) continue; const d = n.pos.distanceTo(P.pos); if (d > 13) continue; const vu = now - (this.vus.get(n.p.id) ?? -1e9), dit = (c: Cat, pause: number, regarde = 3) => { n.dis([this.dit(n, c)], regarde); this.vus.set(n.p.id, now); this.calme = pause; };
      if (Po.prend) { if (vu > 9000 && n.sees(P.pos, 13)) return dit('arrete', 3); continue; }
      if (course && !P.ride) { if (vu > 25000 && d < 11) return dit('fuite', 3.5); continue; }
      if (n.act === 'work' || n.act === 'chat' || P.ride) continue;
      if (d < 4.5 && P.running && vu > 40000 && chance(0.3)) return dit('court', 9);
      if (d < 3.4 && vu > 55000 && P.state === 'free' && (n.act === 'walk' || n.sees(P.pos, 5)) && n.mem.relation > -10 && !n.mem.stole.length) {
        if (!chance(0.7)) { this.vus.set(n.p.id, now - 35000); continue; } const c: Cat = this.maillot && this.neuf(n, 'maillot') ? 'plage' : g.needs.get('hygiene') < 14 && this.neuf(n, 'sale' + g.clock.day) ? 'sale' : h > 21.5 || h < 6 ? 'croiseNuit' : 'croise'; return dit(c, 7, 2.2);
      }
      if (d < 9 && vu > 80000 && n.char.playing === 'cell_phone_textmessage' && chance(0.03)) { this.vus.set(n.p.id, now); this.calme = 9; n.say(this.une(n, ALLO[reg(n.p.id)])); return; }
    }
  }

  /** Deux amis dehors : une vraie discussion, chacun son tour. */
  private cause(dt: number) {
    const g = this.g, P = g.player.pos, c = this.c; if (!c) { if ((this.repos -= dt) > 0) return; this.repos = 1.5; const L = g.npcs.list.filter((n) => !n.hidden && !n.life?.inside && n.act === 'chat' && n.pos.distanceTo(P) < 13); if (L.length < 2) return; const a = L[Math.floor(Math.random() * L.length)], b = L.filter((n) => n !== a).sort((x, y) => x.pos.distanceTo(a.pos) - y.pos.distanceTo(a.pos))[0]; if (b.pos.distanceTo(a.pos) > 3) return; const t = this.choisit(a, b); if (t) this.c = { a, b, L: t, i: 0, t: 0.2 }; return; }
    if (c.a.hidden || c.b.hidden || c.a.act !== 'chat' || c.b.act !== 'chat' || c.a.pos.distanceTo(P) > 17) { this.c = null; this.repos = 3; return; } if (c.a.greet > 0 || c.b.greet > 0 || c.a.anger > 0 || c.b.anger > 0) return; if ((c.t -= dt) > 0) return;
    if (c.i >= c.L.length) { this.c = null; this.repos = 5 + Math.random() * 6; return; } const [k, t] = c.L[c.i++]; const n = k ? c.b : c.a; n.say(accorde(t, this.qui(n), this.toi)); c.t = 1.5 + t.length * 0.055; n.parle = c.t;
  }
  /** Une discussion qui va avec leur façon de parler. */
  choisit(a: Npc, b: Npc, maison = false): [0 | 1, string][] | null { const ra = reg(a.p.id), rb = reg(b.p.id), L = CAUSERIES.filter((k) => (maison || !k.maison) && k.a.includes(ra) && k.b.includes(rb)), F = L.filter((k) => !this.derniers.includes(k.L[0][1])), r = F.length ? F : L; if (!r.length) return null; const k = r[Math.floor(Math.random() * r.length)]; this.derniers.push(k.L[0][1]); if (this.derniers.length > 12) this.derniers.shift(); return k.L; }
}
