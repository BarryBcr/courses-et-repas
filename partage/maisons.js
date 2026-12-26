/**
 * Maisons et présences. Chaque maison a ses repas, sa liste, ses réserves et ses magasins ; recettes, budget et goûts sont communs.
 * Dans l'état partagé, une clé propre à une maison s'écrit « maison~clé ». chez() rend l'état d'UNE maison sans préfixe :
 * calcul.js n'a donc jamais à connaître les maisons. ranger() refait le chemin inverse avant d'écrire.
 */
import { plus } from './dates.js';
import { resoudre, souche } from './restes.js';

export const PROPRES = ['plan', 'pan', 'extra', 'mag', 'adj', 'skip', 'cart', 'geler', 'foyer', 'achat', 'rythme', 'equip', 'mini', 'cuit', 'verif', 'fixe', 'jete', 'fait', 'pris'];
const propre = new Set(PROPRES), MARQUES = { 1: 'cuit', 2: 'non', 3: 'ok' };
export const JOURS_MAX = 92;

/** Où est cette personne ce jour-là : présence notée pour le jour, sinon sa maison habituelle. null = dans aucune de nos maisons. */
export function ou(E, g, jour) {
  const m = E.presence[`${g}|${jour}`] ?? E.gens[g]?.m;
  return m && m !== '-' && Object.hasOwn(E.maisons, m) ? m : null;
}
export const presents = (E, m, jour) => Object.keys(E.gens).filter(g => ou(E, g, jour) === m);

/** État d'une maison. Un repas sans nombre imposé prend le nombre de présents du jour (auto = 1), zéro si personne n'est là. */
export function chez(E, m) {
  const V = { ...E }, tete = `${m}~`, n = {};
  for (const c of PROPRES) { V[c] = {}; for (const k in E[c]) if (k.startsWith(tete)) V[c][k.slice(tete.length)] = E[c][k]; }
  for (const k in V.plan) if (V.plan[k].p == null) { const j = k.slice(0, 10); V.plan[k] = { ...V.plan[k], p: k.endsWith('|c') ? 0 : n[j] ??= presents(E, m, j).length, auto: 1 }; }
  /* Ce qu'on a dit de ce repas : cuisiné, pas cuisiné, validé. Un autre plat mis à la place depuis repart sans marque. */
  for (const k in V.fait) if (V.plan[k] && souche(E, V.fait[k].r) === souche(E, V.plan[k].r)) V.plan[k] = { ...V.plan[k], [MARQUES[V.fait[k].e]]: 1 };
  V.plan = resoudre(V.plan);
  V.reg = { ...(E.reg.bud ? { bud: E.reg.bud } : {}), ...(E.reg[`conso~${m}`] ? { conso: E.reg[`conso~${m}`] } : {}) };
  return V;
}
/** Remet le préfixe de la maison sur les opérations produites à partir de sa vue. */
export const ranger = (m, ops) => ops.map(([c, k, v]) => propre.has(c) ? [c, `${m}~${k}`, v] : c === 'reg' && k === 'conso' ? [c, `conso~${m}`, v] : c === 'hist' && v && !v.m ? [c, k, { ...v, m }] : [c, k, v]);

/** Note où sont des personnes sur des dates (bornes comprises). La maison habituelle ne s'écrit pas : elle est déjà la règle. */
export function sejour(E, lieux, de, a) {
  const ops = [];
  for (let j = de, i = 0; j <= a && i < JOURS_MAX; j = plus(j, 1), i++) for (const [g, m] of Object.entries(lieux)) if (E.gens[g]) ops.push(['presence', `${g}|${j}`, m === (E.gens[g].m || '-') ? null : m]);
  return ops;
}
/** Situations toujours proposées : ensemble dans chaque maison, puis chacun chez soi. Seules les personnes qui ont une maison habituelle comptent, pas les invités. */
export function situationsDeBase(E) {
  const nous = Object.keys(E.gens).filter(g => E.gens[g].m), L = Object.keys(E.maisons).map(m => ({ id: `ens-${m}`, type: 'ensemble', m, g: Object.fromEntries(nous.map(g => [g, m])) }));
  return nous.length > 1 ? [...L, { id: 'chacun', type: 'chacun', g: Object.fromEntries(nous.map(g => [g, E.gens[g].m])) }] : L;
}
/** Tout ce qui disparaît avec une maison. Ses habitants passent dans une autre. */
export function supprimerMaison(E, m) {
  const autre = Object.keys(E.maisons).find(x => x !== m); if (!autre) return [];
  const ops = [['maisons', m, null], ['reg', `conso~${m}`, null]];
  for (const c of PROPRES) for (const k in E[c]) if (k.startsWith(`${m}~`)) ops.push([c, k, null]);
  for (const [g, x] of Object.entries(E.gens)) if (x.m === m) ops.push(['gens', g, { ...x, m: autre }]);
  for (const [k, x] of Object.entries(E.presence)) if (x === m) ops.push(['presence', k, null]);
  for (const [k, s] of Object.entries(E.situations)) if (Object.values(s.g).includes(m)) ops.push(['situations', k, null]);
  return ops;
}
/** Passage de la première version (une seule maison, clés sans préfixe) à celle-ci. Sans effet la deuxième fois. */
export function migrer(E, m = 'maison1') {
  const ops = Object.keys(E.maisons).length ? [] : [['maisons', m, { n: 'Maison' }]], cible = Object.keys(E.maisons)[0] || m;
  for (const c of PROPRES) for (const [k, v] of Object.entries(E[c])) if (!k.includes('~')) ops.push([c, k, null], [c, `${cible}~${k}`, v]);
  if (E.reg.conso) ops.push(['reg', 'conso', null], ['reg', `conso~${cible}`, E.reg.conso]);
  return ops;
}
