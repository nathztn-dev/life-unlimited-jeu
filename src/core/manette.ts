// Manette PS5, PS4 ou Xbox, disposition par défaut de GTA 6 : stick gauche bouger, clic du stick gauche courir ou klaxon, ✕ / A sauter ou frein à main,
// △ / Y interagir, gâchettes accélérer et freiner, clic du stick droit regarder derrière, croix bas + □ / X changer de vue. Pêche : R2 lancer, stick droit qu'on tourne pour mouliner.
import type { Input } from './input';

/** Ce que fait le joueur : la même touche n'a pas le même rôle partout. */
export type Contexte = 'rien' | 'menu' | 'carte' | 'pied' | 'porte' | 'assis' | 'volant' | 'jet' | 'glisse' | 'sousmarin' | 'telephone' | 'telvolant' | 'devant' | 'douche' | 'peche' | 'ligne' | 'prise';
export type Marque = 'ps' | 'xbox';
type Code = string;
// Numéros du standard : 0 ✕/A, 1 ◯/B, 2 □/X, 3 △/Y, 4 L1, 5 R1, 6 L2, 7 R2, 8 Create/View, 9 Options/Menu, 10 et 11 clics des sticks, 12 à 15 croix (haut, bas, gauche, droite), 17 pavé tactile
const TOUCHES: Record<Contexte, Record<number, Code[]>> = {
  rien: {}, menu: {},
  carte: { 0: ['Mouse0'], 1: ['KeyM'], 2: ['Mouse2'], 3: ['KeyM'] },
  pied: { 12: ['KeyT'], 0: ['Space'], 2: ['KeyF'], 3: ['KeyE'], 7: ['Mouse0'] },
  porte: { 12: ['KeyT'], 0: ['Space'], 2: ['KeyF'], 3: ['KeyE'], 4: ['KeyR'], 7: ['Mouse2'] },
  assis: { 12: ['KeyT'], 0: ['KeyP'], 1: ['KeyE'], 2: ['KeyF'], 3: ['KeyE'], 7: ['Mouse0'] },
  volant: { 12: ['KeyT'], 0: ['Space'], 1: ['KeyF'], 3: ['KeyE'], 10: ['KeyH'] },
  jet: { 12: ['KeyT'], 3: ['KeyE'] },
  glisse: { 12: ['KeyT'], 0: ['Space'], 1: ['KeyP'], 3: ['KeyE'] },
  sousmarin: { 12: ['KeyT'], 0: ['Space'], 1: ['KeyF'], 3: ['KeyE'], 5: ['ShiftLeft'] },
  telephone: { 0: ['Enter'], 1: ['Backspace'], 2: ['KeyT'], 3: ['KeyR'], 7: ['Enter'], 12: ['ArrowUp'], 13: ['ArrowDown'], 14: ['ArrowLeft'], 15: ['ArrowRight'] },
  telvolant: { 0: ['Enter'], 1: ['Backspace'], 2: ['KeyT'], 12: ['ArrowUp'], 13: ['ArrowDown'], 14: ['ArrowLeft'], 15: ['ArrowRight'] },
  devant: { 0: ['Mouse0', 'Space'], 1: ['KeyE', 'KeyF'], 2: ['Mouse2'], 3: ['KeyE'], 7: ['Mouse0'] },
  douche: { 0: ['Mouse0'], 1: ['KeyF'], 2: ['Mouse2'], 3: ['KeyE'], 7: ['Mouse0'] },
  peche: { 0: ['Space'], 1: ['KeyE'], 3: ['KeyE'], 7: ['Mouse0'] },
  ligne: { 1: ['KeyE'], 7: ['Mouse0'] },
  prise: { 0: ['Mouse0'], 1: ['Mouse2'], 3: ['Mouse0'], 7: ['Mouse0'] },
};
const PARTOUT: Record<number, Code[]> = { 8: ['KeyV'], 9: ['Escape'], 11: ['KeyC'], 17: ['KeyV'] };
const NOMS: Record<Marque, string[]> = { ps: ['✕', '◯', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3'], xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS'] };
/** Dessins des quatre boutons de la PlayStation. */
const FORMES = ['<path d="M5 5l10 10M15 5L5 15"/>', '<circle cx="10" cy="10" r="5.6"/>', '<path d="M5 5h10v10H5z"/>', '<path d="M10 4.4l6 10.4H4z"/>'], TEINTES = { ps: ['#8fb4f0', '#f08a85', '#e8a0cf', '#6fd0b4'], xbox: ['#8fd16a', '#f0807a', '#7ab2f2', '#f0cf5a'] };
const mort = (x: number, y: number, seuil: number): [number, number, number] => { const l = Math.hypot(x, y); if (l < seuil) return [0, 0, 0]; const k = Math.min(1, (l - seuil) / (0.96 - seuil)); return [(x / l) * k, (y / l) * k, k]; };
/** Navigateurs qui ne reconnaissent pas une manette PlayStation : on remet les boutons dans l'ordre du standard. */
const lire = (p: Gamepad) => {
  const B = p.buttons, A = p.axes, v = (i: number) => B[i]?.value ?? 0; if (p.mapping === 'standard' || !/054c|sony|dualsense|dualshock/i.test(p.id) || B.length < 13) return { b: B.map((x) => (x.pressed ? Math.max(x.value, 0.6) : x.value)), a: [A[0] ?? 0, A[1] ?? 0, A[2] ?? 0, A[3] ?? 0] };
  const b = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(v), h = A[9] ?? 9, d = h > 1.1 ? -1 : Math.round((h + 1) * 3.5); b.push(+(d === 7 || d === 0 || d === 1), +(d >= 3 && d <= 5), +(d >= 5 && d <= 7), +(d >= 1 && d <= 3), v(12), v(13)); return { b, a: [A[0] ?? 0, A[1] ?? 0, A[2] ?? 0, A[5] ?? 0] };
};

