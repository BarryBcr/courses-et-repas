/** Ce que font les boutons. Chaque action modifie l'état par `faire` (envoyé à l'autre téléphone) ou les préférences de celui-ci. */
import * as C from '/partage/calcul.js';
import { ecart, estDate, plus } from '/partage/dates.js';
import { E, N, P, api, auj, faire, faireBrut, garderPref, lieu, maison, nouvelId, oublier, seance, sem, vue } from './noyau.js';
import { arreter, reduire, scanner } from './capteurs.js';
import { idees } from '/partage/gouts.js';
import { fixer } from '/partage/reserves.js';
import { convives } from './verdicts.js';
import { F, aChercher, calc, filtre, sansPrix } from './ecrans.js';
import { rangees } from './moment.js';
import { D, S, saisir } from './fenetres.js';
import { $, G, annuler, cleLieu, courant, erreur, fermer, gn, mal, miens, nombre, prixAuto, t, toast, vieux } from './outils.js';

let dessiner = () => {}; export const brancher = f => { dessiner = f; };
const R = id => C.recette(N.E, id), cle = id => `${seance().cle}|${id}`;
/** Applique, ferme, redessine ; avec un message, propose d'annuler. */
export function jouer(ops, msg, { ouvert, brut } = {}) { const inv = (brut ? faireBrut : faire)(ops); if (!ouvert) fermer(); dessiner(true); if (msg) toast(msg, () => { faireBrut(inv); dessiner(true); }); }
/** Pose plusieurs repas d'un coup et montre la semaine entière. */
/** `ops` crée les recettes nouvelles : elles ne sont pas encore connues quand on prépare les repas. */
export function ajouterSemaine(ops, L) { P.sub = 'week'; P.vue = 'tout'; F.q = ''; P.tab = 'week'; garderPref(); jouer([...ops, ...L.flatMap(([v, m]) => repas(v, m, ops.find(o => o[1] === m.r)?.[2] || R(m.r)))], t('filled')); }
export const redessiner = garde => dessiner(garde);
export const aller = tab => { fermer(); P.tab = tab; F.q = ''; garderPref(); dessiner(); if (tab === 'stores') chargerMagasins(); };
export const proteger = f => async v => { try { await f(v); } catch (e) { const m = erreur(e); if ($('dlg').open && $('err')) mal(m); else toast(m); } };
/** Un repas ajouté remet dans la liste ce qu'on en avait retiré. */
export function repas(v, m, r = m && R(m.r)) { const s = v.split('|')[0], ops = [['plan', v, m]]; if (r) for (const [i] of r.i) for (const k in E().skip) if (k.endsWith(`|${i}`) && C.concerne(k.slice(0, 10), s)) ops.push(['skip', k, null]); return ops; }

