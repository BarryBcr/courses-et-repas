/** Session de courses, réserves par aliment, introuvables, magasins : vérifiés sur des centaines de maisons tirées au hasard. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { ecart, lundi, plus } from '../partage/dates.js';
import { horsListe, memeNom, nomSeul } from '../partage/hors-liste.js';
import { ING } from '../partage/ingredients.js';
import { RECETTES } from '../partage/recettes.js';
import { fixer, parAliment, parDate } from '../partage/reserves.js';
import { appliquer } from '../partage/synchro.js';

const AUJ = '2026-12-26', ids = Object.keys(ING).filter(i => ING[i].rayon !== 'maison'), un = (r, L) => L[r() * L.length | 0];
const des = g => { let n = g * 7919 + 13; return () => (n = n * 48271 % 2147483647) / 2147483647; }; let z = 0; const neuf = () => `n${++z}`;
function maison(g) {
  const r = des(g), E = C.etatVide(); for (let k = 0; k < 14; k++) if (r() < .5) for (const s of C.MOMENTS) if (r() < .6) E.plan[`${plus(AUJ, k)}|${s}`] = { r: un(r, RECETTES).id, p: 1 + (r() * 4 | 0) };
  for (let k = 0; k < r() * 25; k++) { const i = un(r, ids); E.pan[neuf()] = { i, q: 1 + (r() * ING[i].paquet | 0), exp: plus(AUJ, (r() * 60 | 0) - 3), ...(r() < .2 && ING[i].gel ? { gel: 1 } : {}), ...(r() < .2 ? { de: plus(AUJ, 2) } : {}) }; } return { r, E };
}
const cas = f => { for (let g = 1; g <= 300; g++) try { f(maison(g), g); } catch (e) { e.message = `graine ${g} : ${e.message}`; throw e; } };
const besoin = E => { const t = {}; for (const [k, e] of Object.entries(E.plan)) if (k.slice(0, 10) >= AUJ) for (const [i, n] of C.recette(E, e.r).i) if (ING[i]) t[i] = (t[i] || 0) + n * e.p / C.recette(E, e.r).p; return t; }, pres = (a, b, m) => assert.ok(Math.abs(a - b) < .06 + (ING[m]?.paquet || 0) * .001, `${m} : ${a} au lieu de ${b}`);

test('toutes les courses : chaque repas prévu est couvert, jusqu\'au dernier jour', () => cas(({ E }) => {
  const S = C.seanceTout(E, AUJ), c = C.calculer(E, S, AUJ), t = besoin(E); for (const i in t) pres((c.buy[i] || 0) + (c.use[i] || 0) + (c.late[i]?.q || 0), t[i], i);
  for (const i in c.buy) if (t[i]) assert.ok(c.fin[i] <= S.au);
}));
test('« J\'en ai » dans toutes les courses vaut pour cette semaine et la suivante', () => cas(({ E }) => {
  const S = C.seanceTout(E, AUJ), c = C.calculer(E, S, AUJ); for (const i in c.tot) { const q = (c.buy[i] || 0) + (c.late[i]?.q || 0); if (q) E.pan[neuf()] = { i, q, exp: plus(AUJ, Math.max(ING[i].garde, 14, ecart(AUJ, S.au))) }; }
  for (const s of [S, lundi(AUJ), plus(lundi(AUJ), 7)]) { const d = C.calculer(E, s, AUJ); for (const i in c.tot) { pres(d.buy[i] || 0, 0, `${i} encore demandé`); assert.ok(!d.late[i] || d.late[i].q < .06, i); } }
}));
test('tout prendre, même le fragile, puis terminer : plus rien à acheter, et rien de périmé avant son repas', () => cas(({ E }) => {
  const S = C.seanceTout(E, AUJ); for (const i in C.calculer(E, S, AUJ).late) E.geler[`${S.cle}|${i}`] = ING[i].gel ? 1 : 2; const c = C.calculer(E, S, AUJ); assert.deepEqual(c.late, {}); for (const i in c.buy) E.cart[`${S.cle}|${i}`] = 1;
  appliquer(E, C.terminer(E, { sem: S, auj: AUJ, mag: 'm', nomMag: 'M', nouvelId: neuf })); const d = C.calculer(E, S, AUJ); for (const i in d.buy) pres(d.buy[i], 0, i); for (const i in d.late) pres(d.late[i].q, 0, `${i} pris mais compté périmé avant son repas`); assert.deepEqual(E.cart, {});
}));
test('les coches de « toutes les courses » ne touchent pas celles d\'une semaine', () => { const S = C.seanceTout(C.etatVide(), AUJ); assert.notEqual(S.cle, lundi(AUJ)); assert.notEqual(S.cle, plus(lundi(AUJ), 7)); assert.ok(C.concerne(S.cle, plus(AUJ, 9))); assert.ok(!C.concerne(lundi(AUJ), plus(AUJ, 9))); });

test('réserves : une seule ligne par aliment, total exact, même avec dix lots', () => cas(({ E }) => {
  const L = parAliment(E); assert.equal(new Set(L.map(x => x.i)).size, L.length); assert.equal(L.length, new Set(Object.values(E.pan).map(p => p.i)).size);
  for (const x of L) { const v = Object.values(E.pan).filter(p => p.i === x.i).reduce((a, p) => a + p.q, 0); pres(x.q, v, x.i); pres(parDate(E, x.i).reduce((a, d) => a + d.q, 0), v, 'dates'); }
}));
test('« il m\'en reste n » donne exactement n, en retirant d\'abord ce qui périme', () => cas(({ r, E }) => {
  for (const x of parAliment(E)) {
    const n = un(r, [0, 1, x.q, x.q + 3, Math.max(1, Math.round(x.q / 2))]), autres = JSON.stringify(Object.entries(E.pan).filter(([, p]) => p.i !== x.i)), fin = Object.values(E.pan).filter(p => p.i === x.i).map(p => p.exp).sort().at(-1); appliquer(E, fixer(E, x.i, n, AUJ, neuf)); const y = parAliment(E).find(a => a.i === x.i);
    pres(y?.q || 0, n, x.i); assert.equal(JSON.stringify(Object.entries(E.pan).filter(([, p]) => p.i !== x.i)), autres, 'un autre aliment a bougé'); if (n && n < x.q) assert.ok(Object.values(E.pan).some(p => p.i === x.i && p.exp === fin), 'ce qui se garde le plus longtemps est parti en premier');
  }
}));

test('ingrédients à part : signalés une fois, plus réclamés une fois ajoutés ou à la maison', () => {
  const E = C.etatVide(); E.recs.a = { n: 'A', s: 'ld', p: 2, t: 9, h: '', i: [['riz', 100]], x: ['1 c. à café de cumin noir', '2 Star Anise'] }; E.recs.b = { ...E.recs.a, n: 'B', x: ['3 star anise'] }; E.plan[`${AUJ}|d`] = { r: 'a', p: 2 }; E.plan[`${plus(AUJ, 8)}|d`] = { r: 'b', p: 2 };
  const S = C.seanceTout(E, AUJ), L = horsListe(E, S, AUJ); assert.deepEqual(L.map(x => [x.nom, x.recettes.length]), [['Cumin noir', 1], ['Star Anise', 2]]);
  E.ings.x1 = { n: 'Star Anise', rayon: 'dry', u: 'p', paquet: 1, garde: 60, gel: 0 }; E.extra.x1 = 1; assert.deepEqual(horsListe(E, S, AUJ).map(x => x.nom), ['Cumin noir']); delete E.extra.x1; assert.equal(horsListe(E, S, AUJ).length, 2); E.pan.p = { i: 'x1', q: 1, exp: plus(AUJ, 9) }; assert.equal(horsListe(E, S, AUJ).length, 1);
  assert.equal(memeNom(E, 'huile de sésame'), 'huilesesame'); assert.equal(memeNom(E, 'huile de noix'), null, 'une huile inconnue n\'est pas de l\'huile'); for (const [s, n] of [['1/2 teaspoon Cloves', 'Cloves'], ['225g Sirloin steak', 'Sirloin steak'], ['Handful Basil', 'Basil'], ['500 g d’os à moelle', 'Os à moelle'], ['Un peu de sumac', 'Sumac'], ['1 Lime', 'Lime']]) assert.equal(nomSeul(s), n, s);
});
test('introuvable : dit pour ce magasin seulement, et effacé par un vrai prix', () => { const E = C.etatVide(); E.manque['a|riz'] = { d: AUJ, w: 'auto' }; assert.ok(C.absent(E, 'a', 'riz')); assert.ok(!C.absent(E, 'b', 'riz')); E.prix['a|riz'] = { p: 2, k: 1000, d: AUJ, w: 'main' }; assert.ok(!C.absent(E, 'a', 'riz')); });

test('deux magasins : le total annoncé est juste, jamais pire, et ne repose que sur de vrais prix', () => cas(({ r, E }) => {
  const M = ['a', 'b', 'c'], S = C.seanceTout(E, AUJ); for (const m of M) { E.mag[m] = { n: m }; for (const i of ids) { const h = r(); if (h < .8) E.prix[`${m}|${i}`] = { p: (1 + r() * 900 | 0) / 100, k: ING[i].paquet, d: AUJ, w: 'main' }; else if (h < .9) E.manque[`${m}|${i}`] = { d: AUJ, w: 'auto' }; } }
  const { buy } = C.calculer(E, S, AUJ), X = C.comparer(E, M, buy, S.cle), d = C.partager(E, M, buy, S.cle);
  for (const l of C.parArticle(E, M, buy, S.cle)) for (const m of M) { const p = C.prixDe(E, m, l.id); assert.equal(!!l.prix[m], !!p); if (p) { pres(l.prix[m].c, p.p * C.paquets(E, m, l.id, buy[l.id], S.cle).n, 'cellule'); assert.ok(l.min <= l.prix[m].c); } }
  if (!d) return; for (const i of d.ids) assert.ok(C.prixDe(E, d.b, i), 'article envoyé là où son prix est inconnu'); const surs = X.filter(C.fiable); pres(d.gain, Math.min(...surs.map(x => x.v)) - d.v, 'gain');
  if (X.find(x => x.id === d.a).absents === 0) assert.ok(d.v <= X.find(x => x.id === d.a).v + .01); for (const i of d.ids) E.achat[i] = d.b; const T = C.totalReparti(E, d.a, buy, S.cle); if (!T.m) pres(T.v, d.v, 'répartition réelle');
}));

test('le montant payé remplace l\'estimation, une dépense par magasin, sans rien changer aux réserves', () => cas(({ r, E }) => {
  const S = C.seanceTout(E, AUJ); for (const m of ['a', 'b']) { E.mag[m] = { n: m }; for (const i of ids) if (r() < .7) E.prix[`${m}|${i}`] = { p: 2, k: ING[i].paquet, d: AUJ, w: 'main' }; } const { buy } = C.calculer(E, S, AUJ); for (const i in buy) { if (r() < .5) E.achat[i] = 'b'; E.cart[`${S.cle}|${i}`] = 1; } if (!Object.keys(buy).length) return;
  const o = { sem: S, auj: AUJ, mag: 'a', nomMag: 'a', nouvelId: neuf }, sans = C.terminer(E, o), avec = C.terminer(E, { ...o, paye: { a: 41.37, b: 0 } }), h = L => L.filter(x => x[0] === 'hist').map(x => [x[2].s, x[2].v]), pan = L => L.filter(x => x[0] !== 'hist').map(x => [x[0], x[2]]);
  assert.deepEqual(h(avec), C.repartir(E, buy, 'a').a ? [['a', 41.37]] : []); assert.deepEqual(pan(avec), pan(sans));
}));
