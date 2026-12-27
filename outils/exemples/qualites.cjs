const fs=require('fs');module.exports=async(p,shot)=>{await p.evaluate(()=>{window.R0=jeu.view.render.bind(jeu.view)});
await p.evaluate(()=>{jeu.last=performance.now();jeu.view.render=()=>{};jeu.view.gl.setAnimationLoop(t=>jeu.loop(t));jeu.pause()});await p.waitForTimeout(200);
await p.click('.menu [data-ile]',{timeout:5000});await p.waitForFunction(()=>jeu.mode=='play'&&jeu.ile.on,null,{timeout:20000});await p.evaluate(()=>{jeu.view.gl.setAnimationLoop(null);jeu.view.render=R0;jeu.clock.minutes=11*60});
console.log('île',await p.evaluate(()=>jeu.ile.flore.list.length+' plantes, '+jeu.ile.gens.list.length+' personnes, '+document.querySelector('.hud .place').textContent));
for(const q of ['basse','moyenne','haute']){const t=Date.now();console.log(q,await p.evaluate(q=>{const R=jeu.view.gl.info.render,P=jeu.player;jeu.applySettings({...jeu.settings,quality:q});let a=0,b=0;for(const y of [0,3.14]){P.camYaw=y;pas(3);jeu.view.render(.016);a=Math.max(a,R.calls);b=Math.max(b,R.triangles)}return a+' appels, '+(b/1000|0)+'k triangles'},q),Date.now()-t,'ms');await shot('x_'+q)}
await p.evaluate(()=>jeu.applySettings({...jeu.settings,quality:'moyenne'}));}
