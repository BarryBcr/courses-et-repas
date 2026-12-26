/**
 * Cœur de l'application : besoins de la semaine, liste de courses, réserves, congélation, rappels.
 * Fonctions pures : même code sur le téléphone, sur le serveur et dans les tests. Aucune lecture d'horloge ici.
 *
 * État partagé E = { collection: { clé: valeur } } :
 *   plan 'date|moment' {r,p,de?,gel?} (de = reste de cet autre repas, voir restes.js ; n = portions à cuisiner, calculé par chez())
 *   pan id {i,q,exp,de?,gel?}      hist id {d,v,s}        recs id recette
 *   ings id ingrédient             like recette ±1                extra ing quantité     mag id magasin
 *   adj/skip/cart/geler 'lundi|ing' (propres à une semaine)       prix 'magasin|ing' {p,k,d,w}
 * E est ici l'état d'UNE maison, rendu par chez() (maisons.js). Collections communes et clés complètes : MODELE.md.
 *   achat ing = magasin où on achète cet article (absent : le magasin principal)
 *   manque 'magasin|ing' {d,w} = introuvable dans ce magasin (w auto = cherché sans résultat, main = dit par nous)
 *   geler : 1 = à congeler en rentrant, 2 = pris maintenant même s'il est fragile
 *   fixe ing {q,d?} = à acheter chaque semaine, d = dernier achat ; jete id {d,i,q,v?} = jeté ce jour-là, v = valeur en euros
 *   mini ing = quantité à toujours avoir ; cuit 'date|moment' = recette déjà cuisinée, réserves déjà retirées ; verif ing {d,q?} = réserve confirmée ce jour-là
 *   foyer id {j,d}                 reg réglages (bud, conso)      choix 'enseigne|ing' {id,n}
 */
import { ING, ingredient } from './ingredients.js';
import { RECETTES } from './recettes.js';
import { ecart, jourSemaine, lundi, plus } from './dates.js';
import { TOUS, echanger } from './restes.js';

export const MOMENTS = ['m', 'l', 'd'];
export { echanger };
export const COLLECTIONS = ['plan', 'pan', 'hist', 'recs', 'ings', 'like', 'extra', 'mag', 'adj', 'skip', 'cart', 'geler', 'prix', 'foyer', 'reg', 'choix', 'maisons', 'gens', 'presence', 'situations', 'regime', 'avis', 'achat', 'manque', 'rythme', 'equip', 'mini', 'cuit', 'verif', 'fixe', 'jete'];
export const etatVide = () => Object.fromEntries(COLLECTIONS.map(c => [c, {}]));
/* Notre version d'une recette fournie (`de`) hérite de son nom, de sa préparation et de sa photo tant qu'on ne les change pas, et prend sa place dans les listes. */
const aNous = (id, r) => { const o = r.de && FIXES.get(r.de); return o ? { n: o.n, h: o.h, ...(o.sansPhoto ? {} : { img: `/img/${o.id}.jpg` }), ...(o.pays ? { pays: o.pays } : {}), ...r, id, own: 1 } : { ...r, id, own: 1 }; };
export const recettes = E => { const L = Object.entries(E.recs), prises = new Set(L.map(([, r]) => r.de).filter(Boolean)); return [...L.map(([id, r]) => aNous(id, r)).reverse(), ...(prises.size ? RECETTES.filter(r => !prises.has(r.id)) : RECETTES)]; };
const FIXES = new Map(RECETTES.map(r => [r.id, r]));
export const recette = (E, id) => FIXES.get(id) || (Object.hasOwn(E.recs, id) ? aNous(id, E.recs[id]) : null);

/** Courses le samedi qui précède la semaine (magasins fermés le dimanche en Allemagne), jamais dans le passé. */
export const jourCourses = (sem, auj) => { const d = plus(sem, -2); return d > auj ? d : auj; };
/**
 * Séance de courses : les jours pour lesquels on achète. { cle, du, au, tout? }. `cle` (une date) range ce qui est propre à la séance : coches, paquets, articles retirés.
 * Une semaine a pour clé son lundi ; « toutes les courses » a pour clé le dimanche d'avant, pour ne jamais mélanger ses coches avec celles d'une semaine.
 */
