// Jouer au doigt : pouce gauche pour marcher ou tourner, pouce droit pour regarder, et des boutons qui changent selon ce qu'on peut faire (les mêmes aides qu'au clavier).
import * as THREE from 'three';
import { TACTILE } from '../core/mobile';
import type { Contexte } from '../core/manette';
import type { Game } from '../game';
import type { Interactable } from '../world/things';

const MARCHE: Contexte[] = ['pied', 'porte', 'telephone', 'peche', 'assis'], VOLANT: Contexte[] = ['volant', 'telvolant', 'jet', 'glisse', 'sousmarin'], DEVANT: Contexte[] = ['devant', 'douche'];
const CODES: Record<string, string> = { Clic: 'Mouse0', 'Clic maintenu': 'Mouse0', Maintenir: 'Mouse0', Appuyer: 'Mouse0', Relâcher: 'Mouse0', Relâche: 'Mouse0', 'Clic droit': 'Mouse2', Espace: 'Space', Maj: 'ShiftLeft', Entrée: 'Enter' };
const R = 50; // rayon du pouce gauche, en points
const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONES = {
  radio: svg('<path d="M4 9h16v10H4zM6 9 17 4"/><circle cx="9" cy="14" r="2.200"/><path d="M14 12h3M14 16h3"/>'),
  parler: svg('<path d="M4 5h16v11H9l-5 4z"/>'), sortir: svg('<path d="M14 4H6v16h8M10 12h11M17 8l4 4-4 4"/>'),
  vol: svg('<path d="M2.500 13.500 21.500 4l-5 16.500-4.500-6.500z"/><path d="M12 14 21.500 4"/>'), pause: svg('<path d="M8 5v14M16 5v14"/>'), tel: svg('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>'),
  saut: svg('<path d="M12 20V5M5.5 11 12 4.5l6.5 6.5"/>'), main: svg('<path d="M8 13V5.500a1.500 1.500 0 0 1 3 0V11m0-6.500v-1a1.500 1.500 0 0 1 3 0V11m0-6a1.500 1.500 0 0 1 3 0v7m0-4a1.500 1.500 0 0 1 3 0v6c0 4-3 7-7 7-3 0-4.500-1.500-6-4l-2.500-4.500c-.8-1.600 1.300-2.800 2.500-1.300L8 13"/>'), gaz: svg('<path d="M12 20V5M5.5 11 12 4.5l6.5 6.5"/>'), frein: svg('<path d="M12 4v15M5.5 13l6.5 6.5 6.5-6.5"/>'),
};
type Doigt = { role: 'stick' | 'regard' | 'bouton'; x: number; y: number; x0: number; y0: number; t: number; /** Dernier signe du doigt. */ vu: number; loin: boolean; code?: string; b?: HTMLElement; tient?: boolean };
type Vers = { p: THREE.Vector3; objet?: Interactable; n: number; k: number; avant: number; x: number; y: number; tenir?: number };

