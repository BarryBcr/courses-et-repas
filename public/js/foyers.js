/** Nos maisons : laquelle est affichée, qui est où et quand, invités, situations toutes prêtes. */
import { ecart, estDate, lundi, plus } from '/partage/dates.js';
import { JOURS_MAX, ou, presents, sejour, situationsDeBase, supprimerMaison } from '/partage/maisons.js';
import { A, aller, jouer, redessiner } from './actions.js';
import { nomDe, noms } from './ecrans.js';
import { D, S, saisir } from './fenetres.js';
import { N, P, auj, faireBrut, maison, nouvelId, vue } from './noyau.js';
import { $, ERRZ, bouton, champ, chips, choix, esc, fenetre, fermer, ic, jm, mal, t, dp } from './outils.js';

const nomM = m => m ? esc(N.E.maisons[m]?.n || '?') : t('elsewhere'), maisons = () => Object.entries(N.E.maisons);
/** « Paris jusqu'au 3 janvier, puis Berlin » : lieu d'aujourd'hui et prochain changement dans les huit semaines. */
function resume(g) {
  const ici = ou(N.E, g, auj()); for (let i = 1; i <= 56; i++) { const j = plus(auj(), i), m = ou(N.E, g, j); if (m !== ici) return `${nomM(ici)} ${t('untilDay')} ${jm(plus(j, -1))}, ${t('then')} ${m ? nomM(m) : t('elsewhere').toLowerCase()}`; }
  return nomM(ici);
}
/** Situations proposées : celles de base dans la langue du téléphone, puis les nôtres. */
const situations = () => [...situationsDeBase(N.E).map(s => ({ ...s, n: s.type === 'chacun' ? t('eachHome') : `${t('together')}, ${N.E.maisons[s.m].n}` })), ...Object.entries(N.E.situations).map(([id, s]) => ({ ...s, id, nous: 1 }))];
const lireSejour = () => { for (const g in N.E.gens) { const e = $(`g_${g}`); if (e) { if (e.value) S.g[g] = e.value; else delete S.g[g]; } } S.de = $('fde').value; S.a = $('fa1').value; };
const datesOk = () => estDate(S.de) && estDate(S.a) && S.a >= S.de && ecart(S.de, S.a) < JOURS_MAX && S.de >= plus(auj(), -7);

