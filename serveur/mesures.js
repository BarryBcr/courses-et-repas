/**
 * « 1 stick », « 4 sprigs », « 2 x 400g cans », « juice of 1 » → quantité dans l'unité de l'ingrédient (g, ml ou pièces).
 * Règle : ne jamais inventer. Chaque façon de compter a son poids réel ; une quantité invraisemblable rend null,
 * et l'ingrédient reste alors écrit en toutes lettres dans la recette, à vérifier par nous.
 * Piège déjà payé : un poids unique de 100 g par « pièce » donnait 400 g de laurier pour 4 feuilles et 100 cubes pour 1 L de bouillon.
 */
/* Poids d'une tasse de 240 ml, en grammes (ou ml). Cuillère à soupe = 1/16, à café = 1/48. */
const TASSE = { cumin: 100, paprika: 110, thym: 40, origan: 48, romarin: 50, herbesprovence: 45, laurier: 10, amande: 140, noix: 110, raisinsec: 150, framboise: 125, myrtille: 150, farine: 125, sucre: 200, beurre: 227, riz: 190, rizrond: 200, avoine: 90, fromage: 100, feta: 150, mozzarella: 115, ricotta: 245, yaourt: 245, lentille: 195, lentilleverte: 195, chiche: 165, haricotsrouges: 180, haricotsblancs: 180, feves: 160, epinard: 30, persil: 40, coriandre: 40, aneth: 30, menthe: 30, oignon: 150, carotte: 125, petitspois: 145, legumes: 150, mais: 165, champignon: 80, chou: 90, brocoli: 90, poireau: 90, celeri: 110, citrouille: 200, patatedouce: 140, pdt: 150, tomate: 180, gombo: 100, haricotsverts: 110, pulpe: 240, concentre: 260, secs: 150, fruits: 150, pates: 105, vermicelles: 100, nouilles: 100, semoule: 175, boulgour: 180, quinoa: 170, arachide: 255, tahini: 240, moutarde: 240, maizena: 125, miel: 340, tofu: 250, olives: 140, poulet: 140, boeuf: 225, boeufmijote: 200, porc: 200, agneau: 200, lardons: 120, thon: 150, crevettes: 150, poisson: 150, saumon: 150, pain: 60, gingembre: 100, curry: 105, curcuma: 130, cannelle: 125, septepices: 100, cafe: 85 };
/* Une pièce entière, quand l'ingrédient se pèse. Le premier motif qui reconnaît le nom anglais l'emporte. */
const PIECE = { laurier: [[/./, .2]], thym: [[/./, 1.5]], romarin: [[/./, 1.5]], origan: [[/./, 1.5]], pulpe: [[/canned|tinned/, 400], [/./, 70]], oignon: [[/spring|scallion|green/, 15], [/shallot|challot/, 30], [/./, 120]], tomate: [[/cherry|baby/, 15], [/./, 110]], poulet: [[/wing/, 90], [/thigh/, 120], [/drumstick/, 110], [/leg/, 230], [/breast/, 160], [/whole|^chicken$/, 1400], [/./, 150]], crevettes: [[/king|tiger|jumbo/, 20], [/./, 12]], pdt: [[/new|jersey|baby|small/, 50], [/./, 170]], champignon: [[/portobello/, 90], [/./, 18]], agneau: [[/chop|cutlet/, 100], [/shank/, 400], [/./, null]], porc: [[/chop/, 180], [/./, null]], saumon: [[/smoked/, 25], [/./, 130]], poisson: [[/./, 140]], lardons: [[/./, 18]], cannelle: [[/./, 3]], persil: [[/./, 2]], coriandre: [[/./, 2]], aneth: [[/./, 2]], menthe: [[/leaves|leaf/, .2], [/./, 2]], carotte: [[/baby/, 12], [/./, 80]], patatedouce: [[/./, 220]], celeri: [[/./, 40]], poireau: [[/./, 150]], chou: [[/lea(f|ves)/, 25], [/./, 900]], brocoli: [[/./, 400]], citrouille: [[/./, 1000]], olives: [[/./, 4]], lasagne: [[/./, 18]], vigne: [[/./, 4]], tofu: [[/./, 300]], mozzarella: [[/./, 125]], pain: [[/baguette/, 250], [/roll|bun|pit+a|naan|bun/, 70], [/./, 35]], gingembre: [[/./, 15]], septepices: [[/./, .1]], cumin: [[/./, 2.3]], paprika: [[/./, 2.3]], gombo: [[/./, 12]], feta: [[/./, 200]], haricotsverts: [[/./, 6]], mais: [[/./, 150]], fruits: [[/./, 10]], beurre: [[/./, 14]], thon: [[/./, 130]] };
const TRANCHE = { pain: [[/baguette/, 12], [/./, 35]], fromage: 20, mozzarella: 20, tomate: 20, oignon: 12, saumon: 25, lardons: 18, poulet: 40, boeufmijote: 40, porc: 40, agneau: 40, gingembre: 3, beurre: 10, pdt: 20, carotte: 5, patatedouce: 25, champignon: 5, feta: 20, poisson: 60, citrouille: 60, aubergine: .1, courgette: .1, concombre: .05, citron: .125, avocat: .1, pomme: .1, banane: .1, mangue: .1, poivron: .1, oeuf: .125 };
const BOITE = { concentre: 140, thon: 140, mais: 285, coco: 400, olives: 200, lait: 400, petitspois: 280, ricotta: 250, yaourt: 125, fromage: 200 };
const POIGNEE = { thym: 5, romarin: 5, origan: 5, amande: 35, noix: 35, raisinsec: 35, framboise: 60, myrtille: 60, persil: 15, coriandre: 15, aneth: 15, menthe: 15, epinard: 30, oignon: 40, olives: 40, fruits: 60, secs: 35, champignon: 40, salade: .15, haricotsverts: 50, petitspois: 60 };
const BOTTE = { thym: 15, romarin: 15, origan: 15, persil: 30, coriandre: 30, aneth: 25, menthe: 30, epinard: 250, celeri: 400, poireau: 450, carotte: 500 };
/* « à servir », « à goût », rien d'écrit : la petite quantité qu'on met d'habitude dans le plat. */
const UN_PEU = { cumin: 2, paprika: 2, thym: 2, laurier: .4, origan: 2, romarin: 2, herbesprovence: 2, amande: 20, noix: 20, raisinsec: 20, oeuf: 1, avocat: 1, epinard: 100, brocoli: 200, petitspois: 100, tomate: 200, huile: 15, beurre: 15, soja: 15, nuocmam: 10, vinaigre: 10, miel: 15, moutarde: 10, sucre: 10, farine: 15, maizena: 10, persil: 10, coriandre: 10, aneth: 5, menthe: 5, curry: 3, curcuma: 1, cannelle: 1, septepices: 1, fromage: 40, feta: 50, creme: 50, yaourt: 100, oignon: 60, ail: 1, citron: .5, piment: 1, gingembre: 10, lait: 50, olives: 40, salade: .5, concombre: .5, secs: 20, tahini: 15, arachide: 15, concentre: 15 };
/* Accompagnement non chiffré : une part par personne. */
const PART = { riz: 65, pates: 90, pain: 60, semoule: 65, boulgour: 65, quinoa: 60, vermicelles: 70, nouilles: 80, pdt: 200, tortilla: 2 };
/* Au-delà par personne, la recette est mal écrite ou mal lue. */
const PLAFOND = { cumin: 8, paprika: 12, thym: 8, laurier: 2, origan: 8, romarin: 8, herbesprovence: 8, amande: 100, noix: 100, raisinsec: 100, huile: 400 /* friture */, beurre: 100, soja: 50, nuocmam: 35, vinaigre: 60, miel: 60, moutarde: 25, sucre: 120, farine: 220, maizena: 60, persil: 25, coriandre: 25, aneth: 25, menthe: 25, curry: 12, curcuma: 5, cannelle: 6, septepices: 8, gingembre: 40, ail: 6, piment: 5, bouillon: 2.5, concentre: 70, tahini: 60, arachide: 70, oeuf: 4, citron: 2, oignon: 300, olives: 80, secs: 100, avocat: 2, salade: 1, courgette: 2, aubergine: 2, poivron: 2, concombre: 1, riz: 200, rizrond: 200, pates: 200, vermicelles: 150, nouilles: 200, fromage: 150, lardons: 150 };
const DE_BASE = { g: 500, ml: 600, p: 6 };

