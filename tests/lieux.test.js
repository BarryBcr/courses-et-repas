/** Filtre par région et par pays : rien de perdu, rien en trop, des nombres justes, et combinable avec un aliment. Les nombres attendus sont recomptés ici sans passer par le code testé. */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import test from 'node:test';
import { MILIEU } from './milieu.js';
const plat = (id, titre, pays, ingr, categorie = 'Beef') => ({ idMeal: String(id), strMeal: titre, strCategory: categorie, strCountry: pays, strInstructions: 'Cook everything gently in a large pan for half an hour, then serve.', ...Object.fromEntries(ingr.flatMap((n, k) => [[`strIngredient${k + 1}`, n], [`strMeasure${k + 1}`, '200g']])) });
/* 30 plats vietnamiens : plus d'une page de 24, pour voir si le nombre porte bien sur tout. */
const BRUT = [...Array.from({ length: 30 }, (_, k) => plat(1000 + k, `Viet dish ${k}`, 'Vietnam', ['Beef', ...(k < 4 ? ['Potatoes'] : [])])), plat(2001, 'Sushi bowl', 'Japan', ['Salmon']), plat(2002, 'Hot pot', 'Japan', ['Potatoes', 'Beef']), plat(3001, 'Lamb tagine', 'Morocco', ['Lamb', 'Potatoes']), plat(4001, 'Stew', 'Ireland', ['Lamb', 'Potatoes']), plat(5001, 'Mystery', 'Unknown', ['Beef']), plat(6001, 'Mochi', 'Japan', ['Sugar'], 'Dessert')];
mkdirSync(MILIEU.DONNEES, { recursive: true }); writeFileSync(`${MILIEU.DONNEES}/bibliotheque.json`, JSON.stringify({ quand: Date.now(), brut: Object.fromEntries(BRUT.map(m => [m.idMeal, m])), ajouts: {} }));
const { chercher } = await import('../serveur/bibliotheque.js'), C = await import('../partage/calcul.js'), { chercherAvec } = await import('../partage/depuis-ingredients.js'), { CODES, REGIONS, compterLieux, estDe, paysUtiles, regionsUtiles } = await import('../partage/pays.js'), { RECETTES } = await import('../partage/recettes.js');

