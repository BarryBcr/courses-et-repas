/**
 * L'assistant de cuisine : une étape à la fois, en grand, avec ses quantités et ses minuteurs. Et, à l'accueil, le prochain repas et l'heure où s'y mettre.
 * Où on en est et les minuteurs vivent sur CE téléphone, avec leur heure de fin : l'app peut être rechargée au milieu d'une cuisson.
 * Limite du web : un téléphone verrouillé ou une app fermée ne sonne pas. D'où l'écran gardé allumé, et la phrase qui le dit sous les minuteurs.
 */
import * as C from '/partage/calcul.js';
import { citeQuantite, decouper, minutables, parEtape, portions } from '/partage/etapes.js';
import { ou } from '/partage/maisons.js';
import { restesDe } from '/partage/restes.js';
import { horaire, prochain } from '/partage/rythme.js';
import { A } from './actions.js';
import { V, aSortir, ligneRappel } from './ecrans.js';
import { D, S, blocs, saisir, section } from './fenetres.js';
import './idees.js'; /* sa fenêtre D.ia est complétée plus bas : elle doit exister avant */
import { E, N, P, auj, maison, vueDe } from './noyau.js';
import { $, G, LOC, bouton, dt, esc, fenetre, fermer, gn, ic, nm, photo, q, t, titre, tempsDit } from './outils.js';
import { etiquette } from './verdicts.js';

const CLE = 'courses-cuisine', H = 36e5, OUBLI = 6 * H, R = id => C.recette(N.E, id);
/* encours = { r recette, ctx repas ou '', m maison, p portions choisies, i écran, d dernière activité }. i : 0 = tout sortir, 1 à n = étapes, n + 1 = bon appétit. */
let { encours = null, minuteurs = [] } = (() => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } })();
/* Un minuteur fini depuis plus d'une heure n'apprend plus rien ; le faire sonner au réveil du téléphone serait une fausse alerte. */
minuteurs = minuteurs.filter(m => m.fin > Date.now() - H);
const noter = () => { try { localStorage.setItem(CLE, JSON.stringify({ encours, minuteurs })); } catch { /* mémoire pleine : l'assistant marche quand même, sans survivre à un rechargement */ } };
const etapes = r => r.h ? decouper(nm(r.h)) : [];
const actif = () => { const r = encours && Date.now() - encours.d < OUBLI && R(encours.r); return r && encours.i <= etapes(r).length ? r : null; };
const ouvert = () => $('dlg').open && !!$('cuis');
const repasDe = () => { const e = encours.ctx && Object.hasOwn(N.E.maisons, encours.m) ? vueDe(encours.m).plan[encours.ctx] : null; return e?.r === encours.r ? e : null; };
/** Relu à chaque écran : si l'autre téléphone garde deux parts de plus, les quantités suivent. */
const combien = r => portions(repasDe(), encours.p) || r.p;

