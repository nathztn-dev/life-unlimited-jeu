// Un repas entier au restaurant de l'hôtel : carte, service, chaque bouchée, débarrassage, on se lève (environ 2 minutes)
const fs=require('fs'),R=require('path').resolve(__dirname,'..')+'/';
module.exports=async(p,shot)=>{for(const f of ['ile','engins','marche','repas'])await p.evaluate(fs.readFileSync(R+f+'.page.js','utf8'));
 const T=async(n,f,a)=>console.log(n,JSON.stringify(await p.evaluate(f,a)));
 await p.evaluate(async()=>{await D();window.dits=[];const n=jeu.ile.hotel.garcon,s=n.say.bind(n);n.say=t=>{dits.push(t);s(t)};jeu.needs.v.faim=20;
  // mange tout : vise le plus gros tas qui reste
  window.finis=(max)=>{const h=H();let n=0;while(h.etat==='mange'&&n<max){const a=h.plat,s=a.s,N=144;let best=0,bx=0,bz=0;for(let j=6;j<N-6;j+=3)for(let i=6;i<N-6;i+=3){let v=0;for(let b=-4;b<=4;b+=2)for(let c=-4;c<=4;c+=2){const k=(j+b)*N+i+c;if(s.ok[k])v+=Math.max(0,a.H[k]-s.F[k])}if(v>best){best=v;bx=((i+.5)/N-.5)*s.S;bz=((j+.5)/N-.5)*s.S}}plat(bx,bz);pas(3,1/15);appuie();pas(5,1/15);lache();pas(16,1/15);n++}return n}});
 await T('commande',()=>{ASSIS(8);vise('table-hotel');clic();pas(3);const o=[coche('poulet'),coche('tarte'),coche('pasteque'),coche('ok')];pas(20);return o});await p.waitForTimeout(1500);
 for(const q of ['p','t']){await T('servi '+q,async()=>{let i=0;while(H().etat!=='mange'&&i++<700){pas(1,1/15);if(i%15==0)await new Promise(r=>setTimeout(r,20))}return [(i/15).toFixed(1)+' s',H().plat?.nom,H().file.length,jeu.ile.hotel.garcon.pos.z]});
  await T('mange '+q,()=>{const n=finis(20),h=H();plat(0,0);pas(3);img();return [n,h.plat.reste.toFixed(3),jeu.needs.v.faim.toFixed(1)]});await shot('f'+q);
  await T('fini '+q,()=>{const n=finis(40);if(H().etat==='mange'){const P=jeu.player;P.camPitch=-.05;pas(3);jeu.input.pressed.add('Mouse0');pas(1);pas(6);img();return ['rendu',n,H().plat?.reste,H().etat]}return ['fini',n,H().plat?.reste,H().etat]});await p.waitForTimeout(1200);}
 await shot('fg');await T('fin',async()=>{let i=0;while(H().etat!=='fini'&&i++<900){pas(1,1/15);if(i%15==0)await new Promise(r=>setTimeout(r,20))}pas(100,1/15);const n=jeu.ile.hotel.garcon;img();return [i,H().etat,!!H().plat,!!H().run,[n.pos.x-3000,n.pos.z],jeu.needs.v.faim,dits]});await shot('ff');
 await T('leve',()=>{jeu.input.pressed.add('KeyE');pas(1);const a=[H().vue,jeu.player.state,!!jeu.focus];pas(60);const im=jeu.ile.hotel;return [a,jeu.player.state,jeu.player.free,H().etat,H().i,H().fourchette.visible,!!H().verre]});
}
