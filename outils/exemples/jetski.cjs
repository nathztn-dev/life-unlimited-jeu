// Jet-ski : large, sauts, virage serré, nageurs, ponton, plage, sorties
const fs=require('fs'),R=require('path').resolve(__dirname,'..')+'/';
module.exports=async(p,shot)=>{for(const f of ['ile','engins'])await p.evaluate(fs.readFileSync(R+f+'.page.js','utf8'));
 const T=async(n,f,a)=>console.log(n,JSON.stringify(await p.evaluate(f,a)));
 await p.evaluate(async()=>{await D();window.F=jeu.ile.fonds;oeil&&0});
 await p.evaluate(()=>{ENG(0)});
 await T('demi-tour',()=>{const m=jeu.ile.engins.mien;place(m,0,0,930,0);m.pos.y=0;tient(['KeyW'],12);const r=Math.hypot(m.ix,m.iz);return {r,msg:document.body.innerText.includes('grand océan')}});
 await T('nageur',()=>{const m=jeu.ile.engins.mien,n=jeu.ile.gens.list.filter(n=>n.role==='nage'),o=[n.length,n.filter(n=>n.hidden).length];for(const q of n.slice(0,4)){if(q.hidden)continue;let x=q.pos.x-3000,z=q.pos.z;const d=Math.hypot(x,z),ux=x/d,uz=z/d;place(m,x+ux*25,0,z+uz*25,Math.atan2(-ux,-uz));let min=99;jeu.input.down.add('KeyW');for(let i=0;i<150;i++){m.yaw=Math.atan2(q.pos.x-m.pos.x,q.pos.z-m.pos.z);pas(1,1/30);min=Math.min(min,Math.hypot(m.pos.x-q.pos.x,m.pos.z-q.pos.z))}jeu.input.down.clear();o.push([+min.toFixed(2),+m.v.toFixed(2)])}return o});
 await T('ponton',()=>{const m=jeu.ile.engins.mien,P=jeu.ile.engins.ponton,o=[];for(const [x,z,a] of [[P.x+25,P.e+1.5,-Math.PI/2],[P.x+15,P.e-14,-Math.PI/2],[P.x,P.e+25,Math.PI],[P.x-25,P.e+3,Math.PI/2]]){place(m,x,-.2,z,a);let vmax=0;jeu.input.down.add('KeyW');for(let i=0;i<150;i++){pas(1,1/30);vmax=Math.max(vmax,m.v)}jeu.input.down.clear();o.push([+(m.ix-P.x).toFixed(1),+(m.iz-P.e).toFixed(1),+vmax.toFixed(1),+m.v.toFixed(2)])}return o});
 await T('plage',()=>{const m=jeu.ile.engins.mien;const o=[];for(const a of [0,.6,1.4,2.4,-.8]){const s=Math.sin(a),c=Math.cos(a);place(m,s*150,0,c*150,a+Math.PI);m.pos.y=0;tient(['KeyW'],16);o.push([+Math.hypot(m.ix,m.iz).toFixed(1),+m.v.toFixed(2),+m.pos.y.toFixed(2)]);}tient(['KeyS'],4);o.push(['recul',+m.v.toFixed(2),+Math.hypot(m.ix,m.iz).toFixed(1)]);return o});
 await T('descendre',()=>{const m=jeu.ile.engins.mien,P=jeu.player,o=[];pas(60);P.pilote.leave();pas(30);o.push([!!P.pilote,P.nage,+(P.pos.x-3000).toFixed(1),+P.pos.y.toFixed(2),+P.pos.z.toFixed(1),m.pos.distanceTo(P.pos)]);jeu.player.camYaw=m.yaw;return o});
 await p.evaluate(()=>{pas(5);img()});await shot('r4');
 await T('au large',()=>{const P=jeu.player,m=ENG(1);place(m,-26,0,200,0);pas(40);P.pilote.leave();pas(60);const o=[!!P.pilote,P.nage,m.pos.distanceTo(P.pos),+P.pos.y.toFixed(2)];tient(['KeyW'],3);o.push(m.pos.distanceTo(P.pos),+P.pos.z.toFixed(1));img();return o});await shot('r5');
 await T('remonter',()=>{const m=jeu.ile.engins.jets[1];ENG(1);const x=jeu.ile.engins;place(m,m.port[0],0,m.port[1],m.port[2]);pas(20);jeu.player.pilote.leave();pas(30);const P=jeu.player;return [P.nage,P.pos.x-3000,P.pos.y,P.pos.z,P.free]});
}
