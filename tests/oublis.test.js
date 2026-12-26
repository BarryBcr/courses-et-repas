/** Deux règles que rien ne vérifiait, trouvées en plantant des bugs exprès. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { horsListe } from '../partage/hors-liste.js';
import { suivre } from '../partage/variantes.js';

const J = '2026-12-26';
test('notre version d\'une recette ne change que les repas de cette maison, et jamais le passé', () => {
  const E = C.etatVide(); for (const m of ['a', 'b']) for (const j of ['2026-12-20', '2026-12-28']) E.plan[`${m}~${j}|d`] = { r: 'bolo', p: 2 };
  assert.deepEqual(suivre(E, 'bolo', 'x1', J, 'a').map(o => o[1]), ['a~2026-12-28|d']); assert.equal(suivre(E, 'bolo', 'x1', J).length, 2);
});
test('un plat déjà cuisiné ne réclame plus ses ingrédients hors catalogue', () => {
  const E = C.etatVide(), k = `${J}|d`; E.recs.r1 = { n: 'Essai', s: 'ld', p: 2, t: 20, i: [['riz', 100]], x: ['1 pincée de zzsumacrare'] }; E.plan[k] = { r: 'r1', p: 2 };
  const S = C.seanceTout(E, J), n = () => horsListe(E, S, J, C.calculer(E, S, J).buy).length; assert.equal(n(), 1); E.cuit[k] = 'r1'; assert.equal(n(), 0);
});
