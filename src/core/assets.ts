// Chargement des modèles 3D et des textures + fabrication des matériaux.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

type MatOpts = {
  size?: number; color?: THREE.ColorRepresentation; inside?: boolean; rough?: number; metal?: number;
  normal?: number; rot?: number; side?: THREE.Side; sizeY?: number;
  /** flat : garde le relief de la matière mais remplace sa couleur (murs peints, tissus). */
  flat?: boolean;
};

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
      ...props.map(async (n) => { this.props.set(n, (await this.gltf.loadAsync(`models/props/${n}.glb`)).scene); tick(); }),
      ...avatars.map(async (n) => { this.avatars.set(n, (await this.gltf.loadAsync(`models/avatars/${n}.glb`)).scene); tick(); }),
      this.gltf.loadAsync('models/anims.glb').then((g) => { g.animations.forEach((c) => this.clips.set(c.name, c)); tick(); }),
    ]);
  }
  ready() { return Promise.all(this.pending); }
  /** Modèle chargé à la demande, en cours de partie. */
  async glb(path: string) { return (await this.gltf.loadAsync(path)).scene; }

  private tex(file: string, srgb: boolean, o: MatOpts) {
    let t!: THREE.Texture;
    this.pending.push(new Promise<void>((res, rej) => { t = this.texLoader.load(`textures/${file}.webp`, () => res(), undefined, () => rej(new Error('Texture introuvable : ' + file))); }));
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
