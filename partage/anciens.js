/**
 * Passage des articles qui regroupaient deux produits (« Cumin et paprika ») à un article par produit. Rien n'est deviné : pour un lot en réserve,
 * c'est nous qui disons ce que le pot contient. Une recette, elle, voulait bien les deux : on les met tous les deux. Fonctions pures.
 */
import { ANCIENS } from './ingredients.js';

/** Anciens articles encore en réserve : [{ i, q, choix: [articles possibles] }]. */
export function aPreciser(E) {
  const q = {}; for (const b of Object.values(E.pan)) if (Object.hasOwn(ANCIENS, b.i) && b.q > 0) q[b.i] = (q[b.i] || 0) + b.q;
  return Object.entries(q).map(([i, n]) => ({ i, q: Math.round(n * 100) / 100, choix: ANCIENS[i] }));
}
/** On a dit ce que c'est : un seul produit garde toute la quantité, deux se la partagent, aucun vide la réserve. Dates et congélation suivent. */
export function preciser(E, i, quoi, nouvelId) {
  if (!Object.hasOwn(ANCIENS, i) || quoi.some(x => !ANCIENS[i].includes(x))) return [];
  return Object.entries(E.pan).filter(([, b]) => b.i === i).flatMap(([id, b]) => [['pan', id, quoi.length ? { ...b, i: quoi[0], q: b.q / quoi.length } : null], ...quoi.slice(1).map(x => ['pan', nouvelId(), { ...b, i: x, q: b.q / quoi.length }])]);
}
/** Recettes enregistrées qui portent encore un ancien article : la quantité se partage entre ses produits. Sans effet la deuxième fois. E = état complet. */
export function recettesSeparees(E) {
  return Object.entries(E.recs).filter(([, r]) => r.i.some(([i]) => Object.hasOwn(ANCIENS, i))).map(([id, r]) => {
    const Q = new Map; for (const [i, n] of r.i) for (const x of ANCIENS[i] || [i]) Q.set(x, Math.round(((Q.get(x) || 0) + n / (ANCIENS[i]?.length || 1)) * 100) / 100 || .01);
    return ['recs', id, { ...r, i: [...Q].slice(0, 40) }];
  });
}
