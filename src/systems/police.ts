// La police : quand un commerçant te voit partir sans payer, il l'appelle. Une voiture arrive, un agent descend et te court après.
// Personne n'est armé ni blessé : au pire, tu paies une amende et tu rends ce que tu as pris.
import * as THREE from 'three';
import { G, groups, RAPIER } from '../core/physics';
import { Character, wrap } from '../entities/character';
import type { Npc } from '../entities/npc';
import { Auto, type Trafic } from '../entities/trafic';
import type { Game } from '../game';
import { eur } from '../data/articles';
import { distances, NOEUDS, type P2, RUES, surRue, voisins } from '../data/routes';

const V = THREE.Vector3, pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)], clamp = THREE.MathUtils.clamp, BLEU = '#2f6bff', ROUGE = '#ff3b30';
const plat = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);

/** Rien entre ces deux points, à cette hauteur ? */
const ray = (g: Game, p: THREE.Vector3, q: THREE.Vector3, h: number) => { const a = p.clone().setY(p.y + h), d = q.clone().setY(q.y + h).sub(a), l = d.length(); if (l < 0.3) return true; const t = g.physics.ray(a, d.normalize(), l); return t === null || t > l - 0.35; };

/** La voiture de police : roule vite, va vers toi par les rues, et son gyrophare tourne. */
class Patrouille extends Auto {
  private D: number[] = NOEUDS.map(() => 0); private bleus: THREE.MeshStandardMaterial[]; private halos: THREE.Sprite[]; private tc = 0; private jeu: Game; alarme = true; /** Repart : va au hasard. */ libre = false;
  constructor(g: Game, m: ConstructorParameters<typeof Auto>[1], T: Trafic) {
    super(g, m, T, [2, 1], 0.5); this.jeu = g; this.k = 1.65; this.urgence = true; const y = this.h + 0.03, barre = new THREE.Group(), A = g.assets; barre.position.set(0, y, -0.12); const socle = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.05, 0.24), A.plain('#1b1e22', 0.4, 0.3)); barre.add(socle);
    this.bleus = [-1, 1].map((s) => { const n = new THREE.MeshStandardMaterial({ color: '#1238a8', emissive: '#2b62ff', emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.92 }), b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.2), n); b.position.set(s * 0.27, 0.07, 0); barre.add(b); return n; });
    this.coque.add(barre); this.halos = [-1, 1].map((s) => g.cars.halo(this.coque, s * 0.27, y + 0.09, -0.12, '#3d74ff', 1.5)); this.montre(false);
  }
  private rueBut: [number, number] = [0, 1]; private but2: P2 = [0, 0];
  vise(p: P2) { const [r, q] = surRue(p); this.D = distances(p); this.rueBut = RUES[r]; this.but2 = q; }
  protected choix(de: number, a: number): number { const L = voisins(a).filter((n) => n !== de); if (!L.length) return de; if (!this.D || this.libre) return pick(L); const R = this.rueBut, l = (n: number) => R.includes(a) && R.includes(n) ? Math.hypot(this.but2[0] - NOEUDS[a][0], this.but2[1] - NOEUDS[a][1]) : Math.hypot(NOEUDS[n][0] - NOEUDS[a][0], NOEUDS[n][1] - NOEUDS[a][1]) + this.D[n]; return L.reduce((x, n) => (l(n) < l(x) ? n : x)); }
  allure(k: number) { this.k = k; this.urgence = k > 1; }
  clignote(dt: number) { this.tc += dt; const on = this.alarme; this.bleus.forEach((m, i) => { const v = on && (Math.floor(this.tc * 7) % 4 < 2 ? 0 : 1) === i && Math.floor(this.tc * 14) % 2 === 0; m.emissiveIntensity = v ? 9 : 0.05; this.halos[i].visible = v; }); void this.jeu; }
}

