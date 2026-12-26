/** Règles du besoin, vérifiées sur des semaines tirées au hasard : rien d'oublié, rien en double, rien de périmé. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { lundi, plus } from '../partage/dates.js';
import { ING } from '../partage/ingredients.js';
import { RECETTES } from '../partage/recettes.js';
import { suivre } from '../partage/suivi.js';
import { appliquer } from '../partage/synchro.js';
import { entre, hasard, un } from './hasard.js';

const AUJ = '2027-01-06', SEM = lundi(AUJ), SUIV = plus(SEM, 7), ids = Object.keys(ING).filter(i => ING[i].rayon !== 'maison');
let n = 0; const id = () => `t${n++}`;
function maison(g) {
  const r = hasard(g), E = C.etatVide();
  for (let j = 0; j < 14; j++) for (const s of C.MOMENTS) if (r() < .5) E.plan[`${plus(SEM, j)}|${s}`] = { r: un(r, RECETTES).id, p: entre(r, 1, 5) };
  for (let i = entre(r, 0, 25); i--;) { const k = un(r, ids); E.pan[id()] = { i: k, q: entre(r, 1, 900), exp: plus(AUJ, entre(r, -3, 30)), ...(r() < .3 && ING[k].gel ? { gel: 1 } : {}), ...(r() < .2 ? { de: SUIV } : {}) }; }
  return { r, E };
}
const brut = (E, a, b) => { const t = {}; for (let j = a; j <= b; j = plus(j, 1)) for (const s of C.MOMENTS) { const e = E.plan[`${j}|${s}`], x = e && C.recette(E, e.r); if (x) for (const [i, q] of x.i) t[i] = (t[i] || 0) + q * e.p / x.p; } return t; };
const proche = (a, b, m, plus = 0) => assert.ok(Math.abs(a - b) < .06 + plus, `${m} : ${a} au lieu de ${b}`);
const cas = f => { for (let g = 1; g <= 400; g++) try { f(g); } catch (e) { e.message = `graine ${g} : ${e.message}`; throw e; } };

test('besoin = acheté + réserves + à acheter plus tard', () => cas(g => {
  const { E } = maison(g), c = C.calculer(E, SUIV, AUJ), t = brut(E, SUIV, plus(SUIV, 6));
  for (const i in t) proche((c.buy[i] || 0) + (c.use[i] || 0) + (c.late[i]?.q || 0), t[i], i, ING[i].paquet * .001);
}));
test('les réserves utilisées existent et ne sont pas périmées', () => cas(g => {
  const { E } = maison(g), c = C.calculer(E, SUIV, AUJ);
  for (const i in c.use) assert.ok(c.use[i] <= Object.values(E.pan).filter(b => b.i === i && b.exp >= SUIV).reduce((a, b) => a + b.q, 0) + .01, i);
}));
test('le calcul ne modifie jamais l\'état', () => cas(g => { const { E } = maison(g), a = JSON.stringify(E); C.calculer(E, SUIV, AUJ); C.avecReserves(E, AUJ); C.rappels(E, AUJ); suivre(E, AUJ); assert.equal(JSON.stringify(E), a); }));
test('tout cocher puis terminer vide la liste (sauf articles retirés)', () => cas(g => {
  const { E } = maison(g), SAMEDI = C.jourCourses(SUIV, AUJ), av = C.calculer(E, SUIV, SAMEDI); for (const i in av.buy) E.cart[`${SUIV}|${i}`] = 1;
  appliquer(E, C.terminer(E, { sem: SUIV, auj: SAMEDI, mag: 'm', nomMag: 'M', nouvelId: id }));
  assert.deepEqual(C.calculer(E, SUIV, SAMEDI).buy, {}); assert.deepEqual(E.cart, {});
}));
test('les repas passés sont retirés une seule fois', () => cas(g => {
  const { E } = maison(g); E.reg.conso = plus(SEM, -1); const somme = () => Object.values(E.pan).reduce((a, b) => a + b.q, 0), a = somme();
  appliquer(E, suivre(E, AUJ)); const b = somme(); assert.ok(b <= a); assert.deepEqual(suivre(E, AUJ), []);
}));
test('congeler le poulet le fait passer de « plus tard » à « maintenant »', () => {
  const E = C.etatVide(); E.plan[`${plus(SUIV, 5)}|d`] = { r: 'curry', p: 2 };
  assert.ok(C.calculer(E, SUIV, AUJ).late.poulet); E.geler[`${SUIV}|poulet`] = 1; const c = C.calculer(E, SUIV, AUJ); assert.ok(c.buy.poulet && !c.late.poulet);
  E.cart[`${SUIV}|poulet`] = 1; appliquer(E, C.terminer(E, { sem: SUIV, auj: AUJ, mag: 'm', nomMag: 'M', nouvelId: id }));
  const lot = Object.values(E.pan)[0]; assert.equal(lot.gel, 1); assert.equal(lot.exp, plus(AUJ, ING.poulet.gel));
  const veille = plus(SUIV, 4); assert.ok(C.rappels(E, veille).some(x => x.type === 'sortir' && x.ids.includes('poulet')));
});
test('rappel : congeler ce qui périme demain, sauf si déjà congelé', () => {
  const E = C.etatVide(); E.pan.a = { i: 'poulet', q: 400, exp: plus(AUJ, 1) }; E.pan.b = { i: 'salade', q: 1, exp: AUJ };
  assert.deepEqual(C.rappels(E, AUJ).map(x => [x.type, x.ids]), [['congeler', ['poulet']], ['finir', ['salade']]]);
  appliquer(E, [C.congeler(E, 'a', AUJ)]); assert.deepEqual(C.rappels(E, AUJ).map(x => x.type), ['finir']);
});
test('un prix inconnu n\'est jamais compté zéro', () => { const E = C.etatVide(); E.prix['m|riz'] = { p: 2, k: 1000, d: AUJ, w: 'main' }; assert.deepEqual(C.total(E, 'm', { riz: 1500, lait: 100 }, SEM), { v: 4, m: 1 }); });
test('budget : seul le mois demandé compte', () => { const E = C.etatVide(); E.hist = { a: { d: '2027-01-02', v: 10.1, s: '' }, b: { d: '2026-12-31', v: 99, s: '' }, c: { d: '2027-01-05', v: 20.2, s: '' } }; assert.equal(C.budget(E, AUJ).depense, 30.3); });
test('produit de la maison : dans la liste quand il arrive au bout, repart après achat', () => {
  const E = C.etatVide(); E.foyer.lessive = { j: 45, d: plus(AUJ, -44) }; assert.equal(C.calculer(E, SUIV, AUJ).buy.lessive, 1); E.cart[`${SUIV}|lessive`] = 1;
  appliquer(E, C.terminer(E, { sem: SUIV, auj: AUJ, mag: 'm', nomMag: 'M', nouvelId: id })); assert.equal(C.calculer(E, SUIV, AUJ).buy.lessive, undefined);
});
test('chaque recette a sa photo, ses trois langues et des ingrédients connus', async () => {
  const { existsSync } = await import('node:fs');
  const photos = existsSync(new URL('../public/img/', import.meta.url)); /* La version publique est livrée sans photos. */
  for (const r of RECETTES) { assert.ok(!photos || r.sansPhoto || existsSync(new URL(`../public/img/${r.id}.jpg`, import.meta.url)), r.id); assert.equal(r.n.length, 3); assert.equal(r.h.length, 3); for (const [i, q] of r.i) assert.ok(ING[i] && q > 0, `${r.id}:${i}`); }
});
test('liste répartie entre magasins : rien de perdu, une dépense par magasin, et on peut n\'en terminer qu\'un', () => cas(g => {
  const { r, E } = maison(g), M = ['a', 'b', 'c'], SAM = C.jourCourses(SUIV, AUJ); for (const m of M) { E.mag[m] = { n: m }; for (const i of ids) if (r() < .7) E.prix[`${m}|${i}`] = { p: entre(r, 1, 900) / 100, k: ING[i].paquet, d: AUJ, w: 'main' }; }
  for (const i of ids) if (r() < .5) E.achat[i] = un(r, [...M, 'supprime']); const { buy } = C.calculer(E, SUIV, SAM), R = C.repartir(E, buy, 'a'), T = C.totalReparti(E, 'a', buy, SUIV);
  assert.deepEqual(Object.assign({}, ...Object.values(R)), buy); assert.equal(Object.values(R).reduce((a, b) => a + Object.keys(b).length, 0), Object.keys(buy).length); assert.ok(!R.supprime);
  for (const i in buy) E.cart[`${SUIV}|${i}`] = 1; const avant = structuredClone(E), seul = un(r, Object.keys(R)); if (!seul) return;
  appliquer(E, C.terminer(E, { sem: SUIV, auj: SAM, mag: 'a', nomMag: 'a', seul, nouvelId: id })); assert.deepEqual(Object.keys(C.calculer(E, SUIV, SAM).buy).filter(i => R[seul][i]), []); for (const m in R) if (m !== seul) for (const i in R[m]) assert.ok(E.cart[`${SUIV}|${i}`], 'coche perdue dans un autre magasin'); assert.ok(Object.values(E.hist).every(h => h.s === seul));
  appliquer(avant, C.terminer(avant, { sem: SUIV, auj: SAM, mag: 'a', nomMag: 'a', nouvelId: id })); proche(Object.values(avant.hist).reduce((a, h) => a + h.v, 0), T.v, 'dépense'); assert.equal(new Set(Object.values(avant.hist).map(h => h.s)).size, Object.keys(avant.hist).length);
}));
test('comparer des magasins : exact quand tout est connu, juste quand il manque des prix, jamais de zéro caché', () => cas(g => {
  const { r, E } = maison(g), M = ['a', 'b', 'c'], SAM = C.jourCourses(SUIV, AUJ), plein = r() < .4; for (const m of M) E.mag[m] = { n: m };
  for (const i of ids) for (const m of M) if (plein || r() < .5) E.prix[`${m}|${i}`] = { p: entre(r, 1, 900) / 100, k: ING[i].paquet, d: AUJ, w: 'main' }; for (const i of ids) if (r() < .1) E.achat[i] = un(r, M);
  const { buy } = C.calculer(E, SUIV, SAM), n = Object.keys(buy).length, X = C.comparer(E, M, buy, SUIV), nulle = Object.keys(buy).filter(i => !M.some(m => C.prixDe(E, m, i))).length;
  for (const x of X) { assert.equal(x.connus + x.estimes + x.inconnus, n); assert.equal(x.inconnus, nulle, 'un article sans prix nulle part doit être écarté partout'); let ici = 0; for (const i in buy) if (C.prixDe(E, x.id, i) || C.prixDe(E, C.magasinDe(E, i, x.id), i)) ici++; assert.equal(x.connus, ici); const T = { v: 0 }; for (const i in buy) { const l = C.prixDe(E, x.id, i) ? x.id : C.magasinDe(E, i, x.id), p = C.prixDe(E, l, i); if (p) T.v += p.p * C.paquets(E, l, i, buy[i], SUIV).n; } proche(x.sur, T.v, 'part sûre'); assert.ok(x.v >= x.sur - .02); assert.ok(x.connus || !C.fiable(x), 'total montré sans un seul vrai prix'); if (!x.estimes) proche(x.v, T.v, 'total'); }
  /* Mêmes prix partout, avec des trous : aucun magasin ne doit paraître moins cher. */
  const F = structuredClone(E); F.prix = {}; for (const i of ids) { const p = { p: entre(r, 1, 900) / 100, k: ING[i].paquet, d: AUJ, w: 'main' }; F.prix[`${un(r, M)}|${i}`] = p; if (r() < .5) F.prix[`${un(r, M)}|${i}`] = p; }
  const Y = C.comparer(F, M, buy, SUIV); for (const y of Y) proche(y.v, Y[0].v, 'un trou fait paraître moins cher');
}));
