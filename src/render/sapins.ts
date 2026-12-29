// Sapins enneigés : de vraies branches tout près, une image peinte au loin. Un seul dessin pour chaque sorte.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hasard } from '../world/ailleurs';

export type Arbre = { x: number; y: number; z: number; s: number; r: number };
const PRES = 46, NB = 60;
/** Une rangée d'aiguilles de chaque côté d'un trait. */
function rameau(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, l: number, R: () => number, teintes: string[], e = 1.6) {
  const n = Math.max(6, Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.5)), a = Math.atan2(y1 - y0, x1 - x0); c.lineCap = 'round'; c.lineWidth = e * 1.5; c.strokeStyle = '#3b2c1e'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); for (let i = 0; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, k = l * (1 - t * 0.55) * (0.7 + R() * 0.5); c.lineWidth = e; for (const s of [-1, 1]) { c.strokeStyle = teintes[Math.floor(R() * teintes.length)]; const b = a + s * (0.75 + R() * 0.35); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * k, y + Math.sin(b) * k); c.stroke(); } }
}
const VERTS = ['#1c3323', '#23402b', '#2b4a30', '#18291e', '#345638'];
export function tex(w: number, h: number, f: (c: CanvasRenderingContext2D) => void) { const k = document.createElement('canvas'); k.width = w; k.height = h; const c = k.getContext('2d')!; f(c); /* sous les bords transparents : du vert, pas du noir */ const d = c.getImageData(0, 0, w, h), o = d.data; for (let i = 0; i < o.length; i += 4) if (o[i + 3] < 8) { o[i] = 40; o[i + 1] = 62; o[i + 2] = 46; o[i + 3] = 0; } const t = new THREE.DataTexture(new Uint8Array(o.buffer.slice(0)), w, h, THREE.RGBAFormat); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; }

