// Pêche : canne, lancer, petit poisson gardé dans le seau, gros poisson, ligne cassée, poisson à l'eau, seau renversé, départ de l'île canne en main (environ 1 minute)
const fs=require('fs'),R=require('path').resolve(__dirname,'..')+'/';
module.exports=async(p,shot)=>{for(const f of ['ile','engins','marche','peche'])await p.evaluate(fs.readFileSync(R+f+'.page.js','utf8'));
 const T=async(n,f,a)=>console.log(n,JSON.stringify(await p.evaluate(f,a)));
 await T('canne',async()=>{await D();quai(1.9,1.9,Math.PI);jeu.player.camPitch=.2;pas(6);const v=vise('cannes');clic();pas(2);await attends();return [v,PE().etat]});
 // face à l'est, là où l'eau est libre
 await p.evaluate(()=>{window.jusqua=(e,n=500)=>{let i=0;while(PE().etat!==e&&i++<n)pas(1,1/30);return +(i/30).toFixed(1)};window.EST=()=>quai(2.2,1.1,Math.PI/2);
  window.mord=(n,prises)=>{EST();PE().qui=()=>n;PE().prises=prises;lancer();jusqua('attend');const t=jusqua('touche');pas(3,1/30);clicp();return t};
  window.ramene=(malin=true)=>{let i=0;for(;i<1500&&PE().etat==='lutte';i++){if(malin&&PE().tire)lacher();else jeu.input.down.add('Mouse0');pas(1,1/30)}lacher();return +(i/30).toFixed(1)}});
 await T('petit',()=>{const a=mord('sar',0),b=ramene(false);jusqua('montre');pas(15,1/30);img();return [a,b,PE().etat]});await shot('pe_petit');
 await T('seau',()=>{clicp();pas(30,1/30);return [PE().etat,PE().data]});
 await T('gros',()=>{const a=mord('thon',4),b=ramene();pas(60,1/30);return [a,b,PE().etat,PE().poses.length]});
 await T('casse',()=>{PE().pitie=0;const L=[];for(let k=0;k<3;k++){mord('barracuda',4);L.push(ramene(false));L.push(PE().etat);jusqua('tient')}return [L,PE().pitie]});
 await T('à terre',()=>{const o=PE().poses[0].i.obj.position;PE().range();const v=vise('objet-'+PE().poses[0].i.id);clic();pas(20,1/30);return [o.y.toFixed(2),v,!!jeu.player.held]});
 await T('à l’eau',()=>{const i=jeu.player.held;jeu.player.held=null;i.setHeld(false);i.place(new jeu.player.pos.constructor(2976,1.5,68),i.obj.quaternion);pas(40,1/30);const a=[PE().poses.length,PE().fuyards.length];pas(90,1/30);return [a,PE().fuyards.length]});
 await T('seau renversé',()=>{const s=PE().seau;s.place(s.spawn.clone().add({x:-.5,y:.3,z:1.2}),s.spawnQ.clone().set(Math.SQRT1_2,0,0,Math.SQRT1_2));pas(80,1/30);return [PE().dedans.length,PE().poses.length,PE().poses.map(q=>q.i.obj.position.y.toFixed(2))]});
 await T('sauvegarde',()=>{const s=PE().seau;for(const q of [...PE().poses])PE().oublie(q);s.place(s.spawn,s.spawnQ);pas(10);PE().auSeau(PE().exemple('sar'));PE().auSeau(PE().exemple('barbier'));jeu.save();const k=Object.keys(localStorage).map(k=>{try{return JSON.parse(localStorage[k]).peche}catch{}}).find(Boolean);return k});
 await T('départ',()=>{EST();jeu.input.enabled=true;vise('cannes');clic();pas(3);const a=PE().etat;jeu.chez('ville');pas(10);return [a,PE().etat,jeu.player.cap,jeu.player.gestures,jeu.focus,jeu.view.camera.fov.toFixed(0),PE().canne.root.visible]});await shot('pe_ville');
}
