/**
 * L'écran des repas de la semaine : jour par jour ou d'un coup d'œil, avec le temps de cuisine, les restes et les moments en plus.
 * On change de semaine en glissant à gauche ou à droite (balayer.js) ou par les flèches.
 */
import * as C from '/partage/calcul.js';
import { ecart, jourSemaine, plus } from '/partage/dates.js';
import { presents } from '/partage/maisons.js';
import { EN_PLUS, TOUS, avant, cibles, garder, parOrdre, restesDe, tropVieux } from '/partage/restes.js';
import { MATERIEL, possede, renseigne } from '/partage/materiel.js';
import { HEURES, TEMPS, habitude, limite, mesure, minutesDe, regler, temps } from '/partage/rythme.js';
import { completer } from '/partage/semaine.js';
import { A, jouer, redessiner } from './actions.js';
import { F, V, noms } from './ecrans.js';
import { D, S, blocs, saisir, section } from './fenetres.js';
import { marque, reajustable } from './suivi.js';
import { E, N, P, auj, maison, sem, vue } from './noyau.js';
import { $, ERRZ, bas, bouton, cap, champ, coeur, dp, dt, esc, fenetre, ic, mal, nm, nombre, photo, seg, t, toast, tempsDit } from './outils.js';
import { bilan, convives, etiquette } from './verdicts.js';

export const SEMAINES = 3;
const R = id => C.recette(N.E, id), jours = () => [0, 1, 2, 3, 4, 5, 6].map(i => plus(sem(), i));
const quand = k => `${dt(k.slice(0, 10), { weekday: 'long' })} ${bas(t(k.slice(11)))}`, portions = n => `${n} ${t(n > 1 ? 'portionsN' : 'portion1')}`;
const minutes = x => minutesDe(E(), x) === Infinity ? t('ryFree') : `${minutesDe(E(), x)} ${t('min')}`;
/** « 20 min max », ou rien quand on a tout son temps. */
const dit = v => limite(E(), v) === Infinity ? '' : `${limite(E(), v)} ${t('min')} max`;
/** Ce que ce repas a de particulier : un reste, ou un plat cuisiné aussi pour plus tard. */
function lien(v) {
  const e = E().plan[v]; if (e?.reste) return `${ic(e.gel ? 'snowflake' : 'arrow-bend-down-right')} ${t('leftoverOf')} ${quand(e.de)}`;
  const L = restesDe(E().plan, v); return L.length ? `${ic('cooking-pot')} ${t('cookFor')} ${portions(e.n)}, ${t('keptFor')} ${L.map(quand).join(', ')}` : v.endsWith('c') ? `<span class="w">${t('noTarget')}</span>` : '';
}
const flechete = () => { const w = vue.w, D = jours(), nom = w < 2 ? t(`w${w}`) : `${t('weekOf')} ${dt(D[0], { day: 'numeric', month: 'long' })}`, f = (n, i, l) => `<button data-a="w" data-v="${n}" aria-label="${t(l)}" ${n < 0 || n > SEMAINES ? 'disabled' : ''}>${ic(i)}</button>`;
  return `<div class="semnav">${f(w - 1, 'caret-left', 'prevWeek')}<span role="status"><b>${nom}</b><small>${dt(D[0], { day: 'numeric', month: 'short' })} – ${dt(D[6], { day: 'numeric', month: 'short' })}</small></span>${f(w + 1, 'caret-right', 'nextWeek')}</div>`; };

