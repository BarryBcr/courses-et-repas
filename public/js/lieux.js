/** Filtre par région puis par pays, avec le nombre de recettes : le même au-dessus de nos recettes, de celles du monde et du choix d'un repas. */
import { REGIONS, paysUtiles, regionsUtiles } from '/partage/pays.js';
import { P } from './noyau.js';
import { esc, t } from './outils.js';

/** Nom du pays dans la langue de l'écran, donné par le téléphone : aucune liste à traduire. */
export const nomPays = code => new Intl.DisplayNames(P.lang, { type: 'region' }).of(code);
const rangee = (a, titre, L, v) => `<div class="chips${a === 'pays' ? ' lieux' : ''}" role="group" aria-label="${t(titre)}">${L.map(([k, l, n]) => `<button data-a="${a}" data-v="${k}" aria-pressed="${k === v}">${esc(l)}${n === undefined ? '' : ` <span class="num">${n}</span>`}</button>`).join('')}</div>`;
/** comptes = compterLieux(…), ou null tant que le serveur n'a pas répondu : les régions s'affichent alors sans nombre. `desserts` : seule la bibliothèque du monde les range à part. */
export function rangeeLieux(comptes, { region = '', pays = '' }, desserts) {
  const c = comptes, L = [['', t('rg_tout'), c?.n], ...(c ? regionsUtiles(c, region) : Object.keys(REGIONS)).map(k => [k, t(`rg_${k}`), c?.regions[k]]), ...(desserts && (!c || c.desserts || region === 'desserts') ? [['desserts', t('rg_desserts'), c?.desserts]] : [])];
  /* Rien à trier (aucun plat situé) : une rangée d'un seul bouton n'aiderait personne. Un seul pays (la France) : pas de deuxième rangée. */
  if (L.length < 2) return ''; const Y = c ? paysUtiles(c, region, pays) : [];
  return rangee('region', 'byRegion', L, region) + (c && (Y.length > 1 || pays) ? rangee('pays', 'byCountry', [['', t('allCountries'), c.regions[region]], ...Y.map(p => [p, nomPays(p), c.pays[p] || 0])], pays) : '');
}
