/**
 * Prix automatiques par ReefAPI (payant à l'usage). Rien ne part sans une demande de l'utilisateur.
 * Pas de limite à nous : les crédits offerts s'utilisent jusqu'au dernier. Ils sont prépayés, donc l'API ne peut rien facturer de plus.
 * Garde-fous : 1 appel à la fois, prix récents non redemandés, arrêt quand le solde est vide ou si l'API refuse.
 */
import { enseigne } from '../partage/enseignes.js';
import { ecart } from '../partage/dates.js';
import { ING, ingredient } from '../partage/ingredients.js';
import { cache, interne, sql } from './base.js';
import { aujourdhui, complet, ecrire } from './etat.js';
import { Erreur, file, sortir } from './http.js';
import { km, nommer } from './lieux.js';
import { classer } from './produits.js';
import { R, agent } from './reglages.js';

const un = file(1000, 60), COUT_MAX = 3, FRAIS = 7, FRAIS_AUTO = 30, FRAIS_MAIN = 60, ASSEZ = 6;
const mois = () => aujourdhui().slice(0, 7);
const depense = () => sql('SELECT n FROM credits WHERE mois=?').get(mois())?.n || 0;
const compter = n => sql('INSERT INTO credits VALUES(?,?) ON CONFLICT(mois) DO UPDATE SET n=n+excluded.n').run(mois(), n);
const BAS = 50, solde = () => JSON.parse(interne.lire('prix_solde') || 'null');
/** Où en sont les crédits. `reste` = solde réel chez ReefAPI (les crédits n'y expirent pas), `utilises` = dépensés ce mois-ci.
 * etat : ok, bas (moins de 50), vide (à racheter), refus (clé ou accès refusé), panne (3 échecs de suite), coupe (pas de clé). */
export function credits() {
  const utilises = depense(), s = solde(), reste = s?.reste ?? null, refus = String(interne.lire('prix_etat') || '').startsWith('refus');
  const etat = !R.cleReef ? 'coupe' : reste !== null && reste < COUT_MAX ? 'vide' : refus ? 'refus' : +(interne.lire('prix_echecs') || 0) >= 3 ? 'panne' : (reste ?? Infinity) < BAS ? 'bas' : 'ok';
  return { utilises, reste, quand: s?.quand ?? null, actif: !!R.cleReef, etat };
}
const noterSolde = reste => { if (Number.isFinite(reste)) interne.ecrire('prix_solde', JSON.stringify({ reste, quand: Date.now() })); };
let dernierEssai = 0;
/** Lit le solde chez ReefAPI : appel gratuit, prévu pour quelques lectures par heure. Toutes les 6 heures, ou toutes les heures si quelque chose ne va pas.
 * C'est aussi ce qui lève un refus : une fois les crédits rachetés, les prix repartent sans intervention. */
export async function verifierSolde() {
  const delai = ['refus', 'vide'].includes(credits().etat) ? 36e5 : 6 * 36e5; if (!R.cleReef || Date.now() - Math.max(dernierEssai, solde()?.quand || 0) < delai) return; dernierEssai = Date.now();
  const r = await sortir('https://api.reefapi.com/account/v1/credits', { headers: { 'x-api-key': R.cleReef, 'user-agent': agent } });
  if ([401, 403].includes(r.statut)) return interne.ecrire('prix_etat', `refus ${r.statut}`); if (r.statut !== 200) return console.warn(JSON.stringify({ evt: 'solde_illisible', statut: r.statut }));
  const j = r.json(), reste = +(j.remaining ?? j.data?.remaining); noterSolde(reste); if (reste >= COUT_MAX) { interne.ecrire('prix_etat', 'ok'); pauseJusqua = 0; }
}
let pauseJusqua = 0;

