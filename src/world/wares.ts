// Fabrique les objets qui sortent des magasins : articles, sac en papier, panier, vêtements sur cintre, assiettes.
import { entiere } from '../core/flux';
import { dessinable } from '../core/mobile';
import * as THREE from 'three';
import type { Assets } from '../core/assets';
import { Character } from '../entities/character';
import { habit, piece } from '../entities/habits';
import type { Plat } from '../data/articles';
import { Goods, type Forme } from './goods';
import type { Places } from './places';

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; return k; };
/** Un article seul, posé sur son socle (y = 0). */
export function article(assets: Assets, places: Places, art: string, f: Forme): THREE.Object3D {
  const o = new THREE.Group();
  if (f.k === 'modele') { const p = assets.prop(f.m, true, f.only ? new RegExp(f.only) : undefined); p.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(p), c = b.getCenter(new THREE.Vector3()), k = new THREE.Group(); p.position.sub(new THREE.Vector3(c.x, b.min.y, c.z)); k.add(p); k.scale.setScalar(f.s ?? 1); o.add(k); return o; }
  if (f.k === 'baguette' || f.k === 'pain' || f.k === 'tartelette') {
    const { geo, crust } = places.baked!;
    if (f.k === 'baguette') { const m = mesh(geo.baguette, crust, 0, 0.031); m.rotation.z = Math.PI / 2; o.add(m); }
    else if (f.k === 'pain') { const m = mesh(geo.pain, crust, 0, 0.06); if (f.s) m.scale.set(...f.s); o.add(m); }
    else { const col = (c: string) => assets.plain(c, 0.4, 0, true); o.add(mesh(geo.fond, crust, 0, 0.015), mesh(geo.creme, col('#f0d9a0'), 0, 0.035)); for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI * 2; o.add(mesh(geo.fruit, col(f.c!), k < 6 ? Math.cos(a) * 0.048 : 0, 0.048, k < 6 ? Math.sin(a) * 0.048 : 0)); } }
    return o;
  }
  return Goods.one(assets, art, f as Extract<Forme, { w: number }>);
}

/** Sac en papier kraft, bords pincés, ouvert sur le dessus. */
export function sac(assets: Assets) {
  const o = new THREE.Group(), kraft = assets.mat('rough_linen', { size: 1.2, flat: true, color: '#b98d5c', inside: true, side: THREE.DoubleSide, normal: 0.25, rough: 0.95 }), w = 0.13, d = 0.08, h = 0.34, p: number[] = [], uv: number[] = [], idx: number[] = [], ring = (y: number, W: number, D: number) => { const l: [number, number][] = [[-W, D], [0, D * 1.04], [W, D], [W * 0.93, 0], [W, -D], [0, -D * 1.04], [-W, -D], [-W * 0.93, 0]]; l.forEach(([x, z], i) => { p.push(x, y, z); uv.push(i / 8, y); }); };
  ring(0, w, d); ring(0.1, w * 1.01, d * 1.03); ring(0.22, w * 0.99, d); ring(h, w * 1.02, d * 0.97); for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const a = r * 8 + i, b = r * 8 + ((i + 1) % 8); idx.push(a, b, b + 8, a, b + 8, a + 8); } for (let i = 1; i < 7; i++) idx.push(0, i + 1, i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const flat = g.toNonIndexed(); flat.computeVertexNormals(); o.add(mesh(flat, kraft));
  for (const z of [-d, d]) { const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.05, 0], [-0.045, 0.07], [0, 0.1], [0.045, 0.07], [0.05, 0]].map(([x, y]) => new THREE.Vector3(x, h - 0.02 + y, z * 0.98))), 14, 0.004, 6); o.add(mesh(t, assets.plain('#a57a4a', 0.9, 0, true))); } return o;
}
/** Panier de course rouge. */
export function panier(assets: Assets) {
  const o = new THREE.Group(), red = assets.plain('#b3261e', 0.5, 0, true), W = 0.42, D = 0.28, H = 0.2; o.add(mesh(new THREE.BoxGeometry(W, 0.012, D), red, 0, 0.006));
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const y = 0.03 + i * 0.05; o.add(mesh(new THREE.BoxGeometry(W, 0.018, 0.01), red, 0, y, (s * D) / 2), mesh(new THREE.BoxGeometry(0.01, 0.018, D), red, (s * W) / 2, y)); } for (const x of [-0.2, -0.1, 0, 0.1, 0.2]) o.add(mesh(new THREE.BoxGeometry(0.012, H, 0.011), red, x, H / 2, (s * D) / 2)); for (const z of [-0.09, 0, 0.09]) o.add(mesh(new THREE.BoxGeometry(0.011, H, 0.012), red, (s * W) / 2, H / 2, z)); o.add(mesh(new THREE.BoxGeometry(W + 0.03, 0.02, 0.02), red, 0, H, (s * D) / 2), mesh(new THREE.BoxGeometry(0.02, 0.02, D + 0.03), red, (s * W) / 2, H)); }
  const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.2, 0.2], [-0.17, 0.32], [0, 0.36], [0.17, 0.32], [0.2, 0.2]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 18, 0.007, 6); o.add(mesh(t, assets.plain('#2a2d31', 0.5, 0, true))); return o;
}

