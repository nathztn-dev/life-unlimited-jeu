// Le temps du jeu : 1 minute du jeu = 1 seconde réelle (une journée = 24 minutes).
export class Clock {
  minutes = 7 * 60 + 30; // minutes depuis le jour 0
  speed = 1;
  get hour() { return (this.minutes / 60) % 24; }
  get day() { return Math.floor(this.minutes / 1440) + 1; }
  get label() {
    const h = Math.floor(this.hour), m = Math.floor(this.minutes % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  get dayName() { return ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'][(this.day - 1) % 7]; }
  update(dt: number) { this.minutes += dt * this.speed; }
}