async function appel(e, action, params) {
  if (!R.cleReef) throw new Erreur(503, 'prix_coupes');
  return un(async () => {
    if (credits().etat === 'vide') throw new Erreur(402, 'credits_finis');
    if (Date.now() < pauseJusqua) throw new Erreur(503, 'prix_pause');
    compter(COUT_MAX); let paye = COUT_MAX;
    try {
      const r = await sortir(`https://api.reefapi.com/${e}/v1/${action}`, { method: 'POST', headers: { 'x-api-key': R.cleReef, 'content-type': 'application/json', 'user-agent': agent }, body: JSON.stringify(params) }, { delai: 60e3 });
      const reste = r.entetes.get('x-credits-remaining'); if (reste !== null) noterSolde(+reste); if (r.statut === 402) noterSolde(0);
      if ([401, 402, 403, 429].includes(r.statut)) {
        paye = 0; pauseJusqua = Date.now() + Math.min(36e5, Math.max(6e4, (+r.entetes.get('retry-after') || 600) * 1000));
        /* 429 = trop vite, pas un refus : la pause suffit. */
        if (r.statut !== 429) interne.ecrire('prix_etat', `refus ${r.statut}`); throw new Erreur(503, 'prix_pause');
      }
      const j = r.json(); paye = Number.isFinite(j.meta?.charged_credits) ? j.meta.charged_credits : j.ok ? COUT_MAX : 0;
      if (!j.ok) { interne.ecrire('prix_echecs', +(interne.lire('prix_echecs') || 0) + 1); throw new Erreur(502, 'prix_indisponible'); }
      interne.ecrire('prix_echecs', 0); interne.ecrire('prix_etat', 'ok'); return j.data;
    } finally { compter(paye - COUT_MAX); }
  });
}

/** Magasin de la carte → identifiant chez l'enseigne : le point de vente le plus proche, à moins de 6 km. Trouvé une fois, gardé un an. */
async function relier(id, m, e) {
  if (['monoprix', 'aldi-de'].includes(e)) return {};
  const cle = `lien:${id}:${m.lat.toFixed(3)},${m.lon.toFixed(3)}`, vu = cache.lire(cle, 365); if (vu && !vu.absent) return vu; if (cache.lire(cle, 30)) throw new Erreur(404, 'magasin_non_relie');
  const l = await nommer(m.lat, m.lon);
  const proche = L => L.map(s => ({ s, d: km(m.lat, m.lon, +(s.latitude ?? s.lat), +(s.longitude ?? s.lon)) })).filter(x => Number.isFinite(x.d)).sort((a, b) => a.d - b.d)[0];
  let r, lien;
  if (e === 'rewe') { r = proche((await appel(e, 'markets', { zip_code: l.cp })).pickup || []); lien = r && { market_id: r.s.market_id }; }
  else {
    const params = e === 'intermarche' ? { city: l.n } : e === 'auchan' ? { latitude: m.lat, longitude: m.lon } : { postal_code: l.cp };
    r = proche(((await appel(e, 'stores', params)).stores || []).filter(s => s.closed !== true && s.selectable !== false && s.type !== 'LOCKERS')); lien = r && { store_id: r.s.store_id };
  }
  /* L'absence se retient aussi : sans cela chaque article relancerait la même recherche payante. */
  if (!r || r.d > 6) { cache.ecrire(cle, { absent: 1 }); throw new Erreur(404, 'magasin_non_relie'); }
  cache.ecrire(cle, lien); return lien;
}