/* Fautes d'un filtre : sert aussi à prouver que ce contrôle voit un filtre faux. */
function fautes(filtre) {
  const F = [], lieux = p => Object.keys(REGIONS).filter(k => REGIONS[k].includes(p));
  for (const r of RECETTES) {
    if (!filtre(r, '', '')) F.push(`${r.id} perdue sans filtre`); if (r.pays && !lieux(r.pays).length) F.push(`${r.id} : ${r.pays} dans aucune région`);
    for (const k of Object.keys(REGIONS)) { const dedans = lieux(r.pays).includes(k); if (filtre(r, k, '') !== dedans) F.push(`${r.id} ${k}`); for (const p of REGIONS[k]) if (filtre(r, k, p) !== (dedans && p === r.pays)) F.push(`${r.id} ${k} ${p}`); }
  } return F;
}
test('chaque recette avec un pays se retrouve par son pays et sa région, et nulle part ailleurs', () => {
  assert.deepEqual(fautes(estDe), []);
  for (const faux of [() => true, (r, k) => !k || REGIONS[k].includes(r.pays), (r, k, p) => !p || r.pays === p, (r, k, p) => !!r.pays && estDe(r, k, p)]) assert.ok(fautes(faux).length, 'filtre faux non vu');
  for (const k of ['desserts', 'constructor', 'zzz']) assert.ok(estDe(RECETTES[0], k, ''), `région inconnue ${k} : rien n'est caché`);
});
test('tous les pays connus ont une région', () => assert.deepEqual(Object.values(CODES).filter(p => !Object.values(REGIONS).some(L => L.includes(p))), []));
test('nos recettes : nombres comptés à la main', () => {
  const c = compterLieux(RECETTES), a = {}; for (const r of RECETTES) if (r.pays) a[r.pays] = (a[r.pays] || 0) + 1; assert.deepEqual(c.pays, a);
  assert.deepEqual([c.pays.VN, c.pays.KR, c.pays.TH, c.pays.JP, c.pays.CN, c.pays.ID, c.pays.IN], [4, 2, 2, 3, 4, 1, 2]); assert.equal(c.regions.asie, 18); assert.equal(c.pays.FR, 6); assert.equal(c.regions.france, 6); assert.equal(c.pays.IQ, 10); assert.equal(c.n, 72);
  /* Le Maroc et la Tunisie comptent dans les deux régions où on les cherche. */
  assert.equal(c.regions.orient, 10 + 3); assert.equal(c.regions.afrique, 5 + 3);
});
test('régions et pays sans recette masqués, sauf celui déjà choisi', () => {
  const c = compterLieux([{ pays: 'VN' }, { pays: 'JP' }, { pays: 'JP' }, {}]); assert.deepEqual(regionsUtiles(c, ''), ['asie']); assert.deepEqual(regionsUtiles(c, 'afrique').sort(), ['afrique', 'asie']); assert.deepEqual(paysUtiles(c, 'asie', ''), ['JP', 'VN']); assert.deepEqual(paysUtiles(c, 'asie', 'KR'), ['JP', 'VN', 'KR']); assert.deepEqual(paysUtiles(c, '', ''), []); assert.deepEqual(paysUtiles(c, 'desserts', ''), []);
});
test('un pays et un aliment ensemble, dans nos recettes', () => {
  const E = C.etatVide(), ids = L => L.map(x => x.r.id).sort(), B = chercherAvec(E, C.recettes(E), { ids: ['nouillesriz'] });
  assert.deepEqual(ids(B), ['padthai', 'phobo', 'phoga']); assert.deepEqual(ids(B.filter(x => estDe(x.r, 'asie', 'VN'))), ['phobo', 'phoga']); assert.deepEqual(compterLieux(B.map(x => x.r)).pays, { VN: 2, TH: 1 });
  const T = chercherAvec(E, C.recettes(E), { texte: 'bœuf haché' }).filter(x => estDe(x.r, 'asie', 'CN')); assert.deepEqual(ids(T), ['mapotofu']);
});
test('notre version d\'un plat garde son pays', () => { const E = C.etatVide(); E.recs.r1 = { de: 'phobo', s: 'ld', p: 4, t: 240, i: [['nouillesriz', 300]] }; const L = C.recettes(E); assert.ok(estDe(C.recette(E, 'r1'), 'asie', 'VN')); assert.equal(compterLieux(L).pays.VN, 4); });
test('bibliothèque du monde : pays accepté, nombres sur toute la recherche et pas sur la page', () => {
  const tout = chercher({}); assert.deepEqual(tout.comptes.pays, { VN: 30, JP: 2, MA: 1, IE: 1 }); assert.equal(tout.comptes.n, 35); assert.equal(tout.comptes.desserts, 1); assert.equal(tout.n, 35);
  const vn = chercher({ region: 'asie', pays: 'VN' }); assert.equal(vn.n, 30); assert.equal(vn.L.length, 24); assert.ok(vn.L.every(r => r.pays === 'VN')); assert.equal(chercher({ region: 'asie', pays: 'VN', page: 1 }).L.length, 6); assert.deepEqual(vn.comptes, tout.comptes, 'choisir un pays ne doit pas faire disparaître les autres');
  assert.equal(chercher({ pays: 'JP' }).n, 2); assert.equal(chercher({ region: 'afrique', pays: 'JP' }).n, 0); for (const k of ['orient', 'afrique']) assert.equal(chercher({ region: k }).n, 1);
  assert.deepEqual(chercher({ region: 'desserts' }).L.map(r => r.id), ['m6001']); assert.equal(chercher({ region: 'desserts' }).comptes.regions.asie, 32);
});
test('bibliothèque du monde : pays et aliment ensemble', () => {
  const r = chercher({ avec: 'pdt', region: 'asie' }); assert.equal(r.n, 5); assert.deepEqual(r.comptes.pays, { VN: 4, JP: 1, MA: 1, IE: 1 }); assert.deepEqual(chercher({ avec: 'pdt', region: 'asie', pays: 'JP' }).L.map(x => x.id), ['m2002']); assert.equal(chercher({ q: "j'ai des pommes de terre", region: 'asie', pays: 'VN' }).n, 4);
});
test('chaque nombre annoncé est le nombre de plats qu\'on obtient en touchant le bouton', () => { for (const q of ['', 'potatoes', 'stew']) { const { comptes: c } = chercher({ q }); for (const k of Object.keys(REGIONS)) { assert.equal(chercher({ q, region: k }).n, c.regions[k], `${q} ${k}`); for (const p of paysUtiles(c, k, '')) assert.equal(chercher({ q, region: k, pays: p }).n, c.pays[p], `${q} ${k} ${p}`); } } });
test('les boutons à l\'écran : sans réponse du serveur, sans undefined, nombre et choix visibles', async () => {
  /* Les modules de la page s'importent par adresse absolue (/partage/…) : on les ramène au dossier, et on imite le strict nécessaire du navigateur. */
  const { registerHooks } = await import('node:module'), A = new URL('..', import.meta.url).href; registerHooks({ resolve: (s, c, suite) => suite(s.startsWith('/partage/') ? A + s.slice(1) : s, c) });
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.document = { addEventListener() {}, getElementById: () => null }; globalThis.addEventListener ??= () => {}; globalThis.location ??= { search: '', origin: MILIEU.ORIGINE };
  const { rangeeLieux } = await import('../public/js/lieux.js'), { P } = await import('../public/js/noyau.js'), c = compterLieux(RECETTES); P.lang = 'fr';
  /* Déjà planté : un pays choisi dans « Nos recettes », puis « Du monde » avant la première réponse. */
  assert.ok(rangeeLieux(null, { region: 'asie', pays: 'VN' }, 1).includes('data-v="asie" aria-pressed="true"')); const h = rangeeLieux(c, { region: 'asie', pays: 'VN' });
  assert.match(h, /data-a="pays" data-v="VN" aria-pressed="true">[^<]+ <span class="num">4</); assert.ok(!h.includes('undefined') && !h.includes('desserts') && !h.includes('oceanie')); assert.ok(!rangeeLieux(c, { region: 'france' }).includes('data-a="pays"')); assert.equal(rangeeLieux(compterLieux([{}, {}]), {}), '');
});
