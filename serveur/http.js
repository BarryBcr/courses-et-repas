/** Petits outils HTTP : erreurs voulues, lecture bornée du corps, appels sortants avec délai, file à un seul appel. */
export class Erreur extends Error { constructor(statut, code) { super(code); this.statut = statut; this.code = code; } }
export async function corps(req, max) {
  if (+req.headers['content-length'] > max) throw new Erreur(413, 'trop_gros');
  const L = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > max) throw new Erreur(413, 'trop_gros'); L.push(c); }
  return Buffer.concat(L);
}
export async function json(req, max = 256e3) {
  if (!String(req.headers['content-type']).startsWith('application/json')) throw new Erreur(415, 'format');
  try { const o = JSON.parse((await corps(req, max)).toString('utf8')); if (!o || typeof o !== 'object') throw 0; return o; } catch (e) { if (e instanceof Erreur) throw e; throw new Erreur(400, 'format'); }
}
/** Appel sortant : hôte écrit dans le code appelant (jamais fourni par le client), pas de redirection suivie, taille bornée. */
export async function sortir(url, options = {}, { delai = 20e3, max = 12e6 } = {}) {
  let r; try { r = await fetch(url, { redirect: 'error', ...options, signal: AbortSignal.timeout(delai) }); } catch { throw new Erreur(502, 'source_injoignable'); }
  const L = []; let n = 0;
  try { if (r.body) for await (const c of r.body) { n += c.length; if (n > max) throw new Erreur(502, 'source_trop_grosse'); L.push(c); } } catch (e) { throw e instanceof Erreur ? e : new Erreur(502, 'source_injoignable'); }
  return { statut: r.status, entetes: r.headers, octets: Buffer.concat(L), json() { try { return JSON.parse(Buffer.concat(L)); } catch { throw new Erreur(502, 'source_illisible'); } } };
}
/** File : un appel à la fois, avec une pause entre deux. Respecte les quotas des services gratuits ou payants. */
export function file(pause, attenteMax = 40) {
  let fin = Promise.resolve(), n = 0;
  return f => { if (n >= attenteMax) return Promise.reject(new Erreur(429, 'patiente')); n++; const p = fin.then(f).finally(() => { n--; }); fin = p.catch(() => {}).then(() => new Promise(r => setTimeout(r, pause))); return p; };
}
