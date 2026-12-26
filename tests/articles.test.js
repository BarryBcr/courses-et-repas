/** Ajouter un article à la liste : aliments, envies et produits pour la maison. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { menager, trouverArticle } from '../partage/articles.js';
import { ING, reconnaitre } from '../partage/ingredients.js';
import { appliquer } from '../partage/synchro.js';
import { chez, ranger } from '../partage/maisons.js';

test('les produits de la maison sont reconnus, même dits autrement', () => { const E = C.etatVide(); for (const [s, i] of [['PQ', 'papiertoilette'], ['sopalin', 'essuietout'], ['éponge', 'eponges'], ['Lessive', 'lessive'], ['Klopapier', 'papiertoilette'], ['lait', 'lait'], ['oeufs', 'oeuf']]) assert.equal(trouverArticle(E, s), i, s); for (const [i, g] of Object.entries(ING)) for (const n of g.n) assert.ok(trouverArticle(E, n), `${i} ${n}`); assert.equal(trouverArticle(E, 'chocolat au lait'), null); });
test('un produit inconnu va au bon rayon', () => { for (const s of ['Eau de javel', 'Piles AA', 'Ampoules', 'couches taille 4', 'Adoucissant', 'Glühbirne', 'batteries', 'papier alu', 'litière']) assert.ok(menager(s), s); for (const s of ['Chips', 'Chocolat', 'Limonade', 'Kekse', 'Eis', 'glace vanille', 'Käsekuchen', 'cookies', 'saucisson', 'compote']) assert.ok(!menager(s), s); });
test('un produit de la maison ajouté est à acheter, puis quitte la liste une fois payé', () => { const E = C.etatVide(), J = '2026-12-26'; E.maisons.m = { n: 'M' }; E.gens.a = { n: 'a', m: 'm' }; E.extra['m~lessive'] = 1; E.ings.xjavel = { n: 'Javel', rayon: 'maison', u: 'p', paquet: 1, garde: 45, gel: 0 }; E.extra['m~xjavel'] = 2; const V = chez(E, 'm'), b = C.calculer(V, C.seanceTout(V, J), J).buy; assert.equal(b.lessive, 1); assert.equal(b.xjavel, 2);
  const T = C.terminer; E.cart = {}; const S = C.seanceTout(chez(E, 'm'), J); for (const i of ['lessive', 'xjavel']) E.cart[`m~${S.cle}|${i}`] = 1; let k = 0; appliquer(E, ranger('m', T(chez(E, 'm'), { sem: S, auj: J, mag: null, nomMag: '', paye: 5, nouvelId: () => `n${k++}` }))); const apres = C.calculer(chez(E, 'm'), C.seanceTout(chez(E, 'm'), J), J).buy; assert.equal(apres.lessive, undefined); assert.equal(apres.xjavel, undefined); });
test('yaourt grec et yaourt nature ne se confondent pas sur un ticket', () => { for (const [s, p, i] of [['Yaourt grec nature 500g', 'FR', 'yaourtgrec'], ['Yaourt à la grecque nature', 'FR', 'yaourtgrec'], ['Yaourt nature x8', 'FR', 'yaourt'], ['Griechischer Joghurt 10%', 'DE', 'yaourtgrec'], ['Joghurt mild Natur griechischer Art', 'DE', 'yaourtgrec'], ['Naturjoghurt 3,8%', 'DE', 'yaourt']]) assert.equal(reconnaitre(s, p), i, s); });
