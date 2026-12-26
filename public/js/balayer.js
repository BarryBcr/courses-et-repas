/** Glisser à gauche ou à droite dans la semaine, au doigt, au trackpad ou à la souris. Tenir un repas reste réservé à glisser.js : à la souris on part donc d'une case libre ou du fond. */
import { A } from './actions.js';

const SEUIL = 56; let g = null, vole = 0, elan = 0, somme = 0;
const zone = e => { const z = e.target.closest?.('.balaie'); return z && !e.target.closest('.hs,.chips,input,textarea,select') && !document.body.classList.contains('glisse') ? z : null; };
const suivre = (z, x) => { z.style.transform = x ? `translateX(${Math.sign(x) * Math.min(70, Math.abs(x) * .5)}px)` : ''; };
/** Tourne la page ; au bout, la page revient simplement à sa place. */
function tourner(z, n) { suivre(z, 0); if (A.tourner(n)) document.querySelector('.balaie')?.classList.add(n > 0 ? 'vient-droite' : 'vient-gauche'); }
const fin = () => { if (g) suivre(g.z, 0); g = null; };
document.addEventListener('pointerdown', e => { const z = zone(e); fin(); if (!z || e.button || !e.isPrimary || (e.pointerType === 'mouse' && e.target.closest('[data-g].plein'))) return; g = { z, id: e.pointerId, x: e.clientX, y: e.clientY }; });
document.addEventListener('pointermove', e => {
  if (!g || e.pointerId !== g.id) return; if (document.body.classList.contains('glisse')) return fin(); const x = e.clientX - g.x, y = e.clientY - g.y;
  if (!g.va) { if (Math.abs(y) > 12 && Math.abs(y) > Math.abs(x)) return fin(); if (Math.abs(x) < 12 || Math.abs(x) < Math.abs(y) * 1.3) return; g.va = 1; getSelection()?.removeAllRanges(); } suivre(g.z, x);
});
document.addEventListener('pointerup', e => { if (!g || e.pointerId !== g.id) return; const { z, va, x } = g; if (va) { vole = Date.now(); const d = e.clientX - x; if (Math.abs(d) > SEUIL) { g = null; return tourner(z, d < 0 ? 1 : -1); } } fin(); });
document.addEventListener('pointercancel', fin);
document.addEventListener('dragstart', e => { if (g) e.preventDefault(); });
/* Deux doigts sur un trackpad : un seul changement par geste, malgré l'élan qui continue. */
document.addEventListener('wheel', e => { if (Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.5) return; const z = zone(e); if (!z) return; e.preventDefault(); const t = Date.now(); if (t - elan < 350) { elan = t; return; } somme += e.deltaX; clearTimeout(wheel); wheel = setTimeout(() => { somme = 0; }, 160); if (Math.abs(somme) > 60) { const n = somme > 0 ? 1 : -1; somme = 0; elan = t; tourner(z, n); } }, { passive: false }); let wheel;
document.addEventListener('keydown', e => { if (!document.querySelector('.balaie') || document.querySelector('dialog[open]') || e.target.closest('input,textarea,select')) return; const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (n) tourner(document.querySelector('.balaie'), n); });
/* Relâcher la souris produit aussi un clic : il n'ouvre pas la case d'où l'on est parti. */
document.addEventListener('click', e => { if (Date.now() - vole < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
