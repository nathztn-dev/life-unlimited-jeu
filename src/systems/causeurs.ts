// Ceux à qui l'on peut parler sans qu'ils soient des habitants : nouveaux visages, aéroport, île, ski, jungle.
// Vu du chat, de la voix et de l'IA, chacun ressemble à un habitant.
import type * as THREE from 'three';
import type { Character } from '../entities/character';
import type { Game } from '../game';

export type Source = {
  id: string; nom: () => string; avatar: string; pitch: number;
  /** Où il est, et le point qu'on vise pour lui parler (le même objet que la chose « Parler à… »). */ pos: () => THREE.Vector3; aim: THREE.Vector3; char: Character;
  visible: () => boolean; /** Rien d'autre à faire avec lui que parler. */ libre?: () => boolean;
  /** Qui c'est, pour l'IA. */ role: () => string; /** Sa façon de parler, et ses réponses quand l'IA ne répond pas. */ mots: string[];
  salue?: (s: number) => void; geste?: (s: number) => void;
};

export class Causeur {
  readonly simple = true;
  mem = { talks: 1, relation: 0, lastTalk: -1e9, stole: [] as string[], bumped: 0 };
  act = 'idle'; place = ''; life = undefined; pause = 0; anger = 0;
  constructor(private g: Game, private s: Source) { g.causeurs.push(this); }
  get p() {
    const s = this.s;
    return { id: s.id, name: s.nom(), bio: `${s.role()} Tu es adulte. Tu dis des choses comme : « ${s.mots.slice(0, 2).join(' » « ')} ».`, mood: 'chaleureux' as const, look: { avatar: s.avatar }, friends: [] as string[], pitch: s.pitch, work: '', home: '' };
  }
  get pos() { return this.s.pos(); } get aim() { return this.s.aim; } get char() { return this.s.char; } get mots() { return this.s.mots; }
  get hidden() { return !this.s.visible(); }
  get libre() { return this.s.libre?.() ?? true; }
  get greet() { return 0; } set greet(v: number) { if (v > 0) this.s.salue?.(v); }
  get gestT() { return 0; } set gestT(v: number) { this.s.geste?.(v); }
  say(t: string) {
    this.char.visage.parle = 0.4 + t.length * 0.05; this.g.hud.bubble(this, t); const p = this.p;
    if (!this.g.voix.parle({ id: p.id, pitch: p.pitch, femme: p.look.avatar.startsWith('Female') }, t, this.pos.distanceTo(this.g.player.pos))) this.g.sound.voice(p.pitch, Math.min(9, Math.ceil(t.length / 6)));
  }
  dis(L: string[]) { this.say(L.join(' ')); }
  tais() {} feel(n: number) { this.mem.relation += n; }
}
