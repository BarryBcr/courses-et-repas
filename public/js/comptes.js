/** Entrer dans l'app (premier compte, prénom et mot de passe, ou lien d'invitation) et gérer son accès. */
import { A, proteger } from './actions.js';
import { D, saisir } from './fenetres.js';
import { N, api } from './noyau.js';
import { $, ERRZ, bouton, champ, choix, dt, erreur, esc, fenetre, t, toast } from './outils.js';

/* Le jeton est après le # : le navigateur ne l'envoie jamais au serveur ni dans un journal. On l'efface de l'adresse aussitôt lu. */
let jeton = new URLSearchParams(location.hash.slice(1)).get('i'), mode; if (jeton) history.replaceState(null, '', '/');
const mdp = (l, id, neuf) => `<label class="fld">${l}<input id="${id}" type="password" autocomplete="${neuf ? 'new' : 'current'}-password" autocapitalize="none" spellcheck="false" maxlength="200" required></label>`;
function formulaire(corps, note, err = '') { $('login').innerHTML = `<form id="lf"><img src="/icones/icone.svg" width="72" height="72" alt=""><h1>${t('appName')}</h1><p>${note}</p>${corps}<p class="err" id="lerr" role="alert">${esc(err)}</p><button class="btn">${t(mode === 'connexion' ? 'enter' : 'createAcc')}</button></form>`; }
const prenom = (v = '') => `<label class="fld">${t('firstName')}<input id="ln" autocomplete="username" maxlength="30" value="${esc(v)}" ${v ? 'readonly' : ''} required></label>`;
export async function connexion() {
  $('app').hidden = true; $('login').hidden = false; let err = ''; mode = 'connexion'; formulaire(prenom() + mdp(t('password'), 'lp'), t('loginAsk'));
  try {
    if (jeton) { const { nom } = await api('invitation', { corps: { jeton } }); mode = 'rejoindre'; return formulaire(prenom(nom) + mdp(t('newPassword'), 'lp', 1), t('inviteAsk')); }
  } catch (e) { err = erreur(e); jeton = null; }
  try { if ((await api('acces')).premier) { mode = 'premier'; return formulaire(`<label class="fld">${t('code')}<input id="lc" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="64" required></label>${prenom()}${mdp(t('newPassword'), 'lp', 1)}`, t('codeAsk'), err); } } catch { /* sans réseau, le formulaire habituel reste affiché */ }
  if (err) $('lerr').textContent = err;
}
export async function entrer() {
  $('lerr').textContent = ''; const m = $('lp').value, nom = $('ln').value;
  try { await (mode === 'rejoindre' ? api('rejoindre', { corps: { jeton, mdp: m } }) : api('connexion', { corps: mode === 'premier' ? { code: $('lc').value, nom, mdp: m } : { nom, mdp: m } })); location.reload(); } catch (e) { $('lerr').textContent = erreur(e); }
}

Object.assign(D, {
  comptes(c) {
    const L = Object.entries(N.E.gens).filter(([g, x]) => x.m || c.comptes.includes(g));
    fenetre(t('access'), `<section><h2>${t('people')}</h2>${L.map(([g, x]) => `<div class="line"><span><b>${esc(x.n)}</b><br><small>${t(c.attente.includes(g) ? 'waiting' : c.comptes.includes(g) ? 'hasAccount' : 'noAccount')}</small></span>${g === N.moi ? '' : `<button class="link" data-a="lienpour" data-v="${esc(g)}">${t(c.comptes.includes(g) || c.attente.includes(g) ? 'newLink' : 'giveAccess')}</button>`}</div>`).join('')}<div class="btns">${bouton('nouvelacces', t('giveAccess'), { i: 'plus', alt: 1 })}</div></section>
    <section><h2>${t('myDevices')}</h2>${c.appareils.map(a => `<div class="line"><span><b>${esc(a.nom === '?' ? t('myDevices') : a.nom)}</b><br><small>${a.ici ? t('thisOne') : `${t('lastSeen')} ${dt(new Date(a.vu).toISOString().slice(0, 10), { day: 'numeric', month: 'long' })}`}</small></span>${a.ici ? '' : `<button class="link" data-a="fermerappareil" data-v="${a.id}">${t('signOff')}</button>`}</div>`).join('')}</section>${ERRZ}<div class="btns">${bouton('mdp', t('changePwd'), { alt: 1 })}</div>`);
  },
  acces() { saisir({}); fenetre(t('giveAccess'), `${champ(t('firstName'), 'fn', '', 'maxlength="30" autocomplete="off"')}${choix(t('usualHome'), 'fm', Object.entries(N.E.maisons).map(([m, x]) => [m, x.n]), '')}${ERRZ}<div class="btns">${bouton('creeracces', t('giveAccess'))}</div>`); },
  lien(nom, url, refait) { saisir({ url }); fenetre(esc(nom), `<p class="hint">${t('linkNote')}${refait ? ` ${t('resetNote')}` : ''}</p><p class="txt lien">${esc(url)}</p>${ERRZ}<div class="btns">${navigator.share ? bouton('partager', t('shareLink'), { i: 'share-network' }) : ''}${bouton('copier', t('copyLink'), { i: 'copy', alt: navigator.share ? 1 : 0 })}</div>`); S.url = url; },
  mdp() { fenetre(t('changePwd'), `${mdp(t('oldPwd'), 'm1')}${mdp(t('newPassword'), 'm2', 1)}${ERRZ}<div class="btns">${bouton('changermdp', t('save'))}</div>`); },
});
const S = {}, montrer = async corps => { const c = await api('comptes'), r = await api('invitations', { corps }), nom = N.E.gens[r.gens]?.n || corps.nom; D.lien(nom, `${location.origin}/#i=${r.jeton}`, c.comptes.includes(r.gens)); };
Object.assign(A, {
  comptes: proteger(async () => D.comptes(await api('comptes'))), nouvelacces: () => D.acces(), lienpour: proteger(g => montrer({ gens: g })), creeracces: proteger(() => montrer({ nom: $('fn').value.trim(), maison: $('fm').value })),
  copier: proteger(async () => { await navigator.clipboard.writeText(S.url); toast(t('copied')); $('err').textContent = t('copied'); }), partager: () => navigator.share({ url: S.url }).catch(() => {}),
  fermerappareil: proteger(async id => { await api(`appareils?id=${id}`, { methode: 'DELETE' }); D.comptes(await api('comptes')); }),
  mdp: () => D.mdp(), changermdp: proteger(async () => { await api('motdepasse', { corps: { ancien: $('m1').value, nouveau: $('m2').value } }); $('dlg').close(); toast(t('saved')); }),
});
