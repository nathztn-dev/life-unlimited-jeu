// Retour en ville : atterrissage, descente, passeport, valise, douane, navette, jardin. À lancer avec : node outils/essai.cjs neuf outils/exemples/retour2.cjs
const fs=require('fs'),P=__dirname+'/../';
module.exports=async(p,shot)=>{for(const f of ['ile','marche','aero'])await p.evaluate(fs.readFileSync(P+f+'.page.js','utf8'));
const E=async(f,a)=>console.log(JSON.stringify(await p.evaluate(f,a)));const im=async n=>{await p.evaluate(()=>image());await shot('retour2_'+n)};
await E(async()=>{await jeu.vol.prepare();jeu.clock.minutes=11*60;await A('ville',true);jeu.vol.data.cote='ile';jeu.vol.installe(false);bord();vol(603);tete(1.3,-.2);const q=jeu.vol.vol.pose;return [ou(),q.monde,q.y|0,jeu.vol.L1.visible,jeu.vol.L2.visible]});await im('1');
await E(()=>{vol(690);tete(1.3,-.05);return ou()});await im('2');
await E(()=>{vol(702);pas(80);return [ou(),jeu.vol.data,jeu.player.retenu,document.querySelector('.sub').textContent]});
await E(()=>{vise('vol-ceinture');clic();pas(5);jeu.player.getUp();pas(60);return [jeu.player.state,chemin([[5.2,0],[5,1.3],[5,8.4],[5,12],[14,17.2],[25,17.4],[25,21],[24.9,22.6]],14),fais(/passeport/),ou()]});await im('3');
await E(()=>{const r=[chemin([[26,28.6],[29,30]],9)];let i=0;for(;i<1200;i++){pas(1);if(jeu.vol.ici.carrousel.ou.distanceTo(jeu.player.pos)<1.9)break}r.push('attente '+(i/30|0)+' s');r.push(fais(/Attraper/),ou());return r});await im('4');
await E(()=>[chemin([[31.4,33],[32,36.6]]),(pas(200),ou()),chemin([[32,41],[24,46],[15,48.4],[13.5,53],[9.4,55.6]],12),ou()]);await im('5');
await E(()=>[fais(/navette/i),jeu.mode]);await p.waitForTimeout(5500);
await E(()=>{pas(20);const g=jeu;return [g.mode,g.loin,g.when,document.querySelector('.place').textContent,g.clock.speed,g.vol.data]});await im('6');
};
