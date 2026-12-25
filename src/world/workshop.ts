// Objets des métiers : tablier porté, pâte et plaque du boulanger, monnaie et scanner de la caisse, colis et consigne du livreur.
import * as THREE from 'three';
import type { Assets } from '../core/assets';
import type { Character } from '../entities/character';
import { HAND, PEN, wrapText, write } from '../ui/surface';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const box = (m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; return k; };
function picture(w: number, h: number, paint: (x: CanvasRenderingContext2D, W: number, H: number) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

/** Repère d'un plan de travail : x à droite, y en haut, z devant soi. */
export class Repere {
  r: THREE.Vector3; yaw: number;
  constructor(public o: THREE.Vector3, public f: THREE.Vector3) { f.setY(0).normalize(); this.r = f.clone().cross(UP); this.yaw = Math.atan2(-this.r.z, this.r.x); }
  at(x: number, y: number, z: number) { return this.o.clone().addScaledVector(this.r, x).addScaledVector(this.f, z).setY(this.o.y + y); }
  /** Monde → repère. */
  to(p: THREE.Vector3) { const d = p.clone().sub(this.o); return V(d.dot(this.r), d.y, d.dot(this.f)); }
}

// ---------- Tablier ----------
type Pt = { m: THREE.SkinnedMesh; i: number; /** Écart entre le point voulu et le sommet choisi. */ dx?: number; dy?: number } | null;
const ROWS = 14, COLS = 9;
/** Tablier de tissu qui suit exactement les vêtements portés, quels qu'ils soient. */
export class Tablier {
  group = new THREE.Group(); private cloth: THREE.Mesh; private grid: Pt[] = []; private ring: Pt[] = []; private neck: Pt[] = []; private belt: THREE.Mesh; private strap: THREE.Mesh;
  constructor(assets: Assets, scene: THREE.Object3D, color: string) {
    const mat = assets.plain(color, 0.95, 0, true, { side: THREE.DoubleSide }), strip = (n: number) => { const g = new THREE.BufferGeometry(), ix: number[] = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); return new THREE.Mesh(g, mat); };
    const g = new THREE.PlaneGeometry(1, 1, COLS - 1, ROWS - 1); this.cloth = new THREE.Mesh(g, mat); this.belt = strip(25); this.strap = strip(7); for (const m of [this.cloth, this.belt, this.strap]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.group.add(m); } this.group.visible = false; scene.add(this.group);
  }
  /** Choisit les points du corps sur lesquels le tissu s'appuie. */
  fit(c: Character) {
    c.root.updateMatrixWorld(true); const inv = c.root.matrixWorld.clone().invert(), P: { x: number; y: number; z: number; m: THREE.SkinnedMesh; i: number }[] = [], v = V();
    c.root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh || !m.visible || (m.material as THREE.Material).name === 'logo') return; m.skeleton.update(); const n = m.geometry.attributes.position.count, st = n > 9000 ? 2 : 1; const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, arm = m.skeleton.bones.map((b) => /UpperArm|Forearm|Hand|Finger/i.test(b.name)), W = [0, 0, 0, 0].map((_, k) => k); for (let i = 0; i < n; i += st) { let a = 0; for (const k of W) if (arm[si.getComponent(i, k)]) a += sw.getComponent(i, k); if (a > 0.4) continue; m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(inv); if (v.y > 0.45 && v.y < 1.75 && Math.abs(v.x) < 0.27) P.push({ x: v.x, y: v.y, z: v.z, m, i }); } });
    const H = c.look.height, top = 1.37 * H, low = 0.56 * H, waist = 1.05 * H, best = (f: (p: (typeof P)[0]) => number | null): Pt => { let b: Pt = null, s = -Infinity; for (const p of P) { const k = f(p); if (k !== null && k > s) { s = k; b = p; } } return b && { m: (b as { m: THREE.SkinnedMesh }).m, i: (b as { i: number }).i }; };
    this.grid = []; for (let r = 0; r < ROWS; r++) { const y = top + (low - top) * (r / (ROWS - 1)), bib = y > waist + 0.02, w = bib ? 0.1 + ((top - y) / (top - waist)) * 0.05 : 0.185; for (let k = 0; k < COLS; k++) { const x = ((k / (COLS - 1)) * 2 - 1) * w; const b = best((p) => { const d = Math.hypot(p.x - x, p.y - y); return d < 0.032 && p.z > 0 ? p.z - d * 0.8 : null; }); if (b) { b.m.getVertexPosition(b.i, v).applyMatrix4(b.m.matrixWorld).applyMatrix4(inv); b.dx = x - v.x; b.dy = y - v.y; } this.grid.push(b); } }
    this.ring = []; for (let i = 0; i < 25; i++) { const a = (i / 24) * Math.PI * 2, s = Math.sin(a), k = Math.cos(a); this.ring.push(best((p) => { if (Math.abs(p.y - waist) > 0.022) return null; const l = Math.hypot(p.x, p.z); if (l > 0.23 || p.x * s + p.z * k < l * 0.975) return null; return l; })); const b = this.ring[i]; if (b) { b.m.getVertexPosition(b.i, v).applyMatrix4(b.m.matrixWorld).applyMatrix4(inv); b.dx = 0; b.dy = waist - v.y; } }
    const yN = c.joint('Bip01_Neck').applyMatrix4(inv).y, sh = (s: number) => best((p) => (Math.abs(p.x - s * 0.085) < 0.018 && p.y < yN + 0.012 && p.z < 0.03 && p.z > -0.07 ? p.y : null)), ch = (s: number) => best((p) => (Math.abs(p.x - s * 0.092) < 0.02 && Math.abs(p.y - top - 0.06) < 0.02 ? p.z : null)), nape = best((p) => (Math.abs(p.x) < 0.02 && Math.abs(p.y - yN - 0.02) < 0.02 && p.z > -0.13 ? -p.z : null)); this.neck = [this.grid[0], ch(-1), sh(-1), nape, sh(1), ch(1), this.grid[COLS - 1]]; this.group.visible = true;
  }
  update(c: Character, show: boolean) {
    this.group.visible = show && this.grid.length > 0; if (!this.group.visible) return; const inv = c.root.matrixWorld.clone().invert(), M = c.root.matrixWorld, at = (p: Pt) => p && p.m.getVertexPosition(p.i, V()).applyMatrix4(p.m.matrixWorld).applyMatrix4(inv), L = this.grid.map((p) => { const q = at(p); if (q && p) { q.x += p.dx!; q.y += p.dy!; } return q || null; }), pos = this.cloth.geometry.attributes.position as THREE.BufferAttribute;
    for (let r = 0; r < ROWS; r++) { // bouche les trous (entre les jambes)
      for (let k = 0; k < COLS; k++) { const q = r * COLS + k; if (L[q]) continue; let a = k - 1, b = k + 1; while (a >= 0 && !L[r * COLS + a]) a--; while (b < COLS && !this.grid[r * COLS + b]) b++; const A = a >= 0 ? L[r * COLS + a] : null, B = b < COLS ? L[r * COLS + b] : null; L[q] = A && B ? A.clone().lerp(B, (k - a) / (b - a)) : (A ?? B)?.clone() ?? (r ? L[q - COLS]!.clone().add(V(0, -0.06, 0)) : V(0, 1.3, 0.15)); }
    }
    const Z = L.map((p) => p!.z); for (let n = 0; n < 4; n++) for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) { const q = r * COLS + k, a = Z[r * COLS + Math.max(0, k - 1)], b = Z[r * COLS + Math.min(COLS - 1, k + 1)]; Z[q] = Math.max(Z[q], (a + b) / 2 - 0.004); } // le tissu ne creuse pas
    for (let r = 1; r < ROWS; r++) for (let k = 0; k < COLS; k++) { const q = r * COLS + k; if (r > 5) Z[q] = Math.max(Z[q], Z[q - COLS] - 0.012); } // et pend droit
    for (let q = 0; q < L.length; q++) { const p = L[q]!.setZ(Z[q] + 0.019).applyMatrix4(M); pos.setXYZ(q, p.x, p.y, p.z); } pos.needsUpdate = true; this.cloth.geometry.computeVertexNormals();
    const ribbon = (m: THREE.Mesh, pts: Pt[], w: number, flat: boolean) => { const g = m.geometry, a = g.attributes.position as THREE.BufferAttribute, l = pts.map((p) => { const q = at(p); if (q && p && flat) q.y += p.dy ?? 0; return q || null; }); let last = l.find((k) => k) ?? V(); l.forEach((p, i) => { const q = (p ?? last).clone(); last = p ?? last; const n = flat ? V(q.x, 0, q.z).normalize() : V(0, 0.6, q.z > 0 ? 0.8 : -0.8), s = flat ? UP : V(1, 0, 0); q.addScaledVector(n, 0.014); const A = q.clone().addScaledVector(s, w).applyMatrix4(M), B = q.clone().addScaledVector(s, -w).applyMatrix4(M); a.setXYZ(i * 2, A.x, A.y, A.z); a.setXYZ(i * 2 + 1, B.x, B.y, B.z); }); a.needsUpdate = true; g.computeVertexNormals(); };
    ribbon(this.belt, this.ring, 0.016, true); ribbon(this.strap, this.neck, 0.012, false);
  }
  /** Le même, pendu à sa patère. */
  static pendu(assets: Assets, color: string) {
    const o = new THREE.Group(), mat = assets.plain(color, 0.95, 0, true, { side: THREE.DoubleSide }), g = new THREE.PlaneGeometry(1, 1, 18, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, t = 0.5 - p.getY(i), w = t < 0.3 ? 0.07 + t * 0.25 : 0.145 + (t - 0.3) * 0.06; p.setXYZ(i, u * w, -0.1 - t * 0.78, 0.035 + Math.cos(u * 7 + t * 3) * 0.014 * (0.4 + t) + (1 - Math.abs(u)) * 0.012); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true;
    const loop = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.068, -0.1, 0.03), V(-0.03, -0.01, 0.03), V(0, 0.012, 0.03), V(0.03, -0.01, 0.03), V(0.068, -0.1, 0.03)]), 20, 0.005, 6), mat), iron = assets.plain('#8f8574', 0.35, 0.9, true), pin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 10), iron); pin.rotation.x = Math.PI / 2; pin.position.set(0, 0, 0.035); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 10), iron); knob.position.set(0, 0.004, 0.072); const w = new THREE.Group(); w.add(m, loop); w.name = 'tissu'; o.add(w, pin, knob); return o;
  }
}

