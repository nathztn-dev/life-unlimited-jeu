// La mer : vagues qui arrivent sur la plage, écume, transparence près du bord, reflets du ciel et du soleil.
import * as THREE from 'three';
import type { Sky } from './sky';
import { HOULE_GLSL, horsZone, retard, rivage, sol, VAGUE_GLSL, ZONE } from '../world/relief';

let MOTIFS: THREE.DataTexture | null = null;
/** Petite image répétable : relief fin de l'eau (rouge, vert), écume en réseau (bleu), grain (alpha). Fabriquée une seule fois. */
export const motifs = () => (MOTIFS ??= dessine());
function dessine() {
  const N = 256, d = new Uint8Array(N * N * 4), h = new Float32Array(N * N), waves: [number, number, number, number][] = []; let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 46; i++) { const a = rnd() * Math.PI * 2, f = 2 + Math.floor(rnd() ** 1.6 * 24); waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), rnd() * 6.28, 1 / (2 + f)]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const [a, b, p, k] of waves) v += Math.sin(((a * x + b * y) / N) * Math.PI * 2 + p) * k; h[y * N + x] = v; }
  const pts = Array.from({ length: 90 }, () => [rnd() * N, rnd() * N]), W = (v: number) => (v + N) % N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, gx = h[y * N + W(x + 1)] - h[y * N + W(x - 1)], gy = h[W(y + 1) * N + x] - h[W(y - 1) * N + x]; let a = 1e9, b = 1e9;
    const jx = x + h[y * N + x] * 6, jy = y + h[W(y + 60) * N + x] * 6; for (const [px, py] of pts) { let dx = Math.abs(jx - px), dy = Math.abs(jy - py); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy); const l = Math.hypot(dx, dy); if (l < a) { b = a; a = l; } else if (l < b) b = l; }
    d[i] = 128 + THREE.MathUtils.clamp(gx * 190, -127, 127); d[i + 1] = 128 + THREE.MathUtils.clamp(gy * 190, -127, 127); d[i + 2] = 255 * THREE.MathUtils.clamp(1 - (b - a) / 9, 0, 1); d[i + 3] = 255 * THREE.MathUtils.clamp(0.5 + h[y * N + x] * 0.55, 0, 1);
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

