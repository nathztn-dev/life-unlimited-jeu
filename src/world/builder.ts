// Boîte à outils de construction : murs percés, boîtes, toits... regroupés par matériau pour rester fluide.
import * as THREE from 'three';
import type { Assets } from '../core/assets';
import type { Physics } from '../core/physics';

export type Hole = { a: number; b: number; y0: number; y1: number };

export class Builder {
  private batches = new Map<string, { mat: THREE.Material; shadow: boolean; p: number[]; n: number[]; u: number[]; i: number[] }>();
  constructor(public scene: THREE.Object3D, public assets: Assets, public physics: Physics) {}

  private batch(mat: THREE.Material, shadow: boolean) {
    const k = mat.uuid + shadow;
    let b = this.batches.get(k);
    if (!b) this.batches.set(k, (b = { mat, shadow, p: [], n: [], u: [], i: [] }));
    return b;
  }

  /** Boîte : centre (x,y,z), taille (sx,sy,sz). Les textures sont posées à l'échelle réelle (en mètres). */
  box(mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, o: { solid?: boolean; shadow?: boolean; rotY?: number; bevel?: number } = {}) {
    if (o.solid) this.physics.staticBox(x, y, z, sx, sy, sz, o.rotY ?? 0);
    const F = this.physics.o; [x, z] = this.physics.pt(x, z); y += F.y;
    if (F.r % 2) { if (o.rotY) o = { ...o, rotY: o.rotY + this.physics.turn }; else [sx, sz] = [sz, sx]; }
    const b = this.batch(mat, o.shadow ?? true), hx = sx / 2, hy = sy / 2, hz = sz / 2, c = Math.cos(o.rotY ?? 0), s = Math.sin(o.rotY ?? 0);
    const faces: [number[], number[], number[]][] = [
      [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
      [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
      [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
    ];
    for (const [n, r, u] of faces) {
      const base = b.p.length / 3;
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const lx = (n[0] + r[0] * i + u[0] * j) * hx, ly = (n[1] + r[1] * i + u[1] * j) * hy, lz = (n[2] + r[2] * i + u[2] * j) * hz;
        const wx = x + lx * c + lz * s, wy = y + ly, wz = z - lx * s + lz * c;
        b.p.push(wx, wy, wz); b.n.push(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c);
        if (o.rotY) b.u.push(lx * r[0] + ly * r[1] + lz * r[2], lx * u[0] + ly * u[1] + lz * u[2]);
        else b.u.push(wx * r[0] + wy * r[1] + wz * r[2], wx * u[0] + wy * u[1] + wz * u[2]);
      }
      b.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  /** Quadrilatère libre (pans de toit, pignons). Coins dans le sens inverse des aiguilles d'une montre. */
  quad(mat: THREE.Material, pts: THREE.Vector3[], uv: [number, number][], shadow = true) {
    const b = this.batch(mat, shadow), base = b.p.length / 3;
    const n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();
    pts.forEach((p, i) => { b.p.push(p.x, p.y, p.z); b.n.push(n.x, n.y, n.z); b.u.push(...uv[i]); });
    for (let i = 1; i < pts.length - 1; i++) b.i.push(base, base + i, base + i + 1);
  }

  /** Mur droit avec ouvertures. axis 'x' = mur le long de x (à z fixe). layers = couches (matériau, position, épaisseur). */
  wall(axis: 'x' | 'z', from: number, to: number, y0: number, y1: number, holes: Hole[], layers: { mat: THREE.Material; at: number; t: number }[], solidAt?: number, solidT?: number) {
    const cuts: [number, number, number, number][] = [];
    let cur = from;
    for (const h of [...holes].sort((p, q) => p.a - q.a)) {
      if (h.a > cur) cuts.push([cur, h.a, y0, y1]);
      if (h.y0 > y0) cuts.push([h.a, h.b, y0, h.y0]);
      if (h.y1 < y1) cuts.push([h.a, h.b, h.y1, y1]);
      cur = h.b;
    }
    if (cur < to) cuts.push([cur, to, y0, y1]);
    for (const [a, b, c, d] of cuts) {
      for (const l of layers) {
        if (axis === 'x') this.box(l.mat, (a + b) / 2, (c + d) / 2, l.at, b - a, d - c, l.t);
        else this.box(l.mat, l.at, (c + d) / 2, (a + b) / 2, l.t, d - c, b - a);
      }
      if (solidAt !== undefined) axis === 'x' ? this.physics.staticBox((a + b) / 2, (c + d) / 2, solidAt, b - a, d - c, solidT!) : this.physics.staticBox(solidAt, (c + d) / 2, (a + b) / 2, solidT!, d - c, b - a);
    }
  }

  /** Toit à deux pentes, faîtage le long de x. */
  gable(roof: THREE.Material, side: THREE.Material, x0: number, x1: number, z0: number, z1: number, y: number, h: number, over = 0.45) {
    const V = (x: number, yy: number, z: number) => new THREE.Vector3(x, yy, z), zm = (z0 + z1) / 2, run = (z1 - z0) / 2, sl = h / run;
    const yl = y - over * sl, len = Math.hypot(run + over, h + over * sl), X0 = x0 - over, X1 = x1 + over, th = 0.12;
    this.quad(roof, [V(X0, yl, z1 + over), V(X1, yl, z1 + over), V(X1, y + h, zm), V(X0, y + h, zm)], [[X0, 0], [X1, 0], [X1, len], [X0, len]]);
    this.quad(roof, [V(X1, yl, z0 - over), V(X0, yl, z0 - over), V(X0, y + h, zm), V(X1, y + h, zm)], [[X0, 0], [X1, 0], [X1, len], [X0, len]]);
    const wood = this.assets.plain('#e9e6df', 0.7);
    this.quad(wood, [V(X1, yl - th, z1 + over), V(X0, yl - th, z1 + over), V(X0, y + h - th, zm), V(X1, y + h - th, zm)], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    this.quad(wood, [V(X0, yl - th, z0 - over), V(X1, yl - th, z0 - over), V(X1, y + h - th, zm), V(X0, y + h - th, zm)], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (const z of [z0 - over, z1 + over]) this.box(wood, (X0 + X1) / 2, yl - th / 2, z, X1 - X0, th + 0.06, 0.04);
    for (const [x, d] of [[x0, -1], [x1, 1]]) {
      const pts = [V(x, y, z0), V(x, y, z1), V(x, y + h - th, zm)], uv: [number, number][] = [[z0, y], [z1, y], [zm, y + h]];
      this.quad(side, d < 0 ? pts : [pts[1], pts[0], pts[2]], d < 0 ? uv : [uv[1], uv[0], uv[2]]);
      const X = d < 0 ? X0 : X1; // planches de rive
      for (const s of [-1, 1]) {
        const e = V(X, yl, zm + s * (run + over)), t = V(X, y + h, zm), q = [e, t, t.clone().setY(t.y - 0.2), e.clone().setY(e.y - 0.2)];
        this.quad(wood, (s > 0) === (d > 0) ? q : [...q].reverse(), [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
    }
  }

  /** Transforme tout ce qui a été empilé en vrais objets affichables. */
  flush() {
    for (const b of this.batches.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i);
      const m = new THREE.Mesh(g, b.mat); m.castShadow = b.shadow; m.receiveShadow = true; this.scene.add(m);
    }
    this.batches.clear();
  }
}
