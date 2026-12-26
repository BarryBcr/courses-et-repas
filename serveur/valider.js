/** Contrôle de chaque valeur écrite dans l'état partagé : forme, bornes, longueur. Seuls les champs connus sont gardés. */
import { MATERIEL } from '../partage/materiel.js';
import { RECETTES } from '../partage/recettes.js';
import { estDate } from '../partage/dates.js';
import { ING, RAYONS } from '../partage/ingredients.js';
import { FAMILLES } from '../partage/regimes.js';
import { HEURES } from '../partage/rythme.js';
import { Erreur } from './http.js';

const non = () => { throw new Erreur(400, 'valeur_refusee'); };
const nb = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : non();
const txt = (v, max, vide) => typeof v === 'string' && v.length <= max && (vide || v.trim()) && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v) ? v : non();
const jour = v => estDate(v) ? v : non(), un = v => v === 1 ? 1 : non();
const INTERNE = /(^|~|\|)(__proto__|constructor|prototype)$/, liste = (L, max, f) => Array.isArray(L) && L.length <= max ? L.map(f) : non();
const ID = /^[\w-]{1,40}$/, id = v => typeof v === 'string' && ID.test(v) ? v : non();
const opt = (o, k, f) => o[k] === undefined || o[k] === null ? {} : { [k]: f(o[k]) };
/* Les clés propres à une maison portent son identifiant : « maison~clé ». */
const cles = { id: ID, chez: /^[\w-]{1,20}~[\w-]{1,40}$/, planning: /^[\w-]{1,20}~20\d\d-\d\d-\d\d\|[mlgcd]$/, semaine: /^[\w-]{1,20}~20\d\d-\d\d-\d\d\|[\w-]{1,40}$/, prix: /^[\w-]{1,40}\|[\w-]{1,40}$/ };
export const COL = {
  plan: [cles.planning, v => ({ r: id(v.r), ...opt(v, 'p', x => nb(x, 1, 20)), ...opt(v, 'de', x => /^20\d\d-\d\d-\d\d\|[mlgcd]$/.test(x) ? x : non()), ...opt(v, 'gel', un) })],
  equip: [new RegExp(`^[\\w-]{1,20}~(${MATERIEL.join('|')})$`), v => [1, 2].includes(v) ? v : non()],
  rythme: [/^[\w-]{1,20}~((20\d\d-\d\d-\d\d|[0-6])\|[mlgcd]|presse|normal|garde|long|heure_[ld])$/, (v, k) => k.includes('~heure_') ? Number.isInteger(nb(v, ...HEURES[k.split('~')[1]])) ? v : non() : /\|/.test(k) ? [1, 2, 3].includes(v) ? v : non() : Number.isInteger(nb(v, k.endsWith('garde') ? 0 : 5, k.endsWith('garde') ? 7 : k.endsWith('long') ? 600 : 240)) ? v : non()],
  fixe: [cles.chez, v => ({ q: nb(v.q, .01, 1e5), ...opt(v, 'd', jour) })], jete: [cles.chez, v => ({ d: jour(v.d), i: id(v.i), q: nb(v.q, .01, 1e6), ...opt(v, 'v', x => nb(x, 0, 1e4)) })],
  mini: [cles.chez, v => nb(v, .01, 1e5)], cuit: [cles.planning, id], fait: [cles.planning, v => ({ r: id(v.r), e: [1, 2, 3].includes(v.e) ? v.e : non() })], verif: [cles.chez, v => ({ d: jour(v.d), ...opt(v, 'q', x => nb(x, 0, 1e6)) })],
  pan: [cles.chez, v => ({ i: id(v.i), q: nb(v.q, 0, 1e6), exp: jour(v.exp), ...opt(v, 'de', jour), ...opt(v, 'gel', un) })],
  hist: [cles.id, v => ({ d: jour(v.d), v: nb(v.v, 0, 1e5), s: txt(v.s, 60, 1), ...opt(v, 'm', id) })],
  recs: [cles.id, v => ({ ...(v.de === undefined ? {} : { de: RECETTES.some(r => r.id === v.de) ? v.de : non() }), ...(v.de && v.n === undefined ? {} : { n: txt(v.n, 90) }), s: ['', 'm', 'ld', 'mld'].includes(v.s) ? v.s : non(), p: nb(v.p, 1, 20), t: nb(v.t, 1, 600), ...(v.de && v.h === undefined ? {} : { h: txt(v.h ?? '', 5000, 1) }),
    i: Array.isArray(v.i) && v.i.length && v.i.length <= 40 ? v.i.map(x => [id(x[0]), nb(x[1], .01, 1e5)]) : non(), ...opt(v, 'img', x => /^\/(photos\/[a-f0-9]{32}|img\/[a-z]{1,20})\.jpg$/.test(x) ? x : non()), ...opt(v, 'x', L => liste(L, 40, y => txt(y, 80))), ...opt(v, 'sans', L => liste(L, 20, id)), ...opt(v, 'cr', x => txt(x, 200)), ...opt(v, 'src', id), ...opt(v, 'o', x => Object.fromEntries(Object.entries(x).slice(0, 40).map(([k, y]) => [id(k), txt(y, 80)]))), ...opt(v, 'url', x => /^https:\/\/[\w.-]+\/[^\s"'<>]*$/.test(x) ? txt(x, 300) : non()), ...opt(v, 'pays', x => /^[A-Z]{2}$/.test(x) ? x : non()) })],
  ings: [cles.id, v => ({ n: txt(v.n, 60), rayon: RAYONS.includes(v.rayon) ? v.rayon : non(), u: ['g', 'ml', 'p'].includes(v.u) ? v.u : non(), paquet: nb(v.paquet, .01, 1e5), garde: nb(v.garde, 0, 3650), gel: nb(v.gel ?? 0, 0, 720), pp: 0, ...opt(v, 'al', L => liste(L, 20, f => FAMILLES[f] ? f : non())) })],
  like: [cles.id, v => nb(v, -1, 1)], extra: [cles.chez, v => nb(v, .01, 1e5)],
  mag: [cles.chez, v => ({ n: txt(v.n, 60), a: txt(v.a ?? '', 80, 1), lat: nb(v.lat, -90, 90), lon: nb(v.lon, -180, 180), pays: ['FR', 'DE'].includes(v.pays) ? v.pays : non(), ...opt(v, 'm', x => txt(x, 40, 1)), ...opt(v, 'own', un) })],
  adj: [cles.semaine, v => nb(v, -99, 99)], skip: [cles.semaine, un], cart: [cles.semaine, un], geler: [cles.semaine, v => v === 2 ? 2 : un(v)],
  prix: [cles.prix, v => ({ p: nb(v.p, .01, 1e4), k: nb(v.k, .01, 1e5), d: jour(v.d), w: ['auto', 'main', 'ticket'].includes(v.w) ? v.w : non(), ...opt(v, 'n', x => txt(x, 120, 1)) })],
  manque: [cles.prix, v => ({ d: jour(v.d), w: ['auto', 'main'].includes(v.w) ? v.w : non() })],
  achat: [cles.chez, id],
  foyer: [cles.chez, v => ({ j: nb(v.j, 1, 730), d: jour(v.d) })],
  maisons: [/^[\w-]{1,20}$/, v => ({ n: txt(v.n, 40), ...opt(v, 'l', l => ({ n: txt(l.n, 60), lat: nb(l.lat, -90, 90), lon: nb(l.lon, -180, 180), pays: ['FR', 'DE'].includes(l.pays) ? l.pays : non() })) })],
  gens: [/^[\w-]{1,20}$/, v => ({ n: txt(v.n, 30), ...opt(v, 'm', id) })],
  presence: [/^[\w-]{1,20}\|20\d\d-\d\d-\d\d$/, id],
  situations: [cles.id, v => ({ n: txt(v.n, 40), g: Object.fromEntries(liste(Object.entries(v.g || non()), 20, ([a, b]) => INTERNE.test(a) ? non() : [id(a), id(b)])) })],
  regime: [/^[\w-]{1,20}\|[\w-]{1,40}$/, v => ({ v: [0, 1, 2].includes(v.v) ? v.v : non(), ...opt(v, 'j', jour), ...opt(v, 'pour', L => liste(L, 120, id)), ...opt(v, 's', x => txt(x, 20)) })],
  avis: [/^[\w-]{1,20}\|20\d\d-\d\d-\d\d\|[mlgd]$/, v => ({ ...opt(v, 'r', id), n: txt(v.n, 90), v: [1, 2, 3, 4].includes(v.v) ? v.v : non(), ...opt(v, 'c', x => txt(x, 300)) })],
  reg: [/^(bud)$/, v => nb(v, 1, 1e5)], choix: [/^[\w-]{1,20}\|[\w-]{1,40}$/, v => ({ id: txt(v.id, 60), n: txt(v.n, 120), ...opt(v, 'l', x => x ? 1 : non()) })],
};
/** Rend [collection, clé, valeur nettoyée ou null]. Les noms d'objet internes (__proto__…) ne passent pas. */
export function operation(op) {
  if (!Array.isArray(op) || !Object.hasOwn(COL, op[0])) non();
  const [c, k, v] = op, [cle, f] = COL[c];
  if (typeof k !== 'string' || !cle.test(k) || INTERNE.test(k)) non();
  if (v === null) return [c, k, null];
  if (['plan', 'fait', 'pan', 'hist', 'recs', 'ings', 'mag', 'prix', 'manque', 'foyer', 'choix', 'maisons', 'gens', 'situations', 'regime', 'avis'].includes(c) && (typeof v !== 'object' || Array.isArray(v))) non();
  if (c === 'ings' && Object.hasOwn(ING, k)) non();
  return [c, k, f(v, k)];
}
