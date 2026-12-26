#!/usr/bin/env node
/**
 * Branche l'abonnement ChatGPT de quelqu'un sur l'app, depuis son ordinateur :  node brancher-chatgpt.mjs <prénom du compte>
 * OpenAI ne renvoie la connexion que vers 127.0.0.1 : on se connecte donc ici, dans le navigateur, puis les jetons partent au serveur par SSH.
 * Aucun jeton n'est affiché. Ils ne sont écrits sur cet ordinateur que si l'envoi échoue (fichier privé, repris puis effacé au prochain lancement).
 * Réglages facultatifs : SERVEUR (alias SSH), CONTENEUR.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash, createPublicKey, randomBytes, randomUUID, verify } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';

const NOM = process.argv[2], SERVEUR = process.env.SERVEUR || 'mon-serveur', CONTENEUR = process.env.CONTENEUR || 'nos-courses', D = join(homedir(), '.config', 'nos-courses'), ATTENTE = join(D, 'chatgpt-en-attente.json'), HOTE = join(D, 'hote');
const AUTH = 'https://auth.openai.com', RESSOURCE = 'https://api.openai.com/v1', dire = s => console.log(s), stop = s => { console.error(s); process.exit(1); };
if (!NOM || !/^[\p{L} '-]{1,30}$/u.test(NOM)) stop('Usage : node brancher-chatgpt.mjs <prénom du compte dans l’app>');
const distant = (args, entree) => spawnSync('ssh', [SERVEUR, `docker exec -i ${CONTENEUR} node --disable-warning=ExperimentalWarning serveur/brancher.js ${args.map(a => `'${a.replace(/'/g, `'\\''`)}'`).join(' ')}`], { input: entree, encoding: 'utf8', timeout: 240e3 });
function envoyer(jetons) {
  const r = distant([NOM], JSON.stringify(jetons)); dire(r.stdout.trim()); if (r.stderr.trim()) console.error(r.stderr.trim());
  if (r.stdout.includes('Connexion rangée')) { rmSync(ATTENTE, { force: true }); process.exit(r.status || 0); }
  writeFileSync(ATTENTE, JSON.stringify(jetons), { mode: 0o600 }); stop('Envoi au serveur impossible. Relance la même commande : pas besoin de te reconnecter.');
}
mkdirSync(D, { recursive: true, mode: 0o700 }); if (existsSync(ATTENTE)) { dire('Reprise de la connexion précédente.'); envoyer(JSON.parse(readFileSync(ATTENTE, 'utf8'))); }
if (!existsSync(HOTE)) writeFileSync(HOTE, `urn:uuid:${randomUUID()}`, { mode: 0o600 });
const deja = distant(['--inscription'], ''); if (deja.status !== 0) stop(`Serveur injoignable : ${deja.stderr.trim().slice(0, 300)}`);
const connu = JSON.parse(deja.stdout).client_id, hasard = () => randomBytes(32).toString('base64url'), etat = hasard(), nonce = hasard(), secret = hasard();

const page = (h, p) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${h}</title><body style="font:18px/1.5 system-ui;max-width:32rem;margin:15vh auto;padding:0 1.5rem"><h1 style="font-size:1.6rem">${h}</h1><p>${p}</p>`;
/** Vérifie la signature de l'identité rendue par OpenAI, son destinataire, sa date et le nonce de cet essai. */
async function verifierIdentite(jeton, client) {
  const [h, c, s] = jeton.split('.'), lire = x => JSON.parse(Buffer.from(x, 'base64url')), tete = lire(h), corps = lire(c), { keys } = await (await fetch(`${AUTH}/.well-known/jwks.json`)).json(), cle = keys.find(k => k.kid === tete.kid);
  if (!cle || !['RS256', 'ES256'].includes(tete.alg) || !verify('sha256', Buffer.from(`${h}.${c}`), { key: createPublicKey({ key: cle, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'))) throw new Error('signature refusée');
  if (corps.iss !== AUTH || ![].concat(corps.aud).includes(client) || corps.exp * 1000 < Date.now() || corps.nonce !== nonce) throw new Error('identité refusée');
}
const serveur = createServer(async (q, r) => {
  const u = new URL(q.url, 'http://127.0.0.1'), fin = (code, h, p) => { r.writeHead(code, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', connection: 'close' }); r.end(page(h, p)); };
  if (u.pathname !== '/auth/callback') return fin(404, 'Page inconnue', ''); const p = u.searchParams; if (p.get('state') !== etat) return fin(400, 'Connexion refusée', 'Cette réponse ne correspond pas à la demande en cours.');
  if (p.get('error')) { fin(200, 'Connexion annulée', 'Rien n’a été branché.'); return stop(`Connexion annulée (${p.get('error').slice(0, 60)}).`); }
  try {
    const client = connu || p.get('client_id'); if (!client || client === 'dynamic_agent_client' || (connu && p.get('client_id') && p.get('client_id') !== connu)) throw new Error('inscription incomplète');
    const e = await fetch(`${AUTH}/api/accounts/oauth/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', client_id: client, code: p.get('code'), code_verifier: secret, redirect_uri: retour, resource: RESSOURCE }) });
    const j = await e.json().catch(() => ({})); if (!e.ok) throw new Error(`échange refusé (${e.status} ${String(j.error?.code || j.error || '').slice(0, 60)})`); await verifierIdentite(j.id_token, client);
    if (!String(j.scope).split(' ').includes('chatgpt.tokens.use.direct')) throw new Error('l’utilisation de l’abonnement n’a pas été autorisée');
    fin(200, 'L’app utilise ton abonnement ChatGPT', 'Les recettes demandées dans Nos courses comptent dans ton abonnement. Tu peux gérer l’utilisation dans les réglages de ChatGPT. Tu peux fermer cette page.');
    dire('Connecté. Envoi au serveur, puis essai réel…'); serveur.close(); envoyer({ client_id: client, access_token: j.access_token, refresh_token: j.refresh_token, id_token: j.id_token, scope: j.scope, expires_in: j.expires_in });
  } catch (x) { if (!r.headersSent) fin(400, 'Connexion impossible', 'Le détail est dans le terminal.'); stop(`Connexion impossible : ${x.message}`); }
});
let retour; serveur.on('error', e => stop(`Port 1455 occupé : ${e.code}`)); serveur.listen(1455, '127.0.0.1', () => {
  retour = 'http://127.0.0.1:1455/auth/callback';
  const u = `${AUTH}/api/accounts/authorize?${new URLSearchParams({ client_id: connu || 'dynamic_agent_client', ...(connu ? {} : { agent_name_hint: 'Nos courses' }), ext_agent_host_id: readFileSync(HOTE, 'utf8'), response_type: 'code', redirect_uri: retour, scope: 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct', resource: RESSOURCE, state: etat, nonce, code_challenge_method: 'S256', code_challenge: createHash('sha256').update(secret).digest('base64url') })}`;
  dire('Le navigateur s’ouvre : connecte-toi à ChatGPT et accepte. J’attends 10 minutes.'); spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [u], { stdio: 'ignore', detached: true }).unref();
});
setTimeout(() => stop('Temps écoulé, rien n’a été branché. Relance quand tu veux.'), 600e3).unref();
