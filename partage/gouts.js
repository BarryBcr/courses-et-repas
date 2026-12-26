/**
 * Nos goûts. Chaque repas noté rapproche les plats qui lui ressemblent (aimé) ou les éloigne (pas aimé).
 * La ressemblance vient des ingrédients partagés, les rares comptant plus que l'huile ou l'ail.
 * Un plat mangé récemment est écarté : on se rapproche de ce qu'on aime sans remanger la même chose.
 */
import { recette, recettes } from './calcul.js';
import { ecart } from './dates.js';
import { table } from './regimes.js';
import { convient } from './restes.js';

export const VALEUR = { 1: -1, 2: -.4, 3: .5, 4: 1 }, REPOS = 10;
/** Poids de chaque ingrédient : plus il est rare dans nos recettes, plus il dit quelque chose du plat. */
export function poids(R) { const n = {}; for (const r of R) for (const [i] of r.i) n[i] = (n[i] || 0) + 1; return i => Math.log(1 + R.length / (n[i] || 1)); }
export function ressemblance(a, b, w) {
  const A = new Set(a.i.map(x => x[0])), B = new Set(b.i.map(x => x[0])), carre = S => [...S].reduce((t, i) => t + w(i) ** 2, 0), commun = [...A].filter(i => B.has(i)).reduce((t, i) => t + w(i) ** 2, 0);
  return commun ? commun / Math.sqrt(carre(A) * carre(B)) : 0;
}
/** Dernière fois où chaque recette a été mangée ou est déjà prévue autour de ce jour, toutes maisons confondues. */
export function vus(E, jour) {
  const d = {}; const voir = (r, j) => { const n = Math.abs(ecart(j, jour)); if (r && (d[r] === undefined || n < d[r])) d[r] = n; };
  /* Un plat prévu mais pas cuisiné n'a pas été mangé : il peut revenir. */
  for (const [k, e] of Object.entries(E.plan)) if (!(E.fait[k]?.e === 2 && E.fait[k].r === e.r)) voir(e.r, k.slice(k.indexOf('~') + 1).slice(0, 10)); for (const [k, a] of Object.entries(E.avis)) voir(a.r, k.split('|')[1]);
  return d;
}
/** Avis retenus : le plus récent de chaque personne sur chaque recette, plus les anciens « on aime / on n'aime pas ». */
export function avisRetenus(E, gens) {
  const M = new Map; for (const [k, a] of Object.entries(E.avis)) { const [g, j, s] = k.split('|'); if (!a.r || (gens && !gens.includes(g))) continue; const c = `${g}|${a.r}`, o = M.get(c); if (!o || o.q < j + s) M.set(c, { r: a.r, v: VALEUR[a.v], q: j + s }); }
  return [...M.values(), ...Object.entries(E.like).map(([r, v]) => ({ r, v: v * .7 }))].map(a => ({ ...a, x: recette(E, a.r) })).filter(a => a.x);
}
export function noteur(E, gens) {
  const w = poids(recettes(E)), A = avisRetenus(E, gens);
  return r => A.reduce((t, a) => t + a.v * (a.r === r.id ? 1.2 : ressemblance(r, a.x, w)), 0);
}
/** Les meilleures idées : jamais un plat interdit ou à vérifier pour un convive, jamais un plat récent, et des idées différentes entre elles. */
export function idees(E, { gens, jour, moment, n = 3, sauf = [], bonus = () => 0, repos = REPOS, max = Infinity, peut = () => true }) {
  const w = poids(recettes(E)), note = noteur(E, gens), v = vus(E, jour), choisies = [];
  let L = recettes(E).filter(r => (!moment || convient(r, moment)) && r.t <= max && peut(r) && !sauf.includes(r.id) && !(v[r.id] < repos) && table(E, gens, r, jour).v === 'ok').map(r => ({ r, n: note(r) + bonus(r) })).filter(x => x.n > -.8);
  while (choisies.length < n && L.length) { const proche = x => Math.max(0, ...choisies.map(c => ressemblance(c, x.r, w))); L.sort((a, b) => (b.n - proche(b)) - (a.n - proche(a)) || (a.r.id < b.r.id ? -1 : 1)); choisies.push(L.shift().r); }
  return choisies;
}
