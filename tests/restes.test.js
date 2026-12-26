/** Cuisiner une fois, manger deux fois ; cuisiner selon son temps. Vérifié sur des centaines de semaines tirées au hasard. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { ecart, jourSemaine, plus } from '../partage/dates.js';
import { ING } from '../partage/ingredients.js';
import { chez, ranger } from '../partage/maisons.js';
import { RECETTES } from '../partage/recettes.js';
import { table } from '../partage/regimes.js';
import { TOUS, accorder, avant, cibles, garder, source } from '../partage/restes.js';
import { limite, mesure, regler, temps } from '../partage/rythme.js';
import { completer } from '../partage/semaine.js';
import { appliquer } from '../partage/synchro.js';
import { entre, hasard, un } from './hasard.js';

const J = '2026-12-28', M = 'm1';
function monde(g) {
  const r = hasard(g), E = C.etatVide(); E.maisons[M] = { n: 'M' }; for (const x of ['a', 'b', 'c'].slice(0, entre(r, 1, 3))) E.gens[x] = { n: x, m: M };
  for (let i = -1; i < 10; i++) for (const s of TOUS) if (r() < .5) E.plan[`${M}~${plus(J, i)}|${s}`] = { r: un(r, RECETTES).id, ...(r() < .3 ? { p: entre(r, 1, 6) } : {}) };
  for (let i = 0; i < 6; i++) { const k = un(r, Object.keys(E.plan)).slice(3), d = un(r, cibles(k)); jouer(E, garder(chez(E, M), k, d, 2)); } return { r, E };
}
/** Comme sur le téléphone : l'opération, puis ce qu'elle entraîne. */
const jouer = (E, ops) => { const L = ranger(M, ops); appliquer(E, L); appliquer(E, accorder(E.plan)); };
const cas = f => { for (let g = 1; g <= 300; g++) try { f(monde(g), g); } catch (e) { e.message = `graine ${g} : ${e.message}`; throw e; } };
const sain = E => { const P = Object.fromEntries(Object.entries(E.plan).map(([k, v]) => [k.slice(3), v])); for (const k in P) if (P[k].de) { assert.equal(source(P, k), P[k].de, `reste orphelin ${k}`); assert.equal(P[k].r, P[P[k].de].r, `reste d'un autre plat ${k}`); } assert.deepEqual(accorder(E.plan), []); };
const bouches = (E, k) => { const e = E.plan[`${M}~${k}`]; return e.p ?? (k.endsWith('c') ? 0 : Object.keys(E.gens).length); };

test('un reste n\'achète rien, et le plat d\'origine est cuisiné pour tout le monde', () => cas(({ E }) => {
  const attendu = {}; for (const k in E.plan) { const n = k.slice(3); if (n.slice(0, 10) < J) continue; const e = E.plan[k], o = e.de ? E.plan[`${M}~${e.de}`] : e; if (e.de && e.de.slice(0, 10) < J) continue; const r = C.recette(E, o.r); for (const [i, q] of r.i) if (ING[i]) attendu[i] = (attendu[i] || 0) + q * bouches(E, n) / r.p; }
  const { tot } = C.calculer(chez(E, M), C.seanceTout(chez(E, M), J), J); for (const i of new Set([...Object.keys(tot), ...Object.keys(attendu)])) assert.ok(Math.abs((tot[i] || 0) - (attendu[i] || 0)) < .06, `${i} : ${tot[i]} au lieu de ${attendu[i]}`);
}));
test('déplacer, changer, effacer : jamais un reste orphelin, jamais un repas perdu', () => cas(({ r, E }) => {
  sain(E); for (let n = 0; n < 8; n++) {
    const P = Object.keys(E.plan).map(k => k.slice(3)); if (!P.length) return; const a = un(r, P), t = r();
    if (t < .5) { const b = `${plus(J, entre(r, 0, 9))}|${un(r, TOUS)}`, avantN = P.length; jouer(E, C.echanger(chez(E, M), a, b)); assert.equal(Object.keys(E.plan).length, avantN); }
    else if (t < .75) jouer(E, [['plan', a, { r: un(r, RECETTES).id }]]); else { jouer(E, [['plan', a, null]]); assert.equal(Object.keys(E.plan).length, P.length - 1); } sain(E);
  }
}));
test('deux téléphones en même temps : un lien cassé se cuisine normalement au lieu d\'être oublié', () => { const E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.gens.a = { n: 'a', m: M }; E.plan[`${M}~${J}|d`] = { r: 'curry', de: `${plus(J, -1)}|d` }; assert.ok(C.calculer(chez(E, M), C.seanceTout(chez(E, M), J), J).tot.riz > 0); });
test('garder puis annuler ne laisse rien ; trop loin, le reste passe au congélateur', () => { const E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.gens.a = { n: 'a', m: M }; const a = `${J}|d`, b = `${plus(J, 1)}|l`, c = `${plus(J, 4)}|l`; jouer(E, [['plan', a, { r: 'curry' }]]); jouer(E, garder(chez(E, M), a, b, 2)); assert.equal(chez(E, M).plan[a].n, 2); assert.equal(E.plan[`${M}~${b}`].gel, undefined); jouer(E, garder(chez(E, M), a, c, 2)); assert.equal(E.plan[`${M}~${c}`].gel, 1); assert.deepEqual(C.rappels(chez(E, M), plus(J, 3)).find(x => x.type === 'reste')?.plats, ['curry']); jouer(E, garder(chez(E, M), a, b, 2)); jouer(E, garder(chez(E, M), a, c, 2)); assert.deepEqual(Object.keys(E.plan), [`${M}~${a}`]); assert.equal(chez(E, M).plan[a].n, undefined); });
test('cuisine à l\'avance : personne à table, seulement les portions des jours suivants', () => { const E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.gens = { a: { n: 'a', m: M }, b: { n: 'b', m: M } }; const c = `${J}|c`; jouer(E, [['plan', c, { r: 'curry' }]]); const tot = () => C.calculer(chez(E, M), C.seanceTout(chez(E, M), J), J).tot; assert.deepEqual(tot(), {}); jouer(E, garder(chez(E, M), c, `${plus(J, 1)}|l`, 2)); assert.equal(tot().riz, C.recette(E, 'curry').i.find(x => x[0] === 'riz')[1] * 2 / C.recette(E, 'curry').p); });

