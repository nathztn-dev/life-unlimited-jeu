// Gouttes, embruns, bulles et sillage d'écume.
import * as THREE from 'three';
import { retard, rivage, sol, vague, horsZone, houle } from '../world/relief';

const sm = THREE.MathUtils.smoothstep;
/** Nuage de gouttes (dans l'air) ou de bulles (dans l'eau). Positions dans le repère du parent. */
export class Gouttes {
  pts: THREE.Points; private p: Float32Array; private v: Float32Array; private a: Float32Array; private i = 0; private u = { uTaille: { value: 700 }, uLum: { value: new THREE.Color() } }; private actives = 0;
  constructor(parent: THREE.Object3D, private n: number, private bulle: boolean, lum: THREE.IUniform) {
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.a = new Float32Array(n * 3); this.u.uLum = lum as never; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aVie', new THREE.BufferAttribute(this.a, 3));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute vec3 aVie; uniform float uTaille; varying float vA; varying float vG; varying float vB; void main(){ vB = smoothstep(.06, .11, aVie.z); vec4 m = modelViewMatrix * vec4(position, 1.); vA = aVie.x > 0. ? min(1., aVie.x*3.) : 0.; vG = aVie.y; float age = 1. - aVie.x; gl_Position = projectionMatrix * (m + vec4(0., 0., ' + (bulle ? '0.' : 'vB * 1.3') + ', 0.)); gl_PointSize = vA > 0. ? clamp(aVie.z * (1. + age*' + (bulle ? '.3' : 'mix(.2, 3., vB)') + ') * uTaille / max(-m.z, .15), 1., 150.) : 0.; }', fragmentShader: bulle ? 'uniform vec3 uLum; varying float vA; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = length(q); if (r > 1. || vA <= 0.) discard; float bord = smoothstep(.55, .95, r) * smoothstep(1., .93, r), eclat = smoothstep(.34, .0, length(q - vec2(-.35, -.4))); gl_FragColor = vec4(uLum*vec3(.75,1.05,1.1) + .15, (bord*.6 + eclat*.8 + .07) * vA);\n#include <colorspace_fragment>\n}' : 'uniform vec3 uLum; varying float vA, vG, vB; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = length(q), a = atan(q.y, q.x) + vG*20.; r *= 1. + vB*(.16*sin(a*3.) + .1*sin(a*5.+vG*9.)); if (r > 1. || vA <= 0.) discard; gl_FragColor = vec4(uLum*vec3(.95,.98,1.), mix(pow(1.-r, .6)*.85, pow(1.-r, 1.2)*.26, vB) * vA);\n#include <colorspace_fragment>\n}' })); this.pts.frustumCulled = false; this.pts.renderOrder = 6; parent.add(this.pts);
  }
  jet(x: number, y: number, z: number, vx: number, vy: number, vz: number, taille: number, duree: number) { const i = this.i++ % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.a.set([1, 1 / duree, taille], i * 3); this.actives = Math.max(this.actives, duree); }
  update(dt: number, gl: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera) {
    this.pts.visible = this.actives > 0; if (!this.pts.visible) return; this.actives -= dt; const { p, v, a } = this; this.u.uTaille.value = gl.domElement.height * cam.projectionMatrix.elements[5] * 0.5;
    for (let i = 0; i < this.n; i++) { const k = i * 3; if (a[k] <= 0) continue; a[k] = this.actives > 0 ? a[k] - dt * a[k + 1] : 0; if (this.bulle) { v[k] *= 1 - dt * 2; v[k + 2] *= 1 - dt * 2; v[k + 1] += (0.9 - v[k + 1]) * dt * 2.5; p[k] += Math.sin(a[k] * 40 + i) * dt * 0.12; if (p[k + 1] > -0.05) a[k] = 0; } else { v[k + 1] -= 8.5 * dt; const f = 1 - dt * 0.9; v[k] *= f; v[k + 2] *= f; if (p[k + 1] < -0.5) a[k] = 0; } p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt; }
    const g = this.pts.geometry; g.attributes.position.needsUpdate = g.attributes.aVie.needsUpdate = true;
  }
}

