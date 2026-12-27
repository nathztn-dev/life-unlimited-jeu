// Manette simulée, sur l'île : pêche (gros poisson, ligne cassée), pause et réglages (environ 1 minute)
const fs=require('fs'),R=require('path').resolve(__dirname,'..')+'/';
module.exports=async(p,shot)=>{for(const f of ['ile','engins','marche','peche','manette'])await p.evaluate(fs.readFileSync(R+f+'.page.js','utf8'));
 await p.evaluate(()=>{window.J=jeu.player;if(J.state!=='free'){J.getUp();pas(80)}});
 const T=async(n,f,a)=>console.log(n,JSON.stringify(await p.evaluate(f,a)));
 await T('gros',async()=>{jeu.cars.leave(true);pm(5);await D();quai(1.9,1.9,Math.PI);J.camPitch=.2;pas(6);sticks(0,0,.5);pm(1);sticks();vise('cannes');pm(1);tape(3);await attends();quai(2.2,1.1,Math.PI/2);pm(12);
  window.combat=(q,malin)=>{PE().qui=()=>q;PE().prises=4;PE().pitie=0;btn(7);pm(14);btn(7,0);let i=0;for(;i<600&&PE().etat!=='touche';i++)pm(1);pm(3);tape(7);const e0=PE().etat,x0=J.pos.x;let n=0;for(;n<1500&&PE().etat==='lutte';n++){if(malin&&PE().tire){sticks(PE().sens>0?1:-1,0,0,0);pm(1)}else{PAD.axes[0]=0;tourner(1,2.2)}}return [q,e0,PE().etat,(n/30).toFixed(1)+' s','pas '+(J.pos.x-x0).toFixed(2)]};
  const a=combat('thon',true),y=J.camYaw;PAD.axes[2]=.9;pm(20);const dc=J.camYaw-y;sticks();pm(40);return [a,PE().poses.length,vibs.length,'caméra '+dc.toFixed(2)]});
 await T('casse',()=>{quai(2.2,1.1,Math.PI/2);pm(12);const a=combat('bar',false);jeu.view.render(.016);return [a,jeu.hud.toasts.textContent]});await shot('n_casse');
 await T('réglages',()=>{tape(9);for(let i=0;i<9;i++){tape(13);pm(1)}tape(0);pm(1);const L=[];for(let i=0;i<4;i++){tape(13);pm(1);const e=document.querySelector('.vise');L.push(e.id||e.textContent)}sticks(0,0,0,1);pm(30);sticks();return [L,document.querySelector('.sheet').scrollTop]});await p.waitForTimeout(600);await shot('n_regl');
};
