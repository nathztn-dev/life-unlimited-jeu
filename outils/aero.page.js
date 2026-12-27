// Aéroport : A('ville' ou 'ile') s'y rend sans navette. ou() résume l'étape. regarde(x,y,z,a,b,c) : caméra libre, en coordonnées de l'aéroport.
window.A=async(cote='ville',billet=false)=>{const g=jeu,v=g.vol;g.player.stand();await v.prepare();if(cote==='ile')await g.ile.prepare();v.data={...v.data,on:true,cote,etape:'accueil',billet};g.decor('aero');v.installe();pas(3)};
window.ou=()=>{const v=jeu.vol,p=jeu.player.pos;return v.data.etape+' | '+v.zone+' | joueur '+(p.x+3000).toFixed(1)+' '+p.y.toFixed(2)+' '+p.z.toFixed(1)+' | guide '+(v.guide.pos.x+3000).toFixed(1)+' '+v.guide.pos.y.toFixed(1)+' '+v.guide.pos.z.toFixed(1)+' | '+jeu.when};
window.regarde=(x,y,z,a,b,c,dedans=true)=>{const g=jeu,C=g.view.camera;C.position.set(x-3000,y,z);C.lookAt(a-3000,b,c);C.updateMatrixWorld(true);for(let i=0;i<6;i++)g.light.update(.4,C.position,dedans,g.clock.hour);g.vol.update(0,false);g.view.render(.016);g.view.render(.016)};
// Image vue par le joueur.
window.image=()=>{jeu.view.render(.016);jeu.view.render(.016)};
window.vaA=(x,z,s=7,l=.25)=>va(x-3000,z,s,l);
// Avion : bord() installe le joueur attaché en 4A, vol(t) saute à la seconde t du vol, tete(cap, haut) tourne la tête (0 = tout droit, + = à gauche, vers le hublot).
window.bord=()=>{const v=jeu.vol;v.data.etape='bord';v.data.vol=undefined;v.installe(false);jeu.player.stand();jeu.player.warp(v.at(8.6,0,3.22),-Math.PI/2);v.vol.assieds(3,0,true);v.vol.data.ceinture=true;pas(3);return v.vol.t};
window.vol=(t)=>{const w=jeu.vol.vol;w.data.t=t;w.plusTard=[];w.fait=0;for(const e of w.evenements)if(e[0]<=t)w.fait++;w.signal=t<154||t>528||(t>350&&t<392);jeu.vol.guide.coupe();jeu.hud.sub(null);pas(12)};
window.tete=(c,h=0)=>{const P=jeu.player;P.camYaw=Math.PI/2+c;P.camPitch=-h;pas(2)};
