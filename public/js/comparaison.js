/** Où ma liste coûte-t-elle le moins cher, et que restera-t-il du budget ? Compare nos magasins, et propose les enseignes voisines à prix automatiques. */
import * as C from '/partage/calcul.js';
import { enseigne } from '/partage/enseignes.js';
import { A, chargerMagasins, chercherPrix, jouer } from './actions.js';
import { F, alertePrix, calc, comparaison, prixEstime } from './ecrans.js';
import { D, S, saisir } from './fenetres.js';
import { E, N, P, auj, garderPref, lieu, maison, sem } from './noyau.js';
import { bouton, courant, distance, esc, eur, fenetre, ic, logo, miens, perime, prixAuto, t, titre, toast } from './outils.js';

/* Coût d'une recherche chez ReefAPI, relevé sur de vraies réponses : 2 crédits pour ces enseignes, 3 pour les autres. */
const COUT = { carrefour: 2, rewe: 2, 'aldi-de': 2 }, cout = (m, n) => n * (COUT[enseigne(m).auto] || 3);
/** Les articles les plus lourds dont le prix manque ici, juste assez pour que 60 % de la valeur du panier soit réelle : on conclut en une recherche, au moindre coût.
 * Une fois ce seuil passé, le reste est proposé par paquets de 25. Sans aucun prix de référence, on commence par 12 articles. */
