/**
 * Une préparation écrite d'un bloc, rendue étape par étape : découpage, durées à minuter, ingrédients de chaque étape. Fonctions pures.
 * Nos recettes, celles du monde, de ChatGPT et les nôtres n'ont que du texte libre, en français, anglais ou allemand : tout se lit donc dans le texte.
 * Aucune expression ne regarde en arrière (« lookbehind ») : un iPhone d'avant iOS 16.4 refuserait tout le fichier, donc toute l'app.
 */
import { ingredient } from './ingredients.js';

/* ---------- découpage ---------- */
/* « min. » et « std. » n'y sont pas : « Cuire 10 min. Servir » est bien une fin de phrase. « Min. » avec majuscule (allemand) y est, car un nom y prend aussi la majuscule : « 5 Min. Reis kochen ». */
const ABREGE = /(?:^|[\s(])(?:env|approx|ca|circa|evtl|ggf|bzw|inkl|usw|etc|ex|cf|vs|no|nr|tl|el|cuill?|tbsp|tsp|tbs|oz|lbs?|pers|temp|max|dr|mr|mrs|st|Min|Std|d\. ?h|u\. ?[aA]|z\. ?[bB]|p\. ?ex|[cC]\. ?[àa] ?\. ?[scSC]|[cC]\. ?[àa] ?[scSC])\.$/;
const LONGUE = 320, REPERE = /^\s*(?:(?:step|[ée]tape|schritt)\s*)?\d+\s*[.:)]?\s*$/i;
/** Fin de phrase à cet endroit ? `avant` finit par la ponctuation, `apres` commence après l'espace. */
function finDePhrase(avant, apres) {
  if (!/^[«“„"(]?\s*[\p{Lu}\d]/u.test(apres)) return false; if (!/\.$/.test(avant)) return true;
  if (ABREGE.test(avant) || /(?:^|\s)(?:NR|Nr|TL|EL|Ca|Env|Ggf|Evtl)\.$/.test(avant)) return false;
  /* Une lettre seule est une abréviation, sauf une unité : « 250 g. Ajouter » finit bien la phrase. */
  return !/(?:^|[\s(])\p{Ll}\.$/u.test(avant) || /\d\s?\p{Ll}\.$/u.test(avant);
}
function phrases(s) {
  const L = []; let debut = 0;
  for (const m of s.matchAll(/[.!?…]+[»”"')]*\s+/g)) { const fin = m.index + m[0].length; if (finDePhrase(s.slice(debut, fin).trimEnd().replace(/[»”"')]+$/, ''), s.slice(fin))) { L.push(s.slice(debut, fin)); debut = fin; } }
  return debut < s.length ? [...L, s.slice(debut)] : L;
}
/** Morceaux bruts : mis bout à bout, ils redonnent exactement le texte. Par lignes s'il y en a ; une ligne trop longue pour être lue à un mètre est coupée en phrases. */
export function tranches(texte) {
  const s = String(texte ?? ''), lignes = s.match(/[^\n]*\n+|[^\n]+$/g) || [], seule = lignes.filter(x => x.trim()).length < 2, L = []; let attente = '';
  for (const x of lignes) for (const y of seule || x.length > LONGUE ? phrases(x) : [x]) {
    /* « 1. », « Étape 2 » ou « Pour la sauce : » seuls ne sont pas une étape : ils ouvrent la suivante. */
    if (!y.trim() || REPERE.test(y) || /:\s*$/.test(y)) attente += y; else { L.push(attente + y); attente = ''; }
  }
  if (attente) { if (L.length) L[L.length - 1] += attente; else L.push(attente); } return L;
}
export const decouper = texte => tranches(texte).map(x => x.trim()).filter(Boolean);

/* ---------- durées ---------- */
const MOTS = { un: 1, une: 1, a: 1, an: 1, one: 1, ein: 1, eine: 1, einer: 1, deux: 2, two: 2, zwei: 2, trois: 3, three: 3, drei: 3, quatre: 4, four: 4, vier: 4, cinq: 5, five: 5, 'fünf': 5, six: 6, sechs: 6, sept: 7, seven: 7, sieben: 7, huit: 8, eight: 8, acht: 8, neuf: 9, nine: 9, neun: 9, dix: 10, ten: 10, zehn: 10, douze: 12, twelve: 12, 'zwölf': 12, quinze: 15, fifteen: 15, 'fünfzehn': 15, vingt: 20, twenty: 20, zwanzig: 20, trente: 30, thirty: 30, 'dreißig': 30 };
const N = `\\d+\\s*[½¼¾]|\\d+\\s+1/2|1/2|[½¼¾]|\\d+(?:[.,]\\d+)?|${Object.keys(MOTS).sort((a, b) => b.length - a.length).join('|')}`, FIN = '(?!\\p{L})';
/* Une unité d'une seule lettre veut un chiffre devant : « as » n'est pas « a s », une seconde. */
const H = 'heures?|hours?|hrs?|stunden?|std|(?<=[\\d½¼¾]\\s?)h', M = 'minutes?|minuten|mins?|mn', S = 'secondes?|seconds?|sekunden?|secs?|sek|(?<=[\\d½¼¾]\\s?)s';
/* Après « 1 h 30 » ou « 2 min 30 », le nombre nu est une fraction de l'unité, sauf s'il compte autre chose : « 1 h 30 g de beurre ». */
const NU = '([0-5]\\d)(?![\\d.,]*\\d|\\s*(?:[%°½]|g|kg|ml|cl|dl|l|min\\p{L}*|sec\\p{L}*)(?!\\p{L}))';
const RE = new RegExp(`(^|[^\\p{L}\\d.,/])(?:${[
  '(?<tq>trois quarts d.heure|three.quarters of an hour|(?:eine )?drei ?viertel ?stunde)', '(?<q>(?:un )?quart d.heure|(?:a )?quarter of an hour|(?:eine )?viertel ?stunde)',
  '(?<hd>une heure et demie|an hour and a half|one and a half hours|anderthalb stunden|eineinhalb stunden)', '(?<d>(?:une )?demi[- ]?heure|half an hour|(?:a )?half[- ]hour|(?:eine )?halbe stunde)',
  `(?:(?<entre>entre|between|zwischen)\\s+)?(?<n1>${N})(?:\\s*(?<sep>-|\\u2013|\\u2014|à|a|to|bis|ou|or|oder|et|and|und)\\s*(?<n2>${N}))?\\s*[-‑]?\\s*(?:(?:more|further|weiteren?)\\s+)?(?:(?<h>${H})${FIN}\\.?(?:\\s*(?:et |and |und )?(?<hm>\\d{1,2})\\s*(?:${M})${FIN}|(?<hhd>\\s+et demie|\\s+and a half)|\\s?${NU.replace('(', '(?<hn>')})?|(?<m>${M})${FIN}\\.?(?:\\s*(?:et |and |und )?(?<ms>\\d{1,2})\\s*(?:${S})${FIN}|\\s?${NU.replace('(', '(?<mn>')})?|(?<s>${S})${FIN})`,
].join('|')})`, 'giu');
const FRACTIONS = { '½': .5, '¼': .25, '¾': .75 };
function valeur(x) {
  const y = x.toLowerCase().trim(); if (MOTS[y]) return MOTS[y]; if (y === '1/2') return .5; const m = y.match(/^(\d+)?\s*([½¼¾]|1\/2)$/); if (m) return +(m[1] || 0) + (FRACTIONS[m[2]] || .5); return parseFloat(y.replace(',', '.'));
}
/** Durées citées, dans l'ordre : { s secondes, max, texte }. « 10 à 12 min » : s = le plus court, pour regarder avant que ce soit trop cuit. */
export function durees(texte) {
  /* Même longueur que l'original : « texte » est repris tel qu'il est écrit. */
  const T = String(texte ?? '').replace(/[\u00a0\u202f]/g, ' ');
  return [...T.matchAll(RE)].flatMap(m => {
    const g = m.groups, dit = m[0].slice(m[1].length), fixe = g.tq ? 45 : g.q ? 15 : g.hd ? 90 : g.d ? 30 : 0; if (fixe) return [{ s: fixe * 60, max: fixe * 60, texte: dit }];
    const u = g.h ? 3600 : g.m ? 60 : 1, plus = g.h ? (g.hhd ? 1800 : +(g.hm || g.hn || 0) * 60) : +(g.ms || g.mn || 0); let a = valeur(g.n1), b = g.n2 ? valeur(g.n2) : a, vu = dit.replace(/\.$/, '');
    /* « et » ne fait une fourchette qu'avec « entre » ; « 200 - 20 minutes » est une température suivie d'une durée. */
    if (g.n2 && (b <= a || (/^(et|and|und)$/i.test(g.sep) && !g.entre))) { a = b; vu = dit.slice(dit.indexOf(g.n2, dit.indexOf(g.sep) + g.sep.length)); }
    const s = Math.round((g.n2 && a !== b ? a * u : a * u + plus)), max = Math.round(b * u + plus); return s > 0 ? [{ s, max, texte: vu.trim() }] : [];
  });
}
/** Celles qu'un téléphone posé sur le plan de travail peut minuter : pas une nuit de marinade. */
export const minutables = texte => durees(texte).filter(d => d.s >= 10 && d.s <= 6 * 3600);

/** Le texte cite-t-il une quantité ? Elle est écrite pour la recette d'origine et ne suit pas nos portions : l'écran le dit. */
export const citeQuantite = texte => /\d\s?(?:ml|cl|dl|l|lit(?:re|er)s?|kg|g|gr|grammes?|grams?|gramm|tbsp|tsp|cups?|oz|lbs?|EL|TL|c\. ?à|cuill)(?!\p{L})|demi-litre|(?:half|halbe[nr]?) (?:a )?lit|(?:un|deux|a|two|ein|zwei) (?:verres?|glass(?:es)?(?: of)?|glas|gläser)(?!\p{L})/iu.test(String(texte));

/* ---------- ingrédients ---------- */
const plat = s => String(s).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
const racine = m => m.length > 3 ? m.replace(/(es|en|s|x|n|e)$/, '') : m, racines = s => plat(s).split(' ').filter(Boolean).map(racine);
/* Mots d'un nom qui, seuls, ne le désignent pas : « lait de coco » n'est pas du lait, « terre » n'est pas une pomme de terre. */
const VAGUES = new Set('de du des d a l la le et au aux en and und of with demi ecreme semi skimmed fettarme surgeles frozen tk melanges mixed mischung petits filet filets fillets pave paves feuilles sheets leaves blatter long grain jaunes nature plain verte verts vertes green grune gruner rouges rouge red rote noires black schwarze blanc blancs white weisse weisser wholemeal vollkorn complet liquide rape grated geriebener poudre powder decortiquees peeled hache haches minced concassees chopped gehackte corail pommes pomme terre douces sweet doux lait milk milch beurre butter sauce pate dough huile oil olive cube cubes pack tinned dose naturel purée puree branche mijoter diced stewing sept seven sieben mix ble flour mehl chinoises egg broad dicke thym laurier'.split(' ').map(racine));
/* Façons courantes de dire un aliment dans une recette, quand ce n'est pas son nom au rayon. Avec « | », la liste est complète : les mots du nom, pris seuls, tromperaient (« tomate » n'est pas du concentré). */
const DIRE = { lait: 'lait milk milch', beurre: 'beurre butter', farine: 'farine flour mehl', huile: 'huile oil ol', pates: 'pates pasta nudeln penne spaghetti', lasagne: 'lasagne|pates|feuilles|pasta|sheets|nudelplatten', nouilles: 'nouilles noodles nudeln', poulet: 'poulet chicken hahnchen', boeuf: 'boeuf beef hackfleisch rind boulettes meatballs ballchen', steak: 'steaks patties hacksteaks', saumon: 'saumon salmon lachs', poisson: 'poisson fish fisch', crevettes: 'crevettes prawns shrimp garnelen', soja: 'soja soy sojasauce', coco: 'coco coconut kokosmilch', pulpe: 'tomates tomatoes tomaten pulpe', creme: 'creme cream sahne knoblauchsahne', fromage: 'fromage cheese kase', yaourt: 'yaourt yoghurt yogurt joghurt zitronenjoghurt', yaourtgrec: 'yaourt yoghurt yogurt joghurt', pain: 'pain bread brot toast', buns: 'burgers buns', patepizza: 'pate dough teig', fruits: 'fruits fruit fruchte berries beeren', secs: 'fruits secs|nuts|raisins|nusse|rosinen', avoine: 'avoine oats', salade: 'salade lettuce salat', concombre: 'concombre cucumber gurke', ail: 'ail garlic knoblauch knoblauchsahne', oignon: 'oignon onion zwiebel', poivron: 'poivron pepper paprika', riz: 'riz rice reis', rizrond: 'riz rice reis', lentille: 'lentilles lentils linsen', lentilleverte: 'lentilles lentils linsen', haricotsrouges: 'haricots beans bohnen', haricotsblancs: 'haricots beans bohnen', haricotsverts: 'haricots beans bohnen', feves: 'feves beans bohnen', petitspois: 'petits pois|peas|erbsen', semoule: 'semoule couscous', curry: 'curry', epices: 'epices spices spiced gewurze epice', paprika: 'paprika moulu|ground paprika|smoked paprika|paprikapulver|paprika', cumin: 'cumin kreuzkummel epices spices spiced gewurze', laurier: 'laurier bay lorbeer lorbeerblatt', thym: 'thym thyme thymian', origan: 'origan oregano', romarin: 'romarin rosemary rosmarin', amande: 'amandes almonds mandeln', noix: 'noix walnuts walnusse', raisinsec: 'raisins|raisins secs|rosinen', framboise: 'framboises raspberries himbeeren', myrtille: 'myrtilles blueberries heidelbeeren', septepices: 'epices spices gewurze', herbes: 'herbes herbs krauter thym laurier thyme thymian', concentre: 'concentre|tomato paste|tomatenmark|paste', arachide: 'cacahuete|peanut butter|erdnussbutter', agneau: 'agneau lamb lamm lammfleisch viande meat fleisch', boeufmijote: 'boeuf beef rind viande meat fleisch', thon: 'thon tuna thunfisch', bouillon: 'bouillon stock bruhe', gombo: 'gombos okra', chou: 'chou cabbage kohl', celeri: 'celeri celery sellerie', piment: 'piment chilli chili', citron: 'citron lemon lemony zitrone zitronenjoghurt', vigne: 'feuilles de vigne|vine leaves|weinblatter', pdt: 'ofenkartoffeln', oeuf: 'oeuf egg eier ei spiegelei', olives: 'olives oliven', granola: 'granola knuspermusli' };
/* « Ajouter les légumes » en désigne plusieurs d'un coup, mais ni l'ail ni les herbes. */
const LEGUMES = new Set('carotte patatedouce courgette aubergine poivron chou poireau celeri tomate brocoli citrouille haricotsverts petitspois champignon epinard'.split(' ')), LEGUME = new Set(['legumes', 'vegetables', 'gemuse', 'gemusewurfel'].map(racine));
function termes(E, id) {
  const g = ingredient(E, id), L = [].concat(g?.n || []).map(racines), d = DIRE[id], seuls = d?.includes('|') ? [] : L.flat().filter(w => w.length > 2 && !VAGUES.has(w)), T = [...L, ...seuls.map(w => [w])];
  if (d) for (const x of d.includes('|') ? d.split('|') : d.split(' ')) T.push(racines(x)); return T.filter(x => x.length);
}
/**
 * Ingrédients de la recette cités dans un texte, sans doublon. Le nom le plus long l'emporte : « lait de coco » n'est pas aussi du lait.
 * En allemand un nom peut en ouvrir un autre (« Zitronensaft ») : le début du mot suffit alors.
 */
export function cites(E, r, texte) {
  const T = racines(texte), D = r.i.map(([id]) => [id, termes(E, id)]).filter(([, L]) => L.length), vus = new Set;
  for (let i = 0; i < T.length;) {
    let n = Math.min(5, T.length - i), ids = []; for (; n; n--) { ids = D.filter(([, L]) => L.some(x => x.length === n && x.every((w, k) => w === T[i + k]))).map(x => x[0]); if (ids.length) break; }
    if (!ids.length && LEGUME.has(T[i])) ids = D.map(x => x[0]).filter(x => LEGUMES.has(x));
    if (!ids.length && T[i].length > 6) { let long = 4; for (const [id, L] of D) for (const x of L) if (x.length === 1 && x[0].length >= long && T[i].startsWith(x[0])) { if (x[0].length > long) ids = []; long = x[0].length; ids.push(id); } }
    for (const id of ids) vus.add(id); i += n || 1;
  }
  return r.i.map(x => x[0]).filter(id => vus.has(id));
}
/** Ce qu'il faut à chaque étape : [[{ id, n quantité de TOUTE la recette pour p portions, ailleurs = sert aussi à une autre étape }]]. Sans `ailleurs`, on verserait deux fois tout l'ail. */
export function parEtape(E, r, L, p) {
  const C = L.map(x => cites(E, r, x)), q = new Map(r.i);
  return C.map((ids, k) => ids.map(id => ({ id, n: q.get(id) * p / r.p, ailleurs: C.some((x, j) => j !== k && x.includes(id)) })));
}
/** Portions vraiment cuisinées à ce repas : les restes qu'on en garde comptent (`n`), un reste réchauffé garde ses convives. */
export const portions = (e, p) => e && !e.reste && !e.non ? e.n ?? p : p;
