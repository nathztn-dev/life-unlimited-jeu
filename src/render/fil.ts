// Fil de pêche (trait fin, toujours visible de loin) et ronds dans l'eau.
import * as THREE from 'three';

/** Trait d'épaisseur constante à l'écran, entre des points donnés à chaque image. */
export class Fil {
  mesh: THREE.Mesh; private o = new THREE.Vector3(); private p: Float32Array; private s: Float32Array; u = { uCoul: { value: new THREE.Color('#ffffff') }, uLum: { value: new THREE.Color() }, uRes: { value: new THREE.Vector2(960, 540) }, uEp: { value: 1 }, uAl: { value: 0.75 } };
  constructor(parent: THREE.Object3D, private n: number, lum: THREE.IUniform) {
    this.u.uLum = lum as never; this.p = new Float32Array(n * 6); this.s = new Float32Array(n * 6); const g = new THREE.BufferGeometry(), c = new Float32Array(n * 2), I: number[] = []; for (let i = 0; i < n; i++) { c[i * 2] = -1; c[i * 2 + 1] = 1; if (i) { const a = i * 2 - 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g.setIndex(I); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aSuiv', new THREE.BufferAttribute(this.s, 3)); g.setAttribute('aCote', new THREE.BufferAttribute(c, 1));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'attribute vec3 aSuiv; attribute float aCote; uniform vec2 uRes; uniform float uEp; void main(){ vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.), b = projectionMatrix * modelViewMatrix * vec4(aSuiv, 1.); vec2 d = (b.xy / max(b.w, .01) - a.xy / max(a.w, .01)) * uRes; float l = length(d); d = l > 1e-5 ? d / l : vec2(1., 0.); a.xy += vec2(-d.y, d.x) * aCote * uEp / uRes * a.w; gl_Position = a; }', fragmentShader: 'uniform vec3 uCoul, uLum; uniform float uAl; void main(){ gl_FragColor = vec4(uCoul * uLum, uAl);\n#include <colorspace_fragment>\n}' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; parent.add(this.mesh);
  }
  trace(P: THREE.Vector3[], gl: THREE.WebGLRenderer) {
    const { p, s, o, n } = this; o.copy(P[0]); this.mesh.position.copy(o); for (let i = 0; i < n; i++) { const a = P[Math.min(i, P.length - 1)], b = i < P.length - 1 ? P[i + 1] : a, c = i < P.length - 1 ? a : P[P.length - 2]; for (const k of [i * 6, i * 6 + 3]) { p[k] = a.x - o.x; p[k + 1] = a.y - o.y; p[k + 2] = a.z - o.z; s[k] = p[k] + b.x - c.x; s[k + 1] = p[k + 1] + b.y - c.y; s[k + 2] = p[k + 2] + b.z - c.z; } }
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = g.attributes.aSuiv.needsUpdate = true; this.u.uRes.value.set(gl.domElement.width / 2, gl.domElement.height / 2); this.u.uEp.value = Math.max(0.7, gl.domElement.height / 1300);
  }
}

/** Ronds dans l'eau autour du bouchon ou du poisson. */
export class Ronds {
  private L: { m: THREE.Mesh; age: number; d: number; r: number; u: { uAge: { value: number }; uF: { value: number } } }[] = []; private i = 0;
  constructor(parent: THREE.Object3D, lum: THREE.IUniform, n = 9) {
    const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); for (let i = 0; i < n; i++) { const u = { uAge: { value: 1 }, uF: { value: 1 }, uLum: lum }; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -14, uniforms: u, vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uAge, uF; uniform vec3 uLum; varying vec2 vP; void main(){ float r = length(vP), e = .05 + .05 * uAge, a = 0.; for (int k = 0; k < 2; k++) { float c = uAge * (k == 0 ? .92 : .58); a += smoothstep(e, 0., abs(r - c)) * (k == 0 ? 1. : .6); } a *= pow(1. - uAge, 1.4) * uF; if (a < .004) discard; gl_FragColor = vec4(uLum * vec3(.92, .97, 1.), a * .62);\n#include <colorspace_fragment>\n}' })); m.visible = false; m.renderOrder = 5; parent.add(m); this.L.push({ m, age: 1, d: 1, r: 1, u }); }
  }
  pose(p: THREE.Vector3, rayon: number, duree: number, force = 1) { const q = this.L[this.i++ % this.L.length]; q.age = 0; q.d = duree; q.r = rayon; q.u.uF.value = force; q.m.position.set(p.x, p.y + 0.02, p.z); q.m.visible = true; }
  update(dt: number) { for (const q of this.L) { if (!q.m.visible) continue; q.age += dt / q.d; q.u.uAge.value = Math.min(1, q.age); q.m.scale.setScalar(q.r); if (q.age >= 1) q.m.visible = false; } }
}
