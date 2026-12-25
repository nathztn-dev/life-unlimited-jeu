// Surfaces écrites dans le monde (tableau, copie, carnet, menu) : un dessin en 3D avec des zones que l'on vise avec le point central.
import * as THREE from 'three';

export type Zone = { x: number; y: number; w: number; h: number; id: string; label?: string };
export const HAND = '"Patrick Hand", "Segoe Print", "Comic Sans MS", system-ui, sans-serif', PEN = 'Caveat, "Segoe Print", "Bradley Hand", cursive';

/** Petites écritures : {AB} = vecteur (flèche au-dessus), x_B = indice. Rend la liste des lettres à dessiner. */
type Glyph = { ch: string; x: number; dy: number; size: number; arrow?: number };
export function layout(c: CanvasRenderingContext2D, text: string, size: number, font: string): { glyphs: Glyph[]; width: number } {
  const glyphs: Glyph[] = []; let x = 0, over = -1; const set = (s: number) => { c.font = `${s}px ${font}`; };
  for (let i = 0; i < text.length; i++) {
    let ch = text[i]; if (ch === '{' && /^\{[A-Za-z]{1,3}\}/.test(text.slice(i))) { over = x; continue; } if (ch === '}' && over >= 0) { glyphs.push({ ch: '', x: over, dy: 0, size, arrow: x - over }); over = -1; continue; }
    let s = size, dy = 0; if (ch === '_' && i + 1 < text.length) { ch = text[++i]; s = size * 0.62; dy = size * 0.14; } set(s); glyphs.push({ ch, x, dy, size: s }); x += c.measureText(ch).width;
  }
  return { glyphs, width: x };
}
export function glyph(c: CanvasRenderingContext2D, g: Glyph, x: number, y: number, font: string, paint: string | CanvasPattern) {
  c.textAlign = 'left'; if (g.arrow) { const a = x + g.x + 2, b = a + g.arrow - 4, t = y - g.size * 0.8; c.strokeStyle = paint; c.lineWidth = g.size * 0.055; c.beginPath(); c.moveTo(a, t); c.lineTo(b, t); c.moveTo(b - g.size * 0.14, t - g.size * 0.09); c.lineTo(b, t); c.lineTo(b - g.size * 0.14, t + g.size * 0.09); c.stroke(); return; }
  c.font = `${g.size}px ${font}`; c.fillStyle = paint; c.fillText(g.ch, x + g.x, y + g.dy);
}
/** Écrit une ligne d'un coup ; rend sa largeur. */
export function write(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, font: string, paint: string | CanvasPattern) { const l = layout(c, text, size, font); for (const g of l.glyphs) glyph(c, g, x, y, font, paint); return l.width; }
/** Coupe un texte en lignes de largeur donnée. */
export function wrapText(c: CanvasRenderingContext2D, text: string, size: number, font: string, max: number) {
  const out: string[] = []; let cur = ''; for (const w of text.split(' ')) { const t = cur ? cur + ' ' + w : w; if (cur && layout(c, t, size, font).width > max) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out;
}

export class Surface {
  canvas = document.createElement('canvas'); ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>; zones: Zone[] = []; hover: Zone | null = null; /** Point visé, en pixels du dessin. */ at: { x: number; y: number } | null = null;
  private glow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  constructor(public w: number, public h: number, px: number, rough = 0.8) {
    this.canvas.width = px; this.canvas.height = Math.round((px * h) / w); this.ctx = this.canvas.getContext('2d')!; this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 16;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: this.tex, roughness: rough })); this.mesh.receiveShadow = true;
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffcf5a', transparent: true, opacity: 0.12, depthWrite: false })); this.glow.visible = false; this.glow.position.z = 0.0015; this.mesh.add(this.glow);
  }
  get W() { return this.canvas.width; } get H() { return this.canvas.height; }
  dirty() { this.tex.needsUpdate = true; }
  /** Point du dessin → monde. */
  world(x: number, y: number, out = 0) { this.mesh.updateWorldMatrix(true, false); return this.mesh.localToWorld(new THREE.Vector3((x / this.W - 0.5) * this.w, (0.5 - y / this.H) * this.h, out)); }
  /** Où tombe le regard ? Met à jour la zone visée. */
  aim(cam: THREE.Camera) {
    this.mesh.updateWorldMatrix(true, false); const inv = this.mesh.matrixWorld.clone().invert(), o = cam.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv), d = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion())).transformDirection(inv); this.at = null; this.hover = null;
    if (o.z > 0 && d.z < -1e-3) { const k = -o.z / d.z, x = ((o.x + d.x * k) / this.w + 0.5) * this.W, y = (0.5 - (o.y + d.y * k) / this.h) * this.H; if (x >= 0 && y >= 0 && x <= this.W && y <= this.H) { this.at = { x, y }; this.hover = this.zones.find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) ?? null; } }
    const z = this.hover; this.glow.visible = !!z; if (z) { this.glow.scale.set((z.w / this.W) * this.w, (z.h / this.H) * this.h, 1); this.glow.position.set(((z.x + z.w / 2) / this.W - 0.5) * this.w, (0.5 - (z.y + z.h / 2) / this.H) * this.h, 0.0015); } return z;
  }
  leave() { this.hover = this.at = null; this.glow.visible = false; }
}