export class Tactile {
  readonly on = TACTILE; private el!: HTMLElement; private base!: HTMLElement; private pouce!: HTMLElement; private actions!: HTMLElement; private astuce!: HTMLElement; private B: Record<string, HTMLElement> = {}; private liste = new Map<string, HTMLElement>(); private doigts = new Map<number, Doigt>(); private vers: Vers | null = null; private X: Contexte = 'menu'; private pince = 0; private chat: HTMLElement | null = null;
  constructor(private g: Game) {
    if (!this.on) return; document.body.classList.add('tactile'); g.input.tactile = true;
    const d = document.createElement('div'); d.className = 'doigts'; d.innerHTML = `<div class="stick"><i></i></div><button data-t="carte" class="d-carte" aria-label="Carte"></button><div class="d-haut"><button data-t="radio" aria-label="Radio" hidden>${ICONES.radio}</button><button data-t="tel" aria-label="Téléphone">${ICONES.tel}</button><button data-t="pause" aria-label="Pause">${ICONES.pause}</button></div><p class="d-astuce"></p><div class="d-actions"></div><button data-t="vol" class="d-vol" aria-label="Voler" hidden>${ICONES.vol}</button><button data-t="agir" class="d-agir" aria-label="Action"><span></span><i>${ICONES.main}</i></button><button data-t="saut" data-c="Space" class="d-rond d-saut" aria-label="Sauter">${ICONES.saut}</button><button data-t="gaz" data-c="KeyW" class="d-rond d-gaz" aria-label="Avancer">${ICONES.gaz}</button><button data-t="frein" data-c="KeyS" class="d-rond d-frein" aria-label="Freiner ou reculer">${ICONES.frein}</button>`;
    document.body.append(d); this.el = d; this.base = d.querySelector('.stick')!; this.pouce = this.base.querySelector('i')!; this.actions = d.querySelector('.d-actions')!; this.astuce = d.querySelector('.d-astuce')!; d.querySelectorAll<HTMLElement>('[data-t]').forEach((b) => (this.B[b.dataset.t!] = b));
    // Sans ça, le navigateur imite une souris, zoome ou fait défiler la page
    for (const e of ['touchstart', 'touchmove', 'touchend'] as const) d.addEventListener(e, (k) => { if (k.cancelable) k.preventDefault(); if (e === 'touchend' && (k.target as HTMLElement).closest?.('[data-c="Enter"]')) this.ecrit(); }, { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault()); addEventListener('contextmenu', (e) => e.preventDefault());
    d.addEventListener('pointerdown', (e) => this.pose(e)); d.addEventListener('pointermove', (e) => this.bouge(e)); d.addEventListener('pointerup', (e) => this.leve(e)); d.addEventListener('pointercancel', (e) => this.leve(e, true)); addEventListener('blur', () => this.lacheTout());
    // Plus aucun doigt sur l'écran : tout est relâché, même si l'iPhone a oublié de le dire
    for (const t of ['touchend', 'touchcancel'] as const) document.addEventListener(t, (e) => { if (!e.touches.length && this.doigts.size) setTimeout(() => this.lacheTout(), 0); }, { passive: true });
    this.tourne(); this.grandeCarte(); this.telephone();
  }

  // ---------- Plein écran, sens du téléphone ----------
  /** À appeler pendant un appui : plein écran, téléphone couché (Android ; l'iPhone ne le permet pas). */
  plein() { if (!this.on) return; const e = document.documentElement, tourne = () => void (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.('landscape')?.catch(() => {}); try { if (!document.fullscreenElement && e.requestFullscreen) void e.requestFullscreen({ navigationUI: 'hide' }).then(tourne).catch(() => {}); else tourne(); } catch { /* pas de plein écran ici */ } }
  private tourne() {
    const t = document.createElement('div'); t.className = 'd-tourne'; t.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="20" y="8" width="24" height="44" rx="4"/><path d="M52 34a22 22 0 0 1-14 22M38 56l7 2M38 56l3-7"/></svg><p>Tourne ton téléphone</p><small>S’il ne pivote pas, désactive le verrouillage de la rotation.</small>'; document.body.append(t); t.onclick = () => this.plein();
    const debout = matchMedia('(orientation: portrait)'), voit = () => { if (debout.matches && this.g.mode === 'play' && !this.g.chat.ouvert) this.g.pause(); for (const ms of [120, 500]) setTimeout(() => dispatchEvent(new Event('resize')), ms); }; debout.addEventListener('change', voit);
  }

  // ---------- Les doigts ----------
  private pose(e: PointerEvent) {
    // L'iPhone perd parfois un doigt (notification, geste système) sans prévenir : le premier doigt d'un nouvel appui efface les anciens
    if (e.isPrimary && this.doigts.size) this.lacheTout(); const gauche = e.clientX < innerWidth * 0.45; if (gauche) for (const [id, k] of this.doigts) if (k.role === 'stick' && performance.now() - k.vu > 700) { this.doigts.delete(id); this.lacheStick(); }
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'), D: Doigt = { role: 'regard', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), vu: performance.now(), loin: false }; try { this.el.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ } this.vers = null;
    if (b) { D.role = 'bouton'; D.b = b; b.classList.add('bas'); const c = b.dataset.c; if (c && c !== 'Enter') { D.code = c; this.g.input.enfonce(c); } else if (b.dataset.m) this.g.input.wheel += +b.dataset.m; }
    else if (!DEVANT.includes(this.X) && this.X !== 'prise' && gauche && ![...this.doigts.values()].some((k) => k.role === 'stick')) { D.role = 'stick'; const bx = Math.max(R * 0.7, e.clientX), by = Math.min(innerHeight - R * 0.7, e.clientY); /* jamais collé au bord : sinon on ne peut plus aller à gauche ni reculer */ D.x0 = bx; D.y0 = by; this.base.style.left = bx + 'px'; this.base.style.top = by + 'px'; this.base.classList.add('on'); this.pouce.style.transform = ''; }
    this.doigts.set(e.pointerId, D); this.pince = 0;
  }
  private bouge(e: PointerEvent) {
    const D = this.doigts.get(e.pointerId); if (!D) return; D.vu = performance.now(); const dx = e.clientX - D.x, dy = e.clientY - D.y; D.x = e.clientX; D.y = e.clientY; if (Math.hypot(D.x - D.x0, D.y - D.y0) > 9) D.loin = true;
    if (D.role === 'stick') { this.pousse(D); return; } if (D.role !== 'regard' || !D.loin) return;
    const V = [...this.doigts.values()].filter((k) => k.role === 'regard'); if (V.length === 2) { const l = Math.hypot(V[0].x - V[1].x, V[0].y - V[1].y); if (!this.pince) this.pince = l; else if (Math.abs(l - this.pince) > 22) { this.g.input.wheel += l > this.pince ? -1 : 1; this.pince = l; } return; }
    const I = this.g.input, k = DEVANT.includes(this.X) ? 1.5 : this.g.hud.vise ? 1.7 : 2.6; I.mouseX += dx * k; I.mouseY += dy * k * 0.85;
  }
  private leve(e: PointerEvent, coupe = false) {
    const D = this.doigts.get(e.pointerId); if (!D) return; this.doigts.delete(e.pointerId); this.pince = 0; const I = this.g.input;
    if (D.role === 'stick') { this.base.classList.remove('on', 'court'); this.lacheStick(); return; } if (D.code) I.relache(D.code); D.b?.classList.remove('bas'); if (D.tient) I.relache('Mouse0'); if (coupe) return;
    if (D.role === 'bouton') { this.appuie(D.b!.dataset.t ?? ''); return; } if (!D.loin && !D.tient && performance.now() - D.t < 350) this.touche(D.x, D.y);
  }
  private lacheStick() { const I = this.g.input; I.stick.x = I.stick.z = I.contre = 0; if (this.court) { this.court = false; I.relache('ShiftLeft'); } }
  private court = false;
  private pousse(D: Doigt) {
    const I = this.g.input, X = this.X; { const u = D.x - D.x0, v = D.y - D.y0, k = Math.hypot(u, v), max = R * 1.6; if (k > max) { D.x0 += u * (1 - max / k); D.y0 += v * (1 - max / k); this.base.style.left = D.x0 + 'px'; this.base.style.top = D.y0 + 'px'; } } /* le joystick suit le pouce : demi-tour immédiat */ const dx = D.x - D.x0, dy = D.y - D.y0, l = Math.hypot(dx, dy), m = Math.min(l, R) / (l || 1); this.pouce.style.transform = `translate(${(dx * m).toFixed(1)}px, ${(dy * m).toFixed(1)}px)`; let x = (dx * m) / R, z = (dy * m) / R; if (Math.hypot(x, z) < 0.14) x = z = 0;
    const marche = MARCHE.includes(X), volant = VOLANT.includes(X); I.stick.x = volant ? Math.sign(x) * Math.abs(x) ** 1.4 : marche ? x : 0; I.stick.z = marche ? z : 0; I.contre = X === 'ligne' ? x : 0;
    const court = marche && l > R * 1.45; if (court !== this.court) { this.court = court; if (court) I.enfonce('ShiftLeft'); else I.relache('ShiftLeft'); this.base.classList.toggle('court', court); }
  }
  private lacheTout() { const I = this.g.input; for (const D of this.doigts.values()) { if (D.code) I.relache(D.code); if (D.tient) I.relache('Mouse0'); D.b?.classList.remove('bas'); } this.doigts.clear(); this.base.classList.remove('on', 'court'); this.lacheStick(); this.vers = null; }
  private appuie(t: string) { const g = this.g, I = g.input; if (t === 'pause') { if (g.mode === 'play') g.pause(); } else if (t === 'vol') { if (g.mode === 'play' && !g.jobs.on && !g.focus) g.player.envol(); } else if (t === 'radio') { if (g.cars.mine) g.radio.bascule(); } else if (t === 'carte' || t === 'tel') { const c = { carte: 'KeyM', tel: 'KeyT' }[t]; I.enfonce(c); I.relache(c); } }
  /** Écrire à quelqu'un : tout de suite, pendant l'appui, sinon l'iPhone n'ouvre pas son clavier. */
  private ecrit() { const g = this.g, n = g.chat.vise ?? g.chat.proche; if (n && g.mode === 'play' && !g.chat.ouvert && !g.player.ride) g.chat.ouvre(n); }

  // ---------- Toucher une chose directement ----------
  private rayon(x: number, y: number) { const c = this.g.view.camera; return new THREE.Vector3((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).unproject(c).sub(c.position).normalize(); }
  /** Ce qu'on a sous le doigt quand on est devant une feuille, une carte ou un plan de travail. */
  private point(x: number, y: number) { const o = this.g.view.camera.position, d = this.rayon(x, y), h = this.g.school.feuille, l = h !== null && d.y < -0.05 ? (h - o.y) / d.y : 0.45; return o.clone().addScaledVector(d, l); }
  private touche(x: number, y: number) {
    const g = this.g, X = this.X, c = g.view.camera; if (g.chat.ouvert) return; if (DEVANT.includes(X)) { this.vers = { p: this.point(x, y), n: 0, k: 0.5, avant: 1e9, x: 0, y: 0 }; return; } if (X !== 'pied' && X !== 'assis') return;
    const v = new THREE.Vector3(); let best: Interactable | undefined, d0 = 64; for (const t of g.things.list) { if (Math.hypot(t.pos.x - g.player.pos.x, t.pos.z - g.player.pos.z) > (t.reach ?? 1.7) + 0.3 || Math.abs(t.pos.y - g.player.pos.y - 0.9) > 1.7) continue; v.copy(t.pos).project(c); if (v.z > 1) continue; const d = Math.hypot((v.x * 0.5 + 0.5) * innerWidth - x, (0.5 - v.y * 0.5) * innerHeight - y); if (d < d0 && t.label()) { d0 = d; best = t; } }
    if (best) this.vers = { p: best.pos, objet: best, n: 0, k: 0.5, avant: 1e9, x: 0, y: 0 };
  }
  /** Le regard glisse jusqu'à ce qu'on a touché, puis on appuie. */
  private glisse() {
    const V = this.vers, I = this.g.input; if (!V) return; const v = V.p.clone().project(this.g.view.camera), dx = v.x * innerWidth * 0.5, dy = -v.y * innerHeight * 0.5, d = Math.hypot(dx, dy); V.n++;
    const appuie = () => { I.enfonce('Mouse0'); const D = V.tenir !== undefined ? this.doigts.get(V.tenir) : undefined; if (D) D.tient = true; else I.relache('Mouse0'); this.vers = null; };
    if (V.objet ? this.g.target === V.objet : d < 5) { appuie(); return; } if (V.n > 45 || v.z > 1) { if (!V.objet && d < 30) appuie(); this.vers = null; return; }
    if (dx * V.x + dy * V.y < 0) V.k *= 0.5; else if (d > V.avant * 0.75) V.k = Math.min(5, V.k * 1.25); V.avant = d; V.x = dx; V.y = dy; I.mouseX += dx * V.k; I.mouseY += dy * V.k;
  }

  // ---------- À chaque image, avant le jeu ----------
  lit() {
    if (!this.on) return; const g = this.g, X = g.contexte, H = g.hud, C = !!g.chat.ouvert, film = H.root.classList.contains('film'), vu = g.mode === 'play' && !film; if (X !== this.X) { this.X = X; this.base.classList.toggle('volant', VOLANT.includes(X)); for (const D of this.doigts.values()) if (D.role === 'stick') this.pousse(D); }
    if (vu !== this.el.classList.contains('on')) { this.el.classList.toggle('on', vu); if (!vu) this.lacheTout(); } if (C !== !!this.chat) this.ecriture(C); if (C) this.cadre(); if (!vu) return;
    const montre = (k: string, v: boolean) => { const b = this.B[k]; if (b.hidden === v) { b.hidden = !v; if (!v) for (const D of this.doigts.values()) if (D.b === b && D.code) { g.input.relache(D.code); D.code = undefined; } } }, V = VOLANT.includes(X), tel = g.tel.ouvert, devant = DEVANT.includes(X); document.body.classList.toggle('d-tel', tel && !g.tel.vise); this.el.classList.toggle('d-devant', devant || X === 'prise' || C);
    // En voiture, le même gros bouton sert à sortir (quand on est arrêté)
    const conduit = V && g.hud.liste.some(([k]) => k === 'E'), pied = X === 'pied' || X === 'porte' || X === 'assis' || X === 'peche', agit = !C && !tel && (pied || conduit); this.el.classList.toggle('d-pied', agit && pied); this.el.classList.toggle('d-conduit', agit && conduit); montre('agir', agit); montre('saut', !C && !tel && (X === 'pied' || X === 'porte')); montre('vol', g.settings.superman === 'oui' && !C && !tel && !devant && X !== 'prise' && X !== 'ligne'); this.B.vol.classList.toggle('on', g.player.vole); this.el.classList.toggle('d-volant', g.player.vole); montre('gaz', V); montre('frein', V); this.B.tel.classList.toggle('neuf', g.tel.nonLus > 0); montre('tel', !C && !devant && !tel); montre('radio', !C && !tel && !!g.cars.mine); this.B.radio.classList.toggle('coupee', !g.radio.on); montre('carte', !C && !devant && !tel); this.boutons(C, tel);
    for (const [id, D] of this.doigts) if (D.role === 'regard' && devant && !D.loin && !D.tient && !this.vers && performance.now() - D.t > 230) { D.t = 1e12; this.vers = { p: this.point(D.x, D.y), n: 0, k: 0.5, avant: 1e9, x: 0, y: 0, tenir: id }; }
    this.glisse();
  }
  /** Les boutons d'action : ceux que le jeu propose à cet instant. */
  private boutons(chat: boolean, tel: boolean) {
    const g = this.g, L = new Map<string, [string, string]>(), aide: string[] = [], but = g.target, met = (c: string, t: string, m = '') => { if (!L.has(c)) L.set(c, [t, m]); };
    if (!chat) {
      if (but && !g.focus && !g.player.ride && !(g.player.held && but.id.startsWith('objet-'))) { const t = but.label(); if (t) met('Mouse0', t, but.on?.heavy ? 'maintiens : soulever' : ''); } else if (g.hud.vise && !g.focus && !g.player.held && !g.player.ride && !tel && !g.house.bath.on) met('Mouse0', 'Soulever');
      for (const [k, t] of g.hud.liste) { if (k === 'R') continue; if (k === 'Molette') { met('+', '+'); met('-', '−'); } else if (k.startsWith('Clic sur ')) aide.push(`Touche ${k.slice(9)} : ${t.toLowerCase()}`); else if (k === 'Z Q S D' || !k || (g.contexte === 'glisse' && 'ZQ DS'.includes(k))) { if (!k) aide.push(t); } else met(CODES[k] ?? 'Key' + k, t); }
      // Quelqu'un en vue : le gros bouton ouvre directement la discussion (clavier ou micro)
      g.chat.vise = but && but.label()?.startsWith('Parler ') && !g.player.held && !g.player.ride && !g.focus ? g.chat.parleur(but.pos) : null;
      if (g.chat.vise) { L.delete('Mouse0'); L.delete('KeyE'); L.delete('Enter'); met('Enter', 'Parler'); } else if (this.el.classList.contains('d-pied') && L.has('Mouse0')) L.delete('Enter');
      // Le téléphone ouvert a sa barre en bas et sa flèche retour : des boutons à côté seulement pour l'appareil photo
      if (tel) { if (g.tel.vise) met('KeyT', 'Ranger le téléphone'); else { L.delete('KeyT'); L.delete('Backspace'); } }
    }
    // Le gros bouton à la main : toujours au même endroit, il fait ce que vise le point au centre
    if (this.el.classList.contains('d-pied') || this.el.classList.contains('d-conduit')) { const a = this.B.agir, c = ['Mouse0', 'KeyE', 'Enter'].find((k) => L.has(k)), [t, m] = (c && L.get(c)) || ['', '']; if (c) L.delete(c); const tient = [...this.doigts.values()].some((D) => D.b === a); if (!tient) { if (c) a.dataset.c = c; else delete a.dataset.c; } const prix = t.includes('€') ? t : '', image = c === 'Enter' ? 'parler' : c === 'KeyE' && this.el.classList.contains('d-conduit') ? 'sortir' : c === 'KeyE' && g.player.state !== 'free' ? 'saut' : 'main', cle = prix + '|' + image; a.setAttribute('aria-label', t || m || 'Action'); if (a.dataset.v !== cle) { a.dataset.v = cle; a.querySelector('span')!.textContent = prix; a.querySelector('i')!.innerHTML = ICONES[image]; } a.classList.toggle('vide', !c); }
    for (const [c, b] of this.liste) if (!L.has(c)) { for (const D of this.doigts.values()) if (D.b === b && D.code) { g.input.relache(D.code); D.code = undefined; } b.remove(); this.liste.delete(c); }
    let i = 0; for (const [c, [t, m]] of L) { let b = this.liste.get(c); if (!b) { b = document.createElement('button'); if (c === '+' || c === '-') { b.dataset.m = c === '+' ? '-1' : '1'; b.className = 'zoom'; b.setAttribute('aria-label', c === '+' ? 'Zoomer' : 'Dézoomer'); } else b.dataset.c = c; this.actions.append(b); this.liste.set(c, b); } const cle = t + '|' + m; if (b.dataset.v !== cle) { b.dataset.v = cle; b.textContent = t; if (m) { const s = document.createElement('small'); s.textContent = m; b.append(s); } } b.classList.toggle('fort', c === 'Mouse0'); const o = c === 'Mouse0' ? '-1' : String(i); if (b.style.order !== o) b.style.order = o; i++; }
    const a = aide.join('  ·  '); if (this.astuce.textContent !== a) this.astuce.textContent = a;
  }

  // ---------- Écrire, téléphone, grande carte ----------
  /** La fenêtre de discussion prend la hauteur laissée par le clavier. */
  private ecriture(v: boolean) { if (!v) { this.chat = null; scrollTo(0, 0); return; } this.chat = document.querySelector<HTMLElement>('.chat'); }
  private cadre() { const c = this.chat, v = visualViewport; if (!c || !v) return; const t = `${Math.round(v.height)}px`, o = `${Math.round(v.offsetTop)}px`; if (c.style.getPropertyValue('--vh') !== t) { c.style.setProperty('--vh', t); const f = c.querySelector('.fil')!; f.scrollTop = 1e6; } if (c.style.getPropertyValue('--vt') !== o) c.style.setProperty('--vt', o); }

  private telephone() {
    let y0 = 0, s0 = 0, loin = false, id = -1; const T = () => document.querySelector<HTMLElement>('.tel')!, corps = () => T().querySelector<HTMLElement>('.corps');
    addEventListener('pointerdown', (e) => { if (!this.g.tel?.ouvert || !(e.target as HTMLElement).closest?.('.tel')) return; id = e.pointerId; y0 = e.clientY; s0 = corps()?.scrollTop ?? 0; loin = false; });
    addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; if (Math.abs(e.clientY - y0) > 8) loin = true; const c = corps(); if (loin && c) c.scrollTop = s0 + y0 - e.clientY; });
    addEventListener('pointerup', (e) => { if (e.pointerId !== id) return; id = -1; if (loin || !this.g.tel.ouvert) return; const el = document.elementFromPoint(e.clientX, e.clientY), nav = el?.closest<HTMLElement>('[data-nav]'); if (nav) { this.g.tel.navigue(nav.dataset.nav!); return; } const l = el?.closest('[data-i]'); if (l) this.g.tel.touche([...T().querySelectorAll('[data-i]')].indexOf(l)); }); addEventListener('pointercancel', () => (id = -1));
  }
  /** Grande carte : un doigt pour la déplacer, deux pour zoomer, un appui pour choisir. */
  private grandeCarte() {
    const D = new Map<number, [number, number]>(); let l0 = 0; const P = () => document.querySelector<HTMLElement>('.grandecarte')!;
    queueMicrotask(() => { const f = document.createElement('button'); f.className = 'd-ferme'; f.textContent = 'Fermer'; const pose = () => { const p = P(); if (!p) { setTimeout(pose, 300); return; } p.append(f); for (const t of ['mousedown', 'mouseup'] as const) f.addEventListener(t, (e) => e.stopPropagation()); f.onclick = () => this.g.fermeCarte();
      const c = p.querySelector('canvas')!; c.addEventListener('pointerdown', (e) => { D.set(e.pointerId, [e.clientX, e.clientY]); l0 = 0; }); c.addEventListener('pointermove', (e) => { const a = D.get(e.pointerId); if (!a) return; const C = this.g.carte; if (D.size === 1) C.glisse(a[0] - e.clientX, a[1] - e.clientY); D.set(e.pointerId, [e.clientX, e.clientY]); if (D.size === 2) { const [u, v] = [...D.values()], l = Math.hypot(u[0] - v[0], u[1] - v[1]); if (!l0) l0 = l; C.zoome(Math.log(l / l0) / Math.log(1.18), (u[0] + v[0]) / 2, (u[1] + v[1]) / 2); l0 = l; } });
      for (const t of ['pointerup', 'pointercancel'] as const) addEventListener(t, (e) => { D.delete(e.pointerId); l0 = 0; }); }; pose(); });
  }
  /** Messages qui parlent du clavier ou de la souris. */
  mots(t: string) {
    return t.replace('Garde le clic appuyé', 'Garde le bouton appuyé').replace('garde le clic appuyé', 'garde le bouton appuyé').replace('Garde le clic et', 'Garde le doigt appuyé et').replace('mord : clique', 'mord : appuie').replace('et clique sur la boucle', 'et touche la boucle').replace('et clique', 'et appuie').replace('Appuie encore sur E pour rendre', 'Appuie encore pour rendre').replace('Maj pour descendre, Espace pour remonter. Regarde partout avec la souris.', 'Des boutons pour monter et descendre. Regarde partout avec le pouce droit.')
      .replace(' (Espace)', '').replace(' (Échap)', '').replace('Z pour avancer, S pour freiner ou reculer. Molette : vue du conducteur.', 'Pouce gauche pour tourner, les deux flèches pour avancer et freiner. Pince l’écran pour changer la vue.');
  }
}
