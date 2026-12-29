// La radio de la voiture : un peu de musique et, de temps en temps, une annonce au haut-parleur.
import type { Game } from '../game';
import { NOMS } from './meteo';

const INFOS = ['Le marché s’installe sur la place mercredi et samedi.', 'À la Maison de l’emploi, cinq métiers attendent quelqu’un.', 'Pensez à boire un verre d’eau. Voilà, c’était le conseil santé.', 'Embouteillage aux Tilleuls : un pigeon au milieu de la rue.', 'Envie de vacances ? La navette s’arrête pour l’aéroport.', 'Le Tilleul annonce un plat du jour qui sent très bon.', 'Et maintenant, encore de la musique.'], COUPEE = 'life-unlimited-radio-coupee';

export class Radio {
  on = true; private t = 4; private i = 0; private dit = false;
  constructor(private g: Game) { try { this.on = localStorage.getItem(COUPEE) !== '1'; } catch { /* rien */ } }
  bascule() { this.on = !this.on; this.g.sound.click(); if (!this.on && this.dit) this.g.voix.tais(); this.g.hud.toast(this.on ? 'Radio allumée' : 'Radio coupée'); try { localStorage.setItem(COUPEE, this.on ? '0' : '1'); } catch { /* rien */ } }
  /** Volume de la musique dans l'habitacle. */ get musique() { return this.on && this.g.cars.mine ? 0.45 : 0; }
  update(dt: number) {
    const g = this.g; if (!this.on || !g.cars.mine || g.mode !== 'play') { if (this.dit) { this.dit = false; g.voix.tais(); } this.t = 4; return; }
    if ((this.t -= dt) > 0) return; this.t = 30 + Math.random() * 25; if (g.chat.ouvert || g.tel.ouvert || g.voix.parlant) return;
    const d = g.clock.day, h = g.clock.hour, k = this.i++, texte = k % 3 === 0 ? `Radio Tilleuls ! ${g.clock.dayName}, il est ${Math.floor(h)} heures. ${g.meteo.degres(d, h)} degrés, ${NOMS[g.meteo.maintenant(d, h)].toLowerCase()}.` : INFOS[(d + k) % INFOS.length];
    this.dit = g.voix.annonce({ id: 'radio', pitch: 150, femme: false }, texte);
  }
}
