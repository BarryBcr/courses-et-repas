/** Chaque texte demandé par l'écran existe, en trois langues. Un renommage avait laissé un « undefined » en ligne. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { T } from '../public/js/textes.js';
const D = new URL('../public/js/', import.meta.url);
test('aucun texte manquant', () => {
  for (const f of readdirSync(D)) for (const [, k] of readFileSync(new URL(f, D), 'utf8').matchAll(/\bt\('([A-Za-z0-9_]+)'\)/g)) { assert.ok(T[k], `${f} : ${k}`); assert.equal(T[k].length, 3, k); }
  for (const [k, v] of Object.entries(T)) if (Array.isArray(v)) assert.ok(v.length === 3 && v.every(x => typeof x === 'string'), k);
});
test('les modules que tout le monde importe n\'importent jamais ceux qui les complètent (sinon page blanche)', () => {
  const lire = f => readFileSync(new URL(f, D), 'utf8'), complets = readdirSync(D).filter(f => /^(?:Object\.assign\((?:A|D|V),|[ADV]\.\w+ = )/m.test(lire(f)));
  for (const f of ['noyau.js', 'outils.js', 'ecrans.js', 'fenetres.js', 'actions.js', 'moment.js']) for (const g of complets) if (g !== f) assert.ok(!lire(f).includes(`from './${g}'`) && !lire(f).includes(`import './${g}'`), `${f} importe ${g}`);
});
test('le mode sans réseau connaît tous les fichiers', () => { const s = readFileSync(new URL('../service-worker.js', D), 'utf8'); for (const f of readdirSync(D)) assert.ok(s.includes(`'${f.replace('.js', '')}'`), f); for (const [, f] of readdirSync(D).flatMap(x => [...readFileSync(new URL(x, D), 'utf8').matchAll(/'\/partage\/([\w-]+)\.js'/g)])) assert.ok(s.includes(`'${f}'`), `partage/${f}`); });
