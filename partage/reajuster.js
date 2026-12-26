/**
 * Réajuster le reste de la semaine : on repart de ce qu'il y a vraiment à la maison, on finit d'abord ce qui périme et on rachète le moins possible.
 * Rien n'est écrit ici : on rend des changements à accepter un par un. Ne bougent jamais : le passé, ce qui est cuisiné ou validé, les restes d'un tel plat, le goûter et la cuisine à l'avance.
 * Un changement n'est proposé que s'il améliore vraiment la semaine ; sinon le repas prévu reste. Fonctions pures.
 */
import { MOMENTS, besoins, calculer, lotsDe, prendre, recette } from './calcul.js';
import { plus } from './dates.js';
import { ingredient } from './ingredients.js';
import { chez } from './maisons.js';
import { faisable } from './materiel.js';
import { table } from './regimes.js';
import { avant, parOrdre, restesDe } from './restes.js';
import { limite } from './rythme.js';
import { completer } from './semaine.js';

/** Ce qu'un repas changé doit au moins rapporter, en articles à acheter. */
const PRIX_CHANGEMENT = .75;

/** Repas qu'on a le droit de changer cette semaine-là, à partir du créneau `des` (compris). Une recette effacée se montre comme une case libre : on n'y touche pas. V = vue de la maison. */
export function changeables(V, lundi, des) {
  const fin = plus(lundi, 6), libre = new Set(Object.keys(V.plan).filter(k => { const e = V.plan[k]; return MOMENTS.includes(k.slice(11)) && k.slice(0, 10) >= lundi && k.slice(0, 10) <= fin && !avant(k, des) && !e.ok && !e.cuit && !e.non && !V.pris[k]?.L && !V.cuit[k] && !!recette(V, e.r); }));
  /* Un plat et ses restes bougent ensemble : si l'un est fixé, les autres aussi. */
  for (let change = true; change;) { change = false; for (const k of libre) { const e = V.plan[k]; if ((e.reste && !libre.has(e.de)) || restesDe(V.plan, k).some(x => !libre.has(x))) { libre.delete(k); change = true; } } }
  return [...libre].sort(parOrdre);
}
/** Ce que coûte cette fin de semaine : articles à acheter pour les repas, frais qui périme sans avoir servi, repas plus longs que le temps qu'on a. */
export function bilan(V, lundi, auj) {
  const du = lundi > auj ? lundi : auj, au = plus(lundi, 6), c = calculer({ ...V, extra: {}, mini: {}, foyer: {}, fixe: {} }, { cle: lundi, du, au }, auj), acheter = [...new Set([...Object.keys(c.buy), ...Object.keys(c.late)])];
  const lots = lotsDe(V); for (let j = auj; j <= au; j = plus(j, 1)) for (const [id, n] of besoins(V, j)) prendre(lots, id, n, j);
  const reste = {}; for (const b of lots) if (ingredient(V, b.i) && !b.gel && b.exp >= auj && b.exp <= plus(au, 1)) reste[b.i] = (reste[b.i] || 0) + b.q;
  /* Compté en parts de paquet : finir la moitié du poulet est déjà un progrès. */
  const part = i => reste[i] / ingredient(V, i).paquet, perdus = Object.keys(reste).filter(i => part(i) > .15).map(i => ({ i, q: Math.round(reste[i] * 100) / 100 }));
  const longs = Object.keys(V.plan).filter(k => { const e = V.plan[k], r = !e.reste && recette(V, e.r); return r && k.slice(0, 10) >= du && k.slice(0, 10) <= au && r.t > limite(V, k); }).length;
  /* Remettre un repas d'origine peut ramener un plat proposé ailleurs : deux fois le même dans la semaine n'est jamais un progrès. */
  const plats = Object.keys(V.plan).filter(k => k.slice(0, 10) >= lundi && k.slice(0, 10) <= au && !V.plan[k].reste && !V.plan[k].non).map(k => V.plan[k].r), doubles = plats.length - new Set(plats).size;
  return { acheter, perdus, note: acheter.length + perdus.reduce((a, x) => a + Math.min(1, part(x.i)), 0) * 1.5 + longs * .5 + doubles * 2 };
}
/**
 * E = état complet, des = premier créneau encore modifiable, gens(jour) = convives. Rend { groupes, impossibles (le plat prévu ne peut plus se faire ici), etat(choisis), ops(choisis) } :
 * un groupe = des repas qui changent ensemble (un plat et ses restes) : [{ k, avant, apres }]. `choisis` = numéros des groupes gardés.
 */
