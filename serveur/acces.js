/**
 * Comptes, invitations et sessions. Pas d'inscription ouverte : on entre avec un lien personnel (une fois, 24 heures) ou après l'accord d'un membre (demandes.js).
 * Un compte porte l'identifiant de la personne (collection gens) ; son prénom n'est écrit que là, il peut donc changer sans casser l'accès.
 * La base ne garde que des empreintes : une copie de la base n'ouvre rien. L'ancien code de la maison ne sert qu'à créer le tout premier compte.
 */
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db, sql, transaction } from './base.js';
import { complet, ecrire } from './etat.js';
import { Erreur } from './http.js';
import { R } from './reglages.js';

const DUREE = 180 * 864e5, FENETRE = 15 * 6e4, VIE_LIEN = 24 * 36e5, NOM = '__Host-courses', COUT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const empreinte = j => createHash('sha256').update(j).digest('hex'), jeton = () => randomBytes(32).toString('base64url');
export const hacher = (mdp, sel = randomBytes(16).toString('hex')) => `${sel}:${scryptSync(mdp, sel, 32, COUT).toString('hex')}`;
const verifier = (mdp, hache, cout = COUT) => { const [sel, h] = hache.split(':'); return timingSafeEqual(scryptSync(mdp, sel, 32, cout), Buffer.from(h, 'hex')); };
const LEURRE = hacher(jeton()); export const simple = s => String(s ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
const normaliserCode = c => String(c ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 64);
export const nomPropre = n => { const s = String(n ?? '').normalize('NFC').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 30); if (!s) throw new Erreur(400, 'nom_manque'); return s; };

/** Dix caractères au moins, et pas une évidence. Pas de règle de composition : la longueur protège mieux. */
export function motDePasse(m, nom) {
  const s = String(m ?? '').normalize('NFC'); if (s.length < 10) throw new Erreur(400, 'mdp_court'); if (s.length > 200) throw new Erreur(400, 'format');
  if (new Set(s).size < 5 || (nom && simple(s).replace(/[^a-z]/g, '') === simple(nom).replace(/[^a-z]/g, '')) || /^(0?123456789\d*|motdepasse\d*|password\d*|azertyuiop|qwertyuiop|qwertzuiop)$/.test(simple(s))) throw new Erreur(400, 'mdp_simple');
  return s;
}
/* 5 essais par adresse et 40 au total par quart d'heure, tous guichets confondus. */
export function compter(ip) {
  const t = Date.now(); sql('DELETE FROM essais WHERE quand<?').run(t - FENETRE);
  if (sql('SELECT count(*) n FROM essais WHERE ip=?').get(ip).n >= 5 || sql('SELECT count(*) n FROM essais').get().n >= 40) throw new Erreur(429, 'trop_essais');
  sql('INSERT INTO essais VALUES(?,?)').run(ip, t);
}
const refuser = (ip, code) => { console.warn(JSON.stringify({ evt: 'connexion_refusee', ip })); throw new Erreur(401, code); };
const APPAREILS = [[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Macintosh/, 'Mac'], [/Windows/, 'Windows'], [/Linux/, 'Linux']];
export function ouvrir(compte, ip, ua) {
  const j = jeton(), t = Date.now(); sql('DELETE FROM essais WHERE ip=?').run(ip);
  sql('INSERT INTO sessions(jeton,cree,vu,compte,appareil) VALUES(?,?,?,?,?)').run(empreinte(j), t, t, compte, APPAREILS.find(a => a[0].test(ua))?.[1] || '?');
  console.log(JSON.stringify({ evt: 'connexion', ip })); return `${NOM}=${j}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${DUREE / 1000}`;
}
export const premier = () => sql('SELECT count(*) n FROM comptes').get().n === 0;
export const poserMdp = (gens, mdp) => sql('INSERT INTO comptes VALUES(?,?,?) ON CONFLICT(gens) DO UPDATE SET mdp=excluded.mdp').run(gens, mdp, Date.now());

