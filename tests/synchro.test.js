/** Deux téléphones, un réseau capricieux : quoi qu'il arrive, tout le monde finit avec le même état que le serveur. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { etatVide } from '../partage/calcul.js';
import { appliquer, differences, integrer } from '../partage/synchro.js';
import { entre, hasard, un } from './hasard.js';

function serveur() { const kv = new Map(); let rev = 0; return { ecrire(ops) { rev++; for (const [c, k, v] of ops) kv.set(`${c}|${k}`, { op: [c, k, v], rev }); }, depuis: r => ({ rev, ops: [...kv.values()].filter(x => x.rev > r).map(x => structuredClone(x.op)) }), etat() { return appliquer(etatVide(), [...kv.values()].map(x => structuredClone(x.op))); } }; }
const telephone = () => ({ base: etatVide(), E: etatVide(), rev: 0 });
function echanger(S, t, r, panne) {
  const ops = structuredClone(differences(t.base, t.E)); if (r && r() < panne) return;
  if (ops.length) S.ecrire(ops); if (r && r() < panne) return; /* écrit au serveur mais réponse perdue : l'envoi sera rejoué */
  const rep = S.depuis(t.rev); if (r && r() < .3) t.E.cart[`x|${entre(r, 0, 5)}`] = 1; /* l'utilisateur coche pendant l'attente */
  appliquer(t.base, ops); integrer(t.base, t.E, rep.ops); t.rev = rep.rev;
}
test('convergence malgré les pannes, sans perdre une modification isolée', () => {
  for (let g = 1; g <= 500; g++) {
    const r = hasard(g), S = serveur(), T = [telephone(), telephone()];
    for (let i = 0; i < 60; i++) { const t = un(r, T), k = `k${entre(r, 0, 8)}`; if (r() < .5) { if (r() < .3) delete t.E.extra[k]; else t.E.extra[k] = entre(r, 1, 9); } else echanger(S, t, r, .3); }
    T[0].E.like.seul0 = 1; T[1].E.like.seul1 = -1;
    for (let i = 0; i < 3; i++) T.forEach(t => echanger(S, t));
    assert.deepEqual(T[0].E, T[1].E, `graine ${g}`); assert.deepEqual(T[0].E, S.etat(), `graine ${g}`); assert.equal(T[1].E.like.seul0, 1); assert.equal(T[0].E.like.seul1, -1); assert.equal(differences(T[0].base, T[0].E).length, 0);
  }
});
test('une saisie faite pendant l\'attente survit à la réponse du serveur, même sur la même clé', () => {
  const base = etatVide(), E = etatVide(); base.extra.riz = E.extra.riz = 1;
  E.extra.riz = 5; integrer(base, E, [['extra', 'riz', 2], ['extra', 'lait', 3]]);
  assert.equal(E.extra.riz, 5); assert.equal(E.extra.lait, 3); assert.deepEqual(differences(base, E), [['extra', 'riz', 5]]);
});
