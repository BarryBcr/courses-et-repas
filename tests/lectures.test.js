/** Lecture des produits (vraies réponses d'enseignes) et des tickets. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import './milieu.js';
const { masse, pieces, classer } = await import('../serveur/produits.js'), { analyser } = await import('../serveur/ticket.js'), { mesure, ingredientAnglais } = await import('../serveur/catalogues.js'), { ING, conforme } = await import('../partage/ingredients.js'), { pointValide } = await import('../serveur/notifications.js');

test('contenus', () => { for (const [s, v] of [['Lait 6x1L', 6000], ['Riz 1kg', 1000], ['2 x 125 g', 250], ['Huile 75cl', 750], ['Reis 0,5 kg', 500], ['Milch 1,5% 1l', 1000], ['Tomates', null]]) assert.equal(masse(s), v, s); });
test('pièces', () => { for (const [s, v] of [['Oeufs plein air x12', 12], ['Boîte de 6 oeufs', 6], ['Eier 10 Stück', 10], ['Brötchen 4er', 4], ['Lait 500 g', null]]) assert.equal(pieces(s), v, s); });
test('vraies réponses : le lait trouvé est du lait, au bon prix au litre', t => {
  const d = new URL('../../test-api/reponses/', import.meta.url); if (!existsSync(d)) return t.skip('réponses absentes de ce poste');
  const vus = readdirSync(d).filter(f => /lait|milch/.test(f) && f.endsWith('.json')); assert.ok(vus.length >= 4);
  for (const f of vus) { const j = JSON.parse(readFileSync(new URL(f, d))), pays = /milch/.test(f) ? 'DE' : 'FR'; if (!j.data) continue; const c = classer(j.data, ING.lait, pays).choix; assert.ok(c, f); const l = c.p / c.k * 1000; assert.ok(l > .5 && l < 2.5, `${f} : ${c.n} ${l} €/L`); }
});
test('ticket français', () => {
  const r = analyser('E.LECLERC PARIS\n12/01/2027 18:22\nLAIT 1/2 ECREME 1L   0,98 A\nFILET DE POULET 500G    6,49 €\n2 x 1,20\nBANANES VRAC   1,83\nTOTAL TTC   9,30\nTOTAL 9,30\nCB 9,30\nTVA 5,5% 0,48');
  assert.equal(r.magasin, 'Leclerc'); assert.equal(r.jour, '2027-01-12'); assert.equal(r.total, 9.3); assert.deepEqual(r.articles.map(a => [a.i, a.p, a.k]), [['lait', .98, 1000], ['poulet', 6.49, 500], ['banane', 1.83, undefined]]);
});
test('ticket allemand', () => { const r = analyser('REWE\nH-MILCH 1,5% 0,95 B\nBANANEN 1,49 B\nSUMME EUR 2,44\nGeg. BAR EUR 5,00\n03.02.2027'); assert.equal(r.pays, 'DE'); assert.equal(r.total, 2.44); assert.deepEqual(r.articles.map(a => a.i), ['lait', 'banane']); });
test('ticket hostile : ni blocage ni plantage', () => { const t = Date.now(); for (const s of ['', 'x'.repeat(5e5), ' .:*€'.repeat(1e5), '1,1 '.repeat(1e5), 'A 1,00\n'.repeat(1e5)]) analyser(s); assert.ok(Date.now() - t < 3000); });
test('recettes anglaises', () => { assert.equal(mesure('1 1/2 cups', ING.riz), 300); assert.equal(mesure('500g', ING.poulet), 500); assert.equal(mesure('2', ING.oeuf), 2); for (const [s, i] of [['Chicken Breast', 'poulet'], ['Chicken Stock', 'bouillon'], ['Eggs', 'oeuf'], ['Rice Vinegar', 'vinaigre'], ['Butternut Squash', null], ['Sweet Potatoes', 'patatedouce']]) assert.equal(ingredientAnglais(s), i, s); });
test('recettes anglaises : un allergène caché dans un nom composé ne devient jamais un ingrédient banal', () => {
  for (const s of ['Sesame Seed Oil', 'Peanut Oil', 'Almond Milk', 'Soy Milk', 'Rice Flour', 'Almond Flour', 'Corn Tortillas', 'Oyster Sauce', 'Vermicelli Pasta', 'White Wine', 'Egg Rolls', 'Malt Vinegar', 'Puff Pastry', 'Butter Beans', 'Coconut Butter', 'Chorizo', 'Chicken Liver', 'Sausages', 'Tomato Ketchup']) assert.equal(ingredientAnglais(s), null, s);
  for (const [s, i] of [['Egg Noodles', 'nouilles'], ['Peanut Butter', 'arachide'], ['Fish Sauce', 'nuocmam'], ['Coconut Milk', 'coco'], ['Unsalted Butter', 'beurre'], ['Minced Pork', 'porc'], ['Kidney Beans', 'haricotsrouges'], ['Tomato Puree', 'concentre']]) assert.equal(ingredientAnglais(s), i, s);
});
test('adresses de notification : hôtes connus seulement', () => { assert.ok(pointValide('https://fcm.googleapis.com/fcm/send/abc')); assert.ok(pointValide('https://web.push.apple.com/abc')); for (const u of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.pirate.fr/x', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'x']) assert.ok(!pointValide(u), u); });
test('faux amis : le parfum d\'un plat n\'est pas l\'ingrédient', () => {
  for (const [n, p, i] of [['Nectar de banane Eco+, 1L', 'FR', 'banane'], ["Taboulé Oriental à l'huile d'olive 1kg", 'FR', 'huile'], ['Shampooing aux oeufs 500ml', 'FR', 'oeuf'], ['Coupelles pomme banane 4x100g', 'FR', 'banane'], ['Miree Frischkäse Knoblauch 150g', 'DE', 'ail'], ['Katzenfutter Nass, Huhn & Karotte', 'DE', 'carotte'], ['Eierspätzle 500 g', 'DE', 'oeuf'], ['Ravioloni 250 g, Zwiebeln und Käse', 'DE', 'oignon']]) assert.equal(conforme(n, ING[i], p), 0, n);
  for (const [n, p, i] of [['Bananes SIMPL, x5', 'FR', 'banane'], ['Zwiebeln 2kg im Netz', 'DE', 'oignon'], ['REWE Bio Möhren 1kg', 'DE', 'carotte'], ['Eier aus Bodenhaltung, 18er-Packung', 'DE', 'oeuf'], ['Oeufs au sol Eco+, x10', 'FR', 'oeuf']]) assert.ok(conforme(n, ING[i], p), n);
});
test('boissons : le pack d\'eau est reconnu, pas ses faux amis', async () => {
  const { reconnaitre } = await import('../partage/ingredients.js');
  for (const [l, p, v] of [['CRISTALINE EAU DE SOURCE 6X1,5L', 'FR', 'eau'], ['Perrier eau gazeuse 6x1L', 'FR', 'eaugaz'], ['Volvic Mineralwasser still 6x1,5l', 'DE', 'eau'], ['Thé vert menthe 25 sachets', 'FR', 'the'], ['Café moulu arabica 250g', 'FR', 'cafe']]) assert.equal(reconnaitre(l, p), v, l);
  for (const l of ['Eau de toilette femme', 'Eau de javel 2L', 'Crème dessert café', 'Bouillotte à eau']) assert.ok(!['eau', 'eaugaz', 'cafe', 'the'].includes(reconnaitre(l, 'FR')), l);
});
