/** Changer une recette à notre goût : toucher un ingrédient pour le remplacer, le doser autrement ou l'enlever ; tout modifier ; en écrire une nouvelle. */
import * as C from '/partage/calcul.js';
import { ING } from '/partage/ingredients.js';
import { alternatives, ecarts, enregistrer, equivalent, habituelle, ingredientsApres, suivre } from '/partage/variantes.js';
import { A, jouer, memoRecette, repas } from './actions.js';
import { F } from './ecrans.js';
import { D, S, blocs, saisir } from './fenetres.js';
import { E, N, auj, maison, nouvelId } from './noyau.js';
import { $, DEC, ERRZ, G, bouton, champ, esc, fenetre, gn, ic, mal, nm, nombre, plat, q, t, unite } from './outils.js';
import { etiquette } from './verdicts.js';

const R = id => C.recette(N.E, id), jour = () => S.ctx?.slice(0, 10), parts = r => (S.p || r.p) / r.p, joli = n => Math.round(n * 100) / 100;
/** « Notre version : sans Granola, avec Yaourt grec ». */
blocs.version = r => { const d = ecarts(r); if (!d) return ''; const L = [d.ote.length && `${t('sansIng')} ${d.ote.map(gn).join(', ')}`, d.mis.length && `${t('withx')} ${d.mis.map(gn).join(', ')}`, d.dose.length && `${t('otherQty')} ${d.dose.map(gn).join(', ')}`].filter(Boolean); return `<p class="hint">${t('ourVersion')} ${esc(L.join(' ; '))}. <button class="link" data-a="editrec">${t('renameIt')}</button></p>`; };
/** Les étapes sont encore celles de l'originale alors que les ingrédients ont changé. */
blocs.etapes = r => { const d = r.de && N.E.recs[r.id]?.h === undefined && ecarts(r); return d && (d.ote.length || d.mis.length) ? `<p class="hint">${t('oldSteps')}</p>` : ''; };
/** Enregistre des champs changés ; une recette fournie devient notre version, et les repas à venir la suivent. */
function garder(r, champs, msg, ouvert = 1) {
  const neuf = r.own ? r.id : `r${nouvelId()}`; jouer(enregistrer(N.E, r, champs, { auj: auj(), neuf, maison: maison() }), msg, { ouvert, brut: 1 }); return neuf;
}
const choixPour = (r, id, L) => L.map(i => { const n = id ? equivalent(N.E, r, id, i) : habituelle(N.E, i, r.p), apres = ingredientsApres(N.E, r, { retire: id || undefined, par: i }); return `<button class="line" data-a="echangeingr" data-v="${i}"><span><b>${esc(gn(i))}</b><br><small>${q(joli(n * parts(r)), G(i).u)}</small>${etiquette({ ...r, i: apres }, jour())}</span>${ic(id ? 'arrows-clockwise' : 'plus')}</button>`; }).join('');
const tous = (r, id, k) => { const deja = new Set(r.i.map(x => x[0])); return Object.keys({ ...ING, ...N.E.ings }).filter(i => G(i).rayon !== 'maison' && !deja.has(i) && (!k || [].concat(G(i).n).some(n => plat(n).includes(k)))).sort((a, b) => gn(a).localeCompare(gn(b))).slice(0, 25); };
const zone = () => { const r = R(S.r), k = plat($('fingr')?.value || ''), A1 = S.ingr ? alternatives(r, S.ingr) : []; return k || !A1.length ? choixPour(r, S.ingr, tous(r, S.ingr, k)) : choixPour(r, S.ingr, A1); };
/** Un ingrédient de la recette, ou '' pour en ajouter un. */
D.changer = id => {
  const r = R(S.r), n = r.i.find(x => x[0] === id)?.[1]; if (id && !n) return D.recette(1); S.ingr = id;
  fenetre(id ? esc(gn(id)) : t('rMore'), `${id ? `${champ(`${t('rQty')} (${unite(G(id).u)}), ${S.p || r.p} ${t((S.p || r.p) > 1 ? 'portionsN' : 'portion1')}`, 'fiq', joli(n * parts(r)), DEC)}${ERRZ}<div class="btns"><div class="two">${bouton('doseingr', t('save'))}${r.i.length > 1 ? bouton('oteringr', t('takeOut'), { alt: 1 }) : ''}</div></div><h3>${t('replaceBy')}</h3>` : ''}
    <div class="srch">${ic('magnifying-glass')}<input id="fingr" type="search" placeholder="${t('searchFood')}" aria-label="${t('searchFood')}" autocomplete="off" maxlength="40"></div><div id="altz">${zone()}</div><p class="note">${t(r.own ? 'changeNoteOwn' : 'changeNote')}</p><div class="btns">${bouton('retourrec', t('back1'), { alt: 1 })}</div>`, id === '');
};
document.addEventListener('input', e => { if (e.target.id === 'fingr') $('altz').innerHTML = zone(); });
const appliquer = change => { const r = R(S.r), i = ingredientsApres(N.E, r, change); if (!i) return; S.r = garder(r, { i }, t('recipeChanged')); D.recette(1); };
Object.assign(A, {
  chgingr: id => D.changer(id), retourrec: () => D.recette(1), oteringr: () => appliquer({ retire: S.ingr }), echangeingr: i => appliquer({ retire: S.ingr || undefined, par: i }),
  doseingr() { const n = nombre('fiq'), r = R(S.r); if (!(n > 0 && n < 1e5)) return mal('bad'); appliquer({ par: S.ingr, q: n / parts(r) }); },
  newrec(ctx) { saisir({ n: '', s: { m: 'm', g: 'm' }[ctx?.slice(11)] || 'ld', t: 20, p: 2, h: '', img: null, ctx: ctx || undefined, rows: [['pates', ''], ['tomate', '']] }); D.nouvelle(); },
  editrec() { const r = R(S.r); saisir({ id: r.id, ctx: S.ctx, n: nm(r.n), s: r.s, t: r.t, p: r.p, h: r.h ? nm(r.h) : '', img: r.img || null, x: r.x, sans: r.sans, cr: r.cr, rows: r.i.map(x => [...x]) }); D.nouvelle(); },
  saverec() {
    memoRecette(); const L = S.rows.map(([a, b]) => [a, parseFloat(String(b).replace(',', '.'))]).filter(x => x[1] > 0); if (L.some(x => !G(x[0]))) return mal('rPick');
    const T = new Map; for (const [a, b] of L) T.set(a, joli((T.get(a) || 0) + b)); const i = [...T].slice(0, 40), n = S.n.trim(), h = S.h.trim(), p = Math.round(+S.p), min = Math.round(+S.t); if (!n || !i.length || !(p > 0 && p <= 20) || !(min > 0 && min <= 600)) return mal('rBad'); F.rec = 'all'; F.q = ''; F.avec = [];
    const r = S.id && R(S.id), champs = { s: S.s, p, t: min, i, ...(r && !r.own && n === nm(r.n) ? {} : { n }), ...(r && !r.own && h === nm(r.h) ? {} : { h }), ...(S.img && S.img !== `/img/${r?.de || r?.id}.jpg` ? { img: S.img } : {}), x: S.x?.length ? S.x : undefined, cr: S.cr && S.img ? S.cr : undefined };
    /* Une version dont on n'a pas touché le nom garde celui de l'originale, donc ses trois langues. */
    if (r?.de) { const brut = N.E.recs[r.id]; if (brut.n === undefined && n === nm(r.n)) delete champs.n; if (brut.h === undefined && h === nm(r.h)) delete champs.h; }
    if (r) { garder(r, champs, t('saved'), 0); return; }
    const neuve = `r${nouvelId()}`; jouer([['recs', neuve, { ...champs, ...(S.sans ? { sans: S.sans } : {}) }], ...(S.ctx ? repas(S.ctx, { r: neuve }, { i }) : [])], t(S.ctx ? 'planned1' : 'saved'));
  },
  /** Effacer notre version fait revenir l'originale, dans les repas prévus aussi. */
  delrec() { const r = R(S.r); jouer([...(r.de ? suivre(N.E, r.id, r.de, '') : Object.entries(N.E.plan).filter(([, e]) => e.r === r.id).map(([k]) => ['plan', k, null])), ['recs', r.id, null]], t(r.de ? 'originalBack' : 'del'), { brut: 1 }); },
});