export class Manette {
  /** Manette en service (null = clavier et souris). */ marque: Marque | null = null; private avant: boolean[] = []; private tenus = new Map<number, Code[]>(); private course = false; private lache = 0; private angle: number | null = null; private pad: Gamepad | null = null; private repete = 0; /** Après avoir mouliné, le regard ne repart qu'une fois le stick lâché. */ private bloque = false; private vibreT = 0; private croix = false;
  constructor(private input: Input, private g: { contexte: () => Contexte; vise: () => boolean; menu: () => { racine: HTMLElement; retour: () => void; reprendre: () => void; onglet?: (d: number) => void } | null; perdue: () => void; change: () => void }) {
    input.onClavier = () => this.passe(null); input.vibre = (fort, doux, ms) => this.vibre(fort, doux, ms);
    addEventListener('gamepaddisconnected', (e) => { if (this.marque && (!this.pad || e.gamepad.index === this.pad.index)) { this.lacheTout(); this.passe(null); this.pad = null; g.perdue(); } });
  }
  private passe(m: Marque | null) { if (m === this.marque) return; this.marque = m; if (!m) this.lacheTout(); document.body.classList.toggle('manette', !!m); if (!m) this.vu?.classList.remove('vise'); this.g.change(); }
  private lacheTout() { const I = this.input; for (const c of this.tenus.values()) for (const k of c) I.relache(k); this.tenus.clear(); if (this.course) I.relache('ShiftLeft'); this.course = false; Object.assign(I.stick, { x: 0, z: 0, gaz: 0 }); I.moulin = I.contre = 0; this.avant = []; }
  private vibre(fort: number, doux: number, ms: number) { const t = performance.now(); if (!this.marque || t < this.vibreT) return; this.vibreT = t + ms * 0.8; try { void (this.pad?.vibrationActuator as unknown as { playEffect?: (n: string, o: object) => Promise<unknown> } | undefined)?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: fort, weakMagnitude: doux })?.catch(() => {}); } catch { /* cette manette ne vibre pas */ } }

  /** À chaque image, avant le jeu : lit la manette et la traduit en touches, sticks et regard. */
  lit(dt: number) {
    let P: Gamepad | null = null; try { for (const p of navigator.getGamepads?.() ?? []) if (p?.connected && (!P || (p.index === this.pad?.index))) P = p; } catch { return; } if (!P) return;
    const I = this.input, { b, a } = lire(P), G = mort(a[0], a[1], 0.16), D = mort(a[2], a[3], 0.12), bas = b.map((v) => v > 0.35), actif = bas.some((v, i) => v && !this.avant[i]) || G[2] > 0.35 || D[2] > 0.35; this.pad = P;
    if (actif) this.passe(/054c|sony|dualsense|dualshock|playstation|^wireless controller/i.test(P.id) ? 'ps' : 'xbox'); if (!this.marque) { this.avant = bas; return; }
    const X = this.g.contexte(), neuf = (i: number) => bas[i] && !this.avant[i], M = this.g.menu();
    // Boutons : on garde ce que chacun a enfoncé, même si le rôle change entre-temps
    for (const [i, L] of [...this.tenus]) if (!bas[i]) { L.forEach((k) => I.relache(k)); this.tenus.delete(i); }
    if (M) { this.navigue(M, neuf, bas, G, dt); if (D[1]) M.racine.scrollTop += D[1] * 1100 * dt; }
    else if (X !== 'rien') for (let i = 0; i < bas.length; i++) if (neuf(i)) { if (i === 10 && (X === 'pied' || X === 'porte' || X === 'telephone')) { this.course = !this.course; continue; } const L = i === 2 && bas[13] ? ['KeyV'] : TOUCHES[X][i] ?? PARTOUT[i]; if (L) { L.forEach((k) => I.enfonce(k)); this.tenus.set(i, L); } }
    // Croix bas toute seule : la grande carte (avec □ / X, c'est le changement de vue)
    if (neuf(13)) this.croix = /^(pied|porte|assis|volant|jet|glisse|sousmarin)$/.test(X); if (bas[13] && bas[2]) this.croix = false; if (this.croix && !bas[13]) { this.croix = false; if (!M) { I.enfonce('KeyM'); I.relache('KeyM'); } }
    // Courir : un clic, jusqu'à ce qu'on lâche le stick
    const marche = X === 'pied' || X === 'telephone' || X === 'porte' || X === 'peche' || X === 'assis', volant = X === 'volant' || X === 'telvolant' || X === 'jet' || X === 'glisse' || X === 'sousmarin'; this.lache = G[2] < 0.3 ? this.lache + dt : 0; if (this.course && (this.lache > 0.25 || !marche)) { this.course = false; I.relache('ShiftLeft'); } if (this.course) I.down.add('ShiftLeft');
    I.stick.x = marche || volant ? G[0] : 0; I.contre = X === 'ligne' ? G[0] : 0; I.stick.z = marche ? G[1] : 0; I.stick.gaz = volant ? (b[7] ?? 0) - (b[6] ?? 0) : 0; if (Math.abs(I.stick.gaz) < 0.05) I.stick.gaz = 0; if (volant) I.stick.x = Math.sign(G[0]) * Math.abs(G[0]) ** 1.4;
    // Stick droit : le regard, plus lent quand on vise quelque chose ; ligne à l'eau, c'est le moulinet
    if (X === 'ligne') this.bloque = true; else if (D[2] < 0.2) this.bloque = false; const tourne = X === 'ligne', u = Math.atan2(D[1], D[0]); let w = 0; if (tourne && D[2] > 0.45) { if (this.angle !== null) w = Math.abs(Math.atan2(Math.sin(u - this.angle), Math.cos(u - this.angle))) / (Math.PI * 2 * Math.max(dt, 0.004)); this.angle = u; } else this.angle = null; I.moulin += (w - I.moulin) * (1 - Math.exp(-dt * 7)); if (I.moulin < 0.01) I.moulin = 0;
    if (I.enabled && !this.bloque && !M && X !== 'rien') { let [x, y, k] = D; if (X === 'devant' || X === 'douche' || X === 'carte') { const s = mort(a[0] + a[2], a[1] + a[3], 0.14); [x, y, k] = s; } const v = 1500 * k ** 1.3 * dt * (this.g.vise() ? 0.5 : 1) * (X === 'devant' ? 0.75 : 1); if (k) { I.mouseX += (x / k) * v; I.mouseY += (y / k) * v * 0.72; } }
    // Croix haut et bas : zoom, quand on est devant un tableau ou une copie
    if (X === 'devant' || X === 'carte') { const s = +!!(bas[13] || (X === 'carte' && bas[6])) - +!!(bas[12] || (X === 'carte' && bas[7])); if (!s) this.repete = 0; else if ((this.repete -= dt) <= 0) { this.repete = 0.11; I.wheel += s; } }
    this.avant = bas;
  }

  // ---------- Menus ----------
  private vu: HTMLElement | null = null; private pasT = 0;
  /** Croix ou stick gauche pour se déplacer, ✕ / A pour valider, ◯ / B pour revenir. */
  private navigue(M: NonNullable<ReturnType<Manette['g']['menu']>>, neuf: (i: number) => boolean, bas: boolean[], G: number[], dt: number) {
    const L = [...M.racine.querySelectorAll<HTMLElement>('button, input')].filter((e) => !(e as HTMLButtonElement).disabled && e.offsetParent !== null && e.getClientRects().length); if (!L.length) return; if (!this.vu || !L.includes(this.vu)) { this.vu?.classList.remove('vise'); this.vu = L.find((e) => e.dataset.play !== undefined) ?? L[0]; }
    const dx = +!!(bas[15] || G[0] > 0.6) - +!!(bas[14] || G[0] < -0.6), dy = +!!(bas[13] || G[1] > 0.6) - +!!(bas[12] || G[1] < -0.6); if (!dx && !dy) this.pasT = 0; else if ((this.pasT -= dt) <= 0) {
      this.pasT = this.encore ? 0.13 : 0.34; this.encore = true; const v = this.vu as HTMLInputElement;
      if (dx && v.type === 'range') { v.value = String(+v.value + dx * +v.step); v.dispatchEvent(new Event('input', { bubbles: true })); }
      else { const r = v.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; let best = 1e9; const w = this.vu; for (const e of L) { if (e === v) continue; const q = e.getBoundingClientRect(), x = Math.max(q.left - cx, 0, cx - q.right) * Math.sign(q.left + q.width / 2 - cx), y = Math.max(q.top - cy, 0, cy - q.bottom) * Math.sign(q.top + q.height / 2 - cy), ex = q.x + q.width / 2 - cx, ey = q.y + q.height / 2 - cy, av = dy ? ey * dy : ex * dx; if (av < 4) continue; const s = dy ? Math.abs(ey) + Math.abs(x) * 0.15 : Math.abs(ex) + Math.abs(y) * 4; if (s < best) { best = s; this.vu = e; } } if (dy && this.vu === w) M.racine.scrollTop += dy * 90; }
    } if (!dx && !dy) this.encore = false;
    const e = this.vu!; for (const k of document.querySelectorAll('.vise')) if (k !== e) k.classList.remove('vise'); if (!e.classList.contains('vise')) { e.classList.add('vise'); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    if (neuf(0)) e.click(); else if (neuf(1)) M.retour(); else if (neuf(9)) M.reprendre(); else if (neuf(4)) M.onglet?.(-1); else if (neuf(5)) M.onglet?.(1);
  }
  private encore = false;

  // ---------- Ce qu'on écrit à l'écran ----------
  private nom(i: number) { return NOMS[this.marque!][i]; }
  /** Dessin d'un bouton. */
  bouton(i: number, m: Marque = this.marque!) { return i > 3 ? `<kbd>${NOMS[m][i]}</kbd>` : `<kbd class="rond" style="--c:${TEINTES[m][i]}">${m === 'ps' ? `<svg viewBox="0 0 20 20" aria-label="${NOMS.ps[i]}">${FORMES[i]}</svg>` : NOMS.xbox[i]}</kbd>`; }
  /** Bouton de la manette qui remplace cette touche du clavier. */
  touche(t: string) {
    if (!this.marque) return `<kbd>${t}</kbd>`; const X = this.g.contexte(), T = TOUCHES[X], cherche = (c: Code) => { const L = Object.keys(T).map(Number).filter((i) => T[i].includes(c)); return L.length ? L : null; }, un = (c: Code, long = false) => { const L = cherche(c); return L ? (long && L.includes(7) ? 7 : L.includes(3) && c === 'KeyE' && X !== 'devant' ? 3 : L[0]) : -1; }, dit = (i: number, mot = '') => (i < 0 ? `<kbd>${t}</kbd>` : (mot ? `<i>${mot}</i>` : '') + this.bouton(i));
    if (X === 'ligne' && (t === 'Maintenir' || t === 'Relâcher')) return t === 'Maintenir' ? '<i>Tourner</i><kbd>stick droit ↻</kbd>' : '<i>Arrêter</i><kbd>stick droit</kbd>';
    if (t === 'Clic') return dit(X === 'peche' || X === 'ligne' ? 7 : un('Mouse0') >= 0 && X !== 'pied' && X !== 'assis' ? un('Mouse0') : un('KeyE')); if (/^(Clic maintenu|Maintenir|Appuyer|Relâcher?)$/.test(t)) return dit(un('Mouse0', true), t === 'Clic maintenu' ? 'Maintenir' : t); if (t.startsWith('Clic sur ')) return dit(un('Mouse0', true)) + `<i>${t.slice(5)}</i>`; if (t === 'Z Q S D') return X === 'pied' ? '<kbd>stick gauche</kbd>' : this.bouton(7) + this.bouton(6); if (X === 'telephone' || X === 'telvolant') { const k = ({ Clic: 0, 'Clic droit': 1, R: 3, Molette: -2 } as Record<string, number>)[t]; if (k !== undefined) return k < 0 ? '<kbd>croix ↕</kbd>' : this.bouton(k); } if (t === 'T') return '<kbd>croix ↑</kbd>'; if (t === 'M' && X !== 'carte') return '<kbd>croix ↓</kbd>'; if (t === 'Molette') return X === 'carte' ? this.bouton(6) + this.bouton(7) : X === 'devant' ? '<kbd>croix ↕</kbd>' : `<kbd>croix ↓</kbd>${this.bouton(2)}`;
    return dit(un(({ 'Clic droit': 'Mouse2', Espace: 'Space', Maj: 'ShiftLeft' } as Record<string, Code>)[t] ?? 'Key' + t));
  }
  /** Messages et répliques qui parlent du clavier ou de la souris. */
  mots(t: string) {
    if (!this.marque) return t; const n = (i: number) => this.nom(i), X = this.g.contexte();
    return t.replace('garde le clic appuyé, puis relâche', `garde ${n(7)} appuyé, puis relâche`).replace('Garde le clic appuyé', `Garde ${n(3)} appuyé`).replace('Garde le clic et', `Garde ${n(7)} et`).replace('mord : clique', `mord : appuie sur ${n(7)}`).replace('et clique sur la boucle', `et appuie sur ${n(3)}`).replace('et clique', `et appuie sur ${n(0)}`).replace('encore sur E', `encore sur ${n(1)}`).replace('Maj pour descendre, Espace pour remonter. Regarde partout avec la souris.', `${n(5)} pour descendre, ${n(0)} pour remonter. Regarde partout avec le stick droit.`).replace('(Espace)', `(${n(0)})`).replace('(Échap)', `(${n(9)})`).replace('Z pour avancer, S pour freiner ou reculer. Molette : vue du conducteur.', `${n(7)} pour avancer, ${n(6)} pour freiner ou reculer. Croix bas + ${n(2)} : changer de vue.`).replace('Quand il tire, relâche. Quand il fatigue, ramène.', X === 'ligne' ? 'Tourne le stick droit pour mouliner. Quand il tire, arrête.' : 'Quand il tire, relâche. Quand il fatigue, ramène.').replace('Relâche dès qu’elle devient rouge', 'Arrête de mouliner dès qu’elle devient rouge');
  }
}
