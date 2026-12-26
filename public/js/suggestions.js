/** Recommandations pour un repas ou pour toute une journée, et bibliothèque de recettes du monde. Le calcul est fait par le serveur, qui a toute la bibliothèque ; sans réseau, le téléphone propose nos recettes. */
import * as C from '/partage/calcul.js';
import { plus } from '/partage/dates.js';
import { TOUS } from '/partage/restes.js';
import { recommander } from '/partage/recommander.js';
import { VALIDE, etatDe, marquer } from '/partage/suivi.js';
import { A, jouer, proteger, redessiner, repas } from './actions.js';
import { F, V } from './ecrans.js';
import { D, S, saisir, section } from './fenetres.js';
import { E, N, P, api, auj, faire, maison, nouvelId, synchro } from './noyau.js';
import { nomPays, rangeeLieux } from './lieux.js';
import { $, origineRecette, G, bouton, cap, dt, erreur, esc, fenetre, gn, ic, mal, nm, photo, plat, q, t, toast, vide, dp, bas, tempsDit } from './outils.js';
import { convives, etiquette } from './verdicts.js';

/* Recettes de la bibliothèque déjà reçues : elles n'entrent dans les nôtres qu'une fois choisies. */
const monde = new Map, duMonde = id => /^m\d+$/.test(id), R = id => C.recette(N.E, id) || monde.get(id), retenir = L => { for (const r of L) if (duMonde(r.id)) monde.set(r.id, r); return L; };
const paysDe = r => r.pays ? nomPays(r.pays) : '';
const RAISONS = {
  frigo: x => `${t('rsHome')}${dp()}${x.i.map(i => bas(gn(i))).join(', ')}`, gouts: x => R(x.r) ? `${t('rsLiked')} ${nm(R(x.r).n)}` : t('rsIdea'), partage: x => `${t('rsShare')} ${dt(x.jour, { weekday: 'long' })}${dp()}${bas(gn(x.i[0]))}`,
  varie: x => `${t('rsVary')}${dp()}${bas(gn(x.i[0]))}`, pays: (x, r) => `${t('rsTravel')}${dp()}${paysDe(r)}`, rapide: (x, r) => `${t('rsQuick')} ${tempsDit(r.t)}`, idee: () => t('rsIdea'),
};
export const pourquoi = x => RAISONS[x.raison.type](x.raison, x.r);

/** { 'date|moment': [{ r, raison }] }. sauf = déjà montrés. */
async function demander(creneaux, n, sauf) {
  try { await synchro(); const r = await api('recommander', { corps: { maison: maison(), repas: creneaux, n, sauf, gens: convives(creneaux[0].slice(0, 10)) } }); for (const L of Object.values(r)) retenir(L.map(x => x.r)); return r; }
  catch (e) { if (e.statut) throw e; return Object.fromEntries(creneaux.map(c => [c, recommander(N.E, { maison: maison(), gens: convives(c.slice(0, 10)), ctx: c, auj: auj(), n, sauf })])); }
}
const ligne = x => `<button class="pick" data-a="setmeal" data-v="${x.r.id}">${photo(x.r)}<span>${esc(nm(x.r.n))}<small class="pq">${esc(pourquoi(x))}</small>${etiquette(x.r, S.ctx.slice(0, 10))}</span>${ic('plus')}</button>`;
const zoneReco = () => S.reco === null ? `<p class="hint" role="status">${t('loading')}…</p>` : S.reco?.length ? `<h3>${t('recoFor')}</h3>${S.reco.map(ligne).join('')}<div class="btns">${bouton('recoautre', t('otherIdeas'), { i: 'arrows-clockwise', alt: 1 })}</div>` : '';
/** Remplit la zone « Recommandé pour ce repas » de la fenêtre de choix. */
async function recommanderIci() {
  const ctx = S.ctx, ici = S.jr = {}; S.reco = null; if ($('reco')) $('reco').innerHTML = zoneReco(); let L = [];
  try { L = (await demander([ctx], 4, S.vusReco || []))[ctx] || []; if (!L.length && S.vusReco?.length) { S.vusReco = []; L = (await demander([ctx], 4, []))[ctx] || []; } } catch { /* la liste complète reste dessous */ }
  if (S.jr !== ici) return; S.reco = L; S.vusReco = [...(S.vusReco || []), ...L.map(x => x.r.id)]; if ($('reco')) $('reco').innerHTML = zoneReco();
}
/** Résultats de la bibliothèque sous nos propres recettes, pendant une recherche. */
let minuteur; export function chercherAussi(k, zone) {
  const avec = (zone === 'plusmonde' ? S.avec : F.avec) || [], { region = '', pays = '' } = zone === 'plusmonde' ? S : {}; clearTimeout(minuteur); if ((k.length < 2 && !avec.length && !region) || !N.enLigne) return; minuteur = setTimeout(async () => { try { const r = await api(`monde?q=${encodeURIComponent(k)}&avec=${avec.join()}&region=${region}&pays=${pays}&maison=${maison()}`); retenir(r.L); const z = $(zone); if (z) z.innerHTML = r.L.length ? `<h3>${t('world')}</h3>${r.L.slice(0, 12).map(x => `<button class="pick" data-a="${zone === 'plusmonde' ? 'setmeal' : 'monde'}" data-v="${x.id}">${photo(x)}<span>${esc(nm(x.n))}<small>${[paysDe(x), `${tempsDit(x.t)}`].filter(Boolean).join(', ')}</small>${etiquette(x)}</span>${ic('plus')}</button>`).join('')}` : ''; } catch { /* sans réseau, nos recettes suffisent */ } }, 450);
}

