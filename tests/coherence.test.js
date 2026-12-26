/** Semaine cohérente, recherche par ingrédient, recettes changées à notre goût. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { plus } from '../partage/dates.js';
import { aFinir, chercherAvec, reconnus } from '../partage/depuis-ingredients.js';
import { ING } from '../partage/ingredients.js';
import { chez, ranger } from '../partage/maisons.js';
import { RECETTES } from '../partage/recettes.js';
import { principal } from '../partage/recommander.js';
import { examine } from '../partage/regimes.js';
import { completer } from '../partage/semaine.js';
import { appliquer } from '../partage/synchro.js';
import { alternatives, ecarts, enregistrer, equivalent, ingredientsApres } from '../partage/variantes.js';
import { operation } from '../serveur/valider.js';
import { entre, hasard, un } from './hasard.js';

const J = '2026-12-28', M = 'm1', vide = () => { const E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.gens = { a: { n: 'a', m: M }, b: { n: 'b', m: M } }; return E; };
const T = s => reconnus(C.etatVide(), s).termes;

test('la semaine proposée partage ses achats : liste nettement plus courte, sans tourner en rond', () => {
  let avec = 0, sans = 0, pire = 0; for (let g = 1; g <= 40; g++) for (const coherent of [true, false]) {
    const E = vide(), { ops } = completer(E, { maison: M, lundi: J, auj: J, gens: () => ['a', 'b'], alea: hasard(g), coherent }); appliquer(E, ranger(M, ops)); const n = Object.keys(C.calculer(chez(E, M), C.seanceTout(chez(E, M), J), J).buy).length; if (!coherent) { sans += n; continue; } avec += n;
    const p = {}; for (const [, , e] of ops) if (!e.de) { const x = principal(C.recette(E, e.r)); if (x) p[x] = (p[x] || 0) + 1; } pire = Math.max(pire, ...Object.values(p)); assert.equal(ops.length, 21);
  }
  assert.ok(avec < sans * .85, `${avec / 40} articles contre ${sans / 40}`); assert.ok(pire <= 6, `même plat principal ${pire} fois`);
});
test('« j\'ai des pommes de terre » : reconnu écrit, dicté, au singulier, avec une faute, en trois langues', () => {
  for (const s of ["j'ai des pommes de terre à la maison, j'aimerais finir mes pommes de terre", 'pomme de terre', 'bommes de terre', 'POMMES DE TERRE', 'potatoes', 'I have some potatoes left', 'Kartoffeln', 'ich habe noch Kartoffeln']) assert.deepEqual(T(s), [['pdt']], s);
  assert.deepEqual(T('des carottes et des œufs'), [['carotte'], ['oeuf']]); assert.deepEqual(T('pommes'), [['pomme']]); assert.ok(T('riz')[0].includes('riz')); assert.deepEqual(T('qu\'est-ce que je peux faire dans la semaine'), []);
  const L = chercherAvec(vide(), RECETTES, { texte: "j'ai des pommes de terre" }); assert.ok(L.length > 3); for (const x of L) assert.ok(x.r.i.some(y => y[0] === 'pdt') || x.titre);
});
test('chaque aliment se retrouve par son nom, et les recettes trouvées le contiennent', () => {
  const E = vide(); for (const [i, g] of Object.entries(ING)) if (g.rayon !== 'maison') for (const n of g.n) assert.ok(T(n).some(L => L.includes(i)), `${n} : ${JSON.stringify(T(n))}`);
  for (let g = 1; g <= 200; g++) { const r = hasard(g), ids = [un(r, RECETTES).i[0][0], un(r, RECETTES).i[0][0]], L = chercherAvec(E, RECETTES, { ids }); assert.equal(L.length, RECETTES.filter(x => x.i.some(y => ids.includes(y[0]))).length); for (let k = 1; k < L.length; k++) assert.ok(L[k - 1].n >= L[k].n); }
});
test('à finir : le plus pressé d\'abord, jamais du périmé', () => { const E = vide(); for (const [k, i, exp, gel] of [['a', 'pdt', plus(J, 9)], ['b', 'tomate', plus(J, 2)], ['c', 'poulet', plus(J, 90), 1], ['d', 'salade', plus(J, -1)]]) E.pan[`${M}~${k}`] = { i, q: 100, exp, ...(gel ? { gel } : {}) }; assert.deepEqual(aFinir(chez(E, M), J), ['tomate', 'pdt', 'poulet']); });

test('yaourt grec et miel, sans granola : notre version remplace l\'originale, et l\'effacer la fait revenir', () => {
  const E = vide(); E.plan[`${M}~${plus(J, 1)}|m`] = { r: 'granola' }; E.plan[`${M}~${plus(J, -3)}|m`] = { r: 'granola' }; const o = C.recette(E, 'granola');
  let ops = enregistrer(E, o, { i: ingredientsApres(E, o, { retire: 'yaourt', par: 'yaourtgrec' }) }, { auj: J, neuf: 'r1' }); appliquer(E, ops.map(operation)); const v = C.recette(E, 'r1'); assert.deepEqual(v.i[0], ['yaourtgrec', 300]); assert.deepEqual(v.n, o.n);
  appliquer(E, enregistrer(E, v, { i: ingredientsApres(E, v, { retire: 'granola' }) }, { auj: J }).map(operation)); assert.deepEqual(C.recette(E, 'r1').i.map(x => x[0]), ['yaourtgrec', 'miel']); assert.deepEqual(ecarts(C.recette(E, 'r1')), { ote: ['yaourt', 'granola'], mis: ['yaourtgrec'], dose: [] });
  assert.equal(E.plan[`${M}~${plus(J, 1)}|m`].r, 'r1'); assert.equal(E.plan[`${M}~${plus(J, -3)}|m`].r, 'granola'); assert.ok(!C.recettes(E).some(r => r.id === 'granola')); assert.equal(C.calculer(chez(E, M), C.seanceTout(chez(E, M), J), J).tot.granola, undefined);
  delete E.recs.r1; assert.ok(C.recettes(E).some(r => r.id === 'granola'));
});
test('mille changements au hasard : jamais de doublon, de quantité fausse ni de recette vide', () => { const E = vide(), I = Object.keys(ING).filter(i => ING[i].rayon !== 'maison'); for (let g = 1; g <= 1000; g++) {
  const r = hasard(g), o = un(r, RECETTES), retire = r() < .7 ? un(r, o.i)[0] : undefined, A = retire ? alternatives(o, retire) : [], par = !retire || r() < .7 ? (A.length && r() < .7 ? un(r, A) : un(r, I)) : undefined, L = ingredientsApres(E, o, { retire, par }); if (!L) { assert.ok(!par && o.i.length === 1); continue; }
  assert.equal(new Set(L.map(x => x[0])).size, L.length); if (retire && retire !== par) assert.ok(!L.some(x => x[0] === retire)); if (par) assert.ok(L.some(x => x[0] === par)); for (const [i, q] of L) assert.ok(q > 0 && Number.isFinite(q), i); for (const x of o.i) if (x[0] !== retire && x[0] !== par) assert.deepEqual(L.find(y => y[0] === x[0]), x); operation(['recs', 'r1', { de: o.id, s: o.s, t: o.t, p: o.p, i: L }]);
} assert.equal(equivalent(E, C.recette(E, 'granola'), 'yaourt', 'yaourtgrec'), 300); });
test('tout ingrédient du catalogue est examiné pour les restrictions', () => { for (const i of Object.keys(ING)) if (ING[i].rayon !== 'maison') assert.ok(examine(i), i); });
test('pour finir un aliment, le plat qui en utilise le plus passe devant', () => { const L = chercherAvec(vide(), RECETTES, { ids: ['pdt'] }), u = x => x.r.i.find(y => y[0] === 'pdt')[1] / x.r.p; assert.ok(u(L[0]) >= u(L.at(-1)) && u(L[0]) === Math.max(...L.map(u))); });
