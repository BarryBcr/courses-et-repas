/** Discuter cuisine avec ChatGPT : on dit une envie, il propose, on ajuste, on garde. Il peut aussi remplir la semaine. Rien n'entre chez nous sans un appui. */
import * as C from '/partage/calcul.js';
import { lundi } from '/partage/dates.js';
import { A, ajouterSemaine, memoRecette, proteger, redessiner } from './actions.js';
import { F, noms } from './ecrans.js';
import { D, S, USAGE, blocPhotos, saisir } from './fenetres.js';
import { E, N, P, api, auj, faire, maison, nouvelId, sem, synchro } from './noyau.js';
import { $, ERRZ, bouton, cap, dt, erreur, esc, fenetre, gn, ic, mal, nm, photo, t, toast, dp, tempsDit } from './outils.js';
import { convives, etiquette } from './verdicts.js';

/* La conversation vit sur le serveur ; ici, sa dernière copie. ctx = repas à remplir une fois la recette enregistrée. */
let fil = [], encours = false, ctx, lu = false;
const jour = () => ctx?.slice(0, 10) || auj(), attendre = ms => new Promise(r => setTimeout(r, ms)), ouverte = () => $('dlg').open && !!$('conv');
const prendre = r => { fil = r.fil; encours = r.encours; N.ia = { ...N.ia, reste: r.reste }; };
const R = id => C.recette(N.E, id), HEURES = { m: 'm', l: 'l', d: 'd' };

const carte = (r, v) => `<button class="pick ia" data-a="proposer" data-v="${v}"><span>${esc(r.n)}<small>${tempsDit(r.t)}, ${r.i.slice(0, 5).map(x => esc(gn(x[0]))).join(', ')}</small>${etiquette(r, jour())}</span>${ic('plus')}</button>`;
function semaine(x, i) {
  const L = x.semaine.map(y => ({ ...y, rec: y.r ? R(y.r) : x.L[y.k] })).filter(y => y.rec); if (!L.length) return ''; let j = '';
  return `<div class="bloc sem">${L.map(y => { const [d, s] = y.v.split('|'), la = E().plan[y.v] && R(E().plan[y.v].r), tete = d === j ? '' : `<h3>${cap(dt(d, { weekday: 'long', day: 'numeric' }))}</h3>`; j = d; return `${tete}<p><small>${t(HEURES[s])}</small><span>${esc(nm(y.rec.n))}${y.r ? '' : ` <em>${t('newOne')}</em>`}${la && la.id !== y.r ? `<small>${t('replaces')} ${esc(nm(la.n))}</small>` : ''}</span></p>`; }).join('')}
  <div class="btns">${x.pose ? `<p class="best">${ic('check')} ${t('inWeek')}</p>` : bouton('iasemaine', `${t('putInWeek')} (${L.length})`, { i: 'calendar-check', v: i })}</div></div>`;
}
const bulle = (x, i) => x.de === 'moi' ? `<p class="bulle moi">${esc(x.texte)}</p>` : x.erreur ? `<p class="bulle"><span class="w">${esc(erreur({ code: x.erreur }))}</span></p>`
  : `${x.texte ? `<p class="bulle">${esc(x.texte)}</p>` : ''}${x.semaine?.length ? '' : x.L.map((r, k) => carte(r, `${i}.${k}`)).join('')}${x.semaine?.length ? semaine(x, i) + (x.L.length ? `<h3>${t('newOnes')}</h3>${x.L.map((r, k) => carte(r, `${i}.${k}`)).join('')}` : '') : ''}`;

