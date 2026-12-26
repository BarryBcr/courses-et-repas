/** Les fenêtres du bas. Chacune lit l'état et garde sa saisie dans `S` (saisie en cours) ; les actions sont dans actions.js. */
import * as C from '/partage/calcul.js';
import { gaspille, parAliment, parDate, prevu, saut } from '/partage/reserves.js';
import { ecart, iso, lundi, plus } from '/partage/dates.js';
import { RAYONS } from '/partage/ingredients.js';
import { E, N, P, auj, sem } from './noyau.js';
import { alertePrix, calc } from './ecrans.js';
import { $, DEC, ERRZ, G, bouton, cap, champ, choix, courant, dt, esc, eur, fenetre, gn, ic, jm, logo, miens, nm, options, origine, origineRecette, pas, photo, plat, prixAuto, q, seg, t, toast, unite, vide, dp, tempsDit } from './outils.js';
import { FAMILLES } from '/partage/regimes.js';
import { faisable } from '/partage/materiel.js';
import { portions } from '/partage/etapes.js';
import { TOUS, convient } from '/partage/restes.js';
import { envieDeCuisiner, limite } from '/partage/rythme.js';
import { noteur, vus, REPOS } from '/partage/gouts.js';
import { bilan, convives, etiquette } from './verdicts.js';
import { AISLE } from './textes.js';

export const S = {}; export const saisir = o => { for (const k in S) delete S[k]; return Object.assign(S, o); };
const R = id => C.recette(N.E, id);
export const section = (h, x) => `<section>${h ? `<h2>${h}</h2>` : ''}${x}</section>`;
const moment = () => [['ld', t('mealLD')], ['m', t('m')], ['mld', t('anyMeal')]];

/** Verdict de la recette, avec de quoi agir quand elle ne va pas à tout le monde. */
const verdict = (r, j) => { const e = etiquette(r, j); return e && `<div class="bloc">${e}${bilan(r, j).v === 'ok' ? '' : `<button class="link" data-a="souci">${t('whatToDo')}</button>`}</div>`; };
/** Choix du magasin d'un prix, avec la possibilité d'en écrire un qui n'est pas sur la carte. */
const champMagasin = id => `${choix(t('store'), 'fmag', [...miens().map(m => [m.id, m.n]), ['+', `+ ${t('otherStore')}`]], id || '+')}<div id="magneuf"${id ? ' hidden' : ''}>${champ(t('storeName'), 'fmn', '', `maxlength="60" placeholder="${t('storeEx')}"`)}</div>`;
/** Trois photos libres au choix, sans redessiner la fiche pendant qu'on y écrit. */
export const blocPhotos = (note = '') => `${S.rows && S.img ? `<div class="esp"><img class="pic haut" src="${esc(S.img)}" alt=""></div>` : ''}${S.photos === 0 || S.photos === 'cree' ? `<p class="hint" role="status">${t(S.photos === 0 ? 'findingPhotos' : 'makingImage')}…</p>`
  : `${S.photos?.length ? `<p class="hint">${t('pickPhoto')}</p><div class="trois">${S.photos.map((p, i) => `<button data-a="photo" data-v="${i}" aria-pressed="${S.img === p.img}" aria-label="${esc(p.cr)}"><img src="${esc(p.img)}" alt=""></button>`).join('')}</div>${S.cr && S.img ? `<p class="note">${esc(S.cr)}</p>` : ''}` : S.photos ? `<p class="hint">${esc(note || t('noPhoto'))}</p>` : ''}<div class="btns"><div class="two">${bouton('photos', t(S.photos?.length ? 'againPhoto' : 'freePhoto'), { i: 'image', alt: 1 })}${bouton('creerimage', t('makeImage'), { i: 'magic-wand', alt: 1 })}</div></div>`}`;
