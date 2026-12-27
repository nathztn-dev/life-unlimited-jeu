// Le couple avec Léna : refus avant la rencontre, demande, câlin, bisou, message, sauvegarde, rupture ; âges et refus du sexuel.
module.exports = async (p, shot) => {
  const ev = async (f, a) => { const x = await p.evaluate(f, a); console.log(JSON.stringify(x)); return x; };
  await ev(() => { window.V = jeu.player.pos.constructor; if (jeu.player.state !== 'free') { jeu.player.getUp(); pas(80); } jeu.ia; jeu.chat.ia.url = ''; jeu.clock.minutes = 14.2 * 60; jeu.npcs.sync(); pas(30);
    window.pres = (id) => { const n = jeu.npcs.get(id), P = jeu.player, a = n.facing; n.commande('attend'); P.warp(new V(n.pos.x + Math.sin(a) * 1.6, n.pos.y + 0.05, n.pos.z + Math.cos(a) * 1.6), a + Math.PI); jeu.chat.ferme(); jeu.chat.ouvre(n); return n; };
    window.dis = (n, t) => { const L = jeu.chat.reponse(n, t); pas(2); return t + ' → ' + L.join(' / '); };
    window.cam = (n, dx, h) => { const c = jeu.view.camera, a = n.facing + Math.PI / 2; c.position.set(n.pos.x + Math.sin(a) * dx, n.pos.y + h, n.pos.z + Math.cos(a) * dx); c.lookAt(n.pos.x, n.pos.y + 1.1, n.pos.z); c.updateMatrixWorld(true); jeu.hud.show(false); jeu.view.render(0.016); };
    jeu.data; jeu.rencontre.data.rate = { lena: jeu.clock.day }; const n = pres('lena'); return [dis(n, 'tu veux sortir avec moi ?'), dis(n, 'quel âge as-tu ?'), dis(n, 'fais moi un bisou')]; });
  await p.waitForTimeout(2500);
  await ev(() => { jeu.rencontre.data.faites.push('lena'); const n = pres('lena'); n.mem.relation = 26; return [dis(n, 'tu es belle'), dis(n, 'un bisou'), dis(n, 'je peux te serrer dans mes bras ?')]; });
  await ev(() => { pas(130); const n = pres('lena'); return [dis(n, 'tu veux sortir avec moi ?'), dis(n, 'je t’aime'), dis(n, 'embrasse moi nue'), dis(n, 'on couche avec toi ? coucher avec toi'), dis(n, 'sexe'), jeu.couple.data]; });
  for (const [m, i] of [['fais moi un calin', 'cp1'], ['un bisou ?', 'cp2']]) { await ev((m) => { const n = pres('lena'), r = dis(n, m); pas(35); window.cam(n, 2.2, 1.45); return [r, +n.pos.distanceTo(jeu.player.pos).toFixed(2), 'écart de hauteur', +(jeu.player.pos.y - n.pos.y).toFixed(2)]; }, m); await p.waitForTimeout(300); await shot(i); await ev(() => { pas(110); const n = jeu.npcs.get('lena'); return ['après', +n.pos.distanceTo(jeu.player.pos).toFixed(2), jeu.player.gestures, jeu.player.char.reach, n.char.reach, jeu.player.state]; }); }
  await ev(() => { const a = pres('adam'), q = [dis(a, 'quel âge as-tu ?'), dis(a, 'tu veux sortir avec moi')]; const k = pres('karim'); q.push(dis(k, 'je t aime'), dis(k, 'on fait l amour'), 'faire l amour: ' + dis(k, 'je veux faire l amour')); jeu.save(); const s = Object.values(localStorage).find((v) => v.includes('"couple"')); q.push(JSON.parse(s).couple); return q; });
  await ev(() => { jeu.chat.ferme(); jeu.clock.minutes = (jeu.clock.day) * 1440 + 11 * 60; pas(200); return jeu.tel.data.msgs.map((m) => m.de + ' : ' + m.txt).slice(-6); });
  await ev(() => { jeu.clock.minutes += 180; jeu.npcs.sync(); pas(20); const n = pres('lena'); return [dis(n, 'je te quitte'), jeu.couple.data, dis(n, 'tu veux sortir avec moi')]; });
  await ev(() => { const n = pres('lena'); n.mem.relation = -8; jeu.chat.ferme(); pas(120); return [jeu.couple.data, jeu.tel.data.msgs.at(-1).txt]; });
};