/** Premier compte (avec l'ancien code), puis connexions par prénom et mot de passe. */
export function connecter({ code, nom, mdp }, ip, ua) {
  compter(ip);
  if (premier()) {
    if (!verifier(normaliserCode(code), R.codeHache, {})) refuser(ip, 'code_faux');
    const n = nomPropre(nom), h = hacher(motDePasse(mdp, n)), E = complet(), g = Object.keys(E.gens).find(k => simple(E.gens[k].n) === simple(n)) || `g${randomBytes(6).toString('hex')}`;
    if (!E.gens[g]) ecrire([['gens', g, { n, m: Object.keys(E.maisons)[0] }]], true); poserMdp(g, h); return ouvrir(g, ip, ua);
  }
  const E = complet(), s = String(mdp ?? '').normalize('NFC').slice(0, 200), L = sql('SELECT gens,mdp FROM comptes').all().filter(c => simple(E.gens[c.gens]?.n) === simple(nom));
  /* Prénom inconnu : on calcule quand même, pour que la durée de réponse ne dise pas s'il existe. */
  if (!L.length) verifier(s, LEURRE); const c = L.find(x => verifier(s, x.mdp)); if (!c) refuser(ip, 'mdp_faux');
  return ouvrir(c.gens, ip, ua);
}
/** Crée un lien pour quelqu'un qui n'a pas encore de compte, ou un nouveau lien si le mot de passe est perdu. L'ancien lien ne marche plus. */
export function inviter({ gens, nom, maison }) {
  const E = complet(); let g = gens;
  if (g === undefined) { const n = nomPropre(nom), m = Object.hasOwn(E.maisons, maison) ? maison : Object.keys(E.maisons)[0]; if (Object.values(E.gens).some(x => simple(x.n) === simple(n))) throw new Erreur(409, 'nom_pris'); g = `g${randomBytes(6).toString('hex')}`; ecrire([['gens', g, { n, m }]], true); }
  else if (typeof g !== 'string' || !Object.hasOwn(E.gens, g)) throw new Erreur(404, 'inconnu');
  else if (!E.gens[g].m) ecrire([['gens', g, { ...E.gens[g], m: Object.keys(E.maisons)[0] }]], true);
  const j = jeton(); transaction(() => { sql('DELETE FROM invitations WHERE gens=? OR fin<?').run(g, Date.now()); sql('INSERT INTO invitations VALUES(?,?,?)').run(empreinte(j), g, Date.now() + VIE_LIEN); });
  console.log(JSON.stringify({ evt: 'invitation' })); return { gens: g, jeton: j };
}
const lien = j => sql('SELECT gens FROM invitations WHERE jeton=? AND fin>?').get(empreinte(String(j ?? '')), Date.now())?.gens;
export function lireInvitation(j, ip) { compter(ip); const g = lien(j), x = g && complet().gens[g]; if (!x) throw new Erreur(404, 'lien_perime'); sql('DELETE FROM essais WHERE ip=?').run(ip); return { nom: x.n }; }
/* Ce qui doit disparaître quand un mot de passe est refait par un lien (connexion ChatGPT…). Rempli par les modules concernés. */
export const apresReprise = [];
export function rejoindre({ jeton: j, mdp }, ip, ua) {
  compter(ip); const g = lien(j), x = g && complet().gens[g]; if (!x) throw new Erreur(404, 'lien_perime');
  const h = hacher(motDePasse(mdp, x.n));
  transaction(() => { sql('DELETE FROM invitations WHERE gens=?').run(g); fermerTout(g); poserMdp(g, h); }); for (const f of apresReprise) f(g);
  return ouvrir(g, ip, ua);
}
export function changerMdp({ ancien, nouveau }, s, ip) {
  compter(ip); if (!verifier(String(ancien ?? '').normalize('NFC').slice(0, 200), sql('SELECT mdp FROM comptes WHERE gens=?').get(s.compte).mdp)) throw new Erreur(400, 'mdp_faux');
  const h = hacher(motDePasse(nouveau, complet().gens[s.compte]?.n)); transaction(() => { poserMdp(s.compte, h); fermerTout(s.compte, s.id); }); sql('DELETE FROM essais WHERE ip=?').run(ip); return { ok: 1 };
}
export function session(req) {
  const m = String(req.headers.cookie || '').match(/(?:^|; )__Host-courses=([\w-]{43})(?:;|$)/); if (!m) throw new Erreur(401, 'connexion');
  const id = empreinte(m[1]), s = sql('SELECT vu,compte FROM sessions WHERE jeton=?').get(id), t = Date.now();
  /* Une session d'avant les comptes n'appartient à personne : elle doit se reconnecter. */
  if (!s?.compte || t - s.vu > DUREE) throw new Erreur(401, 'connexion');
  if (t - s.vu > 36e5) sql('UPDATE sessions SET vu=? WHERE jeton=?').run(t, id);
  return { id, compte: s.compte };
}
export const effacer = `${NOM}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0`;
function fermer(id) { sql('DELETE FROM abonnements WHERE session=?').run(id); sql('DELETE FROM sessions WHERE jeton=?').run(id); }
export function fermerTout(compte, sauf) { for (const s of sql('SELECT jeton FROM sessions WHERE compte=?').all(compte)) if (s.jeton !== sauf) fermer(s.jeton); }
export const deconnecter = (s, tous) => tous ? fermerTout(s.compte) : fermer(s.id);
/** Mes appareils et les personnes qui ont un accès. Les 12 premiers caractères de l'empreinte suffisent à désigner une session, sans permettre de l'ouvrir. */
export const etatComptes = s => ({
  comptes: sql('SELECT gens FROM comptes').all().map(c => c.gens), attente: sql('SELECT gens FROM invitations WHERE fin>?').all(Date.now()).map(i => i.gens),
  appareils: sql('SELECT jeton,vu,appareil FROM sessions WHERE compte=? ORDER BY vu DESC').all(s.compte).map(x => ({ id: x.jeton.slice(0, 12), vu: x.vu, nom: x.appareil, ici: x.jeton === s.id })),
});
export function fermerAppareil(s, court) { const x = sql('SELECT jeton FROM sessions WHERE compte=?').all(s.compte).find(y => y.jeton.slice(0, 12) === court); if (!x) throw new Erreur(404, 'inconnu'); fermer(x.jeton); return { ok: 1 }; }
/** Refuse d'effacer une personne qui a un compte, ou la dernière maison : plus personne ne pourrait entrer ou rien ne s'afficherait. */
export function proteger(ops) {
  if (!Array.isArray(ops)) return; const E = complet(), perdues = new Set(ops.filter(o => o?.[0] === 'maisons' && o[2] === null).map(o => o[1])), gardees = new Set([...Object.keys(E.maisons).filter(m => !perdues.has(m)), ...ops.filter(o => o?.[0] === 'maisons' && o[2]).map(o => o[1])]);
  if (perdues.size && !gardees.size) throw new Erreur(400, 'derniere_maison');
  if (ops.some(o => o?.[0] === 'gens' && o[2] === null && sql('SELECT 1 n FROM comptes WHERE gens=?').get(String(o[1])))) throw new Erreur(400, 'a_un_compte');
}
export function purger() { sql('DELETE FROM sessions WHERE vu<? OR compte IS NULL').run(Date.now() - DUREE); sql('DELETE FROM invitations WHERE fin<?').run(Date.now()); db.exec('DELETE FROM abonnements WHERE session NOT IN (SELECT jeton FROM sessions)'); }
/** Faux s'il y a eu 20 refus ou plus dans le dernier quart d'heure : quelqu'un cherche un accès, on est prévenu. */
export const calme = () => sql('SELECT count(*) n FROM essais WHERE quand>?').get(Date.now() - FENETRE).n < 20;
