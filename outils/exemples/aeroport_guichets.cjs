const fs=require('fs');module.exports=async(p)=>{for(const f of ['marche','aero'])await p.evaluate(fs.readFileSync(`outils/${f}.page.js`,'utf8'));const im=async(n)=>{await p.waitForTimeout(150);await p.screenshot({path:`outils/sortie/s_${n}.jpg`,type:'jpeg',quality:82})};await p.setViewportSize({width:960,height:540});const ev=async(f,a)=>{const x=await p.evaluate(f,a);if(x)console.log(x)};
await ev(async()=>{jeu.player.getUp();pas(80);jeu.money=400;window.M=[];const B=jeu.hud.bubble.bind(jeu.hud),U=jeu.hud.sub.bind(jeu.hud),O=jeu.hud.but.bind(jeu.hud);jeu.hud.bubble=(w,t)=>{M.push('   '+w.p.name+' : '+t);B(w,t)};jeu.hud.sub=(w,t='')=>{if(w)M.push('   ('+w+') '+t);U(w,t)};let der='';jeu.hud.but=(t,q)=>{const k=t||'';if(k!==der){der=k;M.push('→ '+(k||'rien'))}O(t,q)};await A('ville');pas(60);return ou()});await im('v1');
await ev(()=>{M.push('# billet');chemin([[13.5,50.5],[18.8,45.5],[24.5,43.4]]);pas(30);jeu.player.camYaw=0;pas(2);image()});await im('v2');
await ev(()=>{fais(/Acheter/);pas(30);M.push('# enregistrement');chemin([[18,44.9],[3,44.7],[0,43.3]]);pas(110);return ou()});
await ev(()=>{fais(/valise/i);pas(100);M.push('# contrôle');image()});await im('v3');
await ev(()=>{chemin([[6,44.5],[13.5,41.2],[15.6,39.3]]);pas(110);return ou()});
await ev(()=>M.join('\n'));
};