Object.assign(D, {
  ia() {
    if (!N.ia?.branche) return fenetre(t('iaTitle'), `<p class="hint">${t(N.ia?.etat === 'debranche' ? 'iaLost' : 'iaOff')}</p>`);
    const garde = $('fia')?.value ?? S.souhait ?? '', idees = fil.length ? ['sgOther', 'sgLighter', 'sgFaster', 'sgWeek'] : ['sgAsia', 'sgSurprise', 'sgFridge', 'sgWeek', 'sgFast'];
    fenetre(t('iaTitle'), `<div id="conv">${fil.length ? fil.map(bulle).join('') : `<p class="bulle">${t('iaHello')}</p><p class="hint">${t('iaFor')} ${noms(convives(jour()))}${ctx ? `, ${dt(ctx.slice(0, 10), { weekday: 'long' })} ${t(HEURES[ctx.slice(11)]).toLowerCase()}` : ''}. ${t('iaThreeNote')}</p>`}${encours ? `<div class="attente petite" role="status">${ic('sparkle')}<p>${t('iaWait')}</p><span class="barre"></span></div>` : ''}</div>
    <div class="dire">${encours ? '' : `<div class="chips">${idees.map(k => `<button data-a="iadire" data-v="${k}">${t(k)}</button>`).join('')}</div>`}<div class="envoi"><textarea id="fia" rows="1" maxlength="500" placeholder="${t('iaEx')}" aria-label="${t('iaWish')}">${esc(garde)}</textarea><button class="rond" data-a="iaenvoyer" aria-label="${t('send')}" ${encours ? 'disabled' : ''}>${ic('paper-plane-right', 1)}</button></div>${ERRZ}</div>
    <p class="hint">${t('iaCheck')} ${t('iaLeft')}${dp()}${N.ia.reste}.${fil.length ? ` <button class="link" data-a="ianeuf">${t('iaNew')}</button>` : ''}</p>${USAGE()}`, 1);
    const L = $('conv').querySelectorAll('.bulle.moi'); if (L.length) L[L.length - 1].scrollIntoView({ block: 'start' });
  },
});
/** Attend la réponse. Une coupure de réseau (téléphone verrouillé) ne fait que retarder : la conversation attend sur le serveur. */
let garde = null;
function suivre() {
  return garde ??= (async () => {
    let rates = 0; while (encours) { await attendre(2500); try { prendre(await api('ia')); rates = 0; } catch (e) { if (e.statut || ++rates > 60) { encours = false; if (!ouverte()) toast(erreur(e)); } } }
    synchro(); if (ouverte()) D.ia(); else if (fil.at(-1)?.de === 'ia') toast(t('iaReady'));
  })().finally(() => { garde = null; });
}
async function dire(texte) {
  if (encours) return; if (texte.length < 2) return mal(erreur({ code: 'ia_vide' })); mal('');
  prendre(await api('ia', { corps: { texte, maison: maison(), gens: convives(jour()), langue: P.lang, semaine: ctx ? lundi(ctx.slice(0, 10)) : sem(), ctx } })); $('fia').value = ''; S.souhait = ''; D.ia(); suivre();
}
const chercherPhotos = proteger(async () => {
  const q = S.photo || $('fn')?.value.trim() || S.n || nm(R(S.r)?.n); if (!q || !$('phx')) return; const ici = S.jeton = {}; S.photos = 0; $('phx').innerHTML = blocPhotos(); let L = [];
  try { L = await api(`photos-libres?q=${encodeURIComponent(q)}`); } catch { /* sources en panne ou au repos : on passe à l'image créée */ } finally { if (S.jeton === ici) { S.photos = L; /* La première est prise d'office : une recette sans image est la moins bonne issue. */ if (S.rows && !S.img && L[0]) { S.img = L[0].img; S.cr = L[0].cr; } if ($('phx')) $('phx').innerHTML = blocPhotos(); } }
  if (S.jeton === ici && !L.length) return A.creerimage(); /* aucune photo libre : on en crée une */
});
/** Photo d'une recette déjà enregistrée. Si elle vient de changer ailleurs, on ne touche qu'à l'image. */
const poserPhoto = (id, p) => { const r = N.E.recs[id]; if (r) faire([['recs', id, { ...r, img: p.img, cr: p.cr }]]); };
/** En arrière-plan, pour les recettes ajoutées d'un coup avec la semaine. */
async function photosAuto(L) { for (const [id, q] of L) try { const [trouvee] = await api(`photos-libres?q=${encodeURIComponent(q)}`), p = trouvee || await api('image', { corps: { q } }); if (p && N.E.recs[id] && !N.E.recs[id].img) { poserPhoto(id, p); if (!$('dlg').open) redessiner(true); } } catch { /* la fiche de la recette proposera d'en chercher une */ } }
export const depuisIA = (r, plus = {}) => ({ n: nm(r.n), s: r.s, t: r.t, p: r.p, h: r.h, i: r.i, ...(r.x?.length ? { x: r.x } : {}), ...plus });

