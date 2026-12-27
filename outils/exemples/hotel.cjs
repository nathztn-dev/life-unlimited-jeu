// L'hôtel : marcher jusqu'à la chambre, dormir, se changer, toilettes, bassin (marches, bord), terrasse.
const fs=require('fs');module.exports=async(p,shot)=>{for(const f of ['ile','marche'])await p.evaluate(fs.readFileSync(__dirname+'/../'+f+'.page.js','utf8'));await p.evaluate(()=>D());
console.log(await p.evaluate(()=>{const o=[],P=jeu.player,X=3000,y=()=>P.pos.y.toFixed(2);
o.push('plage -> terrasse '+va(X+3,8)+va(X+2.5,5)+' y='+y()+' '+jeu.ile.lieu(P.pos));o.push('accueil '+va(X-1.6,-5)+va(X-1.6,-9.2)+' '+jeu.room?.name+' y='+y());
o.push(va(X-3.6,-10.4,8,.35)+' '+vise('npc-ile-'+jeu.ile.gens.list.indexOf(jeu.ile.hotel.reception)));clic();o.push(document.querySelector('.bubble .txt')?.textContent);
o.push('couloir '+va(X+1,-11.2)+va(X+2.6,-12.3)+va(X+7.1,-12.3)+' '+jeu.room?.name);o.push(vise('porte-hotel-chambre'));clic();pas(40);o.push('chambre '+va(X+7.1,-10)+' '+jeu.room?.name);
va(X+8.1,-9.6);o.push(vise('lit-hotel'));jeu.target.use();jeu.press=null;pas(20);o.push('etat '+P.state);return o.join('\n')}));
await p.evaluate(()=>{pas(20);jeu.view.render(.016)});await shot('d1');
console.log(await p.evaluate(async()=>{const o=[],P=jeu.player,X=3000;if(P.state!='lie')jeu.things.list.find(t=>t.id=='lit-hotel').use();pas(5);jeu.clock.minutes=22*60;jeu.sleep();await new Promise(r=>setTimeout(r,2200));o.push('après la nuit : '+jeu.when+' '+P.state);jeu.input.down.add('KeyW');pas(10);jeu.input.down.clear();pas(10);o.push('levé '+P.state+' y='+P.pos.y.toFixed(2));
P.warp(new P.pos.constructor(X+6.9,1.7,-9.1),0);pas(3);o.push(vise('porte-hotel-eau'));clic();pas(40);o.push('salle d’eau '+va(X+5.3,-9.2)+' '+jeu.room?.name);va(X+4.9,-9.8,4);o.push(vise('toilettes-hotel'));clic();pas(60);o.push(P.state+' vessie '+jeu.needs.get('vessie'));P.getUp();pas(60);o.push(vise('lavabo-hotel'));
o.push('sortie '+va(X+5.2,-9.2)+va(X+7,-9.1)+va(X+6.9,-7.4)+va(X+5.6,-7.4));o.push(vise('armoire-hotel'));return o.join('\n')}));
await p.evaluate(()=>{jeu.things.list.find(t=>t.id=='armoire-hotel').use();pas(20);jeu.view.render(.016)});await shot('d2');
console.log(await p.evaluate(()=>{const o=[],P=jeu.player,X=3000;jeu.closeWardrobe();jeu.mode='play';pas(5);o.push('porte terrasse '+va(X+7.7,-7.3)+' '+vise('porte-hotel-terrasse'));clic();pas(40);o.push('dehors '+va(X+7.7,-5.2)+' y='+P.pos.y.toFixed(2)+' '+jeu.ile.lieu(P.pos));
o.push('bassin par les marches '+va(X-1.5,-3.3)+va(X-1.6,.5)+va(X-8,.5,20)+' nage='+P.nage+' y='+P.pos.y.toFixed(2));return o.join('\n')}));
await p.evaluate(()=>{const P=jeu.player;P.camYaw=-1.9;P.camPitch=.25;P.zoom=1.3;pas(4);jeu.view.render(.016)});await shot('d3');
console.log(await p.evaluate(()=>{const o=[],P=jeu.player,X=3000;o.push('retour par les marches '+va(X-1.7,.5,25)+' nage='+P.nage+' y='+P.pos.y.toFixed(2));va(X-1.7,-3.2);va(X-9,-3.5);o.push('saut dans l’eau '+va(X-10,1,10)+' nage='+P.nage);va(X-12,3.3,8,.4);pas(5);o.push('bord : '+vise('assise-bord'));clic();pas(20);o.push('y='+P.pos.y.toFixed(2)+' nage='+P.nage+' z='+P.pos.z.toFixed(2));
P.warp(new P.pos.constructor(X-16,1.7,-7),0);pas(3);const c=jeu.things.list.filter(t=>t.id.startsWith('assise-hotel')&&t.pos.x<X-8);o.push('chaises libres au restaurant : '+c.length+' '+vise(c[3].id));o.push(jeu.ile.lieu(P.pos));jeu.save();return o.join('\n')}))};
