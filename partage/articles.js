/** Reconnaître ce que quelqu'un ajoute à la liste : article du catalogue, déjà créé, ou produit pour la maison. Fonctions pures. */
import { memeNom } from './hors-liste.js';
import { ING } from './ingredients.js';

const plat = s => String(s).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/ß/g, 'ss').trim(), simple = m => m.replace(/s$/, '');
const compose = i => /\sde\s|\sd['’]/.test(ING[i].n[0]);
/** Autres façons de dire un produit du catalogue. */
const AUSSI = { papiertoilette: ['pq', 'papier wc', 'papier hygienique', 'rouleaux de papier toilette', 'loo roll', 'klopapier'], essuietout: ['sopalin', 'paper towel', 'paper towels', 'kuchenpapier'], sacs: ['sacs poubelles', 'sac poubelle', 'bin liners', 'mullsacke'], vaisselle: ['produit vaisselle', 'dish soap', 'spuli'], lessive: ['detergent', 'waschpulver'], eponges: ['eponge', 'sponge'], savon: ['savon', 'soap', 'seife'], tablettes: ['pastilles lave-vaisselle', 'tablettes vaisselle'] };
/** « lait » → Lait demi-écrémé, « oeufs » → Œufs, « PQ » → Papier toilette : le nom exact, sinon un seul mot par lequel un article commence (« lait » n'est pas « lait de coco »). « Chocolat au lait » reste une envie. */
export function trouverArticle(E, s) {
  const id = memeNom(E, s); if (id) return id; const p = plat(s), k = simple(p); for (const [i, L] of Object.entries(AUSSI)) if (L.some(x => simple(x) === k)) return i; if (/\s/.test(k) || k.length < 3) return null;
  const nom = i => ING[i].n[0].length; return Object.keys(ING).filter(i => ING[i].n.some(n => simple(plat(n).split(/\s/)[0]) === k)).sort((a, b) => compose(a) - compose(b) || nom(a) - nom(b))[0] || null;
}
const MENAGER = /javel|nettoy|lave[- ]|lessive|adoucissant|detachant|desinfect|deboucheur|detartr|poubelle|eponge|serpill|balai|torchon|essuie|papier (toilette|alu|cuisson|cadeau)|aluminium|film alimentaire|mouchoir|coton|couche|lingette|serviette|tampon hyg|protege|deodorant|shamp|savon|dentifri|brosse|rasoir|mousse a raser|creme (solaire|hydratante|main)|gel douche|pile|ampoule|bougie|allumette|briquet|parapharm|pansement|litiere|croquette|desodorisant|insecticide|clean|bleach|detergent|softener|bin bag|sponge|\bmop\b|broom|tissue|foil|cling film|diaper|nappies|\bpads\b|wipes|toothbrush|razor|batter(y|ies)|light bulb|candle|lighter|cat litter|reiniger|putz|wasch|weichspul|mull|schwamm|besen|tucher|alufolie|frischhalte|windel|binden|zahnburst|rasier|batterie|gluhbirne|kerze|feuerzeug|katzenstreu|duschgel|seife/;
/** « Eau de javel », « piles », « Glühbirne » : pour la maison, pas à manger. Un doute reste une envie, on peut toujours choisir l'onglet Maison. */
export const menager = s => MENAGER.test(plat(s)) && !/compote|pate a|glace|gateau|jus|sirop/.test(plat(s));
