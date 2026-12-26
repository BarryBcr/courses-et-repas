/**
 * Où en est chaque repas (cuisiné, pas cuisiné, validé, reporté) et « Réajuster la semaine ». Les règles sont dans partage/suivi.js et partage/reajuster.js.
 * Ici on n'écrit que ce qu'on a dit du repas : c'est le serveur qui retire ou rend les réserves.
 */
import * as C from '/partage/calcul.js';
import { lundi, plus } from '/partage/dates.js';
import { chez, ranger } from '/partage/maisons.js';
import { changeables, reajuster } from '/partage/reajuster.js';
import { avant, convient } from '/partage/restes.js';
import { fins, mesure } from '/partage/rythme.js';
import { CUISINE, PAS_CUISINE, VALIDE, corrigeable, etatDe, marquer, orphelins, reporter, suivre } from '/partage/suivi.js';
import { appliquer } from '/partage/synchro.js';
import { A, jouer, repas } from './actions.js';
import { V } from './ecrans.js';
import { D, S, blocs, saisir } from './fenetres.js';
import { E, N, auj, maison, sem } from './noyau.js';
import { $, G, bas, bouton, cap, dp, dt, esc, fenetre, gn, ic, nm, photo, q, t, tempsDit, toast } from './outils.js';
import { convives } from './verdicts.js';

const R = id => C.recette(N.E, id), quand = k => `${k.slice(0, 10) === auj() ? bas(t('today')) : dt(k.slice(0, 10), { weekday: 'long' })}, ${bas(t(k.slice(11)))}`;
/** Premier repas qui n'est pas encore derrière nous. */
const maintenant = () => { const c = new Date, h = c.getHours() * 60 + c.getMinutes(), F = fins(E()), s = C.MOMENTS.find(x => h < F[x]); return s ? `${auj()}|${s}` : `${plus(auj(), 1)}|m`; };
/** Petite marque sur un repas, ou rien. */
export const marque = k => ({ cuit: `<em class="etat">${ic('check')}</em>`, non: `<em class="etat">${ic('x')}</em>`, valide: `<em class="etat">${ic('lock-simple')}</em>` })[etatDe(E(), k)] || '';

