/**
 * Mémoire du téléphone et échanges avec le serveur.
 * N.E = état partagé complet, E() = vue de la maison ouverte (sans préfixe, voir partage/maisons.js), base = dernière version connue du serveur, P = préférences de CE téléphone (langue, onglet, magasin choisi).
 * Tout est gardé dans le téléphone : l'app s'ouvre et s'utilise sans réseau, les différences partent au retour du réseau.
 */
/* Remplacée à chaque mise en ligne, comme dans service-worker.js. */
export const VERSION = 'courses-20261226200139';
import { etatVide, seanceSemaine, seanceTout } from '/partage/calcul.js';
import { iso, jourSemaine, lundi, plus } from '/partage/dates.js';
import { chez, ou, ranger } from '/partage/maisons.js';
import { accorder } from '/partage/restes.js';
import { appliquer, differences, integrer } from '/partage/synchro.js';

localStorage.removeItem('courses-etat'); /* format d'avant les maisons */
const CLE = 'courses-etat-2', PREF = 'courses-pref', lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const garde = lire(CLE), complet = e => ({ ...etatVide(), ...e });
export const N = { E: complet(garde?.E), base: complet(garde?.base), rev: garde?.rev || 0, enLigne: true, connecte: !!garde, credits: null, ia: null, moi: garde?.moi || null };
export const P = { lang: ({ de: 'de', en: 'en' })[navigator.language?.slice(0, 2)] || 'fr', tab: 'home', sub: 'week', vue: 'jour', stk: 'kitchen', mag: {}, ...lire(PREF) };
export const garderPref = () => { try { localStorage.setItem(PREF, JSON.stringify(P)); } catch { /* mémoire pleine : la préférence vaut pour cette visite */ } };
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify({ E: N.E, base: N.base, rev: N.rev, moi: N.moi })); } catch { /* idem */ } };
export const auj = () => iso(new Date());
/** Semaine affichée dans les repas (à partir du vendredi on prépare la suivante), et courses affichées dans la liste : 'tout' = tous les repas prévus d'un coup, sinon 0 ou 1. */
export const vue = { w: [0, 5, 6].includes(jourSemaine(auj())) ? 1 : 0, jour: null, maison: null, l: 'tout' };
/** Maison où je suis aujourd'hui ; en voyage ailleurs, ma maison habituelle. */
export const chezMoi = () => { const g = N.E.gens[N.moi], m = ou(N.E, N.moi, auj()) || g?.m; return Object.hasOwn(N.E.maisons, m) ? m : Object.keys(N.E.maisons)[0]; };
/** Maison affichée : celle qu'on vient d'ouvrir, sinon celle où je suis. L'ouverture ne survit pas à la fermeture de l'app. */
export const maison = () => Object.hasOwn(N.E.maisons, vue.maison) ? vue.maison : chezMoi();
let cache = {}; const rafraichir = () => { cache = {}; };
export const vueDe = m => cache[m] ??= chez(N.E, m);
export const E = () => vueDe(maison());
export const lieu = (m = maison()) => N.E.maisons[m]?.l || null;
export const sem = () => plus(lundi(auj()), 7 * vue.w);
/** Séance de courses affichée dans la liste ; sa clé range coches, paquets et articles retirés. */
export const seance = (m = maison()) => vue.l === 'tout' ? seanceTout(vueDe(m), auj()) : seanceSemaine(plus(lundi(auj()), 7 * vue.l));
export const nouvelId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), x => 'abcdefghijklmnopqrstuvwxyz234567'[x & 31]).join('');

const GUICHET = new Set(['connexion', 'invitation', 'rejoindre', 'acces']);
export class Refus extends Error { constructor(code, statut) { super(code); this.code = code; this.statut = statut; } }
export async function api(chemin, { corps, methode, delai = 70e3 } = {}) {
  const brut = corps instanceof Blob; let r;
  try { r = await fetch(`/api/${chemin}`, { method: methode || (corps ? 'POST' : 'GET'), headers: corps && !brut ? { 'content-type': 'application/json' } : {}, body: brut ? corps : corps && JSON.stringify(corps), signal: AbortSignal.timeout(delai) }); } catch { throw new Refus('reseau', 0); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && !GUICHET.has(chemin)) { N.connecte = false; prevenir(); } throw new Refus(j.erreur || (r.status >= 502 ? 'reseau' : 'autre'), r.status); }
  return j;
}

/** Page plus vieille que le serveur : on recharge dès que rien n'est en cours de saisie, une seule fois par version (sinon un cache têtu ferait boucler). */
export function rajeunir() { if (!N.neuve || document.querySelector('dialog[open]') || differences(N.base, N.E).length || sessionStorage.getItem('version') === N.neuve) return; sessionStorage.setItem('version', N.neuve); location.reload(); }