const credits = () => { const c = N.credits; if (!c) return `<p class="hint">${t('offline')}</p>`; if (!c.actif) return `<p class="hint">${t('crOff')}</p>`;
  return `${alertePrix()}<div class="line"><span>${t('crLeft')}</span><b class="num">${c.reste ?? '?'}</b></div><div class="line"><span>${t('crMonth')}</span><b class="num">${c.utilises}</b></div><p class="hint">${t('crNote')}${c.quand ? ` ${t('crSeen')} ${dt(iso(new Date(c.quand)), { day: 'numeric', month: 'long' })}.` : ''}</p>`; };
const chatgpt = () => { const a = N.ia; if (!a?.branche) return `<p class="hint">${t(a?.etat === 'debranche' ? 'iaLost' : 'iaOff')}</p>`;
  return `${a.etat === 'refus' ? `<p class="off alerte">${ic('warning-circle')}<span>${t('iaRefused')}</span></p>` : ''}<div class="line"><span>${t('iaOn')}</span><b>${esc(N.E.gens[a.compte]?.n || '?')}</b></div><div class="line"><span>${t('iaLeft')}</span><b class="num">${a.reste}</b></div>${USAGE()}${a.compte === N.moi ? `<div class="btns">${bouton('iadebrancher', t('iaCut'), { alt: 1 })}</div>` : ''}`; };
