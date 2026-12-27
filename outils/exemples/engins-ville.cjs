const fs=require('fs'),R=require('path').resolve(__dirname,'..')+'/';
module.exports=async(p,shot)=>{for(const f of ['ile','engins'])await p.evaluate(fs.readFileSync(R+f+'.page.js','utf8'));
 console.log(JSON.stringify(await p.evaluate(async()=>{await D();const m=ENG(0),P=jeu.player;place(m,-26,0,200,0);tient(['KeyW'],3);const o=[];jeu.noSave=false;jeu.save();const k=Object.keys(localStorage),g=()=>{for(const q of k){try{const v=JSON.parse(localStorage[q]);if(v.pos)return [v.pos,v.ile]}catch(e){}}};o.push(g());tient(['KeyS'],3);P.pilote.leave();pas(30);o.push(P.nage,P.pos.toArray());jeu.save();o.push(g());P.warp(jeu.ile.arrivee,0);pas(5);jeu.save();o.push(g());
 // menu pendant la conduite, puis retour en ville
 ENG('sub');pas(5);jeu.pause();o.push(jeu.mode);return o})));
 await p.waitForTimeout(300);await shot('q1');
 console.log(JSON.stringify(await p.evaluate(async()=>{const o=[];jeu.play();pas(10);o.push(jeu.mode,!!jeu.player.pilote);const m=jeu.ile.engins.sub;tient(['ShiftLeft','KeyW'],8);o.push(m.pos.y);jeu.chez('ville');pas(20);o.push(jeu.lieu,!!jeu.player.pilote,jeu.player.pos.toArray(),jeu.player.free,jeu.view.scene.fog.density,jeu.ile.abysse.on,jeu.view.scene.fog.color.getHexString());img();return o})));await shot('q2');
 console.log(JSON.stringify(await p.evaluate(()=>{const P=jeu.player,C=jeu.cars,c=C.list[0],o=[];C.enter(c);pas(20);const a=[c.pos.x,c.pos.z];tient(['KeyW'],2);o.push(document.querySelector('.keys').textContent,Math.hypot(c.pos.x-a[0],c.pos.z-a[1]),c.v);tient(['KeyS'],1);pas(60);P.pilote.leave();pas(40);o.push(!!P.pilote,P.free);img();return o})));await shot('q3');
}
