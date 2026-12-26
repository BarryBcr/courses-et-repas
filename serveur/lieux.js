/** Adresses (Nominatim) et supermarchés autour d'un point (Overpass). Données OpenStreetMap, gratuites : 1 appel à la fois, réponses gardées. */
import { cache, interne } from './base.js';
import { Erreur, file, sortir } from './http.js';
import { agent } from './reglages.js';

const nominatim = file(1100), overpass = file(8000, 6), enTete = { 'user-agent': agent };
export const km = (a, b, c, d) => { const x = (d - b) * Math.PI / 180 * Math.cos((a + c) / 2 * Math.PI / 180), y = (c - a) * Math.PI / 180; return 6371 * Math.hypot(x, y); };
export const coord = (v, max) => { const n = typeof v === 'string' && v !== '' ? +v : v; if (typeof n !== 'number' || !Number.isFinite(n) || Math.abs(n) > max) throw new Erreur(400, 'position'); return n; };
const lieu = r => { const a = r.address || {}, pays = String(a.country_code).toUpperCase(); return { n: a.city || a.town || a.village || a.municipality || a.county || r.name || '', cp: a.postcode || '', pays, lat: +r.lat, lon: +r.lon, detail: String(r.display_name || '').split(', ').slice(0, 3).join(', ') }; };
async function appel(chemin, p) {
  const url = `https://nominatim.openstreetmap.org/${chemin}?${new URLSearchParams({ format: 'jsonv2', addressdetails: '1', 'accept-language': 'fr,de', ...p })}`, vu = cache.lire(url, 90); if (vu) return vu;
  const r = await nominatim(() => sortir(url, { headers: enTete }, { delai: 12e3 })); if (r.statut !== 200) throw new Erreur(502, 'adresse_indisponible');
  const j = r.json(); cache.ecrire(url, j); return j;
}
export async function chercher(q) {
  q = String(q || '').trim().slice(0, 100); if (q.length < 2) return [];
  const vus = new Set, L = (await appel('search', { q, countrycodes: 'fr,de', limit: '8' })).map(lieu).filter(l => l.n && ['FR', 'DE'].includes(l.pays));
  return L.filter(l => { const k = `${l.n}|${l.detail}`; /* deux lignes au même texte ne se distinguent pas : la première suffit */ return !vus.has(k) && vus.add(k); });
}
/** Position arrondie à environ 100 m avant de quitter le serveur : inutile de donner l'adresse exacte à un tiers. */
export async function nommer(lat, lon) { const r = await appel('reverse', { lat: lat.toFixed(3), lon: lon.toFixed(3), zoom: '16' }); if (r.error) throw new Erreur(404, 'hors_zone'); const l = lieu(r); if (!['FR', 'DE'].includes(l.pays)) throw new Erreur(404, 'hors_zone'); return { ...l, lat, lon }; }

const noterEchec = e => interne.ecrire('magasins_etat', JSON.stringify(e ? { n: (etatMagasins().n || 0) + 1, quand: Date.now() } : { n: 0 }));
const etatMagasins = () => JSON.parse(interne.lire('magasins_etat') || '{"n":0}');
/** Faux si la recherche de magasins a échoué trois fois de suite dans les six dernières heures. */
export const magasinsEnMarche = () => { const e = etatMagasins(); return e.n < 3 || Date.now() - e.quand > 6 * 36e5; };

export async function magasins(lat, lon) {
  const g = [Math.round(lat * 50) / 50, Math.round(lon * 33) / 33], k = `osm:${g}`; let L = cache.lire(k, 30);
  if (!L) {
    const q = `[out:json][timeout:40];nwr["shop"~"^(supermarket|convenience|greengrocer|butcher|bakery|farm)$"]["name"](around:6000,${g[0].toFixed(3)},${g[1].toFixed(3)});out center tags 3000;`;
    let r; try { r = await overpass(() => sortir('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { ...enTete, 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams({ data: q }) }, { delai: 50e3 })); } catch (e) { noterEchec(true); throw e; }
    /* Overpass répond parfois 200 avec une liste vide et une remarque : c'est une panne, pas une ville sans magasin. */
    if (r.statut !== 200 || (r.json().remark && !r.json().elements?.length)) { noterEchec(true); console.warn(JSON.stringify({ evt: 'overpass', statut: r.statut })); throw new Erreur(503, 'magasins_occupes'); }
    noterEchec(false); const vus = new Set;
    L = r.json().elements.map(e => { const t = e.tags, c = e.center || e; return { id: e.type[0] + e.id, n: t.name.slice(0, 60), m: (t.brand || '').slice(0, 40), a: [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ').slice(0, 80), t: t.shop, lat: c.lat, lon: c.lon }; })
      .filter(m => Number.isFinite(m.lat) && !vus.has(m.n + m.lat.toFixed(3) + m.lon.toFixed(3)) && vus.add(m.n + m.lat.toFixed(3) + m.lon.toFixed(3)));
    if (L.length) cache.ecrire(k, L);
  }
  return L.map(m => ({ ...m, km: Math.round(km(lat, lon, m.lat, m.lon) * 10) / 10 })).filter(m => m.km <= 6).sort((a, b) => a.km - b.km);
}
