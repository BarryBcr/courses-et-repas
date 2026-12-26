/** État partagé : lecture depuis une révision, écriture par lots, diffusion en direct aux téléphones ouverts. */
import { EventEmitter } from 'node:events';
import { etatVide } from '../partage/calcul.js';
import { recettesSeparees } from '../partage/anciens.js';
import { iso, plus } from '../partage/dates.js';
import { chez, migrer, ranger } from '../partage/maisons.js';
import { suivre } from '../partage/suivi.js';
import { sql, transaction } from './base.js';
import { Erreur } from './http.js';
import { operation } from './valider.js';

export const direct = new EventEmitter().setMaxListeners(0);
export const revision = () => sql('SELECT coalesce(max(rev),0) n FROM kv').get().n;
export const aujourdhui = () => iso(new Date());
export function complet() { const E = etatVide(); for (const l of sql('SELECT col,cle,val FROM kv WHERE val IS NOT NULL').all()) if (E[l.col]) E[l.col][l.cle] = JSON.parse(l.val); return E; }
const poser = sqlRev => ([c, k, v]) => {
  const val = v === null ? null : JSON.stringify(v), avant = sql('SELECT val FROM kv WHERE col=? AND cle=?').get(c, k);
  if ((avant?.val ?? null) === val) return;
  sql('INSERT INTO kv VALUES(?,?,?,?) ON CONFLICT(col,cle) DO UPDATE SET val=excluded.val,rev=excluded.rev').run(c, k, val, sqlRev);
  /* Chaque prix, quelle que soit son origine, passe ici : l'historique ne peut pas en oublier un. */
  if (c === 'prix' && v) { const [m, i] = k.split('|'); sql('INSERT OR IGNORE INTO releves(magasin,ing,prix,contenu,jour,origine,nom) VALUES(?,?,?,?,?,?,?)').run(m, i, v.p, v.k, v.d, v.w, v.n ?? null); }
};
/** Écrit un lot : tout passe ou rien ne passe. `sur` = opérations créées par le serveur, déjà sûres. */
export function ecrire(ops, sur = false) {
  if (!Array.isArray(ops) || ops.length > 2000) throw new Erreur(400, 'trop_operations');
  const L = sur ? ops : ops.map(operation); if (!L.length) return revision();
  const rev = transaction(() => {
    if (sql('SELECT count(*) n FROM kv WHERE val IS NOT NULL').get().n + L.length > 40000) throw new Erreur(507, 'plein');
    L.forEach(poser(revision() + 1)); return revision();
  });
  direct.emit('rev', rev); return rev;
}
export const depuis = rev => { const r = Number.isSafeInteger(rev) && rev >= 0 ? rev : 0; return { rev: revision(), ops: sql('SELECT col,cle,val FROM kv WHERE rev>?').all(r).map(l => [l.col, l.cle, l.val === null ? null : JSON.parse(l.val)]) }; };
/** Met les réserves de chaque maison d'accord avec les repas cuisinés ou non (suivi.js). Appelé à chaque lecture, après chaque écriture et chaque minute : sans effet la deuxième fois. */
export function entretenir() { const E = complet(), ops = Object.keys(E.maisons).flatMap(m => ranger(m, suivre(chez(E, m), aujourdhui()))); if (ops.length) ecrire(ops, true); }
/** Les présences vieilles de deux mois ne servent plus à aucun calcul. */
export function oublierPresences() { const limite = plus(aujourdhui(), -60), ops = Object.keys(complet().presence).filter(k => k.split('|')[1] < limite).map(k => ['presence', k, null]); if (ops.length) ecrire(ops, true); }
/** Au démarrage : passe une base d'avant les maisons au format actuel, et les recettes à un article par produit. Sans effet ensuite. */
export function mettreAJour() { const E = complet(), ops = [...migrer(E), ...recettesSeparees(E)]; if (ops.length) { ecrire(ops, true); console.log(JSON.stringify({ evt: 'migration', ops: ops.length })); } }