const N = 110, C = 6;
/** Ruban d'écume derrière le jet-ski : il s'élargit, suit les vagues et s'efface. */
export class Sillage {
  mesh: THREE.Mesh; private pts: { x: number; z: number; nx: number; nz: number; age: number; f: number; d: number; h: number; r: number; bord: number; coupe: boolean }[] = []; private pos = new Float32Array(N * C * 3); private inf = new Float32Array(N * C * 3); private last = 0; private coupe = true;
  constructor(parent: THREE.Object3D, noise: THREE.Texture, lum: THREE.IUniform, private t: () => number) {
    const g = new THREE.BufferGeometry(), I: number[] = []; for (let i = 0; i < N - 1; i++) for (let j = 0; j < C - 1; j++) { const a = i * C + j; I.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); } g.setIndex(I); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aInf', new THREE.BufferAttribute(this.inf, 3));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { uBruit: { value: noise }, uLum: lum }, vertexShader: 'attribute vec3 aInf; varying vec3 vI; varying vec2 vP; void main(){ vI = aInf; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: /* glsl */ `
      uniform sampler2D uBruit; uniform vec3 uLum; varying vec3 vI; varying vec2 vP; void main(){ float age = vI.x, u = abs(vI.y), f = vI.z; vec4 a = texture2D(uBruit, vP*.33), b = texture2D(uBruit, vP*.9 + .3); float res = a.b*.7 + b.b*.5, gr = b.w;
        float centre = smoothstep(.55, .0, u) * pow(1.-age, 1.6), bords = smoothstep(.28, .0, abs(u - .8)) * pow(1.-age, 1.1) * .8, e = (centre*1.25 + bords) * f; float al = clamp(e * smoothstep(.55 - e*.75, 1.1 - e*.55, res*.75 + gr*.45), 0., 1.) * smoothstep(1., .9, u); if (al < .01) discard; gl_FragColor = vec4(uLum*vec3(.9,.94,.96), al*.92);\n#include <colorspace_fragment>\n}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; parent.add(this.mesh);
  }
  /** Ajoute un point sous l'engin (repère du parent) ; f = force (0 = rien). */
  pose(x: number, z: number, yaw: number, f: number, dt: number) {
    this.last += dt; if (f <= 0.02) { this.coupe = true; } else if (this.last > 0.05) { this.last = 0; const d = rivage(x, z); this.pts.unshift({ x, z, nx: Math.cos(yaw), nz: -Math.sin(yaw), age: 0, f, d, h: sol(x, z, d), r: retard(x, z), bord: horsZone(x, z), coupe: this.coupe }); this.coupe = false; if (this.pts.length > N) this.pts.pop(); }
    const t = this.t(), P = this.pos, Q = this.inf; this.pts = this.pts.filter((q) => (q.age += dt / 5.2) < 1); this.mesh.visible = this.pts.length > 1; if (!this.mesh.visible) return; const n = this.pts.length;
    for (let i = 0; i < N; i++) { const q = this.pts[Math.min(i, n - 1)], w = 0.3 + 3.1 * q.age ** 0.75 * (0.4 + 0.6 * q.f), k = i * C; for (let j = 0; j < C; j++) { const u = (j / (C - 1)) * 2 - 1, X = q.x + q.nx * u * w, Z = q.z + q.nz * u * w, m = Math.max(Math.abs(X), Math.abs(Z - 10)), y = q.bord > 0 ? houle(X, Z, t) * sm(q.bord, 2, 38) : vague(X, Z, t, q.d, q.h, q.r) * (1 - sm(m, 118, 134)), o = (k + j) * 3; P[o] = X; P[o + 1] = y + 0.035; P[o + 2] = Z; Q[o] = i >= n ? 1 : q.age; Q[o + 1] = u; Q[o + 2] = q.coupe || i >= n - 1 || this.pts[i + 1]?.coupe ? 0 : q.f * sm(i, -1, 2); } }
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = g.attributes.aInf.needsUpdate = true;
  }
}
