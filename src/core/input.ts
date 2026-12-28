// Clavier + souris (la manette passe aussi par ici : voir manette.ts). On lit la POSITION des touches : ça marche donc en ZQSD (AZERTY) comme en WASD (QWERTY).
export class Input {
  down = new Set<string>();
  private pressed = new Set<string>();
  mouseX = 0; mouseY = 0; wheel = 0;
  enabled = false;
  locked = false;
  private dragging = false;
  sensitivity = 1;
  /** Manette : stick gauche (x vers la droite, z vers l'arrière) et gâchettes, de −1 à 1. */ stick = { x: 0, z: 0, gaz: 0 };
  /** Manette, ligne à l'eau : stick gauche poussé à gauche (−1) ou à droite (1), pour contrer le poisson. */ contre = 0;
  /** Manette : vitesse du stick droit qu'on fait tourner (tours par seconde), pour mouliner. */ moulin = 0;
  /** On vient de se servir du clavier ou de la souris. */ onClavier: () => void = () => {};
  /** Fait vibrer la manette : moteur lourd, moteur léger (0 à 1), durée en ms. */ vibre: (fort: number, doux: number, ms: number) => void = () => {};
  onLockLost: () => void = () => {};

  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => {
      if ((e.target instanceof HTMLInputElement && e.target.type === 'text') || (e.target as HTMLElement)?.closest?.('[data-ecran]')) return; // on écrit dans le chat : le jeu n'écoute pas
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code) && this.enabled) e.preventDefault();
      this.onClavier(); if (!e.repeat) { this.down.add(e.code); this.pressed.add(e.code); }
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
    el.addEventListener('mousedown', (e) => {
      this.onClavier(); if (!this.enabled) return;
      if (!this.locked) { this.lock(); this.dragging = true; return; }
      this.pressed.add('Mouse' + e.button); this.down.add('Mouse' + e.button); this.since = e.timeStamp; this.lasted = -1;
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mouseup', (e) => { this.dragging = false; this.down.delete('Mouse' + e.button); this.lasted = e.timeStamp - this.since; });
    addEventListener('mousemove', (e) => {
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) this.onClavier(); if (!this.enabled || (!this.locked && !this.dragging)) return;
      // Certains navigateurs envoient parfois un saut énorme : on le limite.
      this.mouseX += Math.max(-150, Math.min(150, e.movementX));
      this.mouseY += Math.max(-150, Math.min(150, e.movementY));
    });
    el.addEventListener('wheel', (e) => { if (this.enabled) { this.wheel += Math.sign(e.deltaY); e.preventDefault(); } }, { passive: false });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === el;
      if (was && !this.locked && this.enabled) this.onLockLost();
    });
  }
  /** On joue au doigt : pas de souris à capturer. */ tactile = false;
  lock() { if (this.tactile) return; try { (this.el.requestPointerLock() as unknown as Promise<void>)?.catch?.(() => {}); } catch { /* souris libre : on tourne en glissant */ } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  private since = 0; private lasted = -1;
  /** Durée réelle du clic (en ms), même si l'image met du temps à s'afficher. */
  get clickMs() { return this.lasted >= 0 ? this.lasted : performance.now() - this.since; }
  /** Touche enfoncée ou relâchée par la manette. */
  enfonce(c: string) { this.pressed.add(c); this.down.add(c); if (c.startsWith('Mouse')) { this.since = performance.now(); this.lasted = -1; } }
  relache(c: string) { this.down.delete(c); if (c.startsWith('Mouse')) this.lasted = performance.now() - this.since; }
  /** Les flèches font marcher ou conduire (faux quand le téléphone les utilise). */ fleches = true;
  private duo(a: string[], b: string[]) { if (!this.fleches) { a = a.slice(0, 1); b = b.slice(0, 1); } return (this.is(...a) ? 1 : 0) - (this.is(...b) ? 1 : 0); }
  /** Où l'on veut aller : x vers la droite, z vers l'arrière, longueur k de 0 à 1. */
  get marche() { let x = this.duo(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']), z = this.duo(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']); if (x || z) return { x, z, k: 1 }; if (!this.enabled) return { x: 0, z: 0, k: 0 }; ({ x, z } = this.stick); return { x, z, k: Math.min(1, Math.hypot(x, z)) }; }
  /** Conduite : 1 accélère, −1 freine ou recule. */ get gaz() { return this.duo(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']) || (this.enabled ? this.stick.gaz : 0); }
  /** Conduite : 1 tourne à gauche. */ get volant() { return this.duo(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']) || (this.enabled ? -this.stick.x : 0); }
  /** Le regard bouge (ou regarde derrière) : la caméra ne se recentre pas. */ get regarde() { return !!this.mouseX || !!this.mouseY || this.is('KeyC'); }
  hit(code: string) { return this.enabled && this.pressed.has(code); }
  hitRaw(code: string) { return this.pressed.has(code); }
  is(...codes: string[]) { return this.enabled && codes.some((c) => this.down.has(c)); }
  endFrame() { this.pressed.clear(); this.mouseX = this.mouseY = this.wheel = 0; }
}
