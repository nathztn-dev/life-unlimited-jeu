module.exports=async(p)=>{console.log(await p.evaluate(()=>{const P=jeu.player,V=P.pos.constructor,o=[];if(P.state!=='free'){P.getUp();pas(80)}jeu.clock.minutes=640;jeu.money=40;
const c=jeu.cars.list.find(c=>c.s.id==='berline')||jeu.cars.list[0];P.warp(new V(c.pos.x+2,.1,c.pos.z),0);pas(5);jeu.cars.enter(c);pas(60);o.push('au volant '+(jeu.cars.mine===c)+' en '+c.pos.x.toFixed(0)+','+c.pos.z.toFixed(0));
jeu.shops.data.ardoise={boulangerie:1.2};const Po=jeu.police;Po.alerte(jeu.npcs.get('linh'),1.2,'boulangerie');Po.t=6.9;let t=0,ph='';for(;t<70&&!Po.prend&&Po.phase!=='rien';t+=.05){pas(1,1/20);if(Po.phase!==ph){ph=Po.phase;o.push(t.toFixed(0)+'s '+ph)}}
o.push('attrapé '+!!Po.prend+' à '+t.toFixed(0)+' s, agent à '+Math.hypot(Po.agent.pos.x-P.pos.x,Po.agent.pos.z-P.pos.z).toFixed(1)+' m');return o.join(' | ')}));
for(let i=0;i<30;i++){if(await p.evaluate(()=>{pas(6,1/20);return jeu.police.phase==='rien'&&!jeu.police.prend}))break;await p.waitForTimeout(300)}
console.log(await p.evaluate(()=>'après : argent '+jeu.money+' €, dette '+JSON.stringify(jeu.shops.data.ardoise)+', phase '+jeu.police.phase+', au volant '+!!jeu.cars.mine))};
