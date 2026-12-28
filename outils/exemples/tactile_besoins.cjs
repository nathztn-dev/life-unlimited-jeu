// Besoins : aide au toucher d'une barre, fatigue, crises, frigo, sommeil.
module.exports = async ({ p: page, ok, dort: wait, photo: shot, sur }) => {
  const set = (v) => page.evaluate((v) => Object.entries(v).forEach(([k, x]) => jeu.needs.set(k, x)), v);
  const n = (k) => page.evaluate((k) => Math.round(jeu.needs.get(k)), k);
  await set({ energie: 20, faim: 25, vessie: 80, hygiene: 80, social: 50, plaisir: 50 }); await wait(1500);
  await shot('besoins-bas');
  await sur('.needs .need:nth-child(2)'); await wait(400); await shot('besoins-aide');
  ok('aide au toucher', await page.isVisible('.aide-besoin'), await page.textContent('.aide-besoin'));
  await sur('.aide-besoin button:first-of-type'); await wait(300);
  ok('GPS posé', await page.evaluate(() => jeu.carte.suivi?.nom === 'Chez toi'));
  ok('pas de course', await page.evaluate(() => !jeu.besoins.peutCourir && jeu.besoins.vitesse < 1));
  await page.evaluate(() => jeu.things.list.find((t) => t.id === 'frigo').use()); await wait(900);
  await page.evaluate(() => jeu.things.list.find((t) => t.id === 'frigo').use()); await wait(300);
  ok('frigo nourrit', (await n('faim')) >= 99, await n('faim'));
  await page.evaluate(() => jeu.sleep()); await wait(2600);
  ok('dormir remplit', (await n('energie')) >= 99, await n('energie'));
  await set({ vessie: 0 }); await wait(1500);
  ok('accident', (await n('hygiene')) === 0 && await page.evaluate(() => jeu.besoins.aChanger && !!jeu.besoins.refusTravail));
  await page.evaluate(() => { jeu.player.stand(); jeu.besoins.repos = 0; }); await set({ energie: 0, vessie: 90 }); await wait(4000);
  ok('s’endort', (await n('energie')) >= 40, await n('energie'));
  await set({ faim: 0 }); await page.evaluate(() => (jeu.besoins.repos = 0)); await wait(4000);
  ok('malaise', (await n('faim')) >= 35, await n('faim'));
};