Object.assign(V, {
  plan() {
    const J = jours(), a = auj(), d = J.includes(vue.jour) && vue.jour >= a ? vue.jour : J.find(x => x >= a);
    const tete = `${renseigne(E()) ? '' : `<button class="line rap" data-a="materiel">${ic('cooking-pot')}<span><b>${t('askKitchen')}</b><small>${t('askKitchenNote')}</small></span>${ic('caret-right')}</button>`}${flechete()}<div class="esp">${seg('vuesem', [['jour', t('byDay')], ['tout', t('wholeWeek')]], P.vue)}</div>`, bas1 = `<div class="btns">${reajustable() ? bouton('reajuster', t('adjustWeek'), { i: 'arrows-clockwise' }) : ''}${bouton('fill', t('fill'), { i: 'magic-wand', alt: 1 })}<div class="two">${bouton('rythme', t('ourRhythm'), { i: 'clock', alt: 1 })}${bouton('ia', t('talkIA'), { i: 'sparkle', alt: 1 })}</div></div>`;
    if (P.vue === 'tout') return `<div class="balaie">${tete}${V.semaine(J, a)}<p class="hint">${t('dragHint')}</p>${bas1}</div>`;
    const S1 = TOUS.filter(s => C.MOMENTS.includes(s) || R(E().plan[`${d}|${s}`]?.r)), manquants = EN_PLUS.filter(s => !S1.includes(s));
    return `<div class="balaie">${tete}<div class="days">${J.map(x => `<button data-a="day" data-v="${x}" data-gj="${x}" aria-pressed="${x === d}" ${x < a ? 'disabled' : ''} aria-label="${dt(x, { weekday: 'long', day: 'numeric', month: 'long' })}">${dt(x, { weekday: 'short' }).slice(0, 3)}<b>${+x.slice(8)}</b><em>${C.MOMENTS.map(s => `<i class="${R(E().plan[`${x}|${s}`]?.r) ? 'on' : ''}"></i>`).join('')}</em></button>`).join('')}</div>
    ${V.table(d)}${S1.map(s => V.repas(`${d}|${s}`)).join('')}
    <div class="chips large esp">${manquants.map(s => `<button data-a="pick" data-v="${d}|${s}" data-g="${d}|${s}">${ic('plus')} ${t(s)}</button>`).join('')}</div>
    ${S1.some(s => R(E().plan[`${d}|${s}`]?.r)) ? `<p class="hint">${t('dragHint')}</p>` : ''}<div class="btns">${bouton('journee', t('ideasDay'), { i: 'arrows-clockwise', v: d })}</div>${bas1}</div>`;
  },
  /** Un repas en grand, ou sa case libre. */
  repas(v) {
    const [d, s] = v.split('|'), e = E().plan[v], r = e && R(e.r), l = r && lien(v), max = dit(v);
    return r ? `<button class="meal plein" data-a="meal" data-v="${v}" data-g="${v}">${photo(r)}<small>${t(s)}${marque(v)}</small><span${e.non ? ' class="annule"' : ''}>${esc(nm(r.n))}${coeur(r)}</span><small>${e.reste ? t('nothingToCook') : `${r.t > limite(E(), v) ? `<span class="w">${tempsDit(r.t)}, ${t('overTime')}</span>` : `${tempsDit(r.t)}`}`}${s === 'c' ? '' : `, ${e.p ? `${e.p} ${t(e.p > 1 ? 'eaters' : 'eater')}` : t('nobody')}`}</small>${l ? `<small class="lie">${l}</small>` : ''}${etiquette(r, d)}</button>`
      : `<button class="slot" data-a="pick" data-v="${v}" data-g="${v}">${ic('plus')}<span><small>${t(s)}${max ? `, ${max}` : ''}</small>${t('choose')}</span></button>`;
  },
  /** Sept jours d'un coup d'œil. Les jours passés sont repliés : ils prenaient toute la place en fin de semaine. */
  semaine(J, a) {
    const passes = J.filter(x => x < a), vus = F.passes ? J : J.filter(x => x >= a);
    const petite = (x, s, large) => { const v = `${x}|${s}`, e = E().plan[v], r = e && R(e.r), v1 = r && bilan(r, x).v; return r ? `<button class="c${x < a ? ' passe' : ' plein'}${e.reste ? ' reste1' : ''}${large ? ' large' : ''}" data-a="meal" data-v="${v}" ${x < a ? '' : `data-g="${v}"`}>${photo(r)}<span${e.non ? ' class="annule"' : ''}>${marque(v)}${v1 !== 'ok' ? `${ic('warning-circle')} ` : ''}${e.reste ? `<em>${ic(e.gel ? 'snowflake' : 'arrow-bend-down-right')} ${t('leftover')}</em> ` : large ? `<em>${t(s)}</em> ` : ''}${esc(nm(r.n))}</span></button>` : `<button class="c vide" data-a="pick" data-v="${v}" data-g="${v}" ${x < a ? 'disabled' : ''} aria-label="${dt(x, { weekday: 'long' })}, ${t(s)}, ${t('choose')}">${ic('plus')}${x >= a && dit(v) ? `<small>${limite(E(), v)} ${t('min')}</small>` : ''}</button>`; };
    return `${passes.length ? `<button class="line rap" data-a="passes" aria-expanded="${!!F.passes}">${ic('clock-counter-clockwise')}<span><b>${t('pastDays')}</b><small>${passes.map(x => dt(x, { weekday: 'short' })).join(', ')}</small></span>${ic(F.passes ? 'caret-up' : 'caret-down')}</button>` : ''}<div class="grille"><span></span>${C.MOMENTS.map(s => `<small>${t(s)}</small>`).join('')}${vus.map(x => `<button class="j${x === a ? ' auj' : ''}" data-a="voirjour" data-v="${x}" ${x < a ? 'disabled' : ''} aria-label="${dt(x, { weekday: 'long', day: 'numeric', month: 'long' })}">${dt(x, { weekday: 'short' }).slice(0, 3)}<b>${+x.slice(8)}</b></button>${C.MOMENTS.map(s => petite(x, s)).join('')}${EN_PLUS.filter(s => R(E().plan[`${x}|${s}`]?.r)).map(s => petite(x, s, 1)).join('')}`).join('')}</div>`;
  },
  /** Qui mange ici ce jour-là : c'est ce nombre qui fait les quantités. */
  table(d) { const L = presents(N.E, maison(), d); return `<button class="line rap" data-a="sejour" data-v="${d}">${ic('users')}<span><b>${L.length ? noms(L) : t('nobody')}</b><small>${t('atTable')}</small></span><span class="link fin">${t('edit')}</span></button>`; },
});

