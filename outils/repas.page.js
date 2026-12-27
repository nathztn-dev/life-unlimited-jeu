// Aides pour les essais du restaurant (après ile.page.js, marche.page.js et engins.page.js) : ASSIS(chaise) s'assoit, regarde(x,y,z) tourne la tête, bas()/haut() appuie et relâche le clic.
window.H=()=>jeu.ile.hotel.repas;
window.ASSIS=(i)=>{const c=jeu.ile.hotel.chaises[i],P=jeu.player,t=jeu.things.list.filter(t=>t.id.startsWith('assise-hotel')).sort((a,b)=>a.pos.distanceTo(c.p)-b.pos.distanceTo(c.p))[0];P.warp(new P.pos.constructor(c.p.x,c.p.y-.46,c.p.z+1),0);pas(3);t.use();pas(60);return [P.state,P.seatId]};
window.regarde=(x,y,z)=>{const P=jeu.player,c=jeu.view.camera.position,dx=x-c.x,dy=y-c.y,dz=z-c.z,q=Math.atan2(-dx,-dz);P.camYaw+=Math.atan2(Math.sin(q-P.camYaw),Math.cos(q-P.camYaw));P.camPitch=Math.atan2(-dy,Math.hypot(dx,dz));pas(2)};
window.appuie=()=>{jeu.input.pressed.add('Mouse0');jeu.input.down.add('Mouse0')};window.lache=()=>jeu.input.down.delete('Mouse0');
window.coche=(id)=>{const s=H().carte;for(let k=0;k<3;k++){const z=s.zones.find(z=>z.id===id),w=s.world(z.x+z.w/2,z.y+z.h/2);regarde(w.x,w.y,w.z)}const ok=s.hover?.id;jeu.input.pressed.add('Mouse0');pas(1);return ok};
// Vise un point du plat (x à droite, z vers soi, en mètres)
window.plat=(x,z)=>{const h=H(),a=h.plat;for(let k=0;k<3;k++){const w=h.monde({x,y:a.haut(x,z)??.02,z});regarde(w.x,w.y,w.z)}};
