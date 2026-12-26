/** Ajouter n'importe quoi à la liste, toujours en haut de l'écran : une envie, un aliment, ou un produit pour la maison (lessive, papier toilette, ampoules…). */
import { ING } from '/partage/ingredients.js';
import { menager, trouverArticle } from '/partage/articles.js';
import { A, jouer, libre, redessiner } from './actions.js';
import { F, V, calc } from './ecrans.js';
import { E, seance } from './noyau.js';
import { $, G, dp, esc, gn, ic, nm, plat, seg, t } from './outils.js';

const ENVIES = [['Chips', 'Crisps', 'Chips'], ['Chocolat', 'Chocolate', 'Schokolade'], ['Biscuits', 'Biscuits', 'Kekse'], ['Glace', 'Ice cream', 'Eis'], ['Soda', 'Soda', 'Limo'], ['Bonbons', 'Sweets', 'Süßigkeiten'], ['Noix', 'Nuts', 'Nüsse']];
/** Raccourcis : ce qu'on a déjà ajouté nous-mêmes d'abord, puis les classiques. Jamais ce qui est déjà dans la liste. */
function raccourcis(maison) {
  const { buy } = calc(), vus = new Set(Object.keys(buy).map(i => plat(gn(i)))), L = [], nous = Object.values(E().ings).filter(g => g.rayon === (maison ? 'maison' : 'other')).map(g => nm(g.n)).reverse();
  for (const n of [...nous, ...(maison ? Object.keys(ING).filter(i => ING[i].rayon === 'maison').map(gn) : ENVIES.map(nm))]) { const k = plat(n); if (!vus.has(k)) { vus.add(k); L.push(n); } } return L.slice(0, maison ? 14 : 8);
}
V.ajout = () => {
  const maison = F.ajout === 'maison';
  return `<div class="srch envie">${ic('plus')}<input id="envie" autocomplete="off" maxlength="60" enterkeyhint="done" aria-label="${t('addAny')}" placeholder="${t('addAny')}"><button class="link" data-a="envie">${t('addShort')}</button></div><div class="esp">${seg('ajoutquoi', [['envies', t('tabTreats')], ['maison', t('tabHome')]], maison ? 'maison' : 'envies')}</div><div class="chips">${raccourcis(maison).map(n => `<button data-a="envie" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
};
/** Reconnu s'il existe déjà, sinon créé tel quel. Il entre dans la même liste, donc dans le total, le prix et le ticket. */
function ajouter(nom) {
  const s = nom.replace(/\s+/g, ' ').trim(); if (!s) return; const ops = []; let id = trouverArticle(E(), s);
  if (!id) { const maison = F.ajout === 'maison' || menager(s), [i, o] = maison ? libre(s, 'maison', 45) : libre(s); id = i; ops.push(o); }
  const g = ops.length ? ops[0][2] : G(id); jouer([...ops, ['skip', `${seance().cle}|${id}`, null], ['extra', id, (E().extra[id] || 0) + (['other', 'maison'].includes(g.rayon) ? 1 : g.paquet)]], `${t('added')}${dp()}${ops.length ? s : gn(id)}${g.rayon === 'maison' ? `, ${t('homeAisle')}` : ''}`);
}
Object.assign(A, { ajoutquoi(v) { F.ajout = v; redessiner(true); }, envie(v) { const s = v || $('envie').value; if (s.trim()) ajouter(s); if (!v) $('envie')?.focus(); } });
