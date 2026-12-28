// Chargement des modèles 3D et des textures + fabrication des matériaux.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { allegeTexture, petiteImage, TACTILE, type Points } from './mobile';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

type MatOpts = {
  size?: number; color?: THREE.ColorRepresentation; inside?: boolean; rough?: number; metal?: number;
  normal?: number; rot?: number; side?: THREE.Side; sizeY?: number;
  /** flat : garde le relief de la matière mais remplace sa couleur (murs peints, tissus). */
  flat?: boolean;
};

/** Les sols, qu'on voit de près et en biais : plus fins que le reste au téléphone. */ const SOL = /asphalt|pavement|pavers|leafy_grass|parquet|laminate_floor|dense_sand/;
/** Petits fruits répétés par dizaines dans les étals : on garde un quart de leurs triangles. */
const FRUITS = /^(food_apple_01|lemon|food_avocado_01)$/;
async function allege(o: THREE.Object3D) {
  // @ts-expect-error : module livré avec Three.js, sans types
  const { MeshoptSimplifier: S } = await import('three/examples/jsm/libs/meshopt_simplifier.module.js'); await S.ready;
  o.traverse((c) => { const m = c as THREE.Mesh, g = m.geometry; if (!m.isMesh || !g.index) return; const p = g.attributes.position, P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { P[i * 3] = p.getX(i); P[i * 3 + 1] = p.getY(i); P[i * 3 + 2] = p.getZ(i); } const [I] = S.simplify(Uint32Array.from(g.index.array), P, 3, Math.floor(g.index.count / 12) * 3, 0.05); g.setIndex(new THREE.BufferAttribute(I, 1)); });
}

export class Assets {
  private gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private texLoader = new THREE.TextureLoader();
  private props = new Map<string, THREE.Group>();
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  private insideCopies = new Map<string, THREE.Material>();
  private pending: Promise<unknown>[] = [];
  /** Tous les matériaux d'intérieur : leur lumière ambiante est réglée à part (voir render/lighting.ts). */
  insideMats = new Set<THREE.MeshStandardMaterial>();
  avatars = new Map<string, THREE.Group>();
  clips = new Map<string, THREE.AnimationClip>();
  anisotropy = 8;
  onProgress: (done: number, total: number) => void = () => {};

  async load(props: string[], avatars: string[]) {
    let done = 0;
    const total = props.length + avatars.length + 1;
    const tick = () => this.onProgress(++done, total);
    await Promise.all([
      ...props.map(async (n) => { const o = await this.leger((await this.gltf.loadAsync(`models/props/${n}.glb`)).scene); if (FRUITS.test(n)) await allege(o); this.props.set(n, o); tick(); }),
      ...avatars.map(async (n) => { this.avatars.set(n, await this.leger((await this.gltf.loadAsync(`models/avatars/${n}.glb`)).scene, /_Perso$/.test(n) ? 512 : 256, 512)); tick(); }),
      this.gltf.loadAsync('models/anims.glb').then((g) => { g.animations.forEach((c) => this.clips.set(c.name, c)); tick(); }),
    ]);
  }
  ready() { return Promise.all(this.pending); }
  /** Modèle chargé à la demande, en cours de partie. */
  async glb(path: string) { return this.leger((await this.gltf.loadAsync(path)).scene); }
  /** Téléphone : relief et rugosité plus petits. */
  private async leger<T extends THREE.Object3D>(o: T, max = 256, couleur = 384) {
    if (!TACTILE) return o; const vues = new Set<unknown>();
    o.traverse((c) => { const m = (c as THREE.Mesh).material; for (const k of (Array.isArray(m) ? m : m ? [m] : []) as THREE.MeshStandardMaterial[]) for (const [t, m] of [[k.normalMap, max], [k.roughnessMap, max], [k.metalnessMap, max], [k.aoMap, max], [k.map, max === 256 ? couleur : 1024], [k.emissiveMap, max]] as const) if (t && !vues.has(t.source)) { vues.add(t.source); allegeTexture(t, m); } });
    return o;
  }
  /** Téléphone : chaque image de la ville n'est chargée qu'une fois, en petit. */ private sources = new Map<string, { s: THREE.Source<Points | null>; p: Promise<void> }>();
  private petite(file: string, srgb: boolean) {
    let k = this.sources.get(file); if (!k) { const s = new THREE.Source<Points | null>(null); k = { s, p: petiteImage(`textures/${file}.webp`, srgb ? (SOL.test(file) ? 1024 : 512) : 256).then((c) => { s.data = c; }, () => { throw new Error('Texture introuvable : ' + file); }) }; this.sources.set(file, k); }
    const t = new THREE.Texture(); t.source = k.s as never; this.pending.push(k.p.then(() => { t.needsUpdate = true; })); return t;
  }