/** L'agent à pied : suit tes traces, ouvre les portes, court presque aussi vite que toi. */
class Agent {
  char: Character; pos = new V(0, -80, 0); facing = 0; hidden = true; p = { name: 'Agent' }; mem = { talks: 1 }; v = 0; private body: RAPIER.RigidBody; private col: RAPIER.Collider; private ctrl: RAPIER.KinematicCharacterController; private vy = 0; private traces: THREE.Vector3[] = []; private route: THREE.Vector3[] = []; private calc = 0; private coince = 0; private souffle = 0; private porte = 0; vuT = 0; geste = 0;
  constructor(private g: Game) {
    const W = g.physics.world; this.char = new Character(g.assets, { avatar: 'Male_Adult_08', top: '#1d2b4f', bottom: '#161c2b', height: 1.02 }); this.char.root.visible = false; this.char.root.userData.libre = true; g.view.scene.add(this.char.root); this.char.mats.forEach((m) => g.light.bindInside(m, true)); this.uniforme();
    this.body = W.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -80, 0)); this.col = W.createCollider(RAPIER.ColliderDesc.capsule(0.6, 0.23).setCollisionGroups(groups(G.NPC, 0xffff)), this.body); this.ctrl = W.createCharacterController(0.02); this.ctrl.enableAutostep(0.45, 0.08, true); this.ctrl.enableSnapToGround(0.35); this.ctrl.setMaxSlopeClimbAngle(0.9); this.ctrl.setApplyImpulsesToDynamicBodies(true); this.ctrl.setCharacterMass(60);
  }
  /** Casquette et mot « POLICE » dans le dos et sur la poitrine. */
  private uniforme() {
    const A = this.g.assets, noir = A.plain('#18213a', 0.85, 0, true), tete = this.char.bones['Bip01_Head'], c = new THREE.Group();
    // Casquette souple : calotte ronde devant, un peu plus basse derrière, et visière courbée
    const L = [[0.1, 0], [0.104, 0.022], [0.1, 0.048], [0.086, 0.074], [0.058, 0.092], [0.024, 0.099], [0, 0.1]].map(([r, y]) => new THREE.Vector2(r, y)), calotte = new THREE.LatheGeometry(L, 28); calotte.scale(0.86, 1, 1.12); calotte.rotateX(-0.07);
    const visiere = new THREE.RingGeometry(0.086, 0.158, 26, 3, Math.PI * 1.16, Math.PI * 0.68); visiere.rotateX(-Math.PI / 2); visiere.scale(0.9, 1, 1); { const q = visiere.attributes.position; for (let k = 0; k < q.count; k++) q.setY(k, 0.012 - q.getX(k) * q.getX(k) * 3.4 - Math.max(0, Math.abs(q.getZ(k)) - 0.09) * 0.32); visiere.computeVertexNormals(); } const vis = noir.clone(); vis.side = THREE.DoubleSide;
    c.add(new THREE.Mesh(calotte, noir), new THREE.Mesh(visiere, vis)); const x = document.createElement('canvas'); x.width = 256; x.height = 64; const k = x.getContext('2d')!; k.fillStyle = '#fff'; k.font = '800 50px system-ui, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('POLICE', 128, 35); const t = new THREE.CanvasTexture(x); t.colorSpace = THREE.SRGBColorSpace; const mot = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4 });
    const pose = (os: THREE.Object3D, o: THREE.Object3D, d: THREE.Vector3) => { this.char.root.updateMatrixWorld(true); const m = new THREE.Matrix4().makeTranslation(new V().setFromMatrixPosition(os.matrixWorld).add(d)); o.applyMatrix4(os.matrixWorld.clone().invert().multiply(m)); os.add(o); }; this.char.root.position.set(0, 0, 0); this.char.update(0.05); pose(tete, c, new V(0, 0.143, 0.012));
    const arc = (l: number, r: number, s: number) => { const g2 = new THREE.CylinderGeometry(r, r, l * 0.25, 10, 1, true, -l / r / 2, l / r); g2.translate(0, 0, -r); if (s < 0) g2.rotateY(Math.PI); return new THREE.Mesh(g2, mot); }; const buste = this.char.bones['Bip01_Spine2'] ?? this.char.bones['Bip01_Spine1'] ?? this.char.bones['Bip01_Spine']; if (buste) { pose(buste, arc(0.24, 0.3, -1), new V(0, 0.02, -0.155)); pose(buste, arc(0.13, 0.2, 1), new V(0.075, 0.05, 0.125)); }
    this.char.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  }
  sort(p: THREE.Vector3, face: number) { this.pos.copy(p); this.facing = face; this.hidden = false; this.char.root.visible = true; this.route = []; this.calc = 0; this.vy = 0; this.vuT = 0; this.coince = 0; this.recale(); this.body.setTranslation(this.at(), true); }
  range() { this.hidden = true; this.char.root.visible = false; this.char.reach.r = null; this.pos.set(0, -80, 0); this.body.setTranslation({ x: 0, y: -80, z: 0 }, true); this.body.setNextKinematicTranslation({ x: 0, y: -80, z: 0 }); }
  private at() { return { x: this.pos.x, y: this.pos.y + 0.84, z: this.pos.z }; }
  private recale() { this.col.setTranslation(this.at()); }
  say(t: string) { this.g.hud.bubble(this, t); const d = this.pos.distanceTo(this.g.player.pos); if (d < 26) this.g.sound.voice(118, Math.min(9, Math.ceil(t.length / 6))); }
  /** Rien entre l'agent et ce point ? */
  libre(p: THREE.Vector3, h = 0.9) { return ray(this.g, this.pos, p, h); }
  voit(p: THREE.Vector3, max = 38) { return !this.g.cachettes.invisible && plat(this.pos, p) < max && (this.libre(p, 1.5) || this.libre(p, 1.05)); }
  /** Tes traces, notées dès l'appel : l'agent peut les remonter. */
  note() { const T = this.traces, P = this.g.player.pos, der = T[T.length - 1]; if (!der || plat(der, P) > 0.6) { T.push(P.clone()); if (T.length > 260) T.shift(); } }
  oublie() { this.traces = []; this.route = []; }
  private passe(a: THREE.Vector3, b: THREE.Vector3) { return Math.abs(a.y - b.y) < 1.2 && ray(this.g, a, b, 0.45) && ray(this.g, a, b, 1.1); }
  /** Où mettre le pied : tout droit si c'est dégagé, sinon sur tes traces, sinon par les trottoirs. */
  private cap(but: THREE.Vector3, dt: number, suis: boolean) {
    if (this.passe(this.pos, but)) { this.route = []; return but; } const T = this.traces; this.calc -= dt;
    if (this.route.length && this.calc > 0) { while (this.route.length > 1 && (plat(this.pos, this.route[0]) < 0.7 || this.passe(this.pos, this.route[1]))) this.route.shift(); return this.route[0]; } this.calc = 1.3;
    if (suis) for (let i = T.length - 1; i >= 0; i -= i > 40 ? 3 : 1) if (this.passe(this.pos, T[i])) { this.route = T.slice(i); return T[i]; }
    // Une trace d'où l'on rejoint un trottoir, puis le chemin jusque-là
    const N = this.g.npcs.paths, pres = (p: THREE.Vector3) => N.nodes.filter((n) => plat(n.p, p) < 34).sort((x, y) => plat(x.p, p) - plat(y.p, p)).slice(0, 7).find((n) => ray(this.g, p, n.p.clone().setY(p.y), 0.45))?.p; const de = pres(this.pos); let fin: THREE.Vector3 | undefined, i = T.length - 1; if (suis) for (; i >= 0 && !(fin = pres(T[i])); i -= 4); else fin = pres(but);
    if (!de || !fin) { this.route = [but]; return but; } const y = this.pos.y; this.route = [...N.route(de, fin).map((p) => p.setY(y)), ...(suis ? T.slice(Math.max(0, i)) : [but])]; return this.route[0];
  }
  /** Une image : but = où aller, vite = allure voulue. Renvoie la distance qui reste. */
  update(dt: number, but: THREE.Vector3 | null, vite: number, suis: boolean) {
    const g = this.g, P = g.player.pos, C = this.char; let v = 0; this.geste -= dt; this.porte -= dt;
    if (but) {
      // Droit vers le but s'il est dégagé, sinon sur tes traces
      const c = this.cap(but, dt, suis);
      const d = plat(this.pos, but); let h = Math.atan2(c.x - this.pos.x, c.z - this.pos.z); v = vite * clamp(d / 0.8, 0.25, 1);
      // Contourne ce qui gêne : on essaie des directions de plus en plus écartées
      const o = this.pos.clone().setY(this.pos.y + 0.55), long = Math.min(1.9, plat(this.pos, c)); for (const e of [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2.1, -2.1]) { const a = h + e * (this.coince > 0.5 && Math.floor(this.coince) % 2 ? -1 : 1), t = g.physics.ray(o, new V(Math.sin(a), 0, Math.cos(a)), long, G.STATIC); if (t === null || t > long - 0.1) { h = a; break; } }
      this.facing += wrap(h - this.facing) * (1 - Math.exp(-dt * 9)); this.vy = Math.max(-12, this.vy - 11 * dt); this.recale(); const w = { x: Math.sin(this.facing) * v * dt, y: this.vy * dt, z: Math.cos(this.facing) * v * dt };
      this.ctrl.computeColliderMovement(this.col, w, undefined, groups(0xffff, G.STATIC | G.DOOR), (k) => k.parent()?.handle !== this.body.handle); const m = this.ctrl.computedMovement(); this.pos.x += m.x; this.pos.y += m.y; this.pos.z += m.z; if (this.ctrl.computedGrounded()) this.vy = -0.5; const fait = Math.hypot(m.x, m.z) / Math.max(1e-4, dt); this.coince = fait < v * 0.35 && d > 1 ? this.coince + dt : Math.max(0, this.coince - dt * 2); v = Math.min(v, fait + 0.4);
      if (this.coince > 0.25 && this.porte <= 0) { const D = g.things.doors.find((q) => !q.open && !q.locked && q.handle.distanceTo(this.pos.clone().setY(this.pos.y + 1)) < 1.5); if (D) { D.toggle(this.pos); this.porte = 1.2; } } if (this.coince > 2.4 && Math.abs(this.vy) < 1) this.vy = 4.2; if (this.coince > 7) { this.coince = 0; const T = this.traces.find((q) => plat(q, P) > 7 && !g.trafic.vu(q)); if (T) this.pos.copy(T); }
      if (this.pos.y < -6) this.pos.copy(this.traces[0] ?? P);
    } else this.facing += wrap(Math.atan2(P.x - this.pos.x, P.z - this.pos.z) - this.facing) * (1 - Math.exp(-dt * 7));
    this.v = v; const r = C.root; r.position.copy(this.pos); r.rotation.set(0, this.facing, 0, 'XYZ'); this.body.setNextKinematicTranslation(this.at()); if (g.view.camera.position.distanceTo(this.pos) > 95) { r.visible = false; return; } r.visible = true;
    if (v > 0.25) { C.play(v > 2.5 ? 'run_neutral_01' : 'walk_neutral_01', 0.2); C.speed(v / C.natural / C.look.height); if ((this.souffle -= dt * v) < 0) { this.souffle = v > 2.5 ? 1.3 : 0.75; const e = plat(this.pos, P); if (e < 16 && v > 2.5) g.sound.step('street', e < 7); } } else C.play(this.geste > 0 ? 'gestic_talk_angry_02' : 'idle_breathe_01', 0.25); C.lookAt = plat(this.pos, P) < 9 ? g.player.char.headPos() : null; C.update(dt);
  }
}