export const USAGE = () => `<p class="hint"><a class="link" href="https://chatgpt.com/settings/usage" target="_blank" rel="noopener noreferrer">${t('iaUsage')}</a></p>`;
/** Morceaux fournis par planning.js, qui importe déjà ce fichier. */
export const blocs = { restes: () => '', temps: () => '', version: () => '', cuit: () => '', etapes: () => '', cuisine: () => '', cout: () => '' };
/** Ce qu'on a jeté ce mois-ci, toutes maisons. Un aliment sans prix connu est compté à part, jamais estimé. */
const gaspi = () => { const g = gaspille(N.E, auj().slice(0, 7)); return g.n ? section(t('fxWaste'), `<div class="line"><span>${g.n} ${t(g.n > 1 ? 'fxItems' : 'fxItem')}${g.sans ? `<br><small>${g.sans} ${t('fxNoPrice')}</small>` : ''}</span>${g.sans < g.n ? `<b class="num">${eur(g.total)}</b>` : ''}</div>${g.L.slice(0, 5).map(x => `<div class="line"><span>${esc(G(x.i) ? gn(x.i) : '')}<br><small>${jm(x.d)}</small></span><b class="num">${G(x.i) ? q(x.q, G(x.i).u) : ''}</b></div>`).join('')}`) : ''; };
export const D = {
  recette(garde) {
    const r = R(S.r), l = E().like[r.id] || 0, e = S.ctx && E().plan[S.ctx], cuire = portions(e, S.p); /* quantités pour tout ce qu'on cuisine, restes compris */
    fenetre(esc(nm(r.n)), `<div class="esp">${photo(r, 'haut')}</div>${r.own && !r.img ? `<div id="phx">${blocPhotos()}</div>` : ''}<p class="hint">${tempsDit(r.t)}${blocs.cout(r, cuire)}</p>${verdict(r, S.ctx?.slice(0, 10))}${blocs.cuisine(r, e)}<div class="two"><button class="btn alt${l > 0 ? ' oui' : ''}" data-a="like" data-v="1" aria-pressed="${l > 0}">${ic('heart', l > 0)}${t('like')}</button><button class="btn alt${l < 0 ? ' oui' : ''}" data-a="like" data-v="-1" aria-pressed="${l < 0}">${t('dislike')}</button></div>
    ${pas(t('servings'), S.p, 'serv')}${S.ctx ? `${blocs.cuit(S.ctx)}${blocs.restes(S.ctx)}` : ''}${S.ctx ? `<p class="hint">${t(S.auto ? 'autoServ' : 'fixedServ')}${S.auto ? '' : ` <button class="link" data-a="autoserv">${t('backAuto')}</button>`}</p>` : ''}${blocs.version(r)}${section(t('ingr'), r.i.filter(x => G(x[0])).map(([id, n]) => `<button class="line" data-a="chgingr" data-v="${id}"><span>${esc(gn(id))}${r.o?.[id] ? `<br><small>${esc(r.o[id])}</small>` : ''}</span><b class="num">${q(n * cuire / r.p, G(id).u)}</b>${ic('caret-right')}</button>`).join('') + (r.x || []).map(x => `<div class="line"><span>${esc(x)}</span></div>`).join('') + `<p class="hint">${t('tapToChange')}</p><div class="btns"><div class="two">${bouton('chgingr', t('add'), { i: 'plus', v: '', alt: 1 })}${bouton('editrec', t('editAll'), { alt: 1 })}</div></div>`)}${r.h && nm(r.h) ? section(t('method'), `${blocs.etapes(r)}<p class="txt">${esc(nm(r.h))}</p>`) : ''}${r.cr ? `<p class="note">${esc(r.cr)}${origineRecette(r)}</p>` : ''}
    <div class="btns">${S.ctx ? `<div class="two">${bouton('pick', t('changeMeal'), { v: S.ctx, alt: 1 })}${bouton('unmeal', t('removeMeal'), { alt: 1 })}</div>${S.ctx.slice(0, 10) >= auj() ? bouton('echange', t('swapMeal'), { i: 'arrows-left-right', v: S.ctx, alt: 1 }) : ''}` : bouton('planit', t('planIt'))}${S.ctx && S.ctx.slice(0, 10) <= auj() ? bouton('avis', t('giveOpinion'), { i: 'heart', v: S.ctx, alt: 1 }) : ''}${r.own ? bouton('delrec', t(r.de ? 'backToOriginal' : 'del'), { alt: 1 }) : ''}</div>`, garde);
  },
  /** Plats possibles à ce repas : selon nos goûts et nos réserves, les récents à la fin, les plats qui ne vont pas à tous mis de côté. */
  choisir(ctx, tout) {
    const [jour, s] = ctx.split('|'), dispo = new Map(C.avecReserves(E(), auj()).map(x => [x.r.id, x])), v = vus(N.E, jour), g = noteur(N.E, convives(jour)), max = limite(E(), ctx), note = r => g(r) + envieDeCuisiner(E(), ctx, r) - (r.t > max ? 3 : 0) + (dispo.get(r.id)?.manque.length === 0 ? 1 : 0) - (v[r.id] < REPOS ? 5 : 0); saisir({ ctx });
    const L = C.recettes(E()).filter(r => convient(r, s)).map(r => ({ r, n: note(r), ok: bilan(r, jour).v === 'ok' && faisable(E(), r) })).sort((a, b) => b.n - a.n), ecartes = L.filter(x => !x.ok);
    const carte = ({ r }) => `<button class="pick" data-a="setmeal" data-v="${r.id}">${photo(r)}<span>${esc(nm(r.n))}<small>${dispo.get(r.id)?.manque.length === 0 ? `<span class="best">${t('allThere')}</span>` : `${r.t > max ? `<span class="w">${tempsDit(r.t)}</span>` : `${tempsDit(r.t)}`}`}</small>${etiquette(r, jour)}</span>${E().like[r.id] > 0 ? ic('heart', 1) : ''}</button>`;
    /* La recherche porte sur toutes les recettes, même prévues pour un autre moment ou mises de côté (l'étiquette le dit). */
    S.liste = k => {
      const X = blocs.trouvees(k); if (X) { return blocs.compris(k) + (X.length ? X.slice(0, 30).map(carte).join('') + '<div id="plusmonde"></div>' : `${vide('bowl-food', t('noRecipe'))}<div id="plusmonde"></div>`); }
      return `<h3>${t('ourRecipes')}</h3>` + L.filter(x => x.ok).map(carte).join('') + (!ecartes.length ? '' : tout ? section(t('setAside'), ecartes.map(carte).join('')) : `<div class="btns">${bouton('picktout', `${t('setAside')} (${ecartes.length})`, { v: ctx, alt: 1 })}</div>`);
    };
    fenetre(`${t('choose')}, ${t(s).toLowerCase()}`, `<div class="srch">${ic('magnifying-glass')}<input id="fr1" type="search" placeholder="${t('searchPlan')}" aria-label="${t('searchPlan')}" autocomplete="off" maxlength="60"></div><div id="avecs">${blocs.rangee()}</div><div id="tps">${blocs.temps(ctx)}</div><div id="reco"></div><div class="btns"><div class="two">${bouton('newrec', t('writeMine'), { i: 'plus', v: ctx, alt: 1 })}${bouton('ia', t('talkIA'), { i: 'sparkle', alt: 1 })}</div></div><div id="chx">${S.liste('')}</div>`, tout); if (!tout) D.recommander(); else S.reco = undefined;
  },
  creneau() {
    const L = []; for (let j = auj(); j <= plus(lundi(auj()), 27); j = plus(j, 1)) for (const s of TOUS) if ((!R(S.r).s || convient(R(S.r), s))) L.push([j, s]);
    fenetre(t('planIt'), L.map(([j, s]) => { const o = R(E().plan[`${j}|${s}`]?.r); return `<button class="line" data-a="setslot" data-v="${j}|${s}"><span><b>${cap(dt(j, { weekday: 'long', day: 'numeric' }))}, ${t(s).toLowerCase()}</b>${o ? `<br><small>${esc(nm(o.n))}</small>` : ''}</span>${ic(o ? 'arrows-clockwise' : 'plus')}</button>`; }).join(''));
  },
  budget() {
    const L = Object.entries(E().hist).map(([id, h]) => ({ ...h, id })).sort((a, b) => a.d < b.d ? 1 : -1), M = lundi(auj()), W = [4, 3, 2, 1, 0].map(n => plus(M, -7 * n)).map(d => ({ d, v: L.filter(h => h.d >= d && h.d < plus(d, 7)).reduce((a, h) => a + h.v, 0) })), mx = Math.max(...W.map(w => w.v), 1);
    fenetre(t('budget'), `${champ(t('monthBudget'), 'fb', E().reg.bud || '', DEC)}${ERRZ}${bouton('savebud', t('save'))}${L.length ? section(t('perWeek'), `<div class="bars">${W.map(w => `<span><b class="num">${eur(w.v, 1)}</b><u data-h="${Math.max(4, w.v / mx * 110)}"></u>${dt(w.d, { day: 'numeric', month: 'numeric' })}</span>`).join('')}</div>`) : ''}
    ${Object.keys(N.E.maisons).length > 1 ? section(t('perHome'), Object.entries(N.E.maisons).map(([m, x]) => `<div class="line"><span>${esc(x.n)}</span><b class="num">${eur(L.filter(h => h.m === m && h.d.startsWith(auj().slice(0, 7))).reduce((a, h) => a + h.v, 0))}</b></div>`).join('')) : ''}
    ${gaspi()}${section(t('lastShops'), L.length ? L.slice(0, 12).map(h => `<button class="next" data-a="spend" data-v="${h.id}">${logo({ n: h.s })}<span><b>${esc(h.s || t('store'))}</b><small>${jm(h.d)}${Object.keys(N.E.maisons).length > 1 && N.E.maisons[h.m] ? `, ${esc(N.E.maisons[h.m].n)}` : ''}</small></span><b class="num">${eur(h.v)}</b></button>`).join('') : `<p class="hint">${t('noSpend')}</p>`)}<div class="btns"><div class="two">${bouton('spend', t('add'), { i: 'plus', v: '', alt: 1 })}${bouton('ticket', t('scanTicket'), { i: 'receipt', alt: 1 })}</div></div>`);
  },
  depense(id) { const h = E().hist[id]; saisir({ id }); fenetre(t('addSpend').replace(/^.*$/, x => h ? esc(h.s || t('spent')) : x), `${champ(t('amount'), 'fv', h ? h.v : '', DEC)}${champ(t('store'), 'fs', h ? h.s : courant()?.n || '', 'maxlength="60"')}${champ(t('date'), 'fd', h ? h.d : auj(), `type="date" max="${auj()}"`)}${ERRZ}<div class="btns">${bouton('savespend', t('save'))}${h ? bouton('delspend', t('del'), { alt: 1 }) : ''}</div>`); },
  /** Un aliment : combien il en reste, combien on veut toujours en avoir, ce que les repas en prendront, et les dates dessous. Il s'ouvre aussi épuisé : c'est là que le minimum sert. */
  aliment(i) {
    const g = G(i); if (!g) return $('dlg').close(); const x = parAliment(E()).find(y => y.i === i) || { i, q: 0, gel: 0 }, n1 = saut(g), au = C.seanceTout(E(), auj()).au, { besoin } = prevu(E(), i, auj(), au), L = parDate(E(), i), reste = Math.round((x.q - besoin) * 10) / 10; saisir({ ali: i });
    fenetre(esc(gn(i)), `<div class="reste"><button class="rond" data-a="pasreste" data-v="${-n1}" aria-label="-${n1}">${ic('minus')}</button>${champ(`${t('qLeft')} (${unite(g.u)})`, 'fq', x.q, DEC)}<button class="rond" data-a="pasreste" data-v="${n1}" aria-label="+${n1}">${ic('plus')}</button></div>
    ${besoin > .05 ? `<p class="hint">${t('mealsNeed')} ${q(Math.round(besoin * 10) / 10, g.u)}. ${reste >= 0 ? `${t('willRemain')} ${q(reste, g.u)}.` : `<span class="w">${t('willMiss')} ${q(-reste, g.u)}.</span>`}</p>` : ''}${C.stockable(g) ? `${champ(`${t('pvKeep')} (${unite(g.u)})`, 'fmini', E().mini[i] || '', DEC)}<p class="hint">${t('pvKeepNote')}</p>` : ''}${ERRZ}<div class="btns">${bouton('fixer', t('save'))}${x.q ? `<div class="two">${bouton('plusdutout', t('gone'), { alt: 1 })}${bouton('jeter', t('fxTrash'), { alt: 1 })}</div>` : ''}</div>
    <div class="btns">${bouton('cuisineravec', t('cookWith'), { i: 'cooking-pot', v: i, alt: 1 })}</div>${!L.length ? '' : section(t('byDate'), L.map(d => `<button class="line" data-a="stock" data-v="${d.ids[0]}"><span>${d.gel ? `${ic('snowflake')} ` : ''}${d.exp < auj() ? t('expired') : `${t('until')} ${jm(d.exp)}`}</span><b class="num">${q(d.q, g.u)}</b></button>`).join(''))}${g.gel && x.gel < x.q ? `<div class="btns">${bouton('geltout', t('freeze'), { i: 'snowflake', alt: 1 })}</div>` : ''}${x.gel ? `<div class="btns">${bouton('degeltout', t('thaw'), { i: 'thermometer', alt: 1 })}</div>` : ''}`);
  },
  reserve(id) {
    const p = E().pan[id], g = p && G(p.i); saisir({ id });
    fenetre(p ? esc(gn(p.i)) : t('addStock'), `${p ? '' : choix(t('rIng'), 'fi', options(false))}${p && !p.gel && g.gel ? `<div class="btns">${bouton('congeler', t('freeze'), { i: 'snowflake', alt: 1 })}</div><p class="hint">${t('freezeTo')} ${jm(plus(auj(), g.gel))}.</p>` : ''}${p?.gel ? `<div class="btns">${bouton('decongeler', t('thaw'), { i: 'thermometer', alt: 1 })}</div><p class="hint">${t('thawNote')}</p>` : ''}
    <div class="two">${champ(t('qLeft') + (g ? ` (${unite(g.u)})` : ''), 'fq', p ? Math.round(p.q * 10) / 10 : '', DEC)}${champ(t('dLeft'), 'fj', p ? Math.max(0, ecart(auj(), p.exp)) : G(options(false)[0][0]).garde, 'inputmode="numeric"')}</div>${p ? '' : `<label class="chk"><input type="checkbox" id="fg">${t('inFreezer')}</label>`}${ERRZ}<div class="btns">${bouton('savestock', t('save'))}${p ? bouton('gone', t('gone'), { alt: 1 }) : ''}</div>`);
  },
  foyer(id) {
    const f = E().foyer[id], L = options(true).filter(([i]) => !E().foyer[i]); saisir({ id });
    fenetre(f ? esc(gn(id)) : t('addHouse'), `${f ? '' : `${choix(t('addHouse'), 'fi', [...L, ['', t('newItem')]])}${champ(t('newItem'), 'fn', '', `maxlength="60" placeholder="${t('itemName')}"`)}`}<div class="two">${champ(t('lasts'), 'fj', f ? f.j : G(L[0]?.[0])?.garde || 45, 'inputmode="numeric"')}${champ(t('boughtOn'), 'fd', f ? f.d : auj(), `type="date" max="${auj()}"`)}</div>${ERRZ}
    <div class="btns">${bouton('savehouse', t('save'))}${f ? `<div class="two">${bouton('houselist', t('onList'), { alt: 1 })}${bouton('housebought', t('boughtToday'), { alt: 1 })}</div>${bouton('delhouse', t('stopFollow'), { alt: 1 })}` : ''}</div>`);
  },
  /** Un article hors recette : à acheter plus tard, ou déjà acheté (il rejoint alors les réserves et le budget). */
  ajouter() {
    saisir({ nb: 1 });
    fenetre(t('addItem'), `${choix(t('rIng'), 'fi', [['', t('newItem')], ...options()], '')}<div id="neuf">${champ(t('itemName'), 'fn', '', `maxlength="60" placeholder="${t('itemEx')}"`)}${choix(t('aisle'), 'gr', RAYONS.map(r => [r, nm(AISLE[r])]), 'drink')}</div>
    <div class="two">${champ(t('packsNb'), 'fnb', '1', 'inputmode="numeric"')}${champ(t('priceEach'), 'fp', '', DEC)}</div>${champMagasin(courant()?.id)}${ERRZ}<div class="btns">${bouton('saveitem', t('toBuyLater'), { i: 'basket' })}${bouton('dejaachete', t('alreadyBought'), { i: 'check', alt: 1 })}${bouton('scan', t('scanCode'), { i: 'barcode', alt: 1 })}</div>`);
  },
  lieu(m) { saisir({ m }); fenetre(t('homeAddr'), `<div class="btns">${bouton('geo', t('geo'), { i: 'crosshair' })}</div><div class="srch esp">${ic('magnifying-glass')}<input id="fc" type="search" placeholder="${t('addr')}" aria-label="${t('addr')}" autocomplete="off" maxlength="100"></div>${ERRZ}<div id="towns"></div>`); },
  lieux(L) { $('towns').innerHTML = L.length ? L.map((l, i) => `<button class="line" data-a="city" data-v="${i}"><span><b>${esc(l.n)}</b><br><small>${esc(l.detail)}</small></span>${ic('caret-right')}</button>`).join('') : vide('map-pin', t('noAddr')); },
  magasin() { fenetre(t('addStore'), `${champ(t('storeName'), 'fs', '', `maxlength="60" placeholder="${t('storeEx')}"`)}${ERRZ}<div class="btns">${bouton('savestore', t('add'))}</div>`); },
  nouvelle() {
    const o = [...options(false), ['+', `+ ${t('newIng')}`]];
    fenetre(S.id ? t('edit') : t('newRecipe'), `<div id="phx">${blocPhotos()}</div><label class="fld">${t('rPhoto')}<input id="ff" type="file" accept="image/*"></label>${champ(t('rName'), 'fn', S.n, 'maxlength="90"')}<div class="two">${choix(t('rWhen'), 'fw', moment(), S.s)}${champ(t('rTime'), 'ft', S.t, 'inputmode="numeric"')}</div>${champ(t('servings'), 'fpp', S.p, 'inputmode="numeric"')}
    ${S.rows.map((r, i) => `<div class="ligne">${choix(t('rIng'), `ri${i}`, o, r[0])}${champ(t('rQty'), `rq${i}`, r[1], DEC)}</div>`).join('')}<div class="btns">${bouton('morerow', t('rMore'), { i: 'plus', alt: 1 })}</div>${S.x?.length ? `<p class="hint">${t('notMatched')}${dp()}${esc(S.x.join(', '))} <button class="link" data-a="oterreste">${t('allAdded')}</button></p>` : ''}<label class="fld">${t('method')}<textarea id="fh" rows="6" maxlength="5000">${esc(S.h)}</textarea></label>${ERRZ}${bouton('saverec', t('save'))}`, 1);
  },
  ingredient() { fenetre(t('newIng'), `${champ(t('itemName'), 'gn', '', 'maxlength="60"')}<div class="two">${choix(t('aisle'), 'gr', RAYONS.filter(r => r !== 'maison').map(r => [r, nm(AISLE[r])]), 'dry')}${choix(t('unit'), 'gu', [['g', 'g'], ['ml', 'ml'], ['p', t('piece')]], 'g')}</div>${champ(t('size'), 'gp', '500', DEC)}<div class="two">${champ(t('keeps'), 'gg', '30', 'inputmode="numeric"')}${champ(t('keepsFrozen'), 'gc', '0', 'inputmode="numeric"')}</div><h3>${t('contains')}</h3>${Object.entries(FAMILLES).map(([f, x]) => `<label class="chk"><input type="checkbox" class="fam" value="${f}">${nm(x.n)}</label>`).join('')}<label class="chk"><input type="checkbox" id="gal">${t('containsSure')}</label>${ERRZ}<div class="btns">${bouton('saveing', t('save'))}</div>`); },
  idees(L) { fenetre(t('ideas'), `<p class="hint">${t('ideasNote')}</p><div class="srch esp">${ic('magnifying-glass')}<input id="fi2" type="search" value="${esc(S.q || '')}" aria-label="${t('ideas')}" autocomplete="off" maxlength="50"></div>${ERRZ}<div class="btns">${bouton('searchideas', t('find'))}</div>${L ? L.length ? L.map((r, i) => `<button class="pick" data-a="idea" data-v="${i}"><span class="pic nopic">${ic('bowl-food')}</span><span>${esc(r.n)}<small>${r.i.slice(0, 5).map(x => esc(gn(x[0]))).join(', ')}</small></span>${ic('plus')}</button>`).join('') : vide('bowl-food', t('noRecipe')) : ''}`); },
  historique(id, L) {
    const g = G(id), base = g.u === 'p' ? 1 : 1000, u = g.u === 'p' ? t('piece') : g.u === 'g' ? 'kg' : 'L', M = {}; for (const r of L) (M[r.magasin] ??= []).push({ ...r, v: r.prix / r.contenu * base });
    fenetre(`${t('history')}, ${esc(gn(id)).toLowerCase()}`, Object.keys(M).length ? Object.entries(M).map(([m, X]) => `<section><div class="next">${logo(E().mag[m])}<span><b>${esc(E().mag[m]?.n || t('store'))}</b><small>${eur(X[0].v)} ${t('per')} ${u}</small></span>${courbe(X)}</div>${X.slice(0, 6).map(x => `<div class="line"><span>${jm(x.jour)}${x.nom ? `<br><small>${esc(x.nom)}</small>` : ''}</span><b class="num">${eur(x.prix)}</b></div>`).join('')}</section>`).join('') : vide('chart-line-up', t('noHist')));
  },
  reglages() {
    const push = 'PushManager' in window && Notification?.permission !== undefined, ios = /iPad|iPhone|iPod/.test(navigator.userAgent), installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    fenetre(t('settings'), `${section(t('look'), seg('theme', [['sombre', t('dark')], ['clair', t('light')]], P.theme || 'sombre'))}${section(t('notifs'), `<p class="hint">${t('notifsNote')}</p>${push ? `<div class="btns">${S.abonne ? `<div class="two">${bouton('testnotif', t('testNotif'), { alt: 1 })}${bouton('notifoff', t('turnOff'), { alt: 1 })}</div>` : bouton('notifon', t('turnOn'), { i: 'bell' })}</div>` : ''}${ERRZ}`)}${installee ? '' : section(t('install'), `<p class="hint">${t(ios ? 'installIos' : 'installAnd')}</p>`)}
    ${section(t('fAuto'), credits())}${section('ChatGPT', chatgpt())}<div class="btns">${bouton('materiel', t('ourKitchen'), { i: 'cooking-pot', alt: 1 })}${bouton('monregime', t('whatIEat'), { i: 'carrot', alt: 1 })}${bouton('comptes', t('access'), { i: 'key', alt: 1 })}${bouton('logout', t('logout'), { alt: 1 })}</div><p class="note">${t('sources')}</p>`);
  },
  ticket() {
    const o = [['', t('ignore')], ...options()];
    fenetre(t('check'), `<div class="two">${champ(t('total'), 'fv', S.total ?? '', DEC)}${champ(t('date'), 'fd', S.jour || auj(), `type="date" max="${auj()}"`)}</div>${choix(t('store'), 'fs', [...miens().map(m => [m.id, m.n]), ['', S.magasin || t('other')]], S.mag)}${S.deja ? `<label class="chk"><input type="checkbox" id="fr" checked>${t('replaceSpend')} (${eur(S.deja.v)})</label>` : ''}<label class="chk"><input type="checkbox" id="fa"${S.deja && !S.ranges ? '' : ' checked'}>${t(S.ranges ? 'addRest' : 'addToStock')}</label>
    ${section(t('lines'), S.articles.map((a, i) => `<div class="tl"><span>${esc(a.n)}<b class="num">${eur(a.p)}</b></span><select id="ti${i}" aria-label="${esc(a.n)}">${o.map(([k, x]) => `<option value="${k}"${k === (a.i || '') ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>`).join(''))}${ERRZ}<div class="btns">${bouton('saveticket', t('save'))}</div>`);
  },
  attente(k, note) { fenetre(t(k), `<div class="attente" role="status">${ic('receipt')}<p>${note ? t(note) : t('loading')}</p><span class="barre"></span></div>`); },
  camera() { fenetre(t('scanCode'), `<div class="cam"><video id="cam" playsinline muted></video><span></span></div><p class="hint" id="camtxt">${t('aim')}</p>${champ(t('typeCode'), 'fe', '', 'inputmode="numeric" autocomplete="off" maxlength="14"')}${ERRZ}<div class="btns">${bouton('ean', t('find'))}</div>`); },
  produit(p) {
    const g = p.i && G(p.i); saisir({ p });
    fenetre(esc(p.n), `<p class="hint">${esc([p.marque, p.quantite].filter(Boolean).join(', '))}</p>${choix(t('isWhat'), 'fi', [...options(), ['', t('newItem')]], p.i || '')}<div class="two">${champ(t('rQty'), 'fq', p.q || (g ? g.paquet : 1), DEC)}${champ(t('dLeft'), 'fj', g ? g.garde : 30, 'inputmode="numeric"')}</div><label class="chk"><input type="checkbox" id="fg">${t('inFreezer')}</label>${ERRZ}<div class="btns">${bouton('prodstock', t('toStock'))}${bouton('prodlist', t('onList'), { alt: 1 })}</div>`);
  },
};
/** Petite courbe du prix au kilo, au litre ou à la pièce, du plus ancien au plus récent. */
function courbe(X) {
  const V = X.map(x => x.v).reverse(); if (V.length < 2) return '<span></span>'; const a = Math.min(...V), e = Math.max(...V) - a || 1;
  return `<svg class="courbe" viewBox="0 0 90 36" aria-hidden="true"><polyline points="${V.map((v, i) => `${(i / (V.length - 1) * 82 + 4).toFixed(1)},${(31 - (v - a) / e * 26).toFixed(1)}`).join(' ')}"/></svg>`;
}
export { toast };
