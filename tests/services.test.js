/** Prix automatiques et ChatGPT face à de faux services : ce qui est payé, ce qui sort de chez nous, ce qui est cru. Aucun appel réel. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { MILIEU } from './milieu.js';
process.env.CLE_REEFAPI = 'cle-de-test';

const appels = []; let monde = {};
const rep = (statut, o, h = {}) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { status: statut, headers: h });
globalThis.fetch = async (url, o = {}) => { url = String(url); appels.push({ url, corps: o.body ? String(o.body) : '', h: o.headers }); const k = Object.keys(monde).find(x => url.includes(x)); if (!k) throw new Error(`appel non prévu : ${url}`); return monde[k](o, url); };
const { ecrire, complet, aujourdhui, mettreAJour } = await import('../serveur/etat.js'); const { interne, sql, cache } = await import('../serveur/base.js');
const prix = await import('../serveur/prix.js'), gpt = await import('../serveur/chatgpt.js'), ia = await import('../serveur/idees-ia.js'); const { plus } = await import('../partage/dates.js'), { RECETTES } = await import('../partage/recettes.js');
mettreAJour(); const maison = Object.keys(complet().maisons)[0], J = aujourdhui();
const mag = (id, n) => ecrire([['mag', `${maison}~${id}`, { n, a: '', lat: 48, lon: .2, pays: 'FR' }]]);
const reef = () => appels.filter(a => a.url.includes('api.reefapi.com') && !a.url.includes('/account/')).length;
const zero = () => { appels.length = 0; };

test('prix automatiques : la même liste rouverte ne coûte rien, une saisie à la main n\'est pas écrasée', async () => {
  mag('mono', 'Monoprix'); let n = 1000;
  monde = { 'api.reefapi.com': () => rep(200, { ok: true, data: { products: [] }, meta: { charged_credits: 1 } }, { 'x-credits-remaining': String(--n) }) };
  await prix.chercher({ magasin: 'mono', ing: 'riz', auto: true }); assert.equal(reef(), 1); assert.equal(prix.credits().reste, 999); assert.equal(prix.credits().utilises, 1);
  for (let i = 0; i < 5; i++) await prix.chercher({ magasin: 'mono', ing: 'riz', auto: true }); assert.equal(reef(), 1, 'réponse vide non gardée');
  ecrire([['prix', 'mono|lait', { p: 1.23, k: 1000, d: plus(J, -40), w: 'main' }]]); const r = await prix.chercher({ magasin: 'mono', ing: 'lait', auto: true }); assert.equal(r.prix.p, 1.23); assert.equal(reef(), 1, 'prix saisi à la main redemandé');
  ecrire([['prix', 'mono|pates', { p: 1, k: 500, d: plus(J, -20), w: 'auto' }]]); await prix.chercher({ magasin: 'mono', ing: 'pates', auto: true }); assert.equal(reef(), 1, 'prix de 20 jours redemandé tout seul');
  await prix.chercher({ magasin: 'mono', ing: 'pates' }); assert.equal(reef(), 2, 'la recherche à la main doit rafraîchir après 7 jours');
});
test('prix automatiques : un magasin sans prix en ligne n\'est cherché (et payé) qu\'une fois', async () => {
  mag('loin', 'Auchan'); zero(); monde = { 'nominatim': () => rep(200, { address: { city: 'Paris', postcode: '75011', country_code: 'fr' }, lat: 48, lon: .2 }), 'api.reefapi.com': () => rep(200, { ok: true, data: { stores: [{ store_id: 1, latitude: 43, longitude: 5 }] }, meta: { charged_credits: 1 } }) };
  for (const i of ['riz', 'lait', 'pates']) await assert.rejects(prix.chercher({ magasin: 'loin', ing: i, auto: true }), e => e.code === 'magasin_non_relie'); assert.equal(reef(), 1);
});
test('crédits : aucune limite de notre côté ; épuisés ou presque finis, cela se dit ; le rachat relance sans intervention', async () => {
  const mois = J.slice(0, 7); sql('INSERT INTO credits VALUES(?,900) ON CONFLICT(mois) DO UPDATE SET n=900').run(mois); interne.ecrire('prix_solde', JSON.stringify({ reste: 700, quand: Date.now() })); assert.equal(prix.credits().etat, 'ok', 'une limite mensuelle est revenue');
  zero(); monde = { 'api.reefapi.com': () => rep(402, { ok: false, error: { code: 'QUOTA_EXCEEDED' } }) }; await assert.rejects(prix.chercher({ magasin: 'mono', ing: 'oeuf' })); assert.equal(prix.credits().etat, 'vide');
  zero(); await assert.rejects(prix.chercher({ magasin: 'mono', ing: 'beurre' }), e => e.code === 'credits_finis'); assert.equal(reef(), 0, 'on insiste alors que le compte est vide');
  interne.ecrire('prix_solde', JSON.stringify({ reste: 0, quand: 0 })); monde = { '/account/v1/credits': () => rep(200, { remaining: 5000, used: 1, granted: 5001 }) }; await prix.verifierSolde(); assert.equal(prix.credits().reste, 5000); assert.equal(prix.credits().etat, 'ok'); sql('UPDATE credits SET n=0').run();
});

const JETONS = { client_id: 'oaiapp_test', access_token: 'acces-1', refresh_token: 'renouv-1', id_token: 'x', scope: 'openid offline_access chatgpt.tokens.use.direct', expires_in: 3600 };
const flux = (t, fin = 'response.completed') => `data: ${JSON.stringify({ type: 'response.output_text.delta', delta: t })}\n\ndata: ${JSON.stringify({ type: fin, response: { output: [{ type: 'message', content: [{ type: 'output_text', text: t }] }], error: { code: 'subscription_sharing_usage_limit_exceeded' } } })}\n\n`;
const MODELES = () => rep(200, { models: [{ slug: 'cache', visibility: 'hide' }, { slug: 'bon', visibility: 'list' }] });
const essais = () => appels.filter(a => a.url.endsWith('/responses')).length;
test('ChatGPT : cinq demandes avec un jeton périmé, un seul renouvellement, et le nouveau jeton est gardé en fichier privé', async () => {
  gpt.brancher('g1', { ...JETONS, expires_in: 1 }); zero(); let n = 1;
  monde = { '/oauth/token': async () => { await new Promise(r => setTimeout(r, 30)); n++; return rep(200, { access_token: `acces-${n}`, refresh_token: `renouv-${n}`, expires_in: 3600 }); }, '/v1/models': MODELES, '/v1/responses': o => rep(o.headers.authorization === 'Bearer acces-2' ? 200 : 401, flux('salut')) };
  assert.deepEqual(await Promise.all([1, 2, 3, 4, 5].map(() => gpt.demander({ consigne: 'c', demande: 'd' }))), Array(5).fill('salut')); assert.equal(appels.filter(a => a.url.includes('/oauth/token')).length, 1);
  const f = join(MILIEU.DONNEES, 'chatgpt.json'); assert.equal(JSON.parse(readFileSync(f)).refresh_token, 'renouv-2'); assert.equal(statSync(f).mode & 0o777, 0o600);
  const b = JSON.parse(appels.find(a => a.url.endsWith('/responses')).corps); assert.equal(b.store, false); assert.equal(b.stream, true); assert.equal(b.model, 'bon'); for (const k of ['temperature', 'max_output_tokens', 'metadata', 'user', 'top_p']) assert.ok(!(k in b));
});
test('ChatGPT : quota, réponse coupée, connexion perdue : jamais de relance en boucle, et la panne se voit', async () => {
  monde['/v1/responses'] = () => rep(200, flux('a', 'response.failed')); zero(); await assert.rejects(gpt.demander({ demande: 'd' }), e => e.code === 'ia_quota'); assert.equal(essais(), 1); assert.ok(gpt.enMarche(), 'un quota atteint n\'est pas une panne');
  monde['/v1/responses'] = () => rep(200, 'data: {"type":"response.output_text.delta","delta":"début"}\n\n'); for (let i = 0; i < 3; i++) await assert.rejects(gpt.demander({ demande: 'd' }), e => e.code === 'ia_coupee'); assert.ok(!gpt.enMarche());
  gpt.brancher('g1', { ...JETONS, expires_in: 1 }); monde['/oauth/token'] = () => rep(400, { error: 'invalid_grant' }); await assert.rejects(gpt.demander({ demande: 'd' }), e => e.code === 'ia_debranche'); assert.equal(gpt.etat().branche, false); assert.ok(!gpt.enMarche()); assert.ok(!existsSync(join(MILIEU.DONNEES, 'chatgpt.json')));
  gpt.brancher('g1', { ...JETONS, expires_in: 1 }); monde['/oauth/token'] = () => rep(503, 'panne'); await assert.rejects(gpt.demander({ demande: 'd' })); assert.ok(gpt.etat().branche, 'une panne passagère ne doit pas effacer la connexion');
  assert.throws(() => gpt.brancher('g1', { ...JETONS, scope: 'openid' }), e => e.code === 'ia_incomplet'); monde['/oauth/revoke'] = () => rep(200, ''); assert.deepEqual(await gpt.debrancher(), { ok: 1, confirme: true }); assert.equal(interne.lire('ia_etat'), 'retire');
});

test('ChatGPT : ni prénom, ni mot d\'avis, ni date de restriction ne sort ; les aliments à éviter, oui', () => {
  ecrire([['gens', 'g1', { n: 'Zébulon', m: maison }], ['gens', 'g2', { n: 'Ana', m: maison }], ['regime', 'g2|f_gluten', { v: 2 }], ['regime', 'g2|oignon', { v: 1, j: plus(J, 9) }], ['regime', 'g1|lait', { v: 1, j: plus(J, -2) }],
    ['recs', 'rx', { n: 'Gâteau de Zébulon', s: 'ld', p: 2, t: 10, h: '', i: [['oeuf', 2]] }], ['avis', `g1|${plus(J, -20)}|d`, { r: 'rx', n: 'Gâteau', v: 4, c: 'commentaire très personnel' }]]);
  const { consigne, messages } = ia.preparer(complet(), { messages: [{ role: 'user', content: 'pour zébulon' }, { role: 'assistant', content: '{}' }, { role: 'user', content: 'le gâteau préféré de zébulon et ANA, avec banane' }], maison, gens: ['g1', 'g2'], langue: 'fr', jour: J, jours: [J] }), tout = consigne + JSON.stringify(messages);
  assert.ok(!/z[ée]bulon/i.test(tout)); assert.ok(!/(?<!\p{L})ana(?!\p{L})/iu.test(tout)); assert.ok(tout.includes('banane')); assert.ok(!tout.includes('très personnel')); assert.ok(!tout.includes(plus(J, 9)));
  const ligne = consigne.match(/Aliments à éviter : (.*)/)[1]; assert.match(ligne, /Gluten/); assert.match(ligne, /Oignon/); assert.ok(!/Lait/.test(ligne), 'restriction passée encore envoyée');
});
test('ChatGPT : sa réponse n\'est jamais crue sur parole', () => {
  const q = { gens: ['g2'], jour: J }, R = (i, plus = {}) => JSON.stringify({ recettes: [{ nom: 'Plat', moment: 'midi_ou_soir', minutes: 20, personnes: 2, ingredients: i, hors_catalogue: [], etapes: ['Cuire.'], photo: 'dish', ...plus }] });
  assert.equal(ia.lireReponse(complet(), R([{ id: 'riz', quantite: 200 }]), q).L[0].v, 'ok');
  assert.equal(ia.lireReponse(complet(), R([{ id: 'pates', quantite: 200 }]), q).L[0].v, 'non', 'gluten accepté');
  const inconnu = ia.lireReponse(complet(), R([{ id: 'riz', quantite: 200 }, { id: 'sauce_magique', quantite: 3 }]), q).L[0]; assert.equal(inconnu.v, 'verif'); assert.deepEqual(inconnu.x, ['3 sauce_magique']);
  assert.equal(ia.lireReponse(complet(), R([{ id: 'riz', quantite: 200 }], { hors_catalogue: ['1 botte de coriandre'] }), q).L[0].v, 'verif'); assert.equal(ia.lireReponse(complet(), R([{ id: 'riz', quantite: 200 }], { etapes: ['Faire revenir les oignons.'] }), q).L[0].v, 'verif', 'oignon cité dans la préparation seulement');
  const bouillon = ia.lireReponse(complet(), R([{ id: 'riz', quantite: 80 }, { id: 'eau', quantite: 600 }]), { gens: [], jour: J }).L[0]; assert.deepEqual(bouillon.i, [['riz', 80]], 'eau de cuisson achetée en bouteille'); assert.deepEqual(bouillon.x, []);
  for (const id of ['__proto__', 'constructor', 'savon']) assert.equal(ia.lireReponse(complet(), R([{ id: 'riz', quantite: 1 }, { id, quantite: 1 }]), q).L[0].i.length, 1); const sale = ia.lireReponse(complet(), R([{ id: 'riz', quantite: 0 }, { id: 'riz', quantite: 5 }], { minutes: 1e9, personnes: -4 }), q).L[0]; assert.equal(sale.t, 600); assert.equal(sale.p, 1);
  for (const s of ['', 'désolé', '{"recettes":[]}', '{"recettes":[{}]}', '[1]']) assert.throws(() => ia.lireReponse(complet(), s, q), e => e.code === 'ia_illisible'); assert.equal(ia.lireReponse(complet(), '```json\n' + R([{ id: 'riz', quantite: 5 }]) + '\n```', q).L.length, 1);
});
test('ChatGPT : on discute ; il se souvient, chacun a sa conversation, une demande à la fois, plafond du jour', async () => {
  gpt.brancher('g1', JETONS); const recus = [], A = { compte: 'g1' }, B = { compte: 'g2' }, b = t => ({ texte: t, gens: ['g1'], maison, semaine: J }), un = JSON.stringify({ message: 'Voilà.', recettes: [{ nom: 'Riz', moment: 'midi_ou_soir', minutes: 20, personnes: 2, ingredients: [{ id: 'riz', quantite: 200 }], hors_catalogue: [], etapes: ['Cuire.'], photo: 'rice' }], semaine: [] });
  monde['/v1/responses'] = o => { recus.push(JSON.parse(o.body)); return rep(200, flux(un)); }; const fini = async s => { for (let i = 0; i < 200; i++) { const r = ia.suivre(s); if (!r.encours) return r; await new Promise(r => setTimeout(r, 30)); } };
  ia.parler(b('quelque chose d\'asiatique'), A); assert.throws(() => ia.parler(b('autre'), A), e => e.code === 'patiente'); assert.equal(ia.suivre(B).fil.length, 0, 'conversation visible par quelqu\'un d\'autre'); const r = await fini(A); assert.equal(r.fil.length, 2); assert.equal(r.fil[1].L[0].n, 'Riz');
  ia.parler(b('sans sauce'), A); await fini(A); const env = recus.at(-1).input; assert.deepEqual(env.map(m => m.role), ['user', 'assistant', 'user'], 'il a oublié le début'); assert.match(env[0].content, /asiatique/); for (const k of ['conversation', 'temperature', 'max_output_tokens', 'metadata', 'user']) assert.ok(!(k in recus.at(-1)), k);
  for (let i = 0; i < 9; i++) { ia.parler(b(`encore ${i}`), A); await fini(A); } assert.ok(recus.at(-1).input.length <= 12); assert.equal(recus.at(-1).input[0].role, 'user');
  monde['/v1/responses'] = () => rep(200, flux('pas du JSON')); ia.parler(b('raté'), A); const x = await fini(A); assert.equal(x.fil.at(-1).erreur, 'ia_illisible'); assert.equal(ia.oublier(A).fil.length, 0);
  interne.ecrire('ia_jour', `${J}:${ia.PAR_JOUR - 1}`); ia.parler(b('dernier'), A); await fini(A); assert.equal(ia.reste(), 0); assert.throws(() => ia.parler(b('trop'), A), e => e.code === 'ia_plafond'); interne.ecrire('ia_jour', `${plus(J, -1)}:20`); assert.equal(ia.reste(), ia.PAR_JOUR);
});
test('ChatGPT propose une semaine : jamais un plat interdit, un jour passé, un doublon ni un plat inventé', () => {
  const N = i => ({ nom: 'N', moment: 'midi_ou_soir', minutes: 20, personnes: 2, ingredients: [{ id: i, quantite: 200 }], hors_catalogue: [], etapes: ['Cuire.'], photo: 'x' }), S = [['midi', 'N0'], ['midi', 'dahl'], ['soir', 'N1'], ['matin', 'nexiste'], ['matin', '__proto__'], ['goûter', 'dahl']].map(([moment, plat]) => ({ jour: J, moment, plat })).concat({ jour: plus(J, -1), moment: 'soir', plat: 'dahl' });
  const lire = (gens, recettes, semaine) => ia.lireReponse(complet(), JSON.stringify({ message: 'm', recettes, semaine }), { gens, jour: J, jours: [J] }), noms = r => r.semaine.map(x => [x.v, x.k ?? x.r]);
  assert.deepEqual(noms(lire([], [N('pates'), N('riz')], S)), [[`${J}|l`, 0], [`${J}|d`, 1]], 'midi puis soir ; doublon, plat inventé, moment inconnu et jour passé écartés');
  const pates = RECETTES.find(x => x.i.some(y => y[0] === 'pates')), r = lire(['g2'], [N('pates'), N('riz')], [{ jour: J, moment: 'midi', plat: 'N0' }, { jour: J, moment: 'matin', plat: pates.id }, { jour: J, moment: 'soir', plat: 'N1' }]); assert.deepEqual(noms(r), [[`${J}|d`, 0]], 'plat au gluten posé'); assert.equal(r.L[0].i[0][0], 'riz');
});
const tinyJpeg = (() => { const b = Buffer.alloc(400); b.set([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 200, 1, 44, 3]); return b; })(), image = () => new Response(tinyJpeg, { status: 200, headers: { 'content-type': 'image/jpeg' } });
const libres = await import('../serveur/photos-libres.js');
test('photo d\'un plat au nom long : on raccourcit jusqu\'à en trouver, l\'auteur reste attaché, une source en panne ne bloque pas l\'autre', async () => {
  const vus = []; monde = { 'commons.wikimedia.org': (o, u) => { const q = new URL(u).searchParams.get('gsrsearch'); vus.push(q); return q.startsWith('Tortilla espagnole filetype') ? rep(200, { query: { pages: { 1: { index: 1, title: 'File:Tortilla.jpg', imageinfo: [{ mime: 'image/jpeg', width: 900, height: 700, thumburl: 'https://thumb.wikimedia.org/a.jpg', extmetadata: { Artist: { value: '<a href="x">Ana</a>' }, LicenseShortName: { value: 'CC BY 4.0' } } }] }, 2: { index: 2, title: 'File:Piège.jpg', imageinfo: [{ mime: 'image/jpeg', width: 900, height: 700, thumburl: 'https://ailleurs.example/a.jpg' }] } } } }) : rep(200, {}); }, 'api.openverse.org': () => rep(500, ''), 'thumb.wikimedia.org': image };
  const L = await libres.chercher('Tortilla espagnole aux pommes de terre et oignons'); assert.equal(L.length, 1); assert.equal(L[0].cr, 'Photo : Tortilla, Ana, CC BY 4.0, commons.wikimedia.org'); assert.match(L[0].img, /^\/photos\/[a-f0-9]{32}\.jpg$/); assert.equal(vus.length, 2); assert.ok(!appels.some(a => a.url.includes('ailleurs.example')));
  monde = { 'commons.wikimedia.org': () => rep(503, ''), 'api.openverse.org': () => { throw new Error('coupé'); } }; await libres.chercher('zzz').catch(() => {});
});
test('photo : l\'article du plat passe d\'abord, un homonyme est écarté, « Tortilla » seul jamais cherché', async () => {
  assert.deepEqual(libres.variantes('Tortilla espagnole aux pommes de terre'), ['Tortilla espagnole aux pommes de terre', 'Tortilla espagnole']); assert.ok(libres.variantes('Curry de poulet').includes('Curry'));
  const page = (titre, description) => rep(200, { query: { pages: { 7: { title: titre, pageimage: `${titre}.jpg`, description } } } }), photo = nom => rep(200, { query: { pages: { 1: { title: `File:${nom}`, imageinfo: [{ mime: 'image/jpeg', width: 900, height: 700, thumburl: `https://upload.wikimedia.org/${nom}`, extmetadata: {} }] } } } });
  monde = { 'fr.wikipedia.org': () => page('Pho', 'acteur américain'), 'en.wikipedia.org': () => rep(200, { query: { redirects: [{ from: 'Pho', to: 'Phở' }], pages: { 7: { title: 'Phở', pageimage: 'Phở.jpg', description: 'Vietnamese soup' } } } }), 'commons.wikimedia.org': (o, u) => { const t = new URL(u).searchParams.get('titles'); return t ? photo(t.slice(5)) : rep(200, {}); }, 'api.openverse.org': () => rep(200, { results: [] }), 'upload.wikimedia.org': image };
  const L = await libres.chercher('Pho'); assert.equal(L.length, 1); assert.match(L[0].cr, /Phở/); assert.ok(!appels.some(a => a.url.includes('File%3APho.jpg')));
});
test('photo : une source saturée n\'est plus appelée avant l\'heure qu\'elle a donnée', async () => {
  const trop = () => new Response('', { status: 429, headers: { 'retry-after': '3600' } }); monde = { 'wikipedia.org': () => rep(200, {}), 'commons.wikimedia.org': () => rep(200, {}), 'api.openverse.org': trop }; zero();
  for (const q of ['gratin un', 'gratin deux']) assert.deepEqual(await libres.chercher(q), []); assert.equal(appels.filter(a => a.url.includes('openverse')).length, 1);
});
test('image créée : on attend le délai demandé, puis on abandonne franchement', async () => {
  let n = 0; const pauses = []; monde = { 'image.pollinations.ai': () => ++n < 3 ? rep(402, { error: { message: 'Retry after 9s' } }) : image() }; const r = await libres.creer('tortilla', async ms => { pauses.push(ms); }); assert.match(r.img, /^\/photos\//); assert.match(r.cr, /IA/); assert.deepEqual(pauses, [10000, 10000]);
  monde = { 'image.pollinations.ai': () => rep(503, 'plein') }; await assert.rejects(libres.creer('tortilla', async () => {}), e => e.code === 'image_saturee');
});
