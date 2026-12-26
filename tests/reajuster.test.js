/** Réajuster la semaine en cours : ce qui est fixé ne bouge pas, chaque changement sert à quelque chose, et l'aperçu dit vrai. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { lundi, plus } from '../partage/dates.js';
import { ING } from '../partage/ingredients.js';
import { chez, presents, ranger } from '../partage/maisons.js';
import { bilan, changeables, reajuster } from '../partage/reajuster.js';
import { faisable } from '../partage/materiel.js';
import { RECETTES } from '../partage/recettes.js';
import { table } from '../partage/regimes.js';
import { accorder, avant, restesDe } from '../partage/restes.js';
import { completer } from '../partage/semaine.js';
import { appliquer } from '../partage/synchro.js';
import { entre, hasard, un } from './hasard.js';

const M = 'm1', AUJ = '2027-01-06', LUN = lundi(AUJ), ids = Object.keys(ING).filter(i => !['maison', 'drink'].includes(ING[i].rayon)), V = E => chez(E, M);
function maison(g) {
  const r = hasard(g), E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.gens.a = { n: 'A', m: M }; E.gens.b = { n: 'B', m: M }; if (r() < .3) E.regime['b|f_viande'] = { v: 2 }; if (r() < .2) E.equip[`${M}~four`] = 2;
  appliquer(E, ranger(M, completer(E, { maison: M, lundi: LUN, auj: LUN, gens: j => presents(E, M, j), alea: r }).ops)); let n = 0;
  for (const k of Object.keys(E.plan)) { if (r() < .1) delete E.plan[k]; else if (r() < .1) E.plan[k] = { r: un(r, RECETTES).id }; else if (r() < .1) E.plan[k].p = entre(r, 1, 6); } appliquer(E, accorder(E.plan));
  for (const k in E.plan) if (r() < .25) E.fait[k] = { r: E.plan[k].r, e: k.slice(3, 13) > AUJ ? 3 : un(r, [1, 2, 3]) };
  for (let x = entre(r, 2, 22); x--;) { const i = un(r, ids); E.pan[`${M}~l${n++}`] = { i, q: ING[i].paquet * (.3 + r()), exp: plus(AUJ, Math.min(ING[i].garde, entre(r, 0, 12))) }; }
  return { r, E, des: `${AUJ}|${un(r, ['m', 'l', 'd'])}` };
}
const faire = (E, des, plusDe = {}) => reajuster(E, { maison: M, lundi: LUN, auj: AUJ, des, gens: j => presents(E, M, j), ...plusDe });
const cas = (n, f) => { for (let g = 1; g <= n; g++) try { f(g); } catch (e) { e.message = `graine ${g} : ${e.message}`; throw e; } };

test('réajuster : rien de fixé ne bouge, tout sous-ensemble choisi est juste et annoncé juste', () => { let changes = 0, fixes = 0; cas(120, g => {
  const { r, E, des } = maison(g), copie = JSON.stringify(E), v = V(E), P = faire(E, des, r() < .5 ? { alea: hasard(g) } : {}); assert.equal(JSON.stringify(E), copie, 'l\'aperçu n\'écrit rien');
  const tous = P.groupes.map((_, i) => i), avant0 = P.etat([]), note = L => P.etat(L).note; if (tous.length) { changes++; for (const i of tous) if (!P.groupes[i].some(x => { const q = C.recette(E, x.avant.r); return !faisable(v, q) || table(E, presents(E, M, x.k.slice(0, 10)), q, x.k.slice(0, 10)).v === 'non'; })) assert.ok(note(tous) < note(tous.filter(x => x !== i)), 'chaque changement sert à quelque chose'); }
  for (const choisis of [tous, tous.filter(() => r() < .5)]) {
    const F = structuredClone(E), ops = P.ops(choisis); appliquer(F, ranger(M, ops)); assert.deepEqual(accorder(F.plan), [], 'les restes tiennent'); assert.deepEqual(bilan(V(F), LUN, AUJ), P.etat(choisis), 'l\'aperçu dit vrai'); const w = V(F);
    for (const k in v.plan) { const e = v.plan[k], fixe = avant(k, des) || e.ok || e.cuit || e.non || k.slice(0, 10) > plus(LUN, 6); if (fixe) { fixes++; assert.equal(w.plan[k].r, e.r, `${k} fixé`); assert.equal(!!w.plan[k].reste, !!e.reste); } if (e.reste && v.plan[e.de].ok) assert.equal(w.plan[k].de, e.de); if (E.plan[`${M}~${k}`].p ) assert.equal(w.plan[k].p, E.plan[`${M}~${k}`].p); }
    assert.deepEqual(Object.keys(w.plan).sort(), Object.keys(v.plan).sort(), 'aucun repas ajouté ni perdu');
    for (const [, k, e] of ops) if (!e.de && e.r !== v.plan[k].r) { assert.ok(faisable(w, C.recette(E, e.r))); assert.equal(table(E, presents(E, M, k.slice(0, 10)), C.recette(E, e.r), k.slice(0, 10)).v, 'ok'); }
    for (const k in w.plan) if (w.plan[k].reste) assert.ok(![1, 2].includes(E.fait[`${M}~${w.plan[k].de}`]?.e) || v.plan[k].reste, 'pas de nouveau reste d\'un plat déjà cuisiné');
  }
  void avant0;
}); console.log(`# semaines changées ${changes} sur 120, repas fixés vérifiés ${fixes}`); assert.ok(changes > 60 && fixes > 500); });
test('ce qui va périmer passe avant : le poulet et la crème ouverts sont cuisinés cette semaine', () => {
  const E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.gens.a = { n: 'A', m: M }; E.gens.b = { n: 'B', m: M }; for (const [k, r] of [['06|d', 'chili'], ['07|d', 'dahl'], ['08|d', 'saumon']]) if (C.recette(E, r)) E.plan[`${M}~2027-01-${k}`] = { r };
  for (const i of ['riz', 'oignon', 'ail', 'huile', 'curry', 'coco', 'tomate', 'poulet', 'epinard']) E.pan[`${M}~${i}`] = { i, q: ING[i].paquet, exp: plus(AUJ, i === 'poulet' ? 2 : ING[i].garde) };
  const P = faire(E, `${AUJ}|d`), tous = P.groupes.map((_, i) => i); const perdu = L => P.etat(L).perdus.find(x => x.i === 'poulet')?.q || 0; assert.equal(perdu([]), ING.poulet.paquet); assert.ok(perdu(tous) <= perdu([]) / 2); assert.ok(P.etat(tous).acheter.length < P.etat([]).acheter.length);
});
test('un plat devenu impossible change même sans rien économiser, et on dit pourquoi ; on ne bouscule pas la semaine pour presque rien', () => {
  const E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.gens.a = { n: 'A', m: M }; E.plan[`${M}~${AUJ}|d`] = { r: 'lasagnes' }; for (const [i] of C.recette(E, 'lasagnes').i) E.pan[`${M}~${i}`] = { i, q: 5000, exp: plus(AUJ, 60) };
  assert.deepEqual(faire(E, `${AUJ}|d`).groupes, []); E.equip[`${M}~four`] = 2; const P = faire(E, `${AUJ}|d`); assert.equal(P.groupes.length, 1); assert.deepEqual(P.impossibles, [true]);
  cas(60, g => { const { E: F, des } = maison(g), Q = faire(F, des), tous = Q.groupes.map((_, i) => i); if (!Q.impossibles.includes(true)) assert.ok(Q.etat([]).note - Q.etat(tous).note >= Q.groupes.flat().length * .75 - 1e-9); });
});
test('note : le même plat cuisiné deux fois dans la semaine coûte, un reste non', () => {
  const E = C.etatVide(); E.maisons[M] = { n: 'M' }; const n = p => { E.plan = Object.fromEntries(p.map(([k, e]) => [`${M}~2027-01-${k}`, e])); return bilan(V(E), LUN, AUJ); }, a = { r: 'curry', p: 2 };
  const un1 = n([['07|d', a]]), deux = n([['07|d', a], ['09|d', a]]); assert.equal(deux.note - deux.acheter.length - (un1.note - un1.acheter.length), 2); const reste = n([['07|d', a], ['08|l', { r: 'curry', de: '2027-01-07|d' }]]); assert.equal(reste.note - reste.acheter.length, un1.note - un1.acheter.length);
});
test('note : un frais qui se perd coûte, congelé ou loin de sa date il ne coûte rien', () => {
  const E = C.etatVide(); E.maisons[M] = { n: 'M' }; const n = b => { E.pan[`${M}~a`] = { i: 'poulet', q: 400, ...b }; return bilan(V(E), LUN, AUJ).note; };
  assert.ok(n({ exp: plus(AUJ, 2) }) > 1); assert.ok(n({ exp: plus(AUJ, 2), q: 200 }) < n({ exp: plus(AUJ, 2) })); assert.equal(n({ exp: plus(AUJ, 2), gel: 1 }), 0); assert.equal(n({ exp: plus(AUJ, 30) }), 0);
});
test('une semaine déjà bonne reste comme elle est', () => {
  const E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.gens.a = { n: 'A', m: M }; E.plan[`${M}~${AUJ}|d`] = { r: 'curry' }; for (const [i] of C.recette(E, 'curry').i) E.pan[`${M}~${i}`] = { i, q: C.recette(E, 'curry').i.find(x => x[0] === i)[1] / C.recette(E, 'curry').p, exp: plus(AUJ, 5) }; assert.deepEqual(faire(E, `${AUJ}|d`).groupes, []);
  assert.deepEqual(changeables(V(E), LUN, `${plus(AUJ, 1)}|m`), []); void restesDe; E.plan[`${M}~${AUJ}|d`] = { r: 'effacee' }; assert.deepEqual(faire(E, `${AUJ}|d`).groupes, []);
});
