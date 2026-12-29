/** Les modèles des cachettes : façade vers +z, posées au sol en (0, 0, 0). */
import * as THREE from 'three';

export type Genre = 'placard' | 'porte' | 'tableau' | 'miroir' | 'lit' | 'trappe' | 'dalle' | 'neige-trappe' | 'foin' | 'benne' | 'toilettes' | 'buisson' | 'tuyau' | 'neige' | 'feuilles' | 'valise' | 'chariot' | 'casier' | 'igloo' | 'sapin' | 'tronc' | 'lianes' | 'epave' | 'rochers';
/** Ce par quoi on regarde une fois caché. */ export type Fente = 'fente' | 'porte' | 'yeux' | 'rond' | 'feuillage';
export type Fiche = {
  /** Texte du gros bouton. */ entrer: string; w: number; d: number; h: number; /** Hauteur des yeux une fois dedans. */ oeil: number; fente: Fente;
  /** Contre un mur. */ mur?: boolean; /** Bloque le passage. */ dur?: boolean;
};
export const FICHES: Record<Genre, Fiche> = {
  placard: { entrer: 'Se cacher dans le placard', w: 1.1, d: 0.55, h: 2.05, oeil: 1.5, fente: 'porte', mur: true, dur: true },
  porte: { entrer: 'Ouvrir la porte secrète', w: 0.95, d: 0.1, h: 2.1, oeil: 1.5, fente: 'porte', mur: true },
  tableau: { entrer: 'Faire pivoter le tableau', w: 1, d: 0.1, h: 2.2, oeil: 1.6, fente: 'yeux', mur: true },
  miroir: { entrer: 'Traverser le miroir', w: 0.9, d: 0.16, h: 2, oeil: 1.5, fente: 'rond', mur: true },
  lit: { entrer: 'Se glisser sous le lit', w: 0.8, d: 0.5, h: 0.4, oeil: 0.22, fente: 'fente' },
  trappe: { entrer: 'Ouvrir la trappe', w: 1.1, d: 1.1, h: 0.08, oeil: 0.28, fente: 'fente' },
  dalle: { entrer: 'Soulever la dalle', w: 1.2, d: 1.2, h: 0.1, oeil: 0.3, fente: 'fente' },
  'neige-trappe': { entrer: 'Ouvrir la trappe', w: 1.1, d: 1.1, h: 0.1, oeil: 0.3, fente: 'fente' },
  foin: { entrer: 'Plonger dans le foin', w: 1.7, d: 1.7, h: 1.5, oeil: 0.9, fente: 'feuillage', dur: true },
  benne: { entrer: 'Se cacher dans la benne', w: 1.7, d: 1, h: 1.25, oeil: 1.3, fente: 'fente', dur: true },
  toilettes: { entrer: 'S’enfermer dans les toilettes', w: 1.1, d: 1.1, h: 2.35, oeil: 1.6, fente: 'fente', dur: true },
  buisson: { entrer: 'Mettre le buisson', w: 1.3, d: 1.3, h: 1.5, oeil: 1.3, fente: 'feuillage' },
  tuyau: { entrer: 'Entrer dans le tuyau', w: 1.5, d: 2, h: 1.4, oeil: 0.55, fente: 'rond', dur: true },
  neige: { entrer: 'Plonger dans la neige', w: 1.6, d: 1.6, h: 0.9, oeil: 0.6, fente: 'rond' },
  feuilles: { entrer: 'Plonger dans les feuilles', w: 1.6, d: 1.6, h: 0.8, oeil: 0.5, fente: 'feuillage' },
  valise: { entrer: 'Entrer dans la valise', w: 1.15, d: 0.6, h: 1.25, oeil: 0.8, fente: 'fente', dur: true },
  chariot: { entrer: 'Se cacher dans les bagages', w: 1.4, d: 0.85, h: 1.45, oeil: 0.9, fente: 'porte', dur: true },
  casier: { entrer: 'Entrer dans le casier', w: 0.8, d: 0.55, h: 1.95, oeil: 1.55, fente: 'fente', dur: true },
  igloo: { entrer: 'Entrer dans l’igloo', w: 2.4, d: 2.4, h: 1.4, oeil: 0.6, fente: 'rond', dur: true },
  sapin: { entrer: 'Entrer dans le sapin creux', w: 1.9, d: 1.9, h: 3.4, oeil: 1.2, fente: 'porte', dur: true },
  tronc: { entrer: 'Entrer dans le tronc creux', w: 1.4, d: 1.4, h: 1.8, oeil: 1.25, fente: 'porte', dur: true },
  lianes: { entrer: 'Passer derrière les lianes', w: 1.7, d: 0.5, h: 2.4, oeil: 1.4, fente: 'feuillage' },
  epave: { entrer: 'Se cacher dans le coffre de l’épave', w: 1.3, d: 0.8, h: 0.9, oeil: 0.7, fente: 'fente', dur: true },
  rochers: { entrer: 'Entrer dans la grotte', w: 2.4, d: 1.8, h: 1.7, oeil: 0.9, fente: 'porte', dur: true },
};

