// Téléphone et tablette : reconnaître l'écran tactile, et alléger les images pour tenir dans leur mémoire (sinon le navigateur ferme la page).
/** On joue au doigt. */
export const TACTILE = (matchMedia('(hover: none) and (pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) && navigator.maxTouchPoints > 0;

/** Peu d'images ouvertes à la fois : chacune prend beaucoup de place avant d'être réduite. */
let libres = 4; const attente: (() => void)[] = [];
async function chacunSonTour<T>(f: () => Promise<T>) { if (libres > 0) libres--; else await new Promise<void>((r) => attente.push(r)); try { return await f(); } finally { const n = attente.shift(); if (n) n(); else libres++; } }

/** Même image, plus petite, sans toucher à sa transparence. */
async function reduit(b: ImageBitmap, k: number, brut = createImageBitmap) {
  const w = Math.max(1, Math.round(b.width * k)), h = Math.max(1, Math.round(b.height * k)); const c = await brut(b, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => null);
  if (!c || c.width !== w) { c?.close(); return b; } b.close(); return c;
}
/** Les images des modèles 3D sont réduites dès leur ouverture : 512 points au plus, moitié pour les très grandes. */
export function allegeImages() {
  const brut = window.createImageBitmap?.bind(window) as typeof createImageBitmap | undefined; if (!brut) return;
  const petit = (src: ImageBitmapSource, o?: ImageBitmapOptions) => !(src instanceof Blob) ? brut(src, o) : chacunSonTour(async () => { const b = await brut(src, o), m = Math.max(b.width, b.height); return m <= 512 ? b : reduit(b, m >= 2048 ? 0.5 : 512 / m, brut); });
  window.createImageBitmap = petit as typeof createImageBitmap;
}
/** Relief et rugosité : encore plus petits, ça ne se voit pas sur un petit écran. */
export async function allegeTexture(t: { image: unknown }, max: number) { const b = t.image; if (b instanceof HTMLImageElement) { const k = max / Math.max(b.naturalWidth, b.naturalHeight); if (k < 1) t.image = dessine(b, k); return; } if (typeof ImageBitmap === 'undefined' || !(b instanceof ImageBitmap)) return; const m = Math.max(b.width, b.height); if (m > max) t.image = await reduit(b, max / m); }
/** Pour les iPhone d'avant iOS 17, et les images sans transparence. */
function dessine(i: HTMLImageElement, k: number) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k)); const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return c; }
/** Image de la ville, réduite. */
export const petiteImage = (url: string, max: number) => chacunSonTour(async () => {
  const i = new Image(); i.src = url; await i.decode(); const c = dessine(i, Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight))); i.src = ''; return c;
});
