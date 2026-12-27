// Ce qu'on voit en plein vol : la mer tout en bas, une couche de nuages, et la brume quand on la traverse.
import * as THREE from 'three';
import type { Game } from '../game';
import { motifs } from '../render/sea';

const PI = Math.PI, V = THREE.Vector3;
/** Mer vue de haut ou de loin. aFond = profondeur (m) : elle donne la couleur, du sable au bleu profond. */
export function matiereMer(g: Game) {
  const s = g.sky.uniforms, u: Record<string, THREE.IUniform> = { uT: { value: 0 }, uBruit: { value: motifs() }, zenith: s.zenith, horizon: s.horizon, sunCol: s.sunCol, night: s.night, uSol: { value: new V(0, 1, 0) }, uLum: { value: new THREE.Color() }, uBrume: { value: new THREE.Color() }, uDens: { value: 0.0002 }, uPos: { value: new THREE.Vector2() }, uFace: { value: new THREE.Matrix3() } };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: /* glsl */ `
      attribute float aFond; varying float vF; varying vec2 vP; varying vec3 vW; uniform vec2 uPos;
      void main(){ vF = aFond; vP = position.xz + uPos; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying float vF; varying vec2 vP; varying vec3 vW; uniform float uT, uDens, night; uniform sampler2D uBruit; uniform vec3 uSol, zenith, horizon, sunCol, uLum, uBrume; uniform mat3 uFace;
      void main(){
        vec3 c = cameraPosition - vW; float dist = length(c); vec3 V = transpose(uFace) * (c / dist); vec2 p = vP; float pres = 1./(1.+dist*.004), loin = 1./(1.+dist*.0007);
        vec4 a = texture2D(uBruit, p*.0021 + uT*vec2(.0011,.0016)), b = texture2D(uBruit, p*.011 + uT*vec2(-.004,.003)), d = texture2D(uBruit, p.yx*.07 + uT*vec2(.012,-.009));
        vec2 n = (a.xy-.5)*.16 + (b.xy-.5)*.2*loin + (d.xy-.5)*.3*pres; vec3 N = normalize(vec3(-n.x,1.,-n.y)); float nv = max(dot(N,V),.02), F = min(.02 + .98*pow(1.-nv,5.), .62);
        vec3 R = reflect(-V,N); R.y = abs(R.y); float sd = max(dot(R,uSol),0.); vec3 ciel = mix(horizon, zenith, pow(R.y,.45)) + sunCol*(pow(sd,30.)*.35 + pow(sd,260.)*4.)*step(0.,uSol.y);
        float f = vF + (a.w-.5)*1.4*smoothstep(1.,4.,vF); vec3 e = mix(vec3(.62,.58,.42), vec3(.16,.55,.5), smoothstep(-.1,.9,f)); e = mix(e, vec3(.03,.4,.45), smoothstep(.9,2.6,f)); e = mix(e, vec3(.012,.2,.33), smoothstep(2.6,7.,f)); e = mix(e, vec3(.005,.06,.16), smoothstep(7.,22.,f));
        e *= uLum * (.9 + (b.w-.5)*.22*loin); float blanc = (1.-smoothstep(.02,.4,vF))*smoothstep(.45,.75,d.w*.6+b.w*.5 + .14*sin(uT*.8 + vF*9.)); vec3 col = mix(mix(e, ciel, F), uLum*vec3(.86,.9,.92), blanc*.8);
        float br = 1.-exp(-pow(dist*uDens,1.6)); gl_FragColor = vec4(mix(col, uBrume, br), 1.);
        #include <colorspace_fragment>
      }` });
  return { m, u, /** face = orientation du paysage dans la scène. */ maj(dt: number, face: THREE.Quaternion, dens: number) { const S = g.sky; u.uT.value += dt; (u.uLum.value as THREE.Color).copy(s.horizon.value).multiplyScalar(0.45).add(new THREE.Color().copy(s.zenith.value).multiplyScalar(0.35)).add(new THREE.Color().copy(S.sun.color).multiplyScalar(0.105 * S.sun.intensity * Math.max(0.15, S.sunDir.y))); (u.uBrume.value as THREE.Color).copy(s.horizon.value); u.uDens.value = dens; (u.uSol.value as THREE.Vector3).copy(S.sunDir); (u.uFace.value as THREE.Matrix3).setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(face)); } };
}