/* ---------- minuteurs ---------- */
const reste = fin => { const s = Math.max(0, Math.ceil((fin - Date.now()) / 1000)), h = Math.floor(s / 3600), d = n => String(n).padStart(2, '0'); return s ? `${h ? `${h}:${d(Math.floor(s / 60) % 60)}` : Math.floor(s / 60)}:${d(s % 60)}` : t('cuDone'); };
const quel = m => `${t('cuStep')} ${m.e}, ${m.t}`;
const zoneMinuteurs = () => minuteurs.length ? `<div class="mnts">${minuteurs.map(m => `<div class="mnt"><span>${esc(quel(m))}<small>${esc(nm(R(m.r)?.n || ''))}</small></span><b class="num" role="timer" data-fin="${m.fin}">${reste(m.fin)}</b><button data-a="cuisstop" data-v="${esc(m.id)}" aria-label="${t('stop')}, ${esc(quel(m))}">${ic('x')}</button></div>`).join('')}<p class="hint">${t('cuKeepOpen')}</p></div>` : '';
let audio = null, sonnerie = 0, coups = 0, horloge = 0;
/** Un navigateur ne laisse sonner qu'après un appui : on prépare le son au moment où on lance un minuteur, ou au premier appui après un rechargement. */
function debloquer() {
  try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume().catch(() => {}); /* iPhone : sonner même avec le bouton silencieux */ if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* pas de son sur ce navigateur : restent la vibration et le bandeau */ }
}
function bip() {
  navigator.vibrate?.([300, 120, 300]); if (audio?.state !== 'running') return;
  for (const [k, hz] of [880, 1175, 880].entries()) { const o = audio.createOscillator(), g = audio.createGain(), a = audio.currentTime + k * .28; o.frequency.value = hz; o.type = 'triangle'; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.6, a + .02); g.gain.linearRampToValueAtTime(0, a + .24); o.connect(g).connect(audio.destination); o.start(a); o.stop(a + .25); }
}
const taire = () => { clearInterval(sonnerie); sonnerie = 0; navigator.vibrate?.(0); };
/** Une minute de sonnerie au plus : si personne n'est là, le bandeau reste, le bruit s'arrête. */
const sonner = () => { taire(); coups = 30; bip(); sonnerie = setInterval(() => { if (--coups > 0) bip(); else taire(); }, 2000); };
/** Bandeau de fin. Une fenêtre ouverte rend le reste de la page inerte : il se place donc dedans. */
function bandeau() {
  const L = minuteurs.filter(m => m.fin <= Date.now()), k = L.map(m => m.id).join(), ou = $('dlg').open ? $('dlg') : document.body; let b = $('alarme');
  if (!L.length) { if (b) { b.remove(); taire(); } return; }
  if (!b) { b = document.createElement('button'); b.id = 'alarme'; b.dataset.a = 'cuistaire'; b.setAttribute('role', 'alert'); }
  if (b.parentNode !== ou) ou.append(b);
  if (b.dataset.k !== k) { b.dataset.k = k; b.innerHTML = `${ic('bell')}<span>${t('cuReady')}<small>${L.map(m => esc(quel(m))).join(' ; ')}</small></span><b>${t('stop')}</b>`; sonner(); }
}
function battre() { for (const x of document.querySelectorAll('[data-fin]')) { const s = reste(+x.dataset.fin); if (x.textContent !== s) x.textContent = s; } bandeau(); }
/** Après chaque changement : enregistre, met l'horloge en route ou l'arrête, revoit l'écran allumé. */
function suivre() { noter(); battre(); clearInterval(horloge); horloge = minuteurs.length ? setInterval(battre, 500) : 0; veiller(); }

/* ---------- écran allumé ---------- */
let verrou = null, demande = false;
/** Tant qu'on cuisine ou qu'un minuteur tourne. Le téléphone reprend l'autorisation dès qu'on quitte l'app : on la redemande au retour. Refusée (batterie faible) : tout marche, l'écran s'éteint. */
async function veiller() {
  const voulu = () => !document.hidden && (ouvert() || minuteurs.some(m => m.fin > Date.now()));
  if (!voulu()) { verrou?.release().catch(() => {}); verrou = null; return; }
  if (demande || (verrou && !verrou.released) || !navigator.wakeLock) return; demande = true;
  try { verrou = await navigator.wakeLock.request('screen'); } catch { verrou = null; } finally { demande = false; }
  if (verrou && !voulu()) veiller();
}
document.addEventListener('visibilitychange', () => { veiller(); if (minuteurs.length) battre(); });
$('dlg').addEventListener('close', () => { veiller(); bandeau(); rafraichir(); });
document.addEventListener('click', () => { if (minuteurs.length) debloquer(); }, true);

