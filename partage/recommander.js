/**
 * Recommandations pour un repas précis, au vu de toute la semaine : ce qu'on a déjà, ce qu'on achète pour les autres jours, ce qu'on aime, et ce qui varie.
 * Chaque proposition porte sa raison principale. Jamais un plat interdit à un convive ; un plat « à vérifier » seulement s'il ne reste rien de sûr.
 */
import { ingredient } from './ingredients.js';
import { recette, recettes } from './calcul.js';
import { ecart, lundi, plus } from './dates.js';
import { avisRetenus, noteur, poids, ressemblance, vus } from './gouts.js';
import { chez } from './maisons.js';
import { faisable } from './materiel.js';
import { table } from './regimes.js';
import { TOUS, convient } from './restes.js';
import { envieDeCuisiner, limite } from './rythme.js';

const PROTEINES = ['poulet', 'boeuf', 'boeufmijote', 'steak', 'rumsteck', 'agneau', 'pouletcuisse', 'porc', 'poitrine', 'lardons', 'saumon', 'poisson', 'thon', 'crevettes', 'oeuf', 'tofu', 'chiche', 'lentille', 'lentilleverte', 'haricotsrouges', 'haricotsblancs'];
const FAMILLE = { steak: 'boeuf', boeufmijote: 'boeuf', rumsteck: 'boeuf', pouletcuisse: 'poulet', poitrine: 'porc', lardons: 'porc', thon: 'poisson', saumon: 'poisson', lentilleverte: 'lentille', haricotsblancs: 'haricotsrouges' };
/** Ce qui fait le plat : poulet, bœuf, œufs… Sert à ne pas manger la même chose tous les jours. */
export const principal = r => { const i = r.i.map(x => x[0]).find(x => PROTEINES.includes(x)); return FAMILLE[i] || i || null; };
const CREDIT = ['ail', 'oignon', 'huile'];
/** Un frais qu'on achète en quantité : le cuisiner deux fois évite d'en jeter. Un piment ou un bouquet de persil ne suffit pas à choisir un plat. */
const frais = (E, i) => { const g = ingredient(E, i); return !!g && g.garde <= 14 && g.paquet * (g.pp || 1) >= 100; };

/** Le repas du jour visé et ses voisins : [{ jour, s, r }]. */
function semaineDe(V, E, jour, sauf) {
  const L = [], l = lundi(jour); for (let i = 0; i < 7; i++) for (const s of TOUS) { const j = plus(l, i), k = `${j}|${s}`, r = k !== sauf && V.plan[k] && !V.plan[k].non && recette(E, V.plan[k].r); if (r) L.push({ jour: j, s, r }); }
  return L;
}
/**
 * E = état complet, ctx = 'date|moment', plus = recettes de la bibliothèque en plus des nôtres, sauf = identifiants déjà montrés.
 * Rend [{ r, v, raison: { type, i?, r?, jour? } }], du plus indiqué au moins indiqué, variés entre eux.
 */
export function recommander(E, { maison, gens, ctx, auj, n = 3, sauf = [], biblio = [], repos = 10 }) {
  const [jour, s] = ctx.split('|'), V = chez(E, maison), S = semaineDe(V, E, jour, ctx), deja = new Set([...sauf, ...Object.values(E.recs).map(r => r.src).filter(Boolean)]), A = avisRetenus(E, gens).filter(a => a.v > 0);
  const tout = recettes(E), w = poids([...tout, ...biblio]), note = noteur(E, gens), v = vus(E, jour), stock = {}, ailleurs = {}, prots = {}, pays = {};
  for (const p of Object.values(V.pan)) if (p.q > 0 && p.exp >= jour && !(p.de > jour)) stock[p.i] = p.exp < (stock[p.i] || '9') ? p.exp : stock[p.i];
  for (const x of S) { const p = principal(x.r); if (p) prots[p] = (prots[p] || 0) + 1; if (x.r.pays) pays[x.r.pays] = 1; for (const [i] of x.r.i) if (!CREDIT.includes(i) && frais(E, i)) ailleurs[i] ??= x.jour; }
  const proches = S.filter(x => Math.abs(ecart(x.jour, jour)) <= 1), max = limite(V, ctx);
  const juger = r => {
    const utiles = r.i.map(x => x[0]).filter(i => !CREDIT.includes(i)), chezNous = utiles.filter(i => stock[i]), presses = chezNous.filter(i => ecart(jour, stock[i]) <= 4), reste = utiles.filter(i => !stock[i] && ailleurs[i]), p = principal(r), g = note(r);
    const aime = A.length && g > .15 ? A.map(a => ({ a, x: a.r === r.id ? 1.2 : ressemblance(r, a.x, w) })).sort((a, b) => b.x - a.x)[0].a : null;
    const pts = { frigo: utiles.length ? chezNous.length / utiles.length + presses.length * .5 : 0, gouts: Math.max(-2, Math.min(1.5, g)), partage: Math.min(.7, reste.length * .3), varie: S.length > 2 && p && !prots[p] ? .3 : 0, pays: r.pays && S.length && !pays[r.pays] ? .15 : 0 };
    let t = Object.values(pts).reduce((a, b) => a + b, 0); if (p) t -= .35 * (prots[p] || 0) + (proches.some(x => principal(x.r) === p) ? .5 : 0);
    t -= 1.2 * Math.max(0, ...proches.map(x => ressemblance(r, x.r, w))); t += envieDeCuisiner(V, ctx, r); if (r.acc) t -= 3;
    /* Une recette de la bibliothèque dont la liste de courses serait incomplète passe après les nôtres. */
    if (r.src) t -= .15 + .12 * (r.x?.length || 0);
    const type = ['frigo', 'gouts', 'partage', 'varie', 'pays'].filter(k => pts[k] > 0 && (k !== 'gouts' || aime)).sort((a, b) => pts[b] - pts[a])[0];
    const raison = { frigo: () => ({ type: 'frigo', i: [...new Set([...presses, ...chezNous])].slice(0, 3) }), gouts: () => ({ type: 'gouts', r: aime.r }), partage: () => ({ type: 'partage', i: reste.slice(0, 1), jour: ailleurs[reste[0]] }), varie: () => ({ type: 'varie', i: [r.i.map(x => x[0]).find(x => PROTEINES.includes(x))] }), pays: () => ({ type: 'pays' }) }[type]?.() || { type: r.t <= 25 ? 'rapide' : 'idee' };
    return { r, t, raison };
  };
  /* La base ne montre jamais deux fois la même idée tant qu'il en reste ; quand tout est passé, à l'appelant de recommencer. */
  const L = [...tout, ...biblio].filter(r => convient(r, s) && r.t <= max && faisable(V, r) && !deja.has(r.id) && !(v[r.id] < repos)).map(r => ({ r, v: table(E, gens, r, jour).v })).filter(x => x.v !== 'non').map(x => ({ ...juger(x.r), v: x.v })).filter(x => x.t > -4), choisies = [];
  const suivantes = P => { const M = [...P]; while (choisies.length < n && M.length) { const proche = x => Math.max(0, ...choisies.map(c => ressemblance(c.r, x.r, w) + (principal(c.r) && principal(c.r) === principal(x.r) ? .4 : 0))); M.sort((a, b) => (b.t - proche(b)) - (a.t - proche(a)) || (a.r.id < b.r.id ? -1 : 1)); choisies.push(M.shift()); } };
  suivantes(L.filter(x => x.v === 'ok')); if (choisies.length < n) suivantes(L.filter(x => x.v !== 'ok'));
  return choisies.map(({ r, v: x, raison }) => ({ r, v: x, raison }));
}
