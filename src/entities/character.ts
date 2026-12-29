// Un humain 3D : apparence, animations, regard, bras qui attrape. Utilisé par le joueur ET par les habitants.
import { dessinable } from '../core/mobile';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Assets } from '../core/assets';
import { coupe, habit, peau, piece, visibles, type Tenue } from './habits';
import { chair, doux } from './chair';
import { Visage } from './visage';
import { TETE } from './sculpte';

export type Look = { avatar: string; top: string | null; bottom: string | null; height: number; /** Pantalon coupé en short (vacanciers). */ court?: boolean; robe?: string | null; /** Blouse de travail : la forme du peignoir, par-dessus les habits. */ blouse?: string | null; /** Vêtements choisis (personnages principaux) ; rien = tenue d'origine. */ tenue?: Tenue | null };
/** Personnages faits d'après les planches de référence : leur texture contient un masque des vêtements (haut = 1, bas = 0,5). */
const OWN = /_Perso$/;
/** Cheveux : même éclairage des deux côtés, sinon l'envers des mèches devient noir. */
const cheveux = (g: 'm' | 'f') => (s: { fragmentShader: string }) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); if (g === 'f') doux(s, '.28', '2.5, 2.2, 1.95', '.6'); else { const k = 'smoothstep(.05,.16, dot(material.diffuseColor, vec3(.3,.59,.11)))'; doux(s, `mix(vec3(.24), vec3(.22,.17,.14), ${k})`, `mix(vec3(1.95,1.7,1.48), vec3(1.5,1.38,1.27), ${k})`, `mix(.45,.35, ${k})`); } };

