/** Affichage de « qui peut manger ce plat ». Rien n'est affiché si aucun convive n'a de restriction : dire « ok » sans rien savoir serait faux. */
import { FAMILLES, table } from '/partage/regimes.js';
import { presents } from '/partage/maisons.js';
import { manqueMateriel } from '/partage/materiel.js';
import { E, N, auj, maison } from './noyau.js';
import { esc, gn, ic, nm, t } from './outils.js';

export const nomAliment = k => k.startsWith('f_') ? nm(FAMILLES[k.slice(2)]?.n || '?') : gn(k);
/** Ceux qui mangent ici ce jour-là ; si personne n'est prévu, tous les habitants. */
export function convives(jour = auj()) { const L = presents(N.E, maison(), jour); return L.length ? L : Object.keys(N.E.gens).filter(g => N.E.gens[g].m); }
export const bilan = (r, jour = auj()) => table(N.E, convives(jour), r, jour);
const nom = g => N.E.gens[g]?.n || '?', bas = s => s.toLowerCase();
/** Ce qui pose problème, en clair : « oignons jaunes », « bouillon cube », « ail (dans la préparation) ». */
export const causes = x => [...x.ids.map(i => bas(nomAliment(i))), ...x.x.map(bas), ...x.cites.map(i => `${bas(nomAliment(i))} (${bas(t('method'))})`)].join(', ');
export function etiquette(r, jour) {
  const manque = manqueMateriel(E(), r), four = manque.length ? `<small class="verdict verif">${ic('cooking-pot')}<span>${t('needsTool')} ${manque.map(k => bas(t(`eq_${k}`))).join(', ')}</span></small>` : '', b = bilan(r, jour); if (!b.suivi) return four; const n = convives(jour);
  if (b.v === 'ok') return four || `<small class="verdict ok">${ic('check-circle', 1)}${n.length === 1 ? `${t('okFor')} ${esc(nom(n[0]))}` : t(n.length === 2 ? 'okBoth' : 'okAll')}</small>`;
  return four + b.L.filter(x => x.v === b.v).map(x => `<small class="verdict ${b.v}">${ic(b.v === 'non' ? 'prohibit' : 'question', 1)}<span>${t(b.v === 'non' ? 'notFor' : 'checkFor')} ${esc(nom(x.g))}${t('colon')}${esc(causes(x))}</span></small>`).join('');
}
