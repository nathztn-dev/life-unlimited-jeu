// Petit écran d'iPhone 16 dans Safari : bouton à la main, armoire, réglages, message, discussion.
module.exports = async ({ p, J, ok, photo, dort, sur }) => {
  await J(() => { jeu.player.getUp?.(); jeu.clock.minutes = 9.9 * 60; }); await dort(2500);
  await J(() => jeu.hud.notif?.('En ville', 'Un vol sur la place du Marché ! Rattrape le voleur.')); await dort(600); await photo('jeu');
  const porte = await J(() => { const t = jeu.things.list.find((k) => /porte/.test(k.id) && k.label()); if (!t) return null; jeu.view.auto = false; return t.id; }); console.log('porte', porte);
  await J(() => jeu.openWardrobe()); await dort(2000); await photo('armoire');
  const h = await J(() => { const r = document.querySelector('.ward [data-rail]'); return [r.scrollHeight, r.clientHeight]; }); console.log('armoire, hauteur totale/visible', h.join('/'));
  await J(() => jeu.closeWardrobe()); await dort(800); await J(() => { jeu.pause(); }); await dort(500); await sur('.menu [data-set]'); await dort(600); await photo('reglages');
  console.log('réglages, hauteur totale/visible', (await J(() => { const s = document.querySelector('.sheet'); return [s.scrollHeight, s.clientHeight]; })).join('/'));
  await sur('.sheet [data-back]'); await sur('.menu [data-play]'); await dort(600);
  await J(() => { const n = jeu.npcs.list[0]; jeu.chat.ouvre(n); }); await dort(800); await photo('discussion'); await J(() => jeu.chat.ferme?.());
};
