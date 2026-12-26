/** Point d'entrée : fichiers de l'application, API, tâches de fond. Écoute en local, derrière nginx (qui porte HTTPS). */
import { createReadStream, readFileSync, statSync, statfsSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acces from './acces.js';
import * as demandes from './demandes.js';
import * as monde from './bibliotheque.js';
import { interne, sql } from './base.js';
import * as chatgpt from './chatgpt.js';
import * as catalogues from './catalogues.js';
import * as etat from './etat.js';
import { Erreur, corps, json } from './http.js';
import * as ia from './idees-ia.js';
import * as lieux from './lieux.js';
import * as notifications from './notifications.js';
import * as photos from './photos.js';
import * as libres from './photos-libres.js';
import * as prix from './prix.js';
import { R } from './reglages.js';
import { lireTicket } from './ticket.js';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const rendre = (res, statut, o, h = {}) => { res.writeHead(statut, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h }); res.end(JSON.stringify(o)); };
/* Derrière nginx, l'adresse vient de X-Real-IP, que nginx réécrit toujours ; le port n'écoute qu'en local. */
const ip = req => String(req.headers['x-real-ip'] || req.socket.remoteAddress).slice(0, 45);
const position = u => [lieux.coord(u.searchParams.get('lat'), 90), lieux.coord(u.searchParams.get('lon'), 180)];

/** Seules routes ouvertes sans session : entrer, ou lire son invitation. Une chaîne rendue est le cookie de la session ouverte. */
const GUICHET = {
  'GET /api/acces': () => ({ premier: acces.premier() }),
  'POST /api/connexion': async q => acces.connecter(await json(q, 2000), ip(q), String(q.headers['user-agent'])),
  'POST /api/invitation': async q => acces.lireInvitation((await json(q, 2000)).jeton, ip(q)),
  'POST /api/demande': async q => demandes.demander(await json(q, 2000), ip(q)),
  'POST /api/demande/suivre': async q => demandes.suivre(await json(q, 2000), ip(q), String(q.headers['user-agent'])),
  'POST /api/rejoindre': async q => acces.rejoindre(await json(q, 2000), ip(q), String(q.headers['user-agent'])),
};
/** Routes réservées à une session ouverte : (requête, adresse, session) → objet JSON. */
/* Version du code servi. Une page ouverte avant une mise à jour compare la sienne et se recharge : un vieux catalogue avait rangé sept ingrédients inconnus sous « ail ». */
const VERSION = readFileSync(join(RACINE, 'public/service-worker.js'), 'utf8').match(/courses-\d+/)[0];
const API = {
  'GET /api/etat': (q, u, s) => { etat.entretenir(); return { ...etat.depuis(+u.searchParams.get('depuis')), jour: etat.aujourdhui(), version: VERSION, credits: prix.credits(), ia: { ...chatgpt.etat(), reste: ia.reste() }, moi: s.compte, demandes: demandes.enAttente() }; },
  'POST /api/etat': async q => { const b = await json(q, 2e6); acces.proteger(b.ops); etat.ecrire(b.ops); if (b.ops.some(o => o[0] === 'fait' || o[0] === 'plan')) etat.entretenir(); return etat.depuis(b.depuis); },
  'GET /api/lieux': async (q, u) => u.searchParams.has('lat') ? [await lieux.nommer(...position(u))] : lieux.chercher(u.searchParams.get('q')),
  'GET /api/magasins': (q, u) => lieux.magasins(...position(u)),
  'POST /api/prix': async q => { const b = await json(q); return { ...await prix.chercher({ magasin: String(b.magasin), ing: String(b.ing), offre: b.offre ? String(b.offre) : null, force: !!b.force, auto: !!b.auto }), credits: prix.credits() }; },
  'POST /api/produits': async q => { const b = await json(q); return { ...await prix.produits({ magasin: String(b.magasin), ing: String(b.ing), large: !!b.large }), credits: prix.credits() }; },
  'GET /api/historique': (q, u) => prix.historique(u.searchParams.get('ing') || ''),
  'GET /api/code-barres': (q, u) => catalogues.codeBarres(u.searchParams.get('ean') || ''),
  'GET /api/idees': (q, u) => monde.idees(u.searchParams.get('q')),
  'POST /api/idees/photo': async q => ({ img: await catalogues.photoIdee(String((await json(q)).photo)) }),
  'GET /api/monde': (q, u) => monde.chercher({ q: u.searchParams.get('q'), avec: u.searchParams.get('avec'), region: u.searchParams.get('region'), pays: u.searchParams.get('pays'), page: u.searchParams.get('page'), maison: u.searchParams.get('maison') }),
  'POST /api/monde': async q => monde.prendre((await json(q, 2000)).id),
  'POST /api/monde/traduire': async q => { const b = await json(q, 2000); return monde.traduire(b.id, String(b.langue)); },
  'POST /api/recommander': async q => monde.proposer(await json(q, 6e4)),
  'POST /api/ia': async (q, u, s) => ia.parler(await json(q, 6000), s),
  'GET /api/ia': (q, u, s) => ia.suivre(s),
  'POST /api/ia/neuf': (q, u, s) => ia.oublier(s),
  'DELETE /api/ia': (q, u, s) => { if (chatgpt.etat().compte !== s.compte) throw new Erreur(403, 'ia_pas_toi'); return chatgpt.debrancher(); },
  'GET /api/photos-libres': (q, u) => libres.chercher(u.searchParams.get('q')),
  'POST /api/image': async q => libres.creer((await json(q, 2000)).q),
  'POST /api/photos': async q => ({ img: photos.garder(await corps(q, 2e6)) }),
  'POST /api/ticket': async q => lireTicket(await corps(q, 6e6)),
  'GET /api/notifications': () => ({ cle: R.vapidPublique }),
  'POST /api/notifications': async (q, u, s) => { const b = await json(q); notifications.abonner(s.id, String(b.point), b.langue); return { ok: 1 }; },
  'DELETE /api/notifications': (q, u, s) => { notifications.desabonner(s.id); return { ok: 1 }; },
  'POST /api/notifications/essai': (q, u, s) => notifications.diffuser(s.id),
  'GET /api/rappels': (q, u, s) => { etat.entretenir(); return notifications.texte(s.id); },
  'POST /api/demandes': async q => demandes.trancher(await json(q, 2000)),
  'GET /api/comptes': (q, u, s) => acces.etatComptes(s),
  'POST /api/invitations': async q => acces.inviter(await json(q, 2000)),
  'POST /api/motdepasse': async (q, u, s) => acces.changerMdp(await json(q, 2000), s, ip(q)),
  'DELETE /api/appareils': (q, u, s) => acces.fermerAppareil(s, u.searchParams.get('id')),
};