export async function chargerMagasins() {
  if (!lieu()) return; const k = cleLieu(); F.erreur = ''; if (F.autour && F.pour === k) return; F.autour = null; F.pour = k;
  try { const L = await api(`magasins?lat=${lieu().lat}&lon=${lieu().lon}`); if (F.pour === k) F.autour = L; } catch (e) { F.erreur = erreur(e); F.pour = null; }
  if (P.tab === 'stores') dessiner(true);
}
function poserLieu(l) { const m = S.m && N.E.maisons[S.m] ? S.m : maison(), x = N.E.maisons[m]; faire([['maisons', m, { ...x, n: x.n === 'Maison' ? l.n.slice(0, 40) : x.n, l: { n: l.n.slice(0, 60), lat: l.lat, lon: l.lon, pays: l.pays } }]]); vue.maison = m; F.autour = null; F.pour = null; fermer(); if (!miens().length) aller('stores'); else { dessiner(); if (P.tab === 'stores') chargerMagasins(); } }
/** Cherche une liste de prix, un par un. `auto` = lancée par l'app : sans message de fin, et on n'insiste pas si le service dit non. */
export async function chercherPrix(L, auto, mag) {
  const montrer = () => { dessiner(true); if (S.compare && $('dlg').open) D.comparer(1); };
  F.prix = { fait: 0, n: L.length }; let ok = 0, ko = 0; montrer();
  for (const id of L) { if (F.prix?.stop) break; const c = { id: mag || C.magasinDe(E(), id, courant()?.id) }; try { const r = await api('prix', { corps: { magasin: c.id, ing: id, auto } }); N.credits = r.credits; if (r.prix) { ok++; E().prix[`${c.id}|${id}`] = r.prix; N.base.prix[`${c.id}|${id}`] = structuredClone(r.prix); } else if (r.absent) for (const X of [N.E, N.base]) X.manque[`${c.id}|${id}`] ??= { d: auj(), w: 'auto' }; } catch (e) { if (!['prix_indisponible', 'source_injoignable'].includes(e.code)) { F.prix = null; if (auto) coupes.add(e.code === 'magasin_non_relie' ? c.id : '*'); montrer(); toast(erreur(e)); return false; } ko++; } F.prix.fait++; montrer(); }
  const arret = F.prix?.stop; if (auto && arret) coupes.add('*'); F.prix = null; montrer(); if (!auto || ko) toast(`${t('pricesDone')} ${ok}/${L.length}${ko ? `. ${t('pricesFailed')} ${ko}` : ''}`); return !arret;
}
/* Recherche automatique : quelques secondes après un changement de repas ou de liste. Chaque article n'est demandé qu'une fois par ouverture de l'app ;
 * le serveur garde les réponses 30 jours, donc rouvrir la liste ne coûte rien. coupes = magasins sans prix en ligne, ou « * » : tout arrêté. */
const demandes = new Set, coupes = new Set; let minuteriePrix;
export function programmerPrix() {
  clearTimeout(minuteriePrix); if (F.prix || coupes.has('*') || !N.enLigne || !N.credits?.actif || ['vide', 'refus', 'panne'].includes(N.credits.etat)) return;
  minuteriePrix = setTimeout(() => {
    if (F.prix || document.hidden || !N.connecte) return; const mag = i => C.magasinDe(E(), i, courant()?.id), L = sansPrix(Object.keys(calc().buy)).filter(i => !coupes.has(mag(i)) && !demandes.has(`${mag(i)}|${i}`));
    if (!L.length) return; for (const i of L) demandes.add(`${mag(i)}|${i}`); chercherPrix(L, true);
  }, 4000);
}
/** Crée un article libre (rayon Autres) ou de la maison, et rend son identifiant avec l'opération à envoyer. */
export const libre = (n, rayon = 'other', garde = 30) => { const id = `x${nouvelId()}`; return [id, ['ings', id, { n: n.slice(0, 60), rayon, u: 'p', paquet: 1, garde, gel: 0 }]]; };
/** Magasin choisi dans la fenêtre ; un nom écrit à la main crée le magasin (ajouté à `ops`). null = rien de choisi. */
function lireMagasin(ops) {
  const v = $('fmag').value; if (v !== '+') return v; const n = $('fmn').value.trim().slice(0, 60); if (!n) return null;
  const deja = miens().find(m => m.n.toLowerCase() === n.toLowerCase()); if (deja) return deja.id; const id = `m${nouvelId()}`, l = lieu();
  ops.push(['mag', id, { n, a: '', lat: l?.lat ?? 0, lon: l?.lon ?? 0, pays: l?.pays || 'FR', own: 1 }]); return id;
}
/** Article ajouté à la main, avec ou sans prix. Déjà acheté : réserves (ou suivi maison), prix retenu et dépense au budget. */
function article(achete) {
  const nb = Math.round(nombre('fnb')), prix = $('fp').value.trim() ? nombre('fp') : null, ops = [], m = lireMagasin(ops); let id = $('fi').value, g = G(id);
  if (!(nb >= 1 && nb <= 999) || (prix !== null && !(prix > 0 && prix < 1e4))) return mal('bad'); if (prix !== null && !m) return mal('needStore');
  if (!id) { const n = $('fn').value.trim(), r = $('gr').value; if (!n) return mal('itemName'); const [i, o] = libre(n, r, { veg: 7, meat: 3, fresh: 14, bread: 4, maison: 45 }[r] || 365); id = i; g = o[2]; ops.push(o); }
  const k = (m && m !== '+' && C.prixDe(E(), m, id)?.k) || g.paquet; if (prix !== null) ops.push(['prix', `${m}|${id}`, { p: prix, k, d: auj(), w: 'main' }]);
  if (!achete) return jouer([...ops, ...(m && m !== courant()?.id ? [['achat', id, m]] : []), ['skip', cle(id), null], ['extra', id, (E().extra[id] || 0) + nb * k]], t('saved'));
  if (g.rayon === 'maison') ops.push(['foyer', id, { j: E().foyer[id]?.j || g.garde, d: auj() }]); else ops.push(['pan', nouvelId(), { i: id, q: nb * k, exp: plus(auj(), g.garde) }]);
  if (E().extra[id]) ops.push(['extra', id, null]); if (prix !== null) ops.push(['hist', nouvelId(), { d: auj(), v: Math.round(prix * nb * 100) / 100, s: E().mag[m]?.n || $('fmn').value.trim().slice(0, 60) }]);
  jouer(ops, t(prix !== null ? 'moved' : 'stored'));
}
export const memoRecette = () => { S.n = $('fn').value; S.s = $('fw').value; S.t = $('ft').value; S.p = $('fpp').value; S.h = $('fh').value; S.rows = S.rows.map((r, i) => [$(`ri${i}`).value, $(`rq${i}`).value]); };
const lotDe = (i, n, j, gel) => ['pan', nouvelId(), { i, q: n, exp: plus(auj(), Math.min(3000, Math.round(j))), ...(gel ? { gel: 1 } : {}) }];
const lireNotifs = async () => { const r = await navigator.serviceWorker?.getRegistration(); return r?.pushManager?.getSubscription(); };

