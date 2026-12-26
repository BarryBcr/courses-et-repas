/** Restrictions alimentaires : jamais « ok » à tort. Les attentes sont écrites à la main, depuis la composition réelle des aliments, pas depuis le code. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { etatVide } from '../partage/calcul.js';
import { ING } from '../partage/ingredients.js';
import { RECETTES } from '../partage/recettes.js';
import { FAMILLES, examine, signature, statut, interdits, verdict } from '../partage/regimes.js';
import { entre, hasard, un } from './hasard.js';

const J = '2027-01-10', cuisine = Object.keys(ING).filter(i => ING[i].rayon !== 'maison'), cles = [...cuisine, ...Object.keys(FAMILLES).map(f => `f_${f}`)], RANG = { ok: 0, verif: 1, non: 2 };
const avec = (...L) => { const E = etatVide(); for (const k of L) E.regime[`a|${k}`] = { v: 2 }; return E; }, dit = (E, r, j = J) => verdict(E, 'a', r, j).v, fixe = id => RECETTES.find(r => r.id === id);
const cas = f => { for (let g = 1; g <= 500; g++) try { f(hasard(g)); } catch (e) { e.message = `graine ${g} : ${e.message}`; throw e; } };
const alea = (r, own = {}) => ({ id: 'z', own: 1, n: 'Plat du soir', h: '', p: 2, i: Array.from({ length: entre(r, 1, 6) }, () => [un(r, cuisine), 10]), ...own });

test('tableau écrit à la main : aliment, interdit, réponse attendue', () => {
  for (const [id, x, v] of [['pain', 'f_gluten', 'non'], ['semoule', 'f_gluten', 'non'], ['soja', 'f_gluten', 'non'], ['avoine', 'f_gluten', 'non'], ['bouillon', 'f_gluten', 'verif'], ['riz', 'f_gluten', 'ok'], ['quinoa', 'f_gluten', 'ok'], ['beurre', 'f_lait', 'non'], ['feta', 'f_lait', 'non'], ['coco', 'f_lait', 'ok'], ['pain', 'f_lait', 'verif'], ['bouillon', 'oignon', 'verif'], ['curry', 'ail', 'verif'], ['epices', 'poivron', 'non'], ['paprika', 'poivron', 'non'], ['cumin', 'poivron', 'ok'], ['amande', 'f_noix', 'non'], ['raisinsec', 'f_noix', 'ok'], ['pulpe', 'tomate', 'non'], ['saumon', 'f_poisson', 'non'], ['saumon', 'f_viande', 'ok'], ['crevettes', 'f_crustaces', 'non'], ['secs', 'f_noix', 'non'], ['secs', 'f_arachide', 'verif'], ['granola', 'f_noix', 'verif'], ['nouilles', 'f_oeuf', 'non'], ['pates', 'f_oeuf', 'verif'], ['steak', 'boeuf', 'non'], ['petitspois', 'f_legumineuses', 'non'], ['legumes', 'petitspois', 'verif'], ['soja', 'f_soja', 'non'], ['curry', 'f_piquant', 'verif'], ['poulet', 'f_porc', 'ok'], ['bouillon', 'f_porc', 'verif'], ['tomate', 'oignon', 'ok']]) { const E = avec(x); assert.equal(statut(E, interdits(E, 'a', J), id), v, `${id} pour qui évite ${x}`); }
});
test('chaque aliment du catalogue a été examiné', () => assert.deepEqual(cuisine.filter(i => !examine(i)), []));
test('un interdit présent dans la recette donne toujours non', () => cas(r => { const x = alea(r), k = un(r, x.i)[0]; assert.equal(dit(avec(k), x), 'non'); }));
test('ingrédient inconnu, créé sans précision, ou non reconnu : jamais ok', () => cas(r => {
  const k = un(r, cles), E = avec(k), base = alea(r); E.ings.x1 = { n: 'Sauce mystère', rayon: 'dry', u: 'g' };
  for (const x of [{ ...base, i: [...base.i, ['x1', 5]] }, { ...base, i: [...base.i, ['parti', 5]] }, { ...base, x: ['1 cuillère de garum'] }]) assert.notEqual(dit(E, x), 'ok');
}));
test('ajouter une restriction ou un ingrédient n\'améliore jamais la réponse', () => cas(r => {
  const x = alea(r), L = Array.from({ length: 3 }, () => un(r, cles)), a = RANG[dit(avec(...L), x)]; assert.ok(RANG[dit(avec(...L, un(r, cles)), x)] >= a); assert.ok(RANG[dit(avec(...L), { ...x, i: [...x.i, [un(r, cuisine), 5]] })] >= a);
}));
test('aliment nommé seulement dans la préparation : à vérifier', () => {
  const r = { id: 'z', own: 1, n: 'Riz du soir', p: 2, i: [['riz', 100], ['coco', 100]] };
  for (const [k, h] of [['ail', 'Ajouter deux gousses d\'ail.'], ['f_lait', 'Finir avec une noix de beurre.'], ['f_lait', 'Add a splash of milk.'], ['f_oeuf', 'Zwei Eier unterrühren.'], ['oignon', 'Faire revenir les oignons.'], ['f_arachide', 'Parsemer de cacahuètes.'], ['f_gluten', 'Lier avec un peu de farine.'], ['f_poisson', 'Un trait de nuoc-mâm.']]) assert.equal(dit(avec(k), { ...r, h }), 'verif', `${k} : ${h}`);
  assert.equal(dit(avec('f_lait'), { ...r, h: 'Verser le lait de coco. Pour in the coconut milk. Kokosmilch zugeben.' }), 'ok'); assert.equal(dit(avec('ail'), { ...r, h: 'Laisser travailler le bouillon.' }), 'ok');
});
test('« pas en ce moment » tombe après sa date, « jamais » reste', () => { const E = etatVide(); E.regime['a|oignon'] = { v: 1, j: J }; const r = fixe('pates'); assert.equal(dit(E, r, J), 'non'); assert.equal(dit(E, r, '2027-01-11'), 'ok'); E.regime['a|oignon'] = { v: 2, j: J }; assert.equal(dit(E, r, '2027-01-11'), 'non'); assert.equal(verdict(E, 'b', r, J).v, 'ok'); });
test('une vérification tombe si une restriction s\'ajoute ou si la recette change', () => {
  const E = avec('f_celeri'), r = { id: 'z', own: 1, n: 'Soupe', h: '', p: 2, i: [['carotte', 100], ['bouillon', 1]] }; assert.equal(dit(E, r), 'verif'); E.regime['a|bouillon'] = { v: 0, pour: ['f_celeri'] }; assert.equal(dit(E, r), 'ok'); E.regime['a|f_gluten'] = { v: 2 }; assert.equal(dit(E, r), 'verif'); delete E.regime['a|f_gluten']; delete E.regime['a|bouillon'];
  E.regime['a|r_z'] = { v: 0, pour: ['f_celeri'], s: signature(r) }; assert.equal(dit(E, r), 'ok'); assert.equal(dit(E, { ...r, i: [...r.i, ['curry', 1]] }), 'verif'); E.regime['a|carotte'] = { v: 2 }; assert.equal(dit(E, r), 'non');
});
test('ingrédient remplacé exprès : son nom dans la préparation ne compte plus, les autres si', () => { const r = { id: 'z', own: 1, n: 'Penne', h: 'Faire revenir oignon et ail.', p: 2, i: [['pates', 100]], sans: ['oignon'] }; assert.equal(dit(avec('oignon'), r), 'ok'); assert.equal(dit(avec('ail'), r), 'verif'); });
