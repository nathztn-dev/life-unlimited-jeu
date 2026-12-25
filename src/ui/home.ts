// Écran d'accueil : l'image prend vie (profondeur, feuillage, lampadaires, eau, feuilles qui tombent).
const VERT = 'attribute vec2 p; varying vec2 v; void main() { v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
const FRAG = `precision highp float; varying vec2 v; uniform sampler2D img, maps; uniform vec2 look, fit; uniform float t;
vec3 info(vec2 u) { return texture2D(maps, vec2(u.x, .5 + u.y * .5)).rgb; } // profondeur, lumières, sol
float leaf(vec2 u) { return texture2D(maps, vec2(u.x, u.y * .5)).r; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
vec3 lantern(vec2 u, vec2 c, float s, float k) { vec2 d = (u - c) * vec2(1.777, 1.) / s; float f = .86 + .14 * noise(vec2(t * 2.3, k)) - .1 * step(.93, noise(vec2(t * 5., k * 7.))); return vec3(1., .62, .25) * f * (.5 * exp(-dot(d, d) * 7.) + .16 * exp(-dot(d, d) * .9)); }
void main() {
  vec2 u = (v - .5) * fit + .5, w = u;
  for (int i = 0; i < 4; i++) w = u + look * (info(w).r - .32); // chaque plan glisse selon sa distance
  float wind = noise(vec2(t * .35, 3.)) * .7 + .3, l = leaf(w);
  w += l * wind * .0021 * vec2(sin(t * 1.3 + w.y * 21. + w.x * 9.), cos(t * 1.7 + w.x * 26.) * .7) + l * .0009 * vec2(sin(t * 3.1 + w.x * 90.), cos(t * 2.7 + w.y * 80.));
  vec3 m = info(w), c = texture2D(img, w).rgb;
  float sky = smoothstep(.1, .02, m.r) * smoothstep(.55, .75, w.y); vec2 cl = vec2(sin(t * .045) * .006, 0.); c = mix(c, texture2D(img, w + cl * sky).rgb, sky);
  c += c * m.g * (.55 * noise(vec2(t * 1.1, floor(w.x * 34.) + floor(w.y * 12.) * 7.)) - .12);
  c += lantern(w, vec2(.1382, .41), .13, 1.) + lantern(w, vec2(.3295, .505), .07, 2.) + lantern(w, vec2(.5825, .432), .07, 3.) + lantern(w, vec2(.6765, .427), .07, 4.) + lantern(w, vec2(.7548, .447), .1, 5.);
  vec2 s = w * vec2(1672., 941.); float glit = noise(s * .11 + vec2(0., t * .9)) * noise(s * .23 - vec2(t * 1.3, 0.)); c += c * m.b * smoothstep(.36, .75, glit) * .9;
  vec2 q = (w - vec2(.482, .325)) * vec2(1.777, 1.); float jet = smoothstep(.105, .05, abs(q.x)) * smoothstep(.1, .04, abs(q.y)); c += c * m.b * jet * (noise(vec2(s.x * .35, s.y * .09 + t * 9.)) - .42) * 1.5;
  vec2 d = (w - vec2(.6507, .737)) * vec2(1.777, 1.); float sun = .5 + .5 * sin(t * .4); c += vec3(1., .55, .2) * exp(-dot(d, d) * 9.) * (.05 + .05 * sun) + vec3(1., .75, .4) * exp(-dot(d, d) * 190.) * .1 * sun;
  gl_FragColor = vec4(c, 1.);
}`;
type Leaf = { x: number; y: number; z: number; s: number; a: number; spin: number; sway: number };

export class Home {
  private el = document.getElementById('home')!; private scene = this.el.querySelector('.scene') as HTMLElement; private img = this.scene.querySelector('img')!; private raf = 0; private on = true; private x = 0; private y = 0; private tx = 0; private ty = 0; private still = matchMedia('(prefers-reduced-motion: reduce)').matches; private leaves: Leaf[] = []; private stops: (() => void)[] = [];
  constructor() { const go = () => { try { this.start(); } catch (e) { console.warn('Accueil sans animation', e); } }; if (this.img.complete && this.img.naturalWidth) go(); else this.img.addEventListener('load', go, { once: true }); }
  $(q: string) { return this.el.querySelector(q) as HTMLElement; }

