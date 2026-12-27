const fs=require('fs');module.exports=async(p,shot)=>{await p.evaluate(fs.readFileSync(__dirname+'/../ile.page.js','utf8'));
// Ville d'abord, sans jamais créer l'île
console.log(await p.evaluate(()=>{const o=[],P=jeu.player,V=P.pos.constructor,ms=(n=60)=>{const t=performance.now();for(let i=0;i<n;i++){jeu.tick(1/60);jeu.input.endFrame()}return ((performance.now()-t)/n).toFixed(1)};jeu.clock.minutes=11*60;P.stand();P.warp(new V(7.2,.05,13),0);jeu.npcs.sync();pas(3);
const ch=jeu.things.list.find(t=>/^assise-/.test(t.id)&&t.label());ch.use();pas(80);o.push('ville assise '+ch.id+' : '+P.state+' '+P.char.playing);jeu.input.down.add('KeyW');pas(5);jeu.input.down.clear();pas(80);o.push('debout : '+P.state);
P.warp(new V(7.2,.05,14),0);P.camYaw=Math.PI;jeu.input.down.add('KeyW');pas(90);jeu.input.down.clear();o.push('marche : z='+P.pos.z.toFixed(1)+' y='+P.pos.y.toFixed(2)+' '+P.surface());
const c=jeu.cars.list?.[0];const vt=jeu.things.list.find(t=>/^voiture-/.test(t.id));if(vt){P.warp(vt.pos.clone().setY(.05),0);vt.use();pas(20);o.push('voiture : '+P.state);P.stand();pas(5);o.push('sortie : '+P.state)}
P.warp(new V(94,0,50),0);pas(5);o.push('image ville : '+ms()+' ms');return o.join('\n')}));
console.log(await p.evaluate(async()=>{await D();const o=[],P=jeu.player,V=P.pos.constructor,I=jeu.ile,ms=(n=60)=>{const t=performance.now();for(let i=0;i<n;i++){jeu.tick(1/60);jeu.input.endFrame()}return ((performance.now()-t)/n).toFixed(1)};pas(5);o.push('image île : '+ms()+' ms');
const B=I.ballon;B.place(new V(3010,2,66),B.obj.quaternion.clone());const y=[];for(let i=0;i<8;i++){pas(20);y.push((B.obj.position.y-I.eau(B.obj.position.x,B.obj.position.z).y).toFixed(2))}o.push('ballon / surface : '+y.join(' '));
const m=I.gens.list.find(v=>v.p.name=='le maître-nageur');o.push(jeu.things.list.find(t=>t.id=='npc-ile-'+I.gens.list.indexOf(m)).label());
// monter l'escalier du poste de secours et entrer dans la paillote à pied
P.warp(new V(m.pos.x-.6,I.sauveteur.y+.05,m.pos.z+3.4),Math.PI);P.camYaw=0;jeu.input.down.add('KeyW');pas(120);jeu.input.down.clear();o.push('escalier : monté de '+(P.pos.y-I.sauveteur.y).toFixed(2)+' m');return o.join('\n')}));
const L=[['r1',()=>pres(gens('marche'),1.4,.6,2,.6)],['r2',()=>pres(gens('debout',2),-1.5,.7,2,.6)],['r3',()=>vue(-8,3.6,33,-14,2.2,17)]];for(const [n,f] of L){await p.evaluate(f);await shot(n)}}
