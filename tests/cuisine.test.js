/** Cuisiner étape par étape : découpage, durées, quantités, heure où commencer. Les attendus sont écrits à la main, jamais recopiés du code. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as C from '../partage/calcul.js';
import { plus } from '../partage/dates.js';
import { citeQuantite, cites, decouper, durees, minutables, parEtape, portions, tranches } from '../partage/etapes.js';
import { chez, ranger } from '../partage/maisons.js';
import { RECETTES } from '../partage/recettes.js';
import { garder } from '../partage/restes.js';
import { HEURES, RECHAUFFER, horaire, mesure, prochain, regler } from '../partage/rythme.js';
import { appliquer } from '../partage/synchro.js';
import { operation } from '../serveur/valider.js';
import { entre, hasard, un } from './hasard.js';

const J = '2026-12-28', M = 'm1', monde = () => { const E = C.etatVide(); E.maisons[M] = { n: 'M' }; E.gens = { a: { n: 'a', m: M }, b: { n: 'b', m: M } }; return E; };
const jouer = (E, ops) => appliquer(E, ranger(M, ops)), S = (...L) => L.map(x => [].concat(x).map(m => m * 60)), lu = s => durees(s).map(d => d.s === d.max ? [d.s] : [d.s, d.max]);

test('toutes nos recettes, trois langues : les étapes recollées redonnent le texte, aucune n\'est vide', () => {
  for (const r of RECETTES) for (const h of r.h) { assert.equal(tranches(h).join(''), h, r.id); const L = decouper(h); assert.ok(L.length && L.every(x => x.trim())); assert.equal(L.join(' '), h, r.id); assert.ok(L.every(x => x.length < 330 && /[.!?]$/.test(x)), r.id); }
  assert.deepEqual(RECETTES.find(r => r.id === 'timman').h.map(h => decouper(h).length), [4, 4, 4]); assert.deepEqual(RECETTES.find(r => r.id === 'dolma').h.map(h => decouper(h).length), [5, 5, 5]);
});
test('mille textes au hasard : rien ne se perd', () => { const B = ['Cuire 10 min.', ' ', '\n', '\n\n', 'Step 1', '1.', 'Ajouter 1,5 litre', 'z. B.', 'Pour la sauce :', '!', '…', 'É', '»', ' "Ok."', '3', '\u00a0']; for (let g = 1; g <= 1000; g++) { const r = hasard(g), s = Array.from({ length: entre(r, 0, 25) }, () => un(r, B)).join(''); assert.equal(tranches(s).join(''), s); assert.equal(decouper(s).length > 0, !!s.trim()); } });
test('coupé aux bons endroits', () => {
  for (const [s, L] of [
    ["Ajouter 1,5 litre d'eau. Cuire.", ["Ajouter 1,5 litre d'eau.", 'Cuire.']], ['Add 1.5 litres of water. Cook.', ['Add 1.5 litres of water.', 'Cook.']],
    ['Verser env. 200 ml de lait. Mélanger.', ['Verser env. 200 ml de lait.', 'Mélanger.']], ['Mettre 2 c. à s. d’huile. Chauffer.', ['Mettre 2 c. à s. d’huile.', 'Chauffer.']], ['Une c. à s. Maïzena suffit. Remuer.', ['Une c. à s. Maïzena suffit.', 'Remuer.']],
    ['Gemüse, z. B. Karotten, schneiden. Braten.', ['Gemüse, z. B. Karotten, schneiden.', 'Braten.']], ['Mit ca. 200 ml Wasser kochen. Servieren.', ['Mit ca. 200 ml Wasser kochen.', 'Servieren.']], ['Nach 5 Min. Reis zugeben. Servieren.', ['Nach 5 Min. Reis zugeben.', 'Servieren.']],
    ['Cuire 10 min. Servir.', ['Cuire 10 min.', 'Servir.']], ['Four à 190 °C. Servir.', ['Four à 190 °C.', 'Servir.']], ['Ajouter 250 g. Remuer !  Goûter.', ['Ajouter 250 g.', 'Remuer !', 'Goûter.']],
    ['1. Couper. 2. Cuire.', ['1. Couper.', '2. Cuire.']], ['Couper les oignons. Les dorer.\nAjouter le riz.', ['Couper les oignons. Les dorer.', 'Ajouter le riz.']], ['STEP 1\r\nChop.\r\n\r\nSTEP 2\r\nFry.', ['STEP 1\r\nChop.', 'STEP 2\r\nFry.']], ['Pour la sauce :\nMixer.\nServir.', ['Pour la sauce :\nMixer.', 'Servir.']],
  ]) assert.deepEqual(decouper(s), L, s);
  const longue = 'Cuire doucement le riz dans beaucoup d’eau salée. '.repeat(12); assert.equal(decouper(`Saler.\n${longue}`).length, 13);
});
test('durées écrites, en trois langues', () => {
  for (const [s, L] of [
    ['Cuire 20 minutes.', [20]], ['Mijoter 1 h 30 à feu doux', [90]], ['1h30', [90]], ['1h30min', [90]], ['10 à 12 min', [[10, 12]]], ['10-12 min', [[10, 12]]], ['for 15 minutes', [15]], ['40 Minuten bei 190 °C', [40]], ['10 bis 12 Minuten', [[10, 12]]], ['15 to 20 minutes', [[15, 20]]], ['between 15 and 20 minutes', [[15, 20]]], ['entre 5 et 8 minutes', [[5, 8]]],
    ['1 hour', [60]], ['2 hours', [120]], ['1 h 15, then', [75]], ['1 Stunde 15 Minuten', [75]], ['1 hour and 10 minutes', [70]], ['une heure et demie', [90]], ['2 heures et demie', [150]], ['1½ hours', [90]], ['1 1/2 hours', [90]], ['1,5 Stunden', [90]], ['anderthalb Stunden', [90]], ['une demi-heure', [30]], ['half an hour', [30]], ['eine halbe Stunde', [30]], ["trois quarts d'heure", [45]], ["un quart d'heure", [15]], ['eine Viertelstunde', [15]], ['1 à 2 h', [[60, 120]]],
    ['cinq minutes', [5]], ['simmer for 1 more hour', [60]], ['7 to 8 more minutes', [[7, 8]]], ['1 weitere Stunde', [60]], ['30 s', [.5]], ['2h', [120]], ['two minutes', [2]], ['30 secondes', [.5]], ['2 min 30', [2.5]], ['a 30-minute rest', [30]], ['Cuire 10\u00a0min', [10]], ['Cuire les œufs 10 minutes et les haricots 8 minutes', [10, 8]], ['1 h 30 g de beurre', [60]], ['20 minutes à 200 °C puis 5 minutes', [20, 5]], ['200 - 20 minutes', [20]], ['10\u201312 min', [[10, 12]]], ['10 \u2014 12 min', [[10, 12]]], ['Couper en 2 et 10 minutes plus tard, servir', [10]],
  ]) assert.deepEqual(lu(s), S(...L), s);
  assert.equal(durees('Cuire 10 à 12 min.')[0].texte, '10 à 12 min'); assert.equal(durees('Cuire 20 minutes.')[0].texte, '20 minutes'); assert.deepEqual(minutables('Mariner 12 heures puis cuire 20 min').map(d => d.s), [1200]);
});
test('aucune température, quantité ni portion prise pour une durée', () => {
  for (const s of ['Four à 190 °C', '190°C/170°C fan', 'Bake at 350 F', 'bei 200 °C Umluft', 'Thermostat 6-7', '400 ml d\'eau', '1,5 litre', '200 g', '4 hamburgers', '2 minced onions', '6 mint leaves', '3 c. à s.', '2 heads of lettuce', '5 Handvoll', '4 Stücke', '2 steaks', 'pour 4 personnes', 'à l’heure', 'as thin as you can', 'eines Tages', '100 mL']) assert.deepEqual(durees(s), [], s);
  /* Sur nos vrais textes : les trois langues doivent donner les mêmes durées, et aucun nombre suivi d'un degré n'en est une. */
  for (const r of RECETTES) { const [a, b, c] = r.h.map(h => lu(h)); assert.deepEqual(b, a, r.id); assert.deepEqual(c, a, r.id); for (const h of r.h) { const T = [...h.matchAll(/(\d+)\s?°/g)].map(m => m[1] * 60); assert.ok(durees(h).every(d => !T.includes(d.s)), r.id); } }
});
test('le texte cite une quantité : on le dit quand les portions changent', () => { for (const s of ["400 ml d'eau", '1,5 litre', 'un verre d’eau', 'a glass of water', 'ein Glas Wasser', "un demi-litre d'eau", 'half a litre', 'einem halben Liter', '2 EL Öl', '200 g']) assert.ok(citeQuantite(s), s); for (const s of ['Cuire 20 minutes à 190 °C', 'Fry for 5 minutes', '4 gousses']) assert.ok(!citeQuantite(s), s); });

