/**
 * Cœur de l'application : besoins de la semaine, liste de courses, réserves, congélation, rappels.
 * Fonctions pures : même code sur le téléphone, sur le serveur et dans les tests. Aucune lecture d'horloge ici.
 *
 * État partagé E = { collection: { clé: valeur } } :
 *   plan 'date|moment' {r,p}       pan id {i,q,exp,de?,gel?}      hist id {d,v,s}        recs id recette
 *   ings id ingrédient             like recette ±1                extra ing quantité     mag id magasin
 *   adj/skip/cart/geler 'lundi|ing' (propres à une semaine)       prix 'magasin|ing' {p,k,d,w}
 * E est ici l'état d'UNE maison, rendu par chez() (maisons.js). Collections communes et clés complètes : MODELE.md.
 *   achat ing = magasin où on achète cet article (absent : le magasin principal)
 *   foyer id {j,d}                 reg réglages (bud, conso)      choix 'enseigne|ing' {id,n}
 */
import { ING, ingredient } from './ingredients.js';
import { RECETTES } from './recettes.js';
import { ecart, jourSemaine, lundi, plus } from './dates.js';

export const MOMENTS = ['m', 'l', 'd'];
export const COLLECTIONS = ['plan', 'pan', 'hist', 'recs', 'ings', 'like', 'extra', 'mag', 'adj', 'skip', 'cart', 'geler', 'prix', 'foyer', 'reg', 'choix', 'maisons', 'gens', 'presence', 'situations', 'regime', 'avis', 'achat'];
export const etatVide = () => Object.fromEntries(COLLECTIONS.map(c => [c, {}]));
export const recettes = E => [...Object.entries(E.recs).map(([id, r]) => ({ ...r, id, own: 1 })).reverse(), ...RECETTES];
const FIXES = new Map(RECETTES.map(r => [r.id, r]));
export const recette = (E, id) => FIXES.get(id) || (Object.hasOwn(E.recs, id) ? { ...E.recs[id], id, own: 1 } : null);

/** Échange deux repas (ou déplace vers une case libre). Un nombre de convives fixé suit son plat ; sinon il se recalcule selon qui est là. */
export function echanger(E, a, b) {
  const net = e => e ? { r: e.r, ...(e.auto ? {} : { p: e.p }) } : null; if (a === b || !E.plan[a]) return [];
  return [['plan', b, net(E.plan[a])], ['plan', a, net(E.plan[b])]];
}

/** Courses le samedi qui précède la semaine (magasins fermés le dimanche en Allemagne), jamais dans le passé. */
export const jourCourses = (sem, auj) => { const d = plus(sem, -2); return d > auj ? d : auj; };
const propres = (col, sem) => Object.fromEntries(Object.entries(col).filter(([k]) => k.startsWith(sem + '|')).map(([k, v]) => [k.slice(11), v]));

/** Prend n dans les lots, le plus court d'abord. Un lot acheté pour une semaine (de) n'est pas mangé avant ; un lot périmé jamais. */
function prendre(lots, id, n, jour) {
  let pris = 0;
  for (const b of lots) if (b.i === id && b.q > 0 && b.exp >= jour && jour >= (b.de || '')) { const u = Math.min(n - pris, b.q); b.q -= u; pris += u; if (n - pris <= 1e-9) break; }
  return pris;
}
const lotsDe = E => Object.entries(E.pan).map(([id, b]) => ({ ...b, id })).sort((a, b) => a.exp < b.exp ? -1 : a.exp > b.exp ? 1 : a.id < b.id ? -1 : 1);
function* besoins(E, jour) {
  for (const s of MOMENTS) { const e = E.plan[`${jour}|${s}`], r = e && recette(E, e.r); if (r) for (const [id, x] of r.i) if (ingredient(E, id)) yield [id, x * e.p / r.p]; }
}

/** Produits de la maison à racheter : la durée prévue se termine avant les courses suivantes. */
export const foyerDu = (E, jour) => Object.entries(E.foyer).filter(([id, f]) => ingredient(E, id) && ecart(jour, plus(f.d, f.j)) <= 7).map(([id]) => id);

/** Liste de la semaine : buy à acheter, use pris dans les réserves, tot besoin total, late trop fragile pour être acheté d'avance. */
export function calculer(E, sem, auj) {
  const lots = lotsDe(E), buy = {}, use = {}, tot = {}, late = {}, sd = jourCourses(sem, auj), geler = propres(E.geler, sem);
  const ajoute = (o, k, n) => { o[k] = (o[k] || 0) + n; };
  for (let j = auj; j <= plus(sem, 6); j = plus(j, 1)) for (const [id, n] of besoins(E, j)) {
    const pris = prendre(lots, id, n, j), reste = n - pris;
    if (j < sem) continue;
    ajoute(tot, id, n); if (pris) ajoute(use, id, pris);
    if (reste <= .01) continue;
    if (ingredient(E, id).garde < ecart(sd, j) && !geler[id]) { late[id] ??= { q: 0, d: j }; late[id].q += reste; } else ajoute(buy, id, reste);
  }
  for (const id in E.extra) if (ingredient(E, id)) ajoute(buy, id, E.extra[id]);
  for (const id of foyerDu(E, sd)) if (!buy[id]) buy[id] = 1;
  const skip = propres(E.skip, sem), retires = Object.keys(skip).filter(id => buy[id]);
  for (const id of retires) delete buy[id];
  return { buy, use, tot, late, retires };
}

