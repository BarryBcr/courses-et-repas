/**
 * Ce qui a vraiment été cuisiné. On dit « cuisiné », « pas cuisiné » ou « validé » (collection `fait`) ; les réserves, elles, ne sont touchées que par le serveur, ici.
 * Chaque retrait est noté lot par lot dans `pris`. Se raviser rend donc exactement ce qui avait été pris, même si la recette, les convives ou le lot ont changé depuis,
 * et un téléphone resté hors ligne la nuit ne peut ni retirer ni rendre deux fois. Fonctions pures, E = vue d'une maison (chez()).
 */
import { plus } from './dates.js';
import { besoins, duRepas, lotsDe, prendre } from './calcul.js';
import { ingredient } from './ingredients.js';
import { avant, parOrdre, souche, tropVieux } from './restes.js';

export const CUISINE = 1, PAS_CUISINE = 2, VALIDE = 3;
/** Jours pendant lesquels on peut encore se raviser sur un repas, et jours où l'on garde la marque (le journal remonte à 45). */
export const REPENTIR = 7, MEMOIRE = 60;

export const marquer = (E, k, etat) => E.plan[k] ? [['fait', k, etat ? { r: E.plan[k].r, e: etat } : null]] : [];
/** Peut-on dire de ce repas qu'il a été cuisiné ou non ? Aujourd'hui, ou un jour passé dont on a noté les retraits. */
export const corrigeable = (E, k, auj) => !!E.plan[k] && (k.slice(0, 10) === auj || (k.slice(0, 10) < auj && !!E.pris[k]));
/** 'cuit', 'non', 'valide' ou null : ce qu'on sait de ce repas. */
export const etatDe = (E, k) => { const e = E.plan[k]; return !e ? null : e.non ? 'non' : e.cuit || E.cuit[k] ? 'cuit' : e.ok ? 'valide' : null; };

/**
 * Met les réserves d'accord avec ce qui a été cuisiné : un repas marqué « cuisiné », ou d'un jour passé sans réponse, est retiré ; un repas « pas cuisiné », effacé ou remplacé est rendu.
 * Sans effet la deuxième fois. `reg.conso` = dernier jour fermé ; un repas d'un jour fermé sans trace dans `pris` (d'avant cette règle, ou trop ancien) n'est plus jamais touché.
 */