test('ingrédients de l\'étape : les bons, et jamais un autre', () => {
  const E = C.etatVide(), c = (id, l, k) => { const r = C.recette(E, id); return cites(E, r, decouper(r.h[l])[k]).sort(); };
  for (const l of [0, 1, 2]) { assert.deepEqual(c('curry', l, 0), ['coco', 'curry', 'oignon', 'poulet']); assert.deepEqual(c('curry', l, 1), ['riz']); assert.deepEqual(c('mafe', l, 1), ['arachide']); assert.deepEqual(c('nicoise', l, 0), ['haricotsverts', 'oeuf']); assert.deepEqual(c('masgouf', l, 1), ['oignon', 'tomate']); assert.deepEqual(c('thieb', l, 2), ['aubergine', 'carotte', 'chou']); }
  const r = { id: 'x', p: 2, i: [['lait', 100], ['coco', 200], ['beurre', 10], ['arachide', 50]] }; assert.deepEqual(cites(E, r, 'Verser le lait de coco et le beurre de cacahuète.').sort(), ['arachide', 'coco']);
  E.ings.x1 = { n: 'Sumac', u: 'g', rayon: 'dry', paquet: 50, garde: 99, gel: 0 }; assert.deepEqual(cites(E, { p: 2, i: [['x1', 3], ['riz', 100]] }, 'Parsemer de sumac.'), ['x1']);
});
test('quantités de l\'étape : portions vraiment cuisinées, restes compris', () => {
  const E = monde(), a = `${J}|d`; jouer(E, [['plan', a, { r: 'curry' }]]); const V = () => chez(E, M), p = () => portions(V().plan[a], V().plan[a].p), r = C.recette(E, 'curry'), L = decouper(r.h[0]); assert.equal(p(), 2);
  jouer(E, garder(V(), a, `${plus(J, 1)}|l`, 2)); assert.equal(p(), 4); assert.equal(portions(V().plan[`${plus(J, 1)}|l`], 2), 2); assert.equal(portions(null, 3), 3);
  const I = parEtape(E, r, L, p()); assert.equal(I[0].find(x => x.id === 'poulet').n, 600); assert.equal(I[1][0].n, 320); assert.equal(C.calculer(V(), C.seanceTout(V(), J), J).tot.poulet, 600);
  const t = C.recette(E, 'thieb'), T = parEtape(E, t, decouper(t.h[0]), 4); assert.ok(T[0].find(x => x.id === 'poisson').ailleurs); assert.ok(!T[0].find(x => x.id === 'ail').ailleurs);
});

