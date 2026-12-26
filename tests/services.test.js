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
const prix = await import('../serveur/prix.js'), gpt = await import('../serveur/chatgpt.js'), ia = await import('../serveur/idees-ia.js'); const { plus } = await import('../partage/dates.js');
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
test('crédits : épuisés, refusés, presque finis, tout se dit ; le rachat relance sans intervention', async () => {
  zero(); monde = { 'api.reefapi.com': () => rep(402, { ok: false, error: { code: 'QUOTA_EXCEEDED' } }) }; await assert.rejects(prix.chercher({ magasin: 'mono', ing: 'oeuf' })); assert.equal(prix.credits().etat, 'vide');
  interne.ecrire('prix_solde', JSON.stringify({ reste: 0, quand: 0 })); monde = { '/account/v1/credits': () => rep(200, { remaining: 5000, used: 1, granted: 5001 }) }; await prix.verifierSolde(); assert.equal(prix.credits().reste, 5000); assert.equal(prix.credits().etat, 'ok');
  const mois = J.slice(0, 7); sql('UPDATE credits SET n=? WHERE mois=?').run(275, mois); assert.equal(prix.credits().etat, 'bas'); zero(); await assert.rejects(prix.chercher({ magasin: 'mono', ing: 'beurre', auto: true }), e => e.code === 'reserve_prix'); assert.equal(reef(), 0);
  sql('UPDATE credits SET n=? WHERE mois=?').run(299, mois); assert.equal(prix.credits().etat, 'plafond'); await assert.rejects(prix.chercher({ magasin: 'mono', ing: 'beurre' }), e => e.code === 'plafond_credits'); assert.equal(reef(), 0); sql('UPDATE credits SET n=0').run();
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
  const { consigne, demande } = ia.preparer(complet(), { mode: 'recette', texte: 'le gâteau préféré de zébulon et ANA, avec banane', maison, gens: ['g1', 'g2'], langue: 'fr', jour: J }), tout = consigne + demande;
  assert.ok(!/z[ée]bulon/i.test(tout)); assert.ok(!/(?<!\p{L})ana(?!\p{L})/iu.test(tout)); assert.ok(tout.includes('banane')); assert.ok(!tout.includes('très personnel')); assert.ok(!tout.includes(plus(J, 9)));
  const ligne = demande.match(/Aliments à éviter : (.*)/)[1]; assert.match(ligne, /Gluten/); assert.match(ligne, /Oignon/); assert.ok(!/Lait/.test(ligne), 'restriction passée encore envoyée');
});
test('ChatGPT : sa réponse n\'est jamais crue sur parole', () => {
  const q = { gens: ['g2'], jour: J }, R = (i, plus = {}) => JSON.stringify({ recettes: [{ nom: 'Plat', moment: 'midi_ou_soir', minutes: 20, personnes: 2, ingredients: i, hors_catalogue: [], etapes: ['Cuire.'], photo: 'dish', ...plus }] });
  assert.equal(ia.lireReponse(complet(), R([{ id: 'riz', quantite: 200 }]), q)[0].v, 'ok');
  assert.equal(ia.lireReponse(complet(), R([{ id: 'pates', quantite: 200 }]), q)[0].v, 'non', 'gluten accepté');
  const inconnu = ia.lireReponse(complet(), R([{ id: 'riz', quantite: 200 }, { id: 'sauce_magique', quantite: 3 }]), q)[0]; assert.equal(inconnu.v, 'verif'); assert.deepEqual(inconnu.x, ['3 sauce_magique']);
  assert.equal(ia.lireReponse(complet(), R([{ id: 'riz', quantite: 200 }], { hors_catalogue: ['1 botte de coriandre'] }), q)[0].v, 'verif'); assert.equal(ia.lireReponse(complet(), R([{ id: 'riz', quantite: 200 }], { etapes: ['Faire revenir les oignons.'] }), q)[0].v, 'verif', 'oignon cité dans la préparation seulement');
  const bouillon = ia.lireReponse(complet(), R([{ id: 'riz', quantite: 80 }, { id: 'eau', quantite: 600 }]), { gens: [], jour: J })[0]; assert.deepEqual(bouillon.i, [['riz', 80]], 'eau de cuisson achetée en bouteille'); assert.deepEqual(bouillon.x, []);
  for (const id of ['__proto__', 'constructor', 'savon']) assert.equal(ia.lireReponse(complet(), R([{ id: 'riz', quantite: 1 }, { id, quantite: 1 }]), q)[0].i.length, 1); const sale = ia.lireReponse(complet(), R([{ id: 'riz', quantite: 0 }, { id: 'riz', quantite: 5 }], { minutes: 1e9, personnes: -4 }), q)[0]; assert.equal(sale.t, 600); assert.equal(sale.p, 1);
  for (const s of ['', 'désolé', '{"recettes":[]}', '{"recettes":[{}]}', '[1]']) assert.throws(() => ia.lireReponse(complet(), s, q), e => e.code === 'ia_illisible'); assert.equal(ia.lireReponse(complet(), '```json\n' + R([{ id: 'riz', quantite: 5 }]) + '\n```', q).length, 1);
});
test('ChatGPT : vingt demandes par jour, une à la fois par personne, réponse réservée à celui qui demande', async () => {
  gpt.brancher('g1', JETONS); monde['/v1/responses'] = () => rep(200, flux('pas une recette')); const s = { compte: 'g1' }, b = { mode: 'recette', texte: 'un pho', gens: ['g1'], maison };
  const fini = async id => { for (let i = 0; i < 100; i++) { const r = ia.suivre(id, s); if (r.etat !== 'encours') return r; await new Promise(r => setTimeout(r, 30)); } };
  const { id } = ia.lancer(b, s); assert.throws(() => ia.lancer(b, s), e => e.code === 'patiente'); assert.throws(() => ia.suivre(id, { compte: 'g2' }), e => e.code === 'inconnu'); assert.equal((await fini(id)).erreur, 'ia_illisible');
  interne.ecrire('ia_jour', `${J}:19`); await fini(ia.lancer(b, s).id); assert.equal(ia.reste(), 0); assert.throws(() => ia.lancer(b, s), e => e.code === 'ia_plafond'); interne.ecrire('ia_jour', `${plus(J, -1)}:20`); assert.equal(ia.reste(), 20);
});
