/** Photos de recettes : JPEG seulement, vérifiés par leur contenu, renommés au hasard, servis derrière la connexion. */
import { randomBytes } from 'node:crypto';
import { createReadStream, existsSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { complet } from './etat.js';
import { Erreur } from './http.js';
import { R } from './reglages.js';

const D = join(R.donnees, 'photos'), NOM = /^[a-f0-9]{32}\.jpg$/;

/** Vérifie la signature et lit les dimensions annoncées : une petite image compressée peut occuper des gigaoctets une fois ouverte. */
export function jpeg(b, pixelsMax) {
  const non = () => { throw new Erreur(415, 'image_refusee'); };
  if (b.length < 200 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) non();
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) non();
    const t = b[i + 1]; if (t === 0xff) { i++; continue; }
    if (t >= 0xc0 && t <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(t)) { const h = b.readUInt16BE(i + 5), l = b.readUInt16BE(i + 7); if (!h || !l || h * l > pixelsMax) non(); return { h, l }; }
    i += 2 + b.readUInt16BE(i + 2);
  }
  non();
}
export function garder(b) {
  jpeg(b, 12e6); if (readdirSync(D).length >= 1500) throw new Erreur(507, 'plein');
  const n = `${randomBytes(16).toString('hex')}.jpg`; writeFileSync(join(D, n), b, { mode: 0o600 }); return `/photos/${n}`;
}
export function servir(nom, res) {
  const f = join(D, nom); if (!NOM.test(nom) || !existsSync(f)) throw new Erreur(404, 'inconnu');
  res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': statSync(f).size, 'cache-control': 'private, max-age=31536000, immutable' });
  createReadStream(f).pipe(res);
}
/** Efface les photos qu'aucune recette n'utilise depuis un jour. */
export function nettoyer() {
  const util = new Set(Object.values(complet().recs).map(r => r.img));
  for (const n of readdirSync(D)) if (NOM.test(n) && !util.has(`/photos/${n}`) && Date.now() - statSync(join(D, n)).mtimeMs > 864e5) rmSync(join(D, n));
}