/* Une journée : trois idées par repas ; toucher une idée la valide et la pose tout de suite, « Autres idées » ne change que ce qui reste. */
const bande = (c, L) => `<div class="hs">${L.map(x => `<button class="mini" data-a="valider" data-v="${c}>${x.r.id}">${photo(x.r)}${esc(nm(x.r.n))}<small>${esc(pourquoi(x))}</small></button>`).join('')}</div>`;
Object.assign(D, {
  recommander: recommanderIci,
  journee() {
    const { jour } = S, reste = S.creneaux.filter(c => !S.faits[c]), noms = reste.map(c => t(c.slice(11)).toLowerCase()).join(', ');
    fenetre(`${t('ideasFor')} ${dt(jour, { weekday: 'long' })}`, `${S.creneaux.map(c => { const e = E().plan[c], r = e && R(e.r); return `<h3>${t(c.slice(11))}</h3>${S.faits[c] ? `<div class="pick ferme">${r ? photo(r) : ''}<span>${r ? esc(nm(r.n)) : t('nothing')}<small class="best">${ic('check')} ${t('kept')}</small></span><button class="link" data-a="rouvrir" data-v="${c}">${t('change')}</button></div>` : `${r ? `<p class="hint">${t('nowPlanned')}${dp()}${esc(nm(r.n))} <button class="link" data-a="gardercelui" data-v="${c}">${t('keepIt')}</button></p>` : ''}${S.props?.[c] ? S.props[c].length ? bande(c, S.props[c]) : `<p class="hint">${t('noMore')}</p>` : `<p class="hint" role="status">${t('loading')}…</p>`}`}`; }).join('')}
    <p id="err" class="err" role="alert"></p><div class="btns">${reste.length ? bouton('autresjour', `${t('otherIdeas')} (${noms})`, { i: 'arrows-clockwise', alt: 1 }) : ''}${bouton('close', t('finish'))}</div>`, 1);
  },
  /** Fiche d'une recette de la bibliothèque, avant de la prendre. */
  mondial(id) {
    const r = monde.get(id); saisir({ m: id, ctx: S.ctx }); if (!r) return;
    fenetre(esc(nm(r.n)), `<div class="esp">${photo(r, 'haut')}</div><p class="hint">${[paysDe(r), `${tempsDit(r.t)}`, `${r.p} ${t(r.p > 1 ? 'eaters' : 'eater')}`].filter(Boolean).join(', ')}</p>${etiquette(r)}
    ${section(t('ingr'), r.i.filter(x => G(x[0])).map(([i, n]) => `<div class="line"><span>${esc(gn(i))}${r.o?.[i] ? `<br><small>${esc(r.o[i])}</small>` : ''}</span><b class="num">${q(n, G(i).u)}</b></div>`).join('') + r.x.map(x => `<div class="line"><span>${esc(x)}</span></div>`).join(''))}${section(t('method'), `<p class="txt" id="prep">${esc(r.h)}</p>`)}<p class="note">${esc(r.cr)}${origineRecette(r)}</p><p id="err" class="err" role="alert"></p>
    <div class="btns">${bouton('mondeplan', t('planIt'))}${bouton('mondeprendre', t('addOurs'), { i: 'plus', alt: 1 })}${P.lang !== 'en' && N.ia?.branche ? bouton('mondetrad', t('translate'), { i: 'translate', alt: 1 }) : ''}</div>`);
  },
  /** Autre chemin que le glisser : choisir la case avec laquelle échanger. */
  echange(ctx) {
    const L = []; for (let j = auj(); j <= plus(ctx.slice(0, 10), 7); j = plus(j, 1)) for (const s of TOUS) if (`${j}|${s}` !== ctx && (C.MOMENTS.includes(s) || E().plan[`${j}|${s}`])) L.push([j, s]);
    fenetre(t('swapWith'), L.slice(0, 60).map(([j, s]) => { const o = R(E().plan[`${j}|${s}`]?.r); return `<button class="line" data-a="echanger" data-v="${ctx}>${j}|${s}"><span><b>${cap(dt(j, { weekday: 'long', day: 'numeric' }))}, ${t(s).toLowerCase()}</b><br><small>${o ? esc(nm(o.n)) : t('free')}</small></span>${ic(o ? 'arrows-clockwise' : 'plus')}</button>`; }).join(''));
  },
});
async function proposerJour(creneaux) {
  const ici = S.jr = {}; for (const c of creneaux) S.props[c] = null; D.journee(); let r; try { r = await demander(creneaux, 3, S.vus); } catch (e) { if (S.jr === ici) { for (const c of creneaux) S.props[c] = []; D.journee(); mal(erreur(e)); } return; }
  if (S.jr !== ici) return; for (const c of creneaux) { S.props[c] = r[c] || []; S.vus.push(...S.props[c].map(x => x.r.id)); } if ($('dlg').open) D.journee();
}
/** Fait entrer une recette de la bibliothèque chez nous et rend son identifiant. La traduction suit en arrière-plan. */
async function prendre(id) {
  const deja = Object.entries(N.E.recs).find(([, r]) => r.src === id); if (deja) return deja[0];
  const r = await api('monde', { corps: { id } }), neuf = `r${nouvelId()}`, { base, ...x } = r, tete = base?.length ? `${t('saltPepper')}\n` : ''; const dernier = Object.entries(N.E.recs).find(([, y]) => y.src === id); if (dernier) return dernier[0];
  faire([['recs', neuf, { ...x, n: nm(r.n), h: (tete + r.h).slice(0, 5000) }]]); traduire(id, neuf, tete); return neuf;
}
/** Réécrit les résultats sans ramener les rangées de filtres au début : la région choisie resterait hors de vue. */
function poserResultats() { const x = [...$('res').querySelectorAll('.chips')].map(e => e.scrollLeft); $('res').innerHTML = V.resRec(1); $('res').querySelectorAll('.chips').forEach((e, i) => { e.scrollLeft = x[i] || 0; }); }
async function traduire(id, neuf, tete) {
  if (P.lang === 'en' || !N.ia?.branche) return; const avant = N.E.recs[neuf]?.h;
  try { const v = await api('monde/traduire', { corps: { id, langue: P.lang } }), r = N.E.recs[neuf]; if (!r || r.h !== avant) return; const { x, ...y } = r; faire([['recs', neuf, { ...y, h: (tete + v.h).slice(0, 5000), ...(x?.length && v.x.length ? { x: v.x } : x ? { x } : {}) }]]); if (!$('dlg').open) redessiner(true); else if (S.r === neuf && $('din').querySelector('[data-a=like]')) D.recette(1); } catch { /* la préparation reste en anglais, elle se lit et se modifie */ }
}
const poser = async (ctx, id, plusTard = {}) => { const mien = duMonde(id) ? await prendre(id) : id; jouer(repas(ctx, { r: mien, ...plusTard }), t('planned1'), { ouvert: 1 }); return mien; };
/** Validé dans la journée : c'est la même marque que dans la fiche du repas, « Réajuster » n'y touchera pas. */
function valide(c) { S.faits[c] = 1; if (etatDe(E(), c) !== 'cuit') faire(marquer(E(), c, VALIDE)); D.journee(); }
let occupe = false; const seul = f => proteger(async v => { if (occupe) return; occupe = true; try { await f(v); } finally { occupe = false; } });

