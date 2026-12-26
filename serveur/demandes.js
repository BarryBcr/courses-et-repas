/**
 * « Créer mon compte » et « Mot de passe oublié », sans lien à recevoir : la personne choisit son prénom et son mot de passe, puis quelqu'un de la maison accepte d'un appui.
 * Rien ne s'ouvre sans cet accord. Le même numéro s'affiche sur les deux téléphones : un inconnu qui prendrait un prénom connu n'aurait pas le bon.
 * Né d'un vrai blocage : quelqu'un qui ouvrait l'adresse sans son lien personnel voyait un mot de passe à saisir et aucune issue.
 */
import { randomBytes, randomInt } from 'node:crypto';
import { apresReprise, compter, empreinte, fermerTout, hacher, jeton, motDePasse, nomPropre, ouvrir, poserMdp, premier, simple } from './acces.js';
import { db, sql, transaction } from './base.js';
import { complet, direct, ecrire } from './etat.js';
import { Erreur } from './http.js';

const VIE = 24 * 36e5, MAX = 8;
db.exec('CREATE TABLE IF NOT EXISTS demandes(jeton TEXT PRIMARY KEY, nom TEXT NOT NULL, mdp TEXT NOT NULL, numero TEXT NOT NULL, etat TEXT NOT NULL, gens TEXT, fin INTEGER NOT NULL) WITHOUT ROWID');
/* Prévient les téléphones ouverts : une révision impossible leur fait relire l'état, où la demande apparaît. */
const signaler = () => direct.emit('rev', -1);
const nettoyer = () => sql('DELETE FROM demandes WHERE fin<?').run(Date.now());

/** Dépose une demande. Le mot de passe n'est gardé que haché, comme pour un compte. */
export function demander({ nom, mdp }, ip) {
  compter(ip); if (premier()) throw new Erreur(409, 'code_faux'); nettoyer(); const n = nomPropre(nom), h = hacher(motDePasse(mdp, n));
  /* La même personne qui recommence remplace sa demande au lieu d'en empiler. */
  const memes = sql("SELECT jeton,nom FROM demandes WHERE etat='attente'").all(); if (memes.length >= MAX) throw new Erreur(429, 'trop_essais');
  const j = jeton(), numero = String(randomInt(100, 1000)); sql('INSERT INTO demandes VALUES(?,?,?,?,?,NULL,?)').run(empreinte(j), n, h, numero, 'attente', Date.now() + VIE);
  console.log(JSON.stringify({ evt: 'demande_acces' })); signaler(); return { jeton: j, numero };
}
/** Où en est ma demande ? Acceptée : la session s'ouvre et la demande disparaît. */
export function suivre({ jeton: j }, ip, ua) {
  nettoyer(); const c = empreinte(String(j ?? '')), d = sql('SELECT etat,gens,numero FROM demandes WHERE jeton=?').get(c); if (!d) throw new Erreur(404, 'demande_perdue');
  if (d.etat !== 'ok') return { etat: d.etat, numero: d.numero }; sql('DELETE FROM demandes WHERE jeton=?').run(c); return ouvrir(d.gens, ip, ua);
}
const personne = nom => { const E = complet(); return Object.keys(E.gens).find(g => simple(E.gens[g].n) === simple(nom)); };
const aCompte = g => !!g && !!sql('SELECT 1 n FROM comptes WHERE gens=?').get(g);
/** Demandes à trancher, vues par les membres. `connu` = ce prénom a déjà un compte : accepter remplace son mot de passe. */
export const enAttente = () => sql("SELECT jeton,nom,numero FROM demandes WHERE etat='attente' AND fin>?").all(Date.now()).map(d => ({ id: d.jeton.slice(0, 16), nom: d.nom, numero: d.numero, connu: aCompte(personne(d.nom)) }));
export function trancher({ id, oui, maison }) {
  const d = sql("SELECT * FROM demandes WHERE etat='attente' AND fin>?").all(Date.now()).find(x => x.jeton.slice(0, 16) === id); if (!d) throw new Erreur(404, 'inconnu');
  if (!oui) { sql("UPDATE demandes SET etat='non' WHERE jeton=?").run(d.jeton); signaler(); return { ok: 1 }; }
  const E = complet(), m = Object.hasOwn(E.maisons, maison) ? maison : Object.keys(E.maisons)[0]; let g = personne(d.nom); const refait = aCompte(g);
  if (!g) { g = `g${randomBytes(6).toString('hex')}`; ecrire([['gens', g, { n: d.nom, m }]], true); } else if (!E.gens[g].m) ecrire([['gens', g, { ...E.gens[g], m }]], true);
  transaction(() => { sql('DELETE FROM invitations WHERE gens=?').run(g); fermerTout(g); poserMdp(g, d.mdp); sql("UPDATE demandes SET etat='ok', gens=? WHERE jeton=?").run(g, d.jeton); });
  if (refait) for (const f of apresReprise) f(g); console.log(JSON.stringify({ evt: 'acces_accepte' })); signaler(); return { ok: 1 };
}
