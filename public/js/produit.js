/** La fiche d'un article de la liste : quelle marque, quel format, combien, où, à quel prix. Toucher l'article l'ouvre ; seul le rond le coche. */
import * as C from '/partage/calcul.js';
import { A, jouer, redessiner } from './actions.js';
import { calc } from './ecrans.js';
import { D, S, saisir } from './fenetres.js';
import { E, N, api, auj, seance } from './noyau.js';
import { $, ERRZ, DEC, G, bouton, champ, chips, choix, courant, dt, erreur, esc, eur, fenetre, gn, ic, logo, miens, nm, origine, pas, plat, prixAuto, q, t, titre, unite } from './outils.js';
import { enseigne } from '/partage/enseignes.js';

const magasin = () => miens().find(m => m.id === C.magasinDe(E(), S.id, courant()?.id)) || null;
/** Prix au kilo, au litre ou à la pièce : le seul qui compare deux formats. */
const auKilo = (o, u) => u === 'p' ? `${eur(o.p / o.k)} ${t('perPiece')}` : `${eur(o.p / o.k * 1000)}/${u === 'g' ? 'kg' : 'L'}`;
const choisi = (c, p) => { const id = E().choix[`${enseigne(c).auto}|${S.id}`]?.id; return o => p?.w === 'auto' && (id ? o.id === id && o.n === p.n : o.n === p.n && o.p === p.p); };
export function listeProduits() {
  const c = magasin(), g = G(S.id), n = calc().buy[S.id], x = S.produits; if (!c || !x) return '';
  if (x.charge) return `<p class="hint" role="status">${t('loadProducts')}</p>`;
  const plus = x.large || !N.credits?.actif ? '' : `<div class="btns">${bouton('marques', `${t('moreBrands')} (3 ${t('cmpCost')})`, { i: 'magnifying-glass', alt: 1 })}</div>`;
  if (!x.offres.length) return `<p class="hint">${esc(x.erreur || t('noProducts'))}</p>${x.erreur ? '' : plus}`;
  const est = choisi(c, C.prixDe(E(), c.id, S.id)), paq = o => Math.max(1, Math.ceil(n / o.k - .001)), par = S.tri === 'unite' ? o => o.p / o.k : o => o.p * paq(o);
  const L = x.offres.filter(o => plat(`${o.n} ${o.m || ''}`).includes(S.filtre || '')).sort((a, b) => par(a) - par(b));
  const ligne = o => `<button class="line prod" data-a="offre" data-v="${esc(o.id)}" aria-pressed="${est(o)}"><span><b>${esc(o.n)}</b><small>${o.m ? `${esc(o.m)}, ` : ''}${g.rayon === 'maison' ? '' : `${q(o.k, g.u)}, ${auKilo(o, g.u)}`}</small>${est(o) ? `<small class="best">${ic('check')} ${t('chosen')}</small>` : ''}</span><span class="cout"><b class="num">${eur(o.p * paq(o))}</b>${paq(o) > 1 ? `<small>${paq(o)} × ${eur(o.p)}</small>` : ''}</span></button>`;
  const surs = L.filter(o => !o.x), autres = L.filter(o => o.x);
  return `${chips('tri', [['total', t('byTotal')], ['unite', t('byUnit')]], S.tri || 'total')}${surs.map(ligne).join('')}${autres.length ? `<h3>${t('otherResults')}</h3>${autres.map(ligne).join('')}` : ''}${L.length ? '' : `<p class="hint">${t('noFilter')}</p>`}${x.erreur ? `<p class="hint">${esc(x.erreur)}</p>` : ''}${plus}`;
}
/** Pourquoi c'est dans la liste : les repas qui en ont besoin. Toucher un repas l'ouvre, et c'est là qu'on remplace l'ingrédient. */
const pourQuoi = id => { const L = C.raisons(E(), seance(), auj(), id); return L.length ? `<section>${titre(t('fxFor'))}${L.slice(0, 8).map(x => `<button class="line" data-a="meal" data-v="${x.k}"><span><b>${esc(nm(C.recette(N.E, x.r).n))}</b><br><small>${dt(x.k.slice(0, 10), { weekday: 'long' })}, ${t(x.k.slice(11)).toLowerCase()}</small></span><b class="num">${q(Math.round(x.n * 10) / 10, G(id).u)}</b></button>`).join('')}<p class="hint">${t('fxChange')}</p></section>` : ''; };
D.article = garde => {
  const { id } = S, c = magasin(), n = calc().buy[id], g = G(id); if (!n) return $('dlg').close();
  const p = c && C.prixDe(E(), c.id, id), k = C.paquets(E(), c?.id, id, n, seance().cle), gel = E().geler[`${seance().cle}|${id}`] === 1, pasLa = c && C.absent(E(), c.id, id), auto = c && prixAuto(c);
  fenetre(esc(gn(id)), `${c ? `<div class="next">${logo(c)}<span><b>${esc(p?.n || c.n)}</b><small>${p ? `${esc(c.n)}, ${origine(p)}` : pasLa ? `<span class="w">${t('notAt')} ${esc(c.n)}</span>` : t('fMan')}</small></span><b class="num">${p ? eur(p.p * k.n) : ''}</b></div>` : ''}<div class="line"><span>${t('need')}</span><b>${q(n, g.u)}</b></div>${pas(`${t('packs')}${g.rayon === 'maison' ? '' : ` (${q(k.k, g.u)})`}`, k.n, 'packs')}
    ${auto ? `<section>${titre(t('whichOne'))}${S.produits?.offres?.length > 8 ? `<div class="srch">${ic('magnifying-glass')}<input id="fmq" type="search" value="${esc(S.filtre || '')}" placeholder="${t('filterBrand')}" aria-label="${t('filterBrand')}" autocomplete="off" maxlength="40"></div>` : ''}<div id="prods">${listeProduits()}</div></section>` : ''}
    <section>${titre(t('byHand'))}${champ(t('brandName'), 'fnp', p && p.w !== 'auto' ? p.n || '' : '', 'maxlength="120" autocomplete="off"')}<div class="two">${champ(t('price'), 'fp', p ? p.p : '', DEC)}${champ(`${t('size')} (${unite(g.u)})`, 'fk', k.k, DEC)}</div>
    ${choix(t('whereBuy'), 'fmag', [['', `${t('mainStore')}${courant() ? ` (${courant().n})` : ''}`], ...miens().map(m => { const x = C.prixDe(E(), m.id, id); return [m.id, `${m.n}${x ? `, ${eur(x.p)}` : ''}`]; }), ['+', `+ ${t('otherStore')}`]], E().mag[E().achat[id]] ? E().achat[id] : '')}<div id="magneuf" hidden>${champ(t('storeName'), 'fmn', '', `maxlength="60" placeholder="${t('storeEx')}"`)}</div>${ERRZ}<div class="btns">${bouton('saveprice', t('save'))}</div></section>
    ${pourQuoi(id)}
    <div class="btns">${bouton('chaquesem', t(E().fixe[id] ? 'fxStop' : 'fxOn'), { i: E().fixe[id] ? 'check' : 'clock-countdown', alt: 1 })}${g.gel ? bouton('gel', t(gel ? 'noFreeze' : 'toFreeze'), { i: 'snowflake', alt: 1 }) : ''}<div class="two">${g.rayon === 'maison' ? '' : bouton('gotit', t('gotIt'), { alt: 1 })}${bouton('skip', t('skip'), { alt: 1 })}</div>${c ? `<button class="link" data-a="${pasLa ? 'trouve' : 'introuvable'}">${t(pasLa ? 'foundAfterAll' : 'notHere')}</button>` : ''}<button class="link" data-a="hist" data-v="${id}">${t('history')}</button></div>`, garde);
};
/** Affiche la fiche tout de suite, puis les marques dès qu'elles arrivent. */
async function ouvrirProduits(large) {
  const { id } = S, c = magasin(), avant = S.produits; S.filtre = ''; if (!c || !prixAuto(c) || N.credits?.actif === false) { S.produits = null; return D.article(1); }
  S.produits = { charge: 1 }; D.article(1); const ici = () => S.id === id && $('dlg').open && magasin()?.id === c.id; let x;
  try { x = await api('produits', { corps: { magasin: c.id, ing: id, large } }); N.credits = x.credits; } catch (e) { x = { offres: large && avant?.offres || [], large: true, erreur: erreur(e) }; }
  if (!ici()) return; S.produits = x;
  /* Quelqu'un tape déjà un prix : ne redessiner que la liste, pour ne pas effacer sa saisie. */
  if ($('dlg').contains(document.activeElement) && document.activeElement.tagName === 'INPUT') $('prods').innerHTML = listeProduits(); else D.article(1);
}
D.produits = ouvrirProduits;
Object.assign(A, {
  /** Le nombre de paquets affiché devient celui de chaque semaine : appuyer ne change rien à la liste du jour. */
  chaquesem() {
    const { id } = S, sem = seance().cle, c = magasin(); if (E().fixe[id]) jouer([['fixe', id, null], ...(C.raisons(E(), seance(), auj(), id).length || E().extra[id] ? [] : [['extra', id, E().fixe[id].q]])], t('fxOff'), { ouvert: 1 });
    else { const k = C.paquets(E(), c?.id, id, calc().buy[id], sem); jouer([['fixe', id, { q: Math.round(k.k * k.n * 100) / 100 }], ['extra', id, null], ['adj', `${sem}|${id}`, null]], t('fxDone'), { ouvert: 1 }); }
    D.article(1);
  },
  item(v) { saisir({ id: v }); D.article(); ouvrirProduits(); },
  tri(v) { S.tri = v; $('prods').innerHTML = listeProduits(); },
  /** Rupture ou article que ce magasin ne vend pas : on le note, et on choisit où le prendre. */
  introuvable() { const k = `${magasin().id}|${S.id}`; jouer([['manque', k, { d: auj(), w: 'main' }], ['prix', k, null]], '', { ouvert: 1 }); D.manquants(); },
  trouve() { jouer([['manque', `${magasin().id}|${S.id}`, null]], '', { ouvert: 1 }); D.article(1); },
  marques: () => ouvrirProduits(true),
  async offre(v) {
    const { id } = S, c = magasin(); try {
      const r = await api('prix', { corps: { magasin: c.id, ing: id, offre: v } }); N.credits = r.credits; for (const X of [E(), N.base]) { X.prix[`${c.id}|${id}`] = structuredClone(r.prix); delete X.manque[`${c.id}|${id}`]; }
      const o = S.produits.offres.find(x => x.id === v); for (const X of [E(), N.base]) X.choix[`${enseigne(c).auto}|${id}`] = { id: v, n: o.n };
      /* Le nombre de paquets corrigé à la main valait pour l'ancien format. */
      if (E().adj[`${seance().cle}|${id}`]) jouer([['adj', `${seance().cle}|${id}`, null]], '', { ouvert: 1 }); else redessiner(true); if (S.id === id && $('dlg').open) D.article(1);
    } catch (e) { $('err').textContent = erreur(e); }
  },
});
