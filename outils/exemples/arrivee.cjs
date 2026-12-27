// Arrivée sur l'île, à pied : descente de l'avion, passeport, valise à attraper sur le tapis, douane, sortie, quai. À lancer avec : node outils/essai.cjs neuf outils/exemples/arrivee.cjs
const fs=require('fs'),P=__dirname+'/../';
module.exports=async(p,shot)=>{for(const f of ['ile','marche','aero'])await p.evaluate(fs.readFileSync(P+f+'.page.js','utf8'));
const E=async(f,a)=>console.log(JSON.stringify(await p.evaluate(f,a)));const im=async n=>{await p.evaluate(()=>image());await shot('arrivee_'+n)};
await E(async()=>{await jeu.vol.prepare();jeu.clock.minutes=11*60;await A('ville',true);return arrive('ile')});
await E(()=>[chemin([[5.2,0],[5,1.3],[5,8.4]]),ou()]);await im('1');
await E(()=>[chemin([[-6,10.4],[-21,11.6],[-25,10.1]],14),fais(/passeport/),ou(),document.querySelector('.sub').textContent]);await im('2');
await E(()=>{const r=[chemin([[-30,12.6],[-34.6,12.3]],9),ou()];let i=0,l;for(;i<900;i++){pas(1);const c=jeu.vol.ici.carrousel.ou;if(c.distanceTo(jeu.player.pos)<2)break}r.push('attente '+(i/30|0)+' s');r.push(fais(/Attraper/),ou(),jeu.vol.bagage);return r});await im('3');
await E(()=>[chemin([[-43,12.6],[-50,12.2]],12),(pas(420),ou()),document.querySelector('.sub').textContent]);await im('4');
await E(()=>[chemin([[-55,11],[-60,11],[-60.2,29.4],[-45,29.8]],14),ou()]);await im('5');
await E(()=>[chemin([[-44,45],[-44,62.6]],15),ou(),jeu.vol.ici.lieu(-44,62)]);await im('6');
};
