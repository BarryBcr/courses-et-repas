/**
 * Rappels sur le téléphone (Web Push). Le message envoyé est VIDE : le téléphone vient lire les rappels ici avec sa session.
 * Ainsi Apple et Google ne voient jamais le contenu, et aucun chiffrement maison n'est nécessaire.
 */
import { createPrivateKey, sign } from 'node:crypto';
import { rappels, recette } from '../partage/calcul.js';
import { ingredient } from '../partage/ingredients.js';
import { chez, ou } from '../partage/maisons.js';
import { T } from '../public/js/textes.js';
import { interne, sql } from './base.js';
import { aujourdhui, complet } from './etat.js';
import { Erreur, sortir } from './http.js';
import { R } from './reglages.js';

const HOTES = /^(fcm\.googleapis\.com|[\w-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.notify\.windows\.com)$/;
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
let cle;
function clePrivee() {
  if (!cle) { const p = Buffer.from(R.vapidPublique, 'base64url'); cle = createPrivateKey({ key: { kty: 'EC', crv: 'P-256', x: p.subarray(1, 33).toString('base64url'), y: p.subarray(33).toString('base64url'), d: R.vapidPrivee }, format: 'jwk' }); }
  return cle;
}
/* L'adresse vient du téléphone : seuls les services de notification connus sont acceptés, jamais une adresse interne. */
export function pointValide(point) {
  let u; try { u = new URL(point); } catch { return false; }
  return u.protocol === 'https:' && !u.port && !u.username && HOTES.test(u.hostname) && point.length <= 600;
}
export function abonner(session, point, langue) {
  if (!pointValide(point)) throw new Erreur(400, 'format');
  if (sql('SELECT count(*) n FROM abonnements').get().n >= 20) throw new Erreur(507, 'plein');
  sql('INSERT INTO abonnements VALUES(?,?,?) ON CONFLICT(point) DO UPDATE SET session=excluded.session,langue=excluded.langue').run(point, session, ['fr', 'en', 'de'].includes(langue) ? langue : 'fr');
}
export const desabonner = s => sql('DELETE FROM abonnements WHERE session=?').run(s);
const TITRES = { congeler: 'rFreeze', finir: 'rFinish', sortir: 'rThaw', courses: 'rShop', foyer: 'rHouse', reste: 'rThawMeal' };
/** Rappels de la maison où cette personne se trouve aujourd'hui. Ailleurs que dans une de nos maisons : rien à rappeler. */
function pour(session) { const E = complet(), g = sql('SELECT compte FROM sessions WHERE jeton=?').get(session)?.compte, m = g && ou(E, g, aujourdhui()); return { E, L: m ? rappels(chez(E, m), aujourdhui()) : [] }; }
/** Texte des rappels du jour, dans la langue choisie sur le téléphone. */
export function texte(session) {
  const l = Math.max(0, ['fr', 'en', 'de'].indexOf(sql('SELECT langue FROM abonnements WHERE session=?').get(session)?.langue)), { E, L } = pour(session);
  const nom = id => { const n = ingredient(E, id).n; return Array.isArray(n) ? n[l] : n; };
  return { texte: L.map(x => `${T[TITRES[x.type]][l]} : ${x.ids ? x.ids.map(nom).join(', ') : x.plats ? x.plats.map(r => [recette(E, r)?.n].flat()).map(n => n[l] || n[0]).join(', ') : `${x.n} ${T.items[l]}`}`).join('\n') || ['Tout va bien, rien à signaler.', 'All good, nothing to report.', 'Alles gut, nichts zu melden.'][l], onglet: L[0]?.type === 'courses' ? 'list' : 'stock' };
}

async function pousser(point) {
  const jwt = `${b64({ typ: 'JWT', alg: 'ES256' })}.${b64({ aud: new URL(point).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: R.origine })}`;
  const s = sign('sha256', Buffer.from(jwt), { key: clePrivee(), dsaEncoding: 'ieee-p1363' }).toString('base64url');
  const r = await sortir(point, { method: 'POST', headers: { authorization: `vapid t=${jwt}.${s}, k=${R.vapidPublique}`, ttl: '43200', urgency: 'normal' } }, { delai: 10e3, max: 1e5 });
  if ([404, 410].includes(r.statut)) sql('DELETE FROM abonnements WHERE point=?').run(point);
  else if (r.statut >= 300) throw new Error(`push ${r.statut}`);
}
/** Réveille un téléphone. */
export async function diffuser(session) {
  const L = sql('SELECT point FROM abonnements WHERE session=?').all(session); let ok = 0, ko = 0;
  for (const a of L) try { await pousser(a.point); ok++; } catch (e) { ko++; console.error(JSON.stringify({ evt: 'rappel_echec', msg: String(e.message).slice(0, 80) })); }
  if (L.length) interne.ecrire('rappels_etat', ko && !ok ? 'ko' : 'ok');
  return { ok, ko };
}
/** Une fois par jour, à partir de l'heure choisie, seulement aux téléphones pour qui il y a quelque chose à dire. */
export async function passage() {
  const j = aujourdhui(); if (!R.vapidPrivee || new Date().getHours() < R.heureRappel || interne.lire('rappels_jour') === j) return;
  interne.ecrire('rappels_jour', j); for (const { session } of sql('SELECT DISTINCT session FROM abonnements').all()) if (pour(session).L.length) await diffuser(session);
}