/** Nuages : touffes toujours tournées vers la caméra. Elles défilent en boucle autour de l'avion. */
const DEMI = 4600;
export class Altitude {
  group = new THREE.Group(); private mer!: ReturnType<typeof matiereMer>; private eau!: THREE.Mesh; private nuages!: THREE.Mesh; private un!: Record<string, THREE.IUniform>; private voile!: THREE.Mesh; private vm!: THREE.MeshBasicMaterial; pos = new THREE.Vector2(); private n = 0;
  constructor(private g: Game) { this.group.visible = false; }
  build(fixe: THREE.Object3D, centre: THREE.Vector3) {
    this.mer = matiereMer(this.g); const e = new THREE.CircleGeometry(11000, 48); e.rotateX(-PI / 2); e.setAttribute('aFond', new THREE.Float32BufferAttribute(new Float32Array(e.attributes.position.count).fill(60), 1)); this.eau = new THREE.Mesh(e, this.mer.m); this.eau.frustumCulled = false; this.group.add(this.eau);
    // Image d'une touffe : un cœur dense, des bourgeons plus petits au bord, un dessous effiloché
    let s = 91; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, N = 256, c = document.createElement('canvas'); c.width = c.height = N; const q = c.getContext('2d')!; q.fillStyle = '#000'; q.fillRect(0, 0, N, N); q.globalCompositeOperation = 'lighter'; for (let i = 0; i < 420; i++) { const a = r() * 2 * PI, d = Math.sqrt(r()) * 92, R = 7 + r() * 25 * (1 - d / 125), x = N / 2 + Math.cos(a) * d, y = N / 2 + Math.sin(a) * d * 0.8, gr = q.createRadialGradient(x, y, 0, x, y, R), v = 0.1 + r() * 0.1; gr.addColorStop(0, `rgba(255,255,255,${v})`); gr.addColorStop(0.5, `rgba(255,255,255,${v * 0.55})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.beginPath(); q.arc(x, y, R, 0, 7); q.fill(); } const t = new THREE.CanvasTexture(c);
    // Amas : quelques grosses touffes au milieu, beaucoup de petites autour, dessous plat
    const L: number[] = [], K: number[] = []; for (let i = 0; i < 130; i++) { const x = (r() * 2 - 1) * DEMI, z = (r() * 2 - 1) * DEMI, T = 90 + r() ** 2 * 300, n = 9 + ((r() * 8) | 0), al = 1 + r() * 0.9, or = r() * PI; for (let k = 0; k < n; k++) { const a = r() * 2 * PI, d = Math.sqrt(k / n) * T * 1.7, u = Math.cos(a) * d * al, w = Math.sin(a) * d, haut = (0.42 * (1 - d / (T * 1.9)) + (r() - 0.35) * 0.22) * T; L.push(x + u * Math.cos(or) - w * Math.sin(or), z + u * Math.sin(or) + w * Math.cos(or), haut, T * (1.15 - 0.55 * (k / n)) * (0.8 + r() * 0.5)); K.push(r() * 6.28, 0.88 + r() * 0.2, haut / T); } }
    const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); g.index = pl.index; g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(L), 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(K), 3)); this.n = L.length / 4; g.instanceCount = this.n;
    const S = this.g.sky.uniforms; this.un = { uPos: { value: this.pos }, uTex: { value: t }, zenith: S.zenith, horizon: S.horizon, sunCol: S.sunCol, night: S.night, uSolVue: { value: new V() } };
    const m = new THREE.ShaderMaterial({ uniforms: this.un, transparent: true, depthWrite: false, vertexShader: /* glsl */ `
        attribute vec4 aC; attribute vec3 aK; varying vec2 vU; varying float vA, vB, vH; varying vec2 vRot; uniform vec2 uPos;
        void main(){ vec2 b = mod(aC.xy - uPos + ${DEMI}., ${DEMI * 2}.) - ${DEMI}.; vec4 mv = viewMatrix * modelMatrix * vec4(b.x, aC.z, b.y, 1.); float d = length(mv.xyz), co = cos(aK.x), si = sin(aK.x); vRot = vec2(co, si);
          mv.xy += mat2(co,si,-si,co) * position.xy * aC.w; vU = uv; vB = aK.y; vH = aK.z; vA = (1.-smoothstep(${(DEMI * 0.55).toFixed(1)}, ${(DEMI * 0.98).toFixed(1)}, length(b))) * smoothstep(40., 240., d); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `
        varying vec2 vU; varying float vA, vB, vH; varying vec2 vRot; uniform sampler2D uTex; uniform vec3 zenith, horizon, sunCol, uSolVue; uniform float night;
        void main(){ float a = texture2D(uTex, vU).r; if (a < .01) discard; a = smoothstep(.03, .85, a); vec2 q = (vU-.5)*2.; q = mat2(vRot.x,vRot.y,-vRot.y,vRot.x) * q; float g0 = texture2D(uTex, vU*1.9+.31).r; vec3 n = normalize(vec3(q*.6, .6)); float l = clamp(dot(n, uSolVue)*.42 + .5 + (g0-.4)*.3, 0., 1.);
          vec3 c = mix(horizon*.52 + zenith*.3, sunCol*1.05 + horizon*.45, pow(l,1.4)*.85 + .15*clamp(vH*1.6,0.,1.)) * vB; gl_FragColor = vec4(c + night*vec3(.012,.015,.024), a * vA * .78);
          #include <colorspace_fragment>
        }` }); this.nuages = new THREE.Mesh(g, m); this.nuages.frustumCulled = false; this.nuages.renderOrder = 6; this.group.add(this.nuages);
    // Brume : une bulle blanche autour de l'avion, visible seulement par les hublots
    this.vm = new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, opacity: 0 }); this.voile = new THREE.Mesh(new THREE.SphereGeometry(58, 24, 16), this.vm); this.voile.position.copy(centre); this.voile.renderOrder = 9; this.voile.visible = false; fixe.add(this.voile);
  }
  qualite(basse: boolean) { (this.nuages.geometry as THREE.InstancedBufferGeometry).instanceCount = basse ? Math.floor(this.n * 0.5) : this.n; }
  /** couche = hauteur des nuages par rapport à l'avion, fond = hauteur de la mer. */
  maj(dt: number, face: THREE.Quaternion, couche: number, fond: number, brume: number, cam: THREE.PerspectiveCamera) {
    this.voile.visible = brume > 0.003; this.vm.opacity = brume; this.vm.color.copy(this.g.sky.uniforms.horizon.value).multiplyScalar(0.95).lerp(new THREE.Color(1, 1, 1).multiplyScalar(0.9 * this.g.sky.day), 0.45); if (!this.group.visible) return; this.nuages.position.y = couche; this.eau.position.y = fond; (this.mer.u.uPos.value as THREE.Vector2).copy(this.pos); this.mer.maj(dt, face, 0.00016); (this.un.uSolVue.value as THREE.Vector3).copy(this.g.sky.sunDir).applyQuaternion(face).transformDirection(cam.matrixWorldInverse);
  }
}
