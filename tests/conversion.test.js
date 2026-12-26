/** Recettes de la bibliothèque : conversion fidèle, et réparation de celles qu'une vieille page avait abîmées. */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import test from 'node:test';
import { MILIEU } from './milieu.js';
const L = [['Beef Stock', '1 L'], ['Onion', '1 large'], ['Ginger', '3cm piece'], ['Cinnamon Stick', '1'], ['Star Anise', '2'], ['Rice Noodles', '200g'], ['Fish Sauce', '1 tablespoon'], ['Salt', 'pinch']], brut = { idMeal: '53238', strMeal: 'Beef pho', strCategory: 'Beef', strCountry: 'Vietnam', strInstructions: 'step 1\r\nBoil the stock gently with the spices for half an hour, then strain.', strSource: 'https://www.exemple.org/pho', ...Object.fromEntries(L.flatMap(([n, v], k) => [[`strIngredient${k + 1}`, n], [`strMeasure${k + 1}`, v]])) };
mkdirSync(MILIEU.DONNEES, { recursive: true }); writeFileSync(`${MILIEU.DONNEES}/bibliotheque.json`, JSON.stringify({ quand: Date.now(), brut: { 53238: brut }, ajouts: { 53238: { fr: 'Pho au bœuf', de: 'Pho', p: 2, t: 40, s: 'ld' } } }));
const { convertir, reparations } = await import('../serveur/bibliotheque.js'), { etatVide } = await import('../partage/calcul.js'), { operation } = await import('../serveur/valider.js');

test('un pho garde tous ses ingrédients, aux bonnes quantités, avec la mesure d\'origine', () => {
  const r = convertir(brut, { p: 2 }); assert.deepEqual(Object.fromEntries(r.i), { bouillon: 2, oignon: 168, gingembre: 18, cannelle: 3, vermicelles: 200, nuocmam: 15 }); assert.deepEqual(r.x, ['2 Star Anise']); assert.deepEqual(r.base, ['salt']); assert.equal(r.o.bouillon, '1 L Beef Stock'); assert.equal(r.url, 'https://www.exemple.org/pho');
  assert.equal(r.i.length + r.x.length + r.base.length, L.length, 'un ingrédient a disparu'); assert.equal(convertir({ ...brut, strSource: 'javascript:alert(1)' }).url, undefined);
});
test('recette abîmée réparée sur place ; une recette saine ou à nous n\'est jamais touchée', () => {
  const E = etatVide(), mal = { n: 'Beef pho', s: 'ld', p: 4, t: 30, h: 'x', i: [['bouillon', 100], ['ail', 100], ['ail', 15]], img: '/photos/00000000000000000000000000000000.jpg' }; E.recs.a = mal; E.recs.b = { ...mal, n: 'Mon pho' }; E.recs.c = { ...mal, i: [['bouillon', 2], ['ail', 1]] };
  const ops = reparations(E); assert.deepEqual(ops.map(o => o[1]), ['a']); const v = operation(ops[0])[2]; assert.equal(v.n, 'Pho au bœuf'); assert.equal(v.p, 2); assert.equal(v.img, mal.img); assert.equal(v.i.length, 6); E.recs.a = v; assert.deepEqual(reparations(E), []);
});