  private tex(file: string, srgb: boolean, o: MatOpts) {
    let t!: THREE.Texture;
    if (TACTILE) t = this.petite(file, srgb); else this.pending.push(new Promise<void>((res, rej) => { t = this.texLoader.load(`textures/${file}.webp`, () => res(), undefined, () => rej(new Error('Texture introuvable : ' + file))); }));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = this.anisotropy;
    const s = o.size ?? 2;
    t.repeat.set(1 / s, 1 / (o.sizeY ?? s));
    if (o.rot) t.rotation = o.rot;
    return t;
  }

  /** Matériau photoréaliste à partir d'un jeu de textures (couleur, relief, rugosité). size = taille réelle en mètres. */
  mat(name: string, o: MatOpts = {}) {
    const key = name + JSON.stringify(o);
    let m = this.mats.get(key);
    if (m) return m;
    const arm = this.tex(name + '_arm', false, o);
    m = new THREE.MeshStandardMaterial({
      map: o.flat ? null : this.tex(name + '_diff', true, o), normalMap: this.tex(name + '_nor', false, o),
      roughnessMap: arm, metalnessMap: arm, metalness: o.metal ?? 0, roughness: o.rough ?? 1, color: o.color ?? '#fff', side: o.side ?? THREE.FrontSide,
    });
    m.normalScale.setScalar(o.normal ?? 1);
    m.name = name;
    if (o.inside) this.insideMats.add(m);
    this.mats.set(key, m);
    return m;
  }

  /** Matériau uni (peinture, plastique, métal...). */
  plain(color: string, rough = 0.6, metal = 0, inside = false, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
    const key = ['plain', color, rough, metal, inside, JSON.stringify(extra)].join();
    let m = this.mats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
      if (inside) this.insideMats.add(m);
      this.mats.set(key, m);
    }
    return m;
  }

  prop(name: string, inside: boolean, only?: RegExp, hide?: RegExp) {
    const src = this.props.get(name);
    if (!src) throw new Error('Modèle non chargé : ' + name);
    const o = src.clone(true);
    const drop: THREE.Object3D[] = [];
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      const path = c.name + '|' + (c.parent?.name ?? '');
      if ((only && !only.test(path)) || (hide && hide.test(path)) || (/picture_frame/.test(name) && /glass/i.test((m.material as THREE.Material).name))) { drop.push(c); return; }
      m.castShadow = m.receiveShadow = true;
      m.material = this.localize(m.material as THREE.MeshStandardMaterial, inside);
    });
    drop.forEach((d) => d.removeFromParent());
    return o;
  }

  private localize(m: THREE.MeshStandardMaterial, inside: boolean) {
    if (m.transparent && m.name.match(/glass/i)) m.depthWrite = false;
    if (!inside) return m;
    let c = this.insideCopies.get(m.uuid) as THREE.MeshStandardMaterial;
    if (!c) { c = m.clone(); this.insideCopies.set(m.uuid, c); this.insideMats.add(c); }
    return c;
  }
}
