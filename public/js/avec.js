/** « J'ai des pommes de terre » : chercher une recette par ce qu'on a. On touche un aliment de la maison, ou on écrit une phrase dans la recherche. */
import * as C from '/partage/calcul.js';
import { coutPlat, tarif } from '/partage/cout.js';
import { aFinir, chercherAvec, reconnus } from '/partage/depuis-ingredients.js';
import { compterLieux, estDe } from '/partage/pays.js';
import { convient } from '/partage/restes.js';
import { A, redessiner } from './actions.js';
import { F, V, manque } from './ecrans.js';
import { D, S, blocs } from './fenetres.js';
import { rangeeLieux } from './lieux.js';
import { E, N, P, auj, garderPref } from './noyau.js';
import { $, G, bouton, cherche, coeur, courant, dp, esc, eur, fermer, gn, ic, nm, photo, t, vide, tempsDit } from './outils.js';
import { chercherAussi } from './suggestions.js';
import { bilan, etiquette } from './verdicts.js';

/** Là où se gardent les choix : la fenêtre d'un repas a les siens, l'onglet Recettes les siens. */
const source = () => $('dlg').open && S.liste ? S : F, choisis = () => source().avec || [];
/** Raccourcis au-dessus des résultats : les aliments touchés, puis ceux de la maison, le plus pressé d'abord. */
export function rangee(sel = choisis()) {
  const L = [...new Set([...sel, ...aFinir(E(), auj())])].filter(i => G(i)); if (!L.length) return '';
  return `<h3>${t('iHave')}</h3><div class="chips" role="group" aria-label="${t('iHave')}">${L.map(i => `<button data-a="avec" data-v="${i}" aria-pressed="${sel.includes(i)}">${esc(gn(i))}</button>`).join('')}</div>`;
}
/** Recettes de chez nous pour ce texte et ces aliments, ou null si rien n'est demandé. */
export function trouvees(texte, ids = choisis(), R = C.recettes(E())) { if (!texte.trim() && !ids.length) return null; const like = E().like; return chercherAvec(N.E, R, { texte, ids, note: r => (like[r.id] || 0) + (bilan(r).v === 'ok' ? 1 : -2) }); }
/** Ce que l'app a compris de la phrase, pour qu'on voie tout de suite une erreur. */
export function compris(texte, ids = choisis()) { const T = reconnus(N.E, texte).termes, L = [...ids.map(i => gn(i)), ...T.filter(x => !x.some(i => ids.includes(i))).map(x => gn(x[0]))]; return L.length ? `<h3>${t('madeWith')} ${esc(L.join(', '))}</h3>` : ''; }
export const sert = x => x.sur > 1 && x.n < x.sur ? `, ${t('usesOnly')} ${x.sert.map(gn).join(', ')}` : '';

