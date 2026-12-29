// La voix : un habitant ne parle tout haut que pendant une conversation que tu as commencée. Tu touches 🎤 pour parler, ce qui le fait aussi se taire.
// La voix est transformée en texte par le navigateur (sur iPhone, elle peut passer par Apple) ; le texte suit le même chemin que le clavier.
import type { Game } from '../game';
import type { Npc } from '../entities/npc';

export type Parleur = { id: string; pitch: number; femme: boolean };
const HOMME = /thomas|nicolas|daniel|henri|paul|r[ée]mi|alain|claude/i, FEMME = /am[ée]lie|marie|audrey|aur[ée]lie|julie|virginie|c[ée]line|denise|hortense/i, SANS = 'life-unlimited-sans-voix';

export class Voix {
  private synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis; private qui = ''; private jusqua = 0;
  /** Avec qui tu es en conversation, jusqu'à quand, et combien de phrases il peut encore dire tout haut. */ private conv = ''; private fin = 0; private reste = 0; private muet = false;
  private R: any = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition; private rec: any = null; private ecoute: Npc | null = null; private prevenu = false; private entendu = '';
  private barre = document.createElement('div'); private bouton = document.createElement('button'); private son = document.createElement('button');
  constructor(private g: Game) {
    try { this.muet = localStorage.getItem(SANS) === '1'; } catch { /* pas de mémoire ici */ }
    this.barre.className = 'voix'; this.barre.hidden = true; this.bouton.className = 'micro'; this.son.className = 'son'; this.barre.append(this.bouton, this.son); g.hud.root.append(this.barre);
    for (const b of [this.bouton, this.son]) b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); });
    this.bouton.addEventListener('click', () => { if (this.rec) this.arrete(); else this.parler(); });
    this.son.addEventListener('click', () => { this.muet = !this.muet; if (this.muet) this.tais(); try { localStorage.setItem(SANS, this.muet ? '1' : '0'); } catch { /* rien */ } });
    // iPhone : la voix ne sort qu'après un premier toucher
    const ouvre = () => { if (!this.synth) return; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.synth.speak(u); removeEventListener('pointerup', ouvre); }; addEventListener('pointerup', ouvre);
  }
  private get parleEncore() { return !!this.synth?.speaking && performance.now() < this.jusqua; }
  private get partenaire(): Npc | null { const g = this.g; return g.chat.ouvert ?? (g.player.ride ? null : g.chat.proche); }

  /** Tu t'adresses à quelqu'un : lui seul peut répondre tout haut (deux phrases par réplique). */
  avec(id: string) { this.conv = id; this.fin = performance.now() + 45000; this.reste = 2; }
  /** Haut-parleur : la prof, l'avion, le guide, la radio. Pas besoin d'avoir engagé la conversation. Faux si l'appareil ne sait pas parler. */
  annonce(q: Parleur, texte: string): boolean { if (!this.synth) return false; this.avec(q.id); return this.parle(q, texte, 0); }
  /** Quelqu'un est en train de parler. */ get parlant() { return this.parleEncore; }
  /** Coupe la parole. */
  tais() { this.synth?.cancel(); this.jusqua = 0; }

  /** Ce que dit quelqu'un à `d` mètres (0 : une scène ou un appel, sans limite). Faux si l'appareil ne sait pas parler (on garde alors le petit bruit). */
  parle(q: Parleur, texte: string, d: number): boolean {
    const S = this.synth; if (!S) return false; const vol = this.g.settings.volume;
    if (this.muet || this.rec || vol <= 0 || document.hidden || q.id !== this.conv || performance.now() > this.fin || d > 8) return true;
    let dit = this.g.hud.mots(texte);
    if (d > 0) { const P = (dit.match(/[^.!?…]+[.!?…]*/g) ?? [dit]).slice(0, this.reste); if (!P.length) return true; this.reste -= P.length; dit = P.join('').trim(); }
    const fr = S.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('fr')), bonne = fr.find((v) => (q.femme ? FEMME : HOMME).test(v.name)), u = new SpeechSynthesisUtterance(dit);
    u.lang = 'fr-FR'; const v = bonne ?? fr[0]; if (v) u.voice = v;
    u.pitch = Math.max(0.6, Math.min(1.5, (q.pitch / (q.femme ? 220 : 130)) * (bonne ? 1 : q.femme ? 1.25 : 0.75))); u.rate = 1.03; u.volume = Math.min(1, vol * 1.4);
    if (this.qui !== q.id) this.tais(); this.qui = q.id; this.fin = performance.now() + 45000; this.jusqua = Math.max(this.jusqua, performance.now()) + 1500 + dit.length * 90; S.speak(u); return true;
  }

  /** Tu touches 🎤 : il se tait, et le micro écoute une réplique. */
  private parler() {
    const n = this.partenaire; if (!this.R || !n) return; this.tais(); n.tais(); this.avec(n.p.id);
    const r = new this.R(); r.lang = 'fr-FR'; r.interimResults = true; r.continuous = false; this.rec = r; this.ecoute = n; this.entendu = '';
    r.onresult = (e: any) => { if (this.rec !== r) return; let t = '', fini = false; for (const x of e.results) { t += x[0].transcript; fini ||= x.isFinal; } this.entendu = t.trim(); if (fini && this.entendu) { const dit = this.entendu.slice(0, 120); this.arrete(); if (this.partenaire === n) this.g.chat.dire(n, dit); } };
    r.onerror = (e: any) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.g.hud.toast('Micro refusé : accepte-le, ou active la Dictée et le micro pour Safari dans les réglages.'); else if (e.error === 'no-speech') this.g.hud.toast('Je n’ai rien entendu. Touche le micro et réessaie.'); else if (e.error !== 'aborted') this.g.hud.toast('Le micro n’a pas marché. Réessaie.'); };
    r.onend = () => { if (this.rec === r) this.rec = null; };
    try { r.start(); if (!this.prevenu) { this.prevenu = true; this.g.hud.toast('Pas de vraies infos personnelles : ta phrase part vers une IA.'); } } catch { this.rec = null; }
  }
  private arrete() { const r = this.rec; if (!r) return; this.rec = null; try { r.abort(); } catch { /* déjà arrêté */ } }

  update() {
    const g = this.g, joue = g.mode === 'play' && !g.tel.ouvert && !document.hidden, n = joue ? this.partenaire : null;
    if (g.mode !== 'play' && g.mode !== 'sleep' && this.parleEncore) this.tais();
    if (this.rec && this.ecoute !== n) this.arrete();
    const B = this.barre, vu = !!n && (!!this.R || !!this.synth); if (B.hidden === vu) B.hidden = !vu; if (!vu) return;
    const b = this.bouton, etat = this.rec ? 'ecoute' : 'pret', texte = this.rec ? '🎤 ' + (this.entendu || 'Je t’écoute…') : '🎤 Parler';
    if (b.hidden !== !this.R) b.hidden = !this.R; if (b.dataset.v !== etat + texte) { b.dataset.v = etat + texte; b.dataset.etat = etat; b.textContent = texte; }
    const s = this.muet ? '🔇' : '🔊'; if (this.son.textContent !== s) { this.son.textContent = s; this.son.setAttribute('aria-label', this.muet ? 'Remettre les voix' : 'Couper les voix'); }
  }
}