export const seanceSemaine = l => ({ cle: l, du: l, au: plus(l, 6) });
export function seanceTout(E, auj) {
  let au = auj; for (const k in E.plan) { const j = k.slice(0, 10); if (j > au && j <= plus(auj, 27) && recette(E, E.plan[k].r)) au = j; }
  return { cle: plus(lundi(auj), -1), du: auj, au, tout: 1 };
}
const seance = s => typeof s === 'string' ? seanceSemaine(s) : s;
/** Un article retiré d'une séance y revient quand on ajoute un repas de cette période. */
export const concerne = (cle, jour) => { const n = ecart(cle, jour); return n >= 0 && n < (jourSemaine(cle) === 0 ? 34 : 7); };
const propres = (col, sem) => Object.fromEntries(Object.entries(col).filter(([k]) => k.startsWith(sem + '|')).map(([k, v]) => [k.slice(11), v]));

/** Prend n dans les lots, le plus court d'abord. Un lot acheté pour une semaine (de) n'est pas mangé avant ; un lot périmé jamais. */
function prendre(lots, id, n, jour) {
  let pris = 0;
  for (const b of lots) if (b.i === id && b.q > 0 && b.exp >= jour && jour >= (b.de || '')) { const u = Math.min(n - pris, b.q); b.q -= u; pris += u; if (n - pris <= 1e-9) break; }
  return pris;
}
const lotsDe = E => Object.entries(E.pan).map(([id, b]) => ({ ...b, id })).sort((a, b) => a.exp < b.exp ? -1 : a.exp > b.exp ? 1 : a.id < b.id ? -1 : 1);
/* Notre version d'une recette et l'originale sont le même plat : changer un ingrédient après avoir cuisiné ne doit pas tout retirer une deuxième fois. */
const souche = (E, id) => (Object.hasOwn(E.recs, id) && E.recs[id].de) || id;
/** Ce repas a déjà été cuisiné et retiré des réserves. Un autre plat mis à sa place depuis compte à nouveau. */
export const dejaCuit = (E, k) => !!E.cuit[k] && !!E.plan[k] && souche(E, E.cuit[k]) === souche(E, E.plan[k].r);
function* besoins(E, jour) {
  /* Un reste ne demande rien : son plat d'origine est déjà compté pour tout le monde. */
  for (const s of TOUS) if (!dejaCuit(E, `${jour}|${s}`)) for (const x of duRepas(E, `${jour}|${s}`)) yield x;
}
/** Ingrédients d'un seul repas : [[id, quantité]], vide pour un reste ou si personne ne mange. */
function duRepas(E, k) { const e = E.plan[k], n = e ? e.n ?? e.p : 0, r = n > 0 && recette(E, e.r); return r ? r.i.filter(([id]) => ingredient(E, id)).map(([id, x]) => [id, x * n / r.p]) : []; }
/** Ce qui reste d'un aliment, sans les lots périmés. */
const restant = (lots, id, auj) => lots.reduce((a, b) => b.i === id && b.exp >= auj ? a + b.q : a, 0);
/** « Toujours en avoir » vaut pour ce qui se range dans les réserves : les produits de la maison ont leur propre suivi, et les articles libres n'y entrent jamais (ils reviendraient sans fin). */
export const stockable = g => !!g && g.rayon !== 'maison' && g.rayon !== 'other';

/** Produits de la maison à racheter : la durée prévue se termine avant les courses suivantes. */
export const foyerDu = (E, jour) => Object.entries(E.foyer).filter(([id, f]) => ingredient(E, id) && ecart(jour, plus(f.d, f.j)) <= 7).map(([id]) => id);

/** Article de chaque semaine à racheter : cinq jours, et non sept, parce qu'on ne fait pas ses courses à heure fixe. */
export const fixeDu = (E, id, jour) => !!ingredient(E, id) && !(E.fixe[id].d && ecart(E.fixe[id].d, jour) < 5);
/** Pour quels repas de la séance un article est acheté : [{ k: 'date|moment', r, n }]. */
export function raisons(E, laquelle, auj, id) {
  const S = seance(laquelle), L = [];
  for (let j = S.du > auj ? S.du : auj; j <= S.au; j = plus(j, 1)) for (const s of TOUS) { const k = `${j}|${s}`, n = dejaCuit(E, k) ? 0 : duRepas(E, k).reduce((a, [i, x]) => i === id ? a + x : a, 0); if (n > 0) L.push({ k, r: E.plan[k].r, n }); }
  return L;
}

