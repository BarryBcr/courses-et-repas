/**
 * Ce qu'on a pour cuisiner, maison par maison, et ce que chaque recette demande. `equip` : 'four' = 1 (on l'a) ou 2 (on ne l'a pas) ; rien de noté = on suppose qu'on l'a.
 * Le besoin se lit dans la préparation, en français, anglais ou allemand : une recette nouvelle, du monde ou de ChatGPT est donc jugée sans rien saisir.
 */
import { RECETTES } from './recettes.js';

export const MATERIEL = ['plaque', 'four', 'microondes', 'mixeur', 'airfryer', 'cuiseurriz', 'cocotte'];
const FOURNIES = new Set(RECETTES.map(r => r.id));
/** Ceux dont l'absence écarte des recettes. Les autres servent à ChatGPT. */
const BLOQUE = ['plaque', 'four', 'mixeur'], DEPART = { plaque: 1, four: 1, microondes: 1, mixeur: 1 };
const MOTS = {
  four: /\b(au|du|le|un|votre|ton|de) (petit )?four\b|\bfour (\d+ ?min|[àa] \d|chaud|pr[ée]chauff)|enfourn|pr[ée]chauff|gratiner|\boven\b(?![- ]?(proof|safe))|pre-?heat(?! (a|the|your)? ?(\w+ )?(pan|skillet|wok|oil|grill pan))|\bgas mark\b|\bbake(d|s)?\b(?! (beans|bean))|\bbaking (tray|sheet|dish|tin)|\bbroil|under (the|a) (hot )?grill|backofen|\bofen\b|[üu]berbacken|\bbackblech/i,
  mixeur: /\bmix(er|ez|eur|[ée]e?s?)\b|blender|food processor|liquidi[sz]e|\bblend\b(?=.{0,60}\b(smooth|pur[ée]e|paste|until fine)\b)|p[üu]rier|\bmixen\b|\bmixer\b/i,
  plaque: /po[êe]l|casserole|cocotte|marmite|wok|sauteuse|mijot|griller|faire (cuire|revenir|bouillir|dorer|fondre|chauffer|sauter)|\bcuire\b|bouill|frire|revenir|blondir|dorer|\b(fry|fried|frying|boil|simmer|saut[ée]|saucepan|frying pan|skillet|stove|hob|heat (the )?(oil|butter)|steam|stir-fry|large pan|medium heat|low heat|high heat|pot)\b|pfanne|\btopf|k[öo]cheln|kochen|braten|anbraten|gebraten|d[üu]nsten|d[äa]mpfen/i,
};
/* « Dutch oven » est une cocotte, « four à micro-ondes » un micro-ondes ; « mixer » en allemand et en français, un mixeur ; « hand mixer » bat des œufs. */
const net = s => String(s).replace(/dutch oven/gi, 'pot').replace(/microwave oven/gi, 'microwave').replace(/four [àa] micro-?ondes/gi, 'micro-ondes').replace(/\b(hand|electric|stand) mixer/gi, 'whisk').replace(/(sans|no) (four|oven)|ohne (back)?ofen|no[- ]bake/gi, '');
/* Nos recettes, relues une à une : leur texte court ne dit pas toujours « four » (« 40 minutes à 190 °C »). Les autres ne demandent que les plaques, ou rien. */
const NOTRES = Object.fromEntries(Object.entries({ four: 'cannelloni gratin pizza', 'plaque four': 'omelette burger saumontomate teriyaki tepsi masgouf lasagnes parmentier', mixeur: 'smoothie', 'plaque mixeur': 'soupe galettes soupetomate shorbat jollof', '': 'bowl granola chiche' }).flatMap(([k, L]) => L.split(' ').map(i => [i, k ? k.split(' ') : []])));
const memo = new WeakMap;
/** Matériel sans lequel on ne peut pas faire ce plat : parmi plaque, four, mixeur. */
export function demande(r) {
  const o = r.de || (r.own ? null : r.id); if (o && FOURNIES.has(o)) return NOTRES[o] || ['plaque'];
  if (typeof r.h === 'object' && memo.has(r.h)) return memo.get(r.h); const T = [].concat(r.h || '').map(net), L = BLOQUE.filter(k => T.some(s => MOTS[k].test(s)));
  if (r.h && typeof r.h === 'object') memo.set(r.h, L); return L;
}
export const possede = (V, k) => (V.equip[k] ?? DEPART[k] ?? 2) === 1;
/** Ce qui manque ici pour ce plat ; vide = faisable. V = état d'une maison. */
export const manqueMateriel = (V, r) => demande(r).filter(k => !possede(V, k));
export const faisable = (V, r) => !manqueMateriel(V, r).length;
export const renseigne = V => BLOQUE.some(k => V.equip[k]);
