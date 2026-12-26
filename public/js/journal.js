/** Ce qu'on a mangé et ce qu'on en a pensé. Les avis servent aux idées de repas (partage/gouts.js). */
import { recette } from '/partage/calcul.js';
import { TOUS } from '/partage/restes.js';
import { estDate, plus } from '/partage/dates.js';
import { ou, ranger } from '/partage/maisons.js';
import { PAS_CUISINE, marquer } from '/partage/suivi.js';
import { A, jouer } from './actions.js';
import { V, nomDe } from './ecrans.js';
import { D, S, saisir } from './fenetres.js';
import { E, N, auj, maison, vueDe } from './noyau.js';
import { aDemander, question } from './suivi.js';
import { $, ERRZ, bouton, cap, champ, choix, dt, esc, fenetre, ic, mal, nm, photo, t, titre, vide } from './outils.js';

const R = id => recette(N.E, id), NOTES = [[4, 'heart', 'loved'], [3, 'thumbs-up', 'good'], [2, 'minus-circle', 'soso'], [1, 'thumbs-down', 'bad1']], HEURE = { m: 10, l: 14, g: 17, d: 20 };
const visage = v => { const [, i, k] = NOTES.find(x => x[0] === v); return `<span class="avis n${v}">${ic(i, v === 4)}${t(k)}</span>`; };
/** Repas que j'ai pris : ceux prévus dans la maison où j'étais, déjà passés à cette heure. `cuisine` = sans regarder l'heure : on donne son avis juste après avoir cuisiné, avant 20 h aussi. */
function manges(jour, cuisine) { const m = ou(N.E, N.moi, jour), h = new Date().getHours(); return m ? TOUS.filter(s => s !== 'c' && ( cuisine || jour < auj() || h >= HEURE[s])).map(s => { const e = vueDe(m).plan[`${jour}|${s}`]; return { s, j: jour, m, reste: !!e?.de, r: !e?.non && R(e?.r) }; }).filter(x => x.r) : []; }
const boutons = v => `<div class="notes">${NOTES.map(([n, i, k]) => `<button data-a="noter" data-v="${v}|${n}">${ic(i)}<span>${t(k)}</span></button>`).join('')}</div>`;
/** À l'accueil : au plus deux repas récents. D'abord « cuisiné ? », puis ce qu'on en a pensé. */
V.aNoter = () => {
  const L = [0, -1, -2].flatMap(n => manges(plus(auj(), n)).reverse()).filter(x => !N.E.avis[`${N.moi}|${x.j}|${x.s}`]).map(x => ({ ...x, demande: x.m === maison() && aDemander(`${x.j}|${x.s}`) })).slice(0, 2);
  return L.length ? `<section>${titre(t(L.some(x => x.demande) ? 'lastMeals' : 'howWasIt'), 'journal', t('journal'))}${L.map(x => `<div class="note-repas"><b>${esc(nm(x.r.n))}</b><small>${x.j === auj() ? t('today') : cap(dt(x.j, { weekday: 'long' }))}, ${t(x.s).toLowerCase()}</small>${x.demande ? `<p class="txt">${t(x.reste ? 'askEaten' : 'askCooked')}</p>${question(`${x.j}|${x.s}`)}` : boutons(`${x.j}|${x.s}`)}</div>`).join('')}</section>` : '';
};
V.journal = () => {
  const jours = [...Array(45).keys()].map(n => plus(auj(), -n)).map(j => { const K = {}; for (const x of manges(j)) K[x.s] = { n: nm(x.r.n), r: x.r, A: [] }; for (const [k, a] of Object.entries(N.E.avis)) { const [g, d, s] = k.split('|'); if (d === j && N.E.gens[g]) (K[s] ??= { n: a.r && R(a.r) ? nm(R(a.r).n) : a.n, r: a.r && R(a.r), A: [] }).A.push([g, a]); } return [j, K]; }).filter(x => Object.keys(x[1]).length);
  return `<div class="btns">${bouton('autrerepas', t('ateElse'), { i: 'plus', alt: 1 })}</div>${jours.length ? jours.map(([j, K]) => `<section><h2>${j === auj() ? t('today') : cap(dt(j, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2>${TOUS.filter(s => K[s]).map(s => `<button class="pick" data-a="avis" data-v="${j}|${s}">${K[s].r ? photo(K[s].r) : `<span class="pic nopic">${ic('bowl-food')}</span>`}<span>${esc(K[s].n)}<small>${t(s)}</small>${K[s].A.map(([g, a]) => `<small>${nomDe(g)}${t('colon')}${visage(a.v)}${a.c ? ` ${esc(a.c)}` : ''}</small>`).join('')}</span>${ic('caret-right')}</button>`).join('')}</section>`).join('') : vide('notebook', t('noJournal'))}`;
};
D.avis = garde => {
  const { j, s } = S, a = N.E.avis[`${N.moi}|${j}|${s}`];
  fenetre(esc(S.n || t('ateElse')), `${S.libre ? `${champ(t('whatEaten'), 'fn', S.n || '', 'maxlength="90"')}<div class="two">${champ(t('date'), 'fd', j, `type="date" max="${auj()}"`)}${choix(t('rWhen'), 'fw', TOUS.map(m => [m, t(m)]), s)}</div>` : `<p class="hint">${cap(dt(j, { weekday: 'long', day: 'numeric', month: 'long' }))}, ${t(s).toLowerCase()}</p>`}
  <div class="notes grandes">${NOTES.map(([n, i, k]) => `<button data-a="visage" data-v="${n}" aria-pressed="${S.v === n}">${ic(i, S.v === n)}<span>${t(k)}</span></button>`).join('')}</div>${champ(t('aWord'), 'fc1', S.c || '', 'maxlength="300"')}${ERRZ}<div class="btns">${bouton('garderavis', t('save'))}${a ? bouton('effaceravis', t('delOpinion'), { alt: 1 }) : ''}</div>`, garde);
};
/* Le repas tel qu'il est connu : mon avis s'il existe, celui de l'autre, sinon le planning. */
function repas(j, s) { const a = N.E.avis[`${N.moi}|${j}|${s}`], x = manges(j, 1).find(y => y.s === s), autre = Object.entries(N.E.avis).find(([k]) => k.endsWith(`|${j}|${s}`))?.[1], r = a ? a.r && R(a.r) : x?.r || (autre?.r && R(autre.r)); return { j, s, r: r?.id, n: r ? nm(r.n) : a?.n || autre?.n || '', v: a?.v, c: a?.c, libre: !r }; }
const memo = () => { S.c = $('fc1').value; if ($('fn')) { S.n = $('fn').value; S.j = $('fd').value; S.s = $('fw').value; } };
const op = () => ['avis', `${N.moi}|${S.j}|${S.s}`, { ...(S.r ? { r: S.r } : {}), n: S.n.trim().slice(0, 90), v: S.v, ...(S.c?.trim() ? { c: S.c.trim() } : {}) }];
Object.assign(A, {
  journal() { A.tab('week'); A.sub('journal'); }, avis(v) { const [j, s] = v.split('|'); saisir(repas(j, s)); D.avis(); }, autrerepas() { saisir({ libre: 1, j: auj(), s: 'd', n: '' }); D.avis(); },
  noter(v) { const [j, s, n] = v.split('|'); saisir({ ...repas(j, s), v: +n }); jouer([op()], t('opinionOk'), { brut: 1 }); },
  visage(n) { memo(); S.v = +n; D.avis(1); }, garderavis() { memo(); if (!S.n.trim()) return mal('whatEaten'); if (!S.v) return mal('pickFace'); if (!estDate(S.j) || S.j > auj()) return mal('bad'); jouer([op(), ...(S.autre ? ranger(maison(), marquer(E(), S.autre, PAS_CUISINE)) : [])], t('opinionOk'), { brut: 1 }); },
  effaceravis() { jouer([['avis', `${N.moi}|${S.j}|${S.s}`, null]], t('del'), { brut: 1 }); },
});
