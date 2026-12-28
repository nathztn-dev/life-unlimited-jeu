// La discussion avec le clavier ouvert : il ne reste qu'environ 170 px de haut.
module.exports = async ({ p, J, ok, photo, dort, sur }) => {
  await J(() => { jeu.player.getUp?.(); }); await dort(2500);
  await J(() => { jeu.chat.ia.url = ''; jeu.clock.minutes = 1440 + 15 * 60; }); await dort(1200);
  await J(() => { const n = jeu.npcs.list.find((k) => !k.hidden && !k.life?.inside && !k.life?.asleep); jeu.player.warp(n.pos.clone().add({ x: 1.2, y: 0.1, z: 0 }), 0); n.greet = 90; n.pause = 90; window.voisin = n; jeu.chat.ouvre(n); });
  for (const t of ['Salut !', 'Tu fais quoi ?', 'Il fait quel temps ?']) { await p.keyboard.type(t); await sur('.chat .envoi'); await dort(900); }
  await dort(1200); await photo('discussion');
  await J(() => Object.defineProperty(visualViewport, 'height', { get: () => 172, configurable: true })); await dort(900); await photo('clavier');
  const r = await p.locator('.chat .envoi').boundingBox(); ok('envoi au-dessus du clavier', r.y + r.height <= 172, Math.round(r.y + r.height));
  await J(() => jeu.chat.ferme()); await J(() => jeu.chat.ouvre(voisin)); await dort(600); ok('discussion gardée', (await p.locator('.chat .fil p.moi').count()) === 3);
};
