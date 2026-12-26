/** Une photo pour chaque plat. D'abord de vraies photos sous licence libre (l'article Wikipédia du plat, Wikimedia Commons, puis Openverse, sans clé), copiées chez nous avec leur auteur ;
 * à défaut, une image créée par un service gratuit (Pollinations). Seul le nom du plat sort d'ici. */
import { cache } from './base.js';
import { Erreur, file, sortir } from './http.js';
import { garder } from './photos.js';
import { agent } from './reglages.js';

/* Openverse sans clé : 20 demandes par minute et 200 par jour. D'où la pause et le plafond. */
const files = {}, un = (hote, f) => (files[hote] ??= file(1500, 16))(f), h = { headers: { 'user-agent': agent, accept: '*/*' } }, PAR_JOUR = 150;
let jour = '', n = 0;
const net = (s, max) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/[\u0000-\u001f\s]+/g, ' ').trim().slice(0, max);
const credit = (titre, auteur, licence, site) => `Photo : ${net(titre, 60) || 'sans titre'}, ${net(auteur, 40) || 'auteur inconnu'}, ${net(licence, 25)}, ${site}`.slice(0, 200);
/** Une source qui dit « trop de demandes » se repose le temps qu'elle demande. Quelques secondes : on patiente une fois. Plus : on ne l'appelle plus d'ici là. */
const repos = {}, attendre = ms => new Promise(r => setTimeout(r, ms));
async function lire(url, passe = attendre) {
  const hote = new URL(url).host; if (repos[hote] > Date.now()) throw new Erreur(502, 'source_injoignable');
  let r = await un(hote, () => sortir(url, h)); const delai = x => Math.min(864e2, Math.max(1, +x.entetes.get('retry-after') || 60));
  if (r.statut === 429 && delai(r) <= 15) { await passe(delai(r) * 1000 + 1000); r = await un(hote, () => sortir(url, h)); }
  if (r.statut === 429) repos[hote] = Date.now() + delai(r) * 1000; if (r.statut !== 200) throw new Erreur(502, 'source_injoignable'); return r;
}
/** Du nom complet au nom courant : « Tortilla espagnole aux pommes de terre » puis « Tortilla espagnole ». Jamais « Tortilla » seul, qui est un autre plat ; « Curry de poulet » donne bien « Curry ». */
export function variantes(q) {
  const court = q.split(/\s(?:aux?|à|avec|et|sauce|façon|with|and|in|mit|und)\s|,/i)[0].trim(), mots = court.split(' '); return [...new Set([q, court, mots.slice(0, 3).join(' '), mots.slice(0, 2).join(' ')].map(x => x.replace(/ (de|du|des|d’|la|le|of|the)$/i, '').replace(/ (de|du|des)$/i, '')))].filter(x => x.length > 2);
}
const PLAT = /cuisin|\bplat\b|recette|soupe|rago[uû]t|estouffade|omelette|sauce|salade|g[aâ]teau|dessert|\bpain|p[aâ]tes|\briz\b|viande|poisson|l[eé]gume|fromage|boisson|aliment|p[aâ]tisserie|sandwich|curry|dish|food|soup|stew|salad|cake|bread|noodle|\brice\b|pasta|meal|pastry|meat|chicken|breakfast/i;
/** La photo de l'article « Tortilla de patatas » : celle du bon plat. La description écarte les homonymes. Tous les noms possibles en une seule demande par langue, le plus complet gagne. */
async function wikipedia(noms) {
  const pages = await Promise.allSettled(['fr', 'en'].map(async l => {
    const j = (await lire(`https://${l}.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', titles: noms.join('|'), redirects: '1', prop: 'pageimages|description', piprop: 'name', pilicense: 'free' })}`)).json().query || {};
    const vers = t => [...(j.normalized || []), ...(j.redirects || [])].reduce((a, r) => a === r.from ? r.to : a, t), L = Object.values(j.pages || {});
    return noms.map((q, rang) => ({ l, q, rang, a: L.find(x => x.title === vers(q)) })).filter(({ a }) => a?.pageimage && PLAT.test(a.description || ''));
  })); if (pages.every(x => x.status === 'rejected')) throw new Erreur(502, 'source_injoignable');
  const [x] = pages.flatMap(p => p.value || []).sort((a, b) => a.rang - b.rang); if (!x) return [];
  /* Photo de tête, sinon une autre de l'article qui porte le nom du plat : celle de la tortilla ne fait que 320 points. */
  const tete = await commons({ titles: `File:${x.a.pageimage}` }); if (tete.length) return tete;
  const mots = `${x.a.title} ${x.q}`.toLowerCase().split(/[^\p{L}]+/u).filter(m => m.length > 3); return (await commons({ generator: 'images', titles: x.a.title, gimlimit: '30' }, `${x.l}.wikipedia.org`)).filter(y => mots.some(m => y.cr.toLowerCase().includes(m)));
}
const wikimedia = q => commons({ generator: 'search', gsrsearch: `${q} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '10' });
async function commons(quoi, site = 'commons.wikimedia.org') {
  const r = await lire(`https://${site}/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', ...quoi, prop: 'imageinfo', iiprop: 'url|extmetadata|mime|size', iiurlwidth: '640', iiextmetadatafilter: 'LicenseShortName|Artist' })}`);
  const j = r.json(); if (j.error) throw new Erreur(502, 'source_injoignable'); const L = Object.values(j.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  return L.map(p => ({ p, i: p.imageinfo?.[0] })).filter(({ i }) => i?.mime === 'image/jpeg' && i.width >= 500 && i.height >= 350 && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(i.thumburl)).map(({ p, i }) => ({ url: i.thumburl, cr: credit(p.title.replace(/^[^:]*:|\.\w+$/g, ''), i.extmetadata?.Artist?.value, i.extmetadata?.LicenseShortName?.value || 'licence libre', 'commons.wikimedia.org') }));
}
async function openverse(q) {
  const r = await lire(`https://api.openverse.org/v1/images/?${new URLSearchParams({ q, license: 'cc0,pdm,by,by-sa', category: 'photograph', extension: 'jpg', mature: 'false', page_size: '12' })}`);
  return r.json().results.filter(x => /^[\w-]{36}$/.test(x.id) && x.width >= 500 && x.height >= 350).map(x => ({ url: `https://api.openverse.org/v1/images/${x.id}/thumb/`, cr: credit(x.title, x.creator, { cc0: 'CC0', pdm: 'domaine public' }[x.license] || `CC ${String(x.license).toUpperCase()} ${x.license_version || ''}`, String(x.foreign_landing_url || '').match(/^https?:\/\/([\w.-]+)/)?.[1] || 'openverse.org') }));
}
const epurer = q => String(q || '').replace(/[^\p{L}\p{N} ,'’-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
/** Trois photos au plus. On raccourcit le nom jusqu'à en trouver ; une source en panne n'empêche pas l'autre de répondre. */
export async function chercher(q) {
  q = epurer(q); if (q.length < 2) return []; const cle = `images2:${q.toLowerCase()}`; let L = cache.lire(cle, 7);
  if (!L) {
    const j = new Date().toISOString().slice(0, 10); if (j !== jour) { jour = j; n = 0; } L = []; let pannes = 0, essais = 0;
    const V = variantes(q), sonder = async (source, v) => { if (n++ >= PAR_JOUR) throw new Erreur(429, 'patiente'); essais++; try { L.push(...await source(v)); } catch { pannes++; } };
    await sonder(wikipedia, V); const sures = L.length;
    for (const v of V) if (L.length < 3 && (L.length === sures || v === V[0])) { await sonder(wikimedia, v); if (L.length < 3) await sonder(openverse, v); }
    if (!L.length && pannes === essais) throw new Erreur(502, 'source_injoignable'); L = L.filter((x, i) => L.findIndex(y => y.url === x.url) === i).slice(0, 6); if (L.length) cache.ecrire(cle, L);
  }
  const P = []; /* une photo manquante n'empêche pas les autres */ for (const x of L) { if (P.length === 3) break; try { const r = await un(new URL(x.url).host, () => sortir(x.url, h, { max: 4e6 })); if (r.statut === 200) P.push({ img: garder(r.octets), cr: x.cr }); } catch (e) { if (e.code === 'plein') throw e; } }
  return P;
}
/** Image créée, en dernier recours. Service gratuit et sans clé : une image toutes les 45 secondes, parfois saturé ; on réessaie pendant 80 secondes au plus. */
const seul = file(1000, 3), pause = ms => new Promise(r => setTimeout(r, ms));
export function creer(q, attente = pause) {
  q = epurer(q); if (q.length < 2) throw new Erreur(400, 'format');
  return seul(async () => {
    const fin = Date.now() + 8e4; let passe = 0;
    for (let i = 1; i <= 5 && passe < 7e4 && Date.now() < fin; i++) {
      const r = await sortir(`https://image.pollinations.ai/prompt/${encodeURIComponent(`appetizing food photo of ${q}, on a plate, natural light, no text`)}?width=768&height=576&nologo=true&seed=${Math.floor(Math.random() * 1e6)}`, h, { delai: 45e3, max: 4e6 }).catch(() => null);
      if (r?.statut === 200 && /jpeg/.test(r.entetes.get('content-type') || '')) return { img: garder(r.octets), cr: 'Image créée par IA (pollinations.ai)' };
      const s = Math.min(46, +(r?.octets.toString('utf8').match(/Retry after (\d+)s/)?.[1] || 8) + 1); passe += s * 1000; await attente(s * 1000);
    }
    throw new Erreur(503, 'image_saturee');
  });
}