/** Santé, publique et sans donnée : 503 si la base, le disque ou les tâches de fond ne vont plus.
 * « services » passe en panne si les prix ou les rappels échouent, ou si quelqu'un essaie des codes en série. Uptime Kuma la lit chaque minute. */
let battement = Date.now();
function sante() {
  const f = statfsSync(R.donnees), libre = f.bavail * f.bsize / 1e9, base = sql('SELECT 1 n').get().n === 1, taches = Date.now() - battement < 10 * 6e4;
  const services = +(interne.lire('prix_echecs') || 0) < 5 && !String(interne.lire('prix_etat') || '').startsWith('refus') && interne.lire('rappels_etat') !== 'ko' && acces.calme() && lieux.magasinsEnMarche();
  return { sante: base && taches && libre > 1, services, credits: ['ok', 'coupe'].includes(prix.credits().etat), chatgpt: chatgpt.enMarche(), recettes: monde.enMarche() };
}
/** Flux en direct : le téléphone apprend qu'il y a du nouveau, puis demande les changements. */
function direct(req, res) {
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
  const dire = r => res.write(`data: ${r}\n\n`), t = setInterval(() => res.write(': \n\n'), 25e3);
  dire(etat.revision()); etat.direct.on('rev', dire); req.on('close', () => { clearInterval(t); etat.direct.off('rev', dire); });
}
function fichier(chemin, req, res) {
  const base = chemin.startsWith('/partage/') ? join(RACINE, 'partage') : join(RACINE, 'public');
  const f = normalize(join(base, chemin === '/' ? 'index.html' : chemin.replace(/^\/partage\//, '/'))); let s;
  if (!f.startsWith(base + sep) || !TYPES[extname(f)]) throw new Erreur(404, 'inconnu');
  try { s = statSync(f); } catch { throw new Erreur(404, 'inconnu'); }
  if (!s.isFile()) throw new Erreur(404, 'inconnu');
  const tag = `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`, h = { 'content-type': TYPES[extname(f)], etag: tag, 'cache-control': /\.(woff2|jpg|png|svg)$/.test(f) ? 'public, max-age=604800' : 'no-cache' };
  if (req.headers['if-none-match'] === tag) { res.writeHead(304, h); return res.end(); }
  res.writeHead(200, { ...h, 'content-length': s.size }); if (req.method === 'HEAD') res.end(); else createReadStream(f).pipe(res);
}

async function repondre(req, res) {
  if (req.url.length > 2000) throw new Erreur(414, 'format');
  let u, c; try { u = new URL(req.url, 'http://x'); c = decodeURIComponent(u.pathname); } catch { throw new Erreur(400, 'format'); }
  const lecture = req.method === 'GET' || req.method === 'HEAD';
  /* Seconde barrière contre les requêtes forgées par un autre site, en plus du cookie SameSite=Strict. */
  if (!lecture && req.headers.origin !== R.origine) throw new Erreur(403, 'origine');
  const point = c.match(/^\/api\/sante(?:\/(services|credits|chatgpt|recettes))?$/); if (point) { const ok = sante()[point[1] || 'sante']; return rendre(res, ok ? 200 : 503, { ok }); }
  if (Object.hasOwn(GUICHET, `${req.method} ${c}`)) { const r = await GUICHET[`${req.method} ${c}`](req); return rendre(res, 200, typeof r === 'string' ? { ok: 1 } : r, typeof r === 'string' ? { 'set-cookie': r } : {}); }
  if (c.startsWith('/api/') || c.startsWith('/photos/') || c.startsWith('/monde/')) {
    const s = acces.session(req), route = `${req.method} ${c}`;
    if (route === 'POST /api/deconnexion') { acces.deconnecter(s, u.searchParams.get('tous') === '1'); return rendre(res, 200, { ok: 1 }, { 'set-cookie': acces.effacer }); }
    if (route === 'GET /api/direct') return direct(req, res);
    if (c.startsWith('/photos/') && lecture) return photos.servir(c.slice(8), res);
    const plat = c.match(/^\/monde\/(\d{1,8})\.jpg$/); if (plat && lecture) return monde.photo(plat[1], res);
    if (!Object.hasOwn(API, route)) throw new Erreur(404, 'inconnu');
    return rendre(res, 200, await API[route](req, u, s));
  }
  if (!lecture) throw new Erreur(405, 'methode');
  fichier(c, req, res);
}

const serveur = createServer((req, res) => repondre(req, res).catch(e => {
  const voulue = e instanceof Erreur;
  if (!voulue) console.error(JSON.stringify({ evt: 'erreur', chemin: String(req.url).split('?')[0].slice(0, 80), msg: String(e?.stack || e).slice(0, 600) }));
  if (res.headersSent) return res.destroy();
  rendre(res, voulue ? e.statut : 500, { erreur: voulue ? e.code : 'interne' });
}));
serveur.requestTimeout = 90e3; serveur.headersTimeout = 15e3; serveur.maxConnections = 300;

async function minute() {
  try {
    etat.entretenir(); await notifications.passage();
    if (new Date().getMinutes() === 7) { acces.purger(); etat.oublierPresences(); photos.nettoyer(); }
    battement = Date.now();
    await prix.verifierSolde(); await chatgpt.entretenir(); monde.entretenir();
  } catch (e) { console.error(JSON.stringify({ evt: 'tache_echec', msg: String(e?.message).slice(0, 200) })); }
}
etat.mettreAJour(); monde.reparer().catch(e => console.error(JSON.stringify({ evt: 'reparation_ko', err: e.message }))); minute(); setInterval(minute, 6e4).unref();
serveur.listen(R.port, R.hote, () => console.log(JSON.stringify({ evt: 'demarre', version: JSON.parse(readFileSync(join(RACINE, 'package.json'), 'utf8')).version })));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { serveur.close(() => process.exit(0)); serveur.closeAllConnections(); });