/** Semaine : la recherche remplace le planning tant qu'on cherche. */
V.resPlan = () => {
  const L = trouvees(F.q); if (!L) return V.plan(); chercherAussi(F.q.trim(), 'mondeici');
  return `${rangee()}${compris(F.q)}${L.length ? L.slice(0, 30).map(x => `<button class="pick" data-a="rec" data-v="${x.r.id}">${photo(x.r)}<span>${esc(nm(x.r.n))}<small>${tempsDit(x.r.t)}${esc(sert(x))}</small>${etiquette(x.r)}</span>${ic('plus')}</button>`).join('') : vide('bowl-food', t('noRecipe'))}<div id="mondeici"></div><div class="btns">${bouton('ia', t('askThis'), { i: 'sparkle', alt: 1 })}</div>`;
};
/** « 5,20 € environ, 2,60 € par personne ». Les pincées sans prix sont nommées ; trop de prix manquent : rien. */
blocs.cout = (r, p) => { const c = coutPlat(E(), r, p, tarif(E(), courant()?.id)), sans = c && [...c.sans.map(gn), ...c.x]; return c ? `, ${t('cuAbout')} ${eur(c.total)}${p > 1 ? `, ${eur(c.personne)} ${t('cuEach')}` : ''}${sans.length ? `<br><small>${t('cuNotCounted')}${dp()}${esc(sans.join(', '))}</small>` : ''}` : ''; };
/** Coût par personne de chaque recette dont assez de prix sont connus, la moins chère d'abord. */
const parPrix = L => { const u = tarif(E(), courant()?.id); return L.map(x => ({ ...x, cout: coutPlat(E(), x.r, 1, u)?.personne })).filter(x => x.cout !== undefined).sort((a, b) => a.cout - b.cout); };
V.resRec = pret => {
  if (F.rec === 'monde') return rangee() + V.monde(pret); const f = F.rec, like = E().like, stock = new Map(C.avecReserves(E(), auj()).map(x => [x.r.id, x]));
  const va = r => f === 'all' || f === 'prix' || (f === 'stock' && stock.has(r.id)) || (f === 'like' && like[r.id] > 0) || (f === 'own' && r.own) || (f === 'sur' && bilan(r).v === 'ok') || (f === 'm' && r.s.includes('m')) || (f === 'ld' && r.s.includes('ld'));
  const X = trouvees(F.q), tri = f === 'prix' ? parPrix : x => x, partout = (X || (f === 'stock' ? [...stock.values()] : C.recettes(E()).map(r => ({ r })).sort((a, b) => (like[b.r.id] || 0) - (like[a.r.id] || 0)))).filter(x => va(x.r)), L = tri(partout.filter(x => estDe(x.r, F.region, F.pays)));
  return `${rangee()}${rangeeLieux(compterLieux(partout.map(x => x.r)), F)}${compris(F.q)}${f === 'prix' ? `<p class="hint">${t('cuCheapNote')}</p>` : ''}${L.length ? `<div class="grid esp">${L.map((x, i) => `<button class="rec${i === 0 && L.length % 2 ? ' big' : ''}" data-a="rec" data-v="${x.r.id}">${photo(x.r)}${esc(nm(x.r.n))}<small>${f === 'stock' ? manque(stock.get(x.r.id)) : f === 'prix' ? `${eur(x.cout)} ${t('cuEach')}` : `${tempsDit(x.r.t)}${coeur(x.r)}${X ? esc(sert(x)) : ''}`}</small>${etiquette(x.r)}</button>`).join('')}</div>` : vide('bowl-food', t(f === 'stock' ? 'noCook' : f === 'prix' ? 'cuNoPrices' : 'noRecipe'))}${X ? `<div class="btns">${bouton('flt', t('searchWorld'), { i: 'globe-hemisphere-west', v: 'monde', alt: 1 })}</div>` : ''}`;
};
Object.assign(A, {
  avec(i) {
    const L = choisis(), N1 = L.includes(i) ? L.filter(x => x !== i) : [...L, i].slice(-5);
    if ($('dlg').open && S.liste) { S.avec = N1; D.filtrer(); } else { F.avec = N1; redessiner(true); }
  },
  /** Une région, puis un pays de cette région. Changer de région oublie le pays. */
  region(v) { choisirLieu({ region: v, pays: '' }); }, pays(v) { choisirLieu({ pays: v }); },
  /** Depuis les réserves : toutes les recettes qui finissent cet aliment. */
  cuisineravec(i) { fermer(); P.tab = 'week'; P.sub = 'recipes'; F.rec = 'all'; F.q = ''; F.avec = [i]; F.region = F.pays = ''; garderPref(); redessiner(); },
});
const choisirLieu = o => { const s = source(); Object.assign(s, o); if (s === S) D.filtrer(); else redessiner(true); };
/* Fenêtre de choix d'un repas. Une région seule garde les plats de ce moment ; un mot ou un aliment cherche partout, comme avant. Les choix de l'onglet Recettes (F) n'y entrent jamais. */
const pourRepas = k => trouvees(k, S.avec || []) || chercherAvec(N.E, C.recettes(E()).filter(r => convient(r, S.ctx.split('|')[1])), { note: r => (E().like[r.id] || 0) + (bilan(r).v === 'ok' ? 1 : -2) });
const enTete = k => rangee(S.avec || []) + rangeeLieux(compterLieux(pourRepas(k).map(x => x.r)), S);
/** Résultats, raccourcis et recettes du monde. */
D.filtrer = () => { const k = $('fr1')?.value.trim() || '', on = !!(k || S.avec?.length || S.region), x = [...$('avecs').querySelectorAll('.chips')].map(e => e.scrollLeft); $('avecs').innerHTML = enTete(k); $('avecs').querySelectorAll('.chips').forEach((e, i) => { e.scrollLeft = x[i] || 0; }); $('chx').innerHTML = S.liste(k); $('reco').hidden = $('tps').hidden = on; chercherAussi(k, 'plusmonde'); };
Object.assign(blocs, { trouvees: k => k.trim() || S.avec?.length || S.region ? pourRepas(k).filter(x => estDe(x.r, S.region, S.pays)) : null, compris: k => compris(k, S.avec || []), rangee: () => enTete('') });
