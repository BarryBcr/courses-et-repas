/**
 * Connexion à l'abonnement ChatGPT d'une personne de la maison (Sign in with ChatGPT, offre pour applications ouvertes et auto-hébergées).
 * La connexion se fait sur un ordinateur (deploiement/brancher-chatgpt.mjs), puis les jetons arrivent ici par SSH : OpenAI ne renvoie que vers 127.0.0.1.
 * Le fichier de jetons n'est ni dans la base, ni dans les sauvegardes, ni dans les journaux. Le jeton d'accès vit 1 heure ;
 * le jeton de renouvellement change à chaque usage et meurt au bout de 30 jours : un seul renouvellement à la fois, et un par jour au moins.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { apresReprise } from './acces.js';
import { cache, interne } from './base.js';
import { Erreur, sortir } from './http.js';
import { R, agent } from './reglages.js';

const F = join(R.donnees, 'chatgpt.json'), HOTE = join(R.donnees, 'chatgpt-hote'), AUTH = 'https://auth.openai.com/api/accounts/oauth', API = 'https://api.openai.com/v1';
const lire = () => { try { return JSON.parse(readFileSync(F, 'utf8')); } catch { return null; } };
const poser = (f, s) => { writeFileSync(`${f}.neuf`, s, { mode: 0o600 }); renameSync(`${f}.neuf`, f); };
const formulaire = o => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': agent }, body: new URLSearchParams(o) });
/** Identifiant stable de ce serveur, demandé par OpenAI. Il ne dit rien de nous et ne change jamais. */
export function hote() { if (!existsSync(HOTE)) poser(HOTE, `urn:uuid:${randomUUID()}`); return readFileSync(HOTE, 'utf8'); }
/** De quoi se reconnecter au même agent plutôt que d'en créer un nouveau. */
export const inscription = () => lire()?.client_id || interne.lire('ia_client') || null;

/** Range une connexion faite sur l'ordinateur de `compte`. */
export function brancher(compte, j) {
  if (!compte || !j?.client_id || !j.access_token || !j.refresh_token || !String(j.scope).split(' ').includes('chatgpt.tokens.use.direct')) throw new Erreur(400, 'ia_incomplet');
  poser(F, JSON.stringify({ compte, client_id: j.client_id, access_token: j.access_token, refresh_token: j.refresh_token, id_token: j.id_token, scope: j.scope, fin: Date.now() + (j.expires_in || 3600) * 1000, pris: Date.now(), hote: hote() }));
  interne.ecrire('ia_client', j.client_id); interne.ecrire('ia_etat', 'ok'); interne.ecrire('ia_echecs', 0);
}
const PERDU = ['invalid_grant', 'invalid_refresh_token', 'token_expired', 'refresh_token_expired', 'refresh_token_invalidated', 'refresh_token_reused'];
let enCours = null;
/** Un seul renouvellement à la fois : deux demandes avec le même jeton de renouvellement couperaient la connexion. */
const renouveler = () => enCours ??= (async () => {
  const c = lire(); if (!c) throw new Erreur(409, 'ia_debranche');
  const r = await sortir(`${AUTH}/token`, formulaire({ grant_type: 'refresh_token', client_id: c.client_id, refresh_token: c.refresh_token, resource: API }));
  if (r.statut !== 200) {
    let code = ''; try { const e = r.json().error; code = String(e?.code || e || ''); } catch { /* corps illisible : traité comme une panne passagère */ }
    console.warn(JSON.stringify({ evt: 'chatgpt_renouvellement', statut: r.statut, code: code.slice(0, 60) }));
    if (PERDU.includes(code)) { rmSync(F, { force: true }); interne.ecrire('ia_etat', 'debranche'); throw new Erreur(409, 'ia_debranche'); }
    throw new Erreur(503, 'ia_indisponible');
  }
  const j = r.json(), n = { ...c, access_token: j.access_token, refresh_token: j.refresh_token || c.refresh_token, id_token: j.id_token || c.id_token, fin: Date.now() + (j.expires_in || 3600) * 1000, pris: Date.now() };
  /* Débranché ou rebranché pendant l'appel : ne pas faire revenir l'ancienne connexion. */
  if (lire()?.refresh_token !== c.refresh_token) throw new Erreur(409, 'ia_debranche'); poser(F, JSON.stringify(n)); return n.access_token;
})().finally(() => { enCours = null; });
async function jeton() { const c = lire(); if (!c) throw new Erreur(409, 'ia_debranche'); return c.fin - Date.now() > 12e4 ? c.access_token : renouveler(); }
/** Tâche de fond : garde la connexion vivante même si personne ne demande de recette pendant un mois. */
let dernier = 0;
export async function entretenir() { const c = lire(); if (c && Date.now() - c.pris > 864e5 && Date.now() - dernier > 36e5) { dernier = Date.now(); await renouveler(); } }

