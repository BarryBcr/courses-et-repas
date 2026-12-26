/** Coût d'un plat : au prorata de ce qu'on utilise, et rien plutôt qu'un chiffre faux. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { coutPlat, tarif } from '../partage/cout.js';
import { ING } from '../partage/ingredients.js';
import { RECETTES } from '../partage/recettes.js';
import { entre, hasard } from './hasard.js';

const vide = () => { const V = C.etatVide(); for (const m of ['a', 'b', 'c']) V.mag[m] = { n: m }; return V; }, prix = (V, m, i, p, k) => { V.prix[`${m}|${i}`] = { p, k, d: '2026-12-20', w: 'main' }; };
const r = { id: 'x', p: 2, i: [['pates', 200], ['pulpe', 400], ['huile', 20]] }, plein = () => { const V = vide(); prix(V, 'a', 'pates', 1, 500); prix(V, 'a', 'pulpe', 1.2, 400); prix(V, 'a', 'huile', 8, 1000); return V; }, proche = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} au lieu de ${b}`);

test('la part du paquet utilisée, pas le paquet entier', () => { const c = coutPlat(plein(), r, 2, tarif(plein(), 'a')); proche(c.total, .4 + 1.2 + .16); proche(c.personne, .88); assert.deepEqual(c.sans, []); });
test('proportionnel aux portions, sur toutes nos recettes', () => { for (let g = 1; g <= 50; g++) { const h = hasard(g), V = vide(); for (const i of Object.keys(ING)) prix(V, 'a', i, entre(h, 50, 900) / 100, ING[i].paquet); const u = tarif(V, 'a'); for (const x of RECETTES) { const un = coutPlat(V, x, 1, u), n = entre(h, 2, 9), c = coutPlat(V, x, n, u); assert.ok(un.total > 0); assert.ok(Math.abs(c.total - un.total * n) < 1e-6, x.id); assert.ok(Math.abs(c.personne - un.total) < 1e-6); } } });
test('un prix manquant : toléré pour une pincée, et nommé ; sinon aucun chiffre', () => {
  let V = plein(); delete V.prix['a|huile']; assert.equal(coutPlat(V, r, 2, tarif(V, 'a')), null, '1 sur 3 : trop');
  const epice = { ...r, i: [...r.i, ['curcuma', 3]] }; V = plein(); assert.deepEqual(coutPlat(V, epice, 2, tarif(V, 'a')).sans, ['curcuma']);
  const viande = { ...r, i: [...r.i, ['oignon', 100], ['boeuf', 300]] }; prix(V, 'a', 'oignon', 2, 1000); assert.equal(coutPlat(V, viande, 2, tarif(V, 'a')), null, 'la viande compte'); prix(V, 'a', 'boeuf', 5, 500); assert.ok(coutPlat(V, viande, 2, tarif(V, 'a')));
  assert.equal(coutPlat(V, { ...r, i: [...r.i, ['tortilla', 4]] }, 2, tarif(V, 'a')), null, 'des pièces sans poids connu'); assert.equal(coutPlat(V, { ...r, x: ['a', 'b'] }, 2, tarif(V, 'a')), null, 'trop d\'ingrédients hors catalogue'); assert.deepEqual(coutPlat(V, { ...r, x: ['sel'] }, 2, tarif(V, 'a')).x, ['sel']);
  assert.equal(coutPlat(vide(), r, 2, tarif(vide(), 'a')), null); assert.equal(coutPlat(V, r, 0, tarif(V, 'a')), null);
});
test('le magasin de l\'article d\'abord, sinon le médian des autres, jamais un magasin qu\'on a quitté', () => { const V = plein(); prix(V, 'b', 'pates', 2, 500); prix(V, 'c', 'pates', 3, 500); V.prix['parti|pates'] = { p: 99, k: 500 }; proche(tarif(V, 'a')('pates'), 1 / 500); V.achat.pates = 'c'; proche(tarif(V, 'a')('pates'), 3 / 500); delete V.achat.pates; delete V.prix['a|pates']; proche(tarif(V, 'a')('pates'), 2 / 500); delete V.mag.b; delete V.mag.c; assert.equal(tarif(V, 'a')('pates'), null); });