export const A = {
  close: fermer, undo: annuler, tostores: () => aller('stores'), tolist: () => aller('list'), tab: aller,
  vuesem(v) { P.vue = v; garderPref(); dessiner(true); }, voirjour(v) { vue.jour = v; P.vue = 'jour'; garderPref(); dessiner(true); },
  goweek() { P.sub = 'week'; vue.w = 0; vue.jour = null; aller('week'); }, cook() { P.sub = 'recipes'; F.rec = 'stock'; aller('week'); }, tostock() { P.stk = 'kitchen'; aller('stock'); }, tohouse() { P.stk = 'house'; aller('stock'); },
  theme(v) { P.theme = v; garderPref(); window.poserTheme(v === 'clair'); D.reglages(); }, lang(v) { P.lang = v; garderPref(); dessiner(true); }, sub(v) { P.sub = v; F.q = ''; garderPref(); dessiner(); }, stk(v) { P.stk = v; garderPref(); dessiner(); }, w(v) { vue.w = +v; vue.jour = null; dessiner(true); }, day(v) { vue.jour = v; dessiner(true); }, flt(v) { F.rec = v; dessiner(true); }, sf(v) { F.mag = v; F.nb = 30; dessiner(true); }, plusmag() { F.nb += 40; dessiner(true); }, reessayer: () => { F.erreur = ''; dessiner(true); chargerMagasins(); },
  /* repas et recettes */
  meal(v) { const e = E().plan[v]; saisir({ ctx: v, mais: maison(), r: e.r, p: e.p, auto: e.auto }); D.recette(); }, rec(v) { saisir({ r: v, p: R(v).p }); D.recette(); },
  like(v) { const o = E().like[S.r] || 0; jouer([['like', S.r, o === +v ? null : +v]], '', { ouvert: 1 }); D.recette(1); },
  autoserv() { jouer([['plan', S.ctx, { r: S.r }]], '', { ouvert: 1 }); S.p = E().plan[S.ctx].p; S.auto = 1; D.recette(1); },
  serv(v) { S.auto = 0; S.fixe = 1; S.p = Math.min(12, Math.max(1, S.p + +v)); if (S.ctx) jouer([['plan', S.ctx, { r: S.r, p: S.p }]], '', { ouvert: 1 }); D.recette(1); },
  pick: v => D.choisir(v), picktout: v => D.choisir(v, 1), unmeal() { jouer([['plan', S.ctx, null]], t('removeMeal')); }, planit: () => D.creneau(), setslot(v) { jouer(repas(v, { r: S.r, ...(S.fixe ? { p: S.p } : {}) }), t('planned1')); },
  /** Complète la semaine : jamais un plat interdit ou à vérifier pour un convive ; proche de nos goûts, et le moins de répétitions possible. */
  fill() {
    const essai = { ...N.E, plan: { ...N.E.plan } }, ops = [], dispo = new Map(C.avecReserves(E(), auj()).map(x => [x.r.id, x.part])); let vides = 0;
    for (let i = 0; i < 7; i++) for (const s of C.MOMENTS) {
      const jour = plus(sem(), i), v = `${jour}|${s}`; if (jour < auj() || R(E().plan[v]?.r)) continue; let r;
      for (const repos of [10, 6, 3, 1]) if ([r] = idees(essai, { gens: convives(jour), jour, moment: s, n: 1, repos, bonus: x => (dispo.get(x.id) || 0) + Math.random() * .6 }), r) break;
      if (r) { ops.push(['plan', v, { r: r.id }]); essai.plan[`${maison()}~${v}`] = { r: r.id }; } else vides++;
    }
    if (ops.length) jouer(ops, vides ? `${t('filled')}. ${t('someEmpty')}` : t('filled')); else if (vides) toast(t('someEmpty'));
  },
  newrec() { saisir({ n: '', s: 'ld', t: 20, p: 2, h: '', img: null, rows: [['pates', ''], ['tomate', '']] }); D.nouvelle(); }, editrec() { const r = R(S.r); saisir({ id: r.id, n: r.n, s: r.s, t: r.t, p: r.p, h: r.h, img: r.img, x: r.x, sans: r.sans, cr: r.cr, rows: r.i.map(x => [...x]) }); D.nouvelle(); }, morerow() { memoRecette(); S.rows.push(['oignon', '']); D.nouvelle(); },
  oterreste() { memoRecette(); S.x = null; D.nouvelle(); },
  delrec() { jouer([['recs', S.r, null], ...Object.entries(E().plan).filter(([, e]) => e.r === S.r).map(([k]) => ['plan', k, null])], t('del')); },
  saverec() { memoRecette(); const L = S.rows.map(([a, b]) => [a, parseFloat(String(b).replace(',', '.'))]).filter(x => x[1] > 0); if (L.some(x => !G(x[0]))) return mal('rPick'); const T = new Map; for (const [a, b] of L) T.set(a, Math.round(((T.get(a) || 0) + b) * 100) / 100); const i = [...T], n = S.n.trim(), p = Math.round(+S.p), min = Math.round(+S.t); if (!n || !i.length || !(p > 0 && p <= 20) || !(min > 0 && min <= 600)) return mal('rBad'); const neuve = S.id || `r${nouvelId()}`; F.rec = 'all'; F.q = ''; jouer([['recs', neuve, { n, s: S.s, p, t: min, h: S.h.trim(), i: i.slice(0, 40), ...(S.img ? { img: S.img } : {}), ...(S.x?.length ? { x: S.x } : {}), ...(S.sans ? { sans: S.sans } : {}), ...(S.cr && S.img ? { cr: S.cr } : {}) }], ...(S.ctx && !S.id ? [['plan', S.ctx, { r: neuve }]] : [])], t(S.ctx && !S.id ? 'planned1' : 'saved')); },
  saveing() { const n = $('gn').value.trim(), p = nombre('gp'), g = nombre('gg'), c = nombre('gc'); if (!n || !(p > 0) || !(g >= 0 && g <= 3650) || !(c >= 0 && c <= 720)) return mal('bad'); const id = `x${nouvelId()}`; faire([['ings', id, { n, rayon: $('gr').value, u: $('gu').value, paquet: p, garde: Math.round(g), gel: Math.round(c), ...($('gal').checked ? { al: [...document.querySelectorAll('.fam:checked')].map(e => e.value) } : {}) }]]); S.rows[S.ligne][0] = id; D.nouvelle(); },
  ideas() { saisir({ q: '' }); D.idees(); }, searchideas: proteger(async () => { S.q = $('fi2').value; $('err').textContent = `${t('loading')}…`; S.L = await api(`idees?q=${encodeURIComponent(S.q)}`); D.idees(S.L); }),
  idea: proteger(async v => { const r = S.L[v]; $('err').textContent = `${t('loading')}…`; const img = r.photo ? (await api('idees/photo', { corps: { photo: r.photo } }).catch(() => ({}))).img : null; saisir({ n: r.n, s: r.s, t: r.t, p: r.p, h: r.h, img, x: r.reste, rows: r.i.length ? r.i : [['oignon', '']] }); D.nouvelle(); }),
  /* liste */
  store(v) { P.mag[maison()] = v; garderPref(); dessiner(true); }, tick(v) { F.vient = v; faire([['cart', cle(v), E().cart[cle(v)] ? null : 1]]); dessiner(true); },
  packs(v) { const n = C.paquets(E(), C.magasinDe(E(), S.id, courant()?.id), S.id, calc().buy[S.id], seance().cle).n; if (n + +v < 1) return; jouer([['adj', cle(S.id), (E().adj[cle(S.id)] || 0) + +v || null]], '', { ouvert: 1 }); D.article(1); },
  /** Enregistre le prix dans le magasin de l'article ; un magasin écrit à la main est créé et l'article y est rattaché, même sans prix. */
  saveprice() {
    const ops = [], neuf = $('fmag').value === '+', m = neuf ? lireMagasin(ops) : C.magasinDe(E(), S.id, courant()?.id); if (!m) return mal('needStore');
    const p = nombre('fp'), k = nombre('fk'), vide = !$('fp').value.trim(); if (!(neuf && vide) && !(p > 0 && p < 1e4 && k > 0 && k < 1e5)) return mal('bad');
    jouer([...ops, ...(neuf ? [['achat', S.id, m]] : []), ...(vide ? [] : [['prix', `${m}|${S.id}`, { p, k, d: auj(), w: 'main', ...($('fnp')?.value.trim() ? { n: $('fnp').value.trim() } : {}) }], ['manque', `${m}|${S.id}`, null]])], t('saved'));
  }, 
  getprices() { chercherPrix(aChercher(Object.keys(calc().buy))); }, stopprix() { if (F.prix) F.prix.stop = 1; },
  gel() { const k = cle(S.id); jouer([['geler', k, E().geler[k] ? null : 1]], ''); }, 
  /** Prendre dès maintenant un article fragile : à congeler s'il s'y prête, sinon gardé au frais jusqu'à son repas. */
  prendre(v) { const g = G(v).gel; jouer([['geler', cle(v), g ? 1 : 2]], t(g ? 'toFreeze' : 'takenNow')); }, toutprendre() { jouer(Object.keys(calc().late).map(i => ['geler', cle(i), G(i).gel ? 1 : 2]), t('takenNow')); }, seance(v) { vue.l = v === 'tout' ? v : +v; F.chez = ''; dessiner(true); },
  /** Déjà à la maison : quitte la liste et le prix prévu, et entre dans les réserves. Un produit de la maison est noté racheté aujourd'hui. */
  gotit(v) {
    const id = v || S.id, { buy, late } = calc(), s = seance(), n = (buy[id] || 0) + (late[id]?.q || 0); if (!n) return; const base = [['extra', id, null], ['cart', cle(id), null]];
    if (G(id).rayon === 'maison') return jouer([...base, ['foyer', id, { j: E().foyer[id]?.j || G(id).garde, d: auj() }]], t('have'));
    jouer([...base, ['pan', nouvelId(), { i: id, q: G(id).u === 'p' ? Math.ceil(n - .001) : n, exp: plus(auj(), Math.max(G(id).garde, 14, ecart(auj(), s.au))), ...(s.du > auj() ? { de: s.du } : {}) }]], t('have'));
  },
  /** On croyait en avoir : les réserves de cet article sont vidées, il revient dans la liste. */
  plusrien(id) { const L = Object.entries(E().pan).filter(([, p]) => p.i === id).map(([k]) => ['pan', k, null]); if (L.length) jouer(L, t('backOnList')); },
  skip() { jouer([['skip', cle(S.id), 1], ['extra', S.id, null], ['cart', cle(S.id), null]], t('removed')); }, unskip(v) { jouer([['skip', cle(v), null]]); },
  additem: () => D.ajouter(), saveitem: () => article(false), dejaachete: () => article(true),
  chez(v) { F.chez = v; dessiner(true); },
  acheterA(m) { jouer([['achat', S.id, m || null]], '', { ouvert: 1 }); D.produits(); },
  hist: proteger(async v => D.historique(v, await api(`historique?ing=${encodeURIComponent(v)}`))),
  /* budget */
  budget: () => D.budget(), savebud() { const b = nombre('fb'); if (!(b >= 1 && b < 1e5)) return mal('bad'); jouer([['reg', 'bud', b]], t('saved')); }, spend: v => D.depense(v), delspend() { jouer([['hist', S.id, null]], t('del')); },
  savespend() { const v = nombre('fv'), d = $('fd').value; if (!(v > 0 && v < 1e5) || !estDate(d)) return mal('bad'); const m = E().hist[S.id]?.m; jouer([['hist', S.id || nouvelId(), { ...(m ? { m } : {}), d, v: Math.round(v * 100) / 100, s: $('fs').value.trim() }]], t('saved')); },
  /* réserves et maison */
  stock: v => D.reserve(v), addstock: () => D.reserve(), gone() { jouer([['pan', S.id, null]], t('gone')); }, congeler() { jouer([C.congeler(E(), S.id, auj())], t('frozen')); }, decongeler() { jouer([C.decongeler(E(), S.id, auj())], t('thawNote')); },
  aliment: v => D.aliment(v),
  /** Quantité restante, tous lots confondus. */
  fixer() { const n = nombre('fq'); if (!(n >= 0 && n < 1e6) || $('fq').value.trim() === '') return mal('bad'); jouer(fixer(E(), S.ali, n, auj(), nouvelId), t('saved')); },
  pasreste(v) { $('fq').value = Math.max(0, Math.round((nombre('fq') || 0) + +v)); }, plusdutout() { jouer(fixer(E(), S.ali, 0, auj(), nouvelId), t('gone')); },
  geltout() { jouer(Object.entries(E().pan).filter(([, p]) => p.i === S.ali && !p.gel).map(([k]) => C.congeler(E(), k, auj())), t('frozen')); }, degeltout() { jouer(Object.entries(E().pan).filter(([, p]) => p.i === S.ali && p.gel).map(([k]) => C.decongeler(E(), k, auj())), t('thawNote')); },
  savestock() { const n = nombre('fq'), j = nombre('fj'); if (!(n > 0 && n < 1e6 && j >= 0 && j <= 3000)) return mal('bad'); if (S.id) return jouer([['pan', S.id, { ...E().pan[S.id], q: n, exp: plus(auj(), Math.round(j)) }]], t('saved')); jouer([lotDe($('fi').value, n, j, $('fg').checked)], t('saved')); },
  house: v => D.foyer(v), addhouse: () => D.foyer(), delhouse() { jouer([['foyer', S.id, null]], t('stopFollow')); }, housebought() { jouer([['foyer', S.id, { ...E().foyer[S.id], d: auj() }], ['extra', S.id, null]], t('saved')); }, houselist() { jouer([['extra', S.id, 1], ['skip', cle(S.id), null]], t('saved')); },
  savehouse() { const j = Math.round(nombre('fj')), d = $('fd').value, ops = []; let id = S.id; if (!(j >= 1 && j <= 730) || !estDate(d)) return mal('bad'); if (!id) { const n = $('fn').value.trim(); if (n) { const [i, o] = libre(n, 'maison', j); id = i; ops.push(o); } else id = $('fi').value; if (!id) return mal('itemName'); } jouer([...ops, ['foyer', id, { j, d }]], t('saved')); },
  /* lieu et magasins */
  place: v => D.lieu(v), city(v) { poserLieu(S.L[v]); },
  geo: proteger(async () => { $('err').textContent = `${t('loading')}…`; const p = await new Promise((ok, ko) => navigator.geolocation.getCurrentPosition(ok, () => ko({ geo: 1 }), { timeout: 15e3, maximumAge: 6e5 })).catch(() => null); if (!p) return mal('geoNo'); const [l] = await api(`lieux?lat=${p.coords.latitude.toFixed(4)}&lon=${p.coords.longitude.toFixed(4)}`); poserLieu(l); }),
  toggle(v) { if (E().mag[v]) return jouer([['mag', v, null]], t('delStore')); const s = F.autour?.find(x => x.id === v); if (s) jouer([['mag', v, { n: s.n, a: s.a, m: s.m || '', lat: s.lat, lon: s.lon, pays: lieu().pays }]]); },
  addstore: () => D.magasin(), savestore() { const n = $('fs').value.trim(); if (!n) return mal('needStore'); jouer([['mag', `m${nouvelId()}`, { n, a: '', lat: lieu().lat, lon: lieu().lon, pays: lieu().pays, own: 1 }]], t('saved')); },
  /* ticket et code-barres */
  ticket() { $('ftk').value = ''; $('ftk').click(); }, scan: async () => { D.camera(); try { await scanner(s => A.ean(s)); } catch { arreter(); if ($('camtxt')) $('camtxt').textContent = t('noCam'); } }, ean: proteger(async v => { const s = v || $('fe').value.replace(/\D/g, ''); if (!/^\d{8,14}$/.test(s)) return mal('bad'); $('err').textContent = `${t('loading')}…`; const p = await api(`code-barres?ean=${s}`); arreter(); D.produit(p); }),
  prodstock() { const n = nombre('fq'), j = nombre('fj'), ops = []; let id = $('fi').value; if (!(n > 0 && n < 1e6 && j >= 0 && j <= 3000)) return mal('bad'); if (!id) { const [i, o] = libre(S.p.n); id = i; ops.push(o); } if (G(id)?.rayon === 'maison') return jouer([['foyer', id, { j: E().foyer[id]?.j || G(id).garde, d: auj() }]], t('saved')); jouer([...ops, lotDe(id, n, j, $('fg').checked)], t('saved')); },
  prodlist() { const n = nombre('fq'), ops = []; let id = $('fi').value; if (!(n > 0 && n < 1e5)) return mal('bad'); if (!id) { const [i, o] = libre(S.p.n); id = i; ops.push(o); } jouer([...ops, ['skip', cle(id), null], ['extra', id, (E().extra[id] || 0) + n]], t('saved')); },
  saveticket() {
    const v = nombre('fv'), d = $('fd').value, m = $('fs').value; if (!(v > 0 && v < 1e5) || !estDate(d)) return mal('bad'); const ops = [['hist', $('fr')?.checked ? S.deja.id : nouvelId(), { d, v: Math.round(v * 100) / 100, s: E().mag[m]?.n || S.magasin }]], ranger = $('fa').checked;
    S.articles.forEach((a, i) => { const id = $(`ti${i}`).value, g = G(id); if (!g) return; const deja = S.ranges?.includes(id); const k = (a.i === id && a.k) || (m && C.prixDe(E(), m, id)?.k) || g.paquet; if (m) ops.push(['prix', `${m}|${id}`, { p: a.p, k, d, w: 'ticket', n: a.n }]); if (!ranger || deja) return; if (g.rayon === 'maison') ops.push(['foyer', id, { j: E().foyer[id]?.j || g.garde, d }]); else if (g.rayon !== 'other') ops.push(['pan', nouvelId(), { i: id, q: k, exp: plus(d, g.garde), ...(seance().du > auj() && calc().buy[id] ? { de: seance().du } : {}) }]); for (const c of ['cart', 'adj']) if (E()[c][cle(id)]) ops.push([c, cle(id), null]); if (E().extra[id]) ops.push(['extra', id, null]); });
    /* Un deuxième ticket du jour, d'un autre magasin, est une autre dépense. */
    if (S.ranges && $('fr')?.checked) { P.rangees = { ...P.rangees, hist: P.rangees.hist.filter(h => h !== S.deja.id), lots: [] }; garderPref(); } jouer(ops, t('ticketOk'));
  },
  /* réglages */
  settings: async () => { saisir({ abonne: !!await lireNotifs().catch(() => null) }); D.reglages(); },
  notifon: proteger(async () => { if (await Notification.requestPermission() !== 'granted') return mal('notifNo'); const { cle: k } = await api('notifications'), r = await navigator.serviceWorker.ready, s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }); await api('notifications', { corps: { point: s.endpoint, langue: P.lang } }); S.abonne = true; D.reglages(); toast(t('saved')); }),
  notifoff: proteger(async () => { await (await lireNotifs())?.unsubscribe(); await api('notifications', { methode: 'DELETE' }); S.abonne = false; D.reglages(); }), testnotif: proteger(async () => { const r = await api('notifications/essai', { corps: {} }); if (!r.ok) throw r; }),
  logout: proteger(async () => { await api('deconnexion', { corps: {} }); await oublier(); }),
};
/** Photo de ticket choisie : lecture par notre serveur, puis vérification à l'écran. */
export async function ticketChoisi(f) {
  D.attente('reading', 'ticketTip');
  try { const r = await api('ticket', { corps: await reduire(f, 2400, .85) }), nom = r.magasin.toLowerCase(), m = nom && miens().find(x => x.n.toLowerCase().includes(nom)), j = r.jour && r.jour <= auj() ? r.jour : auj(); let [d] = Object.entries(E().hist).filter(([, h]) => Math.abs(ecart(h.d, j)) <= 1 && (!nom || h.s.toLowerCase().includes(nom))); if (!$('dlg').open) return; const fait = rangees(), h = fait && (fait.hist.find(k => !nom || E().hist[k].s.toLowerCase().includes(nom)) || (!m && fait.hist[0])); if (h) d = [h, E().hist[h]]; else if (fait?.hist.length) d = null; saisir({ ...r, ranges: fait && (h || !fait.hist.length) ? fait.ids : null, jour: j, mag: m?.id || '', deja: d ? { id: d[0], v: d[1].v } : null }); D.ticket(); }
  catch (e) { fermer(); toast(erreur(e)); }
}
export const photoRecette = proteger(async f => { memoRecette(); $('err').textContent = `${t('loading')}…`; const { img } = await api('photos', { corps: await reduire(f, 1000) }); S.img = img; S.cr = null; D.nouvelle(); });
export const nouvelIngredient = i => { memoRecette(); S.ligne = i; S.rows[i][0] = 'oignon'; D.ingredient(); };