export function reajuster(E, { maison, lundi, auj, des, gens, alea = () => 0 }) {
  const T = `${maison}~`, V = chez(E, maison), K = changeables(V, lundi, des), brut = k => E.plan[T + k], propre = e => ({ r: e.r, ...(e.p ? { p: e.p } : {}), ...(e.de ? { de: e.de } : {}), ...(e.gel ? { gel: 1 } : {}) });
  const vide = { ...E, plan: { ...E.plan } }; for (const k of K) delete vide.plan[T + k];
  const neuf = Object.fromEntries(completer(vide, { maison, lundi, auj, gens, alea, seulement: new Set(K), actuel: k => V.plan[k]?.r, reserves: true }).ops.map(([, k, e]) => [k, e]));
  const L = K.map(k => ({ k, avant: propre({ ...brut(k), r: V.plan[k].r }), apres: neuf[k] ? { ...neuf[k], ...(brut(k).p ? { p: brut(k).p } : {}) } : { r: V.plan[k].r, ...(brut(k).p ? { p: brut(k).p } : {}) } })).filter(x => JSON.stringify(x.avant) !== JSON.stringify(x.apres));
  /* Repas liés par un reste, avant ou après : un seul groupe. */
  const chef = new Map(L.map(x => [x.k, x.k])), tete = k => chef.get(k) === k ? k : tete(chef.get(k)); for (const x of L) for (const de of [x.avant.de, x.apres.de]) if (de && chef.has(de)) chef.set(tete(x.k), tete(de));
  let groupes = [...new Set(L.map(x => tete(x.k)))].map(t => L.filter(x => tete(x.k) === t));
  const avec = G => { const X = { ...E, plan: { ...E.plan } }; for (const x of G.flat()) X.plan[T + x.k] = x.apres; return chez(X, maison); }, note = G => bilan(avec(G), lundi, auj).note;
  /* Un plat devenu impossible (restriction, four en moins) doit changer même si ça n'économise rien. */
  const force = G => G.some(x => { const r = recette(E, x.avant.r); return !r || !faisable(V, r) || table(E, gens(x.k.slice(0, 10)), r, x.k.slice(0, 10)).v === 'non'; });
  /* Changer un repas a un prix : on ne bouscule pas la semaine pour presque rien. On part de « tout garder » et de « tout changer », on bascule un groupe à la fois tant que ça s'améliore, et on garde le mieux des deux. */
  const obliges = groupes.filter(force), cout = L => note(L) + L.flat().length * PRIX_CHANGEMENT;
  const chercher = L => { for (let n = cout(L); ;) { let mieux; for (const G of groupes) if (!obliges.includes(G)) { const X = L.includes(G) ? L.filter(x => x !== G) : [...L, G], c = cout(X); if (c < n) { n = c; mieux = X; } } if (!mieux) return { L, n }; L = mieux; } };
  const [x, y] = [chercher(obliges), chercher(groupes)], retenus = x.n <= y.n ? x.L : y.L; groupes = groupes.filter(G => retenus.includes(G));
  const garde = choisis => groupes.filter((_, i) => choisis.includes(i));
  return { groupes, impossibles: groupes.map(force), changeables: K.length, etat: choisis => bilan(avec(garde(choisis)), lundi, auj), ops: choisis => garde(choisis).flat().map(x => ['plan', x.k, x.apres]) };
}
