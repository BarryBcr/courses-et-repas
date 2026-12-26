/** Plusieurs maisons, des gens qui vont et viennent : rien ne se mélange, les quantités suivent les présents, rien ne se perd à la migration. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { plus } from '../partage/dates.js';
import { ING } from '../partage/ingredients.js';
import { suivre } from '../partage/suivi.js';
import * as M from '../partage/maisons.js';
import { RECETTES } from '../partage/recettes.js';
import { appliquer } from '../partage/synchro.js';
import { entre, hasard, un } from './hasard.js';

const J = '2027-01-04', MA = ['paris', 'berlin', 'mer'], G = ['a', 'b', 'inv1', 'inv2'], ids = Object.keys(ING).filter(i => ING[i].rayon !== 'maison');
function monde(g) {
  const r = hasard(g), E = C.etatVide(); for (const m of MA) E.maisons[m] = { n: m };
  E.gens = { a: { n: 'A', m: 'paris' }, b: { n: 'B', m: un(r, ['paris', 'berlin']) }, inv1: { n: 'I' }, inv2: { n: 'K' } };
  for (let i = 40; i--;) E.presence[`${un(r, G)}|${plus(J, entre(r, 0, 13))}`] = un(r, [...MA, '-']);
  for (const m of MA) for (let j = 0; j < 14; j++) for (const s of C.MOMENTS) if (r() < .4) E.plan[`${m}~${plus(J, j)}|${s}`] = { r: un(r, RECETTES).id, ...(r() < .2 ? { p: entre(r, 1, 8) } : {}) };
  for (let i = 20; i--;) E.pan[`${un(r, MA)}~p${i}`] = { i: un(r, ids), q: entre(r, 1, 900), exp: plus(J, entre(r, 0, 20)) };
  return { r, E };
}
const cas = f => { for (let g = 1; g <= 300; g++) try { f(g); } catch (e) { e.message = `graine ${g} : ${e.message}`; throw e; } };

test('chaque jour, une personne est dans une maison au plus', () => cas(g => { const { E } = monde(g); for (let j = 0; j < 14; j++) { const d = plus(J, j), L = MA.flatMap(m => M.presents(E, m, d)); assert.equal(new Set(L).size, L.length); } }));
test('besoins d\'une maison = somme sur ses repas des portions des présents', () => cas(g => {
  const { E } = monde(g), S = plus(J, 7);
  for (const m of MA) {
    const V = M.chez(E, m), t = {}; for (const [k, e] of Object.entries(E.plan)) { const [mm, reste] = k.split('~'), d = reste.slice(0, 10); if (mm !== m || d < S) continue; const x = C.recette(E, e.r), n = e.p ?? M.presents(E, m, d).length; if (n) for (const [i, q] of x.i) t[i] = (t[i] || 0) + q * n / x.p; }
    const c = C.calculer(V, S, J).tot; for (const i of new Set([...Object.keys(t), ...Object.keys(c)])) assert.ok(Math.abs((t[i] || 0) - (c[i] || 0)) < .01, `${m} ${i}`);
  }
}));
test('agir dans une maison ne change rien aux autres', () => cas(g => {
  const { r, E } = monde(g), m = un(r, MA), V = M.chez(E, m), S = plus(J, 7), { buy } = C.calculer(V, S, J), photo = x => { const v = M.chez(E, x); return JSON.stringify([M.PROPRES.map(c => v[c]), v.reg]); }, avant = MA.filter(x => x !== m).map(photo);
  for (const i in buy) appliquer(E, M.ranger(m, [['cart', `${S}|${i}`, 1]])); let n = 0;
  appliquer(E, M.ranger(m, C.terminer(M.chez(E, m), { sem: S, auj: J, mag: 'x', nomMag: 'X', nouvelId: () => `n${n++}` }))); appliquer(E, M.ranger(m, suivre(M.chez(E, m), plus(J, 3))));
  assert.deepEqual(MA.filter(x => x !== m).map(photo), avant); assert.ok(Object.values(E.hist).every(h => h.m === m)); assert.ok(E.reg[`conso~${m}`] && !E.reg.conso);
}));
test('un séjour place les gens où on l\'a dit, et seulement ces jours-là', () => cas(g => {
  const { r, E } = monde(g), de = plus(J, entre(r, 0, 6)), a = plus(de, entre(r, 0, 6)), lieux = { a: un(r, MA), inv1: un(r, MA), b: '-' }, av = structuredClone(E); appliquer(E, M.sejour(E, lieux, de, a));
  for (let j = 0; j < 14; j++) { const d = plus(J, j); for (const p of G) assert.equal(M.ou(E, p, d), d >= de && d <= a && lieux[p] ? (lieux[p] === '-' ? null : lieux[p]) : M.ou(av, p, d), `${p} ${d}`); }
}));
test('situations : ensemble à Paris, ensemble à Berlin, chacun chez soi', () => {
  const E = C.etatVide(); E.maisons = { paris: { n: 'Paris' }, berlin: { n: 'Berlin' } }; E.gens = { a: { n: 'A', m: 'paris' }, b: { n: 'B', m: 'berlin' }, i: { n: 'I' } }; E.plan['paris~2027-01-05|d'] = E.plan['berlin~2027-01-05|d'] = { r: 'curry' };
  const L = M.situationsDeBase(E), p = m => M.chez(E, m).plan['2027-01-05|d'].p; assert.deepEqual(L.map(x => x.id), ['ens-paris', 'ens-berlin', 'chacun']); assert.deepEqual([p('paris'), p('berlin')], [1, 1]);
  const poser = id => appliquer(E, M.sejour(E, L.find(x => x.id === id).g, J, plus(J, 6))); poser('ens-paris'); assert.deepEqual([p('paris'), p('berlin')], [2, 0]); poser('ens-berlin'); assert.deepEqual([p('paris'), p('berlin')], [0, 2]); poser('chacun'); assert.deepEqual([p('paris'), p('berlin')], [1, 1]); assert.deepEqual(E.presence, {});
  appliquer(E, M.sejour(E, { i: 'paris' }, J, plus(J, 2))); assert.equal(p('paris'), 2); assert.equal(M.chez(E, 'paris').plan['2027-01-05|d'].auto, 1);
});
test('migration : rien de perdu, rien en double, sans effet la deuxième fois', () => cas(g => {
  const r = hasard(g), E = C.etatVide(); for (let i = 12; i--;) { E.extra[un(r, ids)] = entre(r, 1, 99); E.pan[`p${i}`] = { i: un(r, ids), q: 3, exp: J }; E.mag[`n${i}`] = { n: 'X', lat: 1, lon: 1, pays: 'FR' }; } E.reg = { bud: 300, conso: J }; E.hist.h = { d: J, v: 3, s: '' };
  const av = structuredClone(E); appliquer(E, M.migrer(E)); const V = M.chez(E, 'maison1'); for (const c of [...M.PROPRES, 'reg', 'hist']) assert.deepEqual(V[c], av[c], c); assert.deepEqual(M.migrer(E), []);
}));
test('supprimer une maison ne laisse aucune trace d\'elle et loge ses habitants', () => cas(g => { const { E } = monde(g); appliquer(E, M.supprimerMaison(E, 'paris')); assert.ok(!JSON.stringify([E.maisons, E.plan, E.pan, E.presence, E.gens]).includes('paris')); assert.ok(E.maisons[E.gens.a.m]); appliquer(E, [['maisons', 'berlin', null]]); assert.deepEqual(M.supprimerMaison(E, 'mer'), []); }));
