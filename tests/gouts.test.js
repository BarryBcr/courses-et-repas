/** Nos avis orientent les idées : proche de ce qu'on aime, loin de ce qu'on n'aime pas, rien de récent, rien d'interdit. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { etatVide } from '../partage/calcul.js';
import { ecart, plus } from '../partage/dates.js';
import { FAMILLES, table } from '../partage/regimes.js';
import { REPOS, idees, noteur, poids, ressemblance } from '../partage/gouts.js';
import { RECETTES } from '../partage/recettes.js';
import { entre, hasard, un } from './hasard.js';

const J = '2027-01-10', w = poids(RECETTES), cas = f => { for (let g = 1; g <= 300; g++) try { f(hasard(g)); } catch (e) { e.message = `graine ${g} : ${e.message}`; throw e; } };
const semblables = r => RECETTES.filter(x => x !== r && ressemblance(x, r, w) > .15), avis = (E, g, r, v, j = '2026-11-01') => { E.avis[`${g}|${j}|d`] = { r: r.id, n: r.id, v }; };
test('aimer un plat rapproche ses semblables, ne pas l\'aimer les éloigne', () => cas(r => { const x = un(r, RECETTES), A = etatVide(), B = etatVide(); avis(A, 'a', x, 4); avis(B, 'a', x, 1); for (const y of semblables(x)) { assert.ok(noteur(A, ['a'])(y) > 0); assert.ok(noteur(B, ['a'])(y) < 0); } }));
test('on peut changer d\'avis : le dernier compte', () => { const E = etatVide(), x = RECETTES[5]; avis(E, 'a', x, 1, '2026-10-01'); avis(E, 'a', x, 4, '2026-11-01'); assert.ok(noteur(E, ['a'])(x) > 0); assert.equal(noteur(E, ['b'])(x), 0); });
test('jamais un plat récent, prévu bientôt, interdit ou à vérifier', () => cas(r => {
  const E = etatVide(), prevus = {}; E.gens = { a: { n: 'A' }, b: { n: 'B' } }; for (let i = entre(r, 0, 12); i--;) { const x = un(r, RECETTES), j = plus(J, entre(r, -30, 12)); if (r() < .5) E.plan[`${un(r, ['m1', 'm2'])}~${j}|d`] = { r: x.id }; else avis(E, un(r, ['a', 'b']), x, entre(r, 1, 4), j); }
  for (const [k, e] of [...Object.entries(E.plan).map(([k, e]) => [k.split('~')[1].slice(0, 10), e]), ...Object.entries(E.avis).map(([k, e]) => [k.split('|')[1], e])]) prevus[e.r] = Math.min(prevus[e.r] ?? 99, Math.abs(ecart(k, J)));
  for (let i = entre(r, 0, 3); i--;) E.regime[`${un(r, ['a', 'b'])}|f_${un(r, Object.keys(FAMILLES))}`] = { v: 2 };
  const L = idees(E, { gens: ['a', 'b'], jour: J, moment: 'ld' }); assert.equal(new Set(L).size, L.length); for (const x of L) { assert.ok(!(prevus[x.id] < REPOS), x.id); assert.equal(table(E, ['a', 'b'], x, J).v, 'ok'); assert.ok(x.s.includes('ld')); }
}));
test('les trois idées ne sont pas trois fois le même plat', () => { const L = idees(etatVide(), { gens: [], jour: J, moment: 'ld' }); assert.equal(L.length, 3); for (const a of L) for (const b of L) if (a !== b) assert.ok(ressemblance(a, b, w) < .5, `${a.id} ${b.id}`); });