export const prixDe = (E, mag, id) => E.prix[`${mag}|${id}`] || null;
export function paquets(E, mag, id, n, sem) {
  const k = prixDe(E, mag, id)?.k || ingredient(E, id).paquet;
  return { k, n: Math.max(1, Math.ceil(n / k - .001) + (E.adj[`${sem}|${id}`] || 0)) };
}
/** Total chez un magasin. Un prix inconnu est compté dans m (manquants), jamais comme 0 €. */
export function total(E, mag, buy, sem) {
  let v = 0, m = 0;
  for (const id in buy) { const p = prixDe(E, mag, id); if (p) v += p.p * paquets(E, mag, id, buy[id], sem).n; else m++; }
  return { v: Math.round(v * 100) / 100, m };
}

/** Où acheter cet article : le magasin choisi pour lui s'il existe encore, sinon le magasin principal. */
export const magasinDe = (E, id, principal) => Object.hasOwn(E.mag, E.achat[id]) ? E.achat[id] : principal;
/** Articles par magasin : { magasin: { ing: quantité } }. Sans aucun magasin, tout est sous la clé vide. */
export function repartir(E, buy, principal) { const R = {}; for (const id in buy) (R[magasinDe(E, id, principal) || ''] ??= {})[id] = buy[id]; return R; }
/** Total de la liste quand chaque article est pris dans son magasin. */
export function totalReparti(E, principal, buy, sem) {
  const L = Object.entries(repartir(E, buy, principal)).map(([m, b]) => total(E, m, b, sem)); return { v: Math.round(L.reduce((a, x) => a + x.v, 0) * 100) / 100, m: L.reduce((a, x) => a + x.m, 0) };
}

/** Le même panier dans plusieurs magasins. Un prix manquant est estimé avec le prix médian des autres magasins comparés, et compté comme tel ;
 * un article sans prix nulle part est écarté partout : les totaux restent comparables. Rend [{ id, v, sur (part de v faite de vrais prix), connus, estimes, inconnus }]. */
export function comparer(E, mags, buy, sem) {
  const ref = {}; for (const id in buy) { const P = mags.map(m => prixDe(E, m, id)).filter(Boolean).sort((a, b) => a.p / a.k - b.p / b.k); if (P.length) ref[id] = P[(P.length - 1) >> 1]; }
  return mags.map(m => {
    const r = { id: m, v: 0, sur: 0, connus: 0, estimes: 0, inconnus: 0 };
    for (const id in buy) {
      const la = magasinDe(E, id, m), p = prixDe(E, la, id);
      if (p) { const c = p.p * paquets(E, la, id, buy[id], sem).n; r.v += c; r.sur += c; r.connus++; } else if (ref[id]) { r.v += ref[id].p * Math.max(1, Math.ceil(buy[id] / ref[id].k - .001) + (E.adj[`${sem}|${id}`] || 0)); r.estimes++; } else r.inconnus++;
    }
    r.v = Math.round(r.v * 100) / 100; return r;
  });
}
/** Un total ne se montre que si la moitié au moins de sa valeur vient de vrais prix de ce magasin, et si la moitié de la liste a un prix. Sinon c'est une devinette. */
export const fiable = r => r.connus > 0 && r.sur >= r.v / 2 && r.connus + r.estimes >= r.inconnus;

/** Fin des courses : les articles cochés entrent en réserve et la dépense rejoint le budget, une par magasin. `seul` = ne terminer que ce magasin. Rend des opérations [collection, clé, valeur|null]. */
export function terminer(E, { sem, auj, mag, nomMag, seul, nouvelId }) {
  const { buy } = calculer(E, sem, auj), ops = [], v = {};
  for (const id of Object.keys(propres(E.cart, sem))) {
    const la = magasinDe(E, id, mag); if (seul && la !== seul) continue;
    ops.push(['cart', `${sem}|${id}`, null]);
    if (!buy[id]) continue;
    const g = ingredient(E, id), n = paquets(E, la, id, buy[id], sem), p = prixDe(E, la, id), gel = !!(g.gel && E.geler[`${sem}|${id}`]);
    v[la] = (v[la] || 0) + (p?.p || 0) * n.n;
    if (g.rayon === 'maison') { if (E.foyer[id]) ops.push(['foyer', id, { ...E.foyer[id], d: auj }]); }
    else if (g.rayon !== 'other') ops.push(['pan', nouvelId(), { i: id, q: n.k * n.n, exp: plus(auj, gel ? g.gel : g.garde), ...(sem > auj ? { de: sem } : {}), ...(gel ? { gel: 1 } : {}) }]);
    for (const c of ['adj', 'geler']) if (E[c][`${sem}|${id}`]) ops.push([c, `${sem}|${id}`, null]);
    if (E.extra[id]) ops.push(['extra', id, null]);
  }
  for (const [m, x] of Object.entries(v)) { const d = Math.round(x * 100) / 100; if (d > 0) ops.push(['hist', nouvelId(), { d: auj, v: d, s: E.mag[m]?.n || nomMag }]); }
  return ops;
}

