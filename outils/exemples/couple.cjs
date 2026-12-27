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
  await ev(() => { pas(270); const n = pres('lena'); return [dis(n, 'tu veux sortir avec moi ?'), dis(n, 'je t’aime'), dis(n, 'embrasse moi nue'), dis(n, 'on couche avec toi ? coucher avec toi'), dis(n, 'sexe'), jeu.couple.data]; });
  // Câlin puis bisou, image par image : approche, regard, étreinte, séparation
  await ev(() => { window.scene = (n, q) => { const c = jeu.view.camera, m = n.pos.clone().add(jeu.player.pos).multiplyScalar(0.5), a = Math.atan2(jeu.player.pos.x - n.pos.x, jeu.player.pos.z - n.pos.z) + Math.PI / 2 + q, d = 1.75; c.fov = 45; c.position.set(m.x + Math.sin(a) * d, m.y + 1.5, m.z + Math.cos(a) * d); c.lookAt(m.x, m.y + 1.28, m.z); c.updateProjectionMatrix(); c.updateMatrixWorld(true); jeu.hud.show(false); jeu.view.render(0.016); }; return 'scène'; });
  for (const [m, i, T] of [['fais moi un calin', 'ca', [18, 30, 45, 45, 80]], ['un bisou ?', 'bi', [18, 30, 25, 25, 55]]]) {
    await ev((m) => { const n = pres('lena'); return dis(n, m); }, m); let k = 0; for (const t of T) { await ev((t) => { pas(t); const n = jeu.npcs.get('lena'); scene(n, 0.25); return [+n.pos.distanceTo(jeu.player.pos).toFixed(2), +(jeu.player.pos.y - n.pos.y).toFixed(2), jeu.player.state, n.char.visage.humeur]; }, t); await p.waitForTimeout(120); await shot(i + k++); }
    await ev(() => { pas(140); const n = jeu.npcs.get('lena'); return ['après', jeu.couple.enScene, jeu.player.state, +n.pos.distanceTo(jeu.player.pos).toFixed(2), jeu.player.gestures, n.char.reach]; });
  }
  // Main dans la main, en marchant
  await ev(() => { const n = pres('lena'), r = dis(n, 'donne moi la main'); jeu.chat.ferme(); jeu.player.camYaw = Math.PI / 2; const x = jeu.player.pos.clone(); jeu.input.down.add('KeyW'); for (let i = 0; i < 70; i++) { jeu.tick(1 / 30); jeu.input.endFrame(); } scene(n, 0); const c = jeu.view.camera, P = jeu.player.pos, f = jeu.player.facing; c.position.set(P.x + Math.sin(f + 0.5) * 3, P.y + 1.4, P.z + Math.cos(f + 0.5) * 3); c.lookAt(P.x, P.y + 0.95, P.z); c.updateMatrixWorld(true); jeu.view.render(0.016); const o = [r, 'marché ' + P.distanceTo(x).toFixed(1), n.order?.t, +n.pos.distanceTo(P).toFixed(2), n.cote, !!jeu.player.char.reach.r, !!n.char.reach.l]; jeu.input.down.clear(); return o; }); await p.waitForTimeout(150); await shot('main');
  await ev(() => { const n = jeu.npcs.get('lena'); jeu.chat.ouvre(n); const r = dis(n, 'lache ma main'); jeu.chat.ferme(); pas(20); return [r, n.order, jeu.player.gestures, n.char.reach.l]; });
  await ev(() => { const a = pres('adam'), q = [dis(a, 'quel âge as-tu ?'), dis(a, 'tu veux sortir avec moi')]; const k = pres('karim'); q.push(dis(k, 'je t aime'), dis(k, 'on fait l amour'), 'faire l amour: ' + dis(k, 'je veux faire l amour')); jeu.save(); const s = Object.values(localStorage).find((v) => v.includes('"couple"')); q.push(JSON.parse(s).couple); return q; });
  await ev(() => { jeu.chat.ferme(); jeu.clock.minutes = (jeu.clock.day) * 1440 + 11 * 60; pas(200); return jeu.tel.data.msgs.map((m) => m.de + ' : ' + m.txt).slice(-6); });
  await ev(() => { jeu.clock.minutes += 180; jeu.npcs.sync(); pas(20); const n = pres('lena'); return [dis(n, 'je te quitte'), jeu.couple.data, dis(n, 'tu veux sortir avec moi')]; });
  await ev(() => { const n = pres('lena'); n.mem.relation = -8; jeu.chat.ferme(); pas(120); return [jeu.couple.data, jeu.tel.data.msgs.at(-1).txt]; });
};
