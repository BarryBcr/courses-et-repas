/**
 * Réserves vues par aliment : une ligne « Œufs, 21 », jamais dix. Les lots (une quantité, une date) restent dessous :
 * ce sont eux qui disent ce qui périme d'abord et ce qui est au congélateur. Fonctions pures.
 */
import { apresRepas, prendreDans, stockable } from './calcul.js';
import { ecart, plus } from './dates.js';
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
/** « Il m'en reste q. » Moins qu'avant : on retire d'abord ce qui périme en premier. Plus : le surplus rejoint le lot frais le plus récent, ou celui du congélateur s'il n'y a que lui. Zéro vide tout. */
export function fixer(E, i, q, auj, nouvelId) {
  const lots = lotsDe(E, i), avant = lots.reduce((a, [, p]) => a + p.q, 0); if (!(q > 0)) return lots.map(([k]) => ['pan', k, null]);
  if (q > avant) { const bons = lots.filter(([, p]) => p.exp >= auj), d = bons.filter(([, p]) => !p.gel).at(-1) || bons.at(-1); return [d ? ['pan', d[0], { ...d[1], q: arrondi(d[1].q + q - avant) }] : ['pan', nouvelId(), { i, q: arrondi(q - avant), exp: plus(auj, ingredient(E, i).garde) }]]; }
  let trop = avant - q; const ops = [];
  for (const [k, p] of lots) { if (trop <= 1e-6) break; const u = Math.min(trop, p.q); trop -= u; ops.push(['pan', k, p.q - u > .004 ? { ...p, q: arrondi(p.q - u) } : null]); }
  return ops;
}
const arrondi = x => Math.round(x * 100) / 100;
/** Ce que les repas prévus jusqu'à `au` prendront dans les réserves : { pris, besoin }. */
export function prevu(E, i, auj, au) { return prendreDans(E, i, auj, au); }

/* ---------- l'écran Réserves ---------- */
/** Un geste sur moins ou plus : une pièce, ou une quantité qui a du sens pour ce paquet (10 g d'épices, 100 g de riz). */
export const saut = g => g.u === 'p' ? 1 : g.paquet >= 500 ? 100 : g.paquet >= 100 ? 50 : 10;
/* Ces légumes et fruits se gardent hors du frigo. */
const SEC = new Set(['oignon', 'ail', 'pdt', 'patatedouce', 'banane', 'citrouille', 'avocat', 'mangue']);
export const ENDROITS = ['frigo', 'congel', 'placard'];
/** Où chercher cet aliment. Rien n'est demandé : le rayon et la congélation suffisent. x = ligne de parAliment. */
export function endroit(E, x) { const g = ingredient(E, x.i); return g.rayon === 'frozen' || (x.q > 0 && x.gel === x.q) ? 'congel' : ['veg', 'meat', 'fresh'].includes(g.rayon) && !SEC.has(x.i) ? 'frigo' : 'placard'; }

const VITE = 3;
/**
 * Tout l'écran, chaque aliment une seule fois : { vite, bientot, frigo, congel, placard }.
 * vite = périmé ou à manger sous 3 jours (`presse` = la quantité concernée, `perime` = tout ce qu'il en reste de frais est périmé) ;
 * bientot = sous le minimum une fois les repas faits, ou moins d'un quart de paquet. Un aliment à toujours avoir y figure même épuisé.
 */
export function ranges(E, auj, au) {
  const R = { vite: [], bientot: [], frigo: [], congel: [], placard: [] }, reste = apresRepas(E, auj, au), L = parAliment(E), la = new Set(L.map(x => x.i));
  for (const i in E.mini) if (!la.has(i) && stockable(ingredient(E, i))) L.push({ i, q: 0, gel: 0, exp: null, lots: [] });
  for (const x of L) {
    const g = ingredient(E, x.i), frais = x.lots.filter(([, p]) => !p.gel), court = frais.filter(([, p]) => p.exp <= plus(auj, VITE)), mini = stockable(g) ? E.mini[x.i] || 0 : 0;
    if (court.length) R.vite.push({ ...x, presse: rond(E, x.i, court.reduce((a, [, p]) => a + p.q, 0)), perime: frais.every(([, p]) => p.exp < auj) });
    else if (mini ? (reste[x.i] || 0) < mini - .01 : x.q <= g.paquet / 4) R.bientot.push(x);
    else R[endroit(E, x)].push(x);
  }
  return R;
}

