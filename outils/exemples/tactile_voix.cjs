// Micro et voix simulés (pas de vrai micro ici), missions du jour et barres lentes.
module.exports = async ({ p, J, ok, photo, dort, sur }) => {
  await J(() => { jeu.player.getUp?.(); }); await dort(2500);
  await J(() => { jeu.chat.ia.url = ''; jeu.clock.minutes = 1440 + 15 * 60; }); await dort(1200);
  const v0 = await J(() => jeu.needs.get('vessie')); await J(() => jeu.needs.update(60)); ok('barres lentes', Math.abs(v0 - (await J(() => jeu.needs.get('vessie'))) - 2) < 0.1);
  await J(() => { const n = jeu.npcs.list.find((k) => !k.hidden && !k.life?.inside && !k.life?.asleep); jeu.player.warp(n.pos.clone().add({ x: 1.2, y: 0.1, z: 0 }), 0); n.greet = 90; n.pause = 90; window.voisin = n; }); await dort(1500);
  ok('micro éteint tant qu’on ne touche pas', await J(() => !window.micros.length), await p.textContent('.micro'));
  const dites = () => J(() => window.dites.filter((t) => t.trim()));
  await J(() => voisin.say('Bonjour, bonne journée.')); await dort(500); ok('personne ne parle tout seul', !(await dites()).length);
  await sur('.micro'); await dort(500); ok('micro allumé au toucher', await J(() => window.micros.some((m) => m.on)), await p.textContent('.micro')); await photo('ecoute');
  await J(() => { const m = window.micros.findLast((k) => k.on); m.onresult({ results: [Object.assign([{ transcript: 'Salut, tu fais quoi ?' }], { isFinal: true })] }); }); await dort(1200);
  ok('réponse sans ouvrir le chat', await J(() => !jeu.chat.ouvert)); ok('réponse dite tout haut', (await dites()).length > 0, (await dites()).join(' / ')); ok('micro refermé', await J(() => !window.micros.some((m) => m.on))); await photo('reponse');
  await J(() => { window.coupes = 0; const c = speechSynthesis.cancel.bind(speechSynthesis); speechSynthesis.cancel = () => { window.coupes++; c(); }; voisin.dis(['Une.', 'Deux.', 'Trois.'], 9); }); await sur('.micro'); await dort(2500); ok('on lui coupe la parole', await J(() => window.coupes > 0 && !voisin.enCours)); await sur('.micro'); await dort(400);
  await J(() => { window.dites.length = 0; jeu.voix.avec(voisin.p.id); voisin.say('Une. Deux. Trois. Quatre.'); }); await dort(400); ok('deux phrases au plus', (await dites()).join('') === 'Une. Deux.', (await dites()).join(''));
  await sur('.son'); await J(() => { window.dites.length = 0; jeu.voix.avec(voisin.p.id); voisin.say('Coucou.'); }); await dort(400); ok('voix coupées', !(await dites()).length, await p.textContent('.son')); await sur('.son');
  await J(() => jeu.player.warp(jeu.player.pos.clone().set(6.4, 0.1, 12), 0)); await dort(1000); ok('boutons cachés loin de tout le monde', !(await p.isVisible('.micro')));
  await sur('.puce-defis'); await dort(1200); await photo('missions'); ok('3 missions', (await p.locator('.defis p').count()) === 3, (await p.locator('.defis p').allTextContents()).join(' | ')); await sur('.defis .ferme'); await dort(400);
  const m = await J(() => jeu.money); await J(() => { jeu.defis.data.liste[1] = { k: 'photo', n: 0, fait: false }; jeu.defis.note('photo'); }); ok('mission payée', (await J(() => jeu.money)) === m + 10);
};