/* ---------- fiche d'un repas ---------- */
blocs.cuit = k => {
  const v = E(), e = v.plan[k]; if (!e || !R(e.r)) return ''; const x = etatDe(v, k), futur = k.slice(0, 10) > auj();
  const choix = (n, i, l, on) => `<button class="btn alt${on ? ' oui' : ''}" data-a="etat" data-v="${n}|${k}" aria-pressed="${on}">${ic(i, on)}<span>${t(l)}</span></button>`;
  const faits = corrigeable(v, k, auj()) ? `<div class="two">${choix(CUISINE, 'cooking-pot', e.de ? 'eaten' : 'cooked', x === 'cuit')}${choix(PAS_CUISINE, 'x', e.de ? 'notEaten' : 'notCooked', x === 'non')}</div><p class="hint">${t(x === 'cuit' ? 'stTaken' : x === 'non' ? 'stGiven' : k.slice(0, 10) < auj() ? 'stGuess' : 'stToday')}</p>` : '';
  const valide = !avant(k, maintenant()) && x !== 'cuit' && x !== 'non' ? choix(VALIDE, 'lock-simple', x === 'valide' ? 'kept' : 'validate', x === 'valide') : '';
  const report = !e.reste && x !== 'cuit' && (futur || corrigeable(v, k, auj())) ? bouton('reporter', t('postpone'), { i: 'calendar-blank', v: k, alt: 1 }) : '';
  return faits || valide || report ? `<div class="bloc">${faits}${valide && report ? `<div class="two">${valide}${report}</div>` : valide || report ? `<div class="btns">${valide}${report}</div>` : ''}${valide ? `<p class="hint">${t('validNote')}</p>` : ''}${x === 'non' ? `<div class="btns">${bouton('mangeautre', t('ateElse'), { i: 'bowl-food', v: k, alt: 1 })}</div>` : ''}</div>` : '';
};
/** Annule un repas à venir, ou dit qu'il n'a pas été cuisiné : montre ce qui risque de se perdre et propose quoi en faire. */
function et(k, r, ops, msg) {
  const X = Object.fromEntries(Object.entries(N.E).map(([c, v]) => [c, { ...v }])), m = maison(); jouer(ops, msg); appliquer(X, ranger(m, ops)); appliquer(X, ranger(m, suivre(chez(X, m), auj())));
  const L = r ? orphelins(chez(X, m), r, auj()) : [], l0 = lundi(auj()), l = [l0, plus(l0, 7)].find(x => changeables(E(), x, premier(x)).length); /* le dimanche soir, la suite est la semaine prochaine */
  if (!L.length && k.slice(0, 10) > auj()) return;
  saisir({ suite: k, plat: r?.id });
  fenetre(t('nowWhat'), `${L.length ? `<p class="txt">${t('atRisk')}</p>${L.map(x => `<div class="line"><span><b>${esc(gn(x.i))}</b><br><small>${t('until')} ${dt(x.exp, { weekday: 'long', day: 'numeric' })}</small></span><b class="num">${q(x.q, G(x.i).u)}</b></div>`).join('')}` : `<p class="txt">${t('noRisk')}</p>`}<div class="btns">${r ? bouton('reporterplat', t('postpone'), { i: 'calendar-blank', alt: 1 }) : ''}${l ? bouton('reajuster', t('adjustRest'), { i: 'arrows-clockwise', v: l }) : ''}${bouton('close', t('leaveIt'), { alt: 1 })}</div>`);
}
/* ---------- reporter ---------- */
D.reporter = (k, r) => {
  const L = [], v = E(), des = maintenant(); saisir({ report: k, plat: r.id }); for (let i = 0; i <= 7; i++) for (const s of C.MOMENTS) { const x = `${plus(auj(), i)}|${s}`; if (!avant(x, des) && avant(k, x) && (convient(r, s) || k.endsWith(s)) && !['cuit', 'valide'].includes(etatDe(v, x))) L.push(x); }
  fenetre(t('postponeTo'), `<p class="txt">${esc(nm(r.n))}</p>${L.map(x => { const o = v.plan[x] && R(v.plan[x].r); return `<button class="line" data-a="reporta" data-v="${x}"><span><b>${cap(quand(x))}</b><br><small>${o ? `${t('replaceIt')} ${esc(nm(o.n))}` : t('free')}</small></span>${ic(o ? 'arrows-clockwise' : 'plus')}</button>`; }).join('') || `<p class="hint">${t('noSlot')}</p>`}`);
};
/* ---------- réajuster ---------- */
const semaineVue = () => sem() > lundi(auj()) ? sem() : lundi(auj());
const premier = l => l > auj() ? `${l}|m` : maintenant();
/** Y a-t-il encore des repas à changer dans la semaine affichée ? */
export const reajustable = () => changeables(E(), semaineVue(), premier(semaineVue())).length > 0;
function calculerPropositions(alea) { const l = S.lundi; S.P = reajuster(N.E, { maison: maison(), lundi: l, auj: auj(), des: premier(l), gens: j => convives(j), alea }); S.choisis = S.P.groupes.map((_, i) => i); }
const utilise = r => { const v = E(), la = new Set(Object.values(v.pan).filter(b => b.q > 0 && b.exp >= auj()).map(b => b.i)); return r.i.map(x => x[0]).filter(i => la.has(i) && !['ail', 'oignon', 'huile', 'sucre', 'farine'].includes(i)).slice(0, 4); };
D.reajuster = garde => {
  const { P, choisis } = S, a = P.etat([]), b = P.etat(choisis), dire = L => L.length ? L.map(x => `${bas(gn(x.i))} ${q(x.q, G(x.i).u)}`).join(', ') : t('nothing'), nom = (e, k) => e.de ? `${t('leftover')}${dp()}${nm(R(e.r).n)}` : nm(R(e.r).n);
  const vers = (x, y) => x === y ? y : `${x} ${ic('arrow-right')} <b>${y}</b>`;
  fenetre(t('adjustWeek'), !P.groupes.length ? `<p class="txt">${t('adjustNone')}</p><p class="hint">${t('adjustNote')}</p>${a.perdus.length ? `<div class="line"><span>${t('mayWaste')}<br><small>${esc(dire(a.perdus))}</small></span></div>` : ''}<div class="btns">${bouton('close', t('finish'))}</div>`
    : `<p class="hint">${t('adjustNote')}</p><div class="line"><span>${t('toBuyMeals')}</span><span class="num vers">${vers(a.acheter.length, b.acheter.length)}</span></div><div class="line"><span>${t('mayWaste')}<br><small>${esc(dire(b.perdus))}</small></span><span class="num vers">${vers(a.perdus.length, b.perdus.length)}</span></div>
    ${P.groupes.map((L, i) => { const on = choisis.includes(i); return `<button class="pick prop" data-a="propose" data-v="${i}" role="checkbox" aria-checked="${on}">${photo(R(L[0].apres.r))}<span>${L.map(x => { const r = R(x.apres.r), U = x.apres.de ? [] : utilise(r); return `<small>${cap(quand(x.k))}</small><s>${esc(nom(x.avant, x.k))}</s>${P.impossibles[i] ? `<small class="alerte">${t('cantMake')}</small>` : ''}<b>${esc(nom(x.apres, x.k))}</b><small>${tempsDit(x.apres.de ? 10 : r.t)}${U.length ? `, ${t('usesHome')} ${U.map(y => esc(bas(gn(y)))).join(', ')}` : ''}</small>`; }).join('')}</span>${ic(on ? 'check-circle' : 'circle', on)}</button>`; }).join('')}
    <div class="btns">${choisis.length ? bouton('appliquerprop', `${t('applyN')} (${choisis.length})`) : ''}${bouton('autreprop', t('otherIdeas'), { i: 'arrows-clockwise', alt: 1 })}</div>`, garde);
};

