/** Démarrage : dessine l'écran courant, branche les gestes, installe le mode sans réseau. */
import { arreter } from './capteurs.js';
import { A, brancher, chargerMagasins, nouvelIngredient, photoRecette, programmerPrix, ticketChoisi } from './actions.js';
import { F, V, panier } from './ecrans.js';
import { D, S } from './fenetres.js';
import { entrer, connexion, porte } from './comptes.js';
import './convives.js';
import './foyers.js';
import './journal.js';
import './idees.js';
import './comparaison.js';
import './suggestions.js';
import './avec.js';
import './ajout.js';
import './reserves.js';
import './cuisine.js';
import './variantes.js';
import './planning.js';
import './suivi.js';
import './glisser.js';
import './balayer.js';
import './manquants.js';
import './courses.js';
import { listeProduits } from './produit.js';
import { rajeunir, N, P, api, auChangement, chezMoi, demarrer, maison } from './noyau.js';
import { $, G, LANGS, esc, eur, ic, plat, poserTailles, t, erreur, mal } from './outils.js';

const TABS = [['home', 'house', 'tHome', 'hHome'], ['week', 'fork-knife', 'tWeek', 'hWeek'], ['list', 'basket', 'tList', 'hList'], ['stock', 'jar', 'tStock', 'hStock'], ['stores', 'storefront', 'tStores', 'hStores']];
/** Résumé toujours visible au-dessus du menu : prévu, au panier, et la fin des courses dès qu'un article est coché. */
function sommes() {
  const p = panier(); if (!p.n) return '';
  return `<div class="somme"><span><small>${t('plannedTotal')}</small><b class="num">${p.prevu.m === p.n ? '?' : eur(p.prevu.v)}</b><small>${p.prevu.m ? `${p.prevu.m} ${t('missing')}` : ''}</small></span><span><small>${t('inBasketTotal')}</small><b class="num">${eur(p.pris.v)}</b><small>${p.pris.m ? `${p.pris.m} ${t('missing')}` : ''}</small></span>${p.nb ? `<button class="btn" data-a="done">${t('finish')}</button>` : ''}</div>`;
}
const resultats = () => P.tab === 'stores' ? V.resMag() : P.tab === 'stock' ? V.resReserves() : P.sub === 'week' ? V.resPlan() : V.resRec();
function dessiner(garde) {
  document.documentElement.lang = P.lang; if (!N.connecte) return $('lf') ? undefined : connexion();
  const m = $('main'), y = m.scrollTop, x = [...m.querySelectorAll('.hs,.chips')].map(e => e.scrollLeft), tab = TABS.find(a => a[0] === P.tab) || TABS[0], saisie = document.activeElement?.id === 'q' && garde; $('app').hidden = false; $('login').hidden = true;
  $('head').innerHTML = `<div class="bar"><button class="pill" data-a="maisons">${ic('map-pin', 1)}<span>${esc(N.E.maisons[maison()]?.n || t('homes'))}</span>${ic('caret-down')}</button><div class="lang">${LANGS.map(l => `<button data-a="lang" data-v="${l}" lang="${l}" aria-pressed="${l === P.lang}">${l.toUpperCase()}</button>`).join('')}<button data-a="settings" aria-label="${t('settings')}">${ic('gear')}</button></div></div>${N.enLigne ? '' : `<p class="off" role="status">${ic('cloud-slash')}${t('offline')}</p>`}${maison() !== chezMoi() ? `<p class="off">${ic('house')}<span>${t('otherHome')}</span><button class="link fin" data-a="ouvrir" data-v="">${t('comeBack')}</button></p>` : ''}<h1>${t(tab[3])}</h1>`;
  /* Pendant une saisie dans la recherche, seuls les résultats changent : le clavier du téléphone reste ouvert. */
  if (saisie && $('res')) $('res').innerHTML = resultats(); else { m.innerHTML = porte() + V[tab[0]](); poserTailles(m); m.scrollTop = garde ? y : 0; if (garde) m.querySelectorAll('.hs,.chips').forEach((e, i) => { e.scrollLeft = x[i] || 0; }); }
  $('nav').innerHTML = TABS.map(([k, i, l]) => `<button data-a="tab" data-v="${k}" ${k === tab[0] ? 'aria-current="page"' : ''}>${ic(i, k === tab[0])}<span>${t(l)}</span></button>`).join('');
  $('cta').innerHTML = tab[0] === 'list' ? sommes() : ''; F.vient = null; programmerPrix();
}
brancher(dessiner); auChangement(() => dessiner(true));
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a]?.(b.dataset.v); else if (e.target === $('dlg')) $('dlg').close(); });
document.addEventListener('submit', e => { e.preventDefault(); entrer(); });
$('dlg').addEventListener('close', arreter);
/* Image absente (photo effacée, version publique livrée sans photos) : un fond uni, pas une icône cassée. */
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.classList.add('absente'); }, true);
let attente;
document.addEventListener('input', e => {
  if (e.target.id === 'q') { F.q = e.target.value; F.nb = 30; $('res').innerHTML = resultats(); }
  if (e.target.id === 'fmq') { S.filtre = plat(e.target.value); $('prods').innerHTML = listeProduits(); }
  if (e.target.id === 'fr1' && S.liste) D.filtrer();
  if (e.target.id === 'fc') { clearTimeout(attente); const q = e.target.value.trim(); if (q.length > 1) attente = setTimeout(async () => { try { const L = await api(`lieux?q=${encodeURIComponent(q)}`); if ($('fc')?.value.trim() === q) { S.L = L; mal(''); D.lieux(L); } } catch (x) { if ($('err')) mal(erreur(x)); } }, 600); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'fmag') { $('magneuf').hidden = e.target.value !== '+'; if ($('fk') && e.target.value !== '+') A.acheterA(e.target.value); } if (e.target.id === 'fi' && $('neuf')) $('neuf').hidden = !!e.target.value;
  const { id, value, files } = e.target; if (id === 'ftk' && files[0]) ticketChoisi(files[0]); if (id === 'ff' && files[0]) photoRecette(files[0]); if (/^ri\d+$/.test(id) && value === '+') nouvelIngredient(+id.slice(2));
  if (id === 'fi' && G(value)) { if ($('fj')) $('fj').value = $('fg')?.checked ? G(value).gel || G(value).garde : G(value).garde; if ($('fq') && !$('fq').value) $('fq').value = G(value).paquet; } if (id === 'fg' && $('fi')) { const g = G($('fi').value); if (g) $('fj').value = e.target.checked ? g.gel || g.garde : g.garde; }
});
document.addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.id === 'fi2') A.searchideas(); if (e.target.id === 'envie') A.envie(); if (e.target.id === 'fe') A.ean(); });
/* Depuis une notification : ouvrir le bon onglet. */
const voulu = new URLSearchParams(location.search).get('o'); if (TABS.some(x => x[0] === voulu)) { P.tab = voulu; history.replaceState(null, '', '/'); }
dessiner(); demarrer(); if (P.tab === 'stores') chargerMagasins();
setInterval(rajeunir, 5e3);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/service-worker.js').catch(() => {});
