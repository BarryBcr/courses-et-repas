/**
 * Compléter la semaine de façon cohérente : des plats qui se partagent les mêmes achats à quelques jours d'écart, pour une liste courte et rien à jeter. Et selon le temps qu'on a : vite quand on est pressé, un vrai plat quand on a le temps, et de temps en temps le reste de la veille au lieu de cuisiner.
 * Jamais un plat interdit ou à vérifier pour un convive. Fonction pure : le hasard vient de l'appelant.
 */
import { ingredient } from './ingredients.js';
import { faisable } from './materiel.js';
import { principal } from './recommander.js';
import { MOMENTS, avecReserves, recette } from './calcul.js';
import { ecart, plus } from './dates.js';
import { idees } from './gouts.js';
import { chez } from './maisons.js';
import { avant, tropVieux } from './restes.js';
import { envieDeCuisiner, limite, mesure, temps } from './rythme.js';
import { table } from './regimes.js';

/** Au plus trois restes par semaine, jamais deux jours de suite : au-delà, on a l'impression de remanger toujours la même chose. */
const RESTES_MAX = 3, PLAT = 25;
/* Toujours là, ou acheté pour des semaines : les partager ne raccourcit pas la liste. */
const FOND = ['ail', 'oignon', 'huile', 'cumin', 'paprika', 'thym', 'laurier', 'origan', 'sucre', 'farine'];
/**
 * Ce que ce plat change à la liste : + quand ses ingrédients sont déjà à la maison ou déjà achetés pour un repas proche, - pour chaque nouvel article.
 * « Proche » = tant que le produit frais tient, une semaine au plus. Le même plat principal trois fois, ou deux repas de suite, reste freiné : cohérent ne veut pas dire monotone.
 */
function coherence(E, V, repas, r, jour, chezNous) {
  let deja = 0, neuf = 0; const L = r.i.map(x => x[0]).filter(i => !FOND.includes(i) && ingredient(E, i));
  for (const i of L) if (chezNous.has(i) || repas.some(x => Math.abs(ecart(x.jour, jour)) <= Math.min(7, ingredient(E, i).garde) && x.r.i.some(y => y[0] === i))) deja++; else neuf++;
  const p = principal(r), memes = p ? repas.filter(x => principal(x.r) === p) : []; return (L.length ? deja / L.length : 0) * 1.1 - neuf * .16 - (memes.length >= 2 ? .5 * (memes.length - 1) : 0) - (memes.some(x => Math.abs(ecart(x.jour, jour)) < 1) ? .7 : memes.some(x => Math.abs(ecart(x.jour, jour)) === 1) ? .25 : 0);
}
/**
 * Pour réajuster (reajuster.js) : `seulement` = créneaux à remplir, `actuel(k)` = plat qui y était, gardé à égalité, `reserves` = ce qu'on a déjà passe avant tout, recompté après chaque repas posé.
 * E = état complet. gens(jour) = convives. Rend { ops (clés de la maison, sans préfixe), vides, restes }. */
export function completer(E, { maison, lundi, auj, gens, alea = Math.random, restes = true, coherent = true, seulement, actuel, reserves }) {
  const essai = { ...E, plan: { ...E.plan } }, V = chez(E, maison), ops = [], faire = () => new Map(avecReserves(reserves ? chez(essai, maison) : V, auj).map(x => [x.r.id, x])), POIDS = reserves ? 2.5 : 1; let vides = 0, dispo = faire();
  const enReserve = r => { const x = dispo.get(r.id); return x ? x.part * POIDS + (reserves ? Math.min(2, x.urgents.length) * .7 : 0) : 0; };
  const lire = v => essai.plan[`${maison}~${v}`], poser = (v, e) => { ops.push(['plan', v, e]); essai.plan[`${maison}~${v}`] = e; };
  const jours = Array.from({ length: 7 }, (_, i) => plus(lundi, i)), dejaReste = j => MOMENTS.some(s => lire(`${j}|${s}`)?.de); let n = jours.reduce((a, j) => a + MOMENTS.filter(s => lire(`${j}|${s}`)?.de).length, 0);
  const chezNous = new Set(Object.values(V.pan).filter(p => p.q > 0 && p.exp >= auj).map(p => p.i)), prevus = () => jours.flatMap(j => MOMENTS.map(s => ({ jour: j, k: `${j}|${s}`, e: lire(`${j}|${s}`) }))).filter(x => x.e && !x.e.de && !(essai.fait[`${maison}~${x.k}`]?.e === 2)).map(x => ({ jour: x.jour, r: recette(E, x.e.r) })).filter(x => x.r);
  for (const jour of jours) for (const s of MOMENTS) {
    const v = `${jour}|${s}`, deja = lire(v), G = gens(jour); if (jour < auj || (seulement && !seulement.has(v)) || (deja && (deja.de || recette(E, deja.r)))) continue;
    /* Un plat déjà cuisiné ou annulé ne donne plus de reste. Pressé : le plat du soir d'avant, s'il a été cuisiné en ayant le temps. Un repas marqué pressé exprès passe avant la règle des trois restes. */
    const de = `${plus(jour, -1)}|d`, o = lire(de), r0 = o && !o.de && ![1, 2].includes(essai.fait[`${maison}~${de}`]?.e) && recette(E, o.r), expres = V.rythme[v] === 1;
    if (restes && s !== 'm' && temps(V, v) === 1 && r0 && de.slice(0, 10) >= auj && avant(de, v) && !tropVieux(v, de, mesure(V, 'garde')) && temps(V, de) === 3 && r0.t >= PLAT && (expres || (n < RESTES_MAX && !dejaReste(plus(jour, -1)) && !dejaReste(jour))) && table(E, G, r0, jour).v === 'ok') { poser(v, { r: o.r, de }); n++; continue; }
    const autres = prevus(); let r; for (const repos of [10, 6, 3, 1]) if ([r] = idees(essai, { gens: G, jour, moment: s, n: 1, repos, max: limite(V, v), peut: x => faisable(V, x), bonus: x => enReserve(x) + (actuel?.(v) === x.id ? .4 : 0) + envieDeCuisiner(V, v, x) + (coherent ? coherence(E, V, autres, x, jour, chezNous) : 0) + alea() * .6 }), r) break;
    if (r) { poser(v, { r: r.id }); if (reserves) dispo = faire(); } else vides++;
  }
  const fois = {}; for (const x of prevus()) for (const i of new Set(x.r.i.map(y => y[0]))) if (!FOND.includes(i)) fois[i] = (fois[i] || 0) + 1;
  return { ops, vides, restes: ops.filter(o => o[2].de).length, partages: Object.values(fois).filter(n => n > 1).length };
}
