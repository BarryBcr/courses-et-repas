/** Base SQLite intégrée à Node. Une seule table porte l'état partagé, clé par clé, avec un numéro de révision. */
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { R } from './reglages.js';

for (const d of ['', 'photos']) mkdirSync(join(R.donnees, d), { recursive: true, mode: 0o700 });
export const db = new DatabaseSync(join(R.donnees, 'courses.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA synchronous=NORMAL;
CREATE TABLE IF NOT EXISTS kv(col TEXT NOT NULL, cle TEXT NOT NULL, val TEXT, rev INTEGER NOT NULL, PRIMARY KEY(col,cle)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS kv_rev ON kv(rev);
CREATE TABLE IF NOT EXISTS releves(id INTEGER PRIMARY KEY, magasin TEXT NOT NULL, ing TEXT NOT NULL, prix REAL NOT NULL, contenu REAL NOT NULL, jour TEXT NOT NULL, origine TEXT NOT NULL, nom TEXT, UNIQUE(magasin,ing,jour,prix,contenu));
CREATE TABLE IF NOT EXISTS sessions(jeton TEXT PRIMARY KEY, cree INTEGER NOT NULL, vu INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS essais(ip TEXT NOT NULL, quand INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS cache(cle TEXT PRIMARY KEY, val TEXT NOT NULL, quand INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS credits(mois TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS abonnements(point TEXT PRIMARY KEY, session TEXT NOT NULL, langue TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS interne(cle TEXT PRIMARY KEY, val TEXT NOT NULL) WITHOUT ROWID;`);
db.exec(`CREATE TABLE IF NOT EXISTS comptes(gens TEXT PRIMARY KEY, mdp TEXT NOT NULL, cree INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS invitations(jeton TEXT PRIMARY KEY, gens TEXT NOT NULL, fin INTEGER NOT NULL) WITHOUT ROWID;`);
/* Colonnes ajoutées avec les comptes : une base plus ancienne les reçoit au démarrage. */
const colonnes = db.prepare('PRAGMA table_info(sessions)').all().map(c => c.name); for (const c of ['compte', 'appareil']) if (!colonnes.includes(c)) db.exec(`ALTER TABLE sessions ADD COLUMN ${c} TEXT`);
const requetes = new Map();
export const sql = q => { let s = requetes.get(q); if (!s) requetes.set(q, s = db.prepare(q)); return s; };
export function transaction(f) { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } }
export const interne = { lire: k => sql('SELECT val FROM interne WHERE cle=?').get(k)?.val, ecrire: (k, v) => sql('INSERT INTO interne VALUES(?,?) ON CONFLICT(cle) DO UPDATE SET val=excluded.val').run(k, String(v)) };
export const cache = {
  lire(k, joursMax) { const l = sql('SELECT val,quand FROM cache WHERE cle=?').get(k); return l && Date.now() - l.quand < joursMax * 864e5 ? JSON.parse(l.val) : null; },
  ecrire(k, v) { sql('INSERT INTO cache VALUES(?,?,?) ON CONFLICT(cle) DO UPDATE SET val=excluded.val,quand=excluded.quand').run(k, JSON.stringify(v), Date.now()); },
};