// ---------- Boulangerie ----------
/** Matière du pain : 0 = pâte crue, 1 = croûte dorée ; la couleur l'assombrit ensuite. */
export function mie(crust: THREE.Material) {
  const m = (crust as THREE.MeshStandardMaterial).clone(), u = { value: 0 }; m.userData.k = u; m.onBeforeCompile = (s) => { s.uniforms.uCuit = u; s.fragmentShader = 'uniform float uCuit;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(vec3(.60,.49,.33), diffuseColor.rgb, uCuit);'); }; m.customProgramCacheKey = () => 'mie'; return m;
}
/** Pâton ou baguette : longueur et rayon valent 1, on les étire à volonté sans déformer les bouts. */
export function baguette() { const p: THREE.Vector2[] = []; for (let i = 0; i <= 40; i++) { const t = -Math.cos((i / 40) * Math.PI); p.push(new THREE.Vector2(Math.max(0.001, (1 - Math.abs(t) ** 3.4) ** 0.62), t / 2)); } const g = new THREE.LatheGeometry(p, 24), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * 0.8, a.getY(i) * 1.6); return g; }
/** Plaque à quatre gouttières. */
export function plaque(assets: Assets) {
  const o = new THREE.Group(), m = assets.plain('#4b4e50', 0.45, 0.75, true, { side: THREE.DoubleSide }), g = new THREE.PlaneGeometry(0.66, 0.42, 1, 64); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = z / 0.095 + 2; p.setY(i, Math.abs(z) > 0.2 ? 0.024 : 0.022 - Math.abs(Math.sin(k * Math.PI)) * 0.018); } g.computeVertexNormals(); const s = new THREE.Mesh(g, m); s.castShadow = s.receiveShadow = true; o.add(s, box(m, 0.012, 0.018, 0.42, -0.33, 0.015), box(m, 0.012, 0.018, 0.42, 0.33, 0.015)); return o;
}
export function lame(assets: Assets) { const o = new THREE.Group(); o.add(box(assets.plain('#9a5f35', 0.5, 0, true), 0.012, 0.012, 0.11, 0, 0.03, -0.075), box(assets.plain('#cfd5d8', 0.2, 1, true), 0.0015, 0.018, 0.045, 0, 0.012, 0)); return o; }

