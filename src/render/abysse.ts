// Sous la surface : couleur de l'eau, dessous des vagues, rayons de soleil, particules. Actif seulement quand la caméra est dans l'eau.
import * as THREE from 'three';
import { TACTILE } from '../core/mobile';
import type { Sky } from './sky';
import { HOULE_GLSL } from '../world/relief';

const sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, V = THREE.Vector3;
/** Couleur de l'eau dans une direction : la même pour le lointain, le dessous de la surface et la brume. */
const FOND = /* glsl */ `
uniform vec3 uEau, uHaut, uSoleil, uVersSoleil; uniform float uProf;
vec3 lointain(vec3 d){ float h = max(d.y, 0.), s = max(dot(d, uVersSoleil), 0.); return mix(uEau, uHaut, pow(h, 1.35)*.85) + uSoleil * (pow(s, 5.)*.10 + pow(s, 26.)*.22) * smoothstep(-.05, .35, d.y); }`;

export class Abysse {
  group = new THREE.Group(); /** Sous l'eau en ce moment. */ on = false;
  private u = { uEau: { value: new THREE.Color() }, uHaut: { value: new THREE.Color() }, uSoleil: { value: new THREE.Color() }, uVersSoleil: { value: new V(0, 1, 0) }, uProf: { value: 0 }, uT: { value: 0 }, uBruit: { value: null as THREE.Texture | null }, uAxe: { value: new V(0, 1, 0) }, uCam: { value: new V() }, uDens: { value: 0.012 }, uTaille: { value: 700 }, uPluie: { value: 1 } };
  private rayons: THREE.InstancedMesh; private neige: THREE.Points; private dessous: THREE.Mesh;
  constructor(parent: THREE.Object3D, private sky: Sky, noise: THREE.Texture) {
    const s = sky.uniforms, U = { ...this.u, sunDir: s.sunDir, zenith: s.zenith, horizon: s.horizon, sunCol: s.sunCol }; this.u.uBruit.value = noise; this.group.visible = false; parent.add(this.group);
    // Le lointain : une sphère qui suit la caméra
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: FOND + 'varying vec3 vD; void main(){ gl_FragColor = vec4(lointain(normalize(vD)), 1.);\n#include <colorspace_fragment>\n}' })); dome.frustumCulled = false; dome.renderOrder = TACTILE ? 51 : -9; this.group.add(dome);
    // Le dessous de la surface : au-dessus de soi on voit le ciel déformé, plus loin l'eau se reflète elle-même
    const g = new THREE.PlaneGeometry(2, 2, 110, 110); g.rotateX(Math.PI / 2); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.max(Math.abs(x), Math.abs(z)), k = lerp(28, 420, r ** 2.4); p.setXYZ(i, x * k, 0, z * k); } }
    this.dessous = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: false, uniforms: U, vertexShader: `uniform float uT; varying vec3 vW; varying vec2 vPente; ${HOULE_GLSL}
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vec2 p = w.xz - vec2(3000., 0.); float k = .55 * smoothstep(220., 60., length(position.xz)); w.y += houle(p, uT) * k; vPente = vec2(houle(p + vec2(.6, 0.), uT) - houle(p - vec2(.6, 0.), uT), houle(p + vec2(0., .6), uT) - houle(p - vec2(0., .6), uT)) * k / 1.2; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: FOND + /* glsl */ `
      uniform sampler2D uBruit; uniform float uT, uDens; uniform vec3 sunDir, zenith, horizon, sunCol; varying vec3 vW; varying vec2 vPente;
      void main(){
        vec3 d = vW - cameraPosition; float dist = length(d); d /= dist; vec2 p = vW.xz; float fin = 1. / (1. + dist*.03);
        vec4 a = texture2D(uBruit, p*.041 + uT*vec2(.006,.011)), b = texture2D(uBruit, p*.13 + uT*vec2(-.016,.012)), c = texture2D(uBruit, p.yx*.37 + uT*vec2(.03,-.022));
        vec2 n = (a.xy-.5)*.62 + (b.xy-.5)*.5*mix(.4,1.,fin) + (c.xy-.5)*.3*fin + vPente*1.4; vec3 N = normalize(vec3(-n.x, 1., -n.y)); float k = clamp(dot(d, N), 0., 1.), s2 = 1.777 * (1. - k*k), ouvert = smoothstep(1.03, .86, s2);
        vec3 R = normalize(d - N*k)*sqrt(min(s2, 1.)) + N*sqrt(max(0., 1. - s2)); R = normalize(R + 1e-4); R.y = abs(R.y); float sd = max(dot(R, sunDir), 0.);
        vec3 ciel = mix(horizon, zenith, pow(R.y, .45)) * 1.15 + sunCol * (pow(sd, 6.)*.35 + pow(sd, 40.)*1.6 + pow(sd, 500.)*16.) * step(0., sunDir.y); ciel *= exp(-uProf * vec3(.055, .016, .012)) * vec3(.72, 1., 1.02);
        vec3 M = reflect(d, -N); vec3 dedans = lointain(vec3(M.x, -abs(M.y)*.3, M.z)) * .78 + uHaut * .10 * pow(b.b, 2.);
        vec3 col = mix(dedans, ciel, ouvert) + uSoleil * .10 * c.b * c.b * fin; float f = 1. - exp(-pow(dist*uDens*.92, 2.)); gl_FragColor = vec4(mix(col, lointain(d), f), 1.);
        #include <colorspace_fragment>
      }` })); this.dessous.frustumCulled = false; this.group.add(this.dessous);
    // Rayons de soleil qui descendent de la surface
    const NR = 34, r = new THREE.PlaneGeometry(1, 1, 1, 8), A = new Float32Array(NR * 4); let q = 9; const rnd = () => ((q = (q * 48271) % 2147483647) - 1) / 2147483646; for (let i = 0; i < NR; i++) A.set([rnd(), rnd(), rnd(), rnd()], i * 4); r.setAttribute('aR', new THREE.InstancedBufferAttribute(A, 4));
    this.rayons = new THREE.InstancedMesh(r, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: U, vertexShader: /* glsl */ `
      attribute vec4 aR; uniform vec3 uCam, uAxe; uniform float uT; varying vec2 vU; varying float vK;
      void main(){ vU = uv; vec2 c = (fract(aR.xy - uCam.xz/90. + .5) - .5)*90.; vec3 haut = vec3(uCam.x + c.x, 0., uCam.z + c.y); float L = 34.; vec3 P = haut - uAxe * (1. - uv.y) * L; vec3 cote = normalize(cross(uAxe, normalize(P - cameraPosition))); float l = mix(.7, 3.2, aR.z) * (1. + (1.-uv.y)*.5); P += cote * (uv.x - .5) * l * 2.; vK = .55 + .45*sin(uT*(.25 + aR.w*.5) + aR.z*40.); vK *= vK; vK *= smoothstep(45., 26., length(c)) * smoothstep(2.5, 9., length(P - cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`, fragmentShader: /* glsl */ `
      varying vec2 vU; varying float vK; uniform vec3 uSoleil; uniform float uProf; void main(){ float x = abs(vU.x*2. - 1.), a = pow(max(0., 1.-x), 1.7) * smoothstep(0., .85, vU.y) * (.75 + .25*smoothstep(1., .9, vU.y)); gl_FragColor = vec4(uSoleil * vec3(.62,.95,1.) * a * vK * .085, 1.);\n#include <colorspace_fragment>\n}` }), NR); this.rayons.frustumCulled = false; this.rayons.renderOrder = 7; this.group.add(this.rayons);
    // Fines particules en suspension : elles donnent la sensation d'avancer
    const NP = 900, P = new Float32Array(NP * 3); for (let i = 0; i < NP * 3; i++) P[i] = rnd(); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3));
    this.neige = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: U, vertexShader: /* glsl */ `uniform vec3 uCam; uniform float uT, uTaille; varying float vA; void main(){ vec3 b = vec3(26., 18., 26.), q = position + vec3(uT*.004, -uT*.006, uT*.003); vec3 P = uCam + (fract(q - uCam/b + .5) - .5)*b; P += .12*sin(uT*.6 + position.yzx*40.); vec4 m = viewMatrix * vec4(P, 1.); float d = -m.z; vA = smoothstep(12., 5., d) * smoothstep(.9, 2., d) * step(P.y, -.2); gl_Position = projectionMatrix * m; gl_PointSize = clamp((.010 + .012*fract(position.x*91.)) * uTaille / max(d, .1), 1., 9.); }`, fragmentShader: `uniform vec3 uHaut; varying float vA; void main(){ float r = length(gl_PointCoord - .5)*2.; gl_FragColor = vec4(uHaut*1.15 + .05, smoothstep(1., .2, r) * vA * .42);\n#include <colorspace_fragment>\n}` })); this.neige.frustumCulled = false; this.neige.renderOrder = 7; this.group.add(this.neige);
  }
  /** À appeler après le ciel et l'éclairage. prof = profondeur de la caméra (négatif = hors de l'eau), lum = lumière sur la mer. Renvoie vrai sous l'eau. */
  update(cam: THREE.PerspectiveCamera, prof: number, t: number, lum: THREE.Color, scene: THREE.Scene, gl: THREE.WebGLRenderer, basse: boolean, bas: number) {
    const on = prof > 0; this.on = on; this.group.visible = on; const fog = scene.fog as THREE.FogExp2; if (!on) return false; const u = this.u, S = this.sky, p = cam.position; u.uT.value = t; u.uProf.value = prof; u.uCam.value.copy(p); u.uTaille.value = gl.domElement.height * cam.projectionMatrix.elements[5] * 0.5;
    const d = sm(prof, 0, 32), L = (c: THREE.Color, r: number, g: number, b: number, k = 1) => c.setRGB(r * lum.r * k, g * lum.g * k, b * lum.b * k); L(u.uEau.value, lerp(0.035, 0.008, d), lerp(0.36, 0.13, d), lerp(0.52, 0.3, d)); L(u.uHaut.value, lerp(0.16, 0.05, d), lerp(0.78, 0.45, d), lerp(0.92, 0.68, d)); u.uSoleil.value.copy(S.uniforms.sunCol.value).multiplyScalar(lerp(1, 0.55, d) * sm(S.sunDir.y, -0.02, 0.2));
    // Dans l'eau, le soleil paraît toujours plus haut dans le ciel
    const v = u.uVersSoleil.value.copy(S.sunDir); v.x /= 1.333; v.z /= 1.333; v.y = Math.sqrt(Math.max(0.05, 1 - v.x * v.x - v.z * v.z)); u.uAxe.value.copy(v); this.rayons.visible = S.sunDir.y > 0.05; this.rayons.count = basse ? 14 : 34; this.neige.geometry.setDrawRange(0, basse ? 350 : 900); this.dessous.position.set(Math.round(p.x) - this.group.parent!.position.x, 0, Math.round(p.z));
    fog.color.copy(u.uEau.value); fog.density = u.uDens.value = 0.0125; S.sun.color.lerp(new THREE.Color(0.5, 0.93, 1), 0.55); S.sun.intensity *= lerp(0.6, 0.36, d); const f = new V(0, bas, 0); S.sun.position.add(f); S.sun.target.position.add(f); scene.environmentIntensity *= lerp(0.62, 0.46, d); gl.toneMappingExposure *= lerp(1.12, 1.5, d); return true;
  }
}
