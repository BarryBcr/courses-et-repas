/**
 * Cuisiner une fois, manger deux fois. Un repas `{ r, de: 'date|moment' }` est le reste du plat cuisiné à cet autre repas :
 * il n'achète rien, et le plat d'origine est cuisiné pour tout le monde. `gel` = ce reste passe par le congélateur.
 * Un reste n'a jamais de reste : le lien pointe toujours vers le plat vraiment cuisiné. Fonctions pures.
 */
import { ecart, plus } from './dates.js';

/** Tous les moments, dans l'ordre de la journée : matin, midi, goûter, cuisine à l'avance, soir. MOMENTS (calcul.js) = les trois qui se remplissent tout seuls. */
export const TOUS = ['m', 'l', 'g', 'c', 'd'], EN_PLUS = ['g', 'c'];
const rang = k => k.slice(0, 10) + TOUS.indexOf(k.slice(11));
export const avant = (a, b) => rang(a) < rang(b);
export const parOrdre = (a, b) => avant(a, b) ? -1 : avant(b, a) ? 1 : 0;
/** Le plat dont ce repas est le reste, ou null si le lien ne tient pas (plat effacé, ou prévu après) : le repas se cuisine alors normalement. */
export function source(plan, k) { const e = plan[k], o = e?.de && Object.hasOwn(plan, e.de) ? plan[e.de] : null; return o && !(o.de && source(plan, e.de)) && avant(e.de, k) ? e.de : null; }
export const restesDe = (plan, k) => Object.keys(plan).filter(x => plan[x].de === k && source(plan, x) === k).sort(parOrdre);
/** Ce plat convient-il à ce moment ? Goûter : petit-déjeuner ou dessert. Cuisine à l'avance : un vrai repas. */
export const convient = (r, s) => s === 'g' ? !r.s || r.s.includes('m') : s === 'c' ? r.s.includes('l') || r.s.includes('d') : r.s.includes(s);
/** Trop vieux pour le frais : à congeler. `garde` = jours où un reste se garde. */
export const tropVieux = (k, de, garde) => ecart(de.slice(0, 10), k.slice(0, 10)) > garde;

/**
 * Plan d'une maison prêt au calcul : `n` = portions à cuisiner à ce repas (0 pour un reste), `r` d'un reste = celui de son plat d'origine.
 * Personne ne mange pendant « cuisine à l'avance » : sans restes, rien n'est à cuisiner.
 */
export function resoudre(plan) {
  const P = { ...plan }, L = Object.keys(P).filter(k => P[k].de); for (const k of L) { const de = source(plan, k); if (de) P[k] = { ...P[k], r: plan[de].r, reste: 1, n: 0 }; else { const { de: x, gel, ...e } = P[k]; P[k] = e; } }
  for (const k of L) if (P[k].reste) { const o = P[P[k].de]; P[P[k].de] = { ...o, n: (o.n ?? o.p) + P[k].p }; } return P;
}

/** Échange deux repas (ou déplace vers une case libre). Un nombre de convives fixé suit son plat ; les restes suivent le plat dont ils viennent. */
export function echanger(E, a, b) {
  const P = E.plan, net = e => e ? { r: e.r, ...(e.auto || e.p == null ? {} : { p: e.p }), ...(e.de ? { de: e.de } : {}), ...(e.gel ? { gel: 1 } : {}) } : null; if (a === b || !P[a] || P[b]?.de === a || P[a].de === b) return [];
  const vers = k => k === a ? b : k === b ? a : k, ops = new Map([[b, net(P[a])], [a, net(P[b])]]);
  for (const k in P) if (P[k].de === a || P[k].de === b) { const c = vers(k), e = ops.get(c) || net(P[k]); ops.set(c, { ...e, de: vers(e.de) }); }
  /* Un plat déjà cuisiné le reste quand on le déplace : ses ingrédients ont déjà quitté les réserves. */
  const cuit = E.cuit || {}, marques = cuit[a] === cuit[b] ? [] : [['cuit', b, cuit[a] ?? null], ['cuit', a, cuit[b] ?? null]];
  return [...[...ops].map(([k, v]) => ['plan', k, v]), ...marques];
}
/** Garder de ce plat pour le repas `k`, ou l'annuler si c'était déjà prévu. */
export function garder(E, de, k, garde) {
  const e = E.plan[k]; if (e?.de === de) return [['plan', k, null]]; if (!E.plan[de] || E.plan[de].de || !avant(de, k)) return [];
  return [['plan', k, { r: E.plan[de].r, de, ...(e && !e.auto && e.p ? { p: e.p } : {}), ...(tropVieux(k, de, garde) ? { gel: 1 } : {}) }]];
}
/**
 * Remet d'accord un plan qu'on vient de modifier. Le plat d'origine a changé : ses restes suivent. Il a disparu : le premier reste se cuisine, et les suivants viennent de lui.
 * `plan` peut porter des clés de maison (« maison~date|moment ») ; `de` n'en porte jamais. Rend les opérations à ajouter, aucune si tout va bien.
 */
export function accorder(plan) {
  const ops = [], T = k => k.indexOf('~') + 1, groupes = {}; for (const k in plan) if (plan[k].de) (groupes[k.slice(0, T(k)) + plan[k].de] ??= []).push(k);
  for (const [o, L] of Object.entries(groupes)) {
    const tete = o.slice(0, T(o)), nu = k => k.slice(tete.length), src = plan[o]; L.sort((a, b) => parOrdre(nu(a), nu(b)));
    if (src && !src.de) { for (const k of L) if (!avant(nu(o), nu(k))) ops.push(['plan', k, seul(plan[k])]); else if (plan[k].r !== src.r) ops.push(['plan', k, { ...plan[k], r: src.r }]); continue; }
    const [un, ...autres] = L; ops.push(['plan', un, seul(plan[un])]); for (const k of autres) ops.push(['plan', k, { ...plan[k], r: plan[un].r, de: nu(un) }]);
  }
  return ops;
}
const seul = ({ de, gel, ...e }) => e;
/** Repas à venir pour lesquels on peut garder de ce plat : les 6 jours suivants. */
export const cibles = (de, jours = 6) => { const L = []; for (let i = 0; i <= jours; i++) for (const s of TOUS) { const k = `${plus(de.slice(0, 10), i)}|${s}`; if (s !== 'c' && avant(de, k)) L.push(k); } return L; };