/* ---------- la vérification de la semaine ---------- */
export const RYTHME = 7, QUESTIONS = 8;
const VIEUX = 30, VIEUX_GEL = 60;
/** Au-delà, on s'est sans doute trompé en saisissant (258 gousses d'ail) : plus de 6 paquets, sauf si les repas prévus en demandent autant. */
export const plafond = (E, i, besoin = 0) => { const g = ingredient(E, i); return Math.max(6 * g.paquet, g.u === 'p' ? 12 : 0, 2 * besoin); };
/** Dernier jour où l'on est sûr de l'avoir vu : confirmé par nous, sinon le jour d'achat, déduit de la date limite. Une date rallongée à la main donnerait un achat dans le futur : on s'arrête à aujourd'hui. */
function vuLe(E, x, auj) {
  const g = ingredient(E, x.i), dates = x.lots.map(([, p]) => plus(p.exp, -(p.gel && g.gel ? g.gel : g.garde))).map(d => d > auj ? auj : d); return [E.verif[x.i]?.d || '', ...dates].sort().at(-1);
}
/** Jeter un aliment : ses lots périmés, ou tout s'il n'y en a pas. `prix` = prix d'une unité ou null ; sans prix connu, on note la perte sans inventer de montant. */
export function jeter(E, i, auj, prix, nouvelId) {
  const L = Object.entries(E.pan).filter(([, p]) => p.i === i && p.q > 0), P = L.filter(([, p]) => p.exp < auj), T = P.length ? P : L, q = T.reduce((a, [, p]) => a + p.q, 0);
  return q >= .01 ? [...T.map(([k]) => ['pan', k, null]), ['jete', nouvelId(), { d: auj, i, q, ...(prix === null ? {} : { v: Math.round(prix * q * 100) / 100 }) }]] : [];
}
/** Ce qu'on a jeté dans le mois : total en euros, nombre d'aliments, et combien n'ont pas de prix. */
export function gaspille(E, mois) { const L = Object.values(E.jete).filter(x => x.d.startsWith(mois)); return { total: L.reduce((a, x) => a + (x.v || 0), 0), n: L.length, sans: L.filter(x => x.v === undefined).length, L: L.sort((a, b) => a.d < b.d ? 1 : -1) }; }

/** Réserves dont on doute, les plus douteuses d'abord : [{ i, q, raison: 'trop' | 'perime' | 'vieux', depuis }]. Une réponse « oui » fait taire la question. */
export function douteux(E, auj, au) {
  const R = []; for (const x of parAliment(E)) {
    const v = E.verif[x.i], passes = x.lots.filter(([, p]) => p.exp < auj), depuis = vuLe(E, x, auj), age = ecart(depuis, auj);
    if (x.q > plafond(E, x.i) && x.q > plafond(E, x.i, prendreDans(E, x.i, auj, au).besoin) && !(v?.q >= x.q)) R.push({ i: x.i, q: x.q, raison: 'trop', depuis, rang: 0 });
    else if (passes.some(([, p]) => !(v?.d > p.exp))) R.push({ i: x.i, q: x.q, raison: 'perime', depuis, rang: 1 });
    else if (age >= (x.gel === x.q ? VIEUX_GEL : VIEUX)) R.push({ i: x.i, q: x.q, raison: 'vieux', depuis, rang: 2 });
  }
  return R.sort((a, b) => a.rang - b.rang || (a.depuis < b.depuis ? -1 : a.depuis > b.depuis ? 1 : a.i < b.i ? -1 : 1)).map(({ rang, ...x }) => x);
}
/** Une fois par semaine au plus, et seulement s'il y a de quoi demander. */
export const aVerifier = (E, auj, L) => L.length > 0 && !(E.verif.semaine && ecart(E.verif.semaine.d, auj) < RYTHME);
/** « Il m'en reste q », dit par quelqu'un : la quantité change et la réserve est confirmée. Zéro oublie l'aliment. */
export const confirmer = (E, i, q, auj, nouvelId) => [...fixer(E, i, q, auj, nouvelId), ['verif', i, q > 0 ? { d: auj, q } : null]];
/** Moins ou plus d'un geste, jamais sous zéro. On a vu l'aliment, mais toucher « moins » sur 258 gousses n'en confirme pas 257 : la quantité confirmée ne bouge pas. */
export function doser(E, i, n, auj, nouvelId) { const q = arrondi(Math.max(0, lotsDe(E, i).reduce((a, [, p]) => a + p.q, 0) + n)), v = E.verif[i]; return [...fixer(E, i, q, auj, nouvelId), ['verif', i, q > 0 ? { ...v, d: auj } : null]]; }
