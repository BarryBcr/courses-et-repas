/** Cuisiné ou pas : les réserves sont retirées ou rendues exactement une fois, quoi qu'on fasse et dans n'importe quel ordre. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { plus } from '../partage/dates.js';
import { vus } from '../partage/gouts.js';
import { ING } from '../partage/ingredients.js';
import { chez, ranger } from '../partage/maisons.js';
import { RECETTES } from '../partage/recettes.js';
import { TOUS, avant, echanger } from '../partage/restes.js';
import { corrigeable, etatDe, marquer, orphelins, reporter, suivre } from '../partage/suivi.js';
import { accorder } from '../partage/restes.js';
import { appliquer } from '../partage/synchro.js';
import { entre, hasard, un } from './hasard.js';

const M = 'm1', J0 = '2027-01-06', ids = Object.keys(ING).filter(i => ING[i].rayon !== 'maison');
const ecrire = (E, ops) => { appliquer(E, ranger(M, ops)); const s = accorder(E.plan); appliquer(E, s); }, V = E => chez(E, M);
const passer = (E, j) => ecrire(E, suivre(V(E), j));
const stock = E => { const t = {}; for (const b of Object.values(E.pan)) t[b.i] = (t[b.i] || 0) + b.q; return t; };
const pris = E => { const t = {}; for (const p of Object.values(E.pris)) for (const [, i, q] of p.L || []) t[i] = (t[i] || 0) + q; return t; };
const somme = (...L) => { const t = {}; for (const x of L) for (const i in x) t[i] = (t[i] || 0) + x[i]; return t; };
const pareil = (a, b, m) => { for (const i of new Set([...Object.keys(a), ...Object.keys(b)])) assert.ok(Math.abs((a[i] || 0) - (b[i] || 0)) < .05, `${m} : ${i}, ${a[i] || 0} au lieu de ${b[i] || 0}`); };
function maison(g, riche) {
  const r = hasard(g), E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.gens.a = { n: 'A', m: M }; E.gens.b = { n: 'B', m: M }; E.reg[`conso~${M}`] = plus(J0, -1); let n = 0;
  for (let j = 0; j < 8; j++) for (const s of C.MOMENTS) if (r() < .7) E.plan[`${M}~${plus(J0, j)}|${s}`] = { r: un(r, RECETTES).id, ...(r() < .3 ? { p: entre(r, 1, 5) } : {}) };
  for (const k of Object.keys(E.plan)) if (r() < .25) { const de = k.slice(3), v = `${plus(de.slice(0, 10), entre(r, 0, 2))}|${un(r, ['l', 'd'])}`; if (avant(de, v) && !E.plan[k].de) E.plan[`${M}~${v}`] = { r: E.plan[k].r, de }; }
  appliquer(E, accorder(E.plan));
  for (const i of ids) if (riche || r() < .5) for (let x = riche ? 1 : entre(r, 1, 3); x--;) E.pan[`${M}~l${n++}`] = { i, q: riche ? 1e5 : entre(r, 1, 900), exp: plus(J0, riche ? 90 : entre(r, 0, 20)), ...(r() < .15 ? { gel: 1 } : {}), ...(!riche && r() < .15 ? { de: plus(J0, 2) } : {}) };
  return { r, E };
}
const cas = f => { for (let g = 1; g <= 300; g++) try { f(g); } catch (e) { e.message = `graine ${g} : ${e.message}`; throw e; } };

test('rien ne se perd ni ne se crée : réserves + ce qui a été pris = départ, à chaque pas', () => { let gestes = 0, rendus = 0; cas(g => {
  const { r, E } = maison(g), depart = stock(E); let j = J0, partis = {};
  for (let x = 0; x < 25; x++) {
    const v = V(E), K = Object.keys(v.plan).filter(k => corrigeable(v, k, j)), avantPris = Object.values(E.pris).filter(p => p.L).length, geste = r();
    if (geste < .55 && K.length) { ecrire(E, marquer(v, un(r, K), un(r, [1, 2, 2, null]))); gestes++; }
    else if (geste < .65 && K.length) ecrire(E, [['plan', un(r, K), r() < .5 ? null : { r: un(r, RECETTES).id }]]);
    else if (geste < .72) { const L = Object.keys(v.plan).filter(k => k.slice(0, 10) >= j); if (L.length > 1) ecrire(E, echanger(v, un(r, L), un(r, L))); }
    else if (geste < .8 && K.length) { const k = un(r, K); ecrire(E, reporter(v, k, `${plus(j, entre(r, 0, 3))}|${un(r, ['l', 'd'])}`, j, 2)); }
    else if (geste < .86) { const k = un(r, RECETTES); E.recs.r1 = { de: k.id, s: k.s, p: k.p, t: k.t, i: k.i.map(([i, q]) => [i, q * 2]) }; }
    else if (geste > .93) j = plus(j, entre(r, 1, 2));
    if (r() < .8) { const o = pris(E), s = suivre(V(E), j); for (const [c, k, v1] of s) if (c === 'pris' && v1 === null && E.pris[`${M}~${k}`]?.L && k.slice(0, 10) < plus(j, -7)) partis = somme(partis, pris({ pris: { x: E.pris[`${M}~${k}`] } })); ecrire(E, s); assert.deepEqual(suivre(V(E), j), [], 'une deuxième fois ne fait rien'); if (Object.values(E.pris).filter(p => p.L).length < avantPris) rendus++; void o; }
    pareil(somme(stock(E), pris(E), partis), depart, `pas ${x}`); assert.ok(Object.values(E.pan).every(b => b.q > 0));
  }
}); assert.ok(gestes > 1500 && rendus > 200, `${gestes} gestes, ${rendus} rendus`); });

test('à la fin, seuls les plats vraiment cuisinés manquent, quel que soit le chemin', () => { let n = 0, compares = 0; cas(g => {
  const { r, E } = maison(g, 1); for (const k in E.plan) delete E.plan[k].de; const depart = stock(E), fin = plus(J0, 3), dit = {}; let j = J0;
  /* Des avis changés plusieurs fois, dont certains reçus après minuit (téléphone resté hors ligne). */
  for (; j <= fin; j = plus(j, 1)) for (let x = 0; x < 8; x++) { const v = V(E), K = Object.keys(v.plan).filter(k => k.slice(0, 10) >= J0 && k.slice(0, 10) <= j); if (K.length) { const k = un(r, K), e = un(r, [1, 2]); dit[k] = e; ecrire(E, marquer(v, k, e)); n++; } if (r() < .6) passer(E, j); }
  passer(E, plus(fin, 1)); const v = V(E), attendu = {};
  for (const k in v.plan) if (k.slice(0, 10) <= fin) { const e = v.plan[k], rec = C.recette(E, e.r); if (e.reste || dit[k] === 2) continue; for (const [i, q] of rec.i) if (ING[i]) attendu[i] = (attendu[i] || 0) + q * (e.n ?? e.p) / rec.p; }
  if (Object.keys(attendu).length) compares++; const manque = {}; for (const i in depart) manque[i] = depart[i] - (stock(E)[i] || 0); pareil(manque, attendu, 'retiré');
}); assert.ok(n > 5000 && compares > 250, `${n}, ${compares}`); });

