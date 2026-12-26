/**
 * L'écran Réserves, sur des maisons tirées au hasard. Chaque écriture suit le vrai chemin : vue de la maison, clés préfixées, contrôle du serveur.
 * Règles : un minimum ne s'achète jamais deux fois, aucune quantité négative, un repas cuisiné n'est retiré qu'une fois.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { ecart, lundi, plus } from '../partage/dates.js';
import { ING } from '../partage/ingredients.js';
import { chez, ranger } from '../partage/maisons.js';
import { RECETTES } from '../partage/recettes.js';
import * as R from '../partage/reserves.js';
import { appliquer } from '../partage/synchro.js';
import { T } from '../public/js/textes.js';
import { operation } from '../serveur/valider.js';
import { entre, hasard, un } from './hasard.js';

const AUJ = '2027-01-06', SEM = lundi(AUJ), SUIV = plus(SEM, 7), M = 'm1', AU = plus(AUJ, 13), ids = Object.keys(ING).filter(i => ING[i].rayon !== 'maison');
let n = 0; const id = () => `t${n++}`;
const somme = (V, i, ok = () => true) => Object.values(V.pan).reduce((a, p) => p.i === i && ok(p) ? a + p.q : a, 0);
const proche = (a, b, m, tol = .06) => assert.ok(Math.abs(a - b) <= tol, `${m} : ${a} au lieu de ${b}`);
const cas = f => { for (let g = 1; g <= 300; g++) try { f(g); } catch (e) { e.message = `graine ${g} : ${e.message}`; throw e; } };
/** Écrit comme le téléphone puis le serveur : rien ne doit être refusé, ni perdu en route. */
function ecrire(E, ops) { const L = ranger(M, structuredClone(ops)); for (const o of L) if (o[0] !== 'reg') assert.deepEqual(operation(o), o, `perdu ou refusé : ${JSON.stringify(o)}`); appliquer(E, L); for (const [k, p] of Object.entries(E.pan)) assert.ok(p.q >= 0 && Number.isFinite(p.q), `${k} négatif`); }
function maison(g) {
  const r = hasard(g), E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.maisons.m2 = { n: 'N' }; for (const p of 'abc') E.gens[p] = { n: p, m: M };
  for (let j = 0; j < 14; j++) for (const s of C.MOMENTS) if (r() < .5) E.plan[`${M}~${plus(SEM, j)}|${s}`] = { r: un(r, RECETTES).id, ...(r() < .4 ? { p: entre(r, 1, 6) } : {}) };
  const midi = `${M}~${AUJ}|l`, soir = `${M}~${AUJ}|d`; if (E.plan[midi] && r() < .5) E.plan[soir] = { r: E.plan[midi].r, de: `${AUJ}|l` };
  for (let i = entre(r, 5, 40); i--;) { const k = un(r, ids); E.pan[`${M}~${id()}`] = { i: k, q: entre(r, 1, ING[k].u === 'p' ? 20 : 1500), exp: plus(AUJ, entre(r, -3, 40)), ...(r() < .3 && ING[k].gel ? { gel: 1 } : {}), ...(r() < .2 ? { de: SUIV } : {}) }; }
  for (let i = entre(r, 1, 12); i--;) { const k = un(r, ids); E.mini[`${M}~${k}`] = entre(r, 1, ING[k].u === 'p' ? 12 : 2000); } for (let i = 4; i--;) if (r() < .5) E.extra[`${M}~${un(r, ids)}`] = entre(r, 1, 800);
  return { r, E, V: () => chez(E, M) };
}

