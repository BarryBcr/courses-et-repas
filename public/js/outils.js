/** Mise en forme et morceaux d'interface partagés par les écrans et les fenêtres. Toute donnée passe par esc() avant affichage. */
import { ING, prixDe } from '/partage/calcul.js';
import { ecart, versDate } from '/partage/dates.js';
import { enseigne } from '/partage/enseignes.js';
import { ingredient } from '/partage/ingredients.js';
import { N, P, auj, lieu, maison, vueDe } from './noyau.js';
import { ERR, T } from './textes.js';

export const LANGS = ['fr', 'en', 'de'], LOC = { fr: 'fr-FR', en: 'en-GB', de: 'de-DE' };
export const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const li = () => LANGS.indexOf(P.lang);
/* Apostrophe typographique et espaces insécables partout, sans devoir y penser dans les textes. */
const apo = s => s.replace(/'/g, '’').replace(/ ([»?!:;])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
export const t = k => apo(T[k][li()]), nm = a => apo(typeof a === 'string' ? a : a[li()]), erreur = e => (ERR[e?.code] || ERR.autre)[li()];
export const G = id => ingredient(N.E, id), gn = id => G(id) ? nm(G(id).n) : '?';
/** « 25 min », « 1 h 30 », « 4 h » : personne ne lit 240 minutes. */
export const tempsDit = n => n < 90 ? `${n} ${t('min')}` : `${Math.floor(n / 60)} h${n % 60 ? ` ${String(n % 60).padStart(2, '0')}` : ''}`;
export const eur = (n, rond) => new Intl.NumberFormat(LOC[P.lang], { style: 'currency', currency: 'EUR', maximumFractionDigits: rond ? 0 : 2, minimumFractionDigits: rond ? 0 : 2 }).format(n);
export const num = n => new Intl.NumberFormat(LOC[P.lang], { maximumFractionDigits: n < 10 ? 1 : 0 }).format(n);
export const dt = (s, o) => new Intl.DateTimeFormat(LOC[P.lang], o).format(versDate(s)), cap = s => s[0].toUpperCase() + s.slice(1);
/** Deux-points : précédé d'une espace en français seulement. Nom d'aliment au milieu d'une phrase : l'allemand garde sa majuscule. */
export const dp = () => P.lang === 'fr' ? '\u00a0: ' : ': ', bas = s => P.lang === 'de' ? s : s.toLowerCase();
export const jm = s => dt(s, { day: 'numeric', month: 'long' });
export const unite = u => u === 'p' ? t('piece') : u;
export const q = (n, u) => u === 'p' ? `${num(Math.ceil(n * 10 - .001) / 10)} ${t('piece')}${n > 1 && P.lang !== 'de' ? 's' : ''}` : n >= 1000 ? `${new Intl.NumberFormat(LOC[P.lang], { maximumFractionDigits: 2 }).format(n / 1000)} ${u === 'g' ? 'kg' : 'L'}` : `${num(Math.ceil(n - .001))} ${u}`;
export const rel = d => { const n = ecart(auj(), d); return n === 0 ? t('today') : n === 1 ? t('tomorrow') : cap(dt(d, { weekday: 'long', day: 'numeric', month: 'short' })); };
export const nombre = id => parseFloat(String($(id)?.value).replace(/\s/g, '').replace(',', '.'));
export const ic = (n, plein) => `<i class="ph${plein ? '-fill' : ''} ph-${n}" aria-hidden="true"></i>`;

export const photo = (r, c = '') => r.img || !(r.own || r.sansPhoto) ? `<img class="pic ${c}" src="${esc(r.img || `/img/${r.id}.jpg`)}" alt="" loading="lazy">` : `<span class="pic nopic ${c}">${ic('cooking-pot')}</span>`;
export const coeur = r => N.E.like[r.id] > 0 ? ` ${ic('heart', 1)}` : '';
export const logo = m => { const l = m && enseigne(m).logo; return `<span class="logo">${l ? `<img src="/logos/${l}.svg" alt="">` : ic('storefront')}</span>`; };
export const titre = (h, a, l) => `<div class="top"><h2>${h}</h2>${a ? `<button class="link" data-a="${a}">${l}</button>` : ''}</div>`;
export const chips = (a, o, v) => `<div class="chips">${o.map(([k, l]) => `<button data-a="${a}" data-v="${k}" aria-pressed="${k === v}">${l}</button>`).join('')}</div>`;
export const seg = (a, o, v) => `<div class="seg">${o.map(([k, l]) => `<button data-a="${a}" data-v="${k}" aria-pressed="${k === v}">${l}</button>`).join('')}</div>`;
export const cherche = (k, v) => `<div class="srch">${ic('magnifying-glass')}<input id="q" type="search" value="${esc(v)}" placeholder="${t(k)}" aria-label="${t(k)}" autocomplete="off"></div>`;
export const vide = (i, s) => `<div class="empty">${ic(i)}<p>${s}</p></div>`;
export const bouton = (a, l, { i, v, alt, id } = {}) => `<button class="btn${alt ? ' alt' : ''}" data-a="${a}"${v !== undefined ? ` data-v="${esc(v)}"` : ''}${id ? ` id="${id}"` : ''}>${i ? ic(i) : ''}<span>${l}</span></button>`;
export const champ = (l, id, v = '', x = '') => `<label class="fld">${l}<input id="${id}" value="${esc(v)}" ${x}></label>`, DEC = 'inputmode="decimal" autocomplete="off"';
/** Lien vers la page d'où vient la recette : on peut toujours comparer avec l'original. */
export const origineRecette = r => r.url ? `. <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${t('original')} (${esc(new URL(r.url).hostname.replace(/^www\./, ''))})</a>` : '';
/* Une valeur absente des choix s'affiche « ? », jamais comme le premier de la liste : le navigateur le ferait en silence. */
export const choix = (l, id, o, v) => `<label class="fld">${l}<select id="${id}">${v !== undefined && v !== '' && !o.some(([k]) => String(k) === String(v)) ? '<option value="" selected>?</option>' : ''}${o.map(([k, x]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`;
export const pas = (l, v, a) => `<div class="step">${l}<div><button data-a="${a}" data-v="-1" aria-label="${l} -1">${ic('minus')}</button><output>${v}</output><button data-a="${a}" data-v="1" aria-label="${l} +1">${ic('plus')}</button></div></div>`;
export const ERRZ = '<p class="err" id="err" role="alert"></p>', mal = k => { $('err').textContent = T[k] ? t(k) : k; };
/** Options d'ingrédients triées dans la langue. maison = seulement les produits de la maison, ou seulement la cuisine. */
export const options = (maison = null) => Object.keys({ ...ING, ...N.E.ings }).filter(i => maison === null || (G(i).rayon === 'maison') === maison).sort((a, b) => gn(a).localeCompare(gn(b), P.lang)).map(i => [i, `${gn(i)} (${unite(G(i).u)})`]);

/* ---------- magasins du couple ---------- */
const loin = (m, l = lieu()) => l ? Math.hypot((m.lat - l.lat) * 111, (m.lon - l.lon) * 111 * Math.cos(m.lat * Math.PI / 180)) : 0;
/** Magasins d'une maison, les plus proches d'abord. */
export const miens = (m = maison()) => Object.entries(vueDe(m).mag).map(([id, x]) => ({ ...x, id })).sort((a, b) => loin(a, lieu(m)) - loin(b, lieu(m)));
export const cleLieu = () => { const l = lieu(); return l ? `${l.lat.toFixed(3)},${l.lon.toFixed(3)}` : ''; };
export const courant = (m = maison()) => { const L = miens(m); return L.find(x => x.id === P.mag[m]) || L[0] || null; };
export const prixAuto = m => !!(m && enseigne(m).auto), etatPrix = m => prixAuto(m) ? `<small class="auto">${t('fAuto')}</small>` : `<small>${t('fMan')}</small>`;
export const distance = m => num(m.km ?? loin(m));
export const origine = p => `${t({ auto: 'wAuto', main: 'wMain', ticket: 'wTicket' }[p.w])} ${jm(p.d)}`;
export const vieux = (m, id) => { const p = prixDe(N.E, m.id, id); return !p || ecart(p.d, auj()) >= (p.w === 'auto' ? 7 : 60); };
/** Pour la recherche automatique : un prix trouvé vaut 30 jours, afin de ne pas repayer la même réponse. */
export const perime = (m, id) => { const p = prixDe(N.E, m.id, id); return !p || ecart(p.d, auj()) >= (p.w === 'auto' ? 30 : 60); };
/** Pour chercher un nom sans tenir compte des accents ni des majuscules. */
export const plat = s => String(s).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').trim();

/* Largeurs et hauteurs variables : posées par script, car la page interdit les styles écrits dans le HTML. */
export const poserTailles = z => { for (const e of z.querySelectorAll('[data-l]')) e.style.width = `${e.dataset.l}%`; for (const e of z.querySelectorAll('[data-h]')) e.style.height = `${e.dataset.h}px`; };
/** Fenêtre du bas. Elle garde sa position quand on la redessine. */
export function fenetre(h, corps, garde) { const d = $('dlg'), y = garde ? d.scrollTop : 0; $('din').innerHTML = `<div class="hd"><h2 id="dt">${h}</h2><button class="x" data-a="close" aria-label="${t('close')}">${ic('x')}</button></div>${corps}`; poserTailles($('din')); if (!d.open) d.showModal(); d.scrollTop = y; }
export const fermer = () => $('dlg').open && $('dlg').close();
let minuterie, annulation = null;
export const annuler = () => { const f = annulation; annulation = null; $('toast').classList.remove('on'); f?.(); };
export function toast(s, f) { annulation = f || null; $('toast').innerHTML = `<span>${esc(s)}</span>${f ? `<button data-a="undo">${t('undo')}</button>` : ''}`; $('toast').classList.add('on'); clearTimeout(minuterie); minuterie = setTimeout(() => { $('toast').classList.remove('on'); annulation = null; }, f ? 6000 : 3000); }