/** Vêtement tel qu'il tombe, sans personne dedans, accroché à un cintre (les chaussures sont posées). */
/** En boutique, les chaussures ouvertes sont présentées sur un pied de vitrine blanc, pas sur de la peau. */
async function vitrine(map: THREE.Texture) {
  const im = dessinable(await entiere(map, 1024)), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d')!; x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const r = a[i], g = a[i + 1], b = a[i + 2], l = (r * 0.3 + g * 0.59 + b * 0.11) / 255, k = THREE.MathUtils.smoothstep(l, 0.2, 0.27) * (1 - THREE.MathUtils.smoothstep(l, 0.5, 0.56)) * THREE.MathUtils.smoothstep((r - b) / Math.max(1, r), 0.2, 0.34); if (k > 0) { const s = 0.72 + l * 0.45; a[i] += (232 * s - r) * k; a[i + 1] += (227 * s - g) * k; a[i + 2] += (217 * s - b) * k; } }
  x.putImageData(d, 0, 0); const t = map.clone(); t.source = new THREE.Source(c) as never; t.needsUpdate = true; return t;
}
const mannequin = new Map<string, Character>(), ready = new Map<string, THREE.Group>();
export async function cintre(assets: Assets, id: string, bind: (m: THREE.MeshStandardMaterial) => void) {
  const had = ready.get(id); if (had) return had.clone(); const h = habit(id)!, pc = await piece(assets, id), av = id[0] === 'h' ? 'Male_Perso' : 'Female_Perso'; let ch = mannequin.get(av); if (!ch) { ch = new Character(assets, { avatar: av, top: null, bottom: null, height: 1 }); ch.update(0); ch.root.updateMatrixWorld(true); mannequin.set(av, ch); }
  const o = new THREE.Group(), v = new THREE.Vector3(), n = new THREE.Vector3(), box = new THREE.Box3();
  for (const part of pc.parts) {
    if (part.nom === 'peau') continue; // la peau visible sous l'ourlet reste au personnage
    const M = part.names.map((k, j) => new THREE.Matrix4().multiplyMatrices(ch!.bones[k].matrixWorld, part.inverses[j])), src = part.geo, P = src.attributes.position, N = src.attributes.normal, si = src.attributes.skinIndex, sw = src.attributes.skinWeight, p = new Float32Array(P.count * 3), q = new Float32Array(P.count * 3), t = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { t.set(0, 0, 0); n.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; const m = M[si.getComponent(i, k)]; t.addScaledVector(v.fromBufferAttribute(P, i).applyMatrix4(m), w); n.addScaledVector(v.fromBufferAttribute(N, i).transformDirection(m), w); } n.normalize(); t.toArray(p, i * 3); n.toArray(q, i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('uv', src.attributes.uv); g.setIndex(src.index);
    if (h.ventre && src.index) { const [bas, haut] = h.ventre, I = src.index, L: number[] = []; for (let i = 0; i < I.count; i += 3) { const T = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], y = (p[T[0] * 3 + 1] + p[T[1] * 3 + 1] + p[T[2] * 3 + 1]) / 3; if (y < bas || y > haut) L.push(...T); } g.setIndex(L); } const mat = part.mat.clone(); if (mat.map && /talons|sandales/.test(id)) mat.map = await vitrine(mat.map); bind(mat); o.add(mesh(g, mat)); g.computeBoundingBox(); box.union(g.boundingBox!);
  }
  const c = box.getCenter(new THREE.Vector3()), shoes = h.slot === 'pieds'; o.children.forEach((k) => (k as THREE.Mesh).geometry.translate(-c.x, shoes ? -box.min.y : -box.max.y, -c.z));
  if (!shoes) { const iron = assets.plain('#6b7075', 0.35, 0.8, true), wood = assets.plain('#b98f5e', 0.55, 0, true), wd = h.slot === 'bas' ? 0.15 : 0.17; o.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.03], [0, 0.03], [0.022, 0.05], [0, 0.072], [-0.02, 0.055]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 16, 0.0025, 6), iron), mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3((h.slot === 'bas' ? [[-wd, -0.02], [0, -0.012], [wd, -0.02]] : [[-wd, -0.075], [-0.07, -0.03], [0, -0.012], [0.07, -0.03], [wd, -0.075]]).map(([x, y]) => new THREE.Vector3(x, y, 0))), 16, 0.007, 8), wood)); }
  const w = new THREE.Group(); w.add(o); ready.set(id, w); return w.clone();
}

