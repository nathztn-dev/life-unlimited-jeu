// Affichage : moteur WebGL + effets (occlusion ambiante, halo lumineux, anti-crénelage, tons façon cinéma).
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, SMAAPreset, HueSaturationEffect, BrightnessContrastEffect, Effect, EffectAttribute } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { TACTILE } from '../core/mobile';
import { Regard } from './regard';

export type Quality = 'basse' | 'moyenne' | 'haute';

/** Netteté : chaque point s'écarte un peu de la moyenne de ses voisins, sans dépasser leurs valeurs (pas de liseré). */
class Net extends Effect {
  constructor() {
    super('Net', `void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
      vec3 a = texture2D(inputBuffer, uv + vec2(texelSize.x, 0.0)).rgb, b = texture2D(inputBuffer, uv - vec2(texelSize.x, 0.0)).rgb, c = texture2D(inputBuffer, uv + vec2(0.0, texelSize.y)).rgb, d = texture2D(inputBuffer, uv - vec2(0.0, texelSize.y)).rgb;
      vec3 mini = min(inputColor.rgb, min(min(a, b), min(c, d))), maxi = max(inputColor.rgb, max(max(a, b), max(c, d)));
      outputColor = vec4(clamp(inputColor.rgb + (inputColor.rgb * 4.0 - a - b - c - d) * 0.22, mini, maxi), inputColor.a);
    }`, { attributes: EffectAttribute.CONVOLUTION });
  }
}

export class View {
  gl: THREE.WebGLRenderer;
  camera = new THREE.PerspectiveCamera(62, 1, 0.06, 420);
  scene = new THREE.Scene();
  private composer!: EffectComposer;
  quality: Quality = 'moyenne';

  constructor(public canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.info.autoReset = false;
    addEventListener('resize', () => this.resize());
  }

  get gpuName() {
    const g = this.gl.getContext(), ext = g.getExtension('WEBGL_debug_renderer_info');
    return String(ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER));
  }

  setQuality(q: Quality) {
    this.quality = q;
    this.composer?.dispose(); this.ao = null;
    this.composer = new EffectComposer(this.gl, { frameBufferType: THREE.HalfFloatType, multisampling: q === 'haute' ? (TACTILE ? 2 : 4) : 0 }); // iPhone : 2 suffisent à cette finesse, et ça économise la mémoire
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (q !== 'basse') {
      const ao = new N8AOPostPass(this.scene, this.camera, innerWidth, innerHeight);
      this.ao = ao.configuration as never; Object.assign(ao.configuration, { aoRadius: 1.1, distanceFalloff: 0.7, intensity: 3.6, halfRes: q === 'moyenne', gammaCorrection: false });
      ao.setQualityMode(q === 'haute' ? 'Medium' : 'Low');
      this.composer.addPass(ao as never);
    }
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX });
    const look = [new BrightnessContrastEffect({ brightness: 0.015, contrast: 0.1 }), new HueSaturationEffect({ saturation: 0.16 })];
    const fx = q === 'basse' ? [tone, ...look] : [new BloomEffect({ intensity: 0.55, luminanceThreshold: 1.1, luminanceSmoothing: 0.4, mipmapBlur: true, radius: 0.72 }), tone, ...look, new VignetteEffect({ offset: 0.28, darkness: 0.42 })];
    this.composer.addPass(new EffectPass(this.camera, ...fx));
    this.composer.addPass(new EffectPass(this.camera, new SMAAEffect({ preset: q === 'haute' ? SMAAPreset.HIGH : TACTILE ? SMAAPreset.LOW : SMAAPreset.MEDIUM })));
    if (q === 'haute') this.composer.addPass(new EffectPass(this.camera, new Net())); // un coup de netteté, sans mémoire en plus
    this.resize();
  }

  /** Finesse de l'image : baisse toute seule quand l'ordinateur ne suit plus, et remonte quand ça va mieux. */ finesse = 1; auto = true; private lent = 0; private n = 0; private calme = 0; private plafond = 1; private avantM = 0; private repos = 0;
  mesure(raw: number) {
    if (!this.auto || raw > 0.25 || document.hidden) return; this.lent += raw; if (++this.n < 45) return; const m = this.lent / this.n; this.n = this.lent = 0;
    const lente = TACTILE ? 1 / 42 : 1 / 47, vive = 1 / 56;
    // Téléphone : si une image moins fine ne va pas plus vite (mode économie d'énergie à 30 images par seconde), on la remet nette
    if (TACTILE && this.avantM) { const utile = m < this.avantM * 0.93; this.avantM = 0; if (!utile) { this.finesse = Math.min(1, this.finesse + 0.2); this.repos = 25; this.resize(); return; } } if (this.repos > 0) { this.repos--; return; } if (TACTILE && m > lente && this.finesse > 0.6) this.avantM = m; if (m > lente && this.finesse > 0.6) { this.plafond = Math.max(0.6, this.finesse - 0.1); this.finesse = Math.max(0.6, this.finesse - (m > lente * 1.47 ? 0.2 : 0.1)); this.calme = 0; this.resize(); }
    else if (m < vive) { if (++this.calme > (this.finesse < this.plafond ? 8 : 40) && this.finesse < 1) { this.finesse = Math.min(1, this.finesse + 0.1); this.calme = 0; this.resize(); } } else this.calme = 0;
  }
  /** Téléphone, armoire ouverte : le personnage passe à gauche, à côté des vêtements. */ private cote = 0;
  decale(v: number) { if (v === this.cote) return; this.cote = v; if (v) this.camera.setViewOffset(innerWidth, innerHeight, innerWidth * v, 0, innerWidth, innerHeight); else this.camera.clearViewOffset(); }
  resize() {
    const w = innerWidth, h = innerHeight;
    // Téléphone : écran petit mais très fin, on dessine plus serré qu'en taille d'ordinateur
    if (TACTILE) this.gl.setPixelRatio(this.finesse * Math.min({ basse: 1.7, moyenne: 2, haute: 2.75 }[this.quality], devicePixelRatio)); else this.gl.setPixelRatio(this.finesse * (this.quality === 'basse' ? Math.min(0.8, devicePixelRatio) : Math.min(this.quality === 'haute' ? 1.5 : 1, devicePixelRatio)));
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.composer?.setSize(w, h);
  }

  private ao: { aoRadius: number; intensity: number } | null = null;
  /** Le nez contre les parois (siège d'avion) : ombres de contact plus fines, sinon elles bavent. */
  serre(v: boolean) { if (this.ao) { this.ao.aoRadius = v ? 0.16 : 1.1; this.ao.intensity = v ? 2 : 3.6; } }
  /** Tri de ce qui est devant la caméra. */ regard = new Regard(this.scene);
  render(dt: number) { this.regard.avant(dt, this.camera); this.gl.info.reset(); this.composer.render(dt); }
}