let prevenir = () => {}, enCours = null, encore = false, essai = 0, minuterie;
export const auChangement = f => { prevenir = f; };
async function echange() {
  const ops = structuredClone(differences(N.base, N.E)).slice(0, 1500), rep = ops.length ? await api('etat', { corps: { ops, depuis: N.rev } }) : await api(`etat?depuis=${N.rev}`);
  if (rep.credits) N.credits = rep.credits; if (rep.ia) N.ia = rep.ia; const porte = JSON.stringify(rep.demandes || N.demandes) !== JSON.stringify(N.demandes); if (rep.demandes) N.demandes = rep.demandes; if (rep.moi) N.moi = rep.moi; if (rep.version && rep.version !== VERSION) N.neuve = rep.version; rafraichir();
  /* Base restaurée depuis une sauvegarde : le serveur est revenu en arrière, on repart de lui sans perdre l'affichage local. */
  if (rep.rev < N.rev) { N.rev = 0; N.base = etatVide(); encore = true; return true; }
  appliquer(N.base, ops); integrer(N.base, N.E, structuredClone(rep.ops)); N.rev = rep.rev; rafraichir(); if (differences(N.base, N.E).length) encore = true;
  return rep.ops.length > 0 || porte;
}
/** Une modification refusée par le serveur ne doit pas bloquer les suivantes : on les envoie une à une et on retire la mauvaise. */
async function trier() { for (const op of differences(N.base, N.E)) try { await api('etat', { corps: { ops: [op], depuis: N.rev } }); appliquer(N.base, [structuredClone(op)]); } catch (e) { if (e.statut !== 400) throw e; const v = N.base[op[0]]?.[op[1]]; appliquer(N.E, [[op[0], op[1], v === undefined ? null : structuredClone(v)]]); rafraichir(); } }
export function synchro() {
  if (enCours) { encore = true; return enCours; }
  clearTimeout(minuterie);
  return enCours = (async () => {
    const avant = N.enLigne; let change = false;
    try { do { encore = false; try { change = await echange() || change; } catch (e) { if (e.statut !== 400) throw e; await trier(); change = encore = true; } } while (encore); N.enLigne = N.connecte = true; essai = 0; }
    catch (e) { if (e.statut !== 401) { N.enLigne = false; minuterie = setTimeout(synchro, Math.min(6e4, 3000 * 2 ** essai++)); } }
    if (N.connecte) garder(); enCours = null; if (change || avant !== N.enLigne) prevenir();
  })();
}
/** Applique des modifications de la maison affichée tout de suite à l'écran, puis les envoie. Rend de quoi annuler (à passer à faireBrut). */
export const faire = ops => faireBrut(ranger(maison(), ops));
/** Même chose avec des clés déjà complètes : annulation, ou autre maison. */
export function faireBrut(ops) {
  /* Un plat déplacé, changé ou effacé entraîne ses restes : le plan enregistré reste toujours d'accord avec lui-même. */
  if (ops.some(o => o[0] === 'plan')) { const plan = { ...N.E.plan }; for (const [c, k, v] of ops) if (c === 'plan') { if (v) plan[k] = v; else delete plan[k]; } const suite = accorder(plan); N.restesSuivis = suite.length; ops = [...ops, ...suite]; } else N.restesSuivis = 0;
  const inverse = ops.map(([c, k]) => [c, k, N.E[c][k] === undefined ? null : structuredClone(N.E[c][k])]).reverse();
  appliquer(N.E, structuredClone(ops)); rafraichir(); garder(); synchro(); return inverse;
}
let flux; const ouvrir = () => { flux?.close(); flux = null; if (document.hidden || !N.connecte) return; flux = new EventSource('/api/direct'); flux.onmessage = e => { if (+e.data !== N.rev) synchro(); }; };
/* Avant les maisons, l'endroit était un réglage du téléphone : il devient l'adresse de la première maison. */
function reprendreLieu() { const m = maison(), x = N.E.maisons[m], l = P.lieu; if (!x || !l) return; if (!x.l) faireBrut([['maisons', m, { n: x.n === 'Maison' ? l.n.slice(0, 40) : x.n, l: { n: l.n.slice(0, 60), lat: l.lat, lon: l.lon, pays: l.pays } }]]); delete P.lieu; garderPref(); prevenir(); }
export function demarrer() { synchro().then(() => { reprendreLieu(); ouvrir(); }); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) synchro().then(ouvrir); else ouvrir(); }); addEventListener('online', () => synchro());
/** Efface les données de ce téléphone (déconnexion). */
export async function oublier() { flux?.close(); localStorage.removeItem(CLE); if ('caches' in self) for (const k of await caches.keys()) await caches.delete(k); location.reload(); }