  private start() {
    if (this.still) return; const maps = new Image(); maps.src = this.img.src.replace(/accueil\.webp/, 'cartes.webp');
    maps.onload = () => {
      if (!this.on) return; const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) return;
      const sh = (k: number, s: string) => { const o = gl.createShader(k)!; gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o) ?? ''); return o; }, pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      for (const [i, m] of [this.img, maps].entries()) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, m); for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, q); }
      const U = (n: string) => gl.getUniformLocation(pr, n); gl.uniform1i(U('img'), 0); gl.uniform1i(U('maps'), 1); const uT = U('t'), uLook = U('look'), uFit = U('fit');
      const air = document.createElement('canvas'), pen = air.getContext('2d')!; cv.className = 'live'; this.scene.append(cv, air);
      const size = () => { const r = Math.min(devicePixelRatio, 1.5), w = innerWidth, h = innerHeight; cv.width = w * r; cv.height = h * r; air.width = w; air.height = h; gl.viewport(0, 0, cv.width, cv.height); const a = w / h, b = 1672 / 941, z = 0.955; gl.uniform2f(uFit, z * Math.min(1, a / b), z * Math.min(1, b / a)); };
      const move = (e: PointerEvent) => { this.tx = (e.clientX / innerWidth - 0.5) * 2; this.ty = (e.clientY / innerHeight - 0.5) * 2; }; size(); addEventListener('resize', size); addEventListener('pointermove', move); this.stops.push(() => { removeEventListener('resize', size); removeEventListener('pointermove', move); gl.getExtension('WEBGL_lose_context')?.loseContext(); cv.remove(); air.remove(); });
      for (let i = 0; i < 15; i++) this.leaves.push(this.leaf(Math.random())); let last = 0; const t0 = performance.now();
      const draw = (now: number) => {
        this.raf = requestAnimationFrame(draw); const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = (now - t0) / 1000, k = 1 - Math.exp(-dt * 2.2); this.x += (this.tx - this.x) * k; this.y += (this.ty - this.y) * k;
        gl.uniform1f(uT, t); gl.uniform2f(uLook, this.x * 0.011 + Math.sin(t * 0.13) * 0.006, -this.y * 0.007 + Math.cos(t * 0.17) * 0.003); gl.drawArrays(gl.TRIANGLES, 0, 3); if (!cv.classList.contains('on')) cv.classList.add('on'); this.fall(pen, air, dt, t);
      }; this.raf = requestAnimationFrame(draw);
    };
  }
  private leaf(p = 0): Leaf { return { x: Math.random() * 0.75 - 0.08, y: -0.05 + p * 1.05, z: 0.4 + Math.random() * Math.random() * 1.5, s: Math.random(), a: Math.random() * 6.3, spin: (Math.random() - 0.5) * 2.4, sway: Math.random() * 6.3 }; }
  private fall(c: CanvasRenderingContext2D, air: HTMLCanvasElement, dt: number, t: number) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, air.width, air.height);
    for (const [i, l] of this.leaves.entries()) {
      l.y += dt * 0.035 * (0.6 + l.z * 0.5); l.x += dt * (0.012 + Math.sin(t * 0.9 + l.sway) * 0.018) * (0.5 + l.z * 0.5); l.a += dt * l.spin; if (l.y > 1.06 || l.x > 1.05) this.leaves[i] = this.leaf();
      const r = 5.5 * l.z * (air.height / 900), flip = Math.sin(t * 1.6 + l.sway * 3); c.setTransform(1, 0, 0, 1, l.x * air.width - this.x * 14 * l.z, l.y * air.height - this.y * 9 * l.z); c.rotate(l.a); c.scale(1, 0.25 + 0.75 * Math.abs(flip)); c.globalAlpha = (l.z > 1.3 ? 0.55 : 0.85) * Math.min(1, (l.y + 0.05) * 8); c.filter = l.z > 1.3 ? 'blur(1.6px)' : 'none';
      c.fillStyle = flip > 0 ? ['#c98a35', '#8d7a2f', '#b5622a'][Math.floor(l.s * 3)] : ['#7d4f1c', '#54501f', '#6f3715'][Math.floor(l.s * 3)]; c.beginPath(); c.moveTo(-r * 1.5, 0); c.quadraticCurveTo(-r * 0.2, -r, r * 1.3, 0); c.quadraticCurveTo(-r * 0.2, r, -r * 1.5, 0); c.fill();
    }
    c.filter = 'none';
  }
  /** Fondu vers le jeu, puis tout est libéré. */
  leave() { if (!this.on) return; this.on = false; this.el.classList.add('gone'); setTimeout(() => { cancelAnimationFrame(this.raf); this.stops.forEach((f) => f()); this.el.remove(); }, this.still ? 0 : 1700); }
}