/* Passe par le contrôle du serveur : un réglage qu'il refuserait serait annulé en silence sur le téléphone. */
const parServeur = ([c, k, v]) => { const [, k2, v2] = operation([c, `${M}~${k}`, v]); return [c, k2.slice(M.length + 1), v2]; };
test('quand commencer : heure du repas moins la durée, jamais négatif', () => {
  const E = monde(), V = () => chez(E, M); assert.deepEqual(horaire(V(), 'd', 35), { repas: 1170, duree: 35, debut: 1135 }); assert.deepEqual(horaire(V(), 'l', 20), { repas: 750, duree: 20, debut: 730 }); assert.equal(horaire(V(), 'd', 90, 1).debut, 1170 - 10); assert.equal(RECHAUFFER, 10); assert.equal(horaire(V(), 'm', 5), null);
  jouer(E, [regler(V(), 'heure_l', 600), regler(V(), 'heure_d', 1200)].map(parServeur)); for (const r of RECETTES) for (const s of 'ld') { const h = horaire(V(), s, r.t); assert.ok(h.debut >= 0 && h.debut + r.t === h.repas, r.id); } for (let t = 1; t <= 2000; t += 7) assert.ok(horaire(V(), 'l', t).debut >= 0);
  assert.equal(horaire(V(), 'd', 60).debut, 1140); jouer(E, [regler(V(), 'heure_d', 1170)]); assert.equal(mesure(V(), 'heure_d'), 1170); assert.deepEqual(Object.keys(E.rythme), [`${M}~heure_l`]);
});
test('le serveur accepte les heures de repas, et rien d\'absurde', () => { for (const [k, [a, b]] of Object.entries(HEURES)) { for (const v of [a, b]) assert.deepEqual(operation(['rythme', `${M}~${k}`, v]), ['rythme', `${M}~${k}`, v]); for (const v of [a - 1, b + 1, 1440, -5, 700.5, '750', NaN]) assert.throws(() => operation(['rythme', `${M}~${k}`, v]), String(v)); } assert.throws(() => operation(['rythme', `${M}~heure_m`, 480])); assert.throws(() => operation(['rythme', `${M}~presse`, 750])); });
test('prochain repas : celui qui vient, pas celui qui est fini, ni un repas sans personne', () => {
  const E = monde(); jouer(E, [['plan', `${J}|m`, { r: 'granola' }], ['plan', `${J}|l`, { r: 'pates' }], ['plan', `${J}|c`, { r: 'chili' }], ['plan', `${J}|d`, { r: 'curry' }]]); const p = h => prochain(chez(E, M), J, h)?.slice(11);
  assert.equal(p(7 * 60), 'm'); assert.equal(p(11 * 60), 'l'); assert.equal(p(13 * 60), 'l'); assert.equal(p(14 * 60 + 30), 'd'); assert.equal(p(23 * 60), 'd'); assert.equal(prochain(chez(E, M), plus(J, 1), 600), null);
  for (const g of 'ab') E.presence[`${g}|${J}`] = '-'; assert.equal(p(18 * 60), undefined);
});
