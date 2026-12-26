/** Réglages de test : base jetable, code d'accès connu, aucune clé réelle. */
import { randomBytes, scryptSync } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
export const CODE = 'abcd-efgh-jkmn-pqrs', ORIGINE = 'https://test.local', sel = randomBytes(16).toString('hex');
export const MILIEU = { ORIGINE, DONNEES: mkdtempSync(join(tmpdir(), 'courses-')), CODE_HACHE: `${sel}:${scryptSync(CODE.replace(/-/g, ''), sel, 32).toString('hex')}`, PORT: '3999', TZ: 'Europe/Paris', TESSERACT: 'tesseract' };
Object.assign(process.env, MILIEU);
