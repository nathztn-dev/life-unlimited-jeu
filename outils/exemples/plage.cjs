const fs=require('fs');module.exports=async(p,shot)=>{await p.evaluate(fs.readFileSync(__dirname+'/../ile.page.js','utf8'));
console.log(await p.evaluate(async()=>{await D();const o=[],P=jeu.player,V=P.pos.constructor,I=jeu.ile,act=(id)=>jeu.things.list.find(t=>t.id==id);
// 1. s'installer sur un transat libre, en visant vraiment
const c=I.coins.find(c=>c.type=='transat'&&!c.pris),q=c.p.clone().add(new V(1.1,0,.5));q.y=jeu.physics.groundY(q.x,q.z,3)+.03;P.warp(q,0);const a=act('assise-'+c.id);const vise=(t)=>{for(let i=0;i<8;i++){const cam=jeu.view.camera.position,d=t.clone().sub(cam);P.camYaw=Math.atan2(-d.x,-d.z);P.camPitch=Math.atan2(-d.y,Math.hypot(d.x,d.z));pas(3)}};vise(a.pos);o.push('vise transat : '+jeu.target?.id+' / '+jeu.target?.label());a.use();pas(70);o.push('etat '+P.state+' '+P.char.playing);window.T=c;
return o.join('\n')}));
await p.evaluate(()=>{const P=jeu.player;P.camYaw=T.face+2.2;P.camPitch=.2;P.zoom=1;pas(20);jeu.view.render(.016)});await shot('n1');
console.log(await p.evaluate(()=>{const o=[],P=jeu.player,V=P.pos.constructor,I=jeu.ile,act=(id)=>jeu.things.list.find(t=>t.id==id);
jeu.input.down.add('KeyW');pas(5);jeu.input.down.clear();pas(90);o.push('levé : '+P.state+' y='+(P.pos.y-jeu.physics.groundY(P.pos.x,P.pos.z,P.pos.y+1)).toFixed(3));
const s=I.coins.find(c=>c.type=='serviette'&&!c.pris);P.warp(s.p.clone().add(new V(.9,.05,.9)),0);pas(3);act('assise-'+s.id).use();pas(40);o.push('serviette : '+P.state);window.T=s;return o.join('\n')}));
await p.evaluate(()=>{const P=jeu.player;P.camYaw=T.face+2;P.camPitch=.35;pas(10);jeu.view.render(.016)});await shot('n2');
console.log(await p.evaluate(()=>{const o=[],P=jeu.player,V=P.pos.constructor,I=jeu.ile,act=(id)=>jeu.things.list.find(t=>t.id==id);P.getUp();pas(10);o.push('levé : '+P.state);
// 2. échelle depuis l'eau
const e=act('assise-echelle');P.warp(new V(e.pos.x+1.3,-1.4,e.pos.z),0);P.vel.set(0,0,0);pas(30);o.push('nage près échelle : '+P.nage+' / '+e.label());e.use();pas(10);o.push('sur le ponton : y='+P.pos.y.toFixed(2)+' nage='+P.nage);
// 3. limite de baignade : nager 80 s vers le large
P.warp(new V(3003,-1.3,65),0);P.camYaw=Math.PI;P.zoom=1;jeu.input.down.add('KeyW');for(let i=0;i<16;i++)pas(150);jeu.input.down.clear();o.push('au large : z='+P.pos.z.toFixed(1)+' dépasse='+I.dehors(P.pos.x,P.pos.z).toFixed(2)+' y='+P.pos.y.toFixed(2));
// 4. parler
const g=I.gens.list.find(v=>v.role=='debout');P.warp(g.pos.clone().add(new V(1.2,.05,.6)),0);pas(4);const n=act('npc-ile-'+I.gens.list.indexOf(g));o.push(n.label());n.use();pas(3);o.push('bulle : '+document.querySelector('.bubble')?.textContent);o.push('ensuite : '+n.label());
// 5. maître-nageur debout sur sa terrasse
const m=I.gens.list.find(v=>v.p.name=='le maître-nageur');o.push('maître-nageur à '+(m.pos.y-I.sauveteur.y).toFixed(2)+' m du sable');return o.join('\n')}));
await p.evaluate(()=>{const m=jeu.ile.gens.list.find(v=>v.p.name=='le maître-nageur');vue(m.pos.x-3000+3.5,m.pos.y+1.6,m.pos.z+6,m.pos.x-3000,m.pos.y+.7,m.pos.z)});await shot('n3');
console.log(await p.evaluate(()=>{const o=[],I=jeu.ile;for(const h of [7,12,20.2,22,1]){jeu.clock.minutes=1440*2+h*60;jeu.player.warp(I.arrivee,0);for(const y of [0,1.6,3.1,4.7,0]){jeu.player.camYaw=y;pas(3)}o.push(h+'h : '+I.gens.list.filter(v=>!v.hidden).length+' personnes ('+[...new Set(I.gens.list.filter(v=>!v.hidden).map(v=>v.role))]+')')}return o.join('\n')}));}
