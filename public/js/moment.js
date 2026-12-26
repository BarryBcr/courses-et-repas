/** Où en sont les courses sur ce téléphone. À part de courses.js : ecrans.js et actions.js le lisent, et courses.js les importe déjà (sinon import circulaire, page blanche). */
import { ecart } from '/partage/dates.js';
import { N, P, auj, garderPref } from './noyau.js';

/** Des courses oubliées ouvertes la veille se ferment seules : la liste, elle, n'a pas bougé. */
export const enCourses = () => !!P.courses && P.courses.d === auj();
export const changer = v => { if (v) P.courses = v; else delete P.courses; garderPref(); };
/** Dépense et articles des courses qu'on vient de finir, si elles existent encore (« Annuler » les efface). */
export const rangees = () => { const r = P.rangees; return r && Math.abs(ecart(r.d, auj())) <= 1 && (r.hist.some(h => N.E.hist[h]) || r.lots.some(l => N.E.pan[`${r.m}~${l}`])) ? { ...r, hist: r.hist.filter(h => N.E.hist[h]) } : null; };
