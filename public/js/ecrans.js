/** Les cinq écrans : accueil, repas, courses, réserves, magasins. Chacun rend du HTML à partir de l'état, sans le modifier. Les réserves sont dans reserves.js. */
import * as C from '/partage/calcul.js';
import { ecart, plus } from '/partage/dates.js';
import { enseigne } from '/partage/enseignes.js';
import { TOUS } from '/partage/restes.js';
import { enCourses } from './moment.js';
import { horsListe } from '/partage/hors-liste.js';
import { E, N, P, auj, lieu, maison, seance, vue, vueDe } from './noyau.js';
import { G, bouton, cherche, chips, coeur, courant, distance, dt, esc, etatPrix, eur, gn, ic, logo, miens, nm, perime, photo, plat, prixAuto, q, rel, seg, t, titre, vide, vieux, dp } from './outils.js';
import { PHOTOS } from './photos-produits.js';
import { bilan, etiquette } from './verdicts.js';
import { AISLE } from './textes.js';

/** Filtres et recherche de l'écran ouvert ; autour = magasins reçus du serveur ; prix = recherche en cours. */
export const F = { q: '', rec: 'all', mag: 'all', nb: 30, autour: null, erreur: '', prix: null, chez: '' };
const R = id => C.recette(N.E, id);
export const calc = (m = maison()) => C.calculer(vueDe(m), seance(m), auj());
/** Coût prévu des prochaines courses d'une maison, chez son magasin choisi. */
const prevuDe = m => { const c = courant(m); return c ? C.totalReparti(vueDe(m), c.id, calc(m).buy, seance(m).cle) : { v: 0, m: 0 }; };
export const nomDe = g => esc(N.E.gens[g]?.n || '?'), noms = L => L.map(nomDe).join(', ');
/** Total prévu et total des articles cochés, chez le magasin choisi. */
export function panier() {
  const { buy } = calc(), c = courant(), F1 = filtre(), ici = Object.fromEntries(Object.entries(buy).filter(([i]) => !F1 || C.magasinDe(E(), i, c?.id) === F1)), coches = Object.fromEntries(Object.entries(ici).filter(([i]) => E().cart[`${seance().cle}|${i}`])), somme = L => C.totalReparti(E(), c?.id, L, seance().cle);
  return { n: Object.keys(ici).length, nb: Object.keys(coches).length, prevu: somme(ici), pris: somme(coches) };
}
/** Magasin auquel la liste est réduite, tant qu'il reste des articles à y prendre ; null = toute la liste. */
export const filtre = () => F.chez && C.repartir(E(), calc().buy, courant()?.id)[F.chez] ? F.chez : null;
const ICONES = { veg: 'carrot', meat: 'fish', fresh: 'cheese', frozen: 'snowflake', bread: 'bread', dry: 'grains', drink: 'drop', maison: 'spray-bottle', other: 'package' };
/** Photo du produit, ou icône de son rayon quand on n'a pas de photo fidèle. */
const vignette = id => PHOTOS.has(id) ? `<img class="vig" src="/produits/${id}.jpg" alt="" width="44" height="44">` : `<span class="vig">${ic(ICONES[G(id).rayon])}</span>`;

