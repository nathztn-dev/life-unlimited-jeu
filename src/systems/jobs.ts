// Les métiers : tablier, clients invités, paie. Un service par jour et par métier.
import * as THREE from 'three';
import type { Game } from '../game';
import type { Npc } from '../entities/npc';
import type { Item } from '../world/things';
import { eur } from '../data/articles';
import { Tablier } from '../world/workshop';
import { Baker } from './baker';
import { Cashier } from './cashier';
import { Courier } from './courier';

export type Metier = 'boulanger' | 'caisse' | 'livreur';
export const METIERS: Record<Metier, { nom: string; lieu: string }> = { boulanger: { nom: 'Boulangerie', lieu: 'La Mie Dorée' }, caisse: { nom: 'Caisse', lieu: 'Supérette du Marché' }, livreur: { nom: 'Livraisons', lieu: 'Consigne à colis' } };
export type Paie = { jour: number; m: Metier; e: number; mot: string };
const COULEURS = { boulanger: '#2b3442', caisse: '#2c6048' };

export class Jobs {
  data: { paies: Paie[] } = { paies: [] }; on: Metier | null = null; readonly baker: Baker; readonly cashier: Cashier; readonly courier: Courier;
  private aprons: Record<'boulanger' | 'caisse', Tablier>; private hung: Record<'boulanger' | 'caisse', THREE.Object3D>; private away = 0;
  /** Habitants invités quelque part par un métier : id → endroit. */ guests = new Map<string, string>();
  constructor(private g: Game) {
    const S = g.town.places.spots, scene = g.view.scene; this.baker = new Baker(g); this.cashier = new Cashier(g); this.courier = new Courier(g);
    this.aprons = { boulanger: new Tablier(g.assets, scene, COULEURS.boulanger), caisse: new Tablier(g.assets, scene, COULEURS.caisse) }; this.hung = {} as Jobs['hung'];
    for (const m of ['boulanger', 'caisse'] as const) { const a = S['tablier-' + m], b = S['tablier-' + m + '-vers'], o = Tablier.pendu(g.assets, COULEURS[m]); o.position.copy(a); o.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); g.town.places.near(METIERS[m].lieu)!.add(o); this.hung[m] = o.getObjectByName('tissu')!; g.things.add({ id: 'tablier-' + m, pos: a.clone().setY(a.y - 0.45), reach: 1.7, sight: false, label: () => this.label(m), use: () => this.use(m) }); }
  }
  fait(m: Metier) { return this.data.paies.some((p) => p.m === m && p.jour === this.g.clock.day); }
  /** Responsable présent. */
  patron(m: Metier) { return m === 'livreur' ? null : this.g.shops.seller(m === 'caisse' ? 'superette' : 'boulangerie'); }
  slot(id: string) { return this.guests.get(id) ?? null; }
  /** Objet rangé dans le four ou la fourgonnette. */
  locked(i: Item) { return this.baker.inOven === i || this.courier.loaded(i); }
  give(n: Npc) { return this.courier.give(n); }
  useHeld(i: Item) { return this.courier.read(i); }

  private label(m: 'boulanger' | 'caisse') {
    if (this.g.player.held || !this.g.player.free) return null; if (this.on === m) { const e = this.gain(m); return e > 0 ? `Rendre le tablier et toucher ${eur(e)}` : 'Rendre le tablier'; } if (this.on || this.g.docteur.on || this.g.cuistot.on || this.g.artisan.on) return null;
    if (this.fait(m)) return 'Tu as déjà travaillé ici aujourd’hui'; return this.patron(m) ? `Mettre le tablier et travailler (${m === 'caisse' ? 'caisse' : 'fournil'})` : null;
  }
  private use(m: 'boulanger' | 'caisse') {
    if (this.on === m) { this.stop(); return; } if (this.g.partie.on) { this.g.hud.toast('Pas de travail ni de cours quand on joue à plusieurs.'); return; } if (this.fait(m)) return; const non = this.g.besoins.refusTravail; if (non) { this.g.hud.toast(non); return; } const n = this.patron(m); if (!n) return; if (n.mem.stole.length || n.mem.relation < -30) { n.say('Te confier ma boutique ? Règle d’abord ce que tu me dois.'); return; }
    this.on = m; this.hung[m].visible = false; this.fitKey = ''; this.g.sound.brush(1.4); if (m === 'boulanger') this.baker.start(n); else this.cashier.start(n);
  }
  gain(m: Metier) { return Math.max(0, Math.round((m === 'boulanger' ? this.baker.gain : m === 'caisse' ? this.cashier.gain : this.courier.gain) * 10) / 10); }
  /** Fin du service : on est payé pour ce qu'on a vraiment fait. */
  stop(left = false) {
    const m = this.on; if (!m) return; const g = this.g, e = Math.round(this.gain(m) * g.besoins.paie * 10) / 10, n = this.patron(m), mot = m === 'boulanger' ? this.baker.stop() : m === 'caisse' ? this.cashier.stop() : this.courier.stop(); this.on = null; if (m !== 'livreur') { this.hung[m].visible = true; this.aprons[m].group.visible = false; }
    if (e > 0) { g.shops.pay(-e, 'Paie : ' + METIERS[m].nom.toLowerCase()); this.data.paies.push({ jour: g.clock.day, m, e, mot }); g.defis.note('travail'); if (this.data.paies.length > 60) this.data.paies.shift(); g.hud.toast(`Paie du jour : ${eur(e)}. ${mot}`); n?.feel(5); n?.say(left ? 'Tu pars déjà ? Tiens, voilà ta paie.' : 'Merci pour ton aide ! Voilà pour toi.'); g.save(); } else g.hud.toast(left ? 'Tu as rendu le tablier en partant.' : 'Rien de fait, donc pas de paie. Tu peux recommencer quand tu veux.');
  }
  update(dt: number) {
    const g = this.g, m = this.on; this.baker.update(dt); this.cashier.update(dt); this.courier.update(dt); if (!m || m === 'livreur') return;
    if (g.room?.name !== METIERS[m].lieu) { if ((this.away += dt) > 1.2) this.stop(true); } else this.away = 0;
    if (this.patron(m)) this.shut = 0; else if ((this.shut += dt) > 25 && !g.player.held && this.on) { this.shut = 0; if (g.focus) (m === 'caisse' ? this.cashier : this.baker).quit(); g.hud.toast('La boutique ferme.'); this.stop(); }
  }
  /** Après l'animation du personnage : le tissu se pose dessus. */
  private shut = 0; private fitKey = '';
  drape() { const c = this.g.player.char; if (this.on && this.on !== 'livreur' && this.fitKey !== c.tenueKey && !this.g.player.view) { this.fitKey = c.tenueKey; this.aprons[this.on].fit(c); } for (const m of ['boulanger', 'caisse'] as const) this.aprons[m].update(this.g.player.char, this.on === m && !this.g.player.view && !this.g.player.eye); }
}
