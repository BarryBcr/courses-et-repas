/**
 * Qui peut manger quoi. Règle absolue : en cas de doute, on dit « à vérifier », jamais « ok ».
 * Chacun remplit sa liste : aliment par aliment ou par famille. L'app ne demande et n'enregistre aucune raison de santé.
 * Les traces possibles en usine ne sont pas connues ici : l'étiquette du produit reste la référence.
 */
import { ING, ingredient } from './ingredients.js';

/** Familles : les allergènes à déclaration obligatoire, puis quelques regroupements utiles. n = [français, anglais, allemand], mots = ce qui les trahit dans un texte. */
export const FAMILLES = {
  gluten: { n: ['Gluten', 'Gluten', 'Gluten'], mots: /farine|chapelure|bl[ée]\b|seigle|orge\b|flour|wheat|barley|\brye\b|breadcrumb|mehl|weizen|roggen|gerste|paniermehl|panko|udon|ramen/i },
  lait: { n: ['Lait et produits laitiers', 'Milk and dairy', 'Milch und Milchprodukte'], mots: /\blait\b(?!.{0,4}(coco|amande|soja|avoine))|beurre\b(?!.{0,4}cacahu)|cr[èe]me(?!.{0,4}(coco|soja))|fromage|yaourt|parmesan|gruy|emmental|cheddar|mascarpone|(?<!(coconut|almond|oat|soy) )\bmilk\b|(?<!peanut )\bbutter\b|(?<!coconut )\bcream|cheese|yog|(?<!(kokos|mandel|hafer|soja))milch(?!s[äa])|sahne|k[äa]se|joghurt|quark|ghee/i },
  oeuf: { n: ['Œufs', 'Eggs', 'Eier'], mots: /(œ|oe)ufs?\b|mayonnaise|\beggs?\b|\bei(er|gelb)?\b/i },
  poisson: { n: ['Poisson', 'Fish', 'Fisch'], mots: /poisson|saumon|thon\b|cabillaud|colin|anchois|sardine|maquereau|nuoc|fish|salmon|tuna|\bcod\b|anchov|fisch|lachs|kabeljau|sardelle/i },
  crustaces: { n: ['Crustacés', 'Crustaceans', 'Krebstiere'], mots: /crevette|gambas|crabe|homard|langoust|prawn|shrimp|crab|lobster|garnele|krabbe|hummer|krebs/i },
  mollusques: { n: ['Mollusques', 'Molluscs', 'Weichtiere'], mots: /\bmoules?\b|hu[îi]tre|calamar|calmar|poulpe|saint-jacques|palourde|mussel|oyster|squid|octopus|scallop|clam|muschel|auster|tintenfisch/i },
  noix: { n: ['Fruits à coque', 'Tree nuts', 'Schalenfrüchte'], mots: /amande|noisette|\bnoix\b(?! de (coco|muscade))|cajou|pistache|p[ée]can|pralin|almond|hazelnut|walnut|cashew|pistachio|pecan|mandel|haselnuss|waln[üu]ss|pesto/i },
  arachide: { n: ['Arachides', 'Peanuts', 'Erdnüsse'], mots: /arachide|cacahu|peanut|erdnuss|erdnüsse|satay|saté/i },
  soja: { n: ['Soja', 'Soy', 'Soja'], mots: /soja|\bsoy|tofu|edamame|miso|tamari|hoisin/i },
  celeri: { n: ['Céleri', 'Celery', 'Sellerie'], mots: /c[ée]leri|celer|sellerie|bouillon|stock\b|br[üu]he/i },
  moutarde: { n: ['Moutarde', 'Mustard', 'Senf'], mots: /moutarde|mustard|senf\b/i },
  sesame: { n: ['Sésame', 'Sesame', 'Sesam'], mots: /s[ée]same?|tahin/i },
  sulfites: { n: ['Sulfites', 'Sulphites', 'Sulfite'], mots: /\bvin\b|\bwine\b|wein\b|abricots? secs?|raisins? secs?|raisins?\b.{0,6}(dried)/i },
  lupin: { n: ['Lupin', 'Lupin', 'Lupinen'], mots: /lupin/i },
  legumineuses: { n: ['Légumes secs et pois', 'Beans, peas and lentils', 'Hülsenfrüchte'], mots: /lentille|pois\b|haricots? (rouge|blanc|noir)|f[èe]ves?\b|houmous|lentil|chickpea|\bpeas?\b|\bbeans?\b|hummus|linse|erbse|bohne/i },
  viande: { n: ['Viande', 'Meat', 'Fleisch'], mots: /viande|poulet|b(œ|oe)uf|\bporc\b|agneau|veau|jambon|lard|saucisse|canard|dinde|chorizo|\bmeat|chicken|beef|pork|lamb|\bham\b|bacon|sausage|duck|turkey|fleisch|h[äa]hnchen|huhn|rind|schwein|schinken|speck|wurst|ente\b|pute/i },
  porc: { n: ['Porc', 'Pork', 'Schweinefleisch'], mots: /\bporc\b|jambon|lard|chorizo|saucisson|pancetta|pork|\bham\b|bacon|schwein|schinken|speck/i },
  piquant: { n: ['Piquant', 'Spicy food', 'Scharfes'], mots: /piment|piquant|harissa|sriracha|jalape|cayenne|tabasco|chil(l)?i|spicy|\bhot sauce|scharf|kimchi/i },
  alcool: { n: ['Alcool', 'Alcohol', 'Alkohol'], mots: /\bvin\b|bi[èe]re|rhum|cognac|mirin|sak[ée]\b|\bwine\b|\bbeer\b|\brum\b|brandy|wein\b|bier\b|alcool|alkohol/i },
};
/* Ce que chaque ingrédient du catalogue contient à coup sûr (oui) ou peut contenir selon la marque (peut) : familles et autres ingrédients. */
const L = s => s.split(' ');
const OUI = { lait: L('f_lait'), oeuf: L('f_oeuf'), secs: L('f_noix'), amande: L('f_noix'), noix: L('f_noix'), paprika: L('poivron'), epices: L('poivron cumin paprika'), herbes: L('thym laurier'), pates: L('f_gluten farine'), lasagne: L('f_gluten farine'), nouilles: L('f_gluten farine f_oeuf oeuf'), saumon: L('f_poisson'), poisson: L('f_poisson'), crevettes: L('f_crustaces'), beurre: L('f_lait'), creme: L('f_lait'), fromage: L('f_lait'), feta: L('f_lait'), mozzarella: L('f_lait'), ricotta: L('f_lait'), yaourt: L('f_lait'), yaourtgrec: L('f_lait yaourt'), confiture: L('sucre'), laitavoine: L('avoine f_gluten'), pain: L('f_gluten farine'), buns: L('f_gluten farine'), tortilla: L('f_gluten farine'), patepizza: L('f_gluten farine'), farine: L('f_gluten'), avoine: L('f_gluten'), granola: L('f_gluten avoine'), soja: L('f_soja f_gluten'), semoule: L('f_gluten'), lentille: L('f_legumineuses'), lentilleverte: L('f_legumineuses'), chiche: L('f_legumineuses'), haricotsrouges: L('f_legumineuses'), petitspois: L('f_legumineuses'), poulet: L('f_viande'), boeuf: L('f_viande'), steak: L('f_viande boeuf'), pulpe: L('tomate'),
  agneau: L('f_viande'), boeufmijote: L('f_viande boeuf'), porc: L('f_viande f_porc'), lardons: L('f_viande f_porc porc'), piment: L('f_piquant'), celeri: L('f_celeri'), haricotsblancs: L('f_legumineuses'), haricotsverts: L('f_legumineuses'), feves: L('f_legumineuses'), boulgour: L('f_gluten'), concentre: L('tomate'), arachide: L('f_arachide'), tahini: L('f_sesame'), moutarde: L('f_moutarde'), nuocmam: L('f_poisson poisson'), maizena: L('mais'), tofu: L('f_soja'), thon: L('f_poisson'),
  /* Cuisines d'Asie : ce que la définition même du produit impose. Le reste, qui dépend de la marque, est dans PEUT. */
  rumsteck: L('f_viande boeuf'), osboeuf: L('f_viande boeuf'), pouletcuisse: L('f_viande poulet'), poitrine: L('f_viande f_porc porc'), poussessoja: L('f_legumineuses'), oignonvert: L('oignon'), rizsushi: L('riz'), nouillesriz: L('riz'), nouillesramen: L('f_gluten farine'), kecapmanis: L('f_soja f_gluten soja sucre'), huilesesame: L('f_sesame'), sesame: L('f_sesame'), mirin: L('f_alcool'), dashi: L('f_poisson'), gochujang: L('f_soja f_piquant piment'), doubanjiang: L('f_soja f_legumineuses f_piquant feves piment'), patecurryvert: L('f_piquant piment ail citronnelle'), crevettepate: L('f_crustaces crevettes'), graincoriandre: L('coriandre'), cacahuetes: L('f_arachide'), mayonnaise: L('f_oeuf oeuf'), terrinefoie: L('f_viande f_porc porc'), baguette: L('f_gluten farine') };