// ---------- Caisse ----------
export const VALEURS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
const faces = new Map<number, THREE.Material[]>();
/** Pièce ou billet (dessin inventé pour le jeu). */
export function monnaie(assets: Assets, v: number) {
  if (v >= 5) {
    const c = ({ 5: '#8f9a94', 10: '#c06a55', 20: '#5b7fae', 50: '#cf8f45' } as Record<number, string>)[v], w = 0.115 + v * 0.0005, g = new THREE.PlaneGeometry(w, 0.064, 10, 1); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.001 + 0.0035 * Math.cos((p.getX(i) / w) * 3));
    let m = faces.get(v); if (!m) { const t = picture(512, 280, (x, W, H) => { const k = x.createLinearGradient(0, 0, W, H); k.addColorStop(0, '#f1ece0'); k.addColorStop(0.5, c); k.addColorStop(1, '#efe6d6'); x.fillStyle = k; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 2; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(W * 0.62, H * 0.5, 20 + i * 11, 0, 7); x.stroke(); } x.fillStyle = 'rgba(35,38,45,.55)'; for (let i = 0; i < 3; i++) { const X = 210 + i * 74; x.fillRect(X, 90, 54, 130); x.clearRect(0, 0, 0, 0); x.fillStyle = 'rgba(240,236,226,.7)'; x.beginPath(); x.arc(X + 27, 140, 17, Math.PI, 0); x.rect(X + 10, 140, 34, 80); x.fill(); x.fillStyle = 'rgba(35,38,45,.55)'; } x.fillStyle = '#23262c'; x.font = '700 92px Georgia, serif'; x.fillText(String(v), 26, 108); x.font = '700 54px Georgia, serif'; x.textAlign = 'right'; x.fillText(String(v), W - 24, H - 24); x.font = '26px Georgia, serif'; x.fillText('Banque des Tilleuls', W - 24, 40); }); m = [new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide })]; assets.insideMats.add(m[0] as THREE.MeshStandardMaterial); faces.set(v, m); }
    const k = new THREE.Mesh(g, m[0]); k.receiveShadow = true; return k;
  }
  const r = ({ 0.1: 0.0105, 0.2: 0.0115, 0.5: 0.0125, 1: 0.0121, 2: 0.0133 } as Record<number, number>)[v] * 1.12; let m = faces.get(v);
  if (!m) { const gold = '#b8923f', grey = '#b9bcbd', t = picture(128, 128, (x) => { const ring = v === 1 ? gold : v === 2 ? grey : gold, mid = v === 1 ? grey : gold; x.fillStyle = ring; x.fillRect(0, 0, 128, 128); if (v >= 1) { x.fillStyle = mid; x.beginPath(); x.arc(64, 64, 44, 0, 7); x.fill(); } x.fillStyle = 'rgba(40,30,10,.8)'; x.font = '700 58px Georgia, serif'; x.textAlign = 'center'; x.fillText(v < 1 ? String(v * 100) : String(v), 64, 84); }); const e = assets.plain(v === 2 ? grey : gold, 0.35, 0.85, true), f = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.55 }); assets.insideMats.add(f); m = [e, f, f]; faces.set(v, m); }
  const k = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.0022, 28), m); k.castShadow = k.receiveShadow = true; return k;
}
/** Tiroir-caisse : une case par pièce devant, par billet derrière. Rend aussi le centre de chaque case. */
export function tiroir(assets: Assets) {
  const o = new THREE.Group(), dark = assets.plain('#1d2022', 0.55, 0.1, true), steel = assets.plain('#8d9396', 0.35, 0.8, true), cases = new Map<number, THREE.Vector3>(); o.add(box(dark, 0.44, 0.01, 0.34, 0, 0.005, 0), box(steel, 0.46, 0.055, 0.012, 0, 0.027, 0.175)); for (const x of [-0.22, 0.22]) o.add(box(dark, 0.01, 0.045, 0.34, x, 0.025, 0)); o.add(box(dark, 0.44, 0.045, 0.008, 0, 0.025, 0.035));
  [0.1, 0.2, 0.5, 1, 2].forEach((v, i) => { const x = -0.176 + i * 0.088; if (i) o.add(box(dark, 0.006, 0.04, 0.13, x - 0.044, 0.022, 0.1)); cases.set(v, V(x, 0.02, 0.1)); for (let k = 0; k < 16; k++) { const c = monnaie(assets, v); c.position.set(x + (((k * 7) % 5) - 2) * 0.011, 0.012 + Math.floor(k / 6) * 0.0026, 0.1 + (((k * 3) % 5) - 2) * 0.018); c.rotation.set(((k * 5) % 7) * 0.03 - 0.1, k, 0); o.add(c); } });
  [5, 10, 20].forEach((v, i) => { const x = -0.146 + i * 0.146; if (i) o.add(box(dark, 0.006, 0.04, 0.19, x - 0.073, 0.022, -0.065)); cases.set(v, V(x, 0.03, -0.06)); for (let k = 0; k < 5; k++) { const b = monnaie(assets, v); b.rotation.y = Math.PI / 2 + ((k * 3) % 4) * 0.015; b.position.set(x, 0.012 + k * 0.002, -0.06); o.add(b); } }); return { o, cases };
}
/** Terminal de carte bancaire. */
export function terminal(assets: Assets) { const o = new THREE.Group(), m = assets.plain('#22262a', 0.45, 0, true), k = assets.plain('#d8dcdd', 0.5, 0, true); o.add(box(m, 0.075, 0.03, 0.15, 0, 0.018, 0), box(assets.plain('#9fc6b1', 0.2, 0, true, { emissive: '#2f5d47', emissiveIntensity: 0.6 }), 0.056, 0.003, 0.035, 0, 0.034, -0.045)); for (let i = 0; i < 12; i++) o.add(box(k, 0.012, 0.004, 0.009, -0.018 + (i % 3) * 0.018, 0.035, -0.01 + Math.floor(i / 3) * 0.015)); return o; }

