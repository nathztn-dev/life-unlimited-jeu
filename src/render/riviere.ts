// La rivière de la jungle et sa cascade : courant, reflets de la forêt, écume au pied de la chute, brume.
import * as THREE from 'three';
import type { Sky } from './sky';
import type { Relief, Trace } from '../world/ailleurs';
import { motifs } from './sea';

const V = THREE.Vector3;
export type Chute = { x: number; z: number; haut: number; larg: number; /** Avancée au pied. */ jet: number };
export class Riviere {
  mesh: THREE.Mesh; u: Record<string, THREE.IUniform>; private brume: THREE.Points; t = 0;
  constructor(parent: THREE.Object3D, sky: Sky, R: Relief, loin: (x: number, z: number) => number, T: Trace, private c: Chute, haute: THREE.BufferGeometry) {
    const s = sky.uniforms; this.u = { uT: { value: 0 }, uBruit: { value: motifs() }, sunDir: s.sunDir, zenith: s.zenith, horizon: s.horizon, sunCol: s.sunCol, night: s.night, uLum: { value: new THREE.Color() }, uBrume: { value: new THREE.Color() }, uDens: { value: 0.0042 }, uNage: { value: new THREE.Vector4() }, uCanoe: { value: new THREE.Vector4(0, -999, 0, 0) }, uChute: { value: new V(c.x, c.z + c.jet, c.larg) }, uPluie: { value: 0 } };
    const P: number[] = [], A: number[] = [], I: number[] = [], pose = (x: number, z: number, h: number) => { const r = T.pres(x, z, 30), a = r ? T.a(r.s) : null, k = r ? 0.35 + 0.65 * Math.max(0, 1 - (r.d / 9) ** 2) : 0.15, d = Math.hypot(x - c.x, z - c.z - 14); const f = Math.min(1, d / 16); P.push(x, 0, z); A.push(-h, a ? Math.sin(a.cap) * k * f : 0, a ? Math.cos(a.cap) * k * f : 0); return P.length / 3 - 1; };
    const grille = (x0: number, z0: number, x1: number, z1: number, p: number, h: (x: number, z: number) => number) => { const nx = Math.round((x1 - x0) / p), nz = Math.round((z1 - z0) / p), id = new Map<number, number>(), H = (i: number, j: number) => h(x0 + i * p, z0 + j * p), v = (i: number, j: number) => { const k = j * (nx + 1) + i; let n = id.get(k); if (n === undefined) id.set(k, (n = pose(x0 + i * p, z0 + j * p, H(i, j)))); return n; }; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (Math.min(H(i, j), H(i + 1, j), H(i, j + 1), H(i + 1, j + 1)) > 0.12) continue; const a = v(i, j), b = v(i + 1, j), e = v(i + 1, j + 1), d = v(i, j + 1); I.push(a, d, e, a, e, b); } };
    grille(R.x0, c.z - 1, R.x1, R.z1, R.pas, (x, z) => R.y(x, z)); grille(-110, R.z1, 50, R.z1 + 200, 5, loin);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aEau', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I); g.computeBoundingSphere();
    const vs = 'attribute vec3 aEau; varying vec3 vE; varying vec3 vW; varying vec2 vL; void main(){ vE = aEau; vL = position.xz; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: vs, fragmentShader: /* glsl */ `
      varying vec3 vE; varying vec3 vW; varying vec2 vL; uniform float uT, uDens, night, uPluie; uniform sampler2D uBruit; uniform vec3 sunDir, zenith, horizon, sunCol, uLum, uBrume, uChute; uniform vec4 uNage, uCanoe;
      void main(){
        vec3 toCam = cameraPosition - vW; float dist = length(toCam); vec3 V = toCam/dist; vec2 p = vL, f = vE.yz; float prof = max(0., vE.x), fin = 1./(1.+dist*.03);
        // Deux phases qui se relaient : le dessin suit le courant sans jamais s'étirer
        float a0 = fract(uT*.16), a1 = fract(uT*.16+.5), k = abs(a0-.5)*2.; vec4 A = mix(texture2D(uBruit, p*.11 - f*a0*1.1), texture2D(uBruit, p*.11 - f*a1*1.1 + .37), k), B = mix(texture2D(uBruit, p.yx*.31 - f.yx*a0*2.4), texture2D(uBruit, p.yx*.31 - f.yx*a1*2.4 + .61), k), C = texture2D(uBruit, p*.045 + uT*.006);
        float dc = length((p - uChute.xy)*vec2(.8,1.)), bouil = smoothstep(17., 1., dc);
        vec2 n = (A.xy-.5)*(.20+bouil*.8) + (B.xy-.5)*(.15+bouil*.5)*fin + (C.xy-.5)*.12; float rd = dc*1.25 - uT*3.2; n += normalize(p - uChute.xy + .001)*sin(rd)*.09*smoothstep(24., 6., dc);
        float nd = length(p - uNage.xy); n += (p-uNage.xy)/max(nd,.05)*sin(nd*7.-uT*6.)*exp(-nd*.75)*uNage.z*.3;
        vec2 qc = p - uCanoe.xy; vec2 av = vec2(sin(uCanoe.z), cos(uCanoe.z)); float lo = -dot(qc, av), la = abs(qc.x*av.y - qc.y*av.x), sil = smoothstep(.55,.0, abs(la - .25 - max(0.,lo)*.22)) * smoothstep(-2.,.5,lo) * exp(-max(0.,lo)*.16) * uCanoe.w; n += vec2(av.y,-av.x)*sign(qc.x*av.y - qc.y*av.x)*sil*.35;
        n += uPluie * (texture2D(uBruit, p*1.7 + floor(uT*9.)*.37).xy-.5)*.5*fin;
        vec3 N = normalize(vec3(-n.x, 1., -n.y)); float nv = max(dot(N,V),.02), F = .03 + .97*pow(1.-nv, 4.2); F = min(F, .62); vec3 R = reflect(-V, N); R.y = abs(R.y); float sd = max(dot(R, sunDir), 0.);
        // Ce qui se reflète : la forêt sur les côtés, le ciel au-dessus
        vec3 foret = uLum*vec3(.035,.062,.028)*(.6+.9*C.a), ciel = mix(horizon, zenith, pow(R.y,.5)) + sunCol*(pow(sd,60.)*.3 + pow(sd,420.)*7.)*step(0.,sunDir.y); vec3 refl = mix(foret, ciel, smoothstep(.26,.62, R.y + (C.a-.5)*.3 + (A.a-.5)*.16));
        vec3 eau = mix(vec3(.17,.155,.07), vec3(.026,.072,.05), 1.-exp(-prof*1.05)); eau = mix(eau, vec3(.05,.17,.13), bouil*.55*smoothstep(.4,2.,prof)); eau *= uLum; float op = mix(.10,.97, 1.-exp(-prof*1.35)); op *= smoothstep(0.,.05,prof);
        float res = A.b*.6 + B.b*.6, gr = B.a; float ec = (1.-smoothstep(.015,.10+.06*gr,prof))*smoothstep(.3,.75, gr*.6+res*.45)*.5; ec += bouil*bouil*smoothstep(.45,1.0, res*.75 + gr*.45 + bouil*.42)*1.05; ec += smoothstep(26.,8.,dc)*smoothstep(.86,1.2,res)*.5; ec += smoothstep(.95,1.3,res)*length(f)*.32*smoothstep(2.4,.8,prof); ec += uNage.z*exp(-pow((nd-.5)*2.6,2.))*.4*smoothstep(.3,.9,res*.6+gr*.6) + uNage.w*exp(-nd*1.2)*.8*smoothstep(.3,.8,res*.6+gr*.6); ec += sil*smoothstep(.55,1.,res*.7+gr*.4)*.7; ec = clamp(ec,0.,1.)*smoothstep(0.,.02,prof);
        float b = smoothstep(0.,.08,prof); vec3 col = eau*op*(1.-F) + refl*F*b; float al = 1.-(1.-op)*(1.-F*b); col = mix(col, uLum*vec3(.80,.84,.82), ec*.88); al = mix(al,1.,ec*.88);
        float fo = 1.-exp(-pow(dist*uDens,2.)); col = mix(col, uBrume*al, fo); gl_FragColor = vec4(col, al);
        #include <colorspace_fragment>
      }` });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.renderOrder = 4; this.mesh.name = 'riviere'; parent.add(this.mesh); const up = new THREE.Mesh(haute, mat); up.renderOrder = 4; parent.add(up);
    // La cascade : trois nappes qui tombent, de plus en plus écumeuses
    const chute = (larg: number, dx: number, dz: number, grain: number, op: number) => { const nu = 18, nv = 30, Q: number[] = [], W: number[] = [], J: number[] = [], h = c.haut; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, t = Math.sqrt(v), x = (u - 0.5) * larg * (1 + v * 0.14), y = h * (1 - v) + (v < 0.06 ? 0 : 0), z = -1.6 * (1 - Math.min(1, v * 14)) + c.jet * t * (0.75 + 0.25 * Math.sin(u * 9 + grain)) + dz; Q.push(c.x + dx + x, y, c.z + z); W.push(u * larg, v * h, v); if (i < nu && j < nv) { const q = j * (nu + 1) + i; J.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2); } } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); b.setAttribute('aEau', new THREE.Float32BufferAttribute(W, 3)); b.setIndex(J); b.computeVertexNormals();
      const m = new THREE.Mesh(b, new THREE.ShaderMaterial({ uniforms: { ...this.u, uG: { value: new V(grain, op, larg) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: /* glsl */ `
        varying vec3 vE; varying vec3 vW; uniform float uT, uDens; uniform sampler2D uBruit; uniform vec3 uLum, uBrume, uG;
        void main(){ float u = vE.x, y = vE.y, v = vE.z, s = uT*(.55+uG.x*.05); vec2 q = vec2(u*.17 + uG.x, sqrt(v+.02)*2.1 - s); float a = texture2D(uBruit, q*vec2(1.,.55)).a, b = texture2D(uBruit, q*vec2(2.7,1.1) + .3).a, c = texture2D(uBruit, vec2(u*.9+uG.x, sqrt(v+.02)*3.4 - s*1.7)).b; float d = a*.55 + b*.45;
          float bord = smoothstep(0.,.9,u)*smoothstep(0.,.9,uG.z-u); float al = smoothstep(.30,.62, d + .12 + v*.10) * mix(.62,1.,v) ; al = al*uG.y*(.35+.65*bord)*smoothstep(0.,.16, bord + d*.5 - .18); al *= smoothstep(0.,.02,v);
          vec3 col = mix(vec3(.30,.44,.42), vec3(.86,.91,.92), smoothstep(.35,.8, d*.7 + c*.35 + v*.28)); col *= uLum*(.82+.3*d); float f = 1.-exp(-pow(length(cameraPosition-vW)*uDens,2.)); col = mix(col, uBrume, f); gl_FragColor = vec4(col, clamp(al,0.,1.));
          #include <colorspace_fragment>
        }` })); m.renderOrder = 5; m.frustumCulled = false; parent.add(m); };
    chute(c.larg, 0, 0, 0, 0.96); chute(c.larg * 0.8, 0.2, 0.55, 2.3, 0.7); chute(c.larg * 0.5, -0.8, 0.95, 5.1, 0.5);
    // Brume au pied
    const n = 90, B = new Float32Array(n * 3), S = new Float32Array(n * 3); for (let i = 0; i < n; i++) { B.set([c.x + (Math.random() - 0.5) * c.larg * 1.5, 0, c.z + c.jet + (Math.random() - 0.3) * 3.4], i * 3); S.set([Math.random(), 0.5 + Math.random(), Math.random() - 0.5], i * 3); } const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(B, 3)); bg.setAttribute('aS', new THREE.BufferAttribute(S, 3)); bg.boundingSphere = new THREE.Sphere(new V(c.x, 4, c.z + 4), 20);
    this.brume = new THREE.Points(bg, new THREE.ShaderMaterial({ uniforms: { ...this.u, uTaille: { value: 600 } }, transparent: true, depthWrite: false, vertexShader: 'attribute vec3 aS; uniform float uT, uTaille; varying float vA; void main(){ float t = fract(uT*.13*aS.y + aS.x); vec3 p = position; p.y += .2 + t*(3.4+aS.y*2.6); p.z += t*3.6; p.x += aS.z*t*6. + sin(uT*.7+aS.x*6.)*.3; vA = sin(t*3.1416)*.17; vec4 m = viewMatrix * modelMatrix * vec4(p,1.); gl_Position = projectionMatrix * m; gl_PointSize = min(420., uTaille*(1.1+t*2.6)/max(1.,-m.z)); }', fragmentShader: 'varying float vA; uniform vec3 uLum; uniform sampler2D uBruit; void main(){ vec2 q = gl_PointCoord-.5; float d = 1.-smoothstep(.1,.5,length(q)); gl_FragColor = vec4(uLum*vec3(.78,.83,.82), d*vA*(.6+.7*texture2D(uBruit, gl_PointCoord*.4).a));\n#include <colorspace_fragment>\n}' })); this.brume.renderOrder = 6; parent.add(this.brume);
  }
  update(dt: number, sky: Sky, fog: THREE.FogExp2, h: number, pluie: number) {
    this.t += dt; const u = this.u; u.uT.value = this.t % 4000; u.uPluie.value = pluie; u.uDens.value = fog.density; (u.uBrume.value as THREE.Color).copy(fog.color); (u.uLum.value as THREE.Color).copy(sky.uniforms.horizon.value).multiplyScalar(0.45).add(new THREE.Color().copy(sky.uniforms.zenith.value).multiplyScalar(0.35)).add(new THREE.Color().copy(sky.sun.color).multiplyScalar(0.105 * sky.sun.intensity * Math.max(0.15, sky.sunDir.y))); (u.uLum.value as THREE.Color).multiplyScalar(1 + (sky.lune - 1) * 0.55 * sky.uniforms.night.value); (this.brume.material as THREE.ShaderMaterial).uniforms.uTaille.value = h;
  }
}