function aDemander(m) {
  const { buy } = calc(), ids = Object.keys(buy), poids = {}; for (const id of ids) poids[id] = Math.max(0, ...miens().map(x => { const p = C.prixDe(E(), x.id, id); return p ? p.p * C.paquets(E(), x.id, id, buy[id], sem()).n : 0; }));
  const manque = ids.filter(id => C.magasinDe(E(), id, m.id) === m.id && perime(m, id)).sort((a, b) => poids[b] - poids[a]), but = ids.reduce((a, id) => a + poids[id], 0) * .6; if (!but) return manque.slice(0, 12);
  let sur = ids.filter(id => !manque.includes(id)).reduce((a, id) => a + poids[id], 0); if (sur >= but) return manque.slice(0, 25); const L = []; for (const id of manque) { if (sur >= but) break; L.push(id); sur += poids[id]; } return L;
}
/** Le point de vente le plus proche de chaque enseigne à prix automatiques qu'on ne compare pas encore. */
function voisins() {
  const deja = new Set(miens().map(m => enseigne(m).auto).filter(Boolean)), vus = new Set, pays = lieu()?.pays;
  return (F.autour || []).map(s => ({ ...s, pays })).filter(s => { const e = enseigne(s).auto; return e && !deja.has(e) && !vus.has(e) && vus.add(e); }).slice(0, 5);
}
Object.assign(D, {
  comparer(garde) {
    if (!garde) saisir({ compare: 1 }); const n = Object.keys(calc().buy).length, M = comparaison(miens()).sort((a, b) => C.fiable(b) - C.fiable(a) || a.v - b.v), surs = M.filter(C.fiable), mini = surs[0]?.v, b = C.budget(E(), auj()), reste = b.bud ? b.bud - b.depense : null, V1 = voisins();
    const ligne = x => { const L = prixAuto(x.s) ? aDemander(x.s) : [], ecartBudget = reste === null ? null : reste - x.v, ok = C.fiable(x);
      return `<section class="bloc cmp"><div class="next">${logo(x.s)}<span><b>${esc(x.s.n)}</b><small>${x.s.own ? '' : `${distance(x.s)}\u00a0km, `}${x.connus} ${t('outOf')} ${n} ${t('known')}${x.estimes ? `, ${x.estimes} ${t('guessed')}` : ''}${x.inconnus ? `, ${x.inconnus} ${t('missing')}` : ''}</small></span><b class="num">${prixEstime(x)}</b></div>
      ${ok ? `<p class="hint">${C.fiable(x) && surs.length > 1 ? x === surs[0] ? `<span class="best">${t('cheapest')}</span> ` : `${eur(x.v - mini)} ${t('cmpMore')}. ` : ''}${ecartBudget === null ? '' : ecartBudget >= 0 ? `${t('cmpStay')} ${eur(ecartBudget)}` : `<span class="w">${t('cmpOver')} ${eur(-ecartBudget)}</span>`}</p>` : `<p class="hint">${t('cmpFew')}</p>`}
      ${prixAuto(x.s) ? '' : `<p class="hint">${t('cmpManual')}</p>`}${F.prix ? '' : `<div class="btns">${L.length && N.credits?.actif ? bouton('cmpprix', `${t('cmpGet')} (${L.length}, ${cout(x.s, L.length)} ${t('cmpCost')})`, { v: x.s.id, alt: 1 }) : ''}${x.s.id === courant()?.id ? '' : bouton('cmpici', t('cmpMain'), { v: x.s.id, alt: 1 })}</div>`}</section>`; };
    fenetre(t('compareStores'), `<p class="hint">${t('cmpFor')} ${n} ${t(n > 1 ? 'items' : 'item1')}.${reste === null ? '' : ` ${t('cmpLeft')} : ${eur(reste)}.`} ${t('cmpUsable')} : ${N.credits?.actif ? Math.max(0, Math.min(N.credits.reste ?? Infinity, N.credits.plafond - N.credits.utilises)) : 0}.</p>${alertePrix()}${F.prix ? `<div class="prog" role="status"><span>${t('getting')}, ${F.prix.fait}/${F.prix.n}</span><button class="link" data-a="stopprix">${t('stop')}</button></div>` : ''}
    ${M.map(ligne).join('')}${M.some(x => x.estimes && C.fiable(x)) ? `<p class="hint">${t('cmpNote')}</p>` : ''}
    ${lieu() ? `<section>${titre(t('cmpAround'))}${F.erreur ? `<p class="hint">${esc(F.erreur)}</p>` : !F.autour ? `<p class="hint" role="status">${t('loading')}…</p>` : V1.length ? V1.map(s => `<div class="line"><span class="cmpv">${logo(s)}<span><b>${esc(s.n)}</b><br><small>${distance(s)}\u00a0km</small></span></span>${F.prix ? '' : `<button class="link" data-a="cmpajout" data-v="${esc(s.id)}">${t('cmpAdd')}<br><small>${cout(s, aDemander(s).length) + 1} ${t('cmpCost')}</small></button>`}</div>`).join('') : `<p class="hint">${t('cmpNone')}</p>`}</section>` : `<button class="slot" data-a="place">${ic('map-pin')}<span>${t('needPlace')}</span></button>`}`, garde);
  },
});
const lancer = id => { const m = miens().find(x => x.id === id), L = m ? aDemander(m) : []; if (L.length) chercherPrix(L, false, id); else D.comparer(1); };
Object.assign(A, {
  versrepas() { A.tab('week'); },
  magauto() { F.mag = 'auto'; A.tab('stores'); },
  async comparer() { D.comparer(); if (lieu() && !F.autour) { await chargerMagasins(); if (S.compare) D.comparer(1); } },
  cmpprix: lancer,
  cmpici(v) { P.mag[maison()] = v; garderPref(); jouer([], ''); toast(`${t('cmpMain')} : ${miens().find(m => m.id === v)?.n || ''}`); },
  /** L'enseigne voisine rejoint nos magasins, sans changer celui où l'on fait les courses, puis ses plus gros prix sont cherchés. */
  cmpajout(v) {
    const s = F.autour?.find(x => x.id === v); if (!s || F.prix) return; const ici = courant(); if (ici && !P.mag[maison()]) { P.mag[maison()] = ici.id; garderPref(); }
    jouer([['mag', v, { n: s.n, a: s.a, m: s.m || '', lat: s.lat, lon: s.lon, pays: lieu().pays }]], '', { ouvert: 1 }); D.comparer(1); lancer(v);
  },
});
