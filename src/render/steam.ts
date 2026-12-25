// Vapeur : petits nuages qui montent et s'effacent.
import * as THREE from 'three';
let tex: THREE.Texture | null = null;
const puff = () => { if (tex) return tex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (tex = new THREE.CanvasTexture(c)); };
export class Steam {
  on = false; pos = new THREE.Vector3(); private list: { s: THREE.Sprite; t: number; life: number }[] = []; private wait = 0;
  constructor(parent: THREE.Object3D, n: number, private size: number) { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), transparent: true, depthWrite: false, opacity: 0, color: '#dfe6e8' })); s.visible = false; parent.add(s); this.list.push({ s, t: 9, life: 1 }); } }
  update(dt: number) {
    this.wait -= dt;
    for (const k of this.list) {
      if (k.t >= k.life) { if (this.on && this.wait <= 0) { this.wait = 2.6 / this.list.length; k.t = 0; k.life = 2 + Math.random(); k.s.position.set(this.pos.x + (Math.random() - 0.5) * this.size, this.pos.y, this.pos.z + (Math.random() - 0.5) * this.size); k.s.visible = true; } else { k.s.visible = false; continue; } }
      k.t += dt; const f = k.t / k.life; k.s.position.y += dt * this.size * 0.7; k.s.scale.setScalar(this.size * (0.6 + f * 1.3)); k.s.material.opacity = Math.sin(Math.min(1, f) * Math.PI) * 0.55;
    }
  }
}
