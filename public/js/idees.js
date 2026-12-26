/** Recettes écrites par ChatGPT : on demande, on attend, on relit, on enregistre. Rien n'entre dans nos recettes sans relecture. */
import { A, memoRecette, proteger, redessiner } from './actions.js';
import { F, noms } from './ecrans.js';
import { D, S, USAGE, blocPhotos, saisir } from './fenetres.js';
import { N, P, api, auj, maison, synchro } from './noyau.js';
import { $, ERRZ, bouton, erreur, esc, fenetre, gn, ic, mal, nm, t, toast } from './outils.js';
import { convives, etiquette } from './verdicts.js';

/* La demande en cours et la dernière réponse survivent à la fermeture de la fenêtre. ctx = repas à remplir une fois la recette enregistrée. */
let travail = null, derniere = null;
const jour = () => S.ctx?.slice(0, 10) || auj(), attendre = ms => new Promise(r => setTimeout(r, ms));

Object.assign(D, {
  ia() {
    if (!N.ia?.branche) return fenetre(t('iaTitle'), `<p class="hint">${t(N.ia?.etat === 'debranche' ? 'iaLost' : 'iaOff')}</p>`);
    if (travail) return fenetre(t('iaTitle'), `<div class="attente" role="status">${ic('sparkle')}<p>${t('iaWait')}</p><span class="barre"></span></div>`);
    fenetre(t('iaTitle'), `<label class="fld">${t('iaWish')}<textarea id="fia" rows="3" maxlength="300" placeholder="${t('iaEx')}">${esc(S.souhait || '')}</textarea></label><p class="hint">${t('iaFor')} ${noms(convives(jour()))}</p>${ERRZ}
    <div class="btns">${bouton('iademander', t('iaWrite'), { i: 'sparkle', v: 'recette' })}${bouton('iademander', t('iaThree'), { i: 'magic-wand', v: 'idees', alt: 1 })}</div><p class="hint">${t('iaThreeNote')}</p><p class="hint">${t('iaOn')} ${esc(N.E.gens[N.ia.compte]?.n || '?')}. ${t('iaLeft')} : ${N.ia.reste}</p>${USAGE()}`);
    if (S.erreur) { mal(S.erreur); S.erreur = ''; }
  },
  propositions() {
    fenetre(t('iaResult'), `${derniere.L.map((r, i) => `<button class="pick ia" data-a="proposer" data-v="${i}"><span>${esc(r.n)}<small>${r.t} ${t('min')}, ${r.i.slice(0, 5).map(x => esc(gn(x[0]))).join(', ')}</small>${etiquette(r, derniere.ctx?.slice(0, 10))}</span>${ic('plus')}</button>`).join('')}<p class="hint">${t('iaCheck')}</p><div class="btns">${bouton('iaautre', t('iaAgain'), { alt: 1 })}</div>`);
  },
});
/** Va chercher la réponse. Une coupure de réseau (téléphone verrouillé) ne fait que retarder : la recette attend sur le serveur. */
async function suivre(id, ctx) {
  let r, rates = 0;
  do { await attendre(2500); try { r = await api(`ia?id=${id}`); rates = 0; } catch (e) { r = e.statut || ++rates > 60 ? { etat: 'echec', erreur: e.code } : { etat: 'encours' }; } } while (r.etat === 'encours');
  const devant = $('dlg').open && !!$('din').querySelector('.attente .ph-sparkle'); travail = null; if (r.reste !== undefined) N.ia = { ...N.ia, reste: r.reste };
  if (r.etat === 'fini') { derniere = { L: r.L, ctx }; if (!devant) return toast(t('iaReady')); saisir({ ctx }); return D.propositions(); }
  synchro(); const m = erreur({ code: r.erreur }); if (!devant) return toast(m); S.erreur = m; D.ia();
}
const chercherPhotos = proteger(async () => {
  const q = S.photo || $('fn')?.value.trim() || S.n; if (!q) return; const ici = S.jeton = {}; S.photos = 0; $('phx').innerHTML = blocPhotos(); let L = [];
  try { L = await api(`photos-libres?q=${encodeURIComponent(q)}`); } finally { if (S.jeton === ici) { S.photos = L; if ($('phx')) $('phx').innerHTML = blocPhotos(); } }
});
Object.assign(A, {
  /** Depuis la semaine, une recherche ou le choix d'un repas : ce qui était tapé devient la demande. */
  ia() {
    const souhait = ($('fr1')?.value || (P.tab === 'week' ? F.q : '') || '').trim(), ctx = $('dlg').open ? S.ctx : undefined;
    if (derniere && !souhait && !travail) { derniere.ctx = ctx; saisir({ ctx }); return D.propositions(); } saisir({ ctx, souhait }); D.ia();
  },
  iaautre() { const { ctx } = S; derniere = null; saisir({ ctx }); D.ia(); },
  iademander: proteger(async mode => {
    const texte = $('fia').value.trim(), { ctx } = S; if (mode === 'recette' && texte.length < 2) return mal(erreur({ code: 'ia_vide' })); S.souhait = texte;
    const r = await api('ia', { corps: { mode, texte, maison: maison(), gens: convives(jour()), langue: P.lang } }); travail = r.id; N.ia = { ...N.ia, reste: r.reste }; D.ia(); suivre(r.id, ctx);
  }),
  proposer(v) { const r = derniere.L[v]; saisir({ ctx: derniere.ctx, n: nm(r.n), s: r.s, t: r.t, p: r.p, h: r.h, img: null, x: r.x.length ? r.x : null, photo: r.photo, rows: r.i.map(x => [...x]) }); D.nouvelle(); chercherPhotos(); },
  photos: () => chercherPhotos(),
  photo(v) { const p = S.photos?.[v]; if (!p) return; memoRecette(); S.img = p.img; S.cr = p.cr; D.nouvelle(); },
  iadebrancher: proteger(async () => { const r = await api('ia', { methode: 'DELETE' }); N.ia = { ...N.ia, branche: false }; synchro(); $('dlg').close(); redessiner(true); toast(t(r.confirme ? 'iaCutOk' : 'iaCutHalf')); }),
});