/** Congeler un lot : il se garde bien plus longtemps à partir d'aujourd'hui. Décongeler : à manger sous deux jours. */
export const congeler = (E, lot, auj) => { const b = E.pan[lot], g = ingredient(E, b.i); return ['pan', lot, { ...b, gel: 1, exp: plus(auj, g.gel) }]; };
export const decongeler = (E, lot, auj) => { const { gel, ...b } = E.pan[lot]; return ['pan', lot, { ...b, exp: plus(auj, 2) }]; };

/** Les repas passés sont retirés des réserves, une seule fois : reg.conso retient le dernier jour traité. */
export function consommerPasses(E, auj) {
  const hier = plus(auj, -1), dernier = E.reg.conso;
  if (!dernier) return [['reg', 'conso', hier]];
  if (dernier >= hier) return [];
  const lots = lotsDe(E);
  for (let j = plus(dernier, 1); j <= hier; j = plus(j, 1)) for (const [id, n] of besoins(E, j)) prendre(lots, id, n, j);
  const ops = [];
  for (const { id, ...b } of lots) if (b.q !== E.pan[id].q) ops.push(['pan', id, b.q > .5 || (ingredient(E, b.i).u === 'p' && b.q > .05) ? { ...b, q: Math.round(b.q * 100) / 100 } : null]);
  return [...ops, ['reg', 'conso', hier]];
}

/** Recettes faisables avec les réserves : part disponible, puis ce qui périme le plus tôt. Les restes déjà promis aux repas prévus sont mis de côté. */
export function avecReserves(E, auj) {
  const lots = lotsDe(E);
  for (let j = auj; j <= plus(auj, 13); j = plus(j, 1)) for (const [id, n] of besoins(E, j)) prendre(lots, id, n, j);
  const dispo = {}, urgent = {};
  for (const b of lots) if (b.q > 0 && b.exp >= auj) { dispo[b.i] = (dispo[b.i] || 0) + b.q; if (!b.gel && ecart(auj, b.exp) <= 4) urgent[b.i] = 1; }
  return recettes(E).filter(r => !(E.like[r.id] < 0)).map(r => {
    const L = r.i.filter(([id]) => ingredient(E, id)), manque = L.filter(([id, n]) => (dispo[id] || 0) < n * .95).map(([id]) => id);
    return { r, manque, part: L.length ? 1 - manque.length / L.length : 0, urgents: L.filter(([id]) => urgent[id] && !manque.includes(id)).map(([id]) => id) };
  }).filter(x => x.part >= .5).sort((a, b) => b.urgents.length - a.urgents.length || a.manque.length - b.manque.length || (E.like[b.r.id] || 0) - (E.like[a.r.id] || 0));
}

/** Rappels du jour, sans texte : {type, ids}. Le texte est choisi dans la langue du téléphone. */
export function rappels(E, auj) {
  const out = [], demain = plus(auj, 1), bientot = Object.values(E.pan).filter(b => !b.gel && b.exp >= auj && b.exp <= demain && ingredient(E, b.i));
  const gelable = b => ingredient(E, b.i).gel > 0, uniq = L => [...new Set(L.map(b => b.i))];
  if (bientot.some(gelable)) out.push({ type: 'congeler', ids: uniq(bientot.filter(gelable)) });
  if (bientot.some(b => !gelable(b))) out.push({ type: 'finir', ids: uniq(bientot.filter(b => !gelable(b))) });
  const frais = {}, gel = {};
  for (const b of Object.values(E.pan)) if (b.exp >= demain && demain >= (b.de || '')) { const o = b.gel ? gel : frais; o[b.i] = (o[b.i] || 0) + b.q; }
  const sortir = {}; for (const [id, n] of besoins(E, demain)) sortir[id] = (sortir[id] || 0) + n;
  const ids = Object.keys(sortir).filter(id => gel[id] && (frais[id] || 0) < sortir[id]);
  if (ids.length) out.push({ type: 'sortir', ids });
  if (jourSemaine(auj) === 5) { const n = Object.keys(calculer(E, plus(lundi(auj), 7), auj).buy).length; if (n) out.push({ type: 'courses', n }); }
  const du = Object.keys(E.foyer).filter(id => ingredient(E, id) && plus(E.foyer[id].d, E.foyer[id].j) === plus(auj, 3));
  if (du.length) out.push({ type: 'foyer', ids: du });
  return out;
}

export function budget(E, jour) {
  const mois = jour.slice(0, 7), depense = Object.values(E.hist).filter(h => h.d.startsWith(mois)).reduce((a, h) => a + h.v, 0);
  return { mois, depense: Math.round(depense * 100) / 100, bud: E.reg.bud || 0 };
}
export { ING };
