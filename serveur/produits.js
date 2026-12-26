/** Produit d'une enseigne → {id, n, p prix, k contenu} dans l'unité de l'ingrédient. Fonctions pures, testées sur de vraies réponses. */
import { conforme } from '../partage/ingredients.js';

const N = '(\\d+(?:[.,]\\d+)?)', V = s => parseFloat(s.replace(',', '.'));
const POIDS = { kg: 1000, kilo: 1000, g: 1, gr: 1, l: 1000, litre: 1000, litres: 1000, liter: 1000, cl: 10, ml: 1 };
const UNITE = '(kg|kilo|gr?|litres?|liter|l|cl|ml)(?![a-zà-ÿ])';

/** Contenu lu dans le texte : « 6x1L », « 2 x 125 g », « 500g ». En grammes ou millilitres. */
export function masse(s) {
  s = s.toLowerCase();
  let m = s.match(new RegExp(`(\\d{1,2})\\s?[x×*]\\s?${N}\\s?${UNITE}`));
  if (m) return +m[1] * V(m[2]) * POIDS[m[3]];
  m = s.match(new RegExp(`(\\d{1,2}) (?:briques?|bouteilles?|pots?|bo[îi]tes?|paquets?|sachets?|canettes?) de ${N}\\s?${UNITE}`));
  if (m) return +m[1] * V(m[2]) * POIDS[m[3]];
  m = s.match(new RegExp(`${N}\\s?${UNITE}`));
  return m ? V(m[1]) * POIDS[m[2]] : null;
}

/** Nombre de pièces : « x12 », « lot de 4 », « 10 Stück », « 6er ». */
export function pieces(s) {
  const vrac = s.toLowerCase().match(/\(soit (\d{1,2}) /); if (vrac) return +vrac[1];
  const m = s.toLowerCase().match(/(?:^|[^\d])(\d{1,3})\s?(?:pi[èe]ces?|pcs?|st(?:[üu]ck|\b)|(?:œ|oe)ufs|eier|steaks?|pains|tortillas|wraps|cubes|rouleaux|rollen|er\b|unit[ée]s?)|(?:^|[^\d])x\s?(\d{1,3})(?![\d.,]|\s?(?:g|kg|cl|ml|l)\b)|(?:lot|bo[îi]te|paquet|filet|sachet|barquette) de (\d{1,3})(?!\s?(?:g|kg|cl|ml|l)\b)/);
  return m ? +(m[1] || m[2] || m[3]) : null;
}

export function lire(x, g) {
  const n = [x.title || x.name, x.pack_size || x.format || x.packaging].filter(Boolean).join(', ').replace(/\s+/g, ' ').slice(0, 120);
  const p = +(x.promo_price || x.price);
  const vendeur = x.seller?.name ?? x.seller ?? '', dispo = String(x.availability?.status ?? x.availability ?? 'InStock');
  /* Les places de marché mélangent des vendeurs tiers : seule l'enseigne elle-même compte. */
  const indisponible = x.available === false || x.available_in_market === false || !/^in.?stock$/i.test(dispo) || x.marketplace === true || (vendeur && !/^(carrefour|intermarch)/i.test(vendeur));
  if (!n || !(p > 0) || indisponible) return null;
  const base = String(x.unit || x.unit_of_measure || x.base_unit || x.unit_price_basis || '').toLowerCase().trim(), ref = +(x.unit_price ?? x.base_price);
  const b = base.match(/^(?:(\d+(?:[.,]\d+)?)\s*)?(kg|kilo|g|l|litre|liter|ml|cl)\b/);
  const poids = masse(n) ?? (b && ref > 0 ? p / ref * (b[1] ? V(b[1]) : 1) * POIDS[b[2]] : null);
  let k = g.u === 'p' ? pieces(n) ?? (poids && g.pp ? Math.max(1, Math.round(poids / g.pp)) : 1) : poids;
  if (g.rayon === 'maison') k = 1;
  if (!(k > 0) || k > 1e5) return null;
  const marque = [x.brand, x.retailer_brand].find(y => typeof y === 'string' && y.trim())?.trim().slice(0, 40);
  return { ...(marque && !n.toLowerCase().includes(marque.toLowerCase()) ? { m: marque } : {}), id: String(x.product_id || x.id || '').slice(0, 60), n, p: Math.round(p * 100) / 100, k: Math.round(k * 100) / 100 };
}

const liste = d => d.products || d.results || [];
/** Offres utilisables, la moins chère à la quantité d'abord. x = ne correspond pas sûrement à l'article. Sans motif de reconnaissance (article écrit à la main), tous les mots du nom doivent y être. */
export function classer(donnees, g, pays, max = 12) {
  const m = g[pays], par = (a, b) => a.p / a.k - b.p / b.k, bio = o => /\bbio\b/i.test(o.n);
  const vus = new Set, L = liste(donnees).map(x => lire(x, g)).filter(o => o && o.id && !vus.has(o.id) && vus.add(o.id));
  /* Article écrit à la main : tous les mots de son nom doivent être dans le libellé. */
  const simple = x => x.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase(), mots = m ? [] : simple([].concat(g.n)[0]).split(/[^a-zß]+/).filter(x => x.length > 2);
  const surs = L.filter(o => m ? conforme(o.n, g, pays) : mots.length && mots.every(x => simple(o.n).includes(x))).sort(par);
  /* Une offre très loin du prix médian vient presque toujours d'un contenu mal lu : on ne la choisit pas seule. */
  const med = surs.length ? surs[surs.length >> 1].p / surs[surs.length >> 1].k : 0, credibles = surs.filter(o => o.p / o.k >= med * .25);
  /* À deux, un sac de 5 kg se perd : on préfère un format courant quand il existe. */
  const courants = credibles.filter(o => o.k <= g.paquet * 2.5), sains = courants.length ? courants : credibles;
  return { choix: sains.find(o => !bio(o)) || sains[0] || null, offres: [...surs.slice(0, max), ...L.filter(o => !surs.includes(o)).slice(0, m ? 8 : max).map(o => ({ ...o, x: 1 }))] };
}
