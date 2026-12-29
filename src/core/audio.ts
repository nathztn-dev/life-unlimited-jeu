// Tous les sons sont fabriqués en direct (aucun fichier audio).
export class Sound {
  private ctx?: AudioContext;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private houle!: GainNode; private ecume!: GainNode; private mouetteT = 6; private wind!: GainNode; private windFilter!: BiquadFilterNode;
  private tyres?: GainNode;
  private shower!: GainNode; private water!: GainNode;
  private birdT = 2; private cricketT = 1; private songT = 0; private songI = 0;
  volume = 0.7;

  /** Le navigateur attend un clic ou une touche avant de laisser sortir le son. */ get muet() { return this.ctx?.state === 'suspended'; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.volume; this.master.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    [this.wind, this.windFilter] = this.loop('lowpass', 420, 0);
    [this.shower] = this.loop('highpass', 1800, 0); [this.water] = this.loop('bandpass', 650, 0); [this.houle] = this.loop('lowpass', 420, 0); [this.ecume] = this.loop('highpass', 1500, 0);
  }
  setVolume(v: number) { this.volume = v; if (this.ctx) this.master.gain.value = v; }
  /** Baisse tout le reste pendant un moment tendre (k = 1). */
  calme(k: number) { if (this.ctx) this.master.gain.setTargetAtTime(this.volume * (1 - 0.55 * k), this.ctx.currentTime, 0.5); }
  private loop(type: BiquadFilterType, freq: number, gain: number): [GainNode, BiquadFilterNode] {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = gain;
    s.connect(f).connect(g).connect(this.master); s.start();
    return [g, f];
  }
  private burst(freq: number, q: number, dur: number, vol: number, type: BiquadFilterType = 'bandpass', delay = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + dur);
  }
  tone(freq: number, dur: number, vol: number, type: OscillatorType = 'sine', to = freq, delay = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  step(surface: 'wood' | 'tile' | 'grass' | 'street' | 'sable' | 'neige', run: boolean) {
    const v = run ? 0.3 : 0.16;
    if (surface === 'wood') { this.burst(170, 1.2, 0.12, v * 1.6); this.burst(900, 1, 0.04, v * 0.3); }
    else if (surface === 'tile') { this.burst(520, 1, 0.07, v); this.burst(2400, 1, 0.03, v * 0.4); }
    else if (surface === 'grass') this.burst(2600, 0.6, 0.16, v * 0.45);
    else if (surface === 'neige') { this.burst(520, 1.6, 0.13, v * 0.9); this.burst(1900, 2.2, 0.09, v * 0.5, 'bandpass', 0.05); this.burst(3400, 1.4, 0.05, v * 0.16, 'bandpass', 0.09); }
    else if (surface === 'sable') { this.burst(700, 0.5, 0.17, v * 0.5); this.burst(4200, 0.5, 0.1, v * 0.12); }
    else { this.burst(320, 0.8, 0.09, v); this.burst(3000, 0.8, 0.05, v * 0.25); }
  }
  door(open: boolean) { this.burst(1500, 4, 0.05, 0.3); this.tone(open ? 190 : 240, 0.35, 0.02, 'sawtooth', open ? 260 : 170); if (!open) this.burst(120, 1, 0.18, 0.8, 'bandpass', 0.38); }
  /** Moteur : rev = régime (0 à 1,2), load = effort ; 0 = coupé. */
  engine(rev: number, load: number) { this.moteur('moi', rev, load, load ? 0.05 + load * 0.055 : 0, 0); }
  /** Moteur de la voiture qui passe le plus près : vol = volume (0 à 1), cote = gauche ou droite (-1 à 1). */
  voisine(rev: number, vol: number, cote: number) { this.moteur('autre', rev, vol > 0.004 ? 0.4 : 0, vol * 0.085, cote * 0.8); }
  private moteurs: Record<string, { o: OscillatorNode[]; f: BiquadFilterNode; g: GainNode; p: StereoPannerNode }> = {};
  private moteur(id: string, rev: number, load: number, vol: number, cote: number) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    let m = this.moteurs[id]; if (!m) { if (!load) return; const f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); f.type = 'lowpass'; g.gain.value = 0; f.connect(g).connect(p).connect(this.master); const o = (['sawtooth', 'square', 'triangle'] as OscillatorType[]).map((k, i) => { const n = c.createOscillator(), v = c.createGain(); n.type = k; v.gain.value = [0.5, 0.18, 0.7][i]; n.connect(v).connect(f); n.start(); return n; }); m = this.moteurs[id] = { o, f, g, p }; }
    const hz = 34 + rev * 92; m.o.forEach((n, i) => n.frequency.setTargetAtTime(hz * [1, 2.01, 0.5][i], t, 0.06)); m.f.frequency.setTargetAtTime(170 + rev * 620 + load * 180, t, 0.08); m.g.gain.setTargetAtTime(vol, t, 0.09); m.p.pan.setTargetAtTime(cote, t, 0.1);
  }
  private jet?: { souffle: GainNode; grave: GainNode; f: BiquadFilterNode; o: OscillatorNode; g: GainNode };
  /** Bruit de l'avion entendu de la cabine : gaz = moteurs (0 à 1), air = vitesse (0 à 1). */
  avion(gaz: number, air: number) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime; if (!this.jet) { if (!gaz) return; const [souffle, f] = this.loop('bandpass', 700, 0), [grave] = this.loop('lowpass', 150, 0), o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; g.gain.value = 0; o.connect(g).connect(this.master); o.start(); this.jet = { souffle, grave, f, o, g }; }
    const j = this.jet; j.souffle.gain.setTargetAtTime(gaz * 0.045 + air * 0.05, t, 0.5); j.f.frequency.setTargetAtTime(420 + gaz * 500 + air * 260, t, 0.6); j.grave.gain.setTargetAtTime(gaz * 0.3, t, 0.5); j.o.frequency.setTargetAtTime(260 + gaz * 620, t, 0.8); j.g.gain.setTargetAtTime(gaz * 0.007, t, 0.6);
  }
  private gerbe?: GainNode; private fond?: { g: GainNode; m: GainNode; o: OscillatorNode };
  /** Eau projetée par le jet-ski (0 à 1). */
  embruns(v: number) { if (!this.ctx) return; if (!this.gerbe) { if (!v) return; [this.gerbe] = this.loop('bandpass', 1900, 0); } this.gerbe.gain.setTargetAtTime(v * 0.16, this.ctx.currentTime, 0.1); }
  /** Sous-marin : grondement sourd de l'eau et ronron électrique (0 = dehors). */
  sousMarin(v: number, dessous = false) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime; if (!this.fond) { if (!v) return; const [g] = this.loop('lowpass', 210, 0), o = c.createOscillator(), m = c.createGain(); o.type = 'triangle'; m.gain.value = 0; o.connect(m).connect(this.master); o.start(); this.fond = { g, m, o }; }
    this.fond.g.gain.setTargetAtTime(dessous ? 0.12 + v * 0.1 : v * 0.05, t, 0.4); this.fond.o.frequency.setTargetAtTime(62 + v * 58, t, 0.4); this.fond.m.gain.setTargetAtTime(v ? 0.006 + v * 0.02 : 0, t, 0.3); if (dessous && Math.random() < 0.02) for (let i = 0; i < 3; i++) this.tone(420 + Math.random() * 500, 0.09, 0.012, 'sine', 900 + Math.random() * 500, i * 0.09);
  }
  skid(v: number) { if (!this.ctx) return; if (!this.tyres) { if (!v) return; [this.tyres] = this.loop('bandpass', 1500, 0); } this.tyres.gain.setTargetAtTime(v * 0.1, this.ctx.currentTime, 0.07); }
  horn(k = 1, v = 1) { for (const f of [392, 494]) { this.tone(f * k, 0.5, 0.1 * v, 'sawtooth'); this.tone(f * k * 2, 0.45, 0.02 * v, 'square'); } }
  private pinpon?: { o: OscillatorNode; o2: OscillatorNode; g: GainNode; p: StereoPannerNode }; private ton = -1;
  /** Sirène à deux tons : vol = 0 à 1, cote = -1 à 1. */
  sirene(vol: number, cote: number) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime; if (!this.pinpon) { if (!vol) return; const g = c.createGain(), p = c.createStereoPanner(), f = c.createBiquadFilter(), o = c.createOscillator(), o2 = c.createOscillator(); f.type = 'lowpass'; f.frequency.value = 1500; o.type = 'square'; o2.type = 'triangle'; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(p).connect(this.master); o.start(); o2.start(); this.pinpon = { o, o2, g, p }; } const s = this.pinpon, k = Math.floor(t / 0.55) % 2; if (k !== this.ton) { this.ton = k; const hz = k ? 435 : 580; s.o.frequency.setTargetAtTime(hz, t, 0.008); s.o2.frequency.setTargetAtTime(hz * 1.004, t, 0.008); } s.g.gain.setTargetAtTime(vol * 0.075, t, 0.12); s.p.pan.setTargetAtTime(cote, t, 0.1); }
  /** Déclencheur d'appareil photo. */ declic() { this.burst(3400, 1.5, 0.035, 0.4); this.burst(1800, 1.5, 0.05, 0.35, 'bandpass', 0.07); }
  /** Un battement de cœur, comme au stéthoscope : « poum », puis « ta ». */
  battement(v = 1) { this.tone(62, 0.13, 0.5 * v, 'sine', 40); this.burst(90, 1, 0.1, 0.5 * v, 'lowpass'); this.tone(78, 0.09, 0.32 * v, 'sine', 52, 0.27); }
  /** Une respiration entendue au stéthoscope. */
  poumon(quoi: 'normal' | 'siffle' | 'crepite') { this.burst(520, 0.5, 1.1, 0.34); this.burst(380, 0.5, 1.3, 0.22, 'bandpass', 1.25); if (quoi === 'siffle') { this.tone(610, 1.1, 0.045, 'sine', 430, 1.2); this.tone(820, 0.9, 0.03, 'sine', 640, 1.3); this.tone(540, 0.7, 0.02, 'sine', 600, 0.2); } if (quoi === 'crepite') for (let i = 0; i < 16; i++) this.burst(1500 + Math.random() * 1400, 3, 0.018, 0.4, 'bandpass', 0.35 + i * 0.055 + Math.random() * 0.03); }
  /** Poire du tensiomètre. */ burstPompe() { this.burst(700, 0.8, 0.16, 0.22, 'lowpass'); }
  /** L'eau qui bout. */ bulles(v: number) { for (let i = 0; i < 3; i++) this.tone(180 + Math.random() * 160, 0.06, 0.02 * v, 'sine', 330 + Math.random() * 200, Math.random() * 0.2); }
  /** Cliquet d'une clé. */ burstClic() { this.burst(1900, 3, 0.035, 0.22); }
  /** Eau sous pression, un petit bout à la fois. */ fuite(v: number) { this.burst(2400, 0.5, 0.22, 0.1 * v); this.burst(900, 0.6, 0.2, 0.06 * v); }
  beep() { this.tone(1760, 0.07, 0.05, 'square', 1760); }
  coins() { for (let i = 0; i < 4; i++) this.tone(3100 + Math.random() * 1600, 0.16, 0.035, 'triangle', 2900, i * 0.055 + Math.random() * 0.02); }
  bell() { this.tone(2093, 0.9, 0.06, 'sine', 2080, 0.05); this.tone(1568, 1.1, 0.05, 'sine', 1560, 0.22); }
  knock() { for (let i = 0; i < 3; i++) this.burst(240, 3, 0.09, 1, 'bandpass', i * 0.22); }
  click() { this.burst(2600, 2, 0.03, 0.35); }
  pick() { this.burst(900, 1, 0.06, 0.2); }
  smash() { this.burst(5200, 0.8, 0.28, 0.5); this.burst(2600, 1.5, 0.16, 0.4); for (let i = 0; i < 6; i++) this.tone(2400 + Math.random() * 3200, 0.12, 0.06, 'triangle', 2000, 0.03 + Math.random() * 0.25); }
  thud(v: number) { this.burst(150, 1, 0.15, Math.min(0.7, v * 0.12)); }
  eat() { for (let i = 0; i < 4; i++) this.burst(1300, 1.5, 0.07, 0.3, 'bandpass', i * 0.23); }
  whoosh() { this.burst(700, 0.7, 0.2, 0.3); }
  flush(v = 1) { if (v > 0.02) this.burst(500, 0.5, 2.2, 0.5 * v, 'lowpass'); }
  brush(v: number) { if (v > 0.02) this.burst(3200, 0.8, 0.22, 0.12 * v); }
  sizzle(v: number) { if (v > 0.02) this.burst(5200, 0.6, 0.45, 0.07 * v); }
  /** À table : dents dans la nourriture, dents contre l'assiette, gorgée, verre posé. */
  pique() { this.burst(520, 0.9, 0.07, 0.32); this.burst(1700, 1.2, 0.05, 0.1, 'bandpass', 0.03); }
  tinte(v = 1) { this.tone(3150, 0.22, 0.05 * v, 'triangle', 3090); this.tone(5230, 0.12, 0.022 * v, 'sine', 5200); this.burst(4200, 2, 0.03, 0.12 * v); }
  /** Un cran du moulinet. */ cran(v = 1) { this.burst(4200, 5, 0.018, 0.11 * v); this.burst(1900, 4, 0.02, 0.06 * v); }
  /** La canne fouette l'air. */ fouet() { this.burst(1500, 1.1, 0.26, 0.28); this.burst(3000, 1.4, 0.16, 0.12, 'bandpass', 0.05); }
  /** Le bouchon se pose, ou un petit rond dans l'eau. */ goutte(v = 1) { this.tone(520 + Math.random() * 160, 0.09, 0.05 * v, 'sine', 1150); this.burst(1200, 1.2, 0.08, 0.12 * v); }
  private corde?: { g: GainNode; f: BiquadFilterNode; o: OscillatorNode; v: GainNode };
  /** Ligne tendue : elle siffle, puis grince quand elle va casser (0 à 1). */
  tendu(v: number) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime; if (!this.corde) { if (!v) return; const [g, f] = this.loop('bandpass', 900, 0), o = c.createOscillator(), k = c.createGain(); f.Q.value = 7; o.type = 'sawtooth'; k.gain.value = 0; o.connect(k).connect(this.master); o.start(); this.corde = { g, f, o, v: k }; } const q = this.corde; q.g.gain.setTargetAtTime(v * v * 0.3, t, 0.06); q.f.frequency.setTargetAtTime(700 + v * 1900, t, 0.08); q.o.frequency.setTargetAtTime(170 + v * 260 + Math.random() * 40, t, 0.04); q.v.gain.setTargetAtTime(Math.max(0, v - 0.55) * 0.045, t, 0.05); }
  /** Elle casse. */ casse() { this.tone(1500, 0.16, 0.2, 'triangle', 240); this.burst(3400, 0.9, 0.12, 0.5); this.burst(900, 1, 0.3, 0.18, 'bandpass', 0.04); }
  gorgee() { this.burst(330, 1.6, 0.13, 0.3, 'lowpass'); this.tone(210, 0.1, 0.03, 'sine', 130, 0.06); }
  verre(v = 1) { this.tone(2480, 0.16, 0.035 * v, 'sine', 2450); this.burst(700, 1, 0.05, 0.2 * v); }
  munch(v: number) { this.burst(1300, 1.5, 0.07, 0.14 * v); }
  snore(v: number) { if (v > 0.02) { this.tone(85, 1.1, 0.05 * v, 'sawtooth', 62); this.burst(400, 0.7, 1, 0.05 * v, 'lowpass', 1.6); } }
  /** Petit air siffloté (toilettes, douche). */
  whistle(v: number, k: number) { if (v < 0.02) return; const a = [[784, 880, 988, 784], [988, 1047, 1175, 988], [1175, 1319, 1175, 1047], [988, 880, 784, 587]][k % 4]; a.forEach((f, i) => this.tone(f, 0.26, 0.035 * v, 'sine', f * 1.01, i * 0.3)); }
  pluck(i: number) { const n = [392, 440, 523, 587, 659, 784]; this.tone(n[i % 6], 0.9, 0.14, 'triangle'); this.tone(n[i % 6] * 2, 0.4, 0.04, 'triangle'); }
  /** Craie sur le tableau, stylo sur le papier. */
  chalk() { this.burst(2600 + Math.random() * 900, 1.6, 0.05, 0.045); }
  scratch() { this.burst(3800, 1.2, 0.09, 0.06); this.burst(4300, 1.2, 0.08, 0.05, 'bandpass', 0.11); }
  voice(pitch: number, syllables: number) { for (let i = 0; i < syllables; i++) this.tone(pitch * (0.9 + Math.random() * 0.25), 0.09, 0.035, 'sawtooth', pitch * (0.85 + Math.random() * 0.2), i * 0.13); }
  setShower(on: number) { if (this.ctx) { this.shower.gain.setTargetAtTime(on * 0.12, this.ctx.currentTime, 0.2); this.water.gain.setTargetAtTime(on * 0.09, this.ctx.currentTime, 0.2); } }
  /** Eau qui éclabousse quand on se frotte. */
  splash() { for (let i = 0; i < 4; i++) this.burst(900 + Math.random() * 1800, 1.4, 0.06, 0.05 + Math.random() * 0.05, 'bandpass', i * 0.045 + Math.random() * 0.03); }

  /** Plongeon : v = force (0 à 1). */
  plouf(v: number) { this.burst(260, 0.6, 0.45, 0.5 * v + 0.1, 'lowpass'); this.burst(1500, 0.5, 0.6, 0.28 * v + 0.05); for (let i = 0; i < 7; i++) this.burst(1200 + Math.random() * 2200, 1.4, 0.08, 0.08 * v + 0.02, 'bandpass', 0.15 + Math.random() * 0.5); }
  /** La mer : v = volume (proche ou loin), vague = où en est la vague (0 à 1). Avec des mouettes de temps en temps. */
  mer(v: number, vague: number, dt: number) {
    if (!this.ctx) return; const t = this.ctx.currentTime; this.houle.gain.setTargetAtTime(v * (0.05 + 0.11 * vague), t, 0.35); this.ecume.gain.setTargetAtTime(v * (0.004 + 0.034 * vague ** 3), t, 0.3);
    if (v > 0 && (this.mouetteT -= dt) < 0) { this.mouetteT = 9 + Math.random() * 16; const f = 1150 + Math.random() * 350, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.tone(f * (1 - i * 0.03), 0.26, 0.012, 'sawtooth', f * 0.72, i * 0.34); }
  }

  private averse: GainNode | null = null;
  /** Bruit de la pluie, étouffé à l'intérieur. */
  pluie(v: number) { if (!this.ctx) return; if (!this.averse) { if (!v) return; [this.averse] = this.loop('highpass', 1400, 0); } this.averse.gain.setTargetAtTime(v * 0.09, this.ctx.currentTime, 0.6); }
  private foret?: { chute: GainNode; cigale: GainNode; t: number; g: number };
  /** La jungle : cigales, oiseaux siffleurs, grenouilles la nuit, et la cascade selon la distance (0 à 1). v = 0 : on s'en va. */
  jungle(v: number, chute: number, nuit: number, dt: number) {
    if (!this.ctx) return; const c = this.ctx.currentTime; if (!this.foret) { if (!v) return; const [a] = this.loop('lowpass', 780, 0), [b, f] = this.loop('bandpass', 4700, 0); f.Q.value = 16; this.foret = { chute: a, cigale: b, t: 3, g: 1 }; } const F = this.foret; F.chute.gain.setTargetAtTime(chute * 0.2, c, 0.4); F.cigale.gain.setTargetAtTime(v * (0.02 + 0.016 * Math.sin(c * 0.7) + 0.012 * Math.sin(c * 9)) * (nuit > 0.5 ? 1.4 : 1), c, 0.12); if (!v) return;
    if ((F.t -= dt) < 0) { F.t = 4 + Math.random() * 9; const k = Math.random(), a = 0.012 + Math.random() * 0.016; if (nuit > 0.5) { const f = 210 + Math.random() * 90; for (let i = 0; i < 3; i++) this.tone(f, 0.5, a, 'sine', f * 0.8, i * 0.75); } else if (k < 0.4) { this.tone(1500, 0.55, a, 'sine', 2300); this.tone(2300, 0.4, a, 'sine', 1700, 0.6); } else if (k < 0.7) for (let i = 0; i < 6; i++) this.tone(1250 - i * 60, 0.13, a, 'triangle', 1500 - i * 60, i * 0.19); else { this.tone(880, 0.9, a, 'sine', 890); this.tone(1320, 1, a, 'sine', 1310, 1.05); } }
    if (nuit > 0.5 && (F.g -= dt) < 0) { F.g = 0.35 + Math.random() * 1.1; this.tone(2900 + Math.random() * 500, 0.05, 0.012, 'sine', 3400); }
  }
  tonnerre(v: number) { this.burst(90, 0.5, 2.6, 0.7 * v, 'lowpass'); this.burst(220, 0.7, 1.1, 0.35 * v, 'lowpass', 0.25); }
  /** Ambiance : vent, oiseaux le jour, grillons la nuit, étouffés à l'intérieur. music = volume du poste (0 à 1). */
  update(dt: number, hour: number, inside: boolean, music: number, cloud: number) {
    if (!this.ctx) return;
    const muffle = inside ? 0.25 : 1, t = this.ctx.currentTime;
    this.wind.gain.setTargetAtTime((0.025 + cloud * 0.03) * muffle, t, 0.4);
    this.windFilter.frequency.setTargetAtTime(inside ? 200 : 380 + Math.sin(t * 0.3) * 120, t, 0.4);
    if (hour > 6 && hour < 20 && (this.birdT -= dt) < 0) {
      this.birdT = 1.5 + Math.random() * 5;
      const f = 2400 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) this.tone(f * (1 + Math.random() * 0.15), 0.08, 0.022 * muffle, 'sine', f * (0.8 + Math.random() * 0.5), i * 0.12);
    }
    if ((hour > 20.5 || hour < 5.5) && (this.cricketT -= dt) < 0) {
      this.cricketT = 0.7 + Math.random() * 0.4;
      for (let i = 0; i < 3; i++) this.tone(4300, 0.04, 0.012 * muffle, 'square', 4300, i * 0.06);
    }
    if (music > 0.01 && (this.songT -= dt) < 0) {
      this.songT = 0.24;
      const chords = [[220, 262, 330], [175, 220, 262], [262, 330, 392], [196, 247, 294]];
      const ch = chords[Math.floor(this.songI / 8) % 4];
      this.tone(ch[this.songI % 3] * 2, 0.3, 0.06 * music, 'triangle');
      if (this.songI % 4 === 0) this.tone(ch[0] / 2, 0.45, 0.12 * music, 'sine');
      if (this.songI % 2) this.burst(7000, 1, 0.03, 0.06 * music, 'highpass');
      this.songI++;
    }
  }
}
