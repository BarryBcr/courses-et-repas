/**
 * L'écran Réserves : ce qu'il faut manger vite, ce qui se termine, puis le reste là où on le range. Chaque ligne se corrige sans ouvrir de fiche.
 * S'y ajoutent « J'ai cuisiné » (voir suivi.js) et la vérification de la semaine. Les règles sont dans partage/reserves.js et partage/calcul.js.
 */
import { aPreciser, preciser } from '/partage/anciens.js';
import * as C from '/partage/calcul.js';
import { menager, trouverArticle } from '/partage/articles.js';
import { ecart, plus } from '/partage/dates.js';
import { ING } from '/partage/ingredients.js';
import { QUESTIONS, aVerifier, confirmer, doser, douteux, jeter, ranges, saut } from '/partage/reserves.js';
import { tarif } from '/partage/cout.js';
import { TOUS } from '/partage/restes.js';
import { etatDe } from '/partage/suivi.js';
import { A, jouer, libre, redessiner } from './actions.js';
import { F, V, calc } from './ecrans.js';
import { D, S, saisir } from './fenetres.js';
import { E, N, auj, faire, faireBrut, nouvelId } from './noyau.js';
import { $, DEC, ERRZ, G, bouton, champ, cherche, courant, dp, esc, fenetre, gn, ic, jm, mal, nm, nombre, plat, q, t, titre, unite, vide } from './outils.js';

const horizon = () => C.seanceTout(E(), auj()).au;

/* ---------- lignes ---------- */
/** Nom, quantité et date à gauche ; moins, plus et « Fini » à droite. */
function ligne(x, { cuisine, buy = {} } = {}) {
  const g = G(x.i), nom = esc(gn(x.i)), n1 = saut(g), tout = x.q > 0 && x.gel === x.q, d = x.exp && ecart(auj(), x.exp), veut = x.q ? Math.round(C.prendreDans(E(), x.i, auj(), horizon()).besoin * 10) / 10 : 0;
  const date = !x.exp ? '' : `<small class="${d < 3 && !tout ? 'w' : ''}">${tout ? `${ic('snowflake')} ` : ''}${d < 0 && !tout ? t('expired') : `${t('until')} ${jm(x.exp)}`}</small>`, geste = (n, i, s) => `<button class="geste" data-a="provdose" data-v="${x.i}|${n}" aria-label="${nom}, ${s}${q(n1, g.u)}">${ic(i)}</button>`;
  return `<div class="prov"><button class="qui" data-a="aliment" data-v="${x.i}"><b>${nom}</b><small class="num">${x.presse && x.presse < x.q ? `${q(x.presse, g.u)} / ` : ''}${x.q ? q(x.q, g.u) : t('noneLeft')}${x.gel && !tout ? `, ${ic('snowflake')} ${q(x.gel, g.u)}` : ''}</small>${date}${veut ? `<small>${t('mealsNeed')} ${q(veut, g.u)}</small>` : ''}${buy[x.i] ? `<small>${t('pvOnList')}</small>` : ''}</button>${x.q ? geste(-n1, 'minus', '-') : '<span></span>'}${geste(n1, 'plus', '+')}${x.q ? `<button class="link" data-a="provfini" data-v="${x.i}" aria-label="${nom}, ${t('pvGone')}">${t('pvGone')}</button>` : '<span></span>'}${x.perime ? `<button class="mbtn" data-a="jeter" data-v="${x.i}">${t('fxTrash')}</button>` : ''}${cuisine && !x.perime ? `<button class="mbtn" data-a="cuisineravec" data-v="${x.i}">${ic('cooking-pot')}<span>${t('pvCook')}</span></button>` : ''}</div>`;
}
const bloc = (nom, L, o) => L.length ? `<section>${titre(nom)}${L.map(x => ligne(x, o)).join('')}</section>` : '';

/* ---------- repas du jour ---------- */
const repasDuJour = () => TOUS.map(s => `${auj()}|${s}`).filter(k => aCuisiner(k) || C.dejaCuit(E(), k));
/** Un reste, ou un repas où personne ne mange, ne se cuisine pas. */
function aCuisiner(k) { const e = E().plan[k]; return !!e && k.slice(0, 10) === auj() && !e.reste && (e.n ?? e.p) > 0 && !!C.recette(N.E, e.r); }
const menu = () => { const L = repasDuJour(); return L.length ? `<section>${titre(t('pvMenu'))}${L.map(k => `<div class="line"><span><b>${esc(nm(C.recette(N.E, E().plan[k].r).n))}</b><br><small>${t(k.slice(11))}</small></span>${etatDe(E(), k) === 'cuit' ? `<small class="best">${ic('check')} ${t('pvDoneShort')}</small>` : `<button class="mbtn" data-a="etat" data-v="1|${k}">${ic('cooking-pot')}<span>${t('pvCooked')}</span></button>`}</div>`).join('')}</section>` : ''; };

