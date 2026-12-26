/**
 * Ce que coûte un plat, d'après les prix connus et la part du paquet vraiment utilisée. Fonctions pures.
 * Règle : jamais un chiffre faux. Un prix manquant n'est toléré que pour une pincée, et il est nommé ; sinon on ne dit rien.
 */
import { magasinDe, prixDe } from './calcul.js';
import { ingredient } from './ingredients.js';

/** Grammes par personne sous lesquels un prix manquant ne change pas l'ordre de grandeur ; part minimum d'ingrédients au prix connu. */
export const PINCEE = 15, ASSEZ = .7;
/** Prix d'une unité (g, ml ou pièce) : celui du magasin où on achète l'article, sinon le médian de nos autres magasins, sinon null. Garde ses réponses : trier toutes les recettes redemande les mêmes. V = état d'une maison. */
export function tarif(V, principal) {
  const vus = new Map, unite = p => p.p / p.k;
  return id => { if (!vus.has(id)) { const p = prixDe(V, magasinDe(V, id, principal), id), L = p ? [] : Object.keys(V.mag).map(m => prixDe(V, m, id)).filter(Boolean).map(unite).sort((a, b) => a - b); vus.set(id, p ? unite(p) : L.length ? L[(L.length - 1) >> 1] : null); } return vus.get(id); };
}
const grammes = (V, id, n) => { const g = ingredient(V, id); return !g ? Infinity : g.u !== 'p' ? n : g.pp ? n * g.pp : Infinity; };
/** { total pour p portions, personne, sans: [ingrédients sans prix], x: [ingrédients hors catalogue] }, ou null quand trop de prix manquent. */
export function coutPlat(V, r, p, prix) {
  let total = 0, connus = 0; const sans = [], x = r.x || [];
  for (const [id, n] of r.i) { const u = prix(id); if (u !== null) { total += u * n * p / r.p; connus++; } else if (grammes(V, id, n / r.p) <= PINCEE) sans.push(id); else return null; }
  return p > 0 && connus && connus / (r.i.length + x.length) >= ASSEZ ? { total, personne: total / p, sans, x } : null;
}
