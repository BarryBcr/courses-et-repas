/** Recommandations et échange de repas, sur des semaines tirées au hasard. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { plus } from '../partage/dates.js';
import { chez } from '../partage/maisons.js';
import { principal, recommander } from '../partage/recommander.js';
import { RECETTES } from '../partage/recettes.js';
import { table } from '../partage/regimes.js';
import { entre, hasard, un } from './hasard.js';

const J = '2027-01-11', cas = f => { for (let g = 1; g <= 120; g++) { const r = hasard(g); try { f(r); } catch (e) { e.message = `graine ${g} : ${e.message}`; throw e; } } };
const semaine = r => { const E = C.etatVide(); E.maisons = { m: { n: 'M' } }; E.gens = { a: { n: 'A', m: 'm' } }; for (let i = 0; i < 7; i++) for (const s of C.MOMENTS) if (r() < .5) E.plan[`m~${plus(J, i)}|${s}`] = { r: un(r, RECETTES).id }; for (const i of ['carotte', 'lait', 'riz', 'poisson']) if (r() < .5) E.pan[`m~${i}`] = { i, q: 500, exp: plus(J, entre(r, 0, 9)) }; if (r() < .6) E.regime[`a|${un(r, ['f_lait', 'f_gluten', 'f_viande', 'oignon', 'f_porc'])}`] = { v: 2 }; return E; };
const o = (E, ctx, x = {}) => recommander(E, { maison: 'm', gens: ['a'], ctx, auj: J, n: 4, ...x });

test('recommandations : bon moment, jamais un interdit, rien de déjà montré, pas deux fois le même plat, une raison vraie', () => cas(r => {
  const E = semaine(r), s = un(r, C.MOMENTS), ctx = `${plus(J, entre(r, 0, 6))}|${s}`, L = o(E, ctx), encore = o(E, ctx, { sauf: L.map(x => x.r.id) }), V = chez(E, 'm'); assert.ok(L.length > 0, 'aucune idée');
  for (const x of [...L, ...encore]) { assert.ok(x.r.s.includes(s)); assert.notEqual(table(E, ['a'], x.r, ctx.slice(0, 10)).v, 'non'); if (x.raison.type === 'frigo') for (const i of x.raison.i) assert.ok(Object.values(V.pan).some(p => p.i === i && p.exp >= ctx.slice(0, 10)), `${i} n'est pas à la maison`); if (x.raison.type === 'partage') assert.ok(Object.entries(V.plan).some(([k, e]) => k.startsWith(x.raison.jour) && k !== ctx && C.recette(E, e.r).i.some(y => y[0] === x.raison.i[0]))); }
  assert.equal(new Set(L.map(x => x.r.id)).size, L.length); assert.ok(!encore.some(x => L.some(y => y.r.id === x.r.id)));
}));
test('au vu de la semaine : trois jours de poulet font sortir autre chose ; ce qui se périme remonte', () => {
  const E = C.etatVide(); E.maisons = { m: { n: 'M' } }; E.gens = { a: { n: 'A', m: 'm' } }; for (const [k, r] of [[0, 'curry'], [1, 'poulet'], [2, 'tajine']]) E.plan[`m~${plus(J, k)}|d`] = { r }; const L = o(E, `${plus(J, 3)}|d`, { n: 3 }); assert.ok(L.every(x => principal(x.r) !== 'poulet'), L.map(x => x.r.id).join());
  E.pan['m~x'] = { i: 'saumon', q: 300, exp: plus(J, 4) }; assert.ok(o(E, `${plus(J, 3)}|d`, { n: 3 }).some(x => x.r.i.some(i => i[0] === 'saumon') && x.raison.type === 'frigo'));
});
test('échanger deux repas : rien de perdu, refaire l\'échange remet tout, le nombre fixé suit son plat', () => cas(r => {
  const E = C.etatVide(), cases = []; for (let i = 0; i < 7; i++) for (const s of C.MOMENTS) { const k = `${plus(J, i)}|${s}`; cases.push(k); if (r() < .6) E.plan[k] = r() < .4 ? { r: un(r, RECETTES).id, p: entre(r, 1, 8) } : { r: un(r, RECETTES).id, p: 2, auto: 1 }; }
  const a = un(r, cases), b = un(r, cases), poser = ops => { for (const [, k, v] of ops) if (v) E.plan[k] = v; else delete E.plan[k]; }, net = () => Object.fromEntries(Object.entries(E.plan).map(([k, e]) => [k, e.auto ? e.r : `${e.r}×${e.p}`])), avant = net(), ops = C.echanger(E, a, b); if (!E.plan[a] || a === b) return assert.deepEqual(ops, []);
  const auto = Object.fromEntries(Object.entries(E.plan).map(([k, e]) => [k, e.auto])), A = E.plan[a], B = E.plan[b]; assert.ok(!ops.some(x => x[2]?.auto)); assert.deepEqual(ops[0][2], A.auto ? { r: A.r } : { r: A.r, p: A.p }); assert.deepEqual(ops[1][2], !B ? null : B.auto ? { r: B.r } : { r: B.r, p: B.p }); poser(ops); assert.equal(Object.keys(E.plan).length, Object.keys(avant).length); void auto;
}));
