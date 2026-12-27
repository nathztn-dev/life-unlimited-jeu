module.exports=async(p)=>{const im=async(n)=>{await p.evaluate(()=>{image();pas(1);image()});await p.waitForTimeout(250);await p.screenshot({path:`outils/sortie/s_${n}.jpg`,type:'jpeg',quality:82})};const ev=async(f,a)=>{const x=await p.evaluate(f,a);if(x)console.log(x)};
await ev(()=>{M.length=0;M.push('# sécurité');const v=jeu.vol,p=jeu.player;jeu.player.camYaw=0});await im('v4');
await ev(()=>{chemin([[15,38],[14.2,36],[12.6,36.6]]);pas(20);fais(/poches/);chemin([[14.2,35.8],[14.2,33.2],[13.2,32.2],[12.4,31.4]]);pas(150);fais(/Reprendre/);M.push('# passeport');chemin([[12.7,29.8],[9.4,30.2],[6.8,31.2],[2.3,32.3]]);pas(110);return ou()});await im('v5');
await ev(()=>{M.push('# salle');chemin([[1.4,30.8],[-1.5,30.8],[-6.8,31],[-6.8,26.8],[4,26.6],[7.4,23.3]]);pas(110);M.push('# avion');chemin([[4.7,22.4],[4.7,18],[4.9,9],[5,5.5],[5,2.6],[5,.6]]);pas(40);return ou()});await im('v6');
await ev(()=>{chemin([[5.2,0],[8.6,0]]);pas(40);const l=fais(/ta place/);pas(40);const s=jeu.player.state;return l+' '+s});
await ev(()=>{const L=jeu.things.list.find(t=>{try{return /Attacher/.test(t.label()||'')}catch{return false}});L.use();pas(60);M.push('# vol, t='+jeu.vol.vol.data.t.toFixed(1));for(const t of [150,248,349,391,526,588,643]){vol(t);pas(260);}return ou()+' t '+jeu.vol.vol.data.t.toFixed(0)});
await ev(()=>M.join('\n'));
};