/** En haut du choix d'un repas : le temps qu'on a, et les plats d'avant dont on peut garder. */
blocs.temps = function tempsEtRestes(ctx) {
  const [jour, s] = ctx.split('|'), x = temps(E(), ctx), G = mesure(E(), 'garde'), L = s === 'c' ? [] : Object.keys(E().plan).filter(k => { const e = E().plan[k]; return !e.reste && k >= `${auj()}|` && avant(k, ctx) && ecart(k.slice(0, 10), jour) <= G && R(e.r)?.s !== 'm' && k.slice(11) !== 'm'; }).sort(parOrdre).reverse().slice(0, 4);
  return `<h3>${t('timeHere')}</h3>${seg('temps', TEMPS.map(y => [y, `${t(`ry${y}`)}<small>${minutes(y)}</small>`]), x)}${L.length ? `<h3>${t('eatAgain')}</h3>${L.map(k => { const r = R(E().plan[k].r); return `<button class="pick" data-a="remanger" data-v="${k}">${photo(r)}<span>${esc(nm(r.n))}<small>${t('leftoverOf')} ${quand(k)}</small>${etiquette(r, jour)}</span>${ic('arrow-bend-down-right')}</button>`; }).join('')}` : ''}`;
}
/** Dans la fiche d'un repas prévu : ce qu'on en garde, ou d'où vient ce reste. */
blocs.restes = function blocRestes(ctx) {
  const e = E().plan[ctx]; if (!e) return ''; const L = restesDe(E().plan, ctx);
  if (e.reste) return `<div class="bloc"><p class="txt"><b>${t('leftoverOf')} ${quand(e.de)}</b></p><p class="hint">${t(e.gel ? 'leftGel' : 'leftNote')}</p><div class="btns"><div class="two">${bouton('meal', t('seeSource'), { v: e.de, alt: 1 })}${bouton('cuisiner', t('cookFresh'), { v: ctx, alt: 1 })}</div></div></div>`;
  return ctx.slice(0, 10) >= auj() ? `<div class="bloc">${L.length ? `<p class="txt"><b>${t('cookFor')} ${portions(e.n)}</b></p><p class="hint">${t('keptFor')} ${L.map(quand).join(', ')}.</p>` : ''}<div class="btns">${bouton('garder', t(L.length ? 'changeKeep' : 'keepSome'), { i: 'arrow-bend-down-right', v: ctx, alt: 1 })}</div></div>` : '';
}
const hhmm = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`, lireHeure = id => { const [h, m] = $(id).value.split(':').map(Number); return h * 60 + m; };
const TOUR = { 1: 2, 2: 3, 3: 1 }, LIEUX = [1, 2, 3, 4, 5, 6, 0];
Object.assign(D, {
  /** Pour quels repas garder de ce plat : on coche, les quantités suivent. */
  garder(de) {
    const r = R(E().plan[de]?.r); if (!r) return $('dlg').close(); saisir({ garde: de }); const G = mesure(E(), 'garde'), L = cibles(de).filter(k => k.slice(0, 10) >= auj() && (!k.endsWith('g') || E().plan[k]) && (!k.endsWith('m') || !r.s || r.s.includes('m') || E().plan[k]?.de === de)), n = E().plan[de].n ?? E().plan[de].p;
    fenetre(t('keepFor'), `<p class="txt">${esc(nm(r.n))}${dp()}<b>${n ? `${t('cookFor').toLowerCase()} ${portions(n)}` : t('noTarget')}</b></p><p class="hint">${t('keepNote').replace('{n}', G)}</p>${L.map(k => { const e = E().plan[k], on = e?.de === de && e.reste, o = e && R(e.r); return `<button class="line" data-a="gardepour" data-v="${k}" role="checkbox" aria-checked="${!!on}"><span><b>${cap(quand(k))}</b><br><small>${on ? (e.gel ? `${ic('snowflake')} ${t('frozenLeft')}` : t('leftover')) : o ? `${t('replaceIt')} ${esc(nm(o.n))}` : t('free')}${!on && tropVieux(k, de, G) ? `, ${ic('snowflake')} ${t('toFreeze').toLowerCase()}` : ''}</small></span>${ic(on ? 'check-circle' : 'circle', on)}</button>`; }).join('')}<div class="btns">${bouton('close', t('finish'))}</div>`, 1);
  },
  /** Ce qu'on a pour cuisiner ici : écarte des idées, de la semaine et de ChatGPT ce qu'on ne peut pas cuire. */
  materiel() { fenetre(t('ourKitchen'), `<p class="hint">${t('kitchenNote')}</p>${MATERIEL.map(k => { const on = possede(E(), k); return `<button class="line" data-a="equip" data-v="${k}" role="checkbox" aria-checked="${on}"><b>${t(`eq_${k}`)}</b>${ic(on ? 'check-circle' : 'circle', on)}</button>`; }).join('')}<div class="btns">${bouton('cuisineok', t('finish'))}</div>`, 1); },
  /** Nos habitudes : combien de temps on a, jour par jour. */
  rythme() {
    fenetre(t('ourRhythm'), `<p class="hint">${t('rhythmNote')}</p><div class="grille ry"><span></span>${C.MOMENTS.map(s => `<small>${t(s)}</small>`).join('')}${LIEUX.map(j => { const x0 = plus('2026-12-27', j), nom = dt(x0, { weekday: 'long' }); return `<span class="j">${dt(x0, { weekday: 'short' }).slice(0, 3)}</span>${C.MOMENTS.map(s => { const x = habitude(E(), j, s); return `<button class="t${x}" data-a="habitude" data-v="${j}|${s}" aria-label="${nom}, ${t(s)}, ${t(`ry${x}`)}">${t(`ry${x}`)}</button>`; }).join('')}`; }).join('')}</div>
    <div class="btns">${bouton('materiel', t('ourKitchen'), { i: 'cooking-pot', alt: 1 })}</div>${section(t('durations'), `<div class="two">${champ(`${t('ry1')} (${t('min')} max)`, 'fpr', mesure(E(), 'presse'), 'inputmode="numeric"')}${champ(`${t('ry2')} (${t('min')} max)`, 'fno', mesure(E(), 'normal'), 'inputmode="numeric"')}</div>${champ(t('keepDays'), 'fga', mesure(E(), 'garde'), 'inputmode="numeric"')}<p class="hint">${t('keepDaysNote')}</p>${champ(t('longFrom'), 'flo', mesure(E(), 'long'), 'inputmode="numeric"')}<p class="hint">${t('longNote')}</p><div class="two">${champ(t('cuLunchAt'), 'fhl', hhmm(mesure(E(), 'heure_l')), 'type="time"')}${champ(t('cuDinnerAt'), 'fhd', hhmm(mesure(E(), 'heure_d')), 'type="time"')}</div><p class="hint">${t('cuHoursNote')}</p>${ERRZ}<div class="btns">${bouton('saverythme', t('save'))}</div>`)}`, 1);
  },
});
Object.assign(A, {
  w(v) { vue.w = Math.min(SEMAINES, Math.max(0, +v)); vue.jour = null; redessiner(true); },
  passes() { F.passes = !F.passes; redessiner(true); },
  /** Glissement horizontal : la semaine suivante ou précédente ; jour par jour, le jour d'à côté. false = on est au bout. */
  tourner(n) {
    if (P.vue === 'tout') { const w = vue.w + n; if (w < 0 || w > SEMAINES) return false; vue.w = w; vue.jour = null; redessiner(true); return true; }
    const J = jours(), d = plus(J.includes(vue.jour) && vue.jour >= auj() ? vue.jour : J.find(x => x >= auj()), n); if (d < auj() || (!J.includes(d) && n > 0 && vue.w >= SEMAINES)) return false; if (!J.includes(d)) vue.w += n; vue.jour = d; redessiner(true); return true;
  },
  fill() {
    const { ops, vides, restes, partages } = completer(N.E, { maison: maison(), lundi: sem(), auj: auj(), gens: convives }), fin = [t('filled'), restes && `${restes} ${t(restes > 1 ? 'leftN' : 'left1')}`, partages > 1 && `${partages} ${t('sharedBuys')}`, vides && t('someEmpty')].filter(Boolean).join('. ');
    if (ops.length) jouer(ops, fin); else if (vides) toast(t('someEmpty')); else toast(t('weekFull'));
  },
  temps(v) { jouer([regler(E(), S.ctx, +v)], '', { ouvert: 1 }); D.choisir(S.ctx); },
  remanger(k) { const ops = garder(E(), k, S.ctx, mesure(E(), 'garde')); if (ops.length) jouer(ops, `${t('cookFor')} ${portions((E().plan[k].n ?? E().plan[k].p) + (E().plan[S.ctx]?.p ?? convives(S.ctx.slice(0, 10)).length))}`); },
  garder(v) { F.remplaces = {}; D.garder(v); },
  /** Cocher remplace le repas prévu ; décocher tout de suite après le remet. */
  gardepour(k) {
    const e = E().plan[k], retire = e?.de === S.garde, remis = retire && F.remplaces?.[k], ops = remis ? [['plan', k, remis]] : garder(E(), S.garde, k, mesure(E(), 'garde'));
    F.remplaces ??= {}; if (retire) delete F.remplaces[k]; else if (e && !e.reste) F.remplaces[k] = { r: e.r, ...(e.auto ? {} : { p: e.p }) }; jouer(ops, '', { ouvert: 1 }); D.garder(S.garde);
  },
  /** Ce repas ne vient plus d'un reste : il se cuisine pour lui seul. */
  cuisiner(k) { const { r, p, auto } = E().plan[k]; jouer([['plan', k, { r, ...(auto ? {} : { p }) }]], '', { ouvert: 1 }); A.meal(k); },
  rythme: () => D.rythme(), materiel: () => D.materiel(), equip(k) { jouer([['equip', k, possede(E(), k) ? 2 : 1]], '', { ouvert: 1 }); D.materiel(); },
  /** Valider sans rien changer compte comme une réponse : la question ne revient plus. */
  cuisineok() { jouer(renseigne(E()) ? [] : [['equip', 'plaque', 1]], t('saved')); },
  habitude(k) { const [j, s] = k.split('|'); jouer([regler(E(), k, TOUR[habitude(E(), +j, s)])], '', { ouvert: 1 }); D.rythme(); },
  saverythme() { const p = Math.round(nombre('fpr')), n = Math.round(nombre('fno')), g = Math.round(nombre('fga')), lo = Math.round(nombre('flo')), h = { heure_l: lireHeure('fhl'), heure_d: lireHeure('fhd') }; if (Object.entries(HEURES).some(([k, [a, b]]) => !(h[k] >= a && h[k] <= b))) return mal('cuBadHour'); if (!(p >= 5 && p <= 240 && n >= p && n <= 240 && g >= 0 && g <= 7 && lo >= 5 && lo <= 600)) return mal('bad'); jouer([['presse', p], ['normal', n], ['garde', g], ['long', lo], ...Object.entries(h)].map(([k, x]) => regler(E(), k, x)), t('saved')); },
});
