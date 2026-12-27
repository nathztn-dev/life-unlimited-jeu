// Avion : ceinture, toilettes, lavabo, repas. node outils/essai.cjs neuf outils/exemples/avion.cjs
const fs=require('fs'),P=__dirname+'/../';
module.exports=async(p,shot)=>{for(const f of ['ile','marche','aero'])await p.evaluate(fs.readFileSync(P+f+'.page.js','utf8'));
const E=async(f,a)=>console.log(JSON.stringify(await p.evaluate(f,a)));const im=async n=>{await p.evaluate(()=>image());await shot('z_'+n)};
await E(async()=>{await jeu.vol.prepare();jeu.clock.minutes=11*60;await A('ville',true);return bord()});
await E(()=>{vol(170);vise('vol-ceinture');clic();pas(5);jeu.player.getUp();pas(60);jeu.player.warp(jeu.vol.at(17.86,.9,3.22),0);pas(60);return [ou(),jeu.vol.vol.dansWC]});
await E(()=>{jeu.player.camYaw=-1.9;jeu.player.camPitch=.35;pas(5)});await im('1');
await E(()=>{const r=[vise('vol-wc')];clic();pas(80);jeu.player.camPitch=.5;pas(3);return r});await im('2');
await E(()=>{const r=[];jeu.player.getUp();pas(60);r.push(vise('vol-lavabo'));clic();pas(30);return r});await im('3');
await E(()=>{pas(80);const r=[jeu.player.state,vaA(17.86,0,5),ou(),!!jeu.player.view];jeu.player.warp(jeu.vol.at(9.2,0,3.22),-Math.PI/2);pas(20);r.push(vise('vol-siege'));clic();pas(90);r.push(jeu.vol.vol.place);vise('vol-ceinture');clic();vol(189);pas(30);return r});
await E(()=>{const r=[];let i=0;for(;i<900;i++){pas(1);if(jeu.things.list.some(t=>{try{return /plateau/.test(t.label()||'')}catch{return false}}))break}r.push(i,jeu.vol.vol.t|0,ou());const t=jeu.things.list.find(t=>/plateau/.test(t.label()||''));r.push(t&&vise(t.id));return r});await im('4');
await E(()=>{clic();pas(40);const r=[jeu.vol.vol.data.repas,vise('vol-repas')];return r});await im('5');
await E(()=>{const f=jeu.needs.v.faim,r=[f|0];clic();pas(22);return r});await im('6');
};
