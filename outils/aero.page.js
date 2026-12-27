// Aéroport : A('ville' ou 'ile') s'y rend sans navette. ou() résume l'étape. regarde(x,y,z,a,b,c) : caméra libre, en coordonnées de l'aéroport.
window.A=async(cote='ville',billet=false)=>{const g=jeu,v=g.vol;g.player.stand();await v.prepare();if(cote==='ile')await g.ile.prepare();v.data={...v.data,on:true,cote,etape:'accueil',billet};g.decor('aero');v.installe();pas(3)};
window.ou=()=>{const v=jeu.vol,p=jeu.player.pos;return v.data.etape+' | '+v.zone+' | joueur '+(p.x+3000).toFixed(1)+' '+p.y.toFixed(2)+' '+p.z.toFixed(1)+' | guide '+(v.guide.pos.x+3000).toFixed(1)+' '+v.guide.pos.y.toFixed(1)+' '+v.guide.pos.z.toFixed(1)+' | '+jeu.when};
window.regarde=(x,y,z,a,b,c,dedans=true)=>{const g=jeu,C=g.view.camera;C.position.set(x-3000,y,z);C.lookAt(a-3000,b,c);C.updateMatrixWorld(true);for(let i=0;i<6;i++)g.light.update(.4,C.position,dedans,g.clock.hour);g.vol.update(0,false);g.view.render(.016);g.view.render(.016)};
// Image vue par le joueur.
window.image=()=>{jeu.view.render(.016);jeu.view.render(.016)};
window.vaA=(x,z,s=7,l=.25)=>va(x-3000,z,s,l);
