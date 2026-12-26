/**
 * Le temps qu'on a pour cuisiner, repas par repas. `rythme` est propre à une maison :
 *   '1|l' (jour de la semaine, 0 = dimanche, et moment) = habitude ; '2026-12-28|d' = ce repas-là seulement ; 1 pressé, 2 normal, 3 j'ai le temps
 *   'presse' et 'normal' = minutes maximum de ces deux temps ; 'garde' = jours où un reste se garde au frais ; 'long' = minutes au-delà desquelles un plat attend le week-end
 *   'heure_l' et 'heure_d' = heure à laquelle on mange le midi et le soir, en minutes depuis minuit
 */
import { jourSemaine } from './dates.js';

export const TEMPS = [1, 2, 3];
/** Au départ : vite le matin et le midi, sans limite le soir. Tout se change dans « Notre rythme ». */
const DEPART = { m: 1, l: 1, g: 1, c: 3, d: 3 }, MESURES = { presse: 20, normal: 45, garde: 2, long: 90, heure_l: 750, heure_d: 1170 };
export const mesure = (V, k) => V.rythme[k] ?? MESURES[k];
export const habitude = (V, j, s) => V.rythme[`${j}|${s}`] ?? DEPART[s];
/** Temps d'un repas, V = état d'une maison, ctx = 'date|moment'. */
export const temps = (V, ctx) => V.rythme[ctx] ?? habitude(V, jourSemaine(ctx.slice(0, 10)), ctx.slice(11));
export const minutesDe = (V, x) => x === 1 ? mesure(V, 'presse') : x === 2 ? mesure(V, 'normal') : Infinity;
/** Durée maximum d'un plat pour ce repas, en minutes ; Infinity = sans limite. */
export const limite = (V, ctx) => minutesDe(V, temps(V, ctx));
/** Un soir où on a le temps appelle un vrai plat, pas un sandwich (jusqu'à 0,5). Mais « sans limite » ne veut pas dire quatre heures de bouillon un mardi : un plat plus long que `long` minutes attend le week-end, ou un soir marqué exprès « j'ai le temps ». Il reste toujours choisissable. */
export const envieDeCuisiner = (V, ctx, r) => 'ld'.includes(ctx[11]) && r.t > mesure(V, 'long') && V.rythme[ctx] !== 3 && ![0, 6].includes(jourSemaine(ctx.slice(0, 10))) ? -2 : temps(V, ctx) === 3 && 'dc'.includes(ctx[11]) ? Math.min(.5, Math.max(0, (r.t - 20) / 80)) : 0;
/** Change une habitude, un repas ou une mesure ; revenir au réglage de départ n'écrit rien. Sauf « j'ai le temps » pour un jour précis : même quand c'est déjà l'habitude, le dire exprès ouvre la porte aux plats longs. */
export function regler(V, k, x) { const [j, s] = k.split('|'), base = !s ? MESURES[k] : j.length === 1 ? DEPART[s] : habitude(V, jourSemaine(j), s); return ['rythme', k, x === base && !(s && j.length > 1 && x === 3) ? null : x]; }

/** Bornes d'une heure de repas : le midi finit avant que le soir commence, sinon « le prochain repas » n'aurait plus de sens. */
export const HEURES = { heure_l: [600, 959], heure_d: [960, 1439] };
/** Réchauffer un reste, en minutes. */
export const RECHAUFFER = 10;
/** Quand on mange (`repas`) et quand s'y mettre (`debut`), en minutes depuis minuit ; null pour un moment sans heure fixe. Un plat plus long que la journée commence à minuit, jamais la veille. */
export function horaire(V, s, duree, reste) { if (!'ld'.includes(s)) return null; const repas = mesure(V, `heure_${s}`), t = reste ? RECHAUFFER : duree; return { repas, duree: t, debut: Math.max(0, repas - t) }; }
/** Heure où chaque repas est derrière nous, en minutes. */
export function fins(V) { const midi = mesure(V, 'heure_l'); return { m: Math.min(630, midi), l: midi + 90, g: 1080, d: 1440 }; }
/** Prochain repas prévu ce jour-là, à cette heure (minutes depuis minuit), ou null. Un repas reste « prochain » pendant qu'on le mange ; personne à table, rien à annoncer. */
export function prochain(V, jour, heure) {
  const fin = fins(V); return ['m', 'l', 'g', 'd'].map(s => `${jour}|${s}`).find(k => V.plan[k]?.p > 0 && !V.plan[k].non && heure < fin[k.slice(11)]) || null;
}
