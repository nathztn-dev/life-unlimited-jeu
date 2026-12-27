// Aéroport de la ville : du contrôle de sécurité à la cabine, à pied, en visant vraiment. À lancer avec : node outils/essai.cjs neuf outils/exemples/aeroport.cjs
const fs=require('fs'),P=__dirname+'/../';
module.exports=async(p,shot)=>{for(const f of ['ile','marche','aero'])await p.evaluate(fs.readFileSync(P+f+'.page.js','utf8'));
let stop=false;const E=async(f)=>{if(stop)return;const r=JSON.stringify(await p.evaluate(f));console.log(r);if(r.includes('false')||r.includes('MAUVAISE'))stop=true};const im=async n=>{await p.evaluate(()=>image());await shot('aero_'+n)};
await E(async()=>{jeu.clock.minutes=11*60;await A('ville',true);jeu.vol.data.etape='controle';jeu.vol.installe();jeu.player.warp(jeu.vol.at(15,41.5,.02),0);pas(5);return ou()});
await E(()=>{const r=[vaA(15.1,39.6)],l=vise('npc-vol-3');clic();pas(65);r.push(vaA(15,38),vaA(14.2,36),vaA(12.6,36.6));pas(10);const m=vise('vol-bac');clic();pas(40);r.push(vaA(14.2,35.8),vaA(14.2,33.2),vaA(13.2,32.2),vaA(12.4,31.4));pas(60);return [l,m,r,ou(),vise('vol-reprendre')]});await im('securite');
await E(()=>{clic();const r=[vaA(12.7,29.8),vaA(9.4,30.2),vaA(6.8,31.2),vaA(2,32.2)];pas(60);const l=vise('npc-vol-5');clic();pas(60);r.push(vaA(1.4,30.8),vaA(-1.5,30.8),vaA(-6.8,31),vaA(-6.8,26.8),vaA(4,26.6),vaA(7.4,23.3));pas(60);return [l,r,ou(),vise('npc-vol-6')]});await im('porte');
await E(()=>{clic();pas(70);const r=[vaA(4.7,22.4),vaA(4.7,18),vaA(4.9,9),vaA(5,5.5),vaA(5,2.6),vaA(5,.6)];pas(10);return [r,ou()]});await im('bord')};
