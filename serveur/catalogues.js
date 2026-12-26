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
/* Premier motif trouvé, dans l'ordre. null = on ne traduit pas : l'ingrédient reste écrit en toutes lettres et la recette « à vérifier ».
 * Un nom composé qui cache un allergène (huile de sésame, farine d'amande) ne doit jamais devenir « huile » ou « farine ». */
const ALIAS = [[/^(smooth |crunchy |natural )?peanut butter$/, 'arachide'], [/(almond|peanut|walnut|cashew|hazelnut|pistachio|sesame|mustard|oat|soya?|soy ?bean|vegan) ?(seed )?(oil|flour|milk|butter|cream)|vegetable mill?k/, 'compose'], [/tahini/, 'tahini'], [/kidney beans?/, 'haricotsrouges'], [/beef tomato/, 'tomate'], [/breadfruit|cordial|wine|egg ?rolls?|wrappers?|flax|garlic sauce|tomato sauce|malt vinegar|english mustard|vermicelli pasta|brine/, null], [/egg ?plants?/, 'aubergine'],
  [/fish sauce/, 'nuocmam'], [/(oyster|hoisin|worcestershire|bbq|barbe[qc]ue|chilli|sweet|duck|curry|brown|teriyaki|chimichurri|black bean) sauce|ketchup|(?<!tomato )paste|pesto|seasoning|dressing|syrup|extract|liqueur|juice concentrate/, 'sauce'], [/(chicken|vegetable|beef|lamb|veal) (stock|broth)|stock cube|bouillon/, 'bouillon'], [/stock|broth|gravy|soup/, null],
  [/sausage|chorizo|salami|pudding|liver|kidney|heart|tongue|foot|feet|skin|dumpling|pastry|pasty|filo|phyllo|cake|biscuit|cracker|crumb|crisps|gnocchi/, null], [/vine leaves|grape leaves/, 'vigne'], [/bacon|lardon|pancetta/, 'lardons'], [/\bham\b|prosciutto|gammon/, null],
  [/sweet potato/, 'patatedouce'], [/potato (starch|flour)|cornstarch|corn ?flour|^starch$/, 'maizena'], [/chicken/, 'poulet'], [/(minced|ground) beef|beef mince/, 'boeuf'], [/beef|oxtail|brisket/, 'boeufmijote'], [/lamb|mutton/, 'agneau'], [/pork/, 'porc'], [/salmon/, 'saumon'], [/prawn|shrimp/, 'crevettes'], [/tuna/, 'thon'], [/white fish|\bcod\b|haddock|\bhake\b|tilapia|sea bass|fish fillet|pollock|monkfish/, 'poisson'],
  [/vinegar/, 'vinaigre'], [/rice (noodle|vermicelli|stick)|vermicelli/, 'vermicelles'], [/egg ?noodle/, 'nouilles'], [/noodle/, null], [/eggplant|aubergine/, 'aubergine'], [/\beggs?\b|egg (yolk|white)/, 'oeuf'], [/spring onion|scallion|onion|shallot|challot/, 'oignon'], [/garlic/, 'ail'], [/potato/, 'pdt'], [/carrot/, 'carotte'], [/coconut (milk|cream)/, 'coco'], [/coconut/, null],
  [/ginger/, 'gingembre'], [/(chopped|canned|tinned|plum) tomato|passata/, 'pulpe'], [/tomato (pur|paste)/, 'concentre'], [/tomato/, 'tomate'], [/(olive|vegetable|sunflower|rapeseed|canola|cooking) oil|^oil$/, 'huile'], [/\boil\b/, null], [/butter ?(nut|bean|milk|scotch)|butternut/, null], [/^(unsalted |salted |melted |softened )?butter/, 'beurre'], [/butter/, null],
  [/soy sauce/, 'soja'], [/lasagn/, 'lasagne'], [/spaghetti|penne|pasta|fettuccine|linguine|macaroni|tagliatelle|fusilli|rigatoni|farfalle/, 'pates'], [/(arborio|risotto|paella|bomba|carnaroli) rice/, 'rizrond'], [/rice (flour|paper|cake|krispies)|(glutinous|sticky|dessert|wild) rice/, null], [/\brice\b/, 'riz'], [/^((plain|all.purpose|self.raising|bread|strong white|white|wheat) )?flour$/, 'farine'], [/flour tortilla/, 'tortilla'], [/flour|tortilla/, null],
  [/sugar snap/, null], [/^((caster|brown|white|dark brown|light brown|granulated|cane|icing|powdered|muscovado|demerara) (soft )?)*sugar$/, 'sucre'], [/sour cream|ice cream|cream cheese|cream of/, null], [/^((double|single|heavy|whipping|fresh|thickened) )?cream$|cr[eè]me fra[iî]che/, 'creme'], [/^((whole|semi.skimmed|skimmed|fresh|full fat) )?milk$/, 'lait'], [/yogh?urt/, 'yaourt'], [/sichuan pepper|peppercorn|cayenne|pepper flakes|white pepper|black pepper/, null], [/jalape|scotch bonnet|chill?i(es)?( pepper)?s?$|chile/, 'piment'], [/(red|green|yellow|bell|sweet) peppers?$|^peppers?$/, 'poivron'],
  [/cheddar|gruy|parmesan|parmigiano|emmental/, 'fromage'], [/mozzarella/, 'mozzarella'], [/feta/, 'feta'], [/ricotta/, 'ricotta'], [/lemon ?grass/, null], [/lemon/, 'citron'], [/french lentil|green lentil|brown lentil|puy lentil/, 'lentilleverte'], [/lentil/, 'lentille'], [/chickpea|garbanzo/, 'chiche'], [/^(ground )?cumin$|^(smoked |sweet )?paprika$/, 'epices'], [/turmeric/, 'curcuma'], [/cinnamon/, 'cannelle'], [/^(dried |fresh |ground )?(thyme|oregano|rosemary|marjoram)$|bay lea|herbes de provence/, 'herbes'], [/ras.el.hanout|allspice|baharat|seven spice/, 'septepices'],
  [/parsley/, 'persil'], [/coriander seed|ground coriander/, null], [/coriander|cilantro/, 'coriandre'], [/\bdill\b(?! pickle)/, 'aneth'], [/\bmint\b/, 'menthe'], [/spinach/, 'epinard'], [/mushroom/, 'champignon'], [/courgette|zucchini/, 'courgette'], [/cucumber/, 'concombre'], [/honey/, 'miel'], [/garlic bread|gingerbread|shortbread/, null], [/bread|baguette/, 'pain'], [/okra/, 'gombo'], [/green beans?|french beans?/, 'haricotsverts'], [/broad beans?|fava/, 'feves'], [/cannellini|haricot beans?|white beans?/, 'haricotsblancs'], [/beans?\b/, null],
  [/^(white|green|savoy)? ?cabbage/, 'chou'], [/broccoli/, 'brocoli'], [/\bleeks?\b/, 'poireau'], [/^celery$|celery stick/, 'celeri'], [/celer/, null], [/pumpkin(?! seed)|squash/, 'citrouille'], [/pea ?nut/, null], [/^(frozen |green |garden )?peas$/, 'petitspois'], [/tofu/, 'tofu'], [/bulgh?ur/, 'boulgour'], [/^(dijon |wholegrain |yellow )?mustard$/, 'moutarde'], [/curry powder/, 'curry'], [/mixed vegetables/, 'legumes'], [/avocado/, 'avocat'], [/mango/, 'mangue'], [/^apples?$/, 'pomme'], [/^bananas?$/, 'banane'], [/lettuce/, 'salade'], [/sweetcorn|corn kernels/, 'mais'], [/couscous/, 'semoule'], [/quinoa/, 'quinoa'], [/olives?$/, 'olives'], [/^(rolled )?oats$|oatmeal/, 'avoine'], [/raisins?|sultanas?/, 'secs']];
export function ingredientAnglais(s) {
  s = s.toLowerCase().trim(); const a = ALIAS.find(x => x[0].test(s)), id = a ? a[1] : EN.find(([, n]) => s === n || n === `${s}s`)?.[0]; return Object.hasOwn(ING, id) ? id : null;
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