/** Liste d'une séance (ou de la semaine dont on donne le lundi) : buy à acheter, use pris dans les réserves, tot besoin total, late trop fragile pour être acheté d'avance, fin dernier jour où chaque article sert, min part de buy qui remonte une réserve à son minimum. */
export function calculer(E, laquelle, auj) {
  const S = seance(laquelle), sem = S.cle, fin = {};
  const lots = lotsDe(E), buy = {}, use = {}, tot = {}, late = {}, min = {}, sd = S.tout ? auj : jourCourses(S.du, auj), geler = propres(E.geler, sem);
  const ajoute = (o, k, n) => { o[k] = (o[k] || 0) + n; };
  for (let j = auj; j <= S.au; j = plus(j, 1)) for (const [id, n] of besoins(E, j)) {
    const pris = prendre(lots, id, n, j), reste = n - pris;
    if (j < S.du) continue;
    ajoute(tot, id, n); if (pris) ajoute(use, id, pris);
    if (reste <= .01) continue; fin[id] = j;
    if (ingredient(E, id).garde < ecart(sd, j) && !geler[id]) { late[id] ??= { q: 0, d: j }; late[id].q += reste; } else ajoute(buy, id, reste);
  }
  for (const id in E.extra) if (ingredient(E, id)) ajoute(buy, id, E.extra[id]);
  /* Après les repas : ce qu'ils laissent compte déjà, comme ce qu'on ajoute à la main. Sinon le minimum serait acheté une deuxième fois. */
  for (const id in E.mini) if (stockable(ingredient(E, id))) { const n = E.mini[id] - restant(lots, id, auj) - (E.extra[id] || 0); if (n > .01) { ajoute(buy, id, n); min[id] = n; } }
  for (const id of foyerDu(E, sd)) if (!buy[id]) buy[id] = 1;
  /* « Chaque semaine » est un plancher, pas un ajout : si les repas en demandent déjà assez, rien ne change. */
  for (const id in E.fixe) if (fixeDu(E, id, sd)) buy[id] = Math.max(buy[id] || 0, E.fixe[id].q);
  const skip = propres(E.skip, sem), retires = Object.keys(skip).filter(id => buy[id]);
  for (const id of retires) delete buy[id];
  return { buy, use, tot, late, retires, fin, min };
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

/** Introuvable dans ce magasin : cherché sans résultat, ou dit par nous. Un prix trouvé depuis l'emporte. */
export const absent = (E, mag, id) => !prixDe(E, mag, id) && Object.hasOwn(E.manque, `${mag}|${id}`);
/** Prix de référence de chaque article : le médian des magasins comparés. */
function references(E, mags, buy) { const ref = {}; for (const id in buy) { const P = mags.map(m => prixDe(E, m, id)).filter(Boolean).sort((a, b) => a.p / a.k - b.p / b.k); if (P.length) ref[id] = P[(P.length - 1) >> 1]; } return ref; }
/** Coût d'une ligne si l'on fait ses courses dans `m`. ici = vrai prix de ce magasin ; ailleurs = l'article a son propre magasin, dont on connaît le prix ; estime = prix médian des autres ; inconnu = aucun prix nulle part. */
function coutLigne(E, m, id, n, sem, ref) {
  const la = prixDe(E, m, id) ? m : magasinDe(E, id, m), p = prixDe(E, la, id); if (p) return { c: p.p * paquets(E, la, id, n, sem).n, etat: la === m ? 'ici' : 'ailleurs' };
  return ref[id] ? { c: ref[id].p * Math.max(1, Math.ceil(n / ref[id].k - .001) + (E.adj[`${sem}|${id}`] || 0)), etat: 'estime' } : { c: 0, etat: 'inconnu' };
}
/** Le même panier dans plusieurs magasins. Un prix manquant est estimé avec le prix médian des autres magasins comparés, et compté comme tel ;
 * un article sans prix nulle part est écarté partout : les totaux restent comparables. Rend [{ id, v, sur (part de v faite de vrais prix), connus, estimes, inconnus, absents, ici (vrais prix de ce magasin-là) }]. */
export function comparer(E, mags, buy, sem) {
  const ref = references(E, mags, buy);
  return mags.map(m => {
    const r = { id: m, v: 0, sur: 0, connus: 0, estimes: 0, inconnus: 0, absents: 0, ici: 0 };
    for (const id in buy) { const { c, etat } = coutLigne(E, m, id, buy[id], sem, ref); r.v += c; if (absent(E, m, id)) r.absents++; if (etat === 'inconnu') r.inconnus++; else if (etat === 'estime') r.estimes++; else { r.connus++; r.sur += c; if (etat === 'ici') r.ici++; } }
    r.v = Math.round(r.v * 100) / 100; return r;
  });
}
/** Article par article : ce que coûte le besoin dans chaque magasin. Le plus gros écart de prix d'abord. [{ id, prix: { magasin: { c, n paquets, k contenu, p } }, min, ecart }] */
export function parArticle(E, mags, buy, sem) {
  return Object.keys(buy).map(id => {
    const prix = {}; for (const m of mags) { const p = prixDe(E, m, id); if (p) { const n = paquets(E, m, id, buy[id], sem).n; prix[m] = { c: Math.round(p.p * n * 100) / 100, n, k: p.k, p: p.p }; } }
    const C = Object.values(prix).map(x => x.c); return { id, prix, min: C.length ? Math.min(...C) : null, ecart: C.length > 1 ? Math.round((Math.max(...C) - Math.min(...C)) * 100) / 100 : 0 };
  }).sort((a, b) => b.ecart - a.ecart);
}
/** Deux magasins valent-ils mieux qu'un ? Rend { a, b, ids à prendre chez b, v total, gain face au meilleur magasin seul }, ou null. N'invente rien : seul un vrai prix chez b déplace un article. */
export function partager(E, mags, buy, sem) {
  const surs = comparer(E, mags, buy, sem).filter(fiable); if (!surs.length || mags.length < 2) return null;
  const ref = references(E, mags, buy), seul = Math.min(...surs.map(x => x.v)); let mieux = null;
  for (const { id: a } of surs) for (const b of mags) if (b !== a) {
    let v = 0; const ids = []; for (const id in buy) { const x = coutLigne(E, a, id, buy[id], sem, ref), y = coutLigne(E, b, id, buy[id], sem, ref); if (y.etat === 'ici' && (y.c < x.c - .005 || absent(E, a, id))) { v += y.c; ids.push(id); } else v += x.c; }
    v = Math.round(v * 100) / 100; if (ids.length && ids.length < Object.keys(buy).length && (!mieux || v < mieux.v)) mieux = { a, b, ids, v, gain: Math.round((seul - v) * 100) / 100 };
  }
  return mieux;
}
/** Un total ne se montre que si la moitié au moins de sa valeur vient de vrais prix de ce magasin, et si la moitié de la liste a un prix. Sinon c'est une devinette. */
export const fiable = r => r.connus > 0 && r.sur >= r.v / 2 && r.connus + r.estimes >= r.inconnus;

/** Fin des courses : les articles cochés entrent en réserve et la dépense rejoint le budget, une par magasin. `seul` = ne terminer que ce magasin. Rend des opérations [collection, clé, valeur|null]. */
export function terminer(E, { sem: laquelle, auj, mag, nomMag, seul, paye = {}, nouvelId }) {
  const S = seance(laquelle), sem = S.cle, { buy, fin } = calculer(E, S, auj), ops = [], v = {};
  for (const id of Object.keys(propres(E.cart, sem))) {
    const la = magasinDe(E, id, mag); if (seul && la !== seul) continue;
    ops.push(['cart', `${sem}|${id}`, null]);
    if (!buy[id]) continue;
    const g = ingredient(E, id), n = paquets(E, la, id, buy[id], sem), p = prixDe(E, la, id), choix = E.geler[`${sem}|${id}`], gel = !!(g.gel && choix === 1), garde = plus(auj, gel ? g.gel : g.garde);
    v[la] = (v[la] || 0) + (p?.p || 0) * n.n;
    if (g.rayon === 'maison') { if (E.foyer[id]) ops.push(['foyer', id, { ...E.foyer[id], d: auj }]); }
    else if (g.rayon !== 'other') ops.push(['pan', nouvelId(), { i: id, q: n.k * n.n, exp: choix === 2 && fin[id] > garde ? fin[id] : garde, ...(S.du > auj ? { de: S.du } : {}), ...(gel ? { gel: 1 } : {}) }]);
    for (const c of ['adj', 'geler']) if (E[c][`${sem}|${id}`]) ops.push([c, `${sem}|${id}`, null]);
    if (E.extra[id]) ops.push(['extra', id, null]);
    if (E.fixe[id]) ops.push(['fixe', id, { ...E.fixe[id], d: auj }]);
  }
  /* Le montant vraiment payé l'emporte sur l'estimation. */
  for (const m in v) if (paye[m] !== undefined) v[m] = paye[m];
  for (const [m, x] of Object.entries(v)) { const d = Math.round(x * 100) / 100; if (d > 0) ops.push(['hist', nouvelId(), { d: auj, v: d, s: E.mag[m]?.n || nomMag }]); }
  return ops;
}

/** Congeler un lot : il se garde bien plus longtemps à partir d'aujourd'hui. Décongeler : à manger sous deux jours. */
export const congeler = (E, lot, auj) => { const b = E.pan[lot], g = ingredient(E, b.i); return ['pan', lot, { ...b, gel: 1, exp: plus(auj, g.gel) }]; };
export const decongeler = (E, lot, auj) => { const { gel, ...b } = E.pan[lot]; return ['pan', lot, { ...b, exp: plus(auj, 2) }]; };

/** Besoin des repas prévus d'aujourd'hui à `au` pour un aliment, et ce que les réserves en couvrent. */
export function prendreDans(E, i, auj, au) {
  const lots = lotsDe(E); let besoin = 0, pris = 0;
  for (let j = auj; j <= au; j = plus(j, 1)) for (const [id, n] of besoins(E, j)) if (id === i) { besoin += n; pris += prendre(lots, id, n, j); }
  return { besoin, pris };
}

/** Les repas passés sont retirés des réserves, une seule fois : reg.conso retient le dernier jour traité. */
export function consommerPasses(E, auj) {
  const hier = plus(auj, -1), dernier = E.reg.conso;
  if (!dernier) return [['reg', 'conso', hier]];
  if (dernier >= hier) return [];
  const lots = lotsDe(E);
  for (let j = plus(dernier, 1); j <= hier; j = plus(j, 1)) for (const [id, n] of besoins(E, j)) prendre(lots, id, n, j);
  /* Un jour fermé n'est plus jamais relu : ses « déjà cuisiné » ne servent plus. */
  return [...entames(E, lots), ...Object.keys(E.cuit).filter(k => k.slice(0, 10) <= hier).map(k => ['cuit', k, null]), ['reg', 'conso', hier]];
}
/** Lots changés par une prise. Une miette qui reste au fond du paquet ne compte plus. */
const entames = (E, lots) => lots.filter(b => b.q !== E.pan[b.id].q).map(({ id, ...b }) => ['pan', id, b.q > .5 || (ingredient(E, b.i).u === 'p' && b.q > .05) ? { ...b, q: Math.round(b.q * 100) / 100 } : null]);

/**
 * « J'ai cuisiné » : les ingrédients de ce repas du jour quittent les réserves tout de suite, restes pour plus tard compris.
 * La marque `cuit` empêche besoins() de les compter encore : ni la liste, ni le passage du jour ne les retire une deuxième fois.
 */
export function cuisiner(E, k, auj) {
  const jour = k.slice(0, 10), L = duRepas(E, k); if (jour !== auj || !L.length || dejaCuit(E, k) || E.reg.conso >= jour) return [];
  const lots = lotsDe(E); for (const [id, n] of L) prendre(lots, id, n, jour);
  return [...entames(E, lots), ['cuit', k, E.plan[k].r]];
}
/** Ce qui restera de chaque aliment après les repas prévus jusqu'à `au` : { ing: quantité }. */
export function apresRepas(E, auj, au) {
  const lots = lotsDe(E), R = {}; for (let j = auj; j <= au; j = plus(j, 1)) for (const [id, n] of besoins(E, j)) prendre(lots, id, n, j);
  for (const b of lots) R[b.i] ??= restant(lots, b.i, auj); return R;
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
  const plats = TOUS.map(s => E.plan[`${demain}|${s}`]).filter(e => e?.reste && e.gel).map(e => e.r); if (plats.length) out.push({ type: 'reste', plats: [...new Set(plats)] });
  if (jourSemaine(auj) === 5) { const n = Object.keys(calculer(E, seanceTout(E, auj), auj).buy).length; if (n) out.push({ type: 'courses', n }); }
  const du = Object.keys(E.foyer).filter(id => ingredient(E, id) && plus(E.foyer[id].d, E.foyer[id].j) === plus(auj, 3));
  if (du.length) out.push({ type: 'foyer', ids: du });
  return out;
}

export function budget(E, jour) {
  const mois = jour.slice(0, 7), depense = Object.values(E.hist).filter(h => h.d.startsWith(mois)).reduce((a, h) => a + h.v, 0);
  return { mois, depense: Math.round(depense * 100) / 100, bud: E.reg.bud || 0 };
}
export { ING };
