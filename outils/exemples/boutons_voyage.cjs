const fs=require('fs');module.exports=async(p,shot)=>{await p.evaluate(fs.readFileSync(__dirname+'/../ile.page.js','utf8'));
// vrais boutons : aller, puis retour
await p.setViewportSize({width:1280,height:720});
const boucle=()=>p.evaluate(()=>{window.R0=window.R0||jeu.view.render;jeu.last=performance.now();jeu.view.render=()=>{};jeu.view.gl.setAnimationLoop(t=>jeu.loop(t))});await boucle();
for(const v of [true,false,true]){await p.evaluate(()=>{jeu.player.stand();jeu.pause()});await p.waitForTimeout(200);const b=await p.evaluate(()=>document.querySelector('.menu [data-ile]').textContent);await p.click('.menu [data-ile]',{timeout:5000});await p.waitForFunction(v=>jeu.mode=='play'&&jeu.ile.on==v,v,{timeout:20000});console.log('clic «',b,'» : ile =',await p.evaluate(()=>jeu.ile.on+' / '+document.querySelector('.hud .place').textContent))}
await p.evaluate(()=>{jeu.view.gl.setAnimationLoop(null);jeu.view.render=R0;jeu.clock.minutes=11*60;});
// marche 40 images rendues, à la recherche d'un flash sombre
console.log(await p.evaluate(()=>{const c=document.createElement('canvas');c.width=160;c.height=90;const x=c.getContext('2d',{willReadFrequently:true}),o=[];const P=jeu.player;const noir=()=>{jeu.view.render(.016);x.drawImage(jeu.view.gl.domElement,0,0,160,90);const d=x.getImageData(0,0,160,90).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]<100)n++;return (n/144).toFixed(1)};
jeu.input.down.add('KeyW');jeu.input.down.add('ShiftLeft');for(let i=0;i<26;i++){P.camYaw=i<9?0:i<18?1.6:3.6;pas(9);o.push(noir())}jeu.input.down.clear();return '% de pixels sombres : '+o.join(' ')}));
console.log(await p.evaluate(()=>{const R=jeu.view.gl.info.render,P=jeu.player,o=[];P.warp(jeu.ile.arrivee,0);for(const q of ['basse','moyenne','haute']){jeu.applySettings({...jeu.settings,quality:q});let m=[0,0];for(let k=0;k<4;k++){P.camYaw=k*1.57;pas(3);jeu.view.render(.016);m=[Math.max(m[0],R.calls),Math.max(m[1],R.triangles)]}o.push(q+' : au pire '+m[0]+' appels, '+(m[1]/1000|0)+'k triangles')}return o.join('\n')}));
await p.evaluate(()=>vue(-24,3.2,50,6,1.6,30));await shot('w1');await p.evaluate(()=>{jeu.applySettings({...jeu.settings,quality:'moyenne'})});}
