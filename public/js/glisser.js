/** Prendre un repas et le poser sur un autre : ils échangent leur place. À la souris on tire tout de suite ; au doigt on appuie un instant d'abord, pour que faire défiler l'écran reste possible. */
import { A } from './actions.js';
import { $ } from './outils.js';

const APPUI = 320, SEUIL = 7; let g = null, clicVole = 0;
/** Case sous le doigt : un repas, une case libre, ou le bouton d'un autre jour (même moment ce jour-là). */
const cible = (x, y) => { const e = document.elementFromPoint(x, y)?.closest('[data-g],[data-gj]'); if (!e || e.disabled) return null; const v = e.dataset.g || `${e.dataset.gj}|${g.v.slice(11)}`; return v === g.v ? null : { e, v }; };
function lever() {
  const b = g.e.getBoundingClientRect(), c = g.fantome = document.createElement('div'); c.className = 'fantome'; c.setAttribute('aria-hidden', 'true'); const im = g.e.querySelector('img'); if (im) c.append(Object.assign(document.createElement('img'), { src: im.src, alt: '' }));
  c.append(Object.assign(document.createElement('span'), { textContent: (g.e.querySelector('span:not(.nopic)') || g.e).textContent.trim().slice(0, 60) })); c.style.width = `${Math.min(b.width, 190)}px`; document.body.append(c); document.body.classList.add('glisse'); g.e.classList.add('leve'); navigator.vibrate?.(12); suivre();
}
function suivre() {
  g.fantome.style.transform = `translate(${g.x - 40}px,${g.y - 30}px)`; const c = cible(g.x, g.y); if (c?.e !== g.c?.e) { g.c?.e.classList.remove('cible'); c?.e.classList.add('cible'); } g.c = c;
}
/* Tenu une seconde contre le bord gauche ou droit, le repas passe à la semaine d'à côté. La case d'origine quitte l'écran redessiné mais reste dans la page : la retirer couperait le geste au doigt. */
function bord() {
  const b = $('main').getBoundingClientRect(), n = g.x < b.left + 26 ? -1 : g.x > b.right - 26 ? 1 : 0; if (!n || n !== g.bord) { g.bord = n; g.depuis = Date.now(); return; }
  if (Date.now() - g.depuis < 800) return; g.depuis = Date.now(); g.c?.e.classList.remove('cible'); g.c = null; const e = g.e; e.classList.add('partie'); document.body.append(e); A.tourner(n); navigator.vibrate?.(12); suivre();
}
/* Près du bord, l'écran défile tout seul pour atteindre les autres jours. */
function defiler() { if (!g?.fantome) return; bord(); const m = $('main'), b = m.getBoundingClientRect(), d = g.y < b.top + 60 ? -9 : g.y > b.bottom - 60 ? 9 : 0; if (d) { m.scrollTop += d; suivre(); } requestAnimationFrame(defiler); }
function fin(poser) {
  if (!g) return; clearTimeout(g.minuteur); const { fantome, e, c, v } = g; g = null; if (!fantome) return;
  fantome.remove(); e.classList.remove('leve'); if (e.classList.contains('partie')) e.remove(); c?.e.classList.remove('cible'); document.body.classList.remove('glisse'); clicVole = Date.now(); if (poser && c) A.echanger(`${v}>${c.v}`);
}
const commencer = () => { if (g && !g.fantome) { lever(); requestAnimationFrame(defiler); } };
document.addEventListener('pointerdown', ev => {
  const e = ev.target.closest('[data-g].plein'); if (!e || ev.button || !ev.isPrimary) return; fin(false);
  g = { e, v: e.dataset.g, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, souris: ev.pointerType === 'mouse', id: ev.pointerId }; if (!g.souris) g.minuteur = setTimeout(commencer, APPUI);
});
document.addEventListener('pointermove', ev => {
  if (!g || ev.pointerId !== g.id) return; g.x = ev.clientX; g.y = ev.clientY; if (g.fantome) return suivre();
  if (Math.hypot(g.x - g.x0, g.y - g.y0) > SEUIL) { if (g.souris) commencer(); else fin(false); }
});
document.addEventListener('pointerup', ev => { if (g && ev.pointerId === g.id) fin(true); });
document.addEventListener('pointercancel', () => fin(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape') fin(false); });
document.addEventListener('touchmove', e => { if (g?.fantome) e.preventDefault(); }, { passive: false });
document.addEventListener('dragstart', e => { if (e.target.closest?.('[data-g]')) e.preventDefault(); });
document.addEventListener('contextmenu', e => { if (e.target.closest?.('[data-g].plein') && (g || Date.now() - clicVole < 500)) e.preventDefault(); });
/* Le relâchement produit aussi un clic : il ne doit pas ouvrir la fiche du repas. */
document.addEventListener('click', e => { if (Date.now() - clicVole < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