export const plausible = (id, g, q, p) => q > 0 && q / Math.max(1, p) <= (PLAFOND[id] ?? DE_BASE[g.u]);

const nombre = s => { let m = s.match(/^(\d+)\s+(\d)\/(\d+)/); if (m) return +m[1] + m[2] / m[3]; m = s.match(/^(\d)\/(\d+)/); if (m) return m[1] / m[2]; return parseFloat(s); };
const N = '(\\d+\\s+\\d\\/\\d+|\\d\\/\\d+|\\d+(?:[.,]\\d+)?|\\.\\d+)';
const POIDS = [[/^(kg|kilos?|kilograms?)\b/, 1000], [/^(g|gr|gm|grams?|grammes?)\b/, 1], [/^(lbs?|pounds?)\b/, 454], [/^fl\.?\s?oz\b/, 30], [/^(oz|ounces?)\b/, 28], [/^ml\b/, 1], [/^cl\b/, 10], [/^dl\b/, 100], [/^(l|lit(?:er|re)s?)\b/, 1000], [/^pints?\b/, 568], [/^quarts?\b/, 946]];
const net = s => String(s ?? '').toLowerCase().replace(/[½¼¾⅓⅔⅛⅜⅝⅞]/g, x => ` ${{ '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' }[x]} `).replace(/(\d)\s*[-–]\s*(?=\d\/)/g, '$1 ').replace(/⁄/g, '/').replace(/(\d),(\d)/g, '$1.$2').replace(/\bhalf( an?)?\b/g, '1/2').replace(/\s+/g, ' ').trim();
const selon = (t, id, nom, d) => { const x = t[id]; return Array.isArray(x) ? x.find(([r]) => r.test(nom))?.[1] ?? null : x ?? d; };

