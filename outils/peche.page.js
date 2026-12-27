// Aides pour les essais de pêche : PE() = le système, quai(dx, dz) = au bout du ponton face au large, tenir()/lacher() = le clic, lancer(distance) = armer et lancer.
window.PE=()=>jeu.ile.peche;
window.quai=(dx=0.6,dz=3.3,yaw=0)=>{const q=PE().ponton;jeu.player.warp(jeu.player.pos.clone().set(3000+q.x+dx,q.y+.05,q.e+dz),yaw);jeu.player.camYaw=yaw+Math.PI;jeu.player.camPitch=.16;pas(4)};
window.tenir=()=>{jeu.input.pressed.add('Mouse0');jeu.input.down.add('Mouse0')};window.lacher=()=>jeu.input.down.delete('Mouse0');
window.lancer=()=>{tenir();pas(14,1/30);lacher();pas(1)};
window.attends=async()=>{for(let i=0;i<300&&PE().modeles.size<6;i++)await new Promise(r=>setTimeout(r,50));return PE().modeles.size};
window.clicp=()=>{jeu.input.pressed.add('Mouse0');pas(1)};
