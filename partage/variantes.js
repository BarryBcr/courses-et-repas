/**
 * Notre version d'une recette : un ingrédient remplacé, retiré, ajouté ou dosé autrement.
 * La recette d'origine n'est jamais modifiée : notre version `{ de: 'granola', … }` prend sa place dans les listes et les idées, et l'effacer fait revenir l'originale.
 */
import { ING, ingredient } from './ingredients.js';
import { RECETTES } from './recettes.js';

/** Ce qui se remplace l'un par l'autre en cuisine, sans promettre le même goût. */
const GROUPES = ['yaourt yaourtgrec ricotta', 'granola avoine secs fruits banane miel confiture', 'miel confiture sucre', 'fruits framboise myrtille banane mangue pomme', 'lait laitavoine coco', 'creme coco yaourtgrec ricotta', 'beurre huile huileneutre', 'fromage feta mozzarella ricotta', 'riz quinoa boulgour semoule pates', 'riz rizrond rizsushi', 'pates nouilles vermicelles nouillesriz nouillesramen riz', 'pdt patatedouce citrouille', 'poulet pouletcuisse porc tofu crevettes', 'boeuf agneau lentille steak rumsteck', 'agneau boeufmijote poulet chiche', 'lardons champignon tofu', 'saumon poisson crevettes thon', 'chiche haricotsblancs haricotsrouges lentilleverte', 'epinard brocoli haricotsverts courgette', 'courgette aubergine poivron champignon', 'carotte patatedouce citrouille celeri', 'chou brocoli salade', 'tomate pulpe poivron', 'oignon oignonvert poireau', 'persil coriandre aneth menthe basilic', 'citron citronvert vinaigre', 'soja nuocmam kecapmanis', 'cumin paprika curry septepices curcuma', 'thym origan romarin herbesprovence laurier', 'secs amande noix raisinsec', 'pain baguette tortilla buns', 'arachide tahini', 'salade epinard concombre', 'petitspois feves haricotsverts mais'].map(s => s.split(' '));
/** Alternatives à un ingrédient, les plus proches d'abord, sans ceux que la recette a déjà. */
export const alternatives = (r, id) => { const deja = new Set(r.i.map(x => x[0])); return [...new Set(GROUPES.filter(g => g.includes(id)).flat())].filter(i => i !== id && !deja.has(i) && ING[i]); };

const mediane = L => L.sort((a, b) => a - b)[L.length >> 1], arrondi = (n, u) => u === 'p' ? Math.max(.5, Math.round(n * 2) / 2) : n >= 20 ? Math.round(n / 5) * 5 : Math.max(1, Math.round(n));
/** Quantité habituelle d'un ingrédient pour `p` personnes, d'après nos recettes. */
export function habituelle(E, id, p) { const g = ingredient(E, id), L = RECETTES.flatMap(r => r.i.filter(x => x[0] === id).map(x => x[1] / r.p)); return arrondi((L.length ? mediane(L) : g.paquet / (g.u === 'p' ? 4 : 5)) * p, g.u); }
/** Quantité du remplaçant : la même quand ça se mesure pareil et que ça joue le même rôle, sinon l'habituelle. */
export function equivalent(E, r, id, par) { const n = r.i.find(x => x[0] === id)?.[1], a = ingredient(E, id), b = ingredient(E, par), h = habituelle(E, par, r.p); return n && a.u === b.u && a.u !== 'p' && n / h < 2.5 && h / n < 2.5 ? n : h; }

/** change = { retire, par, q } : retire seul enlève ; avec `par`, remplace ; `par` seul ajoute ou change la quantité. Rend la nouvelle liste d'ingrédients, ou null si la recette serait vide. */
export function ingredientsApres(E, r, { retire, par, q }) {
  const L = r.i.map(x => [...x]), n = par && Math.round((q || (retire ? equivalent(E, r, retire, par) : habituelle(E, par, r.p))) * 100) / 100, k = retire ? L.findIndex(x => x[0] === retire) : -1, deja = par ? L.findIndex(x => x[0] === par) : -1;
  if (!par) { if (k < 0) return null; L.splice(k, 1); return L.length ? L : null; }
  if (deja >= 0) { L[deja][1] = retire && retire !== par ? Math.round((L[deja][1] + n) * 100) / 100 : n; if (retire && retire !== par && k >= 0) L.splice(k, 1); } else if (k >= 0) L[k] = [par, n]; else L.push([par, n]); return L.slice(0, 40);
}
/** Opérations pour enregistrer des changements. Une recette fournie devient notre version, et les repas à venir la suivent ; une recette à nous change sur place. V = état d'une maison (tous ses repas), brut = sa fiche enregistrée. */
export function enregistrer(E, r, champs, { auj, neuf, maison }) {
  const { o } = r, reste = o && champs.i ? Object.fromEntries(Object.entries(o).filter(([k]) => champs.i.some(x => x[0] === k && x[1] === r.i.find(y => y[0] === k)?.[1]))) : o;
  if (r.own) return [['recs', r.id, { ...E.recs[r.id], ...champs, ...(o ? { o: reste } : {}) }]];
  return [['recs', neuf, { de: r.id, s: r.s, t: r.t, p: r.p, i: r.i, ...champs }], ...suivre(E, r.id, neuf, auj, maison)];
}
/** Les repas à venir prévus avec `a` passent à `b`, dans une maison ou dans toutes ; les jours passés gardent ce qui a été mangé. */
export const suivre = (E, a, b, auj, maison) => Object.entries(E.plan).filter(([k, e]) => e.r === a && (!maison || k.startsWith(`${maison}~`)) && k.slice(k.indexOf('~') + 1).slice(0, 10) >= auj).map(([k, e]) => ['plan', k, { ...e, r: b }]);
/** Ce que notre version change : { ote, mis, dose } en identifiants. */
export function ecarts(r) { const o = r.de && RECETTES.find(x => x.id === r.de); if (!o) return null; const A = new Map(o.i), B = new Map(r.i), k = r.p / o.p; const d = { ote: [...A.keys()].filter(i => !B.has(i)), mis: [...B.keys()].filter(i => !A.has(i)), dose: [...B.keys()].filter(i => A.has(i) && Math.abs(B.get(i) - A.get(i) * k) > .02 * A.get(i) * k) }; return d.ote.length + d.mis.length + d.dose.length ? d : null; }
