/**
 * Réserves vues par aliment : une ligne « Œufs, 21 », jamais dix. Les lots (une quantité, une date) restent dessous :
 * ce sont eux qui disent ce qui périme d'abord et ce qui est au congélateur. Fonctions pures.
 */
import { prendreDans } from './calcul.js';
import { plus } from './dates.js';
import { ingredient } from './ingredients.js';

const rond = (E, i, q) => ingredient(E, i).u === 'p' ? Math.round(q * 10) / 10 : Math.round(q);
const lotsDe = (E, i) => Object.entries(E.pan).filter(([, p]) => p.i === i).sort(([a, x], [b, y]) => x.exp < y.exp ? -1 : x.exp > y.exp ? 1 : a < b ? -1 : 1);
/** [{ i, q total, gel part au congélateur, exp première date (hors congélateur s'il y a du frais), lots }], ce qui périme d'abord en tête. */
export function parAliment(E) {
  const T = {}; for (const [, p] of Object.entries(E.pan)) if (ingredient(E, p.i)) T[p.i] ??= 1;
  return Object.keys(T).map(i => {
    const lots = lotsDe(E, i), frais = lots.filter(([, p]) => !p.gel), somme = L => rond(E, i, L.reduce((a, [, p]) => a + p.q, 0));
    return { i, q: somme(lots), gel: somme(lots.filter(([, p]) => p.gel)), exp: (frais[0] || lots[0])[1].exp, lots };
  }).sort((a, b) => a.exp < b.exp ? -1 : a.exp > b.exp ? 1 : a.i < b.i ? -1 : 1);
}
/** Dates regroupées : deux achats qui se gardent jusqu'au même jour ne font qu'une ligne. [{ exp, gel, q, ids }] */
export function parDate(E, i) {
  const L = []; for (const [id, p] of lotsDe(E, i)) { const d = L.find(x => x.exp === p.exp && !!x.gel === !!p.gel); if (d) { d.q += p.q; d.ids.push(id); } else L.push({ exp: p.exp, gel: p.gel, q: p.q, ids: [id] }); }
  return L.map(x => ({ ...x, q: rond(E, i, x.q) }));
}
/** « Il m'en reste q. » Moins qu'avant : on retire d'abord ce qui périme en premier. Plus : le surplus rejoint le lot frais le plus récent. Zéro vide tout. */
export function fixer(E, i, q, auj, nouvelId) {
  const lots = lotsDe(E, i), avant = lots.reduce((a, [, p]) => a + p.q, 0); if (!(q > 0)) return lots.map(([k]) => ['pan', k, null]);
  if (q > avant) { const d = lots.filter(([, p]) => !p.gel && p.exp >= auj).at(-1); return [d ? ['pan', d[0], { ...d[1], q: arrondi(d[1].q + q - avant) }] : ['pan', nouvelId(), { i, q: arrondi(q - avant), exp: plus(auj, ingredient(E, i).garde) }]]; }
  let trop = avant - q; const ops = [];
  for (const [k, p] of lots) { if (trop <= 1e-6) break; const u = Math.min(trop, p.q); trop -= u; ops.push(['pan', k, p.q - u > .004 ? { ...p, q: arrondi(p.q - u) } : null]); }
  return ops;
}
const arrondi = x => Math.round(x * 100) / 100;
/** Ce que les repas prévus jusqu'à `au` prendront dans les réserves : { pris, besoin }. */
export function prevu(E, i, auj, au) { return prendreDans(E, i, auj, au); }
