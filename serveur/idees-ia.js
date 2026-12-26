/**
 * Discuter cuisine avec ChatGPT : une envie, un ajustement (« sans crème », « autre chose »), ou toute une semaine de repas.
 * La conversation vit en mémoire, trois heures, pour la personne qui la mène.
 * Partent chez OpenAI : la demande, nos ingrédients, nos réserves, des titres de plats et la liste d'aliments à éviter. Jamais un prénom, une raison, un mot d'avis.
 * La réponse n'est jamais crue sur parole : ingrédients ramenés à notre catalogue, restrictions revérifiées ici, l'inconnu reste « à vérifier ».
 */
import { plausible } from './mesures.js';
import { randomUUID } from 'node:crypto';
import { ING, ingredient } from '../partage/ingredients.js';
import { recette, recettes } from '../partage/calcul.js';
import { chez, presents } from '../partage/maisons.js';
import { plus } from '../partage/dates.js';
import { avisRetenus, vus } from '../partage/gouts.js';
import { FAMILLES, interdits, table } from '../partage/regimes.js';
import { MATERIEL, faisable, possede } from '../partage/materiel.js';
import { limite } from '../partage/rythme.js';
import { interne } from './base.js';
import { demander } from './chatgpt.js';
import { aujourdhui, complet } from './etat.js';
import { Erreur, file } from './http.js';

export const PAR_JOUR = 60;
const un = file(500, 4), LANGUES = { fr: 'français', en: 'anglais', de: 'allemand' }, rang = { fr: 0, en: 1, de: 2 };
const nom = (g, l = 0) => Array.isArray(g.n) ? g.n[l] : g.n, cuisine = E => Object.keys({ ...ING, ...E.ings }).filter(i => !['maison', 'other'].includes(ingredient(E, i).rayon));
const usage = () => { const [j, n] = String(interne.lire('ia_jour') || '').split(':'); return j === aujourdhui() ? +n : 0; };
export const reste = () => Math.max(0, PAR_JOUR - usage());

