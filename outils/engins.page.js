// Aides pour les essais des engins : ENG(quoi) monte dessus, tient(touches, secondes) garde des touches appuyées, img() dessine l'image du joueur.
window.ENG=(q)=>{const E=jeu.ile.engins,m=q==='sub'?E.sub:E.jets[q|0];jeu.player.zoom=1;E.enter(m);return m};
window.tient=(t,s,dt=1/30)=>{t.forEach(k=>jeu.input.down.add(k));pas(Math.round(s/dt),dt);t.forEach(k=>jeu.input.down.delete(k))};
window.img=()=>jeu.view.render(.016);
window.place=(m,x,y,z,yaw)=>{m.pos.set(3000+x,y,z);m.yaw=yaw;m.vel.set(0,0,0);jeu.player.camYaw=yaw+Math.PI;jeu.ile.engins.last=yaw};
// Caméra libre sous l'eau (repère île) : il faut être dans le sous-marin. Le ciel et l'éclairage sont recalculés, sinon ils s'assombrissent à chaque appel.
window.oeil=(x,y,z,tx,ty,tz)=>{const c=jeu.view.camera,s=jeu.ile.engins.sub;s.pos.set(3000+x,y,z);jeu.player.pos.copy(s.pos);for(let i=0;i<2;i++){c.position.set(3000+x,y,z);c.lookAt(3000+tx,ty,tz);c.updateMatrixWorld(true);jeu.sky.update(jeu.clock.hour,jeu.clock.minutes,1/30,jeu.player.pos);jeu.light.update(1/30,c.position,false,jeu.clock.hour);s.root.visible=false;jeu.player.char.root.visible=false;jeu.ile.update(1/30,false)}jeu.view.render(.016);s.root.visible=true};
