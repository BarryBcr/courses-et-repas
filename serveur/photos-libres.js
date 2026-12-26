/** Vraies photos sous licence libre (Openverse, sans clé). Trois au choix, copiées chez nous ; l'auteur et la licence restent attachés à la recette. */
import { cache } from './base.js';
import { Erreur, file, sortir } from './http.js';
import { garder } from './photos.js';
import { agent } from './reglages.js';

/* Sans clé : 20 demandes par minute et 200 par jour. Un choix de photos en coûte 4, d'où la pause et le plafond. */
const un = file(1500, 12), h = { headers: { 'user-agent': agent } };
let jour = '', n = 0;
const credit = r => `Photo : ${String(r.title || 'sans titre').slice(0, 60)}, ${String(r.creator || 'auteur inconnu').slice(0, 40)}, ${{ cc0: 'CC0', pdm: 'domaine public' }[r.license] || `CC ${String(r.license).toUpperCase()} ${r.license_version || ''}`.trim()}, ${String(r.foreign_landing_url || '').match(/^https?:\/\/([\w.-]+)/)?.[1] || 'openverse.org'}`.replace(/[\u0000-\u001f]/g, ' ').slice(0, 200);
export async function chercher(q) {
  q = String(q || '').replace(/[^\p{L}\p{N} '-]/gu, ' ').trim().slice(0, 60); if (q.length < 2) return [];
  let L = cache.lire(`photo:${q.toLowerCase()}`, 7);
  if (!L) {
    const j = new Date().toISOString().slice(0, 10); if (j !== jour) { jour = j; n = 0; } if (n++ >= 45) throw new Erreur(429, 'patiente');
    const r = await un(() => sortir(`https://api.openverse.org/v1/images/?${new URLSearchParams({ q, license: 'cc0,pdm,by,by-sa', category: 'photograph', extension: 'jpg', mature: 'false', page_size: '12' })}`, h));
    if (r.statut === 429) throw new Erreur(429, 'patiente'); if (r.statut !== 200) throw new Erreur(502, 'source_injoignable');
    L = r.json().results.filter(x => /^[\w-]{36}$/.test(x.id) && x.width >= 500 && x.height >= 350).slice(0, 5).map(x => ({ id: x.id, cr: credit(x) })); if (L.length) cache.ecrire(`photo:${q.toLowerCase()}`, L);
  }
  const P = []; for (const x of L) { if (P.length === 3) break; try { const r = await un(() => sortir(`https://api.openverse.org/v1/images/${x.id}/thumb/`, { headers: { ...h.headers, accept: '*/*' } }, { max: 3e6 })); if (r.statut === 200) P.push({ img: garder(r.octets), cr: x.cr }); } catch (e) { if (e.code === 'plein') throw e; } }
  return P;
}
