// La canne à pêche : elle plie vraiment, le fil passe dans les anneaux, la manivelle tourne.
import * as THREE from 'three';
import { aPlat } from '../world/fonds';

const V = THREE.Vector3, Z0 = 0.06, LB = 1.516, N = 16;
/** Où la main droite tient (sur z), où la main gauche tient en lançant, axe et bouton de la manivelle. */
export const PRISE = -0.24, TALON = -0.58, AXE = new V(0, -0.0855, -0.058);
const ANNEAUX: [number, number][] = [[0.136, -0.021], [0.718, -0.02], [1.21, -0.015], [1.545, -0.012]];
export class Canne {
  root = new THREE.Group(); private roue = new THREE.Group(); private pli = Array.from({ length: N + 1 }, () => new V()); private u = { uPli: { value: this.pli }, uSens: { value: new THREE.Vector2(0, 1) } }; tour = 0;
  constructor(src: THREE.Object3D) {
    const P = aPlat(src), mat = P[0].mat.clone(); mat.roughness = 0.42; const plier = (m: THREE.Material) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = `uniform vec3 uPli[${N + 1}]; uniform vec2 uSens; vec3 pliA(float z){ float f = clamp((z - ${Z0}) / ${LB} * ${N}., 0., ${N}. - .001); int i = int(f); return mix(uPli[i], uPli[i + 1], f - float(i)); }\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nif (position.z > ${Z0}) { vec3 a = pliA(position.z), d = vec3(uSens, 0.); float q = dot(objectNormal, d), w = objectNormal.z; objectNormal += d * (q * (cos(a.z) - 1.) + w * sin(a.z)) + vec3(0., 0., w * (cos(a.z) - 1.) - q * sin(a.z)); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nif (position.z > ${Z0}) { vec3 a = pliA(position.z), d = vec3(uSens, 0.); float q = dot(position, d); transformed += d * (a.y + q * (cos(a.z) - 1.)); transformed.z = ${Z0} + a.x - q * sin(a.z); }`); }; m.customProgramCacheKey = () => 'canne'; return m; };
    plier(mat); const ombre = plier(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })); for (const p of P) { const m = new THREE.Mesh(p.geo, mat); m.castShadow = true; m.frustumCulled = false; if (p.nom.includes('manivelle')) { p.geo.translate(0, -AXE.y, -AXE.z); this.roue.position.copy(AXE); m.material = P[0].mat; this.roue.add(m); } else { m.customDepthMaterial = ombre; this.root.add(m); } } this.root.add(this.roue); this.plie(0);
  }
  /** Angle du bout (radians) et direction du pli dans le repère de la canne. */
  plie(a: number, x = 0, y = 1) { let f = 0, l = 0; this.pli[0].set(0, 0, 0); for (let i = 1; i <= N; i++) { const t = a * ((i - 0.5) / N) ** 1.6; f += (Math.cos(t) * LB) / N; l += (Math.sin(t) * LB) / N; this.pli[i].set(f, l, a * (i / N) ** 1.6); } const n = Math.hypot(x, y) || 1; this.u.uSens.value.set(x / n, y / n); }
  /** Point de la canne pliée, dans le monde (y : décalage sous la canne). */
  point(z: number, y = 0, out = new V()) { const d = this.u.uSens.value; if (z <= Z0) out.set(0, y, z); else { const f = Math.min(N - 0.001, ((z - Z0) / LB) * N), i = Math.floor(f), a = this.pli[i].clone().lerp(this.pli[i + 1], f - i), q = y * d.y; out.set(d.x * (a.y + q * (Math.cos(a.z) - 1)), y + d.y * (a.y + q * (Math.cos(a.z) - 1)), Z0 + a.x - q * Math.sin(a.z)); } return out.applyQuaternion(this.root.quaternion).add(this.root.position); }
  /** Bout de la canne. */ bout() { return this.point(Z0 + LB); }
  /** Le fil, du moulinet au bout, en passant dans les anneaux. */
  passe() { return [this.point(-0.03, -0.055), ...ANNEAUX.map(([z, y]) => this.point(z, y)), this.bout()]; }
  /** Bouton de la manivelle, dans le monde. */
  bouton() { return new V(0.052, -0.034 * Math.cos(this.tour), 0.034 * Math.sin(this.tour)).add(AXE).applyQuaternion(this.root.quaternion).add(this.root.position); }
  tourne(a: number) { this.tour += a; this.roue.rotation.x = -this.tour; }
}