test('minimum : acheté une seule fois, juste ce qui manque après les repas et les ajouts à la main', () => { let vus = 0; cas(g => {
  const { r, V } = maison(g), v = V(), S = un(r, [C.seanceSemaine(SEM), C.seanceSemaine(SUIV), C.seanceTout(v, AUJ)]), avec = C.calculer(v, S, AUJ), sans = C.calculer({ ...v, mini: {} }, S, AUJ);
  for (const i of new Set([...Object.keys(avec.buy), ...Object.keys(sans.buy), ...Object.keys(v.mini)])) {
    /* Oracle : on déroule les repas avec la fonction qui sert aux jours passés, puis on compte ce qui reste. */
    const { pris } = C.prendreDans(v, i, AUJ, S.au), reste = somme(v, i, p => p.exp >= AUJ) - pris, veut = Math.max(0, (v.mini[i] || 0) - reste - (v.extra[i] || 0));
    proche((avec.buy[i] || 0) - (sans.buy[i] || 0), veut, i); proche(avec.min[i] || 0, veut, `min ${i}`); if (veut > .1 && sans.buy[i] > .1) vus++;
  }
}); assert.ok(vus > 20, 'le cas « besoin et minimum ensemble » doit être couvert'); });
test('minimum : tout acheter vide la liste, et il y a bien le minimum après les repas, courses en avance comprises', () => cas(g => {
  const { r, E, V } = maison(g), tot = r() < .5, jour = tot ? AUJ : C.jourCourses(SUIV, AUJ), av = C.calculer(V(), SUIV, jour); for (const i in av.buy) ecrire(E, [['cart', `${SUIV}|${i}`, 1]]);
  ecrire(E, C.terminer(V(), { sem: SUIV, auj: jour, mag: 'm', nomMag: 'M', nouvelId: id })); const ap = C.calculer(V(), SUIV, jour); 
  /* Seule exception : un achat frais libère un vieux lot de longue garde, qui sert alors un repas noté « à acheter plus tard ». Le minimum remonte d'autant, jamais de plus que ce que cet achat-là évite. */
  for (const i in ap.min) assert.ok(av.late[i] && ap.min[i] + (ap.late[i]?.q || 0) <= av.late[i].q + .06, `minimum racheté : ${i}`); if (!tot) for (const i in ap.buy) assert.ok(ap.min[i], `racheté : ${i}`);
  const reste = C.apresRepas(V(), jour, plus(SUIV, 6)); for (const i in V().mini) if (!av.late[i]) assert.ok((reste[i] || 0) >= V().mini[i] - .02, `${i} sous le minimum`);
}));
test('minimum : un article retiré de la liste le reste, un produit de la maison ou un article libre n\'y entre pas', () => {
  const E = C.etatVide(), V = () => chez(E, M); E.ings.x1 = { n: 'Truc', rayon: 'other', u: 'p', paquet: 1, garde: 30, gel: 0 }; ecrire(E, [['mini', 'oeuf', 6], ['mini', 'lessive', 1], ['mini', 'x1', 2]]);
  assert.deepEqual(C.calculer(V(), SEM, AUJ).buy, { oeuf: 6 }); ecrire(E, [['skip', `${SEM}|oeuf`, 1]]); const c = C.calculer(V(), SEM, AUJ); assert.deepEqual([c.buy, c.retires], [{}, ['oeuf']]); assert.deepEqual(C.calculer(chez(E, 'm2'), SEM, AUJ).buy, {});
});