Object.assign(D, {
  maisons() {
    const lignes = maisons().map(([m, x]) => { const L = presents(N.E, m, auj()); return `<div class="duo"><button class="line rap" data-a="ouvrir" data-v="${m}" aria-pressed="${m === maison()}">${ic('house', m === maison())}<span><b>${esc(x.n)}</b><small>${L.length ? noms(L) : t('nobody')}</small></span>${m === maison() ? ic('check', 1) : ''}</button><button class="x" data-a="reglermaison" data-v="${m}" aria-label="${t('edit')} ${esc(x.n)}">${ic('pencil-simple')}</button></div>`; }).join('');
    fenetre(t('homes'), `${lignes}<div class="btns">${bouton('reglermaison', t('newHome'), { i: 'plus', alt: 1 })}</div>
    <section><h2>${t('whoWhere')}</h2>${Object.keys(N.E.gens).map(g => `<button class="line" data-a="personne" data-v="${g}"><span><b>${nomDe(g)}</b>${N.E.gens[g].m ? '' : ` <small>${t('guest').toLowerCase()}</small>`}<br><small>${resume(g)}</small></span>${ic('caret-right')}</button>`).join('')}</section>
    <div class="btns">${bouton('sejour', t('sayWhere'), { i: 'calendar-blank' })}${bouton('personne', t('addGuest'), { i: 'user-plus', alt: 1 })}</div>`);
  },
  maison(m) {
    const x = N.E.maisons[m]; saisir({ m });
    fenetre(x ? esc(x.n) : t('newHome'), `${champ(t('homeName'), 'fn', x?.n || '', 'maxlength="40"')}${ERRZ}<div class="btns">${bouton('gardermaison', t('save'))}${x ? bouton('place', `${t('homeAddr')}${x.l ? `${dp()}${esc(x.l.n)}` : ''}`, { i: 'map-pin', v: m, alt: 1 }) : ''}</div>${x && maisons().length > 1 ? `<section><p class="hint">${t('delHomeNote')}</p><div class="btns">${bouton('supprimermaison', t('delHome'), { alt: 1 })}</div></section>` : ''}`);
  },
  sejour(garde) {
    const o = [['', t('noChange')], ...maisons().map(([m, x]) => [m, x.n]), ['-', t('elsewhere')]], sit = situations();
    fenetre(t('sayWhere'), `${sit.length ? `<h3>${t('situations')}</h3><div class="chips large">${sit.map(s => `<button data-a="situation" data-v="${esc(s.id)}" aria-pressed="${s.id === S.sit}">${esc(s.n)}</button>`).join('')}</div>` : ''}
    ${Object.keys(N.E.gens).map(g => choix(nomDe(g), `g_${g}`, o, S.g[g] || '')).join('')}
    ${chips('periode', [['jour', t('today1')], ['dim', t('toSunday')], ['proch', t('nextWeek7')]], S.per).replace('chips', 'chips large')}<div class="two">${champ(t('from'), 'fde', S.de, 'type="date"')}${champ(t('to'), 'fa1', S.a, 'type="date"')}</div>${ERRZ}
    <div class="btns">${bouton('gardersejour', t('save'))}</div><section>${champ(t('sitName'), 'fsit', sit.find(s => s.id === S.sit && s.nous)?.n || '', 'maxlength="40"')}<div class="btns">${bouton('gardersituation', t('saveSit'), { alt: 1 })}${N.E.situations[S.sit] ? bouton('supprimersituation', t('delSit'), { alt: 1 }) : ''}</div></section>`, garde);
  },
  personne(g) {
    const x = N.E.gens[g]; saisir({ pers: g });
    fenetre(x ? esc(x.n) : t('addGuest'), `${champ(t('firstName'), 'fn', x?.n || '', 'maxlength="30" autocomplete="off"')}${x ? choix(t('usualHome'), 'fm', [...maisons().map(([m, y]) => [m, y.n]), ['', t('noHome')]], x.m || '') : `${choix(t('stay'), 'fm', maisons().map(([m, y]) => [m, y.n]), maison())}<div class="two">${champ(t('from'), 'fde', auj(), 'type="date"')}${champ(t('to'), 'fa1', plus(auj(), 2), 'type="date"')}</div>`}${ERRZ}
    <div class="btns">${bouton('garderpersonne', t('save'))}${x ? bouton('sejourde', t('sayWhere'), { i: 'calendar-blank', v: g, alt: 1 }) + bouton('regime', t('whatEats'), { i: 'carrot', v: g, alt: 1 }) : ''}${x && !x.m ? bouton('retirerpersonne', t('delPerson'), { alt: 1 }) : ''}</div>`);
  },
});
const ouvrirSejour = (de, g = {}) => { saisir({ g, de, a: de, sit: null, per: null }); D.sejour(); };
Object.assign(A, {
  maisons: () => D.maisons(), reglermaison: m => D.maison(m), ouvrir(m) { vue.maison = m || null; vue.jour = null; if (P.tab === 'stores') aller('stores'); else { fermer(); redessiner(); } },
  gardermaison() { const n = $('fn').value.trim(); if (!n) return mal('homeName'); const m = S.m || `h${nouvelId()}`, neuve = !S.m; jouer([['maisons', m, { ...N.E.maisons[m], n }]], t('saved'), { brut: 1 }); if (neuve) { vue.maison = m; redessiner(); D.lieu(m); } },
  supprimermaison() { const ops = supprimerMaison(N.E, S.m); vue.maison = null; jouer(ops, t('del'), { brut: 1 }); },
  sejour: de => ouvrirSejour(de || auj()), sejourde: g => ouvrirSejour(auj(), { [g]: ou(N.E, g, auj()) || '-' }),
  situation(id) { lireSejour(); const s = situations().find(x => x.id === id); S.sit = id; S.g = { ...s.g }; if (S.a === S.de) { S.a = plus(S.de, 6); S.per = null; } D.sejour(1); },
  periode(v) { lireSejour(); S.per = v; const L = lundi(auj()); [S.de, S.a] = v === 'jour' ? [auj(), auj()] : v === 'dim' ? [auj(), plus(L, 6)] : [plus(L, 7), plus(L, 13)]; D.sejour(1); },
  gardersejour() { lireSejour(); if (!datesOk()) return mal('badDates'); if (!Object.keys(S.g).length) return mal('nowhere'); jouer(sejour(N.E, S.g, S.de, S.a), t('noted'), { brut: 1 }); },
  gardersituation() { lireSejour(); const n = $('fsit').value.trim(); if (!n) return mal('sitName'); if (!Object.keys(S.g).length) return mal('nowhere'); const id = N.E.situations[S.sit] ? S.sit : `s${nouvelId()}`; faireBrut([['situations', id, { n, g: { ...S.g } }]]); S.sit = id; D.sejour(1); $('err').textContent = t('saved'); },
  supprimersituation() { lireSejour(); faireBrut([['situations', S.sit, null]]); S.sit = null; D.sejour(1); },
  personne: g => D.personne(g),
  garderpersonne() {
    const n = $('fn').value.trim(), m = $('fm').value; if (!n) return mal('firstName'); if (S.pers) return jouer([['gens', S.pers, { n, ...(m ? { m } : {}) }]], t('saved'), { brut: 1 });
    S.de = $('fde').value; S.a = $('fa1').value; if (!datesOk()) return mal('badDates'); const g = `i${nouvelId()}`; jouer([['gens', g, { n }], ...sejour({ gens: { [g]: { n } } }, { [g]: m }, S.de, S.a)], t('noted'), { brut: 1 }); A.regime(g);
  },
  retirerpersonne() { const g = S.pers; jouer([['gens', g, null], ...['presence', 'regime', 'avis'].flatMap(c => Object.keys(N.E[c]).filter(k => k.startsWith(`${g}|`)).map(k => [c, k, null]))], t('del'), { brut: 1 }); },
});