export async function debrancher() {
  const c = lire(); if (!c) return { ok: 1, confirme: true }; let confirme = false;
  rmSync(F, { force: true }); interne.ecrire('ia_etat', 'retire');
  for (let i = 0; i < 2 && !confirme; i++) try { confirme = (await sortir(`${AUTH}/revoke`, formulaire({ token: c.refresh_token, token_type_hint: 'refresh_token', client_id: c.client_id }))).statut === 200; } catch { /* second essai, puis on le dit */ }
  return { ok: 1, confirme };
}
apresReprise.push(g => { if (lire()?.compte === g) debrancher().catch(() => {}); });

export const etat = () => ({ branche: !!lire(), compte: lire()?.compte || null, etat: interne.lire('ia_etat') || 'jamais' });
/** Faux si une connexion qui marchait s'est perdue, a été refusée, ou échoue trois fois de suite. */
export const enMarche = () => !['debranche', 'refus'].includes(interne.lire('ia_etat')) && +(interne.lire('ia_echecs') || 0) < 3;

const CODES = { subscription_sharing_usage_limit_exceeded: 'ia_quota', subscription_sharing_user_not_eligible: 'ia_refus', subscription_sharing_unsupported_capability: 'ia_capacite' };
const erreurDe = (statut, code) => new Erreur({ ia_quota: 429, ia_refus: 403 }[CODES[code]] || 503, CODES[code] || (statut === 401 ? 'ia_jeton' : statut === 403 ? 'ia_refus' : statut === 429 ? 'ia_quota' : 'ia_indisponible'));
/** Réponse en flux : ne compte que si elle va jusqu'à response.completed. */
export function lireFlux(texte) {
  let ecrit = ''; for (const l of texte.split(/\r?\n/)) {
    if (!l.startsWith('data:')) continue; let e; try { e = JSON.parse(l.slice(5)); } catch { continue; }
    if (e.type === 'response.output_text.delta') ecrit += e.delta;
    if (e.type === 'response.failed' || e.type === 'error') throw erreurDe(503, e.response?.error?.code || e.error?.code || e.code);
    if (e.type === 'response.incomplete') throw new Erreur(502, 'ia_coupee');
    if (e.type === 'response.completed') return (e.response?.output || []).flatMap(o => o.type === 'message' ? o.content || [] : []).filter(c => c.type === 'output_text').map(c => c.text).join('') || ecrit;
  }
  throw new Erreur(502, 'ia_coupee');
}
async function modele(tok) {
  const vu = cache.lire('ia:modele', 1); if (vu) return vu;
  const r = await sortir(`${API}/models`, { headers: { authorization: `Bearer ${tok}`, 'user-agent': agent } }); if (r.statut !== 200) throw erreurDe(r.statut, codeDe(r));
  /* L'ordre vient d'OpenAI : le premier modèle visible est celui recommandé pour cet abonnement. */
  const m = r.json().models?.find(x => x.visibility === 'list')?.slug; if (!m) throw new Erreur(503, 'ia_indisponible'); cache.ecrire('ia:modele', m); return m;
}
const codeDe = r => { try { const e = r.json().error; return e?.code || ''; } catch { return ''; } };
async function envoyer(tok, { consigne, demande, messages, schema }) {
  const corps = { model: await modele(tok), store: false, stream: true, instructions: consigne, input: messages || [{ role: 'user', content: demande }], ...(schema ? { text: { format: { type: 'json_schema', name: 'reponse', strict: true, schema } } } : {}) };
  const r = await sortir(`${API}/responses`, { method: 'POST', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json', 'user-agent': agent }, body: JSON.stringify(corps) }, { delai: 180e3 });
  if (r.statut !== 200) { const code = codeDe(r); console.warn(JSON.stringify({ evt: 'chatgpt_refus', statut: r.statut, code: String(code).slice(0, 80), demande: r.entetes.get('x-request-id') })); throw erreurDe(r.statut, code); }
  return lireFlux(r.octets.toString('utf8'));
}
/** Pose une question et rend le texte. Un jeton refusé est renouvelé une fois ; jamais d'autre relance, pour ne pas consommer l'abonnement en boucle. */
export async function demander(q) {
  try {
    let s; try { s = await envoyer(await jeton(), q); } catch (e) { if (e.code === 'ia_jeton') s = await envoyer(await renouveler(), q); else if (e.code === 'ia_capacite' && q.schema) s = await envoyer(await jeton(), { ...q, schema: null }); else throw e; }
    interne.ecrire('ia_etat', 'ok'); interne.ecrire('ia_echecs', 0); return s;
  } catch (e) {
    if (e.code === 'ia_refus' || e.code === 'ia_jeton') interne.ecrire('ia_etat', 'refus'); else if (!['ia_quota', 'ia_debranche'].includes(e.code)) interne.ecrire('ia_echecs', +(interne.lire('ia_echecs') || 0) + 1);
    throw e.code === 'ia_jeton' ? new Erreur(403, 'ia_refus') : e;
  }
}