test('« J\'ai cuisiné » puis le passage du jour : exactement comme le passage du jour seul', () => { let vus = 0; cas(g => {
  const { r, E, V } = maison(g); E.reg[`conso~${M}`] = plus(AUJ, -1); const temoin = structuredClone(E), K = ['d', 'l', 'm'].map(s => `${AUJ}|${s}`).filter(k => V().plan[k] && r() < .7);
  for (const k of K) {
    const v = V(), e = v.plan[k], ops = C.cuisiner(v, k, AUJ); if (e.reste || !(e.n ?? e.p)) { assert.deepEqual(ops, [], 'un reste ne consomme rien'); continue; }
    const attendu = C.recette(E, e.r).i.map(([i, q]) => [i, Math.min(q * (e.n ?? e.p) / C.recette(E, e.r).p, somme(v, i, p => p.exp >= AUJ && AUJ >= (p.de || '')))]); ecrire(E, ops); vus++;
    for (const [i, q] of attendu) proche(somme(v, i) - somme(V(), i), q, `retiré tout de suite, ${i}`, .55);
    assert.deepEqual(C.cuisiner(V(), k, AUJ), [], 'deux appuis'); assert.ok(C.dejaCuit(V(), k));
  }
  const fin = X => appliquer(X, ranger(M, C.consommerPasses(chez(X, M), plus(AUJ, 1)))); fin(E); fin(temoin); assert.deepEqual(E.cuit, {});
  for (const i of ids) proche(somme(chez(E, M), i), somme(chez(temoin, M), i), i, .55 * (K.length + 1)); assert.deepEqual(C.consommerPasses(V(), plus(AUJ, 1)), []);
}); assert.ok(vus > 200); });
test('un repas cuisiné ne revient pas dans la liste, même après avoir changé les convives', () => cas(g => {
  const { r, E, V } = maison(g), k = `${AUJ}|d`; E.plan[`${M}~${k}`] = { r: un(r, RECETTES).id, p: 2 }; const S = C.seanceSemaine(SEM); ecrire(E, C.cuisiner(V(), k, AUJ)); const sans = chez({ ...E, plan: Object.fromEntries(Object.entries(E.plan).filter(([x]) => x !== `${M}~${k}`)) }, M);
  ecrire(E, [['plan', k, { r: E.plan[`${M}~${k}`].r, p: 6 }]]); assert.deepEqual(C.calculer(V(), S, AUJ), C.calculer(sans, S, AUJ));
}));
test('cuisiné : la marque suit le plat déplacé et notre version de la recette, pas un autre plat', () => {
  const E = C.etatVide(), a = `${AUJ}|l`, b = `${plus(AUJ, 1)}|d`, V = () => chez(E, M); ecrire(E, [['plan', a, { r: 'curry', p: 2 }], ['plan', b, { r: 'granola', p: 2 }], ['pan', 'z', { i: 'poulet', q: 5000, exp: plus(AUJ, 9) }]]);
  ecrire(E, C.cuisiner(V(), a, AUJ)); const q = somme(V(), 'poulet'); assert.ok(q < 5000); ecrire(E, C.echanger(V(), a, b)); assert.ok(C.dejaCuit(V(), b) && !C.dejaCuit(V(), a)); assert.equal(C.calculer(V(), SEM, AUJ).tot.poulet, undefined);
  ecrire(E, C.echanger(V(), a, b)); assert.ok(C.dejaCuit(V(), a)); const o = C.recette(E, 'curry'); ecrire(E, [['recs', 'r1', { de: 'curry', s: o.s, p: o.p, t: o.t, i: o.i }], ['plan', a, { r: 'r1', p: 2 }]]); assert.ok(C.dejaCuit(V(), a));
  ecrire(E, [['plan', a, { r: 'saumon', p: 2 }]]); assert.ok(!RECETTES.some(x => x.id === 'saumon') || !C.dejaCuit(V(), a)); assert.deepEqual(C.cuisiner(V(), b, AUJ), [], 'seulement le jour même');
});

test('moins, plus, fini : jamais négatif, le compte est juste, les autres aliments ne bougent pas', () => cas(g => {
  const { r, E, V } = maison(g); for (let t = 0; t < 12; t++) {
    const L = R.parAliment(V()), i = L.length && r() < .85 ? un(r, L).i : un(r, ids), av = V(), q = somme(av, i), pas = un(r, [-1, 1]) * R.saut(ING[i]), fini = r() < .2;
    ecrire(E, fini ? R.confirmer(av, i, 0, AUJ, id) : R.doser(av, i, pas, AUJ, id)); proche(somme(V(), i), fini ? 0 : Math.max(0, q + pas), i); for (const x of L) if (x.i !== i) assert.equal(somme(V(), x.i), somme(av, x.i));
    if (!somme(V(), i)) assert.equal(V().verif[i], undefined);
  }
}));
test('plus sur un aliment congelé ne crée pas de frais à manger demain', () => { const E = C.etatVide(); ecrire(E, [['pan', 'a', { i: 'poulet', q: 400, exp: plus(AUJ, 200), gel: 1 }]]); ecrire(E, R.doser(chez(E, M), 'poulet', 50, AUJ, id)); assert.deepEqual(Object.values(E.pan), [{ i: 'poulet', q: 450, exp: plus(AUJ, 200), gel: 1 }]); });
test('écran : chaque aliment une seule fois, le pressé en tête, ce qui passe sous le minimum annoncé', () => cas(g => {
  const { V } = maison(g), v = V(), X = R.ranges(v, AUJ, AU), L = Object.values(X).flat().map(x => x.i), reste = C.apresRepas(v, AUJ, AU); assert.equal(new Set(L).size, L.length); assert.deepEqual(new Set(L), new Set([...Object.values(v.pan).map(p => p.i), ...Object.keys(v.mini)]));
  const vite = new Set(X.vite.map(x => x.i)), bientot = new Set(X.bientot.map(x => x.i)); for (const i of L) { assert.equal(vite.has(i), Object.values(v.pan).some(p => p.i === i && !p.gel && ecart(AUJ, p.exp) <= 3), i); if (!vite.has(i) && v.mini[i]) assert.equal(bientot.has(i), (reste[i] || 0) < v.mini[i] - .01, i); }
  for (const x of X.congel) assert.ok(x.gel === x.q || ING[x.i].rayon === 'frozen'); for (const x of X.frigo) assert.ok(['veg', 'meat', 'fresh'].includes(ING[x.i].rayon));
}));

