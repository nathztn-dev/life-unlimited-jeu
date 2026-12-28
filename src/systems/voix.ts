// La voix : les habitants parlent tout haut (voix de l'appareil), et près de quelqu'un le micro s'allume tout seul.
// La voix est transformée en texte par le navigateur (sur iPhone, elle peut passer par Apple) ; le texte suit le même chemin que le clavier.
import type { Game } from '../game';
import type { Npc } from '../entities/npc';

export type Parleur = { id: string; pitch: number; femme: boolean };
const HOMME = /thomas|nicolas|daniel|henri|paul|r[ée]mi|alain|claude/i, FEMME = /am[ée]lie|marie|audrey|aur[ée]lie|julie|virginie|c[ée]line|denise|hortense/i, COUPE = 'life-unlimited-micro-coupe';

export class Voix {
  private synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis; private qui = ''; private jusqua = 0; private silence = 0;
  private R: any = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition; private rec: any = null; private avec: Npc | null = null; private attente = 0; private bloque = false; private coupe = false; private prevenu = false; private entendu = ''; private bouton = document.createElement('button');
  constructor(private g: Game) {
    try { this.coupe = localStorage.getItem(COUPE) === '1'; } catch { /* pas de mémoire ici */ }
    const b = this.bouton; b.className = 'micro'; b.hidden = true; g.hud.root.append(b);
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); });
    b.addEventListener('click', () => { if (this.bloque) { this.bloque = false; this.coupe = false; this.ecoute(); } else { this.coupe = !this.coupe; if (this.coupe) this.arrete(); else this.ecoute(); } try { localStorage.setItem(COUPE, this.coupe ? '1' : '0'); } catch { /* rien */ } });
    // iPhone : la voix ne sort qu'après un premier toucher
    const ouvre = () => { if (!this.synth) return; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.synth.speak(u); removeEventListener('pointerup', ouvre); }; addEventListener('pointerup', ouvre);
  }
  get disponible() { return !!this.synth; }
  private get parleEncore() { return !!this.synth?.speaking && performance.now() < this.jusqua; }
  private get partenaire(): Npc | null { const g = this.g; return g.chat.ouvert ?? (g.player.ride ? null : g.chat.proche); }

  /** Dit tout haut ce que dit quelqu'un à `d` mètres. Faux si l'appareil ne sait pas parler (on garde alors le petit bruit). */
  parle(q: Parleur, texte: string, d: number): boolean {
    const S = this.synth; if (!S) return false; const voulu = this.partenaire?.p.id === q.id, vol = this.g.settings.volume;
    if (d > (voulu ? 12 : 6) || vol <= 0 || document.hidden) return true;
    if (this.parleEncore && this.qui !== q.id) { if (!voulu) return true; S.cancel(); this.jusqua = 0; }
    const fr = S.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('fr')), bonne = fr.find((v) => (q.femme ? FEMME : HOMME).test(v.name)), u = new SpeechSynthesisUtterance(this.g.hud.mots(texte));
    u.lang = 'fr-FR'; const v = bonne ?? fr[0]; if (v) u.voice = v;
    u.pitch = Math.max(0.6, Math.min(1.5, (q.pitch / (q.femme ? 220 : 130)) * (bonne ? 1 : q.femme ? 1.25 : 0.75))); u.rate = 1.03; u.volume = Math.min(1, vol * 1.4) * (voulu || d === 0 ? 1 : 0.55);
    this.arrete(); this.qui = q.id; this.jusqua = Math.max(this.jusqua, performance.now()) + 1500 + texte.length * 90; S.speak(u); return true;
  }

  private ecoute() {
    const n = this.partenaire; if (!this.R || this.rec || !n) return;
    const r = new this.R(); r.lang = 'fr-FR'; r.interimResults = true; r.continuous = false; this.rec = r; this.avec = n; this.entendu = '';
    r.onresult = (e: any) => { if (this.rec !== r) return; let t = '', fini = false; for (const x of e.results) { t += x[0].transcript; fini ||= x.isFinal; } this.entendu = t.trim(); if (fini && this.entendu) { const dit = this.entendu.slice(0, 120); this.arrete(); this.attente = 1.2; if (this.partenaire === n) this.g.chat.dire(n, dit); } };
    r.onerror = (e: any) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { if (this.bloque) return; this.bloque = true; this.g.hud.toast('Touche le bouton micro et accepte. S’il reste bloqué : active la Dictée et le micro pour Safari dans les réglages.'); } else if (e.error !== 'no-speech' && e.error !== 'aborted') this.attente = 4; };
    r.onend = () => { if (this.rec === r) { this.rec = null; this.attente = Math.max(this.attente, 0.4); } };
    try { r.start(); if (!this.prevenu) { this.prevenu = true; this.g.hud.toast('Micro allumé : pas de vraies infos personnelles, ta phrase part vers une IA.'); } } catch { this.rec = null; this.attente = 2; }
  }
  private arrete() { const r = this.rec; if (!r) return; this.rec = null; try { r.abort(); } catch { /* déjà arrêté */ } }

  update(dt: number) {
    const g = this.g, joue = g.mode === 'play' && !g.tel.ouvert && !document.hidden, n = joue ? this.partenaire : null;
    if (g.mode !== 'play' && g.mode !== 'sleep' && this.parleEncore) { this.synth!.cancel(); this.jusqua = 0; }
    if (this.parleEncore) this.silence = 0.6; else this.silence -= dt; this.attente -= dt;
    const champ = document.querySelector<HTMLInputElement>('.chat input'), veut = !!n && !this.coupe && !this.bloque && this.silence <= 0 && !champ?.value;
    if (this.rec && (!veut || this.avec !== n)) this.arrete(); else if (veut && !this.rec && this.attente <= 0) this.ecoute();
    const b = this.bouton, vu = !!this.R && !!n; if (b.hidden === vu) b.hidden = !vu; if (!vu) return;
    const etat = this.bloque ? 'bloque' : this.coupe ? 'coupe' : this.rec ? 'ecoute' : 'pause', texte = this.bloque ? 'Activer le micro' : this.coupe ? 'Micro coupé' : this.rec ? this.entendu || 'Je t’écoute…' : this.parleEncore ? `${n!.mem.talks ? n!.p.name : 'On'} parle…` : 'Un instant…';
    if (b.dataset.v !== etat + texte) { b.dataset.v = etat + texte; b.dataset.etat = etat; b.textContent = '🎤 ' + texte; }
  }
}
