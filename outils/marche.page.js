// Marche jusqu'à un point (monde), en appuyant vraiment sur les touches. Renvoie vrai si on y arrive. loin = distance d'arrivée.
window.va=(x,z,secs=20,loin=.25)=>{const P=jeu.player,I=jeu.input;for(let i=0;i<secs*30;i++){const dx=x-P.pos.x,dz=z-P.pos.z;if(Math.hypot(dx,dz)<loin){I.down.clear();pas(6);return true}P.camYaw=Math.atan2(-dx,-dz);I.down.add('KeyW');pas(1)}I.down.clear();pas(3);return false};
// Vise vraiment une chose (id) et donne ce que propose le jeu.
window.vise=(id)=>{const P=jeu.player,t=jeu.things.list.find(t=>t.id===id);if(!t)return 'inconnu : '+id;for(let i=0;i<8;i++){const c=jeu.view.camera.position,d=t.pos.clone().sub(c);P.camYaw=Math.atan2(-d.x,-d.z);P.camPitch=Math.atan2(-d.y,Math.hypot(d.x,d.z));pas(3)}return (jeu.target?.id===id?'':'MAUVAISE CIBLE '+jeu.target?.id+' / ')+jeu.target?.label()};
window.clic=()=>{jeu.target?.use();pas(2)};
