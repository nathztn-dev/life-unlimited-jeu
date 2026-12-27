module.exports=async(p)=>{const ev=async(f,a)=>{const x=await p.evaluate(f,a);if(x)console.log(x)};
await ev(async()=>{M.length=0;M.push('# retour île');await A('ile');pas(20);chemin([[-44,52],[-44,31],[-51,27.6],[-51.6,22],[-52.6,19.6]],14);pas(110);return ou()});
await ev(()=>{for(const e of ['douane','sortie','accueil','tarmac']){jeu.vol.data.etape=e;jeu.vol.installe();pas(10);M.push('reprise '+e+' → '+jeu.vol.data.etape+' : '+document.querySelector('.but').textContent)}return M.join('\n')});
await p.evaluate(()=>{void jeu.vol.rentre()});for(let i=0;i<40;i++){await p.waitForTimeout(400);if(await p.evaluate(()=>jeu.mode==='play'&&!jeu.vol.on))break}
await ev(()=>{pas(5);return 'après la navette : objectif « '+document.querySelector('.but').textContent+' » affiché '+document.querySelector('.but').classList.contains('on')+' ; repère '+document.querySelector('.repere').style.opacity+' ; mode '+jeu.mode+' île '+jeu.ile.on});
};