type Phase = 'rien' | 'appel' | 'route' | 'pied' | 'perdu' | 'fin';
export class Police {
  phase: Phase = 'rien'; /** La recherche porte aussi sur une voiture volée. */ voiture = false; private auto!: Patrouille; private agent!: Agent; private t = 0; private cible = 0; private plaignant: Npc | null = null; private somme = 0; private magasins = new Set<string>(); private vuT = 0; private cri = 0; private tr = 0; private bloque = 0; private elan = 0; private sommation = false; prend = false; private dernier = new V(); private ici = new V(0, 0, 9999); private stop: P2 = [0, 25.8];
  constructor(private g: Game) {}
  get actif() { return this.phase === 'appel' || this.phase === 'route' || this.phase === 'pied' || this.phase === 'perdu'; }
  init() {
    const g = this.g, T = g.trafic, s = g.cars.list.find((c) => c.s.id === 'berline')!.s, m = T.modele(s, '#f2f4f5', 'Male_Adult_16'); m.nom = 'Police'; const peint = m.pres.find(([k]) => k.name === 'paint'); if (peint) peint[0] = this.livree(s.size[2] * s.scale); this.auto = new Patrouille(g, m, T); this.agent = new Agent(g); this.agent.range();
  }
  get objets() { return [this.auto.coque, this.agent.char.root]; }
  /** Peinture blanche, bande bleue et rouge et « POLICE » sur les flancs. */
  private livree(l: number) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#f2f4f5'; x.fillRect(0, 0, 1024, 256); x.fillStyle = '#1f3f9c'; x.beginPath(); x.moveTo(0, 96); x.lineTo(1024, 70); x.lineTo(1024, 168); x.lineTo(0, 184); x.fill(); x.fillStyle = '#d8322a'; x.beginPath(); x.moveTo(0, 190); x.lineTo(1024, 174); x.lineTo(1024, 186); x.lineTo(0, 204); x.fill(); x.fillStyle = '#fff'; x.font = '800 74px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.save(); x.translate(500, 130); x.rotate(-0.02); x.fillText('POLICE', 0, 0); x.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.32, metalness: 0.1 });
    m.onBeforeCompile = (s) => { s.uniforms.uLiv = { value: t }; s.vertexShader = 'varying vec3 vP; varying vec3 vNo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vNo = normal;'); s.fragmentShader = 'uniform sampler2D uLiv; varying vec3 vP; varying vec3 vNo;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ float k = smoothstep(.45,.6, abs(vNo.x)), y = (vP.y - .3) / .72; if (y > 0. && y < 1.) { float u = vP.z / ${l.toFixed(2)}; vec4 q = texture2D(uLiv, vec2(.5 - u * sign(vP.x), y)); diffuseColor.rgb = mix(diffuseColor.rgb, q.rgb, k); } }`); }; m.customProgramCacheKey = () => 'livree'; return m;
  }

  /** Quelqu'un t'a vu voler : il appelle. */
  alerte(n: Npc, somme: number, magasin: string) {
    const g = this.g; this.somme += somme; this.magasins.add(magasin); if (this.actif) { this.vuT = 0; return; } this.phase = 'appel'; this.t = 0; this.ici.set(0, 0, 9999); this.agent.oublie(); this.plaignant = n; this.sommation = false; for (const o of this.objets) void g.view.gl.compileAsync(o, g.view.camera, g.view.scene).catch(() => null); g.hud.toast(`${n.p.name} t’a vu partir sans payer ${eur(somme)}. Reviens régler, ou file !`);
  }
  /** Le conducteur que tu as mis dehors appelle. */
  volVoiture(n: { p: { name: string }; say(t: string): void }) {
    const g = this.g; this.voiture = true; if (this.actif) { this.vuT = 0; return; } this.phase = 'appel'; this.t = 0; this.ici.set(0, 0, 9999); this.agent.oublie(); this.plaignant = n as Npc; this.sommation = false; for (const o of this.objets) void g.view.gl.compileAsync(o, g.view.camera, g.view.scene).catch(() => null); g.hud.toast('Vol de voiture ! La police va être prévenue.');
  }
  /** Tout s'arrête (on a payé, dormi, ou quitté la ville). */
  annule(mot = '') { if (this.phase === 'rien') return; if (mot) this.g.hud.toast(mot); this.phase = 'rien'; this.somme = 0; this.magasins.clear(); this.voiture = false; this.auto.montre(false); this.agent.range(); this.g.trafic.sirene = null; this.g.sound.sirene(0, 0); this.g.carte.signaux = []; this.g.carte.alerte = ''; }
  private repart(mot: string) { this.g.hud.toast(mot); this.phase = 'fin'; this.t = 0; this.somme = 0; this.magasins.clear(); this.voiture = false; this.auto.alarme = false; this.auto.libre = true; this.auto.arret = false; this.auto.allure(1); this.g.trafic.sirene = this.auto; this.g.carte.alerte = ''; }
  /** Fait partir la voiture d'une rue assez proche, hors de ta vue. */
  private envoie() {
    const g = this.g, P = g.player.pos, D = distances([P.x, P.z]); let best: { r: [number, number]; t: number } | null = null, note = Infinity; for (const [i, j] of RUES) for (const r of [[i, j], [j, i]] as [number, number][]) { if (D[r[1]] > D[r[0]] + 1) continue; for (const t of [0.15, 0.4, 0.65]) { const A = NOEUDS[r[0]], B = NOEUDS[r[1]], q = new V(A[0] + (B[0] - A[0]) * t, 0, A[1] + (B[1] - A[1]) * t), d = Math.hypot(B[0] - q.x, B[1] - q.z) + D[r[1]], vol = plat(q, P); if (vol < 34 || g.trafic.masses.some((m) => m.pos.distanceTo(q) < 9)) continue; const n = Math.abs(d - 85) + (g.trafic.vu(q) ? 200 : 0); if (n < note) { note = n; best = { r, t }; } } }
    const b = best ?? { r: [2, 1] as [number, number], t: 0.2 }; this.auto.libre = false; this.auto.alarme = true; this.auto.arret = false; this.auto.allure(1.65); this.auto.vise([P.x, P.z]); this.auto.place(b.r, b.t); this.auto.montre(true); g.trafic.sirene = this.auto; this.phase = 'route'; this.t = 0; this.vuT = 0;
  }
  /** Le bord de route d'où l'on rejoint ce point le plus vite à pied. */
  private abord(P: THREE.Vector3): P2 {
    const N = this.g.npcs.paths, F = N.near(P), D = N.nodes.map(() => Infinity); D[F] = plat(N.nodes[F].p, P); const file = new Set([F]); while (file.size) { let c = -1; for (const k of file) if (c < 0 || D[k] < D[c]) c = k; file.delete(c); for (const l of N.nodes[c].links) { const d = D[c] + N.nodes[c].p.distanceTo(N.nodes[l].p); if (d < D[l]) { D[l] = d; file.add(l); } } }
    let best: P2 = surRue([P.x, P.z])[1], note = Infinity; N.nodes.forEach((n, i) => { if (!n.walk || D[i] === Infinity) return; const [, q, e] = surRue([n.p.x, n.p.z]); if (e < 8 && D[i] + e < note) { note = D[i] + e; best = q; } }); return best;
  }
  private descend() { const a = this.auto, s = a.local(this.g.player.pos)[0] >= 0 ? 1 : -1, q = new V((a.w / 2 + 0.5) * s, 0, 0.4).applyAxisAngle(new V(0, 1, 0), a.yaw).add(a.pos), y = this.g.physics.groundY(q.x, q.z, 1.2) ?? a.pos.y; this.agent.sort(q.setY(y + 0.02), a.yaw + (s * Math.PI) / 2); this.g.sound.door(false); this.phase = 'pied'; this.t = 0; this.cri = 0; this.vuT = 0; this.dernier.copy(this.g.player.pos); }

  update(dt: number) {
    if (this.phase === 'rien' || !this.auto) return; const g = this.g, p = g.player, P = p.pos, a = this.auto, A = this.agent; this.t += dt; this.tr -= dt; this.cri -= dt; if (this.actif) A.note();
    // On a tout payé : l'affaire est close
    if (this.actif && !this.voiture && ![...this.magasins].some((s) => (g.shops.data.ardoise[s] ?? 0) > 0)) { if (this.phase === 'appel') this.annule(`${this.plaignant?.p.name ?? 'Le commerçant'} raccroche : tu as payé, c’est réglé.`); else this.repart('Tu as payé : la police laisse tomber.'); return; }
    if (this.phase === 'appel') { const n = this.plaignant; if (this.t > 2.5 && !this.sommation && n) { this.sommation = true; n.say(pick(['Allô, la police ? On vient de me voler !', 'Allô ? Oui, un vol, sur la place. Venez vite !'])); } if (this.t > 7) { this.envoie(); g.hud.toast('La police arrive. Paie, cache-toi ou cours !'); } return; }
    const nuit = g.clock.hour < 7 || g.clock.hour > 18.8, cam = g.view.camera; a.update(dt, nuit); a.clignote(dt); const da = plat(a.pos, P), dg = A.hidden ? 999 : plat(A.pos, P), dj = Math.min(da, dg);
    { const r = new V(a.pos.x - cam.position.x, 0, a.pos.z - cam.position.z), l = r.length(); g.sound.sirene(a.alarme && this.phase !== 'pied' ? clamp(1.15 - l / 110, 0.08, 1) * (g.room ? 0.45 : 1) : 0, clamp(r.normalize().dot(new V(1, 0, 0).applyQuaternion(cam.quaternion)), -1, 1) * 0.8); }
    const bat = Math.floor(performance.now() / 260) % 2 === 0; g.carte.signaux = this.phase === 'fin' ? [] : [{ x: a.pos.x, z: a.pos.z, teinte: bat ? BLEU : ROUGE }, ...(A.hidden ? [] : [{ x: A.pos.x, z: A.pos.z, teinte: BLEU }])]; if (this.phase !== 'fin') g.carte.alerte = this.phase === 'perdu' ? (bat ? '#8fa3b8' : '') : bat ? BLEU : ROUGE;
    if (this.phase === 'fin') { if (!A.hidden) { const but = a.pos.clone(); if (plat(A.pos, but) < 2.3 || this.t > 14) A.range(); else { a.arret = true; A.update(dt, but, 1.6, false); } } else { a.arret = false; if (this.t > 8 && (!g.trafic.vu(a.pos) || this.t > 60) && da > 30) this.annule(); } return; }
    // Est-ce qu'ils te voient ?
    const oeil = a.pos.clone().setY(a.pos.y + 1.3), vers = P.clone().setY(P.y + 1.2).sub(oeil), l = vers.length(), t = l < 55 ? g.physics.ray(oeil.addScaledVector(vers.normalize(), 2.6), vers, Math.max(0.1, l - 2.6), G.STATIC | G.DOOR) : 0, vu = !g.cachettes.invisible && ((l < 55 && (t === null || t > l - 3.2)) || !!p.ride || (!A.hidden && A.voit(P))); if (vu) { this.vuT = 0; this.dernier.copy(P); } else this.vuT += dt;
    if (this.phase !== 'perdu' && (dj > 6 || g.cachettes.invisible) && this.vuT > (A.hidden ? 12 : plat(A.pos, this.dernier) < 3 ? 6 : 13)) { this.phase = 'perdu'; this.t = 0; g.hud.toast('Ils t’ont perdu de vue. Reste caché !'); if (!A.hidden) A.say(pick(['Il est passé où ?!', 'Je l’ai perdu…'])); }
    if (this.phase === 'perdu') { if (vu && dj < 45) { this.phase = A.hidden ? 'route' : 'pied'; if (!A.hidden) A.say(pick(['Là-bas !', 'Je te vois !'])); } else if (this.t > 20) { if (!A.hidden) A.say('Tant pis, on le retrouvera.'); this.repart('Tu les as semés. Mais le magasin, lui, n’a pas oublié.'); return; } }
    // La voiture : va vers toi, s'arrête près de toi
    if (this.tr < 0) { this.tr = 0.8; if (p.ride || plat(P, this.ici) > 5) { this.ici.copy(P); this.stop = p.ride ? [P.x, P.z] : this.abord(P); } a.vise(this.stop); } const proche = plat(a.pos, new V(this.stop[0], 0, this.stop[1])), arr = !p.ride && ((da < 12 && ray(g, a.pos.clone().setY(P.y), P, 1.6)) || proche < 6 || (!A.hidden && da < 60)); a.arret = p.ride ? da < 7.5 && Math.abs(g.cars.mine?.v ?? 0) < 1 : arr;
    // Coincée dans la circulation : l'agent finit à pied, ou une autre voiture prend le relais
    if (A.hidden) { this.bloque = a.v < 0.4 && !a.arret ? this.bloque + dt : 0; if (this.bloque > 4) { this.bloque = 0; if (da < 45) { this.descend(); return; } if (!g.trafic.vu(a.pos)) { const v = this.phase; this.envoie(); this.phase = v; return; } }
      if (a.v < 0.6 && a.arret && (!p.ride || Math.abs(g.cars.mine?.v ?? 0) < 1)) this.descend(); return; }
    if (p.ride && Math.abs(g.cars.mine?.v ?? 0) > 3 && dg > 5) { if (plat(A.pos, a.pos) < 2.4) { A.range(); this.phase = 'route'; a.arret = false; } else A.update(dt, a.pos, 4.4, false); return; }
    // L'agent court : un peu moins vite que toi, avec des accélérations
    this.elan -= dt; if (this.elan < -8 && dg < 13) this.elan = 1.8; const cache = this.phase === 'perdu', vite = cache ? 1.5 : (this.elan > 0 ? 4.8 : dg > 14 ? 4.4 : 4.05) - Math.min(0.55, this.t * 0.016); A.update(dt, cache ? (plat(A.pos, this.dernier) > 1.5 ? this.dernier : null) : dg < 0.8 ? null : P, vite, !cache);
    if (!cache && this.cri <= 0 && dg < 24) { this.cri = 5 + Math.random() * 4; A.say(pick(dg < 5 ? ['Stop ! C’est fini, là !', 'Allez, arrête-toi, sois malin !', 'Je te tiens presque !'] : ['Police ! Arrête-toi !', 'Hé, toi ! Bouge plus !', 'Cours pas, ça sert à rien !', 'Reviens ici tout de suite !'])); }
    if (!cache && dg < (p.ride ? 2.4 : 1.25) && Math.abs(A.pos.y - P.y) < 1.3 && !this.prend && g.mode === 'play' && p.state !== 'busy' && !g.cachettes.invisible) void this.arrete();
  }

  /** Attrapé : on rend, on paie l'amende, et on repart libre. */
  private async arrete() {
    this.prend = true; const g = this.g, p = g.player, A = this.agent, du = this.somme, auto = this.voiture, amende = Math.max(15, Math.ceil(du * 2)) + (auto ? 45 : 0), paie = Math.min(g.money, amende); if (g.cars.mine) g.cars.leave(true); g.tel.ferme(); if (p.state === 'sit' || p.state === 'lie') p.getUp(); p.freeze(true); g.sound.sirene(0, 0); A.geste = 9; g.carte.alerte = '';
    const L = [`${pick(['Voilà, c’est fini.', 'Allez, on se calme.', 'T’as bien couru, mais c’est terminé.'])} ${auto ? 'Une voiture volée' : eur(du) + ' volés'}… sérieusement ?`, paie >= amende ? `Ça te fait ${eur(amende)} d’amende, et tu rends tout.` : paie > 0 ? `L’amende, c’est ${eur(amende)}. T’as que ${eur(paie)} ? Je prends ça, et tu rends tout.` : 'T’as même pas un centime sur toi ? Bon. Tu rends tout, et que je te revoie pas.'];
    for (const s of L) { A.say(s); g.hud.sub('Agent', s); const t0 = performance.now(), d = 1300 + s.length * 42; while (performance.now() - t0 < d) { await new Promise((r) => requestAnimationFrame(r)); if (this.phase === 'rien') { p.freeze(false); this.prend = false; return; } } }
    p.freeze(false); await g.passe('', () => { const S = [...this.magasins]; g.shops.saisit(S); for (const s of S) g.shops.regle(s); if (auto) g.braquage.rend(); if (paie > 0) g.shops.pay(paie, 'Amende'); this.annule(); g.parole.pris = g.clock.minutes; g.skip(18); }, paie > 0 ? `Amende payée : ${eur(paie)}. Les commerçants sont prévenus, ne recommence pas.` : 'Tu repars libre, sans ce que tu avais pris.'); g.hud.sub(null); this.prend = false;
  }
}
