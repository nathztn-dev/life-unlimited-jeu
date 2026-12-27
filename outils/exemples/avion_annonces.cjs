module.exports=async(p)=>{const im=async(n)=>{await p.evaluate(()=>{image();pas(1);image()});await p.waitForTimeout(250);await p.screenshot({path:`outils/sortie/s_${n}.jpg`,type:'jpeg',quality:82})};const ev=async(f,a)=>{const x=await p.evaluate(f,a);if(x)console.log(x)};
await ev(async()=>{M.length=0;return arrive('ile')});
await ev(()=>{M.push('# descente');chemin([[5.2,0],[5,1.3],[5,8.4]]);chemin([[-6,10.4],[-21,11.6],[-25,10.1]],14);pas(110);return ou()});
await ev(()=>{M.push('# bagages');chemin([[-30,12.6],[-34.6,12.3]],9);let i=0;for(;i<900;i++){pas(1);if(jeu.vol.ici.carrousel.ou.distanceTo(jeu.player.pos)<2)break}fais(/Attraper/);return ou()});await im('v7');
await ev(()=>{M.push('# sortie');chemin([[-43,12.6],[-50,12.2],[-55,11],[-60,11],[-60.2,29.4],[-45,29.8],[-44,45],[-44,62.6]],15);pas(30);return ou()});await im('v8');
await ev(()=>M.join('\n'));
};
