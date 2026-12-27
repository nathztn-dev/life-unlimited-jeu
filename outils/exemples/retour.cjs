// Départ de l'île, à pied : bateau, enregistrement, balance, sécurité, police, porte, montée à bord. À lancer avec : node outils/essai.cjs neuf outils/exemples/retour.cjs
const fs=require('fs'),P=__dirname+'/../';
module.exports=async(p,shot)=>{for(const f of ['ile','marche','aero'])await p.evaluate(fs.readFileSync(P+f+'.page.js','utf8'));
const E=async(f,a)=>console.log(JSON.stringify(await p.evaluate(f,a)));const im=async n=>{await p.evaluate(()=>image());await shot('retour_'+n)};
await E(async()=>{await jeu.vol.prepare();jeu.clock.minutes=11*60;await jeu.ile.prepare();jeu.decor('ile');const P=jeu.player,V=P.pos.constructor;P.stand();P.warp(jeu.ile.debarque,Math.PI);pas(20);return [document.querySelector('.place').textContent,vise('navette-bateau'),clic()]});await im('1');await p.waitForTimeout(5000);
await E(()=>{pas(60);return [jeu.mode,ou(),jeu.vol.data,document.querySelector('.sub').textContent]});await im('2');
await E(()=>[chemin([[-44,45],[-44,32],[-50,27.8],[-52.5,23],[-53.4,19.4]],15),(pas(150),fais(/passeport/)),ou()]);await im('3');
await E(()=>[fais(/balance/),(pas(120),ou()),chemin([[-49,24.6],[-45.5,24.7]]),fais(/carte/),ou()]);await im('4');
await E(()=>[chemin([[-42,24.8],[-39.8,23.6]]),fais(/poches/),chemin([[-37.5,22.4],[-37.5,18.6],[-39.6,17.9]]),(pas(120),fais(/affaires/)),ou()]);await im('5');
await E(()=>[chemin([[-36,17.4],[-33.6,17.7]]),fais(/passeport/),chemin([[-30.2,16.6],[-28,17.8]]),(pas(200),ou())]);await im('6');
await E(()=>[chemin([[-24,20.4],[-23.4,21.4]]),fais(/carte/),chemin([[-22,18.6],[-18,18.6],[-8,16.4],[4.6,11.2],[5,8.3],[5,3],[5,.6]],14),ou()]);await im('7');
};