const M = new Map<string, THREE.MeshStandardMaterial>();
function mat(c: number, r = 0.85, m = 0) { const k = c + '|' + r + '|' + m; let x = M.get(k); if (!x) M.set(k, (x = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: THREE.DoubleSide }))); return x; }
function pose(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
const box = (g: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => pose(g, new THREE.BoxGeometry(w, h, d), m, x, y, z);
const cyl = (g: THREE.Object3D, r0: number, r1: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, n = 14, ouvert = false, a = 0, b = Math.PI * 2) => pose(g, new THREE.CylinderGeometry(r0, r1, h, n, 1, ouvert, a, b), m, x, y, z);
/** Un pivot : ce qui s'ouvre tourne autour de lui. */
const pivot = (g: THREE.Object3D, x: number, y: number, z: number) => { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); return p; };
/** Un paquet de boules bosselées (buisson, neige, rochers). */
function tas(g: THREE.Object3D, couleurs: number[], n: number, R: number, H: number, taille: number, graine = 1, detail = 0) {
  let s = graine * 9973; const hasard = () => (s = (s * 48271) % 2147483647) / 2147483647, geo = new THREE.IcosahedronGeometry(1, detail);
  for (let i = 0; i < n; i++) { const a = hasard() * 6.28, d = Math.sqrt(hasard()) * R, y = hasard() * H * (1 - (d / R) * 0.7), r = taille * (0.65 + hasard() * 0.6); const o = pose(g, geo, mat(couleurs[i % couleurs.length], 0.95), Math.sin(a) * d, y, Math.cos(a) * d); o.scale.set(r, r * 0.8, r); o.rotation.set(hasard() * 3, hasard() * 3, hasard() * 3); }
}
/** Des feuilles ou des brins : de petites lames posées au hasard. */
function brins(g: THREE.Object3D, couleurs: number[], n: number, R: number, H: number, l: number, e: number, graine = 3) {
  let s = graine * 7919; const hasard = () => (s = (s * 48271) % 2147483647) / 2147483647, geo = new THREE.PlaneGeometry(e, l), D = new THREE.Object3D();
  for (const [k, c] of couleurs.entries()) { const m = new THREE.InstancedMesh(geo, mat(c, 0.95), Math.ceil(n / couleurs.length)); for (let i = 0; i < m.count; i++) { const a = hasard() * 6.28, d = Math.sqrt(hasard()) * R, y = H * (1 - (d / R) ** 2) * (0.75 + hasard() * 0.35) + k * 0.004; D.position.set(Math.sin(a) * d, y, Math.cos(a) * d); D.rotation.set(hasard() * 3 - 1.5, hasard() * 6, hasard() * 3 - 1.5); D.updateMatrix(); m.setMatrixAt(i, D.matrix); } m.castShadow = true; m.userData.libre = true; g.add(m); }
}
/** Des brins ou des feuilles sur le dessus d'une forme : `rayon(y)` donne sa largeur à la hauteur y. */
function peau(g: THREE.Object3D, couleurs: number[], n: number, rayon: (y: number) => number, H: number, l: number, e: number, penche: number, graine = 5) {
  let s = graine * 6151; const hasard = () => (s = (s * 48271) % 2147483647) / 2147483647, geo = new THREE.PlaneGeometry(e, l), D = new THREE.Object3D();
  for (const c of couleurs) { const m = new THREE.InstancedMesh(geo, mat(c, 0.95), Math.ceil(n / couleurs.length)); for (let i = 0; i < m.count; i++) { const a = hasard() * 6.28, y = hasard() * H, r = rayon(y) + hasard() * 0.05; D.position.set(Math.sin(a) * r, y, Math.cos(a) * r); D.rotation.set((hasard() - 0.5) * penche - 0.25, a, (hasard() - 0.5) * penche, 'YXZ'); D.updateMatrix(); m.setMatrixAt(i, D.matrix); } m.castShadow = true; m.userData.libre = true; g.add(m); }
}
function toile() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160; const x = c.getContext('2d')!;
  const ciel = x.createLinearGradient(0, 0, 0, 160); ciel.addColorStop(0, '#31486b'); ciel.addColorStop(0.6, '#d8a35a'); ciel.addColorStop(1, '#5b4a2a'); x.fillStyle = ciel; x.fillRect(0, 0, 128, 160);
  x.fillStyle = '#2d3b26'; x.beginPath(); x.moveTo(0, 120); x.quadraticCurveTo(40, 80, 80, 115); x.quadraticCurveTo(105, 98, 128, 112); x.lineTo(128, 160); x.lineTo(0, 160); x.fill();
  // Un vieux monsieur à chapeau : ce sont ses yeux qui servent de judas
  x.fillStyle = '#3a2418'; x.fillRect(34, 92, 60, 68); x.fillStyle = '#d9ab80'; x.beginPath(); x.ellipse(64, 68, 24, 30, 0, 0, 7); x.fill(); x.fillStyle = '#1d140e'; x.fillRect(30, 36, 68, 9); x.fillRect(44, 12, 40, 26);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(55, 63, 4.5, 0, 7); x.arc(73, 63, 4.5, 0, 7); x.fill(); x.fillStyle = '#20140c'; x.beginPath(); x.arc(55, 63, 2.2, 0, 7); x.arc(73, 63, 2.2, 0, 7); x.fill(); x.fillStyle = '#4a2d1c'; x.fillRect(48, 80, 32, 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Construit la cachette ; `ouvre(k)` anime ce qui s'ouvre (0 fermé, 1 ouvert). */
export function modele(genre: Genre, graine = 1): { root: THREE.Group; ouvre: (k: number) => void } {
  const g = new THREE.Group(), F = FICHES[genre], { w, d, h } = F; let ouvre: (k: number) => void = (k) => { g.rotation.z = Math.sin(k * 14) * 0.03 * k; };
  const bois = mat(0x8a5a34, 0.7), fonce = mat(0x3c2718, 0.8), noir = mat(0x0b0806, 1), or = mat(0xd9a93f, 0.35, 0.8), fer = mat(0x8a9096, 0.45, 0.6), pierre = mat(0x8d8a82, 0.95);
  if (genre === 'placard') {
    box(g, w, h, 0.04, fonce, 0, h / 2, -d / 2 + 0.02); for (const s of [-1, 1]) box(g, 0.05, h, d, bois, (s * (w - 0.05)) / 2, h / 2, 0); box(g, w, 0.07, d, bois, 0, h - 0.035, 0); box(g, w, 0.1, d, bois, 0, 0.05, 0); box(g, w + 0.08, 0.06, d + 0.05, fonce, 0, h + 0.03, 0);
    const portes = [-1, 1].map((s) => { const p = pivot(g, (s * (w - 0.08)) / 2, 0.1, d / 2 - 0.02), L = w / 2 - 0.05; box(p, L, h - 0.18, 0.03, bois, (-s * L) / 2, (h - 0.18) / 2, 0); box(p, L - 0.14, h - 0.42, 0.012, mat(0x9b6a40, 0.7), (-s * L) / 2, (h - 0.18) / 2, 0.022); box(p, 0.03, 0.14, 0.03, or, -s * (L - 0.06), 0.9, 0.035); return { p, s }; });
    ouvre = (k) => { for (const { p, s } of portes) p.rotation.y = s * k * 1.9; };
  } else if (genre === 'porte') {
    box(g, 0.07, h, d, fonce, -w / 2, h / 2, 0); box(g, 0.07, h, d, fonce, w / 2, h / 2, 0); box(g, w + 0.07, 0.07, d, fonce, 0, h, 0); box(g, w - 0.07, h - 0.04, 0.01, noir, 0, h / 2, -0.035);
    const p = pivot(g, -w / 2 + 0.04, 0, 0.02); box(p, w - 0.08, h - 0.05, 0.04, mat(0xb7a58c, 0.9), (w - 0.08) / 2, h / 2, 0); for (const y of [0.55, 1.45]) box(p, w - 0.3, 0.6, 0.012, mat(0xc4b39a, 0.9), (w - 0.08) / 2, y, 0.026); pose(p, new THREE.SphereGeometry(0.035, 10, 8), or, w - 0.2, 1.05, 0.05);
    ouvre = (k) => { p.rotation.y = -k * 1.7; };
  } else if (genre === 'tableau') {
    box(g, w - 0.14, 1.16, 0.01, noir, 0, 1.55, -0.03);
    const p = pivot(g, -w / 2, 1.55, 0.02); box(p, w, 1.3, 0.04, or, w / 2, 0, 0); const t = new THREE.MeshStandardMaterial({ map: toile(), roughness: 0.6 }); pose(p, new THREE.PlaneGeometry(w - 0.14, 1.16), t, w / 2, 0, 0.022);
    ouvre = (k) => { p.rotation.y = -k * 1.5; };
  } else if (genre === 'miroir') {
    const tour = pose(g, new THREE.TorusGeometry(0.42, 0.055, 10, 40), or, 0, 1.12, 0); tour.scale.set(1, 1.9, 1);
    const glace = pose(g, new THREE.CircleGeometry(0.42, 40), new THREE.MeshStandardMaterial({ color: 0xbfd9ee, roughness: 0.08, metalness: 0.6, emissive: 0x35557a, emissiveIntensity: 0.5 }), 0, 1.12, 0.005); glace.scale.set(1, 1.9, 1);
    pose(g, new THREE.OctahedronGeometry(0.07), mat(0x8fd4ff, 0.15, 0.3), 0, 1.98, 0.03); box(g, 0.6, 0.06, 0.24, fonce, 0, 0.14, 0);
    ouvre = (k) => { (glace.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.5 + k * 3; };
  } else if (genre === 'lit') {
    ouvre = () => {};
  } else if (genre === 'trappe' || genre === 'dalle' || genre === 'neige-trappe') {
    const roc = genre === 'dalle', neige = genre === 'neige-trappe', bord = roc ? pierre : fonce, dessus = roc ? mat(0x9b978c, 0.95) : neige ? mat(0xeef3f8, 0.9) : bois;
    box(g, w, 0.02, d, noir, 0, 0.012, 0); for (const s of [-1, 1]) { box(g, w + 0.12, 0.05, 0.08, bord, 0, 0.025, (s * d) / 2); box(g, 0.08, 0.05, d, bord, (s * w) / 2, 0.025, 0); }
    const p = pivot(g, 0, 0.055, -d / 2 + 0.04);
    if (roc) { box(p, w - 0.08, 0.08, d - 0.08, dessus, 0, 0, d / 2 - 0.04); const a = pose(p, new THREE.TorusGeometry(0.24, 0.02, 8, 30), mat(0x6f6b62, 1), 0, 0.045, d / 2 - 0.04); a.rotation.x = Math.PI / 2; }
    else { for (let i = 0; i < 5; i++) box(p, (w - 0.1) / 5 - 0.012, 0.045, d - 0.1, dessus, -w / 2 + 0.05 + ((w - 0.1) / 5) * (i + 0.5), 0, d / 2 - 0.04); const a = pose(p, new THREE.TorusGeometry(0.08, 0.014, 8, 20), fer, 0, 0.035, d - 0.28); a.rotation.x = Math.PI / 2; }
    ouvre = (k) => { p.rotation.x = -k * 1.7; };
  } else if (genre === 'foin') {
    cyl(g, 0.55, 0.82, 0.8, mat(0xc9a345, 1), 0, 0.4, 0); cyl(g, 0.04, 0.6, 0.65, mat(0xd8b453, 1), 0, 1.12, 0); peau(g, [0xf6dc86, 0xa27d24, 0xd9b450, 0x8c6a1e], 900, (y) => (y < 0.8 ? 0.83 - 0.34 * y : 0.6 - (y - 0.8) * 0.86), 1.42, 0.3, 0.028, 1.3, graine);
    cyl(g, 0.025, 0.025, 0.9, bois, 0.35, 1.2, -0.1).rotation.z = -0.4;
  } else if (genre === 'benne') {
    const vert = mat(0x2f6b45, 0.6, 0.25); box(g, w, 0.06, d, fer, 0, 0.16, 0); for (const s of [-1, 1]) { box(g, w, h - 0.2, 0.06, vert, 0, (h - 0.2) / 2 + 0.16, s * (d / 2 - 0.03)); box(g, 0.06, h - 0.2, d, vert, s * (w / 2 - 0.03), (h - 0.2) / 2 + 0.16, 0); box(g, 0.1, 0.1, d + 0.12, fonce, (s * w) / 2, 0.85, 0); for (const z of [-1, 1]) cyl(g, 0.09, 0.09, 0.07, noir, (s * (w - 0.3)) / 2, 0.09, (z * (d - 0.2)) / 2).rotation.z = Math.PI / 2; }
    for (const x of [-0.45, 0, 0.45]) box(g, 0.05, h - 0.4, 0.02, mat(0x285c3b, 0.6, 0.25), x, 0.72, d / 2 + 0.005);
    const p = pivot(g, 0, h - 0.02, -d / 2); box(p, w + 0.04, 0.06, d + 0.02, mat(0x27563a, 0.55, 0.3), 0, 0, d / 2); ouvre = (k) => { p.rotation.x = -k * 1.5; };
  } else if (genre === 'toilettes') {
    const bleu = mat(0x2b73b8, 0.5), blanc = mat(0xe7eef2, 0.6); box(g, w, 0.1, d, fer, 0, 0.05, 0); box(g, w, h - 0.25, 0.05, bleu, 0, (h - 0.25) / 2 + 0.1, -d / 2 + 0.025); for (const s of [-1, 1]) { box(g, 0.05, h - 0.25, d, bleu, s * (w / 2 - 0.025), (h - 0.25) / 2 + 0.1, 0); box(g, 0.1, h - 0.25, 0.06, bleu, s * (w / 2 - 0.05), (h - 0.25) / 2 + 0.1, d / 2 - 0.03); }
    box(g, w + 0.08, 0.14, d + 0.08, blanc, 0, h - 0.08, 0); cyl(g, 0.06, 0.06, 0.35, fonce, 0.3, h + 0.15, -0.3);
    const p = pivot(g, -w / 2 + 0.1, 0.1, d / 2 - 0.02); box(p, w - 0.2, h - 0.28, 0.04, mat(0x3587d0, 0.5), (w - 0.2) / 2, (h - 0.28) / 2, 0); box(p, 0.4, 0.06, 0.012, noir, (w - 0.2) / 2, 1.55, 0.025); box(p, 0.09, 0.09, 0.02, mat(0x3fae5a, 0.5), w - 0.32, 1.05, 0.03);
    ouvre = (k) => { p.rotation.y = -k * 1.8; };
  } else if (genre === 'buisson') {
    tas(g, [0x3f7a2c, 0x4f9138, 0x2f6524], 46, 0.55, 1.25, 0.3, graine); peau(g, [0x5aa33e, 0x376f2a, 0x4a8a34, 0x6db84a], 900, (y) => 0.74 * Math.sqrt(Math.max(0.06, 1 - ((y - 0.55) / 0.95) ** 2)), 1.42, 0.17, 0.11, 2.6, graine);
  } else if (genre === 'tuyau') {
    const beton = mat(0xa7a49c, 0.95), y = 0.68, a = cyl(g, 0.7, 0.7, d, beton, 0, y, 0, 24, true); a.rotation.x = Math.PI / 2; const b = cyl(g, 0.6, 0.6, d, mat(0x514e48, 1), 0, y, 0, 24, true); b.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { pose(g, new THREE.RingGeometry(0.6, 0.7, 24), beton, 0, y, (s * d) / 2); box(g, 1.1, 0.14, 0.2, bois, 0, 0.06, s * (d / 2 - 0.3)); }
  } else if (genre === 'neige') {
    tas(g, [0xf2f6fb, 0xe2ecf6], 30, 0.72, 0.6, 0.34, graine, 1);
  } else if (genre === 'feuilles') {
    const fond = pose(g, new THREE.SphereGeometry(0.75, 18, 8, 0, 6.29, 0, Math.PI / 2), mat(0x8a5a22, 1)); fond.scale.y = 0.75; brins(g, [0xd97a1f, 0xb23a1e, 0xe0a32b, 0x8a5a22], 640, 0.86, 0.66, 0.14, 0.1, graine);
  } else if (genre === 'valise') {
    const rouge = mat(0xa62f2b, 0.55), liseré = mat(0x5b1a18, 0.6); box(g, w, h - 0.1, d, rouge, 0, (h - 0.1) / 2 + 0.06, 0); for (const x of [-0.3, 0.3]) box(g, 0.09, h - 0.08, d + 0.02, liseré, x, (h - 0.1) / 2 + 0.06, 0);
    for (const s of [-1, 1]) cyl(g, 0.06, 0.06, d, noir, s * 0.45, 0.05, 0).rotation.x = Math.PI / 2; const a = pose(g, new THREE.TorusGeometry(0.18, 0.03, 8, 20, Math.PI), noir, 0, h - 0.03, 0); a.scale.y = 0.8;
    box(g, 0.18, 0.12, 0.01, mat(0xf3e7c8, 0.8), 0.3, 0.75, d / 2 + 0.015);
  } else if (genre === 'chariot') {
    box(g, w, 0.06, d, fer, 0, 0.22, 0); for (const x of [-1, 1]) { for (const z of [-1, 1]) cyl(g, 0.11, 0.11, 0.07, noir, x * (w / 2 - 0.14), 0.11, z * (d / 2 - 0.06)).rotation.x = Math.PI / 2; cyl(g, 0.02, 0.02, 1.2, or, x * (w / 2 - 0.03), 0.85, 0); box(g, 0.04, 0.04, d, or, x * (w / 2 - 0.03), 1.45, 0); }
    for (const [x, y, bw, bh, c] of [[-0.3, 0.52, 0.66, 0.52, 0x2e4a73], [0.36, 0.47, 0.56, 0.42, 0x7a5231], [0.3, 0.88, 0.62, 0.36, 0x3d6b4a], [-0.28, 0.98, 0.55, 0.36, 0x8c2f4a], [0.05, 1.28, 0.5, 0.24, 0xc9a345]] as const) { box(g, bw, bh, 0.6, mat(c, 0.7), x, y, 0); box(g, bw * 0.3, 0.05, 0.62, noir, x, y + bh / 2 - 0.05, 0); }
  } else if (genre === 'casier') {
    const bleu = mat(0x35557a, 0.45, 0.5); box(g, w, h, 0.03, bleu, 0, h / 2, -d / 2 + 0.015); for (const s of [-1, 1]) box(g, 0.03, h, d, bleu, (s * (w - 0.03)) / 2, h / 2, 0); box(g, w, 0.04, d, bleu, 0, h, 0); box(g, w, 0.08, d, bleu, 0, 0.04, 0);
    const p = pivot(g, -w / 2 + 0.02, 0.08, d / 2 - 0.01); box(p, w - 0.05, h - 0.12, 0.025, mat(0x4571a0, 0.45, 0.5), (w - 0.05) / 2, (h - 0.12) / 2, 0); for (let i = 0; i < 4; i++) box(p, w - 0.3, 0.025, 0.01, noir, (w - 0.05) / 2, 1.42 + i * 0.07, 0.018); box(p, 0.03, 0.13, 0.03, fer, w - 0.14, 0.95, 0.03);
    ouvre = (k) => { p.rotation.y = -k * 1.8; };
  } else if (genre === 'igloo') {
    const neige = mat(0xeef4fa, 0.9), joint = mat(0xc7d6e6, 0.95); pose(g, new THREE.SphereGeometry(1.2, 28, 14, 0, 6.29, 0, Math.PI / 2), neige);
    for (const y of [0.3, 0.62, 0.9]) { const a = pose(g, new THREE.TorusGeometry(Math.sqrt(1.44 - y * y) + 0.003, 0.012, 6, 44), joint, 0, y, 0); a.rotation.x = Math.PI / 2; }
    const t = cyl(g, 0.55, 0.55, 0.6, neige, 0, 0, 1.2, 20, true, Math.PI / 2, Math.PI); t.rotation.x = Math.PI / 2; const arc = pose(g, new THREE.TorusGeometry(0.55, 0.07, 8, 24, Math.PI), joint, 0, 0, 1.5); arc.name = 'arc'; pose(g, new THREE.CircleGeometry(0.5, 24, 0, Math.PI), noir, 0, 0, 1.45);
  } else if (genre === 'sapin') {
    cyl(g, 0.5, 0.62, 1.5, mat(0x5a3b22, 1), 0, 0.75, 0, 16); box(g, 0.56, 1.25, 0.04, noir, 0, 0.68, 0.6);
    for (const [r, y, hh] of [[1.05, 2, 1.1], [0.82, 2.65, 1], [0.58, 3.2, 0.9]] as const) { pose(g, new THREE.ConeGeometry(r, hh, 14), mat(0x24553a, 1), 0, y, 0); pose(g, new THREE.ConeGeometry(r * 0.62, hh * 0.45, 14), mat(0xf2f6fb, 0.9), 0, y + hh * 0.3, 0); }
  } else if (genre === 'tronc') {
    const ecorce = mat(0x5c422a, 1); cyl(g, 0.6, 0.72, h, ecorce, 0, h / 2, 0, 16, true, 0.5, Math.PI * 2 - 1); cyl(g, 0.52, 0.6, h, noir, 0, h / 2, 0, 16, true, 0.55, Math.PI * 2 - 1.1); const a = pose(g, new THREE.RingGeometry(0.52, 0.6, 16), mat(0x9c7a50, 1), 0, h, 0); a.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 5; i++) { const an = 1 + i * 1.1, r = cyl(g, 0.04, 0.17, 0.9, ecorce, Math.sin(an) * 0.82, 0.12, Math.cos(an) * 0.82, 8); r.rotation.set(Math.cos(an) * 1.2, 0, -Math.sin(an) * 1.2); }
    brins(g, [0x4f9138, 0x376f2a], 90, 0.7, 0.2, 0.22, 0.12, graine);
  } else if (genre === 'lianes') {
    box(g, w, 0.09, 0.12, fonce, 0, h, 0); for (const s of [-1, 1]) box(g, 0.1, h, 0.12, mat(0x5c422a, 1), (s * w) / 2, h / 2, 0); box(g, w - 0.15, h - 0.1, 0.01, noir, 0, h / 2, -0.2);
    const rideau = new THREE.Group(); g.add(rideau); let s = graine * 131; const hasard = () => (s = (s * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) { const x = -w / 2 + 0.08 + (i / 45) * (w - 0.16), l = h * (0.72 + hasard() * 0.27), z = hasard() * 0.14 - 0.07; box(rideau, 0.018, l, 0.018, mat(0x3f6b2c, 1), x, h - l / 2, z); for (let y = h - 0.15; y > h - l; y -= 0.17) { const f = pose(rideau, new THREE.PlaneGeometry(0.09, 0.14), mat(i % 3 ? 0x4f9138 : 0x376f2a, 0.95), x + hasard() * 0.05 - 0.025, y, z + 0.015); f.rotation.set(hasard() - 0.5, hasard() - 0.5, hasard() * 2 - 1); } }
    ouvre = (k) => { rideau.rotation.x = Math.sin(k * 9) * 0.12 * k; };
  } else if (genre === 'epave') {
    const vieux = mat(0x5a4632, 1); const coque = new THREE.Group(); coque.position.set(0, 0, -0.9); coque.rotation.z = 0.1; g.add(coque);
    for (let i = 0; i < 7; i++) { const r = pose(coque, new THREE.TorusGeometry(1.15 - Math.abs(i - 3) * 0.13, 0.07, 6, 16, Math.PI), vieux, (i - 3) * 0.55, 0.9 - Math.abs(i - 3) * 0.08, 0); r.rotation.set(0, Math.PI / 2, Math.PI); }
    for (const [y, z] of [[0.12, 0], [0.35, -0.65], [0.62, -0.9]] as const) box(coque, 3.5, 0.2, 0.05, vieux, 0, y, z); cyl(coque, 0.09, 0.11, 2.6, vieux, -0.5, 1.5, -0.2).rotation.z = 0.35;
    box(g, w, 0.55, d, mat(0x6b3f1f, 0.7), 0, 0.28, 0); for (const x of [-0.5, 0, 0.5]) box(g, 0.08, 0.57, d + 0.02, or, x, 0.28, 0);
    const p = pivot(g, 0, 0.55, -d / 2); const c = cyl(p, d / 2, d / 2, w, mat(0x7a4a26, 0.7), 0, 0, d / 2, 18, false, 0, Math.PI); c.rotation.z = Math.PI / 2; c.scale.x = 0.7; box(p, 0.16, 0.18, 0.04, or, 0, 0.02, d);
    ouvre = (k) => { p.rotation.x = -k * 1.6; };
  } else if (genre === 'rochers') {
    const geo = new THREE.DodecahedronGeometry(1, 0);
    for (const [x, y, z, sx, sy, sz, c] of [[-0.95, 0.55, 0, 0.6, 0.85, 0.75, 0x7c766c], [0.95, 0.5, 0.05, 0.62, 0.8, 0.7, 0x8a847a], [0, 1.45, -0.1, 1.35, 0.5, 0.8, 0x827c72], [0, 0.6, -0.75, 1.2, 0.9, 0.45, 0x6e685f], [1.35, 0.2, 0.6, 0.35, 0.3, 0.35, 0x8a847a], [-1.3, 0.18, 0.7, 0.3, 0.28, 0.3, 0x7c766c]] as const) { const o = pose(g, geo, mat(c, 1), x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(x * 2, y * 3, z); }
    box(g, 0.95, 1.05, 0.05, noir, 0, 0.55, -0.25);
  }
  return { root: g, ouvre };
}
