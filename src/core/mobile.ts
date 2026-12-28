// Téléphone et tablette : reconnaître l'écran tactile, et alléger les images pour tenir dans leur mémoire (sinon le navigateur ferme la page).
import * as THREE from 'three';
/** On joue au doigt. */
export const TACTILE = (matchMedia('(hover: none) and (pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) && navigator.maxTouchPoints > 0;

/** Peu d'images ouvertes à la fois : chacune prend beaucoup de place avant d'être réduite. */
let libres = 4; const attente: (() => void)[] = [];
async function chacunSonTour<T>(f: () => Promise<T>) { if (libres > 0) libres--; else await new Promise<void>((r) => attente.push(r)); try { return await f(); } finally { const n = attente.shift(); if (n) n(); else libres++; } }

// Sur un vrai iPhone, les centaines d'images gardées ouvertes (ImageBitmap ou canvas) finissaient vides : objets argentés, mini-carte blanche.
// Chaque image est donc recopiée en simples nombres, avec une seule toile de travail.
export type Points = { data: Uint8ClampedArray; width: number; height: number };
let atelier: CanvasRenderingContext2D | null = null, rendu: CanvasRenderingContext2D | null = null;
const toile = () => document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
/** Les points d'une image, à la taille voulue (« max » points au plus). */
function points(i: HTMLImageElement, max: number): Points {
  const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), w = Math.max(1, Math.round(i.naturalWidth * k)), h = Math.max(1, Math.round(i.naturalHeight * k));
  const x = (atelier ??= toile()); x.canvas.width = w; x.canvas.height = h; x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, w, h); return { data: x.getImageData(0, 0, w, h).data, width: w, height: h };
}
/** Image qu'on peut redessiner, pour lire ses couleurs. À utiliser tout de suite : la toile est la même à chaque appel. */
export function dessinable(t: { image: unknown }): CanvasImageSource & { width: number; height: number } {
  const b = t.image as Points; if (!b.data) return t.image as HTMLCanvasElement;
  const x = (rendu ??= toile()); x.canvas.width = b.width; x.canvas.height = b.height; x.putImageData(new ImageData(new Uint8ClampedArray(b.data), b.width, b.height), 0, 0); return x.canvas;
}
/** À appeler avant de charger les modèles : images ouvertes comme de simples images, et reconnues une fois recopiées en nombres. */
export function prepareImages() {
  (window as { createImageBitmap?: unknown }).createImageBitmap = undefined;
  Object.defineProperty(THREE.Texture.prototype, 'isDataTexture', { configurable: true, get(this: THREE.Texture) { return !!(this.source?.data as Points | null)?.data; }, set() {} });
}
/** Réduit l'image d'un modèle 3D. */
export function allegeTexture(t: { image: unknown }, max: number) { const b = t.image; if (b instanceof HTMLImageElement) t.image = points(b, max); }
/** Image de la ville, réduite. */
export const petiteImage = (url: string, max: number) => chacunSonTour(async () => { const i = new Image(); i.src = url; await i.decode(); const p = points(i, max); i.src = ''; return p; });