/** Retire les prénoms de la maison d'un texte avant qu'il ne sorte. */
export function anonyme(E, s) { return Object.values(E.gens).map(g => g.n).filter(n => n.length > 1).sort((a, b) => b.length - a.length).reduce((t, n) => t.replace(new RegExp(`(?<!\\p{L})${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'giu'), 'quelqu’un'), s); }
const texte = (max, d) => ({ type: 'string', description: `${d} (${max} caractères au plus)` }), objet = p => ({ type: 'object', additionalProperties: false, required: Object.keys(p), properties: p });
const APPAREILS = { plaque: 'plaques de cuisson', four: 'four', microondes: 'micro-ondes', mixeur: 'mixeur', airfryer: 'friteuse à air', cuiseurriz: 'cuiseur à riz', cocotte: 'autocuiseur' };
const MOMENTS = { matin: 'm', midi: 'l', soir: 'd' };
export const SCHEMA = objet({ message: texte(500, 'Ta réponse, comme à un ami : une à trois phrases'), recettes: { type: 'array', items: objet({
  nom: texte(80, 'Nom du plat'), moment: { type: 'string', enum: ['matin', 'midi_ou_soir', 'toute_la_journee'] }, minutes: { type: 'integer' }, personnes: { type: 'integer' },
  ingredients: { type: 'array', items: objet({ id: { type: 'string', description: 'Identifiant exact du catalogue' }, quantite: { type: 'number', description: 'Dans l’unité du catalogue' } }) },
  hors_catalogue: { type: 'array', items: texte(70, 'Quantité et nom d’un ingrédient absent du catalogue') },
  etapes: { type: 'array', items: { type: 'string' } }, photo: texte(40, 'Nom le plus courant du plat en anglais, 1 à 3 mots, sans ingrédient secondaire : Spanish tortilla, chicken pho, mushroom risotto'),
}) }, semaine: { type: 'array', description: 'Vide, sauf si on demande des repas pour plusieurs jours', items: objet({ jour: { type: 'string', description: 'AAAA-MM-JJ' }, moment: { type: 'string', enum: Object.keys(MOMENTS) }, plat: { type: 'string', description: 'Identifiant d’un plat existant, ou N0, N1, N2… pour la recette de ce rang dans « recettes »' } }) } });

/** Ce qu'on demande, sans rien qui dise qui nous sommes. `jours` = jours encore à venir de la semaine affichée, `ctx` = repas visé. */
export function preparer(E, { messages, maison, gens, langue, jour, jours = [], ctx }) {
  const l = rang[langue] ?? 0, V = chez(E, maison), noms = L => L.map(i => nom(ingredient(E, i), 0)).join(', ') || 'rien', titre = r => anonyme(E, [].concat(r.n)[l] || [].concat(r.n)[0]);
  const eviter = [...new Set(gens.flatMap(g => [...interdits(E, g, jour).non]))].filter(k => !k.startsWith('r_')).map(k => k.startsWith('f_') ? FAMILLES[k.slice(2)]?.n[0] : ingredient(E, k) && nom(ingredient(E, k))).filter(Boolean);
  const titres = L => [...new Set(L)].map(r => recette(E, r)).filter(Boolean).slice(0, 10).map(titre).join(' ; ') || 'aucun';
  const A = avisRetenus(E, gens), v = vus(E, jour), P = Object.values(V.pan).filter(p => ingredient(E, p.i)).sort((a, b) => a.exp < b.exp ? -1 : 1), SEM = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], jourDit = j => `${SEM[new Date(`${j}T12:00Z`).getUTCDay()]} ${j}`;
  const existants = recettes(E).filter(r => table(E, gens, r, jour).v !== 'non' && faisable(V, r)).slice(0, 90);
  const duree = c => limite(V, c) === Infinity ? 'j’ai le temps' : `${limite(V, c)} min au plus`;
  const consigne = `Tu es un bon cuisinier qui discute avec un foyer, en ${LANGUES[langue] || 'français'}, et l'aide à choisir ses repas. Tu tutoies. Tes recettes sont familiales, fiables, réalisables avec ce qu'on trouve dans un supermarché de France ou d'Allemagne.
Comment répondre :
- Sois force de proposition. Une envie vague (« quelque chose d'asiatique », « du nouveau ») : propose tout de suite 3 plats vraiment différents. Un plat précis : une seule recette. Un ajustement (« sans crème », « plus rapide », « autre chose ») : tiens compte de toute la conversation et rends la nouvelle version. Ne pose une question que si tu ne peux rien proposer sans la réponse.
- Dans « message », dis en une à trois phrases pourquoi ces plats, avec une idée ou un conseil utile. Pas de liste, pas de mise en forme.
- Repas pour la semaine ou plusieurs jours : remplis « semaine ». Mélange des plats existants (par leur identifiant) et au plus 5 recettes nouvelles. Seulement les jours permis, et seulement les repas vides, sauf si on te demande de remplacer. Varie les pays et les ingrédients principaux, réutilise un même ingrédient frais sur deux repas pour ne pas jeter, finis d'abord ce qui se périme. Sans précision, prévois midi et soir. Respecte le temps noté pour chaque repas : un plat simple et rapide quand la durée est limitée, plus élaboré quand on a le temps.
- Rapproche-toi de ce qui a plu sans le répéter.
Règles des recettes :
- Les aliments à éviter sont absolus : ni eux, ni un produit qui en contient (bouillon, sauce, mélange d'épices). S'ils font partie du plat traditionnel, adapte le plat sans eux.
- N'utilise pour « ingredients » que les identifiants du catalogue, avec des quantités dans l'unité indiquée. Tout autre ingrédient, même une herbe ou une épice, va dans « hors_catalogue ». N'en oublie aucun, et cite dans les étapes seulement des ingrédients listés. L'eau de cuisson vient du robinet : cite-la dans les étapes, jamais dans les ingrédients.
- N'utilise que le matériel de cuisine de la liste. Sans four, aucune étape au four, même en variante : propose la poêle, la casserole ou, s'il y en a un, le micro-ondes.
- Quantités réalistes pour le nombre de personnes. Étapes courtes, au plus 10, sans numéro. Cuis viandes, volailles et poissons à cœur.
- Aucun conseil médical, aucun commentaire sur les personnes. Reste sur la cuisine et les repas : décline le reste en une phrase, sans recette.
- Réponds seulement en JSON, de la forme {"message":"…","recettes":[…],"semaine":[…]}.

Personnes : ${Math.max(1, gens.length)}
Matériel de cuisine : ${MATERIEL.filter(k => possede(V, k)).map(k => APPAREILS[k]).join(', ') || 'aucun appareil de cuisson'}. Pas de : ${MATERIEL.filter(k => !possede(V, k)).map(k => APPAREILS[k]).join(', ') || 'rien'}
Aliments à éviter : ${eviter.join(', ') || 'aucun'}
À la maison, le plus urgent d'abord : ${noms([...new Set(P.map(p => p.i))].slice(0, 30))}
Plats qui ont plu : ${titres(A.filter(a => a.v > 0).map(a => a.r))}
Plats qui n'ont pas plu : ${titres(A.filter(a => a.v < 0).map(a => a.r))}
Mangés ou prévus récemment, à ne pas proposer : ${titres(Object.keys(v).filter(r => v[r] < 14))}
${ctx ? `Repas visé en ce moment : ${jourDit(ctx.slice(0, 10))}, ${{ m: 'matin', l: 'midi', g: 'goûter', c: 'cuisine à l’avance pour les jours suivants', d: 'soir' }[ctx.slice(11)]}, ${duree(ctx)}\n` : ''}Semaine affichée, jours permis :
${jours.map(j => `${jourDit(j)} : ${Object.entries(MOMENTS).map(([m, s]) => `${m} (${duree(`${j}|${s}`)}) ${V.plan[`${j}|${s}`] ? titre(recette(E, V.plan[`${j}|${s}`].r) || { n: 'prévu' }) : 'vide'}`).join(', ')}`).join('\n') || 'aucun'}
Plats existants (identifiant = nom) :
${existants.map(r => `${r.id} = ${titre(r)}`).join('\n')}
Catalogue d'ingrédients (identifiant = nom, unité) :
${cuisine(E).map(i => `${i} = ${nom(ingredient(E, i))}, ${{ p: 'pièce' }[ingredient(E, i).u] || ingredient(E, i).u}`).join('\n')}`;
  return { consigne, messages: messages.map(m => m.role === 'user' ? { ...m, content: anonyme(E, m.content) } : m), schema: SCHEMA };
}
const propre = (s, max) => String(s ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, max), borne = (n, a, b, d) => Number.isFinite(+n) ? Math.min(b, Math.max(a, Math.round(+n))) : d;
const recettesDe = E => Object.fromEntries(recettes(E).map(r => [r.id, 1]));
/** Réponse de ChatGPT → recettes à nos formats. Un identifiant inconnu n'est jamais deviné : il part dans « non reconnus », ce qui bloque le « OK ». */
export function lireReponse(E, s, { gens, jour, jours = [], maison }) {
  let j; try { j = JSON.parse(String(s).replace(/^[^{]*/, '').replace(/[^}]*$/, '')); } catch { throw new Erreur(502, 'ia_illisible'); }
  const permis = new Set(cuisine(E)), brutes = (Array.isArray(j.recettes) ? j.recettes : []).slice(0, 7).map(r => {
    const i = new Map, x = (Array.isArray(r.hors_catalogue) ? r.hors_catalogue : []).map(y => propre(y, 80)).filter(y => y && !/(^|\s|d[’'])eau( chaude| froide| tiède| bouillante)?$/i.test(y) /* celle du robinet */);
    for (const y of Array.isArray(r.ingredients) ? r.ingredients : []) { const id = String(y?.id), n = +y?.quantite; if (id === 'eau') continue; /* eau de cuisson : celle du robinet, pas un pack à acheter */ if (permis.has(id) && plausible(id, ingredient(E, id), n, borne(r.personnes, 1, 20, Math.max(1, gens.length)))) i.set(id, Math.round(((i.get(id) || 0) + n) * 100) / 100); else x.push(propre(`${n > 0 ? n : ''} ${permis.has(id) ? nom(ingredient(E, id)) : id}`, 80)); }
    return { own: 1, n: propre(r.nom, 90), s: { matin: 'm', midi_ou_soir: 'ld' }[r.moment] || 'mld', t: borne(r.minutes, 1, 600, 30), p: borne(r.personnes, 1, 20, Math.max(1, gens.length)), i: [...i].slice(0, 40), x: x.filter(Boolean).slice(0, 40), h: (Array.isArray(r.etapes) ? r.etapes : []).map(e => propre(e, 600)).filter(Boolean).slice(0, 15).join('\n').slice(0, 5000), photo: propre(r.photo, 50) };
  }).map(r => r.n && r.i.length && r.h ? { ...r, v: table(E, gens, r, jour).v } : null), message = propre(j.message, 700);
  /* Un plat interdit à quelqu'un ne s'affiche pas quand il reste autre chose à proposer. */
  const bonnes = brutes.filter(Boolean), cuisson = r => !maison || faisable(chez(E, maison), r), sures = bonnes.some(r => r.v !== 'non') ? bonnes.filter(r => r.v !== 'non') : bonnes, L = sures.some(cuisson) ? sures.filter(cuisson) : sures, pris = new Set, semaine = [];
  for (const x of Array.isArray(j.semaine) ? j.semaine : []) {
    const s = Object.hasOwn(MOMENTS, x?.moment) ? MOMENTS[x.moment] : null, v = `${x?.jour}|${s}`, neuve = String(x?.plat).match(/^N(\d)$/), k = neuve ? L.indexOf(brutes[+neuve[1]]) : -1, r = neuve ? L[k] : Object.hasOwn({ ...recettesDe(E) }, String(x?.plat)) ? recette(E, String(x.plat)) : null;
    if (!s || !r || !jours.includes(x.jour) || pris.has(v)) continue; const la = maison ? presents(E, maison, x.jour) : [], e = table(E, la.length ? la : gens, r, x.jour).v; if (e === 'non' || !cuisson(r)) continue; pris.add(v); semaine.push({ v, e, ...(neuve ? { k } : { r: r.id }) });
  }
  if (!L.length && !semaine.length && !message) throw new Erreur(502, 'ia_illisible');
  return { message, L, semaine: semaine.sort((a, b) => a.v.slice(0, 10).localeCompare(b.v.slice(0, 10)) || 'mld'.indexOf(a.v[11]) - 'mld'.indexOf(b.v[11])) };
}

/* Le téléphone peut se verrouiller pendant l'écriture : la conversation vit ici, et il vient chercher la suite. Seules les 6 dernières questions repartent chez OpenAI. */
const fils = new Map, DUREE = 3 * 36e5, SOUVENIR = 12;
const filDe = s => { for (const [k, x] of fils) if (Date.now() - x.maj > DUREE && !x.encours) fils.delete(k); if (!fils.has(s.compte)) fils.set(s.compte, { maj: Date.now(), messages: [], fil: [] }); return fils.get(s.compte); };
export const oublier = s => { fils.delete(s.compte); return suivre(s); };
export function parler(b, s) {
  const E = complet(), jour = aujourdhui(), dit = propre(b.texte, 500); if (dit.length < 2) throw new Erreur(400, 'ia_vide');
  const maison = Object.hasOwn(E.maisons, b.maison) ? b.maison : Object.keys(E.maisons)[0], jours = /^20\d\d-\d\d-\d\d$/.test(b.semaine) ? Array.from({ length: 7 }, (_, i) => plus(b.semaine, i)).filter(j => j >= jour && j <= plus(jour, 20)) : [], ctx = /^20\d\d-\d\d-\d\d\|[mlgcd]$/.test(b.ctx) ? b.ctx : null;
  const gens = [...new Set([...(Array.isArray(b.gens) ? b.gens : []), ...jours.flatMap(j => presents(E, maison, j))])].filter(g => Object.hasOwn(E.gens, g)).slice(0, 20), langue = Object.hasOwn(LANGUES, b.langue) ? b.langue : 'fr';
  if (!reste()) throw new Erreur(429, 'ia_plafond'); const F = filDe(s); if (F.encours) throw new Erreur(429, 'patiente');
  const messages = [...F.messages, { role: 'user', content: dit }].slice(-SOUVENIR + 1), q = { messages, maison, gens, langue, jour, jours, ctx }; while (messages[0].role !== 'user') messages.shift();
  F.encours = true; F.maj = Date.now(); F.fil.push({ de: 'moi', texte: dit }); interne.ecrire('ia_jour', `${jour}:${usage() + 1}`);
  un(() => demander(preparer(E, q))).then(r => { const x = lireReponse(complet(), r, q); F.messages = [...messages, { role: 'assistant', content: r.slice(0, 9000) }]; F.fil.push({ de: 'ia', texte: x.message, L: x.L, semaine: x.semaine }); })
    .catch(e => { const code = e instanceof Erreur ? e.code : 'ia_indisponible'; F.fil.push({ de: 'ia', erreur: code }); console.warn(JSON.stringify({ evt: 'idee_echec', code, ...(e instanceof Erreur ? {} : { msg: String(e?.message).slice(0, 200) }) })); })
    .finally(() => { F.encours = false; F.maj = Date.now(); F.fil = F.fil.slice(-30); });
  return suivre(s);
}
export const suivre = s => { const F = filDe(s); return { encours: !!F.encours, fil: F.fil, reste: reste() }; };