Object.assign(A, {
  /** Depuis la semaine, une recherche ou le choix d'un repas : ce qui était tapé devient la demande. `demande` = question déjà écrite, posée depuis une étape de cuisine. */
  async ia(_, demande) {
    const souhait = demande || ($('fr1')?.value || (P.tab === 'week' ? F.q : '') || '').trim(); ctx = $('dlg').open ? S.ctx : undefined; saisir({ souhait }); D.ia();
    if (!lu && N.ia?.branche) try { prendre(await api('ia')); lu = true; if (ouverte()) D.ia(); if (encours) suivre(); } catch { /* sans réseau, la conversation commence vide */ }
  },
  iaenvoyer: proteger(() => dire($('fia').value.trim())),
  iadire: proteger(k => dire(t(k))),
  ianeuf: proteger(async () => { prendre(await api('ia/neuf', { corps: {} })); D.ia(); }),
  proposer(v) { const [i, k] = v.split('.'), r = fil[i].L[k]; saisir({ ctx, n: nm(r.n), s: r.s, t: r.t, p: r.p, h: r.h, img: null, x: r.x.length ? r.x : null, photo: r.photo, rows: r.i.map(x => [...x]) }); D.nouvelle(); chercherPhotos(); },
  /** Pose les repas proposés, en créant les recettes nouvelles qui y servent. */
  iasemaine(i) {
    const x = fil[i], ids = {}, ops = [], photos = []; for (const y of x.semaine) if (y.k !== undefined && !ids[y.k]) { const r = x.L[y.k], id = ids[y.k] = `r${nouvelId()}`; ops.push(['recs', id, depuisIA(r)]); photos.push([id, r.photo || r.n]); }
    x.pose = 1; ajouterSemaine(ops, x.semaine.map(y => [y.v, { r: y.r || ids[y.k] }])); photosAuto(photos);
  },
  photos: () => chercherPhotos(),
  photo(v) { const p = S.photos?.[v]; if (!p) return; if (S.rows) { memoRecette(); S.img = p.img; S.cr = p.cr; $('phx').innerHTML = blocPhotos(); } else { poserPhoto(S.r, p); redessiner(true); D.recette(1); toast(t('saved')); } },
  /** Aucune photo ne va : une image créée, une minute au plus. */
  creerimage: proteger(async () => {
    const q = S.photo || $('fn')?.value.trim() || S.n || nm(R(S.r)?.n), avant = Array.isArray(S.photos) ? S.photos : [], ici = S.jeton = {}; S.photos = 'cree'; $('phx').innerHTML = blocPhotos(); let p, rate; try { p = await api('image', { corps: { q } }); } catch (e) { rate = e; }
    if (S.jeton !== ici || !$('phx')) return; S.photos = p ? [p, ...avant].slice(0, 3) : avant; if (p && S.rows) { S.img = p.img; S.cr = p.cr; } $('phx').innerHTML = blocPhotos(rate ? erreur(rate) : ''); if (p && !S.rows) A.photo(0);
  }),
  iadebrancher: proteger(async () => { const r = await api('ia', { methode: 'DELETE' }); N.ia = { ...N.ia, branche: false }; synchro(); $('dlg').close(); redessiner(true); toast(t(r.confirme ? 'iaCutOk' : 'iaCutHalf')); }),
});
/** Fiche d'une de nos recettes sans photo : on en cherche tout de suite, il n'y a plus qu'à toucher la bonne. */
const fiche = D.recette; D.recette = garde => { fiche(garde); const r = R(S.r); if (!garde && r.own && !r.img && S.photos === undefined) chercherPhotos(); };