/* ---------- écran ---------- */
/** Un vieux pot « Cumin et paprika » : on demande une fois ce que c'est. Montré aussi à l'accueil, car la liste rachète les deux tant qu'on n'a pas répondu. */
V.vieuxPots = () => aPreciser(E()).map(x => `<button class="line rap" data-a="preciser" data-v="${x.i}">${ic('jar')}<span><b>${t('whichOne')}</b><small>${esc(gn(x.i))}, ${q(x.q, G(x.i).u)}</small></span>${ic('caret-right')}</button>`).join('');
D.preciser = i => { const x = aPreciser(E()).find(y => y.i === i); if (!x) return; saisir({ pot: i }); const b = (v, n) => `<button class="line" data-a="potest" data-v="${v}"><b>${esc(n)}</b>${ic('caret-right')}</button>`; fenetre(t('whichOne'), `<p class="hint">${t('whichNote').replace('{x}', `${esc(gn(i))}, ${q(x.q, G(i).u)}`)}</p>${x.choix.map(c => b(c, gn(c))).join('')}${b(x.choix.join(' '), t('bothOnes'))}${b('', t('noneLeft'))}`); };
V.reserves = () => {
  const L = douteux(E(), auj(), horizon()), rappel = aVerifier(E(), auj(), L);
  return `${V.vieuxPots()}${rappel ? `<button class="line rap" data-a="verifier">${ic('clock-countdown')}<span><b>${t('pvCheck')}</b><small>${t('pvCheckNote')}</small></span>${ic('caret-right')}</button>` : ''}
  <div class="esp">${cherche('pvFind', F.q)}</div><div class="btns">${bouton('scan', t('scanCode'), { i: 'barcode', alt: 1 })}</div><div id="res">${V.resReserves()}</div>
  <div class="btns">${bouton('addstock', t('addStock'), { i: 'plus', alt: 1 })}${rappel ? '' : bouton('verifier', t('pvCheck'), { i: 'check', alt: 1 })}</div><p class="hint">${t('stockNote')}</p>`;
};
/** Sans recherche : les blocs. Avec : les réserves de ce nom, puis de quoi ajouter ce qui n'y est pas. */
V.resReserves = () => {
  const R = ranges(E(), auj(), horizon()), k = plat(F.q), { buy } = calc();
  if (k) {
    const dit = i => [].concat(G(i).n).some(n => plat(n).includes(k)), L = Object.values(R).flat().filter(x => dit(x.i)), la = new Set(L.map(x => x.i));
    const neufs = Object.keys({ ...ING, ...N.E.ings }).filter(i => !la.has(i) && G(i).rayon !== 'maison' && dit(i)).sort((a, b) => plat(gn(b)).startsWith(k) - plat(gn(a)).startsWith(k) || gn(a).localeCompare(gn(b))).slice(0, 6), connu = trouverArticle(N.E, F.q);
    /* « PQ », « sopalin » : reconnus par un autre nom que le leur. */
    if (connu && !la.has(connu) && !neufs.includes(connu)) neufs.unshift(connu);
    return `${L.map(x => ligne(x, { buy })).join('') || `<p class="hint">${t('pvNoMatch')}</p>`}<section>${titre(t('pvAdd'))}${neufs.map(i => `<button class="line" data-a="provajout" data-v="${i}"><span><b>${esc(gn(i))}</b><br><small>${G(i).rayon === 'maison' ? t('homeAisle') : q(G(i).paquet, G(i).u)}</small></span>${ic('plus')}</button>`).join('')}${connu ? '' : `<button class="line" data-a="provneuf"><b>« ${esc(F.q.trim())} »</b>${ic('plus')}</button>`}</section>`;
  }
  const n = Object.values(R).flat().length;
  return `${menu()}${n ? '' : vide('jar', t('emptyStock'))}${bloc(t('pvEat'), R.vite, { cuisine: 1, buy })}${bloc(t('pvSoon'), R.bientot, { buy })}${bloc(t('pvFridge'), R.frigo, { buy })}${bloc(t('inFreezer'), R.congel, { buy })}${bloc(t('pvPantry'), R.placard, { buy })}`;
};