/** Quantité lue, sans jugement. nom = ingrédient en anglais, p = nombre de parts de la recette. */
function lire(brut, id, g, nom, p) {
  const s = net(brut), piece = g.u === 'p', enPieces = x => piece ? g.pp ? x / g.pp : null : x;
  const poids = (n, reste) => { const u = POIDS.find(([r]) => r.test(reste)); if (!u) return null; const x = n * u[1]; return id === 'bouillon' ? /^(ml|cl|dl|l|lit|pint|quart|fl)/.test(reste) || x >= 100 ? x / 500 : x / 10 : id === 'citron' && /^(ml|cl)/.test(reste) ? x / 45 : enPieces(x); };
  /* « 2 x 400g », « 2 400g cans », puis « 12 ounces (340g) » : les grammes écrits l'emportent. */
  let m = s.match(/^(\d+)(?:\s*[x*]\s*|\s+)(\d{2,4})\s?(g|ml)\b/) || s.match(/^(\d+)\s*\((\d{2,4})\s?(g|ml)\)\s*(?:cans?|tins?|packs?|packets?|jars?)/); if (m) return poids(+m[1] * +m[2], m[3]);
  if (/^3rd\b/.test(s)) return piece ? 1 / 3 : null;
  m = s.match(/\((\d+(?:\.\d+)?)\s?(g|ml|kg)\)/); if (m) return poids(+m[1], m[2]);
  m = s.match(new RegExp(`^(?:about |approx\\.? |around |juice (?:of |from )?|(?:grated |finely grated )?zest (?:and juice )?(?:of )?|an? )*${N}(?:\\s*(?:-|–|to)\\s*${N})?\\s*`)); const n0 = m ? m[2] ? (nombre(m[1]) + nombre(m[2])) / 2 : nombre(m[1]) : null, reste = m ? s.slice(m[0].length) : s;
  if (n0 !== null) { const x = poids(n0, reste); if (x !== null) return x; if (POIDS.some(([r]) => r.test(reste))) return null; }
  const n = n0 ?? 1, a = r => r.test(reste), taille = a(/\b(large|big)\b/) ? 1.4 : a(/\b(small|baby|little)\b/) ? .6 : 1;
  /* Cuillères et tasses. */
  const vol = a(/\b(tbsp?s?|tbls?p?s?|tblsp?s?|tablespoons?)\b/) ? 1 / 16 : a(/\b(tsps?|teaspoons?)\b/) ? 1 / 48 : a(/\bcups?\b/) ? 1 : 0;
  if (vol) { const v = vol * n; if (id === 'bouillon') return vol === 1 ? v * 240 / 500 : Math.max(1, v * 16); if (id === 'citron') return v * 240 / 45; if (id === 'ail') return v * 16 * (/powder/.test(nom) ? 2 : 3); if (id === 'oeuf') return v * 5; if (g.u === 'ml') return v * 240; if (piece) return v * 150 / (g.pp || 150); return TASSE[id] ? v * TASSE[id] : null; }
  if (a(/\b(pinch|pinches|pinche)\b/)) return piece ? id === 'piment' ? .2 : null : g.u === 'ml' ? n : .5 * n;
  if (a(/\b(dash|splash|drizzle|sprinkl?ing|spinkling|dusting|drop|drops)\b/)) return UN_PEU[id] ? UN_PEU[id] / 2 * n : null;
  if (a(/\bknob/)) return id === 'gingembre' ? 15 * n : id === 'beurre' ? 15 * n : null;
  if (a(/\b(handfuls?|handfull)\b/)) return POIGNEE[id] ? POIGNEE[id] * n : null;
  if (a(/\b(bunch|bunches)\b/)) return id === 'oignon' ? 100 * n : BOTTE[id] ? BOTTE[id] * n * taille : null;
  if (a(/\b(cans?|tins?|tubs?|jars?|packets?|packs?|packages?|bags?|cartons?)\b/)) return piece ? id === 'tortilla' ? 8 * n : null : (BOITE[id] ?? (a(/\b(cans?|tins?)\b/) ? 400 : g.paquet)) * n;
  if (a(/\bcloves?\b/) || (id === 'ail' && !a(/\b(bulb|head)/))) return id === 'ail' ? (n0 === null && !reste ? 1 : n) : null;
  if (a(/\b(bulbs?|heads?)\b/)) return id === 'ail' ? 10 * n : piece ? n : (selon(PIECE, id, nom, null) ?? 0) * n || null;
  if (a(/\bslices?\b|\brashers?\b|\bstrips?\b|\bwedges?\b/)) { const x = selon(TRANCHE, id, nom, null); return x ? x * n * (a(/thick/) ? 1.4 : 1) : null; }
  if (a(/\b(sprigs?|stalks?|stems?)\b/)) return id === 'celeri' ? 40 * n : id === 'oignon' ? 15 * n : UN_PEU[id] && !piece ? 1.5 * n : null;
  if (a(/\bsticks?\b/)) return id === 'beurre' ? 113 * n : id === 'cannelle' ? 3 * n : id === 'celeri' ? 40 * n : null;
  if (a(/\b(cm|inch|inches)\b(?!.*\b(pieces|cubes)\b)|"/) && !a(/-inch (pieces|cubes)/)) return id === 'gingembre' ? (a(/\bcm\b/) ? 6 : 15) * n : id === 'cannelle' ? 3 : n0 !== null && !piece ? null : 1;
  if (a(/\b(florets?)\b/)) return id === 'brocoli' ? 20 * n : null;
  if (a(/\b(lea(?:f|ves))\b/)) return ({ menthe: .2, coriandre: .2, persil: .2, laurier: .2, chou: 25, vigne: 4, salade: 1 / 12 })[id] * n || null;
  if (a(/\b(cubes?)\b/) && id === 'bouillon') return n;
  if (a(/\bloa(?:f|ves)\b/)) return id === 'pain' ? 400 * n : null;
  if (/^juice|^zest|^grated zest/.test(s) && id === 'citron') return n;
  /* Rien de chiffré : une part pour un accompagnement, sinon la petite quantité d'usage. */
  if (n0 === null) return PART[id] ? PART[id] * p : UN_PEU[id] ?? null;
  /* Un nombre seul : des pièces, ou des cuillères pour ce qui se verse et se saupoudre. */
  if (piece) return n; const x = selon(PIECE, id, nom, null); if (x) return x * n * (/^(poulet|agneau|porc|saumon|poisson)$/.test(id) ? 1 : taille);
  return g.u === 'ml' ? id === 'coco' ? n <= 3 ? 400 * n : null : n <= 6 ? 15 * n : null : null;
}
/** Quantité de l'ingrédient, ou null quand on ne peut pas être sûr. */
export function mesure(s, id, g, nom = '', p = 4) {
  const q = lire(s, id, g, String(nom).toLowerCase(), p); if (!(q > 0) || !plausible(id, g, q, p)) return null;
  return g.u === 'p' ? Math.max(.1, Math.round(q * 10) / 10) : q < 10 ? Math.max(.1, Math.round(q * 10) / 10) : Math.round(q);
}
