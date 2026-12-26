/**
 * « J'ai des pommes de terre » : retrouver les ingrédients dans ce que quelqu'un tape ou dicte, puis les recettes qui s'en servent.
 * Trois langues, singulier ou pluriel, et une petite faute tolérée (« bommes de terre »). Fonctions pures.
 */
import { ING, ingredient } from './ingredients.js';

const plat = s => String(s).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
const VIDES = new Set('j ai je tu il on nous vous de du des la le les l d un une et ou a au aux en avec sans mes ma mon nos notre pour dans il me reste finir faire quoi que qu est ce peux peut maison jour journee semaine aimerais voudrais veux plus encore i have some the my our and or with to of in at home left use up what can make week day ich habe wir haben noch und oder mit zu im der die das ein eine einen etwas was kann machen woche tag aufbrauchen'.split(' '));
const racine = m => m.length > 3 ? m.replace(/(es|en|s|x|n|e)$/, '') : m, cle = s => plat(s).split(' ').map(racine).join(' ');
/** Un seul caractère de différence. */
function proche(a, b) { if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; let x = a.length - 1, y = b.length - 1; while (x >= i && y >= i && a[x] === b[y]) { x--; y--; } return x - i < 1 && y - i < 1; }
const nomsDe = E => Object.entries({ ...ING, ...E.ings }).filter(([, g]) => g.rayon !== 'maison').flatMap(([id, g]) => [].concat(g.n).map(n => ({ id, k: cle(n) })));

/** Texte → { termes: [[ids]], mots: [ce qui n'est pas un aliment] }. Un terme peut désigner plusieurs aliments : « riz » vaut riz long ou riz à risotto. */
export function reconnus(E, texte) {
  /* « thé » sans son accent serait l'article anglais « the ». */
  const M = plat(String(texte).normalize('NFC').replace(/(^|\s)thés?(?=\s|$)/gi, '$1tea')).split(' ').filter(Boolean).slice(0, 40), K = M.map(racine), noms = nomsDe(E), termes = [], mots = [];
  for (let i = 0; i < M.length;) {
    let pris = 0, ids = [];
    for (let n = Math.min(5, M.length - i); n && !pris; n--) { const k = K.slice(i, i + n).join(' '); ids = noms.filter(x => x.k === k); if (!ids.length && n > 1 && k.length >= 8) ids = noms.filter(x => x.k.includes(' ') && proche(x.k, k)); if (ids.length && !(n === 1 && VIDES.has(M[i]))) pris = n; }
    /* Un mot seul : d'abord ce qui commence par lui (« lentilles »), sinon ce qui le contient (« haché »). « lait » a déjà été pris tel quel s'il existe. */
    if (pris === 1 || (!pris && !VIDES.has(M[i]) && M[i].length >= 3)) { const tete = noms.filter(x => x.k.split(' ')[0] === K[i]), dedans = tete.length ? tete : noms.filter(x => x.k.split(' ').includes(K[i])), loin = dedans.length || M[i].length < 6 ? dedans : noms.filter(x => proche(x.k, K[i])); if (!pris && loin.length) { ids = loin; pris = 1; } }
    if (pris) { termes.push([...new Set(ids.map(x => x.id))]); i += pris; } else { if (!VIDES.has(M[i])) mots.push(M[i]); i++; }
  }
  return { termes: termes.filter((L, i) => termes.findIndex(x => x.join() === L.join()) === i), mots };
}

/**
 * Recettes de R qui répondent à un texte et à des aliments touchés (`ids`). Celles qui servent le plus d'aliments demandés d'abord, puis un titre qui correspond et ce qu'elles en utilisent, puis `note`.
 * Rend [{ r, sert: [ids utilisés], n: nombre de demandes servies, sur }]. Rien de demandé : toutes les recettes, triées par `note`.
 */
export function chercherAvec(E, R, { texte = '', ids = [], note = () => 0 } = {}) {
  const { termes, mots } = reconnus(E, texte), T = [...ids.map(i => [i]), ...termes.filter(L => !L.some(i => ids.includes(i)))], k = plat(texte);
  /* Pour finir ses pommes de terre, un gratin passe avant un burger : part de l'aliment, comparée à la recette qui en met le plus par personne. */
  const part = (r, i) => (r.i.find(x => x[0] === i)?.[1] || 0) / r.p, max = {}; for (const i of new Set(T.flat())) max[i] = Math.max(...R.map(r => part(r, i)), 1e-9);
  return R.map(r => {
    const A = new Set(r.i.map(x => x[0])), titres = [].concat(r.n).map(plat), servis = T.filter(L => L.some(i => A.has(i))), titre = !!k && titres.some(n => n.includes(k)), partiel = mots.length > 0 && mots.every(m => titres.some(n => n.split(' ').some(y => y.startsWith(m))));
    /* Pendant la frappe (« pom ») aucun mot n'est encore complet : on accepte un début de nom d'aliment. */
    const debut = !T.length && k.length > 1 && r.i.some(([i]) => [].concat(ingredient(E, i)?.n || []).some(n => ` ${plat(n)}`.includes(` ${k}`)));
    return { r, sert: [...new Set(servis.flatMap(L => L.filter(i => A.has(i))))], n: servis.length, sur: T.length, titre, garde: (!k && !ids.length) || (ids.length ? servis.length > 0 : servis.length > 0 || titre || partiel || debut), pts: servis.length * 10 + (titre ? 4 : 0) + (partiel ? 6 : 0) + 6 * Math.max(0, ...T.flat().map(i => part(r, i) / max[i])) + Math.max(-3, Math.min(3, note(r))) };
  }).filter(x => x.garde).sort((a, b) => b.pts - a.pts || (a.r.id < b.r.id ? -1 : 1));
}
/** Ce qu'on a à la maison, le plus pressé d'abord : sert de raccourcis au-dessus de la recherche. V = état d'une maison. */
export function aFinir(V, auj, n = 12) { const m = {}; for (const p of Object.values(V.pan)) if (p.q > 0 && p.exp >= auj && !(p.de > auj) && ingredient(V, p.i) && ingredient(V, p.i).rayon !== 'maison') { const x = p.gel ? '9999' : p.exp; if (!m[p.i] || x < m[p.i]) m[p.i] = x; } return Object.entries(m).sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[0] < b[0] ? -1 : 1).slice(0, n).map(x => x[0]); }