/** Demi-côté du carré de houle (m). */
const DEMI = 90;
export class Sea {
  mesh: THREE.Mesh; t = 0; noise = motifs();
  u: Record<string, THREE.IUniform>;
  constructor(parent: THREE.Object3D, sky: Sky) {
    const s = sky.uniforms; this.u = {
      uT: { value: 0 }, uBruit: { value: this.noise }, sunDir: s.sunDir, zenith: s.zenith, horizon: s.horizon, sunCol: s.sunCol, night: s.night,
      uLum: { value: new THREE.Color() }, uBrume: { value: new THREE.Color() }, uDens: { value: 0.001 }, /** x, z du nageur, force des remous, vitesse */ uNage: { value: new THREE.Vector4(0, 0, 0, 0) },
      /** Carré de houle qui suit la caméra au large : x, z, demi-côté */ uCarre: { value: new THREE.Vector3(0, 0, 0) }, /** Bulle du sous-marin : l'eau n'y entre pas (x, y, z, rayon) */ uBulle: { value: new THREE.Vector4(0, 0, 0, 0) }, /** Intérieur des jet-skis : pas d'eau dedans (x, z, sinus, cosinus de la direction) */ uCoques: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    };
    const mat = (large: boolean) => new THREE.ShaderMaterial({
      defines: large ? { LARGE: 1 } : {}, uniforms: this.u, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        
        #ifndef LARGE
        attribute vec3 aRive;
        #endif
        varying vec3 vW; varying vec2 vL; varying vec3 vR; varying float vH; uniform float uT; uniform vec3 uCarre; ${VAGUE_GLSL} ${HOULE_GLSL}
        void main(){ vec3 p = position;
          #ifdef LARGE
          p.xz += uCarre.xy; vR = vec3(-150., -9., 0.); vL = p.xz; float h = max(abs(p.x) - ${ZONE.x1.toFixed(1)}, abs(p.z - ${((ZONE.z0 + ZONE.z1) / 2).toFixed(1)}) - ${((ZONE.z1 - ZONE.z0) / 2).toFixed(1)}), b = max(abs(position.x), abs(position.z));
          vH = houle(p.xz, uT) * smoothstep(2., 38., h) * smoothstep(uCarre.z, uCarre.z*.72, b); p.y += vH; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; return;
          #else
          vR = aRive; vL = p.xz; float loin = smoothstep(134., 118., max(abs(p.x), abs(p.z-10.)));
          vH = vague(p.xz, uT, aRive.x, aRive.y, aRive.z) * loin; p.y += vH; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
          #endif
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vW; varying vec2 vL; varying vec3 vR; varying float vH; uniform float uT, uDens, night; uniform sampler2D uBruit; uniform vec3 sunDir, zenith, horizon, sunCol, uLum, uBrume; uniform vec4 uNage, uBulle, uCoques[2]; uniform vec3 uCarre; ${VAGUE_GLSL}
        void main(){
          if (length(vW - uBulle.xyz) < uBulle.w) discard;
          for (int i = 0; i < 2; i++) { vec2 q = vW.xz - uCoques[i].xy; float av = q.x*uCoques[i].z + q.y*uCoques[i].w, co = abs(q.x*uCoques[i].w - q.y*uCoques[i].z); if (av > -1.42 && av < 1.25 && co < .5 - .32*smoothstep(.5, 1.25, av)) discard; }
          #ifdef LARGE
          if (max(abs(vL.x) - ${ZONE.x1.toFixed(1)}, abs(vL.y - ${((ZONE.z0 + ZONE.z1) / 2).toFixed(1)}) - ${((ZONE.z1 - ZONE.z0) / 2).toFixed(1)}) < 0.) discard;
          #else
          if (vR.x < -199. && max(abs(vL.x - uCarre.x), abs(vL.y - uCarre.y)) < uCarre.z - 2.) discard;
          #endif
          vec3 toCam = cameraPosition - vW; float dist = length(toCam); vec3 V = toCam / dist; vec2 p = vL; float d = vR.x, fond = vR.y, prof = max(0., vH - fond);
          // Pente des vagues + relief fin à trois échelles (il s'aplatit au loin, sinon ça scintille)
          vec2 g = vec2(dFdx(vH), dFdy(vH)); vec2 px = dFdx(p), py = dFdy(p); float det = px.x*py.y - px.y*py.x; vec2 pente = abs(det) > 1e-9 ? vec2(g.x*py.y - g.y*px.y, g.y*px.x - g.x*py.x) / det : vec2(0.);
          vec4 a = texture2D(uBruit, p*.045 + uT*vec2(.006,.011)), b = texture2D(uBruit, p*.13 + uT*vec2(-.016,.012)), c = texture2D(uBruit, p.yx*.41 + uT*vec2(.03,-.022));
          float calme = mix(.35, 1., smoothstep(.1, 1.6, prof)), fin = 1./(1.+dist*.012);
          vec2 n = ((a.xy-.5)*.34 + (b.xy-.5)*.3*mix(.5,1.,fin) + (c.xy-.5)*.22*fin) * calme + clamp(pente, -.6, .6);
          float nd = length(p - uNage.xy), rond = sin(nd*7. - uT*6.) * exp(-nd*.75) * uNage.z; n += (p - uNage.xy)/max(nd,.05) * rond * .28;
          vec3 N = normalize(vec3(-n.x, 1., -n.y)); float nv = max(dot(N, V), .02), F = .02 + .98*pow(1.-nv, 5.); F = min(F, mix(.4, .55, smoothstep(30.,500.,dist)));
          vec3 R = reflect(-V, N); R.y = abs(R.y); float sd = max(dot(R, sunDir), 0.);
          vec3 ciel = mix(horizon, zenith, pow(R.y, .45)) + sunCol*(pow(sd,6.)*.12 + pow(sd,60.)*.35); float eclat = pow(sd, 420.)*9. + pow(sd, 90.)*.55; ciel += sunCol * eclat * step(0., sunDir.y);
          // Couleur de l'eau : turquoise près du bord, bleu profond au large
          vec3 eau = mix(vec3(.05,.46,.43), vec3(.008,.23,.31), 1.-exp(-prof*.42)); eau = mix(eau, vec3(.004,.075,.17), smoothstep(3.4, 7.6, prof)); eau = mix(eau, vec3(.012,.30,.37), .35*(1.-smoothstep(5.,9.,prof))*smoothstep(1.,2.,prof)); eau *= uLum; eau += uLum * vec3(.02,.12,.1) * smoothstep(.12,.42,vH) * (1.-smoothstep(3.,5.,prof));
          float op = mix(.04, .88, 1.-exp(-prof*.62)); op = mix(op, 1., smoothstep(4.2, 7., prof)); op *= smoothstep(0., .05, prof);
          // Écume : au bord, sur la crête des vagues, puis des filets qui traînent derrière
          float e = -d, ph = e*.5 + uT*.85 + vR.z, crete = pow(sin(ph + (a.w-.5)*1.4)*.5+.5, 9.), traine = pow(sin(ph - .95 + (a.w-.5)*1.6)*.5+.5, 2.2);
          vec4 m1 = texture2D(uBruit, p*.21 + vec2(uT*.012, 0.) + n*.05), m2 = texture2D(uBruit, p*.57 - vec2(0., uT*.017)); float reseau = m1.b*.65 + m2.b*.55, grain = m2.w;
          float zone = smoothstep(1.5,5.,e) * (1.-smoothstep(13.,24.,e)), ecume = crete*zone*smoothstep(.25,.75, reseau*.5 + grain*.7) * 1.1;
          ecume += traine*zone*smoothstep(.62, 1.15, reseau)*.42; ecume += (1.-smoothstep(.015,.1+.07*grain, prof)) * smoothstep(.15,.6, grain*.6 + reseau*.45) * .95; ecume += (1.-smoothstep(.08,.34,prof)) * smoothstep(.62,1.1,reseau) * .55;
          ecume += uNage.z * (exp(-pow((nd-.5)*2.6,2.))*.5 + uNage.w*exp(-nd*1.4)*.7) * smoothstep(.3,.9, reseau*.6 + grain*.6); ecume = clamp(ecume, 0., 1.) * smoothstep(0.,.02,prof);
          vec3 col = eau*op*(1.-F) + ciel*F*smoothstep(0.,.08,prof); float al = 1.-(1.-op)*(1.-F*smoothstep(0.,.08,prof)); col = mix(col, uLum*vec3(.86,.9,.92), ecume*.92); al = mix(al, 1., ecume*.92);
          float f = 1.-exp(-pow(dist*uDens, 2.)); col = mix(col, uBrume*al, f); gl_FragColor = vec4(col, al);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(this.grid(), mat(false)); this.mesh.renderOrder = 4; this.mesh.frustumCulled = false; parent.add(this.mesh);
    // Au large, un carré de vraies vagues suit la caméra (le reste de la mer y est plat)
    const c = new THREE.PlaneGeometry(DEMI * 2, DEMI * 2, DEMI, DEMI); c.rotateX(-Math.PI / 2); this.carre = new THREE.Mesh(c, mat(true)); this.carre.renderOrder = 4; this.carre.frustumCulled = false; this.carre.visible = false; parent.add(this.carre);
  }
  private carre: THREE.Mesh; cache() { this.carre.visible = false; }
  /** Place le carré de houle (repère de l'île). */
  suis(x: number, z: number) { const v = horsZone(x, z) > -DEMI * 0.8, u = this.u.uCarre.value as THREE.Vector3; this.carre.visible = v; if (v) u.set(Math.round(x / 2) * 2, Math.round(z / 2) * 2, DEMI); else u.set(0, 0, 0); }

  /** Maillage fin autour de l'île (sauf au milieu des terres), puis de grands carrés jusqu'à l'horizon. */
  private grid() {
    const { x0, x1, z0, z1, pas } = ZONE, nx = Math.round((x1 - x0) / pas), nz = Math.round((z1 - z0) / pas), P: number[] = [], A: number[] = [], I: number[] = [], id = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
    const D = new Float32Array((nx + 1) * (nz + 1)); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) D[j * (nx + 1) + i] = rivage(x0 + i * pas, z0 + j * pas);
    const v = (i: number, j: number) => { const k = j * (nx + 1) + i; if (id[k] < 0) { const x = x0 + i * pas, z = z0 + j * pas; id[k] = P.length / 3; P.push(x, 0, z); A.push(D[k], sol(x, z, D[k]), retard(x, z)); } return id[k]; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; if (Math.min(D[k], D[k + 1], D[k + nx + 1], D[k + nx + 2]) > 5) continue; const a = v(i, j), b = v(i + 1, j), c = v(i + 1, j + 1), d = v(i, j + 1); I.push(a, d, c, a, c, b); }
    const far = 1650, X1 = x0 + nx * pas, Z1 = z0 + nz * pas, q = (a: number, b: number, c: number, d: number) => { const o = P.length / 3; for (const [x, z] of [[a, b], [a, d], [c, d], [c, b]]) { P.push(x, 0, z); A.push(-200, -9, 0); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    q(-far, -far, far, z0); q(-far, Z1, far, far); q(-far, z0, x0, Z1); q(X1, z0, far, Z1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aRive', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I); return g;
  }

  update(dt: number, sky: Sky, fog: THREE.FogExp2) {
    this.t += dt; const u = this.u, L = u.uLum.value as THREE.Color; u.uT.value = this.t; L.copy(sky.uniforms.horizon.value).multiplyScalar(0.45).add(new THREE.Color().copy(sky.uniforms.zenith.value).multiplyScalar(0.35)).add(new THREE.Color().copy(sky.sun.color).multiplyScalar(0.105 * sky.sun.intensity * Math.max(0.15, sky.sunDir.y)));
    (u.uBrume.value as THREE.Color).copy(fog.color); u.uDens.value = fog.density;
  }
}