/** Plats servis au restaurant. Le groupe « reste » rétrécit quand on mange. */
export function plat(assets: Assets, places: Places, p: Plat) {
  const o = new THREE.Group(), r = new THREE.Group(); r.name = 'reste'; o.add(r); const C = (c: string, rough = 0.5) => assets.plain(c, rough, 0, true), crust = places.baked!.crust, L = (pr: [number, number][], m: THREE.Material, seg = 36) => { const k = mesh(new THREE.LatheGeometry(pr.map(([x, y]) => new THREE.Vector2(x, y)), seg), m); return k; }, white = assets.plain('#f5f3ee', 0.18, 0, true, { side: THREE.DoubleSide }), rnd = (() => { let s = 5; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const plate = () => L([[0, 0], [0.075, 0], [0.085, 0.006], [0.135, 0.02], [0.133, 0.024], [0.085, 0.01], [0, 0.008]], white, 48);
  if (p === 'soupe') { o.add(plate(), (() => { const k = L([[0, 0.012], [0.04, 0.012], [0.075, 0.035], [0.088, 0.062], [0.085, 0.063], [0.07, 0.036], [0.035, 0.016], [0, 0.016]], white, 48); return k; })()); const s = mesh(new THREE.CircleGeometry(0.08, 40), assets.plain('#cf7a2c', 0.22, 0, true), 0, 0.052); s.rotation.x = -Math.PI / 2; r.add(s); for (let i = 0; i < 9; i++) { const a = rnd() * 6.3, d = rnd() * 0.055, k = mesh(new THREE.BoxGeometry(0.011, 0.008, 0.011), i % 3 ? crust : C('#5d8a3a'), Math.cos(a) * d, 0.054, Math.sin(a) * d); k.rotation.y = a; r.add(k); } }
  if (p === 'poulet') {
    o.add(plate()); const skin = new THREE.MeshPhysicalMaterial({ color: '#a8622a', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, map: (crust as THREE.MeshStandardMaterial).map, bumpMap: (crust as THREE.MeshStandardMaterial).map, bumpScale: 1.5 });
    const leg = L([[0, 0], [0.012, 0.002], [0.011, 0.02], [0.009, 0.045], [0.02, 0.07], [0.036, 0.1], [0.04, 0.125], [0.03, 0.15], [0, 0.158]], skin, 28); leg.scale.set(1, 1, 0.82); leg.rotation.set(Math.PI / 2, 0, 0.7); leg.position.set(0.035, 0.038, -0.07); r.add(leg); const bone = L([[0, -0.02], [0.007, -0.018], [0.0055, 0], [0.0055, 0.03]], C('#efe3cd', 0.6), 14); bone.rotation.copy(leg.rotation); bone.position.copy(leg.position); o.add(bone);
    for (let i = 0; i < 8; i++) { const k = mesh(new THREE.SphereGeometry(0.02 + rnd() * 0.006, 16, 12), crust, -0.06 + (i % 3) * 0.032 + rnd() * 0.01, 0.026 + (i > 5 ? 0.022 : 0), 0.015 + Math.floor((i % 6) / 3) * 0.034 + rnd() * 0.01); k.scale.set(1.25, 0.8, 1); k.rotation.y = rnd() * 6; r.add(k); } for (let i = 0; i < 7; i++) { const k = mesh(new THREE.SphereGeometry(0.006, 8, 6), C('#4f7d34', 0.6), 0.02 + rnd() * 0.06, 0.016, 0.04 + rnd() * 0.04); k.scale.set(2.4, 0.4, 1); k.rotation.y = rnd() * 6; r.add(k); }
  }
  if (p === 'tarte') { o.add(plate()); const part = (r0: number, y: number, h: number, m: THREE.Material) => { const k = mesh(new THREE.CylinderGeometry(r0, r0, h, 20, 1, false, 0, 0.85), m, 0.0, y, 0); return k; }, g = new THREE.Group(); g.add(part(0.135, 0.018, 0.018, crust), part(0.126, 0.03, 0.01, C('#e8c377', 0.35))); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const a = 0.1 + (i / 6) * 0.72, d = 0.035 + j * 0.036, k = mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.004, 18, 1, false, 0, Math.PI), C(i % 2 ? '#d99a3a' : '#e6b04e', 0.3), Math.sin(a) * d, 0.037, Math.cos(a) * d); k.rotation.set(0.25, a, 0); g.add(k); } g.position.set(-0.03, 0, -0.07); r.add(g); }
  if (p === 'jus') { const v = L([[0, 0.003], [0.03, 0], [0.036, 0.12], [0.034, 0.12], [0.0285, 0.006]], assets.plain('#eef6f8', 0.05, 0, true, { transparent: true, opacity: 0.35, side: THREE.DoubleSide })); v.castShadow = false; o.add(v); r.add(L([[0, 0.006], [0.028, 0.006], [0.0335, 0.095], [0, 0.095]], assets.plain('#d9a63a', 0.1, 0, true, { transparent: true, opacity: 0.85 }))); }
  return o;
}