export function suivre(E, auj) {
  const hier = plus(auj, -1), ferme = E.reg.conso || hier, pan = Object.fromEntries(Object.entries(E.pan).map(([k, b]) => [k, { ...b }])), pris = { ...E.pris };
  const memes = (r, k) => !!E.plan[k] && souche(E, r) === souche(E, E.plan[k].r);
  /* Un plat déjà cuisiné qu'on déplace emporte sa trace. */
  for (const k in pris) if (pris[k].L && !memes(pris[k].r, k)) { const vers = Object.keys(E.plan).find(x => E.plan[x].cuit && !pris[x]?.L && memes(pris[k].r, x)); if (vers) { pris[vers] = pris[k]; delete pris[k]; } }
  /* Un aliment recompté après ce repas : le compte dit déjà la vérité, on n'y ajoute ni n'en retire rien. */
  const compte = (i, jour) => E.verif[i]?.d > jour;
  const veut = k => { const e = E.plan[k]; return !!e && !e.reste && !e.non && !(E.cuit[k] && memes(E.cuit[k], k)) && !!(e.cuit || k.slice(0, 10) < auj); };
  /* Un repas d'un jour déjà fermé n'est regardé que s'il a une trace. */
  const K = [...new Set([...Object.keys(pris), ...Object.keys(E.plan).filter(k => k.slice(0, 10) <= hier ? k.slice(0, 10) > ferme : E.plan[k].cuit)])].sort(parOrdre), refaire = new Set(K.filter(veut));
  for (const k of K) if (pris[k]?.L && !(refaire.has(k) && memes(pris[k].r, k))) { for (const l of pris[k].L) if (!compte(l[1], k.slice(0, 10))) rendre(pan, l); pris[k] = { r: pris[k].r, L: null }; }
  for (const k of K) if (refaire.has(k) && !pris[k]?.L) pris[k] = { r: E.plan[k].r, L: retirer(E, pan, k, i => compte(i, k.slice(0, 10))) }; else if (!pris[k] && k.slice(0, 10) <= hier) pris[k] = { r: E.plan[k].r, L: null };
  const vieux = (k, n) => k.slice(0, 10) < plus(auj, -n), ops = [];
  for (const k in pris) if (vieux(k, REPENTIR)) delete pris[k];
  for (const [c, X, Y] of [['pan', E.pan, pan], ['pris', E.pris, pris]]) for (const k of new Set([...Object.keys(X), ...Object.keys(Y)])) if (JSON.stringify(X[k]) !== JSON.stringify(Y[k])) ops.push([c, k, Y[k] ?? null]);
  for (const k in E.cuit) if (k.slice(0, 10) <= hier) ops.push(['cuit', k, null]);
  for (const k in E.fait) if (vieux(k, MEMOIRE)) ops.push(['fait', k, null]);
  return E.reg.conso === hier || E.reg.conso > hier ? ops : [...ops, ['reg', 'conso', hier]];
}
const net = x => Math.round(x * 1e4) / 1e4;
/** Retire ce repas et rend la trace : [[lot, ingrédient, quantité, date limite, de, congelé]]. Une miette au fond du paquet part avec, et se rend avec. */
function retirer(E, pan, k, saute) {
  const lots = lotsDe({ pan }), L = []; for (const [id, n] of duRepas(E, k)) if (!saute(id)) prendre(lots, id, n, k.slice(0, 10));
  for (const b of lots) { const o = pan[b.id], q = Math.round(b.q * 100) / 100, reste = q > .5 || (ingredient(E, b.i)?.u === 'p' && q > .05) ? q : 0; if (b.q === o.q) continue; L.push([b.id, b.i, net(o.q - reste), o.exp, o.de || 0, o.gel || 0]); if (reste) pan[b.id] = { ...o, q: reste }; else delete pan[b.id]; }
  return L;
}
/** Rend au lot d'origine ; s'il était vide, il revient avec ses dates. */
function rendre(pan, [lot, i, q, exp, de, gel]) { const id = pan[lot] && pan[lot].i !== i ? `${lot}r` : lot, o = pan[id]; pan[id] = o ? { ...o, q: net(o.q + q) } : { i, q, exp, ...(de ? { de } : {}), ...(gel ? { gel } : {}) }; }

/**
 * Reporter un repas au créneau `vers` (à la place de ce qui y était). Aujourd'hui ou un jour passé : il reste écrit « pas cuisiné » à sa date ; à venir : il change simplement de place.
 * Ses restes prévus après la nouvelle date viennent du nouveau plat ; ceux d'avant se cuisinent, ou suivent le premier d'entre eux.
 */
export function reporter(E, k, vers, auj, garde) {
  const e = E.plan[k]; if (!e || e.reste || k === vers || !avant(k, vers) || vers.slice(0, 10) < auj) return [];
  const passe = k.slice(0, 10) <= auj, L = Object.keys(E.plan).filter(x => x !== vers && E.plan[x].reste && E.plan[x].de === k && avant(vers, x)), fixe = e.auto || e.p == null ? {} : { p: e.p };
  return [...(passe ? marquer(E, k, PAS_CUISINE) : [['plan', k, null], ...(E.fait[k] ? [['fait', k, null]] : [])]), ['plan', vers, { r: e.r, ...fixe }], ...(E.fait[vers] ? [['fait', vers, null]] : []),
    ...L.map(x => ['plan', x, { r: e.r, de: vers, ...(E.plan[x].auto ? {} : { p: E.plan[x].p }), ...(tropVieux(x, vers, garde) ? { gel: 1 } : {}) }])];
}
/** Frais déjà à la maison pour ce plat, qui ne servira à aucun autre repas avant de périmer : { i, q, exp }. À appeler sur l'état d'après l'annulation. */
export function orphelins(E, r, auj) {
  const lots = lotsDe(E), vus = new Set(r.i.map(x => x[0])); for (let j = auj; j <= plus(auj, 13); j = plus(j, 1)) for (const [id, n] of besoins(E, j)) prendre(lots, id, n, j);
  return lots.filter(b => vus.has(b.i) && !b.gel && b.exp >= auj && b.exp <= plus(auj, 5) && b.q > (ingredient(E, b.i)?.paquet || 0) * .1).map(b => ({ i: b.i, q: b.q, exp: b.exp }));
}
