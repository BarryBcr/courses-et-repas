/** « À régler » : ce qu'on ne trouvera pas dans son magasin, et où aller le chercher ; et les ingrédients de recettes que le catalogue ne connaît pas. */
import * as C from '/partage/calcul.js';
import { horsListe } from '/partage/hors-liste.js';
import { plus } from '/partage/dates.js';
import { A, chercherPrix, jouer } from './actions.js';
import { cout } from './comparaison.js';
import { F, calc, introuvables, rienIci } from './ecrans.js';
import { D, saisir } from './fenetres.js';
import { E, N, auj, nouvelId, seance } from './noyau.js';
import { $, G, bouton, courant, esc, eur, fenetre, gn, logo, miens, nm, perime, prixAuto, q, t, titre, dp } from './outils.js';

const la = id => C.magasinDe(E(), id, courant()?.id), GARDE = 60;
/** Nos autres magasins pour cet article : ceux dont on a le prix d'abord, du moins cher au plus cher ; ceux qui ne l'ont pas non plus sont écartés. */
const ailleurs = (id, n) => miens().filter(m => m.id !== la(id) && !C.absent(E(), m.id, id)).map(m => { const p = C.prixDe(E(), m.id, id); return { m, v: p ? p.p * C.paquets(E(), m.id, id, n, seance().cle).n : null }; }).sort((a, b) => (a.v ?? 1e9) - (b.v ?? 1e9));
/** Recherches encore possibles dans nos autres magasins à prix automatiques : [[magasin, articles]]. */
const aChercher = L => miens().filter(prixAuto).map(m => [m, L.filter(id => la(id) !== m.id && perime(m, id) && !rienIci(m.id, id))]).filter(x => x[1].length);

D.manquants = garde => {
  if (!garde) saisir({ regler: 1 }); const { buy } = calc(), L = introuvables(), X = horsListe(E(), seance(), auj()), R = N.credits?.actif ? aChercher(L) : [], prix = R.reduce((a, [m, ids]) => a + cout(m, ids.length), 0);
  const article = id => { const O = ailleurs(id, buy[id]); return `<div class="regle"><div class="next"><span class="cmpv">${logo(E().mag[la(id)])}</span><span><b>${esc(gn(id))}</b><small>${q(buy[id], G(id).u)}, <span class="w">${t('notAt')} ${esc(E().mag[la(id)].n)}</span></small></span><button class="link" data-a="item" data-v="${id}">${t('details')}</button></div>
    <div class="chips large">${O.map(({ m, v }) => `<button data-a="prendrea" data-v="${esc(m.id)}|${id}">${esc(m.n)}${v === null ? '' : `, ${eur(v)}`}</button>`).join('')}<button data-a="autremag" data-v="${id}">+ ${t('otherStore')}</button></div></div>`; };
  const libre = (x, i) => `<div class="line"><span><b>${esc(x.nom)}</b><br><small>${esc(x.textes.join(' + '))}, ${t('forDish')} ${x.recettes.map(r => esc(nm(r.n))).join(', ')}</small></span><span class="deux"><button class="link" data-a="apartchez" data-v="${i}">${t('haveIt')}</button><button class="mbtn" data-a="apart" data-v="${i}">${t('addShort')}</button></span></div>`;
  fenetre(t('toSort'), `${L.length ? `<section>${titre(t('notFoundTitle'))}<small>${t('notFoundNote')}</small>${L.map(article).join('')}${F.prix ? `<div class="prog" role="status"><span>${t('getting')}, ${F.prix.fait}/${F.prix.n}</span><button class="link" data-a="stopprix">${t('stop')}</button></div>` : R.length ? `<div class="btns">${bouton('chercherailleurs', `${t('searchOther')} (${prix} ${t('cmpCost')})`, { i: 'magnifying-glass', alt: 1 })}</div>` : ''}</section>` : ''}
    ${X.length ? `<section>${titre(t('offListTitle'))}<small>${t('offListNote')}</small>${X.map(libre).join('')}${X.length > 1 ? `<div class="btns">${bouton('toutapart', `${t('addAll')} (${X.length})`, { i: 'plus' })}</div>` : ''}</section>` : ''}
    ${L.length + X.length ? '' : `<p class="hint">${t('allSorted')}</p><div class="btns">${bouton('close', t('close'), { alt: 1 })}</div>`}`, garde);
};
/** Article écrit à la main pour un ingrédient à part. Rangé en épicerie : une fois acheté il entre dans les réserves, et n'est plus réclamé tant qu'il s'y trouve. */
function creer(x) { if (x.id) return [x.id, []]; const id = `x${nouvelId()}`; return [id, [['ings', id, { n: x.nom, rayon: 'dry', u: 'p', paquet: 1, garde: GARDE, gel: 0 }]]]; }
const liste = () => horsListe(E(), seance(), auj());
const acheter = x => { const [id, ops] = creer(x), g = x.id ? G(x.id) : { paquet: 1 }; return [...ops, ['skip', `${seance().cle}|${id}`, null], ['extra', id, (E().extra[id] || 0) + g.paquet]]; };
const poser = (ops, msg) => { jouer(ops, msg, { ouvert: 1 }); D.manquants(1); };
Object.assign(A, {
  manquants: () => D.manquants(),
  prendrea(v) { const [m, id] = v.split('|'); poser([['achat', id, m === courant()?.id ? null : m]], `${gn(id)}${dp()}${E().mag[m].n}`); },
  autremag(id) { A.item(id); $('fmag').value = '+'; $('magneuf').hidden = false; $('fmn').focus(); },
  apart(i) { const x = liste()[i]; if (x) poser(acheter(x), t('saved')); },
  toutapart() { poser(liste().flatMap(acheter), t('saved')); },
  apartchez(i) { const x = liste()[i]; if (!x) return; const [id, ops] = creer(x), g = x.id ? G(x.id) : { garde: GARDE, paquet: 1 }; poser([...ops, ['pan', nouvelId(), { i: id, q: g.paquet, exp: plus(auj(), Math.max(g.garde, 14)) }]], t('have')); },
  async chercherailleurs() { for (const [m, ids] of aChercher(introuvables())) if (!await chercherPrix(ids, false, m.id)) break; if ($('dlg').open) D.manquants(1); },
});