/* ---------- l'assistant ---------- */
const boutonCuisiner = (r, e, ctx, alt) => e?.reste || !etapes(r).length ? '' : `<div class="btns">${bouton('cuis', t('cuCook'), { i: 'cooking-pot', v: `${r.id}>${ctx}`, alt })}</div>`;
blocs.cuisine = (r, e) => boutonCuisiner(r, e, S.ctx || '', S.ctx ? 0 : 1);
const ligne = x => `<li><span>${esc(gn(x.id))}${x.ailleurs ? `<small>${t('cuShared')}</small>` : ''}</span><b class="num">${q(x.n, G(x.id).u)}</b></li>`;
const tout = (r, p) => `<ul class="ings">${r.i.filter(x => G(x[0])).map(([id, n]) => ligne({ id, n: n * p / r.p })).join('')}${(r.x || []).map(x => `<li><span>${esc(x)}</span></li>`).join('')}</ul>${r.x?.length && p !== r.p ? `<p class="hint">${t('cuWritten').replace('{n}', r.p)}</p>` : ''}`;
const pour = p => `${p} ${t(p > 1 ? 'portionsN' : 'portion1')}`;
/** Le bouton d'un minuteur disparaît tant que celui-ci tourne : il est alors dans la liste, avec de quoi l'arrêter. */
const lancer = (r, i, d, k) => minuteurs.some(m => m.id === `${r.id}|${i}|${k}`) ? '' : bouton('cuismin', `${t('cuTimer')} ${esc(d.texte)}${d.max > d.s ? `<small>${t('cuRings')} ${reste(Date.now() + d.s * 1000)}</small>` : ''}`, { i: 'clock-countdown', v: k, alt: 1 });
function ecranEtape(r, L, i, p) {
  const s = L[i - 1], I = parEtape(E(), r, L, p)[i - 1].filter(x => G(x.id));
  return `<p class="hint" role="status">${t('cuStep')} ${i} ${t('outOf')} ${L.length}</p><p class="grand">${esc(s)}</p>${p !== r.p && citeQuantite(s) ? `<p class="hint w">${t('cuWritten').replace('{n}', r.p)}</p>` : ''}
  <div class="btns">${minutables(s).map((d, k) => lancer(r, i, d, k)).join('')}</div>${I.length ? `<ul class="ings gros">${I.map(ligne).join('')}</ul>` : ''}${blocs.etapes(r)}
  <details><summary>${t('cuAllIngr')}, ${pour(p)}</summary>${tout(r, p)}</details>${N.ia?.branche ? `<div class="btns">${bouton('cuisia', t('cuAsk'), { i: 'sparkle', alt: 1 })}</div>` : ''}`;
}
/** Bon appétit : ce qu'on met de côté, puis l'avis. L'avis ne se donne pas pour un repas à venir, ni pour « cuisine à l'avance » que personne ne mange. */
function ecranFin(r, p) {
  const { ctx } = encours, e = repasDe(), plan = e ? vueDe(encours.m).plan : {}, K = e ? restesDe(plan, ctx) : [], n = K.reduce((a, k) => a + plan[k].p, 0);
  return `<p class="grand">${t('cuEnjoy')}</p><p class="hint">${esc(nm(r.n))}, ${pour(p)}</p>${section(t('cuPutAway'), K.length ? `<p class="txt">${t('cuKeep')} ${pour(n)}</p>${K.map(k => `<div class="line"><span><b>${dt(k.slice(0, 10), { weekday: 'long' })}, ${t(k.slice(11)).toLowerCase()}</b><br><small>${pour(plan[k].p)}</small></span><span>${ic(plan[k].gel ? 'snowflake' : 'jar')} ${t(plan[k].gel ? 'cuFreezer' : 'cuFridge')}</span></div>`).join('')}` : `<p class="txt">${t('cuIfLeft')}</p>`)}
  ${e && !ctx.endsWith('c') && ctx.slice(0, 10) <= auj() && ou(N.E, N.moi, ctx.slice(0, 10)) === encours.m ? `<div class="btns">${bouton('avis', t('giveOpinion'), { i: 'heart', v: ctx, alt: 1 })}</div>` : ''}`;
}
D.cuis = garde => {
  const r = encours && R(encours.r), L = r ? etapes(r) : []; if (!L.length) { encours = null; noter(); return fermer(); }
  const n = L.length, i = encours.i = Math.min(encours.i, n + 1), p = combien(r);
  const corps = i === 0 ? `<p class="hint">${t('cuTakeOut')} ${pour(p)}.</p>${blocs.etapes(r)}${tout(r, p)}` : i > n ? ecranFin(r, p) : ecranEtape(r, L, i, p);
  fenetre(esc(nm(r.n)), `<div id="cuis" class="cuis"><div id="cuism">${zoneMinuteurs()}</div>${corps}<div class="pas2">${i ? `<button class="btn alt" data-a="cuispas" data-v="-1" aria-label="${t('cuPrev')}">${ic('caret-left')}<span>${t('cuPrev')}</span></button>` : ''}${i > n ? bouton('close', t('finish'), { i: 'check' }) : bouton('cuispas', t(i === 0 ? 'cuBegin' : i === n ? 'cuLast' : 'cuNext'), { i: i === n ? 'check' : 'caret-right', v: 1 })}</div></div>`, garde); suivre();
};
const discuter = D.ia; D.ia = () => { discuter(); if (actif()) $('din').querySelector('.hd').insertAdjacentHTML('afterend', `<div class="btns">${bouton('cuisreprendre', t('cuBack'), { i: 'cooking-pot', alt: 1 })}</div>`); };