const blank = (() => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; })();
const V = () => new THREE.Vector3();
const TWO_PI = Math.PI * 2;
export const wrap = (a: number) => ((((a + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI) - Math.PI;
const clipCache = new Map<string, THREE.AnimationClip>();
export const STRIDE = new Map<string, number>(); // vitesse naturelle (m/s) des animations de marche

/** Corps en short : le bas du pantalon est resserré sur la jambe et prend la couleur de la peau. */
const courts = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function court(m: THREE.SkinnedMesh) {
  const was = courts.get(m.geometry); if (was) return was; const g = m.geometry.clone(), B = m.skeleton.bones, inv = m.skeleton.boneInverses, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, src = g.attributes.position, n = src.count, P = new Float32Array(n * 3), nu = new Float32Array(n).fill(-1), v = V(), at = (name: string) => B.findIndex((b) => b.name === name), N = new Float32Array(n * 3), sn = g.attributes.normal;
  const legs = ['L', 'R'].map((S) => { const ca = at(`Bip01_${S}_Calf`), th = at(`Bip01_${S}_Thigh`), fo = at(`Bip01_${S}_Foot`), T = inv[ca].clone().multiply(m.bindMatrix), back = T.clone().invert(), pied = V().applyMatrix4(inv[fo].clone().invert()).applyMatrix4(inv[ca]), L = pied.length(), ax = pied.divideScalar(L), av = new THREE.Vector3(0, 0, 1).transformDirection(inv[ca]), ch = av.addScaledVector(ax, -av.dot(ax)).normalize(); return { ca, th, fo, T, back, L, ax, av: ch }; }), femme = /Female/.test(m.name + (m.parent?.name ?? '')) ? 0.9 : 1;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(src, i); const p0 = v.clone(); p0.toArray(P, i * 3); N[i * 3] = sn.getX(i); N[i * 3 + 1] = sn.getY(i); N[i * 3 + 2] = sn.getZ(i); let best = 0, leg = legs[0], calf = 0; for (const l of legs) { let w = 0, c = 0; for (let k = 0; k < 4; k++) { const j = si.getComponent(i, k), x = sw.getComponent(i, k); if (j === l.ca || j === l.th) w += x; if (j === l.ca) c += x; } if (w > best) { best = w; leg = l; calf = c; } } if (best < 0.2) continue;
    const q = p0.clone().applyMatrix4(leg.T), t = q.dot(leg.ax), k = leg.L, r = q.clone().addScaledVector(leg.ax, -t), len = r.length(); nu[i] = t / k + 0.2; if (nu[i] < 0 || (calf < 0.12 && t > 0)) continue;
    const u = THREE.MathUtils.clamp(t / k, -0.2, 1.05), lisse = THREE.MathUtils.smoothstep, devant = len > 0 ? r.dot(leg.av) / len : 0, R = k * femme * (0.142 - 0.055 * lisse(u, 0.45, 0.95) + 0.016 * lisse(u, 0, -0.2) + (devant < 0 ? 0.04 * -devant * Math.exp(-(((u - 0.27) / 0.2) ** 2)) : 0.008 * devant * Math.exp(-((u / 0.09) ** 2)))); if (len > R) r.multiplyScalar(R / len);
    r.addScaledVector(leg.ax, t).applyMatrix4(leg.back).toArray(P, i * 3); const c = V().copy(leg.ax).multiplyScalar(t).applyMatrix4(leg.back), nn = V().fromArray(P, i * 3).sub(c).normalize(); nn.toArray(N, i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aNu', new THREE.BufferAttribute(nu, 1)); courts.set(m.geometry, g); return g;
}

export type Prise = { doigts: THREE.Vector3; paume: THREE.Vector3; plis: [number, number, number, number, number] };

export class Character {
  root = new THREE.Group();
  body = new THREE.Group();
  mixer!: THREE.AnimationMixer;
  bones: Record<string, THREE.Bone> = {};
  look!: Look;
  mats: THREE.MeshStandardMaterial[] = [];
  lookAt: THREE.Vector3 | null = null;
  reach: { r: THREE.Vector3 | null; l: THREE.Vector3 | null } = { r: null, l: null };
  /** Mains qui tiennent un objet : direction des doigts, côté de la paume (repère du monde), doigts repliés (pouce, index, majeur, annulaire, auriculaire). */ prise: { r: Prise | null; l: Prise | null } = { r: null, l: null };
  private lapW = 0; private reachW = { r: 0, l: 0 }; private reachP = { r: V(), l: V() };
  private actions = new Map<string, THREE.AnimationAction>();
  private current = ''; private g: 'm' | 'f' = 'm';
  private yaw = 0; private pitch = 0;
  private uTop = { value: new THREE.Color() }; private uBot = { value: new THREE.Color() }; private uOn = { value: new THREE.Vector2() }; private uFlat = { value: 0 }; private uPuff = { value: 0 }; private uRobe = { value: 0 }; private gown: THREE.SkinnedMesh | null = null; private uArms = { value: 0 }; private uFoam = { value: new THREE.Vector2() }; private uSkin = { value: new THREE.Color('#c08a6a') };
  private uWear = { value: 0 }; private uHide = { value: blank as THREE.Texture }; private uVentre = { value: new THREE.Vector2(1e6, 1e6) }; private uPeau = { value: blank as THREE.Texture }; private worn: THREE.SkinnedMesh[] = []; private wearKey = ''; /** Change quand les vêtements portés changent. */ get tenueKey() { return this.wearKey + '/' + this.worn.length; } private heel = 0; private arms = false;
  /** Appelé quand de nouveaux vêtements viennent d'être enfilés (leurs matériaux sont dans mats). */
  onWear: (() => void) | null = null;
  onFinish: (() => void) | null = null;

  constructor(private assets: Assets, look: Look) { this.root.userData.entier = true; /* jamais allégé : voir render/leger.ts */ this.root.add(this.body); this.setLook(look); }

  setLook(look: Look) {
    const same = this.look?.avatar === look.avatar; this.look = { ...look };
    if (!same) this.build();
    this.body.scale.setScalar(look.height);
    const gown = look.robe ?? look.blouse, top = look.robe ?? look.top, bottom = look.robe ?? look.bottom;
    this.uOn.value.set(top ? 1 : 0, bottom ? 1 : 0); if (top) this.uTop.value.set(top); if (bottom) this.uBot.value.set(bottom);
    this.uFlat.value = look.robe ? 0.8 : 0; this.uPuff.value = look.robe && !OWN.test(look.avatar) ? 0.016 : 0; if (this.gown) { this.gown.visible = !!gown; if (gown) (this.gown.material as THREE.MeshStandardMaterial).color.set(gown); } this.uRobe.value = look.robe ? 1 : 0; this.wear(); this.refresh();
  }

  /** Enfile la tenue choisie : pièces chargées à la demande, attachées au squelette, corps caché dessous. */
  private async wear() {
    const t = OWN.test(this.look.avatar) ? this.look.tenue : null, list = t ? visibles(t) : [], key = this.look.avatar + '|' + list.map((h) => h.id).join(); if (key === this.wearKey) return; this.wearKey = key;
    if (!list.length) { this.strip(); return; }
    const got = await Promise.all([peau(this.look.avatar === 'Male_Perso' ? 'h' : 'f'), ...list.map((h) => piece(this.assets, h.id).catch((e) => { console.warn(e); return null; }))]).catch((e) => { console.warn(e); return null; }); if (this.wearKey !== key) return; if (!got) { this.wearKey = ''; return; }
    const [skin, ...pieces] = got as [THREE.Texture, ...(Awaited<ReturnType<typeof piece>> | null)[]]; this.strip(); this.wearKey = key; const host = this.body.children[0], cv = document.createElement('canvas'); cv.width = cv.height = 512; const cx = cv.getContext('2d')!; cx.globalCompositeOperation = 'lighten'; cx.fillStyle = '#000'; cx.fillRect(0, 0, 512, 512);
    const haut = list.find((h) => h.slot === 'haut' || h.slot === 'veste'), bas = list.find((h) => h.slot === 'bas');
    list.forEach((h, i) => {
      const pc = pieces[i]; if (!pc) return; cx.drawImage(pc.corps, 0, 0, 512, 512); const cut = h.slot === 'bas' ? (haut?.ourlet ?? 9) + 0.035 : h.slot === 'pieds' ? bas?.ourlet ?? 9 : 9;
      for (const p of pc.parts) { if (p.nom === 'cordon' && h.slot === 'bas' && haut?.ourlet) continue; // cordon caché sous le haut
        const m = new THREE.SkinnedMesh(p.geo, coupe(p, cut, h.slot === 'bas' && !!haut?.ourlet)); m.bind(new THREE.Skeleton(p.names.map((n) => this.bones[n]), p.inverses), new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; host.add(m); this.worn.push(m); this.mats.push(m.material as THREE.MeshStandardMaterial);
      }
    });
    // Deux-pièces : on laisse voir le corps au milieu (même bande, traduite dans le repère du corps).
    this.uVentre.value.set(1e6, 1e6); list.forEach((h, i) => { const p = pieces[i]?.parts[0], corps = (host.getObjectByName('body') as THREE.SkinnedMesh | undefined); if (!h.ventre || !p || !corps) return; const b = p.geo.boundingBox!, ech = (b.max.y - b.min.y) / Math.max(1e-6, p.y1 - p.y0), j = corps.skeleton.bones.findIndex((o) => o.name === p.names[0]); if (j < 0) return;
      const M = corps.skeleton.boneInverses[j].clone().invert().multiply(p.inverses[0]), y = (m: number) => new THREE.Vector3(0, b.min.y + (m - p.y0) * ech, 0).applyMatrix4(M).y; this.uVentre.value.set(y(h.ventre[0]), y(h.ventre[1])); });
    const mask = new THREE.CanvasTexture(cv); mask.flipY = false; this.uHide.value = mask; this.uPeau.value = skin; this.heel = habit(this.look.tenue!.pieds)?.leve ?? 0; this.refresh(); this.onWear?.();
  }
  private strip() { for (const m of this.worn) { m.removeFromParent(); m.skeleton.dispose(); const k = m.material as THREE.MeshStandardMaterial; k.userData.fini = true; k.dispose(); } this.mats = this.mats.filter((m) => !this.worn.some((w) => w.material === m)); this.worn = []; if (this.uHide.value !== blank) { this.uHide.value.dispose(); this.uHide.value = blank; } this.refresh(); }
  private refresh() { const on = this.worn.length > 0 && !this.look.robe && !this.arms; for (const m of this.worn) m.visible = on; this.uWear.value = on ? 1 : 0; }

  private build() {
    const keep = this.current; if (this.worn.length) this.strip(); this.body.clear(); this.actions.clear(); this.mats = []; this.bones = {}; this.current = ''; this.fixes.clear(); this.lift = 0; this.gown = null; this.wearKey = '';
    const src = this.assets.avatars.get(this.look.avatar)!, model = cloneSkinned(src); this.g = this.look.avatar.startsWith('Male') ? 'm' : 'f';
    this.body.add(model);
    model.traverse((o) => {
      if ((o as THREE.Bone).isBone || o.name === 'Bip01') this.bones[o.name] = o as THREE.Bone;
      const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; 
      const mat = (m.material as THREE.MeshStandardMaterial).clone(); m.material = mat; this.mats.push(mat);
      if (OWN.test(this.look.avatar)) { if (mat.name === 'body') this.dress(m, mat); else if (mat.name === 'robe') { this.gown = m; mat.roughness = 0.95; m.visible = false; } else if (/cheveux|meches/.test(mat.name)) { mat.onBeforeCompile = cheveux(this.g); const k = 'cheveux-' + this.g; mat.customProgramCacheKey = () => k; if (mat.transparent || this.g === 'm') m.castShadow = false; if (!mat.transparent && this.g === 'm') mat.side = THREE.FrontSide; } else { mat.onBeforeCompile = chair; mat.customProgramCacheKey = () => 'chair'; if (this.g === 'f') mat.roughness = 1.25; } } else if (/head/i.test(mat.name)) mat.roughness = 0.55; else if (/body/i.test(mat.name)) this.dress(m, mat);
    });
    if (OWN.test(this.look.avatar)) this.bones['Bip01_Head'].scale.setScalar(TETE[this.g as 'm' | 'f']);
    this.visage.relie(model, OWN.test(this.look.avatar), this.g === 'm');
    this.mixer = new THREE.AnimationMixer(model); this.mixer.addEventListener('finished', () => { const f = this.onFinish; this.onFinish = null; f?.(); });
    this.calibrate(model); this.play(keep || 'idle_breathe_01', 0);
  }

  // ---------- Dans l'eau, sur un transat ----------
  /** Nage en cours : go = 1 au crawl, 0 sur place ; t = temps ; k = fondu avec la marche. */
  nage: { go: number; t: number; k: number } | null = null;
  /** Place le corps dans l'eau : debout jusqu'aux épaules (go = 0) ou à plat ventre (go = 1). eau = hauteur de la surface. */
  flotte(x: number, z: number, eau: number, face: number, go: number, k = 1, roll = 0) {
    const h = this.look.height, a = THREE.MathUtils.lerp(0.06, 1.44, go), ax = new THREE.Vector3(Math.sin(a) * Math.sin(face), Math.cos(a), Math.sin(a) * Math.cos(face)), c = new THREE.Vector3(x, eau - THREE.MathUtils.lerp(0.06, 0.1, go), z).addScaledVector(ax, -1.32 * h), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), face).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll));
    if (k >= 1) { this.root.position.copy(c); this.root.quaternion.copy(q); } else { this.root.position.lerp(c, k); this.root.quaternion.slerp(q, k); }
  }
  /** Mouvements du crawl, ou petits gestes pour flotter sur place. */
  private brasse(n: { go: number; t: number; k: number }) {
    const q = this.body.getWorldQuaternion(new THREE.Quaternion()), X = new THREE.Vector3(1, 0, 0).applyQuaternion(q), Y = new THREE.Vector3(0, 1, 0).applyQuaternion(q), Z = new THREE.Vector3(0, 0, 1).applyQuaternion(q), turn = (a: number) => new THREE.Quaternion().setFromAxisAngle(X, a * n.k), f = n.t * 4.1;
    this.spin(this.bones['Bip01_Neck'], turn(-0.42 * n.go)); this.spin(this.bones['Bip01_Head'], turn(-0.4 * n.go));
    for (const [s, S, d] of [[1, 'L', 0], [-1, 'R', Math.PI]] as const) {
      const kick = Math.sin(n.t * 11 + d), lent = Math.sin(n.t * 2.6 + d); this.spin(this.bones[`Bip01_${S}_Thigh`], turn(n.go * kick * 0.2 + (1 - n.go) * (-0.42 + lent * 0.22))); this.spin(this.bones[`Bip01_${S}_Calf`], turn(n.go * (0.16 - Math.sin(n.t * 11 + d - 0.9) * 0.16) + (1 - n.go) * (0.75 + Math.cos(n.t * 2.6 + d) * 0.3))); this.spin(this.bones[`Bip01_${S}_Foot`], turn(0.55 * n.go));
      const a = this.joint(`Bip01_${S}_UpperArm`), L = 0.53 * this.look.height, p = f + d, sort = Math.max(0, -Math.sin(p)), crawl = a.clone().addScaledVector(Y, Math.cos(p) * L).addScaledVector(Z, Math.sin(p) * L * (1 - sort * 0.45)).addScaledVector(X, s * (0.05 + sort * 0.2));
      const r = n.t * 2.1 + (s > 0 ? 0 : 0.5), rame = a.clone().addScaledVector(X, s * (0.27 + Math.sin(r) * 0.14)).addScaledVector(Z, 0.3 + Math.cos(r) * 0.07).addScaledVector(Y, -0.13 + Math.sin(r * 2) * 0.03); this.ik(S, rame.lerp(crawl, n.go), n.k);
    }
  }
  /** Assis en arrière dans un transat. p = assise, face = direction du regard. */
  installe(p: THREE.Vector3, face: number, k = 1) { const a = -0.5 * k, r = this.root; r.rotation.set(a, face, 0, 'YXZ'); const d = 0.47 * this.look.height; r.position.set(p.x - Math.sin(a) * Math.sin(face) * d, p.y - Math.cos(a) * d, p.z - Math.sin(a) * Math.cos(face) * d); }
  /** Allongé sur le dos. p = position de la tête, yaw = direction des pieds. */
  couche(p: THREE.Vector3, yaw: number) { const l = 1.68 * this.look.height - 0.12, r = this.root; r.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ'); r.position.set(p.x + Math.sin(yaw) * l, p.y + 0.12, p.z + Math.cos(yaw) * l); }

  /** Vêtements recolorables : on repère haut / bas grâce au squelette, et on protège la peau grâce à sa couleur. */
  private dress(m: THREE.SkinnedMesh, mat: THREE.MeshStandardMaterial) {
    if (!m.geometry.getAttribute('aCloth')) {
      const kind = m.skeleton.bones.map((b) => (/Thigh|Calf|Pelvis/.test(b.name) ? 2 : /Foot|Toe|Hand|Finger|Neck|Head/.test(b.name) ? 0 : 1)), si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, a = new Float32Array(si.count * 2);
      for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) { const t = kind[si.getComponent(i, k)], w = sw.getComponent(i, k); if (t === 1) a[i * 2] += w; if (t === 2) a[i * 2 + 1] += w; }
      m.geometry.setAttribute('aCloth', new THREE.BufferAttribute(a, 2));
      const arm = m.skeleton.bones.map((b) => (/Forearm|Hand|Finger/.test(b.name) ? (/_L_/.test(b.name) ? 0 : 1) : -1)), palm = m.skeleton.bones.map((b) => /Hand|Finger/.test(b.name)), q = new Float32Array(si.count * 3);
      for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) { const j = si.getComponent(i, k), w = sw.getComponent(i, k); if (arm[j] >= 0) q[i * 3 + arm[j]] += w; if (palm[j]) q[i * 3 + 2] += w; } m.geometry.setAttribute('aArm', new THREE.BufferAttribute(q, 3));
      // Couleur de peau moyenne, lue sur les mains
      const hands = new Set(m.skeleton.bones.map((b, i) => (/Hand|Finger/.test(b.name) ? i : -1))), uv = m.geometry.attributes.uv, img = dessinable(mat.map!);
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const cx = cv.getContext('2d', { willReadFrequently: true })!; cx.drawImage(img, 0, 0, 128, 128); const d = cx.getImageData(0, 0, 128, 128).data, s = [0, 0, 0]; let n = 0;
      for (let i = 0; i < si.count; i++) if (hands.has(si.getX(i)) && sw.getX(i) > 0.8) { const x = Math.min(127, Math.floor((uv.getX(i) % 1) * 128)), y = Math.min(127, Math.floor((uv.getY(i) % 1) * 128)), p = (y * 128 + x) * 4; s[0] += d[p]; s[1] += d[p + 1]; s[2] += d[p + 2]; n++; }
      m.geometry.userData.skin = n ? new THREE.Color().setRGB(s[0] / n / 255, s[1] / n / 255, s[2] / n / 255, THREE.SRGBColorSpace) : new THREE.Color('#c08a6a');
    }
    this.uSkin.value = m.geometry.userData.skin; const nu = !!this.look.court && !OWN.test(this.look.avatar); if (nu) m.geometry = court(m);
    const own = OWN.test(this.look.avatar), cloth = { value: new THREE.Vector2(...(this.look.avatar.startsWith('Male') ? [0.62, 0.012] : [0.012, 0.012])) };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uCloth: cloth, uTop: this.uTop, uBot: this.uBot, uOn: this.uOn, uSkin: this.uSkin, uFlat: this.uFlat, uRobe: this.uRobe, uPuff: this.uPuff, uArms: this.uArms, uFoam: this.uFoam, uWear: this.uWear, uHide: this.uHide, uVentre: this.uVentre, uPeau: this.uPeau });
      s.vertexShader = 'varying float vVentre; attribute vec3 aArm; varying vec3 vArm; attribute vec2 aCloth; varying vec2 vCloth; uniform float uPuff;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvVentre = position.y; vCloth = aCloth; vArm = aArm;' + (nu ? ' vNu = aNu;' : '')).replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed += normalize(objectNormal) * uPuff * smoothstep(.5,.9, aCloth.x + aCloth.y);');
      s.fragmentShader = 'varying float vVentre; uniform vec2 uVentre; uniform float uWear; uniform sampler2D uHide, uPeau; float nu = 0.; varying vec3 vArm; uniform float uArms; uniform vec2 uFoam; varying vec2 vCloth; uniform vec3 uTop, uBot, uSkin; uniform vec2 uOn; uniform float uFlat, uRobe; uniform vec2 uCloth;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (nu > 0.) normal = normalize(mix(normal, nonPerturbedNormal, nu));').replace('#include <map_fragment>', `#include <map_fragment>
        ${own ? `if (uWear > .5) { if (texture2D(uHide, vMapUv).r > .5 && !(vVentre > uVentre.x && vVentre < uVentre.y)) discard; vec4 p = texture2D(uPeau, vMapUv); nu = smoothstep(.02,.6, p.a); diffuseColor.rgb = mix(diffuseColor.rgb, p.rgb, nu); }
        else if (uRobe > .5) { if (texture2D(roughnessMap, vMapUv).b > .5) discard; }
        else if (uOn.x + uOn.y > .5) {
          float code = texture2D(roughnessMap, vMapUv).r, t = smoothstep(.75,.85, code) * uOn.x, b = smoothstep(.25,.35, code) * (1.-smoothstep(.65,.75, code)) * uOn.y, l = dot(diffuseColor.rgb, vec3(.3,.59,.11));
          diffuseColor.rgb = mix(diffuseColor.rgb, uTop * clamp(.25 + .75*l/uCloth.x, .3, 1.3), t); diffuseColor.rgb = mix(diffuseColor.rgb, uBot * clamp(.25 + .75*l/uCloth.y, .3, 1.3), b);
        }` : `if (uOn.x + uOn.y > .5) {
          vec3 c = diffuseColor.rgb; float l = dot(c, vec3(.3,.59,.11));
          vec3 a = normalize(c+.004), k = normalize(uSkin+.004);
          float skin = smoothstep(.09,.045, distance(a,k)) * smoothstep(.12,.3, l/max(dot(uSkin,vec3(.3,.59,.11)),.01));
          float t = smoothstep(.45,.55, vCloth.x) * uOn.x, b = smoothstep(.45,.55, vCloth.y) * uOn.y;
          float shade = mix(.35 + .9*pow(l, .55), 1., uFlat);
          diffuseColor.rgb = mix(c, uTop*shade, t*(1.-skin)); diffuseColor.rgb = mix(diffuseColor.rgb, uBot*shade, b*(1.-skin));
        }`}
        if (uArms > .5) {
          if (max(vArm.x, vArm.y) - (uArms - 1.) * 1.1 < .55 + .4 * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5)) discard;
          diffuseColor.rgb = mix(uSkin, diffuseColor.rgb, smoothstep(.55,.95, vArm.z));
          float f = vArm.x > vArm.y ? uFoam.x : uFoam.y; vec2 p = vMapUv * 150.; float n = 0.; for (int i = 0; i < 3; i++) { vec2 c = floor(p), d = fract(p) - .5; float h = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5); n = max(n, smoothstep(.52,.2, length(d)) * (.35 + .65*h)); p = p * 1.7 + 3.1; }
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93,.95,.96), clamp(smoothstep(1.02 - f * .9, 1.5 - f * .9, n + .1) + f * .3, 0., .94) * smoothstep(0., .08, f));
        }`);
      if (nu) { s.vertexShader = 'attribute float aNu; varying float vNu;\n' + s.vertexShader; s.fragmentShader = 'varying float vNu;\n' + s.fragmentShader.replace('if (nu > 0.) normal', 'if (vNu > 0. && (vCloth.y > .4 || vNu < 1.13)) nu = 1.; if (nu > 0.) normal').replace('if (uArms > .5) {', 'if (vNu > 0. && (vCloth.y > .4 || vNu < 1.13)) diffuseColor.rgb = uSkin * (.94 + .1 * smoothstep(0., .5, vNu)); else if (vNu > -.03 && vCloth.y > .4) diffuseColor.rgb *= .8;\n        if (uArms > .5) {'); }
      if (own) chair(s);
    };
    mat.customProgramCacheKey = () => (own ? 'habits-perso-' + this.g : nu ? 'habits-court' : 'habits');
  }

  /** Les corps n'ont pas tous la même taille : on ajuste la hauteur du bassin pour que les pieds touchent le sol. */
  private offset = 0; private lift = 0; private fixes = new Map<THREE.Object3D, THREE.Quaternion>();
  private calibrate(model: THREE.Object3D) {
    model.updateMatrixWorld(true); this.offset = 0;
    const inv = this.body.matrixWorld.clone().invert(), foot = () => Math.min(...['Bip01_L_Foot', 'Bip01_R_Foot'].map((n) => V().setFromMatrixPosition(this.bones[n].matrixWorld).applyMatrix4(inv).y)), rest = foot();
    const a = this.action('idle_breathe_01'); a.play(); this.mixer.update(0); model.updateMatrixWorld(true); this.offset = rest - foot(); a.stop();
  }

  private action(name: string) {
    let a = this.actions.get(name);
    if (!a) {
      const id = this.g + '_' + name; let c = clipCache.get(id);
      if (!c) {
        c = this.assets.clips.get(id)?.clone(); if (!c) throw new Error('Animation absente : ' + id);
        const t = c.tracks.find((k) => k.name === 'Bip01.position');
        if (t) { // on garde le balancement, on retire l'avancée (c'est la physique qui déplace le personnage)
          const v = t.values, n = t.times.length, T = t.times[n - 1], ex = v[(n - 1) * 3] - v[0], ez = v[(n - 1) * 3 + 2] - v[2];
          if (/walk|run/.test(name)) { STRIDE.set(id, Math.hypot(ex, ez) / T); for (let i = 0; i < n; i++) { const f = t.times[i] / T; v[i * 3] -= v[0] * 0 + ex * f; v[i * 3 + 2] -= ez * f; } }
          if (/sit_down/.test(name)) { const x = v[(n - 1) * 3], z = v[(n - 1) * 3 + 2]; for (let i = 0; i < n; i++) { v[i * 3] -= x; v[i * 3 + 2] -= z; } }
        }
        clipCache.set(id, c);
      }
      a = this.mixer.clipAction(c); this.actions.set(name, a);
    }
    return a;
  }
  get natural() { return STRIDE.get(this.g + '_' + this.current) ?? 1.2; }
  get playing() { return this.current; }

  play(name: string, fade = 0.25, o: { once?: boolean; speed?: number; done?: () => void } = {}) {
    if (this.current === name && !o.once) return this.action(name);
    const next = this.action(name), prev = this.current ? this.actions.get(this.current) : null;
    // On garde la phase entre marche et course pour que les pieds restent synchronisés.
    const phase = prev && /walk|run/.test(this.current) && /walk|run/.test(name) ? prev.time / prev.getClip().duration : 0;
    next.reset(); next.enabled = true; next.setLoop(o.once ? THREE.LoopOnce : /neutral_0[12]$|sit_chair|relaxed|drink|text|angry/.test(name) && !/walk|run/.test(name) ? THREE.LoopPingPong : THREE.LoopRepeat, Infinity); next.clampWhenFinished = !!o.once;
    next.timeScale = o.speed ?? 1; next.time = phase * next.getClip().duration; next.setEffectiveWeight(1); next.fadeIn(fade).play(); if (prev && prev !== next) prev.fadeOut(fade);
    if (fade === 0 && prev && prev !== next) prev.stop();
    this.current = name; this.onFinish = o.done ?? null; return next;
  }
  speed(s: number) { const a = this.actions.get(this.current); if (a) a.timeScale = s; }

  /** Expressions, clignement des yeux, bouche. */ readonly visage = new Visage();
  /** Tête inclinée (radians) : vers sa droite, vers le bas, tournée vers sa gauche. */ tete = { roule: 0, baisse: 0, tourne: 0 }; private incl = [0, 0, 0];
  private incline(dt: number) {
    const T = this.tete, I = this.incl, k = 1 - Math.exp(-dt * 4); [T.roule, T.baisse, T.tourne].forEach((v, i) => (I[i] += (v - I[i]) * k)); if (Math.abs(I[0]) + Math.abs(I[1]) + Math.abs(I[2]) < 0.005) return;
    const wq = this.body.getWorldQuaternion(new THREE.Quaternion()), q = (x: number, y: number, z: number, a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(x, y, z).applyQuaternion(wq), a);
    for (const [b, f] of [['Bip01_Neck', 0.45], ['Bip01_Head', 0.55]] as const) this.spin(this.bones[b], q(0, 1, 0, I[2] * f).multiply(q(1, 0, 0, I[1] * f)).multiply(q(0, 0, 1, I[0] * f)));
  }

  update(dt: number) {
    this.visage.update(dt);
    // L'animation ne réécrit un os que s'il a bougé : on retire d'abord nos corrections de l'image d'avant, sinon elles s'additionnent (pieds dans le sol).
    const b = this.bones['Bip01']; for (const [o, q] of this.fixes) o.quaternion.copy(q); this.fixes.clear(); b.position.y -= this.lift;
    this.mixer.update(dt);
    this.lift = this.offset + (this.uWear.value ? this.heel : 0); b.position.y += this.lift;
    this.root.updateMatrixWorld(true);
    if (this.nage && this.nage.k > 0.01) this.brasse(this.nage); this.gaze(dt); this.incline(dt); if (this.pedals) this.stretch(); if (this.selle) this.cheval(); if (this.ski) this.skie(this.ski);
    // Assise, la joueuse a les mains trop basses pour ses cuisses : on les pose dessus.
    this.lapW += ((this.look?.avatar === 'Female_Perso' && this.current === 'sit_chair_idle_neutral_01' ? 1 : 0) - this.lapW) * (1 - Math.exp(-dt * 6));
    if (this.lapW > 0.01) for (const s of ['r', 'l'] as const) if (this.reachW[s] < 0.5) { const S = s === 'r' ? 'R' : 'L'; this.ik(S, this.joint(`Bip01_${S}_Hand`).add(new THREE.Vector3(s === 'r' ? -0.012 : 0.012, s === 'r' ? 0.035 : 0.07, 0.12).applyQuaternion(this.body.getWorldQuaternion(new THREE.Quaternion()))), this.lapW); }
    for (const s of ['r', 'l'] as const) {
      const t = this.reach[s]; this.reachW[s] += ((t ? 1 : 0) - this.reachW[s]) * (1 - Math.exp(-dt * 9)); if (t) this.reachP[s].copy(t);
      if (this.reachW[s] > 0.01) { this.ik(s === 'r' ? 'R' : 'L', this.reachP[s], this.reachW[s]); const g = this.prise[s]; if (g) this.serre(s === 'r' ? 'R' : 'L', g, this.reachW[s]); }
    }
  }
  /** Tourne la main et referme les doigts autour de ce qu'elle tient. */
  private serre(s: 'R' | 'L', g: Prise, w: number) {
    const ha = this.bones[`Bip01_${s}_Hand`]; if (!this.bones[`Bip01_${s}_Finger2`]) return; const J = (n: string) => this.joint(`Bip01_${s}_${n}`), o = J('Hand'), f = J('Finger2').sub(o).normalize(), t = J('Finger1').sub(J('Finger4')); t.addScaledVector(f, -t.dot(f)).normalize();
    const paume = (a: THREE.Vector3, b: THREE.Vector3) => (s === 'R' ? b.clone().cross(a) : a.clone().cross(b)), base = (a: THREE.Vector3, n: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, n, a.clone().cross(n))), F = g.doigts.clone().normalize(), N = g.paume.clone().addScaledVector(F, -g.paume.dot(F)).normalize(), q = base(F, N).multiply(base(f, paume(f, t)).invert());
    this.spin(ha, new THREE.Quaternion().slerp(q, w)); const pli = F.clone().cross(N), T = s === 'R' ? F.clone().cross(N) : N.clone().cross(F), pouce = T.clone().cross(N);
    g.plis.forEach((a, i) => { for (const [k, c] of [['', 0.8], ['1', 1], ['2', 0.7]] as const) { const b = this.bones[`Bip01_${s}_Finger${i}${k}`]; if (b && a) this.spin(b, new THREE.Quaternion().setFromAxisAngle(i ? pli : k ? pli : pouce, a * c * w)); } });
  }

  /** Première personne : on ne dessine que les mains et les avant-bras. */
  armsOnly(on: boolean) { this.arms = on; this.uArms.value = on ? 1 : 0; this.uFoam.value.set(0, 0); this.body.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; m.castShadow = !on && !(m.material as THREE.Material).transparent; m.visible = m.geometry.getAttribute('aArm') ? true : m === this.gown ? !!(this.look.robe ?? this.look.blouse) && !on : !on; }); this.refresh(); }
  /** Regard vers le sol : les avant-bras s'effacent (0 à 1). */
  armsFade(k: number) { this.uArms.value = 1 + k; }
  /** Mousse sur les bras (0 à 1). */
  foam(l: number, r: number) { this.uFoam.value.set(l, r); }
  /** Au volant : jambes tendues vers les pédales. */
  pedals = false;
  private stretch() {
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.body.getWorldQuaternion(new THREE.Quaternion())), turn = (a: number) => new THREE.Quaternion().setFromAxisAngle(right, a);
    for (const s of ['L', 'R']) { const th = this.bones[`Bip01_${s}_Thigh`], ca = this.bones[`Bip01_${s}_Calf`]; this.spin(th, turn(-0.2)); this.spin(ca, turn(-0.72)); }
  }
  /** À califourchon (jet-ski) : cuisses écartées, buste vers l'avant. */
  selle = false;
  private cheval() {
    const wq = this.body.getWorldQuaternion(new THREE.Quaternion()), axe = (x: number, y: number, z: number, a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(x, y, z).applyQuaternion(wq), a);
    const dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(wq), h = this.joint('Bip01_Pelvis'); for (const [s, e] of [['L', 1], ['R', -1]] as const) { const f = this.bones[`Bip01_${s}_Foot`]; this.membre(`${s}_Thigh`, `${s}_Calf`, `${s}_Foot`, h.clone().add(dir(e * 0.35, -0.4, 0.27)), 1, dir(e * 0.75, 0.5, 1)); const t = this.joint(`Bip01_${s}_Toe0`).sub(this.joint(`Bip01_${s}_Foot`)).normalize(); this.spin(f, new THREE.Quaternion().setFromUnitVectors(t, dir(e * 0.12, -0.42, 1).normalize())); }
    this.spin(this.bones['Bip01_Spine'], axe(1, 0, 0, 0.42)); this.spin(this.bones['Bip01_Neck'], axe(1, 0, 0, -0.35));
  }
  /** À skis : chevilles posées sur les fixations (monde), genoux pliés vers l'avant, buste penché. */
  ski: { r: THREE.Vector3; l: THREE.Vector3; dr: THREE.Vector3; dl: THREE.Vector3; up: THREE.Vector3; buste: number; tete: number } | null = null;
  private skie(k: NonNullable<Character['ski']>) {
    const wq = this.body.getWorldQuaternion(new THREE.Quaternion()), dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(wq), axe = (a: number) => new THREE.Quaternion().setFromAxisAngle(dir(1, 0, 0), a);
    for (const [s, e] of [['L', 1], ['R', -1]] as const) { this.membre(`${s}_Thigh`, `${s}_Calf`, `${s}_Foot`, s === 'L' ? k.l : k.r, 1, dir(e * 0.12, 0.25, 1)); const f = this.bones[`Bip01_${s}_Foot`], t = this.joint(`Bip01_${s}_Toe0`).sub(this.joint(`Bip01_${s}_Foot`)).normalize(); this.spin(f, new THREE.Quaternion().setFromUnitVectors(t, (s === 'L' ? k.dl : k.dr).clone().addScaledVector(k.up, -0.42).normalize())); }
    this.spin(this.bones['Bip01_Spine'], axe(k.buste)); this.spin(this.bones['Bip01_Neck'], axe(k.tete));
  }
  private gaze(dt: number) {
    const head = this.bones['Bip01_Head'], neck = this.bones['Bip01_Neck']; let ty = 0, tp = 0;
    if (this.lookAt) {
      const p = V().setFromMatrixPosition(head.matrixWorld), d = this.lookAt.clone().sub(p), q = this.body.getWorldQuaternion(new THREE.Quaternion()).invert(); d.applyQuaternion(q);
      const y = Math.atan2(d.x, d.z); if (Math.abs(y) < 1.9) { ty = THREE.MathUtils.clamp(y, -1.1, 1.1); tp = THREE.MathUtils.clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.5, 0.5); }
    }
    const k = 1 - Math.exp(-dt * 5); this.yaw += (ty - this.yaw) * k; this.pitch += (tp - this.pitch) * k;
    if (Math.abs(this.yaw) + Math.abs(this.pitch) < 0.01) return;
    const wq = this.body.getWorldQuaternion(new THREE.Quaternion()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(wq), right = new THREE.Vector3(1, 0, 0).applyQuaternion(wq);
    for (const [bone, f] of [[neck, 0.4], [head, 0.6]] as const) this.spin(bone, new THREE.Quaternion().setFromAxisAngle(up, this.yaw * f).multiply(new THREE.Quaternion().setFromAxisAngle(right, this.pitch * f)));
  }
  /** Tourne un os dans le repère du monde. */
  private spin(bone: THREE.Object3D, q: THREE.Quaternion) {
    if (!this.fixes.has(bone)) this.fixes.set(bone, bone.quaternion.clone());
    const pw = bone.parent!.getWorldQuaternion(new THREE.Quaternion()), w = bone.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.copy(pw.invert().multiply(q).multiply(w)); bone.updateMatrixWorld(true);
  }
  /** Le bras va chercher un point précis (cinématique inverse à deux os). */
  private ik(side: 'R' | 'L', target: THREE.Vector3, w: number) { this.membre(`${side}_UpperArm`, `${side}_Forearm`, `${side}_Hand`, target, w, new THREE.Vector3(side === 'R' ? -0.45 : 0.45, -1, -0.35).applyQuaternion(this.body.getWorldQuaternion(new THREE.Quaternion()))); }
  /** Bras ou jambe : hint = de quel côté plie l'articulation. */
  private membre(b0: string, b1: string, b2: string, target: THREE.Vector3, w: number, hint: THREE.Vector3) {
    const up = this.bones['Bip01_' + b0], fo = this.bones['Bip01_' + b1], ha = this.bones['Bip01_' + b2], P = (o: THREE.Object3D) => V().setFromMatrixPosition(o.matrixWorld);
    const a = P(up), h0 = P(ha), t = h0.clone().lerp(target, w), l1 = a.distanceTo(P(fo)), l2 = P(fo).distanceTo(h0), dist = THREE.MathUtils.clamp(a.distanceTo(t), 0.12, (l1 + l2) * 0.995), dir = t.clone().sub(a).normalize();
    const pole = hint.clone().sub(dir.clone().multiplyScalar(hint.dot(dir))).normalize();
    const c = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), s = Math.sqrt(Math.max(0, 1 - c * c)), elbow = a.clone().addScaledVector(dir, l1 * c).addScaledVector(pole, l1 * s), end = a.clone().addScaledVector(dir, dist);
    this.spin(up, new THREE.Quaternion().setFromUnitVectors(P(fo).sub(a).normalize(), elbow.clone().sub(a).normalize()));
    const e = P(fo); this.spin(fo, new THREE.Quaternion().setFromUnitVectors(P(ha).sub(e).normalize(), end.sub(e).normalize()));
  }
  joint(n: string) { return V().setFromMatrixPosition(this.bones[n].matrixWorld); }
  headPos() { return V().setFromMatrixPosition(this.bones['Bip01_Head'].matrixWorld); }
  opacity(v: number) { this.root.visible = v > 0.5; }
}
