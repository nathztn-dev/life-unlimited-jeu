// Les nouveaux habitants : chacun est là, on lui parle avec le bouton main, et les appartements du 2e étage sont ouverts.
module.exports = async ({ J, ok, photo, dort, sur }) => {
  await J(() => { jeu.player.getUp?.(); jeu.clock.minutes = 14 * 60; }); await dort(2000);
  for (const [id, nom] of [['jeanne', 'jeanne'], ['david', 'david'], ['aicha', 'aicha'], ['louis', 'louis'], ['oceane', 'superette'], ['bernard', 'boulangerie'], ['sami', 'mode'], ['agnes', 'resto'], ['julien', 'ecole'], ['rosa', 'hall']]) {
    const r = await J(async (id) => { const t = jeu.things.list.find((k) => k.id === 'voisin-bonjour-' + id), P = jeu.player, V = P.pos.constructor; let o = null;
      for (const a of [0, 1.57, -1.57, 3.14, 0.78, -0.78, 2.36, -2.36]) { const x = t.pos.x + Math.sin(a) * 1.3, z = t.pos.z + Math.cos(a) * 1.3, y = jeu.physics.groundY(x, z, t.pos.y - 0.4); if (y !== null && Math.abs(y - (t.pos.y - 1.2)) < 0.3) { o = [x, y + 0.05, z, a]; break; } }
      if (!o) return null; P.warp(new V(o[0], o[1], o[2]), 0); P.camYaw = o[3]; P.facing = o[3] + Math.PI; P.camPitch = 0.12; jeu.clock.minutes = 14 * 60; return [o.map((v) => +v.toFixed(1)), jeu.homes.inside(P.pos)]; }, id);
    await dort(1500); const l = await J(() => jeu.target?.label() ?? null); await photo(nom);
    let dit = null; if (l) { await J((id) => jeu.things.list.find((k) => k.id === 'voisin-bonjour-' + id).use(), id); await dort(500); dit = await J(() => [...document.querySelectorAll('.bubble')].map((b) => b.textContent).join(' / ')); if (id === 'jeanne') await photo('jeanne-parle'); }
    ok(id, !!r && !!dit, JSON.stringify([r, l, dit]));
  }
};
