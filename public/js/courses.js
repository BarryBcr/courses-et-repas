/**
 * « Je fais mes courses » : un vrai moment, avec un début et une fin. On part de la liste des repas, on ajoute ses envies au passage,
 * on coche, puis on termine avec le ticket ou le total payé. L'état du moment vit sur CE téléphone ; la liste et les coches restent partagées.
 */
import * as C from '/partage/calcul.js';
import { memeNom } from '/partage/hors-liste.js';
import { ING } from '/partage/ingredients.js';
import { A, jouer, libre, redessiner } from './actions.js';
import { V, calc, filtre, panier } from './ecrans.js';
import { D, S, saisir } from './fenetres.js';
import { changer } from './moment.js';
import { E, P, auj, garderPref, maison, nouvelId, seance } from './noyau.js';
import { $, DEC, ERRZ, G, bouton, cap, champ, courant, dt, dp, esc, eur, fenetre, gn, ic, mal, nm, plat, t } from './outils.js';

const ENVIES = [['Chips', 'Crisps', 'Chips'], ['Chocolat', 'Chocolate', 'Schokolade'], ['Biscuits', 'Biscuits', 'Kekse'], ['Glace', 'Ice cream', 'Eis'], ['Soda', 'Soda', 'Limo'], ['Bonbons', 'Sweets', 'Süßigkeiten'], ['Noix', 'Nuts', 'Nüsse']];
/** Envies proposées : nos articles libres d'avant d'abord, puis quelques classiques. Jamais ce qui est déjà dans la liste. */
function envies() {
  const { buy } = calc(), vus = new Set(Object.keys(buy).map(i => plat(gn(i)))), L = [];
  for (const n of [...Object.values(E().ings).filter(g => g.rayon === 'other').map(g => nm(g.n)).reverse(), ...ENVIES.map(nm)]) { const k = plat(n); if (!vus.has(k)) { vus.add(k); L.push(n); } } return L.slice(0, 8);
}
V.courses = articles => {
  const c = courant(), p = panier(), b = C.budget(E(), auj()), reste = b.bud ? b.bud - b.depense - p.pris.v : null;
  return `<div class="tete"><span><b>${cap(dt(auj(), { weekday: 'long', day: 'numeric', month: 'long' }))}</b><small>${c ? esc(c.n) : t('noStores')}</small></span><button class="link" data-a="quittercourses">${t('leaveTrip')}</button></div>${p.n ? V.avancement() : ''}${reste === null ? '' : `<p class="hint">${reste >= 0 ? `${t('cmpLeft')}${dp()}${eur(reste)}` : `<span class="w">${t('cmpOver')} ${eur(-reste)}</span>`}</p>`}
  <div class="srch esp envie">${ic('plus')}<input id="envie" autocomplete="off" maxlength="60" enterkeyhint="done" aria-label="${t('treat')}" placeholder="${t('treat')}"><button class="link" data-a="envie">${t('addShort')}</button></div><div class="chips">${envies().map(n => `<button data-a="envie" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>
  ${V.regler()}${p.n ? articles : `<p class="hint">${t('emptyList')}</p>`}<div class="btns">${bouton('done', t('finishTrip'), { i: 'check', alt: p.nb ? 0 : 1 })}</div>`;
};
/** « lait » → Lait demi-écrémé, « oeufs » → Œufs : le nom exact, sinon un seul mot par lequel un article commence (« lait » n'est pas « lait de coco »). « Chocolat au lait » reste une envie. */
const compose = i => /\sde\s|\sd['’]/.test(ING[i].n[0]);
function trouver(s) {
  const id = memeNom(E(), s); if (id) return id; const k = plat(s).replace(/s$/, ''); if (/\s/.test(k) || k.length < 3) return null;
  return Object.keys(ING).filter(i => [].concat(ING[i].n).some(n => plat(n).split(/\s/)[0].replace(/s$/, '') === k)).sort((a, b) => compose(a) - compose(b) || gn(a).length - gn(b).length)[0] || null;
}
/** Article ajouté sur le moment : reconnu s'il existe déjà, sinon créé tel quel. Il entre dans la même liste, donc dans le total, le prix et le ticket. */
function ajouter(nom) {
  const s = nom.replace(/\s+/g, ' ').trim(); if (!s) return; const ops = []; let id = trouver(s); if (!id) { const [i, o] = libre(s); id = i; ops.push(o); }
  jouer([...ops, ['skip', `${seance().cle}|${id}`, null], ['extra', id, (E().extra[id] || 0) + (ops.length ? 1 : G(id).rayon === 'other' ? 1 : G(id).paquet)]], `${t('added')}${dp()}${ops.length ? s : gn(id)}`);
}
D.fin = () => {
  const c = courant(), f = filtre(), { buy } = calc(), cle = seance().cle, pris = Object.keys(buy).filter(i => E().cart[`${cle}|${i}`] && (!f || C.magasinDe(E(), i, c?.id) === f)), R = C.repartir(E(), Object.fromEntries(pris.map(i => [i, buy[i]])), c?.id), L = Object.keys(R), reste = Object.keys(buy).length - pris.length;
  saisir({ fin: L }); const somme = m => { const x = C.total(E(), m, R[m], cle); return x.v ? x.v : ''; };
  fenetre(t('finishTrip'), pris.length ? `<p class="txt">${pris.length} ${t(pris.length > 1 ? 'itemsTaken' : 'itemTaken')}${reste ? ` ${reste} ${t('stayOn')}` : ''}</p>
  ${L.map((m, k) => champ(`${t('paidAt')} ${esc(E().mag[m]?.n || t('store'))} (€)`, `paye${k}`, somme(m), DEC)).join('')}<p class="hint">${t(L.some(m => somme(m)) ? 'paidNote' : 'paidEmpty')}</p>${ERRZ}<div class="btns">${bouton('finticket', t('finishTicket'), { i: 'receipt' })}${bouton('finsimple', t('finishPlain'), { alt: 1 })}</div>` : `<p class="txt">${t('nothingTaken')}</p><div class="btns">${bouton('ticketseul', t('scanTicket'), { i: 'receipt' })}${bouton('quittercourses', t('leaveTrip'), { alt: 1 })}</div>`);
};
/** Range les articles cochés et note la dépense. Retient ce qui vient d'être rangé : le ticket lu ensuite corrige cette dépense au lieu d'en créer une deuxième. */
function terminer() {
  const paye = {}; for (const [k, m] of S.fin.entries()) { const s = $(`paye${k}`).value.trim(), v = parseFloat(s.replace(',', '.')); if (s && !(v >= 0 && v < 1e5)) { mal('bad'); return false; } if (s) paye[m] = v; }
  const c = courant(), ops = C.terminer(E(), { sem: seance(), auj: auj(), mag: c?.id, nomMag: c?.n || '', seul: filtre(), paye, nouvelId });
  P.rangees = { d: auj(), m: maison(), lots: ops.filter(o => o[0] === 'pan').map(o => o[1]), hist: ops.filter(o => o[0] === 'hist').map(o => o[1]), ids: ops.filter(o => o[0] === 'cart').map(o => o[1].split('|')[1]) }; changer(null); jouer(ops, t('moved')); return true;
}
Object.assign(A, {
  partir() { changer({ d: auj() }); P.tab = 'list'; garderPref(); redessiner(); }, quittercourses() { changer(null); if ($('dlg').open) $('dlg').close(); redessiner(); },
  envie(v) { const s = v || $('envie').value; if (s.trim()) ajouter(s); if (!v) $('envie')?.focus(); },
  done: () => D.fin(), finsimple() { terminer(); }, ticketseul() { changer(null); $('dlg').close(); redessiner(); A.ticket(); },
  /* Le choix de la photo doit s'ouvrir dans le même appui : Safari le refuse après une attente. */
  finticket() { if (terminer()) A.ticket(); },
});
