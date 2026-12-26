/** Où ma liste coûte-t-elle le moins cher ? Une réponse en une phrase, un classement, puis les prix article par article, côte à côte. */
import * as C from '/partage/calcul.js';
import { enseigne } from '/partage/enseignes.js';
import { A, chargerMagasins, chercherPrix, jouer } from './actions.js';
import { F, alertePrix, calc, comparaison, prixEstime, rienIci } from './ecrans.js';
import { D, S, saisir } from './fenetres.js';
import { E, N, P, auj, garderPref, lieu, maison, seance } from './noyau.js';
import { G, bouton, chips, courant, distance, dp, esc, eur, fenetre, gn, ic, logo, miens, perime, prixAuto, q, t, titre, toast } from './outils.js';

/* Coût d'une recherche chez ReefAPI, relevé sur de vraies réponses : 2 crédits pour ces enseignes, 3 pour les autres. */
const COUT = { carrefour: 2, rewe: 2, 'aldi-de': 2 }; export const cout = (m, n) => n * (COUT[enseigne(m).auto] || 3);
const LOT = 40, COURT = 12;
/** Prix qui manquent dans ce magasin, les articles les plus chers d'abord : ce sont eux qui font la différence. */
function aDemander(m) {
  const { buy } = calc(), cle = seance().cle, poids = id => Math.max(0, ...miens().map(x => { const p = C.prixDe(E(), x.id, id); return p ? p.p * C.paquets(E(), x.id, id, buy[id], cle).n : 0; }));
  return prixAuto(m) ? Object.keys(buy).filter(id => perime(m, id) && !rienIci(m.id, id)).map(id => [poids(id), id]).sort((a, b) => b[0] - a[0]).slice(0, LOT).map(x => x[1]) : [];
}
/** Le point de vente le plus proche de chaque enseigne à prix automatiques qu'on ne compare pas encore. */
function voisins() {
  const deja = new Set(miens().map(m => enseigne(m).auto).filter(Boolean)), vus = new Set, pays = lieu()?.pays;
  return (F.autour || []).map(s => ({ ...s, pays })).filter(s => { const e = enseigne(s).auto; return e && !deja.has(e) && !vus.has(e) && vus.add(e); }).slice(0, 5);
}
const nomDe = id => esc(E().mag[id]?.n || '');
/** La réponse d'abord : qui est le moins cher, de combien, et ce qu'il reste du budget. */
function verdict(surs, reste) {
  if (surs.length < 2) return `<div class="bloc reponse"><b>${t('cmpNoAnswer')}</b><p>${t(miens().length < 2 ? 'cmpNeedTwo' : 'cmpNeedPrices')}</p></div>`;
  const [a, b] = surs, d = b.v - a.v, r = reste === null ? '' : reste >= a.v ? `${t('cmpStay')} ${eur(reste - a.v)}.` : `<span class="w">${t('cmpOver')} ${eur(a.v - reste)}.</span>`;
  return `<div class="bloc reponse">${logo(a.s)}<b>${d < .5 ? t('cmpSame') : `${esc(a.s.n)} ${t('cmpIs')}`}</b><p>${d < .5 ? `${esc(a.s.n)}, ${esc(b.s.n)}${dp()}${prixEstime(a)}.` : `${prixEstime(a)}, ${eur(d)} ${t('cmpLess')} ${esc(b.s.n)}.`} ${r}</p>${a.absents ? `<p><span class="w">${a.absents} ${t(a.absents > 1 ? 'notFoundN' : 'notFound1')}</span> ${t('cmpThere')} ${a.id === courant()?.id ? `<button class="link" data-a="manquants">${t('cmpWhere')}</button>` : ''}</p>` : ''}</div>`;
}
/** Une colonne par magasin, une ligne par article, le moins cher en évidence. Toucher une ligne ouvre l'article. */
function tableau(M, cle) {
  const { buy } = calc(), cols = M.filter(x => x.ici), vue = S.filtreCmp || 'ecart'; if (!cols.length) return '';
  const tout = C.parArticle(E(), cols.map(x => x.id), buy, cle), pas = tout.filter(l => cols.some(x => C.absent(E(), x.id, l.id))), choisies = vue === 'pas' ? pas : tout, L = S.toutCmp ? choisies : choisies.slice(0, COURT);
  const cellule = (l, x) => { const p = l.prix[x.id]; return p ? `<td class="${l.ecart > .004 && p.c <= l.min + .004 ? 'mini' : ''}"><b class="num">${eur(p.c)}</b><small>${p.n > 1 ? `${p.n} × ` : ''}${G(l.id).rayon === 'maison' ? '' : q(p.k, G(l.id).u)}</small></td>` : `<td class="rien"><small>${C.absent(E(), x.id, l.id) ? `<span class="w">${t('cmpNot')}</span>` : t('cmpUnknown')}</small></td>`; };
  return `<section>${titre(t('cmpByItem'))}<small>${t('cmpByItemNote')}</small>${pas.length ? chips('filtrecmp', [['ecart', t('cmpGaps')], ['pas', `${t('cmpNots')} (${pas.length})`]], vue) : ''}<div class="defile"><table class="prixcote"><thead><tr><th>${t('cmpItem')}</th>${cols.map(x => `<th>${logo(x.s)}<span>${esc(x.s.n)}</span></th>`).join('')}</tr></thead>
    <tbody>${L.map(l => `<tr data-a="item" data-v="${l.id}"><th scope="row"><button>${esc(gn(l.id))}</button><small>${q(buy[l.id], G(l.id).u)}</small></th>${cols.map(x => cellule(l, x)).join('')}</tr>`).join('')}</tbody></table></div>${choisies.length > L.length ? `<div class="btns">${bouton('toutcmp', `${t('seeAll')} (${choisies.length})`, { alt: 1 })}</div>` : ''}</section>`;
}
Object.assign(D, {
  comparer(garde) {
    if (!garde) saisir({ compare: 1 }); const cle = seance().cle, { buy } = calc(), n = Object.keys(buy).length, M = comparaison(miens()).sort((a, b) => C.fiable(b) - C.fiable(a) || a.v - b.v), surs = M.filter(C.fiable), b = C.budget(E(), auj()), reste = b.bud ? b.bud - b.depense : null, V1 = voisins();
    const manque = miens().map(m => [m, aDemander(m)]).filter(x => x[1].length), aPayer = manque.reduce((a, [m, L]) => a + cout(m, L.length), 0), nbPrix = manque.reduce((a, x) => a + x[1].length, 0), duo = C.partager(E(), miens().map(m => m.id), buy, cle);
    const ligne = x => `<div class="rang"><div class="next">${logo(x.s)}<span><b>${esc(x.s.n)}</b><small>${x.ici} ${t('outOf')} ${n} ${t('known')}${x.absents ? `, <span class="w">${x.absents} ${t(x.absents > 1 ? 'notFoundN' : 'notFound1')}</span>` : ''}${prixAuto(x.s) ? '' : `. ${t('cmpManual')}`}</small></span><span class="cout"><b class="num">${prixEstime(x)}</b>${C.fiable(x) && surs.length > 1 ? x === surs[0] ? `<small class="best">${t('cheapest')}</small>` : `<small>+${eur(x.v - surs[0].v)}</small>` : ''}</span></div>${x.s.id === courant()?.id ? `<small class="ici">${ic('check')} ${t('cmpHere')}</small>` : `<button class="link" data-a="cmpici" data-v="${esc(x.s.id)}">${t('cmpMain')}</button>`}</div>`;
    fenetre(t('compareStores'), `${verdict(surs, reste)}${alertePrix()}
    ${F.prix ? `<div class="prog" role="status"><span>${t('getting')}, ${F.prix.fait}/${F.prix.n}</span><button class="link" data-a="stopprix">${t('stop')}</button></div>` : nbPrix && N.credits?.actif ? `<div class="btns">${bouton('cmptout', `${t('cmpGetAll')} (${nbPrix})`, { i: 'magnifying-glass' })}</div><p class="hint">${aPayer} ${t('cmpCost')}. ${t('crLeft')}${dp()}${N.credits.reste ?? '?'}.</p>` : ''}
    <section>${titre(t('cmpRank'))}<small>${t('cmpFor')} ${n} ${t(n > 1 ? 'items' : 'item1')}.${M.some(x => x.estimes && C.fiable(x)) ? ` ${t('cmpNote')}` : ''}</small>${M.map(ligne).join('')}</section>
    ${duo && duo.gain >= 1 ? `<section class="bloc duo">${titre(t('cmpDuo'))}<p>${nomDe(duo.a)}, ${t('cmpDuoAnd')} ${nomDe(duo.b)} ${t('cmpDuoFor')} ${duo.ids.length} ${t(duo.ids.length > 1 ? 'items' : 'item1')}${dp()}<b class="num">${eur(duo.v)}</b>, ${eur(duo.gain)} ${t('cmpDuoLess')}.</p><p class="hint">${duo.ids.slice(0, 6).map(i => esc(gn(i))).join(', ')}${duo.ids.length > 6 ? '…' : ''}</p><div class="btns">${bouton('repartir', t('cmpSplit'), { i: 'arrows-left-right', alt: 1 })}</div></section>` : ''}
    ${tableau(M, cle)}
    ${lieu() ? `<section>${titre(t('cmpAround'))}${F.erreur ? `<p class="hint">${esc(F.erreur)}</p>` : !F.autour ? `<p class="hint" role="status">${t('loading')}…</p>` : V1.length ? V1.map(s => `<div class="line"><span class="cmpv">${logo(s)}<span><b>${esc(s.n)}</b><br><small>${distance(s)} km</small></span></span>${F.prix ? '' : `<button class="link" data-a="cmpajout" data-v="${esc(s.id)}">${t('cmpAdd')}</button>`}</div>`).join('') : `<p class="hint">${t('cmpNone')}</p>`}</section>` : `<button class="slot" data-a="place">${ic('map-pin')}<span>${t('needPlace')}</span></button>`}`, garde);
  },
});
Object.assign(A, {
  versrepas() { A.tab('week'); },
  magauto() { F.mag = 'auto'; A.tab('stores'); },
  async comparer() { D.comparer(); if (lieu() && !F.autour) { await chargerMagasins(); if (S.compare) D.comparer(1); } },
  filtrecmp(v) { S.filtreCmp = v; S.toutCmp = 0; D.comparer(1); }, toutcmp() { S.toutCmp = 1; D.comparer(1); },
  /** Tous les prix manquants, magasin après magasin. Un arrêt ou un refus du service arrête tout. */
  async cmptout() { for (const m of miens()) { const L = aDemander(m); if (L.length && !await chercherPrix(L, false, m.id)) break; } },
  cmpici(v) { P.mag[maison()] = v; garderPref(); jouer([], ''); toast(`${t('cmpMain')}${dp()}${miens().find(m => m.id === v)?.n || ''}`); },
  /** Chaque article dans celui des deux magasins où il est le moins cher. La liste se découpe alors en deux étapes. */
  repartir() {
    const { buy } = calc(), d = C.partager(E(), miens().map(m => m.id), buy, seance().cle); if (!d) return; P.mag[maison()] = d.a; garderPref();
    jouer(Object.keys(buy).filter(i => d.ids.includes(i) || E().achat[i]).map(i => ['achat', i, d.ids.includes(i) ? d.b : C.prixDe(E(), d.a, i) ? null : E().achat[i] || null]), t('cmpSplitDone'));
  },
  /** L'enseigne voisine rejoint nos magasins, sans changer celui où l'on fait les courses, puis ses prix sont cherchés. */
  cmpajout(v) {
    const s = F.autour?.find(x => x.id === v); if (!s || F.prix) return; const ici = courant(); if (ici && !P.mag[maison()]) { P.mag[maison()] = ici.id; garderPref(); }
    jouer([['mag', v, { n: s.n, a: s.a, m: s.m || '', lat: s.lat, lon: s.lon, pays: lieu().pays }]], '', { ouvert: 1 }); D.comparer(1); const m = miens().find(x => x.id === v), L = m ? aDemander(m) : []; if (L.length) chercherPrix(L, false, v);
  },
});
