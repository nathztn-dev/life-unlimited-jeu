// Sous-marin : collisions, sorties, limites, nuit
const fs=require('fs'),R=require('path').resolve(__dirname,'..')+'/';
module.exports=async(p,shot)=>{for(const f of ['ile','engins'])await p.evaluate(fs.readFileSync(R+f+'.page.js','utf8'));
 const T=async(n,f,a)=>console.log(n,JSON.stringify(await p.evaluate(f,a)));
 await p.evaluate(async()=>{await D();window.F=jeu.ile.fonds;ENG('sub')});
 const cap="(m)=>{const e=[];for(let i=0;i<5;i++){}return e}";
 await T('epave',()=>{const m=jeu.ile.engins.sub,o=[];for(let k=0;k<6;k++){const a=k*Math.PI/3,e=F.epave;place(m,e.x+Math.sin(a)*22,Math.max(e.y+1.5,-24),e.z+Math.cos(a)*22,a+Math.PI);tient(['KeyW'],9);o.push([+Math.hypot(m.ix-e.x,m.iz-e.z).toFixed(1),+m.v.toFixed(2),+m.pos.y.toFixed(1)])}return o});
 await T('avion/arche',()=>{const m=jeu.ile.engins.sub,o=[];for(const [e,h] of [[F.avion,1.2],[F.arche,0]]){for(let k=0;k<4;k++){const a=k*Math.PI/2+.2;place(m,e.x+Math.sin(a)*16,e.y+h,e.z+Math.cos(a)*16,a+Math.PI);tient(['KeyW'],7);o.push([+Math.hypot(m.ix-e.x,m.iz-e.z).toFixed(1),+m.v.toFixed(2)])}}return o});
 await T('passe arche',()=>{const m=jeu.ile.engins.sub,e=F.arche,o=[];for(let k=0;k<8;k++){const a=k*Math.PI/8;place(m,e.x+Math.sin(a)*14,e.y,e.z+Math.cos(a)*14,a+Math.PI);tient(['KeyW'],9);o.push(+((m.ix-e.x)*Math.sin(a)+(m.iz-e.z)*Math.cos(a)).toFixed(1))}return o});
 await T('sortie sous eau',()=>{const m=jeu.ile.engins.sub,P=jeu.player;P.pilote.leave();const o=[!!P.pilote];tient(['Space'],14);o.push(+m.pos.y.toFixed(2),m.surface);P.pilote.leave();pas(40);o.push(!!P.pilote,P.nage,+P.pos.y.toFixed(2),m.pos.distanceTo(P.pos));return o});
 await T('port',()=>{const m=jeu.ile.engins.sub,P=jeu.player;m.gare();ENG('sub');pas(20);P.pilote.leave();pas(30);return [P.nage,P.pos.x-3000,P.pos.y,P.pos.z,P.free,m.pos.y]});
 await T('limite',()=>{ENG('sub');const m=jeu.ile.engins.sub;place(m,0,-10,270,0);tient(['KeyW'],16);return [Math.hypot(m.ix,m.iz),document.body.innerText.includes('trop profonde')]});
 await T('rivage',()=>{const m=jeu.ile.engins.sub,o=[];for(const a of [0,.8,2,3.6]){const s=Math.sin(a),c=Math.cos(a);place(m,s*150,-4,c*150,a+Math.PI);tient(['KeyW'],20);o.push([+Math.hypot(m.ix,m.iz).toFixed(1),+m.pos.y.toFixed(2),+m.v.toFixed(2)])}return o});
 await p.evaluate(()=>{jeu.hud.show(true);const m=jeu.ile.engins.sub,e=F.epave,d=Math.hypot(e.x,e.z);jeu.clock.minutes=Math.floor(jeu.clock.minutes/1440)*1440+22.5*60;place(m,e.x-e.x/d*17,e.y+2.5,e.z-e.z/d*17,Math.atan2(e.x,e.z));m.phares=true;jeu.player.camPitch=.05;jeu.player.zoom=.55;pas(40);img()});await shot('n1');
 await p.evaluate(()=>{jeu.player.zoom=1.1;jeu.player.camYaw+=.8;pas(15);img()});await shot('n2');
 await p.evaluate(()=>{jeu.player.zoom=.55;const m=jeu.ile.engins.sub,a=F.massifs[30];place(m,a.x,a.y+1.6,a.z-6,0);jeu.player.camPitch=.2;pas(20);img()});await shot('n3');
 await p.evaluate(()=>{tient(['Space'],12);jeu.player.camPitch=.05;pas(10);img()});await shot('n4');
}
