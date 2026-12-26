/** « Chaque semaine », « pour quel repas » et ce qu'on jette : vérifiés sur des centaines de maisons tirées au hasard. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { plus } from '../partage/dates.js';
import { ING } from '../partage/ingredients.js';
import { RECETTES } from '../partage/recettes.js';
import { gaspille, jeter } from '../partage/reserves.js';
import { appliquer } from '../partage/synchro.js';
import { operation } from '../serveur/valider.js';

const AUJ = '2026-12-26', ids = Object.keys(ING), un = (r, L) => L[r() * L.length | 0]; let z = 0; const neuf = () => `n${++z}`;
const des = g => { let n = g * 7919 + 13; return () => (n = n * 48271 % 2147483647) / 2147483647; };
function maison(g) {
  const r = des(g), E = C.etatVide(); for (let k = 0; k < 12; k++) for (const s of C.MOMENTS) if (r() < .4) E.plan[`${plus(AUJ, k)}|${s}`] = { r: un(r, RECETTES).id, p: 1 + (r() * 4 | 0) };
  for (let k = 0; k < r() * 15; k++) { const i = un(r, ids.filter(x => ING[x].rayon !== 'maison')); E.pan[neuf()] = { i, q: 1 + (r() * ING[i].paquet | 0), exp: plus(AUJ, (r() * 40 | 0) - 8) }; } return { r, E };
}
const cas = f => { for (let g = 1; g <= 300; g++) try { f(maison(g)); } catch (e) { e.message = `graine ${g} : ${e.message}`; throw e; } };
const calc = (E, j = AUJ) => C.calculer(E, C.seanceTout(E, j), j).buy;

test('chaque semaine : un plancher, qui ne touche aucun autre article', () => cas(({ r, E }) => {
  const avant = calc(E), id = un(r, ids), q = 1 + (r() * 900 | 0); E.fixe[id] = { q }; const ap = calc(E);
  assert.equal(ap[id], Math.max(avant[id] || 0, q)); delete ap[id]; delete avant[id]; assert.deepEqual(ap, avant);
}));
test('chaque semaine : acheté, il quitte la liste, et revient la semaine suivante', () => cas(({ r, E }) => {
  E.plan = {}; E.pan = {}; const id = un(r, ids), q = ING[id].paquet, S = C.seanceTout(E, AUJ); E.fixe[id] = { q }; E.cart[`${S.cle}|${id}`] = 1;
  appliquer(E, C.terminer(E, { sem: S, auj: AUJ, mag: null, nomMag: '', nouvelId: neuf })); assert.equal(E.fixe[id].d, AUJ);
  for (const n of [0, 1, 4]) assert.equal(calc(E, plus(AUJ, n))[id], undefined, `${n} jours après`); for (const n of [5, 7, 20]) assert.equal(calc(E, plus(AUJ, n))[id], q, `${n} jours après`);
}));
test('pour quels repas : la somme est exactement ce que demandent les repas de la séance', () => cas(({ E }) => {
  E.pan = {}; const S = C.seanceTout(E, AUJ), { tot } = C.calculer(E, S, AUJ); for (const i in tot) if (ING[i]) { const n = C.raisons(E, S, AUJ, i).reduce((a, x) => a + x.n, 0); assert.ok(Math.abs(n - tot[i]) < .01, `${i} ${n} ${tot[i]}`); }
  for (const x of C.raisons(E, S, AUJ, 'oignon')) assert.equal(E.plan[x.k].r, x.r);
}));
test('jeter : le périmé d\'abord et lui seul, quantité et valeur justes, rien d\'inventé sans prix', () => cas(({ r, E }) => {
  const pris = Object.values(E.pan)[0]; if (!pris) return; const i = pris.i, L = Object.values(E.pan).filter(p => p.i === i), P = L.filter(p => p.exp < AUJ), attendu = (P.length ? P : L).reduce((a, p) => a + p.q, 0), total = L.reduce((a, p) => a + p.q, 0), prix = r() < .5 ? null : .01;
  const ops = jeter(E, i, AUJ, prix, neuf); for (const [c, k, v] of ops) operation([c, `m~${k}`, v]); appliquer(E, ops);
  assert.ok(Math.abs(Object.values(E.pan).filter(p => p.i === i).reduce((a, p) => a + p.q, 0) - (total - attendu)) < 1e-6);
  const g = gaspille(E, '2026-12'); assert.equal(g.n, 1); assert.equal(g.L[0].q, attendu); assert.equal(g.sans, prix === null ? 1 : 0); assert.ok(Math.abs(g.total - (prix || 0) * attendu) < .006); assert.equal(gaspille(E, '2027-01').n, 0);
}));
