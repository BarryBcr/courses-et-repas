/** Cuisiner avec ce qu'on a : sans four, rien qui passe au four. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { chez, ranger } from '../partage/maisons.js';
import { MATERIEL, demande, faisable } from '../partage/materiel.js';
import { RECETTES } from '../partage/recettes.js';
import { recommander } from '../partage/recommander.js';
import { completer } from '../partage/semaine.js';
import { appliquer } from '../partage/synchro.js';
import { operation } from '../serveur/valider.js';
import { hasard } from './hasard.js';

const J = '2026-12-28', M = 'm1', monde = sans => { const E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.gens.a = { n: 'a', m: M }; appliquer(E, ranger(M, sans.map(k => ['equip', k, 2])).map(operation)); return E; };
test('sans four, ni la semaine ni les idées ne proposent un plat au four', () => { for (let g = 1; g <= 60; g++) { const sans = [['four'], ['four', 'mixeur'], ['plaque'], ['mixeur']][g % 4], E = monde(sans), { ops } = completer(E, { maison: M, lundi: J, auj: J, gens: () => ['a'], alea: hasard(g) }); if (!sans.includes('plaque')) assert.equal(ops.length, 21); for (const [, k, e] of ops) assert.ok(!demande(C.recette(E, e.r)).some(x => sans.includes(x)), `${k} ${e.r}`); for (const x of recommander(E, { maison: M, gens: ['a'], ctx: `${J}|d`, auj: J, n: 6 })) assert.ok(faisable(chez(E, M), x.r)); } });
test('le four se reconnaît dans une préparation en trois langues, sans faux amis', () => {
  for (const h of ['Enfourner 20 minutes.', 'Cuire au four à 180 °C.', 'Four 15 minutes à 200 °C.', 'Preheat the oven to 200C.', 'Bake for 30 minutes.', 'Im Backofen garen.', 'Mit Käse überbacken.']) assert.ok(demande({ own: 1, h }).includes('four'), h);
  for (const h of ['Make four wells in the pan.', 'Cook in a Dutch oven on the hob.', 'Add baking powder and baked beans, simmer.', 'Réchauffer au four à micro-ondes.', 'Preheat a large pan.', 'Cut into four pieces.', 'Backpulver zugeben und in der Pfanne braten.', 'Sans four : cuire à la poêle.']) assert.ok(!demande({ own: 1, h }).includes('four'), h);
  assert.deepEqual(demande({ own: 1, h: 'Mix the salad with a spoon.' }), []); assert.ok(demande({ own: 1, h: 'Mixer le tout.' }).includes('mixeur'));
});
test('nos recettes et nos versions gardent leur vrai besoin', () => { const E = monde([]); for (const i of ['lasagnes', 'tepsi', 'masgouf', 'pizza']) assert.ok(demande(C.recette(E, i)).includes('four'), i); assert.deepEqual(demande(C.recette(E, 'makhlama')), ['plaque']); E.recs.r1 = { de: 'pizza', s: 'ld', p: 2, t: 20, i: [['patepizza', 1]] }; assert.deepEqual(demande(C.recette(E, 'r1')), ['four']); for (const r of RECETTES) for (const k of demande(r)) assert.ok(MATERIEL.includes(k)); });
