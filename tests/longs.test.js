/** Un plat de plusieurs heures ne s'invite pas un soir de semaine dans la semaine proposée. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { envieDeCuisiner, mesure, regler } from '../partage/rythme.js';
import { jourSemaine, plus } from '../partage/dates.js';
import { appliquer } from '../partage/synchro.js';
import { chez, ranger } from '../partage/maisons.js';
import { completer } from '../partage/semaine.js';

const LUNDI = '2026-12-28', des = g => { let n = g * 7919 + 13; return () => (n = n * 48271 % 2147483647) / 2147483647; };
test('semaine proposée : aucun plat long du lundi au vendredi, sur 60 semaines au hasard', () => {
  let longs = 0, vus = 0; for (let g = 1; g <= 60; g++) {
    const E = C.etatVide(); E.maisons.m = { n: 'M' }; E.gens.a = { n: 'A' }; appliquer(E, ranger('m', completer(E, { maison: 'm', lundi: LUNDI, auj: LUNDI, gens: () => ['a'], alea: des(g), coherent: true }).ops));
    for (const [k, e] of Object.entries(chez(E, 'm').plan)) { const j = k.slice(0, 10), r = C.recette(E, e.r); vus++; if (e.reste || e.de || r.t <= mesure(chez(E, 'm'), 'long')) continue; longs++; assert.ok([0, 6].includes(jourSemaine(j)) || k.endsWith('c'), `graine ${g} : ${k} ${r.id} ${r.t}`); }
  } assert.ok(vus > 600, `repas vus : ${vus}`); console.log('repas vus', vus, 'plats longs le week-end', longs);
});
test('plat long : accueilli le week-end ou un soir marqué exprès', () => { const V = { rythme: {} }, r = { t: 240 }; assert.ok(envieDeCuisiner(V, `${LUNDI}|d`, r) < 0); assert.ok(envieDeCuisiner(V, `${plus(LUNDI, 5)}|d`, r) > 0); const [, k, v] = regler(V, `${LUNDI}|d`, 3); if (v) V.rythme[k] = v; assert.ok(envieDeCuisiner(V, `${LUNDI}|d`, r) > 0); assert.ok(envieDeCuisiner({ rythme: { long: 300 } }, `${LUNDI}|d`, r) > 0); });
