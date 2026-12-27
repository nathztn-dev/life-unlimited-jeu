// La rencontre avec Léna (joueur homme) ou Noah (joueuse) : refus, un autre jour, marche ensemble, sauvegarde.
module.exports = async (p, shot) => {
  const ev = async (f, a) => { const x = await p.evaluate(f, a); console.log(JSON.stringify(x)); return x; }, im = async (n) => { await p.evaluate(() => jeu.view.render(0.016)); await p.waitForTimeout(300); await shot(n); };
  await ev(() => { window.V = jeu.player.pos.constructor; if (jeu.player.state !== 'free') { jeu.player.getUp(); pas(80); }
    window.R = () => jeu.rencontre; window.et = () => ({ etape: R().etape, avec: R().avec?.p.id, but: document.querySelector('.but')?.textContent, faits: R().data });
    window.pres = (id) => { const n = jeu.npcs.get(id), P = jeu.player, a = n.facing; P.warp(new V(n.pos.x + Math.sin(a) * 2.2, n.pos.y + 0.05, n.pos.z + Math.cos(a) * 2.2), a + Math.PI); P.camYaw = a; P.camPitch = 0.1; return n; };
    window.ecris = (t) => { const n = R().avec ?? jeu.npcs.get('lena'); if (!jeu.chat.ouvert) jeu.chat.ouvre(n); const avant = jeu.chat.fil.children.length; jeu.chat.envoie(t); pas(3); return [...jeu.chat.fil.children].slice(-3).map((e) => e.textContent); };
    window.essai = (id, h) => { jeu.clock.minutes = Math.floor(jeu.clock.minutes / 1440) * 1440 + h * 60; jeu.npcs.sync(); pas(60); const n = jeu.npcs.get(id); for (let i = 0; i < 12 && !R().avec; i++) { pres(id); pas(20); } return { cache: n.hidden, lieu: n.place, ...et() }; };
    return 'prêt'; });
  await ev(() => essai('lena', 14.2)); await im('renc1');
  await ev(() => [ecris('oui salut'), ecris('tu fais quoi comme métier ?'), ecris('je joue et je me promène'), ecris('euh'), et()]); await im('renc2');
  await ev(() => [ecris('non pas maintenant'), et()]);
  await ev(() => { jeu.chat.ferme(); for (let i = 0; i < 10; i++) { pres('lena'); pas(20); } return ['même jour', et()]; });
  await ev(() => { jeu.clock.minutes += 1440; return ['lendemain', essai('lena', 14.2)]; });
  await ev(() => [ecris('salut'), ecris('des jeux'), ecris('oui avec plaisir'), et()]); await ev(() => { jeu.chat.ferme(); return et(); });
  for (let k = 0; k < 8; k++) { const r = await ev(() => { const n = R().avec; for (let i = 0; i < 40 && R().avec; i++) { const P = jeu.player, m = R().avec; if (m.pos.distanceTo(P.pos) > 3) P.warp(new V(m.pos.x - Math.sin(m.facing) * 2, m.pos.y + 0.05, m.pos.z - Math.cos(m.facing) * 2), m.facing); pas(10); } const q = n ?? jeu.npcs.get('lena'); return { x: +q.pos.x.toFixed(1), z: +q.pos.z.toFixed(1), rel: q.mem.relation, dits: R().dits, ...et() }; }); if (k === 1) await im('renc3'); if (!r.avec) break; }
  await im('renc4'); await p.waitForTimeout(15000);
  await ev(() => { pas(5); const m = jeu.tel.data.msgs.at(-1); jeu.save(); const s = Object.keys(localStorage).map((k) => localStorage[k]).find((v) => v.includes('rencontre')); return { msg: m?.de + ' ' + m?.txt, sauve: s && JSON.parse(s).rencontre, ordre: jeu.npcs.get('lena').order }; });
  await ev(() => { jeu.look = { ...jeu.look, avatar: 'Female_Perso' }; jeu.player.char.setLook(jeu.look); jeu.clock.minutes += 1440; const r = essai('noah', 14.2); return [r, ecris('oui'), ecris('je code'), ecris('ok')]; });
  await ev(() => { jeu.chat.ferme(); const n = R().avec; jeu.player.warp(new V(n.pos.x + 60, 0.1, n.pos.z), 0); pas(5); return ['parti loin', et(), !!n.order]; });
};
