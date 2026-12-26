/** Catalogues gratuits : TheMealDB (idées de recettes, en anglais) et Open Food Facts (codes-barres). */
import { ING, reconnaitre } from '../partage/ingredients.js';
import { cache } from './base.js';
import { Erreur, file, sortir } from './http.js';
import { garder } from './photos.js';
import { masse, pieces } from './produits.js';
import { agent } from './reglages.js';

const un = file(1000), h = { headers: { 'user-agent': agent } };
const MESURES = [[/\bkg\b|\dkg\b/, 1000], [/\b(g|gr|grams?)\b|\dg\b/, 1], [/\bml\b|\dml\b/, 1], [/\b(l|lit(er|re)s?)\b/, 1000], [/\b(tbsp|tablespoons?|tbs|tblsp)\b/, 15], [/\b(tsp|teaspoons?)\b/, 5], [/\bcups?\b/, 200], [/\b(oz|ounces?)\b/, 28], [/\b(lbs?|pounds?)\b/, 450], [/\b(cans?|tins?)\b/, 400]];

/** « 1 1/2 cups » → grammes ou pièces, au mieux. L'utilisateur corrige avant d'enregistrer. */
export function mesure(s, g) {
  s = String(s).toLowerCase().replace('½', ' 1/2').replace('¼', ' 1/4').replace('¾', ' 3/4').trim();
  const f = s.match(/^(?:(\d+)\s+)?(\d)\/(\d)/), n = f ? (+f[1] || 0) + f[2] / f[3] : parseFloat(s) || 1, m = MESURES.find(x => x[0].test(s));
  if (g.u === 'p') return m && g.pp ? Math.max(1, Math.round(n * m[1] / g.pp)) : Math.round(n * 10) / 10;
  return m ? Math.round(n * m[1]) : Math.round(n * (g.pp || 100));
}

const EN = Object.entries(ING).filter(([, g]) => g.rayon !== 'maison').map(([id, g]) => [id, g.n[1].toLowerCase()]);
const ALIAS = [[/sweet potato/, 'patatedouce'], [/chicken (stock|broth)|(vegetable|beef) stock/, 'bouillon'], [/chicken/, 'poulet'], [/(minced|ground) beef/, 'boeuf'], [/salmon/, 'saumon'], [/prawn|shrimp/, 'crevettes'], [/eggplant|aubergine/, 'aubergine'], [/\beggs?\b/, 'oeuf'], [/onion|shallot/, 'oignon'], [/garlic/, 'ail'], [/potato/, 'pdt'], [/carrot/, 'carotte'], [/coconut (milk|cream)/, 'coco'],
  [/(chopped|canned|tinned|plum) tomato|passata/, 'pulpe'], [/tomato(?!e?s? ?(pur|ketch|paste))/, 'tomate'], [/olive oil|vegetable oil|\boil\b/, 'huile'], [/peanut butter|butternut/, null], [/butter/, 'beurre'], [/soy sauce/, 'soja'], [/spaghetti|penne|pasta|fettuccine|linguine/, 'pates'], [/rice (vinegar|noodle|wine)/, null], [/\brice\b/, 'riz'], [/flour/, 'farine'], [/sugar/, 'sucre'],
  [/sour cream|ice cream/, null], [/cream/, 'creme'], [/\bmilk\b/, 'lait'], [/(red|green|yellow|bell) pepper/, 'poivron'], [/cheddar|parmesan|gruy/, 'fromage'], [/lemon/, 'citron'], [/lentil/, 'lentille'], [/chickpea/, 'chiche'], [/cumin|paprika/, 'epices'], [/spinach/, 'epinard'], [/mushroom/, 'champignon'], [/noodle/, 'nouilles'], [/courgette|zucchini/, 'courgette'], [/cucumber/, 'concombre'], [/honey/, 'miel'], [/bread(?!crumb)/, 'pain']];
export function ingredientAnglais(s) {
  s = s.toLowerCase(); const a = ALIAS.find(x => x[0].test(s)); if (a) return a[1];
  return EN.find(([, n]) => s === n || n === `${s}s` || s.includes(n))?.[0] || null;
}

export async function idees(q) {
  q = String(q || '').trim().slice(0, 50).toLowerCase(); if (q.length < 2) return [];
  let L = cache.lire(`mdb:${q}`, 30);
  if (!L) {
    const r = await un(() => sortir(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(q)}`, h));
    if (r.statut !== 200) throw new Erreur(502, 'source_injoignable');
    L = (r.json().meals || []).slice(0, 12); cache.ecrire(`mdb:${q}`, L);
  }
  return L.map(m => {
    const i = [], reste = [];
    for (let k = 1; k <= 20; k++) {
      const n = (m[`strIngredient${k}`] || '').trim(), v = (m[`strMeasure${k}`] || '').trim(); if (!n) continue;
      const id = ingredientAnglais(n); if (id && !i.some(x => x[0] === id)) i.push([id, mesure(v, ING[id])]); else reste.push(`${v} ${n}`.trim());
    }
    return { id: String(m.idMeal), n: String(m.strMeal).slice(0, 90), s: m.strCategory === 'Breakfast' ? 'm' : 'ld', i, reste, h: String(m.strInstructions || '').trim().slice(0, 4500), photo: String(m.strMealThumb || '').match(/^https:\/\/www\.themealdb\.com\/images\/media\/meals\/([\w-]+\.jpg)$/)?.[1] || null };
  });
}
export async function photoIdee(nom) {
  if (!/^[\w-]{1,80}\.jpg$/.test(nom)) throw new Erreur(400, 'format');
  const r = await un(() => sortir(`https://www.themealdb.com/images/media/meals/${nom}/medium`, h, { max: 3e6 })); if (r.statut !== 200) throw new Erreur(404, 'inconnu');
  return garder(r.octets);
}

export async function codeBarres(ean) {
  if (!/^\d{8,14}$/.test(ean)) throw new Erreur(400, 'format');
  let p = cache.lire(`ean:${ean}`, 60);
  if (!p) {
    const r = await un(() => sortir(`https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=product_name,product_name_fr,product_name_de,brands,quantity,categories_tags`, h));
    if (r.statut === 404) throw new Erreur(404, 'code_inconnu'); if (r.statut !== 200) throw new Erreur(502, 'source_injoignable');
    p = r.json().product; if (!p) throw new Erreur(404, 'code_inconnu'); cache.ecrire(`ean:${ean}`, p);
  }
  const fr = p.product_name_fr || p.product_name || '', de = p.product_name_de || '', n = (fr || de).slice(0, 90); if (!n) throw new Erreur(404, 'code_inconnu');
  const i = reconnaitre(fr, 'FR') || reconnaitre(de || fr, 'DE') || reconnaitre((p.categories_tags || []).join(' ').replace(/en:|fr:|-/g, ' '), 'FR');
  const g = i && ING[i], quantite = String(p.quantity || '').slice(0, 40);
  return { n, marque: String(p.brands || '').split(',')[0].slice(0, 40), quantite, i, q: g ? (g.u === 'p' ? pieces(quantite) : masse(quantite)) ?? g.paquet : null };
}
