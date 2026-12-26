/** Un article = un produit du magasin. Le cumin et le paprika étaient un seul article : ces règles empêchent que ça revienne. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { aPreciser, preciser, recettesSeparees } from '../partage/anciens.js';
import { etatVide, recettes } from '../partage/calcul.js';
import { parEtape } from '../partage/etapes.js';
import { ANCIENS, ING, conforme, reconnaitre } from '../partage/ingredients.js';
import { RECETTES } from '../partage/recettes.js';
import { entre, hasard, un } from './hasard.js';
import './milieu.js';
const { ingredientAnglais } = await import('../serveur/catalogues.js');

test('aucun nom d\'article ne réunit deux produits, dans aucune langue', () => {
  const double = /\s(et|and|und|ou|or|oder|&|\+)\s|\//i;
  for (const [i, g] of Object.entries(ING)) for (const n of g.n) assert.ok(!double.test(n), `${i} : ${n}`);
  for (const i in ANCIENS) { assert.ok(double.test(ING[i].n[0]), 'la règle reconnaît bien les anciens'); assert.ok(!Object.keys(ING).includes(i)); assert.ok(!RECETTES.some(r => r.i.some(x => x[0] === i)), i); }
});
test('ce qu\'on demande au magasin désigne cet article, pas un autre', () => {
  let n = 0; for (const [i, g] of Object.entries(ING)) for (const p of ['FR', 'DE']) { const r = reconnaitre(g[p].q, p); if (r) { n++; assert.ok(r === i || ING[r].n[0].split(' ')[0] === g.n[0].split(' ')[0], `${p} « ${g[p].q} » : ${r} au lieu de ${i}`); } } assert.ok(n > 250, `${n} vus`);
});
/* Libellés écrits à la main, comme sur un rayon ou un ticket. */
test('libellés de rayon : le bon produit, ou rien', () => {
  for (const [s, p, i] of [['Cumin moulu DUCROS 40g', 'FR', 'cumin'], ['Paprika doux moulu CARREFOUR 45g', 'FR', 'paprika'], ['Mélange cumin paprika tacos', 'FR', null], ['Thym DUCROS', 'FR', 'thym'], ['Feuilles de laurier', 'FR', 'laurier'], ['Bouquet garni thym laurier', 'FR', null], ['Origan séché', 'FR', 'origan'], ['Herbes de Provence 20g', 'FR', 'herbesprovence'],
    ['Amandes décortiquées 200g', 'FR', 'amande'], ['Cerneaux de noix 150g', 'FR', 'noix'], ['Noix de coco râpée', 'FR', null], ['Noix de cajou grillées', 'FR', null], ['Raisins secs sultanines 250g', 'FR', 'raisinsec'], ['Mélange de fruits secs et graines', 'FR', 'secs'], ['Mélange légumes pour soupe CARREFOUR CLASSIC', 'FR', null], ['Framboises surgelées 450g', 'FR', 'framboise'], ['Mélange de fruits rouges surgelés', 'FR', 'fruits'],
    ['Paprikapulver edelsüß', 'DE', 'paprika'], ['Paprika rot 500g', 'DE', 'poivron'], ['Kreuzkümmel gemahlen', 'DE', 'cumin'], ['Lorbeerblätter', 'DE', 'laurier'], ['Rosinen 500g', 'DE', 'raisinsec'], ['Studentenfutter 200g', 'DE', 'secs'], ['Himbeeren 300g', 'DE', 'framboise'], ['Beerenmischung', 'DE', 'fruits']]) assert.equal(reconnaitre(s, p), i, s);
  assert.equal(conforme('Paprika moulu', ING.cumin, 'FR'), 0); assert.equal(conforme('Cumin moulu', ING.paprika, 'FR'), 0);
});
test('recettes du monde : chaque épice garde son nom', () => { for (const [n, i] of [['Cumin', 'cumin'], ['Ground Cumin', 'cumin'], ['Smoked Paprika', 'paprika'], ['Paprika', 'paprika'], ['Bay Leaves', 'laurier'], ['Dried Oregano', 'origan'], ['Thyme', 'thym'], ['Raisins', 'raisinsec'], ['Almonds', 'amande'], ['Ground Almonds', null], ['Red Pepper', 'poivron']]) assert.equal(ingredientAnglais(n), i, n); });
test('nos recettes nomment chaque épice à une étape, dans les trois langues', () => {
  const E = etatVide(), NOUVEAUX = ['cumin', 'paprika', 'thym', 'laurier', 'amande', 'raisinsec']; let n = 0;
  for (const r of RECETTES) for (const i of r.i.map(x => x[0]).filter(x => NOUVEAUX.includes(x))) for (let l = 0; l < 3; l++) { n++; assert.ok(parEtape(E, r, [r.h[l]], r.p)[0].some(x => x.id === i), `${r.id}, ${i}, langue ${l}`); const mot = { cumin: ['cumin', 'cumin', 'kreuzkümmel'], paprika: ['paprika moulu', 'ground paprika', 'paprikapulver'], thym: ['thym', 'thyme', 'thymian'], laurier: ['laurier', 'bay leaf', 'lorbeer'], amande: ['amandes', 'almonds', 'mandeln'], raisinsec: ['raisins secs', 'raisins', 'rosinen'] }[i][l]; assert.ok(r.h[l].toLowerCase().includes(mot), `${r.id} doit dire « ${mot} »`); }
  assert.ok(n >= 60, `${n} vus`);
});
test('un vieux pot : rien de perdu, rien d\'inventé', () => {
  let vus = 0; for (let g = 1; g <= 300; g++) {
    const r = hasard(g), E = etatVide(); let k = 0; for (let x = entre(r, 0, 5); x--;) E.pan[`l${x}`] = { i: un(r, ['epices', 'epices', 'herbes', 'riz']), q: entre(r, 1, 40), exp: '2028-01-01', ...(r() < .5 ? { de: '2027-01-04' } : {}) };
    for (const { i, q, choix } of aPreciser(E)) { vus++; const quoi = choix.filter(() => r() < .6), V = structuredClone(E); for (const [, id, b] of preciser(E, i, quoi, () => `n${k++}`)) if (b) V.pan[id] = b; else delete V.pan[id];
      const T = Object.values(V.pan), s = f => T.filter(f).reduce((a, b) => a + b.q, 0); assert.ok(!T.some(b => b.i === i)); assert.ok(Math.abs(s(b => quoi.includes(b.i)) - (quoi.length ? q : 0)) < .01); assert.deepEqual(T.filter(b => b.i === 'riz'), Object.values(E.pan).filter(b => b.i === 'riz')); assert.ok(T.every(b => b.exp === '2028-01-01')); }
  } assert.ok(vus > 200);
  assert.deepEqual(preciser({ pan: { a: { i: 'epices', q: 4 } } }, 'epices', ['riz'], () => 'x'), []);
  const E = etatVide(); E.recs.r1 = { n: 'Chili', p: 2, t: 20, s: 'd', i: [['epices', 6], ['cumin', 1], ['riz', 100]], h: 'x' }; const [[, , v]] = recettesSeparees(E); assert.deepEqual(v.i, [['cumin', 4], ['paprika', 3], ['riz', 100]]); E.recs.r1 = v; assert.deepEqual(recettesSeparees(E), []); assert.equal(recettes(E)[0].i.length, 3);
});
