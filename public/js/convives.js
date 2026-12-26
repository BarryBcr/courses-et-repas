/** Ce que chacun mange ou évite, et ce qu'on fait d'une recette qui ne va pas à tout le monde. */
import * as C from '/partage/calcul.js';
import { estDate } from '/partage/dates.js';
import { ING } from '/partage/ingredients.js';
import { FAMILLES, interdits, signature, statut } from '/partage/regimes.js';
import { A, jouer, proteger } from './actions.js';
import { D, S, saisir } from './fenetres.js';
import { N, auj, faireBrut, nouvelId } from './noyau.js';
import { $, ERRZ, G, bouton, champ, choix, cherche, esc, fenetre, gn, jm, mal, nm, options, seg, t, toast, bas } from './outils.js';
import { bilan, causes, convives, nomAliment } from './verdicts.js';

const cle = k => `${S.pers}|${k}`, R = id => C.recette(N.E, id), aliments = () => Object.keys({ ...ING, ...N.E.ings }).filter(i => G(i).rayon !== 'maison');
const puces = L => L.map(k => { const r = N.E.regime[cle(k)]; return `<button data-a="eviter" data-v="${k}" aria-pressed="${!!r?.v}">${esc(nomAliment(k))}</button>`; }).join('');
const trouver = () => { const q = (S.q || '').toLowerCase(), L = aliments().sort((a, b) => gn(a).localeCompare(gn(b))); return q ? L.filter(i => gn(i).toLowerCase().includes(q)) : L; };
Object.assign(D, {
  regime(garde) {
    const L = Object.entries(N.E.regime).filter(([k, r]) => k.startsWith(`${S.pers}|`) && r.v).map(([k, r]) => [k.slice(S.pers.length + 1), r]).sort((a, b) => b[1].v - a[1].v);
    fenetre(`${esc(N.E.gens[S.pers].n)}, ${t('avoids').toLowerCase()}`, `${L.length ? L.map(([k, r]) => `<div class="line"><span><b>${esc(nomAliment(k))}</b><br><small>${r.v === 2 ? t('never') : `${t('notNow')}${r.j ? `, ${t('untilDay')} ${jm(r.j)}` : ''}`}</small></span><button class="link" data-a="remettre" data-v="${k}">${t('eatsAgain')}</button></div>`).join('') : `<p class="hint">${t('avoidNone')}</p>`}
    <section><h2>${t('addAvoid')}</h2>${seg('modeeviter', [[2, t('never')], [1, t('notNow')]], S.mode)}${S.mode === 1 ? champ(t('untilOpt'), 'fj1', S.j || '', `type="date" min="${auj()}"`) : ''}<p class="hint">${t('tapAvoid')}</p>
    <div class="chips large">${puces(Object.keys(FAMILLES).map(f => `f_${f}`))}</div><div class="esp">${cherche('searchFood', S.q || '').replace('id="q"', 'id="fq2"')}</div><div class="chips large" id="alims">${puces(trouver())}</div></section><p class="note">${t('labelNote')}</p>`, garde);
  },
  /** Pourquoi ce plat ne va pas, et les deux sorties possibles : remplacer l'ingrédient, ou confirmer qu'on a vérifié. */
  souci() {
    const r = R(S.r), b = bilan(r, S.ctx?.slice(0, 10)), ing = [...new Set(b.L.flatMap(x => x.ids))];
    fenetre(esc(nm(r.n)), `${b.L.map(x => `<section><h2>${esc(N.E.gens[x.g].n)}</h2><p class="txt">${t(x.v === 'non' ? 'cannot' : 'mustCheck')}${t('colon')}${esc(causes(x))}.</p>${x.v === 'verif' ? `<p class="hint">${t('checkHow')}</p><div class="btns">${bouton('verifie', `${t('checkedFor')} ${esc(N.E.gens[x.g].n)}`, { i: 'check', v: x.g, alt: 1 })}</div>` : ''}</section>`).join('')}
    ${ing.length ? `<section><h2>${t('swap')}</h2><p class="hint">${t('swapNote')}</p>${ing.map(i => choix(esc(gn(i)), `sw_${i}`, [['', t('noChange')], ['-', t('leaveOut')], ...remplacants(i)], '')).join('')}${ERRZ}<div class="btns">${bouton('echanger', t('swapDo'))}</div></section>` : ''}`);
  },
});
/** Remplaçants sûrs pour tous les convives, ceux du même rayon d'abord. */
function remplacants(i) {
  const j = S.ctx?.slice(0, 10) || auj(), I = convives(j).map(g => interdits(N.E, g, j)), sur = new Set(options(false).map(x => x[0]).filter(k => k !== i && G(k).u === G(i).u && I.every(y => statut(N.E, y, k) === 'ok')));
  return [...sur].sort((a, c) => (G(c).rayon === G(i).rayon) - (G(a).rayon === G(i).rayon) || gn(a).localeCompare(gn(c))).map(k => [k, gn(k)]);
}
Object.assign(A, {
  regime(g) { saisir({ pers: g, mode: 2 }); D.regime(); }, monregime() { A.regime(N.moi); },
  modeeviter(v) { S.j = $('fj1')?.value; S.mode = +v; D.regime(1); },
  eviter(k) {
    const j = $('fj1')?.value; if (S.mode === 1 && j && !estDate(j)) return; S.j = j;
    faireBrut([['regime', cle(k), N.E.regime[cle(k)]?.v ? null : { v: S.mode, ...(S.mode === 1 && j ? { j } : {}) }]]); D.regime(1);
  },
  remettre(k) { const o = N.E.regime[cle(k)]; faireBrut([['regime', cle(k), null]]); D.regime(1); toast(`${nomAliment(k)}${t('colon')}${t('eatsAgain').toLowerCase()}`, () => { faireBrut([['regime', cle(k), o]]); }); },
  souci: () => D.souci(),
  verifie(g) {
    const r = R(S.r), x = bilan(r, S.ctx?.slice(0, 10)).L.find(y => y.g === g), pour = [...interdits(N.E, g, S.ctx?.slice(0, 10) || auj()).non];
    /* Un produit du catalogue se vérifie une fois pour toutes ; une recette venue d'ailleurs, seulement elle. */
    jouer(x.x.length || x.cites.length ? [['regime', `${g}|r_${r.id}`.slice(0, 60), { v: 0, pour, s: signature(r) }]] : x.ids.map(i => ['regime', `${g}|${i}`, { v: 0, pour }]), t('noted'), { brut: 1 });
  },
  echanger: proteger(() => {
    const r = R(S.r), E = Object.fromEntries(r.i.map(([i]) => [i, $(`sw_${i}`)?.value]).filter(x => x[1])); if (!Object.keys(E).length) return mal('swapNone');
    const i = r.i.map(([k, n]) => E[k] === '-' ? null : [E[k] || k, n]).filter(Boolean), id = `r${nouvelId()}`, ote = Object.keys(E); if (!i.length) return mal('rBad');
    const note = ote.map(k => E[k] === '-' ? `${t('without')} ${bas(gn(k))}.` : `${gn(k)} → ${bas(gn(E[k]))}.`).join(' '), img = r.img || (r.own || r.sansPhoto ? null : `/img/${r.id}.jpg`);
    jouer([['recs', id, { n: `${nm(r.n)} (${t('ourWay')})`.slice(0, 90), s: r.s, p: r.p, t: r.t, h: `${note}\n${nm(r.h || '')}`.slice(0, 5000), i, sans: [...(r.sans || []), ...ote].slice(0, 20), ...(r.x ? { x: r.x } : {}), ...(r.cr ? { cr: r.cr } : {}), ...(img ? { img } : {}) }], ...(S.ctx ? [['plan', `${S.mais}~${S.ctx}`, { ...N.E.plan[`${S.mais}~${S.ctx}`], r: id }]] : [])], t('swapped'), { brut: 1 });
  }),
});
document.addEventListener('input', e => { if (e.target.id === 'fq2') { S.q = e.target.value; $('alims').innerHTML = puces(trouver()); } });
