/** Ce que la liste ne sait pas acheter toute seule : les ingrédients de recettes que le catalogue ne connaît pas, écrits en toutes lettres (« 1 c. à café de cumin »). Fonctions pures. */
import { MOMENTS, calculer, recette } from './calcul.js';
import { plus } from './dates.js';
import { ING } from './ingredients.js';

const plat = s => String(s).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/’/g, "'").trim();
const MESURE = /^(?:(?:un peu|environ|about|ca\.?|une?|an?|eine?n?|quelques|some|etwas|\d+(?:[.,/]\d+)?|[½¼¾⅓⅔⅛])(?:\s*(?:-|à|to|bis)\s*\d+)?\s*)*(?:(?:kg|gr?|mg|ml|cl|dl|l|litres?|oz|lbs?|c\.?\s?à\.?\s?(?:café|soupe|thé|c\.?|s\.?)|cuill[eè]res?\s(?:à|de)\s(?:café|soupe|thé)|tbsp?s?|tbs|tsps?|cups?|tablespoons?|teaspoons?|pinch(?:es)?|dash|handful|bunch|sprigs?|cloves?|slices?|cans?|EL|TL|Prisen?|Bund|Tassen?|Dosen?|Zweige?|pincées?|bottes?|brins?|poignées?|gousses?|tranches?|bo[iî]tes?|sachets?|feuilles?|branches?|tasses?|filets?|bâtons?)(?=[\s.]|$)\.?\s*)?(?:(?:de la|de l'|de l’|des?|du|of|von)\s+|d['’]\s*)?/iu;
/** « 1 c. à café de gingembre râpé » → « Gingembre râpé ». Si rien ne reste, le texte d'origine. */
export function nomSeul(s) { const t = String(s).trim(), n = t.replace(MESURE, '').replace(/^[\s,.]+|[\s,.]+$/g, '') || t; return (n[0].toUpperCase() + n.slice(1)).slice(0, 60); }
/** Article du même nom, exactement : approcher ferait passer « huile de sésame » pour de l'huile. */
export function memeNom(E, nom) { const k = plat(nom); for (const [id, g] of Object.entries({ ...ING, ...E.ings })) if ([].concat(g.n).some(n => plat(n) === k)) return id; return null; }
/** Ingrédients à part des repas de la séance, une fois chacun, sauf ceux déjà dans la liste ou à la maison. [{ nom, id (s'il existe déjà), textes, recettes }] */
export function horsListe(E, S, auj) {
  const { buy } = calculer(E, S, auj), chez = new Set(Object.values(E.pan).filter(p => p.exp >= auj && p.q > 0).map(p => p.i)), L = new Map;
  for (let j = S.du > auj ? S.du : auj; j <= S.au; j = plus(j, 1)) for (const s of MOMENTS) {
    const r = recette(E, E.plan[`${j}|${s}`]?.r); for (const x of r?.x || []) {
      const nom = nomSeul(x), k = plat(nom), id = memeNom(E, nom); if (id && (buy[id] || chez.has(id))) continue;
      const y = L.get(k) || { nom, id, textes: [], recettes: [] }; if (!y.textes.includes(x)) y.textes.push(x); if (!y.recettes.includes(r)) y.recettes.push(r); L.set(k, y);
    }
  }
  return [...L.values()];
}