// ---------- Livraison ----------
/** Colis en carton avec ruban adhésif et étiquette. */
export function colis(assets: Assets, nom: string, adresse: string, k: number) {
  const o = new THREE.Group(), sx = [0.34, 0.4, 0.3][k % 3], sy = [0.22, 0.2, 0.28][k % 3], sz = [0.26, 0.3, 0.26][k % 3], card = (label: boolean) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.92, map: picture(512, 400, (x, W, H) => { x.fillStyle = '#b58a5b'; x.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${i % 2 ? '90,60,30' : '225,190,140'},.06)`; x.fillRect(Math.random() * W, Math.random() * H, 40 + Math.random() * 90, 1.5); } if (!label) return; x.fillStyle = 'rgba(214,190,150,.75)'; x.fillRect(0, H * 0.42, W, H * 0.16); x.fillStyle = '#f7f6f1'; x.fillRect(70, 55, 372, 290); x.fillStyle = '#d8372f'; x.fillRect(70, 55, 372, 46); write(x, 'Livraison en ville', 88, 90, 34, HAND, '#fff'); write(x, nom, 90, 165, 62, PEN, '#20242b'); wrapText(x, adresse, 38, HAND, 330).forEach((l, i) => write(x, l, 90, 215 + i * 42, 38, HAND, '#33373d')); for (let i = 0; i < 46; i++) x.fillRect(92 + i * 7, 308, (i * 7) % 5 > 2 ? 4 : 2, 28); }) }); assets.insideMats.add(m); return m; }, side = card(false), top = card(true);
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), [side, side, top, side, side, side]); m.position.y = sy / 2; m.castShadow = m.receiveShadow = true; o.add(m); return o;
}
/** Plaque de rue émaillée avec un numéro. */
export function numero(n: string) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.012), new THREE.MeshStandardMaterial({ roughness: 0.28, map: picture(256, 192, (x, W, H) => { x.fillStyle = '#f2f2ee'; x.fillRect(0, 0, W, H); x.fillStyle = '#1f4f96'; x.fillRect(9, 9, W - 18, H - 18); x.fillStyle = '#fbfbf7'; x.font = '700 124px Georgia, serif'; x.textAlign = 'center'; x.fillText(n, W / 2, 138); }) })); m.castShadow = true; return m; }
/** Consigne à colis : six casiers, un écran. Les casiers ouverts sont vraiment creux. */
export function consigne(assets: Assets) {
  const o = new THREE.Group(), body = assets.plain('#2f5a4c', 0.45, 0.2), door = assets.plain('#e9b949', 0.45, 0.1), dark = assets.plain('#23282a', 0.8), P = (m: THREE.Material, a: number, b: number, c: number, x: number, y: number, z: number) => o.add(box(m, a, b, c, x, y, z));
  P(body, 2.0, 0.12, 0.56, 0, 0.06, 0); P(body, 2.0, 0.08, 0.62, 0, 1.86, 0); P(dark, 1.98, 1.72, 0.03, 0, 0.96, -0.26); for (const x of [-0.99, -0.47, 0.05, 0.57, 0.99]) P(body, 0.03, 1.72, 0.54, x, 0.96, 0); for (const y of [0.7, 1.27]) P(body, 1.56, 0.03, 0.54, -0.21, y, 0); P(body, 0.4, 1.72, 0.5, 0.78, 0.96, 0);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = -0.73 + i * 0.52, y = 0.41 + j * 0.57; if (j === 1) { const d = new THREE.Group(); d.add(box(door, 0.48, 0.52, 0.018, 0.24, 0, 0)); d.position.set(x - 0.24, y, 0.27); d.rotation.y = -1.9; o.add(d); } else P(door, 0.48, 0.52, 0.018, x, y, 0.265); }
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), new THREE.MeshStandardMaterial({ roughness: 0.3, emissive: '#fff', emissiveIntensity: 0.75, emissiveMap: picture(384, 280, (x, W, H) => { x.fillStyle = '#12302a'; x.fillRect(0, 0, W, H); x.fillStyle = '#f2d078'; x.font = '700 44px system-ui, sans-serif'; x.fillText('Colis du jour', 30, 80); x.fillStyle = '#dff0e8'; x.font = '30px system-ui, sans-serif'; x.fillText('Livreurs : touche', 30, 150); x.fillText('l’écran pour partir', 30, 190); x.fillText('en tournée.', 30, 230); }), color: '#0c1a17' })); s.position.set(0.78, 1.38, 0.252); o.add(s);
  const t = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.2), new THREE.MeshStandardMaterial({ roughness: 0.5, map: picture(1024, 136, (x, W, H) => { x.fillStyle = '#2f5a4c'; x.fillRect(0, 0, W, H); x.fillStyle = '#f6ecd2'; x.font = '700 84px Georgia, serif'; x.textAlign = 'center'; x.fillText('Consigne à colis', W / 2, 98); }) })); t.position.set(0, 2.02, 0.02); o.add(t, box(body, 1.6, 0.26, 0.03, 0, 2.02, 0)); return o;
}