const PAYS = { rewe: 'DE', 'aldi-de': 'DE' };
const contexte = (magasin, ing) => {
  const E = complet(), m = Object.entries(E.mag).find(([k]) => k.slice(k.indexOf('~') + 1) === magasin)?.[1], g = ingredient(E, ing); if (!m || !g) throw new Erreur(404, 'inconnu');
  const e = enseigne(m).auto; if (!e) throw new Erreur(400, 'magasin_manuel'); return { E, m, g, e, pays: PAYS[e] || 'FR' };
};
/** Requête : précise (« oeufs plein air ») pour trouver LE prix, ou large (« Oeufs ») pour voir toutes les marques et tous les formats. */
function requete(g, pays, large) {
  const nom = Array.isArray(g.n) ? g.n[pays === 'DE' ? 2 : 0] : g.n; if (!large) return g[pays]?.q || nom;
  return nom.replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').replace(/\(.*\)/, '').split(/ et | und /)[0].trim();
}
/** Produits d'un magasin pour un article, gardés 30 jours. C'est le seul endroit qui paie une recherche. */
async function lister(magasin, ing, { m, g, e, pays }, { large, auto, jours = FRAIS_AUTO }) {
  const cle = `${large ? 'rayon' : 'offres'}:${magasin}|${ing}`, vu = cache.lire(cle, jours); if (vu) return vu;
  if (auto && cache.lire(`echec:${magasin}|${ing}`, 1)) return { choix: null, offres: [], panne: 1 };
  let brut; try { brut = await appel(e, 'search', { query: requete(g, pays, large), ...await relier(magasin, m, e) }); } catch (x) { if (x.code === 'prix_indisponible') cache.ecrire(`echec:${magasin}|${ing}`, 1); throw x; }
  const d = { ...classer(brut, g, pays, large ? 40 : 12), j: aujourdhui() }; cache.ecrire(cle, d); return d;
}
/** Marques et formats au choix. Ce qui est déjà connu est rendu sans rien payer s'il y a assez de choix ; `large` demande tout le rayon. */
export async function produits({ magasin, ing, large }) {
  const c = contexte(magasin, ing), etroit = cache.lire(`offres:${magasin}|${ing}`, FRAIS_AUTO), connus = etroit?.offres || [];
  if (!large && !cache.lire(`rayon:${magasin}|${ing}`, FRAIS_AUTO) && connus.filter(o => !o.x).length >= ASSEZ) return { offres: connus, large: false };
  const { offres } = await lister(magasin, ing, c, { large: true }), vus = new Set(offres.map(o => o.id));
  return { offres: [...offres, ...connus.filter(o => !vus.has(o.id))].sort((a, b) => (a.x || 0) - (b.x || 0)), large: true };
}
/** Cherche un prix. Sans `offre`, garde le produit déjà choisi par la maison, sinon le moins cher conforme. Avec `offre`, retient ce choix, sans nouvel appel.
 * `auto` = recherche lancée par l'app elle-même : prix gardés 30 jours, échecs non retentés avant un jour.
 * Un prix saisi à la main ou lu sur un ticket n'est remplacé que sur demande précise, ou après 60 jours. */
export async function chercher({ magasin, ing, offre, force, auto }) {
  const c = contexte(magasin, ing), { E, e } = c, cle = `${magasin}|${ing}`, connu = E.prix[cle], jour = aujourdhui(), pref = E.choix[`${e}|${ing}`];
  if (offre) {
    const L = ['offres', 'rayon'].map(x => [x, cache.lire(`${x}:${cle}`, FRAIS_AUTO + 1)]), [ou, d] = L.find(([, d]) => d?.offres.some(o => o.id === offre)) || []; if (!d) throw new Erreur(404, 'inconnu');
    const o = d.offres.find(x => x.id === offre), prix = { p: o.p, k: o.k, d: d.j || jour, w: 'auto', n: o.n };
    ecrire([['prix', cle, prix], ['choix', `${e}|${ing}`, { id: o.id, n: o.n, ...(ou === 'rayon' ? { l: 1 } : {}) }], ['manque', cle, null]]); return { prix, offres: [] };
  }
  if (!force && connu && ecart(connu.d, jour) < (connu.w !== 'auto' ? FRAIS_MAIN : auto ? FRAIS_AUTO : FRAIS)) return { prix: connu, offres: [] };
  /* Un produit choisi dans tout le rayon ne ressort que d'une recherche large : on refait la même, pour ne pas changer de marque en silence. */
  const d = await lister(magasin, ing, c, { large: !!pref?.l, auto, jours: force ? 1 : auto ? FRAIS_AUTO : FRAIS }), o = d.offres.find(x => x.id === pref?.id) || d.choix;
  /* Le magasin a répondu et n'a pas l'article : on le note, pour l'acheter ailleurs. Un article écrit à la main n'est absent que si rien ne ressort. */
  if (!o) { const rien = ing in ING || !d.offres.length, su = E.manque[cle]; if (rien && !connu && !d.panne && su?.w !== 'main' && su?.d !== jour) ecrire([['manque', cle, { d: jour, w: 'auto' }]]); return { prix: null, offres: d.offres, absent: rien && !connu && !d.panne }; }
  const prix = { p: o.p, k: o.k, d: d.j || jour, w: 'auto', n: o.n }; ecrire([['prix', cle, prix], ...(E.manque[cle] ? [['manque', cle, null]] : [])]); return { prix, offres: d.offres };
}
export const historique = ing => sql('SELECT magasin,prix,contenu,jour,origine,nom FROM releves WHERE ing=? ORDER BY jour DESC,id DESC LIMIT 400').all(String(ing).slice(0, 40));
