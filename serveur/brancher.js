/**
 * Côté serveur de la connexion ChatGPT, appelé par deploiement/brancher-chatgpt.mjs à travers SSH :
 *   brancher.js --inscription   rend l'agent déjà inscrit, pour se reconnecter au même
 *   brancher.js <prénom>        lit les jetons sur l'entrée standard, les range, puis pose une vraie question depuis ce serveur
 * N'affiche jamais un jeton.
 */
import { brancher, demander, inscription } from './chatgpt.js';
import { sql } from './base.js';
import { complet } from './etat.js';

const nom = process.argv[2], simple = s => String(s ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
if (nom === '--inscription') { console.log(JSON.stringify({ client_id: inscription() })); process.exit(0); }
const E = complet(), g = sql('SELECT gens FROM comptes').all().map(c => c.gens).find(k => simple(E.gens[k]?.n) === simple(nom));
if (!g) { console.error(`Aucun compte au prénom « ${nom} ». Crée d'abord ton compte dans l'app.`); process.exit(1); }
let s = ''; for await (const c of process.stdin) s += c;
try { brancher(g, JSON.parse(s)); console.log('Connexion rangée sur le serveur.'); } catch (e) { console.error(`Connexion incomplète : ${e.code || 'illisible'}`); process.exit(1); }
try { console.log(`Essai depuis le serveur : ChatGPT répond « ${(await demander({ consigne: 'Réponds en un seul mot.', demande: 'Dis bonjour.' })).slice(0, 40)} ».`); }
catch (e) { console.error(`Essai depuis le serveur refusé : ${e.code || e.message}`); process.exit(2); }
