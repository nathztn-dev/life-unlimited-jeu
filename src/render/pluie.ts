// La pluie : des traits qui tombent autour de la caméra. Une seule géométrie, animée par la carte graphique.
import * as THREE from 'three';

export class Pluie {
  private o: THREE.LineSegments; private u = { t: { value: 0 }, c: { value: new THREE.Vector3() }, force: { value: 0 } };
  constructor(scene: THREE.Scene) {
    const N = 2600, p = new Float32Array(N * 6), bout = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const x = Math.random() * 30, y = Math.random() * 14, z = Math.random() * 30; p.set([x, y, z, x, y, z], i * 6); bout[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('bout', new THREE.BufferAttribute(bout, 1));
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: 'attribute float bout; uniform float t; uniform vec3 c; varying float a; void main(){ vec3 q = position; q.y -= t * 11.; vec3 w = c + mod(q - c, vec3(30.,14.,30.)) - vec3(15.,6.,15.); w.y += bout * .42; w.x += bout * .05; a = 1. - bout * .75; gl_Position = projectionMatrix * viewMatrix * vec4(w,1.); }',
      fragmentShader: 'uniform float force; varying float a; void main(){ gl_FragColor = vec4(.66,.73,.82, a * .42 * force); }' });
    this.o = new THREE.LineSegments(g, m); this.o.frustumCulled = false; this.o.visible = false; scene.add(this.o);
  }
  update(dt: number, cam: THREE.Vector3, force: number) { this.o.visible = force > 0.02; if (!this.o.visible) return; this.u.t.value = (this.u.t.value + dt) % 14; this.u.c.value.copy(cam); this.u.force.value = force; }
}