Object.assign(A, {
  /** v = « recette>repas ». Rouvrir la même recette reprend où on en était. */
  cuis(v) {
    const [r, ctx] = v.split('>'), x = R(r); if (!x) return; const deja = actif() && encours.r === r && encours.ctx === ctx && encours.m === maison();
    encours = { r, ctx, m: maison(), p: $('dlg').open && S.r === r ? S.p : E().plan[ctx]?.p || x.p, i: deja ? encours.i : 0, d: Date.now() }; saisir({}); D.cuis();
  },
  cuisreprendre() { saisir({}); D.cuis(); },
  cuispas(v) { encours.i = Math.max(0, encours.i + +v); encours.d = Date.now(); D.cuis(); },
  cuismin(k) {
    const r = R(encours.r), i = encours.i, d = minutables(etapes(r)[i - 1])[k], id = `${r.id}|${i}|${k}`; if (!d || minuteurs.some(m => m.id === id)) return;
    debloquer(); encours.d = Date.now(); minuteurs.push({ id, r: r.id, e: i, t: d.texte, fin: Date.now() + d.s * 1000 }); D.cuis(1);
  },
  cuisstop(id) { minuteurs = minuteurs.filter(m => m.id !== id); suivre(); if (ouvert()) D.cuis(1); else rafraichir(); },
  /** Arrête ce qui sonne ; ce qui cuit encore continue. */
  cuistaire() { minuteurs = minuteurs.filter(m => m.fin > Date.now()); suivre(); if (ouvert()) D.cuis(1); else rafraichir(); },
  /** La question part dans la conversation habituelle, déjà commencée avec l'étape ; rien n'est envoyé sans appuyer. Le serveur coupe à 500 caractères : la place de la question est gardée. */
  cuisia() {
    const r = R(encours.r), s = etapes(r)[encours.i - 1] || '', court = s.length > 220 ? `${s.slice(0, 220)}…` : s; saisir({});
    A.ia(undefined, `${t('cuAskText').replace('{r}', () => nm(r.n)).replace('{n}', combien(r)).replace('{e}', () => court)} `); const z = $('fia'); if (z) { z.focus(); z.setSelectionRange(z.value.length, z.value.length); }
  },
});

/* ---------- accueil ---------- */
const heure = n => new Intl.DateTimeFormat(LOC[P.lang], { hour: '2-digit', minute: '2-digit' }).format(new Date(2026, 0, 1, 0, n));
/** « Commence à 18:55 pour manger à 19:30 » ; si l'heure est passée, quand ce sera prêt en s'y mettant tout de suite. */
function quand(s, r, e, h) {
  const x = horaire(E(), s, r.t, e.reste); if (!x) return e.reste ? t('leftover') : `${tempsDit(r.t)}`;
  return `${e.reste ? `${t('cuReheat')}. ` : ''}${x.debut > h ? `${t('cuStartAt')} <b class="num">${heure(x.debut)}</b> ${t('cuToEat')} ${heure(x.repas)}` : `<b>${t('cuNow')}</b>, ${t('cuReadyAt')} ${heure(h + x.duree)}`}`;
}
function contenu() {
  const c = new Date, h = c.getHours() * 60 + c.getMinutes(), V1 = E(), a = actif(), S1 = C.rappels(V1, auj()).filter(aSortir), k = prochain({ ...V1, plan: Object.fromEntries(Object.entries(V1.plan).filter(([, e]) => R(e.r))) }, auj(), h), e = k && V1.plan[k], r = e && R(e.r), s = k?.slice(11), memes = a && encours.r === r?.id && encours.ctx === k;
  const suite = a ? `<button class="line rap" data-a="cuisreprendre">${ic('cooking-pot')}<span><b>${t('cuResume')} ${esc(nm(a.n))}</b><small>${encours.i ? `${t('cuStep')} ${encours.i} ${t('outOf')} ${etapes(a).length}` : t('ingr')}</small></span>${ic('caret-right')}</button>` : '';
  return `${zoneMinuteurs()}${suite}${r ? `<section class="soir">${titre({ m: t('cuAm'), l: t('cuNoon'), g: t('g'), d: t('cuTonight') }[s])}<button class="meal" data-a="meal" data-v="${k}">${photo(r)}<span>${esc(nm(r.n))}</span><small class="quand">${quand(s, r, e, h)}</small>${etiquette(r, auj())}</button>${memes ? '' : boutonCuisiner(r, e, k)}</section>` : ''}${S1.length ? `<section>${titre(t('cuTomorrow'))}${S1.map(ligneRappel).join('')}</section>` : ''}`;
}
let vu = ''; V.ceSoir = () => `<div id="cesoir">${vu = contenu()}</div>`;
/** L'heure tourne pendant que l'accueil reste ouvert. Rien n'est redessiné si rien n'a changé, pour ne pas faire clignoter la photo. */
function rafraichir() { const z = $('cesoir'), x = z && contenu(); if (z && x !== vu) z.innerHTML = vu = x; }
setInterval(() => { if (!document.hidden && !$('dlg').open) rafraichir(); }, 3e4);
suivre();
