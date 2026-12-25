// Ombre chinoise : la personne est dessinée toute noire, de face, dans une petite image, puis projetée floue sur une vitre éclairée par derrière.
import * as THREE from 'three';
import type { Character } from '../entities/character';

export class ShadowPlay {
  readonly mesh: THREE.Mesh; private rt: THREE.WebGLRenderTarget; private cam: THREE.OrthographicCamera; private mat: THREE.ShaderMaterial; private black = new Map<THREE.Material, THREE.Material>();
  /** Serviette nouée : la silhouette reste une forme simple. */
  private towel = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.225, 0.78, 28), new THREE.MeshBasicMaterial({ color: '#000' }));
  constructor(w: number, h: number) {
    this.rt = new THREE.WebGLRenderTarget(Math.round(w * 340), Math.round(h * 340), { depthBuffer: true, generateMipmaps: false });
    this.cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.01, 1.4);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, uniforms: { map: { value: this.rt.texture }, k: { value: 0 }, time: { value: 0 }, glow: { value: 1 }, size: { value: new THREE.Vector2(w, h) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform float k, glow, time; uniform vec2 size; varying vec2 vUv;
        float hash(float x){ return fract(sin(x * 91.7) * 43758.5); }
        void main(){
          float turn = fract(sin(dot(floor(vUv * size * 420.), vec2(12.9898, 78.233))) * 43758.5) * 6.283; // grain du verre dépoli
          float s = 0., n = 0., soft = mix(.06, .026, smoothstep(.6, .76, vUv.y)); // tête et mains lisibles, corps seulement deviné
          for (int i = 0; i < 48; i++) { float f = (float(i) + .5) / 48., r = sqrt(f) * soft, a = float(i) * 2.39996 + turn, q = exp(-f * 1.6); s += texture2D(map, vUv + vec2(cos(a), sin(a)) * r / size).r * q; n += q; }
          s /= n;
          vec2 p = (vUv - vec2(.5, .62)) * size; float light = .34 + .8 * exp(-dot(p, p) * 1.7);
          // Filets d'eau qui tombent, en ombre légère
          float w = 0.; for (int j = 0; j < 2; j++) { float n1 = 46. + float(j) * 27., x = vUv.x * n1, id = floor(x) + float(j) * 100., y = vUv.y * (1.6 + hash(id)) + time * (2.6 + hash(id + 7.) * 1.4) + hash(id + 3.) * 9.; float line = smoothstep(.5, .1, abs(fract(x) - .5)), dash = smoothstep(.0, .25, fract(y)) * smoothstep(.75, .45, fract(y)); w += line * dash * step(.35, hash(id + floor(y) * 5.)); }
          float zone = smoothstep(.36, .2, abs(vUv.x - .5)) * smoothstep(.985, .95, vUv.y); s *= 1. - .3 * min(w, 1.) * zone;
          vec3 c = mix(vec3(.004, .005, .006), vec3(1., .93, .82) * light * glow, smoothstep(.04, .98, s));
          gl_FragColor = vec4(c, k);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat); this.mesh.visible = false;
  }
  /** at = centre de la vitre, out = côté d'où l'on regarde. */
  place(at: THREE.Vector3, out: THREE.Vector3) { this.mesh.position.copy(at); this.mesh.lookAt(at.clone().add(out)); this.cam.position.copy(at); this.cam.lookAt(at.clone().sub(out)); this.cam.updateMatrixWorld(true); }

  update(gl: THREE.WebGLRenderer, c: Character, k: number, glow: number, dt: number) {
    this.mat.uniforms.time.value = (this.mat.uniforms.time.value + dt) % 600;
    this.mesh.visible = k > 0.01; if (!this.mesh.visible) return; this.mat.uniforms.k.value = Math.min(1, k * 1.02); this.mat.uniforms.glow.value = glow;
    const swap: [THREE.Mesh, THREE.Material | THREE.Material[], boolean][] = [], seen = c.root.visible, clear = gl.getClearColor(new THREE.Color()), alpha = gl.getClearAlpha(), target = gl.getRenderTarget(), auto = gl.autoClear;
    c.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { swap.push([m, m.material, m.frustumCulled]); m.material = Array.isArray(m.material) ? m.material.map((x) => this.dark(x)) : this.dark(m.material); m.frustumCulled = false; } });
    c.root.visible = true; gl.setRenderTarget(this.rt); gl.setClearColor('#ffffff', 1); gl.autoClear = false; gl.clear(); gl.render(c.root, this.cam);
    if (c.look.avatar.startsWith('Female')) { const a = c.joint('Bip01_Pelvis'), b = c.joint('Bip01_Neck'), up = b.clone().sub(a).normalize(); this.towel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up); this.towel.scale.setScalar(c.look.height); this.towel.position.copy(a).addScaledVector(up, 0.01 * c.look.height); gl.render(this.towel, this.cam); }
    c.root.visible = seen; for (const [m, x, f] of swap) { m.material = x; m.frustumCulled = f; } gl.setRenderTarget(target); gl.setClearColor(clear, alpha); gl.autoClear = auto;
  }
  private dark(m: THREE.Material) { let d = this.black.get(m); if (!d) { const s = m as THREE.MeshStandardMaterial; d = new THREE.MeshBasicMaterial({ color: '#000', side: THREE.DoubleSide, map: s.alphaTest > 0 || s.transparent ? s.map : null, alphaTest: s.alphaTest || (s.transparent ? 0.4 : 0), fog: false }); this.black.set(m, d); } return d; }
}