Object.assign(A, {
  recoautre: () => recommanderIci(),
  setmeal: seul(async v => { const { ctx } = S; if (duMonde(v)) toast(t('loading')); await poser(ctx, v); if (ctx.endsWith('c') && E().plan[ctx]) return D.garder(ctx); $('dlg').close(); }),
  journee(jour) { const creneaux = C.MOMENTS.map(s => `${jour}|${s}`); saisir({ jour, creneaux, faits: Object.fromEntries(creneaux.filter(c => ['cuit', 'valide'].includes(etatDe(E(), c))).map(c => [c, 1])), props: {}, vus: [] }); proposerJour(creneaux.filter(c => !S.faits[c])); },
  autresjour: proteger(() => proposerJour(S.creneaux.filter(c => !S.faits[c]))),
  valider: seul(async v => { const i = v.indexOf('>'), c = v.slice(0, i), ici = S.faits; await poser(c, v.slice(i + 1)); if (S.faits !== ici) return; valide(c); }),
  gardercelui: c => valide(c), rouvrir(c) { delete S.faits[c]; if (etatDe(E(), c) === 'valide') faire(marquer(E(), c, null)); if (S.props[c]) D.journee(); else proposerJour([c]); },
  echange: ctx => D.echange(ctx),
  echanger(v) { const i = v.indexOf('>'), a = v.slice(0, i), b = v.slice(i + 1), ops = C.echanger(E(), a, b); if (ops.length) jouer(ops, t(E().plan[b] ? 'mealSwapped' : 'mealMoved')); },
  monde(id) { saisir({}); D.mondial(id); },
  mondeprendre: seul(async () => { const id = await prendre(S.m); jouer([], ''); saisir({ r: id, p: N.E.recs[id].p }); D.recette(); toast(t('saved')); }),
  mondeplan: seul(async () => { const id = await prendre(S.m); saisir({ r: id, p: N.E.recs[id].p }); D.creneau(); }),
  mondetrad: seul(async () => { const id = S.m, b = $('din').querySelector('[data-a=mondetrad]'); b.disabled = true; b.lastChild.textContent = `${t('translating')}…`; try { const v = await api('monde/traduire', { corps: { id, langue: P.lang } }); monde.set(id, { ...monde.get(id), h: v.h, x: v.x }); if (S.m === id && $('dlg').open) D.mondial(id); } finally { b.disabled = false; } }),
  mondesuite() { M.page++; charger(1); },
});

