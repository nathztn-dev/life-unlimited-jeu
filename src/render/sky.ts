// Ciel dynamique : soleil, lune, étoiles, nuages, et la lumière du soleil qui va avec.
import * as THREE from 'three';
import type { Quality } from './renderer';
import { TACTILE } from '../core/mobile';
import { ambiance } from './ambiance';

const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;

export class Sky {
  sun = new THREE.DirectionalLight('#fff', 3);
  sunDir = new THREE.Vector3();
  /** Force du clair de lune : 1 en ville (il y a les lampadaires), plus loin de tout. */ lune = 1;
  /** 0 = nuit, 1 = plein jour */
  day = 1;
  cloud = 0.35; /** Couverture imposée par la météo (null = ciel libre). */ temps: number | null = null;
  private mesh: THREE.Mesh;
  private u = {
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, time: { value: 0 }, cloud: { value: 0.35 },
    zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() },
    night: { value: 0 }, forEnv: { value: 0 },
  };
  /** Couleurs du moment, partagées avec la mer (reflets). */
  get uniforms() { return this.u; }
  /** Ce qui sert partout, en ville comme sur l'île. */
  get objets(): THREE.Object3D[] { return [this.mesh, this.sun, this.sun.target]; }
  private envScene = new THREE.Scene();
  private envMesh: THREE.Mesh;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private lastEnv = -999;

  constructor(private scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vDir; uniform vec3 sunDir, zenith, horizon, sunCol; uniform float time, cloud, night, forEnv;
        float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<${TACTILE ? 3 : 6};i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
        void main(){
          vec3 d = normalize(vDir); float y = max(d.y, 0.);
          vec3 c = mix(horizon, zenith, pow(y, .45));
          float s = max(dot(d, sunDir), 0.);
          c += sunCol * (pow(s, 6.)*.12 + pow(s, 60.)*.35);
          if (night > .01 && forEnv < .5) {
            vec3 g = floor(d*190.); float r = fract(sin(dot(g, vec3(12.98,78.23,37.71)))*43758.5);
            float st = step(.9955, r) * smoothstep(.42, .05, length(fract(d*190.)-.5));
            c += vec3(.8,.88,1.) * st * night * (.5+.5*sin(time*2.+r*900.)) * smoothstep(0.,.2,d.y);
            float m = dot(d, -sunDir); c += vec3(1.,.96,.88) * smoothstep(.99978,.99984,m) * 1.5 * night; c += vec3(.25,.3,.4)*pow(max(m,0.),900.)*.6*night;
          }
          if (d.y > .015) {
            vec2 p = d.xz/(d.y+.12)*1.15 + time*.006;
            float f = fbm(p*1.3), k = smoothstep(.72-cloud*.55, 1.02-cloud*.45, f) ;
            float lit = clamp(fbm(p*1.3 + sunDir.xz*.18) - f + .5, 0., 1.);
            vec3 cc = mix(horizon*.62+zenith*.1, sunCol*.42+horizon*.75, 1.-lit*.75);
            c = mix(c, cc, k*.92*smoothstep(.015,.2,d.y));
          }
          if (forEnv < .5) c += sunCol * smoothstep(.99965,.9999,dot(d,sunDir)) * 14. * step(0., d.y);
          if (d.y < 0.) c = mix(horizon, mix(vec3(.10,.11,.09), vec3(.16,.17,.13), 1.)*(1.-night*.96), forEnv * smoothstep(0.,-.12,d.y));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    });
    const geo = new THREE.SphereGeometry(1, 48, 32);
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = TACTILE ? 50 : -10; // téléphone : en dernier, seulement là où rien ne le cache
    scene.add(this.mesh);
    const envMat = mat.clone(); envMat.uniforms = { ...this.u, forEnv: { value: 1 } }; envMat.vertexShader = `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position*50.,1.); }`;
    this.envMesh = new THREE.Mesh(geo, envMat); this.envMesh.frustumCulled = false; this.envScene.add(this.envMesh);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.sun.castShadow = true; this.sun.shadow.bias = -0.0016; this.sun.shadow.normalBias = 0.05;
    scene.add(this.sun, this.sun.target);
    scene.fog = new THREE.FogExp2('#cfd9e2', 0.0036);
  }

  private pas = 2; private tour = 0; private large = 30; private zone = 30;
  /** À l'intérieur : les ombres du soleil ne sont calculées qu'autour de toi, et moins souvent. */ dedans = false;
  setQuality(q: Quality) {
    this.pas = q === 'haute' ? 2 : q === 'moyenne' ? 2 : TACTILE ? 4 : 3; this.sun.shadow.autoUpdate = false; this.sun.shadow.needsUpdate = true;
    const s = this.sun.shadow, r = q === 'basse' ? 22 : q === 'haute' ? 42 : 30; /* haute : des ombres qu'on voit plus loin */ this.large = this.zone = r;
    s.mapSize.setScalar(TACTILE && q !== 'haute' ? 1024 : q === 'haute' ? 4096 : 2048); s.map?.dispose(); s.map = null;
    Object.assign(s.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 130 }); s.camera.updateProjectionMatrix(); s.radius = 3;
  }

  update(hour: number, minutes: number, dt: number, focus: THREE.Vector3) {
    const a = ((hour - 6.2) / 13.6) * Math.PI; // lever 6h12, coucher 19h48
    const nightA = hour < 6.2 || hour > 19.8 ? -Math.max(0.03, Math.sin((((hour + 24 - 19.8) % 24) / 10.4) * Math.PI)) : 0;
    const elev = nightA ? nightA : Math.sin(a);
    this.sunDir.set(-Math.cos(nightA ? (hour > 12 ? Math.PI : 0) : a), elev * 1.15, 0.62).normalize();
    const e = this.sunDir.y;
    this.day = smooth(e, -0.12, 0.22);
    const golden = smooth(e, -0.12, 0.04) * (1 - smooth(e, 0.08, 0.42));
    this.cloud = this.temps ?? 0.38 + Math.sin(minutes / 340) * 0.2 + Math.sin(minutes / 97) * 0.08;
    const gris = smooth(this.cloud, 0.55, 0.9);
    const u = this.u;
    u.zenith.value.setRGB(0.0035, 0.006, 0.016).lerp(new THREE.Color(0.085, 0.24, 0.66), this.day).lerp(new THREE.Color(0.13, 0.2, 0.42), golden * 0.6);
    u.horizon.value.setRGB(0.012, 0.017, 0.032).lerp(new THREE.Color(0.56, 0.72, 0.92), this.day).lerp(new THREE.Color(1.0, 0.5, 0.26), golden * 0.62);
    u.zenith.value.lerp(new THREE.Color(0.2, 0.23, 0.28).multiplyScalar(0.06 + this.day * 0.94), gris * 0.85); u.horizon.value.lerp(new THREE.Color(0.42, 0.45, 0.5).multiplyScalar(0.05 + this.day * 0.95), gris * 0.85);
    u.sunCol.value.set('#fff3df').lerp(new THREE.Color(1.0, 0.45, 0.16), golden).multiplyScalar(smooth(e, -0.1, 0.05));
    u.night.value = 1 - smooth(e, -0.16, 0.02); u.sunDir.value.copy(this.sunDir); u.time.value += dt; u.cloud.value = this.cloud;
    (this.scene.fog as THREE.FogExp2).color.copy(u.horizon.value).multiplyScalar(0.92);

    // La nuit, la même lampe devient la lune.
    const moon = e < -0.02, L = this.sunDir.clone();
    if (moon) L.set(-0.45, 0.8, 0.5).normalize();
    this.sun.color.set(moon ? '#8fa9e0' : '#fff1dc').lerp(new THREE.Color('#ff9a4d'), moon ? 0 : golden * 0.8);
    this.sun.intensity = moon ? 0.16 * this.lune * smooth(-e, 0.02, 0.2) : 6.4 * smooth(e, -0.02, 0.22) * lerp(1, 0.72, smooth(this.cloud, 0.4, 0.66)) * lerp(1, 0.42, gris);
    if (L.y < 0.06) L.y = 0.06;
    // On cale l'ombre sur une grille pour éviter qu'elle scintille quand on marche.
    const step = 1.5;
    const f = new THREE.Vector3(Math.round(focus.x / step) * step, 0, Math.round(focus.z / step) * step);
    const R = this.dedans ? 12 : this.large; if (R !== this.zone) { this.zone = R; Object.assign(this.sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R }); this.sun.shadow.camera.updateProjectionMatrix(); this.tour = -1; this.sun.shadow.needsUpdate = true; }
    // L'ombre du soleil est redessinée une image sur deux (une sur trois en qualité basse) : ça ne se voit pas, et ça allège beaucoup.
    if (++this.tour % (this.pas * (this.dedans ? 2 : 1)) === 0 || !this.sun.shadow.map) { this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(L.normalize(), 62); this.sun.shadow.needsUpdate = true; }

    if (Math.abs(minutes - this.lastEnv) > 9) {
      this.lastEnv = minutes;
      if (TACTILE) { this.scene.environment = this.envT = ambiance((d, o) => this.teinte(d, o), this.envT); return void this.regle(golden); }
      const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 100);
      this.scene.environment = rt.texture; this.envRT?.dispose(); this.envRT = rt;
    }
    this.regle(golden);
  }
  private regle(golden: number) { this.scene.environmentIntensity = lerp(0.95, 0.8, golden) * (1 + (this.lune - 1) * 1.7 * this.u.night.value); }
  private envT: THREE.CubeTexture | null = null;
  /** Couleur du ciel dans une direction (le même calcul que l'image du ciel, nuages en moyenne) : lumière ambiante des téléphones. */
  private teinte(d: THREE.Vector3, o: number[]) {
    const u = this.u, h = u.horizon.value, z = u.zenith.value, s = u.sunCol.value, p = Math.max(d.y, 0) ** 0.45, a = Math.max(d.dot(this.sunDir), 0), g = a ** 6 * 0.12 + a ** 60 * 0.35, n = d.y > 0 ? smooth(0.5, 0.72 - this.cloud * 0.55, 1.02 - this.cloud * 0.45) * 0.92 * smooth(d.y, 0.015, 0.2) : 0, bas = d.y < 0 ? smooth(-d.y, 0, 0.12) : 0, nuit = 1 - u.night.value * 0.96, sol = [0.16, 0.17, 0.13];
    (['r', 'g', 'b'] as const).forEach((k, i) => { const c = h[k] + (z[k] - h[k]) * p + s[k] * g, q = (h[k] * 0.62 + z[k] * 0.1) * 0.375 + (s[k] * 0.42 + h[k] * 0.75) * 0.625; o[i] = d.y < 0 ? h[k] + (sol[i] * nuit - h[k]) * bas : c + (q - c) * n; });
  }
}