test('compléter la semaine : le temps de chaque repas est respecté, les restes aussi', () => { let restes = 0; cas(({ r, E }, g) => {
  E.plan = {}; for (let k = 0; k < 6; k++) { const s = un(r, C.MOMENTS), x = entre(r, 1, 3); appliquer(E, ranger(M, [regler(chez(E, M), r() < .5 ? `${entre(r, 0, 6)}|${s}` : `${plus(J, entre(r, 0, 6))}|${s}`, x)])); } if (r() < .3) E.regime['a|f_lait'] = { v: 2 }; if (r() < .3) appliquer(E, ranger(M, [['rythme', 'presse', 30]]));
  const G = Object.keys(E.gens), { ops } = completer(E, { maison: M, lundi: J, auj: J, gens: () => G, alea: r }); appliquer(E, ranger(M, ops)); sain(E); const V = chez(E, M); let n = 0;
  for (const [, k, e] of ops) { const x = C.recette(E, V.plan[k].r); assert.equal(table(E, G, x, k.slice(0, 10)).v, 'ok', `${x.id} interdit`); if (e.de) { n++; assert.equal(temps(V, k), 1); assert.equal(temps(V, e.de), 3); assert.ok(ecart(e.de.slice(0, 10), k.slice(0, 10)) <= mesure(V, 'garde')); } else assert.ok(x.t <= limite(V, k), `${x.id} dure ${x.t} min pour ${limite(V, k)}`); }
  const expres = Object.keys(V.rythme).filter(k => k.length > 10 && V.rythme[k] === 1).length; assert.ok(n <= 3 + expres, `${n} restes`); restes += n;
}); assert.ok(restes > 300, `trop peu de restes proposés : ${restes}`); });
test('réglage de départ : midi 20 minutes au plus, soir sans limite, et tout se change', () => { const E = C.etatVide(); E.maisons[M] = { n: 'M' }; const V = () => chez(E, M), mardi = '2026-12-29'; assert.equal(jourSemaine(mardi), 2); assert.equal(limite(V(), `${mardi}|l`), 20); assert.equal(limite(V(), `${mardi}|d`), Infinity);
  const r = (k, x) => appliquer(E, ranger(M, [regler(V(), k, x)])); r('2|d', 1); assert.equal(limite(V(), `${mardi}|d`), 20); assert.equal(limite(V(), `${plus(mardi, 1)}|d`), Infinity); r(`${mardi}|d`, 2); assert.equal(limite(V(), `${mardi}|d`), 45); r('presse', 30); assert.equal(limite(V(), `${mardi}|l`), 30); r(`${mardi}|d`, 1); r('2|d', 3); r('presse', 20); assert.deepEqual(E.rythme, {}); assert.ok(avant(`${mardi}|c`, `${mardi}|d`)); });
test('déplacer un plat emmène le lien : ses restes viennent toujours de lui', () => cas(({ r, E }) => {
  const P = chez(E, M).plan, a = un(r, Object.keys(P).filter(k => Object.values(P).some(e => e.de === k)).concat('')); if (!a) return;
  const L = Object.keys(P).filter(k => P[k].de === a), b = Array.from({ length: 10 }, (_, i) => TOUS.map(s => `${plus(J, i - 1)}|${s}`)).flat().find(k => !P[k] && L.every(x => avant(k, x))); if (!b) return;
  jouer(E, C.echanger(chez(E, M), a, b)); for (const k of L) assert.equal(E.plan[`${M}~${k}`].de, b);
}));
test('un plat interdit déjà prévu n\'est jamais resservi en reste, et trois restes au plus par semaine', () => {
  const lait = RECETTES.filter(r => r.t >= 25 && r.s.includes('d')).find(r => { const E = C.etatVide(); E.gens.a = { n: 'a' }; E.regime['a|f_lait'] = { v: 2 }; return table(E, ['a'], r, J).v === 'non'; }), sur = RECETTES.filter(r => r.t >= 25 && r.s.includes('d')); assert.ok(lait); let trois = 0;
  for (let g = 1; g <= 60; g++) { const E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.gens.a = { n: 'a', m: M }; const interdit = g % 2; if (interdit) E.regime['a|f_lait'] = { v: 2 };
    for (let i = -1; i < 7; i++) E.plan[`${M}~${plus(J, i)}|d`] = { r: interdit ? lait.id : sur[(g + i + 1) % sur.length].id };
    const n = completer(E, { maison: M, lundi: J, auj: plus(J, -1), gens: () => ['a'], alea: hasard(g) }).restes; if (interdit) assert.equal(n, 0); else { assert.ok(n <= 3, `${n} restes`); if (n === 3) trois++; } }
  assert.ok(trois > 20);
});