/* Onglet Recettes, filtre « Du monde ». */
const M = { region: '', pays: '', comptes: null, q: '', avec: '', page: 0, L: null, n: 0, jeton: 0 };
/* L'attente avant la recherche peut finir après un changement d'onglet : ne jamais écrire dans un autre écran. */
const visible = () => $('res') && P.tab === 'week' && P.sub === 'recipes' && F.rec === 'monde';
let tempo; async function charger(suite) {
  const j = ++M.jeton; if (!suite) { M.page = 0; M.L = null; } if (!visible()) { M.L = null; return; } poserResultats();
  try { const r = await api(`monde?q=${encodeURIComponent(M.q)}&avec=${M.avec}&region=${M.region}&pays=${M.pays}&page=${M.page}&maison=${maison()}`); if (j !== M.jeton) return; retenir(r.L); M.L = suite ? [...M.L, ...r.L] : r.L; M.n = r.n; M.comptes = r.comptes; M.total = r.total; M.panne = 0; } catch { if (j !== M.jeton) return; M.L ??= []; M.panne = 1; }
  if (visible()) poserResultats();
}
V.monde = pret => {
  const { region = '', pays = '' } = F, ailleurs = M.region !== region || M.pays !== pays; if (ailleurs) M.L = null; /* un autre lieu : ne jamais montrer la liste de l'ancien */
  if (!pret && (M.L === null || M.q !== F.q.trim() || M.avec !== (F.avec || []).join())) { M.q = F.q.trim(); M.avec = (F.avec || []).join(); M.region = region; M.pays = pays; M.jeton++; /* une réponse encore en route ne vaut plus */ clearTimeout(tempo); tempo = setTimeout(charger, 350); }
  const L = M.L; return `${rangeeLieux(M.comptes, F, 1)}${!L ? `<p class="hint" role="status">${t('loading')}…</p>` : L.length ? `<div class="grid">${L.map(r => `<button class="rec" data-a="monde" data-v="${r.id}">${photo(r)}${esc(nm(r.n))}<small>${[paysDe(r), `${tempsDit(r.t)}`].filter(Boolean).join(', ')}</small>${etiquette(r)}</button>`).join('')}</div>${L.length < M.n ? `<div class="btns">${bouton('mondesuite', `${t('more')} (${M.n - L.length})`, { alt: 1 })}</div>` : ''}` : vide('globe-hemisphere-west', M.panne ? erreur({ code: 'reseau' }) : t( M.total === 0 ? 'worldLoading' : 'noRecipe'))}<p class="note">${t('worldSource')}</p>`;
};