export class Sapins {
  private pres: THREE.InstancedMesh[] = []; private loin: THREE.InstancedMesh; private M: THREE.Matrix4[]; private t = 9; private der = new THREE.Vector3(1e9, 0, 0);
  constructor(parent: THREE.Object3D, public list: Arbre[], private o: { x: number; z: number }, neige = 1) {
    const R = hasard(77);
    // Branche vue de dessus : pied à gauche, pointe à droite
    const br = tex(256, 160, (c) => { for (let i = 0; i < 11; i++) { const x = 16 + i * 19, l = 62 * (1 - i / 13); for (const s of [-1, 1]) rameau(c, x, 80, x + l * 0.8, 80 + s * l, 11, R, VERTS); } rameau(c, 4, 80, 250, 80, 13, R, VERTS, 2); if (neige) for (let i = 0; i < 150; i++) { const x = 10 + R() * 215, m = 60 * (1 - x / 260); c.fillStyle = `rgba(${238 + R() * 14},${243 + R() * 10},252,${0.55 + R() * 0.45})`; c.beginPath(); c.ellipse(x, 80 + (R() + R() - 1) * m, 5 + R() * 11, 3 + R() * 6, R() * 3, 0, 7); c.fill(); } });
    // Arbre entier, de face
    const ar = tex(192, 320, (c) => { c.fillStyle = '#3a2b1e'; c.fillRect(92, 270, 8, 50); for (let i = 0; i < 26; i++) { const k = i / 25, y = 292 - k * 270, l = 88 * (1 - k) ** 0.9 + 4; for (const s of [-1, 1]) for (let q = 0; q < 4; q++) { const u = l * (0.45 + 0.55 * ((q + R() * 0.6) / 4)); rameau(c, 96, y - 6, 96 + s * u, y + 6 + u * 0.24, 8, R, VERTS, 1.4); } if (neige) for (let q = 0; q < 4 + l / 9; q++) { const u = (R() * 2 - 1) * l * 0.92; c.fillStyle = `rgba(${236 + R() * 16},${242 + R() * 10},252,${0.6 + R() * 0.4})`; c.beginPath(); c.ellipse(96 + u, y - 3 + Math.abs(u) * 0.22, 5 + R() * 9, 2 + R() * 2.6, Math.sign(u) * 0.24, 0, 7); c.fill(); } } });
    // Vraies branches : des feuilles courbées, posées en étages autour du tronc (arbre de 8 m)
    const L: THREE.BufferGeometry[] = [], nor = new THREE.Vector3(); for (let e = 0; e < 11; e++) { const k = e / 10, y = 0.9 + k * 6.6, l = 2.15 * (1 - k) ** 0.85 + 0.3, n = e < 4 ? 10 : e < 8 ? 8 : 6; for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(l, l * 0.8, 2, 1), a = (i / n) * 6.283 + e * 1.1 + R() * 0.3, P = g.attributes.position, pen = 0.18 + (1 - k) * 0.16 + R() * 0.12; g.translate(l / 2, 0, 0); g.rotateX(-Math.PI / 2); for (let q = 0; q < P.count; q++) { const u = P.getX(q) / l; P.setY(q, P.getY(q) - Math.abs(P.getZ(q)) * 0.28 - pen * l * (u + u * u * 0.6) + 0.02); } g.rotateZ(0); g.rotateY(a); g.translate(0, y + 0.25, 0); const N = g.attributes.normal; for (let q = 0; q < P.count; q++) { nor.set(P.getX(q) * 0.45, l, P.getZ(q) * 0.45).normalize(); N.setXYZ(q, nor.x, nor.y, nor.z); } L.push(g); } }
    const feuilles = mergeGeometries(L)!, tronc = new THREE.CylinderGeometry(0.012, 0.17, 7.3, 6, 1); tronc.translate(0, 3.55, 0);
    const mb = new THREE.MeshStandardMaterial({ map: br, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.95, color: new THREE.Color(1.05, 1, 0.91) }); mb.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;'); };
    for (const [g, m] of [[feuilles, mb], [tronc, new THREE.MeshStandardMaterial({ color: '#39322a', roughness: 1 })]] as const) { const im = new THREE.InstancedMesh(g, m, NB); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; parent.add(im); this.pres.push(im); }
    const X = [0, Math.PI / 2].map((r) => { const g = new THREE.PlaneGeometry(5, 8.3); g.translate(0, 4.05, 0); g.rotateY(r); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) { nor.set(g.attributes.position.getX(i) * 0.5, 1, g.attributes.position.getZ(i) * 0.5).normalize(); N.setXYZ(i, nor.x, nor.y, nor.z); } const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); return g; });
    const ma = new THREE.MeshStandardMaterial({ map: ar, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, color: new THREE.Color(0.74, 0.8, 0.9) }); ma.onBeforeCompile = mb.onBeforeCompile; this.loin = new THREE.InstancedMesh(mergeGeometries(X)!, ma, list.length); this.loin.frustumCulled = false; this.loin.castShadow = false; this.loin.receiveShadow = true; parent.add(this.loin);
    const q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); this.M = list.map((a) => new THREE.Matrix4().compose(new THREE.Vector3(a.x, a.y, a.z), q.setFromAxisAngle(Y, a.r).clone(), new THREE.Vector3(a.s, a.s * (0.92 + (a.r % 1) * 0.2), a.s)));
  }
  /** Répartit les arbres selon la distance à la caméra (quatre fois par seconde au plus). */
  update(dt: number, cam: THREE.Vector3, qualite = 1) {
    if ((this.t += dt) < 0.25 && this.der.distanceTo(cam) < 6) return; this.t = 0; this.der.copy(cam); const x = cam.x - this.o.x, z = cam.z - this.o.z, max = PRES * qualite, D: [number, number][] = []; this.list.forEach((a, i) => { const d = Math.hypot(a.x - x, a.z - z); if (d < max) D.push([d, i]); }); D.sort((a, b) => a[0] - b[0]); const P = new Set(D.slice(0, NB).map((d) => d[1])); let n = 0, f = 0; for (let i = 0; i < this.M.length; i++) if (P.has(i)) { for (const m of this.pres) m.setMatrixAt(n, this.M[i]); n++; } else this.loin.setMatrixAt(f++, this.M[i]);
    for (const m of this.pres) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; } this.loin.count = f; this.loin.instanceMatrix.needsUpdate = true;
  }
}