/* ---------- accueil : « Cuisiné ? » ---------- */
/** Question à poser pour ce repas, ou null si on a déjà répondu ou s'il est trop tard pour corriger. */
export const aDemander = k => corrigeable(E(), k, auj()) && !['cuit', 'non'].includes(etatDe(E(), k));
export const question = k => `<div class="trois">${[['1', 'check', 'yes'], ['2', 'x', 'no']].map(([n, i, l]) => `<button class="mbtn" data-a="etat" data-v="${n}|${k}">${ic(i)}<span>${t(l)}</span></button>`).join('')}<button class="mbtn" data-a="mangeautre" data-v="${k}">${ic('bowl-food')}<span>${t('elseShort')}</span></button></div>`;

Object.assign(V, { marque });
Object.assign(A, {
  etat(v) {
    const [n, d, s] = v.split('|'), k = `${d}|${s}`, x = { 1: 'cuit', 2: 'non', 3: 'valide' }[n], deja = etatDe(E(), k) === x, r = !E().plan[k].reste && R(E().plan[k].r), /* un reste pas mangé n'a rien à reporter ni de frais à sauver */ ops = marquer(E(), k, deja ? null : +n), ouvert = $('dlg').open;
    if (x === 'non' && !deja) return et(k, r, ops, t('notCookedOk'));
    jouer(ops, deja ? t('saved') : t({ cuit: 'pvOut', valide: 'validOk' }[x]), { ouvert }); if (ouvert) A.meal(k);
  },
  unmeal() { const k = S.ctx, e = E().plan[k], r = !e.reste && R(e.r); et(k, r, [['plan', k, null], ...(E().fait[k] ? [['fait', k, null]] : [])], t('removeMeal')); },
  mangeautre(k) { const [j, s] = k.split('|'); saisir({ libre: 1, j, s: s === 'c' ? 'd' : s, n: '', autre: k }); D.avis(); },
  reporter: k => D.reporter(k, R(E().plan[k].r)), reporterplat: () => D.reporter(S.suite, R(S.plat)),
  reporta(vers) {
    const k = S.report, e = E().plan[k], m = { r: S.plat }; /* repas déjà effacé : il se pose simplement au nouveau jour */
    const ops = e && e.r === S.plat ? reporter(E(), k, vers, auj(), mesure(E(), 'garde')) : repas(vers, m); if (ops.length) jouer([...ops, ...repas(vers, ops.find(o => o[0] === 'plan' && o[1] === vers)[2]).filter(o => o[0] === 'skip')], `${t('postponed')} ${quand(vers)}`);
  },
  reajuster(l) { saisir({ lundi: l || semaineVue() }); calculerPropositions(); D.reajuster(); },
  autreprop() { const avant = JSON.stringify(S.P.groupes), P = S.P; for (let i = 0; i < 4; i++) { calculerPropositions(Math.random); if (S.P.groupes.length && JSON.stringify(S.P.groupes) !== avant) return D.reajuster(1); } S.P = P; S.choisis = P.groupes.map((_, i) => i); D.reajuster(1); toast(t('noMore')); },
  propose(i) { S.choisis = S.choisis.includes(+i) ? S.choisis.filter(x => x !== +i) : [...S.choisis, +i].sort((a, b) => a - b); D.reajuster(1); },
  appliquerprop() {
    /* L'autre téléphone a pu changer un repas pendant qu'on regardait l'aperçu : on ne l'écrase pas, on recalcule. */
    if (S.P.groupes.filter((_, i) => S.choisis.includes(i)).flat().some(x => E().plan[x.k]?.r !== x.avant.r || ['cuit', 'non', 'valide'].includes(etatDe(E(), x.k)))) { calculerPropositions(); D.reajuster(1); return toast(t('planMoved')); }
    jouer(S.P.ops(S.choisis).flatMap(([, k, e]) => repas(k, e)), t('adjusted'));
  },
});