const LAITIER = L('lait'), PEUT = { citronvert: L('citron'), poussessoja: L('f_soja'), nouillesriz: L('f_gluten maizena'), nouillesramen: L('f_oeuf oeuf'), kecapmanis: L('farine f_sulfites f_alcool cumin paprika badiane'), huilesesame: L('f_soja huileneutre'), sesame: L('f_noix f_arachide'), mirin: L('f_gluten f_sulfites sucre riz'), dashi: L('f_soja f_gluten f_mollusques f_crustaces f_lait sucre'), gochujang: L('f_gluten f_alcool farine riz sucre ail oignon'), doubanjiang: L('f_gluten farine sucre ail huilesesame f_sesame'), patecurryvert: L('f_crustaces f_poisson f_soja f_celeri crevettes crevettepate nuocmam oignon coriandre graincoriandre gingembre curcuma citronvert sucre cumin paprika'), tamarin: L('f_sulfites sucre'), crevettepate: L('f_poisson f_mollusques f_soja sucre'), poivresichuan: L('f_piquant'), cacahuetes: L('f_noix'), mayonnaise: L('f_moutarde moutarde f_lait f_sulfites vinaigre citron sucre huile huileneutre'), terrinefoie: L('f_lait f_oeuf oeuf f_gluten f_soja f_celeri f_moutarde f_alcool farine lait creme oignon ail cumin paprika sucre'), baguette: L('f_lait f_soja f_sesame'), boulgour: L('farine'), arachide: L('f_noix f_soja sucre'), tahini: L('f_arachide f_noix'), moutarde: L('f_sulfites vinaigre sucre cumin paprika curcuma'), vinaigre: L('f_sulfites f_alcool pomme'), nuocmam: L('f_crustaces f_mollusques sucre'), lardons: L('f_lait f_soja sucre'), vermicelles: L('riz f_gluten maizena'), septepices: L('f_moutarde f_celeri f_sesame f_piquant ail cumin paprika cannelle curcuma coriandre gingembre piment poivron thym laurier origan romarin'), thon: L('f_celeri f_soja'), vigne: L('f_sulfites citron'), haricotsblancs: L('f_sulfites'), secs: L('f_arachide f_sesame f_sulfites fruits amande noix raisinsec'), amande: L('f_arachide f_sesame'), noix: L('f_arachide f_sesame'), raisinsec: L('f_sulfites huileneutre'), cumin: L('f_moutarde f_celeri'), paprika: L('f_moutarde f_celeri f_piquant'), herbesprovence: L('thym romarin origan laurier basilic f_celeri f_moutarde'), pates: L('f_oeuf oeuf'), lasagne: L('f_oeuf oeuf'), nouilles: L('f_soja'), beurre: LAITIER, creme: LAITIER, fromage: L('lait f_oeuf'), feta: LAITIER, mozzarella: LAITIER, ricotta: L('lait creme'), yaourt: LAITIER, yaourtgrec: L('lait creme'), confiture: L('fruits framboise myrtille citron pomme mangue banane f_sulfites'), laitavoine: L('huile f_soja'), pain: L('f_lait lait beurre f_oeuf oeuf f_noix f_sesame f_soja sucre'), buns: L('f_lait lait beurre f_oeuf oeuf f_sesame f_soja sucre'), tortilla: L('f_soja sucre'), patepizza: L('f_lait lait huile sucre'), avoine: L('farine'), granola: L('f_noix f_arachide f_lait f_soja f_sesame secs amande noix raisinsec miel sucre fruits farine'), soja: L('farine sucre f_legumineuses f_alcool'), semoule: L('farine'), jus: L('f_sulfites fruits framboise myrtille pomme citron mangue banane carotte sucre'), bouillon: L('f_celeri f_gluten f_lait f_oeuf f_soja f_moutarde f_viande f_porc f_poisson f_alcool farine oignon ail carotte tomate champignon cumin paprika poulet boeuf'), curry: L('poivron f_moutarde f_celeri f_gluten f_piquant ail oignon cumin paprika'), epices: L('poivron f_moutarde f_celeri f_piquant ail'), legumes: L('f_celeri f_legumineuses oignon ail carotte petitspois courgette poivron champignon epinard pdt mais tomate aubergine'), steak: L('f_gluten f_soja f_lait f_oeuf oignon'), crevettes: L('f_sulfites'), coco: L('f_sulfites'), olives: L('f_sulfites f_piquant ail'), pulpe: L('ail oignon'), mais: L('sucre'), fruits: L('sucre framboise myrtille'), chiche: L('f_sulfites'), haricotsrouges: L('f_sulfites sucre') };

