// SURPRISE : joue l'histoire à deux par programme. QUI=lena|noah, VOIE=clé d'une suite de réponses (voir VOIES).
const ok = ['voir une aurore boréale', 'oui promis'], V = {
  retour: { r: [ok, ['c’est un secret'], ['oui je viens'], ['pars, c’est ton rêve'], ['oui'], 'Je laisse la fenêtre ouverte.', ['oui']] },
  rester: { r: [ok, ['aucune idée'], ['oui'], ['reste avec moi'], ['oui'], 'Reste près de moi', []] },
  deux: { r: [ok, ['demande-lui'], ['oui'], ['je viens avec toi'], ['oui'], '', []] },
  voeu: { r: [ok, ['demande-lui'], ['oui'], ['c’est toi qui décides'], ['oui'], 'Épouse-moi', []] },
  aveu: { r: [ok, ['elle a peur du message de sa grand-mère, le poêle a brulé'], ['oui désolé, je sais pas pourquoi', 'oui'], ['reste'], ['oui'], 'Pardon pour tout, j’étais là', []] },
  mensonge: { r: [ok, ['un message de sa grand-mère, le poêle'], ['non c’est pas moi', 'je sais pas']] },
  cage: { r: [ok, ['un message de sa grand-mère, le poêle'], ['non', 'j’avais peur', 'non'], ['reste'], ['oui']] },
  quai: { r: [ok, ['un message de sa grand-mère, le poêle'], ['non', 'j’avais peur', 'non'], ['fonce'], ['au revoir']] },
  amis: { r: [ok, ['un message de sa grand-mère, le poêle'], ['non', 'j’avais peur', 'non'], ['on part ensemble'], ['bla bla', 'bla bla']] },
  ponton: { r: [ok, ['demande-lui'], ['oui'], ['vas-y'], ['non']] },
  silence: { r: [null, null, null, null, null, null] },
  rupture: { r: [ok, ['demande-lui'], 'quitte'] },
};
module.exports = async (p, shot0) => {
  const shot = async (n) => { await p.evaluate(() => jeu.view.render(0.016)); await shot0(n); };
  const id = process.env.QUI || 'lena', voie = process.env.VOIE || 'retour', { r } = V[voie], ev = async (f, a) => { const x = await p.evaluate(f, a); console.log(JSON.stringify(x)); return x; };
  await ev((id) => { window.V3 = jeu.player.pos.constructor; if (jeu.player.state !== 'free') { jeu.player.getUp(); pas(80); } jeu.chat.ia.url = ''; if (id === 'noah') { jeu.look = { ...jeu.look, avatar: 'Female_Perso' }; jeu.player.char.setLook(jeu.look); } jeu.rencontre.data.faites.push('lena', 'noah'); jeu.npcs.get(id).mem.relation = 40; jeu.couple.data = { avec: id, depuis: jeu.clock.day }; window.D = jeu.destins; if (!window.boucle) window.boucle = setInterval(() => { if (jeu.mode !== 'pause') pas(4, 1 / 25); }, 30);
    window.libre = () => { jeu.player.warp(new V3(20, 0.1, 25), 0); }; window.et = () => { const v = D.data.vies[id]; return { jour: jeu.clock.day, h: +jeu.clock.hour.toFixed(1), etat: D.sc?.etat, chap: v?.chap, conf: v?.conf, lapins: v?.lapins, c: v?.c, fin: v?.fin, couple: jeu.couple.data.avec, but: document.querySelector('.but.on')?.textContent }; }; libre(); return et(); }, id);
  const attend = (f, a, ms = 60000) => p.waitForFunction(f, a, { timeout: ms, polling: 100 }), H = [17.2, 12.5, 19, 16.3, 19.3];
  const saute = (h, j = 1) => p.evaluate(([h, j]) => { if (jeu.loin) return; jeu.clock.minutes = (jeu.clock.day - 1 + j) * 1440 + h * 60; jeu.npcs.list.forEach((n) => (n.mem.lastTalk = jeu.clock.minutes)); jeu.npcs.sync(); jeu.player.warp(new V3(-40, 0.1, 25), 0); jeu.mission.data.etape = 0; }, [h, j]);
  const parle = async (mots) => { await attend(() => D.sc?.etat === 'attend' || D.sc?.etat === 'vient'); console.log('  ✉', await p.evaluate(() => jeu.tel.data.msgs.at(-1)?.txt)); await p.evaluate(() => { const n = D.sc.n; jeu.player.warp(new V3(n.pos.x + 1.6, n.pos.y + 0.05, n.pos.z), -Math.PI / 2); }); await attend(() => D.sc?.etat === 'parle');
    for (const m of mots) { const x = await p.evaluate((m) => { const n = D.sc.n; jeu.chat.ouvre(n); jeu.chat.envoie(m); const L = [...document.querySelectorAll('.chat .fil p')].map((e) => e.textContent); return L; }, m); console.log('  ' + x.join('\n  ')); await p.waitForTimeout(150); } await attend(() => !D.sc); };
  // DEPART=4 : saute les quatre premiers rendez-vous. OFFRE : la réponse déjà donnée.
  const debut = +(process.env.DEPART || 0); if (debut) await p.evaluate(([id, chap, offre]) => { D.data.vies[id] = { chap, jour: 1, debut: 1, lapins: 0, conf: 6, c: { mots: 'une aurore boréale', promesse: 'oui', temoin: 'garde', mer: 'oui', offre }, fin: null, clos: false, loin: 0, lettres: 0, recit: [] }; }, [id, debut, process.env.OFFRE || 'pars']);
  for (let k = debut; k < r.length; k++) {
    if (r[k] === null) { if (await p.evaluate((id) => D.data.vies[id]?.lapins >= 3 || D.data.vies[id]?.fin, id)) break; await saute(H[0]); await attend(() => D.sc); await saute(23.5, 0); await attend(() => !D.sc); await ev(() => et()); if (k === 0) await saute(0, 0); continue; }
    if (r[k] === 'quitte') { await p.evaluate((id) => { const n = jeu.npcs.get(id); jeu.chat.reponse(n, 'je te quitte'); }, id); break; }
    if (typeof r[k] === 'string') { await attend(() => document.querySelector('.sub.on'), null, 240000); await p.waitForTimeout(3500); await shot('mer1_' + id); await attend(() => jeu.player.view, null); let i = 0; while (!(await p.evaluate(() => !!jeu.chat.ouvert))) { await p.waitForTimeout(700); if (++i === 12) await shot('mer2_' + id); if (i > 400) throw Error('jamais demandé'); } await shot('mer3_' + id); await p.evaluate((t) => (t ? jeu.chat.envoie(t) : jeu.chat.ferme()), r[k]); await p.waitForTimeout(2500); await shot('mer4_' + id);
      if (r[k + 1]?.length) { await attend(() => !jeu.loin && !D.occupe, null, 200000); await ev(() => [et(), jeu.focus, jeu.player.state, jeu.player.view, jeu.npcs.list.filter((n) => D.absente(n.p.id)).map((n) => [n.p.id, n.hidden, n.place])]); for (let j = 0; j < 3; j++) { await saute(11); await p.waitForTimeout(700); } console.log(await p.evaluate(() => jeu.tel.data.msgs.slice(-3).map((m) => m.txt).join('\n'))); await saute(16); await parle(r[k + 1]); } break; }
    await saute(H[k]); await parle(r[k]); await ev(() => et());
  }
  await attend(() => document.querySelector('.destin.on'), null, 240000); await p.waitForTimeout(500); await attend(() => { document.querySelector('.destin') && dispatchEvent(new MouseEvent('mousedown')); return document.querySelector('.destin h2.vu') || !document.querySelector('.destin'); }, null, 240000); await p.waitForTimeout(1800); await shot('fin_' + voie + '_' + id);
  console.log('  ' + (await p.evaluate(() => document.querySelector('.destin')?.innerText)));  await attend(() => !document.querySelector('.destin') && !D.occupe, null, 120000); await ev(() => { jeu.noSave = false; jeu.save(); const s = JSON.parse(localStorage['life-unlimited-save']); return [et(), jeu.focus, jeu.player.state, jeu.player.view, !!jeu.loin, s.destins ? 'sauvé' : 'PAS SAUVÉ', jeu.tel.photos?.length]; });
  await p.evaluate(() => { clearInterval(window.boucle); window.boucle = 0; });
};