function etapes() {
  const L = [['place', 'st1', !!lieu()], ['tostores', 'st2', miens().length], ['budget', 'st3', E().reg.bud], ['goweek', 'st4', Object.keys(E().plan).length]]; if (L.every(x => x[2])) return '';
  return `<section class="start">${titre(t('start'))}${L.map(([a, k, ok]) => `<button class="line" data-a="${a}"><b>${t(k)}</b>${ic(ok ? 'check-circle' : 'caret-right', ok)}</button>`).join('')}</section>`;
}
const RAPPELS = { congeler: ['snowflake', 'rFreeze', 'tostock'], finir: ['clock-countdown', 'rFinish', 'cook'], sortir: ['thermometer', 'rThaw', 'tostock'], courses: ['basket', 'rShop', 'tolist'], foyer: ['spray-bottle', 'rHouse', 'tohouse'], reste: ['snowflake', 'rThawMeal', 'goweek'] };
/** Un rappel du jour, qui mène là où on peut agir. */
export const ligneRappel = x => { const [i, k, a] = RAPPELS[x.type]; return `<button class="line rap" data-a="${a}">${ic(i)}<span><b>${t(k)}</b><small>${x.ids ? x.ids.map(id => esc(gn(id))).join(', ') : x.plats ? x.plats.map(r => esc(nm(R(r)?.n || '?'))).join(', ') : `${x.n} ${t('items')}`}</small></span></button>`; };
/** Ce qu'il faut sortir du congélateur : montré avec le repas du soir, pas une deuxième fois dans « À penser ». */
export const aSortir = x => x.type === 'sortir' || x.type === 'reste';
const V = {
  home() {
    const S = seance(), j = S.tout ? auj() : C.jourCourses(S.du, auj()), b = C.budget(E(), j), { buy } = calc(), c = courant(), prevu = prevuDe(maison()), aVenir = Object.keys(N.E.maisons).reduce((a, m) => a + prevuDe(m).v, 0), n = Object.keys(buy).length, reste = b.bud - b.depense - aVenir, d = auj();
    const pc = v => b.bud ? Math.min(100, Math.max(0, v / b.bud * 100)) : 0, repas = TOUS.filter(s => R(E().plan[`${d}|${s}`]?.r)), rap = C.rappels(E(), d).filter(x => !aSortir(x)), cuis = C.avecReserves(E(), d).filter(x => bilan(x.r).v === 'ok').slice(0, 6), mois = dt(`${b.mois}-01`, { month: 'long' });
    const carte = b.bud ? `<small>${t('budget')}, ${mois}</small><span class="amt num${reste < 0 ? ' over' : ''}">${eur(Math.abs(reste), 1)}</span><small>${t(reste < 0 ? 'over' : 'left')} ${eur(b.bud, 1)}</small><span class="track"><b data-l="${pc(b.depense)}"></b><b data-l="${pc(aVenir)}"></b></span><span class="keys"><span class="k">${t('spent')} <b class="num">${eur(b.depense, 1)}</b></span><span class="k p">${t('planned')} <b class="num">${eur(aVenir, 1)}</b></span></span>`
      : `<small>${t('budget')}</small><span class="amt num">${eur(b.depense, 1)}</span><small>${t('spentIn')} ${mois}</small><span class="link">${t('noBudget')}</span>`;
    return `${V.ceSoir()}<button class="budget" data-a="budget">${carte}</button>${etapes()}
    ${rap.length || V.vieuxPots() ? `<section>${titre(t('think'))}${V.vieuxPots()}${rap.map(ligneRappel).join('')}</section>` : ''}
    <section>${titre(t('today'), 'goweek', t('seeWeek'))}${repas.length ? `<div class="hs">${repas.map(s => { const r = R(E().plan[`${d}|${s}`].r); return `<button class="mini" data-a="meal" data-v="${d}|${s}">${photo(r)}<small>${t(s)}</small>${esc(nm(r.n))}</button>`; }).join('')}</div>` : `<button class="slot" data-a="goweek">${ic('plus')}<span>${t('nothingToday')}</span></button>`}</section>${V.aNoter()}
    ${n ? `<section>${titre(t('planned'))}<button class="next" data-a="tolist">${logo(c)}<span><b>${c ? esc(c.n) : t('tList')}</b><small>${S.tout ? `${t('upTo')} ${dt(S.au, { weekday: 'long', day: 'numeric' })}` : rel(j)}, ${n} ${t('items')}</small></span><b class="num">${prevu.v ? eur(prevu.v) : ''}</b></button><div class="btns">${bouton('partir', t(enCourses() ? 'backShopping' : 'goShopping'), { i: 'basket', alt: 1 })}</div></section>` : ''}
    ${cuis.length ? `<section>${titre(t('cook'), 'cook', t('seeAll'))}<div class="hs">${cuis.map(x => `<button class="mini" data-a="rec" data-v="${x.r.id}">${photo(x.r)}${esc(nm(x.r.n))}<small>${manque(x)}</small></button>`).join('')}</div></section>` : ''}`;
  },
  week: () => seg('sub', ['week', 'recipes', 'journal'].map(k => [k, t(k)]), P.sub) + (P.sub === 'week' ? `<div class="esp">${cherche('searchPlan', F.q)}</div><div id="res">${V.resPlan()}</div>` : P.sub === 'journal' ? V.journal() : V.recipes()),
  recipes: () => `<div class="esp">${cherche('search', F.q)}</div>${chips('flt', [['all', t('all')], ['monde', t('world')], ['stock', t('withStock')], ['prix', t('cuCheap')], ['like', t('liked')], ['m', t('m')], ['ld', t('mealLD')], ['own', t('mine')], ['sur', t('okOnly')]], F.rec)}<div id="res">${V.resRec()}</div><div class="btns">${bouton('ideas', t('ideas'), { i: 'lightbulb', alt: 1 })}${bouton('newrec', t('newRecipe'), { i: 'plus', alt: 1 })}</div>`,
  list() {
    const { buy, use, tot, late, retires, min } = calc(), S = seance(), cle = S.cle, c = courant(), ids = Object.keys(buy), pris = id => !!E().cart[`${cle}|${id}`], M = comparaison(miens()), surs = M.filter(C.fiable), mieux = surs.length > 1 ? surs.reduce((a, b) => b.v < a.v ? b : a) : null;
    const comparer = !ids.length ? '' : M.length ? `${titre(t('where'), 'tostores', t('tStores'))}<div class="hs">${M.map(x => `<button class="shop" data-a="store" data-v="${esc(x.s.id)}" aria-pressed="${x.s.id === c.id}" aria-label="${esc(x.s.n)}">${enseigne(x.s).logo ? logo(x.s) : `<span class="logo">${esc(x.s.n)}</span>`}<strong class="num">${prixEstime(x)}</strong><small class="${x === mieux ? 'best' : ''}">${x === mieux ? t('cheapest') : !C.fiable(x) ? `${x.inconnus + x.estimes} ${t('missing')}` : x.estimes ? `${x.estimes} ${t('guessed')}` : esc(x.s.n)}</small></button>`).join('')}</div><div class="btns">${bouton('comparer', t('compareStores'), { i: 'scales', alt: 1 })}</div>${prixAuto(c) ? '' : `<p class="hint">${t('noOnline')}</p><button class="link auto" data-a="magauto">${t('seeAuto')}</button>`}${V.barrePrix(c, ids)}` : `<button class="slot" data-a="tostores">${ic('storefront')}<span>${t('noStores')}</span></button>`;
    const ligne = id => {
      const la = C.magasinDe(E(), id, c?.id), g = G(id), p = la && C.prixDe(E(), la, id), k = C.paquets(E(), la, id, buy[id], cle), on = pris(id), gel = E().geler[`${cle}|${id}`], pasLa = la && C.absent(E(), la, id), maison = g.rayon === 'maison', nom = esc(gn(id));
      const chezNous = on ? '' : `<button class="dispo" data-a="gotit" data-v="${id}" aria-label="${nom}, ${t('have')}">${ic('house')}${t('haveIt')}</button>`;
      return `<div class="item${on ? ' on' : ''}${F.vient === id ? ' vient' : ''}" data-a="item" data-v="${id}">${vignette(id)}<span class="nm"><b>${nom}</b><small>${k.n > 1 ? `${k.n} × ` : ''}${maison ? (k.n > 1 ? '' : t('toBuy')) : q(k.k, g.u)}${gel === 1 ? `, ${ic('snowflake')} ${t('toFreeze').toLowerCase()}` : ''}${min[id] ? `, ${t('pvMin')}` : ''}</small>${pasLa ? `<small class="w">${ic('warning-circle')} ${t('notAt')} ${esc(E().mag[la].n)}</small>` : ''}${p?.n ? `<small class="quoi">${esc(p.n)}</small>` : ''}</span><span class="cote"><button class="pr num${p ? '' : ' no'}" data-a="item" data-v="${id}" aria-label="${nom}, ${p ? eur(p.p * k.n) : t('addPrice')}, ${t('details')}">${p ? eur(p.p * k.n) : pasLa ? t('buyElse') : c ? t('priceShort') : ic('dots-three')}</button>${chezNous}</span><button class="ck" data-a="tick" data-v="${id}" role="checkbox" aria-checked="${on}" aria-label="${nom}"><span>${ic('check')}</span></button></div>`;
    };
    /* Plusieurs magasins : un bloc par magasin, avec son total ; sinon la liste simple, par rayon. */
    const rayons = M1 => Object.keys(AISLE).map(a => { const L = M1.filter(i => G(i).rayon === a); const reste = L.filter(i => !pris(i)).length; return L.length ? `<section class="rayon"><h2>${ic(ICONES[a])}${nm(AISLE[a])}<small>${reste ? `${reste} ${t('toTake')}` : t('allTaken')}</small></h2>${L.map(ligne).join('')}</section>` : ''; }).join(''), R1 = C.repartir(E(), buy, c?.id), ordre = Object.keys(R1).sort((a, b) => (b === c?.id) - (a === c?.id)), f = filtre(), nomMag = m => esc(E().mag[m]?.n || t('store'));
    const tournee = ordre.length > 1 ? `${chips('chez', [['', t('all')], ...ordre.map(m => [m, `${nomMag(m)} (${Object.keys(R1[m]).filter(i => !pris(i)).length})`])], f || '').replace('chips', 'chips large')}` : '';
    const parMagasin = tournee + ordre.filter(m => !f || m === f).map(m => { const x = C.total(E(), m, R1[m], cle); return (ordre.length > 1 ? `<div class="etape">${logo(E().mag[m])}<span><b>${nomMag(m)}</b><small>${Object.keys(R1[m]).length} ${t(Object.keys(R1[m]).length > 1 ? 'items' : 'item1')}${x.m ? `, ${x.m} ${t('missing')}` : ''}</small></span><b class="num">${x.v ? eur(x.v) : '?'}</b></div>` : '') + rayons(Object.keys(R1[m])); }).join('');
    const deja = Object.keys(use).filter(i => use[i] > .01 && !buy[i]); /* même si une part reste à acheter plus tard : sinon « J'en ai » ne pourrait plus s'annuler */
    let nbRepas = 0; for (let j = S.du > auj() ? S.du : auj(); j <= S.au; j = plus(j, 1)) for (const m of TOUS) if (R(E().plan[`${j}|${m}`]?.r) && m !== 'c') nbRepas++;
    if (enCourses()) return V.courses(parMagasin);
    return `<div class="btns depart">${bouton('partir', t('goShopping'), { i: 'basket' })}</div>${V.ajout()}${ids.length ? V.avancement() : ''}${seg('seance', [['tout', t('allTrips')], [0, t('w0')], [1, t('w1')]], vue.l)}<p class="hint">${t('mealsUpTo').replace('{n}', nbRepas).replace('{d}', dt(S.au, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>${alertePrix()}${V.regler()}<div class="esp">${comparer}</div>` + (ids.length ? parMagasin : vide('basket', t('emptyList')) + `<div class="btns">${bouton('versrepas', t('planMeals'), { i: 'fork-knife' })}</div>`)
      + `<div class="btns"><div class="two">${bouton('additem', t('add'), { i: 'plus', alt: 1 })}${bouton('ticket', t('scanTicket'), { i: 'receipt', alt: 1 })}</div></div>`
      + (Object.keys(late).length ? `<section>${titre(t('topup'), 'toutprendre', t('takeAll'))}<small>${t('topupNote')}</small>${Object.entries(late).map(([id, l]) => `<div class="line tard"><span><b>${esc(gn(id))}</b><br><small>${q(l.q, G(id).u)}, ${dt(l.d, { weekday: 'long' })}</small></span><span class="deux"><button class="link" data-a="gotit" data-v="${id}">${t('haveIt')}</button><button class="mbtn" data-a="prendre" data-v="${id}">${G(id).gel ? ic('snowflake') : ''}<span>${t(G(id).gel ? 'buyFreeze' : 'takeNow')}</span></button></span></div>`).join('')}</section>` : '')
      + (retires.length ? `<section>${titre(t('removed'))}${retires.map(id => `<div class="line"><span>${esc(gn(id))}</span><button class="link" data-a="unskip" data-v="${id}">${t('putBack')}</button></div>`).join('')}</section>` : '')
      + (deja.length ? `<section>${titre(t('have'), 'tostock', t('seeAll'))}${deja.map(id => `<div class="line"><span><b>${esc(gn(id))}</b><br><small>${t('need')} ${q(tot[id], G(id).u)}</small></span><button class="link" data-a="plusrien" data-v="${id}">${t('noneLeft')}</button></div>`).join('')}</section>` : '');
  },
  /** Ce qui empêche de tout prendre au même endroit : une seule ligne, qui ouvre le détail. */
  regler() { const a = introuvables().length, b = horsListe(E(), seance(), auj()).length; return a + b ? `<button class="line rap regler" data-a="manquants">${ic('warning-circle')}<span><b>${t('toSort')}</b><small>${[a && `${a} ${t(a > 1 ? 'notFoundN' : 'notFound1')}`, b && `${b} ${t(b > 1 ? 'offListN' : 'offList1')}`].filter(Boolean).join(', ')}</small></span>${ic('caret-right')}</button>` : ''; },
  /** Où on en est dans le magasin : articles cochés et valeur du panier. Un prix manquant est dit, jamais compté zéro. */
  avancement() {
    const p = panier();
    return `<div class="bilan" role="status"><span><b class="num">${p.nb} ${t('outOf')} ${p.n}</b><b class="num">${eur(p.pris.v)}</b></span><span><small>${t('inBasket')}</small><small>${p.pris.m ? `${p.pris.m} ${t('missing')}` : t('basketValue')}</small></span><span class="track"><b data-l="${p.nb / p.n * 100}"></b></span></div>`;
  },
  barrePrix(c, ids) {
    if (F.prix) return `<div class="prog" role="status"><span>${t('getting')}, ${F.prix.fait}/${F.prix.n}</span><button class="link" data-a="stopprix">${t('stop')}</button></div>`;
    const n = aChercher(ids).length; return n && N.credits?.actif !== false ? `<div class="btns">${bouton('getprices', `${t('getPrices')} (${n})`, { i: 'magnifying-glass', alt: 1 })}</div>` : '';
  },
  stock: () => seg('stk', [['kitchen', t('kitchen')], ['house', t('house')]], P.stk) + (P.stk === 'house' ? V.foyer() : V.reserves()),
  foyer() {
    const L = Object.entries(E().foyer).filter(([id]) => G(id)).map(([id, f]) => ({ id, reste: ecart(auj(), plus(f.d, f.j)) })).sort((a, b) => a.reste - b.reste);
    return `<p class="hint">${t('houseNote')}</p>${L.length ? L.map(x => `<button class="line" data-a="house" data-v="${x.id}"><b>${esc(gn(x.id))}</b><small class="${x.reste <= 7 ? 'w' : ''}">${x.reste <= 0 ? t('toBuy') : `${t('until2')} ${x.reste} ${t('daysU')}`}</small></button>`).join('') : vide('spray-bottle', t('emptyHouse'))}<div class="btns">${bouton('addhouse', t('addHouse'), { i: 'plus', alt: 1 })}</div>`;
  },
  stores() {
    const L = miens();
    return `<p class="hint">${t('pickHint')}</p>${alertePrix()}${L.length ? `<section>${titre(t('ourStores'))}${L.map(s => magasin(s, 1)).join('')}</section>` : ''}
    ${lieu() ? `<section>${titre(t('around'))}<small>${F.autour ? `${F.autour.length} ${t('storesAt')}, ` : ''}${esc(lieu().n)}</small><div class="esp">${cherche('searchStore', F.q)}</div>${chips('sf', [['all', t('all')], ['auto', t('fAuto')], ['disc', t('discount')], ['bio', t('organic')], ['petit', t('small')]], F.mag)}<div id="res">${V.resMag()}</div></section>` : `<button class="slot" data-a="place">${ic('map-pin')}<span>${t('needPlace')}</span></button>`}
    <div class="btns">${lieu() ? bouton('addstore', t('addStore'), { i: 'plus', alt: 1 }) : ''}</div><p class="note">${t('sources')}</p>`;
  },
  resMag() {
    if (F.erreur) return `<div class="empty">${ic('cloud-slash')}<p>${esc(F.erreur)}</p><button class="link" data-a="reessayer">${t('retry')}</button></div>`;
    if (!F.autour) return `<div class="sq" role="status" aria-label="${t('loading')}">${'<span></span>'.repeat(5)}</div>`;
    const k = F.q.toLowerCase(), f = F.mag, petit = m => !['supermarket', undefined].includes(m.t), ici = { pays: lieu().pays };
    const L = F.autour.filter(s => !E().mag[s.id] && `${s.n} ${s.a}`.toLowerCase().includes(k) && (f === 'auto' ? enseigne({ ...s, ...ici }).auto : f === 'disc' ? /lidl|aldi|netto|penny|norma|leader price/i.test(`${s.n} ${s.m}`) : f === 'bio' ? /\bbio|naturalia|vie claire|eau vive|alnatura|denn/i.test(s.n) : f === 'petit' ? petit(s) : k || !petit(s)));
    return L.length ? L.slice(0, F.nb).map(s => magasin({ ...s, ...ici }, 0)).join('') + (L.length > F.nb ? `<div class="btns">${bouton('plusmag', t('more'), { alt: 1 })}</div>` : '') : vide('storefront', t('noStore'));
  },
};
/** Articles dont le prix peut être cherché tout seul, chacun dans son magasin. */
export const aChercher = ids => ids.filter(i => { const m = miens().find(x => x.id === C.magasinDe(E(), i, courant()?.id)); return m && prixAuto(m) && vieux(m, i); });
/** Le panier de la semaine dans chacun de ces magasins ; « ~ » devant un total qui contient des estimations. */
export const comparaison = L => { const R1 = C.comparer(E(), L.map(m => m.id), calc().buy, seance().cle); return L.map((s, i) => ({ ...R1[i], s })); };
export const prixEstime = x => C.fiable(x) ? `${x.estimes ? '~' : ''}${eur(x.v)}` : '?';
/** Cherché il y a moins de 30 jours sans le trouver, ou dit introuvable par nous : inutile de repayer. */
export const rienIci = (m, i) => { const x = C.absent(E(), m, i) && E().manque[`${m}|${i}`]; return !!x && (x.w === 'main' || ecart(x.d, auj()) < 30); };
/** Articles que leur magasin n'a pas. */
export const introuvables = () => Object.keys(calc().buy).filter(i => { const m = C.magasinDe(E(), i, courant()?.id); return m && C.absent(E(), m, i); });
/** Ceux que l'app cherche d'elle-même : sans prix, ou avec un prix trop vieux. */
export const sansPrix = ids => ids.filter(i => { const m = miens().find(x => x.id === C.magasinDe(E(), i, courant()?.id)); return m && prixAuto(m) && perime(m, i) && !rienIci(m.id, i); });
/** Dit franchement quand les prix automatiques ne marchent plus, et quoi faire. */
export function alertePrix() { const c = N.credits, k = { bas: 'crLow', vide: 'crEmpty', refus: 'crRefused', panne: 'crDown' }[c?.etat]; return k ? `<p class="off alerte" role="status">${ic('warning-circle')}<span>${t(k)}${c.etat === 'bas' ? ` ${c.reste}` : ''}</span></p>` : ''; }
export const manque = x => x.manque.length ? `${t('lack')}${dp()}${x.manque.slice(0, 3).map(i => esc(gn(i))).join(', ')}${x.manque.length > 3 ? '…' : ''}` : `<span class="best">${t('allThere')}</span>`;
const magasin = (s, on) => `<button class="store" data-a="toggle" data-v="${esc(s.id)}" role="checkbox" aria-checked="${!!on}">${logo(s)}<span><b>${esc(s.n)}</b>${s.own ? '' : `<small>${s.a ? `${esc(s.a)}, ` : ''}${distance(s)}\u00a0km</small>`}${etatPrix(s)}</span>${ic(on ? 'check-circle' : 'plus-circle', on)}</button>`;
export { V };