test('téléphone hors ligne : « pas cuisiné » arrivé le lendemain rend tout, une fois', () => {
  const E = C.etatVide(); E.reg[`conso~${M}`] = plus(J0, -1); const k = `${J0}|d`; ecrire(E, [['plan', k, { r: 'curry', p: 2 }], ['pan', 'a', { i: 'poulet', q: 250, exp: plus(J0, 1) }], ['pan', 'b', { i: 'poulet', q: 5000, exp: plus(J0, 200), gel: 1 }]]);
  const depart = structuredClone(E.pan), q = C.recette(E, 'curry').i.find(x => x[0] === 'poulet')[1] * 2 / C.recette(E, 'curry').p; passer(E, plus(J0, 1)); assert.equal(stock(E).poulet, 5250 - q); assert.equal(etatDe(V(E), k), null);
  ecrire(E, marquer(V(E), k, 2)); passer(E, plus(J0, 1)); passer(E, plus(J0, 1)); assert.deepEqual(E.pan, depart); assert.equal(etatDe(V(E), k), 'non');
  ecrire(E, marquer(V(E), k, 1)); passer(E, plus(J0, 2)); assert.equal(stock(E).poulet, 5250 - q); passer(E, plus(J0, 9)); assert.deepEqual(E.pris, {}); ecrire(E, marquer(V(E), k, 2)); passer(E, plus(J0, 9)); assert.equal(stock(E).poulet, 5250 - q, 'trop tard : plus rien ne bouge'); assert.ok(!corrigeable(V(E), k, plus(J0, 9)));
});
test('un aliment recompté depuis garde son compte', () => {
  const E = C.etatVide(); E.reg[`conso~${M}`] = plus(J0, -1); const k = `${J0}|d`; ecrire(E, [['plan', k, { r: 'curry', p: 2 }], ['pan', 'a', { i: 'poulet', q: 900, exp: plus(J0, 9) }], ['pan', 'r', { i: 'riz', q: 900, exp: plus(J0, 90) }]]); passer(E, plus(J0, 1));
  ecrire(E, [['pan', 'a', { i: 'poulet', q: 700, exp: plus(J0, 9) }], ['verif', 'poulet', { d: plus(J0, 1), q: 700 }]]); ecrire(E, marquer(V(E), k, 2)); passer(E, plus(J0, 1)); assert.deepEqual([stock(E).poulet, stock(E).riz], [700, 900]);
});
test('pas cuisiné : plus rien à acheter, le reste prévu se cuisine à la place, et se raviser remet tout', () => {
  const E = C.etatVide(), a = `${J0}|l`, b = `${J0}|d`, c = `${plus(J0, 1)}|l`; ecrire(E, [['plan', a, { r: 'curry', p: 2 }], ['plan', b, { r: 'curry', de: a, p: 2 }], ['plan', c, { r: 'curry', de: a, p: 3 }]]); const S = C.seanceTout(V(E), J0), av = C.calculer(V(E), S, J0), plan = JSON.stringify(E.plan);
  ecrire(E, marquer(V(E), a, 2)); const v = V(E); assert.ok(v.plan[a].non && !v.plan[b].reste); assert.equal(v.plan[b].n, 5); assert.deepEqual([v.plan[c].reste, v.plan[c].de], [1, b]); assert.ok(C.calculer(v, S, J0).tot.poulet < av.tot.poulet); assert.equal(JSON.stringify(E.plan), plan);
  ecrire(E, marquer(v, a, null)); assert.deepEqual(C.calculer(V(E), S, J0), av);
  ecrire(E, marquer(V(E), a, 2)); assert.equal(vus(E, J0).curry, 0); delete E.plan[`${M}~${b}`]; delete E.plan[`${M}~${c}`]; assert.equal(vus(E, J0).curry, undefined, 'pas cuisiné : le plat peut être reproposé');
});
test('marque : suit le plat déplacé et notre version, pas un autre plat ; « pas cuisiné » ne voyage pas', () => {
  const E = C.etatVide(), a = `${J0}|l`, b = `${plus(J0, 1)}|d`; E.reg[`conso~${M}`] = plus(J0, -1); ecrire(E, [['plan', a, { r: 'curry', p: 2 }], ['plan', b, { r: 'granola', p: 2 }], ['pan', 'z', { i: 'poulet', q: 5000, exp: plus(J0, 9) }]]);
  ecrire(E, marquer(V(E), a, 1)); passer(E, J0); const q = stock(E).poulet; assert.ok(q < 5000); ecrire(E, echanger(V(E), a, b)); passer(E, J0); assert.equal(stock(E).poulet, q); assert.ok(C.dejaCuit(V(E), b) && !C.dejaCuit(V(E), a)); ecrire(E, echanger(V(E), a, b)); passer(E, J0); assert.equal(stock(E).poulet, q);
  const o = C.recette(E, 'curry'); ecrire(E, [['recs', 'r1', { de: 'curry', s: o.s, p: o.p, t: o.t, i: o.i }], ['plan', a, { r: 'r1', p: 6 }]]); passer(E, J0); assert.equal(stock(E).poulet, q); ecrire(E, [['plan', a, { r: 'granola', p: 2 }]]); passer(E, J0); assert.equal(stock(E).poulet, 5000, 'remplacé : rendu');
  ecrire(E, marquer(V(E), a, 2)); ecrire(E, echanger(V(E), a, b)); assert.ok(!Object.values(V(E).plan).some(e => e.non));
});
test('reporter : le plat change de jour, ses restes suivent, rien n\'est cuisiné avant d\'exister', () => { let n = 0; cas(g => {
  const { r, E } = maison(g), v = V(E), K = Object.keys(v.plan).filter(k => !v.plan[k].reste && k.slice(0, 10) <= plus(J0, 4)); if (!K.length) return; const k = un(r, K), vers = `${plus(J0, entre(r, 0, 6))}|${un(r, ['l', 'd'])}`, avantR = v.plan[k].r, ops = reporter(v, k, vers, J0, 2); if (!avant(k, vers)) return assert.deepEqual(ops, []); n++;
  ecrire(E, ops); assert.deepEqual(accorder(E.plan), []); const w = V(E); assert.equal(w.plan[vers].r, avantR); assert.ok(!w.plan[vers].reste && !w.plan[vers].non); assert.ok(k.slice(0, 10) <= J0 ? w.plan[k].non : !w.plan[k]);
  for (const x in w.plan) if (w.plan[x].reste) { const o = w.plan[w.plan[x].de]; assert.ok(o && avant(w.plan[x].de, x) && !o.reste && !o.non && o.r === w.plan[x].r); }
}); assert.ok(n > 120, `${n}`); });
test('cuisiné : ce repas ne revient plus dans la liste, même avec plus de convives', () => { let n = 0; cas(g => {
  const { r, E } = maison(g, 1); for (const k in E.plan) delete E.plan[k].de; const k = `${J0}|d`, S = C.seanceTout(V(E), J0); ecrire(E, [['plan', k, { r: un(r, RECETTES).id, p: 2 }]]); ecrire(E, marquer(V(E), k, 1)); passer(E, J0); const sans = structuredClone(E); delete sans.plan[`${M}~${k}`];
  ecrire(E, [['plan', k, { r: E.plan[`${M}~${k}`].r, p: 6 }]]); passer(E, J0); assert.deepEqual(C.calculer(V(E), S, J0).tot, C.calculer(V(sans), S, J0).tot); n++;
}); assert.equal(n, 300); });
test('déplacé ou remplacé après coup : la trace dit ce qui a vraiment été pris', () => {
  const E = C.etatVide(), a = `${J0}|d`, b = `${plus(J0, 1)}|d`; E.maisons[M] = { n: 'M' }; E.gens = { a: { n: 'A', m: M }, b: { n: 'B', m: M } }; E.presence[`b|${plus(J0, 1)}`] = '-'; E.reg[`conso~${M}`] = plus(J0, -1);
  ecrire(E, [['plan', a, { r: 'curry' }], ['pan', 'z', { i: 'poulet', q: 5000, exp: plus(J0, 9) }], ['pan', 'y', { i: 'saumon', q: 5000, exp: plus(J0, 9) }]]); ecrire(E, marquer(V(E), a, 1)); passer(E, J0); const q = stock(E).poulet;
  ecrire(E, echanger(V(E), a, b)); passer(E, J0); assert.equal(V(E).plan[b].p, 1); assert.equal(stock(E).poulet, q, 'cuisiné pour deux, même mangé seul'); ecrire(E, echanger(V(E), b, a)); passer(E, J0); assert.equal(stock(E).poulet, q);
  const autre = RECETTES.find(r => r.i.some(x => x[0] === 'saumon') && !r.i.some(x => x[0] === 'poulet')); passer(E, plus(J0, 1)); ecrire(E, [['plan', a, { r: autre.id }]]); passer(E, plus(J0, 1)); assert.equal(stock(E).poulet, 5000); assert.ok(stock(E).saumon < 5000, 'l\'autre plat est retiré');
  E.fait[`${M}~${plus(J0, -3)}|d`] = { r: 'curry', e: 1 }; E.plan[`${M}~${plus(J0, -3)}|d`] = { r: 'curry' }; assert.deepEqual(suivre(V(E), plus(J0, 1)), [], 'jour fermé sans trace');
});
test('deux repas de suite pas cuisinés : le suivant prend la main ; reporté, les restes viennent du nouveau jour', () => {
  const E = C.etatVide(), a = `${J0}|l`, b = `${J0}|d`, c = `${plus(J0, 2)}|l`, d = `${plus(J0, 2)}|d`; ecrire(E, [['plan', a, { r: 'curry', p: 2 }], ...[b, c, d].map(k => ['plan', k, { r: 'curry', de: a, p: 2 }])]);
  const F = structuredClone(E); ecrire(E, marquer(V(E), a, 2)); ecrire(E, marquer(V(E), b, 2)); const v = V(E); assert.equal(v.plan[c].n, 4); assert.equal(v.plan[d].de, c);
  ecrire(F, reporter(V(F), a, `${plus(J0, 1)}|d`, J0, 2)); const w = V(F); assert.equal(w.plan[`${plus(J0, 1)}|d`].n, 6); assert.deepEqual([w.plan[c].de, w.plan[d].de], [`${plus(J0, 1)}|d`, `${plus(J0, 1)}|d`]); assert.ok(!w.plan[b].reste && w.plan[b].p === 2);
});
test('ce qui risque de se perdre après une annulation', () => {
  const E = C.etatVide(); ecrire(E, [['pan', 'a', { i: 'poulet', q: 400, exp: plus(J0, 2) }], ['pan', 'b', { i: 'riz', q: 900, exp: plus(J0, 200) }]]); assert.deepEqual(orphelins(V(E), C.recette(E, 'curry'), J0).map(x => x.i), ['poulet']);
  ecrire(E, [['plan', `${plus(J0, 1)}|d`, { r: 'poulet', p: 8 }]]); assert.deepEqual(orphelins(V(E), C.recette(E, 'curry'), J0), []);
});
void TOUS;
