/**
 * Secours, à lancer à la main sur le serveur : mot de passe perdu et personne d'autre pour créer un lien dans l'app.
 * docker exec nos-courses node --disable-warning=ExperimentalWarning serveur/secours.js <prénom>
 * Affiche un lien valable une fois, pendant 24 heures.
 */
import { inviter } from './acces.js';
import { complet } from './etat.js';
import { R } from './reglages.js';
const nom = String(process.argv[2] || '').toLowerCase(), L = Object.entries(complet().gens).filter(([, g]) => g.m && g.n.toLowerCase() === nom);
if (L.length !== 1) { console.error('Prénom introuvable ou en double.'); process.exit(1); }
console.log(`${R.origine}/#i=${inviter({ gens: L[0][0] }).jeton}`);