/* ---------- vérification de la semaine ---------- */
const RAISON = x => x.raison === 'trop' ? t('pvOdd') : x.raison === 'perime' ? t('expired') : `${t('pvOld')} ${jm(x.depuis)}`;
/** Une question par ligne. La liste est figée à l'ouverture, et la réponse s'annule sur place : le message du bas est hors d'atteinte sous une fenêtre ouverte. */
D.verifier = garde => {
  const reponse = (x, r) => `<div class="dit"><span><b>${esc(gn(x.i))}</b><small>${r.n ? q(r.n, G(x.i).u) : t('pvGone')}</small></span><button class="link" data-a="verifannule" data-v="${x.i}">${t('undo')}</button></div>`;
  const question = x => `<b>${esc(gn(x.i))}, ${q(x.q, G(x.i).u)}</b><small class="${x.raison === 'vieux' ? '' : 'w'}">${RAISON(x)}</small>${S.corrige === x.i ? `${champ(`${t('qLeft')} (${unite(G(x.i).u)})`, 'fvq', '', DEC)}${ERRZ}<div class="btns">${bouton('verifcorrige', t('save'), { v: x.i })}</div>` : `<small>${t('pvAsk')}</small><div class="trio"><button data-a="verifoui" data-v="${x.i}" aria-label="${esc(gn(x.i))}, ${t('pvYes')}">${t('pvYes')}</button><button data-a="verifnon" data-v="${x.i}" aria-label="${esc(gn(x.i))}, ${t('pvGone')}">${t('pvGone')}</button><button data-a="verifcorr" data-v="${x.i}" aria-label="${esc(gn(x.i))}, ${t('pvFix')}">${t('pvFix')}</button></div>`}`;
  fenetre(t('pvCheck'), `${S.douteux.length ? S.douteux.map(x => `<div class="doute">${S.rep[x.i] ? reponse(x, S.rep[x.i]) : question(x)}</div>`).join('') : `<p class="hint">${t('pvAllGood')}</p>`}<div class="btns">${bouton('veriffin', t('finish'))}</div>`, garde);
};
/** Garde de quoi revenir sur cette seule réponse. */
function repondre(i, n) { S.rep[i] = { n, inverse: faire(confirmer(E(), i, n, auj(), nouvelId)) }; S.corrige = null; redessiner(true); D.verifier(1); }

const nomQ = (i, n) => `${gn(i)}${dp()}${n ? q(n, G(i).u) : t('pvGone')}`, quantite = i => Object.values(E().pan).reduce((a, p) => p.i === i ? a + p.q : a, 0);
/** La saisie est vidée des deux côtés : tant que le clavier est ouvert, seuls les résultats sont redessinés. */
const viderRecherche = () => { F.q = ''; if ($('q')) $('q').value = ''; };
Object.assign(A, {
  provdose(v) { const [i, n] = v.split('|'); jouer(doser(E(), i, +n, auj(), nouvelId), nomQ(i, Math.max(0, quantite(i) + +n))); },
  jeter(i) { const id = i || S.ali; jouer(jeter(E(), id, auj(), tarif(E(), courant()?.id)(id), nouvelId), `${gn(id)}${dp()}${t('fxTrashed')}`); },
  provfini(i) { jouer(confirmer(E(), i, 0, auj(), nouvelId), nomQ(i, 0)); },
  /** Un paquet, avec sa durée habituelle ; moins et plus corrigent juste après. */
  provajout(i) { const g = G(i); viderRecherche(); if (g.rayon === 'maison') return jouer([['foyer', i, { j: E().foyer[i]?.j || g.garde, d: auj() }]], `${t('added')}${dp()}${gn(i)}, ${t('homeAisle')}`); jouer([['pan', nouvelId(), { i, q: g.paquet, exp: plus(auj(), g.garde) }]], nomQ(i, quantite(i) + g.paquet)); },
  /** Un nom que l'app ne connaît pas. Un produit ménager rejoint le suivi de la maison, pas la cuisine. */
  provneuf() {
    const s = F.q.replace(/\s+/g, ' ').trim(); if (!s) return; viderRecherche(); const maison = menager(s), [i, o] = maison ? libre(s, 'maison', 45) : libre(s);
    jouer([o, maison ? ['foyer', i, { j: 45, d: auj() }] : ['pan', nouvelId(), { i, q: 1, exp: plus(auj(), 30) }]], `${t('added')}${dp()}${s}${maison ? `, ${t('homeAisle')}` : ''}`);
  },
  preciser: i => D.preciser(i), potest(v) { jouer(preciser(E(), S.pot, v ? v.split(' ') : [], nouvelId), t('saved')); },
  verifier() { saisir({ douteux: douteux(E(), auj(), horizon()).slice(0, QUESTIONS), rep: {} }); D.verifier(); },
  verifoui(i) { const x = S.douteux.find(y => y.i === i); S.rep[i] = { n: x.q, inverse: faire([['verif', i, { d: auj(), q: x.q }]]) }; redessiner(true); D.verifier(1); },
  verifnon: i => repondre(i, 0), verifcorr(i) { S.corrige = i; D.verifier(1); $('fvq')?.focus(); },
  verifcorrige(i) { const n = nombre('fvq'); if (!(n >= 0 && n < 1e6)) return mal('bad'); repondre(i, n); },
  verifannule(i) { faireBrut(S.rep[i].inverse); delete S.rep[i]; redessiner(true); D.verifier(1); },
  veriffin() { jouer([['verif', 'semaine', { d: auj() }]], t('pvChecked')); },
});
