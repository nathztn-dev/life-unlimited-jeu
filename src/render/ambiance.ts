// Lumière ambiante calculée par le processeur, pour les téléphones : l'iPhone peut rendre toute noire celle que Three.js fabrique sur la carte graphique (PMREM). Même résultat, et rien à refaire si le navigateur coupe la carte graphique.
import * as THREE from 'three';

type Couleur = (d: THREE.Vector3, out: number[]) => void;
const TAILLES = [32, 16, 8, 4]; // netteté du reflet : net, un peu flou, tout diffus. Le dernier niveau n'est jamais lu, mais Three.js l'attend.
/** Direction du milieu d'un point de chaque face (ordre et sens des faces d'OpenGL). */
const sens = (f: number, u: number, v: number, o: THREE.Vector3) => (f === 0 ? o.set(1, -v, -u) : f === 1 ? o.set(-1, -v, u) : f === 2 ? o.set(u, 1, v) : f === 3 ? o.set(u, -1, -v) : f === 4 ? o.set(u, -v, 1) : o.set(-u, -v, -1));
const N = 10, SOURCES: { d: THREE.Vector3; w: number }[] = []; for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = sens(f, ((i + 0.5) / N) * 2 - 1, ((j + 0.5) / N) * 2 - 1, new THREE.Vector3()), l = d.length(); SOURCES.push({ d: d.divideScalar(l), w: 1 / l ** 3 }); }

export function ambiance(couleur: Couleur, avant?: THREE.CubeTexture | null) {
  const c = [0, 0, 0], d = new THREE.Vector3(), H = THREE.DataUtils.toHalfFloat, S = SOURCES.map((s) => { couleur(s.d, c); return [c[0] * s.w, c[1] * s.w, c[2] * s.w]; });
  const niveau = (t: number, diffus: boolean) => Array.from({ length: 6 }, (_, f) => {
    const D = new Uint16Array(t * t * 4); for (let j = 0; j < t; j++) for (let i = 0; i < t; i++) {
      sens(f, ((i + 0.5) / t) * 2 - 1, ((j + 0.5) / t) * 2 - 1, d).normalize(); d.x *= -1; // Three.js retourne les images de cube de gauche à droite
      if (diffus) { let r = 0, v = 0, b = 0, w = 0; for (let k = 0; k < S.length; k++) { const p = d.dot(SOURCES[k].d); if (p <= 0) continue; const s = S[k]; r += s[0] * p; v += s[1] * p; b += s[2] * p; w += p * SOURCES[k].w; } c[0] = r / w; c[1] = v / w; c[2] = b / w; } else couleur(d, c);
      const o = (j * t + i) * 4; D[o] = H(c[0]); D[o + 1] = H(c[1]); D[o + 2] = H(c[2]); D[o + 3] = H(1);
    } const x = new THREE.DataTexture(D, t, t, THREE.RGBAFormat, THREE.HalfFloatType); return x;
  });
  const net = niveau(TAILLES[0], false), suite = TAILLES.slice(1).map((t, k) => ({ image: niveau(t, k > 0), width: t, height: t }));
  const T = avant ?? new THREE.CubeTexture(); T.image = net as never; T.mipmaps = suite as never; T.format = THREE.RGBAFormat; T.type = THREE.HalfFloatType; T.colorSpace = THREE.LinearSRGBColorSpace; T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = false; T.flipY = false; T.isPMREMTexture = true; T.needsUpdate = true; return T;
}

/** La lumière ambiante arrive-t-elle vraiment jusqu'aux objets, sur cet appareil ? On dessine un petit carré blanc et on regarde sa couleur. */
export function eclaire(gl: THREE.WebGLRenderer, env: THREE.Texture) {
  const s = new THREE.Scene(), m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, envMap: env }), g = new THREE.PlaneGeometry(2, 2), t = new THREE.WebGLRenderTarget(4, 4), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2); cam.position.z = 1; s.add(new THREE.Mesh(g, m)); const D = new Uint8Array(64), avant = gl.getRenderTarget();
  gl.setRenderTarget(t); gl.render(s, cam); gl.setRenderTarget(avant); try { gl.readRenderTargetPixels(t, 0, 0, 4, 4, D); } catch { return false; } m.dispose(); g.dispose(); t.dispose(); return D[20] + D[21] + D[22] > 60;
}