/* Aliments bruts, examinés un à un : ils ne contiennent qu'eux-mêmes. Un ingrédient ajouté au catalogue sans être classé ici reste « à vérifier ». */
const SIMPLES = new Set(L('avocat riz rizrond tomate oignon ail carotte pdt patatedouce courgette aubergine poivron champignon epinard concombre citron mangue pomme banane salade sucre miel huile quinoa eau eaugaz cafe the persil coriandre aneth menthe gingembre gombo chou brocoli poireau citrouille curcuma cannelle herbes thym laurier origan romarin framboise myrtille citronnelle basilic huileneutre badiane girofle'));
export const examine = id => SIMPLES.has(id) || !!OUI[id] || !!PEUT[id];

/** Ce qui est interdit à cette personne ce jour-là, et ce qu'elle a vérifié elle-même. Une restriction à durée limitée tombe après sa date.
 * Une vérification (v 0) ne vaut que pour les interdits du moment où elle a été faite (pour) : une nouvelle restriction l'annule. */
export function interdits(E, g, jour) {
  const non = new Set, tete = `${g}|`, V = Object.entries(E.regime).filter(([k]) => k.startsWith(tete)).map(([k, r]) => [k.slice(tete.length), r]);
  for (const [id, r] of V) if (r.v && !(r.v === 1 && r.j && r.j < jour)) non.add(id);
  return { non, su: new Map(V.filter(([, r]) => r.v === 0 && [...non].every(x => r.pour?.includes(x)))) };
}
/** Empreinte d'une recette : si elle change, la vérification faite dessus ne compte plus. */
export const signature = r => { let h = 5381; for (const c of JSON.stringify([r.n, r.i, r.h, r.x || []])) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
/* Le mot qui porte le nom d'un aliment : premier en français (« pavés de saumon » mis à part), dernier en anglais et en allemand. */
const singulier = [s => s.replace(/[sx]$/, ''), s => s.replace(/s$/, ''), s => s.replace(/(en|n)$/, '')];
const mots = n => { const L = Array.isArray(n) ? n : [n, n, n]; return [...new Set(L.map((x, l) => { const M = x.toLowerCase().replace(/\(.*\)/, '').trim().split(/[ -]+/); return singulier[l](l ? M.at(-1) : /^(pavé|filet)s?$/.test(M[0]) ? M.at(-1) : M[0]); }))].filter(x => x.length > 1); };
const echapper = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), motifs = new Map;
function motif(E, id) {
  const g = ingredient(E, id); if (!g) return null; const c = JSON.stringify(g.n);
  if (!motifs.has(c)) motifs.set(c, new RegExp(mots(g.n).map(x => `(?<!\\p{L})${echapper(x)}(s|x|n|en|es)?(?!\\p{L})`).join('|') || '$^', 'iu')); return motifs.get(c);
}
/** Texte débarrassé des noms complets des ingrédients déjà dans la liste : « lait de coco » ne doit pas faire croire à du lait. */
const reduireTexte = (E, r) => r.i.map(x => ingredient(E, x[0])).filter(Boolean).flatMap(g => [].concat(g.n)).filter(n => /[ -]/.test(n)).reduce((t, n) => t.replace(new RegExp(echapper(n.replace(/ \(.*\)/, '')).replace(/s( |$)/g, 's?$1'), 'giu'), ' '), `${[].concat(r.n).join(' ')} ${[].concat(r.h || '').join(' ')}`);
function cite(E, id, texte) {
  if (id.startsWith('f_')) { const f = id.slice(2); return !!FAMILLES[f]?.mots.test(texte) || Object.keys(OUI).some(i => OUI[i].includes(id) && cite(E, i, texte)); }
  return !!motif(E, id)?.test(texte);
}
/** Un ingrédient pour une personne : 'non', 'verif' ou 'ok'. */
export function statut(E, { non, su }, id) {
  if (non.has(id)) return 'non';
  const g = ingredient(E, id); if (!g) return 'verif';
  if (su.has(id)) return 'ok';
  if (Object.hasOwn(ING, id)) return OUI[id]?.some(x => non.has(x)) ? 'non' : !examine(id) || PEUT[id]?.some(x => non.has(x)) ? 'verif' : 'ok';
  /* Ingrédient créé par nous ou par ChatGPT : sûr seulement si ses familles sont renseignées et si son nom n'évoque rien d'interdit. */
  if (g.al?.some(f => non.has(`f_${f}`))) return 'non';
  return !g.al || [...non].some(x => cite(E, x, g.n)) ? 'verif' : 'ok';
}
/** Une recette pour une personne, un jour donné : { v, ids: ingrédients en cause, x: ingrédients non reconnus, cites: interdits nommés dans le texte seulement }. */
export function verdict(E, g, r, jour) {
  const I = interdits(E, g, jour); if (!I.non.size) return { v: 'ok', ids: [], x: [], cites: [] };
  const S = r.i.map(([id]) => [id, statut(E, I, id)]), non = S.filter(s => s[1] === 'non').map(s => s[0]); if (non.length) return { v: 'non', ids: non, x: [], cites: [] };
  if (I.su.get(`r_${r.id}`)?.s === signature(r)) return { v: 'ok', ids: [], x: [], cites: [] };
  const ids = S.filter(s => s[1] === 'verif').map(s => s[0]), x = [...(r.x || [])];
  /* Nos 41 recettes ont été relues une à une : leur liste d'ingrédients est complète. */
  if (!r.own) return { v: ids.length ? 'verif' : 'ok', ids, x: [], cites: [] };
  /* Le titre ou la préparation peuvent nommer un aliment oublié dans la liste d'ingrédients. Ce qu'on a remplacé exprès (sans) n'y compte plus. */
  let texte = reduireTexte(E, r); for (const i of r.sans || []) if (motif(E, i)) texte = texte.replace(new RegExp(motif(E, i).source, 'giu'), ' ');
  const cites = [...I.non].filter(i => cite(E, i, texte));
  return { v: ids.length || x.length || cites.length ? 'verif' : 'ok', ids, x, cites };
}
/** Bilan pour les convives. suivi = quelqu'un a des restrictions ; sinon il n'y a rien à afficher. */
export function table(E, gens, r, jour) {
  const V = gens.map(g => ({ g, ...verdict(E, g, r, jour) }));
  return { v: V.some(x => x.v === 'non') ? 'non' : V.some(x => x.v === 'verif') ? 'verif' : 'ok', L: V.filter(x => x.v !== 'ok'), suivi: gens.some(g => interdits(E, g, jour).non.size) };
}