test('vérification : 258 gousses d\'ail, un périmé, un vieux paquet ; le reste n\'est pas demandé', () => {
  const E = C.etatVide(), V = () => chez(E, M), lot = (k, i, q, exp) => ['pan', k, { i, q, exp }]; ecrire(E, [lot('a', 'ail', 258, plus(AUJ, 50)), lot('b', 'yaourt', 500, plus(AUJ, -1)), lot('c', 'riz', 800, plus(AUJ, 365 - 45)), lot('d', 'pates', 500, plus(AUJ, 540 - 5)), lot('e', 'lait', 6000, plus(AUJ, 90))]);
  const L = R.douteux(V(), AUJ, AU); assert.deepEqual(L.map(x => [x.i, x.raison]), [['ail', 'trop'], ['yaourt', 'perime'], ['riz', 'vieux']]); assert.equal(L[2].depuis, plus(AUJ, -45)); assert.ok(R.aVerifier(V(), AUJ, L));
  ecrire(E, R.doser(V(), 'ail', -1, AUJ, id)); assert.equal(R.douteux(V(), AUJ, AU)[0].i, 'ail', 'toucher moins ne confirme pas 257');
  ecrire(E, [['verif', 'semaine', { d: AUJ }]]); assert.ok(!R.aVerifier(V(), plus(AUJ, 6), L) && R.aVerifier(V(), plus(AUJ, 7), L) && !R.aVerifier(V(), plus(AUJ, 9), []));
});
test('vérification : oui, fini ou corriger fait taire la question, pour au moins une semaine', () => cas(g => {
  const { r, E, V } = maison(g); for (const x of R.douteux(V(), AUJ, AU)) { const t = r(), max = R.plafond(V(), x.i); ecrire(E, t < .4 ? [['verif', x.i, { d: AUJ, q: x.q }]] : R.confirmer(V(), x.i, t < .7 ? 0 : entre(r, 1, Math.floor(max)), AUJ, id)); }
  assert.deepEqual(R.douteux(V(), AUJ, AU), []); assert.ok(!R.douteux(V(), plus(AUJ, 7), AU).some(x => x.raison === 'vieux' && V().verif[x.i]));
}));
test('le serveur refuse ce qui n\'a pas de sens', () => { for (const o of [['mini', 'm1~oeuf', 0], ['mini', 'm1~oeuf', -2], ['mini', 'm1~oeuf', '3'], ['mini', 'oeuf', 3], ['cuit', 'm1~2027-01-06|x', 'curry'], ['cuit', 'm1~2027-01-06|d', 1], ['verif', 'm1~ail', {}], ['verif', 'm1~ail', { d: AUJ, q: -1 }], ['verif', 'm1~ail', 3]]) assert.throws(() => operation(o), JSON.stringify(o)); });
test('fichier et textes de l\'écran livrés, y compris ceux choisis selon le cas', () => { const lire = f => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8'); assert.match(lire('service-worker.js').match(/\[([^\]]*)\]\.map\(f => `\/js\//)[1], /'reserves'/); assert.match(lire('js/app.js'), /import '\.\/reserves\.js'/); for (const [, k] of lire('js/reserves.js').matchAll(/'(pv[A-Z]\w*)'/g)) assert.equal(T[k]?.length, 3, k); });
