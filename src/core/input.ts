// Clavier + souris. On lit la POSITION des touches : ça marche donc en ZQSD (AZERTY) comme en WASD (QWERTY).
export class Input {
  down = new Set<string>();
  private pressed = new Set<string>();
  mouseX = 0; mouseY = 0; wheel = 0;
  enabled = false;
  locked = false;
  private dragging = false;
  sensitivity = 1;
  onLockLost: () => void = () => {};

  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code) && this.enabled) e.preventDefault();
      if (!e.repeat) { this.down.add(e.code); this.pressed.add(e.code); }
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
    el.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (!this.locked) { this.lock(); this.dragging = true; return; }
      this.pressed.add('Mouse' + e.button); this.down.add('Mouse' + e.button); this.since = e.timeStamp; this.lasted = -1;
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mouseup', (e) => { this.dragging = false; this.down.delete('Mouse' + e.button); this.lasted = e.timeStamp - this.since; });
    addEventListener('mousemove', (e) => {
      if (!this.enabled || (!this.locked && !this.dragging)) return;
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
  lock() { try { (this.el.requestPointerLock() as unknown as Promise<void>)?.catch?.(() => {}); } catch { /* souris libre : on tourne en glissant */ } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  private since = 0; private lasted = -1;
  /** Durée réelle du clic (en ms), même si l'image met du temps à s'afficher. */
  get clickMs() { return this.lasted >= 0 ? this.lasted : performance.now() - this.since; }
  hit(code: string) { return this.enabled && this.pressed.has(code); }
  hitRaw(code: string) { return this.pressed.has(code); }
  is(...codes: string[]) { return this.enabled && codes.some((c) => this.down.has(c)); }
  endFrame() { this.pressed.clear(); this.mouseX = this.mouseY = this.wheel = 0; }
}
