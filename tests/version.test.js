/** La page et le mode sans réseau portent la même version : sinon chaque téléphone se croirait en retard sur le serveur. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const lire = f => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8').match(/const VERSION = '([^']+)'/)?.[1];
test('une seule version', () => { assert.match(lire('js/noyau.js'), /^courses-\d{14}$/); assert.equal(lire('js/noyau.js'), lire('service-worker.js')); });
