/** Le vrai serveur, attaqué de l'extérieur comme le ferait un inconnu, puis utilisé normalement. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CODE, MILIEU, ORIGINE } from './milieu.js';

const B = 'http://127.0.0.1:3999'; const MDP = 'une phrase assez longue'; let p, cookie, journal = '';
const q = (m, c, o = {}) => fetch(B + c, { method: m, redirect: 'manual', headers: { origin: ORIGINE, 'x-real-ip': o.ip || '10.0.0.1', ...(o.corps && !(o.corps instanceof Uint8Array) ? { 'content-type': 'application/json' } : {}), ...(o.anonyme ? {} : { cookie }), ...o.h }, body: o.corps instanceof Uint8Array ? o.corps : o.corps ? JSON.stringify(o.corps) : undefined });
const ops = (...L) => q('POST', '/api/etat', { corps: { ops: L, depuis: 0 } });
before(async () => {
  p = spawn(process.execPath, [fileURLToPath(new URL('../serveur/index.js', import.meta.url))], { env: { PATH: process.env.PATH, ...MILIEU } }); p.stdout.on('data', d => journal += d); p.stderr.on('data', d => journal += d);
  for (let i = 0; i < 50 && !journal.includes('demarre'); i++) await new Promise(r => setTimeout(r, 100));
  const r = await q('POST', '/api/connexion', { anonyme: 1, corps: { code: CODE, nom: 'Ana', mdp: MDP } }); assert.equal(r.status, 200, journal); const c = r.headers.get('set-cookie'); for (const x of ['HttpOnly', 'Secure', 'SameSite=Strict', '__Host-']) assert.ok(c.includes(x), x); cookie = c.split(';')[0];
});
after(() => p.kill());

test('sans connexion, aucune donnée', async () => { for (const [m, c] of [['GET', '/api/etat'], ['POST', '/api/etat'], ['GET', '/api/lieux?q=paris'], ['GET', '/api/magasins?lat=48&lon=0'], ['POST', '/api/prix'], ['GET', '/api/historique?ing=riz'], ['POST', '/api/ticket'], ['POST', '/api/photos'], ['GET', '/api/rappels'], ['GET', '/api/direct'], ['GET', '/photos/' + 'a'.repeat(32) + '.jpg'], ['POST', '/api/deconnexion?tous=1'], ['GET', '/api/comptes'], ['POST', '/api/invitations'], ['POST', '/api/motdepasse'], ['DELETE', '/api/appareils?id=a']]) assert.equal((await q(m, c, { anonyme: 1, corps: m === 'POST' ? {} : null })).status, 401, c); });
test('cookie inventé refusé', async () => assert.equal((await q('GET', '/api/etat', { h: { cookie: `__Host-courses=${'A'.repeat(43)}` } })).status, 401));
test('requête forgée depuis un autre site refusée', async () => { for (const o of ['https://pirate.fr', 'null', `${ORIGINE}.pirate.fr`]) assert.equal((await q('POST', '/api/etat', { corps: { ops: [] }, h: { origin: o } })).status, 403); });
test('essais de mot de passe limités', async () => { const L = []; for (let i = 0; i < 7; i++) L.push((await q('POST', '/api/connexion', { anonyme: 1, ip: '10.9.9.9', corps: { nom: 'Ana', mdp: 'faux' + i } })).status); assert.deepEqual(L, [401, 401, 401, 401, 401, 429, 429]); assert.equal((await q('POST', '/api/connexion', { anonyme: 1, ip: '10.9.9.9', corps: { nom: 'Ana', mdp: MDP } })).status, 429); });
test('fichiers du serveur inaccessibles', async () => {
  const brut = c => new Promise(ok => http.get({ host: '127.0.0.1', port: 3999, path: c }, r => { r.resume(); ok(r.statusCode); }));
  for (const c of ['/serveur/index.js', '/../serveur/index.js', '/partage/../serveur/acces.js', '/partage/..%2fserveur/acces.js', '/%2e%2e/package.json', '/..%2f..%2fetc/passwd', '/partage/%00', '/package.json', '/tests/milieu.js', '//etc/passwd', '/img']) assert.ok([400, 404].includes(await brut(c)), c);
});
test('valeurs refusées, lot entier annulé', async () => {
  const bon = ['extra', 'maison1~riz', 500];
  for (const m of [['extra', 'maison1~__proto__', 1], ['extra', 'riz', 1], ['gens', 'constructor', { n: 'x' }], ['maisons', 'maison1', null], ['regime', 'a|riz', { v: 5 }], ['avis', 'a|2027-01-01|m', { n: 'x', v: 9 }], ['situations', 's', { n: 'x', g: { '__proto__x~': 'a' } }], ['constructor', 'a', 1], ['extra', 'maison1~riz', '1'], ['extra', 'maison1~riz', 1e9], ['plan', 'maison1~2027-01-01|x', { r: 'a', p: 1 }], ['reg', 'conso', '2030-01-01'], ['recs', 'a', { n: 'x', s: 'm', p: 1, t: 1, i: [['riz', 1]], img: 'https://pirate.fr/a.jpg' }], ['mag', 'maison1~a', { n: 'x', lat: 999, lon: 0, pays: 'FR' }], ['ings', 'riz', { n: 'x' }], ['pan', 'maison1~a', []], null]) assert.equal((await ops(bon, m)).status, 400, JSON.stringify(m));
  assert.ok(!(await (await q('GET', '/api/etat?depuis=0')).json()).ops.some(o => o[0] === 'extra'));
});
test('écriture, relecture, suppression, historique', async () => {
  const j = (await (await q('GET', '/api/etat')).json()).jour;
  assert.equal((await ops(['extra', 'maison1~lait', 1000], ['prix', 'm1|lait', { p: 1.1, k: 1000, d: j, w: 'main' }], ['prix', 'm1|lait', { p: 1.3, k: 1000, d: j, w: 'main', pirate: 1 }])).status, 200);
  const a = await (await q('GET', '/api/etat?depuis=0')).json(), x = a.ops.find(o => o[0] === 'prix'); assert.equal(x[2].p, 1.3); assert.ok(!('pirate' in x[2]));
  assert.deepEqual((await (await q('GET', '/api/historique?ing=lait')).json()).map(r => r.prix), [1.3, 1.1]);
  await ops(['extra', 'maison1~lait', null]); const b = await (await q('GET', `/api/etat?depuis=${a.rev}`)).json(); assert.deepEqual(b.ops, [['extra', 'maison1~lait', null]]);
});
test('le direct prévient d\'un changement', async () => {
  const c = new AbortController(), r = await fetch(`${B}/api/direct`, { headers: { cookie }, signal: c.signal }), l = r.body.getReader(), d = new TextDecoder(); const un = d.decode((await l.read()).value); await ops(['like', 'curry', 1]); const deux = d.decode((await l.read()).value); assert.ok(+deux.match(/\d+/)[0] > +un.match(/\d+/)[0]); c.abort();
});
test('photo : seul un vrai JPEG passe', async () => {
  for (const o of [new TextEncoder().encode('<svg onload=alert(1)>'.repeat(30)), new Uint8Array(500).fill(255), new Uint8Array(3e6)]) assert.ok([413, 415].includes((await q('POST', '/api/photos', { corps: o })).status));
  const { existsSync, readFileSync } = await import('node:fs'); if (!existsSync(new URL('../public/img/curry.jpg', import.meta.url))) return; /* version publique : sans photos */ const vrai = new Uint8Array(readFileSync(new URL('../public/img/curry.jpg', import.meta.url))), r = await q('POST', '/api/photos', { corps: vrai }); assert.equal(r.status, 200); const { img } = await r.json(); assert.match(img, /^\/photos\/[a-f0-9]{32}\.jpg$/); assert.equal((await q('GET', img)).status, 200); assert.equal((await q('GET', img, { anonyme: 1 })).status, 401);
});
test('prix coupés sans clé : message clair, aucun appel', async () => { await ops(['mag', 'maison1~n1', { n: 'E.Leclerc', a: '', lat: 48, lon: .2, pays: 'FR' }]); const r = await q('POST', '/api/prix', { corps: { magasin: 'n1', ing: 'riz' } }); assert.equal(r.status, 503); assert.equal((await r.json()).erreur, 'prix_coupes'); });
test('créer son compte : rien ne s\'ouvre sans l\'accord d\'un membre, et une seule fois', async () => {
  const poster = (c, corps, ip) => q('POST', `/api/${c}`, { anonyme: 1, ip, corps }), etat = h => q('GET', '/api/etat', h ? { h } : {}), liste = async () => (await (await etat()).json()).demandes;
  const d = await (await poster('demande', { nom: 'Inès', mdp: 'ma phrase secrète' }, '10.4.0.1')).json(); assert.match(d.numero, /^\d{3}$/); assert.deepEqual(await (await poster('demande/suivre', { jeton: d.jeton }, '10.4.0.1')).json(), { etat: 'attente', numero: d.numero });
  assert.equal((await poster('connexion', { nom: 'Inès', mdp: 'ma phrase secrète' }, '10.4.0.2')).status, 401, 'entrée avant accord'); const [x] = await liste(); assert.deepEqual([x.nom, x.numero, x.connu], ['Inès', d.numero, false]); assert.ok(!JSON.stringify(x).includes(d.jeton));
  assert.equal((await poster('demandes', { id: x.id, oui: 1 }, '10.4.0.1')).status, 401, 'un inconnu accepte sa propre demande'); assert.equal((await poster('demande', { nom: 'Inès', mdp: 'court' }, '10.4.0.3')).status, 400);
  assert.equal((await q('POST', '/api/demandes', { corps: { id: x.id, oui: 1 } })).status, 200); assert.deepEqual(await liste(), []); const r = await poster('demande/suivre', { jeton: d.jeton }, '10.4.0.1'); assert.equal(r.status, 200); const h = { cookie: r.headers.get('set-cookie').split(';')[0] }; assert.equal((await etat(h)).status, 200);
  assert.equal((await poster('demande/suivre', { jeton: d.jeton }, '10.4.0.1')).status, 404, 'réutilisée'); assert.equal((await poster('connexion', { nom: 'ines', mdp: 'ma phrase secrète' }, '10.4.0.4')).status, 200);
  /* Mot de passe oublié : signalé comme tel, remplace l'ancien et ferme les appareils. */
  const o = await (await poster('demande', { nom: 'INES', mdp: 'une autre phrase' }, '10.4.0.5')).json(), [y] = await liste(); assert.equal(y.connu, true); await q('POST', '/api/demandes', { corps: { id: y.id, oui: 1 } }); assert.equal((await etat(h)).status, 401); assert.equal((await poster('connexion', { nom: 'ines', mdp: 'ma phrase secrète' }, '10.4.0.6')).status, 401); assert.equal((await poster('demande/suivre', { jeton: o.jeton }, '10.4.0.5')).status, 200);
  /* Refus : la personne le voit, et n'entre pas. */
  const n = await (await poster('demande', { nom: 'Zed', mdp: 'phrase de zed' }, '10.4.0.7')).json(), [z] = await liste(); await q('POST', '/api/demandes', { corps: { id: z.id, oui: 0 } }); assert.equal((await (await poster('demande/suivre', { jeton: n.jeton }, '10.4.0.7')).json()).etat, 'non'); assert.equal((await poster('connexion', { nom: 'Zed', mdp: 'phrase de zed' }, '10.4.0.8')).status, 401);
  /* Une rafale de demandes est arrêtée, d'une seule adresse comme de plusieurs. */
  const U = []; for (let i = 0; i < 7; i++) U.push((await poster('demande', { nom: 'Un', mdp: 'court' }, '10.6.0.1')).status); assert.deepEqual(U.slice(4), [400, 429, 429]);
  const S = []; for (let i = 0; i < 12; i++) S.push((await poster('demande', { nom: `Spam${i}`, mdp: 'phrase de spam' }, `10.5.0.${i}`)).status); assert.ok(S.includes(429) && S.filter(s => s === 200).length <= 8, String(S)); for (const s of await liste()) await q('POST', '/api/demandes', { corps: { id: s.id, oui: 0 } });
});
test('comptes : ancien code fermé, invitation à usage unique, chacun ses appareils', async () => {
  const entrer = (corps, ip, chemin = 'connexion') => q('POST', `/api/${chemin}`, { anonyme: 1, ip, corps }), ck = r => ({ cookie: r.headers.get('set-cookie').split(';')[0] }), etat = h => q('GET', '/api/etat', { h });
  assert.equal((await entrer({ code: CODE, nom: 'Pirate', mdp: MDP }, '10.1.0.1')).status, 401); assert.deepEqual(await (await q('GET', '/api/acces', { anonyme: 1 })).json(), { premier: false });
  const { gens, jeton } = await (await q('POST', '/api/invitations', { corps: { nom: 'Bea', maison: 'maison1' } })).json(); assert.match(jeton, /^[\w-]{43}$/); assert.equal((await q('POST', '/api/invitations', { corps: { nom: ' béa ' } })).status, 409);
  assert.deepEqual(await (await entrer({ jeton }, '10.1.0.2', 'invitation')).json(), { nom: 'Bea' });
  for (const [mdp, code] of [['court', 'mdp_court'], ['aaaaaaaaaaaa', 'mdp_simple'], ['password1234', 'mdp_simple']]) { const r = await entrer({ jeton, mdp }, '10.1.0.3', 'rejoindre'); assert.equal((await r.json()).erreur, code); }
  const r1 = await entrer({ jeton, mdp: 'ma phrase à moi' }, '10.1.0.4', 'rejoindre'); assert.equal(r1.status, 200); assert.equal((await entrer({ jeton, mdp: 'une autre phrase' }, '10.1.0.5', 'rejoindre')).status, 404, 'lien réutilisé');
  const r2 = await entrer({ nom: 'BÉA', mdp: 'ma phrase à moi' }, '10.1.0.6'); assert.equal(r2.status, 200); assert.equal((await entrer({ nom: 'Bea', mdp: MDP }, '10.1.0.7')).status, 401, 'mot de passe d\'une autre personne');
  assert.equal((await (await etat(ck(r1))).json()).moi, gens); const A = (await (await q('GET', '/api/comptes', { h: ck(r1) })).json()).appareils; assert.equal(A.length, 2); assert.equal(A.filter(a => a.ici).length, 1);
  const miens = (await (await q('GET', '/api/comptes')).json()).appareils; assert.equal((await q('DELETE', `/api/appareils?id=${miens[0].id}`, { h: ck(r1) })).status, 404, 'appareil d\'une autre personne');
  assert.equal((await q('DELETE', `/api/appareils?id=${A.find(a => !a.ici).id}`, { h: ck(r1) })).status, 200); assert.equal((await etat(ck(r2))).status, 401); assert.equal((await etat(ck(r1))).status, 200);
  assert.equal((await ops(['gens', gens, null])).status, 400, 'effacer quelqu\'un qui a un compte');
  /* Mot de passe perdu : le nouveau lien ferme les anciennes sessions, mais seulement quand il est utilisé. */
  const n = await (await q('POST', '/api/invitations', { corps: { gens } })).json(); assert.equal((await etat(ck(r1))).status, 200); const r3 = await entrer({ jeton: n.jeton, mdp: 'encore une phrase' }, '10.1.0.8', 'rejoindre'); assert.equal(r3.status, 200); assert.equal((await etat(ck(r1))).status, 401);
  assert.equal((await q('POST', '/api/motdepasse', { h: ck(r3), ip: '10.1.0.9', corps: { ancien: 'faux', nouveau: 'nouvelle phrase' } })).status, 400); assert.equal((await q('POST', '/api/motdepasse', { h: ck(r3), ip: '10.1.0.9', corps: { ancien: 'encore une phrase', nouveau: 'nouvelle phrase' } })).status, 200);
  const { DatabaseSync } = await import('node:sqlite'), d = new DatabaseSync(`${MILIEU.DONNEES}/courses.db`), p2 = await (await q('POST', '/api/invitations', { corps: { gens } })).json(); d.exec(`UPDATE invitations SET fin=${Date.now() - 1}`); assert.equal((await entrer({ jeton: p2.jeton, mdp: 'trop tard pour moi' }, '10.1.0.10', 'rejoindre')).status, 404, 'lien périmé');
  const brut = JSON.stringify([d.prepare('SELECT * FROM comptes').all(), d.prepare('SELECT * FROM sessions').all(), d.prepare('SELECT * FROM invitations').all()]); d.close(); for (const x of [MDP, 'nouvelle phrase', p2.jeton, cookie.split('=')[1]]) assert.ok(!brut.includes(x) && !journal.includes(x));
});
test('déconnecter tous les appareils ferme la session', async () => { assert.equal((await q('GET', '/api/sante', { anonyme: 1 })).status, 200); assert.equal((await q('POST', '/api/deconnexion?tous=1', { corps: {} })).status, 200); assert.equal((await q('GET', '/api/etat')).status, 401); assert.ok(!journal.includes(CODE)); assert.ok(!/"evt":"erreur"/.test(journal), journal); });
